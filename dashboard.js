/**
 * @typedef {Object} AppState
 * @property {string} key
 * @property {any} data
 * @property {number|string} period
 * @property {string} filtered
 * @property {number} page
 * @property {any[]} view
 * @property {string} selectedRow
 * @property {any} pendingRow
 * @property {number} hover
 * @property {number} seq
 * @property {any} brush
 * @property {any} brushing
 * @property {boolean} skipClick
 * @property {any} customRange
 * @property {boolean} paused
 * @property {string} chartView
 * @property {any} shownCut
 * @property {string} rowQuery
 * @property {string} rateBand
 * @property {any} locale
 * @property {any} languageMode
 * @property {string} systemLanguage
 * @property {any} savedZone
 * @property {any} clock
 * @property {any} lastUpdate
 * @property {Map<string, any>} byId
 * @property {Map<string, any[]>} families
 * @property {string} historyMetric
 * @property {any} historyBounds
 * @property {number} historyIndex
 * @property {string} overviewPeriod
 * @property {string} overviewGroup
 * @property {boolean} expandedRanking
 * @property {number} overviewPage
 * @property {string} lastSession
 * @property {string} lastScope
 * @property {string} scope
 * @property {any} editor
 * @property {number} preferredWidth
 * @property {any} drag
 * @property {Map<string, boolean>} expanded
 * @property {Map<string, boolean>} searchExpanded
 */
