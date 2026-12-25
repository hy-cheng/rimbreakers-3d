import { rgb, type Uniform } from './teamUniform';
import type { UniformCels } from './uniformCels';
import { clamp } from './ink';

// The atlas stores paint and dye maps separately. The wrist and palm
// sockets retain their original pixel frame even on the small angled cels.
const chest = ['torso_front','torso_front_right','torso_front_left','torso_side',
  'torso_back_right','torso_back_left','torso_back'] as const;
const sleeves = ['upper_arm','upper_arm_alt'] as const;
const manifest = ['torso_front','torso_back','torso_side',...sleeves] as const;
type Tile = { image: HTMLImageElement | HTMLCanvasElement };
type Kit = Partial<Record<typeof manifest[number], Tile>> & { cels?: UniformCels };
type Cell = [name: string, width: number, height: number, dye: boolean, turnRow?: number];
const turns = ['front','rear'].flatMap(view=>[1,2,3,4,6,7,8,9].map(i=>view+i));
const cells: Cell[] = [
  ...chest.map<Cell>(p=>[p,176,320,true]),
  ...sleeves.map<Cell>(p=>[p,132,280,true]),
  ['forearm_hand',197,526,false], ['forearm_hand_alt',197,526,false],
  ['thigh',126,307,false], ['calf_sneaker',98,476,false],
  // Only rows 0..159 of a 210-pixel shirt are sampled. Two facings
  // share one column. The complete packed width stays below 4096 px.
  ...turns.flatMap<Cell>(key=>[[key+'R',120,160,true,0],[key+'L',120,160,true,320]]),
];
const width = cells.reduce((n,[,w,,,row]) => n + (row === 320 ? 0 : w), 0);
// The two leg panels share a 50/50 cut, whatever profile the skeleton
// currently presents. The last 64 rows span the belt to the bindings.
const shorts = Array.from({length:21},(_,i) => 'shorts' + (i - 10));
const panelWidth = 144, panelTop = 146;
const inks = new WeakMap<HTMLCanvasElement, { paint: ImageData; map: Uint8Array; offset: number }>();
let ready = false;
export const soraiaKitReady = () => ready;

// The new plates already include the arena-facing half shadow.
export const soraiaExposure = () => ready ? .22 : 1;

function surface(w:number,h:number) {
  const canvas = document.createElement('canvas');
  canvas.width=w; canvas.height=h;
  return canvas.getContext('2d')!;
}

function reflected(side: HTMLCanvasElement) {
  const c=surface(side.width,side.height);
  c.translate(side.width,0);
  c.scale(-1,1);
  c.drawImage(side,0,0);
  return c.canvas;
}

function fillReflections(cels: UniformCels) {
  cels.sideLeft=reflected(cels.torso_side);
  for (const key of shorts) {
    const image=cels[key];
    if (image) cels[key+'L']=reflected(image);
  }
}

// Complete the entire kit before exposing any piece. In particular, a
// missing atlas must leave the original leg, wrist and dye paths together.
export async function loadSoraiaKit(): Promise<UniformCels | undefined> {
  try {
    const image=new Image();
    image.src=new URL('sprites/uniformCels/soraia.webp',document.baseURI).href;
    await image.decode();
    if (image.width !== width || image.height !== 768) return;
    const result={} as UniformCels;
    const atlas=surface(width,image.height);
    atlas.drawImage(image,0,0);
    const buffer=atlas.getImageData(0,0,width,image.height).data;
    function unpack(name:string, x:number, y:number, w:number, h:number,
        height:number, mapY?:number, offset=0) {
      const c=surface(w,height);
      const paint=c.createImageData(w,h);
      const map=mapY==null ? undefined : new Uint8Array(w*h);
      for (let row=0;row<h;row++) {
        const src=((row+y)*width+x)*4;
        paint.data.set(buffer.subarray(src,src+w*4),row*w*4);
        if (map && mapY!=null) {
          const m=((row+mapY)*width+x)*4;
          for (let col=0;col<w;col++) map[row*w+col]=buffer[m+4*col];
        }
      }
      c.putImageData(paint,0,offset);
      if (map) inks.set(c.canvas,{paint,map,offset});
      result[name]=c.canvas;
    }
    let x=0;
    for (const [name,w,h,dye,top] of cells) {
      const dyeRow = top == null ? 320 : top + h;
      unpack(name, x, top ?? 0, w, h, top == null ? h : 210, dye ? dyeRow : undefined);
      // A turn column contains R, its dye map, L and its dye map.
      if (top !== 0) x += w;
    }
    shorts.forEach((name,i) => unpack(name, i*panelWidth, 640, panelWidth, 64, 210, 704, panelTop));
    fillReflections(result);
    ready=true;
    return result;
  } catch {
    return;
  }
}

