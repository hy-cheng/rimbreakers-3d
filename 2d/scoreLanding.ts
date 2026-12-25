import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { Pose } from '../cartoonRig';
import type { Leg, Point } from './body';
import { turnFeet } from './posterTurn';
import { clamp } from './ink';

type Foot = { x: number; lift: number; floor: number; width: number };
type Landing = {
  mode: string; owner: number; serial: number; live: number;
  source?: Pose; copy?: Pose;
};
const airborne = new WeakMap<CourtCamera, Landing>();

// The made basket can interrupt a rebound while Mina is still rising.
// Keep the trailing shoe down as the other comes in for the two-foot landing.
export function scoreLanding(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose | undefined,
  sole: (pose: Pose, leg: Leg) => Foot, joint: (pose: Pose, x: number, y: number) => Point) {
  if (p.id !== 'mina_takahashi') return;
  let state = airborne.get(cam);
  airborne.delete(cam);
  if (!a || p.actionId !== EWebAction.CelebrateScore || s.phase !== PlayPhase.Inbound ||
      p.stun || p.down || s.paused || s.freeze || s.ultimate || s.owner === p.index) return;
  const mode = cam.getCameraMode();
  if (!state || state.mode !== mode || state.serial !== p.actionSerial || s.live < state.live ||
      s.live - state.live > .082 || state.owner !== s.owner) {
    if (p.z < .6 || p.actionAge > .2) return;
    state = { mode, serial: p.actionSerial, owner: s.owner, live: s.live };
  }
  state.live = s.live;
  airborne.set(cam, state);
  if (state.source === a) {
    if (state.copy) Object.assign(state.copy, { x: a.x, y: a.y, scale: a.scale });
    return state.copy;
  }
  state.source = a;
  state.copy = undefined;

  // In the rear camera the taped leg changes slots as the runner turns.
  // Keep its base under the same hip until the stride lifts the foot.
  if (mode === '2k' && a.dir === -1 && a.action === 'run' && !p.z && a.view === 'front' &&
      p.actionAge >= .42 && p.actionAge <= .56) {
    const foot = sole(a, a.right);
    if (foot.x < 10 || foot.lift > 1) return;
    const dx = 10 - foot.x;
    const right: Leg = [...a.right];
    right[2] += dx;
    right[0] += dx * .44;
    turnFeet.set(right, { ...foot, x: foot.x + dx });
    return state.copy = { ...a, right };
  }
  if (a.dir !== 1 || p.actionAge < .26 || p.actionAge > .48) return;
  const plant = a.view === 'side' && (a.action === 'block' || a.action === 'idle');
  const push = a.view === 'front' && (a.action === 'run' || a.action === 'idle') && !p.z;
  if (!plant && !push) return;

  const copy: Pose = { ...a, left: [...a.left], right: [...a.right] };
  const u = clamp((p.actionAge - .26) / .14);
  const turn = mode === '2k' && push;
  for (const side of ['left', 'right'] as const) {
    const right = side === 'right', leg = copy[side], foot = sole(a, a[side]);
    let lift = foot.lift;
    if (turn) lift = right ? (a.action === 'idle' ? 1 : 5) : 0;
    else if (right) lift *= 1 - u;
    else if (push) lift *= a.action === 'idle' ? .2 : .48;
    const dx = right ? (push ? -3 : 3 * u) : turn ? -11.5 - foot.x : 0;
    leg[2] += dx;
    leg[3] += foot.lift - lift;
    if (turn) {
      leg[0] = right ? 13.5 : -12.5;
      leg[1] = right ? -29 : -26.6;
    } else {
      const [hx, hy] = joint(a, right ? 5.4 : -5.4, 0);
      const bx = (hx + leg[2]) * .5, by = (hy + leg[3]) * .5;
      const bend = right ? Math.min(5.6, leg[0] + (16.4 - leg[0]) * u - bx) : 3.6;
      leg[0] = bx + bend;
      leg[1] = by - bend * (leg[2] - hx) / (leg[3] - hy);
    }
    turnFeet.set(leg, { ...foot, x: foot.x + dx, lift });
  }
  return state.copy = copy;
}
