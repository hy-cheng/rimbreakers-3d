import { Quaternion, type Vector3 } from 'three';
import { armJoint, armLength, clamp, digitIndex, fingerPath, foreLength, hipY, kneeY, ankleY, legJoint, smooth, v } from './mesh';
import { sides, type Side } from './roster';
import type { Pose } from './rig';
import { fingerPads } from './grip';

type Sample = {pose:Pose;origin:Vector3;ball:Vector3};
const fingers=sides.map(s=>Array.from({length:5},(_,f)=>{
  const rest=fingerPath(s,f);
  return {joint:digitIndex(s,f),links:rest.slice(1).map((end,i)=>end.clone().sub(rest[i]))};
}));

// Transport each finger frame with its own palm. Interpolating points
// directly across a wrist turn shortens knuckles and narrows the palm.
function articulate(pose:Pose,s:Side) {
  const j=armJoint(s)+2,palm=pose[j];
  pose[j+1].at.set(0,-4.12,0).applyQuaternion(palm.rotation).add(palm.at);
  for(const {joint,links} of fingers[s===-1?0:1]){
    for(let k=1;k<links.length;k++){
      const prev=pose[joint+k-1];
      pose[joint+k].at.copy(links[k-1]).applyQuaternion(prev.rotation).add(prev.at);
    }
  }
}

function filtered(q:Quaternion[],i:number,window:number,weights?:number[]) {
  const out=new Quaternion(0,0,0,0);
  const ref=q[i];
  for(let k=Math.max(0,i-window);k<=Math.min(q.length-1,i+window);k++){
    const w=(q[k].dot(ref)<0?-1:1)*(weights?.[k]??1)*Math.exp(-2.9*((k-i)/window)**2);
    const r=q[k];
    out.x+=w*r.x;out.y+=w*r.y;out.z+=w*r.z;out.w+=w*r.w;
  }
  return out.normalize();
}

// During a loose swing the hand leads the change of direction. Near
// contact the leather determines the palm and pads, even in a tip catch.
export function settleHands(samples:Sample[],release:number,s:Side,hasBall:boolean) {
  const j=armJoint(s)+2,first=digitIndex(s,0);
  const digits=fingers[s===-1?0:1];
  const limits=samples.map(({ball,origin,pose})=>{
    const center=ball.clone().sub(origin);
    if(!hasBall||pose[j].at.distanceTo(center)>15.2)return null;
    const minimum:number[]=[];
    digits.forEach(({joint,links},finger)=>links.forEach((link,k)=>{
      const {at,rotation}=pose[joint+k];
      minimum[joint+k]=Math.min(6.65+fingerPads[finger][k]+.045,link.clone().applyQuaternion(rotation).add(at).distanceTo(center));
    }));
    return {minimum,center};
  });
  const original=samples.map(p=>p.pose[j].rotation.clone());
  const inverse=original.map(q=>q.clone().invert());
  const distance=samples.map(({origin,ball,pose})=>hasBall?pose[j].at.clone().add(origin).distanceTo(ball):100);
  const follow=Number.isFinite(release)&&hasBall;
  const anchor=Math.floor(release);
  const grip=distance.map((d,i)=>follow&&i>anchor?0:smooth((11.43-d)/2.98));
  const weights=grip.map(k=>1+14*k);
  for(let i=0;i<samples.length;i++){
    const p=samples[i].pose;
    const palm=p[j].rotation;
    const free=follow&&i>=anchor&&i<=anchor+9?0:smooth((distance[i]-9.63)/3.88);
    palm.slerp(filtered(original,i,5),free);
    p[j+1].rotation.premultiply(inverse[i]).premultiply(palm);
    for(const {joint} of fingers[s===-1?0:1]){
      p[joint].at.sub(p[j].at).applyQuaternion(inverse[i]).applyQuaternion(palm).add(p[j].at);
    }
  }
  for(let k=first;k<first+19;k++){
    const raw=samples.map(({pose},i)=>pose[k].rotation.clone().premultiply(inverse[i]));
    for(let i=0;i<samples.length;i++){
      const p=samples[i].pose;
      const bend=filtered(raw,i,5,weights).slerp(raw[i],grip[i]);
      if(follow&&i>anchor&&i<=anchor+6) bend.copy(raw[anchor]).slerp(raw[i],smooth((i-anchor-1)/5));
      p[k].rotation.multiplyQuaternions(p[j].rotation,bend);
    }
  }
  // Smooth the approach into each contact, then reproject. Alternating
  // these two constraints lets the fingers prepare for a catch without
  // moving the ball or leaving a single frame of excessive flexion.
  for(let pass=0;pass<5;pass++){
    if(pass){
      for(let k=first;k<first+19;k++){
        const q=samples.map(({pose})=>pose[k].rotation.clone());
        for(let i=1;i<samples.length-1;i++) {
          if(follow&&(i===anchor||i===anchor+1))continue;
          const amount=.77-.59*grip[i];
          samples[i].pose[k].rotation.slerp(q[i-1].clone().slerp(q[i+1],.5),amount);
        }
      }
    }
    samples.forEach(({pose},i)=>{
      articulate(pose,s);
      const limit=limits[i];
      if(!limit||i>anchor)return;
      const tip=v();
      for(const {joint,links} of digits) links.forEach((link,k)=>{
        const bone=pose[joint+k];
        keepOutside(bone.at,tip,link,bone.rotation,limit.center,limit.minimum[joint+k]);
        if(k+1<links.length)pose[joint+k+1].at.copy(tip);
      });
    });
  }
}

