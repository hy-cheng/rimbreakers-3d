import {applyProDetails} from './pro/kits';
import {greenhouse} from '../greenhouse/active';
import {faceContour} from '../greenhouse/contour';
import {gearMotion} from './atelier/gear';
import {jewelry,noseHeight} from './atelier/jewelry';
import {tailor} from './atelier/tailor';
import type { Inertia } from './dynamics';
import { Euler, Matrix4, Mesh, Quaternion, SkinnedMesh, Vector3 } from 'three';
import { createHead } from './heads';
import type { Body } from './roster';
import type { Uniform } from '../2d/teamUniform';
import type { Fitting } from './uniform';
import { athleteKit } from './kit';
import { finishSurfaces } from './relief';
import { bindPoints, Joint, v } from './mesh';
import type { createPaint } from './paint';

export type JointPose = {at:Vector3; rotation:Quaternion};
export type Pose = JointPose[];
export function yawPitch(yaw=0,pitch=0,roll=0) {
  return new Quaternion().setFromEuler(new Euler(pitch,yaw,roll,'YXZ'));
}
export function rest(b:Body):Pose {
  return bindPoints(b).map(at=>({at,rotation:new Quaternion()}));
}
export function place(pose:Pose,slot:number,at:Vector3,rotation:Quaternion) {
  pose[slot].at.copy(at);
  pose[slot].rotation.copy(rotation);
}
export function along(p:JointPose,x:number,y:number,z=0) {
  return v(x,y,z).applyQuaternion(p.rotation).add(p.at);
}

// Angles in court space. The shirt twists progressively from the waistband
// to the shoulders, with separate rotations for the neck and the head.
export function torso(pose:Pose,hip:Vector3,pelvis:Quaternion,chest:Quaternion,gaze:Quaternion) {
  const low=pelvis.clone().slerp(chest,.49);
  place(pose,Joint.Hip,hip,pelvis);
  place(pose,Joint.Spine,v(0,8.35).applyQuaternion(low).add(hip),low);
  place(pose,Joint.Chest,v(0,8.55).applyQuaternion(chest).add(pose[Joint.Spine].at),chest);
  const n=chest.clone().slerp(gaze,.42);
  place(pose,Joint.Neck,along(pose[Joint.Chest],0,9),n);
  place(pose,Joint.Head,along(pose[Joint.Neck],0,10.6,1.1),gaze);
}

// Parallel axes along a contiguous limb keep the fitted sleeve intact.
// Straight legs use the hip frame to define the flexion plane.
export function boneAxis(start:Vector3,end:Vector3,lateral:Vector3) {
  const y=start.clone().sub(end).normalize();
  const z=lateral.clone().cross(y);
  if(z.lengthSq()<1e-7) z.copy(Math.abs(y.z)<.98?v(0,0,1):v(0,1)).cross(y);
  z.normalize();
  const x=y.clone().cross(z).normalize();
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x,y,z));
}
export function chain(pose:Pose,j:number,root:Vector3,hinge:Vector3,end:Vector3,lat:Vector3) {
  place(pose,j,root,boneAxis(root,hinge,lat));
  place(pose,j+1,hinge,boneAxis(hinge,end,lat));
}

// A two-bone solve with a physical pole in the athlete's own frame.
// Constrain unreachable targets, never lengthen the upper arm or shin.
export function reach(pose:Pose,j:number,root:Vector3,target:Vector3,pole:Vector3,a:number,b:number,lat:Vector3) {
  const axis=target.clone().sub(root);
  const d=Math.max(Math.abs(a-b)+.001,Math.min(a+b-.009,axis.length()));
  if(axis.lengthSq()<1e-7)axis.set(0,-1,0);
  axis.normalize();
  const run=(a*a-b*b+d*d)/(2*d);
  const bend=pole.clone().addScaledVector(axis,-axis.dot(pole));
  if(bend.lengthSq()<1e-7) bend.crossVectors(lat,axis);
  const hinge=root.clone().addScaledVector(axis,run)
    .addScaledVector(bend.normalize(),Math.sqrt(Math.max(0,a*a-run*run)));
  const tip=root.clone().addScaledVector(axis,d);
  chain(pose,j,root,hinge,tip,lat);
  return tip;
}
export { grip } from './grip';

export type Paint = ReturnType<typeof createPaint>;
export function makeModel(b:Body,kit:Uniform,paint:Paint,fit:Fitting) {
  const assembled=athleteKit(b,paint,kit,fit);
  const group=assembled.root;
  group.name=b.id+' • #'+b.number;
  const headPaint=paint.portrait();
  const head=createHead(b.id,b.skin,headPaint);
  const model=assembleModel(assembled,head,headPaint,paint);
  applyProDetails(b.id,model);
  return model;
}

// Alternate portraits still use the same head joint, contours and disposal.
export function assembleModel(assembled:ReturnType<typeof athleteKit>,head:ReturnType<typeof createHead>,
  headPaint:ReturnType<Paint['portrait']>,paint:Paint) {
  const {root:group,joints:bones,skin:body,slots,garments}=assembled;
  tailor(assembled);
  finishSurfaces(assembled);
  paint.fitHair(headPaint,head.root);
  bones[slots[Joint.Head]].add(head.root);
  const pieces:Mesh[]=[];
  head.root.traverse(o=>{if(o instanceof Mesh)pieces.push(o);});
  for (const piece of pieces) {
    const g=greenhouse&&piece.name.endsWith(' • face')?faceContour(piece.geometry):piece.geometry;
    const edge=piece instanceof SkinnedMesh?new SkinnedMesh(g,paint.ink):new Mesh(g,paint.ink);
    if(edge instanceof SkinnedMesh && piece instanceof SkinnedMesh){
      edge.bind(piece.skeleton,piece.bindMatrix);edge.frustumCulled=false;
    }
    edge.name='Contour';edge.renderOrder=2;piece.add(edge);
  }
  const drape=gearMotion(assembled);
  const swing=jewelry(pieces);
  headPaint.uniforms.noseY.value=noseHeight(pieces);
  const gaze=new Euler();

  function apply(pose:Pose,time=0,speed=0,turn=0,lift=0,expression?:{focus?:number;effort?:number;blink?:number;gazeX?:number;gazeY?:number},inertia?:Inertia) {
    assembled.apply(pose,inertia?.cloth);
    drape(inertia?.cloth);
    gaze.setFromQuaternion(pose[Joint.Chest].rotation.clone().invert().multiply(pose[Joint.Head].rotation),'YXZ');
    const airflow=inertia?.hair.pace??speed;
    head.update(time,airflow,turn,lift,gaze.y,gaze.x,expression,pose,inertia?.hair);
    swing?.(time,airflow,turn,gaze.x,inertia?.hair);
  }
  function dispose() {
    group.removeFromParent();
    for(const p of pieces)p.geometry.dispose();
    if("dispose" in head && typeof head.dispose==="function")head.dispose();
    headPaint.dispose(); assembled.dispose();
  }
  return {group,body,bones,garments,textures:assembled.textures,head,apply,dispose};
}
