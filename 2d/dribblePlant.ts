import type { CourtCamera } from '../court';
import type { Pose } from '../cartoonRig';
import type { Leg } from './body';
import { EWebAction, PlayPhase, WebActionFlags, type MatchState, type PlayerState } from '../../sim/types';
import { ease } from './easing';
import { paintedFootDirection } from './illustratedFootwear';
import { illustratedHipSocket } from './illustratedVal';
import { stridePelvis } from './strideFlow';

type Ground = { x: number; floor: number; lift: number; width: number };
type Anchor = { x: number; y: number; lift: number };
type Shuffle = {
  id: string; mode: string; at: number; start: number; dir: number;
  x: number; y: number; tx: number; ty: number; side: number; slot: number;
  support: { lead: boolean; x: number; y: number };
  stop?: { at: number; lead: boolean; near: Anchor; far: Anchor };
  cut?: number;
  finish?: Finish;
};
const shuffles = new WeakMap<CourtCamera, Map<number, Shuffle>>();

// A lateral carry can retain the transfer drawing after a chest receipt.
// Its upper body is free to turn before the weight leaves the support leg.
// The floor and the painted actor must request the same sample.
export function dribbleShuffle(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose) {
  if (s.phase === PlayPhase.Carry && continuing(cam, p, s, a)) return true;
  if (!a.transfer || a.action !== 'dribble' || a.modifier !== 'none' || a.special ||
      p.index !== s.owner || s.phase !== PlayPhase.Carry || p.actionId !== EWebAction.Dribble ||
      p.pose !== 'Pass_Chest' || p.hold || p.crossAge || p.lay || p.air || p.z ||
      p.down || p.stun || s.ultimate || s.stop || s.oop) return false;
  const last = shuffles.get(cam)?.get(p.index);
  if (last && last.id === p.id && last.dir === a.dir && last.mode === cam.getCameraMode() &&
      s.live >= last.at && s.live - last.at <= .065) return true;
  // Enter on contact. A straight acceleration out of the catch can briefly
  // have the same velocity angle while the dribble is already departing.
  if (!(p.actionFlags & WebActionFlags.ContactActive)) return false;
  const speed = Math.hypot(p.vx, p.vy);
  return speed >= 2 && speed <= 3.9 && Math.abs(p.faceX * p.vx + p.faceY * p.vy) <= .18 * speed &&
    Math.abs(p.faceX * p.vy - p.faceY * p.vx) >= .9 * speed;
}

// Match the neutral high-top's projected heel and pad in illustratedFootwear.
// A turning shoe peels away from its pad even when the ankle changes bearing.
export function padBasis(toe: number) {
  return (.78 + .22 * toe * toe) * (.94 + .06 * Math.abs(toe)) * toe;
}

// Ramp in and out over 16% of the step. The more linear middle avoids
// a single very fast crossing frame in a short, accelerating stride.
function rollThrough(t: number) {
  const edge = .16, area = 1 - edge;
  if (t < edge) return t * t / (2 * edge * area);
  if (t > 1 - edge) return 1 - (1 - t) * (1 - t) / (2 * edge * area);
  return (t - edge / 2) / area;
}

// Only the short stationary transfer immediately following the lateral
// dribble qualifies. An ordinary pass still uses its authored stance.
type FootMark = { pad: number; floor: number; stride: number };
type Finish = {
  at: number; serial?: number; right: number;
  leftFoot: FootMark; rightFoot: FootMark;
};

function continuing(cam: CourtCamera, p: PlayerState, s: MatchState,
    a: { action?: string; dir: number; special?: string }) {
  if (p.id !== 'dani_reyes' || p.index !== s.owner || p.air || p.z || p.stun || p.down ||
      s.ultimate || s.oop || s.stop || Math.hypot(p.vx, p.vy) > .06) return false;
  const frame = shuffles.get(cam)?.get(p.index);
  if (!frame?.stop || frame.cut != null || frame.id !== p.id || frame.mode !== cam.getCameraMode() ||
      frame.dir !== a.dir || s.live < frame.at || s.live - frame.at > .055) return false;
  if (frame.finish?.serial == null && s.live - frame.stop.at > .47) return false;
  if (s.phase === PlayPhase.Carry && p.pose === 'Pass_Chest' && p.actionId === EWebAction.Dribble &&
      a.action === 'dribble' && !a.special) return frame.finish?.serial == null;
  return !!frame.finish && s.phase === PlayPhase.Pass && p.actionId === EWebAction.PassChest &&
    p.pose === 'OB_Pass_Whip' && a.action === 'pass' &&
    (frame.finish.serial == null || p.actionSerial === frame.finish.serial);
}

