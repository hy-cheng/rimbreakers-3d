import { ease } from './easing';
import { EWebAction as A, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { JointPose } from './poseBlend';
import type { Leg } from './body';

// Carry the fake only through consecutive drawings of this same jump.
type Jump = { serial: number; partner: number; age: number; x: number; y: number;
  targetX: number; targetY: number; dx?: number; dy?: number };
const jumps = new WeakMap<JointPose, Jump>();

// Rotate each segment around its parent. A linear ankle blend shortens the
// shin midway through the sweep. Keep the existing knee on its bend side.
function fold(leg: Leg, hx: number, hy: number, side: number, weight: number, far: boolean) {
  const x = (leg[0] - hx) * side, y = leg[1] - hy;
  const u = (leg[2] - leg[0]) * side, v = leg[3] - leg[1];
  const pole = x * v - y * u < 0 ? -1 : 1;
  const upper = Math.atan2(y, x);
  const target = pole < 0 ? 2.92 : far ? 2.35 : 2.40;
  const angle = upper + weight * Math.atan2(Math.sin(target - upper), Math.cos(target - upper));
  const bend = Math.atan2(x * v - y * u, x * u + y * v);
  const lower = angle + bend * (1 - weight) + weight * (pole < 0 ? -.58 : far ? .99 : .27);
  const thigh = Math.hypot(x, y) * (1 - weight) + weight * 21;
  const shin = Math.hypot(u, v) * (1 - weight) + weight * 20.5;
  leg[0] = hx + side * thigh * Math.cos(angle);
  leg[1] = hy + thigh * Math.sin(angle);
  leg[2] = leg[0] + side * shin * Math.cos(lower);
  leg[3] = leg[1] + shin * Math.sin(lower);
  leg[4] += (side * (far ? 1.03 : .85) - leg[4]) * weight;
}

export function overrun(a: JointPose, previous: JointPose | undefined, p: PlayerState, s: MatchState, cam: CourtCamera) {
  if (p.actionId !== A.Block || p.z <= .04 || s.blocked || s.ultimate ||
      s.phase !== PlayPhase.Carry || p.actionPartner !== s.owner) return;
  const q = s.players[s.owner];
  if (!q || q.team === p.team || q.actionId === A.ShotGather) return;
  const start = previous && jumps.get(previous);
  if (!start || start.serial !== p.actionSerial || start.partner !== q.index || p.air <= start.age) {
    if (q.actionId === A.PumpFake && p.actionPhase < .25)
      jumps.set(a, { serial: p.actionSerial, partner: q.index, age: p.air,
        x: p.x, y: p.y, targetX: q.x, targetY: q.y });
    return;
  }
  // Airborne vx/vy are zero. Infer the actual sweep from the first two
  // drawings and require a close pass beyond the original shooting spot.
  if (start.dx === undefined || start.dy === undefined) {
    const x = p.x - start.x, y = p.y - start.y, d = Math.hypot(x, y);
    const tx = start.targetX - start.x, ty = start.targetY - start.y;
    if (d < .01) return;
    const along = (tx * x + ty * y) / d;
    if (along < .1 || Math.abs(tx * y - ty * x) > .45 * d ||
        d * (p.actionSpan - start.age) / (p.air - start.age) < along + .12) return;
    start.dx = x / d;
    start.dy = y / d;
  }
  jumps.set(a, start);
  const r = cam.lens.matrixWorld.elements;
  const travel = (r[0] * start.dx + r[2] * start.dy) * a.dir;
  const weight = ease((Math.abs(travel) - .18) / .5) *
    ease((p.actionPhase - .02) / .33) * ease((.86 - p.actionPhase) / .36);
  if (!weight) return;
  const side = Math.sign(travel);
  // Keep the original hand targets. Moving the shoulders too far invokes
  // the reach limiter and pulls the high wrist down at the apex.
  a.lean += Math.max(-.09, Math.min(.09, .25 * side - a.lean)) * weight;
  fold(a.left, -5.4 * a.twist, a.hip + 1, side, weight, side > 0);
  fold(a.right, 5.4 * a.twist, a.hip + 1, side, weight, side < 0);
}
