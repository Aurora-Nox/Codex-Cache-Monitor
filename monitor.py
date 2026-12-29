"""Codex usage dashboard. Read-only metrics from local JSONL logs. No dependencies."""
from pathlib import Path
from bisect import bisect_right
import json, os, sys, time, webbrowser, tomllib, re
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import Lock
from urllib.parse import urlsplit, parse_qs
from datetime import datetime

__version__ = '2.1.0-rc.1'
FROZEN = bool(getattr(sys, 'frozen', False))


def resource_dir():
    """Directory holding dashboard assets and locales (PyInstaller unpacks to _MEIPASS)."""
    if FROZEN and getattr(sys, '_MEIPASS', None):
        return Path(sys._MEIPASS)
    return Path(__file__).resolve().parent


DIR = resource_dir()
HOME = Path(os.environ.get('CODEX_HOME') or (Path.home()/'.codex'))
HOST,PORT='127.0.0.1',18741
ID=re.compile(r'[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}')
TAGS=(b'"session_meta"', b'"token_usage_record"', b'"token_count"', b'"compacted"', b'"turn_context"')

def number(v): return v if isinstance(v,int) and v>=0 else 0

def usage(u):
    i=number(u.get('input_tokens')); c=number(u.get('cached_input_tokens'))
    if i<1 or c>i or u.get('cached_input_tokens') is None: return None
    return (i,c,number(u.get('output_tokens')))

class Rollout:
    def __init__(self,path):
        self.path=path; self.id=path.stem[-36:]; self.pos=0; self.stamp=None; self.records=[]; self.legacy=[];self.seen=set()
        self.parent=None; self.nickname=''; self.response_ids=[]
        self.model='';self.prev=None;self.window=0;self.cuts=[];self.bad=0;self.legacy_only=True

    def read(self):
        st=self.path.stat();stamp=(st.st_ino,st.st_size,st.st_mtime_ns)
        if self.stamp==stamp: return
        if self.stamp and (self.stamp[0]!=stamp[0] or st.st_size<=self.pos): self.__init__(self.path)
        with self.path.open('rb') as stream:
            stream.seek(self.pos)
            for line in stream:
                if not line.endswith(b'\n'):break  # wait for an in-progress write
                if any(t in line[:320] for t in TAGS):
                    try: self.event(json.loads(line))
                    except (KeyError,ValueError,TypeError,AttributeError,OverflowError): self.bad+=1
                self.pos+=len(line)
        self.stamp=stamp

    def event(self,e):
        k=e['type'];p=e.get('payload') or {}
        if k=='session_meta':
            # A fork can contain metadata from an earlier session.
            if p.get('id') != self.id:
                return
            source = p.get('source')
            agent = source.get('subagent') if isinstance(source, dict) else None
            spawn = agent.get('thread_spawn') if isinstance(agent, dict) else None
            if isinstance(spawn, dict):
                parent = spawn.get('parent_thread_id')
                if isinstance(parent, str) and ID.fullmatch(parent) and parent != self.id:
                    self.parent = parent
                for name in (p.get('agent_nickname'), spawn.get('agent_nickname'),
                             p.get('agent_role'), spawn.get('agent_role')):
                    if isinstance(name, str) and name.strip():
                        self.nickname = name.strip()[:96]
                        break
            return
        if k=='turn_context': self.model=str(p.get('model') or '')[:96];return
        if k=='event_msg' and p.get('type')=='token_count':
            info=p.get('info') or {}; self.window=number(info.get('model_context_window')) or self.window
            if not self.legacy_only:return
            total=info.get('total_token_usage'); u=usage(info.get('last_token_usage') or {})
            if not u or not total or total==self.prev:return
            self.prev=total;self.legacy.append([int(datetime.fromisoformat(e['timestamp']).timestamp()*1000),*u,self.model]);return
        if k=='compacted': self.cuts.append(int(datetime.fromisoformat(e['timestamp']).timestamp()*1000));return
        if k!='token_usage_record':return
        rid=p.get('response_id');u=usage(p.get('usage') or {})
        if not u: self.bad+=1;return
        if rid and rid in self.seen:return
        ts=int(datetime.fromisoformat(e['timestamp']).timestamp()*1000)
        if rid:self.seen.add(rid)
        self.legacy_only=False; self.legacy.clear()
        self.response_ids.append(rid)
        self.records.append([ts,*u,str(p.get('model') or self.model or '')[:96]])

    @property
    def rows(self):return self.records or self.legacy

