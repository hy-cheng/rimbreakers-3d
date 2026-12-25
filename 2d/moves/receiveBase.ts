import { EWebAction as Action, PlayPhase, type MatchState, type PlayerState } from '../../../sim/types';
import type { CourtCamera } from '../../court';
import type { Pose } from '../../cartoonRig';
import type { Leg } from '../body';
import { padBasis } from '../dribblePlant';
import { ease } from '../easing';
import { motionHistory } from '../illustratedMotion';
import { illustratedHipSocket } from '../illustratedVal';
import { viewMotion } from '../ball';
import { paintedFootDirection, inheritShoeKeys, turnShoes } from '../illustratedFootwear';
import { turnFeet } from '../posterTurn';
import { stridePelvis } from '../strideFlow';
import { receiveFlight } from './meetPass';

type Contact = { x: number; lift: number; floor: number; width: number };
type Sole = (pose: Pose, leg: Leg) => Contact;
type Side = -1 | 1;
type Step = {
  side: Side; dir: number; speed: number; x: number; y: number; start: number; contact: number;
  free?: { x: number; floor: number; lift: number; kx: number; ky: number; tilt: number };
  brake?: number; off?: number; transfer?: number;
};
type Feet = { left: Contact; right: Contact };
type Slope = { left: number; right: number };
type Approach = {
  time: number; mode: string; serial?: number; passer?: number; inside?: boolean;
  arrival?: number;
  stride?: {left: Leg; right: Leg}; approaching?: boolean;
  angle?: ReturnStep; prev: Feet; delta: Slope; dir: number;
  from?: Feet; slope?: Slope; step?: Step; result?: Pose;
};

const runs = motionHistory<Approach>();
const sides = [-1, 1] as const;
function key(side: number) { return side < 0 ? 'left' : 'right'; }
function mix(a: number, b: number, t: number) { return a + t * (b - a); }

