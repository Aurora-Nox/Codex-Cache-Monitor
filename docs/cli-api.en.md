# CLI and API reference

English | [简体中文](cli-api.md) | [Back to README](../README.en.md)

## Command line and environment variables

| Command / environment variable | Purpose |
|---|---|
| `python -I -B monitor.py` (or double-click `打开监控面板.cmd` on Windows) | Start the local server at `http://127.0.0.1:18741/` without opening a browser |
| `python -I -B monitor.py --open` | Start the server and open the default browser |
| `python -I -B monitor.py --host 127.0.0.1 --port 18800` | Change the bind address or port (`--host=…`, `--port=…` also work; default `127.0.0.1:18741`; Host/Origin checks follow automatically) |
| `python -I -B monitor.py --help` | Print usage and exit |
| `python -I -B monitor.py --build-static` | Rebuild the single-file `index.html` from `dashboard.html`, `dashboard.css`, `dashboard.data.js`, `dashboard.chart.js`, `dashboard.js` + `locales/` and exit |
| `python -I -B monitor.py --check-locales` | Validate language list, fields and placeholders in `locales/` and exit |
| `python -I -B monitor.py --audit-locales` | List review candidates from terminology/layout rules in `docs/glossary.json` into `docs/locale-audit.tsv` and exit |
| `python -I -B monitor.py --version` | Print `Codex Cache Monitor <version>` and exit |
| `CODEX_HOME` (environment variable) | Override the Codex data directory (default `~/.codex`) |
| `CODEX_MONITOR_HOST` / `CODEX_MONITOR_PORT` | Default bind address/port; command-line flags take precedence |

The Windows launcher tries uv-managed Python ≥ 3.11, then `py -3`, `uv python find --system ">=3.11"`, then `python` on PATH.

On other systems use `python3 -I -B monitor.py --open` (tested mainly on Windows).

Standalone binaries: Release assets are built by `scripts/build_exe.py` (PyInstaller one-file) and smoke-tested by `scripts/smoke_exe.py` (`--version`, `--check-locales`, local HTTP probe). Frozen builds read bundled assets from `sys._MEIPASS`; `--build-static` writes to the current directory when frozen.

## HTTP API

The server listens on `127.0.0.1:18741` only and checks `Host`, `Origin` and `Sec-Fetch-Site` (mismatch returns 403).

| Request | Description |
|---|---|
| `GET /` | Serves `dashboard.html` with CSS, the three JS files (`data → chart → main`) and language packs inlined, plus CSP, `nosniff`, `no-referrer` and `no-store` headers |
| `GET /health` | Returns `codex-local-monitor-v1`; used to detect an existing instance on second launch |
| `GET /api` or `GET /api/<session-uuid>?scope=main\|all\|children` | Requires header `X-Local-Monitor: 1`; returns dashboard data; invalid paths return 404 |
| `GET /api/overview?from=<ms>&to=<ms>` | Requires `X-Local-Monitor: 1`. Supply each bound once in Unix milliseconds, start inclusive and end exclusive. Invalid or reversed bounds return 400. |

## `/api` JSON fields

Full JSON Schema: [api-schema.json](api-schema.json).

| Field | Type | Meaning |
|---|---|---|
| `sessions` | array of objects | `id`, `name`, `fallback`, `root`, `parent`, `depth`, `time` (ms), `count`, `inp`, `cache`, `out`, `model`, `window`, `bad`, `legacy` |
| `selected` | string or `null` | Selected session ID |
| `scope` | string | `main` (main agent only), `all` (combined), `children` (subagents only), `overview` |
| `overview` | object | For `scope=overview` only. Returns `from`, `to`, `items`, `agents` and `models`. Each active root in `items` includes `id, count, inp, cache, out, time` (latest request in range). `sessions` retains lifetime totals, while `rows`, `cuts` and `cutOwners` are empty. |
| `rows` | array | `[timestamp_ms, input_tokens, cached_input_tokens, output_tokens, model, owner_id?]` ascending by time; `owner_id` present only for `all`/`children` |
| `cuts` / `cutOwners` | arrays | Compaction timestamps (ms) and the owning agent ID for each compaction; same length |
| `config` | object | `threshold`: global compaction threshold, absent or `0` when unset |
| `systemLanguage` | string | System display language used for automatic locale selection |
| `errors` | integer | Number of unreadable log files |

`agents` has the same fields as `items` and counts only direct requests per agent ID. In `models`, `model` replaces `id` and groups requests across trees by recorded model name. An empty string denotes an unknown model. Each array covers all deduplicated requests in the current range. Divide a row’s `inp` by the sum of `inp` across `items` to obtain its input share.

For trends, supply all four optional parameters together. `edges` is a comma-separated list of 2–32 strictly increasing epoch millisecond values, starting at `from` and ending at `to`. `until` is the exclusive current cutoff. `priorFrom` and `priorTo` specify a preceding, nonoverlapping half-open range. The overview includes `edges`, one `series` row per interval and a single `previous` total. Each row contains request count, input, cached input and output in that order.
