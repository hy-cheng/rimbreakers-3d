import type {Vector3} from 'three';
import {EWebAction as A,PlayPhase as P,type MatchState,type PlayerState} from '../../../../src/sim/types';
import {ankleY,clamp,hipY,Joint,kneeY,legJoint,mix,smooth,v} from '../../../../src/render/toon/mesh';
import {chain,place,reach,rest,yawPitch,type Pose} from '../../../../src/render/toon/rig';
import {blendPose} from '../../../../src/render/toon/bridge';
import {sides,type Body} from '../../../../src/render/toon/roster';
import {soleHeight} from '../../../../src/render/toon/shoes';

// A lost crossover frees the ball immediately. The player still has to
// recover from the split, including when a teammate scoops up the ball.
function crossRecovery(b:Body){
  const split=rest(b);
  let crossing=false,age=0,span=0;
  return (s:MatchState,p:PlayerState,pose:Pose,dt:number,init:boolean)=>{
    const a=p.actionId;
    if(init||dt<=0||dt>.055||s.stop||s.freeze||s.ultimate||s.oop||
       p.stun||p.down||p.air||p.z>.005){
      crossing=false;span=0;return;
    }
    if((a===A.Crossover_L||a===A.Crossover_R)&&s.phase===P.Carry&&s.owner===p.index){
      crossing=true;span=0;
      for(let j=0;j<pose.length;j++)place(split,j,pose[j].at,pose[j].rotation);
      return;
    }
    if(crossing){
      crossing=false;
      if(a!==A.Fumble||s.phase!==P.Loose)return;
      const step=(j:Joint)=>split[j].at.distanceTo(pose[j].at)*b.unit;
      const gap=Math.max(step(Joint.RFoot),step(Joint.LFoot));
      if(gap<.25)return;
      span=clamp(gap/6.6,.07,.15);age=0;
    }
    if(!span)return;
    if(a!==A.Fumble&&(a!==A.Idle||s.owner===p.index)){span=0;return;}
    age+=dt;
    if(age>=span){span=0;return;}
    const next=blendPose(split,pose,smooth(age/span));
    for(let j=0;j<next.length;j++)place(pose,j,next[j].at,next[j].rotation);
  };
}

