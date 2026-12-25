import { ease as ramp } from '../easing';
import { lowWrapFrames } from './wrapStep';
import { hesitationBeat, hesitationRelease } from './handleWeight';
import { EWebAction as Action, type PlayerState } from '../../../sim/types';
import type { CourtCamera } from '../../court';
import type { Arm } from '../body';
import type { JointPose } from '../poseBlend';

export const returningWrap = new WeakMap<PlayerState, number>();

export const crossingView = new WeakMap<PlayerState, { cam: CourtCamera; live: number; view: JointPose['view'] }>();
export const returningBetween = new WeakSet<PlayerState>();

export { ramp };

// Open the receiving palm before the release, then tuck it back in after
// the catch. DoubleCross goes to the opposite hand first and returns.
function behind(p: PlayerState) {
  return (p.actionId === Action.Crossover_L || p.actionId === Action.Crossover_R) &&
    p.pose.startsWith('OB_Behind_');
}

function readiness(p: PlayerState, side: number, view: JointPose['view'], dir: number) {
  const t = p.actionPhase;
  const exit = p.actionSide || (p.actionId === Action.Crossover_L ? -1 : 1);
  const last = side === (behind(p)
    ? exit * dir * (view === 'back' ? 1 : -1)
    : view === 'front' ? -exit : exit);
  const window = (hit: number, lead: number) =>
    ramp(1 + (t - hit) / lead) * ramp(1 + (hit - t) / lead);
  if (p.pose.startsWith('OB_DoubleCross_')) return window((last ? 41 : 13) / 54, .24);
  if (!last || p.actionId === Action.Hesitation || p.actionId === Action.StepBack) return 0;
  if (p.pose.startsWith('OB_Quick_')) return window(34 / 45, .29);
  return window(.5, .46);
}

