import { ease as smooth } from '../easing';
import type { Arm, Leg } from '../body';
import type { ActionPoseResult, WebActionPoseInput } from './actionPoses';

export type FinishStyle = 'fingerRoll' | 'extension' | 'scoop' | 'euro' |
  'runner' | 'teardrop' | 'shield' | 'doubleClutch' | 'insideHand';

// Arms turn out from straight up. The free arm turns in the opposite
// direction. The last two angles drive the thigh and shin from vertical down.
type Key = [at:number, hip:number, lean:number, upper:number, fore:number,
  guard:number, guardFore:number, thigh:number, shin:number];
const gather: Key = [0,-39,11,119,-25,94,-51,25,-15];
const settle: Key = [1,-36,12,122,36,143,76,32,-23];
const tracks: Record<FinishStyle, Key[]> = {
  // Reach through the glass, then roll the wrist up as the knee drops.
  fingerRoll: [gather,
    [.24,-35,16,132,3,150,0,36,-18],
    [.49,-47,10,93,24,125,83,91,10],
    [.72,-49,5,53,25,104,127,73,-4],
    [.81,-48,4,47,18,113,141,54,-12],settle],
  extension: [gather,
    [.22,-34,18,134,24,156,16,38,-15],
    [.46,-46,22,99,59,133,113,63,18],
    [.72,-48,16,66,52,119,135,58,26],
    [.83,-47,12,63,37,131,141,42,6],settle],
  // Rise from below the hip in a single long underhand arc.
  scoop: [gather,
    [.26,-34,10,140,72,139,19,40,-23],
    [.47,-45,-5,121,93,95,36,78,-4],
    [.72,-48,-8,78,58,68,19,88,21],
    [.82,-47,-3,68,34,84,46,68,12],settle],
  euro: [gather,
    [.15,-35,17,139,-17,117,-26,32,-16],
    [.28,-40,3,155,-26,132,5,39,-20],
    [.41,-34,-12,114,0,156,30,47,-26],
    [.51,-43,8,92,13,146,69,62,-13],
    [.59,-47,14,65,23,126,104,79,5],
    [.72,-49,10,42,21,99,104,68,12],
    [.83,-47,8,50,8,123,131,50,-2],settle],
  // A long running step versus the short two-foot stop on the teardrop.
  runner: [gather,
    [.25,-39,19,120,-5,155,5,34,-11],
    [.48,-47,13,81,3,136,83,73,14],
    [.72,-49,8,33,0,118,126,53,10],
    [.83,-47,9,39,-7,126,139,37,-6],settle],
  teardrop: [gather,
    [.22,-32,8,131,-12,149,-14,40,-28],
    [.46,-46,-5,72,7,116,8,27,-14],
    [.72,-49,-8,20,2,117,31,15,-9],
    [.82,-48,-6,24,-7,136,51,18,-18],settle],
  // Hip contact displaces the rib cage. Keep the guard elbow bent.
  shield: [gather,
    [.24,-34,8,126,28,112,4,44,-18],
    [.45,-45,23,100,50,83,-15,89,-9],
    [.57,-46,11,89,42,105,-18,97,-16],
    [.72,-48,15,52,37,90,5,79,-7],
    [.82,-47,12,53,24,104,12,57,-13],settle],
  doubleClutch: [gather,
    [.19,-37,14,122,0,145,-6,32,-24],
    [.36,-46,6,62,9,119,1,75,8],
    [.51,-44,-9,139,33,145,-8,106,-21],
    [.58,-45,-7,117,38,149,22,101,-18],
    [.72,-49,1,46,22,128,118,65,6],
    [.82,-48,5,37,11,119,133,54,1],settle],
  insideHand: [gather,
    [.23,-34,-6,158,-14,135,-9,43,-22],
    [.46,-46,-12,97,10,98,20,86,5],
    [.72,-47,-17,39,14,82,44,72,-6],
    [.84,-46,-8,46,6,112,61,47,-12],settle],
};

export const finishArmSegment = 15.5;
const rad = Math.PI / 180;

