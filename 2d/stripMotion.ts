import { EWebAction, PlayPhase, WebActionFlags, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { Pose, Motion, ContactLayers } from '../cartoonRig';
import type { Point, Joint, Balance } from './body';
import { bindGrip, ballPoint } from './ball';
import { clamp } from './ink';
import { inMotion } from './anticipation';
type StripCue = {
  mode: string;
  time: number;
  slot: number;
  serial: number;
  entry?: number;
  liveGather?: boolean;
  rising?: Point;
  x: number;
  y: number;
  originX: number;
  originY: number;
  first?: number;
  target?: number;
  theft?: number;
  start?: Point;
};
// The last visible ball belongs to the possession, shared across the two players.
const stripCues = new WeakMap<CourtCamera, StripCue>();
const stripPaint = new WeakMap<Pose, {
  pose: Pose;
  contact: ContactLayers;
}>();
function stripReach(joint: Joint, balanceJoint: Balance, a: Pose, side: -1 | 1, wx: number, wy: number, ex: number, ey: number) {
  const arm = side === 1 ? a.rear : a.front;
  const [sx, sy] = joint(a, side * 8.6, -22);
  const segment = 17, limit = segment * 2 - .5;
  const k = Math.min(1, limit / Math.max(1, Math.hypot(wx - sx, wy - sy)));
  arm[0] = ex;
  arm[1] = ey;
  arm[2] = sx + (wx - sx) * k;
  arm[3] = sy + (wy - sy) * k;
  if (a.view === 'back' && side === -1)
    arm[0] = Math.min(ex, arm[2] - 10);
  balanceJoint(arm, sx, sy, arm[2], arm[3], segment);
  if (a.view === 'back' && side === 1 && Math.hypot(arm[0] - arm[2], arm[1] - arm[3]) < 9) {
    const x = arm[2] - sx, y = arm[3] - sy, d = Math.hypot(x, y);
    if (d < 8 || d > 26)
      return;
    const c = (d * d + segment * segment - 81) / (2 * d), h = Math.sqrt(Math.max(0, segment * segment - c * c));
    arm[0] = sx + (x * c + y * h) / d;
    arm[1] = sy + (y * c - x * h) / d;
  }
}
export function stripMotion(cam: CourtCamera, p: PlayerState, s: MatchState, m: Motion, joint: Joint, balanceJoint: Balance): Motion | undefined {
  if (p.index !== s.owner)
    return;
  const a = m.pose, mode = cam.getCameraMode(), broadcast = mode === 'sideline', old = stripCues.get(cam);
  stripCues.delete(cam);
  if (!a?.illustrated || s.phase !== PlayPhase.Carry || s.ultimate || s.oop || s.blocked || s.freeze || s.paused ||
    p.down || p.air || p.z > .045 || p.stun || p.crossAge || p.lay || a.scale <= 0)
    return;
  const sx = a.scale * a.dir * (1 + .6 * a.squish), sy = a.scale * (1 - a.squish);
  if (Math.abs(sx) < .01 || sy < .01)
    return;
  // Follow a low bounce into any held gather, without anticipating a turnover.
  if (p.actionId === EWebAction.Dribble && a.action === 'dribble') {
    const point = ballPoint(cam, s), x = (point.x - a.x) / sx, y = (point.y - a.y) / sy;
    if (x > 24 && x < 36 && y >= -20 && y <= -6)
      stripCues.set(cam, { mode, time: s.live, slot: p.index, serial: p.actionSerial,
        x: point.x, y: point.y, originX: x, originY: y });
    return;
  }
  if (!old || old.mode !== mode || s.live < old.time || s.live - old.time > .085)
    return;
  const paint = () => {
    let copy = stripPaint.get(a);
    if (!copy) {
      copy = { pose: { ...a, density: 0, sprite: undefined, outletArms: true, transfer: true }, contact: {} };
      stripPaint.set(a, copy);
    }
    const b = copy.pose;
    b.x = a.x;
    b.y = a.y;
    b.scale = a.scale;
    b.front = [...a.front];
    b.rear = [...a.rear];
    return { ...m, ...copy, wristMoved: true };
  };
  const commit = (b: Pose, x: number, y: number) => {
    b.grip = [x, y];
    b.ballX = x;
    b.ballY = y;
    bindGrip(cam, p, b, b.grip);
    old.x = a.x + x * sx;
    old.y = a.y + y * sy;
    old.time = s.live;
    stripCues.set(cam, old);
  };
  if (p.index === old.slot && old.theft === undefined && p.actionId === EWebAction.ShotGather && a.grip && p.hold &&
    Math.abs(p.actionSpan - .6) < .001 && a.view === (broadcast ? 'back' : 'side') &&
    ((p.actionSerial - old.serial) & 65535) === (old.entry === undefined ? 1 : 0)) {
    if (old.entry === undefined && p.actionAge > .068)
      return;
    old.entry ??= p.actionAge;
    old.serial = p.actionSerial;
    const age = p.actionAge - old.entry * .9;
    const start = clamp(old.originX - 9, 19, 24), base = clamp(old.originY - 18, -32, -27);
    const z = clamp(age / .147), h = clamp(age / .1);
    let x = broadcast ? start - (start + 12) * z : 24 - 1.6 * z, y = base + (-47 - base) * h * (2 - h);
    const tail = clamp((p.actionAge - .14) / .085);
    if (tail >= 1)
      return;
    // An ordinary pull-up already follows the last painted bounce.
    // Keep its last point for a genuine theft without seating it twice.
    // A rushed pickup rising from the floor can still be stripped at
    // waist height. Preserve the low path until a real release is known.
    if (old.liveGather === undefined && a.liveGather) {
      const pressure = Math.min(s.time, s.clock) + p.hold < .60;
      old.liveGather = !pressure || inMotion(s, p.index)?.release !== undefined;
      if (!old.liveGather) old.rising = [a.grip[0], a.grip[1]];
    }
    if (old.liveGather) {
      const point = ballPoint(cam, s);
      old.x = point.x;
      old.y = point.y;
      old.time = s.live;
      stripCues.set(cam, old);
      return;
    }
    if (old.rising) {
      const t = clamp(age / .111);
      x = old.rising[0] + ((broadcast ? -12 : 22.4) - old.rising[0]) * (.76*z + .24*z*z*(3-2*z));
      y = old.rising[1] + (-47-old.rising[1]) * t * (2-t);
    }
    const out = paint(), b = out.pose;
    const r = clamp((x + 8) / 25);
    const scoop = -2.9 + 11.3 * z * (2 - z);
    const lift = -8 + 2 * z + 4.8 * Math.sin(Math.PI * z);
    stripReach(joint, balanceJoint, b, 1, x + (broadcast ? scoop : -4), y + (broadcast ? lift : 7), broadcast ? 24 : 10, -43 + 5 * r);
    stripReach(joint, balanceJoint, b, -1, x - 8 + (broadcast ? 13 * (1 - r) : 0), y + 3, (broadcast ? -20 : -18) + 17 * r, -44);
    for (const key of ['front', 'rear'] as const)
      for (const j of [0, 1, 2, 3] as const)
        b[key][j] += (a[key][j] - b[key][j]) * tail;
    commit(b, x + (a.grip[0] - x) * tail, y + (a.grip[1] - y) * tail);
    return out;
  }
  // Transfer only after a confirmed steal against this carrier.
  if (old.entry === undefined || p.index === old.slot || p.actionId !== EWebAction.UltimateExec ||
    p.actionPartner !== old.slot || p.ultName !== 'Hijack' || !(p.actionFlags & WebActionFlags.ContactActive) || !(p.actionFlags & WebActionFlags.Ultimate) || p.actionAge >= .124 ||
    (old.theft === undefined ? p.actionAge > .068 : old.theft !== p.actionSerial || old.target !== p.index))
    return;
  if (!old.start) {
    const x = (old.x - a.x) / sx, y = (old.y - a.y) / sy;
    if (x < -27 || x > 36 || y < -68 || y > -17)
      return;
    old.start = [clamp(x, broadcast ? 2 : 14, 28), clamp(y, -56, -30)];
    old.first = p.actionAge;
    old.target = p.index;
    old.theft = p.actionSerial;
  }
  const out = paint(), b = out.pose, delay = broadcast ? (old.first ?? 0) * .83 : 0, u = clamp((p.actionAge + .013 - delay) / (.14 - delay * .82)), v = u * (2 - u);
  const x = old.start[0] + (31 - old.start[0]) * v, y = old.start[1] + (-41 - old.start[1]) * v;
  stripReach(joint, balanceJoint, b, 1, x + (broadcast ? -4 : 7 - 11 * v), y + (broadcast ? -8 : 2 - 10 * v), broadcast ? 15 - 2 * Math.sin(v * Math.PI) : 16, broadcast ? -51 - 2 * v : -42 - 10 * v);
  if (broadcast)
    stripReach(joint, balanceJoint, b, -1, -29 + 5 * v, -42 - 31 * v, -15, -43 - 24 * v);
  commit(b, x, y);
  return out;
}
