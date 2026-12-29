import {Quaternion} from 'three';
import {EWebAction as A,PlayPhase as P,type MatchState} from '../../../src/sim/types';
import {Joint,smooth} from '../toon/mesh';
import type {Pose} from '../toon/rig';

type Actor={frame?:{pose:Pose;contact:boolean;guided:boolean}};

// Keep the resolved treads and transport the existing knee plane with
// the hip-to-ankle axis. Rotate each segment by the shortest arc so the
// garment keeps its original twist, including on the trailing leg.
function compress(source:Pose,depth:number){
  const pose=source.map(({at,rotation})=>({at:at.clone(),rotation:rotation.clone()}));
  for(const [i,joint] of pose.entries()){
    if(i!==Joint.RFoot&&i!==Joint.LFoot)joint.at.y-=depth;
  }
  for(const j of [Joint.RThigh,Joint.LThigh]){
    const a=source[j].at,b=source[j+1].at,c=source[j+2].at;
    const root=pose[j].at,old=c.clone().sub(a).normalize(),axis=c.clone().sub(root);
    const d=axis.length(),thigh=a.distanceTo(b),shin=b.distanceTo(c);
    if(d<=Math.abs(thigh-shin)||d>=thigh+shin)return source;
    axis.normalize();
    const pole=b.clone().sub(a);
    pole.addScaledVector(old,-pole.dot(old));
    if(pole.lengthSq()<1e-6)return source;
    pole.normalize().applyQuaternion(new Quaternion().setFromUnitVectors(old,axis));
    const run=(thigh*thigh-shin*shin+d*d)/(2*d);
    pose[j+1].at.copy(root).addScaledVector(axis,run)
      .addScaledVector(pole,Math.sqrt(Math.max(0,thigh*thigh-run*run)));
    for(const k of [j,j+1]){
      const from=source[k+1].at.clone().sub(source[k].at).normalize();
      const to=pose[k+1].at.clone().sub(pose[k].at).normalize();
      pose[k].rotation.premultiply(new Quaternion().setFromUnitVectors(from,to));
    }
  }
  return pose;
}

export function createFinishLoad(){
  let floater=false;
  let slot=-1,trip:number|undefined,last=-Infinity,landed=false,age=-1;
  function reset(){slot=-1;last=-Infinity;landed=false;age=-1;}
  function apply(s:MatchState,actors:readonly Actor[]){
    const dt=s.live-last;
    last=s.live;
    const p=s.players[s.owner],actor=actors[s.owner],frame=actor?.frame;
    if(!p||!frame||frame.contact||frame.guided||p.down||p.stun||s.stop||s.oop||s.ultimate){
      reset();return;
    }
    if(s.freeze||s.paused){
      if(slot===p.index&&trip===s.possessionId&&age>0)load(actor,frame);
      return;
    }
    // Ordinary layups can enter a box-out immediately upon landing.
    // Track their release, but only a confirmed deflection qualifies.
    const shot=s.phase===P.Shot&&(p.actionId===A.Floater||p.actionId===A.Layup_L||p.actionId===A.Layup_R);
    const drift=p.actionId<=A.Run&&(s.phase===P.Shot||s.phase===P.Loose&&s.blocked);
    if(slot!==p.index||trip!==s.possessionId||dt<0||dt>.05||!(shot||drift)){
      reset();
      if(!shot||p.z<=.25||s.possessionId===undefined)return;
      floater=p.actionId===A.Floater;
      slot=p.index;trip=s.possessionId;last=s.live;
    }
    if(p.z>.025||landed&&p.z>0){
      if(age>=0)reset();
      return;
    }
    // Only a tracked, released arc can load. A deflection can change
    // action serial while the original shooter is still descending.
    if(!floater&&!(s.blocked&&s.phase===P.Loose)){reset();return;}
    if(p.z<=0)landed=true;
    age=age<0?0:age+dt;
    if(age>=.232){reset();return;}
    load(actor,frame);
  }
  function load(actor:Actor,frame:NonNullable<Actor["frame"]>){
    // Body units scale with height. Keep the live root and the two
    // planted or swinging shoes intact. Never feed this copy into IK.
    const weight=smooth(age/.11)*(1-smooth((age-.11)/.122));
    if(weight>0)actor.frame={...frame,pose:compress(frame.pose,.60*weight)};
  }
  return {reset,apply};
}
