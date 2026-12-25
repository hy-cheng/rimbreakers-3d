import type { Leg } from './body';
import { ease } from './easing';

// All clips share the same loaded stance at the splice. Blend compact guard
// and broad centre stances through the wing so no height threshold pops.
export function tripleFootwork(id: string, t: number, view: 'front' | 'side' | 'back',
  dir: number, height = 1) {
  const guard = ease((1 - height) / .14);
  const big = ease((height - 1.035) / .14);
  const profile = view === 'side';
  const drive = id === 'TT_Go_L' || id === 'TT_Go_R';
  const jab = id === 'TT_Jab_L' || id === 'TT_Jab_R';
  const pump = id === 'TT_Pump';
  const ramp = (a: number, b: number) => ease((t - a) / (b - a));
  const pulse = (a: number, b: number, c: number, d: number) => ramp(a, b) - ramp(c, d);
  const stance = 17 + 1.3 * big - .8 * guard;
  const rest = -39 + 1.7 * guard - .6 * big;
  // Load over the pivot before opening the other shoe. A jab lands before
  // the deepest point of the dip and takes weight off before returning.
  const load = jab || drive ? pulse(0, .16, .17, .35) : 0;
  const plant = jab ? pulse(.23, .43, .49, .81) : drive ? ramp(.24, .55) : 0;
  const push = drive ? ramp(.57, 1) : 0;
  const settle = jab ? pulse(.76, .88, .88, 1) : 0;
  const dip = pump ? pulse(0, .16, .17, .37) + .7 * pulse(.62, .78, .8, 1) : 0;
  const rise = pump ? pulse(.16, .41, .55, .79) : 0;
  const breathe = id === 'TT_Hold' ? Math.sin(t * Math.PI) ** 2 : 0;
  const hip = rest + 1.65 * breathe + 4 * load + (5.5 + guard - big) * plant
    + 1.3 * settle - 7 * push + 4.8 * dip - (6.7 + .7 * guard - .9 * big) * rise;

  // Travel only while airborne. A guard takes a sharper first step, a big
  // keeps a lower shoe and a wider base. The jab is shorter than the drive.
  const land = (drive ? .51 : .39) + .025 * (big - guard);
  const advance = jab || drive ? ramp(.14, land) : 0;
  const retract = jab ? ramp(.55, .86) : 0;
  const arc = (u: number) => 4 * u * (1 - u);
  const lift = (4.3 + guard - .6 * big) * (arc(advance) + .8 * arc(retract));
  const distance = (drive ? 11 : 7.4) + 1.2 * guard - .8 * big;
  function leg(k: -1 | 1): Leg {
    const free = k === dir;
    // The ball leaves the hand at .57. Then roll the pivot heel up first,
    // pulling the trailing shoe forward under the pelvis in profile.
    const recover = drive && !free ? ramp(.64, 1) : 0;
    const x = k * (stance + (free ? distance * (advance - retract) : 0)
      - recover * (profile ? 14 : 5));
    const y = -5 - (free ? lift : 11 * push);
    const hx = k * (profile ? 4 : 6), hy = hip + 3;
    const dx = x - hx, dy = y - hy;
    const tilt = free ? k * .04 * lift : (profile ? .54 : .14 * k) * push;
    if (!profile) {
      // Depth flexion shortens the projected thigh. Keep the loaded knee in
      // the hip-to-shoe corridor, including when the free shoe returns.
      const flex = ease((32 - dy) / 15);
      return [hx + .62 * dx, hy + (.47 - .11 * flex) * dy, x, y, tilt];
    }
    // Profile knees bend forward, including on the trailing leg.
    const span = Math.hypot(dx, dy);
    const bend = Math.sqrt(Math.max(0, 21 ** 2 - .25 * span ** 2)) / span;
    return [hx + dx * .5 + dy * bend, hy + dy * .5 - dx * bend, x, y, tilt];
  }
  return { hip, left: leg(-1), right: leg(1) };
}
