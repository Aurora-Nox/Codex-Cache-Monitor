const plot=$('plot'),tip=$('tip');
function chartWindow(){const lastRow=state.view.at(-1);const s=state.byId.get(lastRow?.[5]||state.key);return s?.window||0}
function updateChartUI(){
  const tokens=state.chartView==='tokens';
  text('chartHeading',translate(tokens?'chartTokens':'chart'));
  plot.setAttribute('aria-label',translate(tokens?'chartTokens':'chartAlt')+' · '+translate('details'));
  $('legendRate').hidden=tokens;
  $('legendTokens').hidden=!tokens;
  selectSegment($('chartView'),$('chartView').querySelector('[data-view="'+state.chartView+'"]'));
  const thr=state.data?.config?.threshold,win=state.data?chartWindow():0;
  text('legendThreshold',translate('threshold')+' '+(thr?num(thr):translate('unset')));
  text('legendWindow',translate('window')+' '+(win?num(win):'—'));
}
// Both the visual card and the slider description use the same request facts.
function requestTip(r){
  const m=diagnostics.metrics.get(r),notes=[];
  if(state.chartView==='tokens'&&state.data.config.threshold)
    notes.push(translate('shareThreshold',(100*r[1]/state.data.config.threshold).toFixed(0)+'%'));
  const dt=diagnosticTitle(m);
  if(dt)notes.push(dt);
  if((m.weak||m.fall)&&m.reasons.length)notes.push(causeLine(r,m));
  else if(m.modelSwitch)notes.push(translate('causeModel')+' · '+m.prevModel+' → '+r[4]);
  return {
    owner:r[5]?ownerName(r[5]):'',time:fmt(r[0]),rate:pct2(r[2],r[1]),low:m.weak||m.fall,
    values:[[translate('input'),num(r[1])],[translate('cache'),num(r[2])],[translate('miss'),num(r[1]-r[2])]],
    notes,action:'↵ '+translate('details')
  };
}
function tipText(r){
  const {owner,time,rate,values,notes,action}=requestTip(r);
  return [owner,time+'   ·   '+rate,...values.map(pair=>pair.join(' ')),...notes,action].filter(Boolean).join('\n');
}
function renderRequestTip(r){
  const {owner,time,rate,low,values,notes,action}=requestTip(r);
  const head=el('div',null,'tip-head'),stats=el('div',null,'tip-values');
  const percent=el('strong',rate,low?'low':'');
  percent.dir='ltr';
  head.append(el('bdi',time),percent);
  for(const [name,value] of values){
    const item=el('span',name);
    item.append(el('bdi',value));
    stats.append(item);
  }
  tip.replaceChildren(head);
  if(owner)tip.append(el('bdi',owner));
  tip.append(stats);
  for(const note of notes)tip.append(el('div',note,'tip-note'));
  tip.append(el('div',action,'tip-action'));
  tip.hidden=false;
}
// Each pixel group represents a contiguous bucket of requests. Token lines
// show the bucket mean; the hit rate is weighted by its input token count.
function drawSparks(view){
  const n=Math.min(32,view.length);
  const buckets=[];
  for(let i=0;i<n;i++){
    const a=stats(view.slice(Math.floor(i*view.length/n),Math.floor((i+1)*view.length/n)));
    buckets.push([a.i?a.c/a.i:0,a.u/a.n,a.i/a.n,a.c/a.n]);
  }
  document.querySelectorAll('.spark').forEach((svg,index)=>{
    svg.toggleAttribute('hidden',n<2);
    if(n<2)return;
    const values=buckets.map(b=>b[index]);
    const max=index===0?1:Math.max(...values,1);
    const points=values.map((v,i)=>(1+62*i/(n-1)).toFixed(2)+','+(20-v/max*18).toFixed(2));
    svg.querySelector('path').setAttribute('d','M'+points.join(' L'));
  });
}
// Rebuild the static layer on data, theme, mode and viewport changes only.
const chartBase=document.createElement('canvas');
let chartGeometry;
function draw(){
  chartGeometry=null;
  const w=plot.clientWidth,h=plot.clientHeight;
  if(!w||!h)return;
  const d=devicePixelRatio||1;
  chartBase.width=plot.width=w*d;
  chartBase.height=plot.height=h*d;
  const c=chartBase.getContext('2d');c.scale(d,d);
  const style=getComputedStyle(document.body),color=k=>style.getPropertyValue('--'+k).trim();
  const N=state.view.length,tokens=state.chartView==='tokens';
  const thr=state.data?.config?.threshold||0,win=chartWindow();
  const maxInput=tokens?state.view.reduce((v,r)=>Math.max(v,r[1]),0):0;
  const top=tokens?((Math.max(maxInput,thr,win)*1.06)||1):1;
  const x=j=>N==1?w/2:42+(w-54)*j/(N-1);
  const yv=v=>tokens?12+(h-43)*(1-v/top):12+(h-43)*(1-v);
  const Y=j=>tokens?yv(state.view[j][1]):yv(state.view[j][2]/state.view[j][1]);
  if(!N)return;
  c.font=w>650?'13px "Segoe UI", sans-serif':'12px "Segoe UI", sans-serif';c.fillStyle=color('mut');
  for(const f of [0,.25,.5,.75,1]){
    const v=tokens?top*f:f;
    c.setLineDash(f?[3,5]:[]);c.strokeStyle=color('line');c.beginPath();c.moveTo(42,yv(v));c.lineTo(w-12,yv(v));c.stroke();
    c.fillText(tokens?short(Math.round(v)):(v*100)+'%',2,yv(v)+4,37);
  }
  c.setLineDash([]);
  const sameDay=fmt(state.view[0][0],false).slice(0,5)===fmt(state.view[N-1][0],false).slice(0,5)&&state.view[N-1][0]-state.view[0][0]<86400000;
  const labels=Math.min(w>650?5:w>450?3:2,N);
  for(let j=0;j<labels;j++){
    const i=Math.round((N-1)*j/Math.max(labels-1,1));
    c.textAlign=N===1?'center':!j?'left':j===labels-1?'right':'center';
    const stamp=fmt(state.view[i][0],false);
    c.fillText(sameDay?stamp.slice(6):stamp,x(i),h-7);
  }
  let next=0;
  for(const t of [...state.data.cuts].sort((a,b)=>a-b)){
    while(next<N&&state.view[next][0]<=t)next++;
    if(next===N)break;
    if(next===0)continue;
    const i=next;
    c.beginPath();c.strokeStyle=color('green');c.setLineDash([4,4]);
    const x0=(x(i-1)+x(i))/2;c.moveTo(x0,8);c.lineTo(x0,yv(0));c.stroke();c.setLineDash([]);
  }
  const grad=c.createLinearGradient(0,0,0,h);
  grad.addColorStop(0,color('blue')+(tokens?'34':'48'));
  grad.addColorStop(.7,color('blue')+'0e');grad.addColorStop(1,color('blue')+'00');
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
    const m=diagnostics.metrics.get(state.view[j]),bad=m.weak||m.fall;
    if(!bad&&N>12&&j!==N-1)continue;
    const paint=color(bad?'low':'blue'),size=N>200?1.6:3.8;
    if(j===N-1&&N<200){
      c.beginPath();c.fillStyle=paint+'33';c.arc(x(j),Y(j),size+4.5,0,7);c.fill();
    }
    c.beginPath();c.fillStyle=paint;
    c.arc(x(j),Y(j),size,0,7);c.fill();
    if(N<=200){c.lineWidth=1.4;c.strokeStyle=color('panel');c.stroke()}
  }
  // A diamond is a model transition for this agent, not a low-hit signal.
  for(let j=0;j<N;j++){
    if(!diagnostics.metrics.get(state.view[j]).modelSwitch)continue;
    const px=x(j),py=7;
    c.strokeStyle=color('switch');c.lineWidth=1;c.setLineDash([2,4]);
    c.beginPath();c.moveTo(px,py);c.lineTo(px,yv(0));c.stroke();c.setLineDash([]);
    c.fillStyle=color('switch');c.beginPath();c.moveTo(px,py-5);c.lineTo(px+5,py);
    c.lineTo(px,py+5);c.lineTo(px-5,py);c.closePath();c.fill();
  }
  chartGeometry={w,d,x,Y,yv,color};
  drawCursor();
}
function drawCursor(){
  if(!chartGeometry)return;
  const {w,d,x,Y,yv,color}=chartGeometry,N=state.view.length;
  const c=plot.getContext('2d');
  c.clearRect(0,0,plot.width,plot.height);
  c.drawImage(chartBase,0,0);
  c.save();
  c.scale(d,d);
  const drag=state.brushing;
  if(drag&&drag.start!==drag.end){
    const left=x(Math.min(drag.start,drag.end)),right=x(Math.max(drag.start,drag.end));
    c.fillStyle=color('blue')+'28';c.fillRect(left,8,right-left,yv(0)-8);
    c.strokeStyle=color('blue');c.lineWidth=1.5;
    for(const edge of [left,right]){
      c.beginPath();c.moveTo(edge,8);c.lineTo(edge,yv(0));c.stroke();
    }
  }else if(state.hover>=0&&state.hover<N){
    const r=state.view[state.hover];
    c.lineWidth=1;c.strokeStyle=color('mut');c.setLineDash([3,4]);c.beginPath();
    c.moveTo(x(state.hover),8);c.lineTo(x(state.hover),yv(0));
    c.moveTo(42,Y(state.hover));c.lineTo(w-12,Y(state.hover));c.stroke();c.setLineDash([]);
    const m=diagnostics.metrics.get(r),paint=color(m.weak||m.fall?'low':'blue');
    for(const size of [9.5,5]){
      c.beginPath();c.fillStyle=size===5?paint:paint+'33';
      c.arc(x(state.hover),Y(state.hover),size,0,7);c.fill();
    }
    if(N<=200){c.lineWidth=1.4;c.strokeStyle=color('panel');c.stroke()}
    renderRequestTip(r);
    // Keep the selected point and the controls below the chart unobstructed.
    tip.classList.remove('below-plot');
    const width=tip.offsetWidth,px=x(state.hover);
    const below=w<600||width+12>Math.max(px,w-px)||tip.offsetHeight+8>plot.clientHeight;
    tip.classList.toggle('below-plot',below);
    tip.style.left=below?'':(px>w/2?px-width-12:px+12)+'px';
  }
  c.restore();
}
function pointAt(x){
  const n=state.view.length,w=plot.clientWidth;
  if(!n||w<=54||x<36||x>w-6)return -1;
  return Math.max(0,Math.min(n-1,Math.round((x-42)/(w-54)*(n-1))));
}
function highlightPoint(i){
  state.hover=i;
  tip.hidden=i<0;
  syncChartCursor();
  drawCursor();
}
function syncChartCursor(){
  const n=state.view.length,i=state.hover<0?n-1:state.hover;
  $('locate').disabled=!n;
  $('brushHint').hidden=n<2;
  plot.tabIndex=n?0:-1;
  plot.setAttribute('aria-disabled',String(!n));
  plot.setAttribute('aria-valuemin','1');
  plot.setAttribute('aria-valuemax',String(n||1));
  plot.setAttribute('aria-valuenow',String(n?i+1:1));
  plot.setAttribute('aria-valuetext',n?tipText(state.view[i]):translate('empty'));
}
function applyBrush(a,b){
  const from=state.view[Math.min(a,b)],to=state.view[Math.max(a,b)];
  if(!from||!to||from===to)return;
  state.brush={from:brushAnchor(state.data.rows,from),to:brushAnchor(state.data.rows,to)};
  state.page=0;
  render();
}
function showBrush(){
  const {start,end}=state.brushing;
  const a=stats(state.view.slice(Math.min(start,end),Math.max(start,end)+1));
  text('liveRange',translate('records',num(a.n))+' · '+pct(a.c,a.i)+' · '+translate('miss')+' '+num(a.u));
  tip.hidden=true;
  drawCursor();
}
function cancelBrush(){
  const drag=state.brushing;
  state.brushing=null;
  if(drag?.id!=null&&plot.hasPointerCapture?.(drag.id))plot.releasePointerCapture(drag.id);
  text('liveRange','');
}
plot.onpointerdown=e=>{
  if(e.button!==0||e.isPrimary===false)return;
  state.skipClick=false;
  cancelBrush();
  const i=pointAt(e.offsetX);
  if(i<0||state.view.length<2)return;
  state.brushing={id:e.pointerId,start:i,end:i,x:e.offsetX};
  plot.setPointerCapture?.(e.pointerId);
};
function dragIndex(x){
  return pointAt(Math.max(42,Math.min(plot.clientWidth-12,x)));
}
plot.onpointerup=e=>{
  const drag=state.brushing;
  if(!drag||e.pointerId!==drag.id)return;
  const end=dragIndex(e.offsetX);
  cancelBrush();
  if(Math.abs(e.offsetX-drag.x)>=5&&end>=0&&end!==drag.start){
    state.skipClick=true;
    applyBrush(drag.start,end);
  }else drawCursor();
};
plot.onpointercancel=plot.onlostpointercapture=e=>{
  if(state.brushing&&state.brushing.id===e.pointerId){cancelBrush();draw()}
};
plot.onpointermove=e=>{
  const drag=state.brushing;
  if(drag&&drag.id===e.pointerId){
    const end=dragIndex(e.offsetX);
    if(end>=0&&end!==drag.end){drag.end=end;showBrush()}
    return;
  }
  if(drag)return;
  const i=pointAt(e.offsetX);
  if(i!==state.hover)highlightPoint(i);
};
plot.onpointerleave=()=>{if(document.activeElement!==plot)highlightPoint(-1)};
plot.onfocus=()=>{if(state.hover<0&&state.view.length)highlightPoint(state.view.length-1)};
plot.onblur=()=>{cancelBrush();highlightPoint(-1)};
plot.onclick=e=>{
  if(state.skipClick){state.skipClick=false;return}
  const i=pointAt(e.offsetX);
  if(i<0)return;
  highlightPoint(i);
  locateRequest(state.view[i]);
};
plot.onkeydown=e=>{
  const end=state.view.length-1;
  if(end<0)return;
  const i=state.hover<0?end:state.hover;
  if(e.shiftKey&&['ArrowLeft','ArrowRight'].includes(e.key)){
    if(!state.brushing)state.brushing={id:null,start:i,end:i};
    const drag=state.brushing;
    drag.end=Math.max(0,Math.min(end,drag.end+(e.key==='ArrowLeft'?-1:1)));
    showBrush();e.preventDefault();return;
  }
  if(state.brushing){
    const {start,end:to,id}=state.brushing;
    cancelBrush();
    if(e.key==='Enter'&&start!==to){applyBrush(start,to);e.preventDefault();return}
    if(e.key==='Escape'){state.skipClick=id!=null;drawCursor();e.preventDefault();return}
    drawCursor();
  }
  switch(e.key){
    case 'Home':highlightPoint(0);break;
    case 'End':highlightPoint(end);break;
    case 'ArrowLeft':case 'ArrowDown':highlightPoint(Math.max(0,i-1));break;
    case 'ArrowRight':case 'ArrowUp':highlightPoint(Math.min(end,i+1));break;
    case 'Enter':case ' ':locateRequest(state.view[i]);break;
    case 'Escape':plot.blur();break;
    default:return;
  }
  e.preventDefault();
};
$('locate').onclick=()=>locateRequest(state.view.at(-1));
new ResizeObserver(draw).observe(plot);