// Post-blend nonpenetration uses the solved contact itself as its margin.
// This protects both a curved thumb and an outstretched pad. The hinge
// rotates through the shortest arc onto the circle of valid directions.
function keepOutside(origin:Vector3,tip:Vector3,link:Vector3,q:Quaternion,ball:Vector3,clearance:number) {
  const axis=link.clone().applyQuaternion(q);
  tip.copy(origin).add(axis);
  if(tip.distanceToSquared(ball)>=clearance*clearance)return;
  const toward=ball.clone().sub(origin),d=toward.length(),r=link.length();
  if(d<1e-6||r<1e-6)return;
  toward.multiplyScalar(1/d);
  axis.multiplyScalar(1/r);
  const tangent=axis.clone().addScaledVector(toward,-axis.dot(toward)).normalize();
  const alpha=clamp((d*d+r*r-clearance*clearance)/(2*d*r),-.94,.96);
  const goal=tangent.multiplyScalar(Math.sqrt(1-alpha*alpha)).addScaledVector(toward,alpha);
  q.premultiply(new Quaternion().setFromUnitVectors(axis,goal));
  tip.copy(origin).addScaledVector(goal,r);
}

// Keep the end effector on its path, solve the hinge in the blended plane,
// and preserve the authored twist about each bone. Returning the exact key
// at a boundary also keeps repeated seeking free from accumulated drift.
export function blendPose(a:Pose,b:Pose,amount:number):Pose{
  const u=clamp(amount);
  if(u===0)return a;
  if(u===1)return b;
  const p=a.map(({at,rotation},j)=>({at:at.clone().lerp(b[j].at,u),rotation:rotation.clone().slerp(b[j].rotation,u)}));
  function hinge(j:number,length:number,lower:number) {
    const source=p[j],mid=p[j+1],end=p[j+2];
    const start=source.at, axis=end.at.clone().sub(start);
    const d=clamp(axis.length(),Math.abs(length-lower)+.001,length+lower-.0001);
    axis.normalize();
    const run=(length*length-lower*lower+d*d)/(2*d);
    const bend=mid.at.clone().sub(start);
    bend.addScaledVector(axis,-axis.dot(bend));
    if(bend.lengthSq()<1e-7) bend.set(1,0,0).applyQuaternion(source.rotation).cross(axis);
    mid.at.copy(start).addScaledVector(axis,run).addScaledVector(bend.normalize(),Math.sqrt(Math.max(0,length*length-run*run)));
    end.at.copy(start).addScaledVector(axis,d);
    for(const k of [j,j+1]){
      const dir=p[k+1].at.clone().sub(p[k].at).normalize();
      const from=v(0,-1,0).applyQuaternion(p[k].rotation);
      p[k].rotation.premultiply(new Quaternion().setFromUnitVectors(from,dir));
    }
  }
  for(const s of sides){
    hinge(legJoint(s),hipY-kneeY,kneeY-ankleY);
    hinge(armJoint(s),armLength,foreLength);
    const j=armJoint(s)+2,palm=p[j];
    const offset=(pose:Pose,slot:number)=>pose[slot].at.clone().sub(pose[j].at).applyQuaternion(pose[j].rotation.clone().invert());
    for(const {joint} of fingers[s===-1?0:1]){
      p[joint].at.copy(offset(a,joint)).lerp(offset(b,joint),u).applyQuaternion(palm.rotation).add(palm.at);
    }
    articulate(p,s);
  }
  return p;
}

// A bounce can reverse the source elbow hint for just one sample.
// Transport each bend direction into the current shoulder–wrist plane,
// average it there and put the hinge back on its exact reach circle.
// Neither the socket nor the wrist or any finger is moved.
export function settleElbows(samples:Sample[],s:Side){
  const j=armJoint(s),rotation=new Quaternion();
  const directions=samples.map(({pose})=>{
    const origin=pose[j].at;
    const axis=pose[j+2].at.clone().sub(origin).normalize();
    const offset=pose[j+1].at.clone().sub(origin),along=offset.dot(axis);
    const radial=offset.addScaledVector(axis,-along);
    const radius=radial.length();
    return {axis,along,radius,radial:radial.normalize()};
  });
  for(let i=1;i<samples.length-1;i++){
    const {axis,along,radius,radial}=directions[i],hint=v();
    const pose=samples[i].pose;
    let deviation=0;
    for(let t=Math.max(0,i-3);t<=Math.min(samples.length-1,i+3);t++){
      const other=directions[t],delta=t-i;
      const transported=other.radial.clone().applyQuaternion(rotation.setFromUnitVectors(other.axis,axis));
      if(Math.abs(delta)<=2)deviation=Math.max(deviation,transported.angleTo(radial));
      hint.addScaledVector(transported,[.297,.225,.102,.025][Math.abs(delta)]);
    }
    const w=smooth((deviation-.122)/.285);
    if(w<1e-5||hint.lengthSq()<1e-6)continue;
    const dir=radial.clone().lerp(hint.normalize(),w).normalize();
    pose[j+1].at.copy(pose[j].at).addScaledVector(axis,along).addScaledVector(dir,radius);
    for(const k of [j,j+1]){
      const target=pose[k+1].at.clone().sub(pose[k].at).normalize();
      const source=v(0,-1,0).applyQuaternion(pose[k].rotation);
      pose[k].rotation.premultiply(rotation.setFromUnitVectors(source,target));
    }
  }
}
