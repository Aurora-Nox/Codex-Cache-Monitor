"""Modal close chooser. Native controls retain focus, shortcuts and dialog results."""
import ctypes

from System.Drawing import Color, Font, FontStyle, GraphicsUnit, Pen, Region, Size, SolidBrush
from System.Drawing.Text import TextRenderingHint
from System.Drawing.Drawing2D import LineCap, SmoothingMode
from System.Windows import Forms

from windows_drawing import rounded


class ClosePrompt:
    def __init__(self, tray):
        zh, dark = tray.chinese, tray.dark
        form = self.form = Forms.Form()
        form.Icon, form.Text = tray.form.Icon, tray.form.Text
        form.StartPosition = Forms.FormStartPosition.CenterParent
        form.ShowInTaskbar = form.MaximizeBox = form.MinimizeBox = False
        form.AutoScaleMode = getattr(Forms.AutoScaleMode, 'None')
        graphics = tray.form.CreateGraphics()
        try:
            scale = graphics.DpiX / 96
        finally:
            graphics.Dispose()

        def px(n):
            return round(n * scale)

        def color(day, night, gray=None):
            value = gray if gray and getattr(tray, 'graphite', False) else night if dark else day
            return Color.FromArgb(*bytes.fromhex(value))

        surface = color('ffffff', '161c26', '232527')
        ink = color('172331', 'f0f4fb')
        secondary = color('566577', 'aebcce')
        accent = color('235bcc', '92bdff')
        line = color('dae1eb', '394455')
        family = 'Microsoft YaHei UI' if zh else 'Segoe UI'
        form.Font = Font(family, px(14), GraphicsUnit.Pixel)
        form.ClientSize = Size(px(424), px(286))
        title = '关闭窗口' if zh else 'Close window'
        form.AccessibleName = title
        high_contrast = Forms.SystemInformation.HighContrast
        form.FormBorderStyle = (Forms.FormBorderStyle.FixedDialog if high_contrast else
                                getattr(Forms.FormBorderStyle, 'None'))
        heading = Forms.Label()
        heading.Text = title
        heading.Font = Font(family, px(21), FontStyle.Bold, GraphicsUnit.Pixel)
        heading.SetBounds(px(25), px(20), px(320), px(35))
        form.Controls.Add(heading)

        def add(kind, label, x, y, width, height):
            item = kind()
            item.Text = item.AccessibleName = label
            item.SetBounds(px(x), px(y), px(width), px(height))
            item.Cursor = Forms.Cursors.Hand
            form.Controls.Add(item)
            return item

        self.tray = add(Forms.Button, '留在托盘' if zh else 'Keep in tray', 18, 67, 388, 72)
        self.exit = add(Forms.Button, '退出程序' if zh else 'Exit app', 18, 147, 388, 72)
        self.tray.AccessibleDescription = ('继续监控，点击托盘图标即可返回' if zh else
                                           'Keep running. Click the tray icon to return.')
        self.exit.AccessibleDescription = ('停止监控、悬浮窗和用量提醒' if zh else
                                           'Stop monitoring, the widget and alerts.')
        self.remember = add(Forms.CheckBox, '记住我的选择' if zh else 'Remember my choice',
                            18, 232, 388, 40)
        self.cancel = add(Forms.Button, '取消' if zh else 'Cancel', 366, 16, 40, 40)
        self.remember.AccessibleDescription = '可在设置中修改' if zh else 'Change in Settings'
        self.tray.DialogResult = Forms.DialogResult.Yes
        self.exit.DialogResult = Forms.DialogResult.No
        self.cancel.DialogResult = Forms.DialogResult.Cancel
        form.AcceptButton, form.CancelButton = self.tray, self.cancel
        form.ActiveControl = self.tray
        if high_contrast:
            self.remember.Text += '  ·  ' + self.remember.AccessibleDescription
            self.cancel.SetBounds(px(322), px(15), px(84), px(38))
            return

        form.BackColor, form.ForeColor = surface, ink
        with rounded(0, 0, form.Width, form.Height, px(20)) as edge:
            form.Region = Region(edge)

        def outline(_, event):
            g = event.Graphics
            g.SmoothingMode = SmoothingMode.AntiAlias
            with rounded(0, 0, form.Width - 1, form.Height - 1, px(20)) as path, Pen(line) as pen:
                g.DrawPath(pen, path)

        form.Paint += outline
        label_font = Font(family, px(16), FontStyle.Bold, GraphicsUnit.Pixel)
        note_font = Font(family, px(13), GraphicsUnit.Pixel)

        def paint_text(g, value, font, tint, x, y, height, right=False):
            g.TextRenderingHint = TextRenderingHint.AntiAliasGridFit
            size = g.MeasureString(value, font)
            left = px(x) - size.Width if right else px(x)
            with SolidBrush(tint) as brush:
                g.DrawString(value, font, brush, float(left), px(y) + (px(height) - size.Height) / 2)

        def paint_title(_, event):
            event.Graphics.Clear(surface)
            paint_text(event.Graphics, title, heading.Font, ink, 0, 0, 35)

        heading.Paint += paint_title

        def fill(g, tint, x, y, w, h, radius):
            with SolidBrush(tint) as brush, rounded(px(x), px(y), px(w), px(h), px(radius)) as path:
                g.FillPath(brush, path)

        def stroke(g, tint, *lines):
            with Pen(tint, 1.7 * scale) as pen:
                pen.StartCap = pen.EndCap = LineCap.Round
                for x, y, xx, yy in lines:
                    g.DrawLine(pen, px(x), px(y), px(xx), px(yy))

        # Pointer clicks already have hover/pressed feedback. Restore focus
        # cues on keyboard input, including Tab before WinForms moves focus.
        keyboard = True

        def input_mode(sender, event):
            nonlocal keyboard
            show = isinstance(event, Forms.PreviewKeyDownEventArgs)
            if keyboard != show:
                keyboard = show
                sender.Invalidate()

        def paint(item, event):
            g = event.Graphics
            g.Clear(surface)
            g.SmoothingMode = SmoothingMode.AntiAlias
            hover = item.ClientRectangle.Contains(item.PointToClient(Forms.Cursor.Position))
            down = hover and item.Capture
            ring = keyboard and item.Focused
            if item == self.cancel:
                fill(g, color('e4eaf1', '303b4b') if hover else color('f1f4f7', '222b38'),
                     5, 5, 30, 30, 15)
                stroke(g, ink if hover else secondary, (15, 15, 25, 25), (25, 15, 15, 25))
            elif item == self.remember:
                # Keep the whole row clickable but focus only the checkbox.
                checked = item.Checked
                side = px(18)
                x, y = px(10), (item.Height - side) // 2
                with rounded(x, y, side, side, px(5)) as box:
                    if checked:
                        with SolidBrush(accent) as brush:
                            g.FillPath(brush, box)
                        with Pen(surface, 1.7 * scale) as pen:
                            pen.StartCap = pen.EndCap = LineCap.Round
                            g.DrawLine(pen, x + px(5), y + px(9), x + px(8), y + px(12))
                            g.DrawLine(pen, x + px(8), y + px(12), x + px(14), y + px(6))
                    else:
                        with Pen(accent if hover or ring else secondary, 1.5 * scale) as pen:
                            g.DrawPath(pen, box)
                if ring:
                    gap = px(4)
                    with rounded(x - gap, y - gap, side + 2 * gap, side + 2 * gap, px(8)) as focus:
                        with Pen(accent, 1.5 * scale) as pen:
                            g.DrawPath(pen, focus)
                paint_text(g, item.Text, form.Font, ink, 36, 0, 40)
                paint_text(g, item.AccessibleDescription, note_font, secondary, 380, 0, 40, right=True)
            else:
                keep = item == self.tray
                tint = accent if keep else secondary
                normal = color('edf4ff', '1c2e47', '2c3649') if keep else color('f4f6f9', '202834', '303336')
                over = color('dfecff', '243c5b') if keep else color('ebeff4', '293444', '3a3c40')
                fill(g, over if hover else normal, 0, 0, 388, 72, 14)
                if down:
                    fill(g, Color.FromArgb(32, tint), 0, 0, 388, 72, 14)
                fill(g, color('d9e8ff', '283f60') if keep else color('e6ebf2', '303c4c', '41444a'),
                     15, 16, 40, 40, 13)
                if keep:
                    stroke(g, tint, (35, 26, 35, 37), (31, 33, 35, 37), (39, 33, 35, 37),
                           (26, 37, 26, 43), (26, 43, 44, 43), (44, 43, 44, 37))
                else:
                    with Pen(tint, 1.8 * scale) as pen:
                        g.DrawArc(pen, px(26), px(27), px(18), px(18), -56, 292)
                    stroke(g, tint, (35, 25, 35, 35))
                paint_text(g, item.Text, label_font, ink, 68, 11, 25)
                paint_text(g, item.AccessibleDescription, note_font, secondary, 68, 36, 23)
                stroke(g, tint, (365, 31, 370, 36), (370, 36, 365, 41))
            if ring and item != self.remember:
                inset = max(1, px(1))
                with Pen(accent, 1.5 * scale) as pen:
                    if item == self.cancel:
                        g.DrawEllipse(pen, inset, inset, item.Width - 2 * inset, item.Height - 2 * inset)
                    else:
                        with rounded(inset, inset, item.Width - 2 * inset, item.Height - 2 * inset, px(14)) as path:
                            g.DrawPath(pen, path)

        def redraw(sender, _):
            sender.Invalidate()

        for item in (self.tray, self.exit, self.remember, self.cancel):
            item.FlatStyle = Forms.FlatStyle.Flat
            item.Paint += paint
            item.GotFocus += redraw
            item.LostFocus += redraw
            item.MouseEnter += redraw
            item.MouseLeave += redraw
            item.PreviewKeyDown += input_mode
            item.MouseDown += input_mode
            item.MouseDown += redraw
            item.MouseUp += redraw
        self.remember.CheckedChanged += redraw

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

        def cleanup(*_):
            label_font.Dispose()
            note_font.Dispose()

        form.Disposed += cleanup
