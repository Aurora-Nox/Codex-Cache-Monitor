'use strict';
/** @param {string} s @returns {any} */
const $=s=>document.getElementById(s);
/** @param {any} n @returns {string} */
const num=n=>n.toLocaleString('en-US');
/** @param {any} n @returns {string} */
const short=n=>n>=1e6?(n/1e6).toFixed(2)+'M':n>=1e3?(n/1e3).toFixed(1)+'K':num(n);
/** @param {any} c @param {any} i @returns {string} */
const pct=(c,i)=>i?(100*c/i).toFixed(1)+'%':'—';
/** @param {any} c @param {any} i @returns {string} */
const pct2=(c,i)=>i?(100*c/i).toFixed(2)+'%':'—';
/** @param {string} name @param {any} [text] @param {string} [cls] @returns {any} */
const el=(name,text,cls)=>{let e=document.createElement(name);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e};
/** @param {string} id @param {any} v */
const text=(id,v)=>{$(id).textContent=v};

const stats=a=>{let i=0,c=0,o=0,low=0;for(let r of a){i+=r[1];c+=r[2];o+=r[3];if(r[2]/r[1]<.05)low++}return {i,c,o,low,n:a.length,u:i-c}};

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
    const modelSwitch=!!(prev?.[4]&&r[4]&&prev[4]!==r[4]);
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
// Local calendar boundaries avoid 24-hour assumptions across clock changes.
function overviewBounds(period,now=new Date()){
  const y=now.getFullYear(),m=now.getMonth(),d=now.getDate();
  const offset={today:0,yesterday:1,week:6,month:29}[period];
  return {from:new Date(y,m,d-offset).getTime(),to:new Date(y,m,d+(period==='yesterday'?0:1)).getTime()};
}
// Keep elapsed hours distinct on clock-change days. Multi-day buckets use local midnights.
function historyRange(period,now=new Date()){
  const {from,to}=overviewBounds(period,now);
  const days=period==='month'?30:period==='week'?7:1;
  const hourly=days===1;
  const edges=[from];
  while(edges.at(-1)<to){
    const d=new Date(edges.at(-1));
    const next=hourly?d.getTime()+3600000:new Date(d.getFullYear(),d.getMonth(),d.getDate()+1).getTime();
    edges.push(Math.min(next,to));
  }
  const back=t=>{
    const d=new Date(t);
    return d.setDate(d.getDate()-days);
  };
  const priorFrom=back(from),until=Math.min(to,now.getTime()+1);
  const priorTo=until===to?from:Math.min(from,back(until-1)+1);
  return {from,to,edges,until,priorFrom,priorTo,hourly};
}
function historyValue(row,metric){
  const [n,input,cached,output]=row;
  if(!n)return null;
  if(metric==='hit')return input?100*cached/input:null;
  if(metric==='miss')return input-cached;
  return metric==='output'?output:input;
}
function overviewTotals(items){
  let n=0,i=0,c=0,o=0;
  for(const s of items){n+=s.count;i+=s.inp;c+=s.cache;o+=s.out}
  return {n,i,c,o,u:i-c};
}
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
// Request ranges compare consecutive, disjoint groups. Date ranges use the
// same local wall-clock cutoff in the previous calendar block, including DST.
function previousRows(rows,view,period,custom,now=new Date()){
  if(!view.length||period===0)return [];
  if(typeof period==='number'||period==='brush'){
    const start=rows.indexOf(view[0]),n=view.length;
    if((period>0&&n!==period)||start<n)return [];
    return rows.slice(start-n,start);
  }
  const [from,to]=timeRange(period,custom,now);
  const end=Math.min(to,now.getTime());
  if(!from||end<from)return [];
  const day=t=>{
    const d=new Date(t);
    return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000;
  };
  const days=day(end)-day(from)+1;
  const earlier=t=>{
    const d=new Date(t);
    return d.setDate(d.getDate()-days);
  };
  const left=earlier(from),right=earlier(end);
  return rows.filter(r=>r[0]>=left&&r[0]<=right&&r[0]<from);
}
function changes(current,prior){
  if(!current.i||!prior.i)return null;
  const pp=(current.c/current.i-prior.c/prior.i)*100;
  return {pp,miss:current.u-prior.u,input:current.i-prior.i,cache:current.c-prior.c};
}
function impactStats(view,metrics){
  let peak=null,count=0,miss=0;
  for(const r of view){
    const m=metrics.get(r);
    if(!m.weak&&!m.fall)continue;
    count++;
    miss+=r[1]-r[2];
    if(!peak||r[1]-r[2]>=peak[1]-peak[2])peak=r;
  }
  return {peak,count,miss};
}
// The first post-cut hit at the weighted pre-cut rate is an observation,
// not a guarantee of sustained recovery. Stop at model and cut boundaries.
function firstReturn(before,after,previousCut){
  const model=before.at(-1)?.[4];
  if(!model||!after.length)return null;
  const pre=[];
  for(let i=before.length-1;i>=0&&pre.length<10;i--){
    const r=before[i];
    if(r[0]<=previousCut||r[4]!==model)break;
    pre.push(r);
  }
  const base=stats(pre);
  if(!base.c)return null;
  let observed=0,at=0;
  for(const r of after){
    if(r[4]!==model||observed===10)break;
    observed++;
    if(!at&&r[2]/r[1]>=base.c/base.i)at=observed;
  }
  return observed?{base,at,observed}:null;
}
// Anchor both ends to the original data, even as new requests arrive.
function brushRows(rows,brush){
  const indexFor=anchor=>{
    let seen=0;
    return rows.findIndex(r=>r[0]===anchor.time&&r[5]===anchor.agent&&++seen===anchor.ordinal);
  };
  const start=indexFor(brush.from),end=indexFor(brush.to);
  return start<0||end<start?[]:rows.slice(start,end+1);
}
function brushAnchor(rows,r){
  let ordinal=0;
  for(const item of rows){
    if(item[0]===r[0]&&item[5]===r[5])ordinal++;
    if(item===r)break;
  }
  return {time:r[0],agent:r[5],ordinal};
}
let diagnostics;
const dollars=n=>n===null?'—':n>0&&n<.0001?'< $0.0001':'$'+n.toFixed(4);
function signalLabel(id){
  if(id==='modelSwitch')return translate('causeModel');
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
  if(m.modelSwitch)out.push([translate('causeModel'),'cause']);
  if(m.zero||m.weak)out.push([m.zero?'0%':'< 50%','low']);
  if(m.fall)out.push(['↓ '+(-m.change*100).toFixed(1)+' '+translate('points'),'low']);
  if(m.shrink)out.push([translate('input')+' ↓','low']);
  if((m.weak||m.fall)&&m.reasons.length)for(const id of m.reasons)if(id!=='model')out.push([causeLabel(id),'cause']);
  return out;
}
function matchDetailRow(r,m,q,band,agent){
  if(band==='low'&&!(m.rate<.5))return false;
  if(band==='mid'&&!(m.rate>=.5&&m.rate<.9))return false;
  if(band==='high'&&!(m.rate>=.9))return false;
  if(!q)return true;
  const hay=((r[4]||'')+' '+(agent||'')+' '+rowFlags(m).map(x=>x[0]).join(' ')).toLowerCase();
  return q.split(/\s+/).filter(Boolean).every(t=>hay.includes(t));
}
function diagnosticTitle(m){
  const labels=[];
  if(m.compact)labels.push(translate('compaction'));
  if(m.zero||m.weak)labels.push(signalLabel(m.zero?'zero':'weak'));
  if(m.fall)labels.push(translate('rate')+' ↓ '+(-100*m.change).toFixed(1)+' '+translate('points'));
  if(m.shrink)labels.push(translate('input')+' ↓ '+num(-m.delta));
  return labels.join(' · ');
}
