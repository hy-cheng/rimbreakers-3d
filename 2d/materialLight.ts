import { rgb } from './teamUniform';

type Art = HTMLImageElement | HTMLCanvasElement;
type Tile = { image: Art };
const parts = ['upper_arm', 'upper_arm_angle', 'upper_arm_angle_front',
  'forearm_hand', 'forearm_hand_short', 'forearm_hand_short_palm', 'thigh', 'calf_sneaker'] as const;
type Part = typeof parts[number];
type Kit = Partial<Record<Part, Tile>>;

// Swatches from Dani853, before arena bounce. Only the bare thigh registered
// here gets the warm knee. Keep the original kit and compression leg intact.
export const daniSkin: [string, string, string, string] = ['#ffba8a', '#ca7549', '#a25738', '#ffe6c2'];
const thighs = new WeakSet<Art>();
export function daniKnee(image: Art) {
  return thighs.has(image) ? daniSkin : undefined;
}

// Green separates all four inked values, including the darker diagonal art.
// Interpolate the narrow transitions between the painted planes.
function ramp(stops: number[]) {
  const [base, shade, deep, light] = daniSkin.map(rgb);
  const colors = [deep, shade, base, light];
  const table = new Uint8ClampedArray(256 * 3);
  for (let g = 0; g < 256; g++) {
    const j = g < stops[1] ? 0 : g < stops[2] ? 1 : 2;
    const t = Math.min(1, Math.max(0, (g - stops[j]) / (stops[j + 1] - stops[j])));
    for (let k = 0; k < 3; k++) table[3 * g + k] = colors[j][k] * (1 - t) + colors[j + 1][k] * t;
  }
  return table;
}

// The wrist tape curves around the arm. Exclude its entire print, including
// the pale antialiasing on the diamond, in each painting's own coordinates.
function wristband(part: Part, u: number, v: number) {
  if (part === 'forearm_hand') {
    const x = u * 197 - 120;
    return Math.abs(v * 526 - 312 + x * (.25 + .0038 * x)) < 20;
  }
  if (part === 'forearm_hand_short') {
    const x = u * 333 - 190;
    return Math.abs(v * 868 - 480 + x * (.25 + .0025 * x)) < 35;
  }
  const x = u * 334 - 160;
  return Math.abs(v * 865 - 479 - x * (.07 - .002 * x)) < 35;
}

// The underside runs from the hem to the medial knee. Let the turn catch
// one point of light, instead of several parallel strips down the thigh.
function thighPlane(x: number, y: number, value: number) {
  if (y < 216 || y > 564) return value;
  const u = (y - 420) / 180;
  const edge = y < 444 ? 131 + 37*u*u : y < 477 ? 112 + .95*(y - 444) : 143 + .18*(y - 477);
  if (x >= edge) return 172;
  return x > 55 && y > 320 && value > 239 ? 228 : value;
}

// Taper the shadow towards the sock. Keep the shin bright below the knee.
function shinPlane(x: number, y: number, value: number) {
  if (y < 235) return value;
  const edge = y < 433 ? 173 - .4*(y - 365) : 117 + .14*(y - 433);
  if (x > 103) return x > edge ? 172 : 228;
  const t = (y - 333) / 84;
  return x > 45 && x < 68 - 28*t*t ? 244 : value;
}

function paint(part: Part, pixels: ImageData, h: number, table: Uint8ClampedArray) {
  const { data, width: w } = pixels;
  const wrist = part.startsWith('forearm');
  const thigh = part === 'thigh', shin = part === 'calf_sneaker';
  for (let y = 0, i = 0; y < pixels.height; y++) {
    const v = (y + .5) / h;
    for (let x = 0; x < w; x++, i += 4) {
      const r = data[i], g = data[i + 1], b = data[i + 2];
      if (r < 48 || r - g < 6 || g - b > 24) continue;
      const u = (x + .5) / w;
      if (wrist && wristband(part, u, v)) continue;
      const hand = wrist && v > .55;
      // Tiny fingers retain less than a full texel of paint after filtering.
      // Recover the mixed skin pigment without deepening the ink.
      if (r < 186 || g < 100 || g - b < -5) {
        if (wrist && r > b && g - b >= -14) {
          const amount = Math.min(1, (r - 48) / 138);
          data[i] += (hand ? 28 : 12) * amount;
          data[i + 1] += (hand ? 6 : 1) * amount;
          data[i + 2] -= (hand ? 42 : 33) * amount;
        }
        continue;
      }
      const level = thigh ? thighPlane(277*u, 675*v, g) : shin ? shinPlane(219*u, 1063*v, g) : g;
      // The unlit side needs a little more orange to survive the cool edge
      // wash. Let the thumb pad and lit knuckles match the biceps.
      const shadow = Math.max(0, Math.min(1, (213 - g) / 43));
      const warmth = wrist ? (hand ? 1 : .55) * shadow : 0;
      data[i] = table[3 * level] + warmth * 23;
      data[i + 1] = table[3 * level + 1] + warmth * 7;
      data[i + 2] = table[3 * level + 2] - warmth * 8;
    }
  }
}

// The hand painter and elbow solver have absolute pixel sockets in the
// forearm atlas. Keep those coordinates on the three wrist drawings.
function handAtlas(image: HTMLImageElement, sample: HTMLCanvasElement) {
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const ink = canvas.getContext('2d')!;
  ink.imageSmoothingQuality = 'medium';
  ink.drawImage(sample, 0, 0, canvas.width, canvas.height);
  return canvas;
}

// Once at kit load. Dani's team dyes only touch the torso, so every
// uniform shares the same limb canvases and shoulder/elbow swatch caches.
export function lightDani(kit: Kit) {
  const straight = ramp([143, 172, 228, 244]);
  const angled = ramp([136, 164, 214, 239]);
  for (const part of parts) {
    const tile = kit[part];
    if (!tile || !(tile.image instanceof HTMLImageElement)) continue;
    const image = tile.image, canvas = document.createElement('canvas');
    if (!image.naturalWidth || !image.naturalHeight) continue;
    // Decode the painted planes at close-up density before sampling. Canvas
    // copies have no mip levels, so tiny ink lines would flicker at 1:1.
    const short = part.includes('short'), angle = part.includes('angle');
    const step = short ? 11 : angle ? 8 : 6;
    const w = canvas.width = Math.max(1, Math.round(image.naturalWidth / step));
    const h = canvas.height = Math.max(1, Math.round(w * image.naturalHeight / image.naturalWidth));
    const c = canvas.getContext('2d')!;
    c.imageSmoothingQuality = 'medium';
    c.drawImage(image, 0, 0, w, h);
    const rows = part === 'calf_sneaker' ? Math.floor(h * 631 / 1063) : h;
    if (!rows) continue;
    const pixels = c.getImageData(0, 0, w, rows);
    paint(part, pixels, h, short || angle ? angled : straight);
    c.putImageData(pixels, 0, 0);
    tile.image = part.startsWith('forearm') ? handAtlas(image, canvas) : canvas;
    if (part === 'thigh') thighs.add(canvas);
  }
}