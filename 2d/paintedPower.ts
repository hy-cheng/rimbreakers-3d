import { flatKit, clipLengths } from './flatKit';
import type { Painter } from './paintedTypes';
import type { Pose } from '../cartoonRig';

import { runningCurls } from './rubyHair';

type Kit = Parameters<Painter>[2];
type Ctx = CanvasRenderingContext2D;
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(x, b));
const ease = (v: number, old: number | undefined, step: number, rate: number) =>
  old === undefined ? v : old + clamp((v - old) * rate, -step, step);

// Hair bends in screen space. Reflections of the player never flip the lengths.

// Apply the stride after posing. Never feed the wave back into the next
// drawing's rest curve, especially through Soraia's cross-shoulder keys.
function lengths(a: Pose, bends: number[], response: number, socket = 0) {
  const m = a.curls;
  if (!m) return { bends, lift: 0 };
  const back = a.view === 'back';
  const side = clamp(bends[bends.length >> 1] / (back ? 5 : 12), -1, 1);
  const phase = runningCurls(m, side);
  const fan = m.fan.x + phase.fan;
  const end = m.curl.x + phase.curl + (socket || back ? 0 : 9 * side * m.energy);
  const late = m.lock.x + phase.lock;
  const lift = clamp((m.rise.x + phase.lift + .25 * m.tip.x) * response, -4, response * 10);
  const offsets = bends.map((x, i) => {
    const t = clamp((i / (bends.length - 1) - socket) / (1 - socket), 0, 1);
    const wind = fan * Math.sin(Math.PI * t) + t * t * (.72 * end + .28 * late);
    return x + wind * response * (back ? .44 : .82);
  });
  return { bends: offsets, lift };
}

function amara(a: Pose, prev: any, ready: boolean) {
  const side = a.dir > 0 ? 'right' : 'left',
    blink = a.mood === 'blink';
  const mood = ready ? 'charged' : blink ? 'blink' : 'smirk';
  const back = a.view === 'back',
    key = back
      ? a.quarter || (prev && !prev.back)
        ? 'back_' + side
        : 'back'
      : prev?.back && !a.profile && !a.quarter
        ? 'back_' + side
        : (a.square ? 'front' : side) + '_' + mood;
  const turning = a.action === 'guard' || (a.shotPocket && (a.modifier === 'pumpfake' || a.liveGather));
  const turn = turning ? a.paintTurn : undefined;
  const depth = turn ? -.62 * Math.sin(turn.body) - .38 * Math.sin(turn.head) : 0;
  const phase = clamp((depth - .13) / .66, 0, 1);
  const before = prev?.sweepOver ?? (prev ? Number(prev.back) : undefined);
  const sweepOver = turn ? ease(phase * phase * (3 - 2 * phase), before, .14, .42) : undefined;
  const drape = sweepOver ?? (back ? 1 : 0);
  const along = turn ? Math.abs(Math.cos(turn.head)) : a.profile ? 1 : 0;
  const r = a.lean * .35 + a.tilt;
  const dx = -1.65 * along * (1 - drape);
  const x = a.dir * (Math.cos(r) * dx + Math.sin(r) * 8.75),
    y = Math.sin(r) * dx - Math.cos(r) * 8.75;
  const width = 13.7 + (5.3 - 3 * along) * (1 - drape);
  const sweep = clamp(a.whip, -0.25, 0.7) - a.lean * 0.35;
  const tick = a.tick;

  const base = ease(x, prev?.base, 1.55, 0.78);
  const anchored = (back && !a.quarter) || !!a.postDepth;
  const sign = anchored ? Math.sign(prev?.bow || -a.dir) : -a.dir;
  const bow = ease(sign * (4.8 + (7.7 + 3 * along) * (1 - drape)), prev?.bow, 2.55, .245);
  const tail = ease(sign * (sweep * (17 - 12 * drape) + 2 * Math.sin(tick * .38 - 3)), prev?.tail, 1.3, .235);
  const bends = Array.from({ length: 17 }, (_, i) => {
    const u = i / 16;
    const aim = base * (1 - u) + bow * Math.sin(u * (1.95 + .29 * drape)) + u * u * tail;
    return turn ? ease(aim, prev?.bends?.[i], 4, 1 - .55 * u) : aim;
  });
  return {
    key,
    back,
    narrow: true,
    tick,
    sweepOver,
    bends,
    base,
    bow,
    tail,
    y,
    width: prev ? (prev.width + width) / 2 : width,
    dir: a.dir,
  };
}
// The sprite can outlive its pose. Keep the last painted hair geometry with it.
const lengthBands = new WeakMap<Ctx, { style?: string; matrix: DOMMatrix; bends: number[]; y: number; h: number; width: number }>();
export function lengthCovers(a: Pose, x: number, y: number) {
  const hair = a.sprite && lengthBands.get(a.sprite);
  if (!hair || hair.style !== a.illustrated) return false;
  const { matrix: m, bends } = hair;
  const band = ((y - m.f) / m.d - hair.y) / hair.h;
  if (!(band >= 0 && band < bends.length - 2)) return false;
  const i = Math.floor(band);
  const center = bends[i] + (bends[i + 1] - bends[i]) * (band - i);
  const half = lengthWidth(hair.width, i, bends.length - 1) * .38 * Math.min(1, (bends.length - 2 - band) / 2);
  return Math.abs((x - m.e) / m.a - center) <= half;
}
function lengthWidth(width: number, i: number, count: number) {
  return width * (0.8 + 0.2 * Math.sin(Math.PI * ((i + .5) / count)));
}

