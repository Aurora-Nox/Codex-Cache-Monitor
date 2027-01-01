# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [2.1.4] - 2027-01-01

### Changed

- Windows usage alerts and the floating monitor now follow the dashboard theme. The alert window uses switches and aligned threshold fields.

### Fixed

- Narrow sidebars keep the selected sort label and arrow visible. The group editor makes room for request numbers, prices and translated headers. Settings align the time zone and density controls when labels wrap.
- The close prompt's focus ring now surrounds only the checkbox during keyboard navigation. Alert fields and floating metrics keep their spacing at higher display scales.

## [2.1.3] - 2026-12-30

### Changed

- The overview adapts its chart height, filters, metrics and ranking columns to wide windows. Dragging the divider preserves a preferred sidebar width. Double-click it or press Enter to resume automatic sizing.
- The Windows tray and floating monitor share a themed menu with grouped commands, larger click targets, icons and right-aligned checkmarks. Starting in high contrast retains standard Windows menu styling.

## [2.1.2] - 2026-12-30

### Added

- Windows desktop users can keep the monitor in the tray, exit, or cancel when closing the window. Remember a choice or change it later in Settings. Existing close-to-tray preferences carry over.

### Changed

- Input breakdown and previous range now open separately below the usage chart. The comparison shows each prior value alongside its change.
- Request rows show the model name above the timestamp. Both open the same details.

### Fixed

- Missing comparison data hides the previous-range control. A hit rate with no input shows a dash instead of a misleading change.

## [2.1.1] - 2026-12-30

### Changed

- Overview and session analysis now show the key numbers and trend in one panel. The sidebar emphasizes the selected session and low hit rates.
- Request tooltips group the timestamp, hit rate and token counts. They move below the chart when space is tight.
- Settings and help open from the bottom on narrow screens. Touch users can open settings without activating the search field.

### Fixed

- Switching filters mid-animation continues from the current highlight position. Turning on reduced motion finishes active transitions.
- Time labels on the usage chart now follow regular intervals. Sessions without input no longer get a low-hit warning.

## [2.1.0] - 2026-12-30

### Changed

- Windows desktop controls now sit in the title bar. Refined menus, scrollbars and chart transitions respect reduced motion.
- Overview and session analysis share a single metrics strip, consistent spacing and collapsible comparisons. Desktop users can collapse the sidebar and keep that preference.
- Rankings show five entries by default. Expand the count to page through the full list.
- Open the range picker from the session heading. Expand a request timestamp to inspect its delta, cached input, output, flags and optional group estimates.

### Fixed

- Reversed custom dates include both complete days. One-sided filters show the selected boundary.
- The compact sidebar resize handle stays inside the gutter. Interrupted segment animations clear their highlight state.

## [2.0.0] - 2026-12-29

- Add a standalone Windows desktop app with saved window size, single-instance activation, tray controls and optional sign-in startup.
- Show today's deduplicated usage, hit rate and latest recorded model in a movable floating monitor. Add opt-in daily thresholds with notification deduplication across restarts.
- Share one background reader between alerts and the widget. Skip unchanged renders and isolate Windows loopback listeners.
- Retain the three browser builds and include checksums for all four downloads.

## [1.5.0] - 2026-12-29

### Added

- Rank individual agents, open their requests for the same dates and compare models across sessions. Each row shows its share of total input for the selected range.
- Inspect hourly or daily usage and weighted hit rates with keyboard, pointer or touch. Compare the four overview cards with a preceding range through the same local time.
- Open a global overview across local sessions for today, yesterday, the last 7 days or the last 30 days. Inspect the input breakdown, sort active sessions and open matching requests for the same dates.
- Add the read-only `/api/overview` endpoint. It reuses grouped summaries and returns aggregates per session tree, agent and model without transferring individual requests.

### Changed

- Pair the trend chart with a cache breakdown ring on wide screens. Return focus to the selected overview row when navigating back.
- Show each request’s logged model below its timestamp. Limit the model badges to the selected range, including requests with an unknown model.
- Update the screenshots and theme demo. All 60 locales now include 170 messages.
- Run CI on macOS alongside Linux and Windows. Test the packaged overview with synthetic model switches and duplicate usage records.

## [1.4.0] - 2026-12-29

### Added

- Metric sparklines, session hit-rate bars, chart crosshairs, theme previews and a retry action when the service is unavailable.
- Compare weighted hit rates and input counts against the preceding request or calendar range.
- Drag on either chart or use Shift + arrow keys to select an inclusive range for diagnosis, details and export.
- Show the uncached share of distinct low-hit or falling requests, filter same-agent model transitions, and inspect the first return to a pre-compaction benchmark.
- Jump from either chart to the matching detail row with a click or keyboard navigation. Hidden requests prompt before clearing filters.
- Jump to the largest uncached request among low hits and drops in the selected range.
- Choose a comfortable or compact dashboard layout. Settings persist locally.

