// Shared by both renderers before either roster has finished loading.
const params = new URLSearchParams(globalThis.location?.search);
export const usePaint = params.get('painted') !== '0' && params.get('animePass') !== '0';
