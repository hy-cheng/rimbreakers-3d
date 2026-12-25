import type { Leg, Point } from './body';
import type { Action } from './poseBlend';
import { footDirection } from './illustratedFootwear';

type Stance = {
  jabStance?: number;
  clip?: string;
  view: string;
  dir: number;
  twist: number;
  hip: number;
  action?: Action;
  left: Leg;
  right: Leg;
};

// Viewed along the stride, flexion shortens the thigh in projection. The
// sideways bow from a profile drawing would instead spread the shorts hems.
// Keep the existing depth, pelvis roll and shoe plant. Only pull outward
// knees in, so a crossing step can still travel under the opposite hip.
export function alignGroundKnee(a: Stance, side: number, hip: Point, knee: Point) {
  if (a.action === 'dunk' || a.action === 'block' ||
      a.action === 'rebound' || a.action === 'release') return;
  const leg = side > 0 ? a.right : a.left;
  // Profile strides can persist through a front/back sprite change. In
  // those frames both knees travel together, or the feet are crossing.
  const spread = Math.min(-a.left[0] + .36 * a.left[2], a.right[0] - .36 * a.right[2]);
  // While both shoes are set, let the loaded knee stay over its own foot
  // as the other leg opens for the next touch. Fade as the feet narrow or lift.
  const handling = a.action === 'dribble' || a.action === 'catch' || a.action === 'pass' ||
    a.action === 'cross' || (a.action === 'gather' && !a.clip?.startsWith('TT_'));
  const support = handling ? (a.jabStance ?? 1) * Math.min(6, .85 * Math.min(-a.left[2], a.right[2]) - 2,
    16 + Math.min(a.left[3], a.right[3]), 4 + .4 * Math.min(-a.left[0], a.right[0])) : 0;
  const cap = Math.max((spread - 3) * 1.2, support);
  if (cap <= 0) return;
  const load = Math.min(1, Math.max(0, (Math.max(a.left[3], a.right[3]) + 16) / 8));
  const outward = side * (knee[0] - hip[0]);
  const width = Math.max(0, side * (leg[2] - hip[0]));
  const limit = .5 + .36 * width;
  if (outward <= limit) return;
  const excess = Math.min(outward - limit, cap);
  // Both shoes pointing across the court indicate a lateral stride, even
  // when the chest is square. Leave room for its trailing heel and ankle.
  const lateral = Math.max(0, footDirection(a, -1) * footDirection(a, 1));
  knee[0] -= side * load * (1 - lateral) * .96 * excess * excess / (excess + .65);
}
