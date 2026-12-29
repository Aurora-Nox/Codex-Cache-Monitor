"""Exercise the native window with a disposable profile and synthetic usage."""
from datetime import datetime, timedelta, timezone
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import time

import webview

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import desktop


def wait_for(condition):
    until = time.monotonic() + 12
    while time.monotonic() < until:
        if condition():
            return
        time.sleep(0.1)
    raise AssertionError('Timed out waiting for desktop state')


def exercise(folder, reopen):
    errors = []
    loaded = []

    def check(window):
        loaded.append(True)
        try:
            wait_for(lambda: window.evaluate_js(
                "document.getElementById('globalInput').textContent.trim() === '456'"))
            print('UI rendered synthetic usage', window.width, window.height, flush=True)
            if reopen:
                assert window.evaluate_js("localStorage.getItem('codex-cache-monitor.theme')") == 'dark'
                assert abs(window.width - 960) <= 1 and abs(window.height - 640) <= 1
                print('Preferences and size restored', flush=True)
                return
            window.evaluate_js("document.querySelector('[data-theme-choice=dark]').click()")
            window.resize(960, 640)
            wait_for(lambda: abs(window.width - 960) <= 1)
            window.maximize()
            assert window.events.maximized.wait(5)
            window.restore()
            assert window.events.restored.wait(5)
            window.events.restored.clear()
            window.minimize()
            assert window.events.minimized.wait(5)
            with desktop.single_instance(folder) as other:
                assert other is None
            assert window.events.restored.wait(5)
            print('Minimize, maximize and reactivation passed', flush=True)
        except Exception as exc:
            errors.append(exc)
        finally:
            window.destroy()

    create = webview.create_window

    def instrument(*args, **kwargs):
        window = create(*args, **kwargs)
        window.events.loaded += check
        return window

    webview.create_window = instrument
    with desktop.single_instance(folder) as request:
        desktop.run_window(webview, folder, request, folder)
    if errors:
        raise errors[0]
    assert loaded, 'Window closed before loading the dashboard'


def seed(folder):
    now = datetime.now(timezone.utc) - timedelta(seconds=1)
    logs = folder / 'sessions' / now.strftime('%Y/%m/%d')
    logs.mkdir(parents=True)
    event = dict(type='token_usage_record', timestamp=now.isoformat(),
                 payload=dict(response_id='example', model='example',
                              usage=dict(input_tokens=456, cached_input_tokens=123, output_tokens=7)))
    path = logs / 'rollout-11111111-1111-4111-8111-111111111111.jsonl'
    path.write_text(json.dumps(event) + '\n', encoding='utf-8')


if __name__ == '__main__':
    if len(sys.argv) == 3:
        exercise(Path(sys.argv[1]), sys.argv[2] == 'reopen')
    else:
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as directory:
            seed(Path(directory))
            for stage in ('launch', 'reopen'):
                subprocess.run([sys.executable, __file__, directory, stage], check=True, timeout=35)
            print('Desktop smoke test passed')
