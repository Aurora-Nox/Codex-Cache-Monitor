<p align="center"><img src="docs/logo.svg" width="88" height="88" alt="Codex Cache Monitor"></p>

# Codex Cache Monitor

[English](README.en.md) | 简体中文

> 中文版为主要参考文档；英文版为精简翻译，功能或口径变化时请同步更新两份文档。

![Python 3.11+](https://img.shields.io/badge/Python-3.11%2B-3776AB?logo=python&logoColor=white)
![No dependencies](https://img.shields.io/badge/dependencies-none-2ea44f)
![License MIT](https://img.shields.io/badge/license-MIT-blue)
![UI languages 60](https://img.shields.io/badge/UI%20languages-60-6f42c1)
![Latest release](https://img.shields.io/github/v/release/Aurora-Nox/Codex-Cache-Monitor)
![CI](https://github.com/Aurora-Nox/Codex-Cache-Monitor/actions/workflows/ci.yml/badge.svg)

在本机浏览器中查看 Codex 会话的缓存命中率、未缓存输入量和上下文压缩记录。支持 60 种界面语言，使用 Python 标准库，无需额外依赖或 API Key。只读本机日志，不联网、不上传数据。

**Windows 桌面版**　从 [Releases](https://github.com/Aurora-Nox/Codex-Cache-Monitor/releases/latest) 下载 `codex-cache-monitor-desktop-windows-x64.exe`。右键托盘图标可开启悬浮窗或设置每日用量提醒。Linux、macOS 和 Windows 也可使用浏览器版。

在趋势图上移动指针，或用 Tab 聚焦图表后按左右方向键，查看每个时段或请求的用量。在会话分析中按 Enter 可定位到对应的请求明细。

![Codex Cache Monitor 中文界面截图（示意数据）](docs/screenshot.png)

<details>
<summary>查看英文界面、浅色主题和三种主题切换演示</summary>


<img src="docs/screenshot-en.png" alt="Codex Cache Monitor 英文界面截图（示意数据）" width="760">

浅色主题（示意数据）：

<img src="docs/screenshot-light.png" alt="Codex Cache Monitor 浅色主题截图（示意数据）" width="760">

三种主题循环演示（深色 → 浅色 → 石墨灰，示意数据）：

<img src="docs/theme-demo.gif" alt="三种主题切换演示" width="760">

</details>

## 快速启动

需要本机已有的 Codex 会话用量日志；源码方式另需 Python 3.11 或更高版本。

- **免安装可执行文件**：在 [Releases](https://github.com/Aurora-Nox/Codex-Cache-Monitor/releases) 下载对应平台的单文件（`codex-cache-monitor-windows-x64.exe`、`-linux-x64`、`-macos-arm64`）直接运行，无需安装 Python；`SHA256SUMS.txt` 可用于校验。首次启动会解压到临时目录，Windows 可能弹出 SmartScreen 提示（更多信息 → 仍要运行）。
- **Windows 源码**：双击 `打开监控面板.cmd`，或在项目目录运行 `py -3 -I -B monitor.py --open`。
- **其他系统源码**：在项目目录运行 `python3 -I -B monitor.py --open`。主要在 Windows 环境验证。

`--version` 打印版本号，`--help` 列出全部参数。

服务默认只监听 `http://127.0.0.1:18741/`。省略 `--open` 可仅启动服务，不自动打开浏览器；`--host` / `--port`（或环境变量 `CODEX_MONITOR_HOST` / `CODEX_MONITOR_PORT`）可修改监听地址与端口，Host/Origin 校验会自动跟随配置。服务在约 30 分钟无人访问后退出；在终端中启动时也可按 Ctrl+C 停止。

### Windows 桌面版

Windows 用户可双击本地构建的 `dist/CodexCacheMonitorDesktop.exe`。需要系统安装 Microsoft Edge WebView2 运行时。桌面版和浏览器版可以同时使用，各自保存界面偏好。重复启动桌面版会唤回已有窗口。重新打开时会恢复窗口大小和最大化状态。

单击系统托盘图标可打开面板，右键打开菜单。找不到图标时，展开任务栏的隐藏图标。托盘和悬浮窗共用右键菜单，跟随面板的深色、浅色或石墨灰主题。右侧的勾选标记表示该选项已启用。

![深色主题下的系统托盘菜单](docs/tray-menu.png)

<details>
<summary>查看用量提醒和悬浮窗（示意数据）</summary>

用量提醒和悬浮窗跟随面板主题。提醒窗口可以拖动标题移动。点击「保存」应用规则，点击右上角 × 或按 Esc 放弃本次修改。

![用量提醒](docs/usage-alerts.png)

![桌面悬浮窗](docs/floating-monitor.png)

</details>

- 默认关闭窗口时可选择「留在托盘」或「退出程序」，勾选「记住我的选择」可保存偏好。打开「设置 → 关闭窗口时」可随时改回「每次询问」。托盘菜单里勾选「关闭时最小化到托盘」会直接启用后台运行，取消勾选会恢复询问。点击托盘图标可重新打开窗口，选择托盘菜单的「退出」可彻底停止服务。
- 「登录时自动启动」默认关闭。开启后，当前 Windows 用户下次登录时会以 `--background` 模式启动到托盘。取消勾选即可移除启动项，移动或删除程序前请先取消勾选。
- 在托盘菜单勾选「桌面悬浮窗」即可显示今日用量。拖动可移动，右键可切换置顶，双击或点 ↗ 可打开面板。点 × 只隐藏悬浮窗。程序会记住显示状态、位置和置顶设置。
- 悬浮窗独立于面板的日期筛选和暂停开关，显示时约每两秒刷新一次。Token 用量为本地今天全部会话去重后的输入与输出之和，缓存命中率为缓存输入除以总输入。「最近模型」取今日最近一次已记录用量的模型，可能来自子智能体。橙色圆点表示读取异常。
- 右键托盘图标，选择「用量提醒…」。可分别开启今日 Token 总量达到指定值、今日缓存命中率低于指定百分比的提醒。默认均关闭，预填值为 1,000,000 Token 和 70%。保存后会检查今天已有的数据。点「测试通知」可查看 Windows 的显示效果。
- 提醒与悬浮窗使用相同的全天统计。悬浮窗隐藏时，已开启的提醒约每 15 秒检查一次。主面板暂停或隐藏后仍会检查，退出程序后停止。每项每天最多提醒一次，重启或调整阈值不会重置次数。两项同时触发时合并发送。没有有效请求或日志读取报错时跳过。Windows 的通知设置可能影响显示。
- 托盘菜单、关闭确认框、提醒和悬浮窗跟随 Windows 显示语言，当前支持中文和英文。此功能仅适用于 Windows 桌面版。

从源码运行时，建议在 Python 3.13 虚拟环境中执行以下命令。

```sh
python -m pip install -r requirements-desktop.txt
python desktop.py
```

桌面版通过 pywebview 使用系统 WebView。它读取同一个 `CODEX_HOME`，仅监听本机回环地址，默认使用端口 `18742`。端口被占用时会自动换用可用端口并记住它。主题、语言等偏好按端口保存，切换端口后可能需要重新设置。Windows 窗口配置与 WebView 数据保存在 `%LOCALAPPDATA%\CodexCacheMonitor`。

开发时可运行 `python scripts/smoke_desktop.py`，用模拟日志和独立配置验证窗口。安装 PyInstaller 后运行 `python scripts/build_exe.py --desktop` 即可生成桌面版。此阶段仅在 Windows 上验证。

## 使用方法

**全局概览** 是默认首页。选择今天、昨天、近 7 天或近 30 天，查看所有会话合计的请求数、加权命中率、输入构成和输出量。侧栏显示累计值，右侧的「会话」列表按所选日期汇总主会话和子智能体。点击会话行即可按相同日期查看请求，点「全局概览」返回。已有会话链接仍直接打开「会话分析」。

排行榜默认显示前五项。点击排序选项旁的「1–5 / 总数」展开列表，每页最多 25 项。

日期按浏览器所在时区的自然日划分，概览标题下方会显示该时区。设置里的时区控制时间戳显示。详见[统计口径](docs/methodology.md)。

**智能体排行与模型对比**　切到「智能体排行」可分别查看主智能体和各子智能体的用量，点击行查看该智能体在所选日期内的请求。「模型对比」按每次请求使用的模型跨会话汇总。输入占比以所选日期的全部输入为分母，翻页和排序不会改变占比。

**模型名称**　详情页顶部只列出当前所选日期、请求区间或框选范围内的模型。请求明细首列上方显示模型名，下方显示请求时间。优先读取用量记录中的模型名，缺失时使用该轮上下文中的名称。两处都没有时显示「模型未记录」。如果通过中转服务调用，日志中的名称可能是别名，无法据此验证实际后端模型。

**用量趋势**　今天和昨天按小时显示，近 7 天和近 30 天按天显示。可切换输入、未缓存、输出或命中率。将鼠标移到图上、触摸图表，或聚焦后用左右键、Home 和 End 查看时段详情。展开图下的「输入构成」可查看缓存占比、请求数和每次平均用量。上期有数据时，切换到「上一时段」可查看对比日期、上期读数和本期变化。再次点击即可收起。

### 会话分析

- **核心指标**。顶部集中显示命中率、总输入、已缓存输入和未缓存输入。展开主图下的「用量趋势」可查看小趋势图与环比。小趋势图按请求顺序将当前区间分成最多 32 组，显示每组的加权命中率或平均每次输入量，各图独立缩放。请求少于两条或卡片过窄时隐藏小图。悬停或聚焦缩写数字可查看完整值。侧栏短条显示各会话累计命中率。
- **环比**。展开后可查看相对上一区间的变化。命中率按百分点比较，输入量显示 Token 差额。悬停查看上一区间的记录时间和数值。
- **图表框选**。在命中率或输入量图上横向拖动，松开后同步更新指标、诊断和明细。键盘聚焦图表后，按住 Shift 配合左右键选择，再按 Enter 确认或 Esc 取消。点击图表上方带 ↶ 的按钮返回原区间。
- **模型切换与恢复**。紫色菱形标记同一智能体的模型切换，点击图例可筛选对应请求。展开「最近一次压缩前后」查看恢复基准和压缩后各次命中率。

点击请求明细中的模型名或时间，或聚焦后按 Enter 或空格，展开这一条的缓存量、输出、输入变化和全部标记。已标注的分组与估算差额也在这里显示。

点击图上的请求点会跳到明细中对应的一页并高亮该行。聚焦图表后，也可以用方向键逐条查看，用 Home / End 跳到首尾，按 Enter 或空格定位。如果当前筛选隐藏了目标请求，点击「清除筛选」才会重置明细筛选，排序与区间保持不变。

「掉点诊断」会列出低命中请求贡献的未缓存输入，并提供一个快捷入口，跳到低命中或骤降请求中未缓存输入最多的一条。在设置里可切换「舒适」与「紧凑」，选择保存在当前浏览器。

1. 按会话名称、智能体昵称或 ID 搜索，或按最近活跃、未缓存输入、总输入及命中率排序。
2. 用「范围」切换全部汇总、仅主智能体或仅子智能体，点会话标题旁的当前区间，切换全会话、最近 10 / 50 / 100 次请求、最近一次压缩之后，或按本机时间选「今天」「近 7 天」「自选日期」。悬停在区间按钮上可查看命中率。按 Esc 收起选项。页面在前台每 10 秒刷新，顶栏的「暂停刷新」可暂停自动更新并记住状态，再点一次继续。
3. 点击「掉点诊断」里的数字即可筛选明细，再点一次或点「清除筛选」取消；明细还能按未缓存输入从高到低排序。明细工具栏可按关键词（模型、标记、智能体）搜索并按命中率区间（`< 50%` / `50–90%` / `≥ 90%`）筛选；「导出 CSV」会同时应用当前筛选、搜索、区间与排序，导出全部匹配行（不只当前页），UTF-8 带 BOM，可直接用 Excel 打开。
4. 图表右上角可切换「命中率」与「输入量」。输入量视图按请求绘制输入 Token，并叠加全局压缩阈值（橙色虚线）与模型上下文窗口（灰色点线）；悬停提示会显示占压缩阈值百分比。
5. 「最近一次压缩前后」默认折叠成一行摘要（压缩时间与前后命中率），点开可查看两侧各最多 10 次请求的平均输入、平均未缓存输入和命中率；样本的任务可能不同。

### 口径与规则

「掉点诊断」随当前区间变化：命中率 < 50% 为低命中，较同智能体上一条下降 ≥ 30 个百分点为骤降，输入减少 ≥ 4,000 Token 为骤减；低命中或骤降的请求会标出可能原因（压缩后首条、模型切换、本智能体首条、输入骤增）。完整阈值、比较规则与归因说明见 [docs/methodology.md](docs/methodology.md)。

### 标注分组与价格

在「标注分组与价格」中为某个智能体标注分组、起止 `#` 序号与可选价差；弹窗自带 `#序号 · 时间 · 输入 · 命中率` 速查列表，标注只保存在本机浏览器。逐笔估算为 `max(0, 输入 × 90% − 缓存) × 价差 ÷ 1,000,000`，90% 只是比较基准，不代表账单或可实现的节省。完整规则见 [docs/methodology.md](docs/methodology.md)。

### 主会话与子智能体

侧栏按主会话分组，汇总包含主智能体与所有关联子智能体；打开含子智能体的会话默认「全部汇总」，可切换「仅主智能体」「仅子智能体」。汇总按输入量加权，同组内重复响应 ID 只计一次。范围、压缩与旧日志估算细节见 [docs/methodology.md](docs/methodology.md)。会话标题旁的「?」可随时打开口径说明弹窗；从旧版升级后请重启服务并重新加载页面。

### 主题和侧栏

点顶部「设置」可选择时区、主题、显示密度和界面语言。点击主题缩略图可切换跟随系统（默认）、浅色、深色、石墨灰。原「伪浅色」偏好自动沿用。

点侧栏的「会话」标题可折叠列表，点文件夹图标可展开。桌面布局会记住折叠状态。侧栏默认随窗口宽度自动调整。拖动会话列表与图表之间的分隔线可固定偏好宽度，双击可恢复自动调整。也可以用 Tab 选中分隔线，按左右方向键微调，按 Enter 恢复。浏览器会在本机记住主题和侧栏宽度。窄屏下会话列表会自动移到图表上方并默认折叠，点「会话」标题展开。

侧栏每行显示最近活跃时间和累计命中率。按总输入或未缓存输入排序时还会显示对应的用量。展开分组只列子智能体，主智能体与汇总通过「范围」切换。把指针移到折线图上可以查看单次请求的数据。

### 语言和时区

点顶部「设置」，在语言框中按名称或代码搜索 60 种界面语言，例如输入“德语”、Deutsch、German 或 de。按 Enter 选择第一项，按 Esc 取消。选「跟随系统」可恢复自动识别。Windows 优先使用系统显示语言，其他系统读取语言环境，无法获取时参考浏览器语言。未支持的语言回退到英语。阿拉伯语、波斯语、希伯来语和乌尔都语使用从右到左的布局（埃及阿拉伯语 `arz` 同样从右到左）。语言选择列表按 Ethnologue 2025 全球总使用人数从多到少排列，完整顺序与数据见 [docs/languages.md](docs/languages.md)。

时区在「设置」中选择，默认跟随系统。可选北京时间、UTC、常用城市或浏览器支持的其他时区。浏览器会记住选择，并按每条记录发生时的夏令时规则显示时间。手动选择优先，任一菜单选回「跟随系统」即可恢复自动更新。切换时区不影响请求顺序、Token 数量或命中率。

**命中率** = 区间内缓存输入 Token 之和 ÷ 总输入 Token 之和。命中率不等于省钱比例。面板不会连接服务商或读取账单。最后一次请求输入不代表实时上下文占用，配置中的压缩阈值也不表示客户端已加载它。

## 数据与隐私

默认读取 `~/.codex`，可通过 `CODEX_HOME` 指向其他本地数据目录。程序只读 `sessions` 下的用量日志和会话元数据（父会话 ID、智能体昵称及角色）、`session_index.jsonl` 的会话名称和 `config.toml` 中的压缩阈值。优先采用 `token_usage_record`，旧日志尝试从 `token_count` 估算；日志格式变化或用量字段缺失可能导致结果不完整。

面板不向外部服务发送会话数据，不返回对话正文。它会在本机显示会话标题、标识和统计数据；本机接口不设账户认证，请勿将端口公开或转发到公网。分享截图前请遮挡私人信息。

## 命令行与接口

常用命令：`python -I -B monitor.py --open` 启动并打开浏览器；`--check-locales` 校验语言包；`--audit-locales` 生成翻译审校候选清单；`--build-static` 重建 `index.html`；`--version` / `--help` 查看版本与用法。完整的命令行参数、HTTP 路由与 `/api` 字段见 [docs/cli-api.md](docs/cli-api.md)；机器可读说明见 [llms.txt](llms.txt) 与 [docs/api-schema.json](docs/api-schema.json)。单文件可执行程序由 `scripts/build_exe.py`（PyInstaller）在 `.github/workflows/release.yml` 中按标签构建并冒烟测试。

## 维护翻译

每种语言对应 `locales/` 中一个 UTF-8 JSON 文件，`name` 是该语言的本地名称。新增语言时将语言代码加入 `monitor.py` 的 `LANGUAGES`，以 `en.json` 为字段参考，保留 `{0}` 等占位符。运行 `python -I -B monitor.py --check-locales` 检查文件清单、重复键、缺失字段、空值和占位符；`python -I -B monitor.py --audit-locales` 按术语表和版式规则列出审校候选并写入 `docs/locale-audit.tsv`。术语基准见 [docs/glossary.md](docs/glossary.md)，各语言审校状态见 [docs/translations.md](docs/translations.md)，优先语言的逐条审校表见 `docs/review/<code>.tsv`（`scripts/review_sheets.py` 重新生成）。校验只读语言包，不读取会话数据。新版服务每次请求都会读取 `dashboard.html` 模板、`dashboard.css`、`dashboard.data.js`、`dashboard.chart.js`、`dashboard.js` 与语言包并内联成单页，修改后刷新即可。`index.html` 是供旧版本机服务使用的生成文件，请勿直接编辑。修改模板或翻译后执行 `python -I -B monitor.py --build-static` 同步该文件。

### 验证

执行 `python -B -m unittest` 检查日志处理、静态页面、CLI 参数、API Schema 与翻译审计。前端与小工具的开发依赖（jsdom、ESLint、TypeScript）通过 `npm ci` 安装：

- `npm run lint`：ESLint 检查拆分后的前端脚本、类型检查脚本与测试；
- `npm run typecheck`：TypeScript `checkJs` 读取 JSDoc 类型，对拼接后的前端脚本做静态类型检查（不产生构建产物）；
- `npm run test:node`：纯函数诊断测试（降幅、分组、估算、压缩边界、明细筛选、CSV）；
- `npm run test:ui`：jsdom 前端冒烟测试（渲染、区间切换、掉点筛选、明细搜索/命中率区间、主题、CSV 导出）。

可选性能测试 `python -B scripts/benchmark.py` 在临时目录生成 100 个模拟会话、共 20 万条请求，分别测量首次读取、无变化轮询和追加一条请求后的耗时。计时包含日志扫描、汇总和 JSON 序列化，不包含 HTTP 传输及浏览器渲染。

日常运行监控无需 Node.js。上述检查与 `--check-locales` 由 GitHub Actions（`.github/workflows/ci.yml`）在 Ubuntu 与 Windows 上自动执行。

## 参与贡献

欢迎提交 Issue 与 PR（翻译问题请用 Translation review 模板，审校状态见 [docs/translations.md](docs/translations.md)）：缺陷/功能模板见 [Issues](https://github.com/Aurora-Nox/Codex-Cache-Monitor/issues/new/choose)，开发、校验与提交约定见 [CONTRIBUTING.md](CONTRIBUTING.md)，社区准则见 [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)，安全问题请走私密渠道（[SECURITY.md](SECURITY.md)），版本变化见 [CHANGELOG.md](CHANGELOG.md)。如果这个面板对你有帮助，欢迎点一个 Star 支持。

## 许可证

[MIT License](LICENSE)。当前版本见 [Releases](https://github.com/Aurora-Nox/Codex-Cache-Monitor/releases)。
