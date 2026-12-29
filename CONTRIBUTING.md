# Contributing

English | [简体中文](#简体中文)

Thanks for taking a look. Bug reports, translation fixes and focused improvements are welcome.

## Project layout

| Path | Purpose |
|---|---|
| `monitor.py` | Python standard-library HTTP server, log reader and `/api` |
| `dashboard.html` | Page shell and markup; `monitor.py` inlines CSS, JS and locales into it |
| `dashboard.css` | Front-end styles (no external libraries, no build step) |
| `dashboard.data.js` | Pure data layer: state constants, metrics, ranges, causes, CSV and detail-row matching |
| `dashboard.chart.js` | Canvas chart drawing and pointer handling |
| `dashboard.js` | DOM rendering, dialogs and event wiring; served after the other two scripts |
| `locales/*.json` | 60 UI languages (UTF-8 JSON, same keys as `en.json`) |
| `test_monitor.py` | Backend tests with synthetic logs; also validates CLI parsing, the generated page and `docs/api-schema.json` |
| `test_diagnostics.cjs` | Pure-function tests for metrics, ranges, causes, CSV quoting and detail filtering |
| `test_ui.cjs` | jsdom DOM smoke tests: render, range switch, drop filter, detail search, theme and CSV export |
| `scripts/` | `typecheck.cjs` (JSDoc + tsc checkJs), `build_exe.py` / `smoke_exe.py` (PyInstaller release tooling), `review_sheets.py` |
| `index.html` | Generated single-file page for older local servers — do not edit by hand |
| `docs/` | CLI/API reference, methodology, glossary, translation status/review sheets, JSON Schema, screenshots |

## Local checks

```bash
python -I -B monitor.py --check-locales
python -B -m unittest -v
python -I -B monitor.py --audit-locales
npm ci
npm run lint
npm run typecheck
npm run test:node
npm run test:ui
```

`package.json` / `package-lock.json` hold development-only tooling (jsdom, ESLint, globals, TypeScript); the dashboard itself still has no runtime dependencies.

The standalone binaries are built by `scripts/build_exe.py` and smoke-tested by `scripts/smoke_exe.py`; `.github/workflows/release.yml` runs both for Windows, Linux and macOS on `v*` tags (or manually via workflow_dispatch).

After changing `dashboard.html`, `dashboard.css`, `dashboard.js` `dashboard.data.js`, `dashboard.chart.js` or `locales/`, rebuild the static page before committing:

```bash
python -I -B monitor.py --build-static
```

Run the server locally with `python -I -B monitor.py --open` (or `打开监控面板.cmd` on Windows) and refresh `http://127.0.0.1:18741/`.

## Guidelines

- **No new dependencies.** The app must run on Python standard library alone; Node.js is used for development checks only.
- **Read-only and local.** Never send log contents anywhere, never return conversation text, never expose the server beyond `127.0.0.1`.
- **Translations:** add new keys to every one of the 60 files in `locales/`, keep the key set identical to `en.json`, and keep `{0}`-style placeholders in the same count. `--check-locales` validates file list, duplicate keys, empty values and placeholders. Follow [docs/glossary.md](docs/glossary.md) / `docs/glossary.json`; run `--audit-locales` before and after a wording change; update the row in [docs/translations.md](docs/translations.md) when you review a language (statuses: source / native-reviewed / ai-reviewed / machine-draft). Priority-language worksheets live in `docs/review/<code>.tsv`.
- **Keep both READMEs in sync** (`README.md` is the primary reference, `README.en.md` the concise translation); `llms.txt` and `docs/` should mention changed commands or API fields.
- **Tests use synthetic data only.** Do not commit real rollout logs, session titles or tokens.
- **Small, focused commits/PRs.** Describe the user-visible effect and which checks you ran.

## 简体中文

- 欢迎提交问题与聚焦的改动；Bug、翻译修正尤其欢迎。
- 结构：`monitor.py` 负责 HTTP 服务与日志读取；`dashboard.html` 是页面模板，`dashboard.css` 为样式，`dashboard.data.js`（纯数据层）/ `dashboard.chart.js`（图表）向下兼容 `dashboard.js`（DOM 与启动），`monitor.py` 每次请求按 `data → chart → main` 与语言包内联成单页；`index.html` 是生成文件，不要手改。
- 改完代码至少跑：`python -I -B monitor.py --check-locales`、`python -I -B monitor.py --audit-locales`、`python -B -m unittest -v`、`npm ci && npm run lint && npm run typecheck && npm run test:node && npm run test:ui`；改动 `dashboard.*` 或语言包后执行 `python -I -B monitor.py --build-static` 重建 `index.html`。前端可变状态集中在 `dashboard.js` 的 `state` 对象，跨文件符号由 `scripts/typecheck.cjs` 拼接后统一做 `checkJs` 类型检查。
- 约束：不引入第三方依赖（运行时只用 Python 标准库）；只读本机日志、不返回对话正文、只监听 `127.0.0.1`；保持 60 个语言包键集合与占位符一致；新增语言按 `docs/languages.md` 的使用人数顺序插入 `LANGUAGES` 列表，遵循 `docs/glossary.md` 并在翻译审校后更新 `docs/translations.md`；中英文 README 与 `docs/` 同步更新；测试与截图只用虚构数据。

## License

By contributing you agree your changes are released under the [MIT License](LICENSE).
