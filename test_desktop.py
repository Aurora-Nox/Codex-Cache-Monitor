"""Desktop lifecycle tests that run on CI without a display or pywebview."""
from http.client import HTTPConnection
import json
from pathlib import Path
import socket
import tempfile
from types import SimpleNamespace
import unittest

import desktop


class DesktopTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.folder = Path(folder.name)

    def test_second_launch_signals_and_lock_is_released(self):
        with desktop.single_instance(self.folder) as request:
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
            self.assertEqual(state['port'], desktop.DEFAULT_PORT)

    def test_port_conflict_isolation_and_cleanup_on_gui_error(self):
        host = '127.0.0.1'
        with socket.socket() as other:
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
