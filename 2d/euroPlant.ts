import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { Pose } from '../cartoonRig';
import type { Leg } from './body';
import { ease } from './dunks/playback';
import { finishPhase, finishTake } from './finishTake';
import { clamp, type Ctx } from './ink';

export interface EuroPlant {
  cam: CourtCamera;
  serial: number;
  dir: number;
  side: -1 | 1;
  x: number;
  y: number;
  offset: number;
  live: number;
  phase: number;
  source?: Pose;
  pose?: Pose;
  under?: Ctx;
  over?: Ctx;
  scratch?: Ctx;
  dirty: boolean;
}

// A finish overlay can retain a shallow copy of the motion on an interruption.
// Drop the canvases there too, without touching the underlying gait sprite.
function release(layer: { euro?: EuroPlant }) {
  const plant = layer.euro;
  if (!plant) return;
  plant.under = plant.over = plant.scratch = undefined;
  plant.pose = plant.source = undefined;
  layer.euro = undefined;
}

// Keep the second support fixed while the 15 Hz gait travels with the hips.
// Store the ground point in court space so a pan does not drag the shoe.
export function euroPlant(layer: { euro?: EuroPlant }, cam: CourtCamera, p: PlayerState,
  s: MatchState, a: Pose | undefined, sole: (pose: Pose, leg: Leg) => { lift: number }): Pose | undefined {
  if (!a?.illustrated || a.view !== 'side' || cam.getCameraMode() !== 'sideline' ||
      p.index !== s.owner || p.team !== s.team || s.phase !== PlayPhase.Carry ||
      p.actionId !== EWebAction.EuroStep || s.ultimate || s.blocked || p.down || p.stun ||
      finishTake(cam, s)?.style !== 'euro') {
    release(layer);
    return;
  }
  const phase = finishPhase(p, s);
  const side = p.actionSide === -1 ? 1 : -1;
  const key = side > 0 ? 'right' : 'left';
  const leg = a[key];
  let plant = layer.euro;
  if (plant && (plant.cam !== cam || plant.serial !== p.actionSerial || plant.dir !== a.dir ||
      plant.side !== side || s.live < plant.live || s.live - plant.live > .075 || phase < plant.phase)) {
    release(layer);
    plant = undefined;
  }
  // On the last held drawing restore the authored ankle before releasing
  // both cached layers. Never redraw the torso just to leave the plant.
  if (phase < .33 || (phase >= .57 && plant?.source !== a)) {
    release(layer);
    return;
  }
  if (!plant) {
    if (phase > .47 || p.z > .001 || sole(a, leg).lift > .7) return;
    const offset = (a.x - cam.project(p.x, p.y).x) / a.scale + leg[2] * a.dir;
    layer.euro = plant = { cam, serial: p.actionSerial, dir: a.dir, side, x: p.x, y: p.y,
      offset, live: s.live, phase, dirty: true };
  }
  const held = plant.source === a ? plant.pose : undefined;
  if (held && plant.live === s.live && plant.phase === phase &&
      held.x === a.x && held.y === a.y && held.scale === a.scale) return held;
  plant.live = s.live;
  plant.phase = phase;
  plant.source = a;
  const support: Leg = [...leg];
  if (phase < .57) {
    const projected = (cam.project(plant.x, plant.y).x - a.x) / a.scale + plant.offset;
    const weight = 1 - ease((phase - .50) / .07);
    const x = leg[2] + clamp(projected * a.dir - leg[2], -15, 15) * weight;
    // The profile faces positive local X even on a mirrored drive.
    const hipX = side * 5.4 * a.twist;
    const dx = x - hipX, dy = leg[3] - a.hip - 1;
    const angle = Math.atan2(dx, dy) + Math.acos(clamp(Math.hypot(dx, dy) / 44));
    support[0] = hipX + 22 * Math.sin(angle);
    support[1] = a.hip + 1 + 22 * Math.cos(angle);
    support[2] = x;
  }
  plant.dirty = !held || held[key][2] !== support[2] || held[key][0] !== support[0];
  return plant.pose = { ...a, [key]: support, density: held?.density ?? 0,
    uniform: held?.uniform, sprite: plant.pose?.sprite };
}
