import { Joint, clamp, mix, smooth, v, wrap } from '../../../src/render/toon/mesh';
import { yawPitch, type Pose } from '../../../src/render/toon/rig';
import type { Vector3 } from 'three';

// The body is aiming, stepping and twisting at once. Keep the belt and
// painted number distinct even when a cut crosses the +/- pi heading seam.
export function boundedTurn(){
  const axis=v(),pivot=v();
  let previousHip=0,previousChest=0;
  const bearing=(q:Pose[number]['rotation'])=>{
    axis.set(0,0,1).applyQuaternion(q);
    return Math.atan2(axis.x,axis.z);
  };
  const advance=(last:number,target:number,step:number)=>last+clamp(wrap(target-last),-step,step);
  // Preview the final torso rotation without advancing either history.
  const plan={low:0,yaw:0,bottom:0,top:0};
  function preview(pose:Pose,dt:number,first:boolean,turning:number){
    const hip=pose[Joint.Hip],chest=pose[Joint.Chest];
    const h=bearing(hip.rotation),c=bearing(chest.rotation);
    const offset=wrap(c-h);
    const goal=h+clamp(offset,-.76,.76);
    const low=first?h:advance(previousHip,h,dt*(7.7+5.8*turning));
    const high=first?goal:advance(previousChest,goal,dt*(7.7+3.6*turning));
    const yaw=low+clamp(wrap(high-low),-.76,.76);
    plan.low=low;
    plan.yaw=yaw;
    plan.bottom=wrap(low-h);
    plan.top=wrap(yaw-c);
    return plan;
  }
  function transport(pose:Pose,ball:Vector3,dt:number,first:boolean,contact:boolean,attach:number,turning=0){
    const {low,yaw,bottom,top}=preview(pose,dt,first,turning);
    previousHip=low;
    previousChest=yaw;
    if(Math.abs(bottom)+Math.abs(top)<1e-6)return;
    const belt=yawPitch(bottom),jersey=yawPitch(top);
    // Move each connected chain as a whole. The wrist and fingers stay
    // rigid relative to the upper arm, including on the handover frame.
    pivot.copy(pose[Joint.Hip].at);
    for(let k=0;k<pose.length;k++){
      const lower=k===Joint.Hip || (k>=Joint.RThigh&&k<=Joint.RFoot) || (k>=Joint.LThigh&&k<=Joint.LFoot);
      const q=lower?belt:jersey;
      const joint=pose[k];
      joint.at.sub(pivot).applyQuaternion(q).add(pivot);
      joint.rotation.premultiply(q);
    }
    if(contact&&attach>0){
      ball.sub(pivot).applyQuaternion(attach===1?jersey:yawPitch(top*attach)).add(pivot);
    }
  }
  return Object.assign(transport,{preview});
}

// GuardRise r1c1–4: read the inside lane low, contain on the loaded
// shoulder, then reach. GuardBreak r2c1–4: the chest follows the new step
// while the opposite arm checks back. Static feet alone add no cycle.
export function pressureTurn(lateral:number,pressure:number,ballSide:number,step:number,load:number){
  const brace=clamp(.66*ballSide+.67*lateral,-1,1);
  const square=.32*brace*pressure;
  const counter=step*(.24+.09*load)*(1-.29*pressure);
  return square+counter-.16*lateral;
}

// The ball-side shoulder comes forward on the last part of the push,
// then draws back to make room for the returning ball. One-arm reach
// always takes priority over the free-running arm at the same phase.
export function handleTurn(hand:number,reach:number,carry:number,speed:number){
  const fold=.26-.64*smooth((reach-.08)/.8);
  return hand*mix(fold,.38,carry)*(1-.38*speed);
}
