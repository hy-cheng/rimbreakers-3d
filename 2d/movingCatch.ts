import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { Motion, Pose } from '../cartoonRig';
import type { Arm, Joint, Balance } from './body';
import { bindGrip } from './ball';
import { motionHistory } from './illustratedMotion';
// Remember only a witnessed diagonal bounce. The free ball stays on its original path.
const inStride = motionHistory<{
  at: number;
  mode: string;
  peer: number;
  id: string;
  serial: number;
  free: boolean;
  lag?: number;
  src?: Pose;
  copy?: Pose;
  contact?: Motion['contact'];
}>();
export function movingCatch(cam: CourtCamera, p: PlayerState, s: MatchState, m: Motion, joint: Joint, balance: Balance): Motion | undefined {
  const cell = inStride(cam, p), old = cell.value, a = m.pose, peer = s.players[s.actor];
  cell.value = undefined;
  if (!a?.illustrated || a.view !== 'back' || p.z || p.lay || p.hold || p.stun || p.down || s.freeze || s.paused ||
    s.blocked || s.ultimate || s.rimHit || s.oop || s.message === "PASS TIP" || s.playElapsed == null || s.playDuration == null || !peer || peer.team !== p.team || peer.actionId !== EWebAction.PassBounce ||
    peer.actionPartner !== p.index || s.playDuration < .26 || s.playDuration > .40)
    return;
  const mode = cam.getCameraMode(), age = s.playElapsed - s.playDuration;
  const free = s.phase === PlayPhase.Pass && p.actionId === EWebAction.CatchBall && s.owner === peer.index && p.actionPartner === peer.index;
  const same = old && old.mode === mode && old.peer === peer.index && old.id === peer.id && s.live >= old.at && s.live - old.at < .08;
  if (free) {
    const dx = peer.x - p.x, dy = peer.y - p.y, d = (dx * p.faceX + dy * p.faceY) / Math.max(.01, Math.hypot(dx, dy));
    if (d < .15 || d > .75 || Math.hypot(p.vx, p.vy) < 1.7 || age < -.16 || age > 0 || a.action !== 'catch')
      return;
    // In Broadcast a pass from the carry side already meets the outside
    // hand. Pulling it across the chest would reverse its path.
    if (mode === 'sideline' && (cam.project(peer.x, peer.y, 0).x - a.x) * a.dir >= 0) return;
  }
  else if (!same || s.owner !== p.index || s.phase !== PlayPhase.Carry || age < 0 || age >= .086 ||
    (p.actionId !== EWebAction.Walk && p.actionId !== EWebAction.Idle) || a.ballX == null || a.ballY == null ||
    ((p.actionSerial - old.serial) & 65535) < 1 || ((p.actionSerial - old.serial) & 65535) > 2)
    return;
  const k: NonNullable<typeof old> = same && (!free || old.free && old.serial === p.actionSerial) ? old :
    { at: s.live, mode, peer: peer.index, id: peer.id, serial: p.actionSerial, free };
  // A skipped approach leaves less time to pull the ball into the running pocket.
  if (!free && k.free)
    k.lag = mode === "2k" ? Math.min(1, Math.max(0, (s.live - k.at - age - .014) * 33)) : 0;
  const changed = k.src !== a || s.live !== k.at || k.free !== free;
  if (k.src !== a || !k.copy) {
    k.src = a;
    k.copy = { ...a };
  }
  cell.value = k;
  k.at = s.live;
  k.free = free;
  const q = k.copy;
  const u = Math.min(1, free ? (age + .16) / .125 : age / .086), w = u * u * (3 - 2 * u);
  const r = free ? w : (1 - w) * (1 - (k.lag ?? 0)), side = mode === 'sideline', cx = side ? 1 : 7, cy = side ? -54 : -49;
  // Close both hands at chest height, then let the elbows return to the carry.
  const cup = (sign: -1 | 1): Arm => {
    const arm: Arm = [...(sign === 1 ? a.rear : a.front)];
    const [sx, sy] = joint(a, 8.6 * sign, -22);
    arm[2] += (cx + sign * 8 - arm[2]) * r;
    arm[3] += (cy - 3 - arm[3]) * r;
    arm[0] += (sx + sign * (sign === 1 ? 10 : 14) - arm[0]) * r;
    arm[1] += (sy + (sign === 1 ? 13 : 12) - arm[1]) * r;
    if (sign === 1) {
      const arc = 4 * r * (1 - r);
      arm[3] -= arc * (free ? 0 : 3.25);
      arm[1] += arc * (free ? 0 : 3.3);
      arm[0] -= arc * (free ? -6 : 2.8);
    }
    balance(arm, sx, sy, arm[2], arm[3], 17);
    return arm;
  };
  Object.assign(q, a, { front: cup(-1), rear: cup(1), transfer: true, outletArms: true });
  if (!free && a.ballX != null && a.ballY != null) {
    q.ballX = a.ballX + (cx - a.ballX) * r;
    q.ballY = a.ballY + (cy - a.ballY) * r;
    bindGrip(cam, p, q, [q.ballX, q.ballY]);
  }
  k.contact ??= {};
  return { ...m, pose: q, contact: k.contact, wristMoved: changed };
}
