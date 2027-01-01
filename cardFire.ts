import type { Ctx } from './2d/ink';
import type { Charge } from './ultimateBurn';
import type { PlayerState } from '../sim/types';
import source from './cardFire.webp';

// Blender gas simulation at 60 Hz. First ignition, then a seamless stretch
// of burning paper, then the same source with the fuel shut off.
const tileW = 192, tileH = 96, columns = 10;
const intro = 24, loop = 96, out = 40;
const atlas = new Image();
atlas.decoding = 'async';
atlas.src = source;
const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');

// The charge object has the lifetime of one player in one match on one
// canvas. Read HOT only from the displayed score, after any rim rattle.
type Burn = { start: number; last: number; end?: number };
const burns = new WeakMap<Charge, Burn>();

export function fireFrame(slot: Charge, hot: boolean, seconds: number) {
  let burn = burns.get(slot);
  if (!burn && !hot) return;
  const tick = Math.round(seconds * 60);
  if (burn && (tick < burn.last || tick - burn.last > 15)) {
    burns.delete(slot);
    burn = undefined;
    if (hot) {
      burn = { start: tick - intro, last: tick };
      burns.set(slot, burn);
    }
  }
  if (hot && (!burn || burn.end !== undefined)) {
    burn = { start: tick, last: tick };
    burns.set(slot, burn);
  }
  if (!burn) return;
  burn.last = tick;
  if (hot) {
    const age = tick - burn.start;
    return age < intro ? age : intro + (age - intro) % loop;
  }
  burn.end ??= tick;
  const age = tick - burn.end;
  if (age < out) return intro + loop + age;
  burns.delete(slot);
}

// Stable fibres so the notches deepen in place as the lower corners catch.
const fibres = Float32Array.from({length: 164}, (_, i) => Math.max(0,
  .36 + .29 * Math.sin(i * .64) + .26 * Math.cos(i * 2.45) + .19 * Math.sin(i * 4.21)));

// Clip the paper before drawing it. Cutting holes afterwards would erase
// the court and any players directly underneath the HUD as well.
function clipPaper(c: Ctx, slant: number, slope: number, w: number, h: number, burn: number) {
  const point = (x: number, y: number) => c.lineTo(slant + x - slope * y, y);
  const bite = (i: number) => fibres[i] * burn;
  c.beginPath();
  c.moveTo(slant, 0);
  for (let i = 1; i <= 44; i++) point(w * i / 44, 1.45 * bite(i));
  for (let i = 1; i <= 24; i++) point(w - (1 + i / 9) * bite(i + 44), h * i / 24);
  for (let i = 1; i <= 72; i++) {
    const corner = Math.max(0, 1 - Math.min(i, 72 - i) / 13);
    point(w * (1 - i / 72), h - (3.2 + 2.1 * corner) * bite(i + 68));
  }
  for (let i = 23; i > 0; i--) point((1 + i / 9) * bite(i + 140), h * i / 24);
  c.closePath();
  c.clip();
}

// Only hot cards need a clip. Finish after the portrait and before the ink
// so the fire follows the card's opacity and never obscures its readings.
export function beginCardBurn(c: Ctx, slot: Charge, p: PlayerState, seconds: number,
  width: number, slant: number, compact = false) {
  const frame = fireFrame(slot, p.hot, seconds);
  if (frame === undefined || !atlas.naturalWidth) return;
  const still = !!reduced?.matches;
  if (still && !p.hot) return;
  const h = slot.paintedHeight!, span = width - slant;
  const slope = slant / (compact ? h : 50);
  const tile = still ? 36 : frame;
  const burn = Math.min(1, tile / 22, (intro + loop + out - tile) / 33);
  c.save();
  clipPaper(c, slant, slope, span, h, compact ? burn * .7 : burn);
  return () => {
    c.restore();
    paintFlame(c, tile, seconds, p.index, span, h, slope, slant, compact, still);
  };
}

function paintFlame(c: Ctx, tile: number, seconds: number, player: number,
  span: number, h: number, slope: number, slant: number, compact: boolean, still: boolean) {
  c.save();
  // Match the plate's slant through the stats row and the expanding tab.
  // The paper in each tile occupies (8,6)..(184,82). The rest is air.
  c.transform(1, 0, -slope, 1, slant, 0);
  const edge = Math.min(compact ? 2 : 4, span * 8 / 176);
  const margin = 176 * edge / span;
  if (still) c.globalAlpha *= .72;
  c.drawImage(atlas, tile % columns * tileW + 8 - margin, Math.floor(tile / columns) * tileH,
    176 + margin * 2, tileH, -edge, -6 * h / 76, span + edge * 2, tileH * h / 76);
  if (!still && tile < intro + loop) {
    const time = Math.round(seconds * 60), phase = .33 * time + player * 2.1;
    const alpha = c.globalAlpha;
    for (let i = 0; i < (compact ? 2 : 6); i++) {
      const period = 31 + i * 7;
      const t = (time + player * 11 + i * 17) % period / period;
      const life = t * 1.65;
      if (life >= 1 || tile < 3 + life * 18) continue;
      const inset = 2 + i % 3 * 2 + 2.1 * Math.sin(phase * .45 + i) + life * 3;
      const x = i % 2 ? span - inset : inset;
      const y = h * (.91 - life * (.76 + .1 * (i % 3)));
      c.globalAlpha = alpha * Math.sin(life * Math.PI);
      c.fillStyle = life < .43 ? '#ffebc3' : '#ff7625';
      c.fillRect(x, y, 1.1, 1.8 - life);
    }
  }
  c.restore();
}
