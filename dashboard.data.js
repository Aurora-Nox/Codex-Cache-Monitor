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
