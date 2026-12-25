import { padBasis, whipSupport } from './dribblePlant';
import { ballScale } from './ballSize';
import { EWebAction as Act, PlayPhase, type PlayerState, type MatchState } from '../../sim/types';
import type { CourtCamera } from '../court';
import { actorScale, ballPoint, bindGrip } from './ball';
import { elbow } from './dunks/mechanics.mjs';
import { ease } from './dunks/playback';
import { clamp } from './ink';
import type { Arm, Leg } from './body';
import type { JointPose } from './poseBlend';
import { turnFeet } from './posterTurn';
import { activeScreenTurn, paintedFootDirection } from './illustratedFootwear';

type Pose = JointPose & {
  x: number; y: number; scale: number; squish: number;
  action?: JointPose['poseAction']; transfer?: boolean;
  grip?: readonly number[]; ballY?: number; liveGather?: boolean;
};
type Contact = { x: number; lift: number; floor: number; width: number };
type Legs = { left: Leg; right: Leg };
type Sample = Legs & {
  front: Arm; rear: Arm; x: number; dir: number; bx: number; by: number;
  ground: { left: Contact; right: Contact };
};
type Track = {
  owner: number; hero: string; time: number; screen: number;
  state?: MatchState; last?: Sample; turn?: { time: number; dir: number }; pickup?: boolean;
  target?: Legs & { pose: Pose; hip: number };
};
const curves = new WeakMap<CourtCamera, Track>();
const legs = ['left', 'right'] as const;

// Compare joints in the same screen direction, even when a glance at the
// basket has just reversed the actor's drawing.
function limit(v: Arm | Leg, old: Arm | Leg, dir: number, start: number, end: number) {
  let changed = false;
  for (const i of [0, 2] as const) {
    const j = i === 0 ? 1 : 3;
    const ox = old[i] * dir, oy = old[j], dx = v[i] - ox, dy = v[j] - oy;
    const t = (i === 0 ? start : end) / Math.max(.01, Math.hypot(dx, dy));
    if (t < 1) {
      v[i] = ox + t * dx;
      v[j] = oy + t * dy;
      changed = true;
    }
  }
  return changed;
}

// Brake at a set screen, then transfer weight through the retreat. Marks
// live on the court so the camera can move independently of the forefoot.
type Pad = { x: number; y: number; lift: number };
type Brake = {
  owner: number; mode: string; time: number; speed: number; dir: number; view: string;
  left: Pad; right: Pad; stopped?: number;
  landed?: Pad; back?: Pad; returned?: Pad; reset?: Pad;
};
const screens = new WeakMap<CourtCamera, Brake>();

