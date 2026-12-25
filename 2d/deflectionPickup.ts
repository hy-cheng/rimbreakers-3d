import { EWebAction as A, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera, ProjectedPoint } from '../court';
import type { Pose } from '../cartoonRig';
import type { Arm, Point } from './body';

type Pickup = { owner: number; serial: PlayerState['actionSerial']; start: number; x: number; y: number };
type Frame = {
  state: MatchState;
  mode: ReturnType<CourtCamera['getCameraMode']>;
  point: ProjectedPoint;
  pickup?: Pickup;
  weight: number;
};
const frames = new WeakMap<CourtCamera, Frame>();
export const deflectionHand = new WeakMap<Pose, Arm>();
export const deflectionFar = new WeakSet<Pose>();

function dribbling(s: MatchState, p?: PlayerState) {
  return s.phase === PlayPhase.Carry && p?.id === 'camille_laurent' &&
    p.actionId === A.Dribble && !p.z && !p.down && !p.stun && !s.paused && !s.freeze &&
    !s.ultimate && !s.blocked && !s.rimHit && !s.hasRebound;
}

// Observe the last free drawing. Only the new owner can start the seven-tick
// transfer, so an intercepted deflection or a camera cut retains native flight.
export function deflectionPoint(cam: CourtCamera, s: MatchState, ball: ProjectedPoint): ProjectedPoint {
  const prev = frames.get(cam), last = prev?.state, mode = cam.getCameraMode(), p = s.players[s.owner];
  if (prev && last && prev.mode === mode && (last === s ||
      (prev.pickup && last.live === s.live && prev.pickup.owner === s.owner &&
        prev.pickup.serial === p?.actionSerial && dribbling(s, p)))) {
    prev.state = s;
    return prev.pickup ? { ...prev.point } : ball;
  }
  const now: Frame = { state: s, mode, point: ball, weight: 0 };
  frames.set(cam, now);
  if (!prev || !last || prev.mode !== mode || s.live <= last.live || s.live-last.live > .08 ||
      !p || !dribbling(s, p) || s.team !== last.team) return ball;
  let pickup = prev.pickup;
  if (!pickup && last.phase === PlayPhase.Loose && last.blocked && !last.paused &&
      !last.freeze && !last.ultimate && !last.rimHit && s.actor === p.index && s.message === 'RECOVERY' &&
      last.ballZ >= 1 && last.ballZ < 2 && s.ballZ < last.ballZ && s.ballZ >= .8) {
    const root = cam.project(p.x, p.y);
    pickup = { owner: p.index, serial: p.actionSerial, start: s.live-1/60,
      x: prev.point.x-root.x, y: prev.point.y-root.y };
  }
  if (!pickup || pickup.owner !== p.index || pickup.serial !== p.actionSerial) return ball;
  const t = (s.live-pickup.start)*60/8;
  if (t >= 1) return ball;
  const root = cam.project(p.x, p.y), w = t*(1.6-.6*t);
  now.weight = w;
  now.pickup = pickup;
  now.point = { ...ball, x: ball.x+(root.x+pickup.x-ball.x)*(1-w),
    y: ball.y+(root.y+pickup.y-ball.y)*(1-w) };
  return { ...now.point };
}

// The dribble and clipped palm passes share one arm. Never seed the next
// movement's blend with the transfer drawing or invalidate the held torso.
export function deflectionPose(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose,
  joint: (pose: Pose, x: number, y: number) => Point) {
  deflectionFar.delete(a);
  deflectionHand.delete(a);
  const frame = frames.get(cam);
  if (!frame?.pickup || frame.state !== s || frame.pickup.owner !== p.index ||
      frame.mode !== cam.getCameraMode() || a.action !== 'dribble') return;
  const { point: b, weight: w } = frame;
  const x = (b.x-a.x)/(a.dir*a.scale*(1+.6*a.squish)), y = (b.y-a.y)/(a.scale*(1-a.squish));
  const r = 11*b.scale/a.scale, [sx, sy] = joint(a, 8.6, -22);
  const back = a.view === 'back', start = back ? 2.56 : 2.4;
  const arc = start+(4.11-start)*w;
  const tx = x+r*.965*Math.cos(arc), ty = y+r*.965*Math.sin(arc);
  const dx = tx-sx, dy = ty-sy, length = Math.max(.01, Math.hypot(dx, dy));
  const h = back ? 3.2-14*(1-w)**2 : 3.3+5*(1-w);
  const elbowX = sx+dx*.5-dy*h/length, elbowY = sy+dy*.5+dx*h/length;
  deflectionHand.set(a, [elbowX, elbowY, tx, ty, a.rear[4], Math.atan2(y-ty, x-tx)-.72]);
  if (back && x < 19) deflectionFar.add(a);
}
