import { traceChest, measuringChest } from './runVisibility';
import { shirtRows } from './turnShirt';
import { flatKit } from './flatKit';
import { receiveShirt } from './receiveShirt';
import { turnShirt } from './turnShirt';
import { loadSoraiaKit, dyeSoraiaKit, soraiaShirt, soraiaShorts } from './soraiaKit';
import { loadUniformCels, dyeUniformCels, uniformView, type UniformCels } from './uniformCels';
import { type Uniform } from './teamUniform';
import { drawFootwear } from './illustratedFootwear';
import { legInk } from './legInk';
import { drawFoldBinding, drawUpperArm } from './shoulderInk';
import { elbowInk } from './elbowInk';
import { collarShade } from './figureInk';
import { lightDani } from './materialLight';
import { drawSeat, drawHem, sharedCloth, profileCloth, kitShade } from './kitFlow';
import { paintedForearm } from './paintedHand';
import { alignGroundKnee } from './kneeAlignment';
import { stridePelvis } from './strideFlow';
import { profileInset } from './profileSockets';
import { drawSpine, type Spine } from './articulation';
import { animeHero, animePass, trioGame } from './trio';
import { drawNorth } from './animeNorth';
import { drawEast } from './animeEast';
import { drawWest } from './animeWest';
import { drawSouth } from './animeSouth';
import { drawCentral } from './animeCentral';
import { drawTrioBody } from './trioBody';
import { drawTrioHead } from './trioHeads';
import { drawDaniHead, drawDaniCurls, loadDaniHeads } from './daniIllustrated';
import { usePaint } from './paintSettings';
import type { Mood } from './cast';
import type { Action } from './poseBlend';
import { dye } from './dye';
import { expansionVariants, headFit } from './expansionFabric';
import { bodyScale, seatHead } from './mensProportions';
import type { Arm, Leg, Point } from './body';
import { clamp, oval, type Ctx } from './ink';

// Default illustrated kit for the match rig. It uses the existing pose clock,
// contact solver, shadows and effects, including during possession changes.
const names = ['head_front', 'head_back', 'torso_front', 'torso_back',
  'upper_arm', 'forearm_hand', 'thigh', 'calf_sneaker', 'portrait'] as const;
type Tile = { image: HTMLImageElement | HTMLCanvasElement; x: number; y: number; endX?: number; endY?: number; rigWidth?: number };
const diagonal = ['torso_front_right', 'torso_front_left', 'torso_back_right', 'torso_back_left'] as const;
export type Quarter = typeof diagonal[number];
const optional = [...diagonal, 'upper_arm_angle', 'upper_arm_angle_front', 'forearm_hand_short', 'forearm_hand_short_palm', 'head_side','torso_side','upper_arm_alt','forearm_hand_alt','thigh_alt','calf_sneaker_alt'] as const;
type Kit = { cels?: UniformCels } & Record<typeof names[number], Tile> & Partial<Record<typeof optional[number] | 'trail', Tile>>;
const variants: Record<string, { folder: string; head: [number,number]; width: number; seat: string }> = {
  mina_takahashi: {folder:'mina',head:[19,17],width:22.5,seat:'#eaa633'},
  dani_reyes: {folder:'dani',head:[26,17.2],width:23,seat:'#d35518'},
  amara_okafor: {folder:'amara',head:[15.5,18.6],width:25.5,seat:'#103a30'},
  soraia_vance: {folder:'soraia',head:[17,18],width:22.5,seat:'#222e71'},
  ...expansionVariants,
};
const kits = new Map<string, Kit>();
const val = 'val_kovacs', camille = 'camille_laurent';
let camilleSheet: HTMLImageElement | undefined;

// Separate entry and exit angles avoid flicker along the view boundaries.
export function quarterView(depth: number, dir: number, prior?: Quarter, face = false): Quarter | undefined {
  const angle = Math.abs(depth);
  // A body remains front-facing until depth .25 while turning away.
  // Keep the cheek visible until the profile takes over, never flashing
  // the centred portrait in between the quarter and side drawings.
  if (angle < (face ? .2 : prior ? .34 : .41) || angle > (prior ? .94 : .90)) return;
  const key: Quarter = depth < 0 ? (dir > 0 ? 'torso_back_right' : 'torso_back_left')
    : (dir > 0 ? 'torso_front_right' : 'torso_front_left');
  return key;
}

