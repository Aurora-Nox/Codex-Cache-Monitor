"""Codex usage dashboard. Read-only metrics from local JSONL logs. No dependencies."""
from pathlib import Path
import json, os, sys, time, webbrowser, tomllib, re
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import Lock
from urllib.parse import urlsplit
from datetime import datetime

DIR = Path(__file__).resolve().parent
HOME = Path(os.environ.get('CODEX_HOME') or (Path.home()/'.codex'))
HOST,PORT='127.0.0.1',18741
ORIGIN=f'http://{HOST}:{PORT}'
ID=re.compile(r'[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}')
TAGS=(b'"token_usage_record"', b'"token_count"', b'"compacted"', b'"turn_context"')

def number(v): return v if isinstance(v,int) and v>=0 else 0

def usage(u):
    i=number(u.get('input_tokens')); c=number(u.get('cached_input_tokens'))
    if i<1 or c>i or u.get('cached_input_tokens') is None: return None
    return (i,c,number(u.get('output_tokens')))

class Rollout:
    def __init__(self,path):
        self.path=path; self.id=path.stem[-36:]; self.pos=0; self.stamp=None; self.records=[]; self.legacy=[];self.seen=set()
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
        self.records.append([ts,*u,str(p.get('model') or self.model or '')[:96]])

    @property
    def rows(self):return self.records or self.legacy

class Store:
    def __init__(self,home):self.home=home;self.logs={};self.last=0;self.names={};self.errors=0; self.cfg={}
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
    def report(self,key):
        self.update(); sessions=[]
        for id,log in self.logs.items():
            rows=log.rows
            if not rows:continue
            sessions.append(dict(id=id,name=self.names.get(id) or ('会话 '+id[:8]),time=rows[-1][0],count=len(rows),inp=sum(r[1] for r in rows),cache=sum(r[2] for r in rows),out=sum(r[3] for r in rows),model=rows[-1][4],window=log.window,bad=log.bad,legacy=log.legacy_only))
        sessions.sort(key=lambda x:x['time'],reverse=True)
        if not key or not any(s['id']==key for s in sessions):key=sessions[0]['id'] if sessions else None
        sel=self.logs.get(key)
        return dict(sessions=sessions,selected=key,rows=sel.rows if sel else [],cuts=sel.cuts if sel else [],config=self.cfg,errors=self.errors)

class Handler(BaseHTTPRequestHandler):
    lock=Lock()
    def log_message(self,*args):pass
    def do_GET(self):
        if self.headers.get('Host')!=f'{HOST}:{PORT}' or self.headers.get('Origin',ORIGIN)!=ORIGIN or self.headers.get('Sec-Fetch-Site','none') not in ('same-origin','none'):
            self.send_error(403);return
        path=urlsplit(self.path).path
        if path=='/':body=(DIR/'index.html').read_bytes();kind='text/html'
        elif path=='/api' or (path.startswith('/api/') and ID.fullmatch(path[5:])):
            if self.headers.get('X-Local-Monitor')!='1':self.send_error(403);return
            with self.lock:
                body=json.dumps(self.server.store.report(path[5:]),ensure_ascii=False,separators=(',',':')).encode('utf-8');kind='application/json'
        elif path=='/health':body=b'codex-local-monitor-v1';kind='text/plain'
        else:self.send_error(404);return
        self.server.last=time.monotonic();self.send_response(200)
        for k,v in [('Cache-Control','no-store'),('Content-Type',kind+'; charset=utf-8'),('Content-Length',str(len(body))),('X-Content-Type-Options','nosniff'),('Referrer-Policy','no-referrer'),('Content-Security-Policy',"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")]:self.send_header(k,v)
        self.end_headers()
        try:self.wfile.write(body)
        except (BrokenPipeError,ConnectionResetError):pass
    def setup(self):
        super().setup();self.connection.settimeout(4)

if __name__=='__main__':
    url=ORIGIN+'/'
    try:server=ThreadingHTTPServer((HOST,PORT),Handler)
    except OSError:
        from http.client import HTTPConnection
        probe=HTTPConnection(HOST,PORT,timeout=2);probe.request('GET','/health')
        if probe.getresponse().read(64)!=b'codex-local-monitor-v1':sys.exit('Port 18741 is already in use.')
        if '--open' in sys.argv:webbrowser.open(url)
        sys.exit()
    with server:
        server.store=Store(HOME);server.timeout=2;server.last=time.monotonic()
        if '--open' in sys.argv:webbrowser.open(url)
        try:
            while time.monotonic()-server.last < 1800:server.handle_request()
        except KeyboardInterrupt:pass
