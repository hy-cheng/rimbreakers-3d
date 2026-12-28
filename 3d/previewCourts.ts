// Available to Circuit by ID and to Quickplay previews. Live rotation stays in venues.mjs.
export const tourCourts = {
  financialdistrict: 'Financial District',
  firehouse: 'Firehouse',
  mallatrium: 'Mall Atrium',
  weightroom: 'Weight Room',
  musclebeach: 'Muscle Beach',
  moonveilmanor: 'Moonveil Manor',
  cinemasquare: 'Cinema Square',
  highschooltrack: 'High School Track',
};

export const previewCourts = {
  ...tourCourts,
  undertow: 'Undertow',
  quartier: 'Le Quartier',
  blocs: 'Les Blocs',
  palmcove: 'Palm Cove',
  platform: 'Platform',
  nightstore: 'Night Store',
  dockyard: 'Dockyard',
  waterfront: 'Waterfront',
};

export type PreviewCourt = keyof typeof previewCourts;

export function isPreviewCourt(id: string): id is PreviewCourt {
  return Object.hasOwn(previewCourts, id);
}
