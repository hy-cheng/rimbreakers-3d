import {Quaternion,type Vector3} from 'three';
import {EWebAction as A,PlayPhase as P,WebActionFlags as F,type MatchState} from '../../../sim/types';
import {armJoint,armLength,foreLength,hipY,kneeY,ankleY,Joint as J,legJoint,smooth,v} from '../../toon/mesh';
import {along,grip,reach,torso,yawPitch} from '../../toon/rig';
import {sides,type Body,type Side} from '../../toon/roster';
import {soleHeight} from '../../toon/shoes';
import type {Frame} from '../performance';
import {toeOffset} from './postShot';
import {dreamShakeDefender,dreamShakeUltimate,shakeTiming} from './dreamShakeUltimate';

type Actor={frame?:Frame;b:Body};

// d7fd708's planted fake, without the automatically chained shot.
// Complete the second fake and return both hands before the next move.
function fake(actor:Actor,ball:Vector3,radius:number,rim:number,sign:Side,center:Vector3,age:number,span:number){
  const frame=actor.frame!,{b}=actor,u=b.unit,origin=frame.origin;
  const t=Math.min(55,age*55/(span-14)),k=Math.max(0,age-span+14);
  const w=smooth(age/13)*(1-smooth(k/14));
  const legWeight=1-smooth(k/14);
  if(w<=0)return;
  const pose=frame.pose.map(q=>({at:q.at.clone(),rotation:q.rotation.clone()}));
  const at=(x:number,y:number,z:number)=>v(sign*x,y,z).applyAxisAngle(v(0,1),rim).add(center).sub(origin);
  const wind=smooth((t-14)/18),open=smooth((t-33)/22);
  const raise=smooth((t-1)/11)*(1-smooth((t-13)/10));
  const second=smooth((t-43)/12);
  const high=(raise+second)*(1-smooth(k/10));
  const load=smooth((t-21)/10)*(1-smooth((t-33)/11))*(1-smooth(k/10));
  const body=1.02+1.67*wind-2.55*open;
  const chest=1.04+1.75*smooth((t-11)/18)-2.75*smooth((t-31)/21);
  const pitch=.25-.23*high+.19*load;
  const pelvis=pose[J.Hip].rotation.slerp(yawPitch(rim+sign*body,pitch*.43),w);
  const ribs=pose[J.Chest].rotation.slerp(yawPitch(rim+sign*chest,pitch,sign*.14*load),w);
  const gaze=pose[J.Head].rotation.slerp(yawPitch(rim+sign*(chest*.8-.08*high),.07-.25*high),w);
  const hip=pose[J.Hip].at.lerp(at(-3-5*wind+10*open,
    40+6*high-6*load,-9-4*load+2*open),w);
  const legs=sides.map(side=>{
    const pivot=side===-sign,j=legJoint(side),foot=pose[j+2];
    const angle=rim+sign*(pivot?.65*body-.16:body+.16);
    const roll=pivot?.12+.31*load:.1;
    const swing=5*Math.sin(Math.PI*wind)+7*Math.sin(Math.PI*open);
    const lift=pivot?0:swing;
    const toe=pivot?at(-7,0,-2):at(6-29*wind+42*open,0,-10-3*wind+16*open);
    const ankle=toe.addScaledVector(v(Math.sin(angle),0,Math.cos(angle)),-toeOffset(roll));
    const entry=smooth((t+k-(pivot?0:6))/7);
    const weight=entry*legWeight;
    ankle.y=soleHeight(roll)+lift-origin.y;
    foot.at.lerp(ankle,weight);foot.rotation.slerp(yawPitch(angle,roll),weight);
    foot.at.y+=5*Math.sin(Math.PI*entry);
    const offset=v(side*b.hip,0,0).applyQuaternion(pelvis);
    const reachSpan=hipY-ankleY-.1,delta=foot.at.clone().sub(hip).sub(offset);
    hip.y=Math.min(hip.y,foot.at.y-offset.y+Math.sqrt(Math.max(0,reachSpan*reachSpan-delta.x**2-delta.z**2)));
    return {j,foot,offset,angle,weight};
  });
  torso(pose,hip,pelvis,ribs,gaze);
  for(const {j,foot,offset,angle,weight} of legs){
    const old=pose[j+1].at.clone().sub(pose[j].at).normalize();
    const pole=old.lerp(v(0,0,1).applyAxisAngle(v(0,1),angle),weight).normalize();
    foot.at.copy(reach(pose,j,hip.clone().add(offset),foot.at,pole,hipY-kneeY,kneeY-ankleY,v(pole.z,0,-pole.x)));
  }
  const socket=ball.clone().multiplyScalar(1/u).sub(origin);
  socket.lerp(along(pose[J.Chest],sign*(5-3*high),-13+37*high-2*load,19),w);
  for(const side of sides){
    const j=armJoint(side),root=along(pose[J.Chest],side*b.shoulder,5.3);
    const n=v(-side,.23*high,.48).normalize().applyQuaternion(ribs);
    const fingers=v(0,.52*high-.18,1).applyQuaternion(ribs).projectOnPlane(n).normalize();
    const target=socket.clone().addScaledVector(n,-radius/u-1.16).addScaledVector(fingers,-3.74);
    target.lerp(pose[j+2].at,1-w);
    const pole=v(side*.78,-1,-.35).applyQuaternion(ribs);
    const wrist=reach(pose,j,root,target,pole,armLength,foreLength,v(1,0,0).applyQuaternion(ribs));
    const hand=pose[j+2].rotation;
    fingers.lerp(v(0,-1).applyQuaternion(hand),1-w);
    n.lerp(v(0,0,1).applyQuaternion(hand),1-w);
    grip(pose,j,wrist,fingers,n,.22,.76,{center:socket,radius:radius/u});
  }
  ball.copy(socket).add(origin).multiplyScalar(u);
  actor.frame={...frame,pose,ball:ball.clone().multiplyScalar(1/u)};
}

