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
    parser.add_argument('--distpath', type=Path, default=ROOT / 'dist', help='binary output folder')
    parser.add_argument('--desktop', action='store_true', help='build the optional desktop preview')
    args = parser.parse_args()

    separator = ';' if os.name == 'nt' else ':'
    name = NAME + ('Desktop' if args.desktop else '')
    command = [sys.executable, '-m', 'PyInstaller', '--noconfirm', '--clean', '--onefile', '--name', name]
    command += ['--distpath', str(args.distpath.resolve())]
    if args.desktop:
        import importlib.util
        if not importlib.util.find_spec('webview'):
            sys.exit('Install requirements-desktop.txt before building the desktop app.')
        if os.name == 'nt':
            command += ['--windowed']
    icon = ROOT / 'monitor.ico'
    if os.name == 'nt' and icon.exists():
        command += ['--icon', str(icon)]
    for item in DATA + (['monitor.ico'] if args.desktop else []):
        source = ROOT / item
        if not source.exists():
            sys.exit(f'missing build input: {item}')
        destination = '.' if source.is_file() else item
        command += ['--add-data', f'{source}{separator}{destination}']
    command.append(str(ROOT / ('desktop.py' if args.desktop else 'monitor.py')))
    subprocess.run(command, cwd=ROOT, check=True)

    binary = args.distpath.resolve() / (name + ('.exe' if os.name == 'nt' else ''))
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
