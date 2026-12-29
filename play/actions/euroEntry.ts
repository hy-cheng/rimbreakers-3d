import type { Vector3 } from 'three';
import { EWebAction as A, PlayPhase as P, WebActionFlags as F, type MatchState, type PlayerState } from '../../../sim/types';
import { ankleY, clamp, hipY, kneeY, Joint, legJoint, mix, smooth, v } from '../../toon/mesh';
import { place, reach, yawPitch, type Pose } from '../../toon/rig';
import { soleHeight } from '../../toon/shoes';
import type { Side } from '../../toon/roster';

const length=hipY-ankleY, strike=.195;
function pitch(q:Pose[number]['rotation']){
  return Math.asin(clamp(2*(q.x*q.w-q.y*q.z),-1,1));
}
function gap(pose:Pose,j:number){
  return pose[j].at.y-soleHeight(pitch(pose[j].rotation));
}

// Distance travelled by the ankle as the curved outsole rolls from one
// support point to the next. The derivative is its height above the court.
function rollArc(start:number,angle:number){
  return angle*(soleHeight(start)+4*soleHeight(start+angle*.5)+soleHeight(start+angle))/6;
}

// Swing into an uncollected change of hands. This is a display pose;
// the underlying gait and the ball solver still receive their own history.
export function createEuroEntry(unit:number){
  const post=v(),pivot=yawPitch(),start=v(),pin=v(),orient=yawPitch(),flat=yawPitch();
  let output:Pose|undefined,serial=-1,side:Side=1,brake=false,begin=0,active=false,phase=0;
  let from=0,priorSide=0,oldSerial=-1,ready=false,grounded=false,low=-Infinity;
  let possession:MatchState['possessionId'];
  // Time to open and lower the knee scales with the pendulum length.
  // Horizontal reach is a function of incoming speed, not action duration.
  const period=.271*Math.sqrt(length*unit/9.81);
  const apply=(s:MatchState,p:PlayerState,pose:Pose,origin:Vector3,ball:Vector3,r:number,dt:number,init:boolean)=>{
    const valid=!init&&dt>0&&dt<=.035&&s.owner===p.index&&s.phase===P.Carry&&!s.stop&&!s.freeze&&!s.paused&&
      !s.blocked&&!s.oop&&!s.ultimate&&!p.stun&&!p.down&&!p.air&&!p.z&&!(p.actionFlags&(F.ReleasePassed|F.Ultimate));
    if(!valid||possession!==s.possessionId){
      ready=active=false;
      low=-Infinity;
      possession=s.possessionId;
    }
    if(!valid){ready=active=false;return pose;}
    if(p.actionId===A.Dribble){
      active=false;
      const speed=Math.hypot(p.vx,p.vy);
      ready=false;
      // The rising return can be above the low by the last fractional
      // dribble sample. Remember the low, but capture the current feet.
      if(ball.y<r*2.6)low=s.live;
      if(!p.actionSide||speed<=2||s.live-low>period||ball.y>=4*r)return pose;
      const local=ball.clone().sub(origin);
      if(pose[Joint.LPalm].at.distanceTo(local)<r+6||pose[Joint.RPalm].at.distanceTo(local)<r+6)return pose;
      const leg:Side=gap(pose,Joint.RFoot)<gap(pose,Joint.LFoot)?-1:1;
      grounded=gap(pose,legJoint(leg)+2)<.2;
      side=grounded?(leg===1?-1:1):leg;
      const foot=legJoint(side)+2;
      const travel=v(p.vx,0,p.vy).normalize();
      const step=pose[foot].at.clone().sub(pose[Joint.Hip].at).dot(travel);
      from=gap(pose,foot);
      // With a standing shoe the trailing heel must come through first.
      // In flight the lower, advancing shoe can serve as the brake.
      ready=(grounded?step<0:step>0)&&from>.3&&from<length*.5;
      if(!ready)return pose;
      priorSide=p.actionSide; oldSerial=p.actionSerial;
      start.copy(pose[foot].at).add(origin);
      orient.copy(pose[foot].rotation);
      post.copy(pose[legJoint(leg)+2].at).add(origin);
      pivot.copy(pose[legJoint(leg)+2].rotation);
      begin=s.live;
      return pose;
    }
    const t=p.actionPhase;
    if(p.actionId!==A.EuroStep||!p.actionSide||t>=.51){
      ready=active=false;return pose;
    }
    low=-Infinity;
    const entering=ready;
    if(entering){
      ready=false;
      if(t>.035||oldSerial+1!==p.actionSerial||priorSide===p.actionSide)return pose;
      brake=side===-p.actionSide;
      if(grounded===brake)return pose;
      serial=p.actionSerial;
      active=true;
      phase=0;
    }
    if(!active||serial!==p.actionSerial||phase>t||t-phase>.05){active=false;return pose;}
    phase=t;
    const out=output??=pose.map(()=>({at:v(),rotation:yawPitch()}));
    for(let k=0;k<pose.length;k++){
      out[k].at.copy(pose[k].at);
      out[k].rotation.copy(pose[k].rotation);
    }
    const j=legJoint(side),foot=j+2;
    const u=clamp((s.live-begin)/(brake?period:period*1.025));
    const axis=v(p.vx,0,p.vy).normalize(),lat=v(axis.z,0,-axis.x);
    const root=pose[j].at;
    // World-space footprint. Do not chase the hip once the swing begins.
    if(entering){
      const swing=Math.max(0,period-(s.live-begin))*Math.hypot(p.vx,p.vy)/unit;
      pin.copy(root).add(origin).addScaledVector(axis,(brake?18:6)+swing*(brake?.88:1)).addScaledVector(lat,side*(brake?14:4));
      flat.copy(yawPitch(Math.atan2(axis.x,axis.z)+side*.12));
    }
    const local=pin.clone().sub(origin),behind=root.clone().sub(local).dot(axis);
    const release=brake?smooth((t-.36)/.15):
      Math.max(smooth((behind/length-.77)/.37),smooth((t-.11)/.045));
    // Lower the incoming forefoot to a flat shoe. Roll around the
    // metatarsals while the supporting leg extends behind the body.
    const toe=brake ? .16*(1-smooth((t-.082)/.075))+pitch(pose[foot].rotation)*smooth((t-.32)/.04)
      : 1.15*smooth((behind/length-.36)/.47);
    const turn=flat.clone().multiply(yawPitch(0,toe));
    const point=v(0,-ankleY,7.36);
    if(brake)local.add(point.clone().applyQuaternion(flat)).sub(point.clone().applyQuaternion(turn));
    else local.addScaledVector(v(0,0,1).applyQuaternion(flat),rollArc(0,toe));
    // Keep the long swing moving at approach speed through mid-stride.
    // Integrate a linear deceleration to zero as the ankle meets the pin.
    const stop=.18;
    const remaining=u<1-stop ? 1-u/(1-stop/2) : (1-u)**2/(stop*(2-stop));
    local.lerp(start.clone().sub(origin),brake?(1-u)*(1-u)*(1+.9*u):remaining);
    const q=orient.clone().slerp(turn,smooth(u));
    if(brake){
      // One continuous support through the decoy. Shorten the rear
      // leg only where it would lock straight while still in flight.
      const k=legJoint(side===1?-1:1);
      const shaft=pose[k+2].at.clone().sub(pose[k].at);
      const reachWeight=smooth((shaft.length()/length-.94)/.06)*(1-smooth((t-.04)/.08));
      if(reachWeight){
        const pulled=pose[k+2].at.clone().addScaledVector(axis,reachWeight*2.5);
        solve(k,pulled,pose[k+2].rotation);
      }
      local.lerp(pose[foot].at,release);
      q.slerp(pose[foot].rotation,release);
      local.y=soleHeight(pitch(q))+from*(1-smooth(u))+gap(pose,foot)*smooth((t-.36)/.025);
    }else{
      const forward=v(p.faceX,0,p.faceY).normalize(),across=v(forward.z,0,-forward.x);
      // The receiving leg rolls through the approach. Its first
      // deliberate opposite-foot plant still owns the next stance.
      const join=smooth((t-strike+.04)/.04);
      if(join===1){active=false;return pose;}
      const fold=smooth((t-.095)/.074);
      const back=root.clone().addScaledVector(forward,-25+11*fold).addScaledVector(across,side*(1+11*fold));
      back.lerp(pose[foot].at,join);
      const lift=mix(2.4+2.2*Math.sin(Math.PI*fold),gap(pose,foot),join);
      const flight=yawPitch(Math.atan2(forward.x,forward.z)+side*.12,.86-.32*fold).slerp(pose[foot].rotation,join);
      q.slerp(flight,release);
      local.lerp(back,release);
      // Keep the rising heel unloaded before descending, then let the shoe
      // meet the surface with downward speed as the knee accepts the load.
      // Lead the recovery with lift off the toe before swinging forward.
      local.y=soleHeight(pitch(q))+release*(2-release)*lift+from*(1-u)*(1+u*(1-u)**3-.4*u**4);

      const k=legJoint(side===1?-1:1);
      const advance=smooth((t-.045)/.15);
      const travel=pose[k].at.clone().add(origin).sub(post).dot(axis)/length;
      const peel=Math.max(smooth((travel-.30)/.39),smooth((t-.05)/.055));
      const roll=.71*smooth((travel-.06)/.46);
      const heel=pivot.clone().multiply(yawPitch(0,roll));
      const heading=v(0,0,1).applyQuaternion(pivot).setY(0).normalize();
      const tip=post.clone().sub(origin).addScaledVector(heading,rollArc(pitch(pivot),roll));
      const next=forward.clone().multiplyScalar(mix(-17,18.5,advance))
        .addScaledVector(across,-side*mix(9,18,advance));
      const rising=Math.sin(Math.PI*advance);
      const top=mix(6+6*rising,0,smooth((t-.086)/.116));
      const rotation=yawPitch(Math.atan2(forward.x,forward.z)-side*.16,.84*(1-advance)-.09*advance);
      heel.slerp(rotation,peel).slerp(pose[k+2].rotation,join);
      tip.lerp(next,peel).lerp(pose[k+2].at,join);
      // Keep the approaching sole clear until the actual stance pin
      // takes over. The old target was sliding horizontally at floor level.
      const arriving=Math.max(gap(pose,k+2),4*clamp((strike-t)/.04));
      tip.y=soleHeight(pitch(heel))+mix(top*peel,arriving,join);
      solve(k,tip,heel);
    }
    solve(j,local,q);
    return out;
    function solve(j:number,local:Vector3,q:Pose[number]['rotation']){
      const root=pose[j].at;
      const direction=v(0,0,1).applyQuaternion(q).setY(0).normalize();
      const dest=out;
      const tip=reach(dest,j,root,local,direction,hipY-kneeY,kneeY-ankleY,v(direction.z,0,-direction.x));
      place(dest,j+2,tip,q);
      for(const k of [j,j+1]){
        const a=pose[k+1].at.clone().sub(pose[k].at).normalize();
        const b=dest[k+1].at.clone().sub(dest[k].at).normalize();
        dest[k].rotation.copy(pose[k].rotation).premultiply(yawPitch().setFromUnitVectors(a,b));
      }
    }
  };
  return Object.assign(apply,{
    braking:(s:MatchState,p:PlayerState)=>active&&brake&&serial===p.actionSerial&&
      possession===s.possessionId&&p.actionPhase>=phase&&p.actionPhase-phase<=.05
      ? smooth(((s.live-begin)/period-.88)/.36):0
  });
}