def add_usage(target, count, inp, cache, out, stamp):
    target[0] += count
    target[1] += inp
    target[2] += cache
    target[3] += out
    target[4] = max(target[4], stamp)


def usage_item(values, **identity):
    count, inp, cache, out, latest = values
    return dict(identity, count=count, inp=inp, cache=cache, out=out, time=latest)


class Store:
    def __init__(self, home):
        self.home = home
        self.logs = {}
        self.last = 0
        self.names = {}
        self.errors = 0
        self.cfg = {}
        self.summaries = {}
        self.range_cache = {}
    def update(self):
        if self.last and time.monotonic()-self.last<1.5:return
        self.errors=0;active=set();names={}
        try:
            with (self.home/'session_index.jsonl').open('rb') as stream:
                for line in stream:
                    try:
                        item=json.loads(line);names[item['id']]=str(item.get('thread_name') or '')[:120]
                    except (ValueError,TypeError,KeyError):continue
        except OSError:pass
        self.names=names
        for path in (self.home/'sessions').glob('*/*/*/rollout-*.jsonl'):
            key=path.stem[-36:]
            if not ID.fullmatch(key):continue
            active.add(key)
            log=self.logs.get(key)
            if log is None or log.path!=path:log=self.logs[key]=Rollout(path)
            try: log.read()
            except OSError:self.errors+=1
        for key in set(self.logs)-active:del self.logs[key]
        self.cfg={}
        try:
            c=tomllib.loads((self.home/'config.toml').read_text('utf-8-sig'))
            self.cfg['threshold']=number(c.get('model_auto_compact_token_limit'))
        except (ValueError,OSError):pass
        self.last=time.monotonic()
    def ancestry(self, key):
        """Follow explicit spawn links, skipping empty intermediate logs."""
        seen = {key}
        parents = []
        while (parent := self.logs[key].parent) in self.logs:
            if parent in seen:
                return []  # Keep malformed cycles accessible independently.
            seen.add(parent)
            if self.logs[parent].rows:
                parents.append(parent)
            key = parent
        return parents

    def summarize(self, members):
        """Deduplicate within one tree, preferring ancestors over inherited copies."""
        used = set()
        result = {}
        for depth, uid, path, stamp in members:
            log = self.logs[uid]
            rows = log.rows
            if not log.legacy_only:
                if used:
                    rows = [row for rid, row in zip(log.response_ids, rows) if not rid or rid not in used]
                if len(members) > 1:
                    used.update(log.seen)
            if rows:
                result[uid] = (rows, sum(r[1] for r in rows), sum(r[2] for r in rows), sum(r[3] for r in rows))
        return result

    def overview(self, bounds, *, cache=None):
        """Aggregate deduplicated roots. Refresh only when a moving cutoff passes a row."""
        if cache is None:
            cache = self.range_cache
        start, end = bounds[:2]
        trend = len(bounds) > 2
        edges, until, prior_start, prior_end = bounds[2:] if trend else ((start, end), end, start, start)
        key = (trend, edges, prior_start)
        items, agents, models = [], [], {}
        series = [[0, 0, 0, 0] for _ in edges[1:]]
        previous = [0, 0, 0, 0]
        for root, (_, members) in self.summaries.items():
            cached = cache.get(root)
            if (cached is None or cached[0] != key or not cached[1] <= until <= cached[2]
                    or not cached[3] <= prior_end <= cached[4]):
                next_row, next_prior = end, start
                bins = {}
                prior = [0, 0, 0, 0]
                tree_agents, tree_models = [], {}
                total = [0] * 5
                for uid, (rows, *_) in members.items():
                    agent = [0] * 5
                    for stamp, i, c, o, model in rows:
                        if start <= stamp < until:
                            add_usage(agent, 1, i, c, o, stamp)
                            if model not in tree_models:
                                tree_models[model] = [0] * 5
                            add_usage(tree_models[model], 1, i, c, o, stamp)
                            if not trend:
                                continue
                            index = bisect_right(edges, stamp) - 1
                            if index not in bins:
                                bins[index] = [0, 0, 0, 0]
                            bucket = bins[index]
                        elif prior_start <= stamp < prior_end:
                            bucket = prior
                        else:
                            if until <= stamp < next_row:
                                next_row = stamp
                            if prior_end <= stamp < next_prior:
                                next_prior = stamp
                            continue
                        bucket[0] += 1
                        bucket[1] += i
                        bucket[2] += c
                        bucket[3] += o
                    if agent[0]:
                        tree_agents.append(usage_item(agent, id=uid))
                        add_usage(total, *agent)
                item = usage_item(total, id=root)
                cached = (key, until, next_row, prior_end, next_prior, item, bins, prior,
                          tree_agents, tree_models)
                cache[root] = cached
            item, bins, prior, tree_agents, tree_models = cached[5:]
            if item['count']:
                items.append(item)
                agents.extend(tree_agents)
                # Merge into fresh totals so repeated polls never mutate a cached tree.
                for model, values in tree_models.items():
                    add_usage(models.setdefault(model, [0] * 5), *values)
            for index, values in bins.items():
                for j, value in enumerate(values):
                    series[index][j] += value
            for j, value in enumerate(prior):
                previous[j] += value
        result = {'from': start, 'to': end, 'items': items, 'agents': agents,
                  'models': [usage_item(values, model=name) for name, values in models.items()]}
        if trend:
            result.update(edges=list(edges), series=series, previous=previous)
        return result

    def refresh_trees(self):
        self.update()
        order, trees = [], {}
        for uid, log in self.logs.items():
            if log.rows:
                parents = self.ancestry(uid)
                root = parents[-1] if parents else uid
                order.append((len(parents), root, uid))
                trees.setdefault(root, []).append((len(parents), uid, log.path, log.stamp))

        # One changed member can affect every descendant's response IDs.
        # Keep only current trees. Names and configuration are read separately.
        summaries = {}
        for root, tree in trees.items():
            signature = tuple(sorted(tree))
            cached = self.summaries.get(root)
            if cached is None or cached[0] != signature:
                self.range_cache.pop(root, None)
                cached = (signature, self.summarize(signature))
            summaries[root] = cached
        for root in self.range_cache.keys() - summaries.keys():
            del self.range_cache[root]
        self.summaries = summaries
        return order

    def report(self, key, scope='main', bounds=None):
        order = self.refresh_trees()
        summaries = self.summaries
        sessions, rows_by_id, groups = [], {}, {}

        for depth, root, uid in sorted(order):
            summary = summaries[root][1].get(uid)
            if summary is None:
                continue
            log = self.logs[uid]
            rows, inp, cache, out = summary
            rows_by_id[uid] = rows
            named = log.nickname or self.names.get(uid)
            name = named or ('会话 ' + uid[:8] + '…' + uid[-6:])
            item = dict(id=uid, name=name, fallback=not named, root=root, parent=log.parent, depth=depth,
                        time=rows[-1][0], count=len(rows), inp=inp, cache=cache, out=out,
                        model=rows[-1][4], window=log.window, bad=log.bad, legacy=log.legacy_only)
            groups.setdefault(root, []).append(item)
            sessions.append(item)

        sessions.sort(key=lambda x: x['time'], reverse=True)
        if key not in rows_by_id:
            key = sessions[0]['root'] if sessions else None
        if bounds is not None:
            return dict(sessions=sessions, selected=key, scope='overview', rows=[], cuts=[], cutOwners=[],
                        overview=self.overview(bounds), config=self.cfg,
                        systemLanguage=system_language(), errors=self.errors)
        members = groups.get(key, [])
        if scope not in ('all', 'children') or len(members) < 2:
            scope = 'main'
            rows = rows_by_id.get(key, [])
            cuts = self.logs[key].cuts if key else []
            owners = [key] * len(cuts)
        else:
            ids = [item['id'] for item in members if scope == 'all' or item['id'] != key]
            rows = sorted(([*row, uid] for uid in ids for row in rows_by_id[uid]), key=lambda r: r[0])
            events = sorted((t, uid) for uid in ids for t in self.logs[uid].cuts)
            cuts = [t for t, uid in events]
            owners = [uid for t, uid in events]
        return dict(sessions=sessions, selected=key, scope=scope, rows=rows,
                    cuts=cuts, cutOwners=owners, config=self.cfg,
                    systemLanguage=system_language(), errors=self.errors)

