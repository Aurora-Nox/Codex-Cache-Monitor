"""Exercise the native window with a disposable profile and synthetic usage."""
from datetime import datetime, timedelta, timezone
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import time
from unittest.mock import patch

import webview

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import desktop


def wait_for(condition):
    until = time.monotonic() + 12
    while time.monotonic() < until:
        if condition():
            return
        time.sleep(0.1)
    raise AssertionError('Timed out waiting for desktop state')


def exercise(folder, reopen):
    errors = []
    loaded = []

    def check(window):
        loaded.append(True)
        if sys.platform == 'win32':
            from System import Action
        try:
            expected = '556' if reopen and sys.platform == 'win32' else '456'
            wait_for(lambda: window.evaluate_js("document.getElementById('globalInput').textContent.trim()") == expected)
            print('UI rendered synthetic usage', window.width, window.height, flush=True)
            if sys.platform == 'win32':
                tray = window.tray
                def invoke(action):
                    window.native.Invoke(Action(action))

                def read_ui(getter):
                    # WinForms properties such as Text can synchronously send a
                    # window message. Read them on the thread that owns the form.
                    result = []
                    invoke(lambda: result.append(getter()))
                    return result[0]
                assert tray.icon.Visible

                def check_menu():
                    from System.Drawing import Point
                    menu = tray.menu
                    assert tray.icon.ContextMenuStrip == menu
                    if tray.overlay:
                        assert tray.overlay.form.ContextMenuStrip == menu
                    area = tray.forms.Screen.FromControl(window.native).WorkingArea
                    menu.Show(Point(area.Right - 2, area.Bottom - 2))
                    try:
                        assert menu.Visible and area.Contains(menu.Bounds)
                        assert tray.hide_item.Enabled == window.native.Visible
                        assert tray.pin_item.Checked == tray.state['pinned']
                        assert tray.float_item.Checked == tray.state['floating']
                        if not tray.forms.SystemInformation.HighContrast:
                            assert menu.Region is not None and not menu.Region.IsVisible(0, 0)
                            assert menu.BackColor == tray.menu_style.surface
                            assert tray.open_item.Height == tray.menu_style.px(36)
                            assert all(menu.ClientRectangle.Contains(item.Bounds) for item in menu.Items)
                            assert len(tray.menu_style.keys) == 8
                    finally:
                        menu.Close()

                invoke(check_menu)
                wait_for(lambda: window.evaluate_js("!document.getElementById('windowControls').hidden"))
                def caption_button(name):
                    window.evaluate_js(f"document.querySelector('[data-command={name}]').click()")
                if reopen:
                    assert not window.native.Visible
                    assert tray.state['token_limit'] == 463 and tray.state['hit_limit'] == 40
                    assert tray.state['token_day'] == tray.state['hit_day'] == datetime.now().date().isoformat()
                    assert tray.close_item.Checked
                    assert tray.overlay.form.Visible and not tray.overlay.form.TopMost
                    assert tray.overlay.form.Left == 60 and tray.overlay.form.Top == 80
                    invoke(tray.overlay.close.PerformClick)
                    assert not tray.overlay.form.Visible and not tray.float_item.Checked
                    with desktop.single_instance(folder) as duplicate:
                        assert duplicate is None
                    wait_for(lambda: window.native.Visible)
                    print('Background startup and reactivation passed', flush=True)
                else:
                    assert not tray.close_item.Checked
                    invoke(tray.hide_item.PerformClick)
                    assert not window.native.Visible
                    from System import Decimal
                    assert not tray.timer.Enabled
                    with patch.object(tray, 'notify') as sent:
                        # Dismissing an edited reminder must not enable it or send anything.
                        window.native.BeginInvoke(Action(lambda: tray.alert_item.PerformClick()))
                        wait_for(lambda: tray.settings is not None and tray.settings.form.Visible)

                        def dismiss():
                            settings = tray.settings
                            settings.tokens.Checked = True
                            getattr(settings, 'close', settings.form.CancelButton).PerformClick()

                        invoke(dismiss)
                        wait_for(lambda: tray.settings is None)
                        assert not tray.state['token_alert'] and not sent.called
                        window.native.BeginInvoke(Action(lambda: tray.alert_item.PerformClick()))
                        wait_for(lambda: tray.settings is not None and tray.settings.form.Visible)
                        def enable():
                            settings = tray.settings
                            for check, editor in ((settings.tokens, settings.limit), (settings.hit, settings.minimum)):
                                assert not check.Checked and not editor.Enabled
                                assert abs((check.Top + check.Bottom) - (editor.Top + editor.Bottom)) <= 1
                                assert check.Right <= editor.Left
                            settings.tokens.Checked = settings.hit.Checked = True
                            assert settings.limit.Enabled and settings.minimum.Enabled
                            settings.limit.Value = Decimal(463)
                            settings.minimum.Value = Decimal(40)
                            settings.test.PerformClick()
                            settings.form.AcceptButton.PerformClick()
                        invoke(enable)
                        wait_for(lambda: sent.call_count >= 2)
                        body = sent.call_args.args[0]
                        assert '463' in body and '26.97%' in body
                        assert not window.native.Visible and not tray.overlay
                        assert tray.state['token_day'] == datetime.now().date().isoformat()
                        print('Combined alert with both windows hidden passed', flush=True)
                    invoke(tray.float_item.PerformClick)
                    overlay = tray.overlay
                    assert overlay.form.Visible and overlay.form.TopMost
                    assert overlay.total_label.Bottom < overlay.total.Top
                    assert overlay.rate_label.Bottom < overlay.rate.Top
                    assert overlay.total.Bottom < overlay.track.Top < overlay.model.Top
                    wait_for(lambda: read_ui(lambda: overlay.total.Text) == '463')
                    assert read_ui(lambda: overlay.rate.Text == '27.0%' and 'example' in overlay.model.Text)
                    path = next((folder / 'sessions').rglob('*.jsonl'))
                    event = dict(type='token_usage_record', timestamp=datetime.now(timezone.utc).isoformat(),
                                 payload=dict(response_id='next', model='second',
                                              usage=dict(input_tokens=100, cached_input_tokens=99, output_tokens=4)))
                    with path.open('a', encoding='utf-8') as stream:
                        stream.write(json.dumps(event) + '\n')
                    wait_for(lambda: read_ui(lambda: overlay.total.Text) == '567')
                    assert read_ui(lambda: overlay.rate.Text == '39.9%' and 'second' in overlay.model.Text)
                    assert not window.native.Visible
                    invoke(tray.pin_item.PerformClick)
                    def reposition():
                        overlay.place(60, 80)
                        overlay.drag = (1, 1)
                        overlay.end_drag()
                    invoke(reposition)
                    print('Floating monitor updated while hidden, weighted hit rate and model passed', flush=True)
                    invoke(tray.open_item.PerformClick)
                    assert window.native.Visible
                    def choose(action, remember=False):
                        with patch.object(tray, 'error') as failed:
                            caption_button('close')
                            wait_for(lambda: failed.called or (tray.close_prompt is not None and tray.close_prompt.form.Visible))
                            if failed.called:
                                raise failed.call_args.args[0]
                        def press():
                            prompt = tray.close_prompt
                            assert prompt.form.CancelButton == prompt.cancel
                            assert prompt.form.AcceptButton == prompt.tray
                            assert all(prompt.form.ClientRectangle.Contains(item.Bounds)
                                       for item in prompt.form.Controls)
                            prompt.remember.Checked = remember
                            if not tray.forms.SystemInformation.HighContrast:
                                # The focus cue belongs around the box, not the whole row.
                                from System.Drawing import Bitmap
                                check = prompt.remember
                                assert check.Bounds.Left == prompt.tray.Bounds.Left
                                assert check.Bounds.Right == prompt.tray.Bounds.Right
                                assert check.Focus()
                                with Bitmap(check.Width, check.Height) as image:
                                    check.DrawToBitmap(image, check.ClientRectangle)
                                    mid = check.Height // 2
                                    assert image.GetPixel(1, mid).ToArgb() == prompt.form.BackColor.ToArgb()
                                    # Check for the outer ring before the checkbox itself.
                                    assert any(image.GetPixel(x, mid).ToArgb() != prompt.form.BackColor.ToArgb()
                                               for x in range(2, round(check.Height * .2)))
                            getattr(prompt, action).PerformClick()
                        invoke(press)
                        wait_for(lambda: tray.close_prompt is None)

                    def settings_action(value):
                        window.evaluate_js(f'''
                            (() => {{
                                const action=document.getElementById("closeAction");
                                action.value="{value}";
                                action.dispatchEvent(new Event("change"));
                            }})()
                        ''')
                        wait_for(lambda: tray.state['close_action'] == value and
                                 window.evaluate_js("!document.getElementById('closeAction').disabled"))

                    assert tray.state['close_action'] == 'ask'
                    window.evaluate_js("document.querySelector('[data-theme-choice=dark]').click()")
                    wait_for(lambda: tray.dark)
                    assert read_ui(lambda: tray.overlay.form.BackColor == tray.overlay.colors.surface)
                    window.evaluate_js("document.querySelector('[data-theme-choice=light]').click()")
                    wait_for(lambda: not tray.dark and read_ui(lambda: tray.overlay.form.BackColor.R == 255))
                    window.evaluate_js("document.querySelector('[data-theme-choice=dark]').click()")
                    wait_for(lambda: tray.dark and read_ui(lambda: tray.overlay.form.BackColor.R == 22))
                    invoke(check_menu)
                    print('Dashboard and overlay share a themed tray menu inside the work area', flush=True)
                    choose('cancel', True)
                    assert window.native.Visible and tray.state['close_action'] == 'ask'
                    choose('tray')
                    wait_for(lambda: not window.native.Visible)
                    assert tray.state['close_action'] == 'ask'
                    invoke(tray.open_item.PerformClick)
                    choose('tray', True)
                    wait_for(lambda: not window.native.Visible)
                    assert tray.close_item.Checked
                    invoke(tray.open_item.PerformClick)
                    window.evaluate_js("document.getElementById('settingsButton').click()")
                    wait_for(lambda: window.evaluate_js("!document.getElementById('closePreference').hidden && document.getElementById('closeAction').value==='tray'"))
                    settings_action('exit')
                    assert not tray.close_item.Checked
                    settings_action('tray')
                    assert tray.close_item.Checked
                    invoke(tray.close_item.PerformClick)
                    wait_for(lambda: window.evaluate_js("document.getElementById('closeAction').value==='ask'"))
                    settings_action('tray')
                    settings_action('ask')
                    window.evaluate_js("document.getElementById('closeSettings').click()")
                    print('Close prompt, cancel, once, remember and settings passed', flush=True)
                    invoke(tray.close_item.PerformClick)
                    caption_button('close')
                    wait_for(lambda: not window.native.Visible)
                    assert not window.native.IsDisposed
                    invoke(tray.open_item.PerformClick)
                    assert window.native.Visible
                    with patch('windows_tray.startup_entry', return_value=None), patch('windows_tray.set_startup') as register:
                        invoke(tray.refresh)
                        invoke(tray.start_item.PerformClick)
                        register.assert_called_once_with(True)
                    print('Tray menu and close to tray passed', flush=True)
            if reopen:
                assert window.evaluate_js("localStorage.getItem('codex-cache-monitor.theme')") == 'dark'
                assert abs(window.width - 960) <= 1 and abs(window.height - 640) <= 1
                print('Preferences and size restored', flush=True)
                return
            window.evaluate_js("document.querySelector('[data-theme-choice=dark]').click()")
            window.resize(960, 640)
            wait_for(lambda: abs(window.width - 960) <= 1)
            if sys.platform == 'win32':
                caption_button('maximize')
            else:
                window.maximize()
            assert window.events.maximized.wait(5)
            if sys.platform == 'win32':
                wait_for(lambda: window.evaluate_js("document.documentElement.classList.contains('maximized')"))
                caption_button('restore')
            else:
                window.restore()
            assert window.events.restored.wait(5)
            window.events.restored.clear()
            if sys.platform == 'win32':
                caption_button('minimize')
            else:
                window.minimize()
            assert window.events.minimized.wait(5)
            with desktop.single_instance(folder) as other:
                assert other is None
            assert window.events.restored.wait(5)
            print('Minimize, maximize and reactivation passed', flush=True)
        except Exception as exc:
            errors.append(exc)
        finally:
            if hasattr(window, 'tray'):
                window.native.BeginInvoke(Action(lambda: window.tray.exit_item.PerformClick()))
            else:
                window.destroy()

    create = webview.create_window

    def instrument(*args, **kwargs):
        window = create(*args, **kwargs)
        window.events.loaded += check
        return window

    webview.create_window = instrument
    with desktop.single_instance(folder) as request:
        desktop.run_window(webview, folder, request, folder, background=reopen)
    if errors:
        raise errors[0]
    assert loaded, 'Window closed before loading the dashboard'


def seed(folder):
    now = datetime.now(timezone.utc) - timedelta(seconds=1)
    logs = folder / 'sessions' / now.strftime('%Y/%m/%d')
    logs.mkdir(parents=True)
    event = dict(type='token_usage_record', timestamp=now.isoformat(),
                 payload=dict(response_id='example', model='example',
                              usage=dict(input_tokens=456, cached_input_tokens=123, output_tokens=7)))
    path = logs / 'rollout-11111111-1111-4111-8111-111111111111.jsonl'
    path.write_text(json.dumps(event) + '\n', encoding='utf-8')


if __name__ == '__main__':
    if len(sys.argv) == 3:
        exercise(Path(sys.argv[1]), sys.argv[2] == 'reopen')
    else:
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as directory:
            seed(Path(directory))
            for stage in ('launch', 'reopen'):
                subprocess.run([sys.executable, __file__, directory, stage], check=True, timeout=35)
            print('Desktop smoke test passed')
