# 命令行与接口

[English](cli-api.en.md) | [返回 README](../README.md)

## 命令行与环境变量

| 命令行 / 环境变量 | 作用 |
|---|---|
| `python -I -B monitor.py`（或 Windows 双击 `打开监控面板.cmd`） | 仅启动本机服务 `http://127.0.0.1:18741/`，不自动打开浏览器 |
| `python -I -B monitor.py --open` | 启动服务并打开默认浏览器 |
| `python -I -B monitor.py --host 127.0.0.1 --port 18800` | 修改监听地址或端口（也支持 `--host=…`、`--port=…`；默认 `127.0.0.1:18741`，Host/Origin 校验自动跟随） |
| `python -I -B monitor.py --help` | 打印用法后退出 |
| `python -I -B monitor.py --build-static` | 用 `dashboard.html`、`dashboard.css`、`dashboard.data.js`、`dashboard.chart.js`、`dashboard.js` 与 `locales/` 重建单文件 `index.html` 后退出 |
| `python -I -B monitor.py --check-locales` | 校验 `locales/` 的语言清单、字段与占位符后退出 |
| `python -I -B monitor.py --audit-locales` | 按 `docs/glossary.json` 的术语与版式规则列出审校候选，写入 `docs/locale-audit.tsv` 后退出 |
| `python -I -B monitor.py --version` | 打印 `Codex Cache Monitor <版本>` 后退出 |
| `CODEX_HOME`（环境变量） | 覆盖 Codex 数据目录，默认 `~/.codex` |
| `CODEX_MONITOR_HOST` / `CODEX_MONITOR_PORT` | 监听地址/端口的默认值，命令行参数优先 |

Windows 启动脚本依次尝试 uv 托管的 Python ≥ 3.11、`py -3`、`uv python find --system ">=3.11"`、PATH 中的 `python`。

其他系统的启动方式：`python3 -I -B monitor.py --open`（主要在 Windows 环境验证）。

免安装可执行文件：Release 资产由 `scripts/build_exe.py`（PyInstaller 单文件）构建，`scripts/smoke_exe.py` 对每个二进制做 `--version`、`--check-locales` 与本地 HTTP 冒烟测试；可执行文件通过 `sys._MEIPASS` 读取内联资源，frozen 状态下 `--build-static` 写入当前目录。

## HTTP 接口

服务仅监听 `127.0.0.1:18741`，并校验 `Host`、`Origin` 与 `Sec-Fetch-Site`（不匹配返回 403）。

| 请求 | 说明 |
|---|---|
| `GET /` | 返回内联 CSS、三个 JS 文件（`data → chart → main`）与语言包的 `dashboard.html` 单页；带 CSP、`nosniff`、`no-referrer`、`no-store` 响应头 |
| `GET /health` | 返回 `codex-local-monitor-v1`，用于二次启动探测已有实例 |
| `GET /api` 或 `GET /api/<session-uuid>?scope=main\|all\|children` | 需要请求头 `X-Local-Monitor: 1`；返回当前会话数据；非法路径 404 |
| `GET /api/overview?from=<ms>&to=<ms>` | 需要请求头 `X-Local-Monitor: 1`。起止参数各提供一次，单位为 Unix 毫秒，包含起点、不包含终点。无效或倒置区间返回 400。 |

## `/api` 返回字段

完整 JSON Schema 见 [api-schema.json](api-schema.json)。

| 字段 | 类型 | 含义 |
|---|---|---|
| `sessions` | 对象数组 | `id`、`name`、`fallback`、`root`、`parent`、`depth`、`time`（毫秒）、`count`、`inp`、`cache`、`out`、`model`、`window`、`bad`、`legacy` |
| `selected` | 字符串或 `null` | 当前选中的会话 ID |
| `scope` | 字符串 | `main`（仅主智能体）、`all`（全部汇总）、`children`（仅子智能体）、`overview`（全局概览） |
| `overview` | 对象 | 仅在 `scope=overview` 时返回。含 `from`、`to`、`items`、`agents` 和 `models`。`items` 每个活跃主会话一项，含 `id, count, inp, cache, out, time`，time 为区间内最后请求的时间。`sessions` 保留累计值，`rows`、`cuts` 和 `cutOwners` 为空数组。 |
| `rows` | 数组 | `[timestamp_ms, input_tokens, cached_input_tokens, output_tokens, model, owner_id?]`，按时间升序；`owner_id` 仅在 `all`/`children` 下出现 |
| `cuts` / `cutOwners` | 数组 | 上下文压缩时间戳（毫秒）及每次压缩所属智能体 ID，两数组等长 |
| `config` | 对象 | `threshold`：全局压缩阈值，未设置时缺省或为 `0` |
| `systemLanguage` | 字符串 | 系统显示语言，用于自动选择界面语言 |
| `errors` | 整数 | 无法读取的日志文件数 |

`agents` 使用与 `items` 相同的字段，按智能体 ID 统计各自的请求，不含后代。`models` 用 `model` 替换 `id`，按请求模型跨会话汇总，空字符串表示模型未知。三个数组分别覆盖本期全部去重请求。输入占比为该行 `inp` 除以所有 `items` 的 `inp` 之和。

趋势查询可同时提供四个可选参数。`edges` 是用逗号分隔的 2 至 32 个严格递增的 Unix 毫秒值，首尾必须等于 `from` 和 `to`。`until` 是当前统计截止点。`priorFrom` 和 `priorTo` 指定上期。两个区间均含起点、不含终点，且上期不得与本期重叠。返回的 `overview.edges` 为分段边界，`series` 每段一行，`previous` 为上期总计。每行依次为请求数、输入、缓存输入和输出。
