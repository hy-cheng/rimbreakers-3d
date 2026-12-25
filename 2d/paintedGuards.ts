import { flatKit, clipLengths, turnFringe } from './flatKit';
import type { Painter } from './paintedTypes';

import { runningCurls } from './rubyHair';

const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(x, hi));

function ease(value: number, old: number | undefined, step: number, rate: number) {
  return old === undefined ? value : old + clamp((value - old) * rate, -step, step);
}

export const paintedGuards: Painter = (a, prev, kit, ready) => {
  const { dir, tick, square, illustrated } = a;
  const side = dir > 0 ? 'right' : 'left';
  const back = a.view === 'back';
  const view = back ? 'back' : square ? 'front' : side;
  const blink = a.mood === 'blink';
  const rotation = a.lean * .35 + a.tilt;
  const pose = { tick, side, square, back, view };

  function portrait(key: string) {
    const tile = kit[key];
    if (!tile) return;
    const { image, pivotX, pivotY, rigWidth, rigHeight } = tile;
    return {
      state: { ...pose, key },
      head(c: CanvasRenderingContext2D) {
        c.rotate(rotation);
        if (illustrated === 'freya_lindqvist' && kit['back_' + side]) {
          const mood = ready ? (blink ? 'chargeblink' : 'charge') : blink ? 'blink' : 'grin';
          const draw = (name: string) => {
            const t = kit[name];
            c.save(); c.scale(dir,1);
            c.drawImage(t.image,-t.pivotX*t.rigWidth,-t.pivotY*t.rigHeight,t.rigWidth,t.rigHeight);
            c.restore();
          };
          if (kit[side+'_'+mood] && turnFringe(c, a, () => draw(side+'_'+mood), () => draw('back_'+side))) return;
        }
        // Undo the rig reflection after rolling so the painted details keep their side.
        c.scale(dir, 1);
        c.drawImage(image, -pivotX * rigWidth, -pivotY * rigHeight, rigWidth, rigHeight);
      },
    };
  }

  if (illustrated === 'tala_dizon' || illustrated === 'freya_lindqvist') {
    if (prev && back && !prev.back && !a.quarter) return portrait('back_' + prev.side);
    if (back) return portrait(a.quarter ? 'back_' + side : 'back');
    if (illustrated === 'tala_dizon') {
      const charged = ready || a.mood === 'roar';
      const mood = charged ? (blink ? 'chargeblink' : 'charged') : blink ? 'blink' : 'smirk';
      const held = prev?.side === side && !prev.square;
      if (view === 'left' && held && mood === 'smirk' && a.action === 'pass') return portrait('deep_smirk');
      return portrait(view + '_' + mood);
    }
    const mood = ready ? (blink ? 'chargeblink' : 'charge') : blink ? 'blink' : 'grin';
    const shallow = (prev?.view === 'front' && view === 'left') || (prev?.view === 'left' && view === 'front');
    return portrait(shallow && mood === 'grin' ? 'shallow_grin' : view + '_' + mood);
  }

  if (illustrated !== 'mina_takahashi' && illustrated !== 'camille_laurent') return;
  const mina = illustrated === 'mina_takahashi';
  const idle = a.action === 'idle';
  const charged = ready || (mina && a.mood === 'roar');
  const mood = charged ? 'charged' : blink ? (idle ? 'blink_idle' : 'blink') : idle ? 'idle' : mina ? 'grin' : 'focus';
  // Hold the cheek and ear on a diagonal. Bridge a direct profile-to-rear
  // cut with the same drawing before settling to the centred nape.
  const rearAngle = back && a.quarter ? side
    : back && prev && !prev.back && !prev.square ? prev.side : undefined;
  const face = portrait(rearAngle ? 'back_' + rearAngle : back ? 'back' : view + '_' + mood);
  if (!face) return;
  // Camille's painted lengths must keep their own swing across this turn.
  if (mina) return face;
  const image = kit.lengths?.image;
  if (!image) return;

  // Camille's lengths follow the crown in screen space, trailing through turns.
  // A curtain of long hair takes time to follow the shoulders. Use
  // the continuous bearings on either side of each portrait change.
  const turn = a.action === 'guard' ? a.paintTurn : undefined;
  const depth = turn ? -.62 * Math.sin(turn.body) - .38 * Math.sin(turn.head) : 0;
  const phase = clamp((depth - .13) / .66, 0, 1);
  const behind = phase * phase * (3 - 2 * phase);
  const sweepOver = turn ? ease(behind,prev?.sweepOver,.14,.42) : undefined;
  const drape = sweepOver ?? (back ? 1 : 0);
  const along = turn ? Math.abs(Math.cos(turn.head)) : a.profile ? 1 : 0;
  const dx = -1.65 * along + (1.65 * along - 1) * drape;
  const x = dir * (Math.cos(rotation) * dx + Math.sin(rotation) * 8.75);
  const y = Math.sin(rotation) * dx - Math.cos(rotation) * 8.75;
  const sweep = clamp(a.whip, -.25, .7) - a.lean * .35;
  const base = ease(x, prev?.base, 1.55, .78);
  const bow = ease(-dir * (4.5 + (8 + 3 * along) * (1 - drape)), prev?.bow, 2.55, .245);
  const tail = ease(-dir * (sweep * (17 - 12 * drape) + 2 * Math.sin(tick * .38 - 3)), prev?.tail, 1.3, .235);
  const targetWidth = 17 + (2 - 3 * along) * (1 - drape);
  const width = ((prev?.width ?? targetWidth) + targetWidth) / 2;
  const count = 16;
  const bends = Array.from({ length: count + 1 }, (_, i) => {
    const u = i / count;
    const target = base * (1 - u) + bow * Math.sin(u * 1.95) + u * u * tail;
    // Let the ends trail through the shoulder crossing, keeping the root
    // attached to the crown when the body changes direction.
    return ease(target, prev?.bends?.[i], 4, 1 - .55 * u);
  });
  // Fine, loose strands lag an extra half-beat at the tips. Keep the
  // undisturbed bends for turns so the wind cannot accumulate.
  const m = a.curls;
  const beat = m && runningCurls(m, clamp(bow / (back ? 5 : 13), -1, 1));
  const lift = m && beat ? clamp(m.rise.x + .7 * beat.lift + .3 * beat.end + m.tip.x, -4, 11) : 0;
  const flow = m && beat ? bends.map((x, i) => {
    const t = i / count;
    const body = (m.fan.x + beat.fan) * Math.sin(Math.PI * t);
    const tip = (back ? 0 : .38 * bow * m.energy) + .65 * (m.curl.x + beat.curl) + .35 * (m.lock.x + beat.lock);
    return x + (back ? .42 : .85) * (body + tip * t * t);
  }) : bends;
  function lengths(c: CanvasRenderingContext2D, over: boolean) {
    c.scale(dir, 1);
    const step = image.height / count, h = (42 - lift) / count;
    if (sweepOver !== undefined) {
      // Complementary curved cuts follow the strands. The upper
      // lengths roll over the nape before the ends cross the shirt.
      if (over ? sweepOver < .001 : sweepOver > .999) return;
      if (sweepOver > .001 && sweepOver < .999) {
        const edge = (over ? -1 : 1) * dir * 58;
        c.beginPath();
        c.moveTo(edge, y - 1);
        for (let i=0; i<=count; i++) {
          const u=i/count;
          const x = flow[i] + dir*width*(sweepOver*1.44-.58-.28*u);
          c.lineTo(x, y + i*h);
        }
        c.lineTo(edge, y + count*h);
        c.closePath();
        c.clip();
      }
    }
    if (flatKit(illustrated)) clipLengths(c, flow, y, h, width);
    for (let i = 0; i < count; i++) {
      const t = (i + .5) / count;
      const w = width * (.8 + .2 * Math.sin(Math.PI * t));
      const overlap = i ? .06 : 0;
      c.save();
      c.transform(1, 0, (flow[i + 1] - flow[i]) / h, 1, flow[i], y + i * h);
      c.drawImage(image, 0, (i - overlap) * step, image.width, step * (1 + overlap),
        -w / 2, -overlap * h, w, h * (1 + overlap));
      c.restore();
    }
  }
  return {
    ...face,
    head: !turn || !kit.side || !kit['back_' + side] ||
        (Math.abs(turn.headCell) !== 2 && Math.abs(turn.headCell) !== 3) ? face.head
      : (c: CanvasRenderingContext2D) => {
        c.rotate(rotation);
        // Draw a true profile through the near quarter. Let the fringe
        // cover cheek and eye before landing on the rear portrait.
        const u = clamp((-.10 - Math.sin(turn.head)) / .52, 0, 1);
        const cut = -8.8 + 17.5 * u;
        if (u < 1) {
          c.save();
          c.beginPath();
          c.rect(cut-.3,-20,20,30);
          c.clip();
          c.drawImage(kit.side.image, -8.2, -15.82, 16.45, 19.74);
          c.restore();
        }
        if (u > 0) {
          c.beginPath();
          c.moveTo(-14,-18);
          c.lineTo(cut+1.6,-18);
          c.quadraticCurveTo(cut+1.2,-11,cut+.25,-8);
          c.bezierCurveTo(cut-1,-5,cut+1,-2,cut+.2,6);
          c.lineTo(-14,6);
          c.closePath();
          c.clip();
          c.scale(dir,1);
          c.drawImage(kit['back_' + side].image,-10,-17.28,20,24);
        }
      },
    splitLocks: !!turn,
    state: { ...face.state, base, bow, tail, width, bends, sweepOver },
    hair: c => lengths(c, false),
    frontHair: turn ? c => lengths(c, true) : undefined,
  };
};