// Face angles are available independently of a kit's torso drawings.
export function torsoQuarter(id: string | undefined, angle?: Quarter) {
  return id && angle && (id === 'dani_reyes' || kits.get(id)?.[angle]) ? angle : undefined;
}

async function load(id: string, folder: string, trail: string) {
  const url = new URL('sprites/' + folder + '/manifest.json', document.baseURI);
  const atlas = trioGame ? undefined : folder === 'soraia' ? loadSoraiaKit() : loadUniformCels(folder);
  const response = await fetch(url);
  if (!response.ok) throw Error(folder + ' manifest HTTP ' + response.status);
  const manifest = await response.json();
  const layers = [...names, ...optional.filter(k => manifest[k]), ...(manifest[trail] ? ['trail'] : [])];
  const parts = await Promise.all(layers.map(async name => {
    const { file, pivotX: x, pivotY: y, endX, endY, rigWidth } = manifest[name === 'trail' ? trail : name];
    if (![x, y].every(v => Number.isFinite(v) && v >= 0 && v <= 1)) throw Error(name);
    const cel = (name.startsWith('torso_') || folder === 'soraia') && (await atlas)?.[name];
    if (cel) return [name, { image: cel, x, y }] as const;
    const image = new Image();
    image.src = new URL(file, url).href;
    await image.decode();
    return [name, { image, x, y, endX, endY, rigWidth }] as const;
  }));
  if (id === camille) {
    const sheet = new Image();
    sheet.src = new URL('concept-c.png', url).href;
    await sheet.decode();
    camilleSheet = sheet;
  }
  const kit = Object.fromEntries(parts) as Kit;
  kit.cels = await atlas;
  if (illustratedDani && id === 'dani_reyes') lightDani(kit);
  kits.set(id, kit);
}

const params = new URLSearchParams(globalThis.location?.search);
// Keep ?roster=standard and individual overrides available for comparisons.
const enabled = (name: string) => typeof document !== 'undefined' &&
  (!document.body?.dataset.kits || document.body.dataset.kits.split(' ').includes(name)) &&
  (params.get(name) ?? params.get('roster') ?? 'illustrated') === 'illustrated';
const illustratedDani = (usePaint || params.get('dani') === 'illustrated') && enabled('dani');
// Only standalone reference tools await this export. Importing shared motion
// helpers must never start downloads of the retired character layers.
let loading: Promise<unknown> | undefined;
function loadReferenceArt() {
  const illustrationReady = enabled('val')
    ? load(val, 'val', 'braid').catch(error => console.warn('Using standard Val artwork', error)) : undefined;
  const camilleReady = enabled('camille')
    ? load(camille, 'camille', 'hair').catch(error => console.warn('Using standard Camille artwork', error)) : undefined;
  const rosterReady = Promise.all([illustrationReady, camilleReady,
    illustratedDani ? loadDaniHeads() : undefined,
    ...Object.entries(variants).map(([id, {folder}]) => enabled(folder)
      ? load(id, folder, 'hair').catch(error => console.warn('Using standard '+folder+' artwork',error)) : undefined)
  ]);
  return rosterReady;
}
export const rosterReady: PromiseLike<unknown> = {
  then(resolve, reject) {
    loading ??= loadReferenceArt();
    return loading.then(resolve, reject);
  },
};

// Pose capabilities are geometry data. Previously they were inferred from
// decoded layers, changing the pose halfway through startup.
export function hasMotionRig(id: string = val) {
  return id === val || id === camille || Object.hasOwn(variants, id);
}
export const illustratedPortrait = (id = val) => kits.get(id)?.portrait.image;

