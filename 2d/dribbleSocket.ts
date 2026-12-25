import { EWebAction, WebActionFlags, type MatchState, type PlayerState } from '../../sim/types';
import type { Pose } from '../cartoonRig';

// The contact bit on BallProtect marks the body brace while an existing
// bounce continues. Other reactions share the ID without this flag.
export function shieldDribble(p: PlayerState) {
  return p.actionId === EWebAction.BallProtect && !!(p.actionFlags & WebActionFlags.ContactActive);
}

// Positive is the athlete's right in the court plane. Screen X cannot tell
// which hand is on the ball when both arms reach ahead of a running player.
export function lateralSocket(p: PlayerState, s: MatchState) {
  return (s.ballY - p.y) * p.faceX - (s.ballX - p.x) * p.faceY;
}

// The back drawing reverses the mapping between paint slots and real arms.
// Keep the continuous value through zero while both hands approach a bounce.
export function armLane(side: number, a: Pick<Pose, 'dir' | 'view'>) {
  return side * a.dir * (a.view === 'back' ? 1 : -1);
}

export function hasDribbleSocket(p: PlayerState, s: MatchState, a: Pose) {
  if (a.action !== 'dribble' || !a.dribbleSide || p.crossAge || a.wrapAge != null) return false;
  const side = armLane(a.dribbleSide, a);
  // The action tag can describe the preceding hand or stay unchanged when
  // a replay reflects the court. Check the actual socket in the body frame.
  const lane = lateralSocket(p, s);
  // At floor centre neither wrist is in contact. Preserve the existing
  // two-arm solve even when the ball is ahead of both hands in profile.
  return lane * side > .001 || !!a.transfer && Math.abs(lane) <= .001 && s.ballZ < .2;
}