function amaraHair(c: Ctx, state: ReturnType<typeof amara>, im: HTMLImageElement, a: Pose, over = false) {
  const { bends, lift } = lengths(a, state.bends, .82);
  const { y, width, sweepOver, dir } = state;
  if (sweepOver !== undefined && (over ? sweepOver <= .001 : sweepOver >= .999)) return;
  c.save();
  c.scale(state.dir, 1);
  const count = 16,
    step = im.height / count,
    h = (42 - lift) / count;
  if (sweepOver !== undefined && sweepOver > .001 && sweepOver < .999) {
    // Follow the strands as they clear the nape. Both layers use the
    // same path, so only one length can cover a point on the jersey.
    const edge = (over ? -1 : 1) * dir * 58;
    c.beginPath();
    c.moveTo(edge, y - 1);
    for (let i=0; i<=count; i++) {
      const x = bends[i] + dir * width * (sweepOver * 1.44 - .58 - .28 * i / count);
      c.lineTo(x, y + i*h);
    }
    c.lineTo(edge, y + count*h);
    c.closePath();
    c.clip();
  }
  if (flatKit(a.illustrated)) clipLengths(c, bends, y, h, width);
  if (a.sprite) lengthBands.set(a.sprite, { style: a.illustrated, matrix: c.getTransform(), bends, y, h, width });
  for (let i = 0; i < count; i++) {
    const w = lengthWidth(width, i, count);
    const z = i ? 0.06 : 0;
    c.save();
    c.transform(1, 0, (bends[i + 1] - bends[i]) / h, 1, bends[i], y + i * h);
    c.drawImage(im, 0, (i - z) * step, im.width, step * (1 + z), -w / 2, -z * h, w, h * (1 + z));
    c.restore();
  }
  c.restore();
}

// Both hair and ribbons retain a screen-space trajectory independent of the reflected body.

