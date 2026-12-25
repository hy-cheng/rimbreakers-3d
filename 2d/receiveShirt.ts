type Paint = HTMLImageElement | HTMLCanvasElement;
type Part = { image: Paint };
type Cloth = {
  torso_front: Part; torso_back: Part; torso_side?: Part;
  cels?: unknown; torso_front_right?: Part; torso_back_right?: Part;
};
type Turn = {
  dir: number; twist: number; view: string; profile: boolean;
  receiveLook?: { across: number; depth: number; weight: number };
};

const width = 144, height = 256, rows = Math.ceil(height * .77);
// Zips, hoodies and jacket lapels do not share the open tank cut.
const jackets = new Set(['kenzo','teo','bo','rio']);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
function ramp(lo: number, hi: number, x: number) {
  const t = Math.min(1, Math.max(0, (x-lo)/(hi-lo)));
  return t*t*(3-2*t);
}

function surface() {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext('2d')!;
}

type Panel = { ink: Uint32Array; left: Int16Array; right: Int16Array };
const panels = new WeakMap<Paint, Panel>();
const turns = new WeakMap<Cloth, Map<number, HTMLCanvasElement>>();

// Register the actual dyed flank and bib between their painted contours.
// Read only the source tile, once per colour. The live figure is never read.
function panel(image: Paint) {
  const saved = panels.get(image);
  if (saved) return saved;
  const c = surface();
  c.drawImage(image, 0, 0, width, height);
  const ink = c.getImageData(0, 0, width, rows).data;
  const left = new Int16Array(rows), right = new Int16Array(rows);
  for (let y=0; y<rows; ++y) {
    const offset = width*y*4+3;
    let l=0, r=width-1;
    while (l < width && ink[offset+4*l] < 112) ++l;
    while (r > l && ink[offset+4*r] < 112) --r;
    left[y] = l;
    right[y] = r;
  }
  const result = { ink: new Uint32Array(ink.buffer, ink.byteOffset, width*rows), left, right };
  panels.set(image, result);
  return result;
}

// Work from the visible armhole round to the far edge of the panel.
// Each texel belongs to one surface.
function roll(flank: Panel, bib: Panel, back: boolean, right: boolean, open: number) {
  const c = surface();
  const pixels = c.createImageData(width, rows);
  const target = new Uint32Array(pixels.data.buffer, pixels.data.byteOffset, width*rows);
  const printRight = right !== back;
  // The straight profile is drawn from the top of the shorts. The broad
  // view is drawn from the bottom of the belt. Put the same waist seam on
  // both sides of the body before opening the visible flank.
  const sweep = 1 - (1 - open) ** 1.55;
  const nape = 1 - ramp(.06, .44, open);
  const reveal = ramp(.06, .48, open);
  for (let y=0; y<rows; ++y) {
    const v = y / height, base = width*y;
    const belt = .066 * ramp(.43, .635, v);
    const sy = Math.round(height*(v-open*belt));
    const by = Math.min(rows-1, Math.round(height*(v+(1-open)*belt)));
    const sl = flank.left[sy], sr = flank.right[sy], bl = bib.left[by], br = bib.right[by];
    if (sr<=sl || br<=bl) continue;
    const low = right ? sl : width-1-sr, high = right ? sr : width-1-sl;
    const l = Math.round(mix(low,bl,open)), r = Math.round(mix(high,br,open));
    const collar = ramp(.13,.23,v);
    const seam = mix(nape,1-sweep,collar);
    const perimeter = ramp(.18,.48,open);
    const trim = .17 * (1-ramp(.54,1,open));
    const far = mix(.42,1,reveal);
    for (let x=l; x<=r; ++x) {
      const u = (printRight ? x-l : r-x)/(r-l);
      // Retain one connected side insert. Never put the whole chest
      // graphic from each of the two views side by side.
      if (u<seam && v>.14) {
        const q = u/seam;
        const at = mix(q,.20+.405*q,perimeter);
        const sx = mix(sl,sr,back ? 1-at : at);
        target[base+x] = flank.ink[sy*width+Math.round(sx)];
      } else {
        const f = v<=.14 ? u : (u-seam)/(1-seam);
        const at = mix(f,mix(trim,far,f),ramp(.13,.21,v));
        const bx = mix(bl,br,printRight ? at : 1-at);
        target[base+x] = bib.ink[by*width+Math.round(bx)];
      }
    }
  }
  c.putImageData(pixels,0,0);
  return c.canvas;
}

// meetPass supplies a signed camera projection. Fade its angle to the
// ordinary drawing on exit, even if the real turn ends at a diagonal.
// Existing custom kits and authored quarter views keep their own art.
export function receiveShirt(kit: Cloth, a: Turn, id: string, size: number, profileTile?: Paint) {
  const look = a.receiveLook;
  if (!look || !look.weight || !kit.torso_side || kit.cels ||
      kit.torso_front_right || kit.torso_back_right || jackets.has(id) || id === 'soraia_vance') return;
  const profile = a.view === 'side' && a.profile;
  const yaw = Math.atan2(look.depth, Math.abs(look.across));
  const depth = Math.sin(yaw);
  const angle = mix(profile ? 0 : a.view === 'back' ? -1 : 1, depth, look.weight);
  const right = (look.across || a.dir) > 0, back = angle < 0;
  const index = Math.round(16*Math.abs(angle));
  if (index === 16 && !profile && back === (a.view === 'back') ||
      index<3 && profile && right === (a.dir > 0)) return;
  const bib = (back ? kit.torso_back : kit.torso_front).image;
  const key = (right ? 1 : -1)*(1+index+(back ? 17 : 0));
  let cache = turns.get(kit);
  if (!cache) turns.set(kit, cache = new Map());
  let image: Paint | undefined = cache.get(key);
  if (index===16) image=bib;
  if (!image) {
    image = roll(panel(profileTile ?? kit.torso_side.image),panel(bib),back,right,index/16);
    cache.set(key,image);
  }
  const projected = mix(.657+.205*depth*depth,a.twist,ramp(.72,.985,Math.abs(depth)));
  const width = size*mix(profile ? .55+.17*a.twist : a.twist,projected,look.weight);
  return { image, width };
}
