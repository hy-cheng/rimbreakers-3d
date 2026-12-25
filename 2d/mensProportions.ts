const neckLift: Record<string, number> = {
  kai: 1.8, malik: 2, dante: 2.2, rio: 2, bo: 2.6,
  kenzo: 2, ari: 2.1, teo: 2.6, zane: 1.9,
};

export function bodyScale(id: string) {
  return neckLift[id] ? 1.06 : 1;
}

// Move up the painted neck along the spine, before the independent head tilt.
// Scale around the socket independently of the larger body in every view.
export function seatHead(c: CanvasRenderingContext2D, id: string, lean: number) {
  const lift = neckLift[id];
  if (!lift) return;
  c.translate(Math.sin(lean) * lift, -Math.cos(lean) * lift);
  const headScale = .88 / bodyScale(id);
  c.scale(headScale, headScale);
}
