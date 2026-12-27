"""Regenerate docs/review/<locale>.tsv worksheets for the priority locales.

The worksheet lists every message key with the English source, the current
translation and any rule flagged by `python -I -B monitor.py --audit-locales`.
Native reviewers can fill in corrections in a PR that edits only their locale.
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PRIORITY = ['pcm', 'arz', 'mr', 'te', 'ha', 'pa', 'yue', 'jv', 'gu', 'am', 'ja', 'ko', 'de', 'fr', 'es', 'pt', 'it', 'ru', 'id', 'vi', 'th', 'tr', 'ar']


def audit_notes():
    notes = {}
    report = ROOT / 'docs' / 'locale-audit.tsv'
    if not report.exists():
        return notes
    for line in report.read_text('utf-8').splitlines()[1:]:
        parts = line.split('\t')
        if len(parts) >= 6:
            notes.setdefault((parts[0], parts[1]), []).append(f'{parts[2]}: {parts[5]}')
    return notes


def main():
    english = json.loads((ROOT / 'locales' / 'en.json').read_text('utf-8'))
    notes = audit_notes()
    out = ROOT / 'docs' / 'review'
    out.mkdir(parents=True, exist_ok=True)
    for code in PRIORITY:
        pack = json.loads((ROOT / 'locales' / f'{code}.json').read_text('utf-8'))
        clean = lambda s: str(s).replace('\t', ' ').replace('\r', ' ').replace('\n', ' ')
        lines = ['key\ten\tcurrent\tcheck']
        for key, source in english.items():
            if key == 'name':
                continue
            check = '; '.join(notes.get((code, key), []))
            lines.append('\t'.join(clean(v) for v in (key, source, pack[key], check)))
        (out / f'{code}.tsv').write_text('\n'.join(lines) + '\n', encoding='utf-8', newline='\n')
        print(f'wrote docs/review/{code}.tsv ({len(lines) - 1} keys)')


if __name__ == '__main__':
    main()
