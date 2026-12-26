import { Quaternion } from 'three';
import { EWebAction as A, PlayPhase as P, type MatchState, type PlayerState } from '../../../../src/sim/types';
import { ankleY, clamp, hipY, Joint, kneeY, legJoint, smooth, v } from '../../../../src/render/toon/mesh';
import { place, reach, type Pose } from '../../../../src/render/toon/rig';
import { sides, type Body } from '../../../../src/render/toon/roster';

// When both shoes leave a rotating plant the floor pins turn off. Carry
// the actual stagger into the rise. Keep height and release on the shot
// clock, and let the knees and heels collect under the moving hips.
export function createLiftStep(b:Body){
  const legs=sides.map(side=>({j:legJoint(side),step:v(),pole:v(),turn:new Quaternion()}));
  const goal=v(),along=v(),bend=v(),rotation=new Quaternion();
  let base:A|undefined,span=0,age=0;
  return (s:MatchState,p:PlayerState,pose:Pose,dt:number,init:boolean)=>{
    const a=p.actionId;
    if(init||dt<=0||dt>.05||s.stop||s.freeze||s.paused||s.ultimate||s.oop||s.blocked||p.stun||p.down){
      base=undefined;span=0;return;
    }
    const rising=a===A.ShotGather&&p.shotCue===1&&!p.lay&&s.owner===p.index&&s.phase===P.Carry;
    // A late closeout follows the loose rebound. Leave early contests
    // and the actual block response on their own takeoff.
    const board=s.phase===P.Shot&&s.playDuration!==undefined&&s.playElapsed!==undefined&&
      s.playDuration-s.playElapsed<.36;
    if(p.z<=0){
      span=0;
      base=(rising||board&&a===A.Closeout)?a:undefined;
      if(base===undefined)return;
      for(const leg of legs){
        const j=leg.j,shoe=pose[j+2];
        leg.step.subVectors(shoe.at,pose[Joint.Hip].at);
        leg.pole.subVectors(pose[j+1].at,pose[j].at);
        leg.turn.copy(shoe.rotation);
      }
      return;
    }
    if(base!==undefined){
      const launch=base===A.ShotGather?rising:board&&a===A.Block;
      base=undefined;
      if(!launch)return;
      let stride=0;
      for(const leg of legs){
        goal.subVectors(pose[leg.j+2].at,pose[Joint.Hip].at);
        stride=Math.max(stride,goal.sub(leg.step).setY(0).length()*b.unit);
      }
      if(stride<.15)return;
      span=clamp(stride/4.4,.068,.135);
      age=0;
    }
    if(!span)return;
    age+=dt;
    if(age>=span||(!rising&&a!==A.Block)){span=0;return;}
    const t=smooth(age/span);
    for(const leg of legs){
      const j=leg.j,foot=pose[j+2],root=pose[j].at;
      goal.addVectors(pose[Joint.Hip].at,leg.step).lerp(foot.at,t);
      if(rising)goal.y=foot.at.y;
      bend.subVectors(pose[j+1].at,root).lerp(leg.pole,1-t);
      rotation.copy(leg.turn).slerp(foot.rotation,t);
      along.set(1,0,0).applyQuaternion(rotation);
      const at=reach(pose,j,root,goal,bend,hipY-kneeY,kneeY-ankleY,along);
      place(pose,j+2,at,rotation);
    }
  };
}
