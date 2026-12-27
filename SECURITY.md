# Security Policy

## Supported versions

The latest release on the `main` branch (currently `v1.0.x`) receives fixes.

## Reporting a vulnerability

Please report security issues privately via GitHub Security Advisories:

**https://github.com/Aurora-Nox/Codex-Cache-Monitor/security/advisories/new**

Do not open a public issue for a vulnerability. Include the affected version/commit, reproduction steps on a local test setup, and the impact you expect.

## Design boundaries to keep in mind

- The server binds to `127.0.0.1:18741` only and rejects requests whose `Host` / `Origin` / `Sec-Fetch-Site` do not match a same-origin local page; `/api` additionally requires `X-Local-Monitor: 1`.
- Responses use `Content-Security-Policy` (`default-src 'none'`), `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Cache-Control: no-store`.
- The app only reads Codex usage logs and metadata under `CODEX_HOME` (default `~/.codex`); it never returns `instructions` or conversation text, and never sends data off the machine.
- The local API has no account authentication by design. Do not expose or forward the port to a network or the public internet; anyone who can reach the port can read aggregate usage statistics and session titles.
- Browser-side settings (theme, time zone, language, sidebar width, pause state, group labels) live in `localStorage`; clearing site data removes them.

When filing a report, redact private session titles, tokens, paths and log contents.