function brace<P extends Pose>(cam: CourtCamera, p: PlayerState, s: MatchState, a: P,
    sole: (pose: P, leg: Leg) => Contact) {
  if (p.id !== 'dani_reyes' || s.owner !== p.index) return;
  let last = screens.get(cam);
  const mode = cam.getCameraMode();
  if (last && (last.owner !== p.index || last.mode !== mode || last.dir !== a.dir ||
      last.view !== a.view || s.live < last.time || s.live - last.time > .065)) {
    screens.delete(cam);
    last = undefined;
  }
  // The shadow and the figure can request the very same pose. Its own
  // contact flag on the second draw must not clear the next support.
  if (last?.time === s.live) return;
  const pivot = last?.stopped != null && a.action === 'cross' && a.special === 'Hesitation' &&
    p.actionId === Act.Hesitation && p.crossAge < .18;
  const carry = a.action === 'dribble' && !a.special && p.actionId === Act.Dribble && !p.crossAge;
  if ((!pivot && !carry) || a.modifier !== 'none' || p.pose !== 'Pass_Chest' || p.hold ||
      p.air || p.z || p.down || p.stun || s.phase !== PlayPhase.Carry || s.freeze || s.paused ||
      s.stop || s.ultimate || s.oop || turnFeet.has(a.left) || turnFeet.has(a.right)) {
    if (last) screens.delete(cam);
    return;
  }
  const speed = Math.hypot(p.vx, p.vy);
  if (last?.stopped == null && (speed > 1.18 || !s.players.some(q =>
    q.team === p.team && q.actionId === Act.ScreenSet && Math.hypot(q.x - p.x, q.y - p.y) < .96))) {
    if (last) screens.delete(cam);
    return;
  }
  const sx = a.scale * a.dir * (1 + .6 * a.squish), sy = a.scale * (1 - a.squish);
  const root = cam.project(p.x, p.y);
  function mark(x: number, y: number, lift = 0): Pad {
    const eye = cam.lens.position;
    const ray = eye.clone().set(2 * x / cam.width - 1, 1 - 2 * y / cam.height, .5).unproject(cam.lens).sub(eye);
    const d = -eye.y / ray.y;
    return {x: eye.x + ray.x * d, y: eye.z + ray.z * d, lift};
  }
  function pad(side: -1 | 1) {
    const toe = paintedFootDirection(a, side), factor = padBasis(toe);
    const leg = side < 0 ? a.left : a.right;
    return {toe, factor, g: sole(a, leg), u: leg[2] + 7.67 * factor};
  }
  function capture(side: -1 | 1) {
    const {g, u} = pad(side);
    return mark(a.x + u * sx, root.y + g.floor * sy, g.lift);
  }
  if (last?.stopped == null) {
    if (last && last.speed > .66 && speed <= .66) last.stopped = last.time;
    else {
      if (speed > .66) screens.set(cam, {owner: p.index, time: s.live, mode, dir: a.dir, view: a.view,
        speed, left: capture(-1), right: capture(1)});
      else screens.delete(cam);
      return;
    }
  }
  last.time = s.live;
  const age = s.live - last.stopped;
  if (age >= .77 || speed > 2) {
    screens.delete(cam);
    return;
  }

  // A foreshortened, double-support entry can put both heels on the
  // ground. Use the physical bare leg to lead when the lift is ambiguous.
  const support = Math.abs(last.left.lift - last.right.lift) > .18
    ? (last.left.lift < last.right.lift ? -1 : 1) : (a.view === 'back' ? -a.dir : a.dir);
  const end = clamp((age - .309) / .128);
  const advance = ease((age - .442) / .161);
  const settle = ease((age - .61) / .12);
  const release = ease((age - .616) / .14);
  for (const side of [-1, 1] as const) {
    const key = side < 0 ? 'left' : 'right', start = last[key], leg = a[key];
    const {toe, factor, g, u} = pad(side);
    const stable = side === support;
    const move = clamp((age - (stable ? .166 : .043)) / (stable ? .142 : .122));
    const roll = ease(move);
    const from = cam.project(start.x, start.y);
    const seconds = stable ? (.45 - age) * ease((move - .13) / .78) : .296;
    const ahead = cam.project(p.x + p.vx * seconds, p.y + p.vy * seconds);
    const offset = stable && a.view !== 'back' ? side * Math.max(0, 13 - side * leg[2]) * roll : 0;
    let x = a.x + (u + offset) * sx + (stable ? .54 : 1) * (ahead.x - root.x);
    let depth = ahead.y + g.floor * sy;
    if (!stable && move > .67) last.landed ??= mark(x, depth);
    if (stable && move === 1) last.back ??= mark(x, depth);
    const point = stable ? last.back : last.landed;
    if (point) ({ x, y: depth } = cam.project(point.x, point.y));

    // Commit each landing in swing. The motion plan can switch phase
    // before weight leaves the other pad. Let that shoe stay put.
    const here = a.x + u * sx, plane = root.y + g.floor * sy;
    if (stable && advance > 0) {
      const face = a.view === 'back' ? -1 : 1;
      const forward = cam.project(p.x + p.vx * (.62 - age), p.y + p.vy * (.62 - age));
      const anchor = a.x + (side * 15 + face + 7.67 * factor) * sx + forward.x - root.x;
      if (advance > .72) last.reset ??= mark(anchor, forward.y);
      const catchUp = last.reset && cam.project(last.reset.x, last.reset.y);
      x += ((catchUp?.x ?? anchor) - x) * advance;
      depth += ((catchUp?.y ?? forward.y) - depth) * advance;
    } else if (!stable && end > 0) {
      if (!last.returned && end > .01) {
        const follow = cam.project(p.x + p.vx * .217, p.y + p.vy * .217);
        const reach = a.view === 'back' ? 11 : 13;
        last.returned = mark(a.x + (side * reach + 7.67 * factor) * sx + follow.x - root.x, follow.y);
      }
      const step = last.returned && cam.project(last.returned.x, last.returned.y);
      x += ((step?.x ?? here) - x) * ease(end);
      depth += ((step?.y ?? plane) - depth) * ease(end);
    }
    x += (here - x) * settle;
    depth += (plane - depth) * settle;
    const ankle = (from.x + (x - from.x) * roll - a.x) / sx - 7.67 * factor;
    const floor = (from.y + (depth - from.y) * roll - root.y) / sy;
    const lift = start.lift * (1 - ease(age / .05)) + 2.5 * Math.sin(move * Math.PI) +
      (stable ? 2.7 * Math.sin(advance * Math.PI) :
        2.13 * Math.sin(end * Math.PI) + 2.4 * Math.sin(settle * Math.PI));

    // Keep the knee over its own toe. The same bend shortens in depth
    // when seen from behind. Release toward the corrected knee, since
    // the raw hesitation key still has an outward profile bend.
    const y = -5 - lift;
    const hx = side * 5.4 * a.twist, hy = a.hip + 1;
    const dx = ankle - hx, dy = y - hy, distance = Math.max(1, Math.hypot(dx, dy));
    const flex = Math.sqrt(Math.max(0, 21.6 ** 2 - .25 * distance * distance));
    const bend = (2.45 + (.75 + .37 * flex) * ease((age - .01) / .095)) * toe;
    const kx = hx + .51 * dx + bend * dy / distance;
    const ky = hy + .5 * dy - bend * dx / distance;
    const idle = pivot ? hx + .5 * dx + toe * (side < 0 ? 5.7 : 3.8) : leg[0];
    const next: Leg = [kx + (idle - kx) * release, ky + (leg[1] - ky) * release, ankle, y, leg[4]];
    a[key] = next;
    turnFeet.set(next, {x: ankle + 3.35 * factor, floor, lift, width: g.width});
  }
}