LANGUAGES = 'en zh-CN zh-TW hi es ar fr bn pt ru id ur de ja pcm arz mr vi te ha tr pa sw fil ta yue fa ko th jv it gu am pl my uk uz ms nl ro kk km af el sv cs hu he ca sr bg hr da fi nb sk lt sl lv et'.split()


def unique_fields(items):
    result = {}
    for key, value in items:
        if key in result:
            raise ValueError(f'duplicate field: {key}')
        result[key] = value
    return result


def load_languages(folder):
    files = {p.stem: p for p in folder.glob('*.json')}
    if set(files) != set(LANGUAGES):
        raise ValueError(f'language list mismatch: {sorted(set(files) ^ set(LANGUAGES))}')
    packs = {}
    for code in LANGUAGES:
        try:
            fields = json.loads(files[code].read_text('utf-8'), object_pairs_hook=unique_fields)
            if not isinstance(fields, dict):
                raise ValueError('expected an object')
            for key, value in fields.items():
                if not isinstance(value, str) or not value.strip():
                    raise ValueError(f'empty or invalid: {key}')
            packs[code] = fields
        except (OSError, ValueError) as exc:
            raise ValueError(f'{code}: {exc}') from exc
    reference = packs['en']
    for code, fields in packs.items():
        if fields.keys() != reference.keys():
            raise ValueError(f'{code}: missing or extra keys: {sorted(fields.keys() ^ reference.keys())}')
        for key, value in fields.items():
            expected = sorted(re.findall(r'\{\d+\}', reference[key]))
            if sorted(re.findall(r'\{\d+\}', value)) != expected or re.search(r'[{}]', re.sub(r'\{\d+\}', '', value)):
                raise ValueError(f'{code}: invalid placeholders: {key}')
    return packs


