"""Windows notification area integration. All UI callbacks run on the Forms thread."""
from pathlib import Path
import subprocess
import sys
import winreg
from datetime import datetime
from queue import SimpleQueue
from concurrent.futures import ThreadPoolExecutor

from alerts import due_alerts

RUN_KEY = r'Software\Microsoft\Windows\CurrentVersion\Run'
VALUE = 'CodexCacheMonitorDesktop'


def startup_command():
    if getattr(sys, 'frozen', False):
        args = [sys.executable]
    else:
        launcher = Path(sys.executable).with_name('pythonw.exe')
        if not launcher.is_file():
            raise FileNotFoundError(str(launcher))
        args = [str(launcher), str(Path(__file__).resolve().with_name('desktop.py'))]
    command = subprocess.list2cmdline([*args, '--background'])
    if len(command.encode('utf-16-le')) > 520:
        raise ValueError('The startup path is too long. Move the app to a shorter path.')
    return command


def startup_entry():
    try:
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER, RUN_KEY) as key:
            return winreg.QueryValueEx(key, VALUE)[0]
    except FileNotFoundError:
        return None


def set_startup(enabled):
    command = startup_command()
    current = startup_entry()
    if current is not None and current != command:
        raise FileExistsError('Another copy is already registered for startup.')
    if enabled:
        with winreg.CreateKeyEx(winreg.HKEY_CURRENT_USER, RUN_KEY, 0, winreg.KEY_SET_VALUE) as key:
            winreg.SetValueEx(key, VALUE, 0, winreg.REG_SZ, command)
    elif current is not None:
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER, RUN_KEY, 0, winreg.KEY_SET_VALUE) as key:
            winreg.DeleteValue(key, VALUE)