// Heel strike, load, toe-off, then the second plant on the opposite side.
// Positions are relative to the travelling pelvis. Broadcast sees the stride
// down the lane, while the two end views see the side-to-side cut.
type Step = [phase:number, downLane:number, wide:number, lift:number, pitch:number];
const euroDrive: Step[] = [
  [0, 7,10, 9,-.1], [.085,19,21,0,0], [.15,4,13,0,0],
  [.22,-14,8,0,0], [.32,-26,11,10,.52], [.41,-17,8,11,.58],
  [.51,10,14,13,.28], [.6,23,19,20,.32],
];
// In profile, recover the trailing shoe under the hip before lifting the knee.
// Keep the original first contact, support foot and launch keys.
const euroBroadcastDrive: Step[] = [
  ...euroDrive.slice(0,4), [.31,-19,11,7,.45], [.405,-5.5,8,9.25,.38],
  [.48,3,14,10,.205], ...euroDrive.slice(-2)
];
const euroPush: Step[] = [
  [0,-13,10,0,0], [.10,-24,9,11,.52], [.19,-8,6,16,.36],
  [.26,9,15,10,-.2], [.34,20,24,0,0], [.41,5,15,0,0],
  [.50,-14,9,0,0], [.60,-24,13,12,.6],
];

function euroFoot(keys: Step[], phase: number, profile: boolean, side: number) {
  let i=1;
  while (i<keys.length-1 && keys[i][0]<phase) i++;
  const a=keys[i-1], b=keys[i];
  const t=Math.min(1,Math.max(0,(phase-a[0])/(b[0]-a[0])));
  // The foot travels backwards steadily under load as the hips pass it.
  const x=profile ? 1 : 2;
  return {
    x: (profile ? 1 : side)*(a[x]+(b[x]-a[x])*t),
    lift: a[3]+(b[3]-a[3])*smooth(t),
    pitch: (profile ? 1 : side)*(a[4]+(b[4]-a[4])*smooth(t)),
  };
}

