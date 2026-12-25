import type { CourtCamera } from '../court';

export type Context = CanvasRenderingContext2D;
export type Vertex = [number, number, number?];
export const ink = '#0a1024';
export const teams = ['#ff8948', '#50bbff'];
export const tau = 2 * Math.PI;

export function stroke(c: Context, color: string, width: number) {
  c.lineWidth = width;
  c.strokeStyle = color;
  c.stroke();
}

export function path(c: Context, cam: CourtCamera, points: Vertex[], closed = true) {
  c.beginPath();
  for (let i = 0; i < points.length; i++) {
    const v = points[i];
    const p = cam.project(v[0], v[1], v[2]);
    if (i) c.lineTo(p.x, p.y);
    else c.moveTo(p.x, p.y);
  }
  if (closed) c.closePath();
}

export function face(c: Context, cam: CourtCamera, points: Vertex[],
  fill: string | CanvasGradient | CanvasPattern, edge?: string, width = 1) {
  path(c, cam, points);
  c.fillStyle = fill;
  c.fill();
  if (edge) stroke(c, edge, width);
}

// Repeating screen-tone dots stay round regardless of the underlying plane.
const tones = new WeakMap<Context, CanvasPattern>();
export function halftone(c: Context) {
  let pattern = tones.get(c);
  if (!pattern) {
    const tile = c.canvas.ownerDocument?.createElement('canvas') ?? new OffscreenCanvas(8, 8);
    tile.width = tile.height = 8;
    const t = tile.getContext('2d')!;
    t.fillStyle = '#10122e';
    for (const p of [2, 6]) {
      t.beginPath();
      t.arc(p, p, 1.25, 0, tau);
      t.fill();
    }
    pattern = c.createPattern(tile, 'repeat')!;
    tones.set(c, pattern);
  }
  return pattern;
}
