import unittest
from pathlib import Path
from tempfile import TemporaryDirectory

from alerts import due_alerts
from desktop import read_state


class Alerts(unittest.TestCase):
    def setUp(self):
        with TemporaryDirectory() as folder:
            self.state = read_state(Path(folder) / 'window.json', [])
        self.data = dict(tokens=1000000, hit=0.70, errors=0)
        self.day = '2026-12-29'

    def due(self):
        return set(due_alerts(self.state, self.data, self.day, False))

    def test_threshold_boundaries_and_independent_rules(self):
        self.assertEqual(self.due(), set())
        self.state.update(token_alert=True, hit_alert=True)
        self.assertEqual(self.due(), {'token_day'})
        self.data.update(hit=0, tokens=999999)
        self.assertEqual(self.due(), {'hit_day'})
        self.state.update(hit_alert=False)
        self.assertEqual(self.due(), set())

    def test_day_reset_and_partial_reads(self):
        self.state.update(token_alert=True, hit_alert=True, hit_limit=80)
        self.assertEqual(self.due(), {'token_day', 'hit_day'})
        self.state.update(token_day=self.day)
        self.assertEqual(self.due(), {'hit_day'})
        self.state.update(hit_day=self.day)
        self.assertEqual(self.due(), set())
        self.day = '2026-12-30'
        self.assertEqual(self.due(), {'token_day', 'hit_day'})
        self.data.update(errors=1)
        self.assertEqual(self.due(), set())
        self.data.update(errors=0, hit=None)
        self.assertEqual(self.due(), set())
