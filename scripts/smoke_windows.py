"""Run the packaged Windows desktop in a temporary profile and close only its own form."""
import ctypes
from ctypes import wintypes
import http.client
import json
import os
from pathlib import Path
import socket
import subprocess
import sys
import tempfile
import time


def check(binary, folder):
    with socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        port = sock.getsockname()[1]
    profile = folder / 'CodexCacheMonitor'
    profile.mkdir()
    state = profile / 'window.json'
    state.write_text(json.dumps(dict(port=port)), encoding='utf8')
    env = dict(os.environ, LOCALAPPDATA=str(folder), CODEX_HOME=str(folder))
    proc = subprocess.Popen([binary], env=env)
    user = ctypes.windll.user32
    handles = []

    @ctypes.WINFUNCTYPE(wintypes.BOOL, wintypes.HWND, wintypes.LPARAM)
    def inspect(hwnd, _):
        pid = wintypes.DWORD()
        user.GetWindowThreadProcessId(hwnd, ctypes.byref(pid))
        if pid.value == owner and user.IsWindowVisible(hwnd):
            title = ctypes.create_unicode_buffer(256)
            user.GetWindowTextW(hwnd, title, len(title))
            if title.value == 'Codex Cache Monitor':
                handles.append(hwnd)
        return True

    try:
        for _ in range(120):
            if proc.poll() is not None:
                raise RuntimeError(f'Unexpected exit {proc.returncode}')
            if (profile / 'desktop.lock').exists():
                try:
                    conn = http.client.HTTPConnection('127.0.0.1', port, timeout=2)
                    conn.request('GET', '/api', headers={'X-Local-Monitor': '1'})
                    assert json.loads(conn.getresponse().read())['sessions'] == []
                    break
                except OSError:
                    time.sleep(0.25)
                finally:
                    conn.close()
            else:
                time.sleep(0.25)
        else:
            raise RuntimeError('No isolated dashboard response')
        query = f'Get-CimInstance Win32_Process -Filter "ParentProcessId={proc.pid}" | Select-Object -ExpandProperty ProcessId'
        owner = int(subprocess.check_output(['powershell.exe', '-NoProfile', '-Command', query], text=True).strip())
        for _ in range(60):
            user.EnumWindows(inspect, 0)
            if handles:
                break
            time.sleep(0.25)
        assert len(handles) == 1, 'Expected one desktop form'
        subprocess.run([binary], check=True, env=env, timeout=30)
        # Use the same SC_CLOSE command as the title bar. A direct WM_CLOSE
        # can be classified as external termination and skip the prompt.
        main = handles[0]
        user.PostMessageW(wintypes.HWND(main), 0x0112, 0xF060, 0)
        for _ in range(100):
            handles.clear()
            user.EnumWindows(inspect, 0)
            if any(hwnd != main for hwnd in handles):
                break
            time.sleep(0.1)
        prompts = [hwnd for hwnd in handles if hwnd != main]
        assert len(prompts) == 1, 'Expected one close prompt'
        buttons = {}

        @ctypes.WINFUNCTYPE(wintypes.BOOL, wintypes.HWND, wintypes.LPARAM)
        def child(hwnd, _):
            label = ctypes.create_unicode_buffer(128)
            user.SendMessageW(wintypes.HWND(hwnd), 0x000D, len(label), label)
            buttons[label.value] = hwnd
            return True

        user.EnumChildWindows(wintypes.HWND(prompts[0]), child, 0)
        exit_button = next(h for name, h in buttons.items() if name in ('退出程序', 'Exit app'))
        assert any(name in buttons for name in ('留在托盘', 'Keep in tray'))
        user.PostMessageW(wintypes.HWND(exit_button), 0x00F5, 0, 0)
        assert proc.wait(timeout=30) == 0
        saved = json.loads(state.read_text('utf8'))
        assert saved['close_action'] == 'ask'
        assert saved['port'] == port and not saved['token_alert'] and not saved['hit_alert']
        print('Windows desktop launch, API, activation, close prompt and clean shutdown passed')
    finally:
        if proc.poll() is None:
            subprocess.run(['taskkill', '/PID', str(proc.pid), '/T', '/F'], check=False)


if __name__ == '__main__':
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
        check(str(Path(sys.argv[1]).resolve()), Path(tmp))
