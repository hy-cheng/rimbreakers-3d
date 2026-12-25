import type { Arm, Point } from './body';
import { smoothStep } from './easing';
import { clamp, type Ctx } from './ink';
import { bodyScale } from './mensProportions';
import type { Spine } from './articulation';

type Tile = {
  image: HTMLImageElement | HTMLCanvasElement;
  x: number; y: number; endX?: number; endY?: number; rigWidth?: number;
};
type ShoulderPose = {
  lean: number; view: string; profile: boolean; keySide?: number; boardTurn?: string;
  hip: number; twist: number; dir: number; quarter?: string; spine?: Spine;
};
type Material = {
  paint: HTMLCanvasElement; inner: number; outer: number;
  start: number; skew: number; shade: string; crease: string;
};
const materials = new WeakMap<Tile['image'], Material>();

// In the arm's own frame the shoulder is (0,0), the elbow is (0,length).
// Extend the sleeve pattern and cel planes through the old cap. Only a
// narrow, opaque interior of the source is continued up to the collar.
function material(tile: Tile, id: string): Material {
  const { image, x, y } = tile;
  const cached = materials.get(image);
  if (cached) return cached;
  const h = 9 * image.height / image.width;
  const dx = 9 * ((tile.endX ?? .72) - x), dy = h * ((tile.endY ?? .91) - y);
  const angle = Math.atan2(dx, dy), length = Math.hypot(dx, dy);
  const coat = id === 'val_kovacs' || id === 'kenzo' || id === 'rio' || id === 'teo';
  const broad = coat || id === 'malik' || id === 'bo';
  const inner = broad ? 3.1 : 2.9, outer = broad ? 3 : tile.rigWidth ? 2.7 : 2.47;
  const paint = document.createElement('canvas');
  paint.width = 96;
  paint.height = 80;
  const c = paint.getContext('2d')!;
  c.setTransform(8, 0, 0, 8, 48, 40);
  c.rotate(angle);
  c.drawImage(image, -x * 9, -y * h, 9, h);
  // The angled Dani tile has a deeper fold at the elbow. Sample it in
  // the unused margin, in the same readback as the biceps and sleeve.
  const angledDani = id === 'dani_reyes' && tile.rigWidth;
  if (angledDani) {
    c.resetTransform();
    c.drawImage(image, Math.round(image.width * .46), Math.round(image.height * .65), 1, 1, 0, 0, 1, 1);
  }
  // Extend rows of the actual dyed painting. This keeps a jacket stripe,
  // an undershirt and bare skin distinct without another palette table.
  const source = c.getImageData(0, 0, 96, 80).data;
  const dest = c.createImageData(96, 80);
  for (let j = 0; j < 80; j++) {
    const t = j / 79;
    const row = Math.round(40 + length * 8 * (-.072 + .31 * t));
    const left = Math.round(48 - 8 * (inner - .68 + .34 * t));
    const right = Math.round(48 + 8 * (outer - .75 + .38 * t));
    for (let i = 0; i < 96; i++) {
      const u = Math.round(48 + (i - 48) * (.64 + .36 * t));
      const k = 4 * (row * 96 + clamp(u, left, right));
      const dst = 4 * (j * 96 + i);
      dest.data[dst] = source[k];
      dest.data[dst + 1] = source[k + 1];
      dest.data[dst + 2] = source[k + 2];
      dest.data[dst + 3] = 255;
    }
  }
  c.putImageData(dest, 0, 0);
  // A horizontal crop of an oblique tile reaches the two sides of the
  // biceps at slightly different heights. Match both ends of that row.
  const start = Math.round((y + .188 * dy / h) * image.height);
  const strip = 4 * (Math.round(40 + .21 * length * 8) * 96 + 32);
  const color = (i: number) => 'rgb(' + source[i] + ',' + source[i + 1] + ',' + source[i + 2] + ')';
  const result = { paint, inner, outer, start, skew: dx / (dy * length),
    shade: color(strip), crease: color(angledDani ? 0 : strip) };
  materials.set(image, result);
  return result;
}

