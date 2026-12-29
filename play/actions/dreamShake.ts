import {Quaternion,type Vector3} from 'three';
import {EWebAction as A,PlayPhase as P,WebActionFlags as F,type MatchState} from '../../../sim/types';
import {armJoint,armLength,foreLength,hipY,kneeY,ankleY,Joint as J,legJoint,mix,smooth,v,wrap} from '../../toon/mesh';
import {along,grip,reach,torso,yawPitch} from '../../toon/rig';
import {sides,type Body,type Side} from '../../toon/roster';
import {soleHeight} from '../../toon/shoes';
import type {Frame} from '../performance';
import {toeOffset} from './postShot';
import {ScoreStyle,scoringStyle} from './scoringStyle';

// tt-7604537181977316626, F39-96. Shoulder span reverses twice while
// the free ankle crosses the post (+56, -84, +97 px at F45,71,92).
// Retarget those landmarks to a toe-centred arc, not screen translation.
type Actor={frame?:Frame;b:Body};
export function createDreamShake(){
  let last=-Infinity,queued=-1,owner=-1,start=0,rim=0,sign:Side=1;
  let shot=-1;
  const center=v(),eyes=new Quaternion();
  function reset(){last=-Infinity;queued=owner=shot=-1;}
  function apply(s:MatchState,actors:readonly Actor[],ball:Vector3,radius:number){
    const p=s.players[s.owner],dt=s.live-last;
    if(dt<0||dt>.05)reset();
    last=s.live;
    if(!p||s.phase!==P.Carry||s.stop||s.blocked||s.ultimate||s.oop||
      p.stun||p.down||p.actionFlags&(F.Ultimate|F.ReleasePassed)){
      reset();return;
    }
    const a=p.actionId,actor=actors[p.index],frame=actor.frame;
    if(!frame)return;
    const {b}=actor,u=b.unit,origin=frame.origin;
    if(queued===p.index&&a===A.PumpFake){
      const dx=(p.team?-1:1)*(s.courtLen/2-s.rimInset)-p.x;
      if(Math.hypot(dx,p.y)<=4){
        owner=p.index;start=s.live;shot=-1;
        rim=Math.atan2(dx,-p.y);
        sign=wrap(Math.atan2(p.faceX,p.faceY)-rim)>0?1:-1;
        center.set(p.x/u,0,p.y/u);
      }
    }
    queued=a===A.Fadeaway&&scoringStyle(p)===ScoreStyle.PostTurn&&p.actionAge===0?p.index:-1;
    if(queued>=0)eyes.copy(frame.pose[J.Head].rotation);
    if(owner<0)return;
    if(owner!==p.index||!(a===A.PumpFake||a===A.TT_Hold||a===A.ShotGather)||
      shot>=0&&a!==A.ShotGather||Math.hypot(p.x-center.x*u,p.y-center.z*u)>.25){
      owner=-1;return;
    }
    if(a===A.ShotGather&&shot<0)shot=s.live;
    // The held fake clock clamps, then restarts on the read. Keep pivot
    // time continuous. A fast second press abbreviates the fake.
    const t=60*((shot<0?s.live:shot)-start),k=shot<0?0:60*(s.live-shot);
    const w=smooth((t+k)/13)*(1-smooth((k-23)/10));
    const legWeight=1-smooth((k-30)/8);
    if(legWeight<=0){if(shot>=0)owner=-1;return;}
    const pose=frame.pose.map(q=>({at:q.at.clone(),rotation:q.rotation.clone()}));
    const at=(x:number,y:number,z:number)=>v(sign*x,y,z).applyAxisAngle(v(0,1),rim).add(center).sub(origin);
    const wind=smooth((t-14)/18),open=smooth((t-33)/22);
    const raise=smooth((t-1)/11)*(1-smooth((t-13)/10));
    const second=smooth((t-43)/12);
    const high=(raise+second)*(1-smooth(k/10));
    const load=smooth((t-21)/10)*(1-smooth((t-33)/11))*(1-smooth(k/10));
    // F103-125. Plant the stepping shoe before the old heel leaves,
    // brake over it, then extend into the live gather and two-foot jump.
    const cross=smooth((k-5)/12),dip=smooth(k/10)*(1-smooth((k-17)/11));
    const rise=smooth((k-18)/12),pass=smooth((k-15)/9);
    const arc=1.02+1.67*wind-2.55*open;
    const full=smooth((t-38)/16),turn=mix(smooth(k/24),cross,full);
    const body=mix(arc,-.59*full,turn)+.51*rise*full;
    const chest=mix(1.04+1.75*smooth((t-11)/18)-2.75*smooth((t-31)/21),-.89*full,turn)+.84*rise*full;
    const pitch=.25-.23*high+.19*load+.4*dip;
    const pelvis=pose[J.Hip].rotation.slerp(yawPitch(rim+sign*body,pitch*.43),w);
    const ribs=pose[J.Chest].rotation.slerp(yawPitch(rim+sign*chest,pitch,sign*(.14*load-.14*dip)),w);
    const gaze=pose[J.Head].rotation.slerp(yawPitch(rim+sign*(chest*.8-.08*high),.07-.25*high+.16*dip),w);
    eyes.rotateTowards(gaze,6.45*Math.max(0,dt));
    gaze.copy(eyes);
    const hip=pose[J.Hip].at.lerp(at(-3-5*wind+10*open-6*dip+3*pass,
      40+6*high-6*load-6*dip+9*rise,-9-4*load+2*open+8*pass),w);
    const legs=sides.map(side=>{
      const pivot=side===-sign,j=legJoint(side),foot=pose[j+2];
      const angle=rim+sign*(pivot?.65*body-.16:body+.16);
      const roll=pivot?.12+.31*load+.52*pass:.1+.52*rise;
      // Finish any interrupted swing on the new plant before lifting the pivot.
      const swing=5*Math.sin(Math.PI*wind)+7*Math.sin(Math.PI*open);
      const lift=pivot?6*rise:swing*(1-cross)+8*Math.sin(Math.PI*cross);
      const toe=pivot?at(-7,0,-2):at(mix(6-29*wind+42*open,1,cross),0,mix(-10-3*wind+16*open,14,cross));
      const ankle=toe.addScaledVector(v(Math.sin(angle),0,Math.cos(angle)),-toeOffset(roll));
      const entry=smooth((t+k-(pivot?0:6))/7);
      const weight=entry*legWeight;
      ankle.y=soleHeight(roll)+lift-origin.y;
      if(k>30)ankle.y=Math.max(ankle.y,foot.at.y);
      foot.at.lerp(ankle,weight);foot.rotation.slerp(yawPitch(angle,roll),weight);
      foot.at.y+=5*Math.sin(Math.PI*entry);
      const offset=v(side*b.hip,0,0).applyQuaternion(pelvis);
      const span=hipY-ankleY-.1,delta=foot.at.clone().sub(hip).sub(offset);
      hip.y=Math.min(hip.y,foot.at.y-offset.y+Math.sqrt(Math.max(0,span*span-delta.x**2-delta.z**2)));
      return {j,foot,offset,angle,weight};
    });
    torso(pose,hip,pelvis,ribs,gaze);
    for(const {j,foot,offset,angle,weight} of legs){
      const old=pose[j+1].at.clone().sub(pose[j].at).normalize();
      const pole=old.lerp(v(0,0,1).applyAxisAngle(v(0,1),angle),weight).normalize();
      foot.at.copy(reach(pose,j,hip.clone().add(offset),foot.at,pole,hipY-kneeY,kneeY-ankleY,v(pole.z,0,-pole.x)));
    }
    if(w<=0){actor.frame={...frame,pose};return;}
    const socket=ball.clone().multiplyScalar(1/u).sub(origin);
    socket.lerp(along(pose[J.Chest],sign*(5-3*high-10*dip),-13+37*high-2*load+27*rise,19),w);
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
  return {apply,reset};
}