/** @type {AppState} */
const state={
  key:location.hash.slice(1).match(/^[0-9a-f-]{36}$/)?.[0]||'',
  data:null,period:50,filtered:'showAll',page:0,view:[],selectedRow:"",pendingRow:null,hover:-1,seq:0,
  brush:null,brushing:null,skipClick:false,customRange:null,paused:false,chartView:'rate',shownCut:null,rowQuery:'',rateBand:'all',
  locale:null,languageMode:'auto',systemLanguage:'',
  savedZone:undefined,clock:null,lastUpdate:null,
  byId:new Map(),families:new Map(),scope:/^#[0-9a-f-]{36}$/.test(location.hash)?'all':'overview',
  historyMetric:'input',historyBounds:null,historyIndex:-1,overviewPeriod:'today',overviewGroup:'items',overviewPage:0,expandedRanking:false,lastSession:'',lastScope:'all',
  editor:undefined,preferredWidth:0,drag:null,
  expanded:new Map(),searchExpanded:new Map(),
};
const pauseKey='codex-cache-monitor.paused';
window.addEventListener('pywebviewready',async()=>{
  const command=/** @type {any} */(window).pywebview?.api?.window_command;
  if(!command)return;
  const controls=$('windowControls'),root=document.documentElement;
  const labels=await command('labels');
  if(!labels)return;
  controls.querySelectorAll('button').forEach(button=>{
    button.title=labels[button.dataset.command];
    button.setAttribute('aria-label',button.title);
    button.onclick=()=>command(button.dataset.command);
  });
  new ResizeObserver(()=>root.style.setProperty('--bar-height',document.querySelector('header').offsetHeight+'px'))
    .observe(document.querySelector('header'));
  controls.hidden=false;
  root.classList.add('desktop');
  command('ready');
  syncNativeTheme();
},{once:true});
try{state.paused=localStorage.getItem(pauseKey)==='1'}catch{}
const packs=/*LANGUAGE_PACKS*/{};
const locales=Object.keys(packs);
if(!locales.length){$('notice').hidden=false;text('notice','请重新启动监控服务以加载语言包。Restart the monitor to load language packs.');throw Error('Monitor restart required')}
const langKey='codex-cache-monitor.language';
function automaticLocale(){
  const tag=(state.systemLanguage||navigator.language||'en').replaceAll('_','-');
  const base=tag.split('-')[0].toLowerCase().replace(/^in$/,'id');
  if(base==='zh')return /^zh-(Hant|TW|HK|MO|CHT)(-|$)/i.test(tag)?'zh-TW':'zh-CN';
  if(base==='no')return 'nb';
  if(base==='tl')return 'fil';
  if(base==='iw')return 'he';
  return locales.includes(base)?base:'en';
}
function translate(id,...args){
  return packs[state.locale][id].replace(/\{(\d+)\}/g,(_,i)=>args[i]);
}
function translatePage(){
  state.locale=state.languageMode==='auto'?automaticLocale():state.languageMode;

  document.documentElement.lang=state.locale;
  if($('settingsDialog').open)listLanguages();
  document.documentElement.dir=['ar','arz','fa','he','ur'].includes(state.locale)?'rtl':'ltr';
  for(const e of /** @type {NodeListOf<HTMLElement>} */(document.querySelectorAll('[data-i18n]')))e.textContent=translate(e.dataset.i18n);
  for(const attr of ['placeholder','aria-label']){
    for(const e of /** @type {NodeListOf<HTMLElement>} */(document.querySelectorAll('[data-'+attr+']')))e.setAttribute(attr,translate(e.getAttribute('data-'+attr)));
  }
  for(const e of /** @type {NodeListOf<HTMLElement>} */(document.querySelectorAll('[data-title]')))e.title=translate(e.dataset.title);
  updatePause();
  updateChartUI();
}
function syncLanguage(tag){
  state.systemLanguage=tag||'';
  if(state.languageMode!=='auto'||state.locale===automaticLocale())return false;
  translatePage();
  buildZones();
  return true;
}
try{state.languageMode=localStorage.getItem(langKey)||'auto'}catch{}
if(!locales.includes(state.languageMode))state.languageMode='auto';
translatePage();
text('status',translate('loading'));
text('welcomeTitle',translate('loading'));
function changeLanguage(){
  translatePage();
  buildZones();
  syncZone();
  if(state.data){sessions();render()}
  if(state.data||$('status').classList.contains('offline'))showState();
  else{text('status',translate('loading'));text('welcomeTitle',translate('loading'))}
}
const dialog=$('settingsDialog'),searchLanguage=$('languageSearch'),choices=$('languageChoices');
const closeAction=$('closeAction');
let closeVersion=0;
async function syncCloseAction(value=null){
  const command=/** @type {any} */(window).pywebview?.api?.close_preference;
  if(!command)return;
  const version=++closeVersion;
  closeAction.disabled=true;
  try{
    const saved=await command(value);
    if(version!==closeVersion)return;
    if(['ask','tray','exit'].includes(saved)){
      closeAction.value=saved;
      $('closePreference').hidden=false;
    }else if(value!==null){
      await syncCloseAction();
    }else $('closePreference').hidden=true;
  }catch{
    if(version===closeVersion)$('closePreference').hidden=true;
  }finally{
    if(version===closeVersion)closeAction.disabled=false;
  }
}
closeAction.onchange=()=>syncCloseAction(closeAction.value);
window.addEventListener('closepreferencechange',()=>syncCloseAction());
window.addEventListener('pywebviewready',()=>syncCloseAction(),{once:true});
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
    const label=auto?packs[automaticLocale()].name:displayName(code,state.locale);
    const aliases=auto?['auto']:['zh-CN','zh-TW','en'].map(lang=>displayName(code,lang));
    const terms=[name,label,code,...aliases].map(normalize);
    if(q&&!terms.some(term=>term.includes(q)))continue;
    const b=el('button');b.type='button';b.dataset.code=code;
    b.setAttribute('aria-pressed',String(code===state.languageMode));
    const title=el('bdi',name);title.lang=auto?state.locale:code;
    b.append(title,el('small',auto?label:(label===name?'':label+' · ')+code));
    if(normalize(code)===q)choices.prepend(b);else choices.append(b);
  }
  choices.scrollTop=0;
  text('languageCount',num(locales.length));
  $('noLanguage').hidden=!!choices.childElementCount;
  text('noLanguage',translate('language')+' · 0 / '+locales.length);
}
$('settingsButton').onclick=()=>{
  searchLanguage.value='';
  listLanguages();
  syncCloseAction();
  dialog.showModal();
  dialog.scrollTop=0;
  // Let narrow touch screens open the sheet without summoning a keyboard.
  if(!matchMedia('(max-width:600px) and (pointer:coarse)').matches)searchLanguage.focus({preventScroll:true});
};
$('closeSettings').onclick=()=>dialog.close();
searchLanguage.oninput=listLanguages;
searchLanguage.onkeydown=e=>{
  if(e.isComposing)return;
  if(e.key==='Enter'){e.preventDefault();choices.firstElementChild?.click()}
  if(e.key==='ArrowDown'){e.preventDefault();choices.firstElementChild?.focus()}
};
choices.onkeydown=e=>{
  const cols=matchMedia('(max-width:520px)').matches?1:2;
  const step={ArrowDown:cols,ArrowUp:-cols,ArrowLeft:-direction(),ArrowRight:direction()}[e.key];
  if(!step)return;
  e.preventDefault();
  const i=Array.from(choices.children).indexOf(e.target);
  if(i+step<0)searchLanguage.focus();
  else choices.children[i+step]?.focus();
};
choices.onclick=e=>{
  const button=e.target.closest('button[data-code]');if(!button)return;
  state.languageMode=button.dataset.code;
  try{localStorage.setItem(langKey,state.languageMode)}catch{}
  dialog.close();changeLanguage();
};
window.addEventListener('languagechange',()=>{if(state.languageMode==='auto')changeLanguage()});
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
try{state.savedZone=localStorage.getItem(zoneKey)}catch{}
zoneSelect.value=state.savedZone||'auto';
if(!zoneSelect.value)zoneSelect.value='auto';
function syncZone(){
  const systemZone=Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC';
  zoneSelect.options[0].textContent=translate('system')+' · '+systemZone;
  const zone=zoneSelect.value==='auto'?systemZone:zoneSelect.value;
  if(state.clock?.resolvedOptions().timeZone===zone)return false;
  state.clock=new Intl.DateTimeFormat('en-US',{timeZone:zone,hourCycle:'h23',
    month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'});
  return true;
}
function fmt(t,sec=true){
  const p={};
  for(const part of state.clock.formatToParts(t))p[part.type]=part.value;
  return p.month+'-'+p.day+' '+p.hour+':'+p.minute+(sec?':'+p.second:'');
}
function showState(){
  const offline=state.lastUpdate===null;
  const warning=offline?'restart':!state.key?'noData':state.data.errors||state.data.sessions.some(x=>x.bad)?'partial':'';
  const hasSession=!!state.data?.selected;
  document.querySelector('main').hidden=!hasSession;
  $('welcome').hidden=hasSession;
  $('welcome').classList.add('resolved');
  $('welcome').setAttribute('aria-busy','false');
  $('status').classList.toggle('offline',offline);
  $('notice').hidden=!hasSession||!warning;
  if(!hasSession){
    text('welcomeTitle',translate(offline?'offline':'noData'));
    text('welcomeHint',translate(offline?'restart':'firstRequestHint'));
    $('welcomeHint').hidden=false;
    $('retry').hidden=false;
  }
  text('notice',warning?translate(warning):'');
  const pausedNow=state.paused&&!offline;
  $('status').classList.toggle('paused',pausedNow);
  text('status',offline?translate('offline'):pausedNow?translate('paused'):translate('updated')+' '+fmt(state.lastUpdate).slice(6));
  $('status').title=offline?'':translate('updated')+' '+fmt(state.lastUpdate);
}
function updatePause(){
  const b=$('pause');
  text('pauseLabel',translate(state.paused?'resume':'pause'));
  b.setAttribute('aria-pressed',String(state.paused));
  b.title=translate(state.paused?'resume':'pause');
}
syncZone();
zoneSelect.onchange=()=>{
  try{localStorage.setItem(zoneKey,zoneSelect.value)}catch{}
  syncZone();
  if(state.data){sessions();render()}
  if(state.lastUpdate!==null)showState();
};
function groupSessions(){
  state.byId=new Map(state.data.sessions.map(s=>[s.id,s]));
  state.families=new Map();
  for(const s of state.data.sessions){
    const root=s.root||s.id;
    if(!state.families.has(root))state.families.set(root,[]);
    state.families.get(root).push(s);
  }
  for(const members of state.families.values()){
    const counts=new Map();
    for(const s of members)counts.set(s.name,(counts.get(s.name)||0)+1);
    for(const s of members){
      if(s.root!==s.id&&counts.get(s.name)>1)state.byId.set(s.id,{...s,label:s.name+' · '+s.id.slice(-6)});
    }
  }
}
function sessionName(s){return s?.fallback?translate('sessionFallback',s.id.slice(0,8),s.id.slice(-6)):(s?.label||s?.name||'—')}
function ownerName(id){
  const s=state.byId.get(id);
  if(!s)return '—';
  return s.root===id?translate('mainAgent'):sessionName(s);
}
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
const activeMotion=new Map();
const systemColors=matchMedia('(forced-colors: active)');
function motion(node,frames,duration){
  if(!node?.animate||reducedMotion.matches||document.hidden)return;
  activeMotion.get(node)?.cancel();
  const effect=node.animate(frames,{duration,easing:'cubic-bezier(.2,.75,.25,1)'});
  activeMotion.set(node,effect);
  const clear=()=>{if(activeMotion.get(node)===effect)activeMotion.delete(node)};
  effect.finished.then(clear,clear);
  return effect;
}
function animateMix(ring){
  if(!ring.hidden)motion(ring,[{'--sweep':'0%'},{'--sweep':'100%'}],350);
}
function reveal(node){
  if(!reducedMotion.matches&&!activeMotion.has(node))
    motion(node,[{opacity:.8,transform:'translateY(4px)'},{opacity:1,transform:'none'}],180);
}
// Measure the buttons, not the label length. Segments can wrap or run right to left.
function selectSegment(group,next){
  const previous=group.querySelector('[aria-pressed=true]');
  if(previous===next&&next)return;
  const from=previous?.getBoundingClientRect();
  // The pill can be between two buttons when the user reverses direction.
  let left=from?.left,width=from?.width;
  if(from?.width&&previous.classList.contains('sliding')&&typeof DOMMatrixReadOnly!=='undefined'){
    const transform=getComputedStyle(previous,'::before').transform;
    if(transform&&transform!=='none'){
      const matrix=new DOMMatrixReadOnly(transform);
      left+=matrix.e;
      width*=matrix.a;
    }
  }
  if(previous)finishSlide(previous);
  for(const button of group.children){
    if(!button.classList.contains('back'))button.setAttribute('aria-pressed',String(button===next));
  }
  if(!from?.width||!next||reducedMotion.matches||systemColors.matches)return;
  const to=next.getBoundingClientRect();
  if(!to.width||!to.height)return;
  // Keep the highlight on its own row when translated options wrap.
  const start=Math.abs(from.top-to.top)<2
    ?'translateX('+(left-to.left)+'px) scaleX('+width/to.width+')'
    :'scaleX(.92)';
  next.style.setProperty('--slide-from',start);
  next.classList.add('sliding');
}
function finishSlide(button){
  button.classList.remove('sliding');
  button.style.removeProperty('--slide-from');
}
for(const event of /** @type {const} */ (['animationend','animationcancel'])){
  document.addEventListener(event,e=>{
    if(e.animationName!=='slide-choice'||!(e.target instanceof HTMLButtonElement))return;
    // An old cancel event may arrive after the same button has been chosen again.
    if(e.target.getAnimations?.({subtree:true}).some(a=>'animationName' in a&&a.animationName==='slide-choice'&&a.playState==='running'))return;
    finishSlide(e.target);
  });
}
reducedMotion.addEventListener?.('change',e=>{
  if(!e.matches)return;
  document.querySelectorAll('button.sliding').forEach(finishSlide);
  for(const effect of activeMotion.values())effect.finish();
});
function selectSession(id,mode,bounds=null){
  state.brush=null;state.selectedRow="";state.page=0;state.filtered="showAll";$('rowSort').value='time';state.rowQuery='';state.rateBand='all';$('rowSearch').value='';$('rateBand').value='all';
  state.expanded.set(state.byId.get(id)?.root||id,true);
  load(id,mode,state.overviewPeriod,bounds);
}
function sessions(){
  if(!state.data)return;
  const sort=$('sort').value, needle=normalize($('search').value);
  const order=x=>sort==='rate'?x.cache/x.inp:sort==='unc'?x.inp-x.cache:x[sort];
  const compare=(a,b)=>order(b)-order(a);
  const matches=x=>normalize(x.name+' '+x.id+' '+sessionName(x)).includes(needle);
  const list=$('list'),top=list.scrollTop;
  list.classList.toggle('by-volume',sort==='inp'||sort==='unc');
  const oldRates=new Map();
  for(const meter of list.querySelectorAll('.meter[data-root]')){
    oldRates.set(meter.dataset.root,meter.style.getPropertyValue('--fill'));
  }
  const previous=list.querySelector('.session.active')?.dataset.session;
  list.replaceChildren();
  text('count',state.families.size);
  function entry(s,label,mode,active){
    const b=el('button',null,'session'+(active?' active':''));
    b.dataset.session=s.id;
    if(active&&s.id!==previous)reveal(b);
    b.type='button';
    if(active)b.setAttribute('aria-current','true');
    const head=el('div',null,'srow');
    const when=el('time',fmt(s.time,false),'when');
    when.dateTime=new Date(s.time).toISOString();
    head.append(el('strong',label),when);
    const unit=translate(sort==='unc'?'miss':'input');
    const value=short(sort==='unc'?s.inp-s.cache:s.inp)+' '+unit;
    b.title=label+' · '+value+' · '+s.id;
    const sub=el('small');
    const rate=s.inp?s.cache/s.inp:0;
    const meter=el('span',null,'meter');
    meter.setAttribute('aria-hidden','true');
    const fill=Math.min(100,Math.max(0,100*rate))+'%';
    meter.style.setProperty('--fill',fill);
    if(mode==='all'){
      meter.dataset.root=s.id;
      const old=oldRates.get(s.id);
      if(old&&old!==fill){
        meter.style.setProperty('--old-fill',old);
        meter.classList.add('changed');
      }
    }
    b.classList.toggle('weak',s.inp>0&&rate<.5);
    sub.append(el('span',value,'session-volume'),meter,el('b',pct(s.cache,s.inp)));
    b.setAttribute('aria-label',label+' · '+value+' · '+translate('rate')+' '+pct(s.cache,s.inp));
    b.append(head,sub);
    b.onclick=()=>selectSession(s.id,mode);
    return b;
  }
  const groups=[];
  for(const [id,members] of state.families){
    const root=state.byId.get(id);
    if(!root||!members.some(matches))continue;
    const sum={id,time:Math.max(...members.map(s=>s.time)),inp:0,cache:0};
    for(const s of members){sum.inp+=s.inp;sum.cache+=s.cache}
    groups.push({...sum,root,children:members.filter(s=>s.id!==id).sort(compare)});
  }
  for(const g of groups.sort(compare)){
    const {root,children,id}=g, box=el('div',null,'family');
    const selected=state.scope!=='overview'&&state.key===id;
    box.append(entry(g,sessionName(root),'all',selected));
    list.append(box);
    if(!children.length)continue;
    const searchChild=Boolean(needle&&!matches(root));
    const open=searchChild?(state.searchExpanded.get(id)??true):(state.expanded.get(id)??(state.scope!=='overview'&&state.byId.get(state.key)?.root===id));
    const toggle=el('button',translate('subagents'),'disclosure');
    toggle.type='button';
    toggle.append(el('b',num(children.length)));
    toggle.classList.toggle('selected',selected&&state.data.scope==='children');
    toggle.setAttribute('aria-expanded',String(open));
    toggle.id='toggle-'+id;
    box.append(toggle);
    function addBranch(){
      const branch=el('div',null,'branch');
      for(const c of children){
        if(searchChild&&!matches(c))continue;
        const child=entry(c,ownerName(c.id),'main',state.scope!=='overview'&&state.key===c.id);
        if(c.depth>1)child.title=(state.byId.get(c.parent)?.name||root.name)+' › '+child.title;
        branch.append(child);
      }
      box.append(branch);
      return branch;
    }
    if(open)addBranch();
    toggle.onclick=()=>{
      const expand=toggle.getAttribute('aria-expanded')!=='true';
      (searchChild?state.searchExpanded:state.expanded).set(id,expand);
      toggle.setAttribute('aria-expanded',String(expand));
      const current=box.querySelector('.branch');
      const height=current?.getBoundingClientRect().height||0;
      const branch=current||addBranch();
      branch.inert=!expand;
      for(const effect of branch.getAnimations?.()||[])effect.cancel();
      const slide=motion(branch,[{height:height+'px'},{height:(expand?branch.scrollHeight:0)+'px'}],200);
      if(!expand){
        if(slide)slide.onfinish=()=>{if(branch.inert)branch.remove()};
        else branch.remove();
      }
    };
  }
  if(!list.childElementCount){
    const empty=el('div',null,'empty-list');
    empty.append(el('span',translate('noMatch')));
    if(needle){
      const clear=el('button',translate('clearFilter'));
      clear.type='button';
      clear.onclick=()=>{$('search').value='';state.searchExpanded.clear();sessions();$('search').focus()};
      empty.append(clear);
    }
    list.append(empty);
  }
  list.scrollTop=top;
}
function renderScope(s){
  const panel=$('scope'),root=state.byId.get(s.root||s.id),members=state.families.get(root.id);
  const oldMode=panel.querySelector('[aria-pressed=true]')?.dataset.scope;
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
    b.setAttribute('aria-pressed',String(mode===oldMode));
    b.onclick=()=>selectSession(root.id,mode);
    panel.append(b);
  }
  selectSegment(panel,s.id===root.id?panel.querySelector('[data-scope="'+state.data.scope+'"]'):null);
}
const compactNumber=new Intl.NumberFormat('en-US',{notation:'compact',maximumFractionDigits:2});
function metricValue(id,value){
  const target=$(id),full=num(value);
  target.textContent=full;
  if(full.length<=10){
    for(const attr of ['title','tabindex','data-short','aria-label'])target.removeAttribute(attr);
    return;
  }
  target.dataset.short='';
  target.tabIndex=0;
  target.title=full;
  target.setAttribute('aria-label',full);
  target.replaceChildren(el('span',compactNumber.format(value),'abbrev'),el('span',full,'exact'));
}
function renderTrend(rows,now){
  const prior=previousRows(rows,state.view,state.brush?'brush':state.period,state.customRange,now);
  const old=stats(prior),current=stats(state.view),delta=changes(current,old);
  const root=$('trend');
  root.replaceChildren();
  root.hidden=!delta;
  for(const card of document.querySelectorAll('#detail .change'))card.toggleAttribute('hidden',!delta);
  if(!delta)return;
  const label=el('span',translate('previous')+' · '+translate('records',num(old.n)));
  label.title=fmt(prior[0][0])+' – '+fmt(prior.at(-1)[0]);
  root.append(label);
  /** @type {[string,number,string][]} */
  const fields=[
    ['hit',delta.pp,pct(old.c,old.i)],['uncached',delta.miss,num(old.u)],
    ['total',delta.input,num(old.i)],['cached',delta.cache,num(old.c)]
  ];
  for(const [key,value,baseline] of fields){
    const d=key==='hit'?Number(value.toFixed(1)):value;
    const amount=key==='hit'?Math.abs(d).toFixed(1)+' '+translate('points'):num(Math.abs(d));
    const item=$('diff-'+key);
    const color=key==='hit'?d:key==='uncached'?-d:0;
    const diff=el('b',(d>0?'↑ ':d<0?'↓ ':'= ')+amount,color>0?'green':color<0?'low':'');
    diff.dir='auto';
    item.replaceChildren(diff);
    item.title=translate('previous')+' · '+translate(key)+' '+baseline;
    item.setAttribute('aria-label',item.title+' · '+diff.textContent);
  }
}
function renderRecovery(before,after,owner){
  let previousCut=-Infinity;
  for(let i=state.data.cuts.length-2;i>=0;i--){
    if(state.data.cutOwners?.[i]===owner){previousCut=state.data.cuts[i];break}
  }
  const result=firstReturn(before,after,previousCut);
  const badge=$('recovery'),detail=$('recoveryDetail');
  badge.hidden=detail.hidden=!result;
  if(!result)return;
  const {base,at,observed}=result;
  badge.className=at?'green':'';
  badge.textContent=translate('returnTo',pct(base.c,base.i))+' ('+translate('records',base.n)+') · '+(at?'#'+at:'— ('+translate('after',observed)+')');
  detail.replaceChildren(el('span',translate('before',base.n)+' · '+pct(base.c,base.i)+' → '+translate('after',observed)));
  for(const [index,r] of after.slice(0,observed).entries()){
    const step=el('span','#'+(index+1)+'  '+pct(r[2],r[1]),index+1===at?'reached':'');
    step.title=fmt(r[0])+' · '+r[4];
    detail.append(step);
  }
}
$('resetBrush').onclick=()=>{
  state.brush=null;state.page=0;render();plot.focus({preventScroll:true});
};
function renderBreakdown(){
  const group=state.overviewGroup;
  const agents=group==='agents',models=group==='models';
  const items=state.data.overview[group];
  const total=overviewTotals(state.data.overview.items).i;
  const selected=$('overviewGroup').querySelector('[data-group="'+group+'"]');
  selectSegment($('overviewGroup'),selected);
  text('overviewGroupLabel',selected.textContent);
  const sort=$('overviewSort').value;
  const order=s=>sort==='rate'?s.cache/s.inp:sort==='unc'?s.inp-s.cache:s[sort];
  const sorted=[...items].sort((a,b)=>order(b)-order(a)||b.time-a.time);
  const expanded=state.expandedRanking&&items.length>5;
  const toggle=$('rankToggle');
  toggle.hidden=items.length<=5;
  toggle.setAttribute('aria-expanded',String(expanded));
  toggle.textContent=expanded?num(items.length):'1–5 / '+num(items.length);
  $('globalCount').hidden=!toggle.hidden;
  toggle.setAttribute('aria-label',selected.textContent+' · '+(expanded?'1–5':num(items.length)));
  const size=expanded?25:5,pages=Math.ceil(items.length/size);
  if(!expanded)state.overviewPage=0;
  const page=state.overviewPage=Math.max(0,Math.min(pages-1,state.overviewPage));
  text('globalCount',num(items.length));
  $('overviewEmpty').hidden=!!items.length;
  $('overviewHead').hidden=!items.length;
  $('overviewPager').hidden=!expanded||pages<=1;
  $('overviewPrev').disabled=!page;
  $('overviewNext').disabled=page+1>=pages;
  text('overviewPage',(page+1)+' / '+pages);
  const list=$('overviewRows');
  list.replaceChildren();
  const fields=['requests','input','miss','output','rate','inputShare'];
  let rank=page*size;
  for(const s of sorted.slice(page*size,(page+1)*size)){
    const session=state.byId.get(s.id);
    const name=models?(s.model||translate('model')):sessionName(session);
    const b=el(models?'div':'button',null,'session-grid');
    const title=el('span',null,'usage-name'),label=el('span');
    let description=name;
    const heading=el('strong',name);
    heading.dir='auto';
    label.append(heading);
    if(agents){
      title.append(el('span',String(++rank),'usage-rank'));
      const root=session?.root===s.id?ownerName(s.id):sessionName(state.byId.get(session?.root));
      const context=s.id.slice(-6)+' · '+root;
      description+=' · '+context;
      label.append(el('span',context,'usage-parent'));
    }
    title.append(label);
    b.title=description+' · '+fmt(s.time);
    b.append(title);
    const track=el('span',null,'usage-track');
    track.setAttribute('aria-hidden','true');
    for(const value of [s.cache,s.inp-s.cache]){
      const fill=el('i');
      fill.style.width=(total?100*value/total:0)+'%';
      track.append(fill);
    }
    const values=[num(s.count),num(s.inp),num(s.inp-s.cache),num(s.out),pct(s.cache,s.inp),pct(s.inp,total)];
    if(!models){
      b.type='button';
      b.setAttribute('aria-label',b.title+' · '+fields.map((field,i)=>translate(field)+' '+values[i]).join(' · '));
      b.dataset.session=s.id;
      b.onclick=()=>selectSession(s.id,agents?'main':'all',state.data.overview);
    }
    values.forEach((v,i)=>{
      const cell=el('span');
      if(i===4)cell.className='rate-cell'+(s.cache/s.inp<.5?' weak':'');
      cell.append(el('small',translate(fields[i])),el('bdi',v));
      if(i===5)cell.append(track);
      b.append(cell);
    });
    list.append(b);
  }
}
function localDate(t){return new Date(t).toLocaleDateString('sv-SE')}
function dateSpan(from,to){
  const day=localDate(from),end=localDate(to);
  return day===end?day:day+' – '+end;
}
function renderOverview(){
  const {from,to,items}=state.data.overview;
  const a=overviewTotals(items);
  text('overviewDate',dateSpan(from,to-1)+' · '+Intl.DateTimeFormat().resolvedOptions().timeZone);
  selectSegment($('overviewPeriod'),$('overviewPeriod').querySelector('[data-range="'+state.overviewPeriod+'"]'));
  const rangeLabel=translate(({week:'week7',month:'days30'})[state.overviewPeriod]||state.overviewPeriod);
  text('globalPeriodLabel',rangeLabel);
  text('comparisonPeriod',rangeLabel);
  text('globalHit',pct(a.c,a.i));
  $('globalHit').classList.toggle('weak',!!a.i&&a.c/a.i<.5);
  metricValue('globalMiss',a.u);
  metricValue('globalInput',a.i);
  metricValue('globalOutput',a.o);
  text('globalHitNote',num(a.n));
  for(const [id,value] of Object.entries({globalInputNote:a.i,globalOutputNote:a.o})){
    text(id,a.n?num(Math.round(value/a.n)):'—');
  }
  for(const id of ['mix','mixBar']){
    $(id).hidden=!a.i;
    $(id).style.setProperty('--cached-share',(a.i?100*a.c/a.i:0)+'%');
  }
  text('globalCached',num(a.c));
  text('globalUncached',num(a.u));
  text('cachedShare',pct(a.c,a.i));
  text('uncachedShare',pct(a.u,a.i));
  renderHistory(a);
  renderBreakdown();
}
$('overviewGroup').onclick=e=>{
  const group=e.target.closest('button')?.dataset.group;
  if(!group||group===state.overviewGroup)return;
  state.overviewGroup=group;
  state.expandedRanking=false;
  state.overviewPage=0;
  renderBreakdown();
  reveal($('overviewRows'));
};
$('rankToggle').onclick=()=>{
  state.expandedRanking=!state.expandedRanking;
  state.overviewPage=0;
  renderBreakdown();
  reveal($('overviewRows'));
};
$('overviewSort').onchange=()=>{state.overviewPage=0;renderBreakdown()};
$('overviewPrev').onclick=()=>{state.overviewPage--;renderBreakdown()};
$('overviewNext').onclick=()=>{state.overviewPage++;renderBreakdown()};
$('showOverview').onclick=()=>load('','overview');
$('showSession').onclick=()=>{
  if(state.scope==='overview')selectSession(state.byId.has(state.lastSession)?state.lastSession:state.key,state.lastScope);
};
$('overviewPeriod').onclick=e=>{
  const range=e.target.closest('button[data-range]')?.dataset.range;
  if(range)load('','overview',range);
};
function render(){
  if(!state.data)return;
  const global=!!state.data.overview;
  $('overview').hidden=!global;
  selectSegment($('views'),$(global?'showOverview':'showSession'));
  if(global){
    $('detail').hidden=true;
    state.view=[];state.hover=-1;chartGeometry=null;
    renderOverview();
    return;
  }
  let s=state.data.sessions.find(x=>x.id===state.key);
  $('detail').hidden=!s;
  if(!s)return;
  renderScope(s);
  const r=state.data.rows,last=r.at(-1),cut=state.data.cuts.at(-1),total=stats(r);
  const now=new Date();
  cancelBrush();
  state.view=state.brush?brushRows(r,state.brush):[];
  if(!state.view.length){
    state.brush=null;
    state.view=selectRows(r,state.data.cuts,state.period,state.customRange,now);
  }
  const a=stats(state.view);
  text('title',sessionName(s));
  const models=[...new Set(state.view.map(row=>row[4]||translate('model')))];
  const summary=el('span',translate('meta',num(total.n),state.data.cuts.length,fmt(last[0])));
  $('meta').replaceChildren(...models.map(name=>el('bdi',name,'badge')),summary);
  const periodKey=state.period==='today'?'today':state.period==='week'?'week7':state.period==='custom'?'custom':state.period===-1?'since':state.period===0?'all':state.period===10?'ten':state.period===50?'fifty':state.period===100?'hundred':'all';
  text('hit',pct(a.c,a.i));
  $('sessionMix').hidden=!a.i;
  $('sessionMix').style.setProperty('--cached-share',(a.i?100*a.c/a.i:0)+'%');
  $('hit').classList.toggle('weak',!!a.i&&a.c/a.i<.5);
  text('rangeCount',translate('records',num(a.n)));
  $('selection').hidden=!state.brush;
  if(state.brush){
    text('selectedRange',fmt(state.view[0][0])+' – '+fmt(state.view.at(-1)[0])+' · '+translate('records',num(a.n)));
    text('resetBrush','↶ '+translate(periodKey));
  }
  let rangeLabel=translate(periodKey);
  if(state.period==='custom'&&state.customRange){
    const {from,to}=state.customRange;
    if(!from)rangeLabel=translate('dateTo')+' '+localDate(to);
    else if(!Number.isFinite(to))rangeLabel=translate('dateFrom')+' '+localDate(from);
    else rangeLabel=dateSpan(from,to);
  }
  text('ratio',state.brush?translate('records',num(a.n)):rangeLabel+(state.period===a.n?'':' · '+translate('records',num(a.n))));
  renderTrend(r,now);
  drawSparks(state.view);
  $('emptyChart').hidden=!!a.n;
  metricValue('input',a.i);
  metricValue('cache',a.c);
  metricValue('unc',a.u);
  text('cachePct',translate('ofTotal',pct(a.c,a.i)));
  text('sumHint',translate('avgInput')+' '+(a.n?num(Math.round(a.i/a.n)):'—'));
  text('average',translate('average')+' '+(a.n?num(Math.round(a.u/a.n)):'—'));
  const latest=state.view.at(-1);
  const info=[];
  if(latest){
    const source=state.byId.get(latest[5])||s;
    const latestSpan=el('span',(latest[5]?ownerName(latest[5])+' · ':'')+`${translate('latest')} ${num(latest[1])} ${translate('tokenUnit')}`);
    latestSpan.title=translate('window')+' '+(source.window?num(source.window):'—');
    info.push(latestSpan);
    if(state.data.config.threshold&&latest[1])info.push(el('span',translate('shareThreshold',(100*latest[1]/state.data.config.threshold).toFixed(0)+'%')));
  }
  info.push(el('span',translate('threshold')+' '+(state.data.config.threshold?num(state.data.config.threshold):translate('unset'))));
  info.push(el('span',translate('output')+' '+num(a.o)+' '+translate('tokenUnit')));
  $('latest').replaceChildren(...info);
  $('compactDetails').hidden=!cut;
  if(cut){
    const owner=state.data.cutOwners?.at(-1);
    const sample=last[5]?r.filter(x=>x[5]===owner):r;
    const before=sample.filter(x=>x[0]<=cut),after=sample.filter(x=>x[0]>cut);
    text('cutMeta',fmt(cut)+(last[5]?' · '+ownerName(owner):''));
    renderRecovery(before,after,owner);
    const n=Math.min(10,before.length,after.length);
    if(cut!==state.shownCut){$('compactDetails').open=false;state.shownCut=cut}
    $('compare').replaceChildren();
    if(n){
      const sb=stats(before.slice(-n)),sa=stats(after.slice(0,n));
      const rateBefore=sb.c/sb.i,rateAfter=sa.c/sa.i;
      const rateCls=rateAfter<rateBefore?'low':rateAfter>rateBefore?'green':'';
      const missBefore=sb.u/n,missAfter=sa.u/n;
      const missCls=missAfter>missBefore?'low':missAfter<missBefore?'green':'';
      $('cutSummary').replaceChildren(document.createTextNode(translate('before',n)+' '+pct(sb.c,sb.i)+' → '),el('b',translate('after',n)+' '+pct(sa.c,sa.i),rateCls));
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
      text('cutSummary',translate('insufficient'));
    }
    text('cutNote',n?translate('note'):translate('insufficient'));
  }
  dismissPending();
  state.hover=-1;tip.hidden=true;renderDiagnostics();syncChartCursor();draw();table();
}
// Metrics are always compared with the same agent's preceding request,
// even when that request falls just outside the selected range.
function renderDiagnostics(){
  diagnostics=analyze(state.data.rows,state.key,state.data.cuts,state.data.cutOwners,readRules);
  const {metrics,agents}=diagnostics;
  let selectedPeriod=null;
  for(const b of $('period').children){
    const raw=b.dataset.n,p=/^-?\d+$/.test(raw)?Number(raw):raw;
    const s=stats(selectRows(state.data.rows,state.data.cuts,p,state.customRange));
    b.replaceChildren(el('span',translate(b.dataset.i18n)));
    b.disabled=p===-1&&!state.data.cuts.length;
    if(!state.brush&&String(p)===String(state.period))selectedPeriod=b;
    b.title=translate('records',num(s.n))+' · '+pct(s.c,s.i);
  }
  selectSegment($('period'),selectedPeriod);
  text('chartSignal',translate('legLow')+' / '+translate('legFall'));
  $('legendRate').title=signalLabel('weak')+' / '+signalLabel('fall');
  $('signals').replaceChildren();
  for(const id of [...signalIds,'compact']){
    const count=state.view.filter(r=>metrics.get(r)[id]).length,b=el('button');
    b.type='button';
    b.dataset.signal=id;
    b.disabled=!count;
    b.setAttribute('aria-pressed',String(state.filtered===id));
    b.append(el('span',id==='compact'?translate('compaction'):signalLabel(id)),el('b',num(count),count?'low':''));
    b.onclick=()=>{
      filterRows(state.filtered===id?'showAll':id);
      $('details').scrollIntoView({block:'start'});
    };
    $('signals').append(b);
  }
  const switches=state.view.filter(r=>metrics.get(r).modelSwitch).length;
  $('switches').hidden=!switches&&state.filtered!=='modelSwitch';
  text('switches','◆ '+translate('causeModel')+'  '+num(switches));
  const lowRows=state.view.filter(r=>metrics.get(r).weak);
  const weak=stats(lowRows),totalMiss=stats(state.view).u;
  const impact=$('impact');
  impact.replaceChildren();
  if(!state.view.length)text('diagnosisSummary',translate('empty'));
  else{
    const {peak,count,miss}=impactStats(state.view,metrics);
    text('diagnosisSummary',count?translate('impactText',num(count),num(state.view.length),pct(miss,totalMiss)):translate('noDrops'));
    const summary=el('span',translate('legLow')+' · '+translate('records',num(weak.n))+' · '+translate('miss')+' ');
    summary.append(el('b',num(weak.u)+' / '+num(totalMiss)+(totalMiss?' ('+pct(weak.u,totalMiss)+')':'')));
    summary.className='weak-summary';
    if(peak){
      const m=metrics.get(peak);
      const jump=el('button',translate('legLow')+' / '+translate('legFall')+' · '+translate('mostUncached')+'  '+num(peak[1]-peak[2])+' ('+pct(peak[1]-peak[2],totalMiss)+')  ↗');
      jump.type='button';jump.id='peak';jump.title=tipText(peak);
      jump.onclick=()=>locateRequest(peak);
      const context=[fmt(peak[0]),peak[5]?ownerName(peak[5]):'',pct(peak[2],peak[1]),m.reasons.length?causeLine(peak,m):''];
      impact.append(jump,el('span',context.filter(Boolean).join(' · ')));
    }
    if(weak.n)impact.append(summary);
  }
  const grouped=summarizeGroups(state.data.rows,metrics);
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
      else{input.max=state.editor.rows.length;input.required=field==='from'}
    }
    input.value=rule[field]??'';
    label.append(input);row.append(label);
  }
  const remove=el('button','×');
  remove.type='button';remove.setAttribute('aria-label',translate('remove'));
  remove.onclick=()=>row.remove();row.append(remove);$('ruleRows').append(row);
}
function selectRules(){
  const id=$('ruleOwner').value;
  state.editor={id,rows:diagnostics.agents.get(id).rows};
  const existing=readRules(id);
  text('rulesScope',translate('all')+' · '+translate('records',num(state.editor.rows.length))+' · '+fmt(state.editor.rows[0][0])+' – '+fmt(state.editor.rows.at(-1)[0]));
  text('ruleError','');
  const index=$('ruleIndex');
  const head=el('div',null,'ri head');
  head.append(el('span','#'),el('span',translate('time')),el('span',translate('input')),el('span',translate('rate')));
  const body=state.editor.rows.map((r,j)=>`<div class="ri"><span>#${j+1}</span><span>${fmt(r[0])}</span><span>${num(r[1])}</span><span>${pct(r[2],r[1])}</span></div>`).join('');
  index.replaceChildren(head);
  index.insertAdjacentHTML('beforeend',body);
  $('ruleRows').replaceChildren();
  if(existing.length)existing.forEach(addRule);else addRule({from:1});
}
$('editGroups').onclick=()=>{
  const owner=$('ruleOwner');
  owner.replaceChildren();
  for(const id of diagnostics.agents.keys())owner.add(new Option(ownerName(id)+' · '+sessionName(state.byId.get(id)),id));
  if(diagnostics.agents.has(state.key))owner.value=state.key;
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
  if(!checkRules(list,state.editor.rows)){text('ruleError',translate('invalid'));return}
  try{
    if(list.length)localStorage.setItem(ruleKey(state.editor.id),JSON.stringify(list));
    else localStorage.removeItem(ruleKey(state.editor.id));
  }catch{text('ruleError',translate('saveError'));return}
  $('rules').close();render();
};
window.addEventListener('storage',e=>{
  if(state.key&&(!e.key||e.key.startsWith(ruleKey('')))&&!$('rules').open)render();
});
$('switches').onclick=()=>{
  filterRows(state.filtered==='modelSwitch'?'showAll':'modelSwitch');
  $('details').scrollIntoView({block:'start'});
};
function filterRows(id){
  state.filtered=id;state.page=0;table();
}
function detailRows(){
  const {metrics}=diagnostics;
  const q=state.rowQuery.trim().toLowerCase();
  const rows=state.view.filter(r=>{
    const m=metrics.get(r);
    if(state.filtered!=='showAll'&&!m[state.filtered])return false;
    return matchDetailRow(r,m,q,state.rateBand,r[5]?ownerName(r[5]):'');
  }).reverse();
  if($('rowSort').value==='miss')rows.sort((a,b)=>(b[1]-b[2])-(a[1]-a[2]));
  return rows;
}
function requestKey(r){
  return [r[5]||state.key,diagnostics.metrics.get(r).n,r[0]].join('/');
}
function dismissPending(){
  state.pendingRow=null;
  $('excluded').hidden=true;
}
function locateRequest(r){
  if(!r)return;
  dismissPending();
  const rows=detailRows(),index=rows.indexOf(r);
  if(index<0){
    state.pendingRow=r;
    $('excluded').hidden=false;
    text('excludedText',fmt(r[0])+' · '+pct(r[2],r[1])+' · '+translate('empty'));
    $('reveal').focus();
    return;
  }
  state.selectedRow=requestKey(r);
  state.page=Math.floor(index/10);
  table(rows);
  const target=$('rows').querySelector('[aria-current="true"]');
  target.focus({preventScroll:true});
  target.scrollIntoView({block:'center',inline:'nearest'});
}
$('dismiss').onclick=dismissPending;
$('reveal').onclick=()=>{
  const r=state.pendingRow;
  if(!r)return;
  state.filtered='showAll';
  $('rowSearch').value=state.rowQuery='';
  $('rateBand').value=state.rateBand='all';
  locateRequest(r);
};
function requestFacts(r,m,columns){
  const tr=el('tr',null,'request-facts'),td=el('td'),facts=el('dl');
  td.colSpan=columns;
  const add=(label,value,cls='')=>{
    const field=el('div'),term=el('dt',translate(label));
    if(label==='deltaCol')term.title=translate('deltaHint');
    field.append(term,el('dd',value,cls));
    facts.append(field);
  };
  add('input',num(r[1]));
  add('deltaCol',m.delta===null?'—':(m.delta>0?'+':'')+num(m.delta),m.shrink?'low':'');
  add('cache',num(r[2]));
  add('output',num(r[3]));
  if(!$('groupBlock').hidden)add('group',m.rule?.name||'—');
  if(m.extra!==null)add('estimate',dollars(m.extra));
  td.append(facts);
  const labels=rowFlags(m);
  if(labels.length){
    const flags=el('div',null,'flags');
    for(const [label,cls] of labels)flags.append(el('span',label,cls));
    td.append(flags);
  }
  if(m.modelSwitch)td.append(el('bdi',m.prevModel+' → '+r[4],'note'));
  tr.append(td);
  return tr;
}
function table(rows=detailRows()){
  dismissPending();
  const {metrics}=diagnostics;
  const max=Math.max(1,Math.ceil(rows.length/10));
  state.page=Math.min(state.page,max-1);
  const showOwner=state.view.some(r=>r[5]);
  const pageRows=rows.slice(state.page*10,state.page*10+10);
  const showFlags=pageRows.some(r=>rowFlags(metrics.get(r)).length);
  $('owner').hidden=!showOwner;
  $('flagsHead').hidden=!showFlags;
  for(const b of $('signals').children)b.setAttribute('aria-pressed',String(b.dataset.signal===state.filtered));
  $('switches').setAttribute('aria-pressed',String(state.filtered==='modelSwitch'));
  const chip=$('filterChip');
  chip.hidden=state.filtered==='showAll';
  if(!chip.hidden){
    const label=state.filtered==='compact'?translate('compaction'):signalLabel(state.filtered);
    chip.textContent=translate('filterActive',label)+' ×';
    chip.title=translate('clearFilter');
    chip.setAttribute('aria-label',translate('clearFilter'));
  }
  text('timeLabel',translate('time').replace('↓',$('rowSort').value==='time'?'↓':'').trim());
  text('size',translate('records',rows.length));
  const body=$('rows');
  // Follow requests by agent and sequence across live refreshes and sorting.
  const expanded=new Set(Array.from(body.querySelectorAll('[aria-expanded=true]'),b=>b.dataset.request));
  const focused=body.contains(document.activeElement)?document.activeElement.getAttribute('data-request'):null;
  body.replaceChildren();
  for(const r of pageRows){
    const m=metrics.get(r),tr=el('tr'),time=el('td'),key=requestKey(r);
    if(state.selectedRow===key){
      tr.setAttribute('aria-current','true');tr.tabIndex=-1;
    }
    tr.title=(m.modelSwitch?m.prevModel+' → ':'')+(r[4]?r[4]+' · ':'')+'#'+m.n;
    const toggle=el('button',null,'request-toggle'),caption=el('span');
    toggle.type='button';
    toggle.dataset.request=key;
    toggle.setAttribute('aria-expanded','false');
    const model=r[4]||translate('model'),stamp=fmt(r[0]);
    const transition=m.modelSwitch?m.prevModel+' → '+model:model;
    toggle.setAttribute('aria-label',[transition,stamp,r[5]?ownerName(r[5]):'',translate('details')+' #'+m.n].filter(Boolean).join(' · '));
    caption.append(el('bdi',model,'request-model'),el('bdi',stamp,'request-time'));
    toggle.append(caption);
    time.append(toggle);
    tr.append(time);
    if(showOwner){
      const name=r[5]?ownerName(r[5]):'—',td=el('td',name,'owner');
      td.title=name;tr.append(td);
      caption.append(el('bdi',name,'small-owner'));
    }
    tr.append(el('td',num(r[1]),'request-input'),el('td',num(r[1]-r[2])),
      el('td',pct(r[2],r[1]),'rateCell '+(m.weak?'low':m.rate>=.9?'green':'')));
    if(showFlags){
      const flags=el('td',null,'flags'),labels=rowFlags(m);
      if(labels.length){
        const [label,cls]=labels[0];
        flags.title=labels.map(x=>x[0]).join(' / ');
        flags.append(el('span',label+(labels.length>1?' +'+(labels.length-1):''),cls));
        const small=el('span',null,'small-flag flags');
        small.append(flags.firstChild.cloneNode(true));
        caption.append(small);
      }
      tr.append(flags);
    }
    body.append(tr);
    let facts=null;
    function toggleFacts(){
      if(facts){facts.remove();facts=null}
      else{
        facts=requestFacts(r,m,tr.cells.length);
        tr.after(facts);
      }
      toggle.setAttribute('aria-expanded',String(!!facts));
    }
    toggle.onclick=toggleFacts;
    if(expanded.has(key))toggleFacts();
    if(focused===key)toggle.focus({preventScroll:true});
  }
  if(!rows.length){
    const tr=el('tr'),td=el('td',translate('empty'),'note');
    td.colSpan=$('details').querySelectorAll('th:not([hidden])').length;
    tr.append(td);$('rows').append(tr);
  }
  $('page').parentElement.hidden=max===1;
  text('page',`${state.page+1} / ${max}`);$('prev').disabled=state.page<=0;$('next').disabled=state.page>=max-1;
}