// One pass per team palette, cached with the existing uniformKit. Blue
// compression, wristband, skin, neck, piping, and socks have no dye index.
export function dyeSoraiaKit(kit: Kit, colors: Uniform) {
  if (!kit.cels) return;
  const table=new Uint8ClampedArray(256*3);
  [colors.primary,colors.secondary,colors.primary,colors.primary].forEach((hex,channel)=>{
    const base=rgb(hex);
    const high=Math.max(...base)<105 ? [155,188,243] : [255,249,241];
    for (let i=0;i<64;i++) {
      const t=(i-32)/32;
      for (let k=0;k<3;k++) {
        const edge=t<0 ? [12,8,22][k] : high[k];
        table[3*(64*channel+i)+k]=base[k]+(edge-base[k])*Math.abs(t);
      }
    }
  });
  const copy={...kit.cels};
  for (const [key,image] of Object.entries(kit.cels)) {
    if (!image) continue;
    const src=inks.get(image);
    if (!src) continue;
    const c=surface(image.width,image.height);
    const pixels=c.createImageData(src.paint.width,src.paint.height);
    const out=pixels.data;
    out.set(src.paint.data);
    for (let i=0;i<src.map.length;i++) {
      const j=3*src.map[i];
      if (!j) continue;
      out[4*i]=table[j]; out[4*i+1]=table[j+1]; out[4*i+2]=table[j+2];
    }
    c.putImageData(pixels,0,src.offset);
    copy[key]=c.canvas;
  }
  for (const key of manifest) {
    const tile=kit[key];
    if (tile) kit[key]={...tile,image:copy[key]!};
  }
  fillReflections(copy);
  kit.cels=copy;
}

// The signed, unbanked hip angle comes from the rig. Sharing the shirt
// angle here would swing the shorts when she looks across her shoulder.
export function soraiaShorts(cels: UniformCels, a: { dir: number; hipYaw?: number }) {
  if (a.hipYaw == null) return;
  const frame=Math.round(10*clamp(a.hipYaw,-1,1));
  return cels['shorts'+frame+(a.dir<0 ? 'L' : '')];
}

// A raised knee seen from behind can project above its own hip. Fold
// the opening into the seat as that span collapses. This affects only
// the artwork on the lifted leg, never either projected joint.
export function soraiaHemFold(a: { dir: number; hipYaw?: number }, length: number) {
  if (!ready || a.hipYaw == null || a.hipYaw >= -.42 || length >= 12.2) return 0;
  const turn = clamp((-a.hipYaw - .42) / .32);
  const tuck = clamp((12.2 - length) / 7.2);
  return turn*turn*(3 - 2*turn) * tuck*tuck*(3 - 2*tuck);
}

// The hip remains in profile while the far shoulder opens towards camera.
// Five master angles and their intermediates share one collar and belt.
// This selects the paint independently of support leg and ball contacts.
type Chest = { lean: number; twist: number; shirtYaw?: number };
export function soraiaLoadTurn(a: Chest) {
  if (!ready) return 0;
  const amount=clamp(Math.max((a.lean-.06)/.325,(a.twist-.74)/.15));
  return amount*amount*(3-2*amount);
}

export function soraiaShoulderTurn(a: Chest) {
  if (!ready) return 0;
  return a.shirtYaw == null ? soraiaLoadTurn(a) : clamp(2*Math.abs(a.shirtYaw));
}

export function soraiaShirt(cels: UniformCels, a: Chest & { dir: number }) {
  const yaw = clamp(a.shirtYaw ?? .5*soraiaLoadTurn(a), -1, 1);
  const open = clamp(2*Math.abs(yaw));
  const index = Math.round(10*Math.abs(yaw));
  if (!index && a.shirtYaw == null) return;
  const profile = .55 + .17*a.twist, quarter = .62 + .38*a.twist;
  const broad = clamp(Math.abs(yaw)*2 - 1);
  const span = profile + (quarter-profile)*open + (a.twist-quarter)*broad;
  const right = a.dir > 0;
  let key: string;
  if (!index) key = right ? 'torso_side' : 'sideLeft';
  else if (index === 10) key = yaw < 0 ? 'torso_back' : 'torso_front';
  else if (index === 5) key = (yaw < 0 ? 'torso_back' : 'torso_front') + (right ? '_right' : '_left');
  else key = (yaw < 0 ? 'rear' : 'front') + index + (right ? 'R' : 'L');
  return { image: cels[key]!, width: 22.5*span };
}
