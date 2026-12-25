import type { CourtCamera } from '../court';
import { EWebAction, PlayPhase, WebActionFlags, type MatchState, type PlayerState } from '../../sim/types';
import { ballPoint } from './ball';
import { elbow } from './dunks/mechanics.mjs';
import type { Pose, ContactLayers } from '../cartoonRig';
import type { Arm } from './body';

const layers = new WeakMap<Pose, { pose: Pose; contact: ContactLayers }>();
type Challenge = {
  time: number;
  owner: number;
  serial: number;
  side: -1 | 1;
  dir: number;
  air: number;
  angles?: number[];
};

const observed = new WeakMap<CourtCamera, Map<number, Challenge>>();

// The paired block can reverse actionSide while the defender is still in
// the air. Keep the original reaching hand only for that confirmed swat.
export function lateralSeat(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose | undefined) {
  let map = observed.get(cam);
  function clear() {
    map?.delete(p.index);
    return undefined;
  }
  if (!a || cam.getCameraMode() !== 'sideline' || p.actionId !== EWebAction.Block ||
      a.view !== 'front' || s.ultimate || s.dunkPoster || p.actionFlags & WebActionFlags.Poster ||
      !(p.actionFlags & WebActionFlags.ContactActive) || !p.air) return clear();

  if (!map) observed.set(cam, map = new Map());
  if (s.phase === PlayPhase.Dunk && !s.blocked && p.actionSide) {
    map.set(p.index, {
      time: s.live, owner: s.owner, serial: p.actionSerial,
      side: p.actionSide, dir: a.dir, air: p.air,
    });
    return;
  }
  const prior = map.get(p.index);
  if (!prior || s.phase !== PlayPhase.Loose || !s.blocked || prior.owner !== s.owner ||
      prior.dir !== a.dir || p.air < prior.air || s.live < prior.time || s.live - prior.time > .09) return clear();

  const sin = Math.sin(a.lean), cos = Math.cos(a.lean);
  if (!prior.angles) {
    if (p.actionAge > .001 || p.actionSide !== -prior.side || p.actionSerial === prior.serial) return clear();
    const b = ballPoint(cam, s);
    const x = (b.x - a.x) * a.dir / (a.scale * (1 + .6 * a.squish));
    const y = (b.y - a.y) / (a.scale * (1 - a.squish));
    const sign = prior.side, hand = sign > 0 ? a.rear : a.front;
    // Only handle a missed lateral seat. Leave the ordinary wrist solver alone.
    if (Math.hypot(hand[2] - x, hand[3] - y) <= 36 || sign * x < 12) return clear();
    const radius = 11 * b.scale / a.scale;
    const sx = 22 * sin + sign * 8.6 * a.twist * cos;
    const sy = a.hip - 22 * cos + sign * 8.6 * a.twist * sin;
    const wy = y - .85 * radius;
    const d = Math.hypot(x - sx, wy - sy);
    if (d < 23 || d > 34) return clear();
    const [ex, ey] = elbow([sx, sy], x, wy, -sign);
    prior.angles = [Math.atan2(ex - sx, sy - ey), Math.atan2(x - ex, ey - wy)];
    prior.serial = p.actionSerial;
  }
  if (prior.serial !== p.actionSerial || p.actionSide !== -prior.side || p.actionAge >= .207) return clear();
  prior.time = s.live;

  // Hold through hit-stop, then peel away as the ball deflects. Compose on
  // copies so a held body drawing and its next landing blend remain intact.
  const t = Math.max(0, Math.min(1, p.actionAge / .215));
  const w = t * t * (3 - 2 * t);
  const front: Arm = [...a.front], rear: Arm = [...a.rear];
  for (const side of [-1, 1]) {
    const sx = 22 * sin + side * 8.6 * a.twist * cos;
    const sy = a.hip - 22 * cos + side * 8.6 * a.twist * sin;
    const hand = side < 0 ? front : rear;
    const striking = side === prior.side;
    const from = striking ? prior.angles[0] : .24 * side;
    const to = striking ? prior.angles[1] : .14 * side;
    const u = from + (side * (striking ? 1.90 : 1.49) - from) * w;
    const v = to + (side * (striking ? 1.35 : 2.19) - to) * w;
    hand[0] = sx + 17 * Math.sin(u);
    hand[1] = sy - 17 * Math.cos(u);
    hand[2] = hand[0] + 17 * Math.sin(v);
    hand[3] = hand[1] - 17 * Math.cos(v);
    hand[5] = v;
  }
  // Reuse the torso and head for the duration of this held drawing.
  let layer = layers.get(a);
  if (!layer) {
    layer = { pose: { ...a, density: 0, sprite: undefined, uniform: undefined }, contact: {} };
    layers.set(a, layer);
  }
  const { pose } = layer;
  const density = pose.dir === a.dir ? pose.density : 0;
  Object.assign(pose, a, { front, rear, outletArms: true, density, sprite: pose.sprite, uniform: pose.uniform });
  return layer;
}