// Dani's front three-quarter binding lives on the jersey, under the reaching
// arm. Trace the inner edge in the atlas' 176 x 320 coordinates. Reflect the
// opening with the torso and carry the same rib slope as the painted shirt.
function shirtFrame(c: Ctx, a: ShoulderPose, side: number, profile = false) {
  const { spine } = a;
  const sx = -side * 23 * (profile ? .55 + .17 * a.twist : .62 + .38 * a.twist) / 176, sy = 43 / 320;
  c.translate(0, a.hip);
  c.rotate(a.lean);
  c.scale(1, spine?.height ?? 1);
  c.translate(spine?.chest ?? 0, -22);
  c.transform(sx, sx * (spine?.slope ?? 0), spine ? sy * (spine.ribs - spine.chest) / 12.5 : 0, sy, 0, 0);
  c.translate(-88, -10.25 / sy);
}

function binding(c: Ctx, a: ShoulderPose, side: number, open: number, opacity: number, m: Material) {
  c.save();
  shirtFrame(c, a, side);
  // The binding rolls out around a lowered biceps. The original narrower
  // hole becomes visible as the arm sweeps up or comes towards the camera.
  const roll = smoothStep(.92, .29, open);
  c.globalAlpha *= opacity;
  c.translate(27, 60);
  c.transform(1 + .54 * roll, 0, .14 * roll, 1 + (.08 + .14 * smoothStep(-.22, .19, open)) * roll, 0, 0);
  c.translate(-27, -60);
  c.fillStyle = '#FFE7BD';
  c.beginPath();
  c.moveTo(35, 63);
  c.bezierCurveTo(52, 52, 65, 66, 64, 89);
  c.bezierCurveTo(64, 115, 49, 139, 32, 121);
  c.lineTo(30, 104);
  c.fill();
  c.fillStyle = m.shade;
  c.beginPath();
  c.moveTo(34, 62);
  c.bezierCurveTo(49, 54, 60, 72, 58, 89);
  c.bezierCurveTo(58, 114, 44, 126, 30, 114);
  c.lineTo(32, 73);
  c.fill();
  c.fillStyle = m.crease;
  c.beginPath();
  c.moveTo(29, 114);
  c.lineTo(50, 85);
  c.quadraticCurveTo(47, 102, 53, 112);
  c.bezierCurveTo(45, 121, 41, 121, 30, 115);
  c.fill();
  c.fillStyle = '#19292B';
  c.beginPath();
  c.moveTo(34, 62);
  c.bezierCurveTo(47, 54, 62, 63, 61, 89);
  c.bezierCurveTo(61, 118, 46, 134, 32, 118);
  c.lineTo(30, 114);
  c.bezierCurveTo(45, 126, 57, 109, 56, 86);
  c.bezierCurveTo(56, 69, 48, 60, 34, 62);
  c.fill();
  c.restore();
}

function daniFront(id: string, a?: ShoulderPose) {
  return id === 'dani_reyes' && a?.quarter?.startsWith('torso_front') && !a.boardTurn
    ? a.dir * (a.quarter.endsWith('right') ? -1 : 1) : 0;
}

// In profile a wider opening is visible behind the moving biceps. Follow
// the original piping and carry the lit skin plane into the armpit shadow.
function sideBinding(c: Ctx, a: ShoulderPose, m: Material) {
  c.save();
  shirtFrame(c, a, -1, true);
  c.fillStyle = '#19292B';
  c.beginPath();
  c.moveTo(27, 85);
  c.bezierCurveTo(45, 42, 111, 45, 111, 85);
  c.bezierCurveTo(111, 126, 36, 132, 25, 95);
  c.quadraticCurveTo(25, 90, 27, 85);
  c.fill();
  c.beginPath();
  c.moveTo(27, 85);
  c.bezierCurveTo(45, 43, 105, 46, 105, 84);
  c.bezierCurveTo(105, 119, 39, 126, 25, 95);
  c.clip();
  c.drawImage(m.paint, 48, 54, 6, 16, 20, 46, 90, 76);
  c.fillStyle = m.shade;
  c.beginPath();
  c.moveTo(22, 86);
  c.quadraticCurveTo(66, 104, 90, 75);
  c.lineTo(87, 82);
  c.quadraticCurveTo(98, 76, 98, 61);
  c.lineTo(114, 130);
  c.lineTo(22, 130);
  c.fill();
  c.fillStyle = '#290D2252';
  c.beginPath();
  c.moveTo(40, 102);
  c.quadraticCurveTo(68, 114, 87, 91);
  c.lineTo(80, 110);
  c.lineTo(58, 121);
  c.fill();
  c.restore();
}

