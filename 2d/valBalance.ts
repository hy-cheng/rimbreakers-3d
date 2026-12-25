import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { Point } from './body';
import { clamp } from './ink';
import type { JointPose } from './poseBlend';

type Rise = { serial: number; index: number; time: number; weight: number };
const paired = new WeakMap<CourtCamera, Rise>();

// Airborne time in 60 Hz ticks, then upper arm and forearm angles in radians.
// Keep the free hand tucked as the ball drops, leading the return with the elbow.
const keys = [
  [1, .9922, 2.0174], [4, .9557, 2.0837], [7, .8751, 2.0905],
  [10, .8982, 2.0595], [13, .5154, 1.964], [16, .2372, 1.8775],
  [19, -.0951, 1.5594], [21, -.0901, 1.387], [23, -.2497, 1.0287],
  [25, -.2251, .9558],
] as const;

export function valBalance(cam: CourtCamera, p: PlayerState, s: MatchState, a: JointPose, shoulder: Point) {
  if (p.id !== 'val_kovacs') return;
  const old = paired.get(cam);
  paired.delete(cam);
  if (cam.getCameraMode() !== 'sideline' || p.actionId !== EWebAction.Block ||
      p.actionSide !== 1 || a.view !== 'front' || a.dir !== 1 || s.blocked || s.rimHit ||
      s.ultimate || s.oop || p.air <= 0 || p.air >= .425 || p.stun || p.down) return;

  // Only enter on the late paired rise. Keep its initial weight, including zero,
  // across the made basket so a moving ball cannot retrigger the gesture.
  let weight = old && old.serial === p.actionSerial && old.index === p.index &&
    s.live >= old.time && s.live - old.time <= .1 ? old.weight : undefined;
  if (s.phase === PlayPhase.Shot) {
    const shooter = s.players[s.owner];
    if ((s.playElapsed ?? 0) < .45 || !shooter || shooter.actionId !== EWebAction.Block ||
        shooter.team === p.team || Math.abs(shooter.air - p.air) > .01 || p.actionPartner !== s.owner) return;
    if (weight === undefined) {
      if (p.air > .07) return;
      const axis = cam.lens.matrixWorld.elements;
      const across = axis[0] * (s.ballX - p.x) + axis[2] * (s.ballY - p.y);
      weight = clamp((across - .25) / .15) * clamp((1.1 - across) / .2);
    }
  } else if (s.phase !== PlayPhase.Inbound || s.team !== p.team) return;
  if (weight === undefined) return;
  paired.set(cam, { serial: p.actionSerial, index: p.index, time: s.live, weight });
  if (!weight) return;

  const [sx, sy] = shoulder;
  const arm = a.rear;
  const upper = Math.atan2(arm[1] - sy, arm[0] - sx);
  const lower = Math.atan2(arm[3] - arm[1], arm[2] - arm[0]);
  const upperLength = Math.hypot(arm[0] - sx, arm[1] - sy);
  const lowerLength = Math.hypot(arm[2] - arm[0], arm[3] - arm[1]);
  const tick = clamp(p.air * 60, 1, 25);
  let i = 1;
  while (i < keys.length - 1 && keys[i][0] < tick) i++;
  const from = keys[i - 1], to = keys[i];
  const t = (tick - from[0]) / (to[0] - from[0]);
  const above = upper + weight * (from[1] + t * (to[1] - from[1]) - upper);
  const below = lower + weight * (from[2] + t * (to[2] - from[2]) - lower);
  arm[0] = sx + upperLength * Math.cos(above);
  arm[1] = sy + upperLength * Math.sin(above);
  arm[2] = arm[0] + lowerLength * Math.cos(below);
  arm[3] = arm[1] + lowerLength * Math.sin(below);
  arm[5] += below - lower;
}
