const {test}=require('node:test');
const assert=require('node:assert/strict');
const api={};
new Function('module',require('esbuild').buildSync({stdin:{resolveDir:__dirname,contents:`
  export {createSplitEntry} from './actions/splitEntry';
  export {rest} from '../toon/rig';
  export {v,armJoint,legJoint} from '../toon/mesh';
  export {EWebAction as A,PlayPhase as P,WebActionFlags as F} from '../../sim/types';`},
  platform:'node',bundle:true,write:false}).outputFiles[0].text)(api);
const {createSplitEntry,rest,v,armJoint,legJoint,A,P,F}=api.exports;

// A descending dribble and a high running recovery precede the split.
// The shoe must advance with the runner before it can take weight.
for(const side of [-1,1])test('split transfers from the old support to a reachable tread '+side,()=>{
  const unit=.021,dt=1/60,sample=createSplitEntry(unit);
  const s={owner:0,phase:P.Carry,possessionId:1,live:1};
  const p={index:0,x:0,y:0,z:0,vx:0,vy:0,faceX:0,faceY:1,crossAge:0,
    actionId:A.Dribble,actionSide:-side,actionSerial:6,actionFlags:F.ContactActive};
  const k=legJoint(-side),support=legJoint(side)+2;
  let last,pin;
  for(let i=-5;i<=20;i++){
    s.live+=dt;
    const stage=i<0?3:i<6?1:i<16?2:4;
    const age=(i-(stage===3?-5:stage===1?0:stage===2?6:16))*dt;
    p.y=Math.max(0,Math.min(.76,(i-3)*.064));
    p.vy=i>=3&&i<15?3.84:0;
    if(!i)Object.assign(p,{actionId:side<0?A.Crossover_L:A.Crossover_R,
      pose:side<0?'OB_Between_L':'OB_Between_R',actionSerial:7,actionSide:side,scoreStyle:5});
    const pose=rest({unit,hip:5,shoulder:10}),origin=v(0,0,p.y/unit);
    const ball=pose[armJoint(side)+2].at.clone().add(origin);
    ball.y-=i;
    pose[support].at.z=-4;
    if(i<0)pose[k+2].at.set(-side*7,28,-18+5*(i+1));
    p.stroke={owner:0,source:-side,stage,age,phase:age*6,position:{x:side*.2,y:p.y+.3},
      z:stage===2?.15+age*3.4:.7,velocity:{x:side*2,y:3},vz:-1,velocityValid:true,
      hand:stage===3||stage===4?-side:0,splitStarted:i===0,splitActive:i>=0,
      splitFloor:false,received:i===16,settled:false};
    const f={origin,pose,ball,contact:true,guided:false};
    if(!i)assert.ok(sample.advancing(s,p,f,true,dt));
    sample(s,p,f,dt,.149072,true,side);
    const foot=pose[k+2].at.clone().add(origin).multiplyScalar(unit);
    if(i>=0){
      assert.ok(foot.distanceTo(last)<.19,'entry ankle discontinuity');
      const hip=pose[k].at,knee=pose[k+1].at;
      assert.ok(Math.abs(hip.distanceTo(knee)-23)<1e-6);
      assert.ok(Math.abs(knee.distanceTo(pose[k+2].at)-27.8)<1e-6);
      if(i>=9&&i<=16){
        pin??=foot;
        assert.ok(foot.distanceTo(pin)<1e-6,'support drift');
        assert.ok(Math.abs(foot.y-4.3*unit)<1e-6,'unloaded support');
      }
    }
    last=foot;
  }
});