// A foreshortened upper arm leaves part of the jersey opening beyond the
// elbow clip. Lay in the welt before the forearm crosses it.
export function drawFoldBinding(c: Ctx, tile: Tile, shoulder: Point, elbow: Point,
    side: number, id: string, a?: ShoulderPose) {
  if (side > 0 || id !== 'dani_reyes' || !a || a.boardTurn) return;
  if (a.profile && a.view === 'side' && !a.quarter) return sideBinding(c, a, material(tile, id));
  if (daniFront(id, a) !== side) return;
  const span = Math.hypot(elbow[0] - shoulder[0], elbow[1] - shoulder[1]);
  if (span < 6.5) binding(c, a, side, 1, smoothStep(6.5, 5.6, span), material(tile, id));
}

// The far side is behind the shirt. Extend the existing welt by just the
// visible rim of the opening, tucked below the collar at both ends.
function farBinding(c: Ctx, a: ShoulderPose, amount: number) {
  c.save();
  shirtFrame(c, a, -1);
  c.globalAlpha *= amount;
  c.fillStyle = '#19292B';
  c.beginPath();
  c.moveTo(123, 59);
  c.bezierCurveTo(145, 62, 158, 80, 145, 106);
  c.lineTo(134, 95);
  c.closePath();
  c.fill();
  c.fillStyle = '#FFE7BD';
  c.beginPath();
  c.moveTo(123, 59);
  c.bezierCurveTo(139, 62, 153, 81, 145, 99);
  c.lineTo(134, 95);
  c.closePath();
  c.fill();
  c.restore();
}

// The rear three-quarter jersey has a pale oval painted inside the welt.
// Continue the arm's own shadow into it before painting the near shoulder.
function rearBinding(c: Ctx, a: ShoulderPose, side: number, m: Material) {
  c.save();
  shirtFrame(c, a, -side);
  c.globalCompositeOperation = 'source-atop';
  c.fillStyle = '#19292B';
  c.beginPath();
  c.moveTo(125, 60);
  c.bezierCurveTo(99, 61, 100, 125, 127, 124);
  c.bezierCurveTo(151, 123, 151, 59, 125, 60);
  c.fill();
  c.fillStyle = m.shade;
  c.beginPath();
  c.moveTo(126, 60);
  c.bezierCurveTo(104, 64, 106, 117, 128, 119);
  c.bezierCurveTo(147, 119, 150, 57, 126, 60);
  c.fill();
  c.fillStyle = '#290D2265';
  c.beginPath();
  c.moveTo(112, 75);
  c.quadraticCurveTo(121, 93, 141, 92);
  c.lineTo(129, 98);
  c.lineTo(134, 98);
  c.quadraticCurveTo(124, 103, 120, 113);
  c.fill();
  c.restore();
}

// The near biceps rolls toward the ball as the receiving arm folds. Keep
// its lit face in the cutout for the whole-figure shadow. The original ink,
// inner shadow and jersey trim still come from the assembled drawing.
export function catchShoulderLight(mask: Ctx, shoulder: Point, arm: Arm) {
  const dx = arm[0] - shoulder[0], dy = arm[1] - shoulder[1];
  const span = Math.hypot(dx, dy);
  if (span < 2) return;
  mask.save();
  mask.transform(dy / span, -dx / span, dx / span, dy / span, shoulder[0], shoulder[1]);
  mask.globalAlpha *= smoothStep(2, 9, span);
  mask.fillStyle = '#000';
  mask.beginPath();
  mask.moveTo(-.89, .06 * span);
  mask.bezierCurveTo(.47, -1.5, 2.77, -.12, 2.48, 2.45);
  mask.bezierCurveTo(1.98, .41 * span, 2.02, .73 * span, 1.4, .86 * span);
  mask.quadraticCurveTo(.38, span, -.93, span);
  mask.lineTo(-1.82, .71 * span);
  mask.fill();
  mask.restore();
}

