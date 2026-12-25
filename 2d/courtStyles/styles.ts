import type { Point } from '../body';
import type { Look } from '../cast';
import { teamColor } from '../ink';
import type { Uniform } from '../teamUniform';

export type Plant = {
  knee: Point; ankle: Point; pitch: number; yaw: number; span: number;
  pad: Point; toe: Point; heel: Point;
};
export interface Pad {
  x: number; floor: number; lift: number; width: number;
  plant?: Plant;
}
export interface Kit {
  id: string; number: string; kind: string; ink: string; line: number;
  skin: string; shade: string; light: string; jersey: string; trim: string;
  stripe: string; fold: string; sock: string; shoe: string; heft: number; key: number;
  hair: string; low: string; shine: string; head: number;
}

// The columns follow the six sketches in each lineup. Assign by slot so
// the same character can wear every treatment without changing the replay.
export const sets = [
  ['cut', 'round', 'flat', 'ink', 'brush', 'swing'],
  ['pixel', 'print', 'rubber', 'noir', 'sticker', 'strip'],
];
export const names: Record<string, string> = {
  cut: 'Sharp', round: 'Saturday', flat: 'Flat', ink: 'Sports ink', brush: 'Courtside', swing: 'Swing',
  pixel: 'Arcade', print: 'Print', rubber: 'Rubber hose', noir: 'Halftone', sticker: 'Sticker', strip: 'Sunday',
};
const finishes: Record<string, [string, number, number, number]> = {
  cut: ['#141321', .95, 1.04, .98], round: ['#372041', 1.18, 1.16, 1.18],
  flat: ['#352737', 0, 1.09, 1.11], ink: ['#100e16', 1.05, 1.04, 1.04],
  brush: ['#311d28', .58, 1.08, .94], swing: ['#171327', .82, .96, 1.15],
  pixel: ['#251828', 1.3, 1.11, 1.09], print: ['#673634', .24, .91, 1.01],
  rubber: ['#16131a', 1.19, 1.01, 1.24], noir: ['#100e19', 1.22, 1.04, .99],
  sticker: ['#21161e', 1.45, 1.21, 1.17], strip: ['#191726', .76, .97, 1.04],
};
const palette: Record<string, string[]> = {
  '10': ['#ffbd8d','#ca6f55','#df4023','#8d1c21','#ff9860','#b42d23'],
  '8': ['#ffbd83','#df8053','#ffebca','#d4a58c','#fff8ee','#26785b'],
  '7': ['#c97a44','#874024','#86381e','#52202a','#df702e','#184b41'],
  '11': ['#ffbc81','#d67854','#d9c6eb','#8e75ad','#f7edff','#714793'],
  '21': ['#b26535','#75371f','#63311e','#311c21','#b36a39','#184338'],
  '24': ['#ffc077','#db7745','#3059b8','#142459','#669bf2','#2c4091'],
};

export function blend(a: string, b: string, f: number) {
  const x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16);
  let out = '#';
  for (const shift of [16,8,0]) {
    out += Math.round((x >> shift & 255)*(1-f) + (y >> shift & 255)*f).toString(16).padStart(2, '0');
  }
  return out;
}

export function clothes(id: string, d: Look, kind: string, key: number, colors?: Uniform): Kit {
  const [ink, line, heft, head] = finishes[kind];
  const [skin, shade, hair, low, shine, shoe] = palette[d.number] ?? [d.skin,d.shade,d.hair,d.low,d.shine,d.trim];
  const jersey = colors?.primary ?? teamColor(d.team ?? 0);
  const trim = colors?.secondary ?? (kind === 'rubber' ? '#37222d' : '#172341');
  const stripe = ['rubber','print','strip','sticker'].includes(kind) ? '#fff1d7' : '#fff9f5';
  return { id, kind, number: d.number, ink, line, heft: heft*(.7+.3*d.build), head, key,
    skin, shade, light: blend(skin, stripe, .56), hair, low, shine, shoe, sock: stripe,
    jersey, trim, stripe, fold: blend(jersey, ink, kind === 'noir' ? .54 : .29) };
}
