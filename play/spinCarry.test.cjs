const test=require('node:test');
const assert=require('node:assert/strict');
const {Vector3:V,Quaternion:Q}=require('three');
const {buildSync}=require('esbuild');
const code=buildSync({entryPoints:[require.resolve('./actions/gatherEntry.ts')],
  bundle:true,platform:'node',external:['three'],write:false}).outputFiles[0].text;
const api={};
new Function('module','require',code)(api,require);

// Isolate the gather from the live pose solve. The observed native rise is
// a height input only. Neither hand nor socket is derived from the result.
const heights=[1.1747,1.3247,1.4747,1.6247,1.6945,1.7535,1.8051,1.8198];
function run(side,mode,rising){
  const unit=.02,r=7.5,dt=1/60,entry=api.exports.createGatherEntry(unit);
  const pose=Array.from({length:57},()=>({at:new V(),rotation:new Q()}));
  for(const j of [8,15]){
    const x=j===8?-9:9;
    pose[j].at.set(x,60,0);
    pose[j+1].at.set(x,45.75,0);
    pose[j+2].at.set(x,32.1,0);
  }
  const guide=side<0?8:15;
  const ball=pose[guide+2].at.clone().add(new V(0,-3.74,r+1.15));
  if(mode==='loose')ball.z+=r;
  const origin=new V(0,1.0247/unit-ball.y,0);
  const frame={pose,origin,ball:ball.add(origin),contact:true,guided:false};
  const state={phase:1,owner:0,possessionId:1,ballZ:1.0247};
  const p={index:0,actionId:5,actionSerial:1,actionSide:side};
  entry.begin(state,p,frame,dt,true);
  if(mode!=='cold')entry.begin(state,p,frame,dt,false);
  const out=[];
  for(let i=0;i<heights.length;i++){
    const age=(i+1)*dt;
    state.ballZ=rising?heights[i]:1.0247;
    entry.begin(state,{...p,actionId:39,scoreStyle:2,actionSerial:2,actionAge:age,
      actionPhase:age/.55,actionSpan:.55,layElapsedS:age,
      spinTakeoffS:mode==='legacy'?undefined:.17321988032295865,
      spinPickup:mode==='pickup'?{pending:true}:undefined},frame,dt,false);
    pose[0].at.y=-i*.5;
    assert.equal(entry.active,i<7);
    if(entry.active)entry.finish(frame,r);
    out.push(frame.ball.toArray());
  }
  assert.equal(frame.ball,ball);
  assert.equal(frame.pose,pose);
  return out;
}
for(const side of [-1,1])test('Seated Spin guide follows compression at 60 Hz, side '+side,()=>{
  const held=run(side,'held',true);
  assert.deepEqual(held,run(side,'held',false));
  for(let i=0;i<5;i++)assert.ok(Math.abs(held[i][1]-(1.0247/.02-i*.5))<1e-9);
  for(const mode of ['loose','pickup','cold','legacy']){
    const a=run(side,mode,true),b=run(side,mode,false);
    for(let i=0;i<7;i++){
      const delta=(heights[i]-1.0247)/.02*(1-((i+1)/8)**2);
      assert.ok(Math.abs(a[i][1]-b[i][1]-delta)<1e-9,mode);
      assert.equal(a[i][0],held[i][0]);
      if(mode!=='loose')assert.equal(a[i][2],held[i][2]);
    }
    assert.deepEqual(a[7],b[7]);
  }
});

