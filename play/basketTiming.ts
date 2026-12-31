import type { MatchState, PlayPhase } from '../../sim/types';
import { gameBallRadius } from './height.ts';

// Shared with the standalone crowd and score tests, which load no runtime enums.
const shot: PlayPhase.Shot = 4, dunk: PlayPhase.Dunk = 5;
export const firstIron = 2 / 60;

export function rattleSpan(s: MatchState) {
  if (s.phase !== shot || !s.made || s.perfect || s.blocked || s.stop || s.rimHit ||
      s.playDuration == null || s.playElapsed == null || s.playDuration - s.playElapsed > .18) return 0;
  return s.playDuration > .8 ? .17 : .14;
}

// Height relative to the rim once the second contact has ended. Keep the
// visual curve and the score, net and crowd cues on the same clock.
export function dropHeight(fall: number) {
  return .14 - fall * (.82 + 5 * fall);
}

export function rattleBlend(age: number) {
  const u = Math.max(0, Math.min(1, (age - .25) / .29));
  return u*u*(3-2*u);
}

// Called on the last pre-score snapshot only after a credited basket.
// Wait for the top of the ball to clear the iron, including both bounces.
// Clean scores descend immediately. No reaction is predicted at release.
export function basketDelayTicks(before: MatchState) {
  const span = rattleSpan(before);
  if (!span) return before.phase === dunk ? 3 : before.phase === shot ? 4 : 0;
  // The inbound falls at 2 m/s and the broadcast exit is faster. Use
  // the slower drop through the blend, including the enlarged game ball.
  for (let tick = 1; ; tick++) {
    const age = tick / 60;
    const rattle = dropHeight(Math.max(0, age + firstIron - span));
    const inbound = -age * (2 + 4.905 * age);
    if (rattle + (inbound - rattle) * rattleBlend(age) < -gameBallRadius) return tick;
  }
}
