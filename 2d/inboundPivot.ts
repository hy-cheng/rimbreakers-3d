import { PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { Pose } from '../cartoonRig';
import type { Leg } from './body';
import { viewMotion } from './ball';
import { ease } from './easing';
import { footDirection, pivotShoes } from './illustratedFootwear';
import { clamp } from './ink';

interface Pivot {
  start: number;
  side: -1 | 1;
  x: number;
  y: number;
  swingX: number;
  release?: number;
}
interface Approach {
  time: number;
  speed: number;
  across: number;
  pivot?: Pivot;
}
const pivots = new WeakMap<CourtCamera, Map<number, Approach>>();
const collar = 3.35;

// A defender braking on the way back can turn through the rear view while
// one heel still bears weight. Keep that heel on the court as the pose mirrors.
export function inboundPivot(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose,
    sole: (a: Pose, l: Leg) => {x: number; lift: number}, stepFloor: WeakMap<Leg, number>): Pose | undefined {
  let players = pivots.get(cam);
  let last = players?.get(p.index);
  const sx = a.scale * (1 + .6 * a.squish);
  if (cam.getCameraMode() !== 'sideline' || !a.illustrated || !(sx > 0) ||
      p.team === s.team || p.index === s.owner || p.z || p.air || p.down || p.stun ||
      s.ultimate || s.stop || s.oop || s.blocked ||
      (s.phase !== PlayPhase.Inbound && s.phase !== PlayPhase.Carry && s.phase !== PlayPhase.Pass) ||
      (a.action !== 'run' && a.action !== 'idle' && a.action !== 'guard' &&
       !(last?.pivot && a.action === 'swipe'))) {
    players?.delete(p.index);
    return;
  }
  if (last && (s.live < last.time || s.live - last.time > .1)) {
    players?.delete(p.index);
    last = undefined;
  }
  let pivot = last?.pivot;
  if (pivot && s.live - pivot.start >= .733) pivot = undefined;
  if (!pivot && s.phase !== PlayPhase.Inbound) {
    players?.delete(p.index);
    return;
  }
  const dt = last ? s.live - last.time : 0;
  const face = viewMotion(cam, p.faceX, p.faceY);
  const v = viewMotion(cam, p.vx, p.vy);
  const speed = Math.hypot(v.across, v.depth);
  const braking = last && dt > 0 && speed < last.speed && last.across * v.across > 0 &&
    (face.across - last.across) * v.across < 0;
  if (!players) pivots.set(cam, players = new Map());
  const track: Approach = {time:s.live, speed, across:face.across, pivot};
  players.set(p.index, track);
  if (!pivot) {
    // A player accelerating out of the inbound also passes through a
    // rear view. Only the return turn brakes and looks against travel.
    if (!braking || a.action !== 'run' || a.view !== 'back' ||
        face.depth >= -.52 || Math.abs(face.across) >= .86) return;
    if (speed <= 2 || Math.abs(v.across) <= .75 * speed ||
        face.across * v.across + face.depth * v.depth >= .985 * speed) return;
    const left = sole(a, a.left), right = sole(a, a.right);
    const side = left.lift < right.lift ? -1 : 1;
    const loaded = side === 1 ? right : left, free = side === 1 ? left : right;
    // On a long stride the leading heel can be just above the surface
    // when the facing changes. Start guiding it before the leg mirrors.
    if (loaded.lift >= 2.4 || free.lift <= 3) return;
    const m = cam.lens.matrixWorld.elements;
    const pixels = cam.project(p.x + m[0], p.y + m[2], 0).x - cam.project(p.x, p.y, 0).x;
    if (pixels <= 0) return;
    const offset = (loaded.x - collar * footDirection(a, side)) * a.dir * sx / pixels;
    track.pivot = pivot = { start: s.live, side, x: p.x + offset * m[0], y: p.y + offset * m[2],
      swingX: a.x + free.x * a.dir * sx };
  }

  const age = s.live - pivot.start;
  const pose: Pose = { ...a, density: 0 };
  // Carry the facing through the stop and the first guard lift, then hand
  // the shoes back to the stride tracker once the old plant has released.
  const yaw = ease((age + 1 / 60) / .05) * ease((.733 - age) / .1);
  pivotShoes(pose, Math.atan2(face.across, face.depth), yaw, cam, p.index, speed);
  // The supporting shoe can still be flat long after the facing has
  // changed. Unwind the plant on the first lift, never on the mirror.
  const support = pivot.side === 1 ? a.right : a.left;
  if (pivot.release === undefined && ((age > .06 && sole(a, support).lift > .8) || age > .48)) pivot.release = s.live;
  const hold = pivot.release === undefined ? 1 : 1 - ease((s.live - pivot.release) / .10);
  if (!hold) return pose;
  const heel = cam.project(pivot.x, pivot.y, 0).x;
  const profile = ease((Math.abs(face.across) - .04) / .83);
  for (const side of [-1, 1] as const) {
    const weight = side === pivot.side ? hold : ease((.233 - age) / .067);
    if (!weight) continue;
    const key = side === 1 ? 'right' : 'left';
    const source = a[key], leg: Leg = [...source];
    pose[key] = leg;
    const floor = stepFloor.get(source);
    if (floor !== undefined) stepFloor.set(leg, floor);
    const raw = a.x + sole(a, source).x * a.dir * sx;
    let target: number;
    if (side === pivot.side) {
      target = heel + collar * footDirection(pose, side) * a.dir * sx;
    } else {
      // Keep the free shoe moving through the mirror on its own trajectory.
      const step = 396 * dt * sx;
      target = clamp(raw, pivot.swingX - step, pivot.swingX + step);
      pivot.swingX = raw + (target - raw) * weight;
    }
    const shift = (target - raw) * weight * a.dir / sx;
    leg[2] += shift;
    // In the rear view the knee flexes in depth. Restore the original
    // profile bend as the torso comes around to face the ball.
    const hipY = a.hip + 1;
    const u = clamp((leg[1] - hipY) / Math.max(1, leg[3] - hipY));
    // Through the rear crossing the local axis reverses. Project the
    // hip offset continuously so the free knee cannot switch sides first.
    const hipX = side * 5.4 * a.twist * clamp(face.across * a.dir / .65, -1, 1);
    const depth = (1 - profile) * weight * ease((age + 1 / 60) / .05);
    const knee = leg[0] + shift * u;
    leg[0] = knee + ((hipX + leg[2]) / 2 - knee) * depth;
    leg[1] += ((hipY + leg[3]) / 2 - leg[1]) * depth;
  }
  return pose;
}
