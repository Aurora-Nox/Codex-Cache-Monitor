"""Style the Windows notification menu without replacing its input or accessibility."""
from System.Drawing import Color, Font, GraphicsUnit, Pen, Region, Size, SolidBrush
from System.Drawing.Drawing2D import GraphicsPath, LineCap, LineJoin, SmoothingMode
from System.Drawing.Text import TextRenderingHint
from System.Windows import Forms

from windows_drawing import rounded


# Icons are drawn on an 18-unit grid. Commands are keyed by item, never translated text.
STROKES = {
    'open': [(2, 7, 16, 7), (7, 7, 7, 15)],
    'hide': [(6, 11, 12, 11)],
    'pin': [(6, 2, 12, 2), (7, 2, 6, 8), (11, 2, 12, 8), (6, 8, 3, 11),
            (12, 8, 15, 11), (3, 11, 15, 11), (9, 11, 9, 16)],
    'tray': [(9, 2, 9, 11), (5, 7, 9, 11), (13, 7, 9, 11), (2, 11, 2, 15),
             (2, 15, 16, 15), (16, 15, 16, 11)],
    'startup': [(9, 15, 9, 6), (5, 10, 9, 6), (13, 10, 9, 6), (3, 2, 15, 2)],
    'exit': [(9, 1, 9, 9)],
}


def draw_icon(g, key, color, x, y, scale):
    state = g.Save()
    try:
        g.TranslateTransform(float(x), float(y))
        g.ScaleTransform(scale, scale)
        with Pen(color, 1.5) as pen:
            pen.StartCap = pen.EndCap = LineCap.Round
            pen.LineJoin = LineJoin.Round
            if key in ('open', 'float', 'hide'):
                with rounded(2, 3, 14, 12, 2) as frame:
                    g.DrawPath(pen, frame)
                if key == 'float':
                    with SolidBrush(color) as brush, rounded(8, 8, 6, 5, 1) as tile:
                        g.FillPath(brush, tile)
            elif key == 'exit':
                g.DrawArc(pen, 2.5, 3.0, 13.0, 13.0, -57.0, 294.0)
            elif key == 'alerts':
                with rounded_bell() as bell:
                    g.DrawPath(pen, bell)
                g.DrawArc(pen, 7, 13, 4, 3, 30, 120)
            for line in STROKES.get(key, ()):
                g.DrawLine(pen, *line)
    finally:
        g.Restore(state)


def rounded_bell():
    path = GraphicsPath()
    path.AddBezier(2, 13, 6, 10, 1, 3, 9, 2)
    path.AddBezier(9, 2, 17, 3, 12, 10, 16, 13)
    path.CloseFigure()
    return path