const dyed = new WeakMap<Uniform, Map<string, Kit>>();
function uniformKit(id: string, colors?: Uniform) {
  const kit = kits.get(id);
  if (!kit || !colors) return kit;
  let cache = dyed.get(colors);
  if (!cache) dyed.set(colors, cache = new Map());
  const cached = cache.get(id);
  if (cached) return cached;
  // Several simulation IDs use a different name from the painted kit.
  const folder = variants[id]?.folder ?? (id === camille ? 'camille' : 'val');
  const result = { ...kit };
  if (folder === 'soraia') dyeSoraiaKit(result, colors);
  else dyeUniformCels(result, colors);
  for (const key of [...diagonal,'torso_front','torso_back','torso_side','upper_arm','upper_arm_alt'] as const) {
    if (key.startsWith('upper') && folder !== 'val' && folder !== 'soraia') continue;
    const tile = kit[key];
    if (tile && tile.image instanceof HTMLImageElement)
      result[key] = { ...tile, image: dye(tile.image, folder, key, colors) };
  }
  cache.set(id, result);
  return result;
}

// Render the preview from the same layers as the match without advancing its pose clock.
export function jerseyPreview(c: Ctx, id: string, colors?: Uniform) {
  if (!kits.has(id)) return false;
  c.save();
  c.scale(bodyScale(id), bodyScale(id));
  const pose: Pose = { hip: 0, twist: 1, lean: 0, tilt: 0, whip: 0, tick: 0,
    profile: false, dir: 1, view: 'front', left: [-8,22,-10,43,0], right: [8,22,10,43,0] };
  looseHair(c,pose,[0,-28],id);
  for (const side of [-1,1]) {
    const right = expansionVariants[id] ? side < 0 : side > 0;
    illustratedArm(c,[side*8.6,-22],[side*15,-7,side*16,8,'open',0],side>0,id,right,colors);
  }
  illustratedBody(c,pose,[-10,48],[10,48],id,colors);
  illustratedHead(c,pose,[0,-28],id);
  c.restore();
  return true;
}

// Map the painted sockets to the live joints. Stretch only along the bone
// so an arm reaching for the ball retains its drawn thickness.
function bone(c: Ctx, tile: Tile, from: Point, to: Point, width: number, side: number, u: number, v: number) {
  const { image, x, y } = tile;
  const dx = to[0] - from[0], dy = to[1] - from[1];
  u = tile.endX ?? u; v = tile.endY ?? v; width = tile.rigWidth ?? width;
  const sx = (u - x) * width * side, sy = (v - y) * width * image.height / image.width;
  c.save();
  c.translate(...from);
  c.rotate(Math.atan2(dy, dx));
  const length = Math.hypot(dx, dy), raw = Math.hypot(sx, sy);

  c.scale(length / raw, 1);
  c.rotate(-Math.atan2(sy, sx));
  c.scale(side, 1);
  const h = width * image.height / image.width;
  c.drawImage(image, -x * width, -y * h, width, h);
  c.restore();
}

// Interpolate the new kits between Mina's and Amara's limb thicknesses.
// Joint positions and the live hand and foot targets stay unchanged.
function limbBuild(id: string) {
  const spec = expansionVariants[id];
  return spec ? clamp((spec.width - 22.5) / 3) : id === 'amara_okafor' ? 1 : 0;
}