function luana(a: Pose, prev: any, spec: Kit, ready: boolean) {
  const side = a.dir > 0 ? 'right' : 'left',
    back = a.view === 'back';
  const mood = ready || a.mood === 'roar' ? 'charged' : a.mood === 'blink' ? 'blink' : 'grin';
  const turn = back && prev && !prev.back;
  const key = back && a.quarter ? 'back_' + side : turn
    ? 'back_' + (back ? prev.side : side)
    : back
      ? 'back'
      : (a.square ? 'front' : side) + '_' + mood;

  const r = a.dir * (a.lean * 0.35 + a.tilt),
    [dx, dy] = spec[key].socket!;
  const root = [dx * Math.cos(r) - dy * Math.sin(r), dx * Math.sin(r) + dy * Math.cos(r)];
  // The hidden underside of the tie passes behind the crown before emerging.
  if (prev && !key.startsWith('back')) root[0] = ease(root[0], prev.root[0], 1.75, 0.6);
  const held = back || turn || a.square;
  const sign = held && !a.quarter ? Math.sign(prev?.bow || -1) : -a.dir;
  const sweep = clamp(a.whip, -0.25, 0.7) - a.lean * 0.35;
  const bow = ease(sign * (back ? 4 : a.action === 'run' ? 14.4 : 12), prev?.bow, 2.6, 0.29);
  const tip = ease(sign * ((back ? 5 + sweep * 6 : 14 + sweep * 18) + 2 * Math.sin(a.tick * 0.35 - 3)), prev?.tip, 2.05, 0.22);
  const base = ease((held ? 0 : sign * 2) + Math.sin(r) * 10, prev?.base, 1.55, 0.75);
  const swing = ease(sign < 0 ? 0.045 : Math.PI - 0.045, prev?.swing, 0.48, 0.39);
  // Let the two sides of the loose hair cross at different times.
  const fan = back ? .16 : clamp(1 - Math.pow(bow / 12, 2), 0, 1);
  const bends = Array.from({ length: 21 }, (_, i) => {
    const t = i / 20;
    return base * (1 - t) + bow * Math.sin(t * Math.PI) * 0.91 + tip * t * t;
  });
  return { key, fan, side, back, narrow: true, tick: a.tick, bends, base, bow, tip, swing, root, r, dir: a.dir };
}
function ribbon(c: Ctx, state: ReturnType<typeof luana>, im: HTMLImageElement, a: Pose) {
  const { swing, root, tick, key } = state;
  const u = Math.abs(Math.sin(swing)),
    flick = key.startsWith('back') ? 0 : u * u;
  c.save();
  c.scale(state.dir, 1);
  c.translate(root[0], root[1]);
  c.scale(1, 1 - 0.79 * flick);
  const flutter = a.curls ? .19 * a.curls.energy * Math.cos(2 * a.curls.stride - 1.4) + .025 * a.curls.rise.x : 0;
  c.rotate(swing + flutter + 0.095 * Math.sin(tick * 0.49));
  // The tie is fixed in rear view. A single ripple travels down the two ends.
  for (let i = 0; i < 14; i++) {
    const h = 18 / 14,
      d = im.width / 14,
      over = i ? 0.06 : 0;
    const wave = (j: number) =>
      Math.sin((0.89 - j / 14) * 4.4 + tick * 0.32) * (0.89 - j / 14) * (1.1 + 0.6 * flick);
    c.save();
    c.transform(1, (wave(i + 1) - wave(i)) / h, 0, 1, -16.02 + i * h, wave(i));
    c.drawImage(im, (i - over) * d, 0, d * (1 + over), im.height, -h * over, -2.64, h * (1 + over), 6);
    c.restore();
  }
  c.restore();
}
function luanaHair(c: Ctx, state: ReturnType<typeof luana>, im: HTMLImageElement, a: Pose) {
  const { bends, lift } = lengths(a, state.bends, 1);
  const { fan } = state;
  c.save();
  c.scale(state.dir, 1);
  const count = 20,
    step = im.height / count,
    h = (42 - lift) / count;
  for (let i = 0; i < count; i++) {
    const z = i ? 0.065 : 0,
      w = 21 + 12.5 * fan;
    const x = (j: number) => bends[j] - w * (0.48 + 0.17 * Math.exp(-j * 0.27));
    c.save();
    c.transform(1, 0, (x(i + 1) - x(i)) / h, 1, x(i), -11.2 + i * h);
    c.drawImage(im, 0, (i - z) * step, im.width, step * (1 + z), 0, -z * h, w, h * (1 + z));
    c.restore();
  }
  c.restore();
}

