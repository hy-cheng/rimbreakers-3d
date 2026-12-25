import type { PlayerState } from '../../sim/types';
import type { JointPose } from './poseBlend';

// A defender turns the shoulders before the trailing heel clears the pick.
// Keep the supporting shoe under the drive and separate the next two steps.
export function screenStride(a: JointPose, previous: JointPose, p: PlayerState,
  old: { x: number; y: number } | undefined, screen: (x: number, y: number) => number,
  speed: number, size: number) {
  if (a.view !== 'back' || a.poseAction !== 'guard' || speed <= 1.6) return;
  const across = screen(p.vx, p.vy);
  if (Math.abs(across) <= speed * .72) return;
  const lead = Math.sign(across);
  const support = lead > 0 ? a.right : a.left;
  const last = lead > 0 ? previous.right : previous.left;
  if (old && support[3] > -5.8 && last[3] > -5.8) {
    const target = last[2] - screen(p.x - old.x, p.y - old.y) * 42 / size;
    const shift = Math.max(-12, Math.min(12, target - support[2]));
    support[0] += shift * .48;
    support[2] += shift;
  }
  for (const side of [-1, 1]) {
    const leg = side > 0 ? a.right : a.left;
    const width = side === lead ? 9 : 4.5;
    const delta = side * Math.max(width, side * leg[2]) - leg[2];
    // Release the toe when a fast chase needs another step.
    if (side === lead && Math.abs(delta) > 3 && speed > 3.2) leg[3] = Math.min(leg[3], -7);
    leg[2] += delta;
    leg[0] += .74 * delta;
    const x = side * 5.4 * a.twist, y = a.hip + 1;
    const thigh = Math.hypot(leg[0] - x, leg[1] - y);
    if (thigh > 22) {
      leg[0] = x + 22 * (leg[0] - x) / thigh;
      leg[1] = y + 22 * (leg[1] - y) / thigh;
    }
  }
}