// Continue the tile's own lower skin plane, taper it into the crease and
// catch the key on the opposite edge. All three marks share the arm clip.
function bicepsPlanes(c: Ctx, m: Material, span: number, endIn: number, endOut: number, lit: number) {
  const opacity = c.globalAlpha;
  c.globalAlpha = opacity * smoothStep(2.6, 8, span);
  c.fillStyle = m.shade;
  c.beginPath();
  c.moveTo(-4, -2.35);
  c.bezierCurveTo(-2.19, -.66, -1.39, 1.01, .21, 2.14);
  c.lineTo(-1.21, 1.55);
  c.bezierCurveTo(-1.82, .49 * endIn, -.84, .82 * endIn, -.7, endIn + .55);
  c.lineTo(-4, endIn + .55);
  c.fill();
  c.fillStyle = m.crease;
  c.beginPath();
  c.moveTo(-4, -1.4);
  c.quadraticCurveTo(-2.98, 1.13, -1.81, 1.75);
  c.lineTo(-2.63, 1.58);
  c.quadraticCurveTo(-2.47, 2.71, -3.88, endIn * .56);
  c.lineTo(-4, endIn);
  c.fill();
  c.globalAlpha *= clamp(.44 + .57 * lit);
  c.fillStyle = '#FFF4D7E6';
  c.beginPath();
  c.moveTo(2.17, .56 * endOut);
  c.bezierCurveTo(2.1, 2.32, 3.10, -.45, .51, -2.30);
  c.lineTo(.09, -.95);
  c.quadraticCurveTo(1.54, .04, 2.17, .56 * endOut);
  c.fill();
  c.globalAlpha = opacity;
}