export function whipSupport(cam: CourtCamera, p: PlayerState, s: MatchState,
    a: { action?: string; dir: number; special?: string }) {
  if (s.phase !== PlayPhase.Pass || !continuing(cam, p, s, a)) return;
  const frame = shuffles.get(cam)?.get(p.index);
  if (!frame?.finish) return;
  frame.at = s.live;
  frame.finish.serial ??= p.actionSerial;
  return frame.finish;
}

export function dribblePlant(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose,
    sole: (a: Pose, leg: Leg) => Ground, turnFeet: WeakMap<Leg, Ground>, right?: number): Pose | undefined {
  let states = shuffles.get(cam);
  // The split pass has already installed the same lower pose for the
  // contact shadows. Do not consume its marks again in the body pass.
  if (s.phase === PlayPhase.Pass && continuing(cam, p, s, a)) return;
  if (!dribbleShuffle(cam, p, s, a) || turnFeet.has(a.left) || turnFeet.has(a.right)) {
    states?.delete(p.index);
    return;
  }
  let k = states?.get(p.index);
  const mode = cam.getCameraMode(), speed = Math.hypot(p.vx, p.vy);
  if (!k || s.live < k.at || s.live - k.at > .065 || k.id !== p.id || k.dir !== a.dir || k.mode !== mode) {
    if (!states) shuffles.set(cam, states = new Map());
    const side = Math.sign(p.faceX * p.vy - p.faceY * p.vx);
    const slot = side * (right ?? (a.view === 'back' ? a.dir : -a.dir));
    const planted = sole(a, a.left).lift < sole(a, a.right).lift ? -1 : 1;
    const leg = planted === 1 ? a.right : a.left;
    const toe = paintedFootDirection(a, planted);
    const support = {lead: slot === planted, x: leg[2] + 7.67 * padBasis(toe), y: sole(a, leg).floor};
    k = {id: p.id, mode, at: s.live, start: s.live, dir: a.dir, x: p.x, y: p.y,
      tx: p.vx / speed, ty: p.vy / speed, side, slot, support};
    states.set(p.index, k);
  }
  const frame = k;
  frame.at = s.live;
  const age = s.live - frame.start;
  const along = (p.x - frame.x) * frame.tx + (p.y - frame.y) * frame.ty;
  const offset = (p.x - frame.x) * frame.ty - (p.y - frame.y) * frame.tx;
  // Hand a new drive or actual cut back to the animated stride before a
  // former static anchor can pull the foot away from the moving player.
  if (speed > 4.7 || (speed > 1.5 && (Math.abs(offset) > .12 ||
      p.vx * frame.tx + p.vy * frame.ty < .9 * speed || frame.stop))) frame.cut ??= s.live;
  const leave = frame.cut === undefined ? 0 : ease((s.live - frame.cut) / .075);
  if (frame.stop && s.live - frame.stop.at >= .21 && right != null && continuing(cam, p, s, a)) {
    const mark = (side: -1 | 1) => {
      const leg = side < 0 ? a.left : a.right;
      const toe = paintedFootDirection(a, side);
      // Set the width once at release. In profile we see the front-to-back
      // transfer. In Broadcast the same shoe moves mostly in depth.
      const stride = 1.35 + 4.1 * ease((Math.abs(toe) - .35) / .65);
      return {pad: leg[2] + 7.67 * padBasis(toe), floor: sole(a, leg).floor, stride};
    };
    frame.finish = {at: s.live, right, leftFoot: mark(-1), rightFoot: mark(1)};
    return;
  }
  if (leave >= 1 || (frame.stop && s.live - frame.stop.at >= .21)) {
    states?.delete(p.index);
    return;
  }
  const step = .32, reach = .484;
  const phase = Math.max(0, along / step);
  const entry = Math.min(1, age / .066);
  const open = ease(entry);
  const sx = a.scale * a.dir * (1 + .6 * a.squish), sy = a.scale * (1 - a.squish);
  const basis = cam.lens.matrixWorld.elements;
  const depth = Math.abs(basis[8] * frame.tx + basis[10] * frame.ty);

  // Count travel in metres along the original lateral stride. Between
  // toe-off and touchdown each shoe changes lane without crossing the other.
  function place(lead: boolean): Anchor {
    const cycle = phase + (lead ? 0 : 1);
    const contact = 2 * Math.floor(cycle / 2) - (lead ? 0 : 1);
    const part = Math.max(0, cycle % 2 - 1);
    const roll = rollThrough(part);
    const first = lead || phase >= 3 ? 0 : .099 * (phase < 2 ? 1 : 1 - roll);
    const length = (contact + 2 * roll) * step + (lead ? reach : step - reach) - first;
    const across = (lead ? -.06 : .115) * frame.side;
    const x = frame.x + frame.tx * length + frame.ty * across;
    const y = frame.y + frame.ty * length - frame.tx * across;
    return {x, y, lift: Math.sin(part * Math.PI) * 3.1};
  }

  const near = place(true), other = place(false);
  if (!frame.stop && speed < 1.18) {
    frame.stop = {at: s.live, lead: near.lift > other.lift, near, far: other};
  }
  const stopAge = frame.stop ? s.live - frame.stop.at : -1;
  const next = {...a}, socket = illustratedHipSocket(a, a.illustrated);
  const pelvis = stridePelvis(a);

  function shoe(side: -1 | 1) {
    const key = side < 0 ? 'left' : 'right';
    const leg = a[key], old = sole(a, leg), lead = side === frame.slot;
    const mark = frame.stop ? (lead ? frame.stop.near : frame.stop.far) : lead ? near : other;
    const target = cam.project(mark.x, mark.y);
    const toe = paintedFootDirection(a, side);
    const factor = padBasis(toe);
    // Complete the outstanding step first, then set the other heel.
    const u = frame.stop ? Math.min(1, Math.max(0, (stopAge - (frame.stop.lead === lead ? 0 : .101)) / .1)) : 0;
    const carried = lead === frame.support.lead;
    const blend = (carried ? 1 : .55 * open + .45 * entry * (2 - entry)) * (1 - ease(u)) * (1 - leave);
    let where = (target.x - a.x) / sx, plane = (target.y - a.y) / sy - 2.8 * depth, height = mark.lift;
    if (carried && phase < 2) {
      const w = lead ? ease(phase - 1) : ease((age - .044) / .095);
      const root = cam.project(frame.x, frame.y);
      where += ((root.x - a.x) / sx + frame.support.x - where) * (1 - w);
      plane += ((root.y - a.y) / sy + frame.support.y - plane) * (1 - w);
      if (!lead) height = 3.25 * Math.sin(w * Math.PI) * (1 - ease(phase - 1));
    }
    const x = leg[2] + (where - 7.67 * factor - leg[2]) * blend;
    const floor = old.floor + (plane - old.floor) * blend;
    const lift = old.lift + (height - old.lift) * blend + Math.sin(u * Math.PI) * 3.1 * (1 - leave);
    const y = leg[3] + (floor - lift - 5.8 - leg[3]) * blend;
    const hx = (pelvis?.shift ?? 0) + side * socket;
    const hy = a.hip + 1 + socket * side * (pelvis?.roll ?? 0);
    const dx = x - hx, dy = y - hy, d = Math.max(1, Math.hypot(dx, dy));
    const bend = toe * Math.sqrt(Math.max(0, 21.6 * 21.6 - d * d * .25)) * .65;
    const axis = .5 + .033 * Math.sin(u * Math.PI);
    const kx = hx + axis * dx + dy * bend / d, ky = hy + axis * dy - dx * bend / d;
    const weight = open * (1 - ease((stopAge - .02) / .182)) * (1 - leave);
    // Some resting profiles are corrected by the normal solver only after
    // the blend. Use that same forward bend as the destination here so the
    // knee never swings behind the supporting ankle during the handoff.
    let toX = leg[0], toY = leg[1];
    if (frame.stop && a.profile && Math.abs(toe) > .64) {
      const x0 = leg[2] - hx, y0 = leg[3] - hy;
      const turn = ((toX - hx) * y0 - (toY - hy) * x0) / Math.max(1, x0 * x0 + y0 * y0);
      if (turn * toe < 0) {
        toX -= 2 * turn * y0;
        toY += 2 * turn * x0;
      }
    }
    const tilt = (leg[4] * (1 - weight) + weight * lift * .01) * Math.min(1, lift * 1.4);
    const legOut: Leg = [toX + (kx - toX) * weight, toY + (ky - toY) * weight, x, y, tilt];
    next[key] = legOut;
    turnFeet.set(legOut, {x: x + 4.2 * factor, floor, lift, width: old.width});
  }
  shoe(-1);
  shoe(1);
  return next;
}
