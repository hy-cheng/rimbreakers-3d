// Run with node --test play/dragSupport.test.cjs from the renderer.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const rig=require('./v2Rig.cjs');
for(const side of [-1,1])for(const held of [false,true]){
  test('60 Hz '+(held?'held fade':'flick to gather')+' side '+side,async()=>{
    const {Vector3:V,Quaternion,createDragSupport,dragShot,Joint,soleHeight,A}=await rig;
    const unit=.02,support=createDragSupport(unit);
    const j=side>0?Joint.RThigh:Joint.LThigh;
    const pitch=.12,base=new V(-side*9,soleHeight(pitch),0);
    const rotation=new Quaternion().setFromAxisAngle(new V(1,0,0),pitch);
    const p={actionSerial:4,crossShotSide:side,actionPhase:.95,z:0,
      actionId:side>0?A.Crossover_R:A.Crossover_L};
    const drag=dragShot(p,true);
    assert.equal(drag.hand,-side);
    function tick(i){
      const pose=Array.from({length:19},()=>({at:new V(),rotation:new Quaternion()}));
      const origin=new V(i*side*.35,0,0);
      pose[j].at.set(-side*6,46+p.z/unit,0);
      pose[j+1].at.set(-side*8,26,12);
      const shoe=pose[j+2];
      shoe.at.copy(base);
      shoe.rotation.copy(rotation);
      if(i){
        shoe.at.add(new V(2,2+p.z/unit,1));
        shoe.rotation.identity();
      }
      const before=JSON.stringify(pose);
      support(p,pose,origin,1/60,false,!!dragShot(p,true),true);
      if(!i||held||i>=10)assert.equal(JSON.stringify(pose),before);
      if(held||!i)return;
      const world=shoe.at.clone().add(origin);
      const angle=-Math.asin(new V(0,0,1).applyQuaternion(shoe.rotation).y);
      const clearance=unit*(world.y-soleHeight(angle));
      if(!p.z){
        assert.ok(world.distanceTo(base)<1e-8);
        assert.ok(shoe.rotation.angleTo(rotation)<1e-6);
        assert.ok(Math.abs(clearance)<1e-8);
      }else assert.ok(clearance>0);
      const old=JSON.parse(before);
      for(let k=0;k<pose.length;k++)if(k<j||k>j+2)
        assert.equal(JSON.stringify(pose[k]),JSON.stringify(old[k]));
    }
    tick(0);
    Object.assign(p,{actionSerial:5,actionId:held?A.Fadeaway:A.ShotGather,shotCue:1,crossShotSide:0});
    for(let i=1;i<=10;i++){
      p.z=Math.max(0,i-3)*.005;
      tick(i);
    }
  });
}

test('60 Hz lateral flight requires the seated drag, gather and live shot in order',async()=>{
  const {Vector3:V,Quaternion,createDragSupport,soleHeight,A}=await rig;
  for(const mode of ['live','cold','blocked','trip','actor','serial','land']){
    const solve=createDragSupport(.02);
    const p={index:0,actionSerial:4,crossShotSide:1,actionPhase:.95,z:0,actionId:A.Crossover_R};
    function sample(drag,carry,trip){
      const pose=Array.from({length:19},()=>({at:new V(),rotation:new Quaternion()}));
      for(const j of [5,12]){
        pose[j].at.y=46;
        pose[j+1].at.set(0,25,10);
        pose[j+2].at.y=soleHeight(0);
      }
      solve(p,pose,new V(),1/60,false,drag,carry,trip);
      return pose[6].at.z;
    }
    if(mode!=='cold')sample(true,true,2);
    Object.assign(p,{actionId:A.ShotGather,actionSerial:5,shotCue:1,crossShotSide:0,z:.8});
    sample(false,true,2);
    Object.assign(p,{actionId:A.Jumper,actionSerial:mode==='serial'?9:6,index:mode==='actor'?1:0});
    if(mode==='land')p.z=0;
    const z=sample(false,false,mode==='blocked'?undefined:mode==='trip'?3:2);
    if(mode==='live')assert.notEqual(z,10);
    else assert.equal(z,10);
    p.z=0;
    assert.equal(sample(false,false,2),10);
    p.z=.8;
    assert.equal(sample(false,false,2),10);
  }
});
