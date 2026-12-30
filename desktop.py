"""Optional native window for the local dashboard. Run with python desktop.py."""
from contextlib import contextmanager
import errno
import json
import os
from pathlib import Path
import sys
from threading import Event, Thread

import monitor

TITLE = 'Codex Cache Monitor'
DEFAULT_PORT = 18742
MIN_SIZE = (640, 480)


def profile_dir():
    if sys.platform == 'win32':
        root = os.getenv('LOCALAPPDATA') or Path.home() / 'AppData/Local'
    elif sys.platform == 'darwin':
        root = Path.home() / 'Library/Application Support'
    else:
        root = os.getenv('XDG_DATA_HOME') or Path.home() / '.local/share'
    return Path(root) / 'CodexCacheMonitor'


@contextmanager
def single_instance(folder, *, activate=True):
    """Hold an OS lock until shutdown. A second launch only requests focus."""
    folder.mkdir(mode=0o700, parents=True, exist_ok=True)
    request = folder / 'activate'
    with (folder / 'desktop.lock').open('a+b') as lock:
        lock.seek(0)
        try:
            if sys.platform == 'win32':
                import msvcrt
                msvcrt.locking(lock.fileno(), msvcrt.LK_NBLCK, 1)
            else:
                import fcntl
                fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except OSError as error:
            if error.errno not in (errno.EACCES, errno.EAGAIN):
                raise
            if activate:
                request.touch()
            yield None
            return
        request.unlink(missing_ok=True)
        yield request


def read_state(path, screens):
    try:
        saved = json.loads(path.read_text('utf-8'))
    except (OSError, ValueError):
        saved = {}
    if not isinstance(saved, dict):
        saved = {}

    def number(key, default, low, high):
        value = saved.get(key)
        return value if type(value) is int and low <= value <= high else default

    # Old releases wrote false even when the user had never chosen a behavior.
    close_action = saved.get('close_action')
    if close_action not in ('ask', 'tray', 'exit'):
        close_action = 'tray' if saved.get('close_to_tray') is True else 'ask'

    width = number('width', 1280, MIN_SIZE[0], 16384)
    height = number('height', 840, MIN_SIZE[1], 16384)
    if screens:
        screen = next((s for s in screens if s.x == s.y == 0), screens[0])
        width = max(MIN_SIZE[0], min(width, screen.width - 40))
        height = max(MIN_SIZE[1], min(height, screen.height - 90))
    return dict(width=width, height=height, maximized=saved.get('maximized') is True,
                token_alert=saved.get('token_alert') is True,
                hit_alert=saved.get('hit_alert') is True,
                token_limit=number('token_limit', 1000000, 1, 999999999999),
                hit_limit=number('hit_limit', 70, 1, 100),
                token_day=str(saved.get('token_day', ''))[:10],
                hit_day=str(saved.get('hit_day', ''))[:10],
                floating=saved.get('floating') is True,
                pinned=saved.get('pinned') is not False,
                left=number('left', None, -100000, 100000),
                top=number('top', None, -100000, 100000),
                close_action=close_action, close_to_tray=close_action == 'tray',
                port=number('port', DEFAULT_PORT, 1024, 65535))


@contextmanager
def dashboard_service(home, port):
    """Own a loopback server for exactly the lifetime of the native window."""
    try:
        server = monitor.create_server(monitor.HOST, port, home)
    except OSError as error:
        if error.errno not in (errno.EADDRINUSE, errno.EACCES):
            raise
        server = monitor.create_server(monitor.HOST, 0, home)
    with server:
        worker = Thread(target=server.serve_forever, args=(0.15,), daemon=True)
        worker.start()
        try:
            yield server
        finally:
            server.shutdown()
            worker.join()


def run_window(webview, folder, request, home, *, background=False):
    state_path = folder / 'window.json'
    state = read_state(state_path, webview.screens)
    if sys.platform == 'win32' and webview.guilib.renderer != 'edgechromium':
        raise RuntimeError('Microsoft Edge WebView2 Runtime is required for the desktop app.')
    webview.settings['ALLOW_DOWNLOADS'] = True  # Dashboard CSV save dialog
    webview.settings['ALLOW_FILE_URLS'] = False
    closed = Event()
    minimized = False
    def save():
        temp = state_path.with_suffix('.tmp')
        temp.write_text(json.dumps(state), encoding='utf-8')
        temp.replace(state_path)

    with dashboard_service(home, state['port']) as server:
        state['port'] = server.port
        window = webview.create_window(
            TITLE, server.origin + '/', width=state['width'], height=state['height'],
            maximized=state['maximized'], min_size=MIN_SIZE, text_select=True,
            zoomable=True, background_color='#10151C',
            hidden=background and sys.platform == 'win32',
        )

        def attach_tray():
            try:
                from windows_tray import Tray
                from floating import LiveUsage
                usage = LiveUsage(server.store, monitor.Handler.lock)
                window.tray = Tray(window.native, state, monitor.system_language(), save, usage)
            except Exception as exc:
                # before_show runs before WinForms decides whether to hide the form.
                window.hidden = False
                if sys.stderr:
                    print(f'Tray unavailable: {exc}', file=sys.stderr)

        if sys.platform == 'win32':
            from windows_frame import attach_frame
            window.events.before_show += lambda: attach_frame(window, server.origin)
            window.events.before_show += attach_tray

        def resize(width, height):
            if not minimized and not state['maximized'] and width >= MIN_SIZE[0] and height >= MIN_SIZE[1]:
                state.update(width=width, height=height)

        def minimize():
            nonlocal minimized
            minimized = True

        def maximize():
            nonlocal minimized
            minimized = False
            state['maximized'] = True

        def restore():
            nonlocal minimized
            minimized = False
            state['maximized'] = False

        def watch_launches():
            while not closed.wait(0.4):
                if request.exists():
                    request.unlink(missing_ok=True)
                    if minimized:
                        if state['maximized']:
                            window.maximize()
                        else:
                            window.restore()
                    window.show()

        window.events.resized += resize
        window.events.minimized += minimize
        window.events.maximized += maximize
        window.events.restored += restore
        window.events.closed += closed.set
        try:
            webview.start(watch_launches, private_mode=False, storage_path=str(folder / 'webview'),
                          icon=str(monitor.DIR / 'monitor.ico') if sys.platform == 'win32' else None)
        finally:
            closed.set()
        save()


def main():
    folder = profile_dir()
    background = '--background' in sys.argv[1:] and sys.platform == 'win32'
    with single_instance(folder, activate=not background) as request:
        if request is None:
            return
        try:
            import webview
        except ImportError as exc:
            raise RuntimeError('Install desktop dependencies with python -m pip install -r requirements-desktop.txt') from exc
        run_window(webview, folder, request, monitor.HOME, background=background)


if __name__ == '__main__':
    try:
        main()
    except Exception as exc:
        message = f'{exc}\n\nBrowser mode: python monitor.py --open'
        if sys.platform == 'win32' and not sys.stderr:
            import ctypes
            ctypes.windll.user32.MessageBoxW(None, message, TITLE, 0x10)
        else:
            print(message, file=sys.stderr)
        sys.exit(1)
