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
  const legs=sides.map(side=>({j:legJoint(side),pole:v(),turn:0}));
  const axis=v(),knee=v(),normal=v(),rotate=v();
  let loaded=false,age=1;
  return (pose:Pose,a:number,dt:number,active:boolean)=>{
    if(!active||dt<=0||dt>.05){loaded=false;age=1;return;}
    const cross=a===A.Crossover_L||a===A.Crossover_R;
    const start=loaded&&a===A.Dribble;
    loaded=cross;
    if(!cross&&!start&&(a!==A.Dribble||age>=1)){age=1;return;}
    age=cross?1:clamp((start?0:age)+dt/.099);
    for(const leg of legs){
      const j=leg.j,hip=pose[j].at,foot=pose[j+2];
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
