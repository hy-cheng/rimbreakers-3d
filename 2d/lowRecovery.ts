import { EWebAction as A, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera, ProjectedPoint } from '../court';
import type { Pose } from '../cartoonRig';
import type { Point } from './body';
import { deflectionPoint } from './deflectionPickup';

type Lift = {
  owner: number;
  since: number;
  x: number;
  y: number;
  shortTurn: boolean;
  serial?: number;
};
type Sample = {
  state: MatchState;
  point: ProjectedPoint;
  grounded: boolean;
  lift?: Lift;
  weight: number;
};
const samples = new WeakMap<CourtCamera, Sample>();

// VFX observes the loose flight before preparation. Both carrier depth paths
// reuse the same display point. Never feed the offset back into base motion.
export function lowRecoveryPoint(cam: CourtCamera, s: MatchState, ball: ProjectedPoint) {
  return deflectionPoint(cam, s, nativeRecoveryPoint(cam, s, ball));
}

function nativeRecoveryPoint(cam: CourtCamera, s: MatchState, ball: ProjectedPoint) {
  const prev = samples.get(cam);
  if (prev?.state === s) return prev.lift ? { ...prev.point } : ball;
  const last = prev?.state;
  // Require two low loose samples to exclude bouncing pickups and tips.
  const grounded = s.phase === PlayPhase.Loose && s.message === 'FUMBLE' && s.ballZ <= .16 &&
    last?.phase === PlayPhase.Loose && last.message === 'FUMBLE' && last.ballZ <= .16 &&
    !last.paused && !last.freeze && s.live > last.live && s.live - last.live <= .09;
  const frame: Sample = { state: s, point: ball, grounded, weight: 0 };
  samples.set(cam, frame);
  const p = s.players[s.owner];
  if (!prev || !last || !p || p.id !== 'amara_okafor' || s.phase !== PlayPhase.Carry ||
      s.paused || s.freeze || s.rimHit || s.blocked || s.hasRebound || s.ultimate ||
      p.down || p.stun || p.z > .05 || s.live <= last.live || s.live - last.live > .09) return ball;
  const protect = p.actionId === A.BallProtect;
  if (!protect && p.actionId !== A.Dribble) return ball;
  let lift = prev.lift;
  if (!lift && !prev.grounded) return ball;
  const root = cam.project(p.x, p.y);
  if (prev.grounded && last.team !== s.team && s.message === 'RECOVERY' && s.actor === p.index &&
      !last.paused && !last.freeze && !last.blocked && !last.rimHit && !last.ultimate) {
    // With skipped dribbles the end view already shows the horizontal turn.
    const shortTurn = protect && cam.getCameraMode() === '2k';
    lift = { owner: p.index, since: s.live, shortTurn,
      x: (shortTurn ? ball.x : prev.point.x) - root.x, y: prev.point.y - root.y };
  }
  if (!lift || lift.owner !== p.index ||
      (lift.serial !== undefined && (!protect || lift.serial !== p.actionSerial))) return ball;
  const age = s.live - lift.since;
  if (age >= 10/60 || (!protect && age > .035)) return ball;
  if (protect) lift.serial = p.actionSerial;
  frame.lift = lift;
  const t = Math.min(1, lift.shortTurn ? (age*60 + 2)/6 : age*60/7);
  const w = frame.weight = t*t*(3 - 2*t);
  const x = root.x + lift.x, y = root.y + lift.y;
  frame.point = { x: x + (ball.x-x)*w, y: y + (ball.y-y)*w, scale: ball.scale };
  return { ...frame.point };
}

export function lowRecoveryPose(cam: CourtCamera, p: PlayerState, s: MatchState, src: Pose,
  joint: (a: Pose, x: number, y: number) => Point): Pose | undefined {
  if (p.index !== s.owner) return;
  const frame = samples.get(cam);
  if (frame?.state !== s || !frame.lift) return;
  const { point: b, weight: w } = frame;
  const a: Pose = { ...src, rear: [...src.rear], front: [...src.front], left: [...src.left],
    right: [...src.right], density: 0, sprite: undefined };
  const x = (b.x-a.x)*a.dir/(a.scale*(1+.6*a.squish)), y = (b.y-a.y)/(a.scale*(1-a.squish));
  // Follow the pocket for seven ticks, then release to the authored wrist over three.
  const hold = Math.min(1, (10 - (s.live-frame.lift.since)*60)/3);
  const mix = (v: number, goal: number) => v + (goal-v)*hold;
  const drop = Math.max(0, -18-22*w-a.hip)*hold;
  a.hip += drop;
  a.lean = mix(a.lean, .57*(1-w)+a.lean*w);
  for (const leg of [a.left, a.right]) leg[1] += drop*.5;
  const [ox, oy] = joint(src, -8.6, -22), [fx, fy] = joint(a, -8.6, -22);
  a.front[0] += fx-ox;
  a.front[1] += fy-oy;
  a.front[2] += fx-ox;
  a.front[3] += fy-oy;
  const [sx, sy] = joint(a, 8.6, -22);
  const radius = 11*b.scale/a.scale;
  const tx = x-radius*(.32+.4*w), ty = y-radius*(.96-.32*w);
  const dx = tx-sx, dy = ty-sy, d = Math.max(.01, Math.hypot(dx,dy));
  // A shallow projected bend keeps the elbow below the shoulder during the turn.
  const h = Math.min(2.5, Math.sqrt(Math.max(0, 18**2-d*d/4)));
  a.rear[0] = mix(a.rear[0], sx+dx/2+dy*h/d);
  a.rear[1] = mix(a.rear[1], sy+dy/2-dx*h/d);
  a.rear[2] = mix(a.rear[2], tx);
  a.rear[3] = mix(a.rear[3], ty);
  a.ballX = x;
  a.ballY = y;
  return a;
}
