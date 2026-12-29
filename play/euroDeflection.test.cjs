const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Vector3,Quaternion}=require('three');
const {buildSync}=require('esbuild');
const lib={exports:{}};
const code=buildSync({entryPoints:[require.resolve('./actions/euroDeflection.ts')],
  platform:'node',format:'cjs',bundle:true,write:false,external:['three']});
new Function('module','exports','require',code.outputFiles[0].text)(lib,lib.exports,require);
const {createEuroDeflection}=lib.exports;
const pose=angle=>Array.from({length:57},()=>({at:new Vector3(),
  rotation:new Quaternion().setFromAxisAngle(new Vector3(1,0,0),angle)}));
function move(p,s,to,q){
  const wrist=p[s===1?17:10];
  wrist.at.copy(to);
  wrist.rotation.premultiply(q);
}

test('Euro deflection requires a live outgoing follow and ends on interruption or seek',()=>{
  const step=createEuroDeflection(move),p=pose(0),dt=1/60;
  assert.equal(step(p,0,true,dt,false),p);
  step(p,-1,false,dt,false);
  assert.equal(step(p,0,true,dt,true),p);
  step(p,-1,false,dt,false);
  assert.notEqual(step(p,0,true,dt,false),p);
  assert.equal(step(p,0,false,dt,false),p);
  assert.equal(step(p,0,true,dt,false),p);
});

test('Euro lost shot keeps angular direction, both lengths and the original pose at each cadence',()=>{
  for(const side of [-1,1])for(const hz of [60,120,144]){
    const step=createEuroDeflection(move),dt=1/hz;
    step(pose(-dt),side,false,dt,false);
    step(pose(0),side,false,dt,false);
    const p=pose(-1),before=JSON.stringify(p);
    let out;
    for(let k=1;k<=Math.ceil(.32*hz);k++){
      out=step(p,0,true,dt,false);
      if(out===p)break;
      const j=side===1?15:8,other=side===1?8:15;
      assert.deepEqual(out[other+1],p[other+1]);
      assert.deepEqual(out[other+2].at,p[other+2].at);
      if(k===1)assert.ok(out[j+2].rotation.x>0);
      assert.ok(Math.abs(out[j+1].at.distanceTo(out[j].at)-14.25)<1e-6);
      assert.ok(Math.abs(out[j+2].at.distanceTo(out[j+1].at)-13.65)<1e-6);
    }
    assert.equal(out,p);
    assert.equal(JSON.stringify(p),before);
  }
});
