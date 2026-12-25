import type { CourtCamera } from '../court';
import type { ContactLayers, Pose } from '../cartoonRig';
import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { Point, Arm } from './body';
import { ease } from './dunks/playback';
import { ballPoint, bindGrip, facing, viewMotion } from './ball';

// Only reverse the presented transfer if an observed high dribble ends on
// the other side from the authored entry. Never predict the next action.
type HandCue = {
  index: number;
  axis?: number;
  mode: string;
  live: number;
  base: number;
  face: number;
  stage: 'start' | 'cross' | 'rise' | 'push';
  partner?: number;
};
const hands = new WeakMap<CourtCamera, HandCue>();

export function betweenCue(cam: CourtCamera, s: MatchState, p: PlayerState) {
  if (p.id !== 'dani_reyes')
    return;
  let prev = hands.get(cam);
  const mode = cam.getCameraMode();
  hands.delete(cam);
  if (s.team !== p.team || p.air || p.z || p.stun || p.down || s.oop || s.blocked || p.lay || s.ultimate || p.hold)
    return;
  if (prev && (prev.index !== p.index || prev.mode !== mode || s.live - prev.live > .084 || s.live < prev.live || prev.face * p.faceX < .3))
    prev = undefined;
  const has = s.phase === PlayPhase.Carry && s.owner === p.index;
  if (prev && has && p.pose === 'OB_Between_R' && p.actionId === EWebAction.Crossover_R &&
      p.actionSerial === prev.base + 1 && (prev.stage === 'start' && p.actionAge < .095 || prev.stage === 'cross') && p.actionSide === 1) {
    if (prev.stage === 'start' && facing(cam, p).depth > .33)
      return;
    prev.stage = 'cross';
  } else if (prev && has && p.actionId === EWebAction.Dribble &&
      p.actionSerial === prev.base + 2 && p.actionAge < .36 && (prev.stage === 'cross' || prev.stage === 'rise')) {
    prev.stage = 'rise';
  } else if (prev && p.actionId === EWebAction.PassChest && p.pose === 'OB_Pass_Chest' &&
      p.actionSerial === prev.base + 3 && prev.stage !== 'start' &&
      (has || (s.phase === PlayPhase.Pass && (s.owner === p.index || s.owner === p.actionPartner)) ||
       s.phase === PlayPhase.Carry && p.actionPartner === s.owner && prev.stage === 'push') &&
    p.actionPartner !== p.index && s.players[p.actionPartner]?.team === p.team && (prev.partner === undefined || prev.partner === p.actionPartner)) {
    const other = s.players[p.actionPartner], dx = other.x - p.x, dy = other.y - p.y;
    const across = viewMotion(cam, dx, dy).across;
    if (!prev.axis && (!across || Math.abs(across) < .4 * Math.hypot(dx, dy) || p.actionAge > .09))
      return;
    prev.axis ??= Math.sign(across);
    prev.partner = p.actionPartner;
    prev.stage = 'push';
  } else if (has && p.actionId === EWebAction.Dribble && p.actionSide === -1 && !p.crossAge && s.ballZ > .65) {
    prev = { index: p.index, mode, live: s.live, base: p.actionSerial, face: p.faceX, stage: 'start' };
  }
  else
    return;
  prev.live = s.live;
  hands.set(cam, prev);
  return prev.stage;
}

export function betweenBounce(cam: CourtCamera, p: PlayerState, s: MatchState): Point | undefined {
  const stage = betweenCue(cam, s, p);
  if (stage === 'cross') {
    const t = p.actionPhase, h = Math.max(0, Math.min(1, (s.ballZ - .12) / .9));
    const lane = 31 - 56 * ease((t - .26) / .46) + 16 * ease((t - .74) / .30);
    return [lane, -10 - 31 * h];
  }
  if (stage === 'rise') {
    const u = ease((p.actionAge - .176) / .179);
    return [-12 + (31 + 12) * u, -10 - 31 * Math.max(0, Math.min(1, (s.ballZ - .12) / .9))];
  }
}

// Recompose live arms on the held body. Never write the outgoing grip,
// elbows or wrist rotations back to the pose that drives the next blend.
const layers = new WeakMap<Pose, {
  pose: Pose;
  contact: ContactLayers;
}>();