// The pass draws its floor before its split arm and body poses. Set the
// lower pose here so the shadow and both actual soles share the same mark.
function whip<P extends Pose>(cam: CourtCamera, p: PlayerState, s: MatchState, a: P,
    sole: (pose: P, leg: Leg) => Contact) {
  if (p.id !== 'dani_reyes' || a.action !== 'pass' || turnFeet.has(a.left) || turnFeet.has(a.right)) return;
  const entry = whipSupport(cam, p, s, a);
  if (!entry) return;
  const age = s.live - entry.at;
  const reset = ease((age - .25) / .15);
  for (const side of [-1, 1] as const) {
    const key = side < 0 ? 'left' : 'right';
    const source = a[key], from = side < 0 ? entry.leftFoot : entry.rightFoot;
    const weight = side === entry.right;
    // Bare heel peels as the palm opens. It takes the transfer before
    // the supporting shoe can move.
    const phase = ease((age - (weight ? .19 : .012)) / (weight ? .17 : .174));
    const toe = paintedFootDirection(a, side);
    const factor = padBasis(toe);
    const at = from.pad - 7.67 * factor;
    const x = at + side * from.stride * phase;
    const travel = Math.sin(phase * Math.PI);
    const lift = (weight ? 1.45 : 2.2) * travel;
    const y = -5 - lift;
    const hx = side * 5.4 * a.twist, hy = a.hip + 1;
    const dx = x - hx, dy = y - hy, d = Math.max(1, Math.hypot(dx, dy));
    const bend = toe * ((side < 0 ? 7.0 : 4.65) + 1.65 * ease((age - .012) / .10));
    const kx = hx + .52 * dx + bend * dy / d, ky = hy + .50 * dy - bend * dx / d;
    const leg: Leg = [kx + (source[0] - kx) * reset, ky + (source[1] - ky) * reset, x, y,
      (weight ? .13 : .30) * travel * Math.sign(toe)];
    a[key] = leg;
    turnFeet.set(leg, {x: x + 4.2 * factor, floor: from.floor, lift, width: sole(a, source).width});
  }
}

export function screenTurn<P extends Pose>(
  cam: CourtCamera, s: MatchState, p: PlayerState, a: P,
  joint: (pose: P, x: number, y: number) => readonly number[],
  sole: (pose: P, leg: Leg) => Contact, balance: (pose: P, player: PlayerState) => void,
) {
  const changed = turnPocket(cam, s, p, a, joint, sole, balance);
  brace(cam, p, s, a, sole);
  whip(cam, p, s, a, sole);
  return changed;
}

