export function ease(value: number) {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

export function smoothStep(start: number, end: number, value: number) {
  return ease((value - start) / (end - start));
}
