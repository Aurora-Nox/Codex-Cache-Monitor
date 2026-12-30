## v2.1.1 · Aurora UI

概览和会话分析把核心指标与趋势图放在同一面板，侧栏突出当前会话和低命中率。请求提示卡按时间、命中率和用量分组，空间不足时移到图表下方。窄屏设备的设置与帮助改为底部面板。

快速切换选项时，高亮会从当前位置继续移动。开启系统减弱动效后，正在播放的过渡会直接结束。修正了用量图的时间刻度间隔，零输入会话也不再显示低命中提醒。

Overview and session analysis now group key metrics with their charts. The sidebar highlights the current session and low hit rates. Request tooltips move below the chart when space is tight. Settings and help open as bottom sheets on narrow displays.

Rapid filter changes now continue from the current highlight position. Switching on reduced motion finishes active transitions. Usage chart ticks are evenly spaced, and sessions with no input no longer show a low-hit warning.

## Windows 桌面版

下载 **codex-cache-monitor-desktop-windows-x64.exe**，需要 Microsoft Edge WebView2 运行时。升级前请先从旧版托盘菜单退出。双击打开独立窗口，右键托盘图标可开启悬浮窗、登录自启动或每日用量提醒。默认关闭自启动与提醒。悬浮窗显示今天的输入与输出总量、加权缓存命中率和最近记录的模型。

## Browser dashboard

The Windows desktop build adds a native window, tray controls, a floating monitor and optional daily alerts. Exit older desktop builds from the tray before upgrading. The other three downloads run the browser dashboard on Windows x64, Linux x64 and macOS ARM64. Start with `--open` to open the dashboard. On Linux and macOS, mark the downloaded file executable first.

浏览器版仍支持 Windows x64、Linux x64 和 macOS ARM64。桌面功能仅限 Windows，托盘及提醒支持中英文，仪表盘支持 60 种语言。校验值见 `SHA256SUMS.txt`。
