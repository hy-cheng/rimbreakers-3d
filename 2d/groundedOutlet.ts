import { ease } from './easing';
import type { Pose, ContactLayers } from '../cartoonRig';
import type { CourtCamera } from '../court';
import { EWebAction, PlayPhase, type PlayerState, type MatchState } from '../../sim/types';
import { clamp } from './ink';
import type { Arm, Point } from './body';
import { bindGrip } from './ball';

interface Gather {
  lifted: boolean;
  id: string;
  index: number;
  serial: number;
  mode: ReturnType<CourtCamera['getCameraMode']>;
  at: number;
  settled: boolean;
  free?: number;
  age?: number;
  x: number;
  y: number;
  prev: Pick<Pose, 'dir' | 'view' | 'front' | 'rear'>;
  target?: { id: string; d: number; peer: number; step: number; first: number; count: number };
  original?: Pose;
  render?: Pose;
  last?: number;
  phase?: PlayPhase;
  socket?: Point;
  contact?: ContactLayers;
}
const outlets = new WeakMap<CourtCamera, Gather>();
// After a grounded rebound, drop the guide hand first and follow the receiver.
// Carry the throw through the next airborne drawing before rejoining the landing.
function recoverPutback(
  arm: Arm, native: Arm, lead: boolean, facing: number,
  age: number, time: number, sideline: boolean,
) {
  const open = ease(time / (lead ? 0.186 : 0.135));
  const roll = ease((time - 0.13) / 0.188);
  const reach = lead ? [22, -60, 36, -61] : [-16, -55, -20, -47];
  const relax = lead ? [22, -67, 36, -71] : [-18, -61, -30, -61];
  for (const i of [0, 1, 2, 3] as const) {
    const goal = (reach[i] + (relax[i] - reach[i]) * roll) * (i % 2 === 0 ? facing : 1);
    arm[i] += (goal - arm[i]) * open;
  }
  // In side projection the free ball initially arcs back across the palm.
  if (lead && sideline) arm[3] -= 14 * ease(time / 0.055) * (1 - ease((time - 0.128) / 0.118));
  const blend = ease((age - 0.348) / 0.121);
  for (const i of [0, 1, 2, 3] as const) arm[i] += (native[i] - arm[i]) * blend;
}

