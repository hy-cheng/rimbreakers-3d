// node --test play/heldFade.test.cjs
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {buildSync}=require('esbuild');
const rig={exports:{}};
const {outputFiles}=buildSync({
  stdin:{resolveDir:__dirname,contents:`
    export {Vector3,Quaternion} from 'three';
    export {createHeldFade} from './actions/heldFade';
    export {EWebAction as A} from '../../sim/types';
  `},
  bundle:true,platform:'node',format:'cjs',write:false
});
new Function('module','require',outputFiles[0].text)(rig,require);
const {Vector3:V,Quaternion,createHeldFade,A}=rig.exports;
for(const unit of [.01844931032,.0247326912])for(const side of [-1,1]){
  test('60 Hz direct held fade, scale '+unit+' side '+side,()=>{
    const fit=createHeldFade(),dt=1/60;
    const p={actionId:A.Dribble,actionSerial:1,z:0,shotCue:1,lay:false};
    function sample(height,offset){
      const pose=Array.from({length:19},()=>({at:new V(),rotation:new Quaternion()}));
      pose[0].at.y=height;
      for(const s of [-1,1]){
        const j=s===1?5:12;
        pose[j].at.set(5*s,height,0);
        pose[j+1].at.set(6*s,height-19,10);
        pose[j+2].at.set(7*s+offset*side,4.3+p.z/unit,0);
        pose[j+3].at.set(10*s,height+21,0);
        pose[j+4].at.set(13*s,height+11,8);
        pose[j+5].at.set(9*s,height+12,17);
      }
      const before=JSON.stringify(p);
      fit(p,pose,dt,true);
      assert.equal(JSON.stringify(p),before);
      for(const s of [-1,1]){
        const wrist=pose[s===1?10:17];
        assert.deepEqual(wrist.at,new V(9*s,height+12,17));
        assert.deepEqual(wrist.rotation,new Quaternion());
      }
      return pose;
    }
    sample(41,0);
    p.actionId=A.Fadeaway;p.actionSerial++;
    const enter=sample(46,0);
    assert.ok(enter[0].at.y===46);
    for(const j of [7,14])assert.equal(enter[j].at.y,4.3);
    for(let i=0;i<9;i++)sample(46,0);
    p.z=.006;
    assert.equal(sample(46,3)[7].at.x,7+3*side);
    p.z=0;
    sample(46,6);
    let last=6;
    for(let i=1;i<=11;i++){
      p.z=.055*i;
      const pose=sample(46+p.z/unit,0);
      assert.ok(pose[5].at.distanceTo(pose[7].at)<50.7);
      const shift=side*(pose[7].at.x-7);
      assert.ok(shift>=-1e-7&&shift<=last+1e-7);
      if(i===1)assert.ok(shift>5);
      assert.ok(pose[7].at.y>4.3);
      last=shift;
    }
    assert.equal(Math.abs(last),0);
    p.z=0;
    assert.equal(sample(44,2)[7].at.x,7+2*side);
    p.actionId=A.ShotGather;
    assert.equal(sample(48,0)[0].at.y,48);
  });
}

test('60 Hz descent requires the same live held flight and retires on exclusion',()=>{
  for(const stop of ['none','blocked','serial','owner','trip','land','cold']){
    const fit=createHeldFade(),p={index:2,actionSerial:1,actionId:A.Dribble,shotCue:1,z:0};
    function tick(held,trip){
      const pose=Array.from({length:19},()=>({at:new V(),rotation:new Quaternion()}));
      for(const j of [5,12]){
        pose[j].at.y=50;
        pose[j+1].at.set(0,30,10);
        pose[j+2].at.set(0,j===5?5:8,0);
      }
      fit(p,pose,1/60,held,trip);
      return pose[13].at.z;
    }
    if(stop!=='cold')tick(true,7);
    p.actionId=A.Fadeaway;p.actionSerial++;
    tick(true,7);
    for(let i=1;i<=15;i++){p.z=i*.08;tick(true,7);}
    if(stop==='serial')p.actionSerial++;
    if(stop==='owner')p.index++;
    if(stop==='land')p.z=0;
    const high=tick(false,stop==='blocked'?undefined:stop==='trip'?8:7);
    p.z=.75;
    const mid=tick(false,7);
    if(stop==='none')assert.ok(high>mid&&mid>10);
    else assert.deepEqual([high,mid],[10,10]);
    p.z=0;
    assert.equal(tick(false,7),10);
  }
});
