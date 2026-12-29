import type {Vector3} from 'three';
import {Joint,hipY,ankleY,kneeY,smooth,v} from '../../toon/mesh';
import {reach,yawPitch,type Pose} from '../../toon/rig';
import {soleHeight} from '../../toon/shoes';

// Borrow only the passing stance that the running clock has accepted.
// Keep its world anchor out of the persistent gait and grip histories.
export function createEuroApproach(){
  const pin=v(),heading=yawPitch();
  const length=hipY-ankleY;
  const previous=[v(),v()],braking=v();
  let prior=-1;
  let active=-1,serial=-1;
  return function support<T extends {pose:Pose;origin:Vector3}>(frame:T,order:number,
    phase:number,index:number,beat:number,vx:number,vz:number):T{
    const advance=order===prior&&index>=0
      ?frame.pose[index===0?Joint.RFoot:Joint.LFoot].at.clone().add(frame.origin).sub(previous[index]).setY(0)
      :undefined;
    prior=order;
    if(order>=0){
      previous[0].copy(frame.pose[Joint.RFoot].at).add(frame.origin);
      previous[1].copy(frame.pose[Joint.LFoot].at).add(frame.origin);
    }
    if(index<0||order!==serial||index!==active)active=-1;
    if(index<0)return frame;
    const pose=frame.pose,j=index===0?Joint.RThigh:Joint.LThigh;
    const ankle=pose[j+2],root=pose[j].at;
    const forward=v(vx,0,vz).normalize();
    const pitch=2*(ankle.rotation.x*ankle.rotation.w-ankle.rotation.y*ankle.rotation.z);
    const gap=ankle.at.y-soleHeight(Math.asin(Math.max(-1,Math.min(1,pitch))));
    if(active<0){
      const ahead=ankle.at.clone().sub(root).dot(forward);
      if(beat>.2||ahead<=0||ahead>.48*length||gap<.008*length||gap>.12*length)return frame;
      // Decelerate an incoming fast swing over the remaining descent.
      // Leave an already settling ankle on its original horizontal path.
      braking.set(0,0,0);
      if(advance&&advance.dot(forward)>0){
        const excess=Math.max(0,advance.length()-.10*length);
        braking.copy(advance).setLength(Math.min(.105*length,.86*excess));
      }
      heading.copy(ankle.rotation);
      pin.copy(ankle.at).add(frame.origin);
      pin.y-=gap;
      active=index;serial=order;
    }
    const target=pin.clone().sub(frame.origin);
    const trail=root.clone().sub(target).dot(forward)/length;
    const fade=Math.max(smooth((beat-.635)/.365),smooth((phase-.114)/.036),smooth((trail-.15)/.24));
    const load=smooth(beat/.215)*(1-fade);
    if(!load)return frame;
    // Rotate around the moving tread as the hip passes over the shoe.
    const roll=.17*smooth((beat-.385)/.38);
    const q=heading.clone().multiply(yawPitch(0,roll));
    const angle=Math.asin(2*(heading.x*heading.w-heading.y*heading.z));
    const axis=v(0,0,1).applyQuaternion(heading).setY(0).normalize();
    target.addScaledVector(axis,roll*soleHeight(angle+roll*.5));
    target.y+=soleHeight(angle+roll)-soleHeight(angle);
    const goal=ankle.at.clone().lerp(target,load);
    goal.addScaledVector(braking,-(1-smooth(beat/.215)));
    if(root.distanceTo(goal)>=length-.01)return frame;
    const out=pose.map(b=>({at:b.at.clone(),rotation:b.rotation.clone()}));
    const pole=pose[j+1].at.clone().sub(root);
    reach(out,j,out[j].at,goal,pole,hipY-kneeY,kneeY-ankleY,v(forward.z,0,-forward.x));
    for(const k of [j,j+1]){
      const from=pose[k+1].at.clone().sub(pose[k].at).normalize();
      const to=(k===j?out[j+1].at:goal).clone().sub(out[k].at).normalize();
      out[k].rotation.copy(pose[k].rotation).premultiply(yawPitch().setFromUnitVectors(from,to));
    }
    out[j+2].at.copy(goal);
    out[j+2].rotation.slerp(q,load);
    return {...frame,pose:out};
  };
}
