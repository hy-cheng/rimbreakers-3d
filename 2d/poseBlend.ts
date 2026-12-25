import type { Arm, Leg } from './body';
import type { BasketballMoveKind } from './moves/basketballMoves';

export type Action =
  | 'stun' | 'dunk' | 'release' | 'gather' | 'catch' | 'rebound' | 'block' | 'swipe'
  | 'cross' | 'pass' | 'guard' | 'contest' | 'dribble' | 'run' | 'idle';

export const poseHz = 15;

export interface JointPose {
  receiveSwing?: number;
  x?: number;
  scale?: number;
  sealStep?: { start: number; x: number };
  tick: number;
  dir: number;
  view: 'back' | 'side' | 'front';
  poseAction: Action;
  modifier: BasketballMoveKind;
  special?: string;
  hip: number;
  lean: number;
  twist: number;
  tilt: number;
  rear: Arm;
  front: Arm;
  left: Leg;
  right: Leg;
}

export interface PoseBlend {
  from: JointPose;
  start: number;
  duration: number;
  weight: number;
  pinTurn?: boolean;
}

function explosive(action: Action) {
  return action === 'dunk' || action === 'block' || action === 'stun' || action === 'swipe' || action === 'cross';
}

function duration(from: Action, to: Action) {
  if (explosive(to) || explosive(from)) return .085;
  if (to === 'contest') return .18;
  if (from === 'contest') return .205;
  return .145;
}

