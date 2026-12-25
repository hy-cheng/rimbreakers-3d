import type { Ctx } from './ink';
import * as home from './triggerHifiHome';
import * as away from './triggerHifiAway';
import { expansionLooks } from './expansionLooks';
import { courtHeight } from '../../playerProfiles';

export type Mood = 'grin' | 'focus' | 'roar' | 'shock' | 'dizzy' | 'blink';
export interface Look {
  style: 'torch' | 'dj' | 'comet' | 'crown' | 'sunburst' | 'bolt';
  number: string;
  height: number;
  build: number;
  skin: string;
  shade: string;
  hair: string;
  low: string;
  shine: string;
  trim: string;
  team?: number;
}

const designs: Record<string, Look> = { ...home.HOME_TRIGGER_DESIGNS, ...away.AWAY_TRIGGER_DESIGNS, ...expansionLooks };
// Reserve illustrations can share a number with a real player.
export const heroNumbers = new Map(Object.entries(designs).map(([id, design]) => [id, Number(design.number)]));
const reserves: Look[] = [
  {
    ...designs.val_kovacs, team: 0, number: '7', skin: '#C4794B', shade: '#86373C',
    hair: '#5AEAC5', low: '#135563', shine: '#CAFF38', trim: '#CBFF51',
  },
  {
    ...designs.mina_takahashi, team: 1, number: '3', skin: '#8E492F', shade: '#4A2138',
    hair: '#FFCA25', low: '#CF3B36', shine: '#FFF78F', trim: '#FF5B9F',
  },
];

// Scale the whole rig so feet, hands and ball sockets stay aligned in both cameras.
// Use actual team assignment for all pieces of the kit, even on a swapped roster.
const rosters = [0, 1].map(team => Object.fromEntries(
  Object.entries(designs).map(([id, design]) => [id, {
    ...design, team, height: courtHeight(id) ?? design.height,
    ...(id === 'val_kovacs' ? { build: 0.93, skin: '#FFD8BD', shade: '#C57B70', hair: '#E43846' } : {}),
  }]),
));
export function look(id: string, team: number): Look {
  const side = team ? 1 : 0;
  return rosters[side][id] ?? reserves[side];
}

// Match the skin shadow in the kit renderer without recoloring signature hair,
// team-independent accessories or individual highlights.
const skinShadows = {
  torch: '#B06147', dj: '#C18162', sunburst: '#A45437',
  comet: '#A25846', crown: '#652E29', bolt: '#7E3E2E',
};
const courtLooks = new WeakMap<Look, Look>();
// Expansion heroes share vector hairstyles but have their own skin shadows.
for (const roster of rosters) {
  for (const id of Object.keys(expansionLooks)) courtLooks.set(roster[id], roster[id]);
}
export function courtLook(d: Look) {
  let tinted = courtLooks.get(d);
  if (!tinted) {
    tinted = { ...d, shade: d.style === 'torch' && d.number === '10' ? d.shade : skinShadows[d.style] };
    courtLooks.set(d, tinted);
  }
  return tinted;
}

function artist(d: Look) {
  return d.style === 'torch' || d.style === 'dj' || d.style === 'sunburst' ? home : away;
}

// Each athlete's front, side and rear drawings own their complete silhouette.
// Size the skull to the rig and let curls, ties and ponytails move beyond it.
function courtHead(c: Ctx, d: Look, m: Mood, whip: number, rear: boolean, front: boolean, profile = false) {
  const look = courtLook(d);
  const art = artist(d);
  c.save();
  c.translate(0, 1);
  if (d.style === 'torch' && d.number === '10') c.scale(0.302, 0.334);
  else c.scale(0.285, 0.315);
  if (rear) art.backHead(c, look, whip);
  else if (profile && art === home) home.head(c, look, m, whip, false, false, true);
  else art.head(c, look, m, whip, false, front);
  c.restore();
}

export function backHead(c: Ctx, d: Look, whip: number) {
  courtHead(c, d, 'focus', whip, true, false);
}

export function head(c: Ctx, d: Look, m: Mood, whip = 0, portrait = false, front = false, profile = false) {
  if (portrait) return artist(d).portrait(c, d, m, front);
  courtHead(c, d, m, whip, false, front, profile);
}