// The tie follows each drawing. The free end retains screen-space momentum.

function soraia(a: Pose, prev: any, spec: Kit, ready: boolean) {
  const side = a.dir > 0 ? 'right' : 'left',
    back = a.view === 'back';
  const mood = ready ? 'charged' : a.mood === 'blink' ? 'blink' : 'smirk';
  const key = back
    ? a.quarter || (prev && !prev.back)
      ? 'back_' + side
      : 'back'
    : prev?.back && !a.profile && !a.quarter
      ? 'back_' + side
      : (a.square ? 'front' : side) + '_' + mood;
  const [dx, dy] = spec[key].socket!,
    r = a.dir * (a.lean * 0.35 + a.tilt);
  const x = dx * Math.cos(r) - dy * Math.sin(r),
    y = dx * Math.sin(r) + dy * Math.cos(r);
  // Through a frontal or rear reversal, keep the loop on its incoming side.
  const held = a.square || back || key.startsWith('back');
  const sign = held && !a.quarter ? Math.sign(prev?.bow || (a.square ? 1 : -a.dir)) : -a.dir;
  const sideChange = prev && sign * prev.bow < 0;
  const open = sideChange ? 1 : Math.max(0, (prev?.open || 0) - 0.2);

  const bow = ease(sign * (back ? 4.5 : a.square ? 10.6 : 14.5), sideChange && !back ? sign * 16 : prev?.bow, 2.5, 0.32);
  const sweep = clamp(a.whip, -0.25, 0.7) - a.lean * 0.35;
  const tail = ease(sign * ((back ? 5 + sweep * 6 : 9 + sweep * 19) + 1.6 * Math.sin(a.tick * 0.38 - 3)), prev?.tail, 2.3, 0.23);
  const reverse = bow < 0;
  const bends = Array.from({ length: 21 }, (_, i) => {
    const u = clamp((i / 20 - 0.12) / 0.88, 0, 1);
    // Spread the belly out while the fine end still trails on the old side.
    const k = 1 + open * 1.4;
    const wave = Math.sin(Math.PI * u);
    const target = x * (1 - u) ** 2 + bow * wave * (0.87 + open * 0.075) + tail * u ** (1 + k);
    if (!prev || open < 0.5) return target;
    const f = clamp((u - 0.44) / 0.56, 0, 1);
    const hold = f * f * (3 - 2 * f) * open * 0.38;
    return target * (1 - hold) + prev.bends[i] * hold;
  });
  return { key, back, open, reverse, narrow: true, tick: a.tick, bends, bow, tail: bends[20], y, x, dir: a.dir };
}
function soraiaHair(c: Ctx, state: ReturnType<typeof soraia>, im: HTMLImageElement, a: Pose) {
  const { bends, lift } = lengths(a, state.bends, .78, .12);
  const { y, reverse } = state;
  c.save();
  c.scale(state.dir, 1);
  const count = 20,
    step = im.height / count,
    h = (33 - lift) / count;
  // Follow the painted curve from the elastic to its ends.
  function center(i: number) {
    const u = i / count;
    if (reverse) return u < 0.125 ? 0.823 : u < 0.405 ? 0.823 - (u - 0.125) * 1.55 : 0.389 + (u - 0.405) * 0.63;
    return u < 0.12 ? 0.23 : u < 0.5 ? 0.23 + (u - 0.12) * 0.88 : 0.565 - (u - 0.5) * 0.78;
  }
  for (let i = 0; i < count; i++) {
    const z = i ? 0.055 : 0,
      X = (j: number) => bends[j] - 13 * center(j);
    c.save();
    c.transform(1, 0, (X(i + 1) - X(i)) / h, 1, X(i), y + (i - .12 * count) * h);
    c.drawImage(im, 0, (i - z) * step, im.width, step * (1 + z), 0, -z * h, 13, h * (1 + z));
    c.restore();
  }
  c.restore();
}

