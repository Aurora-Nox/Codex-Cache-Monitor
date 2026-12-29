"""Smoke-test a built standalone binary: flags, bundled assets and HTTP probe.

Usage:
    python scripts/smoke_exe.py release/codex-cache-monitor-windows-x64.exe
"""
import json
import os
import tempfile
import socket
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def free_port():
    with socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        return sock.getsockname()[1]


def run_flag(binary, *args):
    result = subprocess.run([str(binary), *args], capture_output=True, text=True, timeout=180)
    if result.returncode != 0:
        raise AssertionError(f'{args} exited {result.returncode}: {result.stderr.strip()[:400]}')
    return result.stdout.strip()


def fetch(url, headers=None):
    request = urllib.request.Request(url, headers=headers or {})
    with urllib.request.urlopen(request, timeout=5) as response:
        return response.status, response.read()


def main():
    if len(sys.argv) != 2:
        sys.exit('usage: python scripts/smoke_exe.py <binary>')
    binary = Path(sys.argv[1]).resolve()
    if not binary.exists():
        sys.exit(f'missing binary: {binary}')

    with tempfile.TemporaryDirectory() as home:
        os.environ['CODEX_HOME'] = home
        check_binary(binary)


def check_binary(binary):
    version = run_flag(binary, '--version')
    if not version.startswith('Codex Cache Monitor '):
        raise AssertionError(f'unexpected --version output: {version!r}')
    print('version:', version)

    expected = f'OK: {len(list((ROOT / "locales").glob("*.json")))} languages'
    locales_out = run_flag(binary, '--check-locales')
    if not locales_out.startswith(expected):
        raise AssertionError(f'unexpected --check-locales output: {locales_out!r}')
    print('locales:', locales_out)

    port = free_port()
    proc = subprocess.Popen([str(binary), '--port', str(port)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        base = f'http://127.0.0.1:{port}'
        ready = False
        for _ in range(120):
            if proc.poll() is not None:
                raise AssertionError(f'server exited early with {proc.returncode}')
            try:
                status, body = fetch(base + '/health')
                if status == 200 and body == b'codex-local-monitor-v1':
                    ready = True
                    break
            except (OSError, urllib.error.URLError):
                time.sleep(0.25)
        if not ready:
            raise AssertionError('server did not become ready')
        status, page = fetch(base + '/')
        if status != 200 or b'data-i18n' not in page or b'/*LANGUAGE_PACKS*/' in page:
            raise AssertionError('dashboard HTML missing bundled assets')
        status, payload = fetch(base + '/api', {'X-Local-Monitor': '1'})
        data = json.loads(payload)
        for key in ('sessions', 'selected', 'scope', 'rows', 'cuts', 'cutOwners', 'config'):
            if key not in data:
                raise AssertionError(f'/api response missing {key}')
        if data['sessions'] or data['rows']:
            raise AssertionError('expected an isolated empty home')
        print(f'http: /health ok, / {len(page)} bytes, /api {len(data["sessions"])} sessions')
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=10)
        except subprocess.TimeoutExpired:
            proc.kill()
            proc.wait(timeout=10)


if __name__ == '__main__':
    main()
