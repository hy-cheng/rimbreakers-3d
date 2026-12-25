import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { Pose } from '../cartoonRig';
import type { Arm, Point } from './body';
import { ballPoint } from './ball';
import { lowRecoveryPoint } from './lowRecovery';

const tips = new WeakMap<CourtCamera, { actor: number; serial: number; at: number; side: number }>();

// Keep the same hand through a confirmed pass deflection. Only the temporary
// drawing follows the ball between pose ticks, never the cached swipe.
export function tipDeflect(
  cam: CourtCamera, s: MatchState, p: PlayerState, a: Pose,
  joint: (pose: Pose, x: number, y: number) => Point,
  balance: (arm: Arm, sx: number, sy: number, wx: number, wy: number, limit: number) => void,
): Pose | undefined {
  let tip = tips.get(cam);
  if (s.phase !== PlayPhase.Loose || p.index !== s.actor || s.message !== 'PASS TIP' ||
      p.actionId !== EWebAction.Swipe || p.actionAge >= .08 || p.stun || p.down ||
      s.ultimate || s.rimHit || s.blocked || s.hasRebound || p.team === s.team) {
    if (tip?.actor === p.index) tips.delete(cam);
    return;
  }

  const b = lowRecoveryPoint(cam, s, ballPoint(cam, s));
  const x = (b.x - a.x) * a.dir / (a.scale * (1 + .6 * a.squish));
  const y = (b.y - a.y) / (a.scale * (1 - a.squish));
  const radius = 11 * b.scale / a.scale;
  const distance = (arm: Arm) => Math.hypot(arm[2] - x, arm[3] - y);
  if (!tip || tip.actor !== p.index || tip.serial !== p.actionSerial || s.live < tip.at || s.live - tip.at > .1) {
    const front = distance(a.front), rear = distance(a.rear);
    const side = Math.min(front, rear) < radius * .94 ? 0 : front <= rear ? -1 : 1;
    tip = { actor: p.index, serial: p.actionSerial, at: s.live, side };
    tips.set(cam, tip);
  }
  if (!tip.side) return;
  const side = tip.side, key = side < 0 ? 'front' : 'rear';
  const src = a[key], d = Math.max(.01, distance(src)), [sx, sy] = joint(a, 8.6 * side, -22);
  const t = 1 - Math.min(1, (s.live - tip.at) / .0667);
  if (t <= 0 || d < radius * .82) return;
  const k = 1 - t * (1 - (d > 2.25 * radius ? 1.16 : .82) * radius / d);
  let wx = x + (src[2] - x) * k, wy = y + (src[3] - y) * k;
  const reach = Math.max(1, Math.hypot(wx - sx, wy - sy) / 34.5);
  wx = sx + (wx - sx) / reach;
  wy = sy + (wy - sy) / reach;
  const arm: Arm = [...src];
  arm[2] = wx;
  arm[3] = wy;
  const curl = t * Math.max(0, Math.min(1, 1 - Math.hypot(wx - sx, wy - sy) / 24));
  arm[0] += (sx + 11 * side - arm[0]) * curl;
  arm[1] += (sy + 12 - arm[1]) * curl;
  const fore = Math.hypot(arm[0] - wx, arm[1] - wy);
  if (fore < 10) {
    const len = Math.hypot(wx - x, wy - y) || 1;
    arm[0] += (wx + 10 * (wx - x) / len - arm[0]) * (1 - fore / 13);
    arm[1] += (wy + 10 * (wy - y) / len - arm[1]) * (1 - fore / 13);
  }
  balance(arm, sx, sy, wx, wy, 17.5);
  // In 2K a shoulder-high tip can fold the forearm inside the hand. Rebuild
  // two projected 13-unit segments on the recovery side of the wrist.
  if (cam.getCameraMode() === '2k' && Math.abs(y - sy) < radius && Math.hypot(arm[0] - wx, arm[1] - wy) < 8) {
    const dx = wx - sx, dy = wy - sy, span = Math.hypot(dx, dy) || 1;
    const bend = Math.sqrt(Math.max(0, 13 * 13 - span * span / 4));
    arm[0] = (sx + wx) / 2 + side * dy * bend / span;
    arm[1] = (sy + wy) / 2 - side * dx * bend / span;
  }
  return { ...a, [key]: arm, sprite: undefined, density: 0 };
}
