import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { Motion, Pose } from '../cartoonRig';
import type { CourtCamera } from '../court';
import type { Leg } from './body';

type Sole = (pose: Pose, leg: Leg) => { x: number; floor: number; lift: number };
interface Reception {
  at: number;
  serial: number;
  index: number;
  passer: number;
  source: string;
  sourceSerial: number;
  phase: PlayPhase;
  age: number;
}
const catches = new WeakMap<CourtCamera, Reception>();
const drawings = new WeakMap<Pose, Pose>();

// In the rear projection the trailing shoe opens before the running knee
// has stopped travelling across the body. Follow the painted shorts socket
// and sole, leaving the animation's ankle and floor contact intact.
function openKnee(a: Pose, sign: number, running: boolean, sole: Sole): Leg | undefined {
  const leg = sign < 0 ? a.left : a.right;
  const foot = sole(a, leg);
  const hx = sign * 23 * a.twist * .225, hy = a.hip + 1;
  const dx = foot.x - hx, dy = foot.floor - foot.lift - hy, span = Math.hypot(dx, dy);
  if (!Number.isFinite(span) || dy < 12 || span > 49 || (sign > 0 && foot.x < 8)) return;
  const reach = sign * foot.x;
  const bend = (leg[0] - hx - dx * (leg[1] - hy) / dy) * sign * dy / span;
  const minimum = running ? Math.max(-5, Math.min(.45, -3.9 + reach * .44))
    : Math.max(.7, Math.min(2.25, 1.4 + (reach - 8) * .54));
  if (!Number.isFinite(bend) || bend >= minimum) return;
  const y = running ? Math.max(leg[1], hy + .32 * dy) : hy + .45 * dy;
  const x = hx + dx * (y - hy) / dy + sign * minimum * span / dy;
  // The rear tread extends past the ankle. Bound the rig and painted
  // segments separately on unusual projections.
  const thigh = Math.hypot(x - hx, y - hy), shin = Math.hypot(x - leg[2], y - leg[3]);
  const painted = Math.hypot(x - foot.x, y - foot.floor + foot.lift);
  if (!(thigh >= 12 && thigh <= 22.5 && shin >= 9 && shin <= 22.5 && painted >= 16 && painted <= 28)) return;
  const result: Leg = [...leg];
  result[0] = x;
  result[1] = y;
  return result;
}

export function receiptStance(base: Motion, cam: CourtCamera, p: PlayerState, s: MatchState, sole: Sole): Motion {
  const a = base.pose;
  if (p.id !== 'dani_reyes') return base;
  const stop = () => {
    catches.delete(cam);
    // Never change a drawing that has already been shown before the pass.
    if (a) drawings.set(a, a);
    return base;
  };
  const gather = p.actionId === EWebAction.ShotGather;
  if (!a || a.view !== 'back' || cam.getCameraMode() !== '2k' || p.air || p.z > (gather ? .025 : 0) ||
      p.down || p.stun || s.ultimate || s.blocked || s.oop || s.message === 'PASS TIP') return stop();

  const source = s.players[s.owner];
  const target = (s.phase === PlayPhase.Pass || s.phase === PlayPhase.Carry) &&
    source?.actionId === EWebAction.JumpPass && source.actionPartner === p.index &&
    source.team === p.team && source.index !== p.index;
  const incoming = target && s.phase === PlayPhase.Pass && p.actionId === EWebAction.CatchBall &&
    p.actionPartner === s.owner;
  const running = target && p.actionId === EWebAction.Jog;
  const prev = catches.get(cam);
  if (running) {
    catches.delete(cam);
  } else if (incoming) {
    if (prev && (prev.passer !== s.owner || prev.source !== source.id || prev.sourceSerial !== source.actionSerial ||
        prev.index !== p.index || prev.serial !== p.actionSerial || prev.phase !== PlayPhase.Pass ||
        prev.at > s.live || s.live - prev.at > .085 || prev.age > p.actionAge)) return stop();
    if (!prev && Math.hypot(p.vx, p.vy) < 1.8) return stop();
    catches.set(cam, { at: s.live, serial: p.actionSerial, index: p.index, passer: s.owner,
      source: source.id, sourceSerial: source.actionSerial, phase: s.phase, age: p.actionAge });
  } else {
    if (!prev || prev.index !== p.index || s.phase !== PlayPhase.Carry || s.owner !== p.index ||
        s.players[prev.passer]?.id !== prev.source || s.live < prev.at || s.live - prev.at >= .085) return stop();
    const caught = p.actionId === EWebAction.CatchBall && prev.serial === p.actionSerial &&
      p.actionPartner === prev.passer && p.actionAge >= prev.age;
    const shot = gather && ((p.actionSerial - prev.serial) & 65535) === 1 && p.actionAge < .09;
    if (!caught && !shot) return stop();
    prev.at = s.live;
    prev.phase = s.phase;
    prev.age = p.actionAge;
  }
  let pose = drawings.get(a);
  if (!pose) {
    const left = openKnee(a, -1, running, sole), right = openKnee(a, 1, running, sole);
    pose = left || right ? { ...a, sprite: undefined, density: 0, left: left ?? a.left, right: right ?? a.right } : a;
    drawings.set(a, pose);
  }
  if (pose === a) return base;
  pose.x = a.x;
  pose.y = a.y;
  pose.scale = a.scale;
  // The contact solver replaces arm arrays between held leg drawings.
  pose.front = a.front;
  pose.rear = a.rear;
  return { ...base, pose };
}
