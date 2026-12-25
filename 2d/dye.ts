import { homeFabric } from './homeFabric';
import { awayFabric } from './awayFabric';
import { expansionFabric, expansionVariants } from './expansionFabric';
import { rgb, type Uniform } from './teamUniform';

const expansionFolders = new Set(Object.values(expansionVariants).map(spec => spec.folder));

// Codes reserve six bits for the fold's brightness and two for its fabric layer.
const masks = new WeakMap<HTMLImageElement, Uint8Array>();
const tables = new WeakMap<Uniform, Uint8ClampedArray>();
function palette(colors: Uniform) {
  const cached = tables.get(colors);
  if (cached) return cached;
  const table = new Uint8ClampedArray(256 * 3);
  [colors.primary, colors.secondary].forEach((hex, i) => {
    rgb(hex).forEach((base, channel) => {
      for (let j = 0; j < 64; j++) {
        const t = j / 32 - 1;
        table[(64 * (i+1) + j)*3 + channel] = t < 0 ? base * (1+t) : base + (255-base)*t;
      }
    });
  });
  tables.set(colors, table);
  return table;
}

// Bake at twice the largest displayed size. Keep alpha and unmasked artwork.
export function dye(image: HTMLImageElement, folder: string, part: string, colors: Uniform) {
  const canvas = document.createElement('canvas');
  const w = canvas.width = Math.min(256, image.width);
  const h = canvas.height = Math.round(image.height * w / image.width);
  const c = canvas.getContext('2d')!;
  c.drawImage(image, 0, 0, w, h);
  const pixels = c.getImageData(0, 0, w, h);
  const data = pixels.data;
  let mask = masks.get(image);
  if (!mask) {
    const classify = expansionFolders.has(folder) ? expansionFabric
      : ['val','mina','dani'].includes(folder) ? homeFabric : awayFabric;
    mask = new Uint8Array(w*h);
    for (let y=0, i=0; y<h; y++) for (let x=0; x<w; x++, i++) {
      const k = 4*i;
      if (!data[k+3]) continue;
      const value = part === 'torso_side' || part.startsWith('torso_front_') || part.startsWith('torso_back_')
        ? classify(folder, 'torso_front', .12 + .08*x/w, y/h, data[k], data[k+1], data[k+2])
        : classify(folder, part, x/w, y/h, data[k], data[k+1], data[k+2]);
      mask[i] = Math.floor(value*64);
    }
    masks.set(image, mask);
  }
  const lut = palette(colors);
  for (let i=0; i<mask.length; i++) {
    const j = mask[i]*3;
    if (!j) continue;
    const k = 4*i;
    data[k] = lut[j]; data[k+1] = lut[j+1]; data[k+2] = lut[j+2];
  }
  c.putImageData(pixels,0,0);
  return canvas;
}