class Tray:
    def __init__(self, form, state, language, save, usage):
        from System.Windows import Forms
        self.forms = Forms
        self.form = form
        self.state = state
        self.save = save
        self.usage = usage
        self.overlay = None
        self.exiting = False
        self.close_prompt = None
        self.dark = self.graphite = False
        self.chinese = language.lower().startswith('zh')
        self.menu = Forms.ContextMenuStrip()
        self.icon = Forms.NotifyIcon()
        self.timer = Forms.Timer()
        self.timer.Tick += self.poll
        self.pending = False
        self.reader = ThreadPoolExecutor(max_workers=1, thread_name_prefix='usage')
        self.results = SimpleQueue()
        self.settings = None
        try:
            self.icon.Icon = form.Icon
            self.icon.Text = form.Text
            self.icon.ContextMenuStrip = self.menu
            self.icon.MouseClick += self.click
            self.icon.BalloonTipClicked += self.show
            self.open_item = self.item('打开监控面板', 'Open dashboard', self.show)
            self.hide_item = self.item('隐藏窗口', 'Hide window', self.hide)
            self.menu.Items.Add(Forms.ToolStripSeparator())
            self.float_item = self.item('桌面悬浮窗', 'Floating monitor', self.toggle_float)
            self.pin_item = self.item('悬浮窗置顶', 'Always on top', self.toggle_pin)
            self.pin_item.Checked = state['pinned']
            self.menu.Items.Add(Forms.ToolStripSeparator())
            self.alert_item = self.item('用量提醒…', 'Usage alerts…', self.configure)
            self.close_item = self.item('关闭时最小化到托盘', 'Close to tray', self.toggle_close)
            self.close_item.Checked = state['close_to_tray']
            self.start_item = self.item('登录时自动启动', 'Start at sign-in', self.toggle_startup)
            self.menu.Items.Add(Forms.ToolStripSeparator())
            self.exit_item = self.item('退出', 'Exit', self.quit)
            if not Forms.SystemInformation.HighContrast:
                from windows_menu import TrayMenuStyle
                self.menu_style = TrayMenuStyle(self)
            self.menu.Opening += self.refresh
            self.icon.Visible = True
            form.FormClosing += self.closing
            form.FormClosed += self.dispose
            if state['floating']:
                self.toggle_float()
            else:
                self.schedule()
        except Exception:
            self.dispose()
            raise

    def item(self, zh, en, action):
        item = self.forms.ToolStripMenuItem(zh if self.chinese else en)
        item.Click += action
        self.menu.Items.Add(item)
        return item

    def click(self, sender, event):
        if event.Button == self.forms.MouseButtons.Left:
            self.show()

    def show(self, *_):
        if self.exiting:
            return
        self.form.Show()
        modes = self.forms.FormWindowState
        if self.form.WindowState == modes.Minimized:
            self.form.WindowState = modes.Maximized if self.state['maximized'] else modes.Normal
        self.form.Activate()

    def hide(self, *_):
        self.form.Hide()

    def toggle_float(self, *_):
        if self.overlay is None:
            from windows_overlay import Overlay
            self.overlay = Overlay(self)
        visible = not self.overlay.form.Visible
        self.overlay.set_visible(visible)
        self.float_item.Checked = self.state['floating'] = visible
        self.schedule()
        self.persist()

    def schedule(self):
        self.timer.Stop()
        if self.state['floating'] or self.state['token_alert'] or self.state['hit_alert']:
            self.poll()
            self.timer.Start()

    def sample(self):
        now = datetime.now()
        try:
            data = self.usage(now)
        except Exception:
            data = None
        self.results.put((now.date(), data))

    def poll(self, *_):
        if self.pending and not self.results.empty():
            self.pending = False
            day, data = self.results.get()
            if day == datetime.now().date():
                if self.state['floating']:
                    self.overlay.render(data)
                lines = due_alerts(self.state, data, day.isoformat(), self.chinese)
                if lines:
                    self.notify('\n'.join(lines.values()))
                    self.state.update(dict.fromkeys(lines, day.isoformat()))
                    self.persist()
                self.timer.Interval = 2000 if self.state['floating'] else 15000
                return
        if not self.pending:
            self.pending = True
            self.reader.submit(self.sample)
        self.timer.Interval = 100

    def notify(self, body):
        self.icon.ShowBalloonTip(8000, self.form.Text, body, self.forms.ToolTipIcon.Info)

    def configure(self, *_):
        if self.settings:
            self.settings.form.Activate()
            return
        from windows_alerts import AlertSettings
        dialog = self.settings = AlertSettings(self)
        try:
            if dialog.form.ShowDialog() == self.forms.DialogResult.OK:
                self.state.update(dialog.values())
                self.persist()
                self.schedule()
        finally:
            dialog.form.Dispose()
            self.settings = None

    def toggle_pin(self, *_):
        self.pin_item.Checked = self.state['pinned'] = not self.pin_item.Checked
        if self.overlay:
            self.overlay.form.TopMost = self.pin_item.Checked
        self.persist()

    def persist(self):
        try:
            self.save()
        except OSError as exc:
            self.error(exc)

    def refresh(self, *_):
        self.hide_item.Enabled = self.form.Visible
        try:
            self.start_item.Checked = startup_entry() == startup_command()
        except (ValueError, OSError):
            self.start_item.Checked = False

    def error(self, exc):
        message = '无法更新设置' if self.chinese else 'Could not update settings'
        self.forms.MessageBox.Show(f'{message}\n{exc}', self.form.Text)

    def toggle_startup(self, *_):
        try:
            set_startup(not self.start_item.Checked)
        except (ValueError, OSError) as error:
            self.error(error)
        self.refresh()

    def set_close_action(self, action):
        if action not in ('ask', 'tray', 'exit'):
            return False
        previous = self.state['close_action']
        if action == previous:
            return True
        self.state.update(close_action=action, close_to_tray=action == 'tray')
        try:
            self.save()
        except OSError as error:
            self.state.update(close_action=previous, close_to_tray=previous == 'tray')
            self.error(error)
            return False
        self.close_item.Checked = action == 'tray'
        return True

    def toggle_close(self, *_):
        if self.set_close_action('ask' if self.close_item.Checked else 'tray'):
            self.sync_close_preference()

    def sync_close_preference(self):
        # The tray can change the preference while Settings remains open.
        if getattr(self.form, 'webview', None) and self.form.webview.CoreWebView2:
            self.form.webview.ExecuteScriptAsync(
                "window.dispatchEvent(new Event('closepreferencechange'))"
            )

    def ask_on_close(self):
        from windows_close import ClosePrompt
        self.show()
        prompt = self.close_prompt = ClosePrompt(self)
        try:
            result = prompt.form.ShowDialog(self.form)
            if self.exiting:
                return 'exit'
            if result == self.forms.DialogResult.Yes:
                action = 'tray'
            elif result == self.forms.DialogResult.No:
                action = 'exit'
            else:
                return None
            if prompt.remember.Checked:
                if not self.set_close_action(action):
                    return None
                if action == 'tray':
                    self.sync_close_preference()
            return action
        finally:
            prompt.form.Dispose()
            self.close_prompt = None

    def closing(self, sender, event):
        if (event.Cancel or self.exiting or not self.icon.Visible
                or event.CloseReason != self.forms.CloseReason.UserClosing):
            return
        action = self.state['close_action']
        if action == 'ask':
            event.Cancel = True
            if self.close_prompt:
                self.close_prompt.form.Activate()
                return
            try:
                action = self.ask_on_close()
            except Exception as error:
                if sys.stderr:
                    print(f'Close prompt unavailable: {error}', file=sys.stderr)
                self.error(error)
                return
            if action is None:
                return
        event.Cancel = action == 'tray' and self.icon.Visible
        if event.Cancel:
            self.hide()

    def quit(self, *_):
        self.exiting = True
        if self.close_prompt:
            self.close_prompt.form.DialogResult = self.forms.DialogResult.No
            return
        self.form.Close()

    def dispose(self, *_):
        self.timer.Dispose()
        self.reader.shutdown(wait=False, cancel_futures=True)
        if self.settings:
            self.settings.form.Close()
        if self.overlay:
            self.overlay.dispose()
        self.icon.Visible = False
        self.icon.Dispose()
        self.menu.Dispose()
