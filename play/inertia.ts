import {Euler,Quaternion,type Vector3} from 'three';
import type {Pose} from '../../../src/render/toon/rig';
import type {Air,Impulse} from '../../../src/render/toon/heads/strands';
import {Joint,clamp,v,wrap} from '../../../src/render/toon/mesh';

// Causal counterpart of the studio's baked cloth and hair response.
// Integrate world-space acceleration to keep an abrupt turn from spinning
// the spring itself. Convert back to the socket basis only at the end.
function spring(omega:number,damping:number,travel:number,twist:number){
  const shift=new Float64Array(4),speed=new Float64Array(4),point=v();
  function solve(force:Float64Array,frame:Quaternion,dt:number):Impulse{
    if(!dt){shift.fill(0);speed.fill(0);}
    const steps=Math.max(1,Math.round(dt*240)),h=dt/steps;
    for(let j=0;j<steps;j++)for(let k=0;k<4;k++){
      const acc=force[k]-2*damping*omega*speed[k]-omega*omega*shift[k];
      speed[k]+=acc*h;
      shift[k]+=speed[k]*h;
    }
    point.fromArray(shift).applyQuaternion(frame).multiplyScalar(1/travel);
    return [Math.tanh(point.x),Math.tanh(point.y),Math.tanh(point.z),Math.tanh(shift[3]/twist)];
  }
  return solve;
}

function mount(joint:Joint,reference:Joint,hair:boolean){
  const near=spring(hair?21:28,.49,hair?1.95:1.05,.064);
  const far=spring(hair?10.9:14.6,hair?.40:.53,hair?5.98:3.38,.181);
  let priorYaw=0,spin=0,prime=false;
  let pace:number|undefined;
  const euler=new Euler(),coordinate=new Quaternion(),last=v(),prevVelocity=v(),velocity=v(),at=v();
  const force=new Float64Array(4);
  return (pose:Pose,origin:Vector3,dt:number,speed?:number):Air=>{
    const anchor=pose[joint];
    const yaw=euler.setFromQuaternion(anchor.rotation,'YXZ').y;
    at.addVectors(anchor.at,origin);
    coordinate.copy(pose[reference].rotation).invert();
    if(!dt || at.distanceToSquared(last)>625){
      force.fill(0);prevVelocity.setScalar(0);spin=0;prime=false;dt=0;
    }else{
      const turn=wrap(yaw-priorYaw)/dt;
      velocity.subVectors(at,last).multiplyScalar(1/dt);
      if(prime){
        const a=prevVelocity.sub(velocity).multiplyScalar(1/dt).clampLength(0,3150);
        const filter=1-Math.exp(-dt*51);
        for(let i=0;i<4;i++){
          const value=i===3?clamp((spin-turn)/dt,-104,104):a.getComponent(i);
          force[i]+=filter*(value-force[i]);
        }
      }
      prime=true;spin=turn;prevVelocity.copy(velocity);
    }
    last.copy(at);priorYaw=yaw;
    const result:Air={near:near(force,coordinate,dt),far:far(force,coordinate,dt)};
    // A planted foot can cancel horizontal speed in a single tick. Let the
    // airflow driving hair and pendants decay while the springs carry on.
    // Filter here so a second camera or a redraw cannot advance it again.
    if(speed===undefined)pace=undefined;
    else {
      const target=clamp(speed);
      const rate=pace!==undefined&&target>pace?18:12;
      pace=!dt||pace===undefined||Math.abs(pace-target)<1e-4?target:
        target+(pace-target)*Math.exp(-rate*dt);
      result.pace=pace;
    }
    return result;
  };
}

export function liveInertia(){
  let previous=-Infinity;
  const hair=mount(Joint.Head,Joint.Chest,true),cloth=mount(Joint.Hip,Joint.Hip,false);
  let current:ReturnType<typeof step>|undefined;
  function step(pose:Pose,origin:Vector3,dt:number,speed?:number){
    return {hair:hair(pose,origin,dt,speed),cloth:cloth(pose,origin,dt)};
  }
  function sample(pose:Pose,origin:Vector3,time:number,speed?:number){
    const delta=time-previous;
    if(current&&!delta)return current;
    previous=time;
    return current=step(pose,origin,delta>0&&delta<.07?delta:0,speed);
  }
  return {sample,reset(){previous=-Infinity;}};
}
