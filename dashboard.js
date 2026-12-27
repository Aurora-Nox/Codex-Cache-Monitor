'use strict';
const $=s=>document.getElementById(s), num=n=>n.toLocaleString('en-US'),short=n=>n>=1e6?(n/1e6).toFixed(2)+'M':n>=1e3?(n/1e3).toFixed(1)+'K':num(n),pct=(c,i)=>i?(100*c/i).toFixed(1)+'%':'—',pct2=(c,i)=>i?(100*c/i).toFixed(2)+'%':'—', el=(name,text,cls)=>{let e=document.createElement(name);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e},text=(id,v)=>$(id).textContent=v;
let key=location.hash.slice(1).match(/^[0-9a-f-]{36}$/)?.[0]||'',data=null,period=50,filtered="showAll",page=0,view=[],hover=-1,seq=0,customRange=null,paused=false,chartView='rate',shownCut=null;
const pauseKey='codex-cache-monitor.paused';
try{paused=localStorage.getItem(pauseKey)==='1'}catch{}
const packs=/*LANGUAGE_PACKS*/{};
const locales=Object.keys(packs);
if(!locales.length){$('notice').hidden=false;text('notice','请重新启动监控服务以加载语言包。Restart the monitor to load language packs.');throw Error('Monitor restart required')}
const langKey='codex-cache-monitor.language';
let locale,languageMode='auto';
let systemLanguage='';
function automaticLocale(){
  const tag=(systemLanguage||navigator.language||'en').replaceAll('_','-');
  const base=tag.split('-')[0].toLowerCase().replace(/^in$/,'id');
  if(base==='zh')return /^zh-(Hant|TW|HK|MO|CHT)(-|$)/i.test(tag)?'zh-TW':'zh-CN';
  if(base==='no')return 'nb';
  if(base==='tl')return 'fil';
  if(base==='iw')return 'he';
  return locales.includes(base)?base:'en';
}
function translate(id,...args){
  return packs[locale][id].replace(/\{(\d+)\}/g,(_,i)=>args[i]);
}
function translatePage(){
  locale=languageMode==='auto'?automaticLocale():languageMode;

  document.documentElement.lang=locale;
  if($('settingsDialog').open)listLanguages();
  document.documentElement.dir=['ar','fa','he','ur'].includes(locale)?'rtl':'ltr';
  for(const e of document.querySelectorAll('[data-i18n]'))e.textContent=translate(e.dataset.i18n);
  for(const attr of ['placeholder','aria-label']){
    for(const e of document.querySelectorAll('[data-'+attr+']'))e.setAttribute(attr,translate(e.getAttribute('data-'+attr)));
  }
  for(const e of document.querySelectorAll('[data-title]'))e.title=translate(e.dataset.title);
  updatePause();
  updateChartUI();
}
function syncLanguage(tag){
  systemLanguage=tag||'';
  if(languageMode!=='auto'||locale===automaticLocale())return false;
  translatePage();
  buildZones();
  return true;
}
try{languageMode=localStorage.getItem(langKey)||'auto'}catch{}
if(!locales.includes(languageMode))languageMode='auto';
translatePage();
text('status',translate('loading'));
function changeLanguage(){
  translatePage();
  buildZones();
  syncZone();
  if(data){sessions();render()}
  if(data||!$('notice').hidden)showState();else text('status',translate('loading'));
}
const dialog=$('settingsDialog'),searchLanguage=$('languageSearch'),choices=$('languageChoices');
const normalize=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[_]/g,'-').trim();
const languageNames=new Map();
function displayName(code,lang){
  if(!Intl.DisplayNames)return code;
  if(!languageNames.has(lang))languageNames.set(lang,new Intl.DisplayNames([lang],{type:'language'}));
  return languageNames.get(lang).of(code)||code;
}
function listLanguages(){
  const q=normalize(searchLanguage.value);
  choices.replaceChildren();
  for(const code of ['auto',...locales]){
    const auto=code==='auto',name=auto?translate('auto'):packs[code].name;
    const label=auto?packs[automaticLocale()].name:displayName(code,locale);
    const aliases=auto?['auto']:['zh-CN','zh-TW','en'].map(lang=>displayName(code,lang));
    const terms=[name,label,code,...aliases].map(normalize);
    if(q&&!terms.some(term=>term.includes(q)))continue;
    const b=el('button');b.type='button';b.dataset.code=code;
    b.setAttribute('aria-pressed',String(code===languageMode));
    const title=el('bdi',name);title.lang=auto?locale:code;
    b.append(title,el('small',auto?label:(label===name?'':label+' · ')+code));
    if(normalize(code)===q)choices.prepend(b);else choices.append(b);
  }
  choices.scrollTop=0;
  $('noLanguage').hidden=!!choices.childElementCount;
  text('noLanguage',translate('language')+' · 0 / '+locales.length);
}
$('settingsButton').onclick=()=>{searchLanguage.value='';listLanguages();dialog.showModal();searchLanguage.focus()};
$('closeSettings').onclick=()=>dialog.close();
searchLanguage.oninput=listLanguages;
searchLanguage.onkeydown=e=>{
  if(e.isComposing)return;
  if(e.key==='Enter'){e.preventDefault();choices.firstElementChild?.click()}
  if(e.key==='ArrowDown'){e.preventDefault();choices.firstElementChild?.focus()}
};
choices.onkeydown=e=>{
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){
    e.preventDefault();
    (e.key==='ArrowDown'?e.target.nextElementSibling:e.target.previousElementSibling||searchLanguage)?.focus();
  }
};
choices.onclick=e=>{
  const button=e.target.closest('button[data-code]');if(!button)return;
  languageMode=button.dataset.code;
  try{localStorage.setItem(langKey,languageMode)}catch{}
  dialog.close();changeLanguage();
};
window.addEventListener('languagechange',()=>{if(languageMode==='auto')changeLanguage()});
const zoneSelect=$('timezone'), zoneKey='codex-cache-monitor.timeZone';
function buildZones(){
const selected=zoneSelect.value;
zoneSelect.querySelectorAll('optgroup').forEach(group=>group.remove());
const commonZones=new Map([
  ['America/New_York',translate('ny')],['America/Los_Angeles',translate('la')],['Europe/Berlin',translate('berlin')],
  ['Europe/London',translate('london')],['Asia/Tokyo',translate('tokyo')],['Asia/Hong_Kong',translate('hk')],
  ['Asia/Taipei',translate('taipei')],['Asia/Singapore',translate('sg')],['Australia/Sydney',translate('sydney')]
]);
function addZones(label,zones){
  const group=el('optgroup');
  group.label=label;
  for(const [id,name] of zones)group.append(new Option(name,id));
  if(group.childElementCount)zoneSelect.append(group);
}
addZones(translate('common'),Array.from(commonZones,([id,city])=>[id,city+' · '+id]));
const otherZones=(Intl.supportedValuesOf?.('timeZone')||[])
  .filter(id=>!commonZones.has(id)&&id!=='Asia/Shanghai'&&id!=='UTC');
addZones(translate('other'),otherZones.map(id=>[id,id]));
zoneSelect.value=selected;
}
buildZones();
let savedZone;
try{savedZone=localStorage.getItem(zoneKey)}catch{}
zoneSelect.value=savedZone||'auto';
if(!zoneSelect.value)zoneSelect.value='auto';
let clock,lastUpdate=null;
function syncZone(){
  const systemZone=Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC';
  zoneSelect.options[0].textContent=translate('system')+' · '+systemZone;
  const zone=zoneSelect.value==='auto'?systemZone:zoneSelect.value;
  if(clock?.resolvedOptions().timeZone===zone)return false;
  clock=new Intl.DateTimeFormat('en-US',{timeZone:zone,hourCycle:'h23',
    month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'});
  return true;
}
function fmt(t,sec=true){
  const p={};
  for(const part of clock.formatToParts(t))p[part.type]=part.value;
  return p.month+'-'+p.day+' '+p.hour+':'+p.minute+(sec?':'+p.second:'');
}
function showState(){
  const offline=lastUpdate===null;
  const warning=offline?'restart':!key?'noData':data.errors||data.sessions.some(x=>x.bad)?'partial':'';
  $('notice').hidden=!warning;
  text('notice',warning?translate(warning):'');
  const pausedNow=paused&&!offline;
  $('status').classList.toggle('paused',pausedNow);
  text('status',offline?translate('offline'):pausedNow?translate('paused'):translate('updated')+' '+fmt(lastUpdate).slice(6));
  $('status').title=offline?'':translate('updated')+' '+fmt(lastUpdate);
}
function updatePause(){
  const b=$('pause');
  b.textContent=translate(paused?'resume':'pause');
  b.setAttribute('aria-pressed',String(paused));
  b.title=translate(paused?'resume':'pause');
}
syncZone();
zoneSelect.onchange=()=>{
  try{localStorage.setItem(zoneKey,zoneSelect.value)}catch{}
  syncZone();
  if(data)render();
  if(lastUpdate!==null)showState();
};
const stats=a=>{let i=0,c=0,o=0,low=0;for(let r of a){i+=r[1];c+=r[2];o+=r[3];if(r[2]/r[1]<.05)low++}return {i,c,o,low,n:a.length,u:i-c}};
const expanded=new Map(),searchExpanded=new Map();
let byId=new Map(), families=new Map(), scope='all';
function groupSessions(){
  byId=new Map(data.sessions.map(s=>[s.id,s]));
  families=new Map();
  for(const s of data.sessions){
    const root=s.root||s.id;
    if(!families.has(root))families.set(root,[]);
    families.get(root).push(s);
  }
  for(const members of families.values()){
    const counts=new Map();
    for(const s of members)counts.set(s.name,(counts.get(s.name)||0)+1);
    for(const s of members){
      if(s.root!==s.id&&counts.get(s.name)>1)byId.set(s.id,{...s,label:s.name+' · '+s.id.slice(-6)});
    }
  }
}
function sessionName(s){return s?.fallback?translate('sessionFallback',s.id.slice(0,8),s.id.slice(-6)):(s?.label||s?.name||'—')}
function ownerName(id){
  const s=byId.get(id);
  if(!s)return '—';
  return s.root===id?translate('mainAgent'):sessionName(s);
}
function selectSession(id,mode){
  page=0;filtered="showAll";$('rowSort').value='time';
  expanded.set(byId.get(id)?.root||id,true);
  load(id,mode);
}
function sessions(){
  if(!data)return;
  const sort=$('sort').value, needle=normalize($('search').value);
  const order=x=>sort==='rate'?x.cache/x.inp:sort==='unc'?x.inp-x.cache:x[sort];
  const compare=(a,b)=>order(b)-order(a);
  const matches=x=>normalize(x.name+' '+x.id+' '+sessionName(x)).includes(needle);
  const list=$('list'),top=list.scrollTop;
  list.replaceChildren();
  text('count',families.size);
  function entry(s,label,mode,active){
    const b=el('button',null,'session'+(active?' active':''));
    b.type='button';
    b.title=label+' · '+s.id;
    if(active)b.setAttribute('aria-current','true');
    const head=el('div',null,'srow');
    const when=el('time',fmt(s.time,false),'when');
    when.dateTime=new Date(s.time).toISOString();
    head.append(el('strong',label),when);
    const unit=translate(sort==='unc'?'miss':'input');
    const value=short(sort==='unc'?s.inp-s.cache:s.inp)+' '+unit;
    const sub=el('small');
    sub.append(el('span',value),el('b',pct(s.cache,s.inp)));
    b.setAttribute('aria-label',label+' · '+value+' · '+translate('rate')+' '+pct(s.cache,s.inp));
    b.append(head,sub);
    b.onclick=()=>selectSession(s.id,mode);
    return b;
  }
  const groups=[];
  for(const [id,members] of families){
    const root=byId.get(id);
    if(!root||!members.some(matches))continue;
    const sum={id,time:Math.max(...members.map(s=>s.time)),inp:0,cache:0};
    for(const s of members){sum.inp+=s.inp;sum.cache+=s.cache}
    groups.push({...sum,root,children:members.filter(s=>s.id!==id).sort(compare)});
  }
  for(const g of groups.sort(compare)){
    const {root,children,id}=g, box=el('div',null,'family');
    const selected=key===id;
    box.append(entry(g,sessionName(root),'all',selected));
    list.append(box);
    if(!children.length)continue;
    const searchChild=Boolean(needle&&!matches(root));
    const open=searchChild?(searchExpanded.get(id)??true):(expanded.get(id)??(byId.get(key)?.root===id));
    const toggle=el('button',translate('subagents'),'disclosure');
    toggle.type='button';
    toggle.append(el('b',num(children.length)));
    toggle.classList.toggle('selected',selected&&data.scope==='children');
    toggle.setAttribute('aria-expanded',String(open));
    toggle.onclick=()=>{
      (searchChild?searchExpanded:expanded).set(id,!open);
      sessions();
      $('toggle-'+id)?.focus({preventScroll:true});
    };
    toggle.id='toggle-'+id;
    box.append(toggle);
    if(!open)continue;
    const branch=el('div',null,'branch');
    for(const c of children){
      if(searchChild&&!matches(c))continue;
      const child=entry(c,ownerName(c.id),'main',key===c.id);
      if(c.depth>1)child.title=(byId.get(c.parent)?.name||root.name)+' › '+child.title;
      branch.append(child);
    }
    box.append(branch);
  }
  if(!list.childElementCount)list.append(el('small',translate('noMatch')));
  list.scrollTop=top;
}
function renderScope(s){
  const panel=$('scope'),root=byId.get(s.root||s.id),members=families.get(root.id);
  panel.replaceChildren();
  panel.hidden=members.length<2;
  $('scopeWrap').hidden=panel.hidden;
  if(panel.hidden)return;
  if(s.id!==root.id){
    const back=el('button','↩ '+sessionName(root),'back');
    back.type='button';
    back.title=sessionName(root);
    back.onclick=()=>selectSession(root.id,'all');
    panel.append(back);
  }
  for(const [mode,label] of [['all','combined'],['main','mainOnly'],['children','childrenOnly']]){
    const b=el('button',translate(label)+(mode==='children'?' ('+(members.length-1)+')':''));
    b.type='button';
    b.dataset.scope=mode;
    b.setAttribute('aria-pressed',String(s.id===root.id&&data.scope===mode));
    b.onclick=()=>selectSession(root.id,mode);
    panel.append(b);
  }
}
function render(){
  if(!data)return;
  let s=data.sessions.find(x=>x.id===key);
  $('detail').hidden=!s;
  if(!s)return;
  renderScope(s);
  const r=data.rows,last=r.at(-1),cut=data.cuts.at(-1),total=stats(r);
  const models=[...new Set(r.map(row=>row[4]).filter(Boolean))];
  const source=byId.get(last[5])||s;
  view=selectRows(r,data.cuts,period,customRange);
  let a=stats(view);
  text('title',sessionName(s));
  $('meta').replaceChildren(el('span',models.join(' · ')||s.model||translate('model'),'badge'),el('span',translate('meta',num(total.n),data.cuts.length,fmt(last[0]))));
  const periodKey=period==='today'?'today':period==='week'?'week7':period==='custom'?'custom':period===-1?'since':period===0?'all':period===10?'ten':period===50?'fifty':period===100?'hundred':'all';
  text('hit',pct(a.c,a.i));
  text('ratio',translate(periodKey));
  text('input',num(a.i));
  text('cache',num(a.c));
  text('unc',num(a.u));
  text('cachePct',translate('ofTotal',pct(a.c,a.i)));
  text('sumHint',translate('cache')+' + '+translate('miss'));
  text('average',translate('average')+' '+(a.n?num(Math.round(a.u/a.n)):'—'));
  const latestSpan=el('span',(last[5]?ownerName(last[5])+' · ':'')+`${translate('latest')} ${num(last[1])} ${translate('tokenUnit')}`);
  latestSpan.title=translate('window')+' '+(source.window?num(source.window):'—');
  const info=[latestSpan];
  if(data.config.threshold&&last[1])info.push(el('span',translate('shareThreshold',(100*last[1]/data.config.threshold).toFixed(0)+'%')));
  info.push(el('span',translate('threshold')+' '+(data.config.threshold?num(data.config.threshold):translate('unset'))));
  info.push(el('span',translate('output')+' '+num(a.o)+' '+translate('tokenUnit')));
  $('latest').replaceChildren(...info);
  $('compact').hidden=!cut;
  if(cut){
    const owner=data.cutOwners?.at(-1);
    const sample=last[5]?r.filter(x=>x[5]===owner):r;
    const before=sample.filter(x=>x[0]<=cut),after=sample.filter(x=>x[0]>cut);
    const n=Math.min(10,before.length,after.length);
    if(cut!==shownCut){$('compactDetails').open=false;shownCut=cut}
    $('compare').replaceChildren();
    if(n){
      const sb=stats(before.slice(-n)),sa=stats(after.slice(0,n));
      const rateBefore=sb.c/sb.i,rateAfter=sa.c/sa.i;
      const rateCls=rateAfter<rateBefore?'low':rateAfter>rateBefore?'green':'';
      const missBefore=sb.u/n,missAfter=sa.u/n;
      const missCls=missAfter>missBefore?'low':missAfter<missBefore?'green':'';
      $('cutSummary').replaceChildren(document.createTextNode(fmt(cut)+(last[5]?' · '+ownerName(owner):'')+' · '+translate('rate')+' '+pct(sb.c,sb.i)+' → '),el('b',pct(sa.c,sa.i),rateCls));
      const makeCol=(cls,head,b,isAfter)=>{
        const col=el('div',null,'cmp-col '+cls);
        col.append(el('div',head,'cmp-head'));
        const rows=[
          [translate('avgInput'),num(Math.round(b.i/n)),''],
          [translate('avgMiss'),num(Math.round(b.u/n)),isAfter?missCls:''],
          [translate('rate'),pct(b.c,b.i),isAfter?rateCls:'']
        ];
        for(const [label,val,c] of rows){
          const row=el('div',null,'cmp-row');
          row.append(el('span',label),el('b',val,c));
          col.append(row);
        }
        return col;
      };
      const grid=el('div',null,'cmp-grid');
      grid.append(makeCol('cmp-before',translate('before',n),sb,false),el('div','→','cmp-arrow'),makeCol('cmp-after',translate('after',n),sa,true));
      $('compare').append(grid);
    }else{
      text('cutSummary',fmt(cut)+' · '+translate('insufficient'));
    }
    text('cutNote',n?translate('note'):translate('insufficient'));
  }
  hover=-1;$('tip').hidden=true;renderDiagnostics();draw();table();
}
// Metrics are always compared with the same agent's preceding request,
// even when that request falls just outside the selected range.
const targetHit=.90, minInputDrop=4000, minRateDrop=.30;
const signalIds=['weak','zero','fall','shrink'];
const ruleKey=id=>'codex-cache-monitor.groups.v1.'+id;
function readRules(id){
  try{
    const rules=JSON.parse(localStorage.getItem(ruleKey(id))||'[]');
    return Array.isArray(rules)?rules.filter(x=>x&&typeof x.name==='string'&&x.name.trim()&&
      Number.isSafeInteger(x.from)&&x.from>0&&(x.to===null||Number.isSafeInteger(x.to)&&x.to>=x.from)&&
      (x.gap===null||Number.isFinite(x.gap)&&x.gap>=0)):[];
  }catch{return []}
}
function analyze(rows,selected,cuts,cutOwners,lookup){
  const agents=new Map(),metrics=new Map(),events=new Map();
  cuts.forEach((t,j)=>{
    const id=cutOwners?.[j]||selected;
    if(!events.has(id))events.set(id,[]);
    events.get(id).push(t);
  });
  for(const r of rows){
    const id=r[5]||selected;
    if(!agents.has(id))agents.set(id,{rows:[],cuts:events.get(id)||[],cut:0,rules:lookup(id),pos:0});
    const a=agents.get(id),prev=a.rows.at(-1),n=a.rows.push(r);
    let compact=false;
    while(a.cut<a.cuts.length&&a.cuts[a.cut]<r[0]){a.cut++;compact=true}
    const delta=prev?r[1]-prev[1]:null;
    const rate=r[2]/r[1],change=prev?rate-prev[2]/prev[1]:null;
    const comparable=prev&&!compact&&prev[4]===r[4];
    const modelSwitch=!!prev&&prev[4]!==r[4];
    const jump=!!prev&&delta>=minInputDrop;
    const reasons=[];
    if(!prev)reasons.push('first');
    else{
      if(compact)reasons.push('compact');
      if(modelSwitch)reasons.push('model');
      if(jump)reasons.push('jump');
    }
    let rule=a.rules[a.pos];
    while(rule&&rule.to!==null&&n>rule.to)rule=a.rules[++a.pos];
    if(rule&&(n<rule.from||a.rows[rule.from-1]?.[0]!==rule.start))rule=null;
    const extra=rule?.gap==null?null:Math.max(0,targetHit*r[1]-r[2])*rule.gap/1e6;
    metrics.set(r,{n,compact,delta,rate,change,rule,extra,prevModel:prev?prev[4]:'',modelSwitch,jump,first:!prev,reasons,
      zero:r[2]===0,weak:rate<.5,below:rate<.05,
      shrink:!!comparable&&delta<=-minInputDrop,fall:!!comparable&&change<=-minRateDrop+1e-10});
  }
  return {agents,metrics};
}
function summarizeGroups(rows,metrics){
  const groups=new Map();
  for(const row of rows){
    const m=metrics.get(row),name=m.rule?.name||'';
    if(!groups.has(name))groups.set(name,{name,i:0,c:0,n:0,zero:0,weak:0,extra:0,priced:0});
    const g=groups.get(name);
    g.i+=row[1];g.c+=row[2];g.n++;g.zero+=Number(m.zero);g.weak+=Number(m.weak);
    if(m.extra!==null){g.priced++;g.extra+=m.extra}
  }
  return [...groups.values()].sort((a,b)=>Number(!a.name)-Number(!b.name));
}
function checkRules(rules,rows){
  let end=0;
  rules.sort((a,b)=>a.from-b.from);
  for(const r of rules){
    if(!r.name||!Number.isSafeInteger(r.from)||r.from<=end||r.from>rows.length||
        (r.to!==null&&(!Number.isSafeInteger(r.to)||r.to<r.from||r.to>rows.length))||
        (r.gap!==null&&(!Number.isFinite(r.gap)||r.gap<0)))return false;
    r.start=rows[r.from-1][0];
    end=r.to??Infinity;
  }
  return true;
}
function csvCell(v){let str=String(v??'');if(typeof v==='string'&&/^[=+\-@\t\r]/.test(str))str="'"+str;return /[",\r\n]/.test(str)?'"'+str.replaceAll('"','""')+'"':str}
function timeRange(preset,custom,now=new Date()){
  if(preset==='custom')return [custom?.from??0,custom?.to??Infinity];
  if(preset==='today'||preset==='week'){
    const y=now.getFullYear(),m=now.getMonth(),d=now.getDate();
    return [new Date(y,m,d-(preset==='week'?6:0)).getTime(),Infinity];
  }
  return [0,Infinity];
}
function selectRows(rows,cuts,period,custom,now){
  if(period==='today'||period==='week'||period==='custom'){
    const [from,to]=timeRange(period,custom,now);
    return rows.filter(r=>r[0]>=from&&r[0]<=to);
  }
  return period===-1?rows.filter(x=>x[0]>cuts.at(-1)):period?rows.slice(-period):rows;
}
let diagnostics;
const dollars=n=>n===null?'—':n>0&&n<.0001?'< $0.0001':'$'+n.toFixed(4);
function signalLabel(id){
  if(id==='weak')return translate('rate')+' < 50%';
  if(id==='zero')return translate('rate')+' = 0%';
  if(id==='shrink')return translate('sigDrop',num(minInputDrop));
  if(id==='fall')return translate('sigFall','30 '+translate('points'));
  return translate(id);
}
function causeLabel(id){return translate(id==='compact'?'causeCompact':id==='model'?'causeModel':id==='first'?'causeFirst':'causeJump')}
function causeLine(r,m){
  const items=m.reasons.map(id=>id==='model'&&m.prevModel?causeLabel(id)+' '+m.prevModel+'→'+(r[4]||'?'):causeLabel(id));
  return translate('causes',items.join(' · '));
}
function rowFlags(m){
  const out=[];
  if(m.compact)out.push([translate('compaction'),'']);
  if(m.zero||m.weak)out.push([m.zero?'0%':'< 50%','low']);
  if(m.fall)out.push(['↓ '+(-m.change*100).toFixed(1)+' '+translate('points'),'low']);
  if(m.shrink)out.push([translate('input')+' ↓','low']);
  if((m.weak||m.fall)&&m.reasons.length)for(const id of m.reasons)out.push([causeLabel(id),'cause']);
  return out;
}
function diagnosticTitle(m){
  const labels=[];
  if(m.compact)labels.push(translate('compaction'));
  if(m.zero||m.weak)labels.push(signalLabel(m.zero?'zero':'weak'));
  if(m.fall)labels.push(translate('rate')+' ↓ '+(-100*m.change).toFixed(1)+' '+translate('points'));
  if(m.shrink)labels.push(translate('input')+' ↓ '+num(-m.delta));
  return labels.join(' · ');
}
function renderDiagnostics(){
  diagnostics=analyze(data.rows,key,data.cuts,data.cutOwners,readRules);
  const {metrics,agents}=diagnostics;
  for(const b of $('period').children){
    const raw=b.dataset.n,p=/^-?\d+$/.test(raw)?Number(raw):raw;
    const s=stats(selectRows(data.rows,data.cuts,p,customRange));
    b.replaceChildren(el('span',translate(b.dataset.i18n)));
    b.disabled=p===-1&&!data.cuts.length;
    b.setAttribute('aria-pressed',String(String(p)===String(period)));
    b.title=translate('records',num(s.n))+' · '+pct(s.c,s.i);
  }
  text('chartSignal',translate('legLow')+' / '+translate('legFall'));
  $('legendRate').title=signalLabel('weak')+' / '+signalLabel('fall');
  $('signals').replaceChildren();
  for(const id of [...signalIds,'compact']){
    const count=view.filter(r=>metrics.get(r)[id]).length,b=el('button');
    b.type='button';
    b.dataset.signal=id;
    b.setAttribute('aria-pressed',String(filtered===id));
    b.append(el('span',id==='compact'?translate('compaction'):signalLabel(id)),el('b',num(count),count?'low':''));
    b.onclick=()=>{
      filterRows(filtered===id?'showAll':id);
      $('details').scrollIntoView({block:'start'});
    };
    $('signals').append(b);
  }
  const weak=stats(view.filter(r=>metrics.get(r).weak)),totalMiss=stats(view).u;
  const impact=el('span',signalLabel('weak')+' · '+translate('miss')+' ');
  impact.append(el('b',num(weak.u)+' / '+num(totalMiss)+'  ('+pct(weak.u,totalMiss)+')'));
  $('impact').replaceChildren(impact);
  const grouped=summarizeGroups(data.rows,metrics);
  $('groupBlock').hidden=!grouped.some(g=>g.name);
  $('groupRows').replaceChildren();
  for(const g of grouped){
    const tr=el('tr',null,g.name?'':'unknown');
    const values=[g.name||translate('unknown'),num(g.n),pct(g.c,g.i),num(g.zero),num(g.weak),num(g.i-g.c),
      g.priced===g.n?dollars(g.extra):'—'];
    for(const v of values)tr.append(el('td',v));
    $('groupRows').append(tr);
  }
  text('groupInfo',translate('all')+' · '+translate('manual'));
  text('groupHint',translate('costNote'));
  $('detailsGroup').hidden=$('groupBlock').hidden;
  $('detailsExtra').hidden=!data.rows.some(r=>metrics.get(r).extra!==null);
  $('editGroups').disabled=!agents.size;
  updateChartUI();
}
function addRule(rule={}){
  const row=el('div');
  for(const [field,title] of [['name','group'],['from','from'],['to','to'],['gap','gap']]){
    const label=el('label',translate(title)),input=el('input');
    input.name=field;input.autocomplete='off';
    if(field==='name'){input.maxLength=64;input.required=true}
    else{
      input.type='number';input.min=field==='gap'?0:1;
      if(field==='gap'){input.step='any';input.placeholder='USD / 1M'}
      else{input.max=editor.rows.length;input.required=field==='from'}
    }
    input.value=rule[field]??'';
    label.append(input);row.append(label);
  }
  const remove=el('button','×');
  remove.type='button';remove.setAttribute('aria-label',translate('remove'));
  remove.onclick=()=>row.remove();row.append(remove);$('ruleRows').append(row);
}
let editor;
function selectRules(){
  const id=$('ruleOwner').value;
  editor={id,rows:diagnostics.agents.get(id).rows};
  const existing=readRules(id);
  text('rulesScope',translate('all')+' · '+translate('records',num(editor.rows.length))+' · '+fmt(editor.rows[0][0])+' – '+fmt(editor.rows.at(-1)[0]));
  text('ruleError','');
  const index=$('ruleIndex');
  const head=el('div',null,'ri head');
  head.append(el('span','#'),el('span',translate('time')),el('span',translate('input')),el('span',translate('rate')));
  const body=editor.rows.map((r,j)=>`<div class="ri"><span>#${j+1}</span><span>${fmt(r[0])}</span><span>${num(r[1])}</span><span>${pct(r[2],r[1])}</span></div>`).join('');
  index.replaceChildren(head);
  index.insertAdjacentHTML('beforeend',body);
  $('ruleRows').replaceChildren();
  if(existing.length)existing.forEach(addRule);else addRule({from:1});
}
$('editGroups').onclick=()=>{
  const owner=$('ruleOwner');
  owner.replaceChildren();
  for(const id of diagnostics.agents.keys())owner.add(new Option(ownerName(id)+' · '+sessionName(byId.get(id)),id));
  if(diagnostics.agents.has(key))owner.value=key;
  owner.hidden=owner.options.length===1;
  text('ruleHelp',translate('ruleHelp'));
  text('priceHelp',translate('costNote'));
  selectRules();$('rules').showModal();
};
$('ruleOwner').onchange=selectRules;
$('cancelRules').onclick=()=>$('rules').close();
$('addRange').onclick=()=>addRule();
$('ruleForm').onsubmit=e=>{
  e.preventDefault();
  const list=Array.from($('ruleRows').children,row=>{
    const [name,from,to,gap]=row.querySelectorAll('input');
    return {name:name.value.trim(),from:from.valueAsNumber,to:to.value?to.valueAsNumber:null,gap:gap.value?gap.valueAsNumber:null};
  });
  if(!checkRules(list,editor.rows)){text('ruleError',translate('invalid'));return}
  try{
    if(list.length)localStorage.setItem(ruleKey(editor.id),JSON.stringify(list));
    else localStorage.removeItem(ruleKey(editor.id));
  }catch{text('ruleError',translate('saveError'));return}
  $('rules').close();render();
};
window.addEventListener('storage',e=>{
  if(key&&(!e.key||e.key.startsWith(ruleKey('')))&&!$('rules').open)render();
});
function filterRows(id){
  filtered=id;page=0;table();
}
function table(){
  const {metrics}=diagnostics;
  const rows=view.filter(r=>filtered==='showAll'||metrics.get(r)[filtered]).reverse();
  if($('rowSort').value==='miss')rows.sort((a,b)=>(b[1]-b[2])-(a[1]-a[2]));
  const max=Math.max(1,Math.ceil(rows.length/10));
  page=Math.min(page,max-1);
  const showOwner=view.some(r=>r[5]);
  const pageRows=rows.slice(page*10,page*10+10);
  const showFlags=pageRows.some(r=>rowFlags(metrics.get(r)).length);
  $('owner').hidden=!showOwner;
  $('flagsHead').hidden=!showFlags;
  for(const b of $('signals').children)b.setAttribute('aria-pressed',String(b.dataset.signal===filtered));
  const chip=$('filterChip');
  chip.hidden=filtered==='showAll';
  if(!chip.hidden){
    const label=filtered==='compact'?translate('compaction'):signalLabel(filtered);
    chip.textContent=translate('filterActive',label)+' ×';
    chip.title=translate('clearFilter');
    chip.setAttribute('aria-label',translate('clearFilter'));
  }
  text('timeLabel',translate('time').replace('↓',$('rowSort').value==='time'?'↓':'').trim());
  text('size',translate('records',rows.length));$('rows').replaceChildren();
  const showGroups=!$('detailsGroup').hidden,showExtra=!$('detailsExtra').hidden;
  for(const r of pageRows){
    const m=metrics.get(r),tr=el('tr'),time=el('td',fmt(r[0]));
    tr.title=(r[4]?r[4]+' · ':'')+'#'+m.n;
    tr.append(time);
    if(showOwner&&r[5]){const td=el('td',ownerName(r[5]),'owner');td.title=td.textContent;tr.append(td)}
    const delta=m.delta===null?'—':(m.delta>0?'+':'')+num(m.delta);
    tr.append(el('td',num(r[1])),el('td',delta,m.shrink?'delta low':'delta'),el('td',num(r[2])),
      el('td',num(r[1]-r[2])),el('td',num(r[3])),el('td',pct(r[2],r[1]),'rateCell '+(m.weak?'low':m.rate>=.9?'green':'')));
    if(showFlags){
      const flags=el('td',null,'flags');
      for(const [label,cls] of rowFlags(m))flags.append(el('span',label,cls));
      tr.append(flags);
    }
    if(showGroups)tr.append(el('td',m.rule?.name||'—','groupName'));
    if(showExtra)tr.append(el('td',dollars(m.extra)));
    $('rows').append(tr);
  }
  if(!rows.length){
    const tr=el('tr'),td=el('td',translate('empty'),'note');
    td.colSpan=$('details').querySelectorAll('th:not([hidden])').length;
    tr.append(td);$('rows').append(tr);
  }
  text('page',`${page+1} / ${max}`);$('prev').disabled=page<=0;$('next').disabled=page>=max-1;
}

const plot=$('plot'),tip=$('tip');
function chartWindow(){const lastRow=view.at(-1);const s=byId.get(lastRow?.[5]||key);return s?.window||0}
function updateChartUI(){
  const tokens=chartView==='tokens';
  text('chartHeading',translate(tokens?'chartTokens':'chart'));
  $('legendRate').hidden=tokens;
  $('legendTokens').hidden=!tokens;
  for(const b of $('chartView').children)b.setAttribute('aria-pressed',String(b.dataset.view===chartView));
  const thr=data?.config?.threshold,win=data?chartWindow():0;
  text('legendThreshold',translate('threshold')+' '+(thr?num(thr):translate('unset')));
  text('legendWindow',translate('window')+' '+(win?num(win):'—'));
}
function tipText(r){
  const m=diagnostics.metrics.get(r);
  let out=(r[5]?ownerName(r[5])+'\n':'')+`${fmt(r[0])}   ·   ${pct2(r[2],r[1])}\n${translate('input')} ${num(r[1])}　${translate('cache')} ${num(r[2])}\n${translate('miss')} ${num(r[1]-r[2])}`;
  if(chartView==='tokens'&&data.config.threshold)out+='\n'+translate('shareThreshold',(100*r[1]/data.config.threshold).toFixed(0)+'%');
  const dt=diagnosticTitle(m);if(dt)out+='\n'+dt;
  if((m.weak||m.fall)&&m.reasons.length)out+='\n'+causeLine(r,m);
  return out;
}
function draw(){
  const w=plot.clientWidth,h=plot.clientHeight;
  if(!w||!h)return;
  const d=devicePixelRatio||1;
  plot.width=w*d;plot.height=h*d;
  const c=plot.getContext('2d');c.scale(d,d);
  const style=getComputedStyle(document.body),color=k=>style.getPropertyValue('--'+k).trim();
  const N=view.length,tokens=chartView==='tokens';
  const thr=data?.config?.threshold||0,win=chartWindow();
  const maxInput=N?Math.max(...view.map(r=>r[1])):0;
  const top=tokens?((Math.max(maxInput,thr,win)*1.06)||1):1;
  const x=j=>N==1?w/2:42+(w-54)*j/(N-1);
  const yv=v=>tokens?12+(h-43)*(1-v/top):12+(h-43)*(1-v);
  const Y=j=>tokens?yv(view[j][1]):yv(view[j][2]/view[j][1]);
  c.font='12px Segoe UI, sans-serif';c.fillStyle=color('mut');
  for(const f of [0,.25,.5,.75,1]){
    const v=tokens?top*f:f;
    c.strokeStyle=color('line');c.beginPath();c.moveTo(42,yv(v));c.lineTo(w-12,yv(v));c.stroke();
    c.fillText(tokens?short(Math.round(v)):(v*100)+'%',3,yv(v)+4);
  }
  if(!N)return;
  const labels=Math.min(w>650?5:w>450?3:2,N);
  for(let j=0;j<labels;j++){
    const i=Math.round((N-1)*j/Math.max(labels-1,1));
    c.textAlign=N===1?'center':!j?'left':j===labels-1?'right':'center';
    c.fillText(fmt(view[i][0],false),x(i),h-7);
  }
  for(const t of data.cuts){
    const i=view.findIndex(a=>a[0]>t);if(i<=0)continue;
    c.beginPath();c.strokeStyle=color('green');c.setLineDash([4,4]);
    const x0=(x(i-1)+x(i))/2;c.moveTo(x0,8);c.lineTo(x0,yv(0));c.stroke();c.setLineDash([]);
  }
  const grad=c.createLinearGradient(0,0,0,h);
  grad.addColorStop(0,color('blue')+(tokens?'33':'40'));grad.addColorStop(1,color('blue')+'00');
  c.fillStyle=grad;c.strokeStyle=color('blue');c.lineWidth=N>250?1:2;c.lineJoin='round';
  if(tokens){
    if(thr){c.beginPath();c.strokeStyle=color('low');c.setLineDash([6,4]);c.lineWidth=1;c.moveTo(42,yv(thr));c.lineTo(w-12,yv(thr));c.stroke();c.setLineDash([])}
    if(win){c.beginPath();c.strokeStyle=color('mut');c.setLineDash([2,4]);c.lineWidth=1;c.moveTo(42,yv(win));c.lineTo(w-12,yv(win));c.stroke();c.setLineDash([])}
  }
  c.strokeStyle=color('blue');c.lineWidth=N>250?1:2;c.beginPath();
  for(let j=0;j<N;j++)c.lineTo(x(j),Y(j));
  c.stroke();
  c.lineTo(x(N-1),yv(0));c.lineTo(x(0),yv(0));c.closePath();c.fill();
  for(let j=0;j<N;j++){
    const m=diagnostics.metrics.get(view[j]),bad=m.weak||m.fall;
    if(!bad&&N>12&&j!==hover&&j!==N-1)continue;
    c.beginPath();c.fillStyle=color(bad?'low':'blue');
    c.arc(x(j),Y(j),j===hover?5:N>200?1.6:3.6,0,7);c.fill();
  }
  if(hover>=0&&hover<N){
    const r=view[hover];
    c.lineWidth=1;c.strokeStyle=color('mut');c.beginPath();c.moveTo(x(hover),8);c.lineTo(x(hover),yv(0));c.stroke();
    tip.hidden=false;tip.textContent=tipText(r);
    tip.style.left=Math.max(0,Math.min(w-tip.offsetWidth,x(hover)+(x(hover)>w/2?-tip.offsetWidth-12:12)))+'px';
  }
}
plot.onpointermove=e=>{if(!view.length)return;hover=Math.max(0,Math.min(view.length-1,Math.round((e.offsetX-42)/(plot.clientWidth-54)*(view.length-1))));draw()};
plot.onpointerleave=()=>{hover=-1;tip.hidden=true;draw()};
new ResizeObserver(draw).observe(plot);
const systemDark=matchMedia('(prefers-color-scheme: dark)');
const theme=$('theme'), themeKey='codex-cache-monitor.theme';
function applyTheme(){
  document.documentElement.dataset.theme=theme.value==='auto'
    ? (systemDark.matches?'dark':'light') : theme.value;
  draw();
}
try{theme.value=localStorage.getItem(themeKey)||'auto'}catch{}
if(!theme.value)theme.value='auto';
theme.onchange=()=>{
  try{localStorage.setItem(themeKey,theme.value)}catch{}
  applyTheme();
};
systemDark.onchange=()=>{if(theme.value==='auto')applyTheme()};
applyTheme();

const splitter=$('splitter'), widthKey='codex-cache-monitor.sidebarWidth';
const minWidth=Number(splitter.getAttribute('aria-valuemin'));
const defaultWidth=Number(splitter.getAttribute('aria-valuenow'));
const maxWidth=()=>Math.min(480,Math.floor(document.documentElement.clientWidth*.36));
const direction=()=>document.documentElement.dir==='rtl'?-1:1;
let preferredWidth=defaultWidth, drag=null;
try{
  const width=Number(localStorage.getItem(widthKey));
  if(width>=minWidth&&width<=480)preferredWidth=width;
}catch{}
function sizeSidebar(width){
  const limit=Math.max(minWidth,maxWidth());
  const value=Math.round(Math.min(limit,Math.max(minWidth,width)));
  document.documentElement.style.setProperty('--sidebar',value+'px');
  splitter.setAttribute('aria-valuemax',limit);
  splitter.setAttribute('aria-valuenow',value);
  return value;
}
function saveWidth(width){
  preferredWidth=sizeSidebar(width);
  try{localStorage.setItem(widthKey,String(preferredWidth))}catch{}
}
sizeSidebar(preferredWidth);
window.addEventListener('resize',()=>sizeSidebar(preferredWidth));
splitter.onpointerdown=e=>{
  if(e.button!==0||drag)return;
  drag={id:e.pointerId,x:e.clientX,width:$('sidebar').offsetWidth};
  splitter.setPointerCapture(e.pointerId);
  splitter.classList.add('dragging');
};
splitter.onpointermove=e=>{
  if(e.pointerId===drag?.id)sizeSidebar(drag.width+direction()*(e.clientX-drag.x));
};
splitter.onpointerup=e=>{
  if(e.pointerId===drag?.id)saveWidth(drag.width+direction()*(e.clientX-drag.x));
};
splitter.onlostpointercapture=e=>{
  if(e.pointerId!==drag?.id)return;
  drag=null;
  splitter.classList.remove('dragging');
  sizeSidebar(preferredWidth);
};
splitter.ondblclick=()=>saveWidth(defaultWidth);
splitter.onkeydown=e=>{
  const w=$('sidebar').offsetWidth, step=direction()*(e.shiftKey?32:8);
  const keys={ArrowLeft:w-step,ArrowRight:w+step,Home:minWidth,End:maxWidth(),Enter:defaultWidth};
  if(Object.hasOwn(keys,e.key)){
    e.preventDefault();
    saveWidth(keys[e.key]);
  }
};
async function load(target=key,mode=scope){
  const id=++seq;
  try{
    const path='/api'+(target?'/'+target:'')+'?scope='+mode;
    const res=await fetch(path,{headers:{'X-Local-Monitor':'1'},cache:'no-store'});
    if(!res.ok)throw Error();
    const d=await res.json();
    if(id!==seq)return;
    const languageChanged=syncLanguage(d.systemLanguage);
    const changed=syncZone()||languageChanged||!data||key!==d.selected||data.scope!==d.scope||
      JSON.stringify(data.sessions)!==JSON.stringify(d.sessions)||data.cuts.length!==d.cuts.length||
      data.config.threshold!==d.config.threshold;
    data=d;key=d.selected||'';scope=mode;
    if(changed){
      if(key)history.replaceState(null,'','#'+key);
      if(period===-1&&!d.cuts.length)period=50;
      groupSessions();sessions();render();
    }
    lastUpdate=Date.now();showState();
  }catch(error){
    if(id!==seq)return;
    console.error(error);
    lastUpdate=null;showState();
  }
}
function exportCsv(){
  if(!diagnostics)return;
  const {metrics}=diagnostics;
  const rows=view.filter(r=>filtered==='showAll'||metrics.get(r)[filtered]).reverse();
  if($('rowSort').value==='miss')rows.sort((a,b)=>(b[1]-b[2])-(a[1]-a[2]));
  const head=[translate('time').replace('↓','').trim(),translate('agent'),translate('input'),translate('deltaCol'),translate('cache'),translate('miss'),translate('output'),translate('rate'),translate('flag'),'model'];
  const lines=[head];
  for(const r of rows){
    const m=metrics.get(r);
    lines.push([fmt(r[0]),r[5]?ownerName(r[5]):'',r[1],m.delta===null?'':m.delta,r[2],r[1]-r[2],r[3],(100*r[2]/r[1]).toFixed(1)+'%',rowFlags(m).map(x=>x[0]).join(' / '),r[4]||'']);
  }
  const csv='\ufeff'+lines.map(line=>line.map(csvCell).join(',')).join('\r\n')+'\r\n';
  const blob=new Blob([csv],{type:'text/csv;charset=utf-8'});
  const a=el('a');a.href=URL.createObjectURL(blob);
  a.download='codex-cache-'+(key?key.slice(0,8)+'-':'')+new Date().toISOString().slice(0,19).replaceAll(':','').replaceAll('-','')+'.csv';
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
$('search').oninput=()=>{searchExpanded.clear();sessions()};$('sort').onchange=sessions;$('refresh').onclick=()=>load();
$('period').onclick=e=>{
  const button=e.target.closest('button[data-n]');
  if(!button||button.disabled)return;
  const raw=button.dataset.n;
  if(raw==='custom'){
    $('customRange').hidden=!$('customRange').hidden;
    if(!$('customRange').hidden){
      if(customRange){
        $('rangeFrom').value=customRange.from>0?new Date(customRange.from).toLocaleDateString('sv-SE'):'';
        $('rangeTo').value=Number.isFinite(customRange.to)?new Date(customRange.to).toLocaleDateString('sv-SE'):'';
      }
      $('rangeFrom').focus();
    }
    return;
  }
  period=/^-?\d+$/.test(raw)?Number(raw):raw;
  page=0;
  $('customRange').hidden=true;
  render();
};
$('applyRange').onclick=()=>{
  const f=$('rangeFrom').value,t=$('rangeTo').value;
  if(!f&&!t)return;
  let from=f?new Date(f+'T00:00:00').getTime():0;
  let to=t?new Date(t+'T23:59:59.999').getTime():Infinity;
  if(from>to){const swap=from;from=to;to=swap}
  customRange={from,to};period='custom';page=0;$('customRange').hidden=true;render();
};
$('filterChip').onclick=()=>filterRows('showAll');$('rowSort').onchange=()=>{page=0;table()};$('prev').onclick=()=>{page--;table()};$('next').onclick=()=>{page++;table()};
$('exportCsv').onclick=exportCsv;
$('chartView').onclick=e=>{const b=e.target.closest('button[data-view]');if(!b)return;chartView=b.dataset.view;hover=-1;tip.hidden=true;updateChartUI();draw()};
$('helpButton').onclick=()=>$('helpDialog').showModal();
$('closeHelp').onclick=()=>$('helpDialog').close();
$('sideToggle').onclick=()=>{
  if(!matchMedia('(max-width:920px)').matches)return;
  const collapsed=$('sidebar').classList.toggle('collapsed');
  $('sideToggle').setAttribute('aria-expanded',String(!collapsed));
};
if(matchMedia('(max-width:920px)').matches){$('sidebar').classList.add('collapsed');$('sideToggle').setAttribute('aria-expanded','false')}
$('pause').onclick=()=>{
  paused=!paused;
  try{localStorage.setItem(pauseKey,paused?'1':'0')}catch{}
  updatePause();showState();
  if(!paused)load();
};
setInterval(()=>{if(!document.hidden&&!paused)load()},10000);document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!paused)load()});load();