// Global history. Positions follow the browser's local calendar, including clock changes.
const historyPlot=$('historyPlot'),historyGraph=$('historyGraph');
const historyLabels={input:'input',miss:'miss',output:'output',hit:'rate'};
const localClock=t=>new Date(t).toTimeString().slice(0,5);
const localDay=t=>new Date(t).toLocaleDateString('sv-SE');
function historyStamp(i){
  const {edges,hourly}=state.historyBounds;
  if(!hourly)return localDay(edges[i]);
  const time=localClock(edges[i]);
  const repeated=edges.slice(0,-1).filter(t=>localClock(t)===time).length>1;
  return time+(repeated?' '+new Date(edges[i]).toTimeString().split(' ')[1]:'');
}
function refreshHistoryTime(){
  const {priorFrom,priorTo,until,to}=state.historyBounds;
  const suffix=until===to?'':' · '+localClock(priorTo-1);
  text('previousDates',dateSpan(priorFrom,priorTo-1)+suffix);
}
// Shared controls stay in place as the user switches between the two panels.
const insightToggles=[$('mixToggle'),$('previousToggle')];
function showInsight(selected){
  for(const button of insightToggles){
    const open=button===selected;
    button.setAttribute('aria-expanded',String(open));
    $(button.getAttribute('aria-controls')).hidden=!open;
  }
}
for(const button of insightToggles){
  button.onclick=()=>showInsight(button.getAttribute('aria-expanded')==='true'?null:button);
}
function renderHistory(totals){
  const {series,previous}=state.data.overview;
  const available=!!(totals.n&&series?.length);
  const compare=available&&previous?.[0]>0;
  $('historyPanel').hidden=!available;
  $('previousToggle').hidden=!compare;
  if(!available||(!compare&&!$('historyPrevious').hidden))showInsight(null);
  if(!available)return;
  if(compare){
    text('previousCount',num(previous[0]));
    const current=[totals.n,totals.i,totals.c,totals.o];
    for(const [key,id] of Object.entries({input:'Input',miss:'Miss',output:'Output',hit:'Hit'})){
      const before=historyValue(previous,key);
      const now=historyValue(current,key);
      const item=$('change'+id);
      text('prior'+id,before==null?'—':key==='hit'?before.toFixed(1)+'%':num(before));
      if(before==null||now==null){
        item.className='';
        item.textContent='—';
        continue;
      }
      const raw=now-before;
      const d=key==='hit'?Number(raw.toFixed(1)):raw;
      const amount=key==='hit'?Math.abs(d).toFixed(1)+' '+translate('points'):num(Math.abs(d));
      const effect=key==='hit'?d:key==='miss'?-d:0;
      item.className=effect>0?'green':effect<0?'low':'';
      item.textContent=(d>0?'↑ ':d<0?'↓ ':'= ')+amount;
    }
    refreshHistoryTime();
  }
  updateHistoryMode();
}
function updateHistoryMode(){
  const metric=state.historyMetric;
  $('historyPanel').dataset.metric=metric;
  selectSegment($('historyMode'),$('historyMode').querySelector('[data-metric="'+metric+'"]'));
  historyPlot.setAttribute('aria-label',translate('usageTrends')+' · '+translate(historyLabels[metric]));
  drawHistory();
}
function historyFocus(i){
  const {series}=state.data.overview;
  const idx=Math.max(0,Math.min(i,series.length-1));
  state.historyIndex=idx;
  const row=series[idx],readout=$('historyReadout');
  const stamp=historyStamp(idx);
  readout.replaceChildren(el('bdi',stamp));
  historyPlot.setAttribute('aria-valuenow',String(idx+1));
  historyPlot.setAttribute('aria-valuemax',String(series.length));
  const labels=[stamp];
  if(!row[0]){
    readout.append(el('span',translate('empty')));
    labels.push(translate('empty'));
  }else{
    for(const [key,v] of Object.entries({requests:num(row[0]),input:num(row[1]),miss:num(row[1]-row[2]),output:num(row[3]),hit:pct(row[2],row[1])})){
      const label=translate(historyLabels[key]||key);
      const field=el('span',label+' ',key===state.historyMetric?'selected':'');
      field.append(el('bdi',v));
      readout.append(field);
      labels.push(label+' '+v);
    }
  }
  historyPlot.setAttribute('aria-valuetext',labels.join(' · '));
  const cursor=$('historyCursor');
  if(cursor)cursor.setAttribute('x',String(54+idx*Number(cursor.getAttribute('width'))));
  for(const mark of historyGraph.querySelectorAll('[data-index]')){
    const selected=Number(mark.dataset.index)===idx;
    mark.classList.toggle('picked',selected);
    if(mark.tagName==='circle')mark.setAttribute('r',selected?'5':'3');
  }
}
function drawHistory(){
  if($('overview').hidden||$('historyPanel').hidden)return;
  const {series}=state.data.overview,metric=state.historyMetric;
  const points=series.map(r=>historyValue(r,metric));
  const rate=metric==='hit',n=points.length;
  const width=historyGraph.clientWidth,height=historyGraph.clientHeight;
  historyGraph.replaceChildren();
  if(width>80&&height){
    const w=width-68,step=w/n,bottom=height-29,top=10;
    const maximum=Math.max(1,...points.filter(v=>v!==null));
    const unit=Math.max(1,Math.pow(10,Math.floor(Math.log10(maximum/4))));
    const max=rate?100:Math.max(4,4*unit*Math.ceil(maximum/(4*unit)));
    const x=i=>54+(i+.5)*step,y=v=>bottom-(bottom-top)*v/max;
    function paint(tag,attrs,label=''){
      const node=document.createElementNS('http://www.w3.org/2000/svg',tag);
      for(const [key,value] of Object.entries(attrs))node.setAttribute(key,String(value));
      if(label)node.textContent=label;
      historyGraph.append(node);
    }
    for(let j=0;j<=4;j++){
      const v=max*j/4;
      paint('line',{x1:54,x2:54+w,y1:y(v),y2:y(v),class:'gridline'});
      paint('text',{x:47,y:y(v)+4,'text-anchor':'end'},rate?v+'%':compactNumber.format(v));
    }
    // Whole buckets keep tick intervals regular, including short and long DST days.
    const capacity=Math.max(2,Math.floor(w/64));
    const stride=[1,2,3,4,6,8,12,24].find(k=>Math.ceil(n/k)<=capacity) || Math.ceil(n/capacity);
    for(let i=0;i<n;i+=stride){
      const label=historyStamp(i);
      paint('text',{x:Math.max(61,Math.min(width-20,x(i))),y:height-5,'text-anchor':'middle'},
        state.historyBounds.hourly?label.slice(0,5):label.slice(5));
    }
    paint('rect',{id:'historyCursor',width:step,y:top,height:bottom-top,rx:4});
    if(rate){
      let path='',connected=false;
      points.forEach((v,i)=>{
        if(v!==null)path+=(connected?'L':'M')+x(i)+' '+y(v)+' ';
        connected=v!==null;
      });
      paint('path',{d:path,fill:'none',stroke:'var(--series)','stroke-width':2.4,'stroke-linejoin':'round'});
    }
    points.forEach((v,i)=>{
      if(v===null)return;
      if(rate)paint('circle',{class:'hist-dot','data-index':i,cx:x(i),cy:y(v),r:3});
      else{
        const bar=Math.min(54,step*.67),h=Math.max(1,bottom-y(v));
        paint('rect',{class:'hist-bar','data-index':i,x:x(i)-bar/2,y:bottom-h,width:bar,height:h,rx:Math.min(4,bar/4)});
      }
    });
  }
  let index=state.historyIndex;
  if(index<0){
    index=n-1;
    while(index>0&&!series[index][0])index--;
  }
  historyFocus(index);
}
// Animate the persistent SVG so a ResizeObserver redraw cannot restart the bars.
function animateHistory(){
  if($('historyPanel').hidden)return;
  if(state.historyMetric==='hit')reveal(historyGraph);
  else motion(historyGraph,[{'--rise':'.82'},{'--rise':'1'}],240);
}
$('historyMode').onclick=e=>{
  const metric=e.target.closest('button[data-metric]')?.dataset.metric;
  if(metric&&metric!==state.historyMetric){
    state.historyMetric=metric;
    updateHistoryMode();
    animateHistory();
  }
};
function pointHistory(e){
  const rect=historyGraph.getBoundingClientRect();
  if(rect.width<=68)return;
  const i=Math.floor((e.clientX-rect.left-54)*state.data.overview.series.length/(rect.width-68));
  if(i!==state.historyIndex)historyFocus(i);
}
historyPlot.onpointerdown=pointHistory;
historyPlot.onpointermove=pointHistory;
historyPlot.onkeydown=e=>{
  const i=state.historyIndex;
  const target={Home:0,End:state.data.overview.series.length-1,ArrowLeft:i-1,ArrowRight:i+1,ArrowDown:i-1,ArrowUp:i+1}[e.key];
  if(target!=null){e.preventDefault();historyFocus(target)}
};
new ResizeObserver(drawHistory).observe(historyPlot);