export function illustratedArm(c: Ctx, shoulder: Point, arm: Arm & { palmForward?: boolean }, far: boolean, id = val, right = false, colors?: Uniform, wristTurn = 0, quarter?: Quarter, upperOnly = false, a?: Pose, afterShoulder?: () => void, forearmOnly = false) {
  const kit = uniformKit(id, colors);
  if (!kit) return false;
  const [ex, ey, wx, wy] = arm, side = far ? 1 : -1;
  const elbow: Point = [ex, ey];
  // The generator puts a single sleeve on the alternate tiles. Kira and
  // NadÃƒÂ¨ge wear theirs on the left, Ruby on the right.
  const leftSleeve = id === 'mina_takahashi' || id === 'kira' || id === 'nadege_pierre_louis';
  const alt = leftSleeve ? !right : right;
  const build = limbBuild(id);
  const angled = quarter && (quarter.startsWith('torso_front') ? kit.upper_arm_angle_front : kit.upper_arm_angle);
  const short = quarter && Math.hypot(wx - ex, wy - ey) < 14 &&
    (arm.palmForward ? kit.forearm_hand_short_palm : kit.forearm_hand_short);
  const upper = alt && kit.upper_arm_alt || angled || kit.upper_arm;
  const drawUpper = () => drawUpperArm(c, upper, shoulder, elbow, 9 + 1.5 * build, side, id, a, upperOnly);
  // The shoulder overlay must never bring a folded wrist through the jersey.
  if (upperOnly) drawUpper();
  else {
    const fore = alt && kit.forearm_hand_alt || short || kit.forearm_hand;
    if (!forearmOnly) drawFoldBinding(c, upper, shoulder, elbow, side, id, a);
    const join = forearmOnly ? undefined : elbowInk(c, upper, fore, shoulder, arm, side, 9 + 1.5 * build, id, a?.keySide, drawUpper, afterShoulder);
    paintedForearm(c, fore, arm, side, 7.3 + 1.2 * build, wristTurn, id === val, !!arm.palmForward, join);
  }
  return true;
}

interface Pose {
  receiveLook?: { across: number; depth: number; frame: number; weight: number };
  turnLook?: { across: number; depth: number; frame: number; weight: number; open: number; reach: number };
  paintTurn?: import('./shoulderHeading').PaintTurn;
  shirtYaw?: number;
  hipYaw?: number;
  shirtDir?: number;
  hipDir?: number;
  keySide?: number;
  rearNearLeg?: number;
  hookPivot?: { near: number; narrow: number };
  quarter?: Quarter;
  faceQuarter?: Quarter;
  wrapTurn?: number;
  spine?: Spine;
  receiveSwing?: number;
  boardTurn?: 'quarter' | 'profile';
  rearClip?: boolean;
  clip?: string;
  action?: Action;
  mood?: Mood;
  hip: number; lean: number; twist: number; dir: number; tilt: number;
  whip: number; tick: number; profile: boolean; view: string; left: Leg; right: Leg;
}

function turnedTorso(a: Pose, kit?: Kit) {
  return a.quarter && !a.boardTurn ? kit?.[a.quarter] : undefined;
}

function sideTorso(a: Pose, kit?: Kit, turned = turnedTorso(a, kit)) {
  return !turned && a.view === 'side' && a.profile && !a.boardTurn ? kit?.torso_side : undefined;
}

const seatWidth = (id: string) => variants[id]?.width ?? (id === camille ? 22.5 : 24);

// The leg pass and the painted thigh must use the same projected socket,
// including each hero's authored width and the narrower profile artwork.
export function illustratedHipSocket(a: Pose, id = val, inset = hasMotionRig(id) && !a.quarter && a.view === 'side' && a.profile && !a.boardTurn ? profileInset(a) : 0) {
  return seatWidth(id) * a.twist * .225 * (1 - .36 * inset);
}

// An asymmetric legging stays with the same planted or swinging foot,
// even while the jersey changes from a back drawing to a profile.
export const paintedRightLeg = new WeakMap<Pose, number>();
const asymmetricLegs = new Set([val, 'dani_reyes', 'ji_yeon_park', 'mina_takahashi', 'roxy',
  'ari', 'bo', 'dante', 'kai', 'kenzo', 'malik', 'rio', 'teo', 'zane']);
export function hasAlternateLeg(id = val) {
  if (asymmetricLegs.has(id)) return true;
  const kit = kits.get(id);
  return !!(kit?.thigh_alt || kit?.calf_sneaker_alt);
}

