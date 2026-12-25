import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { ContactLayers, Pose } from '../cartoonRig';
import type { Arm, Joint, Balance } from './body';
import { bindGrip } from './ball';
import { clamp } from './ink';

interface Layer {
  pose: Pose;
  contact?: ContactLayers;
  wristMoved: boolean;
}
interface Recovery {
  at: number;
  index: number;
  serial: number;
  air?: boolean;
  dir?: number;
  start?: number;
  interval?: number;
  returnDir?: number;
  last?: number;
  age?: number;
  latest?: Layer;
  drawing?: { base: Pose; layer: Layer };
}
const recoveries = new WeakMap<CourtCamera, Recovery>();

// During a rear-view orbit the idle facing can change twice without a step.
// Keep the loaded hand until Dani can bring the ball inside her silhouette.
export function returnToSet(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose | undefined,
  joint: Joint, balanceJoint: Balance): Layer | undefined {
  if (p.id !== 'dani_reyes') return;
  const state = recoveries.get(cam);
  const stop = (): undefined => { recoveries.delete(cam); return undefined; };
  if (!a || cam.getCameraMode() !== '2k' || s.actor !== p.index || s.selected === p.index ||
      s.ultimate || s.oop || s.blocked || s.rimHit || p.stun || p.down) return stop();
  const tip = p.actionId === EWebAction.Swipe && s.phase === PlayPhase.Loose && s.message === 'PASS TIP';
  if (tip && s.ballZ > 1.65) {
    recoveries.set(cam, { at: s.live, index: p.index, serial: p.actionSerial });
    return;
  }
  if (!state || state.index !== p.index || s.live < state.at || s.live - state.at > .085) return stop();
  const dt = s.live - state.at;
  state.at = s.live;
  if (tip && state.serial === p.actionSerial && !state.air) return;
  if (s.phase !== PlayPhase.Carry || s.owner !== p.index || s.message !== 'RECOVERY') return stop();
  const n = (p.actionSerial - state.serial) & 65535;
  if (n === 1 && p.actionId === EWebAction.Block && p.z > 0 && state.dir === undefined) {
    state.air = true;
    return;
  }
  if (!state.air || p.z || p.air || Math.hypot(p.vx, p.vy) > .3 || a.view !== 'back' ||
      a.action !== 'dribble' || a.ballX == null || a.ballY == null) return stop();
  if (state.last === p.actionSerial && state.age !== undefined && p.actionAge < state.age) return stop();
  if (n === 2 && p.actionId === EWebAction.Idle) {
    if (state.last !== undefined && state.last !== p.actionSerial) return stop();
    if (p.actionAge < .085) state.dir = a.dir;
    if (state.dir === undefined || p.actionAge > .66) return stop();
    if (p.actionAge >= .15 && state.dir !== a.dir) state.start ??= s.live;
  } else if (n !== 3 || p.actionId !== EWebAction.Dribble || state.start === undefined) return stop();
  if (state.start === undefined || state.dir === undefined) return;
  if (dt === 0 && state.latest && state.last === p.actionSerial) {
    const z = state.latest.pose;
    bindGrip(cam, p, z, [z.ballX!, z.ballY!]);
    return { ...state.latest, wristMoved: false };
  }
  state.last = p.actionSerial;
  state.age = p.actionAge;
  const t = s.live - state.start;
  if (t > .4) return stop();
  const interval = state.interval ??= Math.min(1 / 15, Math.max(1 / 60, dt));
  const forward = clamp((t + interval) / (.105 + .8 * (interval - 1 / 60)));
  // If she keeps the ball, open the arms back to the native carry. Only
  // change facing when a new body paints, or the cached number will mirror.
  const u = Math.min(forward, 1 - clamp((t - .094) / .145));
  const k = u * u * (3 - 2 * u);
  const src = state.drawing?.base === a ? state.drawing.layer : undefined;
  if (!k && !src) return stop();
  if (!src && (t >= .085 || (p.actionId === EWebAction.Idle && p.actionAge > .295))) state.returnDir ??= a.dir;
  const dir = state.returnDir ?? state.dir;
  if (a.density && !src) {
    const held = { ...a, dir };
    bindGrip(cam, p, held, [a.ballX, a.ballY]);
    return state.latest = { pose: held, wristMoved: false };
  }
  const x = a.ballX + ((dir !== state.dir ? -3 : 3) - a.ballX) * k;
  const y = a.ballY + (-47 - a.ballY) * k;
  const b: Pose = { ...a, postDepth: x < 18 ? 'behind' : a.postDepth, dir, ballX: x, ballY: y,
    grip: [x, y], transfer: true, outletArms: true, density: src?.pose.density ?? 0,
    sprite: src?.pose.sprite, uniform: src?.pose.uniform };
  const angle = -2.191 + (dir !== state.dir ? 2.075 : 2.549) * k;
  for (const side of [-1, 1]) {
    const key = side < 0 ? 'front' : 'rear';
    const arm: Arm = [...a[key]];
    const [sx, sy] = joint(b, 8.6 * side, -22);
    arm[0] += ((side < 0 ? -15 : 5) - arm[0]) * k;
    arm[1] += ((side < 0 ? -49 : -45) - arm[1]) * k;
    arm[2] = side > 0 ? x + 8.65 * Math.cos(angle) : arm[2] + (-5 - arm[2]) * k;
    arm[3] = side > 0 ? y + 8.65 * Math.sin(angle) : arm[3] + (y + 3 - arm[3]) * k;
    balanceJoint(arm, sx, sy, arm[2], arm[3], 17);
    b[key] = arm;
  }
  bindGrip(cam, p, b, [x, y]);
  const layer = { pose: b, contact: src?.contact ?? {}, wristMoved: true };
  state.drawing = { base: a, layer };
  return state.latest = layer;
}
