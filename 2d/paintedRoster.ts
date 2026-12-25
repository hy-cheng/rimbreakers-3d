import type { Pose } from '../cartoonRig';
import { flatGaze } from './flatKit';
import { usePaint } from './paintSettings';
export { usePaint } from './paintSettings';
import { scanHead } from './courtGaze';
import { headFit } from './expansionFabric';
import { seatHead } from './mensProportions';
import type { Painter, Painting, PaintTile, PaintLayer } from './paintedTypes';
import { paintedGuards } from './paintedGuards';
import { paintedPower } from './paintedPower';
import { paintedValIsh } from './paintedValIsh';
import { paintedNadege } from './paintedNadege';
import { paintedFinalFour } from './paintedFinalFour';
import { paintedWings } from './paintedWings';
import { paintReturnProfile } from './turnThrough';
import { loadSoraiaCels, soraiaCels } from './soraiaCels';

// The ear or tie separates the fixed portrait from the free lengths.
// Coordinates are normalized to each directional crop.
const hairEdges: Record<string, [front: number, profile: number, rear: number, travel: number]> = {
  malik: [.46, .61, .28, 3.8], kenzo: [.34, .72, .75, 2.1],
  dante: [.42, .61, .73, 1.8], teo: [.38, .61, .76, 1.55],
};

function paintEnds(c: CanvasRenderingContext2D, a: Pose, tile: PaintTile, key: string) {
  const motion = a.curls, style = hairEdges[a.illustrated!];
  const { image, rigWidth: w, rigHeight: h } = tile;
  const x = -tile.pivotX * w, y = -tile.pivotY * h;
  if (!style || !motion) {
    c.drawImage(image, x, y, w, h);
    return;
  }
  const [front, profile, rear, travel] = style;
  const back = key === 'back', left = key !== 'left_smirk' && !back;
  const edge = back ? rear : key === 'front_smirk' ? front : left ? 1 - profile : profile;
  const { stride, energy, rise, curl } = motion;
  const swing = back
    ? energy * Math.sin(stride - 1.3) * .7 + curl.x * .052
    : -energy * Math.cos(2 * stride - 2.3) - rise.x * .14;
  const offset = travel * Math.max(-1.2, Math.min(1.2, swing));
  if (Math.abs(offset) < .035) {
    c.drawImage(image, x, y, w, h);
    return;
  }
  const extent = back ? image.height : image.width;
  const length = back ? h : w;
  // Draw the fixed region once. Adjacent shears meet at the same point.
  const draw = (from: number, to: number, first: number, last: number) => {
    const slope = (last - first) / ((to - from) * length);
    const start = from > 0 ? from - .55 / extent : 0;
    const origin = first - slope * (from - start) * length;
    c.save();
    if (back) {
      c.transform(1, 0, slope, 1, x + origin, y + start * h);
      c.drawImage(image, 0, start * extent, image.width, (to - start) * extent, 0, 0, w, (to - start) * h);
    } else {
      c.transform(1, slope, 0, 1, x + start * w, y + origin);
      c.drawImage(image, start * extent, 0, (to - start) * extent, image.height, 0, 0, (to - start) * w, h);
    }
    c.restore();
  };
  if (left) draw(edge, 1, 0, 0);
  else draw(0, edge, 0, 0);
  let previous = 0, from = edge;
  for (let i = 1; i <= 9; i++) {
    const t = i / 9, to = left ? edge * (1 - t) : edge + (1 - edge) * t;
    // Malik's back tile includes the ears and nape below the locs.
    const delta = back && a.illustrated === 'malik'
      ? offset * .52 * Math.sin(Math.PI * Math.min(1, 1.8 * t)) ** 2
      : offset * t * t * (1.6 - .6 * t);
    if (left) draw(to, from, delta, previous);
    else draw(from, to, previous, delta);
    from = to;
    previous = delta;
  }
}

// These heads include the entire hairstyle. Each directional crop carries
// its own neck pivot, including the off-centre ponytail and locs.
const paintedMensHead: Painter = (a, _previous, kit) => {
  // The nine front crops are already three-quarter portraits facing
  // screen right. Reflect the crop around its neck for a left turn.
  const diagonal = a.quarter?.startsWith('torso_front');
  const key = a.view === 'back' ? 'back' : a.square || diagonal ? 'front_smirk'
    : a.dir > 0 ? 'right_smirk' : 'left_smirk';
  const tile = kit[key];
  if (!tile) return;
  const angle = a.lean * .35 + a.tilt;
  const dir = a.dir;
  const id = a.illustrated!;
  const fit = headFit[id] ?? 1;
  const lean = a.lean;
  return {
    state: key,
    head(c) {
      seatHead(c, id, lean);
      // The front three-quarter portrait has an elevated chin in its
      // resting crop. Settle it over the collar during a forward stride.
      if (diagonal && !a.gaze && a.runPitch) {
        c.translate(.32 * a.runPitch, 1.25 * a.runPitch);
        c.rotate(.18 * a.runPitch);
      }
      c.rotate(angle);
      c.scale(diagonal ? fit : dir * fit, fit);
      paintEnds(c, a, tile, key);
    },
  };
};

