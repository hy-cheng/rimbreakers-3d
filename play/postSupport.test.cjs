// Run with P33_EVIDENCE pointing to the private launcher output directory.
// These checks consume actual W11/C16 60 Hz runs, never simulated poses.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {gunzipSync}=require('node:zlib');
const base=process.env.P33_EVIDENCE;
// Optional fresh port for an independent P1 observation. Keep prior runs intact.
const p1=Number(process.env.P33_P1_PORT||5551);
const cases=[
  ['P1',5511,p1],['exit',5513,5552],['recover',5514,5553],
  ['post',5515,5554],['postSmall',5516,5555],
  ['ValAway',5540,5556],['JadeAway',5541,5557]
];
function read(build,name,port){
  const path=join(base,build+'-'+name+'-'+port);
  const load=file=>JSON.parse(gunzipSync(readFileSync(join(path,file+'.json.gz'))));
  const {meta,rows}=load('trace'),driver=load('driver');
  assert.deepEqual(driver.map(x=>x.i),Array.from({length:meta.recipe.last+2},(_,n)=>n-1));
  assert.ok(driver.every(x=>x.order.length===6));
  assert.equal(rows.length,meta.recipe.last-meta.recipe.first+1);
  return {meta,rows:rows.map(x=>x.row)};
}
const low=(r,k)=>r.soles[k].low[1];
const step=(r,s,j)=>Math.hypot(...r.joints[j].map((v,i)=>v-s.joints[j][i]));
for(const [name,oldPort,port] of cases)test('Native post support '+name,{skip:!base&&'requires paired private P31 and P33 live traces'},()=>{
  const old=read('P31',name,oldPort),now=read('P33',name,port);
  assert.deepEqual(now.meta.recipe,old.meta.recipe);
  assert.equal(now.meta.native,old.meta.native);
  const lateral=['P1','exit','recover'].includes(name);
  const at=i=>now.rows[i-now.meta.recipe.first];
  for(const [n,r] of now.rows.entries()){
    const prev=old.rows[n];
    assert.equal(r.i,n+now.meta.recipe.first);
    for(const field of ['world','root','vp','actionId','flags','contact','wrists','digits','owner'])
      assert.deepEqual(r[field],prev[field],field+' at '+r.i);
    if(!lateral||r.i<328)assert.deepEqual(r,prev);
    for(let j=0;j<57;j++){
      if(![6,7,13,14].includes(j))assert.deepEqual(r.joints[j],prev.joints[j]);
      if(![5,6,7,12,13,14].includes(j))assert.deepEqual(r.quats[j],prev.quats[j]);
    }
  }
  if(!lateral)return;
  assert.equal(at(322).actionId,47);
  assert.ok(step(at(322),at(321),6)<.06);
  assert.ok(low(at(323),1)<=.001);
  for(let i=323;i<=(name==='exit'?339:384);i++){
    const r=at(i);
    assert.ok(Math.min(low(r,0),low(r,1))<=.001,'missing tread '+i);
  }
  for(let i=329;i<=334;i++)assert.ok(low(at(i),0)<=.001);
  assert.ok(low(at(334),1)<=.001);
  if(name==='exit')assert.equal(at(340).actionId,5);
  else {
    assert.equal(at(354).actionId,35);
    assert.equal(now.rows.find(r=>r.actionId===35&&(r.flags&2))?.i,404);
    assert.ok(low(at(432),0)<=.001);
  }
});
