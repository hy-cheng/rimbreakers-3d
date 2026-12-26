import {EWebAction as A,PlayPhase as P,type MatchState,type PlayerState} from '../../../../src/sim/types';
import {blendPose} from '../../../../src/render/toon/bridge';
import {clamp,Joint} from '../../../../src/render/toon/mesh';
import {place,rest,type Pose} from '../../../../src/render/toon/rig';
import type {Body} from '../../../../src/render/toon/roster';

// A release out of the low pocket can skip most of the rise keys. Finish
// that short stroke from the last actual grip. The ball is free on X-up.
export function createEarlyJumper(b:Body){
  const pocket=rest(b);
  let loaded=false,prior=0,span=0,age=0,lift=0,closing=false;
  return (s:MatchState,p:PlayerState,pose:Pose,contact:boolean,dt:number,init:boolean,height:number,moving:boolean)=>{
    if(init||dt<=0||dt>.055||s.stop||s.freeze||s.ultimate||s.oop||s.blocked||
        p.stun||p.down||s.owner!==p.index){
      loaded=false;span=0;return pose;
    }
    if(p.actionId===A.ShotGather&&s.phase===P.Carry&&contact&&p.shotCue===1&&p.actionPhase<.8){
      loaded=true;prior=p.z;span=0;lift=height;closing=moving;
      for(let j=0;j<pose.length;j++)place(pocket,j,pose[j].at,pose[j].rotation);
      return pose;
    }
    if(p.actionId!==A.Jumper||s.phase!==P.Shot||contact){
      loaded=false;span=0;return pose;
    }
    if(loaded){
      loaded=false;
      if(p.z-prior<.25)return pose;
      // The game promotes an early release straight to its jump height.
      // Start with the stance and world height that actually reached the pocket.
      if(closing)for(const joint of pocket)joint.at.y+=lift-height;
      const travel=(j:Joint)=>pocket[j].at.distanceTo(pose[j].at)*b.unit;
      const gap=Math.max(travel(Joint.RPalm),travel(Joint.LPalm));
      if(gap<.30)return pose;
      span=clamp(gap/10,.05,.105);age=0;
    }
    if(!span)return pose;
    age+=dt;
    if(age>=span){span=0;return pose;}
    return blendPose(pocket,pose,age/span);
  };
}
