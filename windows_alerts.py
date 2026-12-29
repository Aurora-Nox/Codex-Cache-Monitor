"""Native settings for the Windows tray reminders."""
from System import Decimal
from System.Drawing import Size, Font, FontStyle, GraphicsUnit, Color
from System.Windows import Forms


class AlertSettings:
    def __init__(self, tray):
        zh = tray.chinese
        state = tray.state
        form = self.form = Forms.Form()
        form.Text = '用量提醒' if zh else 'Usage alerts'
        form.Icon = tray.form.Icon
        form.FormBorderStyle = Forms.FormBorderStyle.FixedDialog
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

        def rule(y, title, enabled, initial, maximum):
            check = control(Forms.CheckBox, title, 22, y, 244, 32)
            check.Checked = enabled
            number = control(Forms.NumericUpDown, '', 272, y + 3, 166, 30)
            number.AccessibleName = title
            number.Maximum = Decimal.Parse(str(maximum))
            number.Minimum = Decimal(1)
            number.Value = Decimal.Parse(str(initial))
            number.ThousandsSeparator = True
            number.Enabled = enabled
            def changed(*_):
                number.Enabled = check.Checked
            check.CheckedChanged += changed
            return check, number

        form.ClientSize = Size(px(460), px(285))
        form.Font = Font('Microsoft YaHei UI' if zh else 'Segoe UI', px(14), GraphicsUnit.Pixel)
        form.BackColor = Color.White
        heading = control(Forms.Label, '今日用量' if zh else 'Today’s usage', 20, 18, 240, 32)
        heading.Font = Font(form.Font.FontFamily, px(19), FontStyle.Bold, GraphicsUnit.Pixel)
        heading.ForeColor = Color.FromArgb(25, 45, 75)
        status = control(Forms.Label, '', 266, 22, 172, 24)
        from System.Drawing import ContentAlignment
        status.TextAlign = ContentAlignment.MiddleRight
        def summary(*_):
            count = int(self.tokens.Checked) + int(self.hit.Checked)
            status.Text = (f'已开启 {count} 项' if zh else f'{count} enabled') if count else ('提醒已关闭' if zh else 'Alerts off')
            status.ForeColor = Color.Teal if count else Color.DimGray
        self.tokens, self.limit = rule(62, 'Token 总量达到' if zh else 'Total tokens reach',
                                       state['token_alert'], state['token_limit'], 999999999999)
        self.hit, self.minimum = rule(108, '缓存命中率低于 (%)' if zh else 'Cache hit rate below (%)',
                                       state['hit_alert'], state['hit_limit'], 100)
        self.tokens.CheckedChanged += summary
        self.hit.CheckedChanged += summary
        summary()
        note = ('按本地日期统计所有会话，每项每天最多提醒一次。\n程序在托盘运行时也会检查。' if zh else
                'Across all sessions, once per rule per local day. Checks continue while the app runs in the tray.')
        hint = control(Forms.Label, note, 20, 157, 420, 55)
        hint.ForeColor = Color.DimGray
        self.test = control(Forms.Button, '测试通知' if zh else 'Test notification', 20, 228, 144, 36)
        self.test.Click += lambda *_: tray.notify('这是一条测试通知。' if zh else 'This is a test notification.')
        cancel = control(Forms.Button, '取消' if zh else 'Cancel', 244, 228, 92, 36)
        cancel.DialogResult = Forms.DialogResult.Cancel
        save = control(Forms.Button, '保存' if zh else 'Save', 346, 228, 92, 36)
        save.DialogResult = Forms.DialogResult.OK
        save.FlatStyle = Forms.FlatStyle.Flat
        save.BackColor = Color.FromArgb(29, 91, 181)
        save.ForeColor = Color.White
        form.AcceptButton = save
        form.CancelButton = cancel

    def values(self):
        return dict(token_alert=self.tokens.Checked, hit_alert=self.hit.Checked,
                    token_limit=Decimal.ToInt64(self.limit.Value), hit_limit=Decimal.ToInt32(self.minimum.Value))
