import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { Motion, Pose } from '../cartoonRig';
import type { Leg } from './body';
import { actorScale, viewMotion } from './ball';
import { footDirection } from './illustratedFootwear';
import { clamp } from './ink';
import { offBallRun } from './offBallRun';

interface Trace {
  index: number;
  at: number;
  cut: number;
  travel?: number;
  phase?: number;
  base?: Pose;
  pose?: Pose;
}
const traces = new WeakMap<CourtCamera, Trace>();
const reflect = (leg: Leg): Leg => [-leg[0], leg[1], -leg[2], leg[3], -leg[4]];

// Keep the stride on the original physical legs while Dani watches the ball
// over the opposite shoulder on the way back from a cut.
export function returnRun(cam: CourtCamera, p: PlayerState, s: MatchState, m: Motion, a = m.pose): Pose | undefined {
  if (p.id !== 'dani_reyes') return;
  const state = traces.get(cam);
  const clear = (): undefined => { traces.delete(cam); return undefined; };
  if (cam.getCameraMode() !== 'sideline' || !a?.illustrated || a.view !== 'front' ||
      p.z || p.air || p.down || p.stun || p.index === s.owner || s.ultimate || s.blocked || s.oop || s.rimHit)
    return clear();
  if (p.actionId === EWebAction.Cut && p.team === s.team && s.phase === PlayPhase.Tell &&
      p.actionPartner === s.owner && Math.hypot(p.vx, p.vy) < 1) {
    traces.set(cam, { index: p.index, at: s.live, cut: p.actionSerial });
    return;
  }
  if (!state) return;
  if (p.index !== state.index || s.live < state.at || s.live - state.at > .085 ||
      p.actionId < EWebAction.Walk || p.actionId > EWebAction.Sprint ||
      (s.phase !== PlayPhase.Tell && s.phase !== PlayPhase.Carry && s.phase !== PlayPhase.Pass)) return clear();
  state.at = s.live;
  const v = viewMotion(cam, p.vx, p.vy);
  const speed = Math.hypot(v.across, v.depth), sign = Math.sign(v.across);
  if (state.travel === undefined) {
    if (s.phase !== PlayPhase.Tell || p.team !== s.team || ((p.actionSerial - state.cut) & 65535) > 2) return clear();
    if (a.action !== 'run' || Math.abs(v.across) < 1.18 || speed < 1.32 || sign === a.dir ||
        Math.min(footDirection(a, 1), footDirection(a, -1)) > .02) return;
    state.travel = sign;
  }
  if (a.action !== 'run' || Math.abs(v.across) < 1.18 || sign !== state.travel) return clear();
  if (state.pose && state.base === a && state.pose.dir === a.dir) {
    Object.assign(state.pose, { x: a.x, y: a.y, scale: a.scale, front: a.front, rear: a.rear });
    return state.pose;
  }
  // A held drawing can mirror between ticks. Reuse its phase on the new
  // facing and transpose the legs so neither ankle jumps across the hips.
  const phase = state.base === a ? state.phase! : m.runPhase;
  const gait = offBallRun(phase + Math.PI, speed, Math.abs(v.across) / speed, Math.abs(v.depth) / speed,
    p.sprinting, Math.tanh(m.drive * .65), actorScale(p));
  const pose: Pose = { ...a, density: 0, left: gait.left, right: gait.right };
  if (a.dir !== sign) {
    pose.left = reflect(gait.right);
    pose.right = reflect(gait.left);
    // The free foot opens before the loaded one. At near-zero yaw the shoe
    // renderer draws each toe slightly out on its own side.
    for (const side of [-1, 1] as const) {
      const key = side === 1 ? 'right' : 'left';
      const leg = pose[key], native = a[key], shoe = footDirection(a, side);
      const amount = Math.abs(shoe) < .14 ? (side < 0 ? .67 : .32) :
        clamp(shoe > 0 ? .42 - shoe * .62 : .5 - shoe * .64);
      for (let i = 0; i < 5; ++i) leg[i] = native[i] + (leg[i] - native[i]) * amount;
    }
  }
  Object.assign(state, { base: a, pose, phase });
  return pose;
}

