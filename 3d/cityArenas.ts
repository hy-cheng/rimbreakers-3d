import type { Object3D } from 'three';
import { loadIllustrations, mountFans } from './arenaFans';
import { isPreviewCourt, type PreviewCourt } from './previewCourts';
import type { CourtCamera } from '../court';
import type { MatchState } from '../../sim/types';
import { detailCage } from './cage';
import { parkBlocks } from './parkBlocks';
import { detailProjects } from './projects';
import { penthouseCity } from './penthouseCity';
import { detailPenthouse } from './penthouse';
import { detailCityFloor } from './cityFloor';
import { mountCourtside, type Artwork, type CityVenue, type Illustration } from './courtside';

function coastal(id: 'undertow' | 'quartier' | 'blocs' | 'palmcove') {
  return async () => {
    const { buildCoast } = await import('./coast');
    return { buildVenue: (root: Object3D, art: Artwork) => buildCoast(root, art, id) };
  };
}

const builders = {
  financialdistrict: () => import('./financialDistrict'),
  firehouse: () => import('./firehouse'),
  mallatrium: () => import('./mallAtrium'),
  weightroom: () => import('./weightRoom'),
  musclebeach: () => import('./muscleBeach'),
  moonveilmanor: () => import('./moonveilManor'),
  cinemasquare: () => import('./cinemaSquare'),
  highschooltrack: () => import('./highSchoolTrack'),
  undertow: coastal('undertow'),
  quartier: coastal('quartier'),
  blocs: coastal('blocs'),
  palmcove: coastal('palmcove'),
  platform: () => import('./platform'),
  nightstore: () => import('./nightstore'),
  waterfront: () => import('./waterfront'),
  dockyard: () => import('./dockyard'),
};

export async function loadCityArt(id: CityVenue | PreviewCourt) {
  if (isPreviewCourt(id)) {
    const sheets: Illustration[] = ['park-crowd', 'block-crowd'];
    if (id === 'undertow' || id === 'quartier' || id === 'blocs' || id === 'palmcove') {
      sheets.push('coast-ridge', 'coast-bay', 'coast-walls');
      if (id !== 'undertow') sheets.push('lower-town');
      if (id === 'blocs') sheets.push('stoop-seats', 'curbside', 'blocs-pieces', 'blocs-tags');
      if (id === 'undertow') sheets.push('undertow-mural');
    }
    if (id === 'weightroom' || id === 'firehouse') sheets.push('brick-row');
    if (id === 'musclebeach') sheets.push('musclebeach-walk', 'musclebeach-locals', 'musclebeach-lifters', 'stoop-seats');
    if (id === 'moonveilmanor') sheets.push('moonveilmanor-backdrop');
    if (id === 'dockyard') sheets.push('dockyard-backdrop', 'dockyard-steel', 'dockyard-terminal');
    if (id === 'nightstore') sheets.push('nightstore-backdrop', 'nightstore-stock', 'nightstore-street', 'nightstore-block');
    if (id === 'waterfront') sheets.push('waterfront-backdrop', 'waterfront-terminal', 'waterfront-shops');
    if (id === 'platform') sheets.push('platform-backdrop', 'platform-express', 'platform-station',
      'platform-concourse', 'summer-park');
    const { buildVenue } = await builders[id]();
    return { art: await loadIllustrations(sheets), buildVenue };
  }
  const names: Illustration[] = id === 'penthouse' ? ['uptown', 'east-river', 'park-west', 'park-crowd', 'block-crowd']
    : id === 'cage' ? ['brick-row','park-crowd','block-crowd','stoop-seats']
    : ['block-wall','park-crowd','block-crowd','stoop-seats','curbside'];
  return { art: await loadIllustrations(names), buildVenue: undefined };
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

export function mountCity(root: Object3D, id: CityVenue | PreviewCourt, art: Artwork,
  build?: (root: Object3D, art: Artwork) => void | ((cam: CourtCamera) => void)) {
  detailCityFloor(root, id);
  if (isPreviewCourt(id)) {
    if (!build) throw new Error('Missing venue builder for ' + id);
    const view = build(root, art);
    const fans = mountFans(root, id, art);
    if (!view) return fans;
    return (cam: CourtCamera, state?: MatchState) => {
      fans(cam, state);
      view(cam);
    };
  }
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
