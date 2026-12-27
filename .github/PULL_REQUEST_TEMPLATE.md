## What changed

<!-- One or two sentences. Link related issues. -->

## Checklist

- [ ] `python -B -m unittest` passes
- [ ] `node --test test_diagnostics.cjs` passes (when JS logic changes)
- [ ] `python -I -B monitor.py --check-locales` passes (when `locales/` changes)
- [ ] `python -I -B monitor.py --build-static` run and `index.html` committed (when `dashboard.html`, `dashboard.css`, `dashboard.js` or `locales/` changes)
- [ ] Behaviour or wording changes reflected in `README.md`, `README.en.md` and `docs/` where relevant
- [ ] No real session logs, conversation text or private session titles in code, screenshots or fixtures