export type BodyLayer = 'under' | 'plant' | 'over' | 'legs' | 'torso';
export function illustratedBody(c: Ctx, a: Pose, leftFoot: Point, rightFoot: Point, id = val, colors?: Uniform,
  layer?: BodyLayer, supportSide?: number, bearing = a.paintTurn, shirtLean = a.lean) {
  const kit = uniformKit(id, colors);
  if (!kit) return false;
  const back = a.view === 'back';
  const turned = turnedTorso(a, kit);
  const sideTile = sideTorso(a, kit, turned);
  const flow = !trioGame && !!a.action && !a.boardTurn && a.clip !== 'LaidOut' && a.clip !== 'Posterized';
  const tile = turned ?? sideTile ?? (back ? kit.torso_back : kit.torso_front);
  const img = uniformView(kit, a, tile) ??
    (flow && sideTile ? profileCloth(id, sideTile.image, kit.upper_arm.image) : tile.image);
  const soraia = id === 'soraia_vance' && kit.cels;
  const openShirt = soraia && (sideTile || a.shirtYaw != null || bearing) && !a.boardTurn
    ? soraiaShirt(soraia, bearing ? { ...a, dir: Math.cos(bearing.body) < 0 ? -1 : 1,
        shirtYaw: Math.asin(Math.sin(bearing.body)) * 2 / Math.PI } :
      a.shirtDir && a.shirtDir !== a.dir ? { ...a, dir: a.shirtDir } : a) : undefined;
  const inset = sideTile ? profileInset(a) : 0;
  const shorts = flow && soraia ? soraiaShorts(soraia, { dir: a.hipDir ?? a.dir, hipYaw: a.hipYaw })
    : flow && flatKit(id) && kit.cels ? a.profile ? kit.cels.torso_side : img : undefined;
  const spec = variants[id];
  // In a guarding stance both feet keep their floor depth when the view
  // changes. Follow that same thigh with the painted side panel.
  const guard = flow && a.action === 'guard' && sharedCloth(id) ? bearing : undefined;
  const depth = guard ? Math.sin(guard.body) : 0;
  const open = Math.abs(depth);
  const turn = guard ? .76 + .24 * open : a.twist;
  const w = seatWidth(id) * turn, h = 43;
  const socket = illustratedHipSocket(a, id, inset);
  const stagger = rightFoot[1] - leftFoot[1];
  const near = a.hookPivot?.near ?? (guard && Math.abs(stagger) > 1.25 ? Math.sign(stagger) : back ? a.rearNearLeg ?? -1 : -1);
  const panels = guard ? { ...a, twist: turn, view: depth < 0 ? 'back' : 'front',
    profile: false, quarter: undefined, faceQuarter: undefined,
    guardPanel: { image: kit.torso_side?.image, nearest: near, open } } : a;
  const panelImage = guard ? (depth < 0 ? kit.torso_back : kit.torso_front).image : shorts ?? img;
  const seamInset = guard || shorts ? 0 : inset;
  const pelvis = stridePelvis(a);
  const build = limbBuild(id);
  const calfWidth = id === val ? 7.5 : 8.3 + .4 * build;
  const thighWidth = id === val ? 10.6 : 11.3 + .9 * build;
  // Split the two shorts hems below the waist so they turn with bent legs.
  if (flow && (!layer || layer === 'under' || layer === 'legs')) drawSeat(c, panels, panelImage, w, seamInset);
  if (!flow && (!layer || layer === 'under' || layer === 'legs'))
    oval(c, pelvis?.shift ?? 0, a.hip + 1, w * .45, 5, colors?.primary ?? spec?.seat ?? (id === camille ? '#111a35' : '#830924'));

  for (const side of [-near, near]) {
    // Keep the shorts hem with its leg, including when the support is behind.
    if (layer && layer !== 'legs' && layer !== (side === supportSide ? 'plant' : side === -near ? 'under' : 'over')) continue;
    const [kx, ky] = side > 0 ? a.right : a.left;
    const knee: Point = [kx, ky], root: Point = [
      side * socket * (1-.8*(a.hookPivot?.narrow ?? 0)) + (pelvis?.shift ?? 0), a.hip + 1 + side * socket * (pelvis?.roll ?? 0),
    ];
    const right = side === (paintedRightLeg.get(a) ?? (back ? a.dir : -a.dir));
    const calf = right && kit.calf_sneaker_alt || kit.calf_sneaker;
    const foot = side > 0 ? rightFoot : leftFoot;
    alignGroundKnee(a, side, root, knee);
    const hemAngle = Math.atan2(root[0] - knee[0], knee[1] - root[1]);
    const join = flow && !(id === 'soraia_vance' && kit.cels) ? legInk(a, id, right, calfWidth, bone) : undefined;
    if (!drawFootwear(c, a, side, knee, foot, id, calf, calfWidth, root, right, join)) {
      bone(c, calf, knee, foot, calfWidth, -side, .4, .987);
    }
    if (flow) {
      drawHem(c, panels, panelImage, seamInset, w, side, root, knee, right && kit.thigh_alt || kit.thigh, thighWidth, join?.thigh ?? bone);
      continue;
    }
    bone(c, right && kit.thigh_alt || kit.thigh, root, knee, thighWidth, -side, .41, .92);
    c.save();
    c.translate(...root);
    c.rotate(hemAngle * .88 + a.lean * .12);
    const facing = sideTile ? 1 : a.dir;
    c.scale(facing, 1);
    c.drawImage(img, side * facing < 0 ? 0 : img.width / 2, img.height * .72,
      img.width / 2, img.height * .28, -6 + inset, -2.4, 12 - 2*inset, h * .28);
    c.restore();
  }
  if (layer && layer !== 'over' && layer !== 'torso') return true;
  c.save();
  c.translate(0, a.hip);
  c.rotate(shirtLean);
  if (a.spine?.height) c.scale(1, a.spine.height);
  // Keep standard dyed jerseys in normal play. Only the original exhibition
  // uses its separate torso artwork, independent of the face treatment.
  if (trioGame && animeHero(id) && drawTrioBody(c,id,a,img,w,h)) {
    c.restore();
    return true;
  }
  if (a.boardTurn) c.transform(1, 0, -.05, 1, 0, 0);
  const turnWidth = a.boardTurn === 'profile' ? .83 : a.boardTurn ? .93 : 1;
  const cloth = bearing === a.paintTurn ? a : { ...a, paintTurn: bearing };
  const receipt = flow && !soraia ? (bearing || (!a.receiveLook && a.turnLook)
    ? turnShirt(kit, cloth, id, seatWidth(id))
    : a.receiveLook ? receiveShirt(kit, a, id, seatWidth(id)) : undefined) : undefined;
  const facing = sideTile && !openShirt && !receipt ? 1 : a.dir;
  const shirt = receipt?.image ?? openShirt?.image ?? img;
  const chest = receipt?.width ?? openShirt?.width ?? (turned ? (spec?.width ?? 24) * (.62 + .38 * a.twist) : sideTile ? (spec?.width ?? (id === camille ? 22.5 : 24)) * (.55 + .17 * a.twist) : w);
  // Ease only the painted chest. Keep the hips and shoulder sockets in place.
  const wrap = a.wrapTurn && kit.torso_side && !kit[a.dir > 0 ? 'torso_back_right' : 'torso_back_left']
    ? a.wrapTurn : 0;
  c.scale(facing * turnWidth * (1 - .08 * wrap), 1);
  if (measuringChest()) traceChest(shirtRows(shirt), chest*turnWidth*(1-.08*wrap), seatWidth(id), facing, pelvis ? pelvis.shift*Math.cos(a.lean) : 0);
  // The side drawing includes a few rows from the straight shorts.
  // End the jersey at the belt so the moving thigh supplies the stripe.
  if (guard) {
    c.beginPath();
    c.rect(-32, -54, 64, 54.43 - 2.92 * (1 - open));
    c.clip();
  }
  if (a.spine) drawSpine(c, shirt, chest, h, facing, a.spine, pelvis ? pelvis.shift * Math.cos(a.lean) : 0);
  else c.drawImage(shirt, 0, 0, shirt.width, shirt.height * .76, -chest / 2, -h * .75, chest, h * .76);
  if (flow) {
    kitShade(c, a, chest, facing);
    if (animePass && !flatKit(id) && !(id === 'soraia_vance' && kit.cels)) collarShade(c, a, chest, facing);
  }
  c.restore();
  return true;
}

