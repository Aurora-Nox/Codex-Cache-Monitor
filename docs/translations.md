# Translation status

Status values: **source** (English reference), **native-reviewed** (checked by a native speaker), **ai-reviewed** (AI pass against `docs/glossary.md`, not a native check), **machine-draft** (initial translation only).

The Windows close preference adds four labels to all 60 locales (174 messages each). Translated labels are drafts pending native review. The native prompt follows the tray menu language.

Version 1.5.0 has 170 messages per locale. The eleven new overview labels are drafts pending native review.

Version 1.4.0 has 159 messages per locale. The nine additions (`locate`, `comfortable`, `dense`, `previous`, `brushHint`, `impactText`, `noDrops`, `returnTo`, `firstRequestHint`) and the renamed Graphite theme (`pseudoLight`) are drafts for native review. The snapshot below covers the original 150 messages.

Snapshot: 2026-12-28 · 60 languages × 150 messages · counts: source 1, native-reviewed 1, ai-reviewed 14, machine-draft 44

## Language order

Rows below follow the UI picker order (Ethnologue 2025 total speakers, descending). See [languages.md](languages.md) for rankings and the 10 languages added on 2026-12-28.

## New languages (2026-12-28)

Nigerian Pidgin (`pcm`), Egyptian Arabic (`arz`), Marathi (`mr`), Telugu (`te`), Hausa (`ha`), Punjabi (`pa`), Cantonese (`yue`), Javanese (`jv`), Gujarati (`gu`) and Amharic (`am`) were added as initial AI drafts: all pass `--check-locales` (150 keys, placeholders) and `--audit-locales` (glossary terms, bidi balance, script checks). They remain `machine-draft` until a native speaker reviews them.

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
| `en` | English | source | — | Source language. |
| `zh-CN` | 简体中文 | native-reviewed | Project author | Primary UI language; terminology maintained during UI work. |
| `zh-TW` | 繁體中文 | ai-reviewed | AI + glossary | Traditional Chinese with Taiwan conventions (快取 / 代理 / 門檻); native check welcome. |
| `hi` | हिन्दी | machine-draft | — | Initial draft only; native speaker review welcome. |
| `es` | Español | ai-reviewed | AI + glossary | AI review of all 150 keys on 2026-12-28 against docs/glossary.md. |
| `ar` | العربية | ai-reviewed | AI + glossary | AI review of all 150 keys on 2026-12-28 against docs/glossary.md. |
| `fr` | Français | ai-reviewed | AI + glossary | AI review of all 150 keys on 2026-12-28 against docs/glossary.md. |
| `bn` | বাংলা | machine-draft | — | Initial draft only; native speaker review welcome. |
| `pt` | Português | ai-reviewed | AI + glossary | AI review of all 150 keys on 2026-12-28 against docs/glossary.md. |
| `ru` | Русский | ai-reviewed | AI + glossary | AI review of all 150 keys on 2026-12-28 against docs/glossary.md. |
| `id` | Bahasa Indonesia | ai-reviewed | AI + glossary | AI review of all 150 keys on 2026-12-28 against docs/glossary.md. |
| `ur` | اردو | machine-draft | — | Initial draft only; native speaker review welcome. |
| `de` | Deutsch | ai-reviewed | AI + glossary | AI review of all 150 keys on 2026-12-28 against docs/glossary.md. |
| `ja` | 日本語 | ai-reviewed | AI + glossary | AI review of all 150 keys on 2026-12-28 against docs/glossary.md. |
| `pcm` | Nigerian Pidgin | machine-draft | — | Initial AI draft 2026-12-28; passes glossary/layout audit; native review welcome. |
| `arz` | العربية المصرية | machine-draft | — | Initial AI draft 2026-12-28; passes glossary/layout audit; native review welcome. |
| `mr` | मराठी | machine-draft | — | Initial AI draft 2026-12-28; passes glossary/layout audit; native review welcome. |
| `vi` | Tiếng Việt | ai-reviewed | AI + glossary | AI review of all 150 keys on 2026-12-28 against docs/glossary.md. |
| `te` | తెలుగు | machine-draft | — | Initial AI draft 2026-12-28; passes glossary/layout audit; native review welcome. |
| `ha` | Hausa | machine-draft | — | Initial AI draft 2026-12-28; passes glossary/layout audit; native review welcome. |
| `tr` | Türkçe | ai-reviewed | AI + glossary | AI review of all 150 keys on 2026-12-28 against docs/glossary.md. |
| `pa` | ਪੰਜਾਬੀ | machine-draft | — | Initial AI draft 2026-12-28; passes glossary/layout audit; native review welcome. |
| `sw` | Kiswahili | machine-draft | — | Initial draft only; native speaker review welcome. |
| `fil` | Filipino | machine-draft | — | Initial draft only; native speaker review welcome. |
| `ta` | தமிழ் | machine-draft | — | Initial draft only; native speaker review welcome. |
| `yue` | 廣東話 | machine-draft | — | Initial AI draft 2026-12-28; passes glossary/layout audit; native review welcome. |
| `fa` | فارسی | machine-draft | — | Initial draft only; native speaker review welcome. |
| `ko` | 한국어 | ai-reviewed | AI + glossary | AI review of all 150 keys on 2026-12-28 against docs/glossary.md. |
| `th` | ไทย | ai-reviewed | AI + glossary | AI review of all 150 keys on 2026-12-28 against docs/glossary.md. |
| `jv` | Basa Jawa | machine-draft | — | Initial AI draft 2026-12-28; passes glossary/layout audit; native review welcome. |
| `it` | Italiano | ai-reviewed | AI + glossary | AI review of all 150 keys on 2026-12-28 against docs/glossary.md. |
| `gu` | ગુજરાતી | machine-draft | — | Initial AI draft 2026-12-28; passes glossary/layout audit; native review welcome. |
| `am` | አማርኛ | machine-draft | — | Initial AI draft 2026-12-28; passes glossary/layout audit; native review welcome. |
| `pl` | Polski | machine-draft | — | Initial draft only; native speaker review welcome. |
| `my` | မြန်မာဘာသာ | machine-draft | — | Initial draft only; native speaker review welcome. |
| `uk` | Українська | machine-draft | — | Initial draft only; native speaker review welcome. |
| `uz` | Oʻzbekcha | machine-draft | — | Initial draft only; native speaker review welcome. |
| `ms` | Bahasa Melayu | machine-draft | — | Initial draft only; native speaker review welcome. |
| `nl` | Nederlands | machine-draft | — | Initial draft only; native speaker review welcome. |
| `ro` | Română | machine-draft | — | Initial draft only; native speaker review welcome. |
| `kk` | Қазақша | machine-draft | — | Initial draft only; native speaker review welcome. |
| `km` | ភាសាខ្មែរ | machine-draft | — | Initial draft only; native speaker review welcome. |
| `af` | Afrikaans | machine-draft | — | Initial draft only; native speaker review welcome. |
| `el` | Ελληνικά | machine-draft | — | Initial draft only; native speaker review welcome. |
| `sv` | Svenska | machine-draft | — | Initial draft only; native speaker review welcome. |
| `cs` | Čeština | machine-draft | — | Initial draft only; native speaker review welcome. |
| `hu` | Magyar | machine-draft | — | Initial draft only; native speaker review welcome. |
| `he` | עברית | machine-draft | — | Initial draft only; native speaker review welcome. |
| `ca` | Català | machine-draft | — | Initial draft only; native speaker review welcome. |
| `sr` | Српски | machine-draft | — | Initial draft only; native speaker review welcome. |
| `bg` | Български | machine-draft | — | Initial draft only; native speaker review welcome. |
| `hr` | Hrvatski | machine-draft | — | Initial draft only; native speaker review welcome. |
| `da` | Dansk | machine-draft | — | Initial draft only; native speaker review welcome. |
| `fi` | Suomi | machine-draft | — | Initial draft only; native speaker review welcome. |
| `nb` | Norsk bokmål | machine-draft | — | Initial draft only; native speaker review welcome. |
| `sk` | Slovenčina | machine-draft | — | Initial draft only; native speaker review welcome. |
| `lt` | Lietuvių | machine-draft | — | Initial draft only; native speaker review welcome. |
| `sl` | Slovenščina | machine-draft | — | Initial draft only; native speaker review welcome. |
| `lv` | Latviešu | machine-draft | — | Initial draft only; native speaker review welcome. |
| `et` | Eesti | machine-draft | — | Initial draft only; native speaker review welcome. |