// A crossover can finish with a low diagonal knee even though the new
// stride already aims at the lane. Rotate about the hip-to-shoe line so
// the push and the opposite footfall both keep their measured positions.
export function createTransferStep(b:Body){
  const legs=sides.map(side=>({j:legJoint(side),pole:v(),turn:0,ankle:v(),speed:v(),
    toe:yawPitch(),post:false,clear:0}));
  const axis=v(),knee=v(),normal=v(),rotate=v(),lane=v();
  const here=v(),goal=v(),forward=v(),q=yawPitch();
  const heel=(rotation:typeof q)=>soleHeight(-Math.asin(clamp(forward.set(0,0,1).applyQuaternion(rotation).y,-1,1)));
  type Entry='none'|'quick'|'between'|'check'|'stride';
  let entry:Entry='none',driven=false,loaded=false,age=1,step=0,incoming=0,plant=false;

  function begin(p:PlayerState,pose:Pose,origin:Vector3,check:boolean):Entry{
    step=0;plant=false;
    if(!driven)return 'none';
    const shifted=legs.some(leg=>
      here.copy(pose[leg.j+2].at).add(origin).distanceTo(leg.ankle)*b.unit>.18);
    const between=p.pose.startsWith('OB_Between_');
    if(!shifted&&!between)return 'none';
    for(const leg of legs){
      leg.clear=Math.max(0,leg.ankle.y-origin.y-heel(leg.toe));
      leg.post=leg.clear*b.unit<.02&&leg.speed.length()*b.unit<1;
    }
    here.copy(pose[Joint.Hip].at).setY(ankleY).add(origin);
    const [right,left]=legs;
    if(between){
      // Keep the long post under a set split. A moving split already
      // has its own staggered landing and needs the whole opening step.
      if(!legs.every(leg=>leg.clear*b.unit<.018))return 'none';
      right.post=right.ankle.distanceToSquared(here)>left.ankle.distanceToSquared(here);
      left.post=!right.post;
      return 'between';
    }
    const stagger=incoming<1.5&&p.actionSpan>=1;
    if(!stagger){
      if(p.pose.startsWith('OB_Quick_'))return 'quick';
      if(!check&&!p.pose.startsWith('OB_Carry')&&!p.pose.startsWith('OB_PushCross_')&&
        !p.pose.startsWith('OB_Behind_'))return 'none';
    }
    // Prefer a low, slow foot underneath the body. Close a wide base
    // one leg at a time before moving into the next live bounce.
    const score=(leg:typeof right)=>leg.clear+.16*leg.ankle.distanceTo(here)+.005*leg.speed.length();
    right.post=score(right)<=score(left);left.post=!right.post;
    return stagger?'check':'stride';
  }

  function placeStep(leg:typeof legs[number],pose:Pose,origin:Vector3){
    const {j,post,ankle,speed,toe,clear}=leg;
    const hip=pose[j].at,foot=pose[j+2];
    here.copy(foot.at).add(origin);
    const height=Math.max(0,foot.at.y-heel(foot.rotation));
    let travel=0,t=0,lift=0;
    if(entry==='between'){
      if(!post||step>=.158)return;
      const u=clamp((step-.07)/.087);
      t=smooth(u);
      lift=height*t+2.45*Math.sin(Math.PI*u);
      q.copy(toe).slerp(foot.rotation,t);
    }else if(entry==='quick'){
      if(step>=.19)return;
      // Finish the free step before rolling off the planted toe.
      const u=clamp(step/.12);
      t=post?smooth((step-.065)/.117):smooth((step-.089)/.09);
      travel=post?0:.12*u*(1-u*.5);
      q.copy(toe).slerp(foot.rotation,post?t:smooth(step/.17));
      const drop=clear*(1-smooth(step/.087)),swing=smooth((step-.123)/.066);
      lift=mix(drop,height,swing)+(post?4.1*Math.sin(Math.PI*t)*(1-swing):0);
    }else if(plant&&!post){
      if(step>=.271)return;
      // A long cut can start halfway through the running recovery.
      // Bring the high shin down while the old post releases.
      const u=clamp(step/.081);
      t=smooth((step-.154)/.116);travel=.048*(1-(1-u)*(1-u));
      forward.set(0,0,1).applyQuaternion(toe);
      q.copy(toe).slerp(yawPitch(Math.atan2(forward.x,forward.z)),smooth(u)).slerp(foot.rotation,t);
      lift=mix(clear*(1-smooth(u)),height,t);
    }else{
      const stagger=entry==='check';
      if(step>=(stagger?.247:.19))return;
      const hold=post?(stagger?.12:.072):0;
      const span=post?(stagger?.125:.116):(stagger?.12:.088);
      const u=clamp((step-hold)/span),brake=post?.018:.076,progress=clamp(step/brake);
      t=smooth(u);travel=stagger?0:brake*progress*(1-.5*progress);
      q.copy(toe).slerp(foot.rotation,t);
      const clearance=clear*(post?1-smooth(step/.038):1-t);
      const rise=clamp(ankle.distanceTo(here)*.18,1.2,4)*Math.sin(Math.PI*u);
      lift=Math.max(clearance+height*t,rise);
    }
    goal.copy(ankle).addScaledVector(speed,travel).lerp(here,t).sub(origin);
    goal.y=heel(q)+lift;
    const end=reach(pose,j,hip,goal,forward.setY(0).normalize(),hipY-kneeY,kneeY-ankleY,v(1).applyQuaternion(q));
    place(pose,j+2,end,q);
  }

  return (pose:Pose,p:PlayerState,dt:number,active:boolean,origin:Vector3)=>{
    const a=p.actionId;
    if(!active||dt<=0||dt>.05){loaded=driven=false;age=1;return;}
    const check=a===A.Hesitation||a===A.SignatureMove&&p.crossAge>0;
    const cross=a===A.Crossover_L||a===A.Crossover_R||check;
    const start=loaded&&a===A.Dribble;
    if(cross&&!loaded)entry=begin(p,pose,origin,check);
    loaded=cross;
    if(!cross&&a!==A.Dribble){driven=false;age=1;return;}
    // A live command may not have a direction on its first sample.
    // Confirm the supporting leg as soon as motion establishes the cut.
    const speed=Math.hypot(p.vx,p.vy);
    if(cross&&entry==='between'&&step<=.025&&speed>.5){
      lane.set(p.vx,0,p.vy);
      legs[0].post=legs[0].ankle.dot(lane)<legs[1].ankle.dot(lane);
      legs[1].post=!legs[0].post;
    }
    if(cross&&entry==='stride'&&step>0&&step<=.036&&p.actionSpan>=1&&speed>.5)
      plant=legs.some(leg=>!leg.post&&leg.clear*b.unit>.105);
    if(!cross)incoming=speed;
    const track=driven;
    driven=!cross;
    age=cross?1:clamp((start?0:age)+dt/.099);
    step+=dt;
    for(const leg of legs){
      const j=leg.j,hip=pose[j].at,foot=pose[j+2];
      if(cross&&entry!=='none'&&step<.271)placeStep(leg,pose,origin);
      if(!cross){
        here.copy(foot.at).add(origin);
        leg.speed.subVectors(here,leg.ankle).setY(0).multiplyScalar(track?1/dt:0).clampLength(0,12/b.unit);
        leg.ankle.copy(here);leg.toe.copy(foot.rotation);
        if(age>=1)continue;
      }
      axis.subVectors(foot.at,hip).normalize();
      knee.subVectors(pose[j+1].at,hip);
      normal.copy(knee).addScaledVector(axis,-axis.dot(knee));
      if(cross){leg.pole.copy(normal);continue;}
      if(start){
        const angle=Math.atan2(axis.dot(rotate.crossVectors(normal,leg.pole)),normal.dot(leg.pole));
        leg.turn=Math.min(normal.length(),leg.pole.length())*b.unit*Math.abs(angle)>.14?angle:0;
      }
      if(!leg.turn||age>=1)continue;
      knee.applyAxisAngle(axis,leg.turn*(1-smooth(age))).add(hip);
      chain(pose,j,hip,knee,foot.at,v(1).applyQuaternion(foot.rotation));
    }
  };
}

