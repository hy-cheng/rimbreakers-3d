import { EWebAction as Act, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera, ProjectedPoint } from '../court';
import type { Point } from './body';
import type { Action, JointPose } from './poseBlend';
import { clamp } from './ink';

type Pose = JointPose & {
  x: number; y: number; scale: number; squish: number; density: number;
  action: Action; illustrated?: string;
};
type Route = { hero: string; passer: number; time: number };
type Track = {
  time: number; mode: ReturnType<CourtCamera['getCameraMode']>;
  cuts: Map<number, Route>;
  flight?: { passer: number; x: number; y: number };
  seat?: { owner: number; serial: number; start: number; dx: number; dy: number };
};
const tracks = new WeakMap<CourtCamera, Track>();

// Observe the actual painted pass, including its release offset. Never
// redirect a free ball toward a possible receiver.
export function rememberReturn(cam: CourtCamera, s: MatchState, point: ProjectedPoint) {
  let t = tracks.get(cam);
  if (s.ultimate || s.blocked || s.oop || (s.phase !== PlayPhase.Carry && s.phase !== PlayPhase.Pass)) {
    tracks.delete(cam);
    return;
  }
  const mode = cam.getCameraMode();
  if (!t || t.mode !== mode || s.live < t.time || s.live - t.time > .08) {
    t = { time: s.live, mode, cuts: new Map() };
    tracks.set(cam, t);
  }
  t.time = s.live;
  if (s.phase === PlayPhase.Pass) {
    t.flight = { passer: s.owner, x: point.x, y: point.y };
    t.seat = undefined;
    return;
  }
  t.flight = undefined;
  if (t.seat && (s.owner !== t.seat.owner || s.players[s.owner]?.actionId !== Act.CatchBall))
    t.seat = undefined;
  for (const p of s.players) {
    if (p.actionId === Act.Cut && p.actionPartner === s.owner && p.team === s.team)
      t.cuts.set(p.index, { hero: p.id, passer: s.owner, time: s.live });
    else if (p.actionId !== Act.CatchBall) t.cuts.delete(p.index);
  }
}

function returning(cam: CourtCamera, s: MatchState, p: PlayerState, a: Pose) {
  if (!a.illustrated || a.action !== 'catch' || p.actionId !== Act.CatchBall || p.team !== s.team ||
      s.ultimate || s.blocked || s.oop || p.down || p.stun || p.hold || p.lay || p.air || p.crossAge) return;
  const t = tracks.get(cam), r = t?.cuts.get(p.index);
  if (!t || !r || r.hero !== p.id || r.passer !== p.actionPartner || cam.getCameraMode() !== t.mode ||
      s.live < t.time || s.live - t.time > .08 || s.live - r.time > .5) return;
  return t;
}

// Open the palms on the last held drawings of the cut. The torso lean
// identifies the receiving shoulder even when the passer is behind the body.
export function offerReturn(cam: CourtCamera, s: MatchState, p: PlayerState, a: Pose) {
  if (a.density || s.phase !== PlayPhase.Pass || p.actionPartner !== s.owner || p.actionAge < .055 ||
      !returning(cam, s, p, a)) return;
  const weight = clamp((p.actionAge - .045) / .08), x = clamp(-34 * a.lean, -10, 13);
  for (const side of [-1, 1]) {
    const arm = side === 1 ? a.rear : a.front, wx = x + side * 9, wy = -52 - side * 1.4;
    arm[0] += weight * ((wx + side * 18) / 2 - arm[0]);
    arm[1] += weight * (-43 - arm[1]);
    arm[2] += weight * (wx - arm[2]);
    arm[3] += weight * (wy - arm[3]);
  }
}

export function catchReturn(cam: CourtCamera, s: MatchState, p: PlayerState, a: Pose, x: number, y: number): Point | undefined {
  if (s.phase !== PlayPhase.Carry || s.owner !== p.index) return;
  const t = returning(cam, s, p, a);
  if (!t || t.time === s.live) return;
  const f = t.flight;
  if (f && f.passer === p.actionPartner && !t.seat) {
    const incoming = (f.x - a.x) * a.dir / (a.scale * (1 + .6 * a.squish));
    const dx = incoming - x, dy = (f.y - a.y) / (a.scale * (1 - a.squish)) - y;
    const distance = Math.hypot(dx, dy);
    if (distance < 9 || distance > 65) return;
    // On a cross-body pass, keep the grip inside the shoulders so a quick
    // continuation doesn't require either arm to swing back across the body.
    const weight = Math.min(.7, 1 - 5 / distance);
    const across = incoming * x < 0 && Math.abs(dx) > 34;
    t.seat = { owner: p.index, serial: p.actionSerial, start: s.live,
      dx: dx * (across ? .33 : weight), dy: dy * weight };
  }
  const seat = t.seat;
  if (!seat || seat.serial !== p.actionSerial || seat.owner !== p.index || s.live - seat.start >= .1) return;
  const w = (1 - (s.live - seat.start) / .1) ** 2;
  return [x + seat.dx * w, y + seat.dy * w];
}