// Keep the running foot under the incoming pass. Only enter while moving
// forward. Backing into a pass and deliberate set catches use their own gait.
export function receiveBase(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose,
  sole: Sole, stepFloor: WeakMap<Leg, number>): Pose | undefined {
  if (p.team !== s.team || !a.illustrated ||
    s.stop || s.ultimate || s.oop || s.blocked || p.air || p.z || p.stun || p.down ||
    p.hold || p.crossAge || p.lay || (s.phase !== PlayPhase.Pass && s.phase !== PlayPhase.Carry)) return;
  const run = a.action === 'run' && p.index !== s.owner;
  const receive = p.actionId === Action.CatchBall && a.action === 'catch';
  const go = p.actionId === Action.Dribble && s.owner === p.index && a.action === 'dribble';
  if (!run && !receive && !go) return;
  const mode = cam.getCameraMode(), t = s.live;
  const history = runs(cam, p);
  let r = history.value;
  if (r && (r.mode !== mode || t < r.time || t - r.time > .056)) r = history.value = undefined;
  if (r?.time === t) return r.result;
  const floor = { left: sole(a, a.left), right: sole(a, a.right) };
  if (run) {
    const elapsed = r ? Math.max(.25, 60 * (t - r.time)) : 1;
    const delta = {
      left: r ? (floor.left.floor - r.prev.left.floor) / elapsed : 0,
      right: r ? (floor.right.floor - r.prev.right.floor) / elapsed : 0
    };
    const stride = mode === 'sideline' ? { left: a.left, right: a.right } : undefined;
    history.value = { time: t, mode, dir: a.dir, prev: floor, delta, stride };
    return;
  }
  const speed = Math.hypot(p.vx, p.vy);
  if (!r) return;
  if (receive && r.serial === undefined) {
    // A runner crossing the lane or coming back to a chest pass can plant.
    // An upcourt catch, a cut away from the ball and a backpedal keep
    // their existing stride.
    const passer = receiveFlight(p, s);
    if (!passer) return;
    const dx = passer.x - p.x, dy = passer.y - p.y;
    const distance = Math.hypot(dx, dy);
    if (speed < 3.15 || distance < 1 || p.vx * p.faceX + p.vy * p.faceY < .5 * speed ||
      dx * p.vx + dy * p.vy < .08 * speed * distance) return;
    const lateral = Math.abs(p.vy) / speed, face = p.team ? -1 : 1;
    const chest = passer.actionId === Action.PassChest;
    const reverse = chest && lateral >= .33 && lateral < .64 && -face * p.vx > 3 && p.y * p.vy > 0;
    if (!reverse && lateral < .64) return;
    // A chest pass met across the lane while still advancing calls for
    // a shorter inside plant. Roll off that pad if the stride continues.
    r.inside = chest && face * p.vx > 0;
    // A short pass can open with the running leg already descending.
    // Its visible heel reaches the threshold at different times between
    // lenses. Project both from the same remaining flight interval.
    if (r.inside && p.actionAge >= .045 && s.playDuration && s.playElapsed != null)
      r.arrival = t + Math.max(0, s.playDuration - s.playElapsed);
    r.passer = s.owner;
    r.serial = p.actionSerial;
    if (reverse) {
      const scale = Math.min(1, 4.8 / speed);
      const vx = p.vx * scale, vy = p.vy * scale;
      r.angle = {
        start: t, speed, face, across: p.vy > 0 ? 1 : -1,
        heel: { x: p.x + .058 * vx, y: p.y + .12 * vy },
        pivot: { x: p.x + .154 * vx, y: p.y + .236 * vy }
      };
    } else if (mode === 'sideline' && p.actionAge < .045) {
      r.from = r.prev;
      r.slope = r.delta;
      r.approaching = r.dir !== a.dir;
    }
  }
  // Retain the actual release through the passer's next stride. Only
  // the intended receiver can continue the plant into possession.
  if (s.phase === PlayPhase.Pass ? s.owner !== r.passer : s.owner !== p.index) return;
  const cut = r.inside;
  if (r.angle) {
    if (receive && p.actionSerial !== r.serial) return;
    r.time = t;
    r.result = reverseStep(cam, p, s, a, floor, r.angle, stepFloor);
    return r.result;
  }
  if (receive ? p.actionSerial !== r.serial : !r.step || t - r.step.contact > .49) return;
  r.time = t;
  r.result = undefined;
  const prior = r.prev;
  r.prev = floor;

  // Restore the outgoing runner's floor while CatchBall is still easing in
  // its own court depth. The previous height already contains the lift.
  if (receive && r.from && p.actionAge < .06) {
    const keep = 1 - ease(p.actionAge / .06);
    const next = { ...a };
    for (const side of sides) {
      const k = key(side), foot = floor[k];
      const prior = r.from[k].floor;
      if (Math.abs(prior) < 2.5) continue;
      const rate = Math.max(-1.8, Math.min(1.8, r.slope![k]));
      const shift = keep * (prior + rate * (1 + 60 * p.actionAge));
      const leg: Leg = [...a[k]];
      let lift = foot.lift;
      if (r.approaching && r.stride) {
        const old = r.stride[k], back = r.dir * a.dir;
        leg[0] = mix(leg[0], back * old[0], keep);
        leg[2] = mix(leg[2], back * old[2], keep);
        leg[1] = mix(leg[1], old[1], keep);
        if (prior < 0) {
          const give = Math.min(lift, 1.45 + ease(p.actionAge / .055));
          leg[3] += give;
          lift -= give;
        } else {
          lift += 1.13;
          leg[3] -= 1.13;
        }
      }
      leg[1] += .48 * shift * ease(p.actionAge / .065);
      if (r.approaching) {
        const end = foot.floor + shift - lift - 5.3;
        leg[1] = Math.max(end - 21.6, Math.min(end - 7.4, leg[1]));
      }
      turnFeet.set(leg, { ...foot, floor: foot.floor + shift, lift });
      next[k] = leg;
    }
    if (next.left !== a.left || next.right !== a.right) r.result = next;
    return r.result;
  }

  const lane = p.team ? -1 : 1;
  if (!r.step && receive && p.actionAge >= .06 && p.actionAge < .223 && speed > 2.7) {
    // CatchBall borrows the incoming stride. Pick the approaching sole,
    // before the shoulders turn or the raw left/right drawing swaps.
    for (const side of sides) {
      const shoe = a[key(side)], other = a[key(-side)];
      if (shoe[3] < -9.7 || shoe[3] > -5.4 || other[3] > -10.3 || prior[key(side)].lift <= floor[key(side)].lift + .08) continue;
      // Project the first metatarsal in court metres. The wing catch
      // steps toward the hoop, the slower inside cut plants under the hip.
      const lateral = cut ? .125 : .111 + .022 * ease((Math.abs(p.vx) - .8) / 1.4);
      const lead = r.arrival != null ? Math.max(0, r.arrival - t) + .09 : undefined;
      r.step = {
        side, speed, dir: a.dir, start: t,
        contact: r.arrival != null ? Math.max(t + .025, r.arrival + .04) : t + Math.max(.048, Math.min(.078, -.017 * (5 + shoe[3]))),
        x: p.x + (lead ?? .106) * p.vx + (cut ? 0 : lane * .121),
        y: p.y + (lead ?? lateral) * p.vy
      };
      break;
    }
  }
  const step = r.step;
  if (!step) return;
  const dt = t - step.contact;
  if (dt > 0 && speed < Math.min(3.1, step.speed * .6) && receive && s.owner === p.index && step.brake === undefined) {
    step.brake = t;
    const k = key(-step.side), leg = a[k];
    step.free = {
      x: leg[2] * a.dir, floor: floor[k].floor, lift: floor[k].lift,
      kx: leg[0] * a.dir, ky: leg[1], tilt: leg[4] * a.dir
    };
  }
  // The dribble age is a bounce phase. Time the exit from possession.
  if (go) step.transfer ??= t;
  const brake = step.brake === undefined ? 0 : ease((t - step.brake) / .126);
  const end = step.transfer === undefined ? 0 : ease((t - step.transfer - .129) / .083);
  const slide: Side = step.brake === undefined && !r.approaching && a.dir !== step.dir ? (step.side === 1 ? -1 : 1) : step.side;
  if (cut && dt > .165 && !step.brake && speed > .62 * step.speed) step.off ??= t;
  // In a slow turn the new dribble drawing can put the passing heel in
  // the old support slot. Wait for acceleration before reading its lift.
  const canLift = step.brake === undefined || speed > 3.15;
  if (canLift && dt > .085 && (speed > 3.45 || !!step.transfer) && a[key(slide)][3] < -5.34) step.off ??= t;
  const roll = step.off === undefined ? 0 : ease((t - step.off) / .087);
  if (roll >= 1 || end >= 1) return;
  const load = ease((t - step.start + .016) / (step.contact - step.start + .016)) * (1 - roll) * (1 - end);
  if (!load) return;
  const next = { ...a };
  const fx = a.dir * a.scale * (1 + .6 * a.squish), fy = a.scale * (1 - a.squish);
  const root = cam.project(p.x, p.y), body = stridePelvis(a), socket = illustratedHipSocket(a, a.illustrated);
  const pad = cam.project(step.x, step.y);
  const from = step.brake === undefined ? 0 : ease((t - step.brake) / .147);
  const release = step.transfer === undefined ? 0 : ease((t - step.transfer) / .124);
  const frontal = cut && !step.brake && mode === 'sideline';
  const trailing = step.brake === undefined ? undefined :
    cam.project(p.x + lane * (cut ? .18 : -.22), p.y - Math.sign(p.vy) * .209);
  for (const side of sides) {
    const k = key(side), source = key(go ? side : side * slide * step.side);
    const leg: Leg = [...a[source]], g = floor[source];
    const sign = go ? 1 : slide * step.side;
    leg[0] *= sign;
    leg[2] *= sign;
    leg[4] *= sign;
    const toe = paintedFootDirection(a, side), factor = padBasis(toe);
    const stable = side === slide;
    let x = leg[2], plane = g.floor, lift = g.lift;
    if (stable) {
      x = mix(x, (pad.x - a.x) / fx - 7.67 * factor, load);
      plane = mix(g.floor, (pad.y - root.y) / fy, load);
      lift = g.lift * (1 - load);
      if (cut && roll && !step.brake) {
        const peel = Math.sin(Math.PI * Math.sqrt(roll));
        lift += 1.13 * peel;
      }
    } else if (trailing && step.free) {
      const initial = step.free;
      x = mix(mix(initial.x * a.dir, (trailing.x - a.x) / fx - 5.2 * factor, from), x, release);
      plane = mix(mix(initial.floor, (trailing.y - root.y) / fy, from), plane, release);
      lift = mix(mix(initial.lift, 5.35, from), lift, release);
      if (step.transfer !== undefined && mode === '2k') {
        // Tuck the passing heel over its support in a rear three-quarter
        // crossing without widening either leg or moving the planted shoe.
        const rise = t - step.transfer;
        const arc = ease(rise / .06) * (1 - ease((rise - .07) / .068));
        const gap = Math.abs(x - (pad.x - a.x) / fx + 7.67 * factor);
        lift += 3.9 * arc * ease((10 - gap) / 8);
      }
    } else if (r.approaching && receive && p.actionAge < .208 && g.lift > 1) {
      const lower = 1 - ease((p.actionAge - .066) / .121);
      lift -= Math.min(lift - .7, 2.4 * lower);
      leg[1] = Math.min(leg[1], plane - lift - 5.4 - 7.5 * Math.sqrt(lower));
    } else if (frontal && g.lift > 1) {
      // Facing the high camera, the swinging shin shortens as the ankle
      // comes past the stance leg. Open the calf by unfolding the heel.
      const arc = ease((t - step.start + .04) / .083) * ease((.114 - dt) / .093);
      if (!arc) continue;
      lift -= Math.min(lift - .5, 3.85 * arc);
    } else if (sign === 1) continue;
    else {
      stepFloor.set(leg, g.floor);
      next[k] = leg;
      continue;
    }
    const change = x - leg[2], dy = plane - lift - g.floor + g.lift;
    leg[0] += change * .51;
    leg[1] += dy * (!stable && frontal ? -.02 : .45);
    leg[2] = x;
    leg[3] += g.lift - lift;
    if (!stable && step.free) {
      leg[0] = mix(step.free.kx * a.dir, leg[0], release);
      leg[1] = mix(step.free.ky, leg[1], release);
      leg[4] = mix(step.free.tilt * a.dir, leg[4], Math.max(from, release));
    }
    if (stable) {
      leg[3] = mix(leg[3], -5 - lift, load);
      leg[4] *= 1 - load;
    }
    if (brake || stable) {
      // Apply the usual two-link bend along the projected toe, reducing
      // its visible width when the transverse cut is nearly head-on.
      const flatten = (1 - end) * ease((brake - .14) / .47) * .58;
      const hx = side * socket * (1 - flatten) + (body?.shift ?? 0), hy = a.hip + 1 + side * socket * (body?.roll ?? 0);
      const dx = x - hx, dy = plane - lift - 5.45 - hy, span = Math.max(1, Math.hypot(dx, dy));
      const along = frontal ? .72 * Math.abs(p.vx) / Math.max(.35, speed) : 1;
      const bend = Math.sqrt(Math.max(0, 20.2 * 20.2 - .25 * span * span)) * toe * .9 * along;
      const amount = stable ? load : brake * (1 - release);
      leg[0] = mix(leg[0], hx + .5 * dx + bend * dy / span, amount);
      leg[1] = mix(leg[1], hy + .5 * dy - bend * dx / span, amount);
    }
    if (!stable || (roll > .12 && !step.brake)) {
      next[k] = leg;
      stepFloor.set(leg, plane);
      const actual = sole(next, leg);
      stepFloor.set(leg, 2 * plane - actual.floor);
      leg[3] += actual.lift - lift;
      // Rear dribble stagger adds a second floor. Carry its actual
      // height through the first swing instead of re-seating the heel.
      if (!stable && step.brake && release < 1 && Math.abs(plane - actual.floor) > .1) {
        leg[3] += (plane - actual.floor) * (1 - release);
        turnFeet.set(leg, { ...actual, floor: plane, lift });
      }
    } else turnFeet.set(leg, { ...g, x: x + 3.35 * factor, floor: plane, lift });
    next[k] = leg;
  }
  // Facing depends on the final separation of both ankles. Reconcile
  // the pad offset once against the finished pair.
  const planted = next[key(slide)], goal = turnFeet.get(planted);
  if (goal && planted !== a[key(slide)]) {
    const diff = load * 7.67 * (padBasis(paintedFootDirection(a, slide)) - padBasis(paintedFootDirection(next, slide)));
    planted[0] += .5 * diff;
    planted[2] += diff;
    goal.x += diff;
  }
  inheritShoeKeys(next, a);
  r.result = next;
  return next;
}

