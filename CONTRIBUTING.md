# Contributing

English | [简体中文](#简体中文)

Thanks for taking a look. Bug reports, translation fixes and focused improvements are welcome.

## Project layout

| Path | Purpose |
|---|---|
| `monitor.py` | Python standard-library HTTP server, log reader and `/api` |
| `dashboard.html` | Page shell and markup; `monitor.py` inlines CSS, JS and locales into it |
| `dashboard.css` / `dashboard.js` | Front-end styles and logic (no external libraries, no build step) |
| `locales/*.json` | 50 UI languages (UTF-8 JSON, same keys as `en.json`) |
| `test_monitor.py` | Backend tests with synthetic logs; also validates the generated page and `docs/api-schema.json` |
| `test_diagnostics.cjs` | Pure-function tests for metrics, ranges, causes and CSV quoting |
| `index.html` | Generated single-file page for older local servers — do not edit by hand |
| `docs/` | CLI/API reference, JSON Schema, methodology, screenshots |

## Local checks

```bash
python -I -B monitor.py --check-locales
python -B -m unittest -v
node --test test_diagnostics.cjs
```

After changing `dashboard.html`, `dashboard.css`, `dashboard.js` or `locales/`, rebuild the static page before committing:

```bash
python -I -B monitor.py --build-static
```

Run the server locally with `python -I -B monitor.py --open` (or `打开监控面板.cmd` on Windows) and refresh `http://127.0.0.1:18741/`.

## Guidelines

- **No new dependencies.** The app must run on Python standard library alone; Node.js is only used to run `test_diagnostics.cjs`.
- **Read-only and local.** Never send log contents anywhere, never return conversation text, never expose the server beyond `127.0.0.1`.
- **Translations:** add new keys to every one of the 50 files in `locales/`, keep the key set identical to `en.json`, and keep `{0}`-style placeholders in the same count. `--check-locales` validates file list, duplicate keys, empty values and placeholders.
- **Keep both READMEs in sync** (`README.md` is the primary reference, `README.en.md` the concise translation); `llms.txt` and `docs/` should mention changed commands or API fields.
- **Tests use synthetic data only.** Do not commit real rollout logs, session titles or tokens.
- **Small, focused commits/PRs.** Describe the user-visible effect and which checks you ran.

## 简体中文

- 欢迎提交问题与聚焦的改动；Bug、翻译修正尤其欢迎。
- 结构：`monitor.py` 负责 HTTP 服务与日志读取；`dashboard.html` 是页面模板，`dashboard.css` / `dashboard.js` 为纯静态样式与逻辑，`monitor.py` 每次请求将其与语言包内联成单页；`index.html` 是生成文件，不要手改。
- 改完代码至少跑三条校验：`python -I -B monitor.py --check-locales`、`python -B -m unittest -v`、`node --test test_diagnostics.cjs`；改动 `dashboard.*` 或语言包后执行 `python -I -B monitor.py --build-static` 重建 `index.html`。
- 约束：不引入第三方依赖（运行时只用 Python 标准库）；只读本机日志、不返回对话正文、只监听 `127.0.0.1`；保持 50 个语言包键集合与占位符一致；中英文 README 与 `docs/` 同步更新；测试与截图只用虚构数据。

## License

By contributing you agree your changes are released under the [MIT License](LICENSE).
