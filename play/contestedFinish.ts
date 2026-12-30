import {Quaternion,type Vector3} from 'three';
import {EWebAction as A,PlayPhase,WebActionFlags as F,type MatchState} from '../../sim/types';
import {Joint as J,armJoint,digitIndex,legJoint,smooth,v} from '../toon/mesh';
import {sides,type Body} from '../toon/roster';
import {soleHeight} from '../toon/shoes';
import type {Frame} from './performance';
import {refitLimb} from './pushOff';

type Actor={b:Body;frame?:Frame};
const up=v(0,1,0);

// Same order as ContestedLayup::ETake. Core selects once from the
// defender at pickup. Do not reclassify on a crossing or late switch.
const enum Take {Reverse=1,Hang,Contact,Scoop}

export function applyContestedFinish(s:MatchState,actors:readonly Actor[],ball:Vector3){
  const p=s.players[s.owner],take=p?.layContest,t=p?.layProgress;
  if(!take||t===undefined||!(t>0&&t<1)||s.phase!==PlayPhase.Carry||
     s.stop||s.blocked||s.ultimate||s.oop||s.dunkPoster||p.down||p.stun||p.scoreStyle||
     p.actionFlags&(F.Ultimate|F.Signature|F.ReleasePassed|F.Poster)||
     !(p.actionId===A.Layup_L||p.actionId===A.Layup_R||p.actionId===A.ScoopLayup))return;
  const a=actors[p.index],f=a?.frame;
  if(!f||!(f.contact||f.guided))return;
  const src=f.pose,u=a.b.unit,pose=src.map(j=>({at:j.at.clone(),rotation:j.rotation.clone()}));
  const axis=v((p.team?-1:1)*(s.courtLen/2-s.rimInset)-p.x,0,-p.y).normalize();
  const side=p.actionSide||1,lateral=v(axis.z,0,-axis.x).multiplyScalar(side);
  const rise=smooth(t/.48),exit=1-smooth((t-.55)/.45),weight=rise*exit;
  const high=smooth((t-.30)/.35)*(1-smooth((t-.68)/.32));
  // Show the back to the contest, delay the extension over length,
  // absorb a square hit or carry low on the open side.
  const reverse=take===Take.Reverse,hang=take===Take.Hang,scoop=take===Take.Scoop;
  const yaw=side*(reverse?-.75:hang?-.26:scoop?.32:-.39)*weight;
  const turn=new Quaternion().setFromAxisAngle(up,yaw);
  const center=src[J.Chest].at;
  pose[J.Spine].rotation.premultiply(new Quaternion().setFromAxisAngle(up,yaw*.44));
  pose[J.Chest].rotation.premultiply(turn);
  for(const j of [J.Neck,J.Head]){
    const follow=new Quaternion().setFromAxisAngle(up,yaw*(j===J.Head?.23:.52));
    pose[j].at.sub(src[j-1].at).applyQuaternion(follow).add(pose[j-1].at);
    pose[j].rotation.premultiply(follow);
  }

  const from=ball.clone().divideScalar(u).sub(f.origin);
  const shift=v();
  shift.addScaledVector(lateral,(reverse?-6:scoop?7:hang?2:-3)*weight)
    .addScaledVector(axis,(scoop?4:-3)*weight);
  shift.y-=hang?11*high:scoop?8*weight:reverse?5*weight:3*weight;
  // Give both hands exactly the same carry until the guide separates.
  // Limit the shift at a straight elbow instead of stretching the arm.
  shift.applyQuaternion(turn.clone().invert());
  let fraction=1;
  for(const h of sides){
    const j=armJoint(h),w=src[j+2].at;
    if(w.distanceTo(from)*u>.32)continue;
    const span=w.distanceTo(src[j+1].at)+src[j+1].at.distanceTo(src[j].at);
    const arm=w.clone().sub(src[j].at),dot=arm.dot(shift),d=shift.lengthSq();
    if(d>1e-8)fraction=Math.min(fraction,(Math.sqrt(dot*dot+d*Math.max(0,span*span-arm.lengthSq()))-dot)/d);
  }
  shift.multiplyScalar(fraction).applyQuaternion(turn);
  for(const h of sides){
    const j=armJoint(h),w=src[j+2].at;
    const grip=1-smooth((w.distanceTo(from)*u-.32)/.25);
    const rotate=(k:number)=>{
      pose[k].at.sub(center).applyQuaternion(turn).add(center);
      pose[k].rotation.premultiply(turn);
    };
    for(let k=j;k<=j+3;k++)rotate(k);
    const start=digitIndex(h,0);
    for(let k=start;k<start+19;k++)rotate(k);
    const palm=pose[j+2].at,old=palm.clone();
    if(grip>0){
      const rotated=pose.slice();
      rotated[j+1]={...pose[j+1],at:pose[j+1].at.clone()};
      rotated[j+2]={...pose[j+2],at:old};
      palm.addScaledVector(shift,grip);
      refitLimb(rotated,pose,j,0);
    }
    const delta=palm.clone().sub(old);
    pose[j+3].at.add(delta);
    for(let k=start;k<start+19;k++)pose[k].at.add(delta);
    // Draw the trailing leg up only after the shoe leaves the court.
    const leg=legJoint(h),shoe=pose[leg+2];
    const pitch=-Math.asin(v(0,0,1).applyQuaternion(shoe.rotation).y);
    const clear=(shoe.at.y+f.origin.y-soleHeight(pitch))*u;
    const tuck=high*smooth((clear-.05)/.22)*(h===side?.38:1);
    if(tuck>0){
      shoe.at.y+=tuck*(hang?10:reverse?6:3);
      shoe.at.addScaledVector(axis,-tuck*(hang?7:4));
      refitLimb(src,pose,leg,0);
    }
  }
  ball.copy(from).sub(center).applyQuaternion(turn).add(center).add(shift).add(f.origin).multiplyScalar(u);
  a.frame={...f,pose,ball:ball.clone().divideScalar(u)};
}


