## v2.1.4 · 用量提醒与界面对齐 / Usage alerts and layout fixes

- **Windows 桌面版**　用量提醒和悬浮窗跟随面板主题。提醒窗口的开关和阈值框在高缩放下保持对齐，悬浮窗的标签和数字有了独立间距。关闭弹窗的键盘焦点框只围住「记住我的选择」的复选框。
- **全平台**　侧栏缩窄后仍可看到排序文字和箭头。分组编辑器为起止序号和价格留出更多空间，修复多语言表头溢出和设置页对齐问题。

- **Windows desktop**　Usage alerts and the floating monitor follow the dashboard theme. Alert fields and floating metrics stay aligned at higher display scales. Keyboard focus in the close prompt now outlines the checkbox alone.
- **All platforms**　Narrow sidebars keep the sort label and arrow visible. The group editor makes room for request numbers and prices. Long labels fit better in table headers and settings.

![Windows usage alerts](https://raw.githubusercontent.com/Aurora-Nox/Codex-Cache-Monitor/v2.1.4/docs/usage-alerts.png)

## Windows 桌面版

下载 **codex-cache-monitor-desktop-windows-x64.exe**，需要 Microsoft Edge WebView2 运行时。升级前请先从旧版托盘菜单退出。双击打开独立窗口，右键托盘图标可开启悬浮窗、登录自启动或每日用量提醒。默认关闭自启动与提醒。悬浮窗显示今天的输入与输出总量、加权缓存命中率和最近记录的模型。

## Browser dashboard

The Windows desktop build adds a native window, tray controls, a floating monitor and optional daily alerts. Exit older desktop builds from the tray before upgrading. The other three downloads run the browser dashboard on Windows x64, Linux x64 and macOS ARM64. Start with `--open` to open the dashboard. On Linux and macOS, mark the downloaded file executable first.

浏览器版仍支持 Windows x64、Linux x64 和 macOS ARM64。桌面功能仅限 Windows，托盘及提醒支持中英文，仪表盘支持 60 种语言。校验值见 `SHA256SUMS.txt`。