// The concepts were posed. Level each front tile at its rendered aspect
// ratio before adding live movement. Some profiles reuse this same tile.
const frontRollDegrees: Record<string, number> = {
  mina_takahashi: -20, dani_reyes: 6, amara_okafor: -9, soraia_vance: -23,
  freya_lindqvist: 16, sina_taufa: -18, ishani_menon: 22, luana_ferraz: 21,
  tala_dizon: 17, defne_aksoy: 10, nadege_pierre_louis: -17,
  saran_batbayar: -5, nour_el_sayed: 18, kira: 12, roxy: -25,
};
function orientHead(c: Ctx, a: Pose, id: string) {
  c.rotate(a.lean * .35 + a.tilt);
  if (a.view === 'back' || (a.profile && kits.get(id)?.head_side)) return 0;
  if (id === 'roxy') c.translate(1.5, 0);
  const roll = (frontRollDegrees[id] ?? 0) * Math.PI / 180;
  if (roll) c.rotate(roll);
  return roll;
}

// Neck-relative measurements shared by the front and rear hair drawings.
const hairRig: Record<string, [width: number, length: number, attachY: number]> = {
  ji_yeon_park: [18, 28, -6],
  sina_taufa: [25, 36, -15],
  luana_ferraz: [21, 43, -8],
  defne_aksoy: [14, 40, -6],
  nadege_pierre_louis: [16, 43, -6],
  roxy: [18, 39, -15],
};

