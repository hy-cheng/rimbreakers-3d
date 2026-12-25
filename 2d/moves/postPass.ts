import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../../sim/types';
import type { CourtCamera } from '../../court';
import type { ContactLayers, Motion, Pose } from '../../cartoonRig';
import { turnFeet } from '../posterTurn';
import type { Arm, Leg, Joint, Balance } from '../body';
import { ballPoint, bindGrip } from '../ball';
import { launchLaneOpen } from './longPass';

type Pickup = {
  index: number;
  id: string;
  mode: string;
  time: number;
  start: number;
  x: number;
  y: number;
  pass?: { serial: number; partner: number; sparse: boolean; sign: number; release?: number };
};
const pickups = new WeakMap<CourtCamera, Pickup>();
const layers = new WeakMap<Pose, { pose: Pose; contact: ContactLayers }>();
const turns = new WeakMap<CourtCamera, Pickup>();

// After a cross-body throw the near and far arm slots must not exchange
// places just because the standard short pass hold has expired.
export function holdPostThrow(cam: CourtCamera, p: PlayerState, s: MatchState) {
  const o = turns.get(cam), pass = o?.pass;
  return !!o && !!pass && pass.release !== undefined && o.mode === '2k' && cam.getCameraMode() === o.mode &&
    o.id === p.id && o.index === p.index && p.index === s.owner && p.actionId === EWebAction.PassChest &&
    p.pose === 'OB_Pass_Baseball' && p.actionSerial === pass.serial && p.actionPartner === pass.partner &&
    s.players[pass.partner]?.team === p.team && s.phase === PlayPhase.Pass && !s.blocked && !s.ultimate &&
    !s.oop && !p.stun && !p.down && !p.z && s.message !== 'PASS TIP' && s.live >= o.time &&
    s.live - o.time <= .09 && s.live - pass.release < .42 && (s.playElapsed ?? 0) > 0;
}

// Keep the wrist at the ball while the arm turns through the camera plane.
// If either segment would vanish, solve the projected elbow triangle again.
function project(arm: Arm, sx: number, sy: number, side: number, held: boolean, balance: Balance) {
  const dx = arm[2] - sx, dy = arm[3] - sy, d = Math.hypot(dx, dy);
  if (d > 35) {
    arm[2] = sx + dx * 35 / d;
    arm[3] = sy + dy * 35 / d;
  }
  balance(arm, sx, sy, arm[2], arm[3], 17.5);
  const ax = arm[2] - sx, ay = arm[3] - sy, span = Math.hypot(ax, ay);
  const upper = Math.hypot(arm[0] - sx, arm[1] - sy);
  const lower = Math.hypot(arm[0] - arm[2], arm[1] - arm[3]);
  if (span <= .05 || Math.min(upper, lower) >= 8) return;
  const r = Math.max(8, upper), l = Math.max(8, lower);
  const x = Math.min(span + l - .01, r), y = Math.min(span + r - .01, l);
  const u = (span * span + x * x - y * y) / (2 * span);
  const h = Math.sqrt(Math.max(0, x * x - u * u));
  const cross = (arm[1] - sy) * ax - (arm[0] - sx) * ay;
  const pole = Math.sign(held ? cross : ax) || side;
  arm[0] = sx + (ax * u - ay * h * pole) / span;
  arm[1] = sy + (ay * u + ax * h * pole) / span;
}

