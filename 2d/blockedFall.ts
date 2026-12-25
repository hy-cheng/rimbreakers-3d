import type { CourtCamera } from '../court';
import type { Pose } from '../cartoonRig';
import type { Arm, Leg, Point } from './body';
import { EWebAction as A, type MatchState, type PlayerState } from '../../sim/types';
import { ease as fallEase } from './easing';
import { paintedFootDirection, turnShoes } from './illustratedFootwear';

type Fall = {
  id: string; slot: number; mode: string; time: number; down?: number; exit?: number; open?: boolean;
  hold: number; from: Pose;
};
const falls = new WeakMap<CourtCamera, Fall>();

// The last shot drawing can use a separately aligned pair of knees.
export function rememberBlockedFeet(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose) {
  const track = falls.get(cam);
  if (track?.slot === p.index && track.time === s.live && track.down === undefined) track.from = a;
}
const into = (x: number, y: number, u: number) => x + u * (y - x);

// A swatted gather goes directly from both arms up to Down. Its action
// clock is held at zero until the defender completes the interruption.
export function blockedFall(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose,
  joint: (a: Pose, x: number, y: number) => Point, balance: (a: Pose, p: PlayerState, armsOnly?: boolean) => void) {
  const st = s.stop;
  const hit = st?.kind === 'block' && st.victim === p.index && !st.shot;
  const track = falls.get(cam);
  if (!a.illustrated || (!hit && track?.slot !== p.index)) return;
  if (hit && !p.down && st.age < st.hit && p.actionId === A.ShotGather) {
    falls.set(cam, { id: p.id, slot: p.index, mode: cam.getCameraMode(), time: s.live, hold: st.duration - st.hit, from: a });
    return;
  }
  if (!track || track.slot !== p.index || track.id !== p.id || track.mode !== cam.getCameraMode() ||
    s.live < track.time || s.live - track.time > .11 || p.air || p.z > .01 || p.actionPartner >= 0) return;
  const down = p.actionId === A.Down && p.down > 0;
  if (hit && down) track.down = p.actionSerial;
  if (track.down === undefined) return;
  if (down && track.down !== p.actionSerial) return;
  if (!down) {
    if (p.actionId > A.Sprint || p.stun || p.hold) return;
    track.exit ??= s.live;
  }
  track.time = s.live;
  const out = track.exit === undefined ? 0 : fallEase((s.live - track.exit + .016) / .125);
  if (out >= 1) { falls.delete(cam); return; }
  const t = hit ? Math.max(0, st.age - st.hit) : down ? track.hold + p.actionAge : 1.1;
  const key = (at: number, span: number) => fallEase((t - at) / span);
  const old = track.from, flip = a.dir * old.dir;
  const drop = key(.023, .275), bounce = key(.298, .06) * (1 - key(.358, .08));
  // Read the chest at floor contact, once. On a face-on fall keep the
  // bracing shoulder clear until the other player has crossed the foreground.
  if (t >= .33) track.open ??= a.view === 'front';
  const step = key(.36, .28), rise = key(.49, .53);
  const rollUp = track.open ? key(.52, .418) : key(.47, .37);
  const press = track.open ? key(.62, .24) * (1 - key(.86, .163)) : key(.42, .36) * (1 - key(.78, .23));
  const weight = drop * (1 - rise);
  const drift = 12 * weight + 1.45 * bounce;
  const body = (x: number, y: number) => into(x, y, out);
  const b: Pose & { jabStance: number } = {
    ...a, density: 0, shutter: undefined, grip: undefined, ballHand: undefined, spine: undefined,
    // Fade the planted gathering knee into the folded leg during impact.
    action: t < .14 ? old.action : a.action, jabStance: 1 - key(0, .135),
    x: a.x - old.dir * drift * a.scale,
    squish: body(into(old.squish, 0, drop) + .04 * bounce, a.squish),
    hip: body(into(into(old.hip, -6.85, drop) - 2.4 * bounce - 1.5 * step, -36.5, rise), a.hip),
    lean: body(flip * (into(old.lean, -.98, key(0, .315)) * (1 - rollUp) + .38 * press - .06 * rise), a.lean),
    tilt: body(flip * into(old.tilt, .37 * weight - .18 * press, key(.015, .2)), a.tilt),
    twist: body(into(old.twist, .92 - .18 * weight, key(0, .19)), a.twist),
  };
  const aim = rise ? (paintedFootDirection(a, 1) + paintedFootDirection(a, -1)) * .5 : 0;
  // While seated the shoes follow the bent legs through a camera turn.
  if (track.mode === '2k' && drop > .15 && t < .64) {
    turnShoes(b, flip * (a.view === 'back' ? 2.05 : 1.1));
  }
  // Catch weight on one palm. Fold one knee, letting only the unloaded
  // heel swing. The planted foot stays in court space as the pelvis moves.
  for (const side of [-1, 1] as const) {
    const hand = side * flip, brace = hand < 0;
    const leg = side < 0 ? 'left' : 'right', first = brace ? old.left : old.right;
    const tuck = brace ? key(.055, .21) : 0;
    const set = brace ? key(.43, .28) : key(.58, .24);
    const roll = 4 * set * (1 - set) + 3 * tuck * (1 - tuck);
    const planted = into(into(first[2], -5.4, tuck), brace ? -13 : 15, set);
    const x = planted + drift;
    const fold = brace ? 1.2 : 10.5;
    const knee = into(first[0], fold + drift * .63, drop);
    const readyKnee = hand * (brace ? 9.3 : 10.2) + flip * aim * 5.6;
    const v: Leg = [
      body(flip * into(knee, readyKnee, rise), a[leg][0]),
      body(into(into(first[1], brace ? -22.4 : -23, drop), -21, rise) - 2.7 * roll, a[leg][1]),
      body(flip * x, a[leg][2]),
      body(into(first[3], -5, drop) - 3 * roll, a[leg][3]),
      body(flip * into(first[4], brace ? .16 * roll : -.16 * weight, drop), a[leg][4]),
    ];
    b[leg] = v;

    // Arc the hands from the live shooting sockets to the floor. Rotate
    // the reach around each shoulder so it cannot cut through the torso.
    const limb = side < 0 ? 'front' : 'rear', from = brace ? old.front : old.rear;
    const [sx, sy] = joint(b, side * 8.6, -22), [ox, oy] = joint(old, hand * 8.6, -22);
    const sweep = brace ? key(0, .29) : key(.044, .355);
    const ready = brace ? key(.49, .525) : key(.44, .45);
    const wx = into(brace ? -48 + drift : 16 - 14 * weight, brace ? -13 : 25, ready);
    const wy = into(brace ? -4.2 : -48 + 4 * bounce, brace ? -52 : -50, ready);
    const dx0 = hand * (from[2] - ox), dy0 = from[3] - oy;
    const dx1 = side * (flip * wx - sx), dy1 = wy - sy;
    const angle = into(Math.atan2(dy0, dx0), Math.atan2(dy1, dx1), sweep);
    const r = into(Math.hypot(dx0, dy0), Math.min(33, Math.hypot(dx1, dy1)), sweep);
    const ux = side * Math.cos(angle), uy = Math.sin(angle);
    const bend = brace ? into(1, 7, key(0, .32)) - 14 * key(.61, .37) : -8 * key(.045, .24);
    const arm: Arm = [
      into(flip * from[0], sx + ux * r * .47 + side * uy * bend, key(0, .117)),
      into(from[1], sy + uy * r * .47 - side * ux * bend, key(0, .117)), sx + ux * r, sy + uy * r, 'open', 0];
    for (const i of [0, 1, 2, 3] as const) arm[i] = body(arm[i], a[limb][i]);
    arm[5] = Math.atan2(arm[3] - arm[1], arm[2] - arm[0]) + Math.PI * .5;
    b[limb] = arm;
  }
  balance(b, p, true);
  return b;
}
