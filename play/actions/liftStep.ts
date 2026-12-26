import { Quaternion } from 'three';
import { EWebAction as A, PlayPhase as P, type MatchState, type PlayerState } from '../../../sim/types';
import { ankleY, clamp, hipY, Joint, kneeY, legJoint, smooth, v } from '../../toon/mesh';
import { place, reach, type Pose } from '../../toon/rig';
import { sides, type Body } from '../../toon/roster';

// When both shoes leave a rotating plant the floor pins turn off. Carry
// the actual stagger into the rise. Keep height and release on the shot
// clock, and let the knees and heels collect under the moving hips.
export function createLiftStep(b:Body){
  const legs=sides.map(side=>({j:legJoint(side),step:v(),pole:v(),turn:new Quaternion()}));
  const goal=v(),along=v(),bend=v(),rotation=new Quaternion();
  let base:A|undefined,span=0,age=0;
  return (s:MatchState,p:PlayerState,pose:Pose,dt:number,init:boolean)=>{
    const a=p.actionId;
    // The same push-off can follow a rejection once the ball is live
    // and loose again. This path never steers a swat or its first jump.
    const chasing=s.phase===P.Loose&&s.blocked;
    if(init||dt<=0||dt>.05||s.stop||s.freeze||s.paused||s.ultimate||s.oop||s.blocked&&!chasing||p.stun||p.down){
      base=undefined;span=0;return;
    }
    const rising=a===A.ShotGather&&p.shotCue===1&&!p.lay&&s.owner===p.index&&s.phase===P.Carry;
    // A late closeout follows the loose rebound. Leave early contests
    // and the actual block response on their own takeoff.
    const board=chasing||s.phase===P.Shot&&s.playDuration!==undefined&&s.playElapsed!==undefined&&
      s.playDuration-s.playElapsed<.36;
    if(p.z<=0){
      span=0;
      // A runner can enter the same jump from a walk, stride or side step.
      // Keep the spacing from the last ground step.
      const moving=a===A.Walk||a===A.Jog||a===A.Run||a===A.Sprint||
        a===A.GuardShuffleL||a===A.GuardShuffleR;
      base=(rising||board&&(a===A.Closeout&&!chasing||moving))?a:undefined;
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
      const activeStride=base!==A.ShotGather&&base!==A.Closeout;
      const launch=base===A.ShotGather?rising:board&&a===A.Block;
      base=undefined;
      if(!launch)return;
      let stride=0;
      for(const leg of legs){
        goal.subVectors(pose[leg.j+2].at,pose[Joint.Hip].at);
        stride=Math.max(stride,goal.sub(leg.step).setY(0).length()*b.unit);
      }
      // Allow a normal recovery swing. Bridge a large change of base.
      if(stride<(activeStride ? .235 : .15))return;
      // The first airborne frames of a turning stride continue to rotate
      // away from the post. Let the airborne base settle before rejoining.
      span=activeStride ? clamp(stride/4,.105,.14) : clamp(stride/4.4,.068,.135);
      age=0;
    }
    if(!span)return;
    age+=dt;
    // A rebound claim can replace the reach in the first airborne tick.
    // Finish the leg recovery while the upper body makes the catch.
    if(age>=span||(!rising&&a!==A.Block&&a!==A.ReboundGrab)){span=0;return;}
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
