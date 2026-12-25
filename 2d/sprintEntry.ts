import { ease } from './easing';
import type { CourtCamera, ProjectedPoint } from '../court';
import type { Pose } from '../cartoonRig';
import { PlayPhase, type MatchState } from '../../sim/types';

// Keep the last running drawing in local space as the camera follows the stop.
const steps = new WeakMap<CourtCamera, {
  live: number; mode: string; owner: number; id: string; pose: Pose;
}>();

export function rememberSprint(cam: CourtCamera, s: MatchState, pose: Pose) {
  steps.set(cam, {live:s.live, mode:cam.getCameraMode(), owner:s.owner, id:s.players[s.owner].id, pose});
}

function entry(cam: CourtCamera, s: MatchState) {
  const t = s.playElapsed ?? 1;
  if (s.phase !== PlayPhase.Tell || t < 0 || t >= .17) return;
  const old = steps.get(cam);
  if (!old || old.owner !== s.owner || old.id !== s.players[s.owner]?.id ||
      old.mode !== cam.getCameraMode() || s.live < old.live ||
      Math.abs(s.live - t - old.live) > .067) return;
  return old.pose;
}

// Meet the first authored floor mark without a second pickup.
export function entryBall(cam: CourtCamera, s: MatchState, target: ProjectedPoint, size: number) {
  const old = entry(cam,s);
  if (!old || old.ballX == null || old.ballY == null) return target;
  const p = s.players[s.owner], root = cam.project(p.x,p.y,p.z);
  const u = (s.playElapsed ?? 0) / .17, scale = root.scale * size;
  const x = root.x + old.ballX * old.dir * scale * (1 + .6 * old.squish);
  const y = root.y + old.ballY * scale * (1 - old.squish);
  const floor = root.y - 11 * target.scale;
  return {...target, x:x + (target.x-x)*ease(u),
    y:floor - Math.max(0, floor-y)*(1-u*u)};
}

export function brakeSprint(cam: CourtCamera, s: MatchState, a: Pose) {
  const old = entry(cam,s);
  if (!old || old.dir !== a.dir || old.view !== a.view) return;
  const t = s.playElapsed ?? 0;
  const rise = ease((t-.025)/.125);
  for (const key of ['hip','lean','twist','tilt'] as const)
    a[key] = old[key] + (a[key]-old[key])*rise;
  a.hip += 2.5 * Math.sin(Math.PI * t/.17);
  for (const key of ['left','right'] as const) {
    const from = old[key], to = a[key];
    const first = from[3] >= old[key==='left'?'right':'left'][3];
    // If the stride ended on a planted shoe, land the free foot before
    // lifting and resetting the support. Otherwise stagger the landings.
    const planted = first && from[3] >= -5.5;
    const partnerDown = !first && Math.max(old.left[3],old.right[3]) >= -5.5;
    const step = planted ? ease((t-.075)/.09) : ease(t/(first || partnerDown ? .08 : .14));
    const lift = planted ? Math.min(5, Math.abs(to[2]-from[2])*.5)*Math.sin(Math.PI*step) : 0;
    for (let i=0; i<5; i++) to[i] = from[i] + (to[i]-from[i])*step;
    to[3] -= lift;
    to[1] -= .5*lift;
  }
}

export function settleSprintArms(cam: CourtCamera, s: MatchState, a: Pose) {
  const old = entry(cam,s);
  if (!old || old.dir !== a.dir || old.view !== a.view) return;
  const u = ease((s.playElapsed ?? 0)/.16);
  for (const key of ['front','rear'] as const) {
    const from = old[key], to = a[key];
    for (const i of [0,1,2,3] as const) to[i] = from[i] + (to[i]-from[i])*u;
  }
}
