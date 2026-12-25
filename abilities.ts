import { PlayPhase, type MatchState } from '../sim/types';

export const hasOrbitalThree = (id?: string) => id === 'camille_laurent';
export const hasDoubleHelix = (id?: string) => id === 'luana_ferraz' || id === 'ari' || id === 'dante';

export function driveTell(s: MatchState) {
  if (s.phase !== PlayPhase.Tell) return;
  const id = s.players[s.owner]?.id;
  if (id === 'kira' || id === 'roxy') return id;
}

// Share the fake and drive clock between the body and ball socket.
export function gatherBeats(s: MatchState) {
  const u = Math.min(1, Math.max(0, (s.playElapsed ?? 0) / (s.playDuration || 1)));
  const smooth = (v: number) => v * v * (3 - 2 * v);
  const fake = driveTell(s) === 'kira';
  const drive = smooth(fake ? Math.max(0, (u - .56) / .44) : u);
  return { lift: fake ? smooth(Math.min(1, u / .42)) * (1 - drive) : 0, drive };
}

export function orbitalShot(s: MatchState) {
  return s.phase === PlayPhase.Shot && s.ultimate && hasOrbitalThree(s.players[s.owner]?.id);
}