const roster: Record<string, [string, Painter]> = {
  nour_el_sayed: ['jade', paintedFinalFour], saran_batbayar: ['saran', paintedFinalFour],
  roxy: ['roxy', paintedFinalFour], kira: ['kira', paintedFinalFour],
  kai: ['kai', paintedMensHead], malik: ['malik', paintedMensHead], dante: ['dante', paintedMensHead],
  rio: ['rio', paintedMensHead], bo: ['bo', paintedMensHead], kenzo: ['kenzo', paintedMensHead],
  ari: ['ari', paintedMensHead], teo: ['teo', paintedMensHead], zane: ['zane', paintedMensHead],
  val_kovacs: ['val', paintedValIsh], ishani_menon: ['ish', paintedValIsh],
  mina_takahashi: ['mina', paintedGuards], camille_laurent: ['camille', paintedGuards],
  freya_lindqvist: ['freya', paintedGuards], tala_dizon: ['tala', paintedGuards],
  amara_okafor: ['amara', paintedPower], soraia_vance: ['soraia', paintedPower],
  luana_ferraz: ['luana', paintedPower], ji_yeon_park: ['jiyeon', paintedWings],
  nadege_pierre_louis: ['nadege', paintedNadege],
  sina_taufa: ['ruby', paintedWings], defne_aksoy: ['defne', paintedWings],
};
type Kit = Record<string, PaintTile>;
const kits = new Map<string, { small: Kit; large: Kit }>();
const pending = new Map<string, Promise<void>>();
const originals = new Map<string, HTMLImageElement>();

async function image(url: string) {
  const im = new Image();
  im.src = url;
  await im.decode();
  return im;
}

// Keep small tiles resident. Only decode the angles actually seen in close-up.
function original(url: string, small: HTMLImageElement) {
  const cached = originals.get(url);
  if (cached) {
    originals.delete(url);
    originals.set(url, cached);
    return cached.complete && cached.naturalWidth ? cached : small;
  }
  const im = new Image();
  im.src = url;
  originals.set(url, im);
  if (originals.size > 24) originals.delete(originals.keys().next().value!);
  return small;
}

async function load(id: string, folder: string) {
  if (id === 'soraia_vance' && await loadSoraiaCels()) {
    kits.set(id, { small: {}, large: {} });
    return;
  }
  const url = new URL('sprites/' + folder + '/illustrated/manifest.json', document.baseURI);
  const response = await fetch(url);
  if (!response.ok) throw Error(String(response.status));
  const manifest: Record<string, Omit<PaintTile,'image'>> = await response.json();
  const small: Kit = {}, large: Kit = {};
  await Promise.all(Object.entries(manifest).map(async ([name, tile]) => {
    const im = await image(new URL(tile.smallFile, url).href);
    const full = new URL(tile.file, url).href;
    small[name] = { ...tile, image: im };
    large[name] = tile.file === tile.smallFile ? small[name] : { ...tile, get image() { return original(full, im); } };
  }));
  if (folder === 'camille') {
    const imageSide = await image(new URL('../head_side.png', url).href).catch(() => undefined);
    if (imageSide) small.side = large.side = { ...small.right_focus, image: imageSide };
  }
  if (folder === 'val') {
    const braid = await image(new URL('../braid.png', url).href);
    small.braid = large.braid = { ...small.back, image: braid };
  }
  kits.set(id, { small, large });
}

export function loadPainting(id: string) {
  if (!usePaint || !roster[id] || typeof document === 'undefined') return;
  if (!pending.has(id)) pending.set(id, load(id, roster[id][0]).catch(error =>
    console.warn('Keeping original artwork for', id, error)));
  return pending.get(id);
}

type Frame = { turn?: Pose['paintTurn']; frame60?: number; quarter?: Pose['faceQuarter']; id: string; tick: number; dir: number; view: string; large: boolean; art?: Painting };
const history = new WeakMap<object, Frame>();
const frames = new WeakMap<Pose, Painting>();

// Turn the face and every hair layer together around the neck.
export function headPose(a: Pose): Pose {
  if (!a.gaze) return a;
  const scan = scanHead(a);
  if (scan) return scan;
  const {side, depth} = a.gaze;
  const profile = Math.abs(side) > .63;
  const back = depth < -.48 && a.view !== 'front';
  return { ...a, quarter: undefined, view: back ? 'back' : profile ? 'side' : 'front',
    square: !profile && !back, profile: profile && !back,
    tilt: a.tilt + .075 * side, dir: side < -.63 ? -a.dir : a.dir };
}

// The existing painter still owns expression, blink, hair, sockets and kit.
function turnPortrait(a: Pose, pose: Pose, sample: NonNullable<Pose['paintTurn']>): Pose {
  const dir = sample.headDir, facing = Math.abs(sample.headCell);
  const back = facing >= 3, profile = facing === 2, sign = a.dir * dir;
  const quarter = facing === 1 ? dir > 0 ? 'torso_front_right' : 'torso_front_left'
    : facing === 3 ? dir > 0 ? 'torso_back_right' : 'torso_back_left' : undefined;
  return { ...pose, dir, quarter, faceQuarter: quarter, view: back ? 'back' : profile ? 'side' : 'front',
    square: facing === 0, profile, centerLook: facing === 4, deepTurn: Math.abs(Math.sin(sample.head)) < .57,
    lean: pose.lean * sign, tilt: pose.tilt * sign, whip: pose.whip * sign,
    turnLook: pose.turnLook && { ...pose.turnLook, across: Math.cos(sample.head), depth: Math.sin(sample.head) } };
}

