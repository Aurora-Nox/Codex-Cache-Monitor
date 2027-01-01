<p align="center"><img src="docs/logo.svg" width="88" height="88" alt="Codex Cache Monitor"></p>

# Codex Cache Monitor

English | [简体中文](README.md)

> The Chinese README is the primary reference; this English file is a concise translation — keep both in sync when features change.

![Python 3.11+](https://img.shields.io/badge/Python-3.11%2B-3776AB?logo=python&logoColor=white)
![No dependencies](https://img.shields.io/badge/dependencies-none-2ea44f)
![License MIT](https://img.shields.io/badge/license-MIT-blue)
![UI languages 60](https://img.shields.io/badge/UI%20languages-60-6f42c1)
![Latest release](https://img.shields.io/github/v/release/Aurora-Nox/Codex-Cache-Monitor)
![CI](https://github.com/Aurora-Nox/Codex-Cache-Monitor/actions/workflows/ci.yml/badge.svg)

A local-only dashboard for Codex session cache hit rates, uncached input and context compaction records, shown in your own browser. 60 UI languages, Python standard library only, no extra dependencies and no API key. It reads local logs only — nothing is sent over the network.

**Windows desktop** — Download `codex-cache-monitor-desktop-windows-x64.exe` from [Releases](https://github.com/Aurora-Nox/Codex-Cache-Monitor/releases/latest). Right-click the tray icon to enable the floating monitor or daily alerts. Browser builds are available for Linux, macOS and Windows.

Move the pointer over a chart or focus it with Tab and use the arrow keys to inspect usage. In session analysis, press Enter to locate the selected request in the table.

![Codex Cache Monitor dashboard, English UI (sample data)](docs/screenshot-en.png)

<details>
<summary>See the light theme and three-theme demo</summary>


<img src="docs/screenshot-light.png" alt="Codex Cache Monitor light theme (sample data)" width="760">

Theme loop (dark → light → Graphite, sample data):

<img src="docs/theme-demo.gif" alt="Three-theme demo" width="760">

</details>

## Quick start

Requires existing Codex session usage logs on the machine; the source route also needs Python 3.11 or newer.

- **Standalone binary**: download the single-file build for your platform from [Releases](https://github.com/Aurora-Nox/Codex-Cache-Monitor/releases) (`codex-cache-monitor-windows-x64.exe`, `-linux-x64`, `-macos-arm64`) and run it — no Python install needed; `SHA256SUMS.txt` is provided for verification. The first launch extracts to a temporary directory; Windows may show a SmartScreen prompt (More info → Run anyway).
- **Windows source**: double-click `打开监控面板.cmd`, or run `py -3 -I -B monitor.py --open` in the project directory.
- **Other systems source**: run `python3 -I -B monitor.py --open` in the project directory. Primarily tested on Windows.

`--version` prints the version, `--help` lists all flags.

The server listens on `http://127.0.0.1:18741/` by default. Drop `--open` to start without opening a browser; `--host` / `--port` (or `CODEX_MONITOR_HOST` / `CODEX_MONITOR_PORT`) change the bind address and port, and the Host/Origin checks follow the configured values automatically. It exits after about 30 minutes without requests; in a terminal, Ctrl+C also stops it.

### Windows desktop

On Windows, open the locally built `dist/CodexCacheMonitorDesktop.exe`. The app requires Microsoft Edge WebView2 Runtime. Launching it again brings back the existing window. The app remembers its size and maximized state. The browser and desktop can run side by side with separate preferences.

Click the Windows tray icon to open the dashboard or right-click for the menu. Check the taskbar overflow if the icon is hidden. The tray and floating monitor share a menu that follows the dashboard’s light, dark or Graphite theme. Checkmarks on the right show which options are enabled.

![Windows notification area menu in dark theme](docs/tray-menu-en.png)

<details>
<summary>Preview usage alerts and the floating monitor (sample data)</summary>

Both windows follow the dashboard theme. Drag the alert title to reposition the window. Choose **Save** to apply your rules or use × or Esc to discard edits.

![Usage alerts](docs/usage-alerts-en.png)

![Floating monitor](docs/floating-monitor-en.png)

</details>

- When closing the window, choose **Keep in tray** or **Exit app**. Check **Remember my choice** to save the action. Change it anytime in **Settings → When closing the window**. Checking **Close to tray** in the tray menu enables background operation, and unchecking it restores **Ask every time**. The tray menu’s **Exit** always stops the service.
- **Start at sign-in** is off by default. Enable it to start in the tray with `--background` at the next sign-in for the current Windows user. Uncheck it before moving or removing the app.
- Enable **Floating monitor** in the tray menu. Drag to move it, right-click to change **Always on top**, double-click or click ↗ to open the dashboard, and click × to hide the widget. Visibility, position and pinning persist across launches.
- While visible, the widget refreshes about every two seconds independently of dashboard filters and pause. It shows today's deduplicated input plus output across sessions in local time, cached input divided by total input, and the latest recorded model today (including subagents). An amber dot signals a read issue.
- Open **Usage alerts…** from the tray. Enable a daily token threshold or a daily cache hit rate floor independently. Both start off, with suggested values of 1,000,000 tokens and 70%. Saving checks existing usage today. **Test notification** previews a Windows notification.
- Alerts use the widget’s daily totals. When the widget is hidden, checks run about every 15 seconds, even with the dashboard hidden or paused. Exit stops all checks. Each rule fires once per local day across restarts and threshold edits. Simultaneous alerts are combined. Empty data and reported read errors skip the check. Windows notification settings can suppress banners.
- The Windows tray menu, close prompt, alerts and floating monitor use Chinese or English based on the system display language.

To run from source, use a Python 3.13 virtual environment.

```sh
python -m pip install -r requirements-desktop.txt
python desktop.py
```

The desktop app uses pywebview and the system WebView. It reads the same `CODEX_HOME` and listens only on loopback, trying port `18742` first. If busy, it selects and remembers an available port. Web preferences are specific to each port and may need to be set again after switching. Windows stores window settings and WebView data under `%LOCALAPPDATA%\CodexCacheMonitor`.

Run `python scripts/smoke_desktop.py` with a graphical session for a synthetic log test in a disposable profile. Install PyInstaller and run `python scripts/build_exe.py --desktop` to build. Desktop features are supported on Windows.

## Usage

**Overview** opens by default. Pick today, yesterday, the last 7 days or the last 30 days to see request count, weighted hit rate, input breakdown and output across sessions. The sidebar shows lifetime figures. Each row in Sessions represents an active main session including its subagents. Click a row to inspect requests for the same dates. Select Overview to return. Existing session links still open Session analysis directly.

Rankings show the top five entries by default. Use the count next to the sort menu to expand the list and browse up to 25 entries per page.

The date range uses the browser’s local calendar, shown below the heading. The time zone setting controls displayed timestamps. See [methodology](docs/methodology.en.md).

**Agent ranking and model comparison** separate usage by agent or by model. Select an agent to inspect only its own requests on the same dates. Model comparison groups requests across sessions by the model used for each request. Input share uses total input across the selected dates, regardless of sort order or page.

**Model names** follow the selected dates, request range or chart selection. The first column shows the model name above the smaller request timestamp. The monitor uses the usage record first, then the turn context, then Unknown model. A gateway may log an alias. The logs cannot verify the underlying model.

**Usage trends** show hourly totals for today and yesterday and daily totals for 7 or 30 days. Choose input, uncached input, output or hit rate. Hover, tap or use the arrow keys, Home and End on the focused chart to inspect a period. Open **Input breakdown** for cache shares, request count and per-request averages. When prior data exists, switch to **Previous range** for dates, prior values and changes. Select the open panel again to collapse it.

### Session analysis

- **Session totals** show hit rate, total input, cached input and uncached input. Expand usage trends below the main chart for comparisons and sparklines. The sparklines group the selected requests in sequence into up to 32 buckets. Each sparkline shows the weighted hit rate or mean tokens per request on its own scale. Narrow cards and ranges with fewer than two requests omit sparklines. Hover or focus abbreviated totals for exact values. Sidebar bars show lifetime session hit rates.
- **Previous range** shows changes in percentage points for hit rate and token differences for inputs. Hover for prior values and timestamps.
- **Select a range** by dragging horizontally on either chart. The totals, diagnosis and details update together. With the chart focused, use Shift + Left/Right, then Enter to apply or Esc to cancel. The ↶ button restores the original range.
- **Switches and recovery**. Purple diamonds mark model changes within an agent. Click the legend to filter those requests. Expand the last compaction to see the benchmark and individual post-compaction hit rates.

Select a model name or timestamp with a click, Enter or Space to see cached input, output, the change in input and all flags. Group labels and estimates appear here when available.

Click a chart point to jump to the matching detail page and highlight the request. With the chart focused, use the arrow keys or Home / End, then Enter or Space. If filters hide the request, **Clear filter** reveals it without changing the range or sort order.

**Drop diagnosis** links to the low-hit or falling request with the most uncached input. Choose **Comfortable** or **Compact** in Settings. The browser remembers this choice.

1. Search by session name, agent nickname or ID; sort by recent activity, uncached input, total input or hit rate.
2. Use **Scope** to switch between all agents combined, main agent only and subagents only. Select the current range next to the session title to switch between the entire session, the last 10 / 50 / 100 requests, since the last compaction, today, the last 7 days, or custom dates. Hover over a range for its hit rate. Press Escape to close the options. The page refreshes every 10 seconds while visible; **Pause** in the header stops auto-refresh and is remembered.
3. Click a number under **Drop diagnosis** to filter request details; click it again or **Clear filter** to reset. Details can also be sorted by uncached input, searched by keyword (model, flag or agent) and filtered by hit-rate band (`< 50%` / `50–90%` / `≥ 90%`). **Export CSV** applies the active filter, search, band and sort, and exports every matching row (not just the current page) as UTF-8 with BOM, ready for Excel.
4. The chart switches between **Hit rate** and **Input tokens**. The input view draws input tokens per request with the global compaction threshold (orange dashed line) and the model context window (grey dotted line); the tooltip shows the percentage of the compaction threshold.
5. **Compaction before/after** is collapsed into one summary line (compaction time and hit rates); expand it for average input, average uncached input and hit rate over up to 10 requests on each side. Tasks on the two sides may differ.

### Rules and methodology

**Drop diagnosis** follows the selected range: below 50% is a low hit, a drop of ≥ 30 percentage points against the same agent's previous request is a fall, and an input drop of ≥ 4,000 tokens is an input drop. Low-hit or falling requests list likely causes (first after compaction, model switch, first request of the agent, input jump). Thresholds, comparison rules and cause details: [docs/methodology.en.md](docs/methodology.en.md).

### Groups and price

Use **Groups & price** to label an agent with group names, start/end `#` serials and optional price gaps; the dialog includes a `#serial · time · input · hit rate` lookup list, and labels stay in this browser only. The per-request estimate is `max(0, input × 90% − cached) × gap ÷ 1,000,000`; 90% is a comparison baseline, not a bill or guaranteed saving. Full rules: [docs/methodology.en.md](docs/methodology.en.md).

### Main sessions and subagents

The sidebar groups sessions under the main session; totals include the main agent and all linked subagents. Sessions with subagents default to **All combined**, with **Main only** and **Subagents only** available. Aggregates weight by input and count each response ID once per group. Scope, compaction and legacy-log details: [docs/methodology.en.md](docs/methodology.en.md). Use `?` next to the title for the methodology dialog; restart the local service and reload the page after upgrading.

### Theme and sidebar

Open **Settings** to choose the time zone, display density and language. Select a theme preview to follow the system (default) or use Light, Dark or Graphite. Graphite preserves the previous pseudo-light preference.

Select the Sessions heading to collapse the sidebar and the folder icon to expand it. The desktop layout remembers your choice. The sidebar adapts to the window width by default. Drag the divider to set a preferred width or double-click to restore automatic sizing. With Tab on the divider, Left/Right adjust it and Enter resets it. Theme and sidebar width are remembered locally. On narrow screens the session list moves above the chart and starts collapsed; click the Sessions heading to expand.

Each sidebar row shows last activity and lifetime hit rate. Sorting by input or uncached input adds that total. Expanded groups list only subagents, while main/combined views are chosen through **Scope**. Hover the chart to inspect a single request.

### Language and time zone

Open **Settings** and search 60 UI languages by name or code, e.g. 德语, Deutsch, German or de. Enter picks the first match, Esc cancels. **Follow system** restores automatic selection: Windows prefers the display language, other systems read the locale, falling back to the browser language; unsupported languages fall back to English. Arabic, Persian, Hebrew and Urdu use a right-to-left layout (Egyptian Arabic `arz` is right-to-left too). The language picker is ordered by Ethnologue 2025 total speakers, descending; see [docs/languages.md](docs/languages.md) for the full order and figures.

The time zone is chosen in Settings and follows the system by default; Beijing time, UTC, common cities and any browser-supported zone are available. The choice is remembered and each record is formatted with the daylight-saving rules in effect at that time. Any choice back to **Follow system** restores automatic updates. Changing the time zone never changes request order, token counts or hit rates.

**Hit rate** = cached input tokens ÷ total input tokens in the range. It is not a cost-saving ratio. The dashboard never contacts a provider or reads billing. The last request's input is not a live context occupancy, and the configured compaction threshold does not mean the running client has loaded it.

## Data and privacy

Reads `~/.codex` by default; point `CODEX_HOME` elsewhere to use another local directory. It only reads usage logs and session metadata (parent session ID, agent nickname/role) under `sessions`, session names from `session_index.jsonl`, and the compaction threshold from `config.toml`. It prefers `token_usage_record` and falls back to estimating from `token_count` in old logs; log format changes or missing usage fields may make results incomplete.

The dashboard sends no session data anywhere and never returns conversation text. It shows session titles, identifiers and statistics locally; the local API has no account authentication, so do not expose or forward the port publicly, and mask private information before sharing screenshots.

## CLI and API reference

Common commands: `python -I -B monitor.py --open` to start and open a browser, `--check-locales` to validate language packs, `--audit-locales` to write the translation review candidates, `--build-static` to rebuild `index.html`, `--version` / `--help` for version and usage. Full flags, HTTP routes and `/api` fields: [docs/cli-api.en.md](docs/cli-api.en.md). Machine-readable: [llms.txt](llms.txt) and [docs/api-schema.json](docs/api-schema.json). Standalone binaries are built with PyInstaller by `scripts/build_exe.py` in `.github/workflows/release.yml` on tag pushes and smoke-tested before upload.

## Maintaining translations

Each language is one UTF-8 JSON file in `locales/`; `name` is the language's own name. To add a language, append its code to `LANGUAGES` in `monitor.py`, use `en.json` as the field reference and keep placeholders like `{0}`. Run `python -I -B monitor.py --check-locales` to validate file list, duplicate keys, missing fields, empty values and placeholders; `python -I -B monitor.py --audit-locales` lists review candidates from terminology and layout rules into `docs/locale-audit.tsv`. Terminology baseline: [docs/glossary.md](docs/glossary.md); per-language review status: [docs/translations.md](docs/translations.md); worksheets for priority languages: `docs/review/<code>.tsv` (regenerate with `scripts/review_sheets.py`). It only reads language packs, never session data. The server assembles `dashboard.html`, `dashboard.css`, `dashboard.data.js`, `dashboard.chart.js`, `dashboard.js` and the language packs into one page on each request, so edits appear after a refresh. `index.html` is a generated file for older local servers — do not edit it directly; run `python -I -B monitor.py --build-static` after changing the template or translations.

### Validation

Run `python -B -m unittest` to check log processing, the generated page, CLI arguments, the API schema and the locale audit. Front-end and tooling dev dependencies (jsdom, ESLint, TypeScript) are installed with `npm ci`:

- `npm run lint`: ESLint over the split front-end scripts, typecheck script and tests;
- `npm run typecheck`: TypeScript `checkJs` reads the JSDoc types in the concatenated front-end scripts (no build output);
- `npm run test:node`: pure-function tests for drop rules, grouping, estimates, compaction, detail filtering and CSV;
- `npm run test:ui`: jsdom smoke test for rendering, range switching, drop filter, detail search/rate bands, theme switching and CSV export.

The optional benchmark, `python -B scripts/benchmark.py`, generates 200,000 requests across 100 synthetic sessions in a temporary directory. It measures first load, unchanged polls and single-record appends, including scanning, aggregation and JSON serialization. HTTP transfer and browser rendering are excluded.

Node.js is not needed to run the dashboard. GitHub Actions (`.github/workflows/ci.yml`) runs all of the above plus `--check-locales` on Ubuntu and Windows.

## Contributing

Issues and pull requests are welcome (for wording issues use the Translation review template; see [docs/translations.md](docs/translations.md)): use the issue templates under [Issues](https://github.com/Aurora-Nox/Codex-Cache-Monitor/issues/new/choose), see [CONTRIBUTING.md](CONTRIBUTING.md) for dev/checks/commit rules, [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) for community expectations, report vulnerabilities privately per [SECURITY.md](SECURITY.md), and track changes in [CHANGELOG.md](CHANGELOG.md). If this dashboard helps you, a GitHub star is appreciated.

## License

[MIT License](LICENSE). Current version: [Releases](https://github.com/Aurora-Nox/Codex-Cache-Monitor/releases).
