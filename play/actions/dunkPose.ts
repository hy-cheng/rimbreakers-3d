import { Quaternion, type Vector3 } from 'three';
import { ankleY, armJoint, armLength, foreLength, clamp, digitIndex, fingerPath, hipY, kneeY, legJoint, smooth, v } from '../../toon/mesh';
import { grip, reach, yawPitch, type Pose } from '../../toon/rig';
import { sides, type Body, type Side } from '../../toon/roster';
import { soleHeight } from '../../toon/shoes';
import { fingerPads } from '../../toon/grip';
import { gameBallRadius } from '../size';
import type { Frame } from '../performance';

// Shared foot, guide-hand and ball-pocket geometry in the moving player frame.
export type Actor={b:Body;frame?:Frame};
export type Shoe={at:Vector3; yaw:number; pitch:number; lift:number};
export type Guide={side:Side;hand:Vector3;elbow:Vector3;rotation:Quaternion};
export const step=(start:number,end:number,time:number)=>smooth((time-start)/(end-start));
export const horizontal=(a:Vector3,b:Vector3)=>Math.hypot(a.x-b.x,a.z-b.z);
export const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
export const world=(p:Vector3,f:Frame,b:Body)=>p.clone().add(f.origin).multiplyScalar(b.unit);
export const local=(p:Vector3,f:Frame,b:Body)=>p.clone().divideScalar(b.unit).sub(f.origin);
export const fresh=(pose:Pose)=>pose.map(j=>({at:j.at.clone(),rotation:j.rotation.clone()}));

export function shoes(b:Body,f:Frame){
  return sides.map(side=>{
    const foot=f.pose[legJoint(side)+2],at=world(foot.at,f,b);
    const toe=v(0,0,1).applyQuaternion(foot.rotation);
    const pitch=-Math.asin(clamp(toe.y,-1,1));
    return {at,pitch,yaw:Math.atan2(toe.x,toe.z),lift:Math.max(0,at.y-soleHeight(pitch)*b.unit)};
  });
}

// Keep the loaded leg over its actual shoe. A stretched free leg bends in
// the direction of travel, even when the attacking end changes.
export function legs(b:Body,f:Frame,feet:Shoe[],kneeLift=0){
  for(const [i,side] of sides.entries()){
    const j=legJoint(side),foot=feet[i],pose=f.pose;
    const lat=v(Math.cos(foot.yaw),0,-Math.sin(foot.yaw));
    const pole=v(-lat.z,kneeLift,lat.x);
    const target=local(foot.at,f,b);
    const end=reach(pose,j,pose[j].at,target,pole,hipY-kneeY,kneeY-ankleY,lat);
    pose[j+2].at.copy(end);
    pose[j+2].rotation.copy(yawPitch(foot.yaw,foot.pitch));
  }
}


// The cue can put the ball further out than two short arms can lift.
// Settle it on the actual finger pads while both hands are carrying it.
const tips=sides.map(side=>fingerPads.map((pads,i)=>{
  const chain=fingerPath(side,i);
  return chain[pads.length].sub(chain[pads.length-1]);
}));

export function reachPocket(b:Body,f:Frame,ball:Vector3){
  const point=local(ball,f,b),delta=v(),near=v(),pad=v();
  const radius=gameBallRadius/b.unit;
  let best=Infinity;
  for(const [index,side] of sides.entries()){
    for(const [digit,widths] of fingerPads.entries()){
      const first=digitIndex(side,digit);
      for(let i=0;i<widths.length;i++){
        const j=f.pose[first+i];
        if(i+1<widths.length)delta.subVectors(f.pose[first+i+1].at,j.at);
        else delta.copy(tips[index][digit]).applyQuaternion(j.rotation);
        const t=clamp(near.subVectors(point,j.at).dot(delta)/Math.max(.0001,delta.lengthSq()));
        near.copy(j.at).addScaledVector(delta,t);
        const d=point.distanceTo(near)-widths[i];
        if(d<best){
          best=d;
          pad.copy(near).sub(point).setLength(d).add(point);
        }
      }
    }
  }
  if(best>radius+.05){
    // Retract along the lift rather than pulling to a particular hand.
    const axis=delta.copy(point).sub(f.pose[2].at).normalize();
    const depth=near.subVectors(point,pad).dot(axis);
    const h2=radius*radius-(best*best-depth*depth);
    if(h2>0&&depth>0)point.addScaledVector(axis,Math.sqrt(h2)-depth);
    else point.sub(pad).setLength(radius).add(pad);
    ball.copy(point.add(f.origin).multiplyScalar(b.unit));
  }
}

// Continue the free arm from its last run swing. Otherwise the change
// to a gathered dribble can send that wrist backwards for a single frame.
export function offerGuide(from:Guide,f:Frame,axis:Vector3,elapsed:number){
  const j=armJoint(from.side),pose=f.pose,root=pose[j].at,wrist=pose[j+2];
  const w=step(-.008,.097,elapsed);
  const pole=from.elbow.clone().lerp(pose[j+1].at.clone().sub(root),w);
  const aim=from.hand.clone().add(root).lerp(wrist.at,w);
  const to=reach(pose,j,root,aim,pole,armLength,foreLength,v(axis.z,0,-axis.x));
  const gripTurn=from.rotation.clone().slerp(wrist.rotation,w);
  grip(pose,j,to,v(0,-1).applyQuaternion(gripTurn),v(0,0,1).applyQuaternion(gripTurn),.18,.63);
}
