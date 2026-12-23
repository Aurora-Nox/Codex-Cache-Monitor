// Run with node --test test_diagnostics.cjs. Uses synthetic requests only.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const source = readFileSync(join(__dirname,'dashboard.html'),'utf8');
const logic = source.slice(source.indexOf('const targetHit='),source.indexOf('let diagnostics;'));
const { analyze, summarizeGroups, checkRules } = new Function(
  logic + '\nreturn {analyze,summarizeGroups,checkRules};'
)();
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
