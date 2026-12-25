import { Euler, Quaternion, Vector3 } from 'three';
import type { Air, Impulse } from './heads/strands';
import { Joint, v } from './mesh';
import type { Pose } from './rig';

export type Inertia = {hair:Air, cloth:Air};
type Sample = {pose:Pose;origin:Vector3};
type Trace = {at:Vector3;body:Quaternion;yaw:number};
function blend(a:Impulse,b:Impulse,w:number):Impulse{
  const lerp=(i:number)=>a[i]+(b[i]-a[i])*w;
  return [lerp(0),lerp(1),lerp(2),lerp(3)];
}
function track(samples:Sample[],joint:Joint,relative:Joint) {
  let a=0;
  const e=new Euler();
  return samples.map(({pose,origin},i):Trace=>{
    const p=pose[joint];
    const heading=e.setFromQuaternion(p.rotation,'YXZ').y;
    // Do not send a full revolution to the spring when yaw crosses pi.
    a=i===0?heading:a+Math.atan2(Math.sin(heading-a),Math.cos(heading-a));
    return {at:p.at.clone().add(origin),body:pose[relative].rotation.clone().invert(),yaw:a};
  });
}
function impulses(path:Trace[],hz:number) {
  const last=path.length-1;
  return path.map((_,i):Impulse=>{
    const j=Math.min(last-1,Math.max(1,i));
    const a=path[j-1],b=path[j],c=path[j+1];
    const force=b.at.clone().multiplyScalar(2).sub(a.at).sub(c.at).multiplyScalar(hz*hz);
    return [force.x,force.y,force.z,(2*b.yaw-a.yaw-c.yaw)*hz*hz];
  }).map((a,i,all)=>blend(a,blend(all[Math.max(0,i-1)],all[Math.min(last,i+1)],.5),.36));
}

// Integrate in court coordinates, then rotate the displacement into the
// attachment frame. This prevents turning the body from spinning the spring.
// The two responses separate a tight tie / waistband from loose ends.
function response(path:Trace[],acc:Impulse[],hz:number,omega:number,zeta:number,travel:number,twist:number) {
  const x=[0,0,0,0],velocity=[0,0,0,0],deflection=v();
  const steps=Math.max(1,Math.ceil(240/hz)),dt=1/(hz*steps);
  return path.map(({body},i):Impulse=>{
    if(i>0)for(let step=1;step<=steps;step++){
      for(let k=0;k<4;k++){
        const a=acc[i-1][k]+(acc[i][k]-acc[i-1][k])*(step-.5)/steps;
        velocity[k]+=(a-2*zeta*omega*velocity[k]-omega*omega*x[k])*dt;
        x[k]+=velocity[k]*dt;
      }
    }
    deflection.fromArray(x).applyQuaternion(body).multiplyScalar(1/travel);
    return [Math.tanh(deflection.x),Math.tanh(deflection.y),Math.tanh(deflection.z),Math.tanh(x[3]/twist)];
  });
}
function springs(path:Trace[],hz:number,hair:boolean) {
  const acc=impulses(path,hz);
  const near=response(path,acc,hz,hair?21:28,.49,hair?1.95:1.05,.064);
  const far=response(path,acc,hz,hair?10.9:14.6,hair?.40:.53,hair?5.98:3.38,.181);
  return (at:number):Air=>{
    const t=Math.min(path.length-1,Math.max(0,at*hz)),i=Math.floor(t),j=Math.ceil(t);
    return {near:blend(near[i],near[j],t-i),far:blend(far[i],far[j],t-i)};
  };
}

// Bake the authored take once. Seeking, reversing and quarter speed use
// exactly the same state at a frame as continuous 60 Hz playback.
export function bakeInertia(duration:number,hz:number,sample:(time:number)=>Sample){
  if(duration*hz<2||hz<=0)throw Error('A take needs at least three samples');
  const samples=Array.from({length:1+Math.ceil(duration*hz)},(_,i)=>sample(Math.min(i/hz,duration)));
  const hair=springs(track(samples,Joint.Head,Joint.Chest),hz,true);
  const cloth=springs(track(samples,Joint.Hip,Joint.Hip),hz,false);
  return (time:number):Inertia=>({hair:hair(time),cloth:cloth(time)});
}
