import { ease } from './easing';
import { EWebAction, type MatchState, type PlayerState, PlayPhase, WebActionFlags } from '../../sim/types';
import type { Arm, Leg, Point } from './body';
import type { JointPose } from './poseBlend';

type Drawing = JointPose & {
  action: string; clip?: string; square: boolean; profile: boolean; squish: number; density: number;
};
type Foot = { x: number; floor: number; lift: number; width: number };
export type PosterEntry<T> = { from: T; at: number; start?: number; airborne?: number };
export const turnFeet = new WeakMap<Leg, Foot>();

export function posterBrace(p: PlayerState, s: MatchState) {
  return !!(p.actionFlags & WebActionFlags.Poster) && p.actionId === EWebAction.Block &&
    p.down > 0 && p.z <= .04 && s.phase === PlayPhase.Dunk && p.actionPartner === s.owner && p.team !== s.team;
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const angle = (a: number, b: number, t: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;
const hip = (a: Drawing, side: number): Point => [side * 5.625 * a.twist, a.hip + 1];

// Rotate each link independently so crossing the body never collapses a limb.
function swing(out: Arm | Leg, [x, y]: Point, a: Arm | Leg, [ax, ay]: Point, b: Arm | Leg,
  [bx, by]: Point, flip: number, t: number, from?: Foot, to?: Foot) {
  for (const i of [0, 2] as const) {
    const j = i === 0 ? 1 : 3;
    const dx = flip * ((i && from ? from.x : a[i]) - ax);
    const dy = (i && from ? from.floor - from.lift : a[j]) - ay;
    const ex = (i && to ? to.x : b[i]) - bx;
    const ey = (i && to ? to.floor - to.lift : b[j]) - by;
    const theta = angle(Math.atan2(dy, dx), Math.atan2(ey, ex), t);
    const length = mix(Math.hypot(dx, dy), Math.hypot(ex, ey), t);
    x += length * Math.cos(theta);
    y += length * Math.sin(theta);
    out[i] = x;
    out[j] = y;
    ax = a[0]; ay = a[1]; bx = b[0]; by = b[1];
  }
}

// The live overlay never feeds back into the held drawing or the Down launch.
export function posterTurn<T extends Drawing>(motion: { posterEntry?: PosterEntry<T> }, pose: T,
  p: PlayerState, s: MatchState, joint: (a: T, x: number, y: number) => Point,
  sole: (a: T, leg: Leg) => Foot,
  balance: (leg: Leg, x: number, y: number, wx: number, wy: number, limit: number) => void): T | undefined {
  const recoil = pose.clip === 'Posterized' && p.actionId === EWebAction.Down && motion.posterEntry?.airborne;
  if (!recoil && (pose.clip !== 'Posterized' || !posterBrace(p, s))) {
    if (pose.action === 'block') motion.posterEntry = { from: { ...pose }, at: s.live,
      airborne: s.phase === PlayPhase.Dunk && p.z > .04 ? p.z : undefined };
    else if (motion.posterEntry) motion.posterEntry = undefined;
    return;
  }
  const entry = motion.posterEntry;
  if (!entry || (entry.start === undefined && s.live - entry.at > .1)) return;
  entry.start ??= s.live;
  const t = recoil ? p.actionAge / .16 : (s.live - entry.start) / .267;
  if (recoil && t >= 1) return;
  const a = { ...entry.from }, b = { ...pose, density: 0 };
  const flip = a.dir * b.dir;
  const sides = [-1, 1] as const;
  for (const side of sides) {
    const key = side < 0 ? 'left' : 'right';
    // A jumping defender starts from the last painted ankle and knee.
    // Solving again against the tread would unfold the tucked leg early.
    if (!recoil) {
      const incoming: Leg = a[key] = [...a[key]];
      const shoe = sole(a, incoming);
      balance(incoming, ...hip(a, side), shoe.x, shoe.floor - shoe.lift, 24);
    }
    // Center the knee along the hip-to-sole axis without losing its bend.
    const leg: Leg = b[key] = [...b[key]];
    const foot = sole(b, leg), [x, y] = hip(b, side);
    const dx = foot.x - x, dy = foot.floor - foot.lift - y;
    const shift = .5 - ((leg[0] - x) * dx + (leg[1] - y) * dy) / (dx * dx + dy * dy || 1);
    leg[0] += dx * shift;
    leg[1] += dy * shift;
  }
  if (t >= 1) return b;
  const c = { ...b }, u = ease(t);
  if (t < .47) Object.assign(c, { view: a.view, profile: a.profile, square: a.square });
  for (const k of ['lean', 'tilt', 'twist', 'hip', 'squish'] as const)
    c[k] = mix(a[k] * (k === 'lean' || k === 'tilt' ? flip : 1), b[k], u);

  let raise = 0;
  for (const side of sides) {
    // Match by screen side even if the stored poster direction reversed.
    const source = side * flip;
    const arm = side < 0 ? 'front' : 'rear', leg = side < 0 ? 'left' : 'right';
    const hand = a[source < 0 ? 'front' : 'rear'], foot = a[source < 0 ? 'left' : 'right'];
    const v = ease((t - (side < 0 ? .08 : 0)) / .92), w = ease(t / .92);
    const reach: Arm = c[arm] = [...b[arm]];
    swing(reach, joint(c, side * 8.6, -22), hand, joint(a, source * 8.6, -22),
      b[arm], joint(b, side * 8.6, -22), flip, v);
    reach[5] = angle(hand[5] * flip, b[arm][5], v);

    const l: Leg = c[leg] = [...b[leg]];
    const from = sole(a, foot), to = sole(b, b[leg]);
    swing(l, hip(c, side), foot, hip(a, source), b[leg], hip(b, side), flip, w, from, to);
    // Hold the interpolated tread through the discrete shoe artwork change.
    raise = Math.max(raise, l[3]);
    turnFeet.set(l, { x: l[2], floor: 0, lift: -l[3], width: mix(from.width, to.width, w) });
    l[4] = angle(foot[4] * flip, b[leg][4], w);
    l[2] += mix((foot[2] - from.x) * flip, b[leg][2] - to.x, w);
    l[3] += mix(foot[3] - from.floor + from.lift, b[leg][3] - to.floor + to.lift, w);
  }
  if (raise) {
    c.hip -= raise;
    for (const limb of [c.left, c.right, c.front, c.rear]) {
      limb[1] -= raise;
      limb[3] -= raise;
    }
    for (const leg of [c.left, c.right]) turnFeet.get(leg)!.lift += raise;
  }
  return c;
}