// The open dribble advances on a different stride clock. At the last
// running step keep a newly loaded sole in court space and swing the
// free shin through to the gather. The upper body keeps the delivery.
export function createDriveHandoff(b:Body){
  const recover=crossRecovery(b);
  const feet=sides.map(side=>({j:legJoint(side),at:v(),q:yawPitch(),clear:0,duration:0,support:false}));
  const start=v(),toe=v(),goal=v(),q=yawPitch();
  let armed=false,age=0,action=-1;
  return (s:MatchState,p:PlayerState,pose:Pose,origin:Vector3,dt:number,init:boolean,carry:boolean)=>{
    recover(s,p,pose,dt,init);
    const a=p.actionId;
    const drive=carry&&a===A.Dribble&&Math.hypot(p.vx,p.vy)>2;
    if(init||dt<=0||dt>.055||s.stop||s.freeze||s.ultimate||s.oop||s.blocked||
        p.stun||p.down||p.air||p.z>.005){
      armed=false;action=-1;return;
    }
    if(drive){
      armed=true;action=-1;start.copy(origin);
      for(const f of feet){
        const shoe=pose[f.j+2];
        f.at.copy(shoe.at);
        f.q.copy(shoe.rotation);
        toe.set(0,0,1).applyQuaternion(f.q);
        f.clear=Math.max(0,f.at.y-soleHeight(-Math.asin(clamp(toe.y,-1,1))));
      }
      return;
    }
    if(armed){
      armed=false;
      if(s.owner!==p.index||(s.phase!==P.Carry&&s.phase!==P.Pass)||
         !(a===A.Floater||a===A.Layup_L||a===A.Layup_R||a===A.PassChest||a===A.PassBounce||a===A.PassLob))return;
      for(const f of feet){
        const dist=goal.copy(f.at).add(start).sub(origin).distanceTo(pose[f.j+2].at)*b.unit;
        // A toe still near the floor behind the runner has already
        // unloaded. Pinning that shoe forces a second swap at heel lift.
        f.support=f.clear*b.unit<.055&&f.at.x*p.vx+f.at.z*p.vy>=0;
        if(f.support&&f.clear*b.unit>.008)f.clear=0;
        f.duration=dist>.22?(f.support?.18:Math.min(.209,.07+dist/6.5)):0;
      }
      age=0;action=a;
    }
    if(action!==a||age>.21){action=-1;return;}
    age+=dt;
    for(const f of feet){
      if(age>=f.duration)continue;
      const support=f.support;
      const foot=pose[f.j+2];
      const t=clamp(age/f.duration);
      const release=support?smooth((t-.52)/.48):1-(1-t)**1.32;
      goal.copy(f.at);
      if(support)goal.add(start).sub(origin);
      goal.lerp(foot.at,release);
      q.copy(f.q).slerp(foot.rotation,release);
      toe.set(0,0,1).applyQuaternion(foot.rotation);
      const clear=Math.max(0,foot.at.y-soleHeight(-Math.asin(clamp(toe.y,-1,1))));
      toe.set(0,0,1).applyQuaternion(q);
      goal.y=soleHeight(-Math.asin(clamp(toe.y,-1,1)))+mix(f.clear,clear,release)+
        (support?2.4:1.6)*Math.sin(Math.PI*release);
      toe.setY(0).normalize();
      const solved=reach(pose,f.j,pose[f.j].at,goal,toe,hipY-kneeY,kneeY-ankleY,v(toe.z,0,-toe.x));
      place(pose,f.j+2,solved,q);
    }
  };
}