function mix(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

function angle(a: number, b: number, t: number) {
  const delta = b - a;
  return a + Math.atan2(Math.sin(delta), Math.cos(delta)) * t;
}

function joints(from: Arm | Leg, to: Arm | Leg, t: number) {
  to[0] = mix(from[0], to[0], t);
  to[1] = mix(from[1], to[1], t);
  to[2] = mix(from[2], to[2], t);
  to[3] = mix(from[3], to[3], t);
}

export function blendArm(from: Arm, to: Arm, t: number, minY = -Infinity, contest = false) {
  // Once a defender loses the threat, clear the head on the first drawing.
  // Bring the elbow along with the wrist, then ease down into the shuffle.
  if (from[3] < minY && to[3] > from[3]) {
    t = Math.max(t, Math.min(1, (minY - from[3]) / (to[3] - from[3])));
  }
  // Carry the rising forearm around the shoulder instead of folding it
  // against the jersey at the midpoint of a long vertical reach.
  const arc = contest ? Math.abs(to[3] - from[3]) * .6 * t * (1 - t) : 0;
  joints(from, to, t);
  to[0] += arc * .45;
  to[2] += arc;
  if (t < .45) to[4] = from[4];
  to[5] = angle(from[5], to[5], t);
}

function leg(from: Leg, to: Leg, t: number) {
  joints(from, to, t);
  to[4] = angle(from[4], to[4], t);
}

// A seal can end with a profile drawing between two front drawings. The
// chest turns immediately, but the feet still need time to open the base.
function openSeal(previous: JointPose, target: JointPose, time: number) {
  if (target.special || target.poseAction !== 'guard' || previous.dir !== target.dir) return;
  let step = previous.sealStep;
  if (!step) {
    if (previous.special !== 'BoxOut' || previous.view === target.view ||
        Math.max(previous.left[2] - target.left[2], target.right[2] - previous.right[2]) < 12) return;
    step = { start: time, x: previous.x ?? 0 };
  }
  const age = Math.floor((time - step.start) * poseHz + .01);
  if (age < 0 || age > 6) return;
  const x = target.x ?? 0;
  const shift = target.dir * (x - step.x) / (target.scale || 1);
  if (Math.abs(shift) > 7) return;
  target.sealStep = { start: step.start, x };

  // Lift the turning shoe first. A serial change can precede the next
  // regular drawing by just one frame, so count pose ticks, not redraws.
  for (const side of [-1, 1]) {
    const old = side < 0 ? previous.left : previous.right;
    const foot = side < 0 ? target.left : target.right;
    const lead = side < 0;
    const moving = lead ? age < 2 || age >= 5 : age >= 2 && age <= 4;
    const landing = lead ? age === 1 || age === 6 : age === 4;
    const planted = old[2] - shift;
    const goal = lead && age < 2 ? Math.max(-23, foot[2]) : foot[2];
    const remaining = lead ? (age < 2 ? 2 : 7) - age : 5 - age;
    const hold = previous.sealStep && (age === 0 || previous.tick === target.tick);
    const stride = !moving || hold ? 0 : Math.max(-8, Math.min(8, (goal - planted) / remaining));
    const lift = hold ? -5 - old[3] : landing ? 0 : Math.min(3, Math.abs(stride));
    foot[2] = planted + stride;
    foot[3] = -5 - lift;
    foot[4] = 0;
    // Keep the knee outside the hip-to-ankle line as the thigh rotates.
    const hx = side * 5.4 * target.twist, hy = target.hip + 1;
    const dx = foot[2] - hx, dy = foot[3] - hy;
    const d = Math.hypot(dx, dy);
    const fold = side * Math.sqrt(Math.max(0, 18.2 ** 2 - .25 * d * d)) / Math.max(1, d);
    foot[0] = hx + .5 * dx + dy * fold;
    foot[1] = hy + .5 * dy - dx * fold;
  }
}

// A pinned player may take a few strides toward a miss before the winner
// turns them into a defender. Track only that uninterrupted pursuit.
const pinRelease = new WeakMap<JointPose, number>();
function releasePin(previous: JointPose, target: JointPose, time: number) {
  const since = previous.special === 'BoxPinned' ? time : pinRelease.get(previous);
  if (since === undefined || time < since || time - since > .38 || previous.dir !== target.dir ||
      target.special || target.modifier !== 'none' ||
      (target.poseAction !== 'run' && target.poseAction !== 'idle' && target.poseAction !== 'guard')) return false;
  if (previous.view === 'side' && target.view === 'front' &&
      previous.poseAction === 'run' && target.poseAction === 'guard' &&
      Math.abs(target.front[2] - previous.front[2]) > 23) return true;

  // In a rear view the lateral stride projects across the other shoe.
  // Leave a narrow lane on each side while the runner opens the hips.
  if (target.view === 'back' && target.poseAction === 'run') {
    for (const side of [-1, 1]) {
      const leg = side < 0 ? target.left : target.right;
      if (leg[2] * side >= 6) continue;
      const x = side * Math.max(6, Math.abs(leg[2]) * .46);
      leg[0] += (x - leg[2]) * .65;
      leg[2] = x;
    }
  }
  pinRelease.set(target, since);
  return false;
}

function keepPinKnees(target: JointPose) {
  if (target.view !== 'back' || !pinRelease.has(target)) return;
  for (const side of [-1, 1]) {
    const leg = side < 0 ? target.left : target.right;
    const hx = 5.4 * side * target.twist, hy = target.hip + 1;
    const dx = leg[2] - hx, dy = leg[3] - hy;
    const d = Math.max(.001, Math.hypot(dx, dy));
    const bend = (dy * (leg[0] - hx) - dx * (leg[1] - hy)) * side / d;
    if (bend >= 2) continue;
    leg[0] = hx + dx * .5 + side * dy * 2 / d;
    leg[1] = hy + dy * .5 - side * dx * 2 / d;
  }
}

// Start from the last displayed drawing, even if another move interrupted a
// blend. Keep sampling the live target so a settled stride never trails play.
export function blendPose(
  previous: JointPose | undefined, target: JointPose, blend: PoseBlend | undefined, time: number, passiveDefense: boolean,
) {
  if (!previous) return;
  if (previous.special === 'BoxOut' || previous.sealStep) openSeal(previous, target, time);
  const pinTurn = releasePin(previous, target, time);
  if (!pinTurn && (previous.dir !== target.dir || previous.view !== target.view)) return;
  if (previous.poseAction !== target.poseAction || previous.modifier !== target.modifier ||
      previous.special !== target.special) {
    blend = { from: previous, start: time, duration: duration(previous.poseAction, target.poseAction), weight: 0 };
    if (pinTurn) blend.pinTurn = true;
  }
  if (!blend) return;

  // Sample the transition on the live clock, including the three in-between
  // samples that used to repeat the same blend weight at 60 fps.
  const elapsed = Math.max(0, time - blend.start);
  if (elapsed >= blend.duration) return;
  // The first sample advances one simulation step. Keep the original end
  // time even if the renderer skipped samples between the two actions.
  const u = mix(1 / 60, blend.duration, elapsed / blend.duration) / blend.duration;
  const t = 1 - Math.pow(1 - u, 1.4);
  blend.weight = t;
  const { from } = blend;
  target.hip = mix(from.hip, target.hip, t);
  target.lean = mix(from.lean, target.lean, t);
  target.twist = mix(from.twist, target.twist, t);
  target.tilt = mix(from.tilt, target.tilt, t);
  const minY = passiveDefense ? target.hip - 33 : -Infinity;
  blendArm(from.rear, target.rear, t, minY, from.poseAction === 'contest' || target.poseAction === 'contest');
  blendArm(from.front, target.front, t, minY);
  if (blend.pinTurn) target.front[3] += 32 * t * (1 - t);
  leg(from.left, target.left, t);
  leg(from.right, target.right, t);
  keepPinKnees(target);
  return blend;
}