def bidi_balanced(text):
    """Check that Unicode bidi isolate/embed controls are properly closed."""
    opens = '\u2066\u2067\u2068'
    embeds = '\u202a\u202b\u202d\u202e'
    stack = []
    for ch in text:
        if ch in opens or ch in embeds:
            stack.append(ch)
        elif ch == '\u2069':
            if not stack or stack[-1] not in opens:
                return False
            stack.pop()
        elif ch == '\u202c':
            if not stack or stack[-1] not in embeds:
                return False
            stack.pop()
    return not stack


def audit_locales(folder, glossary_path=None):
    """Return review candidates (locale, key, rule, en, value, detail) for non-English locales."""
    folder = Path(folder)
    packs = load_languages(folder)
    meta = json.loads(Path(glossary_path or folder.parent / 'docs' / 'glossary.json').read_text('utf-8'))
    non_latin = set(meta.get('nonLatin', [])) | set(meta.get('rtl', []))
    proper = set(meta.get('properKeys', []))
    labels = set(meta.get('labelKeys', []))
    must_by_locale = meta.get('must', {})
    reference = packs['en']
    def fold(text):
        return text.replace('\u0130', 'i').replace('I', 'i').casefold()
    rows = []
    for code in sorted(packs):
        if code == 'en':
            continue
        pack = packs[code]
        must = must_by_locale.get(code, {})
        for key, value in pack.items():
            if key == 'name':
                continue
            source = reference[key]
            if code in non_latin and key not in proper and value == source and len(source) > 2 and re.search('[A-Za-z]', source):
                rows.append((code, key, 'identical', source, value, 'same as English in a non-Latin-script locale'))
            if key in labels and len(source) <= 20 and len(value) > max(len(source) * 2.2, len(source) + 6):
                rows.append((code, key, 'long-label', source, value, f'{len(value)} chars vs {len(source)} in English'))
            if code in non_latin and '"' in value:
                rows.append((code, key, 'ascii-quote', source, value, 'ASCII double quote in non-Latin or RTL text'))
            if not bidi_balanced(value):
                rows.append((code, key, 'bidi-unbalanced', source, value, 'unbalanced Unicode bidi control characters'))
            expected = must.get(key)
            if expected and not any(fold(term) in fold(value) for term in expected):
                rows.append((code, key, 'glossary', source, value, 'expected to contain: ' + ' | '.join(expected)))
    return rows


