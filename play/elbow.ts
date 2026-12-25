import type { Quaternion,Vector3 } from 'three';
import { armLength, clamp, foreLength, smooth, v } from '../../../src/render/toon/mesh';
import type { Side } from '../../../src/render/toon/roster';

// Keep the wrist outside the ribs while the elbow folds. A cross-body
// grip is possible in front, not through the sternum. The wrist comes
// around the outside of the shoulder before crossing the number.
export function clearWrist(goal:Vector3,origin:Vector3,chest:Quaternion,side:Side){
  const q=goal.clone().sub(origin).applyQuaternion(chest.clone().invert());
  const vertical=smooth((q.y+24)/6)*(1-smooth((q.y-6)/9));
  const offset=side*q.x;
  const front=smooth((13-offset)/8);
  if(vertical*front>0){
    const depth=9.1+3.1*smooth((3-offset)/8);
    q.z+=vertical*front*Math.max(0,depth-q.z);
    goal.copy(q.applyQuaternion(chest)).add(origin);
  }
}

// Keep the returning palm on the same side of the leather while the
// shoulder turns and the wrist trails the moving target. Measure the actual
// wrist-to-knuckle segment, allowing free travel above a departing bounce.
export function seatPalm(target:Vector3,shoulder:Vector3,fingers:Vector3,normal:Vector3,ball:Vector3,radius:number){
  const offset=target.clone().add(shoulder).sub(ball);
  if(offset.lengthSq()>(radius+5.5)**2)return;
  const tangent=fingers.clone().normalize();
  offset.addScaledVector(tangent,clamp(-offset.dot(tangent),0,4.12));
  const distance=offset.length();
  if(distance>=radius+.84)return;
  if(distance<.01)offset.copy(normal).negate();
  target.addScaledVector(offset.normalize(),Math.min(3.65,radius+.84-distance));
}

// Route the palm around the posed thigh. Only the arm gives way.
export function clearThigh(target:Vector3,shoulder:Vector3,fingers:Vector3,hip:Vector3,
  knee:Vector3,lateral:Vector3,side:Side){
  if(shoulder.y+target.y>Math.max(hip.y,knee.y)+12)return;
  const thigh=knee.clone().sub(hip);
  const palm=target.clone().add(shoulder).addScaledVector(fingers,2.85).sub(hip);
  const t=clamp(palm.dot(thigh)/Math.max(.1,thigh.lengthSq()),.29,1);
  const away=palm.addScaledVector(thigh,-t);
  const distance=away.length();
  if(distance>=8.1)return;
  const arc=smooth((8.1-distance)/6.8);
  const outside=side*away.dot(lateral);
  away.addScaledVector(lateral,side*Math.max(0,3.3-outside));
  away.y+=1.9;
  target.addScaledVector(away.normalize(),5.85*arc);
}

// Geometric transport of a bent elbow. The solution is the circle about
// shoulder-to-wrist, clipped to the visible outside of the rib cage. A
// nearly straight forearm must not flip the hinge to the other side.
export function elbowControl(){
  const prior=v(),toward=v(),normal=v(),sideAxis=v(),axis=v(),elbow=v(),safe=v(),last=v();
  const sideTurn=v(),relative=v();
  let ready=false;
  return (target:Vector3,pole:Vector3,shoulder:Vector3,origin:Vector3,chest:Quaternion,
    side:Side,first:boolean,dt:number)=>{
    if(first)ready=false;
    const inv=chest.clone().invert();
    relative.copy(shoulder).sub(origin).applyQuaternion(inv);
    axis.copy(target).applyQuaternion(inv);
    // Keep the returning arm on the outside of its shoulder. In particular
    // a tomahawk's trailing hand must travel around the back of the yoke.
    const height=relative.y+axis.y;
    const behind=1-smooth((relative.z+axis.z+6)/13);
    const returnArc=behind*smooth((height+23)/6)*(1-smooth((height-6)/7));
    const outside=side*(relative.x+axis.x);
    axis.x+=side*returnArc*Math.max(0,10.4-outside);
    const crossing=smooth((10.6-side*(relative.x+axis.x))/5)*
      smooth((height+21)/7)*(1-smooth((height-6)/7));
    const depth=relative.z+axis.z;
    axis.z+=crossing*smooth((depth+3)/4)*Math.max(0,8.3-depth);
    let length=clamp(axis.length(),7.6,armLength+foreLength-.20);
    if(axis.lengthSq()<1e-6)axis.set(side*.24,-1,.32);
    axis.normalize();
    if(ready){
      const gap=last.angleTo(axis);
      const extent=dt*(length<12?20:28);
      if(gap>extent){
        sideTurn.crossVectors(last,axis).normalize();
        if(sideTurn.lengthSq()>.01)axis.copy(last).applyAxisAngle(sideTurn,extent);
      }
    }
    // If the shortest route takes the upper arm through the number, the
    // elbow needs space to turn forward before the far hand can reach.
    // Find that limit on the shoulder sphere, then intersect the forearm
    // length with the wrist ray. Shorten only the impossible part.
    normal.set(side,0,.82*smooth((axis.z+.12)/.54));
    const margin=8.6+1.12*smooth((-side*axis.x-.055)/.31);
    const invNormal=1/normal.length();
    const opening=Math.acos(clamp((margin-relative.dot(normal))*invNormal/armLength,-1,1));
    const arcToArm=Math.acos(clamp(axis.dot(normal)*invNormal,-1,1));
    if(arcToArm>opening){
      const arc=Math.min(arcToArm-opening,1.03);
      const along=armLength*Math.cos(arc);
      const perp=armLength*Math.sin(arc);
      length=Math.min(length,along+Math.sqrt(Math.max(0,foreLength**2-perp**2)));
    }
    last.copy(axis);
    target.copy(axis).multiplyScalar(length).applyQuaternion(chest);
    const run=(armLength**2-foreLength**2+length**2)/(2*length);
    const curve=Math.sqrt(Math.max(0,armLength**2-run**2));
    // The bend is relative to the torso, independent of facing and camera.
    toward.copy(pole).applyQuaternion(inv);
    toward.addScaledVector(axis,-axis.dot(toward));
    safe.copy(normal).addScaledVector(axis,-axis.dot(normal));
    const width=safe.length();
    if(width<1e-5)safe.set(0,-1,.2).cross(axis).normalize();
    else safe.multiplyScalar(1/width);
    if(toward.lengthSq()<.01)toward.copy(safe);
    else toward.normalize();
    sideAxis.crossVectors(axis,safe);
    const requested=Math.atan2(toward.dot(sideAxis),toward.dot(safe));
    const previous=ready?Math.atan2(prior.dot(sideAxis),prior.dot(safe)):requested;
    const difference=requested-previous;
    const arc=dt*(curve>6?19:32);
    const angle=previous+clamp(Math.atan2(Math.sin(difference),Math.cos(difference)),-arc,arc);
    elbow.copy(relative).addScaledVector(axis,run);
    const cone=Math.acos(clamp((margin-elbow.dot(normal))/Math.max(.001,curve*width),-1,1));
    const bounded=cone>Math.PI-1e-5?angle:clamp(angle,-cone,cone);
    prior.copy(safe).multiplyScalar(Math.cos(bounded)).addScaledVector(sideAxis,Math.sin(bounded));
    ready=true;
    return normal.copy(prior).applyQuaternion(chest);
  };
}
