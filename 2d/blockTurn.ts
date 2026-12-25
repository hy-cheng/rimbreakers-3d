import { EWebAction, WebActionFlags, type MatchState, type PlayerState } from '../../sim/types';
import type { Arm, Leg, Point } from './body';
import type { RecoveryPlant } from './guardRecovery';
import { clamp } from './ink';
import { blendArm, type Action, type JointPose } from './poseBlend';

interface LaunchPose extends JointPose {
  action: Action;
  serial: number;
  recovery?: RecoveryPlant;
  profile: boolean;
  square: boolean;
}

// At the plant the local front/rear labels swap. Reflect the previous
// drawing into the new basis so each sleeve and shoe stays on its side.
export function rebaseBlock(a: JointPose): JointPose {
  const arm = (v: Arm): Arm => [-v[0], v[1], -v[2], v[3], v[4], -v[5]];
  const leg = (v: Leg): Leg => [-v[0], v[1], -v[2], v[3], -v[4]];
  return { ...a, dir: -a.dir, lean: -a.lean, tilt: -a.tilt,
    front: arm(a.rear), rear: arm(a.front), left: leg(a.right), right: leg(a.left) };
}

const turnedPlant = new WeakSet<JointPose>();

export function plantBlockTurn(a: JointPose, from: JointPose) {
  turnedPlant.add(a);
  // A landing between ordinary pose ticks gets a shorter first step.
  const limit = from.tick === a.tick ? 17 : 22;
  for (const side of ['front', 'rear'] as const) {
    const old = from[side], arm = a[side];
    const d = Math.hypot(arm[2] - old[2], arm[3] - old[3]);
    if (d > limit) blendArm(old, arm, limit / d);
  }
}

// A skipped rear-view run drawing can take the player from a wide brace
// straight into a split stride. Use that first profile drawing as push-off.
export function blockFirstStride<P extends LaunchPose>(
  a: P, old: P, joint: (a: P, x: number, y: number) => Point,
) {
  if (!turnedPlant.has(old) || old.action !== 'idle' || old.view !== 'back' ||
      a.view !== 'side' || old.dir !== a.dir || old.left[2] >= 0 || old.right[2] <= 0 ||
      a.left[2] <= a.right[2]) return;
  for (const side of ['rear', 'front'] as const) blendArm(old[side], a[side], .54);
  a.twist = .5 * (a.twist + old.twist);
  a.lean = .55 * a.lean + .45 * old.lean;
  a.hip -= 2;

  // Bring the lead knee through while the other shoe pushes off.
  a.left[2] = 4;
  a.left[3] = -12;
  a.left[0] = .5 * (a.left[2] - 5.4 * a.twist) + 1.6;
  a.left[1] = .5 * (a.hip + 1 + a.left[3]);
  for (let i = 0; i < 2; i++) a.right[i] = old.right[i] + .58 * (a.right[i] - old.right[i]);
  a.right[0] = Math.min(8, a.right[0]);
  a.right[1] -= 1;
  a.right[2] = -2;
  a.right[3] = -5;

  // Open the elbows through the turn without collapsing either forearm.
  const offset = old.front[3] > old.rear[3] ? -4 : -1.5;
  for (const sign of [-1, 1]) {
    const arm = sign < 0 ? a.front : a.rear;
    const [x, y] = joint(a, 8.6 * sign, -22);
    const dx = arm[2] - x, dy = arm[3] - y, d = Math.hypot(dx, dy);
    if (d < .1) continue;
    const reach = clamp(d, 23, 34);
    arm[2] = x + reach * dx / d;
    arm[3] = y + reach * dy / d;
    arm[0] = .5 * (x + arm[2]) + offset * dy / d;
    arm[1] = .5 * (y + arm[3]) - offset * dx / d;
  }
}

const launchFromGuard = new WeakMap<LaunchPose, LaunchPose>();

// The regular pose blend stops on a view change. Let a recovering guard
// stagger the feet before swapping a rear drawing for a profile block.
export function blockTurn<P extends LaunchPose>(
  a: P, prior: P | undefined, p: PlayerState, s: MatchState,
  joint: (a: P, x: number, y: number) => Point,
  balanceJoint: (limb: Arm | Leg, sx: number, sy: number, wx: number, wy: number, limit: number) => void,
) {
  if (!prior || p.actionId !== EWebAction.Block || p.actionAge >= .1 ||
      (p.actionFlags & WebActionFlags.ContactActive) || s.blocked || s.ultimate ||
      a.view !== 'side' || a.dir !== prior.dir) return;
  const from = prior.action === 'guard' && prior.view === 'back' && prior.recovery?.phase === 1
    ? prior : prior.serial === p.actionSerial ? launchFromGuard.get(prior) : undefined;
  if (!from?.recovery || s.live < from.recovery.stamp || s.live - from.recovery.stamp > .14) return;
  launchFromGuard.set(a, from);
  const u = clamp(.1 + 9.3 * p.actionAge);
  for (const key of ['hip', 'lean', 'tilt', 'twist'] as const) a[key] = from[key] + u * (a[key] - from[key]);
  for (const sign of [-1, 1]) {
    const hand = sign < 0 ? 'front' : 'rear', foot = sign < 0 ? 'left' : 'right';
    const arm = a[hand], leg = a[foot];
    // Profile blocks strike with the rear arm. Lead the rising hand ahead of the turn.
    blendArm(from[hand], arm, sign > 0 ? clamp(.22 + p.actionAge * 15.6) : u);
    const [sx, sy] = joint(a, 8.6 * sign, -22);
    balanceJoint(arm, sx, sy, arm[2], arm[3], 18);
    for (let i = 0; i < 5; i++) leg[i] = from[foot][i] + u * (leg[i] - from[foot][i]);
    balanceJoint(leg, 5.4 * sign * a.twist, a.hip + 1, leg[2], leg[3], 22);
  }
  if (u < .4) {
    a.view = from.view;
    a.profile = from.profile;
    a.square = from.square;
  }
}
