// DOM smoke tests for the assembled dashboard page. Uses jsdom (dev dependency only) and synthetic data.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { JSDOM, VirtualConsole } = require('jsdom');

const ROOT = '11111111-1111-4111-8111-111111111111';
const SUB = '22222222-2222-4222-8222-222222222222';

function payload() {
  const base = 1766880000000;
  const rows = [];
  const rates = [0.9, 0.92, 0.88, 0.91, 0.45, 0.89, 0.9, 0.91, 0.87, 0.93, 0.35];
  for (let i = 0; i < 11; i++) {
    const inp = 1000 + i * 100;
    rows.push([base + i * 60000, inp, Math.round(inp * rates[i]), 3 + i, i < 6 ? 'gpt-6.2' : 'gpt-6.3', ROOT]);
  }
  rows.push([base + 11 * 60000, 500, 470, 5, 'gpt-6.3', SUB]);
  const rsum = rows.filter(r => r[5] === ROOT);
  const ssum = rows.filter(r => r[5] === SUB);
  const sum = (arr, k) => arr.reduce((a, r) => a + r[k], 0);
  const session = (id, name, rr, depth, parent) => ({
    id, name, fallback: false, root: ROOT, parent, depth,
    time: rr.at(-1)[0], count: rr.length, inp: sum(rr, 1), cache: sum(rr, 2), out: sum(rr, 3),
    model: rr.at(-1)[4], window: 258400, bad: 0, legacy: false,
  });
  const sessions = [session(SUB, 'Researcher', ssum, 1, ROOT), session(ROOT, 'Demo Session', rsum, 0, null)];
  return {
    sessions, selected: ROOT, scope: 'all', rows,
    cuts: [base + 7 * 60000 + 30000], cutOwners: [ROOT],
    config: { threshold: 300000 }, systemLanguage: 'en-US', errors: 0,
  };
}

function canvasContext() {
  const gradient = { addColorStop() {} };
  return {
    scale() {}, drawImage() {}, beginPath() {}, moveTo() {}, lineTo() {}, stroke() {}, fill() {}, arc() {},
    fillText() {}, setLineDash() {}, closePath() {}, rect() {}, clearRect() {}, fillRect() {},
    save() {}, restore() {}, createLinearGradient: () => gradient,
    measureText: () => ({ width: 10 }),
  };
}

async function waitFor(fn, timeout = 4000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (fn()) return true;
    await new Promise(resolve => setTimeout(resolve, 20));
  }
  throw new Error('waitFor timeout');
}

