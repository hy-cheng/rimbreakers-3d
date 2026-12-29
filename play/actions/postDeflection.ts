import { EWebAction as A, PlayPhase as P, WebActionFlags as F, type MatchState, type PlayerState } from '../../../sim/types';
import type { Quaternion, Vector3 } from 'three';
import type { Side } from '../../toon/roster';
import { smooth, armJoint, armLength, foreLength, v } from '../../toon/mesh';
import type { Pose } from '../../toon/rig';
import { scoringStyle, ScoreStyle } from './scoringStyle';

// The shot has already left the hand. A deflection can relabel the shooter
// as a walker while the native jump continues. Carry only the body's shape,
// relative to its native lift, never the shot, its socket or its target.
export function createPostDeflection(unit:number,
  blendPose:typeof import('../../toon/bridge').blendPose,
  carryPalm:(pose:Pose,side:Side,to:Vector3,delta:Quaternion)=>void){
  let actor=-1,order:number|undefined,previous=0,start=0;
  let from:Pose|undefined;
  const arc:Quaternion[]=[];
  let progress=0;
  const forward=v();
  return {
    begin(s:MatchState,p:PlayerState,last:Pose,reset:boolean){
      const eligible=!s.stop&&!s.ultimate&&!s.oop&&!p.down&&!p.stun&&
        s.owner===p.index&&Number.isFinite(s.possessionId)&&p.z>0&&Number.isFinite(p.z);
      const walking=p.actionId===A.Idle||p.actionId>=A.Walk&&p.actionId<=A.Sprint;
      if(!reset&&eligible&&walking&&s.phase===P.Loose&&s.blocked&&s.actor!==p.index&&
          p.index===actor&&s.possessionId===order){
        if(!from){
          from=last.map(j=>({at:j.at.clone(),rotation:j.rotation.clone()}));
          start=p.z;
          arc.length=0;
          progress=0;
          forward.set(p.faceX,0,p.faceY);
        }
        for(const j of from)j.at.y+=(p.z-previous)/unit;
        previous=p.z;
        return true;
      }
      from=undefined;
      const released=eligible&&s.phase===P.Shot&&!s.blocked&&p.actionId===A.Fadeaway&&
        scoringStyle(p)===ScoreStyle.PostTurn&&!!(p.actionFlags&F.ReleasePassed);
      actor=released?p.index:-1;
      order=s.possessionId;
      previous=p.z;
      return false;
    },
    // Advance on actual descent. A stopped simulation holds the exact
    // reaction pose. The live locomotion solver owns the landing.
    fit(live:Pose){
      if(!from)return live;
      const weight=smooth(Math.sqrt(Math.max(0,1-previous/start)));
      const fit=blendPose(from,live,weight);
      if(fit===from||fit===live)return fit;
      // The raised hand and the returning hand can lie on opposite
      // sides of the shoulder. Swing the empty arm through the arc,
      // rather than drawing a chord through the shoulder socket.
      // The walk target itself can change direction as the player
      // decelerates. Admit that change in proportion to the remaining
      // descent, meeting the live arm exactly at touchdown.
      const take=1-((1-weight)/(1-progress))**2;
      progress=weight;
      const local=(pose:Pose,j:number)=>pose[j-1].rotation.clone().invert().multiply(pose[j].rotation);
      for(const side of [-1,1] as const){
        const j=armJoint(side),upper=fit[j],fore=fit[j+1];
        // An overhead reach is almost antipodal to a resting arm.
        // Choose the forward sweep at entry and keep that branch through
        // the moving target's half-turn, even if its quaternion flips sign.
        const initial=from[j].rotation;
        const q=live[j].rotation.clone().multiply(initial.clone().invert());
        const axis=v(q.x,q.y,q.z).normalize();
        const sweep=axis.clone().cross(v(0,-1,0).applyQuaternion(initial));
        const reverse=arc[j]?q.dot(arc[j])<0:Math.abs(q.w)<.35?sweep.dot(forward)<0:q.w<0;
        if(reverse)q.set(-q.x,-q.y,-q.z,-q.w);
        if(arc[j])q.copy(arc[j].slerp(q,take));
        arc[j]=q;
        axis.set(q.x,q.y,q.z).normalize();
        upper.rotation.setFromAxisAngle(axis,2*weight*Math.acos(Math.max(-1,Math.min(1,q.w)))).multiply(initial);
        fore.at.set(0,-armLength,0).applyQuaternion(upper.rotation).add(upper.at);
        const target=local(live,j+1);
        arc[j+1]=arc[j+1]?.slerp(target,take)??target;
        fore.rotation.copy(upper.rotation).multiply(local(from,j+1).slerp(arc[j+1],weight));
        const wrist=v(0,-foreLength,0).applyQuaternion(fore.rotation).add(fore.at);
        const hand=fore.rotation.clone().multiply(local(from,j+2).slerp(local(live,j+2),weight));
        carryPalm(fit,side,wrist,hand.multiply(fit[j+2].rotation.clone().invert()));
      }
      return fit;
    }
  };
}
