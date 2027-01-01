"""Integrate the dashboard header with a resizable Windows frame."""
import ctypes
from ctypes import wintypes
import sys


COMMANDS = dict(minimize=0xF020, maximize=0xF030, restore=0xF120, close=0xF060)
WM_NCCALCSIZE = 0x0083
WM_NCDESTROY = 0x0082
WM_WINDOWPOSCHANGING = 0x0046
WM_SIZE = 5
WM_SYSCOMMAND = 0x0112
SUBCLASS = ctypes.WINFUNCTYPE(ctypes.c_ssize_t, wintypes.HWND, wintypes.UINT,
                             wintypes.WPARAM, wintypes.LPARAM, ctypes.c_size_t, ctypes.c_size_t)


class WindowPos(ctypes.Structure):
    _fields_ = [('hwnd', wintypes.HWND), ('after', wintypes.HWND),
                ('x', ctypes.c_int), ('y', ctypes.c_int), ('cx', ctypes.c_int),
                ('cy', ctypes.c_int), ('flags', wintypes.UINT)]


def attach_frame(window, origin):
    from System import Action
    from System.Windows.Forms import FormWindowState

    form = window.native
    view = form.webview
    user = ctypes.windll.user32
    common = ctypes.windll.comctl32
    default = common.DefSubclassProc
    default.restype = ctypes.c_ssize_t
    default.argtypes = (wintypes.HWND, wintypes.UINT, wintypes.WPARAM, wintypes.LPARAM)
    hwnd = wintypes.HWND(form.Handle.ToInt64())
    enabled = False
    active = False
    maximized = None
    caption_height = 0
    was_normal = form.WindowState == FormWindowState.Normal
    restoring = False

    def initialize(sender, event):
        nonlocal enabled
        if event.IsSuccess:
            try:
                # WebView2 routes CSS drag regions to the Windows caption handler.
                view.CoreWebView2.Settings.IsNonClientRegionSupportEnabled = True
                enabled = True
            except Exception as exc:
                if sys.stderr:
                    print(f'Using system title bar: {exc}', file=sys.stderr)

    @SUBCLASS
    def frame(handle, message, wparam, lparam, key, data):
        nonlocal caption_height, was_normal, restoring
        # Keep the native caption style for taskbar, snap and work-area sizing.
        # Give the title area to WebView2, leaving just the top resize border.
        if message == WM_NCCALCSIZE and active:
            rect = wintypes.RECT.from_address(lparam)
            top, left = rect.top, rect.left
            default(handle, message, wparam, lparam)
            client_top = top + rect.left - left
            caption_height = rect.top - client_top
            rect.top = client_top
            return 0
        # WinForms re-applies a caption to the restored client size. Only
        # correct its redundant resize, never a user resize or a snap.
        if message == WM_SIZE:
            restoring = active and not was_normal and wparam == 0
            was_normal = wparam == 0
        if message == WM_WINDOWPOSCHANGING and restoring:
            pos = WindowPos.from_address(lparam)
            if not pos.flags & 1:
                rect = wintypes.RECT()
                user.GetWindowRect(hwnd, ctypes.byref(rect))
                if pos.cx == rect.right - rect.left and pos.cy == rect.bottom - rect.top + caption_height:
                    pos.cy -= caption_height
                restoring = False
        if message == WM_NCDESTROY:
            common.RemoveWindowSubclass(hwnd, frame, key)
        return default(handle, message, wparam, lparam)

    def set_custom_frame(value):
        nonlocal active
        if active != value:
            active = value
            # SWP_FRAMECHANGED | NOMOVE | NOSIZE | NOZORDER | NOACTIVATE
            user.SetWindowPos(hwnd, None, 0, 0, 0, 0, 0x37)

    def sync(*_):
        nonlocal maximized
        current = form.WindowState == FormWindowState.Maximized
        if active and current != maximized:
            maximized = current
            view.ExecuteScriptAsync(f'document.documentElement.classList.toggle("maximized", {str(current).lower()})')

    def close_preference(value):
        # Only the local dashboard can read or update the native tray policy.
        result = []
        def run():
            tray = getattr(window, 'tray', None)
            if not tray or not tray.icon.Visible or str(view.Source).split('#')[0] != origin + '/':
                return
            if value is not None and not tray.set_close_action(value):
                return
            result.append(tray.state['close_action'])
        form.Invoke(Action(run))
        return result[0] if result else None

    window.expose(close_preference)

    def window_command(command):
        labels = {}
        def run():
            nonlocal maximized
            if not enabled or str(view.Source).split('#')[0] != origin + '/':
                return
            if command in ('theme-dark', 'theme-light', 'theme-gray'):
                tray = getattr(window, 'tray', None)
                if tray:
                    tray.graphite = command == 'theme-gray'
                    tray.dark = command != 'theme-light'
                    if tray.overlay:
                        tray.overlay.apply_theme()
            elif command == 'labels':
                user.GetSystemMenu.restype = wintypes.HMENU
                menu = wintypes.HMENU(user.GetSystemMenu(hwnd, False))
                for name, code in COMMANDS.items():
                    label = ctypes.create_unicode_buffer(128)
                    user.GetMenuStringW(menu, code, label, len(label), 0)
                    labels[name] = label.value.split('\t')[0].split('(&')[0].replace('&', '').strip() or name.title()
            elif command == 'ready':
                maximized = None
                set_custom_frame(True)
                sync()
            elif active and command in COMMANDS:
                user.PostMessageW(hwnd, WM_SYSCOMMAND, COMMANDS[command], 0)
        form.Invoke(Action(run))
        return labels or None

    if not common.SetWindowSubclass(hwnd, frame, 1, 0):
        return
    window.frame_callback = frame
    view.CoreWebView2InitializationCompleted += initialize
    view.NavigationStarting += lambda *_: set_custom_frame(False)
    form.Resize += sync
    window.expose(window_command)