export function layupPose(input: WebActionPoseInput, style: FinishStyle, rimX = Infinity, dir?: number, broadcast = false): ActionPoseResult {
  const frames = tracks[style], phase = input.phase;
  let i = 1;
  while (i < frames.length - 1 && frames[i][0] < phase) i++;
  const a = frames[i-1], b = frames[i], t = smooth((phase-a[0])/(b[0]-a[0]));
  const value = (n:number) => a[n]+(b[n]-a[n])*t;
  const requested = input.actionId === 'Layup_L' ? -1 : input.actionId === 'Layup_R' ? 1 : input.side || 1;
  // The sim names the anatomical hand. The profile sprite mirrors its arm
  // layers opposite to the rear view. Use the same socket for pose and flight.
  const hand = style === 'insideHand' ? -requested
    : style === 'scoop' && dir ? requested * (input.view === 'side' ? -dir : dir) : requested;
  const profile = input.view === 'side', sign = input.view === 'front' ? -hand : hand;
  // In profile both hands attack the basket. Only the depth order changes.
  const forward = profile ? 1 : sign;
  const hip = value(1), lean = forward*value(2)*rad;
  const twist = profile ? .68 : .92 - .2*Math.abs(lean);
  const opened = smooth(phase/.20);
  function arm(shoot: boolean): Arm {
    const side = shoot ? sign : -sign;
    const sx = side*8.6*twist*Math.cos(lean)+22*Math.sin(lean);
    const sy = hip+side*8.6*twist*Math.sin(lean)-22*Math.cos(lean);
    // Turn from a compact two-hand pickup into the reach. Angle interpolation
    // avoids a wrist cutting through the shoulder during the clutch.
    const turn = shoot ? forward : -forward;
    const far = profile && sign < 0 && shoot;
    const pickup = profile && sign < 0 ? 1-opened : 0;
    let fore = value(shoot ? 4 : 6)*rad + (far ? .58*opened : 0) + pickup*.24;
    // Keep a forearm from folding completely back onto the upper arm
    // during the low cradle or the second gather of a pump.
    let upper = Math.min(value(shoot ? 3 : 5)*rad, fore+145*rad);
    if (shoot && profile && Math.abs(rimX) < 60) {
      // Roll the whole arm upward on close finishes, retaining elbow bend.
      const span = 2*finishArmSegment*Math.cos((upper-fore)/2);
      const reach = Math.max(9,Math.abs(rimX)-10);
      const limit = Math.asin(Math.max(-.25, Math.min(1,(reach-sx-3)/span)));
      // Spread the scoop's upward turn over the last two planted drawings.
      const lift = style === 'scoop' && dir ? smooth((phase-.38)/.32) : smooth((phase-.52)/.18);
      const raise = Math.max(0,(upper+fore)*.5-limit)*lift*(1-smooth((phase-.82)/.18));
      upper -= raise;
      fore -= raise;
    }
    const ex = sx + turn*finishArmSegment*Math.sin(upper), ey = sy - finishArmSegment*Math.cos(upper);
    const wx = ex + turn*finishArmSegment*Math.sin(fore), wy = ey - finishArmSegment*Math.cos(fore);
    const snap = shoot ? smooth((phase-.68)/.12) : 0;
    return [ex,ey,wx,wy, snap > .4 ? 'flick' : 'open',turn*(fore-.32+snap)];
  }
  const lead = arm(true), guard = arm(false);
  const cup = -sign*1.35*(1-opened)+(style === 'scoop' ? 34 : 22)*rad*forward*opened;
  const grip: [number,number] = [
    lead[2]+7.6*Math.sin(cup),
    lead[3]-7.6*Math.cos(cup),
  ];
  const euro = style === 'euro';
  // Start the drive knee under its own power before the root leaves the court.
  const flight = !euro ? smooth(input.z/.24) : phase<.72 ?
    Math.max(smooth((phase-.5)/.12),smooth(input.z/.32)) : 1-smooth((phase-.73)/.2);
  function leg(side:number): Leg {
    const raised = side === sign;
    const x = side*5.4*twist, y = hip+1;
    const drive = broadcast && profile ? euroBroadcastDrive : euroDrive;
    const step = euro && phase<.72 ? euroFoot(raised ? drive : euroPush, phase, profile, side) : null;
    const plantX = step?.x ?? side*(profile ? 9 : 12);
    const dx = plantX-x, dy = -5-y-(step?.lift ?? 0);
    const length = Math.hypot(dx,dy);
    const bend = (profile ? 1 : side)*Math.acos(Math.min(1,length/44));
    const stance = Math.atan2(dx,dy);
    const two = style === 'teardrop';
    const out = profile ? 1 : side;
    const high = raised || two ? value(7) : style === 'doubleClutch' ? 31 : profile ? -13 : 13;
    const low = raised || two ? value(8) : style === 'extension' ? -51 : -75;
    const thigh = (stance+bend)*(1-flight)+out*high*rad*flight;
    const shin = (stance-bend)*(1-flight)+low*rad*flight*out;
    const kx = x+22*Math.sin(thigh), ky = y+22*Math.cos(thigh);
    // A compressed airborne drawing can extend past the local floor. Fold the
    // calf towards the seat as the shoe clears the plant instead of scaling it.
    const clearance = (-5-ky)/22;
    const bendLimit = clearance < .98 ? Math.acos(clearance) :
      .20*Math.max(0,1-(clearance-.98)/.04);
    const folded = Math.min(shin*out,-bendLimit)*out;
    const ankleAngle = folded+(shin-folded)*smooth((clearance-1.02)/.25);
    return [kx,ky,kx+22*Math.sin(ankleAngle),ky+22*Math.cos(ankleAngle),
      (step?.pitch ?? 0)*(1-flight)+out*flight*(raised ? .32 : -.69)];
  }
  return {
    hip,lean,twist,tilt:-.42*lean-.1*forward,squish:0,mood:'focus',
    front:sign<0 ? lead : guard,rear:sign<0 ? guard : lead,
    left:leg(-1),right:leg(1),grip,ballHand:hand<0?'left':'right',
  };
}