function turnPocket<P extends Pose>(
  cam: CourtCamera, s: MatchState, p: PlayerState, a: P,
  joint: (pose: P, x: number, y: number) => readonly number[],
  sole: (pose: P, leg: Leg) => Contact, balance: (pose: P, player: PlayerState) => void,
) {
  if (activeScreenTurn.has(a) && curves.get(cam)?.state !== s) activeScreenTurn.delete(a);
  if (s.owner !== p.index) return false;
  const dribble = p.actionId === Act.Dribble, shot = p.actionId === Act.ShotGather && !p.lay && p.hold > 0;
  if (cam.getCameraMode() !== 'sideline' || s.phase !== PlayPhase.Carry || s.ultimate || s.freeze ||
      s.paused || p.crossAge || p.stun || p.down || (!dribble && !shot)) {
    curves.delete(cam);
    return false;
  }
  let v = curves.get(cam);
  if (v && (v.owner !== p.index || v.hero !== p.id || s.live < v.time || s.live - v.time > .08)) {
    curves.delete(cam);
    v = undefined;
  }
  if (v?.state === s) return false;
  if (dribble && s.players.some(q => q.team === p.team && q.actionId === Act.ScreenSet &&
      Math.hypot(q.x - p.x, q.y - p.y) < 1.65)) {
    v ??= { owner: p.index, hero: p.id, time: s.live, screen: s.live };
    v.screen = s.live;
    curves.set(cam, v);
  }
  if (!v || (shot && p.hold >= .13) || s.live - v.screen > 1.65 ||
      (s.live - v.screen > 1.35 && !v.turn && !v.pickup)) {
    curves.delete(cam);
    return false;
  }
  activeScreenTurn.add(a);
  const old = v.last, step = clamp((s.live - v.time) * 60, 1, 4);
  if (dribble) v.pickup = false;
  else v.turn = undefined;
  v.state = s;
  v.time = s.live;
  let changed = false;

  // Never integrate a planted shoe against an already-corrected drawing.
  if (v.target?.pose !== a) v.target = { pose: a, hip: a.hip, left: [...a.left], right: [...a.right] };
  else {
    a.hip = v.target.hip;
    a.left = [...v.target.left];
    a.right = [...v.target.right];
  }

  if (old && dribble && a.ballY != null) {
    if (!v.turn && a.dir !== old.dir && Math.hypot(p.vx,p.vy) > 2.1 && a.view === 'front')
      v.turn = { time: s.live, dir: old.dir };
    if (v.turn && s.live - v.turn.time > .30) v.turn = undefined;
    if (v.turn) {
      // Rotate the pocket through the turn while retaining the bounce height.
      const t = ease((s.live - v.turn.time) / .255);
      const x = 31 * v.turn.dir * a.dir * (1 - 2*t), y = a.ballY;
      const wx = .84 * x, wy = Math.min(a.hip + 6, y - 11*ballScale/actorScale(p) + 1.65);
      const [ex, ey] = elbow(joint(a, 8.6, -22), wx, wy, 1, 1.1);
      a.rear = [ex, ey, wx, wy, 'open', .35];
      bindGrip(cam, p, a, [x, y]);
      changed = true;
    }
  }

  // A last low bounce can be below the first authored pickup. Join that
  // socket from below, then relinquish control well before lift and release.
  if (old && shot && !a.liveGather && a.grip && p.hold < .13) {
    const dx = a.grip[0] * a.dir - old.bx, dy = a.grip[1] - old.by;
    const t = Math.min(1, step * 7.5 / Math.max(.01, Math.hypot(dx, dy)));
    if (t < 1 || (v.pickup && p.hold < .105)) {
      v.pickup = true;
      const x = (old.bx + dx*t) * a.dir, y = old.by + dy*t;
      for (const side of [-1, 1]) {
        const arm = side > 0 ? a.rear : a.front;
        const tx = x - (side > 0 ? 1 : 8), ty = y + Math.min(5, (-y - 31)*.68);
        const [ex,ey,wx,wy] = elbow(joint(a,side*8.6,-22), tx, ty, side, Math.atan2(.85,side));
        arm[0] = ex; arm[1] = ey; arm[2] = wx; arm[3] = wy;
      }
      bindGrip(cam, p, a, [x, y]);
      changed = true;
    }
  }
  if (old && (dribble || p.hold < .085)) {
    for (const key of legs) {
      const l = a[key], prior = old[key], mirror = old.dir * a.dir;
      const advance = l[2] - prior[2] * mirror;
      if (dribble && a.view === 'back' && l[3] < -7 && (advance > 2 || (l[3] <= -10 && prior[3] <= -14))) {
        l[3] = Math.min(l[3], -18);
        changed = true;
      }
      if (limit(l, prior, mirror, 5.5*step, 5*step)) changed = true;
      if ((!dribble && p.hold >= .075) || Math.abs(l[2] - v.target[key][2]) > 2 || l[3] < -9) continue;
      const now = sole(a,l);
      if (now.lift > 1 || old.ground[key].lift > 1) continue;
      const drift = (old.x - a.x) * a.dir / a.scale + old.ground[key].x * mirror - now.x;
      l[2] += clamp(drift, -2.8, 2.8);
      if (Math.abs(drift) > .15) changed = true;
    }
  }
  if (old && (v.turn || (v.pickup && p.hold < .13))) {
    for (const key of ['front','rear'] as const)
      if (limit(a[key], old[key], old.dir*a.dir, 8*step, 8*step)) changed = true;
  }
  if (changed) {
    for (const key of legs) {
      const l = a[key], h = (key === 'left' ? -1 : 1) * 5.4 * a.twist;
      const r = Math.sqrt(Math.max(0, 44**2 - (l[3]-a.hip-1)**2));
      l[2] = clamp(l[2], h-r, h+r);
    }
    balance(a, p);
  }
  const b = ballPoint(cam, s);
  v.last = { dir: a.dir, x: a.x, front: [...a.front], rear: [...a.rear], left: [...a.left], right: [...a.right],
    ground: { left: sole(a, a.left), right: sole(a, a.right) },
    bx: (b.x-a.x)/a.scale/(1+.6*a.squish), by: (b.y-a.y)/a.scale/(1-a.squish) };
  return changed;
}
