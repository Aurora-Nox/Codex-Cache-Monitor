"""Build a single-file executable with PyInstaller (development/release tooling only).

Usage:
    python scripts/build_exe.py [--asset codex-cache-monitor-windows-x64.exe]

The dashboard itself keeps zero runtime dependencies; PyInstaller is only needed
to produce the standalone binaries attached to GitHub Releases.
"""
import argparse
import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
NAME = 'CodexCacheMonitor'
DATA = ['dashboard.html', 'dashboard.css', 'dashboard.data.js', 'dashboard.chart.js', 'dashboard.js', 'locales']


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--asset', help='copy the built binary to release/<ASSET>')
    args = parser.parse_args()

    separator = ';' if os.name == 'nt' else ':'
    command = [sys.executable, '-m', 'PyInstaller', '--noconfirm', '--clean', '--onefile', '--name', NAME]
    icon = ROOT / 'monitor.ico'
    if os.name == 'nt' and icon.exists():
        command += ['--icon', str(icon)]
    for item in DATA:
        source = ROOT / item
        if not source.exists():
            sys.exit(f'missing build input: {item}')
        destination = '.' if source.is_file() else item
        command += ['--add-data', f'{source}{separator}{destination}']
    command.append(str(ROOT / 'monitor.py'))
    subprocess.run(command, cwd=ROOT, check=True)

    binary = ROOT / 'dist' / (NAME + ('.exe' if os.name == 'nt' else ''))
    if not binary.exists():
        sys.exit(f'build produced no binary at {binary}')
    if args.asset:
        out = ROOT / 'release'
        out.mkdir(exist_ok=True)
        target = out / args.asset
        shutil.copy2(binary, target)
        print(f'==> {target}')
    else:
        print(f'==> {binary}')


if __name__ == '__main__':
    main()