type ReturnStep = {
  start: number; speed: number; face: Side; across: Side; braking?: boolean;
  heel: { x: number; y: number };
  pivot: { x: number; y: number };
  caught?: number; off?: number;
  exit?: { x: number; y: number };
};

// A diagonal run back to the passer brakes in two steps. The trailing
// foot comes past the first heel to turn her weight back toward the rim.
// Keep each contact in court space through the shoulder and camera turn.
function reverseStep(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose,
  floor: Feet, turn: ReturnStep, stepFloor: WeakMap<Leg, number>): Pose | undefined {
  const phase = s.live - turn.start;
  // A running catch with no real deceleration must stay in its stride.
  if (phase <= .05) return;
  turn.braking ??= Math.hypot(p.vx, p.vy) < .9 * turn.speed;
  if (!turn.braking || phase > .82) return;
  if (s.owner === p.index && turn.caught === undefined) {
    turn.caught = s.live;
    turn.exit = { x: p.x + .5 * turn.face, y: p.y - .4 * turn.across };
  }
  const age = turn.caught === undefined ? 0 : s.live - turn.caught;
  const gather = ease((phase - .056) / .144);
  if (age > .39 && floor[key(-turn.face)].lift > .7) turn.off ??= s.live;
  const weight = ease((phase - .050) / .10) * (1 - ease((age - .479) / .093)) *
    (turn.off ? 1 - ease((s.live - turn.off + .012) / .087) : 1);
  if (weight <= 0) return;
  const exit = turn.exit ?? turn.heel;
  const drive = ease((age - .067) / .18);
  const x = mix(turn.heel.x, exit.x, drive), y = mix(turn.heel.y, exit.y, drive);
  const reach = ease((.96 - Math.hypot(x - p.x, y - p.y)) / .25);
  if (!reach) return;
  const toe = cam.project(x, y);
  const stop = cam.project(turn.pivot.x, turn.pivot.y);
  const root = cam.project(p.x, p.y);
  const fx = a.dir * a.scale * (1 + .6 * a.squish), fy = a.scale * (1 - a.squish);
  const body = stridePelvis(a), socket = illustratedHipSocket(a, a.illustrated);
  const result = { ...a };
  const turning = turn.caught !== undefined && age < .34;
  if (turning) {
    const facing = viewMotion(cam, p.faceX, p.faceY);
    turnShoes(result, Math.atan2(facing.across, facing.depth) * a.dir);
  }
  const original = { left: paintedFootDirection(result, -1), right: paintedFootDirection(result, 1) };
  // Match the near and far drawings by projection until the knee passes
  // the support. Hand the same pad to the incoming dribble stride there.
  const ordered = (stop.x - toe.x) * fx < 0 ? -1 : 1;
  const lead = age >= .331 ? turn.face : ordered;
  const leave = ease((age - .239) / .12);
  const braceLoad = weight * reach * gather * (1 - ease((age - .250) / .152));
  const crossing = ordered === turn.face ? 0 : ease((age - .287) / .046) * (1 - ease((age - .334) / .052));
  for (const side of sides) {
    const k = key(side), source = age > .20 && lead !== turn.face ? key(-side) : k;
    const foot = floor[source], input = a[source], leg: Leg = [...input];
    const brace = side === lead, target = brace ? stop : toe;
    const load = brace ? braceLoad : weight * reach;
    if (load <= 0) continue;
    const axis = original[k], bias = padBasis(axis);
    const x = mix(input[2], (target.x - a.x) / fx - 7.67 * bias, load);
    const plane = mix(foot.floor, (target.y - root.y) / fy, load);
    const rise = brace ? leave * 10 : turn.off ? foot.lift : 4.6 * Math.sin(Math.PI * drive);
    // Floor depth and heel lift add in the high view. Preserve space for
    // the calf rather than folding the collar on top of the bent knee.
    const tuck = brace ? ease((age - .274) / .064) * (1 - ease((age - .358) / .042)) : 0;
    const targetLift = mix(foot.lift, rise, load);
    const open = tuck * Math.max(0, targetLift - plane - 15);
    const lift = targetLift - open;
    const hx = side * (1 - crossing) * socket + (body?.shift ?? 0);
    const hy = a.hip + 1 + side * socket * (body?.roll ?? 0);
    const dx = x - hx, dy = plane - lift - 5.45 - hy;
    const span = Math.max(1, Math.hypot(dx, dy));
    const pole = .72 * axis * Math.sqrt(Math.max(0, 20.2 * 20.2 - .25 * span * span));
    const bend = pole * Math.min(1, .175 * dy * span / Math.max(.001, -pole * dx));
    leg[0] = mix(input[0], hx + dx * .5 + bend * dy / span, load);
    leg[1] = mix(input[1], hy + dy * .5 - bend * dx / span, load);
    leg[2] = x;
    leg[3] = mix(input[3], -5 - rise, load) + open;
    const room = Math.max(0, leg[1] - (plane - lift - 12.5));
    leg[1] -= room * ease(load / .18);
    leg[4] *= 1 - load * (1 - Math.min(1, rise / 4));
    result[k] = leg;
    // Keep the normal stride solver up to the weight transfer. Switching
    // immediately to the new foot lock also replaces the incoming knee.
    if (turn.caught === undefined && load < .75) stepFloor.set(leg, plane);
    else turnFeet.set(leg, { ...foot, x: x + 3.35 * bias, floor: plane, lift });
  }
  for (const side of sides) {
    const leg = result[key(side)];
    if (leg === a[key(side)]) continue;
    const prior = padBasis(original[key(side)]);
    const bias = padBasis(paintedFootDirection(result, side)) - prior;
    const dx = -(side === lead ? braceLoad : weight * reach) * 7.67 * bias;
    leg[0] += .5 * dx;
    leg[2] += dx;
    const held = turnFeet.get(leg);
    if (held) held.x += dx;
  }
  inheritShoeKeys(result, a);
  return result;
}