### Changed

- Refresh the toolbar, sidebar, settings and loading/empty states. Rename the neutral gray palette to Graphite while retaining saved preferences. Show previous-range differences on each card and respect reduced motion.
- Prioritize cache hit rate and uncached input in the summary. Wrap controls on narrow screens.
- Reuse summaries for unchanged session trees and the chart background during pointer and keyboard interaction.
- Update screenshots and the theme demo. All 60 language packs now contain 159 messages.
- Run executable smoke tests in an empty temporary Codex home. Add a repeatable synthetic log benchmark.

## [1.3.0] - 2026-12-28

### Added

- Ten new UI languages, taken from the highest Ethnologue 2025 total-speaker ranks not yet supported: Nigerian Pidgin (`pcm`), Egyptian Arabic (`arz`), Marathi (`mr`), Telugu (`te`), Hausa (`ha`), Punjabi (`pa`), Cantonese (`yue`), Javanese (`jv`), Gujarati (`gu`) and Amharic (`am`); 60 languages × 150 messages now.
- Language picker order now follows global total speakers (descending) instead of the original hand-maintained order; `docs/languages.md` records the ranking and speaker figures.
- `docs/glossary.md` / `docs/glossary.json` extended to the ten new languages; `docs/translations.md` and `docs/review/` worksheets cover all 60 languages (23 worksheets).

### Changed

- `LANGUAGES` order in `monitor.py` changed to speaker order; Egyptian Arabic is added to the RTL locale list in `dashboard.js`.

## [1.2.0] - 2026-12-28

### Added

- Standalone single-file binaries for Windows, Linux and macOS built with PyInstaller (`scripts/build_exe.py`), smoke-tested (`scripts/smoke_exe.py`) and attached to GitHub Releases with `SHA256SUMS.txt` by `.github/workflows/release.yml`.
- `--version` flag and frozen-build resource loading via `sys._MEIPASS`; `--build-static` writes to the current directory when frozen.
- `--audit-locales` command that writes review candidates to `docs/locale-audit.tsv` using `docs/glossary.json` (identical strings in non-Latin locales, long labels, ASCII quotes, unbalanced bidi controls, glossary terms).
- `docs/glossary.md` / `docs/glossary.json`, `docs/translations.md` status table for all 50 languages, `docs/review/<code>.tsv` worksheets for 13 priority languages (`scripts/review_sheets.py`), and a Translation review issue form.
- TypeScript `checkJs` type checking (`scripts/typecheck.cjs`, `npm run typecheck`, `tsconfig.json`) with JSDoc types across the concatenated dashboard scripts; runs in CI.
- AI review pass for 15 non-source languages; corrections applied to Arabic, French, Italian and Turkish wording.

### Changed

- Front-end mutable state moved into a single `state` object in `dashboard.js` (previously ~16 top-level `let` bindings); `dashboard.chart.js` reads the same object.
- CI now also runs `npm run typecheck`; dev dependencies add TypeScript.
- README documents the standalone binaries, `--version`, `--audit-locales` and type checking.

### Fixed

- Arabic `rowFilter` used 「الطراز」 (vehicle/style model) for AI model; now 「النموذج」.
- French `viewRate` and Italian `hit`/`viewRate` wording aligned with the glossary; Turkish `sigFall`/`sigDrop` word order corrected.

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

[Unreleased]: https://github.com/Aurora-Nox/Codex-Cache-Monitor/compare/v2.1.4...HEAD
[2.1.4]: https://github.com/Aurora-Nox/Codex-Cache-Monitor/releases/tag/v2.1.4
[2.1.3]: https://github.com/Aurora-Nox/Codex-Cache-Monitor/releases/tag/v2.1.3
[2.1.2]: https://github.com/Aurora-Nox/Codex-Cache-Monitor/releases/tag/v2.1.2
[2.1.1]: https://github.com/Aurora-Nox/Codex-Cache-Monitor/releases/tag/v2.1.1
[2.1.0]: https://github.com/Aurora-Nox/Codex-Cache-Monitor/releases/tag/v2.1.0
[2.0.0]: https://github.com/Aurora-Nox/Codex-Cache-Monitor/releases/tag/v2.0.0
[1.5.0]: https://github.com/Aurora-Nox/Codex-Cache-Monitor/releases/tag/v1.5.0
[1.4.0]: https://github.com/Aurora-Nox/Codex-Cache-Monitor/releases/tag/v1.4.0
[1.3.0]: https://github.com/Aurora-Nox/Codex-Cache-Monitor/releases/tag/v1.3.0
[1.2.0]: https://github.com/Aurora-Nox/Codex-Cache-Monitor/releases/tag/v1.2.0
[1.1.0]: https://github.com/Aurora-Nox/Codex-Cache-Monitor/releases/tag/v1.1.0
[1.0.0]: https://github.com/Aurora-Nox/Codex-Cache-Monitor/releases/tag/v1.0.0
