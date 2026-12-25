import { clamp, mix, smooth } from '../../../src/render/toon/mesh';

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
