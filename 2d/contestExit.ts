import type { Point } from './body';
import { ease } from './dunks/playback';
import { clamp } from './ink';
import type { Action, JointPose } from './poseBlend';

interface Defender extends JointPose {
  action: Action;
}

// Only consecutive drawings carry the arc. A new move, view or possession
// breaks the chain without storing a timer on the player.
const exits = new WeakMap<Defender, { start: number; angle: number }>();

export function releaseContest<P extends Defender>(
  a: P, old: P, t: number, joint: (a: P, x: number, y: number) => Point,
) {
  if (a.view !== 'back' || old.view !== 'back' || a.dir !== old.dir ||
      (a.action !== 'run' && a.action !== 'idle')) return;

  // The regular blend can pull the raised wrist through the elbow.
  // Lower it around the outside of the shoulder before the running swing.
  const hand = a.front;
  const start = old.action === 'contest' && a.action === 'run' &&
    Math.hypot(hand[2] - hand[0], hand[3] - hand[1]) < 8;
  const [x, y] = joint(a, -8.6, -22);
  const arc = start
    ? { start: t, angle: clamp(Math.atan2(old.front[3] - y, x - old.front[2]), -.12, .48) }
    : exits.get(old);
  if (!arc || t < arc.start || t - arc.start > .215) return;

  const u = (t - arc.start) / .215;
  const progress = Math.min(1, u / .85);
  const angle = arc.angle + (1.42 - arc.angle) * progress;
  const radius = 22 + 3 * Math.sin(progress * Math.PI);
  const amount = 1 - ease((u - .58) / .42);
  hand[2] += (x - radius * Math.cos(angle) - hand[2]) * amount;
  hand[3] += (y + radius * Math.sin(angle) - hand[3]) * amount;
  const step = Math.hypot(hand[2] - old.front[2], hand[3] - old.front[3]);
  if (step > 11) {
    for (const i of [2, 3] as const) hand[i] = old.front[i] + 11 * (hand[i] - old.front[i]) / step;
  }

  // Pass through a straight projection as the elbow changes sides.
  const dx = hand[2] - x, dy = hand[3] - y, d = Math.max(1, Math.hypot(dx, dy));
  const bend = 5 - 12 * progress;
  hand[0] = .5 * (x + hand[2]) + dy * bend / d;
  hand[1] = .5 * (y + hand[3]) - dx * bend / d;
  const turn = hand[5] + amount * (-1.7 - progress - hand[5]) - old.front[5];
  hand[5] = old.front[5] + clamp(Math.atan2(Math.sin(turn), Math.cos(turn)), -.45, .45);
  exits.set(a, arc);
}
