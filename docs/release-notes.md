## V2.1.0

概览和会话分析共用一行核心指标。点击「会话」可收起侧栏，点击排行旁的数量可展开前五项之外的记录。选择会话标题旁的区间可切换日期，点击请求时间可查看完整标记、输入变化、输出和分组估算。

Overview and session analysis share a summary strip. Collapse the sidebar, expand the top five rankings or choose a range next to the session title. Select any request timestamp to inspect its flags, input changes, output and group estimates.

本次还修复了自选日期填反时遗漏首尾记录的问题。单侧日期筛选会显示已选日期。Windows 窗口控制按钮已整合到顶栏。

Reversed date ranges now include both full days. One-sided filters show their date, and Windows desktop controls are integrated into the top bar.

## Windows 桌面版

下载 **codex-cache-monitor-desktop-windows-x64.exe**，需要 Microsoft Edge WebView2 运行时。升级前请先从旧版托盘菜单退出。双击打开独立窗口，右键托盘图标可开启悬浮窗、登录自启动或每日用量提醒。默认关闭自启动与提醒。悬浮窗显示今天的输入与输出总量、加权缓存命中率和最近记录的模型。

## Browser dashboard

The Windows desktop build adds a native window, tray controls, a floating monitor and optional daily alerts. Exit older desktop builds from the tray before upgrading. The other three downloads run the browser dashboard on Windows x64, Linux x64 and macOS ARM64. Start with `--open` to open the dashboard. On Linux and macOS, mark the downloaded file executable first.

浏览器版仍支持 Windows x64、Linux x64 和 macOS ARM64。桌面功能仅限 Windows，托盘及提醒支持中英文，仪表盘支持 60 种语言。校验值见 `SHA256SUMS.txt`。