// The loose sheet of hair hangs behind the shoulders from the front. Viewed
// from behind, sweep the ends to one side so the number stays visible.
export function looseHair(c: Ctx, a: Pose, neck: Point, id: string) {
  if (id === val) return;
  if (illustratedDani && id === 'dani_reyes') {
    c.save();
    c.translate(...neck);
    drawDaniCurls(c, a);
    c.restore();
    return;
  }
  const hair = kits.get(id)?.trail?.image;
  if (!hair) return;
  const rear = a.view === 'back';
  c.save();
  c.translate(...neck);
  const roll = orientHead(c, a, id);
  const pony = id === 'soraia_vance';
  const rig = hairRig[id];
  const braids = id === 'ji_yeon_park' || id === 'nadege_pierre_louis';
  // Carry the root around the neck pivot while the lengths hang freely.
  if (rig) c.translate(0, rig[2]);
  else c.translate(pony ? (rear ? 1 : -3) : a.profile ? -2 : rear ? -1 : 0, pony ? -16 : -9);
  if (roll) c.rotate(-roll);
  const width = rig ? rig[0] : pony ? 13 : a.profile ? 15 : rear ? 16 : 20;
  // On the floor the hair fans along the boards, clear of the sprite edge.
  const flat = a.clip === 'LaidOut' || a.clip === 'Posterized' ? clamp((-a.lean - .85) / .57) : 0;
  const sweep = clamp(a.whip, -.25, .7) - a.lean * .35;
  const slices = 14;
  const step = hair.height / slices;
  const drop = (rig ? rig[1] : pony ? 33 : rear ? 38 : 42) / slices;
  // Share the edge of neighbouring strips, so the hair bends as a single lock.
  let x = 0;
  for (let i = 0; i < slices; i++) {
    const u = (i + 1) / slices;
    const offset = (1 - flat) * (-(rear ? 18 : a.profile ? 17 : 14) * Math.sin(u * 1.95) * (pony ? 1 - .38 * Math.cos(u * 4) : 1)
      - u * u * (sweep * 20 + 2 * Math.sin(a.tick * .38 - u * 3))) - flat * 5 * Math.sin(u * 1.95);
    // Keep both braid roots seated, then ease into the full swing at the ends.
    const follow = braids ? offset * (.5 + .5 * clamp(3 * u - 1)) : offset;
    // Let the ends follow the turn through the first bounce.
    const next = rear && a.receiveSwing != null
      ? follow * (1.6 * clamp((a.receiveSwing + .055 - .12 * u) / .94) - .60) : follow;
    const w = rig ? width : width * (.78 + .22 * Math.sin(u * Math.PI));
    const overlap = i ? .06 : 0;
    c.save();
    c.transform(1, 0, (next - x) / drop, 1, x, i * drop);
    c.drawImage(hair, 0, step * (i - overlap), hair.width, step * (1 + overlap),
      -w / 2, -drop * overlap, w, drop * (1 + overlap));
    c.restore();
    x = next;
  }
  c.restore();
}

