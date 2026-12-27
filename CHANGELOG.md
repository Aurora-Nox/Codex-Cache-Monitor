# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.1.0] - 2026-12-28

### Added

- GitHub Actions CI on Ubuntu and Windows with Python 3.11 and 3.13: `--check-locales`, Python unit tests and Node diagnostics tests.
- `docs/api-schema.json` (JSON Schema 2020-12) for the `/api` response, validated against real reports in `test_monitor.py`.
- `docs/cli-api.md` / `docs/cli-api.en.md` (command line, HTTP routes and JSON fields), `docs/methodology.md` / `docs/methodology.en.md` (metric rules and price formula).
- `llms.txt`, `CONTRIBUTING.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md`, issue forms and a pull request template.
- Detail toolbar keyword search (model, flag, agent) and hit-rate band filter (`< 50%`, `50–90%`, `≥ 90%`); CSV export applies the same filters.
- Configurable bind address and port via `--host` / `--port` (also `--host=`, `--port=`) or `CODEX_MONITOR_HOST` / `CODEX_MONITOR_PORT`; Host/Origin checks follow the configured values.
- ESLint config plus jsdom UI smoke test (`test_ui.cjs`) and CLI argument tests, all running in CI on Ubuntu and Windows.
- Centered SVG logo, light-theme and pseudo-light screenshots, a three-theme demo GIF, social preview image, and README/Release/CI/language badges.

### Changed

- Theme selector now offers four choices: follow system, light, pseudo-light (neutral charcoal palette) and dark.
- Front end split into `dashboard.html` (template), `dashboard.css`, `dashboard.data.js` (pure logic), `dashboard.chart.js` (canvas) and `dashboard.js` (DOM, dialogs, boot); `monitor.py` concatenates and inlines them (`data → chart → main`) into a single page per request, while `index.html` remains the generated static file.
- README trimmed; detailed rules moved to `docs/`.
- `dashboard()` now also requires `dashboard.css`, `dashboard.data.js`, `dashboard.chart.js` and `dashboard.js` next to `dashboard.html`.

### Fixed

- Documented and encoded that `config.threshold` is absent (not `0`) when no compaction limit is configured; the schema previously rejected this valid response.

## [1.0.0] - 2026-12-28

### Added

- Local-only dashboard for Codex session usage: cache hit rate, uncached input, output tokens and context compaction history, served on `127.0.0.1:18741`.
- Session sidebar grouped by main session, subagent expansion, and scale switching (combined / main only / subagents only).
- Ranges: entire session, last 10 / 50 / 100 requests, since last compaction, today, last 7 days and custom dates; 10-second auto refresh with pause.
- Drop diagnosis with "drop" filter entry, likely-cause hints, compaction before/after comparison and optional local group/price-gap labels.
- Hit-rate and input-token chart views with compaction threshold and context-window reference lines.
- Request details table with sorting, CSV export (UTF-8 with BOM) and optional row flags.
- 50 UI languages with RTL support, light/dark themes, time-zone selection, resizable sidebar and mobile layout.
- Standard-library-only HTTP server, read-only log parsing with incremental tails, legacy `token_count` fallback, loopback/Host/Origin checks and strict CSP.
- Python unit tests, Node diagnostics tests, locale validation command and static page builder.
- CSV export prefixes string cells starting with `=`, `+`, `-`, `@`, tab or carriage return with an apostrophe to prevent spreadsheet formula injection.
- Guard against rendering before the first API response arrives (e.g. `storage` events firing while `data` is still `null`).
- Custom date panel re-opens with empty bounds for an open-ended range instead of showing a stale end date.

[Unreleased]: https://github.com/Aurora-Nox/Codex-Cache-Monitor/compare/v1.1.0...HEAD
[1.1.0]: https://github.com/Aurora-Nox/Codex-Cache-Monitor/releases/tag/v1.1.0
[1.0.0]: https://github.com/Aurora-Nox/Codex-Cache-Monitor/releases/tag/v1.0.0
