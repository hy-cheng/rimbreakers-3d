import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { ContactLayers, Pose } from '../cartoonRig';
import type { Joint, Balance } from './body';
import { bindGrip, facing } from './ball';
import { clamp } from './ink';
interface Recovery {
  dir: number;
  at: number;
  serial: number;
  depth: number;
  across: number;
  yaw: number;
  angle: number;
  load: number;
  hand: number;
  index: number;
}
interface Drawing {
  pose: Pose;
  contact: ContactLayers;
  time: number;
  tip: Recovery;
}
const daniClock = new WeakMap<CourtCamera, Recovery>();
const daniHeld = new WeakMap<Pose, Drawing>();
// Only a confirmed recovery from the swipe layer can start the turn.
// Track the camera separately from the runner's projected facing.
export function daniTurn(cam: CourtCamera, p: PlayerState, s: MatchState, b: Pose | undefined, native: {
  pose: Pose;
} | undefined, joint: Joint, balanceJoint: Balance) {
  if (!b || p.id !== 'dani_reyes')
    return;
  const drop = () => { daniClock.delete(cam); };
  if (cam.getCameraMode() !== '2k' || p.index !== s.owner || p.index !== s.actor || s.message !== 'RECOVERY' || s.phase !== PlayPhase.Carry || s.ultimate || s.oop || s.blocked || s.rimHit || p.down || p.stun || s.selected === p.index || (p.actionId !== EWebAction.Block && p.actionId !== EWebAction.Idle))
    return drop();
  const m = cam.lens.matrixWorld.elements;
  const yaw = Math.atan2(m[0], m[2]);
  const face = facing(cam, p), { depth, across } = face;
  const a = native?.pose ?? b;
  const blend = clamp, ease = (v: number) => blend(v) ** 2 * (3 - 2 * blend(v));
  let old = daniClock.get(cam);
  if (!old) {
    if (native && p.actionId === EWebAction.Block && p.z > .1 && p.actionAge < .09) {
      daniClock.set(cam, { dir: b.dir, at: s.live, serial: p.actionSerial, depth, across, yaw, angle: 0, load: 0, hand: 0, index: p.index });
    }
    return;
  }
  const dt = s.live - old.at, dy = old.yaw - yaw;
  const serial = (p.actionSerial - old.serial) & 65535;
  if (dt < 0 || dt > .085 || Math.abs(dy) > dt * 6.4 + .012 || old.index !== p.index || serial !== (p.actionId === EWebAction.Block ? 0 : 1) || a.ballX == null || a.ballY == null)
    return drop();
  const held = daniHeld.get(b);
  const cached = held?.tip === old ? held : undefined;
  if (dt === 0) {
    if (cached?.time !== s.live || cached.tip !== old)
      return;
    const z = cached.pose;
    bindGrip(cam, p, z, [z.ballX!, z.ballY!]);
    return { pose: z, contact: cached.contact, wristMoved: false };
  }
  // Ease back to the native hand if the camera stops mid-orbit.
  const moving = dy > .0001;
  if (moving && old.dir * (depth - old.depth) < -.005)
    old.angle += dy;
  const settled = old.dir > 0;
  const frontArc = !settled && a.view === 'front' && depth > .6;
  const idle = serial === 1 && frontArc && p.actionAge < .29 && old.angle > 1.1;
  const returning = !settled && serial === 1;
  const air = !returning && ((!serial && p.actionAge >= .215) || (settled && serial && p.actionAge < .13)) && old.angle > .26;
  let turn = 0;
  if (air && moving)
    turn = 1 - ease((Math.abs(depth + (settled ? .415 : .19)) - .17) / .56);
  if (idle) {
    const progress = blend(1.2 * (1 - Math.sqrt(blend((.235 - across) / .97))));
    const phase = blend((p.actionAge + .005) / .265);
    const desired = moving && across > old.across + .0001 ? ease(Math.max(progress - .11, Math.min(progress + .11, phase))) : Number(a.dir > 0);
    old.hand += Math.max(-dt * 6, Math.min(dt * 6, desired - old.hand));
  }
  else
    old.hand = 0;
  if (!moving && air)
    turn = Math.max(0, old.load - dt * 9);
  Object.assign(old, { depth, across, yaw, at: s.live, load: turn });
  if (!idle && !air && !cached)
    return;
  if (!moving && idle && old.hand === Number(a.dir > 0))
    return;
  if (!turn && !idle && !cached && (!moving || !air))
    return;
  // Hold legs and torso on the same drawing while the hands move.
  const q = cached?.pose;
  const z: Pose = { ...a, transfer: true, outletArms: true, density: q?.density ?? 0, sprite: q?.sprite, uniform: q?.uniform };
  const contact = cached?.contact ?? {};
  daniHeld.set(b, { pose: z, contact, time: s.live, tip: old });
  if (q) {
    z.left = q.left;
    z.right = q.right;
    z.twist = q.twist;
  }
  else if (p.z > .05 && turn > 0) {
    const narrow = old.dir > 0 && a.view === "back" ? turn * .72 : turn;
    z.twist *= 1 - .29 * narrow;
    for (let side of [-1, 1]) {
      const key = side < 0 ? 'left' : 'right', l = z[key] = [...a[key]];
      l[0] += (side * 3 + (settled && a.view === "back" ? 2 : 5) - l[0]) * narrow;
      l[1] -= (side === 1 ? 4 : 0) * narrow;
      l[2] += (side * 2 - (settled && a.view === "back" ? 1 : settled ? 4.4 : 3) - l[2]) * narrow;
      l[3] -= (side === 1 ? 4 : 1) * narrow;
    }
  }
  const u = idle ? old.hand : 0;
  const w = idle ? Math.sin(Math.PI * u) : turn;
  const x = z.ballX = idle ? a.ballX * (2 * u - 1) * a.dir : a.ballX * (1 - .24 * w);
  const y = z.ballY = a.ballY - 2 * w;
  for (let side of [-1, 1]) {
    const key = side < 0 ? 'front' : 'rear', l = z[key] = [...a[key]], [sx, sy] = joint(a, side * 8.6, -22);
    const active = side > 0;
    const tx = idle ? x + side * 7 : x - 6;
    const ty = idle ? y + 1.5 : y + (active ? -5 : 2);
    const ex = idle ? side * 20 : active ? 7 : 0;
    const ey = idle ? sy + 7 : sy + 15;
    const aim = [ex, ey, tx, ty];
    const weight = active ? (idle ? ease(w / .8) : turn) : w;
    if (active) {
      l[2] = x - 5.2 + (tx - x + 5.2) * weight;
      l[3] = y - 7.3 + (ty - y + 7.3) * weight;
    }
    for (const i of [0, 1, 2, 3] as const) {
      if (!active || i < 2)
        l[i] += (aim[i] - l[i]) * weight;
    }
    if (idle && active && p.actionAge < .063) {
      l[2] = x - 2;
      l[3] = y - 7;
      l[0] = Math.min(sx + 2, l[2] - 8);
      l[1] = sy + 10;
    }
    else if (idle && active) {
      const dy = l[3] - l[1], dx = l[2] - l[0];
      if (Math.hypot(dx, dy) < 8.3)
        l[1] = l[3] - Math.sqrt(Math.max(0, 8.3 ** 2 - dx * dx));
    }
    balanceJoint(l, sx, sy, l[2], l[3], 17);
  }
  bindGrip(cam, p, z, [x, y]);
  return { pose: z, contact, wristMoved: true };
}
