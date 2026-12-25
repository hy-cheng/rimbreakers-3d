import { EWebAction as A, type PlayerState } from '../../sim/types';
import type { CourtCamera, ProjectedPoint } from '../court';
import type { Leg } from './body';
import type { JointPose } from './poseBlend';
import { clamp } from './ink';
import { ballScale, lineupScale } from './ballSize';
import { look } from './cast';

type FirstPose = JointPose & { ballHand?: string; grip?: [number,number] };
type Balance = (leg:Leg, x:number, y:number, wx:number, wy:number, limit:number) => void;
const exits = new WeakMap<JointPose,number>();

export function firstStep(a:FirstPose, last:FirstPose | undefined, p:PlayerState, balance:Balance) {
  const drive = p.actionId === A.TT_Go_L || p.actionId === A.TT_Go_R;
  const step = p.actionId === A.StepBack && p.actionSpan >= 1;
  if (!drive && !step) {
    if (p.actionId !== A.Dribble || !last || last.dir !== a.dir) return;
    const until = exits.get(last);
    if (until === undefined || a.tick > until) return;
    exits.set(a,until);
    // Reopen the base over two drawings as the profile turns to the camera.
    for (const key of ['left','right'] as const) {
      const leg = a[key], from = last[key];
      if (a.view !== 'side') {
        const sign = key === 'left' ? -1 : 1;
        leg[2] = sign*Math.max(6,sign*leg[2]);
        leg[0] = sign*Math.max(5,sign*leg[0]);
      }
      const rate = Math.min(1,12/Math.max(.01,Math.hypot(leg[2]-from[2],leg[3]-from[3])));
      for (let i=0;i<4;i++) leg[i] = from[i]+(leg[i]-from[i])*rate;
    }
    return;
  }
  if (drive) {
    exits.set(a,a.tick+2);
    // The first push may turn straight into a shot. Follow the top of
    // the ball while it is still in reach, then let a full bounce leave
    // the fingers as the arm opens. Both exits use the same live sample.
    if (a.grip && a.ballHand && a.ballHand !== 'both' && p.actionPhase > .54) {
      const lead = a.ballHand === 'right' ? a.rear : a.front;
      const radius = 11*ballScale/(lineupScale*look(p.id,p.team).height);
      const down = Math.max(0,Math.min(a.hip + 7, a.grip[1] - radius) - lead[3]);
      lead[1] += down*.46;
      lead[3] += down;
    }
  } else if (p.z > .02 && p.actionAge > .8) {
    // Keep the retreat hop. Draw the feet in on the actual shot jump.
    const k = clamp(p.z/.3);
    for (const sign of [-1,1]) {
      const leg = sign < 0 ? a.left : a.right;
      leg[2] += k*(sign*15-leg[2]);
      leg[3] += k*((sign < 0 ? -10 : -14)-leg[3]);
    }
  }
  for (const side of [-1,1]) {
    const leg = side < 0 ? a.left : a.right;
    // The lead knee can change bend sides when the square jab turns into
    // a profile. Keep the support toe fixed while the knee turns over it.
    if (drive && last?.dir === a.dir && p.actionPhase < .4) {
      const from = side < 0 ? last.left : last.right;
      const d = Math.hypot(leg[0]-from[0],leg[1]-from[1]);
      if (d > 10) {
        leg[0] = from[0]+10*(leg[0]-from[0])/d;
        leg[1] = from[1]+10*(leg[1]-from[1])/d;
      }
    }
    balance(leg,side*5.4*a.twist,a.hip+1,leg[2],leg[3],22);
  }
}

// Retain the actual clamped grip on the final gather drawing. Store offsets
// in actor units so the broadcast camera can move during the release.
interface StepGrip {
  index:number; serial:number; age:number; x:number; y:number; dir:number;
  release?: { age:number; dx:number; dy:number };
}
const grips = new WeakMap<CourtCamera,StepGrip>();
export function stepGrip(cam:CourtCamera,p:PlayerState,x:number,y:number,dir:number) {
  grips.set(cam,{index:p.index,serial:p.actionSerial,age:p.actionAge,x,y,dir});
}
export function stepArc(cam:CourtCamera,p:PlayerState,raw:ProjectedPoint,root:ProjectedPoint,
  scale:number,age:number,duration:number) {
  const grip = grips.get(cam), end = Math.min(.4,.46*duration);
  if (!grip || grip.index !== p.index || grip.serial !== p.actionSerial ||
      age < 0 || age >= end || Math.abs(p.actionAge-grip.age-age) > .1) return raw;
  const size = root.scale*scale;
  // Correct the origin once and retain the simulation's airborne velocity.
  // Following the descending shooter here would stall the ball mid-flight.
  if (!grip.release) {
    if (age > .09) return raw;
    grip.release = {age, dx:(root.x-raw.x)/size+grip.x+age*grip.dir*25,
      dy:(root.y-raw.y)/size+grip.y-2-90*age};
  }
  const u = clamp((end-age)/(end-grip.release.age));
  raw.x += size*grip.release.dx*u**1.35;
  raw.y += size*grip.release.dy*u*u;
  return raw;
}