// Contour in the original 1536x1024 concept sheet. The loose lengths are
// animated separately so that head tilt never rotates the whole ponytail.
const camilleC = new Path2D('M904 156 Q907 118 947 105 L958 109 Q982 109 991 140 L994 150 L991 154 Q1000 205 994 216 L985 223 L990 210 L981 225 L978 232 L970 231 L970 217 L974 202 L965 200 L960 201 L947 196 L934 188 L937 224 L928 229 L917 233 L912 204 L903 186 L902 176 Q896 170 904 156Z');
export function illustratedHead(c: Ctx, a: Pose, neck: Point, id = val) {
  const kit = kits.get(id);
  if (!kit) return false;
  const back = a.view === 'back';
  const { image, x, y } = back ? kit.head_back : a.profile && kit.head_side ? kit.head_side : kit.head_front;
  c.save();
  c.translate(...neck);
  if (illustratedDani && id === 'dani_reyes') {
    drawDaniHead(c, a, kit.head_front, kit.head_back, kit.head_side);
    c.restore();
    return true;
  }
  if (!a.boardTurn && !back && animeHero(id) && (drawTrioHead(c,id,a) ||
      (animePass && (drawNorth(c,id,a) || drawEast(c,id,a) || drawWest(c,id,a) ||
       drawSouth(c,id,a) || drawCentral(c,id,a))))) {
    c.restore();
    return true;
  }
  seatHead(c, id, a.lean);
  orientHead(c, a, id);
  if (back && a.rearClip && id === 'mina_takahashi' && a.dir < 0) c.scale(-1, 1);
  const spec = variants[id];
  if (spec) {
    const fit = headFit[id];
    if (fit) c.scale(fit, fit);
    const [w,h] = spec.head;
    // Saran's source profile looks left. The rig faces right before reflection.
    if (id === 'saran_batbayar' && image === kit.head_front.image) c.scale(-1, 1);
    c.drawImage(image,-x*w,-y*h,w,h);
    c.restore();
    return true;
  }
  if (id === camille) {
    if (!back && !a.profile && camilleSheet) {
      c.translate(0,1.3);
      c.scale(.146,.146);
      c.translate(-949,-224);
      c.clip(camilleC);
      c.drawImage(camilleSheet,896,104,106,131,896,104,106,131);
    } else {
      const width = 14.5;
      c.drawImage(image, -x * width, -y * 16.6, width, 16.6);
    }
    c.restore();
    return true;
  }
  const w = a.profile ? 16 : 19;
  c.drawImage(image, -x * w + (a.profile ? 1.3 : .45), -y * 25 - 2, w, 25);
  const braid = kit.trail!.image, step = braid.height / 4;
  c.translate(back ? -3 : -6.5, -8);
  let previous = 0;
  for (let i = 0; i < 4; i++) {
    const angle = .32 + clamp(a.whip, -.36, 1.05) + .13 * Math.sin(a.tick * .44 - i * .7);
    c.rotate(angle - previous);
    const overlap = i ? .14 : 0;
    c.drawImage(braid, 0, (i - overlap) * step, braid.width, step * (1 + overlap),
      -3, -overlap * 7, 6, 7 * (1 + overlap));
    c.translate(0, 7);
    previous = angle;
  }
  c.restore();
  return true;
}

// Cut a finer key light along the painted hair and visor while the mask is
// still in destination-out mode. Leave jersey lighting and contour alone.
export function trimDaniLight(mask: Ctx, a: Pose, neck: Point, side: number, mirror = false) {
  if (!illustratedDani) return;
  const kit = kits.get('dani_reyes');
  if (!kit) return;
  mask.save();
  mask.translate(neck[0] - .68 * side, neck[1] + .55);
  if (mirror) mask.scale(-1, 1);
  mask.save();
  drawDaniCurls(mask, a);
  mask.restore();
  drawDaniHead(mask, a, kit.head_front, kit.head_back, kit.head_side);
  mask.restore();
}
