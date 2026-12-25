import type { Painter } from './paintedTypes';

import { runningCurls } from './rubyHair';

type Context = CanvasRenderingContext2D;
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const ease = (target: number, old: number | undefined, cap: number, gain: number) =>
  old == null ? target : old + clamp((target - old) * gain, -cap, cap);

// Overlap the source strips slightly to hide seams.
function strips(c: Context, image: HTMLImageElement, count: number, top: number,
  height: number, width: number | ((i: number) => number), pivot: number,
  offset: (i: number) => number, overlap: number, minHeightSquared = 1) {
  const step = image.height / count, h = height / count;
  let x = offset(0);
  for (let i = 0; i < count; i++) {
    const next = offset(i + 1), delta = next - x, z = i ? overlap : 0;
    const v = minHeightSquared === 1 ? h : Math.sqrt(Math.max(h * h * minHeightSquared, h * h - delta * delta));
    const w = typeof width === 'number' ? width : width(i);
    c.save();
    c.transform(1, 0, delta / v, 1, x, top);
    c.drawImage(image, 0, (i - z) * step, image.width, step * (1 + z), -pivot * w, -v * z, w, v * (1 + z));
    c.restore();
    top += v;
    x = next;
  }
}

export const paintedWings: Painter = (a, prev, kit, ready) => {
  const ruby = a.illustrated === 'sina_taufa', defne = a.illustrated === 'defne_aksoy';
  if (!ruby && !defne && a.illustrated !== 'ji_yeon_park') return;

  const { dir, tick, square } = a;
  const side = dir > 0 ? 'right' : 'left', back = a.view === 'back';
  const charged = ready || a.mood === 'roar' || (defne && a.mood === 'grin');
  const mood = charged ? (!ruby && a.mood === 'blink' ? 'chargeblink' : 'charged')
    : a.mood === 'blink' ? 'blink' : ruby && a.mood === 'grin' ? 'grin' : 'smirk';
  const turn = prev && back !== prev.back;
  const overShoulder = defne && back && prev?.back && (prev.side !== side || prev.overShoulder);
  const key: string = back && a.quarter ? 'back_' + side : turn && back ? 'back_' + prev.side
    : back ? (overShoulder ? 'back_' + side : 'back') : (square ? 'front' : side) + '_' + mood;
  const tile = kit[key], angle = a.lean * .35 + a.tilt, r = dir * angle;
  const rotate = ([x, y]: number[]) => [x * Math.cos(r) - y * Math.sin(r), x * Math.sin(r) + y * Math.cos(r)];
  const common = { key, side, back, tick, dir, r, ready, overShoulder };
  // Cancel the rig reflection to keep the painted left and right views distinct.
  const head = (c: Context) => {
    c.rotate(angle);
    c.scale(dir, 1);
    c.drawImage(tile.image, -11, defne ? -18.72 : -18.48, 22, defne ? 26 : 22);
  };

  if (ruby) {
    const root = rotate(tile.socket!);
    const motion = a.curls;
    const rearQuarter = back && !!a.quarter;
    const trail = rearQuarter ? -dir : back ? Math.sign(prev?.trail || -dir) : square ? -.89 : -dir;
    // Preserve the painted rest silhouette through a turn. Only the
    // lengths inherit inertia, never the knot or the band.
    // In rear views most of the trail points toward the
    // camera. Mirror the asymmetric curl art around the band, and let
    // the ends travel farther across the back than the upper plume.
    const mirror = back ? -trail : 1;
    const high = root[0] * mirror;
    const restFan = ease(back ? root[0] + trail * 3 : trail * 14, prev?.restFan, 4.8, .44);
    const restCurl = ease(back ? root[0] + trail * 5 : trail * 14, prev?.restCurl, 4, .35);
    const restLock = ease(restCurl, prev?.restLock, 3.6, .38);
    const wave = motion && runningCurls(motion, back ? trail : clamp(restCurl / 12, -1, 1));
    const fanDrift = (motion?.fan.x ?? 0) + (wave?.fan ?? 0) + .4 * Math.sin(tick * .31);
    const curlDrift = (motion?.curl.x ?? 0) + (wave?.curl ?? 0) + .78 * Math.sin(tick * .39 - 1.2);
    const lockDrift = (motion?.lock.x ?? 0) + (wave?.lock ?? 0) + Math.sin(tick * .32);
    const fan = mirror * (restFan + fanDrift * (back ? .32 : 1));
    const curl = mirror * (restCurl + curlDrift * (back ? .54 : 1));
    const loose = mirror * (restLock + lockDrift * (back ? .55 : 1));
    const lift = (motion?.rise.x ?? 0) + (wave?.lift ?? 0);
    const state = { ...common, root, trail, restFan, restCurl, restLock };
    const hair = (c: Context) => {
      c.scale(dir * mirror, 1);
      // Split: the loose lock lags the main wave as it crosses the shoulders.
      const lockHeight = 38 - (motion?.rise.x ?? 0) * .75 - (motion?.tip.x ?? 0) - (wave?.end ?? 0);
      strips(c, kit.lock.image, 28, root[1] - 1, lockHeight, 15.7, .5, i => {
        const t = i / 28, d = Math.sin(Math.min(1, t / .61) * Math.PI / 2);
        return high * (1 - d) + (loose + .56 * Math.sin(t * 6.2 + tick * .25)) * d;
      }, .07);
      const amount = back ? 0 : Math.exp(-Math.pow((fan + 1.5) / 9, 2)), height = 44 - lift;
      const width = (i: number) => 30 + amount * 15 * Math.pow(clamp((i / 34 - .31) / .44, 0, 1), 1.4);
      strips(c, kit.flow.image, 34, root[1] - height * .144, height, width, 0, i => {
        const t = clamp((i / 34 - .144) / .856, 0, 1);
        const f = Math.sin(Math.min(1, t / .7) * Math.PI / 2);
        const arc = high * (1 - f) + f * (fan * (1 - t * t) + curl * t * t);
        if (back) return arc - width(i) * (.708 - .235 * Math.sin(Math.PI * .5 * t));
        return arc - width(i) * (.708 - .343 * Math.sin(Math.PI * .5 * t) - .107 * t * t);
      }, .08);
    };
    return { state, head, hair };
  }

  if (defne) {
    const root = rotate(tile.socket!);
    const sign = back ? (a.quarter ? -dir : 0) : square ? 1 : -dir;
    const m = a.curls, wave = m && runningCurls(m, sign);
    const lift = clamp((m?.rise.x ?? 0) + (wave?.end ?? 0) * .78 + (m?.tip.x ?? 0), -3, 10);
    const height = 40 - lift;
    const wind = -dir * clamp(a.whip, -.3, .7);
    const bow = ease(sign * (back ? 3.5 : 14.8) + wind * (back ? .3 : 2) + Math.sin(tick * .28), prev?.bow, 3.75, .46);
    const lag = prev ? clamp(prev.tip - prev.bow, -12, 12) : 0;
    const cap = Math.abs(lag) < 8 && Math.sign(prev?.tip) !== sign ? 1.25 : 3.4;
    const tip = ease(sign * (back ? 5 : 15) + wind * (back ? 1 : 3) + 2.5 * Math.sin(tick * .34 - 2.1), prev?.tip, cap, .31);
    const state = { ...common, root, bow, tip };
    const sweep = bow + ((m?.fan.x ?? 0) + (wave?.fan ?? 0)) * (back ? .35 : .8);
    const end = tip + ((m?.lock.x ?? 0) + (wave?.curl ?? 0)) * (back ? .4 : .7);
    const hair = (c: Context) => {
      c.scale(dir, 1);
      const load = clamp((Math.abs(bow) - 11) / 3.3, 0, 1) * clamp((Math.abs(bow - tip) - 2) / 6, 0, 1);
      strips(c, kit.tail.image, 30, root[1] - .034 * height, height, 13.5, .45, i => {
        const t = clamp((i / 30 - .034) / .966, 0, 1), u = Math.sin(Math.min(1, t / .68) * Math.PI / 2);
        const k = Math.pow(t, 1.65);
        const base = root[0] * (1 - u) + u * (sweep * (1 - k) + end * k) + (end - sweep) * .53 * Math.sin(Math.PI * t) * t;
        const under = Math.sin(Math.PI * clamp((t - .42) / .72, 0, 1)) ** 2;
        const over = Math.sin(Math.PI * clamp(t / .59, 0, 1)) ** 2;
        return base + load * Math.sign(bow - tip) * (over * 2.4 - under * 6);
      }, .06, .42);
    };
    return { state, head, hair };
  }

  const root = tile.sockets!.map(rotate);
  const wind = -dir * (clamp(a.whip, -.18, .56) * 12 + (a.action === 'run' ? 5 : 0));
  const swing = back ? wind * .22 : wind * .65;
  const m = a.curls;
  const locks = root.map(([x, y], j) => {
    const sign = j ? 1 : -1, old = prev?.locks?.[j], phase = tick * .35 + j * 1.8;
    const bow = ease(sign * (back ? 4.2 : j ? 8 : 6.2) + swing * .5 + .9 * Math.sin(phase), old?.bow, 1.9, .44);
    const tip = ease(sign * (back ? 5.2 : j ? 10 : 8) + swing + 1.6 * Math.sin(phase - 1.5), old?.tip, 2.35, .27);
    return { x, y, bow, tip, front: !back && !key.startsWith('back') && !j && (square || dir > 0) };
  });
  const braids = (c: Context, over: boolean) => {
    c.scale(dir, 1);
    locks.forEach(({ x, y, bow, tip, front }, j) => {
      if (over !== front) return;
      const braid = kit[j ? 'plait_r' : 'plait_l'];
      // The two plaits swing together, with a smaller alternating kick.
      const beat = m ? m.stride - j * .36 : 0, energy = m?.energy ?? 0;
      const arc = energy * (2.6 * Math.sin(beat - 1.5) + (j ? 1 : -1) * 1.7 * Math.cos(2 * beat - 2.6));
      const drift = arc + (m?.curl.x ?? 0) * .45;
      const bounce = energy * (1 + 2.4 * Math.cos(2 * beat - 2.7)) + (m?.rise.x ?? 0) * .5;
      const h = braid.rigHeight! - clamp(bounce, -1.5, 5), py = braid.pivotY!;
      strips(c, braid.image, 18, y - py * h, h, braid.rigWidth!, braid.pivotX!, i => {
        const t = Math.max(0, (i / 18 - py) / (1 - py));
        return (1 - t) * (1 - t) * x + 2 * t * (1 - t) * bow + t * t * (tip + drift);
      }, .075, .4);
    });
  };
  return { state: { ...common, root, locks }, head, hair: c => braids(c, false), frontHair: c => braids(c, true) };
};