// BBQ Chicken is authored as one attacker/defender pair in rim space.
// Keep the common ground mark even when the two rigs have different scales.
export function createDreamShake(){
  let index=-1,partner=-1,last=-Infinity,end=-Infinity,side:Side=1;
  const base=v(),yaw=new Quaternion(),release=v(),offset=v();
  let released=false;
  function reset(){index=partner=-1;last=end=-Infinity;released=false;}
  function apply(s:MatchState,actors:readonly Actor[],ball:Vector3,radius:number){
    if(s.live<last||s.live-last>.08||s.stop||s.blocked||s.oop)reset();
    last=s.live;
    const p=s.players[s.owner];
    if(!p||p.down||p.stun||s.stop||s.blocked||s.oop)return reset();
    const span=Math.round(p.actionSpan*60),age=p.actionAge*60;
    const post=s.phase===P.Carry&&p.actionId===A.PumpFake&&(p.actionFlags&F.Signature);
    if(post){
      const rim=Math.atan2((p.team?-1:1)*(s.courtLen/2-s.rimInset)-p.x,-p.y);
      const actor=actors[p.index],hand=p.actionSide<0?-1:1;
      if(!actor?.frame)return reset();
      if(span===80||span===65&&(p.ultName==='Skyhook'||p.ultName==='Fade to Black')){
        reset();
        return fake(actor,ball,radius,rim,hand,v(p.x,0,p.y).multiplyScalar(1/actor.b.unit),age,span);
      }
      if(span!==143||p.ultName!=='BBQ Chicken')return reset();
      base.set(p.x,0,p.y);yaw.setFromAxisAngle(v(0,1),rim);
      index=p.index;partner=p.actionPartner;side=hand;
      end=s.live+(span-age)/60;released=false;
    }else if(index<0||s.owner!==index||s.phase!==P.Shot)return reset();
    const t=post?age+shakeTiming.post:shakeTiming.release+Math.max(0,(s.live-end)*60);
    if(t>=shakeTiming.end)return reset();
    const w=smooth((t-shakeTiming.post)/12)*(1-smooth((t-shakeTiming.land)/24));
    function place(actor:Actor,pose:Frame['pose'],weight=w){
      const f=actor.frame!;
      const origin=base.clone().multiplyScalar(1/actor.b.unit).sub(f.origin);
      for(const [j,q] of pose.entries()){
        q.at.applyQuaternion(yaw).add(origin).lerp(f.pose[j].at,1-weight);
        q.rotation.premultiply(yaw).slerp(f.pose[j].rotation,1-weight);
      }
      actor.frame={...f,pose};
    }
    const a=actors[index];
    if(!a?.frame)return reset();
    const move=dreamShakeUltimate(a.b,t,side);
    place(a,move.pose);
    const d=actors[partner];
    // The defender has already landed at 96. Bring their feet back to
    // the live court during the scoop, before even a short shot reaches the rim.
    if(d?.frame&&s.players[partner]?.team!==p.team)
      place(d,dreamShakeDefender(d.b,t,side),w*(1-smooth((t-99)/28)));
    if(post&&move.ball){
      ball.lerp(move.ball.applyQuaternion(yaw).multiplyScalar(a.b.unit).add(base),w);
      release.copy(ball);
      a.frame={...a.frame,ball:ball.clone().multiplyScalar(1/a.b.unit)};
    }else if(!post&&!s.rimHit){
      if(!released){offset.subVectors(release,ball);released=true;}
      ball.addScaledVector(offset,1-smooth((t-shakeTiming.release)/12));
    }
  }
  return {apply,reset};
}