export function betweenArms(cam: CourtCamera, p: PlayerState, s: MatchState, original: Pose, joint: (a: Pose, x: number, y: number) => Point) {
  const cue = hands.get(cam);
  // A continued dribble can outlast this handoff on a held drawing.
  // Reuse only that drawing's rasters, with the current native arms.
  const held = layers.get(original);
  if (!cue && held && original.action === 'dribble' && p.actionId === EWebAction.Dribble && s.owner === p.index && s.phase === PlayPhase.Carry) {
    return { ...held, pose: { ...original, density: held.pose.density, sprite: held.pose.sprite, uniform: held.pose.uniform }, wristMoved: true };
  }
  if (!cue || cue.live !== s.live || cue.index !== p.index || cue.stage === 'start' || (cue.stage === 'push' && p.actionAge >= .32))
    return;
  let layer = held;
  if (!layer) {
    layer = { pose: { ...original, density: 0, sprite: undefined }, contact: {} };
    layers.set(original, layer);
  }
  const a = layer.pose;
  Object.assign(a, original, { density: a.density, sprite: a.sprite, uniform: a.uniform });
  const st = cue.stage;
  const local = (n: number, b: number) => Math.max(0, Math.min(1, n / b));
  const sg = cue.axis ? cue.axis * a.dir : cam.getCameraMode() === 'sideline' ? 1 : -1;
  const hand = (side: number, x: number, y: number, r: number): Arm => {
    const [sx, sy] = joint(a, side * 8.6, -22);
    const dx = x - sx, dy = y - sy, d = Math.hypot(dx, dy) || 1, k = Math.min(1, 32 / d), l = Math.sqrt(Math.max(0, 16 ** 2 - (d * k / 2) ** 2));
    return [sx + dx * k / 2 - sg * l * dy / d, sy + dy * k / 2 + sg * l * dx / d, sx + dx * k, sy + dy * k, 'open', r];
  };
  if (st === 'push') {
    const t = p.actionAge, back = sg < 0;
    a.outletArms = true;
    if (s.phase === PlayPhase.Carry && s.owner === p.index) {
      const x = -4 + sg * (back ? 24.9 : 34) * Math.pow(local(t, .07), 1.45), y = -37 - 21 * local(t, .07);
      const v = ease((t - .012) / .054);
      a.grip = [x, y];
      a.front = hand(-1, x - 8 + (back ? 6 : 1) * v, y + 2 + (back ? 5.5 : -6) * v, .3);
      a.rear = hand(1, x + 8 - (back ? .3 : 6) * v, y + 2 + (back ? -6 : 5.5) * v, -.3);
      bindGrip(cam, p, a, a.grip);
    }
    else {
      const power = 1 - ease((t - .14) / .21);
      a.front = hand(-1, -11 + sg * (back ? 26 : 27) * power, -56 - 7 * power, 1);
      a.rear = hand(1, 11 + sg * (back ? 27 : 26) * power, -56 - 7 * power, -1);
      const u = ease((t - .174) / .14);
      for (const arm of [a.front, a.rear]) {
        const side = arm === a.front ? -1 : 1;
        arm[0] += u * (side * 19 - arm[0]);
        arm[1] += u * (-52 - arm[1]);
        arm[2] += u * (side * 21 - arm[2]);
        arm[3] += u * (-43 - arm[3]);
      }
    }
    return { ...layer, wristMoved: true };
  }
  if (st === 'cross' && p.actionPhase < .7) {
    const t = ease(p.actionPhase / .38);
    a.front = [-10 + (a.front[0] + 10) * t, -43 + (a.front[1] + 43) * t, t * a.front[2], -42 + (a.front[3] + 42) * t, 'open', -.2];
    return { ...layer, wristMoved: true };
  }
  const b = ballPoint(cam, s), x = (b.x - a.x) * a.dir / a.scale / (1 + a.squish * .6), y = (b.y - a.y) / a.scale / (1 - a.squish);
  const k = st === 'rise' ? 1 : ease((p.actionPhase - .7) / .23);
  const mix = (old: Arm, v: Arm): Arm => [old[0] + (v[0] - old[0]) * k, old[1] + (v[1] - old[1]) * k, old[2] + (v[2] - old[2]) * k, old[3] + (v[3] - old[3]) * k, 'open', v[5]];
  if (st === 'rise' && x > 0) {
    const t = ease(x / 26);
    a.front = hand(-1, -4.5 + 4 * t, y - 6.3 + t * 8, 1);
    a.rear = hand(1, Math.max(8, x - 4), y - 7, -.7);
    return { ...layer, wristMoved: true };
  }
  a.front = mix(a.front, hand(-1, x - 4.5, y - 6.3, 1.1));
  a.rear = mix(a.rear, hand(1, Math.max(8, x + 9), -40, -.7));
  return { ...layer, wristMoved: true };
}
