const assert=require('node:assert/strict');
const {test}=require('node:test');
const {buildSync}=require('esbuild');

test('running hook keeps the shooting wrist continuous through release',async()=>{
  const bundle=buildSync({stdin:{resolveDir:__dirname,contents:`
    export {runningHook} from './actions/runningHook';
    export {createPostExit} from './actions/postBounce';
    export {armJoint,armLength,foreLength,v} from '../toon/mesh';
    export {yawPitch} from '../toon/rig';
  `},platform:'node',bundle:true,format:'esm',write:false});
  const {runningHook,createPostExit,armJoint,armLength,foreLength,v,yawPitch}=await import('data:text/javascript,'+
    encodeURIComponent(bundle.outputFiles[0].text));
  const s={phase:1,owner:0,courtLen:28,rimInset:1.5};
  const p={index:0,actionId:40,actionSide:1,z:0,x:9,y:1,team:0};
  for(const scoreStyle of [undefined,0,2])assert(!runningHook(s,{...p,scoreStyle}));
  const release={...p,scoreStyle:1,actionSpan:.740,actionAge:28/60,actionPhase:.625};
  for(const [phase,actionFlags] of [[1,2],[4,0],[4,4],[3,2]])
    assert(!runningHook({...s,phase},{...release,actionFlags}));
  for(const interruption of [{owner:1},{blocked:true},{stop:{}}])
    assert(!runningHook({...s,phase:4,...interruption},{...release,actionFlags:2}));
  for(const interruption of [{down:1},{stun:1},{actionSide:0},{scoreStyle:0}])
    assert(!runningHook(s,{...release,...interruption}));
  // The post Ultimate shields the outside hand on either block, at both rims.
  for(const team of [0,1])for(const side of [-1,1])for(const y of [-2,2]){
    const x=team?-11:11,axis=v((team?-1:1)*12.5-x,0,-y).normalize();
    for(const actionPhase of [.375,.5,.61,.627]){
      const hook=runningHook(s,{...release,x,y,team,actionPhase,actionSide:-side,
        actionSpan:1.3,ultName:'Skyhook'});
      const chest=yawPitch();
      hook.orient(yawPitch(),chest,yawPitch());
      assert.ok(v(side,0,0).applyQuaternion(chest).dot(axis)<-.97,'far shooting shoulder');
      assert.ok(Math.abs(v(0,0,1).applyQuaternion(chest).dot(axis))<.1,'side-on chest');
    }
  }
  for(const hz of [60])for(const side of [-1,1])for(const yaw of [0,Math.PI]){
    const landing=t=>runningHook({...s,phase:4},{...release,actionSide:-side,actionPhase:t,actionFlags:2});
    const strike=landing(.85),loaded=landing(.91);
    assert(loaded.sink-strike.sink>2,'accept weight after contact');
    assert(landing(.97).sink<loaded.sink,'unload into the next stride');
    const pose=Array.from({length:57},()=>({at:v(),rotation:yawPitch(yaw)}));
    const wrist=pose[armJoint(side)+2],last=yawPitch(yaw);
    const exit=createPostExit(),origin=v(),dt=1/hz,free=28*hz/60;
    let guideAt,guideTurn;
    let priorChest=yawPitch(yaw),priorArm,priorShoulder,priorOpening;
    for(let i=0;i<=Math.ceil(.740*hz);i++){
      const held=i<free,age=Math.min(.740,i*dt);
      const t=i===free?.625:age/.740;
      const state={...s,phase:held?1:4};
      // Core owns the 25 cm running-hook arc, including release.
      const z=.25*Math.max(0,1-((t-.61)/.235)**2);
      const actor={...release,z,actionSide:-side,actionPhase:t,actionAge:age,actionFlags:held?0:2};
      const hook=runningHook(state,actor);
      assert.equal(hook.side,side);
      const hips=yawPitch(yaw),chest=yawPitch(yaw),gaze=yawPitch(yaw);
      hook.orient(hips,chest,gaze);
      assert.ok(chest.angleTo(priorChest)<5*dt,'continuous shoulder turn');
      priorChest=chest;
      if(t===0||t===1){
        for(const q of [hips,chest,gaze])assert.ok(q.angleTo(yawPitch(yaw))<1e-6);
      }
      if(i===free){
        const across=v(side,0,0).applyQuaternion(yawPitch(yaw));
        const lead=q=>v(0,0,1).applyQuaternion(q).dot(across);
        assert.ok(lead(hips)>0&&lead(chest)>lead(hips),'guide shoulder leads the hips');
        const rim=v(s.courtLen/2-s.rimInset-actor.x,0,-actor.y);
        const look=v(0,0,1).applyQuaternion(gaze);
        assert.ok(look.y>0&&look.setY(0).angleTo(rim)<.12,'spot the rim through release');
      }
      if(t>.15&&t<.37)assert(hook.support(-side)&&!hook.support(side));
      wrist.at.set(4*side,-16,12).applyQuaternion(yawPitch(yaw));
      wrist.rotation.copy(yawPitch(yaw));
      const ball=v(0,0,17);
      const stroke=i===1?{hand:side,at:ball,wrist:v(0,-3,-19).applyQuaternion(yawPitch(yaw)),pole:v(side,0,0),
        normal:v(0,1,0),tips:v(0,0,1)}:undefined;
      const before=wrist.at.clone();
      exit(state,actor,{pose,origin,ball,contact:held,guided:false},stroke,dt,6,.02);
      if(stroke)assert(wrist.at.distanceTo(before)>1);
      hook.finish(pose,last,dt,!i,held,ball,origin,6);
      if(t<.18){
        const guide=pose[armJoint(-side)+2];
        if(guideAt){
          assert(guideTurn.angleTo(guide.rotation)<.55,'guide turns into the pocket without a wrist snap');
          assert(guideAt.distanceTo(guide.at)<5.4*60*dt,'guide approaches without lunging before peel');
        }
        guideAt=guide.at.clone();
        guideTurn=guide.rotation.clone();
      }
      const arm=armJoint(side),upper=pose[arm].rotation;
      const axis=pose[arm+1].at.clone().sub(pose[arm].at);
      assert(v(0,-1).applyQuaternion(upper).angleTo(axis)<1e-6,'sleeve follows the elbow');
      // Mirror the fitted shoulder blend to catch half-turn branch changes.
      const shoulder=yawPitch(yaw).slerp(upper,.19);
      if(priorArm){
        assert(priorArm.angleTo(upper)<32*dt,'continuous humerus through lift and return');
        assert(priorShoulder.angleTo(shoulder)<10*dt,'continuous fitted shoulder');
      }
      priorArm=upper.clone();
      priorShoulder=shoulder;
      if(i===free){
        const g=armJoint(-side),elbow=pose[g+1].at;
        const bend=pose[g].at.clone().sub(elbow).angleTo(pose[g+2].at.clone().sub(elbow));
        assert.ok(bend>.85&&bend<Math.PI/2,'bent protecting arm at release');
        assert.equal(t,.625);
        assert.equal(hook.lift,0,'no extra renderer lift');
        assert(actor.z+hook.lift>.22&&actor.z+hook.lift<.30,'moderate flight with a high reaching arm');
      }
      if(t>=.85){
        assert.equal(hook.lift,0);
        if(t<.92)assert(hook.support(-side)&&!hook.support(side));
        assert.equal(hook.step(-side,v(),0,v),0,'grounded receiving foot');
      }
      if(t===1)assert.equal(hook.sink,0);
      assert(last.angleTo(wrist.rotation)<=16/hz+1e-6);
      for(const hand of [side,-side]){
        const j=armJoint(hand),elbow=pose[j+1].at;
        assert.ok(Math.abs(elbow.distanceTo(pose[j].at)-armLength)<1e-6);
        assert.ok(Math.abs(elbow.distanceTo(pose[j+2].at)-foreLength)<1e-6);
      }
      if(t>.43&&t<=.625){
        const elbow=pose[arm+1].at;
        const opening=pose[arm].at.clone().sub(elbow).angleTo(wrist.at.clone().sub(elbow));
        if(priorOpening!==undefined){
          assert.ok(opening>priorOpening,'continue opening past the crown');
          assert.ok(opening-priorOpening<20*dt,'spread the reach across the rising sweep');
        }
        if(i===free)assert.ok(opening>2.9,'finish high without shortening the reach');
        priorOpening=opening;
      }
      if(t>.14&&t<.22){
        const pocket=wrist.at.clone().sub(pose[arm].at).applyQuaternion(yawPitch(yaw).invert());
        assert.ok(pocket.z>18&&side*pocket.x>-1.5,'receive forward of the shooting shoulder');
        assert.ok(pocket.length()<armLength+foreLength-2,'keep the shooting elbow bent');
      }
      if(held){
        const socket=v(0,-3.74,7.15).applyQuaternion(wrist.rotation).add(wrist.at);
        assert.ok(socket.distanceTo(ball)<1e-6,'shooting palm stays seated through the sweep');
      }
      if(!held)assert(ball.equals(v(0,0,17)));
      if(i===free){
        assert(wrist.at.y>23&&side*wrist.at.x*Math.cos(yaw)>5);
        hook.finish(pose,last,dt,false,true,ball,origin,6);
        assert(ball.equals(v(0,0,17)));
      }
      last.copy(wrist.rotation);
    }
  }
});
