const {test}=require('node:test');
const assert=require('node:assert/strict');
const {outputFiles}=require('esbuild').buildSync({
  stdin:{resolveDir:__dirname,contents:`
    export {createHeldEntry} from './actions/heldEntry';
    export {v,hipY} from '../toon/mesh';
    export {soleHeight} from '../toon/shoes';
    export {Quaternion} from 'three';
    export {EWebAction as A} from '../../sim/types';
  `},bundle:true,write:false,platform:'node',format:'esm'
});
const rig=import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));
for(const unit of [.01844931,.02473269])for(const side of [-1,1]){
  test('60 Hz held entry and release, side '+side+' unit '+unit,async()=>{
    const {createHeldEntry,v,hipY,soleHeight,Quaternion,A}=await rig;
    for(const end of ['release','serial','style','continue']){
      const solve=createHeldEntry(unit),support=side<0?7:14;
      let last;
      for(let i=-2;i<13;i++){
        const pose=Array.from({length:19},()=>({at:v(),rotation:new Quaternion()}));
        const z=Math.max(0,i-2)*.03;
        for(const j of [5,12]){
          const x=j===5?-5:5;
          pose[j].at.set(x,hipY-7+z/unit,0);
          pose[j+1].at.set(x,24+z/unit,9);
          pose[j+2].at.set(x,soleHeight(0)+(z+(j+2===support?0:.05))/unit,
            i<0?(j+2===support?0:-.3/unit):.16/unit);
        }
        const original=JSON.stringify(pose);
        const p={actionId:i<0?A.Dribble:A.Fadeaway,shotCue:1,z,
          actionSerial:i>=1&&end==='serial'?2:1,scoreStyle:i>=1&&end==='style'?3:0};
        solve(p,pose,v(),1/60,i<1||end!=='release');
        if(i<0||i>=11||i>=1&&end!=='continue')assert.equal(JSON.stringify(pose),original);
        else{
          if(!z)assert.ok(pose[support].at.distanceTo(last[support].at)*unit<.001);
          for(const j of [7,14])assert.ok(pose[j].at.distanceTo(last[j].at)*unit<.22);
        }
        last=pose;
      }
    }
  });
}

for(const side of [-1,1])test('60 Hz held support follows actual arrivals on side '+side,async()=>{
  const {createHeldEntry,v,soleHeight,Quaternion,A}=await rig;
  for(const unit of [.01844931,.02473269])for(const mode of ['loaded','receiving','flight']){
    const solve=createHeldEntry(unit),post=side<0?7:14;
    let anchor;
    for(let step=-2;step<=4;step++){
      const pose=Array.from({length:19},()=>({at:v(),rotation:new Quaternion()}));
      const z=Math.max(0,step-2)*.008;
      const base=(step<0?46:50)+z/unit;
      pose[0].at.y=base;
      for(const j of [5,12]){
        const x=j===5?-5:5,receiving=j+2===post;
        pose[j].at.set(x,base,0);
        pose[j+1].at.set(x,base-20,10);
        const incoming=mode==='flight' ? (step===-2?.042:.025) :
          mode==='loaded'?0:(step===-2?.012:.002);
        const gap=step>=0?.022:receiving?incoming:(step===-2?.007:.014);
        pose[j+2].at.set(x,soleHeight(0)+(z+gap)/unit,receiving?-18:9);
        const arm=j+3;
        pose[arm].at.set(x,base+19,0);
        pose[arm+1].at.set(x,base+8,8);
        pose[arm+2].at.set(x,base+17,17);
      }
      const before=JSON.stringify(pose),wrist=[10,17].map(j=>pose[j].at.clone());
      solve({actionId:step<0?A.Dribble:A.Fadeaway,shotCue:1,actionSerial:1,z},pose,v(),1/60,true);
      if(step<0||mode==='flight'){
        assert.equal(JSON.stringify(pose),before);
        continue;
      }
      const foot=pose[post].at;
      if(!z){
        assert.ok(Math.abs(foot.y-soleHeight(0))<1e-6);
        if(anchor)assert.ok(anchor.distanceTo(foot)<1e-6);
        anchor=foot.clone();
        assert.ok(pose[21-post].at.y>soleHeight(0));
      }else assert.ok(foot.y>soleHeight(0));
      for(const [i,j] of [8,15].entries()){
        assert.deepEqual(pose[j+2].at,wrist[i]);
        assert.ok(Math.abs(pose[j].at.distanceTo(pose[j+1].at)-Math.hypot(11,8))<1e-6);
        assert.ok(Math.abs(pose[j+1].at.distanceTo(wrist[i])-Math.hypot(9,9))<1e-6);
      }
      for(const j of [5,12]){
        assert.ok(Math.abs(pose[j].at.distanceTo(pose[j+1].at)-23)<1e-6);
        assert.ok(Math.abs(pose[j+1].at.distanceTo(pose[j+2].at)-27.8)<1e-6);
      }
    }
  }
});