def write_locale_audit(out_path, folder=None, glossary_path=None):
    rows = audit_locales(folder or DIR / 'locales', glossary_path or DIR / 'docs' / 'glossary.json')
    clean = lambda value: str(value).replace('\t', ' ').replace('\r', ' ').replace('\n', ' ')
    lines = ['locale\tkey\trule\ten\tvalue\tdetail']
    lines += ['\t'.join(clean(cell) for cell in row) for row in rows]
    Path(out_path).write_text('\n'.join(lines) + '\n', encoding='utf-8', newline='\n')
    return rows


def dashboard():
    template = (DIR / 'dashboard.html').read_text('utf-8')
    css = (DIR / 'dashboard.css').read_text('utf-8')
    js = '\n'.join((DIR / name).read_text('utf-8') for name in ('dashboard.data.js', 'dashboard.chart.js', 'dashboard.js'))
    packs = load_languages(DIR / 'locales')
    payload = json.dumps(packs, ensure_ascii=False, separators=(',', ':')).replace('<', r'\u003c')
    template = template.replace('/*__CSS__*/', css, 1).replace('/*__JS__*/', js, 1)
    return template.replace('/*LANGUAGE_PACKS*/{}', payload, 1).encode('utf-8')


def system_language():
    """Prefer the display language over regional date and number formats."""
    if sys.platform == 'win32':
        import ctypes, locale
        lang_id = ctypes.windll.kernel32.GetUserDefaultUILanguage()
        return locale.windows_locale.get(lang_id, '').replace('_', '-')
    for key in ('LC_ALL', 'LC_MESSAGES', 'LANGUAGE', 'LANG'):
        value = os.environ.get(key, '').split(':')[0].split('.')[0]
        if value and value not in ('C', 'POSIX'):
            return value.replace('_', '-')
    return ''

def overview_bounds(query):
    params = parse_qs(query, keep_blank_values=True)
    for field in ('from', 'to'):
        values = params.get(field, [])
        if len(values) != 1 or not re.fullmatch(r'[0-9]{1,15}', values[0]):
            raise ValueError('expected epoch milliseconds')
    start, end = int(params['from'][0]), int(params['to'][0])
    if not start < end <= 253402300800000:
        raise ValueError('invalid date range')
    extra = ('edges', 'until', 'priorFrom', 'priorTo')
    if not any(k in params for k in extra):
        return start, end
    if any(len(params.get(k, [])) != 1 for k in extra):
        raise ValueError('incomplete trend bounds')
    parts = params['edges'][0].split(',')
    stamps = [params[k][0] for k in extra[1:]]
    if not 2 <= len(parts) <= 32 or any(not re.fullmatch(r'[0-9]{1,15}', v) for v in parts + stamps):
        raise ValueError('invalid trend timestamps')
    edges = tuple(map(int, parts))
    until, prior_start, prior_end = map(int, stamps)
    if (edges[0] != start or edges[-1] != end or any(a >= b for a, b in zip(edges, edges[1:]))
            or not prior_start < prior_end <= start <= until <= end):
        raise ValueError('invalid trend range')
    return start, end, edges, until, prior_start, prior_end


class Handler(BaseHTTPRequestHandler):
    lock=Lock()
    def log_message(self,*args):pass
    def do_GET(self):
        origin=self.server.origin
        if self.headers.get('Host')!=f'{self.server.host}:{self.server.port}' or self.headers.get('Origin',origin)!=origin or self.headers.get('Sec-Fetch-Site','none') not in ('same-origin','none'):
            self.send_error(403);return
        request=urlsplit(self.path)
        path=request.path
        if path=='/':body=dashboard();kind='text/html'
        elif path in ('/api', '/api/overview') or (path.startswith('/api/') and ID.fullmatch(path[5:])):
            if self.headers.get('X-Local-Monitor')!='1':self.send_error(403);return
            bounds = None
            if path == '/api/overview':
                try:
                    bounds = overview_bounds(request.query)
                except ValueError:
                    self.send_error(400);return
            with self.lock:
                data = self.server.store.report(path[5:], parse_qs(request.query).get('scope', ['main'])[0], bounds)
                body=json.dumps(data,ensure_ascii=False,separators=(',',':')).encode('utf-8');kind='application/json'
        elif path=='/health':body=b'codex-local-monitor-v1';kind='text/plain'
        else:self.send_error(404);return
        self.server.last=time.monotonic();self.send_response(200)
        for k,v in [('Cache-Control','no-store'),('Content-Type',kind+'; charset=utf-8'),('Content-Length',str(len(body))),('X-Content-Type-Options','nosniff'),('Referrer-Policy','no-referrer'),('Content-Security-Policy',"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")]:self.send_header(k,v)
        self.end_headers()
        try:self.wfile.write(body)
        except (BrokenPipeError,ConnectionResetError):pass
    def setup(self):
        super().setup();self.connection.settimeout(4)

