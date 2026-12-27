// Quickplay and explicit QA selections only. Live rotation and campaign scheduling use venues.mjs.
export const previewCourts = {
  platform: 'Platform',
  nightstore: 'Night Store',
  dockyard: 'Dockyard',
  waterfront: 'Waterfront',
};

export type PreviewCourt = keyof typeof previewCourts;

export function isPreviewCourt(id: string): id is PreviewCourt {
  return Object.hasOwn(previewCourts, id);
}
