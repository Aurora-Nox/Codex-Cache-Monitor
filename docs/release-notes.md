## v2.1.3 · 大屏布局与托盘菜单 / Wide layouts and tray menus

- **全局概览**　大屏下，趋势图会根据可用宽度和高度调整比例。核心指标、筛选按钮和排行榜间距同步优化。已手动调整的侧栏宽度会保留，双击分隔线即可恢复自动调整。
- **Windows 桌面版**　托盘和悬浮窗的右键菜单跟随面板主题。常用操作按用途分组，点击区域更大，右侧勾选标记显示已开启的选项。启动时若系统启用了高对比度，菜单沿用 Windows 原生外观。

- **Overview**　The chart uses the available width and height on larger screens. Metrics, filters and rankings have more balanced spacing. Your preferred sidebar width is preserved. Double-click the divider to resume automatic sizing.
- **Windows desktop**　The tray and floating monitor share a menu that follows the dashboard theme. Commands are grouped, with larger targets and checkmarks on the right. Starting the app in high contrast retains standard Windows styling.

![Windows tray menu](https://raw.githubusercontent.com/Aurora-Nox/Codex-Cache-Monitor/v2.1.3/docs/tray-menu.png)

## Windows 桌面版

下载 **codex-cache-monitor-desktop-windows-x64.exe**，需要 Microsoft Edge WebView2 运行时。升级前请先从旧版托盘菜单退出。双击打开独立窗口，右键托盘图标可开启悬浮窗、登录自启动或每日用量提醒。默认关闭自启动与提醒。悬浮窗显示今天的输入与输出总量、加权缓存命中率和最近记录的模型。

## Browser dashboard

The Windows desktop build adds a native window, tray controls, a floating monitor and optional daily alerts. Exit older desktop builds from the tray before upgrading. The other three downloads run the browser dashboard on Windows x64, Linux x64 and macOS ARM64. Start with `--open` to open the dashboard. On Linux and macOS, mark the downloaded file executable first.

浏览器版仍支持 Windows x64、Linux x64 和 macOS ARM64。桌面功能仅限 Windows，托盘及提醒支持中英文，仪表盘支持 60 种语言。校验值见 `SHA256SUMS.txt`。
