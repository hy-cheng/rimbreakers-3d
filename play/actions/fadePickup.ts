import {EWebAction as A,PlayPhase as P,type MatchState,type PlayerState} from '../../../sim/types';
import {ScoreStyle,scoringStyle} from './scoringStyle';
import {clamp,legJoint,smooth} from '../../toon/mesh';
import type {Pose} from '../../toon/rig';
import type {Side} from '../../toon/roster';
import type {Vector3} from 'three';

// Optional per-player sample. Horizontal components are court X/Y in metres,
// not facing-space. The incoming tangent is root-relative, in metres/second.
type XY={x:number;y:number};
export type FadePickup={
  waiting:boolean;follow:boolean;load:number;waitS:number;reachS:number;readS:number;
  gripOffset:XY;gripZ:number;palmVelocity:XY;palmVz:number;heldS:number;extraS:number;
};
export function fadePickup(s:MatchState,p:PlayerState){
  const a=(p as PlayerState & {fadePickup?:FadePickup}).fadePickup;
  if(!a||a.follow!==false||s.owner!==p.index||s.phase!==P.Carry||!Number.isFinite(s.possessionId)||
     s.stop||s.paused||s.blocked||s.ultimate||s.oop||p.down||p.stun)return;
  if(![s.ballX,s.ballY,s.ballZ,p.x,p.y].every(Number.isFinite))return;
  if(![a.load,a.waitS,a.reachS,a.readS,a.gripZ,a.heldS,a.extraS,p.z].every(n=>Number.isFinite(n)&&n>=0)||
    a.load>1||a.reachS>a.waitS||a.readS>a.waitS)return;
  if(a.waiting===true)return p.actionId===A.Dribble&&p.z===0&&p.hold===0&&a.gripZ===0&&a.heldS===0&&a.waitS>0?a:undefined;
  if(a.waiting===false&&a.gripZ>0&&p.actionId===A.Fadeaway&&scoringStyle(p)===ScoreStyle.OneLegFade&&
    p.hold>0&&Number.isFinite(p.hold)&&[a.gripOffset?.x,a.gripOffset?.y,a.palmVelocity?.x,a.palmVelocity?.y,a.palmVz].every(Number.isFinite))return a;
}

// Core already integrated the moving catch. Carry that sample into the
// authored pocket without adding the incoming tangent or the lift twice.
export function returnSocket(a:FadePickup,s:MatchState,p:PlayerState,local:Vector3,unit:number,r:number){
  const weight=a.waiting?smooth(a.reachS/.09):1-smooth(a.heldS/(.09+a.extraS));
  if(weight>0){
    local.x+=((s.ballX-p.x)/unit-local.x)*weight;
    local.z+=((s.ballY-p.y)/unit-local.z)*weight;
    local.y+=(Math.max(r,s.ballZ/unit)-local.y)*weight;
  }
}

// The returned ball can sit inside the outer shorts on a deep bend.
// Make room along the outside of the thigh, tapering towards the knee.
export function outsideThigh(pose:Pose,side:Side,local:Vector3,r:number){
  const j=legJoint(side),hip=pose[j].at,leg=pose[j+1].at.clone().sub(hip);
  const gap=local.clone().sub(hip);
  const t=clamp(gap.dot(leg)/Math.max(1e-6,leg.lengthSq()));
  gap.addScaledVector(leg,-t);
  let width=7.7-4.1*smooth((t-.76)/.24);
  if(t===1){
    const knee=pose[j+1].at;
    leg.subVectors(pose[j+2].at,knee);
    const shin=clamp(gap.dot(leg)/Math.max(1e-6,leg.lengthSq()));
    gap.addScaledVector(leg,-shin);
    width=3.6-.9*shin;
  }
  const room=r+width-gap.length();
  if(room>0){
    gap.y=0;
    local.addScaledVector(gap.normalize(),room*smooth(room/1.4));
  }
}