class TrayMenuStyle:
    def __init__(self, tray):
        self.tray = tray
        menu = tray.menu
        self.keys = {tray.open_item: 'open', tray.hide_item: 'hide', tray.float_item: 'float',
                     tray.pin_item: 'pin', tray.alert_item: 'alerts', tray.close_item: 'tray',
                     tray.start_item: 'startup', tray.exit_item: 'exit'}
        self.font = None
        self.scale = 0
        menu.ShowImageMargin = menu.ShowCheckMargin = False
        menu.RenderMode = Forms.ToolStripRenderMode.System
        menu.AutoSize = False
        menu.Paint += self.border
        menu.Opening += self.prepare
        menu.SizeChanged += self.clip
        menu.Disposed += self.dispose
        for item in menu.Items:
            item.AutoSize = False
            item.Paint += self.paint
        self.prepare(menu, None)

    def prepare(self, menu, _):
        tray = self.tray

        def color(light, dark, gray):
            return Color.FromArgb(*bytes.fromhex(gray if tray.graphite else dark if tray.dark else light))

        self.surface = color('FFFFFF', '161C26', '232527')
        self.text = color('18222F', 'F0F4FB', 'F3F4F6')
        self.muted = color('536176', 'ACB8CA', 'B9BDC6')
        self.disabled = color('84909F', '798699', '858B94')
        self.hover = color('EAF1FF', '243650', '343E51')
        self.accent = color('235BCC', '92BDFF', 'A6C7FF')
        self.rule = color('DEE4EC', '303A49', '3A3E44')
        self.exit = color('BC343C', 'FF9798', 'FFA3A3')
        menu.BackColor, menu.ForeColor = self.surface, self.text
        with tray.form.CreateGraphics() as g:
            self.resize(menu, g.DpiX / 96)
        menu.Invalidate()

    def resize(self, menu, scale):
        if self.scale == scale:
            return
        self.scale = scale
        px = self.px
        previous = self.font
        self.font = Font('Microsoft YaHei UI' if self.tray.chinese else 'Segoe UI', px(14), GraphicsUnit.Pixel)
        menu.Font = self.font
        if previous:
            previous.Dispose()
        width = max(px(228), max(Forms.TextRenderer.MeasureText(i.Text, self.font).Width
                                 for i in self.keys) + px(86))
        height = 2 * px(6)
        for item in menu.Items:
            row = px(36 if item in self.keys else 9)
            item.Size = Size(width, row)
            height += row
        # Compensate for the top inset that WinForms applies during layout.
        menu.Items[0].Margin = Forms.Padding(0, max(0, px(6) - menu.Padding.Top), 0, 0)
        menu.Size = Size(width, height)

    def px(self, value):
        return round(value * self.scale)

    def clip(self, menu, _):
        if min(menu.Width, menu.Height) > self.px(30):
            # The system renderer draws a one-pixel rectangular frame last.
            with rounded(1, 1, menu.Width - 2, menu.Height - 2, self.px(14)) as path:
                menu.Region = Region(path)

    def border(self, menu, event):
        g = event.Graphics
        g.SmoothingMode = SmoothingMode.AntiAlias
        with rounded(1, 1, menu.Width - 3, menu.Height - 3, self.px(14)) as path, Pen(self.rule) as pen:
            g.DrawPath(pen, path)

    def paint(self, item, event):
        px, g = self.px, event.Graphics
        w, h = item.Width, item.Height
        with SolidBrush(self.surface) as fill:
            g.FillRectangle(fill, 0, 0, w, h)
        # Repaint side edges inside the clipped menu, including on selection changes.
        menu = self.tray.menu
        with rounded(1, 1 - item.Bounds.Top, w - 3, menu.Height - 3, px(14)) as path, Pen(self.rule) as edge:
            g.SmoothingMode = SmoothingMode.AntiAlias
            g.DrawPath(edge, path)
        key = self.keys.get(item)
        if not key:
            with Pen(self.rule) as pen:
                g.DrawLine(pen, px(17), h // 2, w - px(17), h // 2)
            return
        if item.Selected and item.Enabled:
            highlight = self.hover
            if item.Pressed:
                highlight = Forms.ControlPaint.Dark(self.hover, .08)
            with SolidBrush(highlight) as fill, rounded(px(6), 0, w - 2 * px(6), h, px(9)) as path:
                g.FillPath(fill, path)
        ink = self.exit if key == 'exit' else self.text
        icon = self.exit if key == 'exit' else self.accent if item.Selected or item.Checked else self.muted
        if not item.Enabled:
            ink = icon = self.disabled
        draw_icon(g, key, icon, px(17), (h - px(18)) / 2, self.scale)
        g.TextRenderingHint = TextRenderingHint.AntiAliasGridFit
        size = g.MeasureString(item.Text, self.font)
        with SolidBrush(ink) as brush:
            g.DrawString(item.Text, self.font, brush, float(px(44)), (h - size.Height) / 2)
        if item.Checked:
            with Pen(self.accent, 2 * self.scale) as pen:
                pen.StartCap = pen.EndCap = LineCap.Round
                g.DrawLine(pen, w - px(32), px(18), w - px(28), px(22))
                g.DrawLine(pen, w - px(28), px(22), w - px(20), px(13))

    def dispose(self, *_):
        if self.font:
            self.font.Dispose()
            self.font = None
        self.keys.clear()
        self.tray = None