class MonitorServer(ThreadingHTTPServer):
    # On Windows SO_REUSEADDR can share a live listener with another instance.
    allow_reuse_address = sys.platform != 'win32'

    def server_bind(self):
        if sys.platform == 'win32':
            import socket
            self.socket.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
        super().server_bind()


def create_server(host, port, home):
    """Bind first so an OS-assigned port is reflected in same-origin checks."""
    store = Store(home)
    server = MonitorServer((host, port), Handler)
    server.host = host
    server.port = server.server_port
    server.origin = f'http://{host}:{server.port}'
    server.store = store
    server.timeout = 2
    server.last = time.monotonic()
    return server


def parse_args(argv):
    def env_port():
        raw=os.environ.get('CODEX_MONITOR_PORT','18741')
        if not raw.isdigit() or not 1<=int(raw)<=65535:raise ValueError('CODEX_MONITOR_PORT must be between 1 and 65535')
        return int(raw)
    host=os.environ.get('CODEX_MONITOR_HOST','127.0.0.1')
    port=env_port()
    flags=set()
    args=list(argv)
    i=0
    while i<len(args):
        a=args[i];i+=1
        val=None
        if '=' in a and a.startswith('--'):
            a,val=a.split('=',1)
        if a in ('-h','--help'):
            flags.add('--help');continue
        if a in ('--host','--port'):
            if val is None:
                if i>=len(args):raise ValueError(f'{a} requires a value')
                val=args[i];i+=1
            if a=='--host':
                if not val or any(c in val for c in ' \t\r\n/'):raise ValueError('invalid host')
                host=val
            else:
                if not val.isdigit() or not 1<=int(val)<=65535:raise ValueError('--port must be an integer between 1 and 65535')
                port=int(val)
        elif a in ('--open','--build-static','--check-locales','--audit-locales','--version'):
            flags.add(a)
        else:raise ValueError(f'unknown argument: {a}')
    return host,port,flags

if __name__=='__main__':
    try:host,port,flags=parse_args(sys.argv[1:])
    except ValueError as e:sys.exit(f'error: {e}')
    if '--help' in flags:
        print('usage: monitor.py [--host HOST] [--port PORT] [--open] [--build-static] [--check-locales] [--audit-locales] [--version] [--help]')
        sys.exit(0)
    if '--version' in flags:
        print(f'Codex Cache Monitor {__version__}')
        sys.exit(0)
    if '--build-static' in flags:
        out = (Path.cwd() if FROZEN else DIR) / 'index.html'
        out.write_bytes(dashboard())
        print(f'Built {out} for legacy local servers')
        sys.exit(0)
    if '--check-locales' in flags:
        packs = load_languages(DIR / 'locales')
        print(f'OK: {len(packs)} languages, {len(packs["en"])-1} messages each')
        sys.exit(0)
    if '--audit-locales' in flags:
        try:
            rows = write_locale_audit(DIR / 'docs' / 'locale-audit.tsv')
        except (OSError, ValueError) as e:
            sys.exit(f'error: {e}')
        counts = {}
        for row in rows:
            counts[row[2]] = counts.get(row[2], 0) + 1
        summary = ', '.join(f'{rule}: {counts[rule]}' for rule in sorted(counts)) or 'none'
        print(f'Audit: {len(rows)} review candidate(s) ({summary}); wrote docs/locale-audit.tsv')
        sys.exit(0)
    url=f'http://{host}:{port}/'
    try:server=create_server(host,port,HOME)
    except OSError:
        from http.client import HTTPConnection
        ok=False
        try:
            probe=HTTPConnection(host,port,timeout=2);probe.request('GET','/health')
            ok=probe.getresponse().read(64)==b'codex-local-monitor-v1'
        except OSError:pass
        if not ok:sys.exit(f'Port {port} is already in use.')
        if '--open' in flags:webbrowser.open(url)
        sys.exit()
    with server:
        if '--open' in flags:webbrowser.open(url)
        try:
            while time.monotonic()-server.last < 1800:server.handle_request()
        except KeyboardInterrupt:pass
