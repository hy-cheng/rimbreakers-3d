import { ease as ramp } from './easing';
import type { MatchState, PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { Pose } from '../cartoonRig';
import type { Arm, Point } from './body';
import { blendArm } from './poseBlend';

const mix = (x: number, y: number, u: number) => x + (y - x) * u;

// The ball follows the stop clock, including the held frame at impact.
// Keep the offensive player's feet and elevation on the simulation track.
export function stopVictim(cam: CourtCamera, s: MatchState, p: PlayerState, a: Pose,
  joint: (pose: Pose, x: number, y: number) => Point,
  balance: (arm: Arm, x: number, y: number, wx: number, wy: number, limit: number) => void): Pose | undefined {
  const stop = s.stop;
  if (!stop || p.index !== stop.victim || stop.kind === 'dive') return;
  const { age, hit, duration, shot } = stop;
  const after = age - hit;
  const high = stop.kind === 'block' || stop.kind === 'catch';
  const decay = Math.min(.16, (duration - hit) * .45);
  const recover = ramp((after - decay) / Math.max(.001, duration - hit - decay));
  const weight = ramp(age / (high ? .16 : .11)) * (1 - recover);
  if (!weight) return;
  const pull = ramp(after / .13);
  const recoil = pull * (1 - ramp((after - .13) / .22));
  const gather = ramp(age / hit);
  const b: Pose = { ...a, density: 0, shutter: undefined, grip: undefined, ballHand: undefined,
    ballX: undefined, ballY: undefined, front: [...a.front], rear: [...a.rear] };
  const contact = cam.project(stop.contactX, stop.contactY, stop.contactZ);
  const anchor = after > 0 ? contact : cam.project(s.ballX, s.ballY, s.ballZ);
  const bx = (anchor.x - a.x) * a.dir / (a.scale * (1 + .6 * a.squish));
  const by = (anchor.y - a.y) / (a.scale * (1 - a.squish));
  // Use the contact side for the full move so the hands cannot swap
  // when the gather passes the centreline.
  const side = (contact.x - a.x) * a.dir < -3 * a.scale ? -1 : 1;
  const lean = high ? .08 * gather - .28 * recoil : .24 - .47 * recoil;
  b.lean = mix(a.lean, side * lean, weight);
  b.tilt += (a.lean - b.lean) * .62 - side * .1 * recoil * weight;
  if (after > 0 && after < .2) b.mood = 'shock';
  if (!shot && after <= 0) {
    b.ballX = bx;
    b.ballY = by;
  }
  for (const sign of [-1, 1]) {
    const key = sign < 0 ? 'front' : 'rear';
    const lead = sign === side;
    const release = ramp(after / (lead ? .125 : .105));
    const [sx, sy] = joint(b, sign * 8.6, -22);
    // A shot already in flight keeps its follow-through. The guide hand
    // comes down first. A blocked gather instead breaks both hands apart.
    let wx = bx + sign * (high ? 5.4 : 6);
    let wy = by + (lead ? 3 : 1);
    if (shot) {
      wx = sx + side * (lead ? 12 : 7);
      wy = sy - (lead ? 30 : 15) + gather * (lead ? 4 : 11);
    }
    const spread = high ? (lead ? 24 : 16) : (lead ? 17 : 12);
    const tx = sx + sign * (spread - 6 * pull);
    const ty = sy + (high ? (lead ? -19 : -6) + 17 * pull : 4 + 9 * pull);
    wx = mix(wx, tx, release);
    wy = mix(wy, ty, release);
    const reach = Math.min(1, 34.8 / Math.max(.001, Math.hypot(wx - sx, wy - sy)));
    wx = mix(sx, wx, reach);
    wy = mix(sy, wy, reach);
    const arm = b[key];
    arm[0] = mix(sx, wx, .45) + sign * (high ? 6 : 9);
    arm[1] = mix(sy, wy, .5) + (high ? 8 : 11);
    arm[2] = wx;
    arm[3] = wy;
    arm[4] = shot && lead && after <= 0 ? 'flick' : 'open';
    balance(arm, sx, sy, wx, wy, 17.8);
    arm[5] = Math.atan2(wy - arm[1], wx - arm[0]) + Math.PI / 2;
    blendArm(a[key], arm, weight);
    balance(arm, sx, sy, arm[2], arm[3], 18);
  }
  return b;
}
