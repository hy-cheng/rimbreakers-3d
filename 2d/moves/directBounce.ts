import type { Pose } from '../../cartoonRig';
import type { Arm, Point } from '../body';
import type { PlayerState } from '../../../sim/types';
import type { CourtCamera, ProjectedPoint } from '../../court';
import { EWebAction, PlayPhase, WebActionFlags, type MatchState } from '../../../sim/types';
import type { PassGrip } from './longPass';
import { facing, actorScale } from '../ball';

const pockets = new WeakMap<PassGrip, { mode: string; id: string; serial: number; far: boolean }>();
export function tagDirectBounce(g: PassGrip, s: MatchState) {
  const p = s.players[s.owner];
  if (s.phase === PlayPhase.Carry && p?.actionId === EWebAction.Dribble &&
    s.ballZ >= .85 && !p.crossAge && !p.z && !p.air && !p.hold && !p.lay && !p.stun && !p.down &&
    !s.ultimate && !s.oop && !s.blocked && !s.paused && !s.freeze) {
    // The free ball no longer tells us which hand held the last dribble.
    const lateral = (s.ballY - p.y) * p.faceX - (s.ballX - p.x) * p.faceY;
    const far = lateral * facing(g.cam, p).dir < 0;
    pockets.set(g, { mode: g.cam.getCameraMode(), id: p.id, serial: p.actionSerial, far });
  }
}

function bounce(s: MatchState) {
  const p = s.players[s.owner], q = s.players[p?.actionPartner];
  return s.phase === PlayPhase.Pass && !s.ultimate && !s.oop && !s.blocked && !s.rimHit &&
    !s.freeze && !s.paused && p?.actionId === EWebAction.PassBounce && p.pose === 'Pass_Bounce' &&
    (p.actionFlags & WebActionFlags.ReleasePassed) && !p.air && !p.stun && !p.down &&
    q && q.team === p.team && !q.down && (s.playDuration ?? 0) > .4 && s.message !== 'PASS TIP';
}

// The receiver can prepare even when the camera foreshortens the throwing arm.
export function bouncePocket(g: PassGrip | undefined, cam: CourtCamera, s: MatchState) {
  const h = g && pockets.get(g), p = s.players[s.owner], elapsed = s.playElapsed ?? 0;
  if (!g || !h || !bounce(s) || g.cam !== cam || g.owner !== s.owner || h.id !== p.id ||
    h.mode !== cam.getCameraMode() || ((p.actionSerial - h.serial) & 65535) !== 1 ||
    s.live <= g.live || s.live - g.live > .068 || elapsed <= 0 || elapsed > s.live - g.live + .002) return;
  return { g, h, p, elapsed };
}

export function directBounce(grip: PassGrip | undefined, cam: CourtCamera, s: MatchState, raw: ProjectedPoint,
  pocket = bouncePocket(grip, cam, s)) {
  if (!pocket) return;
  const { g, h, p, elapsed } = pocket;
  const root = cam.project(p.x, p.y, p.z), k = actorScale(p), dir = facing(cam, p).dir;
  const x = g.x * dir / k, y = g.y / k;
  if (x < 12 || x > 33 || y < -38 || y > -20) return;
  // Clear the outside hip from the dribble side. Approach the free path in
  // depth while keeping the ball beyond the throwing fingers.
  const skipped = Math.min(3, Math.max(0, elapsed * 60 - 1));
  const depth = Math.abs(facing(cam, p).depth);
  const side = Math.min(33, Math.max(25, x + 6)) + skipped * (6 - 4 * depth);
  const high = Math.max(-40, Math.min(-36, y - 8)) - skipped * 7 * depth;
  const dx = (root.x + root.scale * k * side * dir - raw.x) / raw.scale;
  const dy = (root.y + root.scale * k * high - raw.y) / raw.scale;
  return { g, h, serial: p.actionSerial, peer: p.actionPartner, id: s.players[p.actionPartner].id, dx, dy, live: s.live, elapsed, start: s.live, remaining: .16 - elapsed };
}
export type DirectBounce = NonNullable<ReturnType<typeof directBounce>>;

export function placeDirectBounce(d: DirectBounce, cam: CourtCamera, s: MatchState, b: ProjectedPoint) {
  const p = s.players[s.owner], t = s.playElapsed ?? 0;
  if (!bounce(s) || d.g.cam !== cam || d.h.mode !== cam.getCameraMode() || d.g.owner !== s.owner ||
    d.h.id !== p.id || p.actionSerial !== d.serial || p.actionPartner !== d.peer ||
    s.players[d.peer].id !== d.id || s.live < d.live || t < d.elapsed || t >= .16 ||
    Math.abs((s.live - d.live) - (t - d.elapsed)) > .002) return false;
  const u = (s.live - d.start) / d.remaining;
  const w = b.scale * (1 - u * u * (3 - 2 * u));
  b.x += d.dx * w;
  b.y += d.dy * w;
  pivots.set(cam, d);
  d.live = s.live;
  d.elapsed = t;
  return true;
}

const pivots = new WeakMap<CourtCamera, DirectBounce>();
export function followBounce(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose,
  joint: (a: Pose, x: number, y: number) => Point,
  balance: (arm: Arm, sx: number, sy: number, wx: number, wy: number, limit: number) => void): Pose | undefined {
  const d = pivots.get(cam);
  if (!d || d.live !== s.live || d.elapsed !== s.playElapsed || d.h.mode !== 'sideline' ||
    s.owner !== p.index || p.actionSerial !== d.serial || a.view !== 'side' ||
    a.dir * d.g.x < 0 || !bounce(s)) return;
  const t = Math.max(0, Math.min(1, (d.elapsed - .028) / .112));
  const w = 1 - t * t * (3 - 2 * t);
  if (w <= 0) return;
  const arm = (limb: Arm, sign: number, target: number[]): Arm => {
    const m: Arm = [...limb];
    for (const i of [0, 1, 2, 3] as const) m[i] += (target[i] - m[i]) * w;
    m[5] += (target[4] - m[5]) * w;
    const [sx, sy] = joint(a, sign * 8.6, -22);
    const k = Math.max(1, Math.hypot(m[2] - sx, m[3] - sy) / 33.9);
    m[2] = sx + (m[2] - sx) / k; m[3] = sy + (m[3] - sy) / k;
    balance(m, sx, sy, m[2], m[3], 17);
    return m;
  };
  if (d.h.far) return {
    ...a, front: arm(a.front, -1, [-11, -51, 1, -43, -.9]),
    rear: arm(a.rear, 1, [7, -47, 26 + 4 * t, -42 + 6 * t, .4])
  };
  return {
    ...a, front: arm(a.front, -1, [3, -46, 17 + 6 * t, -39 + 6 * t, .22]),
    rear: arm(a.rear, 1, [7, -47, 19, -49, .48])
  };
}

const arrivals = new WeakMap<CourtCamera, { live: number; receiver: number; serial: number }>();
export function markBounceArrival(cam: CourtCamera, p: PlayerState, s: MatchState) {
  arrivals.set(cam, { live: s.live, receiver: p.index, serial: p.actionSerial });
}

export function bounceArrival(cam: CourtCamera, p: PlayerState, s: MatchState) {
  const a = arrivals.get(cam);
  return a?.live === s.live && a.receiver === p.index && a.serial === p.actionSerial &&
    s.phase === PlayPhase.Pass && p.actionId === EWebAction.CatchBall && p.actionPartner === s.owner &&
    !s.blocked && !s.rimHit && !s.ultimate && !s.oop && s.message !== 'PASS TIP';
}
