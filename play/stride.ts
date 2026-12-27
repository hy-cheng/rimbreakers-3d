import { clamp, mix, smooth, tau } from '../../../src/render/toon/mesh';
import { EWebAction as A } from '../../sim/types';

// Actions share a distance phase. A call reserves the arms and a catch
// lets the incoming step finish while the hand target changes.
export function strideMode(action:A,available:boolean,route:boolean,guard:boolean,partner:number){
  if(!available)return 'action';
  if(action===A.CatchBall)return 'receive';
  if(guard)return 'action';
  if(route)return action===A.CallForBall?'route':'run';
  return action>=A.Walk&&action<=A.Sprint&&partner<0?'run':'action';
}

export function createStrideClock(height:number){
  const extension=.065*clamp((2.12-height)/.32);
  let opening=0,active=false,rate=0,flight=0,steps=0;
  const out={span:0,duty:0,phase:0,sprint:0,arms:0};
  return (mode:ReturnType<typeof strideMode>,launch:boolean,alignment:number,speed:number,
          distance:number,cadence:number,cross:number,dt:number,reset:boolean,initial:number)=>{
    if(!reset&&dt===0)return out;
    const free=mode==='run'||mode==='route';
    if(reset||dt<0||dt>.05||mode==='action'){active=false;rate=flight=0;}
    launch=launch&&free;
    // Only take the remaining acceleration steps on a rolling start.
    if(launch&&!active){
      opening=1-smooth((speed-2.15)/2.75);
      steps=0;
    }
    active=launch;
    const target=launch?opening*(1-smooth((steps-1.2)/3.5))*smooth((speed-1.7)/1.7):0;
    const elapsed=reset||dt<=0||dt>.05?0:dt;
    rate+=clamp(target-rate,-elapsed*7,elapsed*9);
    const reach=free?smooth((alignment-.55)/.4)*smooth((speed-3.65)/2.25):0;
    flight+=clamp(reach-flight,-elapsed*7,elapsed*5);
    out.sprint=free?flight:0;
    out.arms=mode==='run'?flight:0;
    out.span=(52+clamp(speed/7.4)*129)*(1-cadence)*(1+extension*flight)/(1+.26*rate);
    out.duty=Math.min(.54,(43-16*cross)/out.span);
    const advance=Math.min(distance,Math.max(0,dt)*560)/out.span;
    if(launch)steps=Math.min(5,steps+2*advance);
    out.phase=reset?initial:out.phase+tau*advance;
    return out;
  };
}

// Angles in degrees from down toward travel. Local distances in hundredths
// of standing height. One contact to the next on the SAME foot.
// Jade-Stride-01 R2 C1/2 load, R2 C4 heel, R2 C3 drive. RunPassing
// R1/2 cover arm reversal. The opposite hand comes forward on the strike.
const stride=[
  // t, upper, elbow flex, collar depth, collar lift, heel rise, torso turn, hip height
  [0,   -67, 52,-1.24, .33, 0,  .32, 49],
  [.11, -46, 59, -.83,-.12, 0,  .21, 46],
  [.25, -11, 86,  .01,-.36, 0, -.08, 49],
  [.37,  18,100, 1.18, .54, 5, -.29, 52],
  [.49,  32,110, 1.43, .89,17, -.32, 49],
  [.59,  25,103,  .75, .16,22, -.21, 46],
  [.72,  -9, 86, -.08,-.31,16,  .05, 48],
  [.83, -50, 62,-1.10, .12, 9,  .26, 52],
  [.93, -73, 44,-1.48, .56, 3,  .35, 51],
  [1,   -67, 52,-1.24, .33, 0,  .32, 49],
];
function sample(track:number[][],time:number) {
  let j=1;
  while(j<track.length-1 && track[j][0]<time)j++;
  const a=track[j-1],b=track[j];
  const t=clamp((time-a[0])/(b[0]-a[0]));
  const w=mix(t,smooth(t),.39);
  return (i:number)=>mix(a[i],b[i],w);
}

export function strideKey(u:number){
  const value=sample(stride,u);
  return {upper:value(1)*Math.PI/180,fold:value(2)*Math.PI/180,drive:value(3),lift:value(4),
    heel:value(5),turn:value(6),pelvis:value(7)};
}

// Incoming and downward strokes pass the same height at different depths.
// RunnerGather R1C1 and R2C1 anchor forward contact. DaniDrive sets the
// returning shoulder and flexed opposite elbow.
const bounce=[
  // clock, shoulder drive, shoulder lift, extra ball depth, arm reach
  [0,   -.86, .56,-4.5, .02],
  [.15,  .44,-.32, 2.5, .32],
  [.29, 1.41,-.85, 9.6, .89],
  [.48, 1.62,-.72,13.1,1.00],
  [.63,  .71,-.28, 7.2, .78],
  [.79, -.65, .06,  .7, .36],
  [.93,-1.14, .47,-4.7, .06],
  [1,   -.86, .56,-4.5, .02],
];
export function pushKey(height:number,velocity:number) {
  const drop=clamp((1.03-height)/.89);
  const u=velocity<=0 ? .5*drop : 1-.5*drop;
  const value=sample(bounce,u);
  return {drive:value(1),lift:value(2),reach:value(4),depth:value(3)};
}