// A traffic pass keeps the original free ball (a tip may happen immediately).
// Approach its projected launch from the last observed post dribble instead.
export function postPass(cam: CourtCamera, s: MatchState, p: PlayerState, base: Motion,
  joint: Joint, balance: Balance) {
  const a = base.pose, mode = cam.getCameraMode();
  const turn = turns.get(cam);
  if (turn && turn.index === p.index) {
    if (a && holdPostThrow(cam, p, s)) turn.time = s.live;
    else turns.delete(cam);
  }
  const o = pickups.get(cam);
  if (s.owner !== p.index) {
    if (o?.index === p.index) pickups.delete(cam);
    return;
  }
  pickups.delete(cam);
  if (!a || s.blocked || s.ultimate || s.oop || p.stun || p.down || p.z || s.message === 'PASS TIP') return;
  const held = s.phase === PlayPhase.Carry;
  const post = held && p.actionId === EWebAction.PostBackDown;
  if (post) {
    const b = ballPoint(cam, s);
    pickups.set(cam, { index: p.index, id: p.id, mode, time: s.live, start: s.live,
      x: (b.x - a.x) / a.scale, y: (b.y - a.y) / a.scale });
    return;
  }
  if (!o || o.mode !== mode || o.index !== p.index || o.id !== p.id ||
      s.live - o.time > .09 || s.live < o.time || s.live - o.start > 1.3) return;
  const dt = s.live - o.time;
  o.time = s.live;
  if (!o.pass && held && (p.actionId === EWebAction.BallProtect || p.actionId === EWebAction.Dribble)) {
    const b = ballPoint(cam, s);
    o.x = (b.x - a.x) / a.scale;
    o.y = (b.y - a.y) / a.scale;
    pickups.set(cam, o);
    return;
  }
  const q = s.players[p.actionPartner];
  if (p.actionId !== EWebAction.PassChest || p.pose !== 'OB_Pass_Baseball' ||
      !q || q.team !== p.team || (!held && s.phase !== PlayPhase.Pass)) return;
  const axis = cam.lens.matrixWorld.elements;
  const heading = (q.x - p.x) * axis[0] + (q.y - p.y) * axis[2];
  if (Math.abs(heading) < .01) return;
  const sign = Math.sign(heading);
  if (!o.pass) {
    if (!held || p.actionAge > .08 || Math.hypot(q.x - p.x, q.y - p.y) < 6 ||
        launchLaneOpen(s) || Math.abs(o.x) < 18 || Math.abs(o.x) > 38) return;
    o.pass = { serial: p.actionSerial, partner: p.actionPartner, sparse: dt > .05, sign };
  }
  const pass = o.pass;
  if (pass.serial !== p.actionSerial || pass.partner !== p.actionPartner || pass.sign !== sign) return;
  if (held && pass.release !== undefined) return;
  if (!held) {
    if (!s.playElapsed || s.playElapsed > .1334 || (s.playDuration ?? 0) < .4 ||
        launchLaneOpen(s) || (pass.release === undefined && s.playElapsed > .07)) return;
    pass.release ??= s.live;
  }
  pickups.set(cam, o);

  // A sparse cross-body pickup can have only one drawing before release.
  // Share the distance between the observed hand and the fixed launch.
  const cross = sign * o.x < 0;
  if (!held && cross && mode === '2k' && a.view === 'front' && pass.release === s.live)
    turns.set(cam, { ...o });
  const sparse = held && cross && pass.sparse;
  const t = sparse ? (p.actionAge < .025 ? 1 / 3 : p.actionAge > .075 ? 2 / 3 : .5)
    : held ? Math.min(1, p.actionAge * 10) : 1;
  const bx = o.x * (1 - t) + sign * 46 * t, by = o.y * (1 - t) - 64 * t;
  const z: Pose = { ...a, front: [...a.front], rear: [...a.rear] };
  if (held) {
    z.grip = [bx / a.dir / (1 + .6 * a.squish), by / (1 - a.squish)];
    bindGrip(cam, p, z, z.grip);
  }
  const age = s.live - (pass.release ?? s.live), u = Math.min(1, age / .14);
  const weight = 1 - u * u * (3 - 2 * u);
  for (const side of [-1, 1]) {
    const arm = side < 0 ? z.front : z.rear;
    const [sx, sy] = joint(a, side * 8.6, -22);
    let wx, wy, ex, ey;
    if (side * a.dir === sign) {
      wx = sign * (cross ? Math.max(1, bx * sign - 8) : bx * sign - 8);
      if (sparse) wx = sign * (bx * sign + 6 - 12 * Math.max(0, (t - .5) * 6));
      wy = by + (cross ? 4 : -5 + 8 * t);
      ex = sign * (cross ? 10 + 15 * t : 15 + 9 * t);
      ey = cross ? -50 - 5 * t : -50 - t;
      if (!held && cross) wy -= Math.min(10, age * 165);
    } else {
      wx = cross ? sign * Math.min(1, bx * sign + 6) : sign * 10 * t;
      wy = by + (cross ? -7 + 9 * t : 4);
      ex = -sign * (cross ? 23 - 7 * t : 13 - 10 * t);
      ey = cross ? -50 : -49;
    }
    arm[0] += (ex * a.dir - arm[0]) * weight;
    arm[1] += (ey - arm[1]) * weight;
    arm[2] += (wx * a.dir - arm[2]) * weight;
    arm[3] += (wy - arm[3]) * weight;
    project(arm, sx, sy, side, held, balance);
  }

  let layer = layers.get(a);
  if (!layer) {
    layer = { pose: { ...a, density: 0, sprite: undefined, uniform: undefined }, contact: {} };
    layers.set(a, layer);
  }
  const { density, sprite, uniform } = layer.pose;
  Object.assign(layer.pose, z, { density, sprite, uniform, outletArms: true });
  return { ...base, ...layer, wristMoved: true };
}

