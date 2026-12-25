import { EWebAction, PlayPhase, type PlayerState, type MatchState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { JointPose, Action } from './poseBlend';
import type { Point } from './body';

export type Denial = { at: number; owner: number; cam: CourtCamera; shuffle?: number; turn?: number; facing?: number };
const opening = new WeakSet<object>();

// A release can skip the shuffle drawing entirely. Carry only a confirmed
// off-ball denial into the same shot, never a loose ball or a new possession.
export function denialExit(m: { denial?: Denial; pose?: JointPose }, cam: CourtCamera,
  p: PlayerState, s: MatchState, move: Action, view: JointPose['view'], dir: number) {
  const prior = m.denial;
  const valid = cam.getCameraMode() === 'sideline' && p.team !== s.team &&
    !s.ultimate && !s.blocked && !p.stun && !p.down && !p.air && p.z <= .04;
  if (valid && s.phase === PlayPhase.Carry && p.actionId === EWebAction.DenyStance && move === 'guard') {
    m.denial = { at: s.live, owner: s.owner, cam };
    return false;
  }
  const shuffle = p.actionId === EWebAction.GuardShuffleL || p.actionId === EWebAction.GuardShuffleR ||
    p.actionId === EWebAction.GuardStance;
  if (!valid || !prior || cam !== prior.cam || s.owner !== prior.owner || s.phase !== PlayPhase.Shot ||
      s.live < prior.at || (!shuffle && p.actionId > EWebAction.Sprint) ||
      s.live - (prior.turn ?? prior.at) > .135 ||
      (prior.turn === undefined ? s.live - (prior.shuffle ?? prior.at) > .102 : prior.facing !== dir)) {
    m.denial = undefined;
    return false;
  }
  // At 15 Hz a single shuffle between denial and jog spans two ticks.
  if (shuffle && prior.turn === undefined) prior.shuffle ??= s.live;
  return prior.turn === undefined && move === 'run' && m.pose?.poseAction === 'guard' &&
    view === 'front' && m.pose.view === 'front' && m.pose.dir !== dir;
}

export function markDenialTurn(a: JointPose, stamp: Denial, flip: boolean, now: number) {
  if (flip) {
    stamp.turn = now;
    stamp.facing = a.dir;
  }
  if (stamp.turn !== undefined && a.view === 'front') opening.add(a);
}

export function denialKnee(a: Pick<JointPose, 'hip' | 'twist'>, side: number, knee: Point,
  ankle: Point, lateral: number, hero: string) {
  if (hero !== 'val_kovacs' || !opening.has(a) || Math.abs(lateral) <= .14) return;
  const x = side * 5.4 * a.twist, y = a.hip + 1;
  const dx = ankle[0] - x, dy = ankle[1] - y, span = Math.hypot(dx, dy);
  if (span < 20) return;
  const sign = Math.sign(lateral);
  const bend = sign * ((knee[0] - x) * dy - (knee[1] - y) * dx) / span;
  const correction = sign * Math.max(0, 1.3 - bend) * Math.min(1, (Math.abs(lateral) - .14) / .12);
  knee[0] += correction * dy / span;
  knee[1] -= correction * dx / span;
}