// Piecewise cubic Hermite in the local direction of the new bow.
// A crest, a reversal through the neck and a trailing tip.
function profile(i: number, knots: number[][]) {
  for (let k = 1; k < knots.length; k++) {
    const [a, x, s] = knots[k - 1],
      [b, y, t] = knots[k];
    if (i > b) continue;
    const h = b - a,
      u = (i - a) / h;
    return x + (y - x) * u * u * (3 - 2 * u) + h * u * (1 - u) * (s * (1 - u) - t * u);
  }
  return knots[knots.length - 1][1];
}
function volume(pose: ReturnType<typeof soraia>, prev: any) {
  const age = pose.open === 1 ? 0 : (prev?.age ?? 3) + 1;
  if (age > 2 || pose.back) return pose;
  // Keep the unmodified simulation for the next tick. Only the turn drawings change.
  const sign = Math.sign(pose.bow);
  const root = sign * pose.bends[3],
    tip = sign * pose.tail;
  // Preserve bands 0 through 3 around the tie. Hide the first crossing behind the
  // shoulders. The second painting has more clearance below the raised arm.
  const shape =
    age === 0
      ? [
          [3, root, 0.95],
          [6, root + 1.6, 0],
          [10, root - 2.1, -1.15],
          [16, tip - (pose.reverse ? 1.7 : 4.2), 0],
          [20, tip, 1.1],
        ]
      : [
          [3, root, 1],
          [6.9, root + 2, 0],
          [11, root - 0.8, -1.15],
          [18, tip, -0.45],
          [20, tip, 0.2],
        ];
  const bends = pose.bends.map((x, i) => {
    if (i === 20) return x;
    if (i <= 3) return x;
    if (age < 2) return sign * profile(i, shape);
    const t = clamp((i - 5) / 14, 0, 1);
    const hanging =
      pose.bends[3] +
      (pose.tail - pose.bends[3]) * t * t * (3 - 2 * t) -
      sign * (pose.reverse ? 0.6 : 2.6) * Math.sin(Math.PI * ((i - 3) / 17));
    return x + (hanging - x) * 0.36;
  });
  return { ...pose, bends, source: pose, age };
}

export const paintedPower: Painter = (a, prev, kit, ready) => {
  // The rig mirrors the body. Undo it after rotating to use each painted facing.
  function head(c: Ctx, key: string) {
    c.save();
    c.rotate(a.lean * 0.35 + a.tilt);
    c.scale(a.dir, 1);
    const tile = kit[key];
    c.drawImage(
      tile.image,
      -tile.pivotX * tile.rigWidth,
      -tile.pivotY * tile.rigHeight,
      tile.rigWidth,
      tile.rigHeight,
    );
    c.restore();
  }
  switch (a.illustrated) {
    case 'amara_okafor': {
      const state = amara(a, prev, ready);
      return { state, head: (c) => head(c, state.key),
        splitLocks: state.sweepOver !== undefined,
        hair: c => amaraHair(c, state, kit.lengths.image, a),
        frontHair: state.sweepOver !== undefined ? c => amaraHair(c, state, kit.lengths.image, a, true) : undefined };
    }
    case 'soraia_vance': {
      const state = volume(soraia(a, prev?.source ?? prev, kit, ready), prev);
      return {
        state,
        head: (c) => head(c, state.key),
        hair: (c) => soraiaHair(c, state, kit[state.reverse ? 'pony_right' : 'pony'].image, a),
      };
    }
    case 'luana_ferraz': {
      const state = luana(a, prev, kit, ready);
      const rear = state.key.startsWith('back');
      return {
        state,
        head(c) {
          head(c, state.key);
          if (rear) ribbon(c, state, kit.ribbon.image, a);
        },
        hair(c) {
          luanaHair(c, state, kit.lengths.image, a);
          if (!rear) ribbon(c, state, kit.ribbon.image, a);
        },
      };
    }
  }
};
