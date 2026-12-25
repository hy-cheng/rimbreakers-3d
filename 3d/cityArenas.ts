import type { Object3D } from 'three';
import { loadIllustrations } from './arenaFans';
import type { CourtCamera } from '../court';
import type { MatchState } from '../../sim/types';
import { detailCage } from './cage';
import { parkBlocks } from './parkBlocks';
import { detailProjects } from './projects';
import { penthouseCity } from './penthouseCity';
import { detailPenthouse } from './penthouse';
import { detailCityFloor } from './cityFloor';
import { mountCourtside, type Artwork, type CityVenue, type Illustration } from './courtside';

export async function loadCityArt(id: CityVenue) {
  const names: Illustration[] = id === 'penthouse' ? ['uptown', 'lounge', 'east-river', 'park-west']
    : id === 'cage' ? ['brick-row','park-crowd','block-crowd','stoop-seats']
    : ['block-wall','park-crowd','block-crowd','stoop-seats','curbside'];
  return loadIllustrations(names);
}

function skyline(root: Object3D, id: CityVenue, art: Artwork) {
  if (id === 'penthouse') {
    penthouseCity(root,art);
    return;
  }

  if (id === 'cage') {
    parkBlocks(root, art.get('brick-row')!);
  }
}

export function mountCity(root: Object3D, id: CityVenue, art: Artwork) {
  detailCityFloor(root, id);
  skyline(root, id, art);
  let update: ((cam: CourtCamera, time: number) => void) | undefined;
  if (id === 'cage') detailCage(root);
  else if (id === 'projects') update = detailProjects(root,art.get('block-wall')!);
  else update = detailPenthouse(root);
  const updateBanks = mountCourtside(root, id, art);
  return (cam: CourtCamera, state?: MatchState) => {
    updateBanks(cam, state);
    update?.(cam, state?.live ?? 0);
  };
}