// Bridge a grounded shot pickup to the next observed jump pass. The simulator
// still owns release, target and free flight. Never infer a skipped gather.
export function groundedOutlet(
  a: Pose | undefined,
  cam: CourtCamera,
  p: PlayerState,
  s: MatchState,
  joint: (a: Pose, x: number, y: number) => Point,
  balanceJoint: (l: Arm, x: number, y: number, wx: number, wy: number, limit: number) => void,
  lifted = false,
) {
  const mode = cam.getCameraMode();
  if (p.index !== s.owner) {
    if (outlets.get(cam)?.index === p.index) outlets.delete(cam);
    return;
  }
  const stop = () => {
    outlets.delete(cam);
  };
  if (!a || s.ultimate || s.oop || s.blocked || p.stun || p.down) return stop();
  const settled = p.actionId === EWebAction.Putback && p.actionAge > 0.04;
  const shot = p.actionId === EWebAction.ShotGather || p.actionId === EWebAction.Floater;
  if (s.phase === PlayPhase.Carry && !p.z && !p.air && (settled || (shot && a.grip))) {
    const g = (settled || p.actionId === EWebAction.Floater) && a.ballX != null && a.ballY != null
      ? [a.ballX, a.ballY] : settled ? undefined : a.grip;
    if (!g) return stop();
    outlets.set(cam, {
      id: p.id,
      index: p.index,
      serial: p.actionSerial,
      mode,
      at: s.live,
      lifted,
      settled,
      x: g[0] * a.dir,
      y: g[1],
      prev: { dir: a.dir, view: a.view, front: [...a.front], rear: [...a.rear] },
    });
    return;
  }
  const old = outlets.get(cam);
  if (!old) return;
  const peer = s.players[p.actionPartner],
    dt = s.live - old.at;
  if (
    old.id !== p.id ||
    old.index !== p.index ||
    mode !== old.mode ||
    p.actionId !== EWebAction.JumpPass ||
    ((p.actionSerial - old.serial) & 65535) !== 1 ||
    dt <= 0 ||
    dt > (old.settled ? 0.58 : 0.26) ||
    !peer ||
    peer === p ||
    peer.team !== p.team ||
    (s.phase !== PlayPhase.Carry && s.phase !== PlayPhase.Pass) ||
    (old.last != null && (old.last > s.live || (s.phase === PlayPhase.Carry && old.phase === PlayPhase.Pass)))
  )
    return stop();
  if (!old.target) {
    // Reject a low-rate observation that inherited height from an earlier jump.
    const dx = (cam.project(peer.x, peer.y, 0).x - cam.project(p.x, p.y, 0).x) / a.scale;
    if (
      p.z > p.actionAge * 2.5 + 0.01 ||
      // The short pickup can lose its last set drawing to a dropped frame.
      // Retain the observed grip for that extra tick only on a lifted gather.
      dt > (old.lifted ? 0.086 : 0.071) ||
      p.actionAge > 0.071 ||
      s.phase !== PlayPhase.Carry ||
      Math.abs(dx) < 12
    )
      return stop();
    old.target = {
      id: peer.id,
      d: Math.sign(dx),
      peer: p.actionPartner,
      step: dt,
      first: p.actionAge,
      count: Math.ceil((0.09 - p.actionAge) / dt),
    };
  }
  if (old.target.peer !== p.actionPartner) return stop();
  if (old.settled) {
    if (old.target.id !== peer.id || (old.age != null && old.age > p.actionAge) ||
        (p.actionAge >= 0.46 && a !== old.original)) return stop();
    if (s.phase === PlayPhase.Pass) old.free ??= p.actionAge;
  } else if (p.actionAge >= 0.2) return stop();
  const { d } = old.target,
    D = a.dir;
  const seq = old.target;
  // Share the turn over the samples left before release.
  const u =
      s.phase === PlayPhase.Pass ? 1 : clamp(((1 + (p.actionAge - seq.first) / seq.step) / (seq.count + 1)) * 1.04),
    v = clamp((p.actionAge - 0.1) / 0.095);
  if (old.last === s.live && old.phase === s.phase && old.render) {
    if (s.phase === PlayPhase.Carry && old.socket) bindGrip(cam, p, old.render, old.socket);
    return { contact: old.contact, pose: old.render, wristMoved: false };
  }
  // Reuse the body and update just the wrists. A private drawing keeps the
  // original stance intact if the pass is interrupted.
  if (old.original !== a || !old.render) {
    old.original = a;
    old.render = { ...a, density: 0, sprite: old.render?.sprite };
  }
  const pose = old.render;

  Object.assign(pose, a, { density: pose.density, sprite: pose.sprite, uniform: pose.uniform, outletArms: true });
  old.last = s.live;
  old.age = p.actionAge;
  old.phase = s.phase;
  const sideline = mode === 'sideline';
  const reach = old.settled ? (sideline ? 33 : 45) : (sideline ? 42 : 37);
  const lift = old.settled ? (sideline ? 10 : -4) : (old.y < -65 ? -4 : 2);
  const bx = old.x + (reach * d - old.x) * u;
  const by = old.y + (-67 - old.y) * u + lift * Math.sin(u * Math.PI);
  let contact: Point | undefined;
  for (const side of [-1, 1]) {
    const key = side === 1 ? 'rear' : 'front';
    const [sx, sy] = joint(a, side * 8.6, -22);
    const lead = side * D === d;
    const wx = bx * D - side * 5,
      wy = by + 6 + (lead ? 0 : 5 * clamp((Math.abs(bx) - 10) / 16));
    const dx = wx - sx,
      dy = wy - sy,
      len = Math.max(0.01, Math.hypot(dx, dy)),
      k = Math.min(1, 33.8 / len);
    const l: Arm = [sx + side * 10, sy + 16, sx + k * dx, sy + k * dy, 'open', Math.atan2(side * 5, -6)];
    balanceJoint(l, sx, sy, l[2], l[3], 17);
    // Keep the original guide hand on the same physical side through a turn.
    if (sideline && (old.settled || (!lead && old.y < -60))) {
      const v0 = old.prev,
        priorSide = side * D * (pose.view === 'back' ? -1 : 1) * (v0.view === 'back' ? -1 : 1) * v0.dir;
      const prior = v0[priorSide === 1 ? 'rear' : 'front'];
      const open = clamp((old.settled ? 1.25 : 1.35) * u);
      for (const i of [0, 1, 2, 3] as const) {
        if (lead && i >= 2) break;
        const k = prior[i] * (i % 2 ? 1 : D * v0.dir);
        l[i] = k + (l[i] - k) * open;
      }
      balanceJoint(l, sx, sy, l[2], l[3], 17);
    }
    if (lead) contact = [l[2] + side * 5, l[3] - 6];
    if (old.settled) {
      if (old.free != null && p.actionAge > old.free)
        recoverPutback(l, a[key], lead, d * D, p.actionAge, p.actionAge - old.free, sideline);
    } else if (v) {
      const ret = [sx + side * 16, sy - 6, sx + side * 2 + (mode === '2k' ? -12 * d * D : 0), sy - 24];
      for (const j of [0, 1, 2, 3] as const) l[j] += (ret[j] - l[j]) * v;
    }
    if (!old.settled && !lead) {
      const lift = Math.sin(v * Math.PI);
      l[1] += 13 * lift;
      l[3] += 10 * lift;
    }
    balanceJoint(l, sx, sy, l[2], l[3], 17);
    pose[key] = l;
  }
  if (s.phase === PlayPhase.Carry && contact) {
    old.socket = contact;
    bindGrip(cam, p, pose, contact);
  }
  return { pose, contact: (old.contact ??= {}), wristMoved: true };
}
