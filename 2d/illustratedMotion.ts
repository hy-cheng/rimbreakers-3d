import type { CourtCamera } from '../court';
import type { PlayerState } from '../../sim/types';

// New illustrated kits share the defaults. Keep existing kits on their
// reviewed actions until the other transitions pass individual review.
const standard = { catchShot: true, postBounce: true, openRear: true };
const original = { catchShot: false, postBounce: false, openRear: false };
const approved = new Map<string, typeof standard>([
  ['dani_reyes', { ...original, catchShot: true }],
  ['amara_okafor', { ...original, postBounce: true, openRear: true }],
]);
for (const id of [
  'val_kovacs', 'camille_laurent', 'mina_takahashi', 'soraia_vance',
  'ji_yeon_park', 'freya_lindqvist', 'sina_taufa', 'ishani_menon',
  'luana_ferraz', 'tala_dizon', 'defne_aksoy', 'nadege_pierre_louis',
  'saran_batbayar', 'nour_el_sayed', 'kira', 'roxy',
]) approved.set(id, original);

export function illustratedMotion(id: string): Readonly<typeof standard> {
  return approved.get(id) ?? standard;
}

// Snapshots can replace PlayerState every tick. A lineup slot retains
// history only while the camera and occupant stay the same.
export function motionHistory<T>() {
  const cameras = new WeakMap<CourtCamera, { id: string; value?: T }[]>();
  return (cam: CourtCamera, p: Pick<PlayerState, 'index' | 'id'>) => {
    let slots = cameras.get(cam);
    if (!slots) cameras.set(cam, slots = []);
    const prior = slots[p.index];
    if (prior?.id === p.id) return prior;
    return slots[p.index] = { id: p.id, value: undefined };
  };
}
