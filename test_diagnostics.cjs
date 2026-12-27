// Run with node --test test_diagnostics.cjs. Uses synthetic requests only.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const source = readFileSync(join(__dirname,'dashboard.data.js'),'utf8');
const logic = source.slice(source.indexOf('const targetHit='));
const { analyze, summarizeGroups, checkRules, selectRows, timeRange, csvCell, matchDetailRow } = new Function('translate',
  logic + '\nreturn {analyze,summarizeGroups,checkRules,selectRows,timeRange,csvCell,matchDetailRow};'
)(k=>k);
const rows = [
  [10,10000,9000,1,'x','A'],
  [12,14000,14000,2,'x','B'],
  [13,6000,3600,1,'x','A'],
  [14,1000,0,1,'x','B'],
  [15,1500,0,1,'y','A'],
  [16,2000,1000,1,'y','A']
];
test('agent-local thresholds, model changes and per-agent compactions',()=>{
  const {metrics} = analyze(rows,'A',[13],['B'],()=>[]);
  const [a,b,c,d,e,f] = rows.map(r=>metrics.get(r));
  assert.equal(a.delta,null);
  assert.equal(b.n,1);
  assert.equal(c.n,2);
  assert.equal(c.delta,-4000);
  assert.ok(c.fall && c.shrink && !c.compact);
  assert.ok(d.zero && d.weak && d.compact && !d.fall && !d.shrink);
  assert.ok(!e.shrink && !e.fall && !e.compact && e.below);
  assert.ok(!f.weak);
});
test('ranges, per-request estimates, unpriced data and label isolation',()=>{
  const own = rows.filter(r=>r[5]==='A').map(r=>r.slice(0,5));
  const rules = [{name:'R',from:3,to:3,gap:1},{name:'R',from:1,to:1,gap:2}];
  assert.ok(checkRules(rules,own));
  const {metrics}=analyze(own,'A',[],[],()=>rules);
  const [priced,other]=summarizeGroups(own,metrics);
  assert.equal(priced.n,2);
  assert.equal(priced.i,11500);
  assert.equal(priced.c,9000);
  assert.equal(priced.extra,0.00135);
  assert.equal(priced.priced,2);
  assert.equal(other.name,'');
  assert.equal(other.n,2);
  assert.equal(other.priced,0);
  const shifted=own.slice(1);
  assert.ok([...analyze(shifted,'A',[],[],()=>rules).metrics.values()].every(m=>!m.rule));
});
test('open end, invalid ranges and overlapping ranges',()=>{
  const range = (from,to,gap=null)=>({from,to,gap,name:'test'});
  for(const rules of [[range(2,1)],[range(1,7)],[range(0,1)],[range(1,3),range(3,4)],
    [range(1,null),range(2,3)],[range(1,2,-1)],[range(1.5,2)]]){
    assert.equal(checkRules(rules,rows),false);
  }
  const own=rows.map(r=>r.slice(0,5)),rules=[range(2,null)];
  assert.ok(checkRules(rules,own.slice(0,2)));
  const {metrics}=analyze(own,'A',[11],['A'],()=>rules);
  assert.equal(metrics.get(own.at(-1)).rule.name,'test');
  assert.equal(metrics.get(own.at(-1)).extra,null);
  assert.ok(metrics.get(own[1]).compact);
});
test('likely causes: first request, compaction, model switch',()=>{
  const {metrics} = analyze(rows,'A',[13],['B'],()=>[]);
  assert.deepEqual(rows.map(r=>metrics.get(r).reasons),
    [['first'],['first'],[],['compact'],['model'],[]]);
  assert.equal(metrics.get(rows[4]).prevModel,'x');
  assert.equal(metrics.get(rows[4]).modelSwitch,true);
});
test('likely causes: input jump and model switch without compaction',()=>{
  const mini = [[100,1000,800,1,'m1','A'],[200,6000,5500,1,'m1','A'],[300,6100,0,1,'m2','A']];
  const {metrics} = analyze(mini,'A',[],[],()=>[]);
  assert.deepEqual(mini.map(r=>metrics.get(r).reasons),[['first'],['jump'],['model']]);
  assert.equal(metrics.get(mini[1]).modelSwitch,false);
  assert.equal(metrics.get(mini[2]).prevModel,'m1');
});
test('time presets, custom range, slicing and compaction tail',()=>{
  const at = (d,h=12,m=0)=>new Date(2026,11,d,h,m).getTime();
  const rows2 = [[at(28,9),10,5,1,'m','A'],[at(27,23),20,10,1,'m','A'],[at(21,23),30,15,1,'m','A'],[at(20),40,20,1,'m','A']];
  const now = new Date(2026,11,28,15,0,0);
  assert.deepEqual(selectRows(rows2,[],'today',null,now).map(r=>r[1]),[10]);
  assert.deepEqual(selectRows(rows2,[],'week',null,now).map(r=>r[1]),[10,20]);
  assert.equal(timeRange('today',null,now)[0],new Date(2026,11,28).getTime());
  assert.equal(timeRange('week',null,now)[0],new Date(2026,11,22).getTime());
  assert.deepEqual(selectRows(rows2,[],'custom',{from:at(20),to:at(21,23,59)}).map(r=>r[1]),[30,40]);
  assert.equal(selectRows(rows2,[],0,null,now).length,4);
  assert.deepEqual(selectRows(rows2,[],2,null,now).map(r=>r[1]),[30,40]);
  assert.deepEqual(selectRows(rows2,[at(27)],-1,null,now).map(r=>r[1]),[10,20]);
});
test('csv cell quoting',()=>{
  assert.equal(csvCell('plain'),'plain');
  assert.equal(csvCell('a,b'),'"a,b"');
  assert.equal(csvCell('say "hi"'),'"say ""hi"""');
  assert.equal(csvCell('line1\nline2'),'"line1\nline2"');
  assert.equal(csvCell(null),'');
  assert.equal(csvCell(42),'42');
  assert.equal(csvCell('=1+1'),"'=1+1");
  assert.equal(csvCell('+cmd'),"'+cmd");
  assert.equal(csvCell('-2'),"'-2");
  assert.equal(csvCell('@SUM(A1)'),"'@SUM(A1)");
});
test('detail row search and hit-rate bands',()=>{
  const rs=[[1,1000,900,1,'gpt-6.2','A'],[2,1000,600,1,'gpt-6.3','A'],[3,1000,300,1,'gpt-6.3','A'],[4,1000,0,1,'gpt-6.3','A']];
  const {metrics}=analyze(rs,'A',[],[],()=>[]);
  const keep=(q,band)=>rs.filter(r=>matchDetailRow(r,metrics.get(r),q,band,'A')).map(r=>r[0]);
  assert.deepEqual(keep('', 'all'),[1,2,3,4]);
  assert.deepEqual(keep('', 'low'),[3,4]);
  assert.deepEqual(keep('', 'mid'),[2]);
  assert.deepEqual(keep('', 'high'),[1]);
  assert.deepEqual(keep('gpt-6.2', 'all'),[1]);
  assert.deepEqual(keep('gpt-6.3 50%', 'low'),[3]);
  assert.deepEqual(keep('a', 'high'),[1]);
});