test('dashboard DOM smoke: render, filters, theme, CSV export', async () => {
  const html = readFileSync(join(__dirname, 'index.html'), 'utf8');
  const blobs = [];
  const downloads = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', () => {});
  const dom = new JSDOM(html, {
    url: `http://127.0.0.1:18741/#${ROOT}`,
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    virtualConsole: vc,
    beforeParse(window) {
      const data = payload();
      window.fetch = async () => ({ ok: true, json: async () => data });
      window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
      window.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
      window.setInterval = () => 0;
      window.HTMLElement.prototype.scrollIntoView = function () { this.dataset.scrolled='true'; };
      Object.defineProperty(window.HTMLCanvasElement.prototype, 'clientWidth', { get: () => 640 });
      Object.defineProperty(window.HTMLCanvasElement.prototype, 'clientHeight', { get: () => 222 });
      window.HTMLCanvasElement.prototype.getContext = () => canvasContext();
      window.URL.createObjectURL = blob => { blobs.push(blob); return 'blob:smoke'; };
      window.URL.revokeObjectURL = () => {};
      window.HTMLAnchorElement.prototype.click = function click() {
        downloads.push({ download: this.download, href: this.href });
      };
    },
  });
  const { window } = dom;
  const { document } = window;
  const $ = id => document.getElementById(id);
  const click = el => el.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));

  try {
    await waitFor(() => $('title').textContent === 'Demo Session' && $('rows').children.length > 0);
    assert.equal($('detail').hidden, false);
    assert.equal($('closePreference').hidden,true);
    let preference='ask';
    window.pywebview={api:{close_preference:async value=>{
      if(value!==null)preference=value;
      return preference;
    }}};
    window.dispatchEvent(new window.Event('pywebviewready'));
    await waitFor(()=>!$('closePreference').hidden);
    assert.equal($('closeAction').value,'ask');
    $('closeAction').value='tray';
    $('closeAction').dispatchEvent(new window.Event('change'));
    await waitFor(()=>!$('closeAction').disabled);
    assert.equal(preference,'tray');
    preference='exit';
    window.dispatchEvent(new window.Event('closepreferencechange'));
    await waitFor(()=>$('closeAction').value==='exit');
    assert.equal($('welcome').hidden,true);
    assert.equal(document.querySelector('main').hidden,false);
    assert.equal(document.querySelectorAll('.card .spark path[d]').length,4);
    assert.equal(document.querySelectorAll('.session .meter').length,2);
    assert.equal($('emptyChart').hidden,true);
    $('search').value='missing-session';
    $('search').dispatchEvent(new window.Event('input'));
    click(document.querySelector('.empty-list button'));
    assert.equal($('search').value,'');
    assert.equal(document.querySelectorAll('.session').length,2);
    click($('pause'));
    assert.equal($('pause').getAttribute('aria-pressed'),'true');
    assert.equal($('pause').querySelectorAll('svg').length,2);
    assert.equal($('rows').children.length, 10);
    assert.equal($('page').textContent, '1 / 2');
    assert.equal($('owner').hidden, false);
    assert.deepEqual(Array.from($('meta').querySelectorAll('.badge'),x=>x.textContent),['gpt-6.2','gpt-6.3']);
    const firstRequest=$('rows').firstElementChild.querySelector('.request-toggle');
    const modelLabel=firstRequest.querySelector('.request-model');
    assert.equal(modelLabel.textContent,'gpt-6.3');
    assert.ok(modelLabel.nextElementSibling.classList.contains('request-time'));
    assert.match(modelLabel.nextElementSibling.textContent,/\d\d:\d\d:\d\d/);
    assert.ok(firstRequest.getAttribute('aria-label').startsWith('gpt-6.3 · '));
    assert.match($('size').textContent, /12/);

    // The largest uncached anomaly is request 11. The chart can also
    // reach the first request on page two and respects the selected sorting.
    const current = () => document.querySelector('#rows [aria-current="true"]');
    const key = k => $('plot').dispatchEvent(new window.KeyboardEvent('keydown', { key:k, bubbles:true }));
    const pick = x => {
      const event = new window.MouseEvent('click', { bubbles:true });
      Object.defineProperty(event, 'offsetX', { value:x });
      $('plot').dispatchEvent(event);
    };
    assert.match($('peak').textContent, /1,300/);
    click($('peak'));
    assert.match(current().title, /#11$/);
    // Sorting moves the selected request. Its details must follow the request,
    // and must never be counted as an additional request.
    click(current().querySelector('button'));
    assert.match(current().nextElementSibling.textContent,/700/);
    $('rowSort').value='miss';
    $('rowSort').dispatchEvent(new window.Event('change'));
    assert.equal(current(),$('rows').firstElementChild);
    assert.equal(current().querySelector('button').getAttribute('aria-expanded'),'true');
    assert.match(current().nextElementSibling.textContent,/700/);
    assert.equal($('page').textContent,'1 / 2');
    click(current().querySelector('button'));
    $('rowSort').value='time';
    pick(42);
    assert.equal($('page').textContent, '2 / 2');
    assert.equal(document.activeElement, current());
    assert.equal(current().dataset.scrolled, 'true');
    assert.match(current().title, /#1$/);
    $('rowSort').value = 'miss';
    pick(42);
    assert.equal($('page').textContent, '1 / 2');
    assert.match(current().title, /#1$/);
    $('rowSort').value = 'time';
    key('End');
    assert.match($('tip').textContent,/Researcher/);
    assert.equal($('tip').querySelector('.tip-head strong').textContent,'94.00%');
    key('ArrowLeft');
    assert.equal($('tip').querySelector('.tip-head .low').textContent,'35.00%');
    assert.deepEqual(Array.from($('tip').querySelectorAll('.tip-values bdi'),e=>e.textContent),['2,000','700','1,300']);
    assert.match($('plot').getAttribute('aria-valuetext'),/35\.00%[\s\S]*1,300/);
    assert.doesNotMatch($('tip').textContent,/Researcher/);
    key('Enter');
    assert.match(current().title, /#11$/);
    click($('locate'));
    assert.match(current().textContent, /Researcher/);
    click(document.querySelector('#density [data-density="compact"]'));
    assert.equal(document.documentElement.dataset.density, 'compact');
    assert.equal(window.localStorage.getItem('codex-cache-monitor.density'), 'compact');

    // Model switch at a high hit rate stays visible and filterable.
    assert.equal($('switches').hidden,false);
    assert.equal($('diagnosis').open,false);
    assert.match($('diagnosisSummary').textContent,/2 of 12/);
    click($('diagnosis').querySelector('summary'));
    assert.equal($('diagnosis').open,true);
    assert.equal($('trend').hidden,true);
    // Same-model baseline is 90.5%. Post-cut hits are 87%, then 93%.
    assert.match($('recovery').textContent,/90.5%.*#2/);
    click($('switches'));
    assert.equal($('rows').children.length,1);
    assert.match($('rows').firstChild.title,/gpt-6.2 → gpt-6.3/);
    assert.match($('rows').firstChild.querySelector('.request-toggle').getAttribute('aria-label'),/gpt-6.2 → gpt-6.3/);
    click($('switches'));
    // Brush an inclusive subrange. A generated click after release must not navigate.
    const drag = (type,x) => {
      const event = new window.MouseEvent(type,{bubbles:true});
      Object.defineProperties(event,{offsetX:{value:x},pointerId:{value:5}});
      $('plot').dispatchEvent(event);
    };
    drag('pointerdown',628);drag('pointermove',468);
    assert.match($('liveRange').textContent,/4/);
    drag('pointerup',468);pick(468);
    assert.equal($('selection').hidden,false);
    assert.equal($('rows').children.length,4);
    assert.equal($('trend').hidden,false);
    assert.match($('trend').textContent,/Previous range/);
    assert.equal(document.querySelectorAll('.change:not([hidden]) b').length,4);
    assert.equal($('liveRange').textContent,'');
    click($('resetBrush'));
    assert.equal($('selection').hidden,true);
    assert.equal($('rows').children.length,10);
    const shiftLeft=()=> $('plot').dispatchEvent(new window.KeyboardEvent('keydown',{key:'ArrowLeft',shiftKey:true}));
    key('End');shiftLeft();key('Escape');
    assert.equal($('selection').hidden,true);
    key('End');shiftLeft();shiftLeft();key('Enter');
    assert.equal($('rows').children.length,3);

    // Range switch: entire session keeps all 12 rows (10 per page).
    const ranges = $('rangeTools');
    const custom = document.querySelector('#period button[data-n="custom"]');
    click(ranges);
    click(custom);
    $('rangeFrom').dispatchEvent(new window.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    assert.equal(document.activeElement,ranges);
    assert.equal($('rangeOptions').hidden,true);
    assert.equal($('rows').children.length,3);
    click(ranges);
    click(document.querySelector('#period button[data-n="0"]'));
    assert.equal(ranges.getAttribute('aria-expanded'),'false');
    assert.equal($('sessionTrends').open,false);
    click($('sessionTrends').querySelector('summary'));
    assert.match($('rangeCount').textContent,/12/);
    click($('sessionTrends').querySelector('summary'));
    assert.match($('size').textContent, /12/);
    assert.equal($('rows').children.length, 10);

    // Drop filter: two weak rows in synthetic data, chip toggles it off.
    const weakBtn = document.querySelector('#signals button[data-signal="weak"]');
    click(weakBtn);
    assert.equal($('filterChip').hidden, false);
    assert.equal($('rows').children.length, 2);
    assert.match($('size').textContent, /2/);
    click($('filterChip'));
    assert.equal($('filterChip').hidden, true);
    assert.match($('size').textContent, /12/);

    // Detail search + hit-rate band.
    const search = $('rowSearch');
    search.value = 'gpt-6.3';
    search.dispatchEvent(new window.Event('input', { bubbles: true }));
    assert.equal($('rows').children.length, 6);
    const band = $('rateBand');
    band.value = 'low';
    band.dispatchEvent(new window.Event('change', { bubbles: true }));
    assert.equal($('rows').children.length, 1);

    // A chart selection outside the search results must not change the CSV.
    pick(42);
    assert.equal($('excluded').hidden, false);
    assert.equal(search.value, 'gpt-6.3');
    assert.equal(band.value, 'low');
    click($('dismiss'));
    assert.equal($('excluded').hidden, true);
    pick(42);

    // CSV export honours the search/band filters and includes a UTF-8 BOM.
    click($('rows').firstElementChild.querySelector('button'));
    $('exportCsv').click();
    click($('rows').firstElementChild.querySelector('button'));
    assert.equal(blobs.length, 1);
    assert.equal(downloads.length, 1);
    assert.match(downloads[0].download, /^codex-cache-[0-9a-f]{8}-\d{8}T\d{6}\.csv$/);
    // Blob.text() strips a UTF-8 BOM, so inspect the raw bytes for EF BB BF.
    const bytes = Buffer.from(await blobs[0].arrayBuffer());
    assert.deepEqual([...bytes.subarray(0, 3)], [0xEF, 0xBB, 0xBF]);
    const csv = bytes.toString('utf8').replace(/^\uFEFF/, '');
    const lines = csv.trimEnd().split('\r\n');
    assert.equal(lines.length, 2); // header + the one filtered row
    assert.match(lines[0], /Time/);
    assert.match(lines[1], /gpt-6\.3/);

    // Explicitly revealing the excluded request resets only detail filters.
    click($('reveal'));
    assert.equal($('excluded').hidden, true);
    assert.equal(search.value, '');
    assert.equal(band.value, 'all');
    assert.equal($('page').textContent, '2 / 2');
    assert.match(current().title, /#1$/);

    // Clearing filters restores all rows.
    search.value = '';
    search.dispatchEvent(new window.Event('input', { bubbles: true }));
    band.value = 'all';
    band.dispatchEvent(new window.Event('change', { bubbles: true }));
    assert.equal($('rows').children.length, 10);

    // The alternate chart supports navigation too. An empty range disables it.
    click(document.querySelector('#chartView [data-view="tokens"]'));
    pick(42);
    assert.match(current().title, /#1$/);
    click(ranges);
    click(custom);
    $('rangeFrom').value='2025-12-30';
    $('rangeTo').value='2025-12-27';
    click($('applyRange'));
    assert.match($('size').textContent,/12/);
    assert.match(ranges.textContent,/2025-12-27.*2025-12-30/);
    click(ranges);
    click(custom);
    $('rangeFrom').value='2099-01-01';
    $('rangeTo').value='';
    click($('applyRange'));
    assert.match(ranges.textContent,/2099-01-01/);
    assert.equal($('rangeOptions').hidden,true);
    assert.equal($('locate').disabled,true);
    assert.equal($('emptyChart').hidden,false);
    assert.equal(document.querySelectorAll('.spark:not([hidden])').length,0);
    assert.equal($('plot').tabIndex,-1);
    assert.equal($('peak'),null);
    pick(42);
    assert.equal(current(),null);
    assert.equal($('excluded').hidden,true);
    click(ranges);
    click(document.querySelector('#period button[data-n="10"]'));
    assert.equal($('locate').disabled,false);
    assert.equal($('plot').tabIndex,0);

    // The Graphite preview retains the previously stored gray value.
    const theme = $('theme');
    const graphite=document.querySelector('[data-theme-choice="gray"]');
    assert.equal(graphite.textContent,'Graphite');
    click(graphite.querySelector('i'));
    assert.equal(graphite.getAttribute('aria-pressed'),'true');
    assert.equal(theme.value,'gray');
    assert.equal(document.documentElement.dataset.theme, 'gray');
    assert.equal(window.localStorage.getItem('codex-cache-monitor.theme'), 'gray');
    theme.value = 'dark';
    theme.dispatchEvent(new window.Event('change', { bubbles: true }));
    assert.equal(document.documentElement.dataset.theme, 'dark');
    assert.equal(graphite.getAttribute('aria-pressed'),'false');
    assert.equal(document.querySelectorAll('#palettes [aria-pressed="true"]').length,1);
  } finally {
    window.close();
  }
});

test('loading, first-use hint, retry, offline snapshot and large numbers', async () => {
  const html=readFileSync(join(__dirname,'index.html'),'utf8');
  let finish;
  const dom=new JSDOM(html,{
    url:'http://127.0.0.1:18741/',runScripts:'dangerously',virtualConsole:new VirtualConsole(),
    beforeParse(window){
      window.fetch=()=>new Promise(resolve=>{finish=resolve});
      window.matchMedia=()=>({matches:false});
      window.ResizeObserver=class { observe(){} };
      window.setInterval=()=>0;
    }
  });
  const {window}=dom;
  const $=id=>window.document.getElementById(id);
  try{
    assert.equal($('welcome').getAttribute('aria-busy'),'true');
    finish({ok:true,json:async()=>({...payload(),sessions:[],rows:[],selected:null})});
    await waitFor(()=>!$('retry').hidden);
    assert.match($('welcomeHint').textContent,/Send a request/);
    $('retry').click();
    finish({ok:false});
    await waitFor(()=>$('status').classList.contains('offline'));
    assert.equal($('welcome').hidden,false);
    const data=payload();
    data.rows[0][1]=1234567890;
    $('retry').click();
    finish({ok:true,json:async()=>data});
    await waitFor(()=>$('welcome').hidden);
    assert.equal($('input').tabIndex,0);
    assert.equal($('input').querySelector('.exact').textContent,$('input').title);
    assert.equal($('notice').hidden,true);
    $('refresh').click();
    finish({ok:false});
    await waitFor(()=>!$('notice').hidden);
    assert.equal($('welcome').hidden,true);
    assert.equal($('title').textContent,'Demo Session');
  }finally{window.close()}
});

test('overview opens by default, supports empty ranges and drills into the same dates', async()=>{
  const html=readFileSync(join(__dirname,'index.html'),'utf8');
  const now=Date.now(),today=new Date().setHours(0,0,0,0);
  const data=payload();
  data.rows.forEach((r,i)=>{r[0]=i===0?today-1:now});
  data.rows[0][4]='outside-range';
  data.rows[1][4]='';
  data.cuts=[];data.cutOwners=[];
  const input=data.rows.slice(1).reduce((v,r)=>v+r[1],0);
  let fail=false,prior=[1,1000,750,100];
  const dom=new JSDOM(html,{
    url:'http://127.0.0.1:18741/',runScripts:'dangerously',virtualConsole:new VirtualConsole(),
    beforeParse(window){
      window.matchMedia=()=>({matches:false});
      window.ResizeObserver=class {observe(){}};
      window.setInterval=()=>0;
      window.fetch=async path=>{
        if(fail)return {ok:false};
        const url=new URL(path,'http://localhost');
        if(url.pathname==='/api/overview'){
          const from=Number(url.searchParams.get('from')),to=Number(url.searchParams.get('to'));
          const items=from===today?[{id:ROOT,count:11,inp:input,cache:input/2,out:200,time:now}]:[];
          const edges=url.searchParams.get('edges').split(',').map(Number);
          const series=edges.slice(1).map(()=>[0,0,0,0]);
          if(items.length)series[0]=[11,input,input/2,200];
          const previous=prior;
          const agents=items.length?[
            {id:ROOT,count:10,inp:input-500,cache:input/2-470,out:195,time:now},
            {id:SUB,count:1,inp:500,cache:470,out:5,time:now}
          ]:[];
          const models=agents.map(({id,...stats})=>({...stats,model:id===ROOT?'alpha':''}));
          return {ok:true,json:async()=>({...data,scope:'overview',rows:[],overview:{from,to,items,agents,models,edges,series,previous}})};
        }
        return {ok:true,json:async()=>data};
      };
    }
  });
  const {window}=dom,$=id=>window.document.getElementById(id);
  const range=k=>window.document.querySelector('[data-range='+k+']');
  try{
    await waitFor(()=>!$('overview').hidden);
    assert.equal($('detail').hidden,true);
    assert.equal($('globalHit').textContent,'50.0%');
    // Auto width follows the viewport. A keyboard override survives resizing until reset.
    const handle=$('splitter'),widthKey='codex-cache-monitor.sidebarWidth';
    const resize=width=>{
      Object.defineProperty(window.document.documentElement,'clientWidth',{configurable:true,value:width});
      window.dispatchEvent(new window.Event('resize'));
    };
    Object.defineProperty($('sidebar'),'offsetWidth',{configurable:true,get:()=>Number(handle.getAttribute('aria-valuenow'))});
    const press=key=>handle.dispatchEvent(new window.KeyboardEvent('keydown',{key,bubbles:true}));
    resize(1536);
    assert.equal(handle.getAttribute('aria-valuenow'),'346');
    press('ArrowLeft');
    assert.equal(window.localStorage.getItem(widthKey),'338');
    resize(1920);
    assert.equal(handle.getAttribute('aria-valuenow'),'338');
    press('Enter');
    assert.equal(handle.getAttribute('aria-valuenow'),'354');
    assert.equal(window.localStorage.getItem(widthKey),null);
    resize(1280);
    assert.equal(handle.getAttribute('aria-valuenow'),'306');
    assert.equal($('globalCount').textContent,'1');
    assert.equal($('rankToggle').hidden,true);
    $('sideToggle').click();
    assert.equal($('sideToggle').getAttribute('aria-expanded'),'false');
    assert.equal(window.localStorage.getItem('codex-cache-monitor.sidebarCollapsed'),'1');
    $('sideToggle').click();
    assert.equal($('sideToggle').getAttribute('aria-expanded'),'true');
    assert.ok($('inputBreakdown').hidden&&$('historyPrevious').hidden);
    $('mixToggle').click();
    assert.equal($('inputBreakdown').hidden,false);
    assert.equal($('cachedShare').textContent,'50.0%');
    assert.equal($('globalHitNote').textContent,'11');
    assert.equal($('globalOutputNote').textContent,'18');
    $('previousToggle').click();
    assert.equal($('mixToggle').getAttribute('aria-expanded'),'false');
    assert.ok($('inputBreakdown').hidden&&!$('historyPrevious').hidden);
    assert.equal($('priorInput').textContent,'1,000');
    assert.equal($('previousCount').textContent,'1');
    assert.equal($('historyPanel').hidden,false);
    assert.equal($('changeHit').textContent,'↓ 25.0 pp');
    assert.equal($('changeOutput').textContent,'↑ 100');
    window.document.querySelector('[data-metric=hit]').click();
    assert.equal($('priorHit').textContent,'75.0%');
    assert.equal($('priorMiss').textContent,'250');
    prior=[1,0,0,0];
    $('refresh').click();
    await waitFor(()=>$('priorHit').textContent==='—');
    assert.equal($('changeHit').textContent,'—');
    assert.equal($('changeOutput').textContent,'↑ 200');
    prior=[0,0,0,0];
    $('refresh').click();
    await waitFor(()=>$('previousToggle').hidden);
    assert.equal($('previousToggle').getAttribute('aria-expanded'),'false');
    assert.ok($('historyPrevious').hidden);
    prior=[1,1000,750,100];
    $('refresh').click();
    await waitFor(()=>!$('previousToggle').hidden);
    assert.ok($('historyPrevious').hidden);
    $('previousToggle').click();
    $('previousToggle').click();
    assert.ok($('historyPrevious').hidden);
    $('historyPlot').dispatchEvent(new window.KeyboardEvent('keydown',{key:'End'}));
    assert.match($('historyReadout').textContent,/No matching/);
    $('historyPlot').dispatchEvent(new window.KeyboardEvent('keydown',{key:'Home'}));
    assert.match($('historyReadout').textContent,/50.0%/);
    assert.equal($('globalInput').textContent,input.toLocaleString('en-US'));
    const group=k=>window.document.querySelector('[data-group='+k+']');
    // Simulate a visible segment so jsdom exercises highlight cleanup.
    for(const b of $('overviewGroup').children){
      b.getBoundingClientRect=()=>({left:10,top:4,width:90,height:30});
    }
    const finishHighlight=(button,event)=>{
      assert.equal(button.classList.contains('sliding'),true);
      const end=new window.Event(event,{bubbles:true});
      Object.defineProperty(end,'animationName',{value:'slide-choice'});
      button.dispatchEvent(end);
      assert.equal(button.classList.contains('sliding'),false);
      assert.equal(button.style.getPropertyValue('--slide-from'),'');
    };
    group('agents').click();
    // A stale cancellation from a previous choice cannot end its new slide.
    const active=group('agents');
    active.getAnimations=()=>[{animationName:'slide-choice',playState:'running'}];
    const stale=new window.Event('animationcancel',{bubbles:true});
    Object.defineProperty(stale,'animationName',{value:'slide-choice'});
    active.dispatchEvent(stale);
    assert.ok(active.classList.contains('sliding'));
    active.getAnimations=()=>[];
    finishHighlight(active,'animationcancel');
    assert.equal($('globalCount').textContent,'2');
    assert.match($('overviewRows').lastElementChild.textContent,/Researcher.*Demo Session/);
    assert.equal($('overviewRows').lastElementChild.querySelectorAll('bdi')[5].textContent,'3.1%');
    $('overviewSort').value='rate';
    $('overviewSort').dispatchEvent(new window.Event('change'));
    assert.match($('overviewRows').firstElementChild.textContent,/Researcher/);
    group('models').click();
    finishHighlight(group('models'),'animationend');
    assert.equal($('overviewRows').querySelector('button'),null);
    assert.match($('overviewRows').firstElementChild.textContent,/Unknown model.*94.0%/);
    range('yesterday').click();
    await waitFor(()=>!$('overviewEmpty').hidden);
    assert.equal($('overviewRows').childElementCount,0);
    group('items').click();
    assert.equal($('globalHit').textContent,'—');
    assert.equal($('mix').hidden,true);
    assert.equal($('historyPanel').hidden,true);
    assert.ok($('previousToggle').hidden&&$('historyPrevious').hidden);
    range('today').click();
    await waitFor(()=>$('overviewRows').firstElementChild);
    fail=true;
    range('month').click();
    await waitFor(()=>!$('notice').hidden);
    assert.equal(range('today').getAttribute('aria-pressed'),'true');
    assert.equal($('globalHit').textContent,'50.0%');
    fail=false;
    $('overviewRows').firstElementChild.click();
    await waitFor(()=>!$('detail').hidden);
    assert.equal($('overview').hidden,true);
    assert.equal($('input').textContent,input.toLocaleString('en-US'));
    assert.doesNotMatch($('meta').textContent,/outside-range/);
    assert.match($('meta').textContent,/Unknown model/);
    assert.equal(window.location.hash,'#'+ROOT);
    $('showOverview').click();
    await waitFor(()=>!$('overview').hidden);
    assert.equal(window.location.hash,'#overview');
    assert.equal(range('today').getAttribute('aria-pressed'),'true');
    $('showSession').click();
    await waitFor(()=>!$('detail').hidden);
    assert.equal($('title').textContent,'Demo Session');
  }finally{window.close()}
});
