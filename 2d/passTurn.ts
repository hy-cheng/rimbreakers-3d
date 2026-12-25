import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { Arm, Leg } from './body';
import type { RecoveryPlant } from './guardRecovery';
import type { Action, JointPose } from './poseBlend';

type TurnPose = JointPose & { recovery?: RecoveryPlant; passPivot?: number; action: Action };

function step(limb: Arm | Leg, old: Arm | Leg, flip: boolean, x: number, y: number, distance: number) {
  const ox = old[2] * (flip ? -1 : 1), oy = old[3];
  const dx = x - ox, dy = y - oy;
  const f = Math.min(1, distance / Math.max(.01, Math.hypot(dx, dy)));
  limb[2] = ox + f * dx;
  limb[3] = oy + f * dy;
}

function bend(limb: Arm | Leg, sx: number, sy: number, length: number, limit: number, pole: number) {
  const dx = limb[2] - sx, dy = limb[3] - sy, d = Math.max(.01, Math.hypot(dx, dy));
  const height = Math.sqrt(Math.max(0, length * length - d * d * .25));
  const fold = pole * Math.min(limit, Math.max(1.8, height)) / d;
  limb[0] = sx + .5 * dx + dy * fold;
  limb[1] = sy + .5 * dy - dx * fold;
}

// The pass leaves while the defender is still regaining their feet. A single
// walk frame can mirror the rig before idle. Keep the brace on its screen side.
export function passTurn<T extends TurnPose>(a: T, previous: T, p: PlayerState, s: MatchState,
    t: number, joint: (pose: T, x: number, y: number) => [number, number]) {
  const prior = previous.recovery;
  if (!prior || s.phase !== PlayPhase.Pass || s.ultimate || s.oop || s.sky || p.team === s.team ||
      p.air || p.down || p.stun || p.z > .04 || t < prior.stamp || t - prior.stamp >= .12 ||
      (p.actionId !== EWebAction.Walk && p.actionId !== EWebAction.Idle)) return;
  const passer = s.players[s.owner];
  if (!passer || (passer.actionId !== EWebAction.PassChest && passer.actionId !== EWebAction.PassBounce)) return;
  const initial = previous.passPivot === undefined;
  if (initial ? previous.action !== 'guard' || !a.recovery :
      previous.passPivot !== passer.actionSerial || t - prior.end >= .24) return;

  a.passPivot = passer.actionSerial;
  const recovery = a.recovery ?? prior, dt = t - prior.stamp, flip = a.dir !== previous.dir;
  a.hip = Math.max(a.hip, previous.hip - 100 * dt);
  for (const side of [-1, 1]) {
    const oldSide = flip ? -side : side;
    const hand = side < 0 ? a.front : a.rear, oldHand = oldSide < 0 ? previous.front : previous.rear;
    step(hand, oldHand, flip, side * 18, a.hip + 5, 206 * dt);
    const [sx, sy] = joint(a, side * 8.6, -22);
    bend(hand, sx, sy, 16, 3.3, side * (initial ? 0 : Math.min(1, dt * 22)));

    const foot = side < 0 ? a.left : a.right, oldFoot = oldSide < 0 ? previous.left : previous.right;
    const lead = side * a.dir === recovery.lead;
    const width = lead ? 13 : initial ? Math.abs(oldFoot[2]) : 14;
    step(foot, oldFoot, flip, side * width, lead && t - recovery.end < .14 ? -9 : -5, 104 * dt);
    bend(foot, side * 5.4 * a.twist, a.hip + 1, 19, 10, side);
    foot[4] = 0;
  }
}
