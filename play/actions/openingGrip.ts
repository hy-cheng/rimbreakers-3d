import type {Vector3} from 'three';
import type {PlayerState} from '../../../../src/sim/types';
import {armJoint,armLength,clamp,foreLength,smooth,v} from '../../toon/mesh';
import {grip,reach,type Pose} from '../../toon/rig';
import {sides} from '../../toon/roster';
import {gameBallRadius} from '../size';

// Open both hands into the return, follow the rising pass and soften into
// #61's recovery. The opening throw starts with both hands already set.
export function openingGrip(p:PlayerState,frame:{origin:Vector3;pose:Pose},unit:number,world:Vector3,age:number,ready?:number){
  if(age>=.32||ready===0)return;
  const centre=world.clone().multiplyScalar(1/unit).sub(frame.origin);
  const forward=v(p.faceX,0,p.faceY),across=v(p.faceY,0,-p.faceX);
  const radius=gameBallRadius/unit,peel=smooth((age-.048)/.07),fold=Math.max(1-(ready??1),smooth((age-.11)/.21));
  const lead=clamp(centre.dot(across),-7,7);
  const pose=frame.pose;
  for(const side of sides){
    const j=armJoint(side),shoulder=pose[j].at,palm=pose[j+2];
    const normal=across.clone().multiplyScalar(-side).addScaledVector(forward,.48).setY(.16).normalize();
    const fingers=forward.clone().setY(.24);
    fingers.addScaledVector(normal,-normal.dot(fingers)).normalize();
    const wrist=centre.clone().addScaledVector(normal,-radius-1.15).addScaledVector(fingers,-3.74);
    const stretch=ready===undefined?0:2.3*(1-smooth((age-.115)/.12));
    const follow=shoulder.clone().addScaledVector(forward,24.3+stretch).addScaledVector(across,lead-side*.65);
    follow.y+=2.8;
    wrist.lerp(follow,peel);
    // A fast outlet can run past full extension within a tick. Keep a
    // little bend instead of straightening the elbow against the IK stop.
    if(ready!==undefined)wrist.sub(shoulder).clampLength(0,armLength+foreLength-.53).add(shoulder);
    wrist.lerp(palm.at,fold);
    const pole=across.clone().multiplyScalar(side*.47).setY(-1).addScaledVector(forward,-.48);
    pole.lerp(pose[j+1].at.clone().sub(shoulder).normalize(),fold);
    const end=reach(pose,j,shoulder,wrist,pole,armLength,foreLength,across);
    fingers.lerp(forward.clone().setY(.41).addScaledVector(across,side*.16),peel)
      .lerp(v(0,-1).applyQuaternion(palm.rotation),fold);
    normal.lerp(forward.clone().setY(-.38).addScaledVector(across,-side*.55),peel)
      .lerp(v(0,0,1).applyQuaternion(palm.rotation),fold);
    grip(pose,j,end,fingers,normal,.19,.68,{center:centre,radius});
  }
}