type Support = {
  index: number; id: string; serial: number; dir: number; time: number; start: number;
  x: number; y: number; toe: number; native: Pose; view?: Pose;
};
const supports = new WeakMap<CourtCamera, Support>();

// A held turn can narrow the stance while the outside foot still carries weight.
// Keep that toe out, then roll the knee toward it as the runner leaves the pass.
// Render a copy so the corrected ankle never feeds the next run-cycle blend.
export function postSupport(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose | undefined,
  sole: (pose: Pose, leg: Leg) => { x: number; floor: number; lift: number; width: number }) {
  const old = supports.get(cam);
  if (old?.index === p.index) supports.delete(cam);
  if (!a || s.owner !== p.index || s.phase !== PlayPhase.Pass || cam.getCameraMode() !== '2k' ||
      p.stun || p.down || s.oop || s.ultimate || s.blocked || s.message === 'PASS TIP' || p.z || a.view !== 'front') return;
  const t = s.playElapsed ?? 0;
  const throwing = p.actionId === EWebAction.PassChest;
  if (throwing ? !holdPostThrow(cam, p, s) : !old || (p.actionId !== EWebAction.Jog && p.actionId !== EWebAction.Run)) return;
  const foot = sole(a, a.right);
  if (throwing && foot.x > 15 && foot.lift <= .25 && t <= .348) {
    supports.set(cam, { index: p.index, id: p.id, serial: p.actionSerial, dir: a.dir, time: s.live,
      start: s.live - t, x: p.x, y: p.y, toe: foot.x, native: a });
    return;
  }
  if (!old || old.index !== p.index || old.id !== p.id || a.dir !== old.dir || Math.abs(s.live - t - old.start) > .005 ||
      p.actionSerial - old.serial > 2 || p.actionSerial < old.serial || t < .348 || s.live < old.time ||
      s.live - old.time > .1 || t > .50 || foot.lift > .01) return;
  old.time = s.live;
  supports.set(cam, old);
  if (old.native === a) {
    const v = old.view;
    if (v) return Object.assign(v, a, { right: v.right, density: v.density, sprite: v.sprite, uniform: v.uniform });
    return;
  }
  const root = cam.project(p.x, p.y), back = cam.project(old.x, old.y);
  const dx = Math.max(0, Math.min(6.4, old.toe - foot.x + (back.x - root.x) / a.scale * a.dir));
  const shift = dx * (1 - Math.min(1, Math.max(0, (t - .35) / .112)));
  if (shift < .1) return;
  const right: Leg = [...a.right];
  right[2] += shift;
  right[0] += shift * .61 + Math.min(1.2, shift * .5) * Math.min(1, Math.max(0, (t - .35) / .064));
  turnFeet.set(right, { ...foot, x: foot.x + shift });
  old.native = a;
  return old.view = { ...a, right, density: 0, sprite: undefined, uniform: undefined };
}