for(const side of [-1,1])test('Outside guide carries through the native gather boundary, side '+side,()=>{
  const dt=1/60,r=7.5,unit=.02;
  for(const mode of ['held','loose','pickup']){
    const gate=api.exports.createGatherEntry(unit);
    const pose=Array.from({length:57},()=>({at:new V(),rotation:new Q()}));
    const guide=side<0?8:15;
    pose[guide].at.set(9*side,60,0);
    pose[guide+2].at.set(9*side,46,0);
    const ball=pose[guide+2].at.clone().add(new V(0,-3.74,r+1.15));
    if(mode==='loose')ball.z+=r;
    const frame={pose,origin:new V(),ball,contact:true,guided:false};
    const s={owner:0,phase:1,possessionId:1,ballZ:ball.y*unit};
    const p={index:0,actionSide:side,actionId:5,actionSerial:1};
    gate.begin(s,p,frame,dt,true);
    gate.begin(s,p,frame,dt,false);
    const path=[];
    for(let i=1;i<=18;i++){
      const age=i*dt,duration=.175;
      const player={...p,actionId:39,actionSerial:2,scoreStyle:2,actionAge:age,
        actionPhase:age/.55,actionSpan:.55,layElapsedS:age,spinTakeoffS:duration,
        spinPickup:mode==='pickup'?{pending:true}:undefined};
      gate.begin(s,player,frame,dt,false);
      const target=ball.clone();
      gate.protect(player,r,target,Math.min(1,age/duration),Math.max(0,(i-12)/6));
      assert.equal(target.x,ball.x);
      assert.equal(target.z,ball.z);
      path.push(target.y-ball.y);
    }
    if(mode==='held'){
      assert.ok(path[6]>0&&path[7]>path[6]&&path[8]>path[7]);
      assert.ok(path[11]>path[12]&&path[12]>path[13]);
      assert.equal(path.at(-1),0);
    }else assert.ok(path.every(d=>d===0));
  }
});

for(const side of [-1,1])test('Seated counterarm follows the turning chest at native 60 Hz, side '+side,()=>{
  const unit=.02,r=7.5,dt=1/60;
  function sample(turn){
    const gate=api.exports.createGatherEntry(unit);
    const pose=Array.from({length:57},()=>({at:new V(),rotation:new Q()}));
    const guide=side<0?8:15,other=guide===8?15:8;
    for(const j of [guide,other]){
      const x=j===guide?side*11:-side*11;
      const rot=new Q().setFromAxisAngle(new V(0,0,1),j===guide?0:-side*.8);
      pose[j].at.set(x,60,0);
      pose[j+1].at.set(0,-14.25,0).applyQuaternion(rot).add(pose[j].at);
      pose[j+2].at.set(0,-13.65,0).applyQuaternion(rot).add(pose[j+1].at);
      for(let k=j;k<=j+2;k++)pose[k].rotation.copy(rot);
    }
    const ball=pose[guide+2].at.clone().add(new V(0,-3.74,r+1.15));
    const frame={pose,ball,origin:new V(),contact:true,guided:false};
    const s={phase:1,owner:0,ballZ:ball.y*unit,possessionId:1};
    const p={index:0,actionSide:side,actionSerial:1,actionId:5};
    gate.begin(s,p,frame,dt,true);
    gate.begin(s,p,frame,dt,false);
    const delta=new Q().setFromAxisAngle(new V(0,1,0),turn);
    const out=[];
    for(let i=1;i<=8;i++){
      gate.begin(s,{...p,actionId:39,actionSerial:2,scoreStyle:2,actionAge:i*dt,
        actionPhase:i*dt/.55,actionSpan:.55,layElapsedS:i*dt,spinTakeoffS:.175},frame,dt,false);
      for(const joint of pose){
        joint.at.applyQuaternion(delta);
        joint.rotation.premultiply(delta);
      }
      ball.applyQuaternion(delta);
      if(gate.active)gate.finish(frame,r);
      const [a,b,c]=frame.pose.slice(other,other+3).map(j=>j.at);
      assert.ok(Math.abs(a.distanceTo(b)-14.25)<1e-8);
      assert.ok(Math.abs(b.distanceTo(c)-13.65)<1e-8);
      const inverse=pose[2].rotation.clone().invert();
      out.push([b,c].map(v=>v.clone().sub(a).applyQuaternion(inverse)));
    }
    assert.equal(frame.pose,pose);
    return out;
  }
  const straight=sample(0),turning=sample(side*.1);
  for(let i=3;i<7;i++)for(let j=0;j<2;j++)
    assert.ok(straight[i][j].distanceTo(turning[i][j])<1e-8);
});
