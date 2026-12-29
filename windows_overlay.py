"""Native Windows usage widget, created on the existing WinForms thread."""
from threading import Thread
from queue import SimpleQueue

from System.Drawing import Color, ContentAlignment, Font, FontStyle, GraphicsUnit, Point, Size
from System.Windows import Forms

from floating import compact


class Overlay:
    def __init__(self, tray):
        self.tray = tray
        self.state = tray.state
        self.zh = tray.chinese
        self.pending = False
        self.results = SimpleQueue()
        self.drag = None
        self.tip = Forms.ToolTip()
        form = self.form = Forms.Form()
        form.Text = 'Codex Cache Monitor'
        form.ShowInTaskbar = False
        form.TopMost = self.state['pinned']
        form.StartPosition = Forms.FormStartPosition.Manual
        form.FormBorderStyle = getattr(Forms.FormBorderStyle, 'None')
        form.BackColor = Color.FromArgb(22, 27, 37)
        form.Icon = tray.form.Icon
        graphics = tray.form.CreateGraphics()
        try:
            self.scale = graphics.DpiX / 96
        finally:
            graphics.Dispose()
        p = self.px
        form.ClientSize = Size(p(318), p(125))
        form.ContextMenuStrip = tray.menu
        self.bind_drag(form)
        self.dot = self.label('●', 15, 7, 16, 23, 12, '#56D9B2')
        self.title = self.label('CODEX   /   今日' if self.zh else 'CODEX   /   TODAY',
                                33, 7, 160, 23, 11, '#B9C6D9', True)
        self.button('↗', 248, tray.show, '打开监控面板' if self.zh else 'Open dashboard')
        self.close = self.button('×', 280, tray.toggle_float, '隐藏悬浮窗' if self.zh else 'Hide')
        self.label('Token 用量' if self.zh else 'Tokens', 16, 34, 140, 18, 12, '#A9B7CB')
        self.label('缓存命中率' if self.zh else 'Cache hit rate', 177, 34, 132, 18, 12, '#A9B7CB')
        self.total = self.label('—', 14, 51, 153, 32, 25, '#F5F8FF', True)
        self.rate = self.label('—', 175, 51, 132, 32, 25, '#61E4BF', True)
        self.track = self.label('', 17, 89, 284, 3, 1, '#304054')
        self.track.BackColor = Color.FromArgb(49, 62, 82)
        self.fill = Forms.Panel()
        self.fill.BackColor = self.rate.ForeColor
        self.fill.Size = Size(0, self.track.Height)
        self.track.Controls.Add(self.fill)
        self.model = self.label('…', 15, 96, 288, 22, 12, '#B3C7F6')
        self.timer = Forms.Timer()
        self.timer.Interval = 2000
        self.timer.Tick += self.poll
        form.FormClosing += self.closing

    def px(self, n):
        return round(n * self.scale)

    def label(self, text, x, y, w, h, size, color, bold=False):
        item = Forms.Label()
        item.SetBounds(*map(self.px, (x, y, w, h)))
        item.Font = Font('Segoe UI', max(1, self.px(size)), FontStyle.Bold if bold else FontStyle.Regular,
                         GraphicsUnit.Pixel)
        item.ForeColor = Color.FromArgb(int(color[1:3], 16), int(color[3:5], 16), int(color[5:], 16))
        item.TextAlign = ContentAlignment.MiddleLeft
        item.AutoEllipsis = True
        item.UseMnemonic = False
        item.Text = text
        self.form.Controls.Add(item)
        self.bind_drag(item)
        return item

    def button(self, text, left, action, hint):
        item = Forms.Button()
        item.SetBounds(*map(self.px, (left, 4, 30, 28)))
        item.FlatStyle = Forms.FlatStyle.Flat
        item.FlatAppearance.BorderSize = 0
        item.FlatAppearance.MouseOverBackColor = Color.FromArgb(53, 67, 86)
        item.ForeColor = Color.White
        item.Font = Font('Segoe UI', self.px(17), GraphicsUnit.Pixel)
        item.Text = text
        item.AccessibleName = hint
        item.Click += action
        self.tip.SetToolTip(item, hint)
        self.form.Controls.Add(item)
        return item

    def bind_drag(self, item):
        item.MouseDown += self.start_drag
        item.MouseMove += self.move
        item.MouseUp += self.end_drag
        item.DoubleClick += self.tray.show

    def start_drag(self, sender, event):
        if event.Button == Forms.MouseButtons.Left:
            cursor = Forms.Cursor.Position
            self.drag = (cursor.X - self.form.Left, cursor.Y - self.form.Top)

    def move(self, sender, event):
        if self.drag and event.Button == Forms.MouseButtons.Left:
            cursor = Forms.Cursor.Position
            self.form.Location = Point(cursor.X - self.drag[0], cursor.Y - self.drag[1])

    def end_drag(self, *_):
        if self.drag:
            self.drag = None
            self.place(self.form.Left, self.form.Top)
            self.state.update(left=self.form.Left, top=self.form.Top)
            self.tray.persist()

    def place(self, x, y):
        if x is None or y is None:
            area = Forms.Screen.PrimaryScreen.WorkingArea
            x, y = area.Right - self.form.Width - 24, area.Top + 24
        area = Forms.Screen.FromPoint(Point(x, y)).WorkingArea
        self.form.Location = Point(max(area.Left, min(x, area.Right - self.form.Width)),
                                   max(area.Top, min(y, area.Bottom - self.form.Height)))

    def set_visible(self, visible):
        if visible:
            self.place(self.state['left'], self.state['top'])
            self.form.Show()
            self.poll()
            self.timer.Start()
        else:
            self.timer.Stop()
            self.form.Hide()

    def poll(self, *_):
        if not self.results.empty():
            self.render(self.results.get())
            self.pending = False
            self.timer.Interval = 2000
            return
        if not self.pending:
            self.pending = True
            Thread(target=self.read, daemon=True).start()
        self.timer.Interval = 100

    def read(self):
        try:
            data = self.tray.usage()
        except Exception:
            data = None
        self.results.put(data)

    def render(self, data):
        partial = data is None or data['errors']
        self.dot.ForeColor = Color.Orange if partial else self.rate.ForeColor
        self.tip.SetToolTip(self.dot, ('数据可能不完整' if self.zh else 'Data may be incomplete')
                            if partial else ('实时更新' if self.zh else 'Live'))
        rate = data['hit'] if data else None
        self.total.Text = compact(data['tokens']) if data else '—'
        self.tip.SetToolTip(self.total, f"{data['tokens']:,} tokens" if data else '')
        self.rate.Text = f'{rate:.1%}' if rate is not None else '—'
        self.fill.Width = round(self.track.Width * (rate or 0))
        if data is None:
            text = '读取失败，正在重试' if self.zh else 'Read failed · Retrying'
        elif data['model'] is None:
            text = '等待今日请求' if self.zh else 'Waiting for activity today'
        else:
            model = data['model'] or ('未记录' if self.zh else 'Unknown')
            text = ('最近模型   ' if self.zh else 'Latest model   ') + model
        self.model.Text = text
        self.tip.SetToolTip(self.model, text)

    def closing(self, sender, event):
        if event.CloseReason == Forms.CloseReason.UserClosing and not self.tray.exiting:
            event.Cancel = True
            self.tray.toggle_float()

    def dispose(self):
        self.timer.Dispose()
        self.tip.Dispose()
        self.form.Dispose()
