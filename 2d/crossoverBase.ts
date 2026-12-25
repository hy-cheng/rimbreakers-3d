import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { Pose } from '../cartoonRig';
import type { CourtCamera } from '../court';
import type { Leg } from './body';
import { smoothStep } from './easing';
import { activeScreenTurn, setCutPlant } from './illustratedFootwear';
import { illustratedHipSocket } from './illustratedVal';
import { driveStride } from './drivePosture';

type Station = { x: number; y: number };
type Entry = { leg: Leg; floor: number; lift: number };
type Step = {
  id: string; index: number; serial: number; mode: string; live: number;
  origin: Station; first: number; left?: Entry; right?: Entry;
  widePlant?: number;
  start: number; last: Station; advanced: number; lead?: number; exit?: Station;
  screenStep?: 'lead' | 'trail'; released?: number;
};
const steps = new WeakMap<CourtCamera, Step>();
const mix = (x: number, y: number, t: number) => x + (y - x) * t;
const arc = (t: number) => Math.sin(Math.PI * t);

// Quick's legs were held at +/-29 through both bounces, including the
// first step after the hand change. The clip moves the root with zero
// reported velocity. Reproject each support as the hips move past it.
export function crossoverBase(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose,
    previous: Pose | undefined, floor: WeakMap<Leg, number>,
    sole: (pose: Pose, leg: Leg) => { floor: number; lift: number }) {
  if (p.index !== s.owner) return;
  let q = steps.get(cam);
  const mode = cam.getCameraMode();
  const releaseTime = q?.screenStep === 'lead' ? .27 : q?.screenStep ? .20 : .15;
  const quick = (p.actionId === EWebAction.Crossover_L || p.actionId === EWebAction.Crossover_R) &&
    (p.pose === 'OB_Quick_L' || p.pose === 'OB_Quick_R');
  if (q && (q.index !== p.index || q.id !== p.id || q.mode !== mode ||
      s.live < (q.released ?? q.live) || s.live - (q.released ?? q.live) > .10 ||
      s.live - q.live > releaseTime ||
      (p.crossAge > 0 && p.crossAge < q.start))) {
    steps.delete(cam);
    q = undefined;
  }
  const follow = q && p.actionId === EWebAction.Dribble &&
    ((p.actionSerial - q.serial) & 65535) === 1;
  const carry = a.action === 'cross' && (quick || (follow && p.crossAge > 0));
  const release = q && q.exit && follow && q.advanced > 1.5 && !p.crossAge &&
    a.action === 'dribble' && a.view === 'front' && previous?.dir === a.dir;
  if ((!carry && !release) || s.phase !== PlayPhase.Carry ||
      p.air || p.z > .04 || p.hold || p.lay || p.down || p.stun ||
      s.ultimate || s.stop || s.blocked || s.oop) {
    if (q) steps.delete(cam);
    return;
  }
  const t = p.crossAge;
  const here = { x: p.x, y: p.y };
  if (!q || (quick && q.serial !== p.actionSerial)) {
    const entry = previous && previous.dir === a.dir && t < .09 ? previous : undefined;
    const left = entry && { leg: entry.left, ...sole(entry, entry.left) };
    const right = entry && { leg: entry.right, ...sole(entry, entry.right) };
    q = { id: p.id, index: p.index, serial: p.actionSerial, mode, live: s.live, origin: here, start: t,
      last: here, advanced: t, first: left && right && left.lift > right.lift ? -1 : 1, left, right };
    steps.set(cam, q);
  }
  const hip = illustratedHipSocket(a, a.illustrated);
  const basis = cam.lens.matrixWorld.elements;
  const across = a.dir * (p.faceX * basis[0] + p.faceY * basis[2]);
  const profile = smoothStep(.19, .90, Math.abs(across));
  const depth = 1 - profile;
  const elapsed = release ? s.live - q.live : 0;
  // A running stride shows more of each segment than the tucked crossover.
  const stride = 1 + .2 * smoothStep(0, .08, elapsed);
  const fit = (side: number, x: number, y: number) => {
    // Fit the thigh and shin to their own shoe. Show flexion end-on
    // through overlap, reserving the signed forward bend for profile.
    const hx = side * hip, hy = a.hip + 1;
    const dx = x - hx, dy = y - hy;
    const span = Math.max(1, Math.hypot(dx, dy));
    // On the way down a wide closing step can take the weight again.
    const brace = q.screenStep === 'lead' ? smoothStep(.055, .125, elapsed) :
      q.screenStep === 'trail' ? smoothStep(.07, .12, elapsed) * smoothStep(hip, 10.8, side * x) : 0;
    const settle = side * across < 0 ? (release ? 1 - brace : smoothStep(1.5, 1.62, t)) : 0;
    const fold = (.83 - .36 * settle) * Math.sqrt(Math.max(0, 20 ** 2 - .25 * span ** 2)) *
      stride * profile * Math.sign(across);
    const along = .5 - .065 * depth;
    const kx = hx + along * dx + fold * dy / span;
    const ky = hy + along * dy - fold * dx / span;
    return { kx, ky };
  };
  // The first front dribble keys straighten both knees before the hips rise.
  // Unwind the last loaded bend as the first stride takes over.
  if (release) {
    q.released = s.live;
    // A screen can put either foot under the ball. Keep the opposite
    // toe down while the free shoe clears the court and lands.
    if (q.lead && q.exit && q.lead * across > .8) {
      const lead = q.lead < 0 ? a.left : a.right;
      const trail = q.lead < 0 ? a.right : a.left;
      if (!q.screenStep && elapsed < .07 && previous && activeScreenTurn.has(previous) &&
          lead[3] < -5.01 && trail[3] >= -5.01) q.screenStep = 'trail';
      if (q.screenStep) {
        const root = cam.project(p.x, p.y), at = cam.project(q.exit.x, q.exit.y);
        const dx = (at.x - root.x) * a.dir / a.scale;
        const stretch = 1 + .6 * a.squish, land = .14;
        if (q.screenStep === 'lead') {
          // The rear toe accepted the closing step. Let the lead skim
          // ahead, then unwind the brace from the shoe's actual position.
          const plantTime = .20;
          const swing = smoothStep(.115, plantTime, elapsed), lift = smoothStep(plantTime, .245, elapsed);
          lead[2] = mix(q.lead * 9.5, lead[2], swing);
          const skim = arc(smoothStep(.065, land, Math.min(elapsed, .117)));
          lead[3] -= 1.1 * skim * (1 - smoothStep(.12, plantTime, elapsed));
          const plant = q.lead * Math.max(-9.5, (q.lead * dx - 8.6) / stretch);
          const old = q.lead < 0 ? previous?.right : previous?.left;
          const from = old && elapsed > .12 ? old[2] : plant;
          trail[2] = mix(from, trail[2], smoothStep(plantTime, .265, elapsed));
          trail[3] = mix(-5, trail[3], lift);
          trail[4] *= lift;
        } else {
          if (elapsed < land) {
            const seat = smoothStep(.03, land, elapsed);
            const place = (dx - q.lead * mix(10.8, hip + 1.5, seat)) / stretch;
            // Limit the inward reach so a wider pickup can keep its own mark.
            const pull = Math.max(0, q.lead * (trail[2] - place));
            trail[2] -= q.lead * pull * (1 - smoothStep(.11, land, elapsed));
            trail[3] -= 2.1 * arc(seat);
            trail[4] += .07 * arc(seat);
          }
          const swing = smoothStep(land, .20, elapsed), lift = smoothStep(land, .17, elapsed);
          lead[2] = mix(q.lead * (9.5 + depth) / stretch, lead[2], swing);
          lead[3] = mix(-5, lead[3], lift);
          lead[4] *= lift;
        }
      }
    }
    // In a continuing dribble the trailing knee bears weight for longer
    // than in a pickup. Release it as the lead settles, before the next stride.
    const unwind = q.screenStep === 'lead' ? elapsed - .55 * Math.max(0, elapsed - .12) : elapsed;
    const unload = q.screenStep ? smoothStep(.11, .18, unwind) : smoothStep(.08, .15, elapsed);
    const weight = smoothStep(.45, .85, Math.abs(across)) * (1 - unload);
    for (const side of [-1, 1]) {
      const leg = side < 0 ? a.left : a.right;
      const { kx, ky } = fit(side, leg[2], (floor.get(leg) ?? 0) + leg[3] - profile);
      leg[0] = mix(leg[0], kx, weight);
      leg[1] = mix(leg[1], ky, weight);
    }
    return;
  }
  q.live = s.live;
  if (t < 1.16 || Math.hypot(here.x - q.last.x, here.y - q.last.y) > .0001) q.advanced = t;
  q.last = here;
  const root = cam.project(p.x, p.y);
  const offset = (mark: Station) => {
    const at = cam.project(mark.x, mark.y);
    return { x: (at.x - root.x) * a.dir / a.scale, y: (at.y - root.y) / a.scale };
  };
  const entry = offset(q.origin);
  // The short rock back establishes which ankle steps into the lane, even
  // from a rotating camera or when the chest still points at the defender.
  if (t >= .945 && !q.lead) {
    const dx = q.origin.x - p.x, dy = q.origin.y - p.y;
    // Quick retracts by a fifth of its stride before driving. Keep the
    // foot targets in court space even when the camera is still orbiting.
    if (q.start < .4 && t <= 1.05) {
      const k = Math.min(5.06, 1 / Math.max(.01, Math.hypot(dx, dy)));
      q.exit = { x: q.origin.x + k * dx, y: q.origin.y + k * dy };
    }
    q.lead = Math.abs(entry.x) > .5 ? Math.sign(entry.x) * (t > 1.25 ? -1 : 1) :
      (a.view === 'side' ? 1 : (a.view === 'front' ? -1 : 1) * (p.actionSide || 1));
  }
  // The ball-side lead will step again beside a screen. Bring the
  // trailing toe under the hips while it is already off the floor.
  if (q.lead && q.exit && t >= 1.45 && t < 1.5 && mode === 'sideline' && a.view === 'front' &&
      q.lead * across > .8 && a.dir * q.lead * p.actionSide < 0 &&
      s.players.some(u => u.team === p.team && u.actionId === EWebAction.ScreenSet &&
        Math.hypot(u.x - p.x, u.y - p.y) < 1.65)) q.screenStep = 'lead';
  // A seek can omit the windup, and contact can shorten the drive.
  // Keep the destination within the travel left on the step clock.
  const target = q.exit ? offset(q.exit) : { x: 0, y: 0 };
  if (q.lead && q.exit && t < 1.02 && q.widePlant == null)
    q.widePlant = driveStride(a, q.lead, across, target.x - entry.x);
  const distance = q.exit ? Math.hypot(q.exit.x - p.x, q.exit.y - p.y) : 0;
  const travel = Math.min(1, Math.max(0, 1.62 - t) * 3.65 / Math.max(.001, distance));
  const drive = travel * (1 - smoothStep(.02, .14, t - q.advanced));
  const end = { x: target.x * drive, y: target.y * drive };
  for (const side of [-1, 1]) {
    const from = side < 0 ? q.left : q.right;
    const old = from?.leg;
    const leg = side < 0 ? a.left : a.right;
    const begin = side === q.first ? 0 : .16;
    const open = old ? smoothStep(begin, begin + .16, t) : 1;
    let x = side * 14.5 + entry.x;
    let y = -2 + side * 1.6 + entry.y;
    let lift = 0, roll = 0;
    if (old && from && open < 1) {
      lift = mix(from.lift, 0, open) + arc(open) * Math.min(4, Math.abs(x - old[2]) * .38);
      x = mix(old[2], x, open);
      y = mix(from.floor, y, open);
    }
    // Load the braking leg before the low bounce. The opposite shoe
    // reaches first, then accepts the weight while the back foot closes.
    const stagger = a.view === 'back' ? (side < 0 ? -1.6 : -5) : 0;
    if (q.lead && side !== q.lead) {
      const check = smoothStep(.945, 1.165, t), close = smoothStep(1.45, 1.615, t);
      const brake = q.widePlant ?? 12 - Math.min(11, Math.abs(target.x - entry.x) * .30);
      x = mix(mix(x, entry.x + side * brake, check), end.x + side * (q.screenStep === 'lead' ? 8.6 : 10.8), close);
      y = mix(mix(y, mix(entry.y, target.y, .22) - 1, check), end.y + stagger, close);
      lift = 3.4 * arc(check) + 4.8 * arc(close);
      roll = .18 * smoothStep(1.33, 1.45, t) * (1 - close);
    } else if (q.lead) {
      const reach = smoothStep(1.165, 1.45, t);
      // First open beside the ball, then send the shoe away in depth.
      // Otherwise the back view hides the whole calf behind the shorts.
      const away = smoothStep(4, 22, entry.y - end.y);
      const advance = smoothStep(1.165 + .10 * away, 1.45, t);
      x = mix(x, end.x + side * (9.5 + depth), reach);
      // Open the moving toe on the way up. Return to the authored
      // position and velocity before the weight changes feet.
      if (q.widePlant) x += side * 4.2 * arc(reach);
      y = mix(y, end.y + stagger, advance);
      // Fold the free ankle on the rising bounce. End the extra lift
      // before toe contact and keep the foreshortened view end-on.
      const tuck = q.exit ? smoothStep(1.26, 1.415 - .02 * away, t) : 0;
      lift = (4 - 1.7 * away) * (arc(reach) + profile * drive * 4 * tuck * (1 - tuck));
      roll = -.08 * arc(reach);
    }
    const ground = y / (1 - a.squish);
    x /= 1 + a.squish * .6;
    const { kx, ky } = fit(side, x, ground - 5 - profile - lift);
    const blend = smoothStep(0, .14, t);
    leg[0] = old ? mix(old[0], kx, blend) : kx;
    leg[1] = old ? mix(old[1], ky, blend) : ky;
    leg[2] = x;
    leg[3] = -5 - lift;
    leg[4] = old ? mix(old[4], roll, blend) : roll;
    floor.set(leg, ground);
    // In a front drawing the two soles can pivot about opposite ends.
    // Let the heel peel without lifting the supporting toe as well.
    if (roll) leg[3] += Math.max(0, sole(a, leg).lift - lift);
  }
  if (q.lead && q.exit) setCutPlant(a, -q.lead, q.exit.x - q.origin.x, q.exit.y - q.origin.y, t);
}