// A shot can switch base poses in one tick. Continue the gaze through
// release until the incoming follow-through catches up.
export function createFinishGaze(){
  let slot=-1,last=-Infinity,held=-Infinity;
  const eyes=new Quaternion();
  function reset(){slot=-1;last=-Infinity;}
  function apply(s:MatchState,actors:readonly Actor[]){
    const p=s.players[s.owner];
    if(s.stop||s.blocked||s.ultimate||s.oop||s.dunkPoster||s.rimHit||
      !(s.phase===PlayPhase.Carry||s.phase===PlayPhase.Shot)){reset();return;}
    if(p?.layContest&&!p.scoreStyle&&
       (p.actionId===A.Layup_L||p.actionId===A.Layup_R||p.actionId===A.ScoopLayup)){
      if(slot!==p.index)reset();
      slot=p.index;held=s.live;
    }
    if(slot<0)return;
    const a=actors[slot],f=a?.frame,q=s.players[slot],dt=s.live-last;
    if(!f||q.stun||q.down||s.phase===PlayPhase.Carry&&s.owner!==slot){reset();return;}
    const head=f.pose[J.Head];
    if(dt<0||dt>.07)eyes.copy(head.rotation);
    else eyes.rotateTowards(head.rotation,6.45*dt);
    last=s.live;
    if(eyes.angleTo(head.rotation)<.0001){
      if(s.live-held>.18)reset();
      return;
    }
    const pose=f.pose.slice(),neck=pose[J.Neck].at;
    const bend=eyes.clone().multiply(head.rotation.clone().invert());
    pose[J.Head]={rotation:eyes.clone(),at:head.at.clone().sub(neck).applyQuaternion(bend).add(neck)};
    a.frame={...f,pose};
  }
  return {apply,reset};
}