/** Solve both arms from the same live ball sample, including between held torso poses. */
export function handleArms(a: JointPose, p: PlayerState, x: number, y: number, r: number,
  build: number, illustrated: boolean,
  balance: (arm: Arm, sx: number, sy: number, wx: number, wy: number, limit: number) => void): void {
  const sin = Math.sin(a.lean), cos = Math.cos(a.lean);
  const height = illustrated ? 22 : 25;
  const width = a.twist * (illustrated ? 8.6 : 12 * build);
  const returning = a.view === 'side' && p.actionId === Action.Dribble && p.crossAge ? returningWrap.get(p) : undefined;
  const between = a.view === 'side' && p.pose.startsWith('OB_Between_') &&
    Math.hypot(p.vx, p.vy) < .5 && crossingView.get(p)?.cam.getCameraMode() === '2k';
  const returningFeed = returning && returningBetween.has(p);
  const wrap = a.view === 'side' && (behind(p) || between);
  const exit = -(p.actionSide || (p.actionId === Action.Crossover_L ? -1 : 1)) * a.dir;
  const beat = illustrated ? hesitationBeat(p) : undefined;
  const release = beat===1 ? hesitationRelease(p) : 0;
  const arm = (side: number): Arm => {
    const sx = height * sin + side * width * cos;
    const sy = a.hip - height * cos + side * width * sin;
    const ready = readiness(p, side, a.view, a.dir);
    // During the low, both hands stay in their own pockets. No arm swaps
    // when the ball crosses the midline or briefly hides behind the body.
    // Fold the free arm behind the ribs while the repeat clears the hip.
    const repeat = illustrated && wrap && !between && side === 1 && exit === -1 &&
      p.pose.endsWith('_Repeat') && crossingView.get(p)?.cam.getCameraMode() === 'sideline';
    const tuck = repeat ? ramp((p.actionPhase - .68) / .31)
      : between && side === 1 && exit === -1 ? ramp((p.actionPhase - .46) / .34)
      : returning === -1 && side === 1 ? 1 : wrap && side === 1 && exit === 1 ? 1-ramp((p.actionPhase-.21)/.15) : 0;
    let pocketX = returningFeed && side !== returning ? (side > 0 ? 4 : -2)
      : between && side === -1 ? 1 + 5 * sin : side * (19 + 6 * ready) + 5 * sin - 17 * tuck;
    // The receiving forearm clears the sweep before dropping to the far hip.
    const guard = wrap && side === 1 && exit === 1
      ? ramp((p.actionPhase - .12) / .13) * (1 - ramp((p.actionPhase - .30) / .17)) : 0;
    const fold = between ? (side === exit ? 1 - ramp(p.actionPhase / .26) : ramp((p.actionPhase - .72) / .28))
      : returningFeed && side !== returning ? 1 : 0;
    let pocketY = a.hip - 4 + 5 * ready - 11 * guard - fold * (exit === -1 ? 9 : 5);
    if (beat !== undefined) {
      // Keep the off hand away from the ball through the hesitation. It
      // counterbalances the live pocket, then folds back across the ribs.
      const lift = ramp(beat/.34)*(1-ramp((beat-.52)/.29));
      const open = ramp((beat-.32)/.38)*(1-ramp((beat-.84)/.16));
      if (side*x<0) {
        const reset = beat===1?ramp((p.crossAge-.66)/.27)*(1-ramp((p.crossAge-.97)/.33)):0;
        const cover = a.view==='side' ? 1 : 0;
        pocketX = cover ? 9+7*open+4*sin-7.5*release : side*(17+3*lift+6*open-4*reset+2.7*release)+12*sin;
        pocketY = a.hip - 5 + 4*lift - 4*open - 5*cover - 6*reset + (cover ? -1.4 : 4.7)*release;
      } else {
        // Send the palm down after the push. A dribble against the floor
        // needs a visible gap before the ball meets the hand again.
        pocketX = .76*x + side*3;
        pocketY = a.hip + 4 + 3*open;
      }
    }
    // In profile the receiving hand opens behind the hip as the bounce
    // passes the heel. The pushing arm folds in before the return.
    const sweep = illustrated && wrap && !between && exit === -1 && lowWrapFrames.has(p);
    if (sweep) {
      const t = p.actionPhase;
      if (side === exit) {
        const reach = ramp((t-.08)/.36);
        pocketX = 1 - 16*reach + 4*sin;
        pocketY = a.hip + 1 + 3*reach;
      } else {
        const fold = ramp((t-.14)/.50);
        pocketX = 20 - 12*fold + 5*sin;
        pocketY = a.hip - 1 - 3*fold;
      }
    }
    const grip = beat!==undefined ? ramp((side*x-3)/11)*ramp((-y-r-1)/13)
      : returning ? (side === returning ? 1 : 0) : wrap
      ? ramp(((side === exit ? p.actionPhase : 1-p.actionPhase)-.50)/.14) * ramp((-y-11)/9)
      : ramp((side * x - 3) / 15) * ramp((-y - 11) / (behind(p) ? 9 : 12));
    // As the rebound rises into a running dribble, move the palm
    // to the visible quarter of the ball while the free hand unfolds.
    const roll = release && a.view!=='front' ? release : 0;
    const topX = returning || wrap ? x - 4 : x - side * (illustrated ? 1.5-3.3*roll : 4 * build);
    const topY = Math.min(a.hip + 5, y - r + (illustrated ? 1.4+1.6*roll : 1));
    const wx = pocketX + (topX - pocketX) * grip;
    const wy = pocketY + (topY - pocketY) * grip;

    // Fold the elbow below the wrist on a high catch. Use the same bend
    // direction throughout a transfer so it never flips around the shoulder.
    const dx = wx - sx, dy = wy - sy;
    const reach = Math.max(1, Math.hypot(dx, dy));
    const bend = 4 + 8 * ramp((34 - reach) / 22);
    const ex = (sx + wx) * .5 - side * bend * dy / reach;
    const ey = (sy + wy) * .5 + side * bend * dx / reach;
    const foldElbow = between && side === -1 && exit === -1 ? 1 - ramp((p.actionPhase - .15) / .27) : 0;
    const curl = side === -1 && ((returningFeed && returning === 1) || (between && exit === 1))
      ? (returningFeed ? 1 : ramp((p.actionPhase - .62) / .37)) : 0;
    const result: Arm = [ex - foldElbow * 17 - 16 * curl, ey + 14 * curl + 8 * foldElbow,
      wx, wy, 'open', side * (2.07 - .24 * ready - .36 * grip)];
    if (beat!==undefined && side*x<0 && a.view==='side') {
      result[0]=(sx+wx)*.5-bend*dy/reach;
      result[1]=(sy+wy)*.5+bend*dx/reach;
    }
    if (sweep && side !== exit) {
      const fold = ramp((p.actionPhase-.14)/.38);
      result[0] += (sx-9-result[0])*fold;
      result[1] += (sy+11-result[1])*fold;
    }
    // In profile, carry the receiving elbow behind the rising palm into the dribble.
    if (illustrated && side === -1 && returning === -1 && !returningFeed && p.pose === 'None' &&
        crossingView.get(p)?.cam.getCameraMode() === 'sideline') {
      const lift = grip * ramp((a.hip - wy + 1) / 12);
      result[0] += (wx - 13 - result[0]) * lift;
      result[1] += (Math.max(sy + 9, Math.min(sy + 15, wy)) - result[1]) * lift;
    }
    if (between || returningFeed || sweep) balance(result, sx, sy, wx, wy, 18);
    // Keep the receiving elbow below the shoulder-to-palm line as the
    // ball clears the hip. Match the 35.5-unit wrist limit in balancePose.
    if (illustrated && side === -1 && ((wrap && !between && (exit === -1 || p.actionPhase < .4)) ||
        (returning === -1 && !returningFeed && (p.pose === 'None' || p.pose.startsWith('Fumble_Quick_')))) &&
        crossingView.get(p)?.cam.getCameraMode() === 'sideline') {
      const x = result[2] - sx, y = result[3] - sy;
      const span = Math.hypot(x, y);
      // A quick fumble can lead directly into the opposite wrap. Keep the
      // same bend until the pushing hand starts to pass behind the hip.
      const push = wrap && exit === 1;
      const open = push
        ? ramp((.4 - p.actionPhase) / .205) * ramp((span - 8) / 6)
        : ramp((span - 22) / 9) * ramp((x - 10) / 15) *
        (wrap ? ramp((p.actionPhase - .7) / .1) : ramp((y - 11) / 8));
      if (open > 0) {
        const offset = (push ? 2.2 + 6 * ramp((30 - span) / 14) : 2.2) / span;
        const mid = Math.min(.5, 17.75 / span);
        result[0] += (sx + x * mid - y * offset - result[0]) * open;
        result[1] += (sy + y * mid + x * offset - result[1]) * open;
      }
    }
    return result;
  };
  a.rear = arm(1);
  a.front = arm(-1);
}
