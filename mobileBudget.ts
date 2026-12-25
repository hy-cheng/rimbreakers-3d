// Resolve once so rotation and resizing cannot change quality mid-match.
function settings() {
  if (typeof window === 'undefined') return { mobile: false, low: false };
  const mobile = !!window.matchMedia?.('(any-pointer: coarse)').matches ||
    Math.min(window.innerWidth, window.innerHeight) <= 600;
  const key = 'rim.graphics';
  const requested = new URLSearchParams(window.location.search).get('graphics');
  let quality = requested;
  try {
    if (requested === 'auto') window.localStorage.removeItem(key);
    else if (requested === 'low' || requested === 'standard') window.localStorage.setItem(key, requested);
    else quality = window.localStorage.getItem(key);
  } catch { /* Private storage can be unavailable. Honor this load's selection. */ }
  return { mobile, low: quality === 'low' || (quality !== 'standard' && mobile) };
}

const profile = settings();

// Standard on phones still needs memory-safe uniforms and shadow maps.
export function mobileBudget() {
  return profile.mobile || profile.low;
}

export function gamePixelRatio(arena = false) {
  const cap = arena ? (profile.low ? 1 : 1.25) : (profile.low ? 1.25 : 2);
  return Math.min(cap, window.devicePixelRatio || 1);
}
