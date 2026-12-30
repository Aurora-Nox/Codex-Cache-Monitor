## v2.1.2 · 关闭偏好与用量对比 / Close preferences and usage comparisons

- **Windows 桌面版**　点击 × 时可以选择留在托盘、退出程序或取消。勾选「记住我的选择」即可保存，在「设置 → 关闭窗口时」可改回「每次询问」。升级前已启用关闭到托盘的用户会保留原设置。
- **全局概览**　「输入构成」和「上一时段」分别展开。前者展示缓存占比与每次平均用量，后者将上期读数和本期变化对齐。
- **请求明细**　模型名移到首行，时间显示在下方。点击任一项即可展开详情。

- **Windows desktop**　Choose **Keep in tray**, **Exit app** or **Cancel** when closing the window. Save a choice or restore **Ask every time** in Settings. Existing close-to-tray preferences carry over.
- **Overview**　Open **Input breakdown** for cache shares and per-request averages. Switch to **Previous range** for prior values and changes.
- **Requests**　The model now appears above the timestamp. Select either to expand details.

## Windows 桌面版

下载 **codex-cache-monitor-desktop-windows-x64.exe**，需要 Microsoft Edge WebView2 运行时。升级前请先从旧版托盘菜单退出。双击打开独立窗口，右键托盘图标可开启悬浮窗、登录自启动或每日用量提醒。默认关闭自启动与提醒。悬浮窗显示今天的输入与输出总量、加权缓存命中率和最近记录的模型。

## Browser dashboard

The Windows desktop build adds a native window, tray controls, a floating monitor and optional daily alerts. Exit older desktop builds from the tray before upgrading. The other three downloads run the browser dashboard on Windows x64, Linux x64 and macOS ARM64. Start with `--open` to open the dashboard. On Linux and macOS, mark the downloaded file executable first.

浏览器版仍支持 Windows x64、Linux x64 和 macOS ARM64。桌面功能仅限 Windows，托盘及提醒支持中英文，仪表盘支持 60 种语言。校验值见 `SHA256SUMS.txt`。
