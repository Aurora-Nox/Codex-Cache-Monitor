"""Desktop lifecycle tests that run on CI without a display or pywebview."""
from http.client import HTTPConnection
import json
from pathlib import Path
import socket
import tempfile
from types import SimpleNamespace
import unittest
import sys
from unittest.mock import patch

import desktop


class DesktopTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.folder = Path(folder.name)

    def test_second_launch_signals_and_lock_is_released(self):
        with desktop.single_instance(self.folder) as request:
            self.assertFalse(request.exists())
            with desktop.single_instance(self.folder, activate=False) as background:
                self.assertIsNone(background)
                self.assertFalse(request.exists())
            with desktop.single_instance(self.folder) as duplicate:
                self.assertIsNone(duplicate)
                self.assertTrue(request.exists())
        with desktop.single_instance(self.folder) as next_launch:
            self.assertFalse(next_launch.exists())

    def test_recover_invalid_settings_and_fit_smaller_screen(self):
        path = self.folder / 'window.json'
        screen = SimpleNamespace(x=0, y=0, width=1024, height=768)
        for raw in ('{', 'null', '{"width": -1, "height": true, "maximized": "no", "port": 0}'):
            path.write_text(raw, encoding='utf-8')
            state = desktop.read_state(path, [screen])
            self.assertLess(state['width'], screen.width)
            self.assertLess(state['height'], screen.height)
            self.assertFalse(state['maximized'])
            self.assertFalse(state['close_to_tray'])
            self.assertEqual(state['port'], desktop.DEFAULT_PORT)

    def test_close_preference_migration(self):
        path = self.folder / 'window.json'
        for saved, expected in [
            ({}, 'ask'), ({'close_to_tray': False}, 'ask'), ({'close_to_tray': True}, 'tray'),
            ({'close_action': 'exit', 'close_to_tray': True}, 'exit'),
            ({'close_action': 'tray'}, 'tray'), ({'close_action': 'ask'}, 'ask'),
            ({'close_action': 'invalid'}, 'ask'), ({'close_action': []}, 'ask'),
        ]:
            with self.subTest(saved=saved):
                path.write_text(json.dumps(saved), encoding='utf-8')
                state = desktop.read_state(path, [])
                self.assertEqual(state['close_action'], expected)
                self.assertEqual(state['close_to_tray'], expected == 'tray')

    def test_port_conflict_isolation_and_cleanup_on_gui_error(self):
        host = '127.0.0.1'
        with socket.socket() as other:
            other.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
            other.bind((host, 0))
            other.listen()
            port = other.getsockname()[1]
            with self.assertRaisesRegex(RuntimeError, 'GUI error'):
                with desktop.dashboard_service(self.folder, port) as server:
                    self.assertNotEqual(server.port, port)
                    self.assertEqual(server.server_address[0], host)
                    for headers, expected in [({}, 403), ({'X-Local-Monitor': '1'}, 200)]:
                        conn = HTTPConnection(host, server.port, timeout=3)
                        try:
                            conn.request('GET', '/api', headers=headers)
                            response = conn.getresponse()
                            self.assertEqual(response.status, expected)
                            if expected == 200:
                                self.assertEqual(json.loads(response.read())['sessions'], [])
                        finally:
                            conn.close()
                    raise RuntimeError('GUI error')
            self.assertEqual(server.fileno(), -1)
            self.assertNotEqual(other.fileno(), -1)


@unittest.skipUnless(sys.platform == 'win32', 'Windows sign-in settings')
class StartupTests(unittest.TestCase):
    def test_close_policy_failure_and_bypass(self):
        from windows_tray import Tray
        tray = Tray.__new__(Tray)
        tray.state = dict(close_action='ask', close_to_tray=False)
        tray.close_item = SimpleNamespace(Checked=False)
        tray.icon = SimpleNamespace(Visible=True)
        tray.forms = SimpleNamespace(CloseReason=SimpleNamespace(UserClosing=1))
        tray.exiting = False
        tray.close_prompt = None
        tray.save = unittest.mock.Mock(side_effect=OSError('read only'))
        tray.error = unittest.mock.Mock()
        self.assertFalse(tray.set_close_action('invalid'))
        tray.save.assert_not_called()
        self.assertFalse(tray.set_close_action('tray'))
        self.assertEqual(tray.state['close_action'], 'ask')
        self.assertFalse(tray.close_item.Checked)
        tray.error.assert_called_once()
        tray.ask_on_close = unittest.mock.Mock(return_value='exit')
        for visible, exiting, reason in [(False, False, 1), (True, True, 1), (True, False, 2)]:
            tray.icon.Visible, tray.exiting = visible, exiting
            event = SimpleNamespace(CloseReason=reason, Cancel=False)
            tray.closing(None, event)
            self.assertFalse(event.Cancel)
        tray.ask_on_close.assert_not_called()
        event = SimpleNamespace(CloseReason=1, Cancel=False)
        tray.closing(None, event)
        tray.ask_on_close.assert_called_once()
        self.assertFalse(event.Cancel)

    def test_register_and_remove_in_disposable_key(self):
        import windows_tray as tray
        import uuid
        import winreg
        key = r'Software\CodexCacheMonitorTest-' + uuid.uuid4().hex
        with patch.object(tray, 'RUN_KEY', key), patch.object(sys, 'frozen', True, create=True):
            with winreg.CreateKey(winreg.HKEY_CURRENT_USER, key):
                pass
            self.addCleanup(winreg.DeleteKey, winreg.HKEY_CURRENT_USER, key)
            with patch.object(sys, 'executable', r'C:\Example Folder\Monitor.exe'):
                self.assertIsNone(tray.startup_entry())
                tray.set_startup(True)
                self.assertEqual(tray.startup_entry(), r'"C:\Example Folder\Monitor.exe" --background')
                with patch.object(sys, 'executable', r'C:\Other.exe'):
                    with self.assertRaises(FileExistsError):
                        tray.set_startup(False)
                tray.set_startup(False)
                self.assertIsNone(tray.startup_entry())
