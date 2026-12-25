import type { PlayerState } from '../sim/types';

export function shortName(p: PlayerState) {
  // Display names may include a nickname, e.g. Daniela "Dani" Reyes.
  return (p.name.match(/["“]([^"”]+)["”]/)?.[1] || p.name.split(' ')[0] || p.id.split('_')[0]).toUpperCase();
}
