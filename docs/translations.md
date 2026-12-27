# Translation status

Status values: **source** (English reference), **native-reviewed** (checked by a native speaker), **ai-reviewed** (AI pass against `docs/glossary.md`, not a native check), **machine-draft** (initial translation only).

Snapshot: 2026-12-28 · 50 languages × 150 messages · counts: source 1, native-reviewed 1, ai-reviewed 14, machine-draft 34

## AI review pass (2026-12-28)

Reviewed every message of the 15 non-source languages marked `ai-reviewed` against `docs/glossary.md` and the checks in `--audit-locales`. Corrections applied in this pass:

- `ar` · `rowFilter`: used 「الطراز」 (vehicle/style model); corrected to 「النموذج」 for AI model.
- `fr` · `viewRate`: 「Taux de cache」 conflicted with `rate` 「Taux de succès」; unified to 「Taux de succès」.
- `it` · `hit`: removed the stray `(%)`; unified 「Tasso di hit」. `viewRate`: 「Tasso di cache」 → 「Tasso di hit」.
- `tr` · `sigFall` / `sigDrop`: fixed word order to 「İsabet oranında ≥ {0} düşüş」 / 「Girdide ≥ {0} düşüş」.

AI review does not replace a native speaker reading; anything flagged by `--audit-locales` or by native reviewers should be handled through the translation review issue template.

## How to review a language

1. Open `docs/review/<code>.tsv` (priority languages) or run `python -I -B monitor.py --audit-locales` and read `docs/locale-audit.tsv`.
2. Edit `locales/<code>.json` only; keep keys, placeholders and `docs/glossary.md` terms.
3. Run `python -I -B monitor.py --check-locales` and `python -I -B monitor.py --audit-locales`.
4. Update the row below (status, reviewer, date) in the same PR.

| Code | Language | Status | Reviewer | Notes |
|---|---|---|---|---|
| `af` | Afrikaans | machine-draft | — | Initial draft only; native speaker review welcome. |
| `ar` | العربية | ai-reviewed | AI + glossary | AI review of all 150 keys on 2026-12-28 against docs/glossary.md. |
| `bg` | Български | machine-draft | — | Initial draft only; native speaker review welcome. |
| `bn` | বাংলা | machine-draft | — | Initial draft only; native speaker review welcome. |
| `ca` | Català | machine-draft | — | Initial draft only; native speaker review welcome. |
| `cs` | Čeština | machine-draft | — | Initial draft only; native speaker review welcome. |
| `da` | Dansk | machine-draft | — | Initial draft only; native speaker review welcome. |
| `de` | Deutsch | ai-reviewed | AI + glossary | AI review of all 150 keys on 2026-12-28 against docs/glossary.md. |
| `el` | Ελληνικά | machine-draft | — | Initial draft only; native speaker review welcome. |
| `en` | English | source | — | Source language. |
| `es` | Español | ai-reviewed | AI + glossary | AI review of all 150 keys on 2026-12-28 against docs/glossary.md. |
| `et` | Eesti | machine-draft | — | Initial draft only; native speaker review welcome. |
| `fa` | فارسی | machine-draft | — | Initial draft only; native speaker review welcome. |
| `fi` | Suomi | machine-draft | — | Initial draft only; native speaker review welcome. |
| `fil` | Filipino | machine-draft | — | Initial draft only; native speaker review welcome. |
| `fr` | Français | ai-reviewed | AI + glossary | AI review of all 150 keys on 2026-12-28 against docs/glossary.md. |
| `he` | עברית | machine-draft | — | Initial draft only; native speaker review welcome. |
| `hi` | हिन्दी | machine-draft | — | Initial draft only; native speaker review welcome. |
| `hr` | Hrvatski | machine-draft | — | Initial draft only; native speaker review welcome. |
| `hu` | Magyar | machine-draft | — | Initial draft only; native speaker review welcome. |
| `id` | Bahasa Indonesia | ai-reviewed | AI + glossary | AI review of all 150 keys on 2026-12-28 against docs/glossary.md. |
| `it` | Italiano | ai-reviewed | AI + glossary | AI review of all 150 keys on 2026-12-28 against docs/glossary.md. |
| `ja` | 日本語 | ai-reviewed | AI + glossary | AI review of all 150 keys on 2026-12-28 against docs/glossary.md. |
| `kk` | Қазақша | machine-draft | — | Initial draft only; native speaker review welcome. |
| `km` | ភាសាខ្មែរ | machine-draft | — | Initial draft only; native speaker review welcome. |
| `ko` | 한국어 | ai-reviewed | AI + glossary | AI review of all 150 keys on 2026-12-28 against docs/glossary.md. |
| `lt` | Lietuvių | machine-draft | — | Initial draft only; native speaker review welcome. |
| `lv` | Latviešu | machine-draft | — | Initial draft only; native speaker review welcome. |
| `ms` | Bahasa Melayu | machine-draft | — | Initial draft only; native speaker review welcome. |
| `my` | မြန်မာဘာသာ | machine-draft | — | Initial draft only; native speaker review welcome. |
| `nb` | Norsk bokmål | machine-draft | — | Initial draft only; native speaker review welcome. |
| `nl` | Nederlands | machine-draft | — | Initial draft only; native speaker review welcome. |
| `pl` | Polski | machine-draft | — | Initial draft only; native speaker review welcome. |
| `pt` | Português | ai-reviewed | AI + glossary | AI review of all 150 keys on 2026-12-28 against docs/glossary.md. |
| `ro` | Română | machine-draft | — | Initial draft only; native speaker review welcome. |
| `ru` | Русский | ai-reviewed | AI + glossary | AI review of all 150 keys on 2026-12-28 against docs/glossary.md. |
| `sk` | Slovenčina | machine-draft | — | Initial draft only; native speaker review welcome. |
| `sl` | Slovenščina | machine-draft | — | Initial draft only; native speaker review welcome. |
| `sr` | Српски | machine-draft | — | Initial draft only; native speaker review welcome. |
| `sv` | Svenska | machine-draft | — | Initial draft only; native speaker review welcome. |
| `sw` | Kiswahili | machine-draft | — | Initial draft only; native speaker review welcome. |
| `ta` | தமிழ் | machine-draft | — | Initial draft only; native speaker review welcome. |
| `th` | ไทย | ai-reviewed | AI + glossary | AI review of all 150 keys on 2026-12-28 against docs/glossary.md. |
| `tr` | Türkçe | ai-reviewed | AI + glossary | AI review of all 150 keys on 2026-12-28 against docs/glossary.md. |
| `uk` | Українська | machine-draft | — | Initial draft only; native speaker review welcome. |
| `ur` | اردو | machine-draft | — | Initial draft only; native speaker review welcome. |
| `uz` | Oʻzbekcha | machine-draft | — | Initial draft only; native speaker review welcome. |
| `vi` | Tiếng Việt | ai-reviewed | AI + glossary | AI review of all 150 keys on 2026-12-28 against docs/glossary.md. |
| `zh-CN` | 简体中文 | native-reviewed | Project author | Primary UI language; terminology maintained during UI work. |
| `zh-TW` | 繁體中文 | ai-reviewed | AI + glossary | Traditional Chinese with Taiwan conventions (快取 / 代理 / 門檻); native check welcome. |
