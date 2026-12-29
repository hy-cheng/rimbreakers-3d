import type {Vector3} from 'three';
import { EWebAction as A, PlayPhase as P, WebActionFlags as F, type MatchState, type PlayerState } from '../../../sim/types';
import { armJoint, Joint, legJoint, smooth, v, wrap } from '../../toon/mesh';
import { soleHeight } from '../../toon/shoes';
import type { Pose } from '../../toon/rig';
import type { Side } from '../../toon/roster';
import { scoringStyle, ScoreStyle } from './scoringStyle';

import { createPostPhase,createPostShot,loadedSide,toeOffset } from './postShot';

export function createPostTurn(){
  let phase=createPostPhase();
  let airborne:ReturnType<typeof createPostShot>|undefined;
  let winding=0,seat=0,plant:Side=1,hold=0,pivot=0,late=false;
  let active=false,ready=false,seen=false,face=0;
  let backed=false,shake=false;
  return (s:MatchState,p:PlayerState,last:Pose,dt:number,release?:number,origin=v(),previousBall?:Vector3,unit=1)=>{
    if(!Number.isFinite(release)||!release||release<=0)release=undefined;
    const carry=s.phase===P.Carry&&!(p.actionFlags&F.ReleasePassed);
    const shot=s.phase===P.Shot&&!!(p.actionFlags&F.ReleasePassed);
    const live=s.owner===p.index&&!s.stop&&!s.blocked&&!s.oop&&!s.ultimate&&!s.freeze&&
      !s.paused&&!p.down&&!p.stun&&!(p.actionFlags&F.Ultimate);
    const styled=p.actionId===A.Fadeaway&&scoringStyle(p)===ScoreStyle.PostTurn;
    const fromPost=ready;
    const established=backed;
    const start=fromPost||(!seen&&p.hold>0);
    // A cold driver has no wrist history until its first sample completes.
    // Driver init starts fresh. A live interruption must still disarm
    // this fade, but a skipped sample within the driver window keeps
    // the hand and uses the current hold, facing and release clocks.
    seen=styled&&(seen||!live||shot||dt!==0&&(fromPost||p.hold>0));
    ready=live&&carry&&!p.air&&p.z<.04&&(p.actionId===A.PostBackDown||p.actionId===A.ElbowSeal);
    backed=ready&&p.actionId===A.PostBackDown&&p.actionAge>=.2-1e-6;
    if(ready)face=Math.atan2(p.faceX,p.faceY);
    const valid=Number.isFinite(p.actionAge)&&p.actionAge>=0&&Number.isFinite(p.actionPhase)&&
      Number.isFinite(p.hold)&&p.hold>=0&&(!shot||Number.isFinite(p.actionSpan)&&p.actionSpan>0);
    if(!valid||!live||!(dt>0&&dt<=.32)||!styled||
       !(carry||shot)||carry&&(active&&phase.fired||p.actionAge===0&&(p.air||p.z>.04))){
      active=false;airborne=undefined;
      return;
    }
    // Web owns the turn. Age waits at zero while hold and facing advance.
    if(start){
      if(!carry||p.actionAge>0&&!(p.hold>0))return;
      phase=createPostPhase();airborne=undefined;
      const {feet,palms,hands,base,pickup,support}=phase.entry;
      late=p.actionAge>0||!fromPost;
      shake=established&&!late;
      active=true; hold=p.hold;
      pivot=late?1:0; winding=0;

      const gap=last[legJoint(1)+2].at.y-last[legJoint(-1)+2].at.y;
      const delta=wrap(Math.atan2(p.faceX,p.faceY)-face);
      plant=Math.abs(gap)>1?(gap<0?1:-1):(delta>0?1:-1);

      base.copy(origin);
      const rib=last[Joint.Chest];
      pickup.copy(previousBall??origin).sub(origin).sub(rib.at).applyQuaternion(rib.rotation.clone().invert());

      seat=last[Joint.Hip].at.y;

      support.copy(last[legJoint(plant)+2].at).setY(0).clampLength(0,12);
      for(const side of [-1,1] as const){
        const i=side>0?1:0,shoe=last[legJoint(side)+2],foot=feet[i];
        const direction=v(0,0,1).applyQuaternion(shoe.rotation);
        foot.yaw=Math.atan2(direction.x,direction.z);
        foot.pitch=Math.asin(-Math.max(-1,Math.min(1,direction.y)));
        foot.clear=Math.max(0,shoe.at.y-soleHeight(foot.pitch));
        foot.at.copy(shoe.at).add(origin).setY(0);
        foot.toe.copy(foot.at).addScaledVector(direction.setY(0).normalize(),toeOffset(foot.pitch));
        const wrist=last[armJoint(side)+2];
        palms[i].copy(wrist.rotation);
        hands[i].from.copy(wrist.at).add(origin);
      }
    }
    if(!active)return;
    if(carry&&p.actionAge===0){
      if(p.hold<hold){active=false;return;}
      hold=p.hold;
      const turn=wrap(Math.atan2(p.faceX,p.faceY)-face);
      // As the player turns over a forward pivot, lead with the ribs
      // after the pickup. Measure the inside turn before the yaw seam.
      if(Math.abs(turn)<Math.PI/2){
        const {base,feet}=phase.entry;
        const anchor=feet[plant>0?1:0].toe;
        const ahead=(base.x-anchor.x)*Math.sin(face)+(base.z-anchor.z)*Math.cos(face);
        winding=Math.max(winding,smooth((ahead-5)/7)*smooth((-plant*turn-.28)/.62));
      }
      pivot=Math.max(pivot,smooth(Math.abs(turn)/Math.PI));
    }
    // The entire positive-hold part of the pivot can fall between samples.
    if(carry&&!hold&&p.actionAge>0&&p.hold>0){
      late=true; pivot=1; hold=p.hold;
    }
    if(!hold&&(shot||p.actionAge>0)){
      active=false;airborne=undefined;
      return;
    }

    if(!airborne){
      phase.entry.prepare({seat,plant,hold,pivot,face,winding,late,shake});
      // A small loading pulse can raise the hips while the receiving
      // shoe is still on the floor. Only switch to flight on takeoff.
      const takeoff=p.actionFlags===undefined||!!(p.actionFlags&F.Airborne);
      if(carry&&takeoff&&p.z>.001&&p.actionAge>0&&!late){
        const free=loadedSide(last,unit,plant);
        airborne=createPostShot(phase.entry.load(s,p,free));
      }
    }
    if(airborne)return airborne(s,p,last,dt,release,origin,unit);
    return phase.solve(s,p,last,dt,release,origin,unit,carry,shot,start);
  };
}
