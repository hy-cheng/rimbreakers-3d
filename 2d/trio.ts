// Per-tab exhibition. No saved roster, controls or uniform preferences change.
const preview = new URLSearchParams(globalThis.location?.search);
export const trioGame = preview.get('anime') === 'trio';
// Keep the old exhibition comparison and the normal roster independent.
export const animePass = trioGame ? preview.get('animePass') === '1' : preview.get('animePass') !== '0';
export const arenaShadows = trioGame || animePass;
const originalPair = preview.get('original') === 'pair';
export const animeHero = (id: string) => trioGame
  ? id === 'freya_lindqvist' || (!originalPair && (id === 'val_kovacs' || id === 'luana_ferraz'))
  : animePass;
