import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { Pose } from '../cartoonRig';
import type { Leg } from './body';
import { clamp } from './ink';

type Sole = (pose: Pose, leg: Leg) => { x: number; lift: number };
type FootDirection = (pose: Pose, side: -1 | 1) => number;
type Observation = {
  id: string; owner: number; live: number; serial: number; age: number;
  action: EWebAction; partner: number;
  stride?: Pose; start?: Pose; overlay?: Pose;
};
const history = new WeakMap<CourtCamera, Observation>();

// Observe the incoming stride, but only change the drawing after a defender
// stops the dribbler. The bridge also labels cutoffs and redirects BallProtect.
export function pressureCarry(cam: CourtCamera, p: PlayerState, s: MatchState,
  a: Pose | undefined, sole: Sole, balance: (pose: Pose, player: PlayerState) => void,
  footDirection: FootDirection): Pose | undefined {
  if (cam.getCameraMode() !== 'sideline' || s.phase !== PlayPhase.Carry ||
      s.ultimate || s.freeze || s.paused || s.message === 'RECOVERY') {
    history.delete(cam);
    return;
  }
  const last = history.get(cam);
  if (last && last.owner !== s.owner) history.delete(cam);
  if (p.index !== s.owner) return;
  if (!a?.illustrated || a.action !== 'dribble' || a.view === 'front' ||
      p.z || p.air || p.crossAge || p.stun || p.down ||
      (p.actionId !== EWebAction.Dribble && p.actionId !== EWebAction.BallProtect)) {
    history.delete(cam);
    return;
  }
  const same = last && last.owner === s.owner && last.id === p.id;
  if (same && last.live === s.live && last.action === p.actionId &&
      last.serial === p.actionSerial && last.age === p.actionAge &&
      last.partner === p.actionPartner) return last.overlay;
  const frame: Observation = { id: p.id, owner: s.owner, live: s.live,
    serial: p.actionSerial, age: p.actionAge, action: p.actionId, partner: p.actionPartner };
  history.set(cam, frame);
  const speed = Math.hypot(p.vx, p.vy);
  if (p.actionId === EWebAction.Dribble) {
    if (speed > 3) frame.stride = { ...a, left: [...a.left], right: [...a.right], front: [...a.front] };
    return;
  }
  if (!same || s.live <= last.live || s.live - last.live > .08 || speed > 1.75 || p.actionAge > .36) return;
  const foe = s.players[p.actionPartner];
  if (!foe || foe.team === p.team) return;
  // ProtectContact zeros velocity within 0.8 m. Allow up to three missed
  // simulation ticks at 15 Hz. Do not acquire an already-moving reaction.
  if (last.stride && (speed > .001 || p.actionAge > .055 || Math.hypot(foe.x - p.x, foe.y - p.y) > .8001)) return;
  const start = last.stride ?? (last.serial === p.actionSerial && last.partner === p.actionPartner &&
    last.age <= p.actionAge ? last.start : undefined);
  if (!start || start.dir !== a.dir ||
      (start.view !== a.view && !(start.view === 'back' && a.view === 'side'))) return;
  frame.start = start;

  // Use the projected order of the shoes as the hips turn square. The
  // support stays at its authored landing point. Only the other shoe lifts.
  const pose: Pose = { ...a, left: [...a.left], right: [...a.right], front: [...a.front],
    rear: [...a.rear], density: 0, sprite: last.overlay?.sprite };
  const t = clamp((p.actionAge + 1 / 60) / .1);
  const w = 1 - t * t * (3 - 2 * t);
  const [left, right] = start.left[2] > start.right[2] ? [start.right, start.left] : [start.left, start.right];
  const dl = sole(start, left).x - sole(a, a.left).x;
  const dr = sole(start, right).x - sole(a, a.right).x;
  const planted = Math.abs(dl) < Math.abs(dr) ? -1 : 1;
  for (const side of [-1, 1] as const) {
    const src = side < 0 ? left : right, leg = side < 0 ? pose.left : pose.right;
    if (side !== planted) {
      const delta = side < 0 ? dl : dr;
      leg[2] += w * clamp(delta, -10, 10);
      leg[3] -= Math.min(5, sole(start, src).lift) * w + Math.min(3, Math.abs(delta) * .3) * 4 * w * (1 - w);
    }
    leg[0] += w * (src[0] - leg[0]);
    leg[1] += w * (src[1] - leg[1]);
    // A trailing knee must bend toward the painted toe. Its bend is on
    // the opposite side of the hip-to-ankle line from a turned-out foot.
    const root = 5.4 * pose.twist, travel = sole(pose, leg).x * side - root;
    if (travel < 1) continue;
    const old = leg[0] * side, lateral = footDirection(a, side);
    const trailing = Math.abs(lateral) >= .14 && Math.sign(lateral) !== side;
    const bend = trailing ? clamp(old - root, .32 * travel, .39 * travel)
      : clamp(old - root, .72 * travel, .76 * travel);
    leg[0] = side * (root + bend);
    leg[1] += Math.min(1.5, Math.max(0, old - leg[0] * side) * .28);
  }
  for (const j of [0, 1, 2, 3] as const) pose.front[j] += w * (start.front[j] - pose.front[j]);
  balance(pose, p);
  frame.overlay = pose;
  return pose;
}
