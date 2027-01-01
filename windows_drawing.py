"""Shared drawing primitives for the Windows desktop controls."""
import ctypes

from System.Drawing import Color, Pen, Region, SolidBrush
from System.Drawing.Drawing2D import GraphicsPath, SmoothingMode
from System.Drawing.Text import TextRenderingHint
from System.Windows import Forms


def rounded(x, y, width, height, radius):
    path = GraphicsPath()
    d = radius * 2
    for left, top, angle in ((x, y, 180), (x + width - d, y, 270),
                             (x + width - d, y + height - d, 0), (x, y + height - d, 90)):
        path.AddArc(left, top, d, d, angle, 90)
    path.CloseFigure()
    return path


class Palette:
    """Shared desktop colors. Keep native system controls in high contrast."""

    def __init__(self, tray):
        dark = getattr(tray, 'dark', False)
        gray = getattr(tray, 'graphite', False)

        def tone(light, night, graphite):
            return Color.FromArgb(*bytes.fromhex(graphite if gray else night if dark else light))

        self.surface = tone('ffffff', '161c26', '232527')
        self.ink = tone('18222f', 'f0f4fb', 'f3f4f6')
        self.muted = tone('536176', 'acb8ca', 'b9bdc6')
        self.line = tone('dae1eb', '394455', '44484e')
        self.soft = tone('f2f5f9', '202935', '303336')
        self.hover = tone('e5ebf4', '303d50', '3b4149')
        self.accent = tone('235bcc', '92bdff', 'a6c7ff')
        self.primary = tone('245bd7', '3365d7', '355fb7')
        self.green = tone('007760', '59dfbe', '79d8b7')
        self.orange = tone('b64713', 'ffb285', 'ffb586')


def rounded_surface(form, px, radius):
    """Apply the shape once. The caller can change the fill and outline colors."""
    with rounded(0, 0, form.Width, form.Height, px(radius)) as edge:
        form.Region = Region(edge)


def surface_outline(g, form, px, radius, tint):
    g.SmoothingMode = SmoothingMode.AntiAlias
    with rounded(0, 0, form.Width - 1, form.Height - 1, px(radius)) as edge, Pen(tint) as pen:
        g.DrawPath(pen, edge)


def draw_text(g, text, font, tint, x, y, aligned='left'):
    g.TextRenderingHint = TextRenderingHint.AntiAliasGridFit
    size = g.MeasureString(text, font)
    if aligned == 'center':
        x -= size.Width / 2
    elif aligned == 'right':
        x -= size.Width
    with SolidBrush(tint) as brush:
        g.DrawString(text, font, brush, float(x), y - size.Height / 2)


def fade_in(form):
    # SPI_GETCLIENTAREAANIMATION. High contrast uses standard controls above.
    enabled = ctypes.c_int()
    if (ctypes.windll.user32.SystemParametersInfoW(0x1042, 0, ctypes.byref(enabled), 0)
            and enabled.value):
        from System.Diagnostics import Stopwatch
        timer = Forms.Timer()
        timer.Interval = 15
        clock = Stopwatch()

        def fade(*_):
            t = min(1, clock.ElapsedMilliseconds / 140)
            form.Opacity = 1 - .32 * (1 - t) ** 3
            if t >= 1:
                timer.Stop()

        def start(*_):
            clock.Start()
            timer.Start()

        form.Opacity = .68
        timer.Tick += fade
        form.Shown += start
        form.Disposed += lambda *_: timer.Dispose()