const densityKey='codex-cache-monitor.density';
function setDensity(value){
  const density=value==='compact'?'compact':'comfortable';
  document.documentElement.dataset.density=density;
  for(const b of $('density').children)b.setAttribute('aria-pressed',String(b.dataset.density===density));
}
$('density').onclick=e=>{
  const value=e.target.closest('button[data-density]')?.dataset.density;
  if(!value)return;
  setDensity(value);
  try{localStorage.setItem(densityKey,value)}catch{}
};
try{setDensity(localStorage.getItem(densityKey))}catch{setDensity(null)}

const systemDark=matchMedia('(prefers-color-scheme: dark)');
const theme=$('theme'), themeKey='codex-cache-monitor.theme';
function syncNativeTheme(){
  const root=document.documentElement;
  if(root.classList.contains('desktop')){
    const api=/** @type {any} */(window).pywebview?.api;
    api?.window_command('theme-'+root.dataset.theme);
  }
}
function applyTheme(){
  document.documentElement.dataset.theme=theme.value==='auto'
    ? (systemDark.matches?'dark':'light') : theme.value;
  syncNativeTheme();
  for(const button of $('palettes').children){
    button.setAttribute('aria-pressed',String(button.dataset.themeChoice===theme.value));
  }
  draw();
}
$('palettes').onclick=e=>{
  const tile=e.target.closest('button[data-theme-choice]');
  if(!tile)return;
  theme.value=tile.dataset.themeChoice;
  theme.dispatchEvent(new Event('change'));
};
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
const baseWidth=Number(splitter.getAttribute('aria-valuenow'));
// Zero means adaptive. A saved width in pixels always takes precedence.
const defaultWidth=()=>Math.max(baseWidth,Math.min(354,document.documentElement.clientWidth*.225));
const maxWidth=()=>Math.min(480,Math.floor(document.documentElement.clientWidth*.36));
const direction=()=>document.documentElement.dir==='rtl'?-1:1;
try{
  const width=Number(localStorage.getItem(widthKey));
  if(width>=minWidth&&width<=480)state.preferredWidth=width;
}catch{}
function sizeSidebar(width){
  const limit=Math.max(minWidth,maxWidth());
  const requested=width===0?defaultWidth():width;
  const value=Math.round(Math.min(limit,Math.max(minWidth,requested)));
  document.documentElement.style.setProperty('--sidebar',value+'px');
  splitter.setAttribute('aria-valuemax',limit);
  splitter.setAttribute('aria-valuenow',value);
  return value;
}
function saveWidth(width){
  state.preferredWidth=sizeSidebar(width);
  try{localStorage.setItem(widthKey,String(state.preferredWidth))}catch{}
}
sizeSidebar(state.preferredWidth);
window.addEventListener('resize',()=>sizeSidebar(state.preferredWidth));
splitter.onpointerdown=e=>{
  if(e.button!==0||state.drag)return;
  state.drag={id:e.pointerId,x:e.clientX,width:$('sidebar').offsetWidth};
  splitter.setPointerCapture(e.pointerId);
  splitter.classList.add('dragging');
};
splitter.onpointermove=e=>{
  if(e.pointerId===state.drag?.id)sizeSidebar(state.drag.width+direction()*(e.clientX-state.drag.x));
};
splitter.onpointerup=e=>{
  if(state.drag&&e.pointerId===state.drag.id&&e.clientX!==state.drag.x)
    saveWidth(state.drag.width+direction()*(e.clientX-state.drag.x));
};
splitter.onlostpointercapture=e=>{
  if(e.pointerId!==state.drag?.id)return;
  state.drag=null;
  splitter.classList.remove('dragging');
  sizeSidebar(state.preferredWidth);
};
function resetWidth(){
  state.preferredWidth=0;
  try{localStorage.removeItem(widthKey)}catch{}
  sizeSidebar(state.preferredWidth);
}
splitter.ondblclick=resetWidth;
splitter.onkeydown=e=>{
  const w=$('sidebar').offsetWidth, step=direction()*(e.shiftKey?32:8);
  if(e.key==='Enter'){e.preventDefault();resetWidth();return}
  const keys={ArrowLeft:w-step,ArrowRight:w+step,Home:minWidth,End:maxWidth()};
  if(Object.hasOwn(keys,e.key)){
    e.preventDefault();
    saveWidth(keys[e.key]);
  }
};
async function load(target=state.key,mode=state.scope,period=state.overviewPeriod,drill=null){
  const id=++state.seq;
  $('refresh').setAttribute('aria-busy','true');
  if(!$('welcome').hidden)$('welcome').setAttribute('aria-busy','true');
  try{
    const bounds=historyRange(period);
    const {from,to,edges,until,priorFrom,priorTo}=bounds;
    const path=mode==='overview'?'/api/overview?'+new URLSearchParams({
      from:String(from),to:String(to),edges:edges.join(','),until:String(until),
      priorFrom:String(priorFrom),priorTo:String(priorTo)
    }):
      '/api'+(target?'/'+target:'')+'?scope='+mode;
    const res=await fetch(path,{headers:{'X-Local-Monitor':'1'},cache:'no-store'});
    if(!res.ok)throw Error();
    const d=await res.json();
    if(id!==state.seq)return;
    const languageChanged=syncLanguage(d.systemLanguage);
    const clockRange=['today','week','custom'].includes(String(state.period))&&!state.brush;
    const global=!!d.overview;
    const switching=!!state.data&&global!==!!state.data.overview;
    const enterOverview=global&&(!state.data||switching||state.overviewPeriod!==period);
    const enterDetail=!global&&(switching||state.key!==d.selected||state.data?.scope!==d.scope);
    const changed=syncZone()||languageChanged||!state.data||state.key!==d.selected||state.data.scope!==d.scope||state.overviewPeriod!==period||
      !!drill||JSON.stringify(d.overview)!==JSON.stringify(state.data.overview)||
      JSON.stringify(state.data.sessions)!==JSON.stringify(d.sessions)||state.data.cuts.length!==d.cuts.length||
      state.data.config.threshold!==d.config.threshold||
      (clockRange&&new Date(state.lastUpdate).toDateString()!==new Date().toDateString());
    if(state.key!==d.selected||state.data?.scope!==d.scope)state.brush=null;
    // Keep row identities consistent with the rendered view on unchanged polls.
    if(changed)state.data=d;
    else state.data.errors=d.errors;
    state.key=d.selected||'';
    state.scope=global?'overview':mode==='overview'?'all':mode;
    if(global){
      if(state.overviewPeriod!==period||state.historyBounds?.from!==from){
        state.overviewPage=0;
        state.historyIndex=-1;
      }
      state.historyBounds=bounds;
      state.overviewPeriod=period;
    }else{
      state.lastSession=state.key;
      state.lastScope=state.scope;
      if(drill){
        state.period='custom';
        state.customRange={from:drill.from,to:drill.to-1};
        $('customRange').hidden=true;
      }
    }
    if(changed){
      if(state.key)history.replaceState(null,'','#'+(global?'overview':state.key));
      if(!global&&state.period===-1&&!d.cuts.length)state.period=50;
      groupSessions();sessions();render();
      if(enterDetail){
        closeRangeTools();
        reveal($('detail'));
        animateMix($('sessionMix'));
      }
      if(switching&&global)reveal($('overview'));
      if(enterOverview){
        animateHistory();
        animateMix($('mix'));
      }
      if(switching){
        resetSidebar();
        const origin=global&&state.lastSession?Array.from($('overviewRows').children)
          .find(row=>row.dataset.session===state.lastSession):null;
        const heading=global?$('overview').querySelector('h1'):$('title');
        heading.tabIndex=-1;
        if(origin){
          origin.focus({preventScroll:true});
          origin.scrollIntoView?.({block:'center'});
        }else{
          heading.focus({preventScroll:true});
          document.documentElement.scrollTop=0;
        }
      }
    }
    else if(global&&d.overview.series)refreshHistoryTime();
    else if(!global&&clockRange&&state.view.length)renderTrend(state.data.rows,new Date());
    state.lastUpdate=Date.now();showState();
  }catch(error){
    if(id!==state.seq)return;
    console.error(error);
    state.lastUpdate=null;showState();
  }finally{
    if(id===state.seq)$('refresh').removeAttribute('aria-busy');
  }
}
$('retry').onclick=()=>load();
function exportCsv(){
  if(!diagnostics)return;
  const {metrics}=diagnostics;
  const rows=detailRows();
  const head=[translate('time').replace('↓','').trim(),translate('agent'),translate('input'),translate('deltaCol'),translate('cache'),translate('miss'),translate('output'),translate('rate'),translate('flag'),'model'];
  const lines=[head];
  for(const r of rows){
    const m=metrics.get(r);
    lines.push([fmt(r[0]),r[5]?ownerName(r[5]):'',r[1],m.delta===null?'':m.delta,r[2],r[1]-r[2],r[3],(100*r[2]/r[1]).toFixed(1)+'%',rowFlags(m).map(x=>x[0]).join(' / '),r[4]||'']);
  }
  const csv='\ufeff'+lines.map(line=>line.map(csvCell).join(',')).join('\r\n')+'\r\n';
  const blob=new Blob([csv],{type:'text/csv;charset=utf-8'});
  const a=el('a');a.href=URL.createObjectURL(blob);
  a.download='codex-cache-'+(state.key?state.key.slice(0,8)+'-':'')+new Date().toISOString().slice(0,19).replaceAll(':','').replaceAll('-','')+'.csv';
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
$('search').oninput=()=>{state.searchExpanded.clear();sessions()};$('sort').onchange=sessions;$('refresh').onclick=()=>load();
function closeRangeTools(){
  if($('rangeOptions').contains(document.activeElement))$('rangeTools').focus({preventScroll:true});
  $('rangeTools').setAttribute('aria-expanded','false');
  $('rangeOptions').hidden=true;
  $('customRange').hidden=true;
}
$('rangeTools').onclick=()=>{
  if(!$('rangeOptions').hidden)return closeRangeTools();
  $('rangeOptions').hidden=false;
  $('rangeTools').setAttribute('aria-expanded','true');
};
$('rangeTools').onkeydown=$('rangeOptions').onkeydown=e=>{
  if(e.key==='Escape'&&!$('rangeOptions').hidden){e.preventDefault();closeRangeTools()}
};
$('period').onclick=e=>{
  const button=e.target.closest('button[data-n]');
  if(!button||button.disabled)return;
  const raw=button.dataset.n;
  if(raw==='custom'){
    $('customRange').hidden=!$('customRange').hidden;
    if(!$('customRange').hidden){
      if(state.customRange){
        $('rangeFrom').value=state.customRange.from>0?localDate(state.customRange.from):'';
        $('rangeTo').value=Number.isFinite(state.customRange.to)?localDate(state.customRange.to):'';
      }
      $('rangeFrom').focus();
    }
    return;
  }
  state.brush=null;
  state.period=/^-?\d+$/.test(raw)?Number(raw):raw;
  state.page=0;
  closeRangeTools();
  render();
};
$('applyRange').onclick=()=>{
  let f=$('rangeFrom').value,t=$('rangeTo').value;
  if(!f&&!t)return;
  if(f&&t&&f>t)[f,t]=[t,f];
  const from=f?new Date(f+'T00:00:00').getTime():0;
  const to=t?new Date(t+'T23:59:59.999').getTime():Infinity;
  state.brush=null;state.customRange={from,to};state.period='custom';state.page=0;
  closeRangeTools();
  render();
};
$('filterChip').onclick=()=>filterRows('showAll');$('rowSearch').oninput=()=>{state.rowQuery=$('rowSearch').value;state.page=0;table()};$('rateBand').onchange=()=>{state.rateBand=$('rateBand').value;state.page=0;table()};$('rowSort').onchange=()=>{state.page=0;table()};$('prev').onclick=()=>{state.page--;table()};$('next').onclick=()=>{state.page++;table()};
$('exportCsv').onclick=exportCsv;
$('chartView').onclick=e=>{
  const b=e.target.closest('button[data-view]');
  if(!b||b.dataset.view===state.chartView)return;
  cancelBrush();
  state.chartView=b.dataset.view;
  state.hover=-1;tip.hidden=true;
  updateChartUI();syncChartCursor();draw();
  reveal(plot);
};
$('helpButton').onclick=()=>$('helpDialog').showModal();
$('closeHelp').onclick=()=>$('helpDialog').close();
const narrowSidebar=matchMedia('(max-width:920px)');
const collapseKey='codex-cache-monitor.sidebarCollapsed';
let desktopCollapsed=false;
try{desktopCollapsed=localStorage.getItem(collapseKey)==='1'}catch{}
function setSidebarCollapsed(collapsed){
  $('sidebar').classList.toggle('collapsed',collapsed);
  $('sideToggle').setAttribute('aria-expanded',String(!collapsed));
}
$('sideToggle').onclick=()=>{
  const collapsed=!$('sidebar').classList.contains('collapsed');
  setSidebarCollapsed(collapsed);
  if(!narrowSidebar.matches){
    desktopCollapsed=collapsed;
    try{localStorage.setItem(collapseKey,collapsed?'1':'0')}catch{}
  }
};
function resetSidebar(){
  setSidebarCollapsed(narrowSidebar.matches||desktopCollapsed);
}
resetSidebar();
narrowSidebar.onchange=resetSidebar;
$('pause').onclick=()=>{
  state.paused=!state.paused;
  try{localStorage.setItem(pauseKey,state.paused?'1':'0')}catch{}
  updatePause();showState();
  if(!state.paused)load();
};
setInterval(()=>{if(!document.hidden&&!state.paused)load()},10000);document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!state.paused)load()});load();
