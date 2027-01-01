"""Native Windows usage widget, created on the existing WinForms thread."""

from System.Drawing import ContentAlignment, Font, FontStyle, GraphicsUnit, Point, Size
from System.Windows import Forms

from floating import compact
from windows_drawing import Palette, rounded_surface, surface_outline


class Overlay:
    def __init__(self, tray):
        self.tray = tray
        self.state = tray.state
        self.zh = tray.chinese
        self.drag = None
        self.tip = Forms.ToolTip()
        form = self.form = Forms.Form()
        form.Text = 'Codex Cache Monitor'
        form.ShowInTaskbar = False
        form.TopMost = self.state['pinned']
        form.StartPosition = Forms.FormStartPosition.Manual
        form.FormBorderStyle = getattr(Forms.FormBorderStyle, 'None')
        form.AutoScaleMode = getattr(Forms.AutoScaleMode, 'None')
        form.Icon = tray.form.Icon
        graphics = tray.form.CreateGraphics()
        try:
            self.scale = graphics.DpiX / 96
        finally:
            graphics.Dispose()
        p = self.px
        form.ClientSize = Size(p(318), p(132))
        form.ContextMenuStrip = tray.menu
        self.bind_drag(form)
        self.dot = self.label('●', 15, 7, 16, 23, 12)
        self.title = self.label('CODEX   /   今日' if self.zh else 'CODEX   /   TODAY',
                                33, 7, 160, 23, 11, True)
        self.open = self.button('↗', 248, tray.show, '打开监控面板' if self.zh else 'Open dashboard')
        self.close = self.button('×', 280, tray.toggle_float, '隐藏悬浮窗' if self.zh else 'Hide')
        self.total_label = self.label('Token 用量' if self.zh else 'Tokens', 16, 35, 140, 18, 12)
        self.rate_label = self.label('缓存命中率' if self.zh else 'Cache hit rate', 177, 35, 132, 18, 12)
        self.total = self.label('—', 14, 55, 153, 33, 25, True)
        self.rate = self.label('—', 175, 55, 132, 33, 25, True)
        self.track = self.label('', 17, 92, 284, 4, 1)
        self.fill = Forms.Panel()
        self.fill.Size = Size(0, self.track.Height)
        self.track.Controls.Add(self.fill)
        self.model = self.label('…', 15, 101, 288, 22, 12)
        self.partial = False
        rounded_surface(form, p, 16)
        form.Paint += self.outline
        self.apply_theme()
        form.FormClosing += self.closing

    def outline(self, sender, event):
        surface_outline(event.Graphics, sender, self.px, 16, self.colors.line)

    def apply_theme(self):
        self.colors = colors = Palette(self.tray)
        self.form.BackColor = colors.surface
        self.title.ForeColor = self.rate_label.ForeColor = self.total_label.ForeColor = colors.muted
        self.total.ForeColor = colors.ink
        self.model.ForeColor = colors.accent
        self.rate.ForeColor = self.fill.BackColor = colors.green
        self.track.BackColor = colors.line
        self.dot.ForeColor = colors.orange if self.partial else colors.green
        for button in (self.open, self.close):
            button.ForeColor = colors.ink
            button.FlatAppearance.MouseOverBackColor = colors.hover
        self.form.Invalidate()

    def px(self, n):
        return round(n * self.scale)

    def label(self, text, x, y, w, h, size, bold=False):
        item = Forms.Label()
        item.SetBounds(*map(self.px, (x, y, w, h)))
        item.Font = Font('Segoe UI', max(1, self.px(size)), FontStyle.Bold if bold else FontStyle.Regular,
                         GraphicsUnit.Pixel)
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
        else:
            self.form.Hide()

    def render(self, data):
        if data == getattr(self, '_previous', False):
            return
        self._previous = data
        self.partial = data is None or data['errors']
        self.dot.ForeColor = self.colors.orange if self.partial else self.colors.green
        self.tip.SetToolTip(self.dot, ('数据可能不完整' if self.zh else 'Data may be incomplete')
                            if self.partial else ('实时更新' if self.zh else 'Live'))
        rate = data['hit'] if data else None
        self.total.Text = compact(data['tokens']) if data else '—'
        hint = ('今日输入与输出合计' if self.zh else 'Input + output today')
        self.tip.SetToolTip(self.total, f"{hint}  {data['tokens']:,}" if data else '')
        self.tip.SetToolTip(self.rate, '缓存输入 ÷ 总输入' if self.zh else 'Cached input ÷ total input')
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
        self.tip.Dispose()
        self.form.Dispose()
