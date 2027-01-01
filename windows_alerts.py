"""Native settings for the Windows tray reminders."""
import ctypes
from ctypes import wintypes

from System import Decimal
from System.Drawing import Color, ContentAlignment, Font, FontStyle, GraphicsUnit, Pen, Size, SolidBrush
from System.Drawing.Drawing2D import SmoothingMode
from System.Windows import Forms

from windows_drawing import Palette, draw_text, fade_in, rounded, rounded_surface, surface_outline


class AlertSettings:
    def __init__(self, tray):
        zh = tray.chinese
        state = tray.state
        form = self.form = Forms.Form()
        form.Text = '用量提醒' if zh else 'Usage alerts'
        form.Icon = tray.form.Icon
        native = Forms.SystemInformation.HighContrast
        colors = Palette(tray)
        form.AccessibleName = form.Text
        form.AutoScaleMode = getattr(Forms.AutoScaleMode, 'None')
        form.FormBorderStyle = (Forms.FormBorderStyle.FixedDialog if native else
                                getattr(Forms.FormBorderStyle, 'None'))
        form.MaximizeBox = form.MinimizeBox = False
        form.StartPosition = Forms.FormStartPosition.CenterScreen
        graphics = tray.form.CreateGraphics()
        try:
            scale = graphics.DpiX / 96
        finally:
            graphics.Dispose()

        def px(n):
            return round(n * scale)

        def control(kind, text, x, y, w, h):
            item = kind()
            item.Text = text
            item.SetBounds(*map(px, (x, y, w, h)))
            form.Controls.Add(item)
            return item

        form.ClientSize = Size(px(472), px(322))
        form.Font = Font('Microsoft YaHei UI' if zh else 'Segoe UI', px(14), GraphicsUnit.Pixel)
        heading = control(Forms.Label, form.Text, 24, 17, 240, 36)
        heading.Font = Font(form.Font.FontFamily, px(21), FontStyle.Bold, GraphicsUnit.Pixel)
        status = control(Forms.Label, '', 269, 17, 179 if native else 132, 36)
        status.TextAlign = ContentAlignment.MiddleRight
        heading.TextAlign = ContentAlignment.MiddleLeft

        def paint_stepper(item, event):
            g = event.Graphics
            g.Clear(colors.soft)
            g.SmoothingMode = SmoothingMode.AntiAlias
            x, y = item.Width // 2, item.Height // 2
            with Pen(colors.muted, max(1.2, scale)) as pen:
                for sign in (-1, 1):
                    mid = y + sign * (y // 2)
                    for dx in (-px(3), px(3)):
                        g.DrawLine(pen, x + dx, mid - sign * px(1), x, mid + sign * px(2))

        def rule(y, title, enabled, initial, maximum):
            check = control(Forms.CheckBox, title, 24, y, 224, 44)
            check.Checked = enabled
            number = control(Forms.NumericUpDown, '', 270, y, 166, 32)
            number.AccessibleName = title
            number.Maximum = Decimal.Parse(str(maximum))
            number.Minimum = Decimal(1)
            number.Value = Decimal.Parse(str(initial))
            number.ThousandsSeparator = True
            number.Enabled = enabled
            if not native:
                number.BorderStyle = getattr(Forms.BorderStyle, 'None')
                number.TextAlign = Forms.HorizontalAlignment.Right
                number.BackColor = colors.soft
                number.ForeColor = colors.ink
                for child in number.Controls:
                    if not isinstance(child, Forms.TextBoxBase):
                        child.Paint += paint_stepper

            # WinForms adjusts the numeric editor height after applying font and borders.
            def align(*_):
                number.Top = check.Top + (check.Height - number.Height) // 2

            def changed(*_):
                number.Enabled = check.Checked
                form.Invalidate()

            align()
            number.SizeChanged += align
            form.Shown += align
            check.CheckedChanged += changed
            return check, number

        self.tokens, self.limit = rule(68, 'Token 总量达到' if zh else 'Total tokens reach',
                                       state['token_alert'], state['token_limit'], 999999999999)
        self.hit, self.minimum = rule(124, '缓存命中率低于 (%)' if zh else 'Cache hit rate below (%)',
                                       state['hit_alert'], state['hit_limit'], 100)

        def summary(*_):
            count = int(self.tokens.Checked) + int(self.hit.Checked)
            status.Text = (f'已开启 {count} 项' if zh else f'{count} enabled') if count else ('提醒已关闭' if zh else 'Alerts off')
            if not native:
                status.ForeColor = colors.green if count else colors.muted

        self.tokens.CheckedChanged += summary
        self.hit.CheckedChanged += summary
        summary()
        note = ('按本地日期汇总全部会话，每项每天最多提醒一次。\n留在托盘时仍会检查用量。' if zh else
                'All sessions combined. One alert per rule per local day.\nMonitoring continues in the tray.')
        hint = control(Forms.Label, note, 24, 183, 424, 58)
        hint.TextAlign = ContentAlignment.MiddleLeft
        self.test = control(Forms.Button, '测试通知' if zh else 'Test notification', 24, 258, 144, 40)
        self.test.Click += lambda *_: tray.notify('这是一条测试通知。' if zh else 'This is a test notification.')
        cancel = control(Forms.Button, '取消' if zh else 'Cancel', 246, 258, 96, 40)
        cancel.DialogResult = Forms.DialogResult.Cancel
        save = control(Forms.Button, '保存' if zh else 'Save', 352, 258, 96, 40)
        save.DialogResult = Forms.DialogResult.OK
        form.AcceptButton, form.CancelButton = save, cancel
        if native:
            return

        form.BackColor, form.ForeColor = colors.surface, colors.ink
        self.close = control(Forms.Button, '×', 412, 15, 36, 36)
        self.close.AccessibleName = '关闭' if zh else 'Close'
        self.close.DialogResult = Forms.DialogResult.Cancel

        def drag(sender, event):
            if event.Button == Forms.MouseButtons.Left:
                ctypes.windll.user32.ReleaseCapture()
                # Delegate dragging and screen-edge behavior to the Windows caption handler.
                ctypes.windll.user32.SendMessageW(wintypes.HWND(form.Handle.ToInt64()), 0xA1, 2, 0)

        for item in (heading, status):
            item.MouseDown += drag
        hint.ForeColor = colors.muted

        def text(sender, event):
            event.Graphics.Clear(colors.surface)
            right = sender == status
            draw_text(event.Graphics, sender.Text, sender.Font, sender.ForeColor,
                      sender.Width if right else 0, sender.Height / 2, 'right' if right else 'left')

        for label in (heading, status, hint):
            label.Paint += text
        rounded_surface(form, px, 20)

        def panel(_, event):
            g = event.Graphics
            surface_outline(g, form, px, 20, colors.line)
            with Pen(colors.line) as pen:
                g.DrawLine(pen, px(24), px(58), px(448), px(58))
            for check, number in ((self.tokens, self.limit), (self.hit, self.minimum)):
                top = check.Top + (check.Height - px(38)) // 2
                with rounded(px(258), top, px(190), px(38), px(10)) as field:
                    with SolidBrush(colors.soft) as brush:
                        g.FillPath(brush, field)
                    if number.ContainsFocus:
                        with Pen(colors.accent, 1.5 * scale) as pen:
                            g.DrawPath(pen, field)

        form.Paint += panel

        keyboard = True

        def input_mode(sender, event):
            nonlocal keyboard
            keyboard = isinstance(event, Forms.PreviewKeyDownEventArgs)
            sender.Invalidate()

        def paint(item, event):
            g = event.Graphics
            g.Clear(colors.surface)
            g.SmoothingMode = SmoothingMode.AntiAlias
            hover = item.ClientRectangle.Contains(item.PointToClient(Forms.Cursor.Position))
            mid = item.Height / 2
            if item == self.close:
                with SolidBrush(colors.hover if hover else colors.soft) as brush:
                    g.FillEllipse(brush, px(3), px(3), px(30), px(30))
                with Pen(colors.ink if hover else colors.muted, 1.7 * scale) as pen:
                    g.DrawLine(pen, px(13), px(13), px(23), px(23))
                    g.DrawLine(pen, px(23), px(13), px(13), px(23))
                if item.Focused and keyboard:
                    with Pen(colors.accent, 1.5 * scale) as pen:
                        g.DrawEllipse(pen, px(1), px(1), px(34), px(34))
                return
            if isinstance(item, Forms.CheckBox):
                top = (item.Height - px(22)) // 2
                with rounded(px(3), top, px(38), px(22), px(11)) as track:
                    with SolidBrush(colors.primary if item.Checked else colors.muted) as brush:
                        g.FillPath(brush, track)
                with SolidBrush(Color.White) as brush:
                    g.FillEllipse(brush, px(22 if item.Checked else 6), top + px(3), px(16), px(16))
                draw_text(g, item.Text, form.Font, colors.ink, px(51), mid)
                if item.Focused and keyboard:
                    with rounded(1, top - px(3), px(44) - 2, px(28), px(14)) as path, Pen(colors.accent) as pen:
                        g.DrawPath(pen, path)
                return
            bg = colors.primary if item == save else colors.soft
            if hover:
                bg = Forms.ControlPaint.Dark(bg, .12) if item == save else colors.hover
            with rounded(0, 0, item.Width, item.Height, px(11)) as path, SolidBrush(bg) as brush:
                g.FillPath(brush, path)
            draw_text(g, item.Text, form.Font, Color.White if item == save else colors.ink,
                      item.Width / 2, mid, 'center')
            if item.Focused and keyboard:
                margin = px(3)
                with rounded(margin, margin, item.Width - 2 * margin, item.Height - 2 * margin, px(9)) as shape:
                    with Pen(Color.White if item == save else colors.accent, 1.5 * scale) as pen:
                        g.DrawPath(pen, shape)

        def redraw(sender, _):
            sender.Invalidate()

        def field_focus(*_):
            form.Invalidate()

        for number in (self.limit, self.minimum):
            number.PreviewKeyDown += input_mode
            number.Enter += field_focus
            number.Leave += field_focus
        for item in (self.tokens, self.hit, self.test, cancel, save, self.close):
            item.Cursor = Forms.Cursors.Hand
            item.FlatStyle = Forms.FlatStyle.Flat
            item.Paint += paint
            item.PreviewKeyDown += input_mode
            item.MouseDown += input_mode
            item.MouseEnter += redraw
            item.MouseLeave += redraw
            item.GotFocus += redraw
            item.LostFocus += redraw
        fade_in(form)

    def values(self):
        return dict(token_alert=self.tokens.Checked, hit_alert=self.hit.Checked,
                    token_limit=Decimal.ToInt64(self.limit.Value), hit_limit=Decimal.ToInt32(self.minimum.Value))