export function drawUpperArm(c: Ctx, tile: Tile, shoulder: Point, elbow: Point,
    width: number, side: number, id: string, a?: ShoulderPose, upperOnly = false) {
  const { image, x, y } = tile;
  const m = material(tile, id);
  const dx = elbow[0] - shoulder[0], dy = elbow[1] - shoulder[1];
  const span = Math.hypot(dx, dy);
  const ux = span > .001 ? dx / span : 0, uy = span > .001 ? dy / span : 1;
  const w = (tile.rigWidth ?? width) / 9, lean = a?.lean ?? 0;
  // Components of the humerus along the torso and across the clavicle.
  const cos = Math.cos(lean), sin = Math.sin(lean);
  const down = uy * cos - ux * sin;
  const open = side * (ux * cos + uy * sin);
  const profile = a?.profile && a.view === 'side' && !a.boardTurn && !tile.rigWidth && side < 0;
  const fold = 1 - smoothStep(2, 10, span);
  const lift = .5 * (1 - down);
  const inward = smoothStep(.05, .78, -open);
  const pocket = a?.view === 'back' ? inward * smoothStep(.6, -.36, down) : 0;
  const strap = a?.view === 'front' ? smoothStep(-.58, .18, open) * smoothStep(0, .73, down) : 0;
  // A lateral reach still shows the side of the deltoid over the armpit.
  const reach = a?.view === 'front' ? smoothStep(.54, -.64, down) *
    smoothStep(-.95, -.48, open) * (1 - .32 * smoothStep(.4, .79, open)) : 0;
  const root = -.36 + .2 * down + .64 * open + .94 * strap;
  const cap = (profile ? 2.86 : 2.67) - .48 * lift - .26 * inward + .29 * fold - .19 * strap;
  const join = .188 * span + .36;
  const innerY = join - m.inner * m.skew * span, outerY = join + m.outer * m.skew * span;
  const inside = m.inner + (profile ? .16 : .03);
  const outside = m.outer + .06 + .19 * fold - .11 * lift - .25 * strap;
  const facing = daniFront(id, a);
  const near = side === facing;
  // Only the arm painted behind the shirt can carry its receding welt.
  const far = facing < 0 && side > 0 ? smoothStep(3.5, 10, span) * smoothStep(.05, .57, down) : 0;
  // Continue the near deltoid through the biceps to the narrowing of the
  // original painted shaft. The elbow painter cuts farther down that tile.
  const roll = near ? smoothStep(3.5, 10, span) * smoothStep(-.55, .36, down) : 0;
  const bicep = .188 + .292 * roll + .23 * far;
  const lowInner = m.inner - .78 * roll - .62 * far, lowOuter = m.outer - .04 * roll - .16 * far;
  const bottom = bicep * span + .36;
  const endIn = bottom - lowInner * m.skew * span, endOut = bottom + lowOuter * m.skew * span;
  const belly = m.inner + .63 * roll;
  // The near shoulder overlay can cross the shirt. Stop both its skin
  // and its source tile before the folded wrist passes behind the jersey.
  if (upperOnly) {
    if (id === 'dani_reyes' && a?.quarter?.startsWith('torso_back') && !a.boardTurn) rearBinding(c, a, side, m);
    c.save();
    const end = .15 * span + Math.min(.31 * span, 4.4), tip = Math.min(1, span / 8);
    c.save();
    c.transform(side * uy * w, -side * ux * w, ux, uy, shoulder[0], shoulder[1]);
    c.beginPath();
    c.moveTo(-6, -6);
    c.lineTo(6, -6);
    c.lineTo(6, end - 1.55 * tip);
    c.bezierCurveTo(1, end + .67 * tip, -3, end, -6, end - 2.55 * tip);
    c.closePath();
    c.restore();
    c.clip();
  }
  if (near && a && (side < 0 || upperOnly)) binding(c, a, side, open, smoothStep(2.6, 7, span), m);
  const opacity = c.globalAlpha;
  c.save();
  c.transform(side * uy * w, -side * ux * w, ux, uy, shoulder[0], shoulder[1]);
  c.beginPath();
  c.moveTo(-lowInner, endIn);
  if (roll || far) {
    c.bezierCurveTo(-lowInner - .86 * roll - .24 * far, endIn - span * (.06 * roll + .07 * far),
      -belly - .53 * roll, innerY + span * (.17 * roll + .07 * far), -belly, innerY);
  }
  // An arm at rest leaves the strap on the line of the clavicle. Keep the
  // higher shelf on broad frames. A folded forearm still needs its depth.
  const build = clamp((width - 9) / 1.5);
  const taper = bodyScale(id) > 1 ? .43 * (1 - build) : 1 - .32 * build;
  const slope = taper * smoothStep(.05, .78, down) * smoothStep(2.6, 8, span) * (profile ? .52 : near ? .72 : 1);
  const inset = a?.view === 'front' && !tile.rigWidth && !a.quarter ? slope : 0;
  const crest = -1.35 + .83 * inset;
  // Blend three contours before projecting a raised arm. The tucked
  // contour is for a reach across the body seen from behind.
  const soft = 1 - slope, tucked = pocket * soft, resting = soft - tucked;
  const cx = (root - 1.08) * resting + (1.42 * down + .81 * open) * tucked + (crest * down + 1.84 * open) * slope;
  const cy = (-cap + .14) * resting + (1.42 * open - .81 * down) * tucked + (crest * open - 1.84 * down) * slope - .63 * roll;
  const tx = (1.02 - .47 * strap) * resting - .98 * open * tucked + (.83 * down - .17 * open) * slope;
  const ty = (-.21 - .15 * strap) * resting + .98 * down * tucked + (.83 * open + .17 * down) * slope;
  const edgeX = outside * .69 * resting + (1.16 * down - 1.74 * open) * tucked + (1.43 + .38 * open) * slope;
  const edgeY = (-cap + .22) * resting + (1.16 * open + 1.74 * down) * tucked + (-1.26 + .34 * open) * slope;

  // In a front-facing release the armpit is below the socket, on the
  // jersey binding. Sweep the biceps into it and the inside up the strap.
  const v = 1 - reach;
  const underX = .61 * down - 3.38 * open, underY = .61 * open + 3.38 * down;
  const hollow = -inside - .15 + .93 * strap + .4 * slope - (.24 + .98 * strap) * inset;
  c.bezierCurveTo(hollow - 1.21 * roll, join * .45,
    (cx - tx + .71 * inset) * v + (2.62 * down - 1.98 * open) * reach,
    (cy - ty + .51 * inset) * v + (2.62 * open + 1.98 * down) * reach,
    cx * v + underX * reach, cy * v + underY * reach);
  c.bezierCurveTo((cx + 1.48 * tx) * v + (.09 * down - 3.99 * open) * reach,
    (cy + 1.48 * ty) * v + (.09 * open + 3.99 * down) * reach,
    edgeX * v + (.18 * down - 2.18 * open) * reach + .76 * roll + .61 * far,
    edgeY * v + (.18 * open + 2.18 * down) * reach,
    (outside * .91 * soft + (m.outer - .31 + .26 * open) * slope) * v - 1.34 * open * reach + .67 * roll + .54 * far,
    (-.71 * soft + (.59 + .28 * open) * slope) * v + 1.34 * down * reach);
  c.quadraticCurveTo((outside * (1 - .37 * reach) + .14) * soft + (m.outer + .07) * slope + .65 * roll + .53 * far,
    join * (.28 + .32 * slope), m.outer + .13 * slope + .67 * roll + .17 * far, outerY);
  if (roll || far) c.bezierCurveTo(m.outer + .13 * slope + .8 * roll, outerY + span * (.13 * roll + .07 * far),
    lowOuter + .50 * roll + .14 * far, endOut - span * (.13 * roll + .08 * far), lowOuter, endOut);
  c.closePath();
  c.clip();
  const top = (-cap - .45 - .55 * pocket) * v - 4.13 * reach - .55 * roll;
  c.drawImage(m.paint, -6, top, 12, endOut - top + .09);
  // A short triangular plane at the tucked edge, open toward the biceps.
  // It never traces the rounded top. The assembled figure supplies its rim.
  const lit = side * (uy * (a?.keySide ?? 0) + .8 * ux);
  if (far) {
    c.fillStyle = m.shade;
    c.globalAlpha *= far;
    c.beginPath();
    c.moveTo(-4, -1.8);
    c.bezierCurveTo(-3.4, .12, -2.6, .8, .54, 2.43);
    c.lineTo(-.66, 2.02);
    c.quadraticCurveTo(-1.3, 2.64, -.74, endIn + .28);
    c.lineTo(-4, endIn + .28);
    c.fill();
    c.globalAlpha = opacity;
  }
  if (near) bicepsPlanes(c, m, span, endIn, endOut, lit);
  c.fillStyle = '#290D2265';
  c.globalAlpha *= clamp(.73 + .33 * lit) * (1 - .71 * reach) * (1 - .6 * slope);
  c.beginPath();
  c.moveTo(-4.6, -cap);
  c.quadraticCurveTo(-inside + .35, -cap, -inside + .67, .2 * join);
  c.lineTo(-inside + 1.12, -.17 * join);
  c.quadraticCurveTo(-inside + 1.28, .32 * join, -.34 + .3 * lit, .8 * join);
  c.lineTo(-inside + 1.13, .52 * join);
  c.lineTo(-m.inner + .28, join + .1);
  c.lineTo(-5, join + .1);
  c.fill();
  if (reach) {
    c.globalAlpha = opacity * .76 * reach;
    c.fillStyle = '#4B192675';
    c.transform(down, open, -open, down, 0, 0);
    c.beginPath();
    c.moveTo(-4, -3);
    c.quadraticCurveTo(-1.15, .05, 1.34, 1.72);
    c.lineTo(.82, 1.13);
    c.quadraticCurveTo(1.96, 1.88, 3, 1.81);
    c.lineTo(3, 5);
    c.lineTo(-4, 5);
    c.fill();
  }
  c.restore();

  // Paint the distal arm from its original full-resolution tile.
  if (span > .001) {
    c.save();
    width = tile.rigWidth ?? width;
    const sx = ((tile.endX ?? .72) - x) * width * side;
    const sy = ((tile.endY ?? .91) - y) * width * image.height / image.width;
    c.translate(...shoulder);
    c.rotate(Math.atan2(dy, dx));
    c.scale(span / Math.hypot(sx, sy), 1);
    c.rotate(-Math.atan2(sy, sx));
    c.scale(side, 1);
    const row = roll || far ? Math.round((y + bicep * ((tile.endY ?? .91) - y)) * image.height) : m.start;
    const h = width * image.height / image.width, top = row * width / image.width;
    // Match the tile transform through the elbow and keep the original cuff.
    c.beginPath();
    c.rect(-x * width - 4, top - y * h, width + 8, h - top + 4);
    c.clip();
    if (span < 3) {
      // A subpixel fold can filter texels from above a geometric clip.
      c.drawImage(image, 0, row, image.width, image.height - row, -x * width, top - y * h, width, h - top);
    } else {
      c.drawImage(image, -x * width, -y * h, width, h);
    }
    c.restore();
  }
  if (far && a) farBinding(c, a, far);
  if (upperOnly) c.restore();
}
