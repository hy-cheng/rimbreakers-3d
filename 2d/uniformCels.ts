import { flatFolder, loadFlatGaze } from './flatKit';
import { rgb, type Uniform } from './teamUniform';

// Each lossless sheet contains the finished artwork above its dye map. The
// packing step levels the collar, belt and cuffs in every view.
const parts = ['torso_front', 'torso_front_right', 'torso_front_left', 'torso_side',
  'torso_back_right', 'torso_back_left', 'torso_back'] as const;
type Part = typeof parts[number];
type Atlas = { width: number; height: number };
const atlases: Partial<Record<string, Atlas>> = {
  dani: { width: 176, height: 320 },
  val: { width: 176, height: 320 },
};
export type UniformCels = Record<Part, HTMLCanvasElement> & Partial<Record<string, HTMLCanvasElement>>;
type Tile = { image: HTMLCanvasElement | HTMLImageElement };
type Kit = Partial<Record<Part, Tile>> & { cels?: UniformCels };
const material = new WeakMap<HTMLCanvasElement, { paint: ImageData; dyes: Uint8Array }>();

function surface(w: number, h: number) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext('2d');
  if (!c) throw Error('Missing 2D context');
  return c;
}

// Start alongside the manifest. A missing, damaged or unreadable atlas
// leaves the normal manifest path intact, including its original dye.
export function loadUniformCels(folder: string) {
  const flat = flatFolder(folder);
  const spec = flat ? {width: 176, height: 320} : atlases[folder];
  if (!spec) return;
  return decode(folder, spec).then(async cels => {
    if (flat) await loadFlatGaze(folder);
    return cels;
  }).catch(() => undefined);
}

async function decode(folder: string, { width: w, height: h }: Atlas) {
  const image = new Image();
  image.src = new URL('sprites/uniformCels/' + folder + '.webp', document.baseURI).href;
  await image.decode();
  const width = parts.length * w;
  if (image.width !== width || image.height !== 2 * h) throw Error('Uniform atlas size');
  const source = surface(width, 2 * h);
  source.drawImage(image, 0, 0);
  const data = source.getImageData(0, 0, width, 2 * h).data;
  const cels = {} as UniformCels;
  for (let column = 0; column < parts.length; column++) {
    const c = surface(w, h);
    const paint = c.createImageData(w, h);
    const dyes = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      const offset = 4 * (width * y + column * w);
      paint.data.set(data.subarray(offset, offset + 4 * w), 4 * w * y);
      const row = 4 * width * h + offset;
      for (let x = 0; x < w; x++) dyes[y * w + x] = data[row + x * 4];
    }
    c.putImageData(paint, 0, 0);
    material.set(c.canvas, { paint, dyes });
    cels[parts[column]] = c.canvas;
  }
  return cels;
}

// Keep the local value range on the navy away strip. Dark cloth reflects
// a little skylight in its high folds, while bright cloth keeps warm shade.
function palette(colors: Uniform) {
  const table = new Uint8ClampedArray(256 * 3);
  [colors.primary, colors.secondary].forEach((color, layer) => {
    const base = rgb(color);
    const dark = Math.max(...base) < 104;
    for (let j = 0; j < 64; j++) {
      const exposure = (j - 32) / 32;
      for (let k = 0; k < 3; k++) {
        const n = base[k];
        const low = [12, 8, 23][k];
        const light = dark ? [142, 180, 226][k] : [255, 251, 242][k];
        table[3 * (layer * 64 + j) + k] = exposure < 0
          ? n + (n - low) * exposure : n + (light - n) * exposure;
      }
    }
  });
  // Eight subpixel coverages at four cloth values for the two kinds of
  // edge where the side panels meet the jersey.
  for (let i = 192; i < 256; i++) {
    const t = ((i & 7) + 1) / 9;
    const fabric = 5 + 10 * ((i >> 3) & 3);
    const trim = 96;
    for (let k = 0; k < 3; k++) table[i * 3 + k] =
      table[fabric * 3 + k] * (1 - t) + table[trim * 3 + k] * t;
  }
  return table;
}

// Called once on a miss in uniformKit's existing per-Uniform weak cache.
// The normal upper-arm dye and the animated head and limb tiles stay live.
export function dyeUniformCels(kit: Kit, colors: Uniform) {
  const cels = kit.cels;
  if (!cels) return;
  const table = palette(colors);
  const result = {} as UniformCels;
  for (const part of parts) {
    const { paint, dyes } = material.get(cels[part])!;
    const c = surface(paint.width, paint.height);
    const pixels = c.createImageData(paint.width, paint.height);
    const data = pixels.data;
    data.set(paint.data);
    for (let p = 0; p < dyes.length; p++) {
      const index = dyes[p] * 3;
      if (!index) continue; // skin, zipper teeth, buckles and undyed ink
      const i = 4 * p;
      data[i] = table[index];
      data[i + 1] = table[index + 1];
      data[i + 2] = table[index + 2];
    }
    c.putImageData(pixels, 0, 0);
    result[part] = c.canvas;
    const tile = kit[part];
    if (tile) kit[part] = { ...tile, image: c.canvas };
  }
  kit.cels = result;
}

// Pick up a new painted angle without advertising a different skeleton to
// torsoQuarter. In particular a.quarter also drives the elbow solver.
export function uniformView(kit: Kit,
    pose: { dir: number; view: string; quarter?: Part; faceQuarter?: Part; boardTurn?: string; profile: boolean }, tile: Tile) {
  if (!kit.cels) return;
  const angle = pose.faceQuarter;
  if (!pose.boardTurn && pose.quarter) return kit.cels[pose.quarter];
  if (!pose.boardTurn && !pose.profile && angle && !kit[angle]) {
    // The face can look across the body on a reach. Turn the opening
    // toward the shoulders so the far sleeve stays behind the print.
    const right = pose.dir > 0;
    if (pose.view === 'back') return kit.cels[right ? 'torso_back_right' : 'torso_back_left'];
    return kit.cels[right ? 'torso_front_right' : 'torso_front_left'];
  }
  return tile.image;
}
