import { rgb, teamUniform, broadcastColor } from './teamUniform';

export type Ctx = CanvasRenderingContext2D;
export const ink = '#090D16',
  clockPanel = '#242D43',
  liveCard = '#091322CC',
  standaloneCard = '#0B1221EB',
  meterTrack = '#44506B',
  paper = '#FFFDF0',
  gold = '#FDD102',
  coral = '#FF5868',
  red = '#FF3945',
  lime = '#D8FF3E';
export const teamColor = (team: number) => broadcastColor(team) ?? (team ? '#57B7FF' : '#FF914D');
// Court fabric keeps the same team hues as the HUD but leaves room for
// lit shoulders and darker, folded panels on the shorts.
const orange = {
  jersey: '#F48742', fold: '#BC5029', light: '#FFAD61',
  shorts: '#E47134', deep: '#863124', stripe: '#283047',
};
const blue = {
  jersey: '#4086C7', fold: '#26528B', light: '#68ACDC',
  shorts: '#3069A8', deep: '#162B50', stripe: '#15253F',
};
export const fabric = (team: number) => team ? blue : orange;
// Cache both cel palettes independently of the original equipment colors.
export type UniformFabric = typeof orange;
const uniforms: UniformFabric[] = [];
export function uniformFabric(team: number) {
  const colors = teamUniform(team);
  if (!colors) return;
  const { primary, secondary } = colors;
  const cached = uniforms[team];
  if (cached && cached.jersey === primary && cached.stripe === secondary)
    return cached;
  const channels = rgb(primary);
  const tone = (strength: number, light = 0) =>
    'rgb(' + channels.map(n => Math.round(n * strength + light)).join(',') + ')';
  return uniforms[team] = {
    jersey: primary, fold: tone(.72), deep: tone(.49), light: tone(.7, 76),
    shorts: tone(.92), stripe: secondary,
  };
}

export const warmRim = '#FFE2AC', coolRim = '#B6D5F4', piping = '#FFF1D9';
// Let the surface color show through the sunset key and sky bounce.
export const courtLight = {
  key: '#FFCA8499', bounce: '#98B7E566', occlusion: '#25142D61',
  seam: '#141124A6', thread: '#FBE9CDCE',
};
export const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(x, b));

// Only authored, static SVG contours go in this cache.
const paths = new Map<string, Path2D>();
const screens = new WeakMap<Ctx, CanvasPattern>();
let tile: HTMLCanvasElement | undefined;

export function dots(c: Ctx) {
  let fill = screens.get(c);
  if (!fill) {
    // Share the source across the rotating sprite canvases. Draw at 2x so
    // the dots keep a clean edge when a pose is supersampled or rotated.
    if (!tile) {
      tile = document.createElement('canvas');
      tile.width = tile.height = 12;
      const t = tile.getContext('2d')!;
      t.fillStyle = 'rgba(9,13,22,.42)';
      t.beginPath();
      t.arc(3, 3, 2.2, 0, Math.PI * 2);
      t.moveTo(11.2, 9);
      t.arc(9, 9, 2.2, 0, Math.PI * 2);
      t.fill();
    }
    fill = c.createPattern(tile, 'repeat')!;
    fill.setTransform(new DOMMatrix().scaleSelf(0.5));
    screens.set(c, fill);
  }
  return fill;
}

export function contour(d: string) {
  let path = paths.get(d);
  if (!path) {
    path = new Path2D(d);
    paths.set(d, path);
  }
  return path;
}

// Reuse the wedge itself as the halftone mask, avoiding a canvas clip stack.
export function celShadow(c: Ctx, d: string, color: string) {
  const path = contour(d);
  c.fillStyle = color;
  c.fill(path);
  c.fillStyle = dots(c);
  c.fill(path);
}

export function shape(c: Ctx, d: string, color: string | CanvasPattern, width = 0, stroke = ink) {
  const path = contour(d);
  if (color) {
    c.fillStyle = color;
    c.fill(path);
  }
  if (width) {
    c.lineWidth = width;
    c.strokeStyle = stroke;
    c.stroke(path);
  }
}

export function oval(c: Ctx, x: number, y: number, rx: number, ry: number, color: string, width = 0, angle = 0) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
  if (color) {
    c.fillStyle = color;
    c.fill();
  }
  if (width) {
    c.strokeStyle = ink;
    c.lineWidth = width;
    c.stroke();
  }
}

export function star(c: Ctx, x: number, y: number, r: number, angle = 0, color = gold) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(r / 10, r / 10);
  shape(c, 'M0 -11L3 -3L11 -3L5 2L7 10L0 6L-7 10L-5 2L-11 -3L-3 -3Z', color, 2.4);
  shape(c, 'M0 -7L1 0L-7 -2L-2 -2Z', paper);
  c.restore();
}

export const feedbackLifetime = 1.68;
export const feedbackAlpha = (age: number) => clamp((feedbackLifetime - age) / .16);

export function feedbackText(c: Ctx, label: string, color: string) {
  c.font = '26px Bangers, Impact, sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.strokeStyle = ink;
  c.lineWidth = 6;
  c.strokeText(label, 0, 1, 120);
  c.fillStyle = color;
  c.fillText(label, 0, 1, 120);
}

export function caption(c: Ctx, text: string, color: string, pop: number) {
  c.rotate(-0.105);
  c.scale(pop, pop);
  shape(c, 'M-77 -11L-50 -13L-57 -22L26 -14L74 -21L60 1L79 13L42 12L51 21L-68 13L-56 6Z', color, 3);
  c.font = '27px Bangers, Impact, sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.strokeStyle = ink;
  c.lineWidth = 5;
  c.strokeText(text, 0, 1, 111);
  c.fillStyle = paper;
  c.fillText(text, 0, 0, 111);
}
