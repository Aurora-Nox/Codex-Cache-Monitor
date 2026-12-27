"""Regression tests using synthetic usage logs, without local session data."""
import json
import tempfile
import unittest
from pathlib import Path

from monitor import Store, dashboard


class Groups(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.store = Store(Path(temp.name))
        self.folder = self.store.home / 'sessions/2026/01/01'
        self.folder.mkdir(parents=True)
        self.main, self.a, self.b = [f'12345678-0000-4000-8000-{n:012d}' for n in range(3)]

    def log(self, uid, parent=None, name=None, requests=(), cut=None):
        source = {'subagent': {'thread_spawn': {
            'parent_thread_id': parent, 'agent_nickname': name
        }}} if parent else 'cli'
        events = [dict(type='session_meta', payload=dict(id=uid, source=source,
                                                        instructions='private text'))]
        for second, rid, amount in requests:
            usage = dict(input_tokens=amount, cached_input_tokens=amount // 2, output_tokens=1)
            events.append(dict(type='token_usage_record', timestamp=f'2026-01-01T00:00:{second:02}Z',
                               payload=dict(response_id=rid, usage=usage)))
        if cut:
            events.append(dict(type='compacted', timestamp=f'2026-01-01T00:00:{cut:02}Z'))
        path = self.folder / f'rollout-{uid}.jsonl'
        path.write_text(''.join(json.dumps(e) + '\n' for e in events), encoding='utf8')
        self.store.last = 0

    def test_scopes_and_source(self):
        self.log(self.main, requests=[(1,'r1',100), (4,'r4',60)])
        self.log(self.a, self.main, 'North', [(1,'r1',100), (3,'r3',20)], cut=2)
        self.log(self.b, self.a, 'South', [(2,'r2',30)])
        result = self.store.report('', 'all')
        self.assertEqual(result['selected'], self.main)
        self.assertEqual([r[1] for r in result['rows']], [100,30,20,60])
        self.assertEqual(result['cutOwners'], [self.a])
        self.assertNotIn('private text', json.dumps(result))
        self.assertEqual([r[5] for r in self.store.report(self.main,'children')['rows']],
                         [self.b, self.a])
        self.assertEqual(len(self.store.report(self.main)['rows']), 2)
        self.assertEqual(len(self.store.report(self.a,'all')['rows']), 1)
        self.assertEqual({s['name'] for s in result['sessions'] if s['depth']}, {'North','South'})
        by_id = {s['id']: s for s in result['sessions']}
        self.assertTrue(by_id[self.main]['fallback'])
        self.assertFalse(by_id[self.a]['fallback'])
        self.assertFalse(by_id[self.b]['fallback'])

    def test_missing_parent_and_cycle(self):
        self.log(self.a, self.b, 'North', [(1,'a',10)])
        self.assertEqual(self.store.report(self.a,'children')['scope'], 'main')
        self.log(self.b, self.a, 'South', [(2,'b',20)])
        result = self.store.report(self.a,'all')
        self.assertEqual({s['root'] for s in result['sessions']}, {self.a,self.b})

    def test_empty_and_unrelated_sessions(self):
        self.assertEqual(self.store.report('', 'all')['rows'], [])
        self.log(self.main, requests=[(1,'r',10)])
        self.log(self.a, requests=[(2,'r',20)])
        result = self.store.report(self.main,'all')
        self.assertEqual(len(result['sessions']), 2)
        self.assertEqual(len({s['name'] for s in result['sessions']}), 2)
        self.assertEqual(result['rows'][0][1], 10)

    def test_generated_dashboard(self):
        self.assertEqual(Path(__file__).with_name('index.html').read_bytes(), dashboard())


if __name__ == '__main__':
    unittest.main()
