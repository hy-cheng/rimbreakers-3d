import type { Point } from './body'
import type { JointPose, Action } from './poseBlend'

type GuardPose = Pick<JointPose, 'twist' | 'hip'> & { action?: Action }

// Only adjust the illustrated joint shared by thigh and shin. The projected
// shoe collar is the ankle, even when the sole is pitched around the toe.
export function guardKnee(a: GuardPose, side: number, knee: Point, ankle: Point, lateral: number, hero: string): void {
  if (hero !== 'mina_takahashi' || a.action !== 'guard' || side * lateral >= 0 || Math.abs(lateral) <= .28) return
  const hx = side * 22.5 * .225 * a.twist, hy = a.hip + 1
  const dx = ankle[0] - hx, dy = ankle[1] - hy
  const span = Math.hypot(dx, dy)
  if (span <= 20) return
  const sign = Math.sign(lateral)
  const kx = knee[0] - hx, ky = knee[1] - hy
  // The lifted foot tucks under the hip before planting. Keep that knee
  // closer to its original line until the shoe returns to court height.
  const lift = Math.min(1, Math.max(0, (-ankle[1] - 9) / 3.5))
  const bend = 3.4 - 2.4 * lift
  if (sign * (kx * dy - ky * dx) / span >= bend) return
  const t = Math.min(1, (Math.abs(lateral) - .28) / .53)
  const weight = t * t * (3 - 2 * t)
  const along = Math.max(.46, Math.min(.54, (kx * dx + ky * dy) / (span * span)))
  knee[0] += weight * (hx + dx * along + sign * bend * dy / span - knee[0])
  knee[1] += weight * (hy + dy * along - sign * bend * dx / span - knee[1])
}
