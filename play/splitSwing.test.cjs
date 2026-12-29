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

// Synthetic advancing split. Receipt precedes support, and the throw
// occurs while the opposite shoe is still swinging toward its new tread.
for(const side of [-1,1])test('continuous split swing through the throw '+side,()=>{
  const unit=.021,dt=1/60,sample=createSplitEntry(unit);
  const s={owner:0,phase:P.Carry,possessionId:1,live:1};
  const p={index:0,x:0,y:0,z:0,vx:0,vy:0,faceX:0,faceY:1,crossAge:0,
    actionId:A.Dribble,actionSide:-side,actionSerial:6,actionFlags:F.ContactActive};
  const leg=legJoint(-side),ankle=leg+2;
  let prior,peak=0,landing;
  for(let i=-3;i<=36;i++){
    s.live+=dt;
    const stage=i<0?3:i<5?1:i<15?2:i<25?4:i<31?5:i<36?6:7;
    const age=(i-([0,0,5,-3,15,25,31,36][stage]))*dt;
    const phase=stage===4?age/.151:stage===5?(i-24)/6:age*6;
    p.y=Math.max(0,Math.min(.63,(i-2)*.049));
    p.vy=i>=3&&i<15?2.94:0;
    if(i===0)Object.assign(p,{actionId:side<0?A.Crossover_L:A.Crossover_R,
      pose:side<0?'OB_Between_L':'OB_Between_R',actionSerial:7,actionSide:side,scoreStyle:5});
    if(i===20)Object.assign(p,{actionId:A.Dribble,pose:'None',actionSerial:8,actionSide:-side,scoreStyle:0,crossAge:.33});
    if(i>=27)Object.assign(p,{actionId:A.StepBack,actionSerial:9,scoreStyle:5,
      actionAge:(i-27)*dt,actionSpan:2.14,actionPhase:(i-27)*dt/2.14,stepSupportS:0});
    const pose=rest({unit,hip:5,shoulder:10}),origin=v(0,0,p.y/unit);
    const ball=pose[armJoint(side)+2].at.clone().add(origin);
    ball.y-=i;
    pose[legJoint(side)+2].at.z=-5;
    pose[ankle].at.set(-side*18,28,-17);
    p.stroke={owner:0,source:-side,stage,age,phase,position:{x:side*.2,y:p.y+.3},
      z:stage===4?.7:stage===5?.7-.55*phase:stage===6?.15+.55*phase:.6,
      velocity:{x:side*2.8,y:3.1},vz:-1,velocityValid:true,hand:stage===3||stage===4?-side:stage===7?side:0,
      splitStarted:i===0,splitActive:i>=0,splitFloor:i===31,received:i===15||i===36,settled:false};
    const f={origin,pose,ball,contact:true,guided:false};
    if(i===0)assert.ok(sample.advancing(s,p,f,true,dt));
    sample(s,p,f,dt,.149072,true,side);
    const foot=pose[ankle].at.clone().add(origin).multiplyScalar(unit);
    if(i>=21)peak=Math.max(peak,foot.distanceTo(prior));
    if(i===35)landing=foot;
    prior=foot;
  }
  assert.ok(peak>0&&peak<.25);
  assert.ok(landing.distanceTo(prior)<.02);
});
