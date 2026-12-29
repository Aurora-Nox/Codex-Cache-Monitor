"""Regression tests using synthetic usage logs, without local session data."""
import json
import tempfile
import unittest
from pathlib import Path

import monitor
from monitor import Store, dashboard, parse_args, resource_dir


def validate_schema(schema, value, path='$'):
    """Small JSON Schema subset validator for docs/api-schema.json (stdlib only)."""
    expected = schema.get('type')
    if expected:
        types = expected if isinstance(expected, list) else [expected]
        checks = {
            'object': lambda v: isinstance(v, dict),
            'array': lambda v: isinstance(v, list),
            'string': lambda v: isinstance(v, str),
            'boolean': lambda v: isinstance(v, bool),
            'null': lambda v: v is None,
            'integer': lambda v: isinstance(v, int) and not isinstance(v, bool),
            'number': lambda v: isinstance(v, (int, float)) and not isinstance(v, bool),
        }
        if not any(checks[t](value) for t in types):
            raise AssertionError(f'{path}: expected {types}, got {type(value).__name__}')
    if 'enum' in schema and value not in schema['enum']:
        raise AssertionError(f'{path}: {value!r} not in {schema["enum"]}')
    if 'minimum' in schema and value < schema['minimum']:
        raise AssertionError(f'{path}: {value} < {schema["minimum"]}')
    if isinstance(value, dict):
        for key in schema.get('required', []):
            if key not in value:
                raise AssertionError(f'{path}: missing required key {key!r}')
        for key, sub in schema.get('properties', {}).items():
            if key in value:
                validate_schema(sub, value[key], f'{path}.{key}')
    if isinstance(value, list):
        if len(value) < schema.get('minItems', 0) or len(value) > schema.get('maxItems', len(value)):
            raise AssertionError(f'{path}: array length {len(value)} out of bounds')
        prefix = schema.get('prefixItems', [])
        for i, sub in enumerate(prefix):
            if i < len(value):
                validate_schema(sub, value[i], f'{path}[{i}]')
        if 'items' in schema:
            for i in range(len(prefix), len(value)):
                validate_schema(schema['items'], value[i], f'{path}[{i}]')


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
        for second, rid, amount, *model in requests:
            usage = dict(input_tokens=amount, cached_input_tokens=amount // 2, output_tokens=1)
            events.append(dict(type='token_usage_record', timestamp=f'2026-01-01T00:00:{second:02}Z',
                               payload=dict(response_id=rid, usage=usage, model=model[0] if model else '')))
        if cut:
            events.append(dict(type='compacted', timestamp=f'2026-01-01T00:00:{cut:02}Z'))
        path = self.folder / f'rollout-{uid}.jsonl'
        path.write_text(''.join(json.dumps(e) + '\n' for e in events), encoding='utf8')
        self.store.last = 0

    def test_floating_usage_dedup_cutoff_and_rollover(self):
        from datetime import datetime, timezone, timedelta
        from threading import Lock
        from floating import LiveUsage
        live = LiveUsage(self.store, Lock())
        start = datetime(2026, 1, 1, tzinfo=timezone.utc)
        self.log(self.main, requests=[(1, 'a', 80, 'first')])
        self.log(self.a, self.main, requests=[(1, 'a', 80, 'first'), (3, 'b', 20, 'next')])
        self.assertEqual(live(start + timedelta(seconds=2))['tokens'], 81)
        now = start + timedelta(seconds=4)
        self.assertEqual(live(now), dict(tokens=102, hit=0.5, model='next', errors=0))
        self.log(self.b, requests=[(4, 'c', 50)])
        self.assertEqual(live(now)['model'], '')
        self.assertEqual(live(now)['tokens'], 153)
        self.assertEqual(live(now + timedelta(days=1)),
                         dict(tokens=0, hit=None, model=None, errors=0))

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

    def test_tree_refresh_after_append_rename_and_removal(self):
        self.log(self.main, requests=[(1, 'first', 100)])
        self.log(self.a, self.main, requests=[(2, 'shared', 30), (3, 'third', 20)])
        self.log(self.b, requests=[(4, 'other', 50)])
        self.assertEqual(len(self.store.report(self.main, 'children')['rows']), 2)
        other = self.store.summaries[self.b]
        path = self.folder / f'rollout-{self.main}.jsonl'
        event = dict(type='token_usage_record', timestamp='2026-01-01T00:00:02Z',
                     payload=dict(response_id='shared', usage=dict(input_tokens=40, cached_input_tokens=10)))
        with path.open('a', encoding='utf8') as stream:
            stream.write(json.dumps(event) + '\n')
        self.store.last = 0
        report = self.store.report(self.main, 'all')
        self.assertEqual([r[1] for r in report['rows']], [100, 40, 20])
        self.assertIs(self.store.summaries[self.b], other)
        index = self.store.home / 'session_index.jsonl'
        index.write_text(json.dumps(dict(id=self.main, thread_name='Renamed')), encoding='utf8')
        self.store.last = 0
        report = self.store.report(self.main, 'children')
        self.assertEqual([r[1] for r in report['rows']], [20])
        self.assertEqual(next(s['name'] for s in report['sessions'] if s['id'] == self.main), 'Renamed')
        path.unlink()
        self.store.last = 0
        self.assertEqual([r[1] for r in self.store.report(self.a)['rows']], [30, 20])
        self.assertNotIn(self.main, self.store.summaries)

    def test_overview_preserves_group_dedup_date_bounds_and_refresh(self):
        self.log(self.main, requests=[(1,'r1',100), (4,'r4',60)])
        self.log(self.a, self.main, 'North', [(1,'r1',100), (3,'r3',20)])
        self.log(self.b, requests=[(2,'r2',30)])
        base = 1767225600000
        def report(start, end):
            return self.store.report('', bounds=(base+start*1000, base+end*1000))
        data = report(1,4)
        schema = json.loads(Path(__file__).with_name('docs').joinpath('api-schema.json').read_text('utf8'))
        validate_schema(schema, data)
        self.assertEqual(data['rows'], [])
        self.assertNotIn('private text', json.dumps(data))
        by_id = {item['id']: item for item in data['overview']['items']}
        self.assertEqual(len(by_id), 2)
        self.assertEqual(by_id[self.main], dict(id=self.main, count=2, inp=120, cache=60,
                                               out=2, time=base+3000))
        self.assertEqual(report(3,4)['overview']['items'][0]['inp'], 20)
        self.assertEqual(report(5,6)['overview']['items'], [])
        self.log(self.b, requests=[(2,'r2',30), (5,'r5',90)])
        self.assertEqual(report(5,6)['overview']['items'][0]['inp'], 90)
        (self.folder / f'rollout-{self.b}.jsonl').unlink()
        self.store.last = 0
        self.assertEqual(report(5,6)['overview']['items'], [])
        self.assertNotIn(self.b, self.store.range_cache)

    def test_overview_agent_and_model_attribution(self):
        self.log(self.main, requests=[(1,'shared',100,'X'), (2,'switch',60,'Y'), (5,'later',40,'Z')])
        self.log(self.a, self.main, 'Worker', [(1,'shared',100,'copy'), (3,'a',20,'Y')])
        self.log(self.b, self.main, 'Worker', [(4,'b',10)])
        other = self.b[:-1] + '9'
        self.log(other, requests=[(2,'shared',30,'X')])
        base = 1767225600000
        def report():
            return self.store.report('', bounds=(base+1000, base+5000))['overview']
        view = report()
        self.assertEqual(report(), view)
        for field in ('items', 'agents', 'models'):
            self.assertEqual([sum(s[k] for s in view[field]) for k in ('count','inp','cache','out')],
                             [5,220,110,5])
        self.assertEqual({a['id']: a['inp'] for a in view['agents']},
                         {self.main:160, self.a:20, self.b:10, other:30})
        self.assertEqual({m['model']: (m['inp'],m['time']-base) for m in view['models']},
                         {'X':(130,2000), 'Y':(80,3000), '':(10,4000)})
        self.log(other, requests=[(2,'shared',30,'X'), (3,'added',15,'Y')])
        self.assertEqual({m['model']:m['inp'] for m in report()['models']}, {'X':130,'Y':95,'':10})
        self.assertEqual({m['model']:m['inp'] for m in view['models']}, {'X':130,'Y':80,'':10})

    def test_history_dedup_and_moving_cutoffs(self):
        self.log(self.main, requests=[(1,'r1',100), (2,'r2',60), (5,'r5',30), (8,'r8',90)])
        self.log(self.a, self.main, 'North', [(5,'r5',30), (7,'r7',10)])
        self.log(self.b, requests=[(7,'r7',20), (9,'r9',200)])
        base = 1767225600000
        def at(second):
            return base + second * 1000
        def report(until, prior):
            query = f'from={at(5)}&to={at(9)}&edges={at(5)},{at(6)},{at(7)},{at(9)}'
            bounds = monitor.overview_bounds(query + f'&until={at(until)}&priorFrom={at(1)}&priorTo={at(prior)}')
            return self.store.report('', bounds=bounds)['overview']
        early = report(8, 2)
        self.assertEqual(early['previous'], [1,100,50,1])
        self.assertEqual(early['series'], [[1,30,15,1],[0,0,0,0],[2,30,15,2]])
        late = report(9, 3)
        for key in ('agents', 'models'):
            self.assertEqual(sum(x['inp'] for x in early[key]), 60)
            self.assertEqual(sum(x['inp'] for x in late[key]), 150)
        self.assertEqual(late['previous'], [2,160,80,2])
        self.assertEqual(late['series'][-1], [3,120,60,3])
        self.assertEqual(sum(x['inp'] for x in late['items']), 150)
        self.assertEqual(report(8, 2), early)
        with self.assertRaises(ValueError):
            monitor.overview_bounds('from=1&to=4&edges=1,4')
        for invalid in ('edges=1,2,2,4', 'edges=1,9', 'edges=1,a,4', 'edges=1,4&until=2'):
            with self.assertRaises(ValueError):
                monitor.overview_bounds('from=1&to=4&until=3&priorFrom=0&priorTo=1&' + invalid)

    def test_overview_query(self):
        self.assertEqual(monitor.overview_bounds('from=10&to=21'), (10,21))
        for bad in ('', 'from=1', 'to=3', 'from=2&to=2', 'from=5&to=2', 'from=x&to=4',
                    'from=1&from=1&to=5', 'from=1&to=999999999999999'):
            with self.assertRaises(ValueError, msg=bad):
                monitor.overview_bounds(bad)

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

    def test_api_schema_matches_report(self):
        schema = json.loads(Path(__file__).with_name('docs').joinpath('api-schema.json').read_text('utf-8'))
        self.log(self.main, requests=[(1, 'r1', 100), (4, 'r4', 60)], cut=2)
        self.log(self.a, self.main, 'North', [(3, 'r3', 20)])
        for key, scope in (('', 'all'), (self.main, 'main'), (self.main, 'children')):
            validate_schema(schema, self.store.report(key, scope))
        with self.assertRaises(AssertionError):
            validate_schema(schema, {'sessions': []})


class Cli(unittest.TestCase):
    def test_parse_args(self):
        self.assertEqual(parse_args([]), ('127.0.0.1', 18741, set()))
        self.assertEqual(parse_args(['--port', '19000', '--open']), ('127.0.0.1', 19000, {'--open'}))
        self.assertEqual(parse_args(['--host=0.0.0.0', '--port=19001', '--build-static']),
                         ('0.0.0.0', 19001, {'--build-static'}))
        self.assertEqual(parse_args(['--help']), ('127.0.0.1', 18741, {'--help'}))
        self.assertEqual(parse_args(['--version']), ('127.0.0.1', 18741, {'--version'}))
        for bad in (['--port', '0'], ['--port', '70000'], ['--port', 'x'], ['--port'],
                    ['--host', 'a/b'], ['--bogus'], ['--host']):
            with self.assertRaises(ValueError, msg=bad):
                parse_args(bad)

    def test_resource_dir_frozen(self):
        from unittest import mock
        self.assertEqual(resource_dir(), Path(monitor.__file__).resolve().parent)
        with mock.patch.object(monitor, 'FROZEN', True), mock.patch.object(monitor.sys, '_MEIPASS', 'C:/bundle', create=True):
            self.assertEqual(resource_dir(), Path('C:/bundle'))
        with mock.patch.object(monitor, 'FROZEN', True), mock.patch.object(monitor.sys, '_MEIPASS', None, create=True):
            self.assertEqual(resource_dir(), Path(monitor.__file__).resolve().parent)

    def test_parse_args_environment(self):
        import os
        old = os.environ.get('CODEX_MONITOR_PORT'), os.environ.get('CODEX_MONITOR_HOST')
        try:
            os.environ['CODEX_MONITOR_PORT'] = '18888'
            os.environ['CODEX_MONITOR_HOST'] = '127.0.0.1'
            self.assertEqual(parse_args([])[:2], ('127.0.0.1', 18888))
            self.assertEqual(parse_args(['--port', '18889'])[:2], ('127.0.0.1', 18889))
            os.environ['CODEX_MONITOR_PORT'] = 'bad'
            with self.assertRaises(ValueError):
                parse_args([])
        finally:
            for key, value in zip(('CODEX_MONITOR_PORT', 'CODEX_MONITOR_HOST'), old):
                if value is None:
                    os.environ.pop(key, None)
                else:
                    os.environ[key] = value


class LocaleAudit(unittest.TestCase):
    def test_glossary_matches_languages(self):
        root = Path(__file__).resolve().parent
        glossary = json.loads((root / 'docs' / 'glossary.json').read_text('utf-8'))
        reference = json.loads((root / 'locales' / 'en.json').read_text('utf-8'))
        for code, terms in glossary['must'].items():
            self.assertTrue((root / 'locales' / f'{code}.json').exists(), code)
            for key, expected in terms.items():
                self.assertIn(key, reference, (code, key))
                self.assertTrue(expected and all(isinstance(t, str) and t for t in expected), (code, key))

    def test_bidi_balanced(self):
        from monitor import bidi_balanced
        self.assertTrue(bidi_balanced('plain'))
        self.assertTrue(bidi_balanced('\u2066(UTC+8)\u2069'))
        self.assertFalse(bidi_balanced('\u2066(unclosed'))
        self.assertFalse(bidi_balanced('extra\u2069'))
        self.assertFalse(bidi_balanced('\u2069\u2066x'))
        self.assertTrue(bidi_balanced('\u202bRTL\u202c'))

    def test_audit_rules_fire_on_synthetic_pack(self):
        import monitor
        from unittest import mock
        en = {'name': 'English', 'title': 'T', 'utc': 'UTC', 'refresh': 'Refresh', 'export': 'Export',
              'hit': 'Cache hit rate', 'help': 'Help', 'paused': 'Paused'}
        ja = {'name': '日本語', 'title': 'T', 'utc': 'UTC', 'refresh': 'Refresh',
              'export': 'エクスポートするための長いボタン', 'hit': 'キャッシュ率',
              'help': '"unclosed', 'paused': '\u2066x'}
        meta = {'source': 'en', 'nonLatin': ['ja'], 'rtl': [], 'properKeys': ['name', 'title', 'utc'],
                'labelKeys': ['export'], 'must': {'ja': {'hit': ['ヒット率']}}}
        with tempfile.TemporaryDirectory() as tmp:
            glossary = Path(tmp) / 'glossary.json'
            glossary.write_text(json.dumps(meta), 'utf-8')
            with mock.patch.object(monitor, 'load_languages', return_value={'en': en, 'ja': ja}):
                rows = monitor.audit_locales(Path(tmp), glossary)
        rules = {row[2] for row in rows}
        self.assertEqual(rules, {'identical', 'long-label', 'ascii-quote', 'bidi-unbalanced', 'glossary'})
        self.assertEqual(len(rows), 5)

    def test_repository_locales_audit_is_clean(self):
        from monitor import audit_locales
        root = Path(__file__).resolve().parent
        rows = audit_locales(root / 'locales', root / 'docs' / 'glossary.json')
        blocking = [row for row in rows if row[2] != 'long-label']
        self.assertEqual(blocking, [])
        self.assertLess(len(rows), 40)


if __name__ == '__main__':
    unittest.main()