export function preparePainting(a: Pose, ready: boolean, frame60?: number, actor?: object, remember?: object) {
  const id = a.illustrated;
  if (!id || !usePaint || !roster[id] || !a.sprite) return;
  const kit = kits.get(id);
  if (!kit) { void loadPainting(id); return; }
  // A cold first paint during a pass can allocate a new temporary surface
  // on every draw. The same approach owns the head through those wrappers.
  const track = actor ?? (id === 'nadege_pierre_louis' && a.receiveLook?.history);
  let last = history.get(a.sprite) ?? (track ? history.get(track) : undefined);
  if (a.paintTurn?.reset && last?.turn !== a.paintTurn) last = undefined;
  if (last && (last.id !== id || a.tick < last.tick || a.tick > last.tick + 2)) last = undefined;
  const large = a.density >= (last?.large ? 2.75 : 3.25);
  const runBraids = id === 'nadege_pierre_louis' && (a.spine?.stride || a.receiveLook);
  if (last && last.large === large && last.tick === a.tick && last.dir === a.dir && last.turn === a.paintTurn &&
      ((a.paintTurn && frame60 !== undefined && last.frame60 === frame60) ||
       (!runBraids && id !== 'soraia_vance' && !a.gaze && last.view === a.view && last.quarter === a.faceQuarter))) {
    if (remember) history.set(remember,last);
    if (last.art) frames.set(a, last.art);
    else frames.delete(a);
    return;
  }
  const pose = headPose(a);
  // Only the portrait follows this camera angle. The torso, grips and
  // independently tracked gaze keep their own drawing and direction.
  const quarter = !a.gaze && !a.boardTurn && !a.profile && a.faceQuarter;
  const head: Pose = a.paintTurn ? turnPortrait(a, pose, a.paintTurn) : quarter && (a.view === 'back') === quarter.startsWith('torso_back')
    ? { ...pose, quarter, square: false, dir: quarter.endsWith('right') ? 1 : -1 }
    : pose;
  const art = (id === 'soraia_vance' ? soraiaCels(a, head, last?.art?.state, ready, frame60) : undefined)
    ?? roster[id][1](head, last?.art?.state, large ? kit.large : kit.small, ready);
  const frame = { turn: a.paintTurn, frame60, quarter: a.faceQuarter, id, tick: a.tick, dir: a.dir, view: a.gaze ? "watch" : a.view, large, art };
  if (art) art.head = flatGaze(id, head) ?? art.head;
  history.set(a.sprite,frame);
  if (track) history.set(track,frame);
  // A moving dribble already has its own sprite history. Register the
  // last worn silhouette for a subsequent two-hand lift on a new one.
  if (remember) history.set(remember,frame);
  if (art && head.dir !== (a.paintTurn ? a.dir : pose.dir)) {
    // The hands may still be travelling the other way on a crossing.
    const mirror = (draw?: PaintLayer): PaintLayer | undefined =>
      draw && (c => { c.scale(-1, 1); draw(c); });
    art.head = mirror(art.head);
    art.hair = mirror(art.hair);
    art.frontHair = mirror(art.frontHair);
  }
  if (art) frames.set(a, art);
  else frames.delete(a);
}

export function paintLayer(c: CanvasRenderingContext2D, a: Pose, neck: [number, number],
  layer: 'head' | 'hair' | 'frontHair') {
  const art = frames.get(a);
  if (!art) return false;
  const draw: PaintLayer | undefined = art[layer];
  if (draw) {
    c.save();
    c.translate(...neck);
    if (a.runPitch && a.paintTurn) {
      const { head } = a.paintTurn;
      const lead = 2 * Math.cos(head) * Math.max(0, Math.sin(head)) * a.dir * a.runPitch;
      c.translate(.55 * lead, .56 * Math.abs(lead));
      c.rotate(.105 * lead);
    } else if (a.runPitch && a.faceQuarter && a.view === 'front' && !a.gaze) {
      const lead = (a.faceQuarter.endsWith('right') ? 1 : -1) * a.dir * a.runPitch;
      c.translate(.55 * lead, .56 * a.runPitch);
      c.rotate(.105 * lead);
    }
    if (!a.paintTurn && a.gaze && headPose(a).dir !== a.dir) c.scale(-1,1);
    if (layer !== 'head' || !paintReturnProfile(a, c, kits, draw, art.hair)) draw(c);
    c.restore();
  }
  return !!draw;
}

export function hasPainting(a: Pose, layer?: 'hair') {
  return layer ? !!frames.get(a)?.[layer] : frames.has(a);
}

export function splitLocks(a: Pose) { return !!frames.get(a)?.splitLocks; }
