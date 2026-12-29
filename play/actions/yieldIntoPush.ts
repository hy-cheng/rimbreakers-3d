import {Quaternion,type Vector3} from 'three';
import {smooth} from '../../toon/mesh';
import type {Pose} from '../../toon/rig';

export function yieldIntoPush(pose:Pose,age:number,span:number,axis:Vector3){
  // Load across the existing swing-to-stance exchange. Unwind through
  // propulsion, leaving the authored flight and release alone.
  const load=smooth((age-span*.62)/(span*.79));
  // Begin extension as the load settles. Scale both phases with the
  // step so the trunk rejoins free flight after about two step spans.
  const extension=smooth((age-span*1.3)/(span*.78));
  const w=load*(1-extension**3.5);
  if(!w)return;
  const move=axis.clone().multiplyScalar(.65*w);
  move.y=-5.5*w;
  // Translate the trunk as one unit. Solve all four hinges before
  // committing so shoes, wrists and digits keep their world transforms.
  const limbs=[5,12,8,15].map(j=>{
    const root=pose[j].at,joint=pose[j+1].at,tip=pose[j+2].at;
    const a=joint.clone().sub(root),b=tip.clone().sub(joint);
    const line=tip.clone().sub(root),pole=a.clone().projectOnPlane(line.clone().normalize());
    line.sub(move);
    const d=line.length();
    if(d<1e-6)return;
    const along=(a.lengthSq()-b.lengthSq()+d*d)/(2*d);
    const bend=a.lengthSq()-along*along;
    if(bend<=0||pole.projectOnPlane(line.clone().normalize()).lengthSq()<1e-7)return;
    const target=root.clone().add(move).addScaledVector(line,along/d)
      .addScaledVector(pole.projectOnPlane(line.normalize()).normalize(),Math.sqrt(bend));
    return {j,target,a,b};
  });
  if(limbs.some(x=>!x))return;
  for(const i of [0,1,2,3,4,5,8,12,15])pose[i].at.add(move);
  for(const limb of limbs){
    const {j,target,a,b}=limb!;
    pose[j+1].at.copy(target);
    pose[j].rotation.premultiply(new Quaternion().setFromUnitVectors(a.normalize(),target.clone().sub(pose[j].at).normalize()));
    pose[j+1].rotation.premultiply(new Quaternion().setFromUnitVectors(b.normalize(),pose[j+2].at.clone().sub(target).normalize()));
  }
}
