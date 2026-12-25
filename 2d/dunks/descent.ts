import type { Pose } from '../../cartoonRig';
import type { Arm, Leg } from '../body';
import { carryOutletFeet } from '../illustratedFootwear';
import { dunkFrame } from './playback';
import type { MatchState } from '../../../sim/types';

type Balance = (limb: Arm | Leg, sx: number, sy: number, x: number, y: number, length: number) => void;
type Sole = (pose: Pose, leg: Leg) => { lift: number };
type Contact = { x: number; lift: number; start: number; reverse: boolean; at: number; prior?: Pose };
const contacts = new WeakMap<object, Contact>();
const smooth = (t: number) => {
  const u = Math.min(1, Math.max(0, t));
  return u * u * (3 - 2 * u);
};

// The iron rebounds after 210 ms. Only the gripping wrist follows that
// spring. Store contact relative to the projected floor, never a screen pixel.
export function dunkDescent(a: Pose, old: Pose, t: number, floor: number, sole: Sole,
  balance: Balance, hit: object, floorX: number,
  joint: (pose: Pose, x: number, y: number) => readonly [number, number]) {
  if (t < 0 || t >= .42 || !a.illustrated) return;
  let start = contacts.get(hit);
  if (!start || t < start.start) {
    const finish = (hit as { finish?: MatchState }).finish;
    const reverse = !!finish && !finish.ultimate && !!dunkFrame(finish)?.name.startsWith('Reverse_');
    start = { x: (a.x - floorX) / a.scale, lift: (floor - a.y) / a.scale, start: t, at: t, reverse };
    contacts.set(hit, start);
  }
  // Turn through a frontal silhouette. During the turn screen-left is
  // the outgoing right limb, including its height, not the reflected left.
  const flip = old.dir !== a.dir && t >= .28;
  if (flip) {
    const turn = smooth((t - .28) / .135);
    a.lean = Math.abs(a.lean) * (1 - turn) - old.lean * turn;
    if (t >= .375) {
      a.dir = old.dir;
      a.lean = -a.lean;
    }
  }
  const mirror = old.dir !== a.dir;
  // The celebration can switch facing as the first foot touches down.
  // Carry projected shoe yaw and arm momentum across that discrete change.
  const prior = start.prior;
  const carry = Math.exp(-Math.max(0, t - start.at) / .03) *
    smooth((t - .21) / .065) * (1 - smooth((t - .38) / .04));
  if (mirror && t >= .22) carryOutletFeet(a, old, old, 0);
  if (prior && t >= .18) {
    const momentum = Math.exp(-Math.max(0, t - start.at) / .058) * (1 - smooth((t - .36) / .06));
    carryOutletFeet(a, prior, a, 1 - momentum);
    const previousLean = prior.lean * prior.dir * a.dir;
    a.lean += (previousLean - a.lean) * carry;
  }
  const fold = smooth((t - .035) / .195);
  const step = smooth((t - .29) / .13);
  const free = smooth((t - .075) / .135);
  const reachOut = smooth((t - .20) / .18);
  for (const side of [-1, 1]) {
    const limb = side < 0 ? a.left : a.right;
    const arm = side < 0 ? a.front : a.rear;
    const left = (side < 0) !== mirror;
    const foot = left ? old.left : old.right;
    const hand = left ? old.front : old.rear;
    // Fold the running split underneath the hips. The trailing shoe is
    // still lifted as the first one plants and the player turns upcourt.
    const tucked = [side * 9, a.hip + 20, side * 13, side < 0 ? -11 : -7];
    const open = [side * 17, a.hip - 15, side * 24, a.hip - 6];
    for (const j of [0, 1, 2, 3] as const) {
      const sign = mirror && !(j % 2) ? -1 : 1;
      const landing = tucked[j] + (foot[j] * sign - tucked[j]) * step;
      const relaxed = open[j] + (hand[j] * sign - open[j]) * reachOut;
      limb[j] += (landing - limb[j]) * fold;
      arm[j] += (relaxed - arm[j]) * free;
    }
    limb[4] += ((mirror ? -1 : 1) * foot[4] - limb[4]) * step;
  }
  if (flip) {
    // A retreat can already be crossing its first stride. Keep a supporting
    // base through the plant, then let that stride resume after the turn.
    const width = 14 * (1 - smooth((t - .4) / .02));
    const room = Math.max(0, width - (a.right[2] - a.left[2])) / 2;
    a.left[2] -= room;
    a.right[2] += room;
    a.left[0] -= room * .5;
    a.right[0] += room * .5;
  }
  const dx = a.x, dy = a.y;
  const scaleY = a.scale * (1 - a.squish);
  const scaleX = a.dir * a.scale * (1 + .6 * a.squish);
  const age = Math.max(0, t - start.start);
  const travel = smooth((age - .115) / Math.max(.01, .305 - start.start));
  const loose = smooth((t - .31) / .11);
  const offset = floorX + start.x * a.scale;
  a.x = offset + (old.x - offset) * travel;

  // Keep some downward velocity from the approach. Let the bent knees
  // take the last part of the drop once the lower shoe meets the floor.
  const u = Math.min(1, age / Math.max(.01, .30 - start.start));
  const lift = start.lift * (1 - u) * (1 - .35 * u);
  // Unfold the lead foot into the plant before loading the knees. A tucked
  // heel would otherwise hover while the hips absorb an invisible impact.
  const plant = smooth((t - .23) / .075);
  const drop = Math.min(sole(a, a.left).lift, sole(a, a.right).lift) * plant;
  for (const leg of [a.left, a.right]) {
    leg[1] += drop * .5;
    leg[3] += drop;
  }
  const low = Math.min(sole(a, a.left).lift, sole(a, a.right).lift);
  const rest = Math.min(old.y, floor + low * scaleY);
  a.y = Math.min(floor + low * scaleY, floor - lift * a.scale + (rest - floor) * loose);

  const load = 4.5 * smooth((t - .24) / .085) * (1 - smooth((t - .325) / .095));
  a.hip += load;
  for (const side of [-1, 1]) {
    const leg = side < 0 ? a.left : a.right;
    leg[1] += load * .5;
    balance(leg, side * 5.4 * a.twist, a.hip + 1, leg[2], leg[3], 22);
    // Ease back into the outgoing pose's own knee projection. Its stride
    // solver is different from the airborne one, even at the same ankle.
    if (loose && a.dir === old.dir && !start.reverse) {
      const target = side < 0 ? old.left : old.right;
      leg[0] += (target[0] - leg[0]) * loose;
      leg[1] += (target[1] - leg[1]) * loose;
    }
    const arm = side < 0 ? a.front : a.rear;
    if (prior && carry) {
      const prev = (side < 0) === (prior.dir === a.dir) ? prior.front : prior.rear;
      for (const j of [0, 1, 2, 3] as const) {
        const sign = j % 2 ? 1 : prior.dir * a.dir;
        arm[j] += (sign * prev[j] - arm[j]) * carry;
      }
    }
    // Keep the painted palm on its old socket while the fingers unfold.
    const grip = smooth((a.hip - 17 - arm[3]) / 20) * (1 - free);
    const [sx, sy] = joint(a, side * 8.6, -22);
    const wx = arm[2] + (dx - a.x) / scaleX * grip;
    const impulse = load * (prior ? 1 - carry : 1);
    const wy = arm[3] + (dy - a.y) / scaleY * grip + impulse * (1 - grip);
    const reach = Math.max(1, Math.hypot(wx - sx, wy - sy) / 35.5);
    const x = sx + (wx - sx) / reach, y = sy + (wy - sy) / reach;
    arm[0] += (x - arm[2]) / 2;
    arm[1] += (y - arm[3] + impulse) / 2;
    arm[2] = x;
    arm[3] = y;
    balance(arm, sx, sy, x, y, 18);
  }
  start.prior = a;
  start.at = t;
}

