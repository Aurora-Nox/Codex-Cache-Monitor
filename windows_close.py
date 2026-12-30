"""Windows close choice, owned by the dashboard so Alt+F4 and the taskbar agree."""
from System.Drawing import Color, Font, FontStyle, GraphicsUnit, Size
from System.Windows import Forms


class ClosePrompt:
    def __init__(self, tray):
        zh = tray.chinese
        form = self.form = Forms.Form()
        form.Icon = tray.form.Icon
        form.Text = tray.form.Text
        form.FormBorderStyle = Forms.FormBorderStyle.FixedDialog
        form.StartPosition = Forms.FormStartPosition.CenterParent
        form.ShowInTaskbar = form.MaximizeBox = form.MinimizeBox = False
        form.AutoScaleMode = getattr(Forms.AutoScaleMode, 'None')
        graphics = tray.form.CreateGraphics()
        try:
            dpi = graphics.DpiX
        finally:
            graphics.Dispose()

        def px(n):
            return round(n * dpi / 96)

        form.Font = Font('Microsoft YaHei UI' if zh else 'Segoe UI', px(14), GraphicsUnit.Pixel)
        form.ClientSize = Size(px(452), px(226))
        dark = tray.dark
        form.BackColor = Color.FromArgb(22, 28, 38) if dark else Color.White
        form.ForeColor = Color.FromArgb(240, 244, 251) if dark else Color.FromArgb(25, 35, 50)

        def add(kind, label, x, y, width, height):
            item = kind()
            item.Text = label
            item.SetBounds(px(x), px(y), px(width), px(height))
            form.Controls.Add(item)
            return item

        heading = add(Forms.Label, '关闭窗口后继续运行？' if zh else 'Keep running in the system tray?',
                      22, 20, 414, 32)
        heading.Font = Font(form.Font.FontFamily, px(19), FontStyle.Bold, GraphicsUnit.Pixel)
        message = ('留在托盘后，悬浮窗和用量提醒会按设置继续运行。\n点击托盘图标可重新打开窗口。'
                   if zh else 'The floating monitor and alerts stay active if enabled. Click the tray icon to reopen the dashboard.')
        hint = add(Forms.Label, message, 22, 60, 408, 52)
        hint.ForeColor = Color.FromArgb(172, 184, 202) if dark else Color.FromArgb(78, 94, 113)
        self.remember = add(Forms.CheckBox, '记住我的选择，可在设置中修改' if zh else
                            'Remember my choice. Change it later in Settings.', 24, 115, 405, 30)

        def button(label, x, width, result):
            item = add(Forms.Button, label, x, 165, width, 39)
            item.DialogResult = result
            item.FlatStyle = Forms.FlatStyle.Flat
            item.FlatAppearance.BorderSize = 0
            item.BackColor = Color.FromArgb(42, 53, 70) if dark else Color.FromArgb(236, 240, 246)
            return item

        self.cancel = button('取消' if zh else 'Cancel', 24, 96, Forms.DialogResult.Cancel)
        self.exit = button('退出程序' if zh else 'Exit app', 168, 106, Forms.DialogResult.No)
        self.tray = button('留在托盘' if zh else 'Keep in tray', 286, 142, Forms.DialogResult.Yes)
        self.tray.BackColor = Color.FromArgb(35, 86, 197)
        self.tray.ForeColor = Color.White
        if Forms.SystemInformation.HighContrast:
            for item in form.Controls:
                item.ResetBackColor()
                item.ResetForeColor()
                if isinstance(item, Forms.Button):
                    item.FlatStyle = Forms.FlatStyle.System
            form.ResetBackColor()
            form.ResetForeColor()
        form.AcceptButton = self.tray
        form.CancelButton = self.cancel
        form.ActiveControl = self.tray
