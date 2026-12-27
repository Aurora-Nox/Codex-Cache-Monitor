# Codex Cache Monitor

English | [简体中文](README.md)

> The Chinese README is the primary reference; this English file is a concise translation — keep both in sync when features change.

![Python 3.11+](https://img.shields.io/badge/Python-3.11%2B-3776AB?logo=python&logoColor=white)
![No dependencies](https://img.shields.io/badge/dependencies-none-2ea44f)
![License MIT](https://img.shields.io/badge/license-MIT-blue)
![UI languages 50](https://img.shields.io/badge/UI%20languages-50-6f42c1)
![Latest release](https://img.shields.io/github/v/release/Aurora-Nox/Codex-Cache-Monitor)

A local-only dashboard for Codex session cache hit rates, uncached input and context compaction records, shown in your own browser. 50 UI languages, Python standard library only, no extra dependencies and no API key. It reads local logs only — nothing is sent over the network.

![Codex Cache Monitor dashboard, English UI (sample data)](docs/screenshot-en.png)

## Quick start

Requires Python 3.11 or newer and existing Codex session usage logs on the machine.

- **Windows**: double-click `打开监控面板.cmd`, or run `py -3 -I -B monitor.py --open` in the project directory.
- **Other systems**: run `python3 -I -B monitor.py --open` in the project directory. Primarily tested on Windows.

The server listens on `http://127.0.0.1:18741/` only. Drop `--open` to start the server without opening a browser. It exits after about 30 minutes without requests; when started in a terminal, Ctrl+C also stops it.

## Usage

1. Search by session name, agent nickname or ID; sort by recent activity, uncached input, total input or hit rate.
2. Use **Scope** to switch between all agents combined, main agent only and subagents only. Use **Range** to switch between the entire session, the last 10 / 50 / 100 requests, since the last compaction, today, the last 7 days, or custom dates. The selected range is highlighted by background; per-range hit rates live in button tooltips and the summary cards. The page refreshes every 10 seconds while visible; **Pause** in the header stops auto-refresh and is remembered.
3. Click a number under **Drop diagnosis** to filter request details; click it again or **Clear filter** to reset. Details can also be sorted by uncached input. **Export CSV** exports every matching row (not just the current page) as UTF-8 with BOM, ready for Excel.
4. The chart switches between **Hit rate** and **Input tokens**. The input view draws input tokens per request with the global compaction threshold (orange dashed line) and the model context window (grey dotted line); the tooltip shows the percentage of the compaction threshold.
5. **Compaction before/after** is collapsed into one summary line (compaction time and hit rates); expand it for average input, average uncached input and hit rate over up to 10 requests on each side. Tasks on the two sides may differ.

### Diagnosing cache dips

**Drop diagnosis** follows the selected range and is the only filter entry for request details. Requests below 50% and zero-hit requests may overlap; the card line below shows how much uncached input the below-50% requests contributed. The filter threshold is unified at 50%.

- Drops of at least 30 percentage points or input decreases of at least 4,000 tokens are flagged. Both thresholds are investigation hints; the numbers alone cannot prove provider routing or cache invalidation.
- Requests below 50% or flagged as drops show likely causes in the **Flags** column and chart tooltip: first request after compaction, model switch, first request of this agent, input jump (≥ 4,000 tokens). Causes are hints only. When the current page has no flags, the Flags column is hidden to avoid a wide empty column; the Agent column appears when source records exist.
- Comparisons use the previous request of the same agent and may reach before the selected range. The first request after compaction and model changes do not trigger drop warnings. The **vs prev** column keeps the raw delta; hover its header for details.
- The `#` serial is the 1-based request index of that agent across its full history, unaffected by filters, time zone or display order. The main details table does not show it; it appears on row hover next to the model name and in the lookup list of the **Groups & price** dialog for entering ranges.

### Groups & price

Codex usage logs have no relay group. To label requests, open **Groups & price**, pick an agent and enter a name, start/end serial and an optional price gap. A lookup list of `#serial · time · input · hit rate` is shown in the dialog for reference. Ranges include both ends and must not overlap for the same agent. An empty end covers all following requests; close the old range before switching groups. Remove a label with the row × and save.

Group comparison always uses the full history of the selected agent scope; groups with the same name are merged. Unlabelled requests are listed separately. Labels and price gaps live in this browser's local storage and are lost when site data is cleared. Re-check labels after replacing, trimming or reordering logs.

Enter the price gap as actual uncached price minus cached price per million input tokens in USD, including discounts or multipliers. Per-request estimate: `max(0, input × 90% − cached) × gap ÷ 1,000,000`, summed per group. If any request lacks a gap, the total shows —. 90% is only a comparison baseline. New content may be uncacheable; estimates are neither billed amounts nor guaranteed savings and exclude output, fixed or other fees.

### Main sessions and subagents

Use `?` next to the session title to open the methodology dialog at any time.

The sidebar groups sessions under their main session; the heading totals include the main agent and all linked subagents. **Subagents** expands or collapses the list; click a nickname to view one agent. Duplicate nicknames get an ID suffix. Records whose parent session is missing stay separate.

Opening a main session with subagents defaults to **All combined**; **Main only** and **Subagents only** are also available. Range filters apply after scope selection — e.g. last 50 under subagents only picks the 50 most recent requests across all subagents. Chart tooltips and details mark the source. Aggregates weight hit rate by input and count each response ID once per group. Old logs without response IDs are estimated.

**Since last compaction** uses the last compaction point in the current scope. The before/after comparison uses only requests from the agent that compacted. The model context window belongs to the source of the latest request.

Restart the local monitor service and reload the page after upgrading from an older version.

### Theme and sidebar

Open **Settings** in the header to choose time zone, theme and language. Theme follows the system by default; charts redraw on change.

Drag the divider between the sidebar and charts to resize the sidebar; double-click to reset. With Tab on the divider, Left/Right adjust it and Enter resets it. Theme and sidebar width are remembered locally. On narrow screens the session list moves above the chart and starts collapsed; click the Sessions heading to expand.

Each sidebar row shows last activity time, input (uncached input when sorted by uncached) and hit rate; expanded groups list only subagents, while main/combined views are chosen through **Scope**. Hover the chart to inspect a single request.

### Language and time zone

Open **Settings** and search 50 UI languages by name or code, e.g. 德语, Deutsch, German or de. Enter picks the first match, Esc cancels. **Follow system** restores automatic selection: Windows prefers the display language, other systems read the locale, falling back to the browser language; unsupported languages fall back to English. Arabic, Persian, Hebrew and Urdu use a right-to-left layout.

The time zone is chosen in Settings and follows the system by default; Beijing time, UTC, common cities and any browser-supported zone are available. The choice is remembered and each record is formatted with the daylight-saving rules in effect at that time. Any choice back to **Follow system** restores automatic updates. Changing the time zone never changes request order, token counts or hit rates.

**Hit rate** = cached input tokens ÷ total input tokens in the range. It is not a cost-saving ratio. The dashboard never contacts a provider or reads billing. The last request's input is not a live context occupancy, and the configured compaction threshold does not mean the running client has loaded it.

## Data and privacy

Reads `~/.codex` by default; point `CODEX_HOME` elsewhere to use another local directory. It only reads usage logs and session metadata (parent session ID, agent nickname/role) under `sessions`, session names from `session_index.jsonl`, and the compaction threshold from `config.toml`. It prefers `token_usage_record` and falls back to estimating from `token_count` in old logs; log format changes or missing usage fields may make results incomplete.

The dashboard sends no session data anywhere and never returns conversation text. It shows session titles, identifiers and statistics locally; the local API has no account authentication, so do not expose or forward the port publicly, and mask private information before sharing screenshots.

## CLI and API reference

| Command / environment variable | Purpose |
|---|---|
| `python -I -B monitor.py` (or double-click `打开监控面板.cmd` on Windows) | Start the local server at `http://127.0.0.1:18741/` without opening a browser |
| `python -I -B monitor.py --open` | Start the server and open the default browser |
| `python -I -B monitor.py --build-static` | Rebuild `index.html` from `dashboard.html` + `locales/` and exit |
| `python -I -B monitor.py --check-locales` | Validate language list, fields and placeholders in `locales/` and exit |
| `CODEX_HOME` (environment variable) | Override the Codex data directory (default `~/.codex`) |

The Windows launcher tries uv-managed Python ≥ 3.11, then `py -3`, `uv python find --system ">=3.11"`, then `python` on PATH.

The HTTP server listens on `127.0.0.1:18741` only and checks `Host`, `Origin` and `Sec-Fetch-Site`:

| Request | Description |
|---|---|
| `GET /` | Serves `dashboard.html` with language packs embedded, plus CSP, `nosniff`, `no-referrer` and `no-store` headers |
| `GET /health` | Returns `codex-local-monitor-v1`; used to detect an existing instance on second launch |
| `GET /api` or `GET /api/<session-uuid>?scope=main\|all\|children` | Requires header `X-Local-Monitor: 1`; returns dashboard data |

`/api` JSON fields:

| Field | Type | Meaning |
|---|---|---|
| `sessions` | array of objects | `id`, `name`, `fallback`, `root`, `parent`, `depth`, `time` (ms), `count`, `inp`, `cache`, `out`, `model`, `window`, `bad`, `legacy` |
| `selected` | string or `null` | Selected session ID |
| `scope` | string | `main` (main agent only), `all` (combined), `children` (subagents only) |
| `rows` | array | `[timestamp_ms, input_tokens, cached_input_tokens, output_tokens, model, owner_id?]` ascending by time; `owner_id` present only for `all`/`children` |
| `cuts` / `cutOwners` | arrays | Compaction timestamps (ms) and the owning agent ID for each compaction; same length |
| `config` | object | `threshold`: global compaction threshold, `0` when unset |
| `systemLanguage` / `errors` | string / int | System display language / number of unreadable log files |

## Maintaining translations

Each language is one UTF-8 JSON file in `locales/`; `name` is the language's own name. To add a language, append its code to `LANGUAGES` in `monitor.py`, use `en.json` as the field reference and keep placeholders like `{0}`. Run `python -I -B monitor.py --check-locales` to validate file list, duplicate keys, missing fields, empty values and placeholders. It only reads language packs, never session data. The new server reads `dashboard.html` and language packs on each request, so translated text appears after a refresh. `index.html` is a generated file for older local servers — do not edit it directly; run `python -I -B monitor.py --build-static` after changing the template or translations.

### Validation

Run `python -B -m unittest` to check log processing and the static page. During development, `node --test test_diagnostics.cjs` covers drop rules, grouping, estimates and compaction boundaries. Node.js is not needed to run the dashboard.

## License

[MIT License](LICENSE). Current version: [Releases](https://github.com/Aurora-Nox/Codex-Cache-Monitor/releases).
