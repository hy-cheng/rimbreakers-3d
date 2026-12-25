import { ease as smooth } from './easing';
import { EWebAction, type MatchState, type PlayerState } from '../../sim/types';
import type { Pose } from '../cartoonRig';
import type { CourtCamera } from '../court';
import type { Leg, Point } from './body';

interface Pelvis { shift: number; roll: number; drive: number; lateral: number }
const pelvisKey = Symbol('stride pelvis');
type Supported = { [pelvisKey]?: Pelvis };
export function stridePelvis(a: object) { return (a as Supported)[pelvisKey]; }

// Weight crosses the hips as the unloaded knee comes through. Work on
// the drawing's local copy, leaving the simulation and support shoe alone.
export function strideFlow(a: Pose, p: PlayerState, s: MatchState, cam: CourtCamera,
  sole: (a: Pose, leg: Leg) => {lift:number}) {
  if ((a.action !== 'run' && a.action !== 'dribble') ||
      p.actionId < EWebAction.Walk || p.actionId > EWebAction.Dribble ||
      p.z > .04 || p.down || p.stun || p.hold || p.crossAge || s.ultimate || s.freeze ||
      (a.action === 'dribble' && p.index !== s.owner)) return;
  const speed = Math.hypot(p.vx, p.vy);

  // Short approach steps from behind need a clear support lane on each side.
  if (p.actionId === EWebAction.Walk && a.action === 'dribble' && a.view === 'back' && speed < 3.4) {
    const weight = smooth((3.4 - speed) / .95);
    for (const side of [-1, 1]) {
      const leg = side === 1 ? a.right : a.left;
      const inward = 11 - side * leg[2];
      if (inward <= 0) continue;
      const correction = weight * (inward - 4 * (1 - Math.exp(-inward / 4)));
      leg[2] += side * correction;
      leg[0] += side * correction * .90;
    }
  }
  if (speed < 1.45) return;
  const m = cam.lens.matrixWorld.elements;
  const lateral = (m[0]*p.vx + m[2]*p.vy)*a.dir/speed;
  const drive = smooth((speed-1.45)/2.65);
  const left = sole(a, a.left).lift, right = sole(a, a.right).lift;
  // Separate the recovering foot from the planted sole as they pass
  // in a diagonal projection. The grounded shoe keeps its contact.
  if (a.action === 'dribble' && a.view !== 'side') {
    const facing = Math.abs(m[0]*p.faceX + m[2]*p.faceY);
    const quarter = smooth((facing-.32)/.27)*smooth((.97-facing)/.16);
    const overlap = smooth(1-Math.abs(a.left[2]-a.right[2])/11);
    const leg = left > right ? a.left : a.right;
    const lift = 5*drive*quarter*overlap*smooth(Math.abs(left-right)/4);
    if (a.view === 'back') {
      const spread = (left > right ? -1 : 1)*lift;
      leg[2] += spread;
      leg[0] += .5*spread;
    }
    // Stay on the same side of the rear tread switch in sole().
    const rise = a.view === 'back' && leg[3] >= -12 ? Math.min(lift,12+leg[3]) : lift;
    leg[3] -= rise;
    leg[1] -= .55*rise;
  }
  const load = drive*(smooth(left/9)-smooth(right/9));
  const depth = Math.max(0, 1-lateral*lateral);
  const shift = load*(.54 + depth*.94);
  const roll = load*.105;
  (a as Supported)[pelvisKey] = { shift, roll, drive, lateral };
  for (const side of [-1,1]) {
    const leg = side === 1 ? a.right : a.left;
    const lift = side === 1 ? right : left;
    // Narrow only the transverse component of the airborne step. A long
    // profile stride must retain its full travel along the running lane.
    const narrow = -side*drive*depth*smooth((lift-.4)/5.6)*Math.min(3.4, Math.max(0, side*leg[2]-2.5));
    leg[2] += narrow;
    leg[0] += (narrow+shift)*.5;
    leg[1] += side*roll*2.6;
    // In a head-on projection most of the knee bend is in depth. Retain
    // its side of the hip-to-foot line, but shed the wide defensive flare.
    const inward = drive*smooth((depth-.68)/.30);
    if (inward > 0) {
      const hx = side*5.4*a.twist+shift, hy = a.hip+1+side*roll*5.4*a.twist;
      const u = Math.max(0,Math.min(1,(leg[1]-hy)/Math.max(1,leg[3]-hy)));
      const pole = leg[0] - (hx+(leg[2]-hx)*u);
      leg[0] -= inward*.78*Math.sign(pole)*Math.max(0,Math.abs(pole)-.6);
    }
  }
}

// The lifting heel bends around the ball of the foot. The toe and the
// court contact underneath it retain their authored projection.
export function forefootFlex(a:object, x:number, lift:number, pitch:number) {
  const f = stridePelvis(a);
  if (!f || f.lateral <= 0) return 0;
  return .19*f.drive*smooth((f.lateral-.5)*2)*smooth((-x-2)/9)*
    (1-smooth((lift-1.2)/5))*smooth((pitch+.04)/.25);
}

export function alignStrideKnee(hip:Point, knee:Point, ankle:Point, aim:number) {
  const dx = ankle[0]-hip[0], dy = ankle[1]-hip[1], span = Math.hypot(dx,dy);
  if (span < 10 || dy < 8) return;
  const ux = dx/span, uy = dy/span;
  const x = knee[0]-hip[0], y = knee[1]-hip[1];
  const along = Math.max(0, Math.min(span, x*ux+y*uy));
  const bend = Math.max(.8, (x*uy-y*ux)*aim);
  const max = Math.max(22.2, span*.5+.05);
  const z = Math.min(max, Math.max(span-max, along));
  const out = aim*Math.min(bend, Math.sqrt(Math.max(0, max*max-Math.max(z, span-z)**2)));
  knee[0] = hip[0]+ux*z+uy*out;
  knee[1] = hip[1]+uy*z-ux*out;
}
