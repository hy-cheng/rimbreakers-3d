import {Quaternion,type Vector3} from 'three';
import {EWebAction as A,PlayPhase,WebActionFlags as F,type MatchState} from '../../sim/types';
import {Joint as J,armJoint,clamp,digitIndex,legJoint,smooth,v} from '../toon/mesh';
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

// Latch the open lane at pickup. A defender sliding underneath during
// the hang must not cause another hand change at the top of the jump.
export function createShieldFinish(){
  let slot=-1,serial=-1,last=-Infinity,held=-Infinity,side=1,load=0;
  const forward=v(),out=v(),offset=v();
  let releaseY=0;
  function reset(){slot=-1;last=-Infinity;offset.setScalar(0);}
  function apply(s:MatchState,actors:readonly Actor[],ball:Vector3){
    const p=s.players[s.owner],a=actors[s.owner],f=a?.frame;
    if(!p||!f||s.stop||s.blocked||s.rimHit||s.ultimate||s.dunkPoster||s.oop||
      p.stun||p.down||p.scoreStyle||p.actionFlags&(F.Ultimate|F.Signature|F.Poster))return reset();
    const carry=s.phase===PlayPhase.Carry;
    if(s.live<last||s.live-last>.07)reset();
    if(carry){
      if(!(p.actionId===A.Layup_L||p.actionId===A.Layup_R)||
         !(p.layContest===Take.Hang||p.layContest===Take.Contact)||!p.layProgress||
         !(f.contact||f.guided)||p.actionFlags&F.ReleasePassed)return reset();
      if(slot!==p.index||serial!==p.actionSerial){
        forward.set((p.team?-1:1)*(s.courtLen/2-s.rimInset)-p.x,0,-p.y).normalize();
        if(!forward.lengthSq())forward.set(p.faceX,0,p.faceY).normalize();
        out.set(-forward.z,0,forward.x);
        let near=1.7,guard;
        for(const q of s.players){
          if(q.team===p.team||q.down)continue;
          const d=Math.hypot(q.x-p.x,q.y-p.y);
          if(d<near){near=d;guard=q;}
        }
        if(!guard)return reset();
        const lateral=(guard.x-p.x)*out.x+(guard.y-p.y)*out.z;
        // Under the backboard a square rim angle can hide a clear
        // pressure side relative to the incoming stride.
        const flank=Math.abs(lateral)<.025?(guard.y-p.y)*p.faceX-(guard.x-p.x)*p.faceY:lateral;
        side=Math.abs(flank)<1e-5?p.actionSide||1:flank<0?1:-1;
        out.multiplyScalar(side);
        const h=actors[guard.index].b.height;
        load=clamp(.5+(h-a.b.height)/(.29*(h+a.b.height)));
        slot=p.index;serial=p.actionSerial;
      }
      held=s.live;
    }else if(s.phase!==PlayPhase.Shot||slot!==p.index||s.live-held>.24)return reset();
    last=s.live;
    const t=carry?p.layProgress!:1,age=s.live-held;
    const recover=1-smooth((age-.025)/.21);
    const brace=smooth(t/.27)*(1-smooth((t-.27)/.25));
    const lean=smooth((t-.24)/.40)*(1-.34*smooth((t-.78)/.22))*recover;
    const sweep=smooth((t-.16)/.42)*recover,lift=smooth((t-.59)/.43);
    const src=f.pose,u=a.b.unit,pose=src.map(j=>({at:j.at.clone(),rotation:j.rotation.clone()}));
    const trunk=src[J.Head].at.clone().sub(src[J.Hip].at).normalize();
    const angle=(5+30*load)*Math.PI/180;
    const target=up.clone().multiplyScalar(Math.cos(angle)).addScaledVector(out,Math.sin(angle));
    const tilt=new Quaternion().slerp(new Quaternion().setFromUnitVectors(trunk,target),lean);
    const turn=new Quaternion().setFromAxisAngle(trunk,-side*(.16+.38*load)*(brace+.55*lean));
    const shoulder=tilt.clone().multiply(turn);
    // Roll over the pelvis, keeping the support chain and sight line intact.
    for(const j of [J.Spine,J.Chest,J.Neck,J.Head]){
      pose[j].at.sub(src[j-1].at).applyQuaternion(shoulder).add(pose[j-1].at);
      pose[j].rotation.premultiply(new Quaternion().slerp(shoulder,j===J.Head?.12:j===J.Neck?.42:j===J.Spine?.62:1));
    }
    const from=ball.clone().divideScalar(u).sub(f.origin);
    for(const h of sides){
      const j=armJoint(h),shoot=h===-side,root=pose[j].at,wrist=pose[j+2].at;
      root.sub(src[J.Chest].at).applyQuaternion(shoulder).add(pose[J.Chest].at);
      const reach=src[j].at.distanceTo(src[j+1].at)+src[j+1].at.distanceTo(src[j+2].at);
      const grip=v();
      if(shoot){
        // Scoop out under the ball, then extend up and back toward the rim.
        const ray=out.clone().multiplyScalar((.56+.36*load)*Math.cos(lift*1.65))
          .addScaledVector(forward,.58+(.39-.59*load)*lift).addScaledVector(up,Math.sin(lift*1.88-.31));
        wrist.lerp(ray.setLength(reach*(.77+.21*lift)).add(root),sweep);
        grip.copy(up).multiplyScalar(.82+.18*lift).addScaledVector(forward,.52-.33*lift)
          .addScaledVector(out,-.25).setLength(.166/u);
      }else{
        // Keep the inside forearm bent and close rather than pushing off.
        wrist.lerp(root.clone().addScaledVector(forward,reach*.51)
          .addScaledVector(up,-reach*.35).addScaledVector(out,reach*.19),sweep);
      }
      // Catch the final live dribble with the nearer hand before the
      // transfer. The two-link solve still limits a fully extended arm.
      if(carry&&t<.24){
        const gap=wrist.distanceTo(from)*u;
        const other=src[armJoint(h===1?-1:1)+2].at.distanceTo(from)*u;
        const meet=smooth((other-gap+.22)/.22)*(1-smooth((t-.15)/.09));
        if(gap>.19)wrist.lerp(from,meet*(1-.19/gap));
      }
      refitLimb(src,pose,j,0);
      const rotate=new Quaternion();
      if(shoot){
        const fingers=src[j+3].at.clone().sub(src[j+2].at).normalize();
        const aim=forward.clone().addScaledVector(up,.35+.65*lift).addScaledVector(out,-.28).normalize();
        rotate.slerp(new Quaternion().setFromUnitVectors(fingers,aim),sweep);
        if(carry){
          const next=from.clone().lerp(wrist.clone().add(grip),smooth((t-.17)/.25));
          offset.copy(next).sub(from).multiplyScalar(u);
          ball.add(offset);
          releaseY=ball.y;
        }
      }
      pose[j+2].rotation.premultiply(rotate);
      const move=(k:number)=>{
        pose[k].at.sub(src[j+2].at).applyQuaternion(rotate).add(wrist);
        pose[k].rotation.premultiply(rotate);
      };
      move(j+3);
      const start=digitIndex(h,0);
      for(let k=start;k<start+19;k++)move(k);
    }
    // Blend the visible release socket into the original flight. Core
    // still owns the shot, block and rim clocks.
    if(!carry){
      ball.addScaledVector(offset,1-smooth(age/.19));
      // The simulated socket can be below a tall finisher's palm.
      // Preserve upward separation until the free arc clears the hand.
      const rise=releaseY+.135*(1-Math.exp(-age/.05));
      ball.y+=Math.max(0,rise-ball.y)*(1-smooth((age-.08)/.10));
    }
    a.frame={...f,pose,...(carry?{ball:ball.clone().divideScalar(u)}:{})};
  }
  return {apply,reset};
}
