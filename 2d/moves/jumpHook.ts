import type { Arm, Leg } from '../body';
import type { ActionPoseResult, WebActionPoseInput } from './actionPoses';

// Native HookS / (HookS + FollowS). Hold the extension over the apex so
// a 15 Hz drawing on either side of release still reads as a sky hook.
const release = 23 / 37;
const takeoff = .286, touchdown = .894;
export function hookLift(phase: number): number {
  const t = Math.max(0, Math.min(1, (phase - takeoff) / (touchdown - takeoff)));
  return 4 * 22 * t * (1 - t);
}

// Arm angles are measured outwards from vertical. Interpolating rotations
// keeps the elbow and wrist on separate arcs through the overhead sweep.
type Key = [
  phase: number, hip: number, lean: number, upper: number, forearm: number, palm: number,
  shieldUpper: number, shieldForearm: number,
];
const keys: Key[] = [
  [0, -38, -.13, 135, 53, 1.1, 133, 48],
  [.17, -31, -.22, 144, 67, 1.36, 124, 38],
  [takeoff, -46, -.12, 109, 56, 1.22, 108, 21],
  [.43, -48, -.1, 67, 38, .96, 106, 14],
  [.55, -48, -.11, 23, 10, .42, 111, 21],
  [release, -48, -.09, 8, -5, -.37, 114, 20],
  [.71, -47, -.04, 6, -18, -1.13, 120, 29],
  [.81, -45, .04, 38, -12, -1.16, 135, 58],
  [touchdown, -40, .08, 84, 12, -.49, 144, 76],
  [.95, -37, .11, 119, 42, .55, 148, 81],
  [1, -38, .08, 145, 61, 1.03, 147, 74],
];

export function jumpHook(input: WebActionPoseInput): ActionPoseResult {
  const phase = Math.min(1, Math.max(0, input.phase));
  let i = 1;
  while (i < keys.length - 1 && phase > keys[i][0]) i++;
  const a = keys[i - 1], b = keys[i];
  const u = (phase - a[0]) / (b[0] - a[0]);
  const t = u * u * (3 - 2 * u);
  const mix = (x: number, y: number) => x + (y - x) * t;
  const value = (n: 1|2|3|4|5|6|7) => mix(a[n], b[n]);
  const hand = input.side || 1;
  const sign = input.view === 'front' ? -hand : hand;
  const profile = input.view === 'side';
  const hip = value(1), lean = sign * value(2), twist = profile ? .79 : .94;
  const rad = Math.PI / 180;
  function arm(shoot: boolean): Arm {
    const dir = shoot ? sign : -sign;
    const socket = dir * 12 * twist;
    const sx = socket * Math.cos(lean) + 25 * Math.sin(lean);
    const sy = hip + socket * Math.sin(lean) - 25 * Math.cos(lean);
    const upper = value(shoot ? 3 : 6) * rad, fore = value(shoot ? 4 : 7) * rad;
    const ex = sx + dir * 18 * Math.sin(upper), ey = sy - 18 * Math.cos(upper);
    return [ex, ey, ex + dir * 19 * Math.sin(fore), ey - 19 * Math.cos(fore),
      shoot ? (phase >= release && phase < .88 ? 'flick' : 'open') : 'fist',
      dir * (shoot ? value(5) : .35)];
  }
  // Both feet push off from the same stance. The legs lengthen together
  // and stay extended through the apex, independent of the shooting hand.
  function leg(k: number): Leg {
    const airborne = hookLift(phase) / 22;
    const socket = k * (profile ? 4 : 7);
    const ankle = k * (15 - 5 * airborne);
    const compression = Math.max(0, (hip + 48) / 17);
    const bend = (profile ? 11 : k * (phase > release ? 8 : 14)) * Math.sqrt(compression);
    return [(socket + ankle) / 2 + bend, (hip - 1) / 2 - (profile ? k * 3 * compression : 0),
      ankle, -5, airborne * .28];
  }
  return {
    hip, lean, twist, tilt: -.14 * sign, squish: .006 * Math.max(0, hip + 38),
    mood: 'focus', ballHand: hand < 0 ? 'left' : 'right',
    rear: arm(sign > 0), front: arm(sign < 0),
    left: leg(-1), right: leg(1),
  };
}
