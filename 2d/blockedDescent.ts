import type { CourtCamera } from '../court';
import type { Pose } from '../cartoonRig';
import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import { blendArm } from './poseBlend';
import { ease } from './dunks/playback';

const stoppedLayup = new WeakMap<CourtCamera, {
  id: string; owner: number; serial: number; mode: string; time: number; height: number; pose: Pose;
}>();

// A swat can clear the shooter's height and action on the first hit-stop tick.
// Hold the last release through the freeze, then settle before the next jump.
export function blockedDescent(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose) {
  const take = stoppedLayup.get(cam);
  if (p.index !== s.owner || !a.illustrated || s.ultimate || s.oop || s.stop || p.stun || p.down) {
    if (take?.owner === p.index) stoppedLayup.delete(cam);
    return;
  }
  if (s.phase === PlayPhase.Shot && a.action === 'release' && p.z > .04 &&
      (p.actionId === EWebAction.Layup_L || p.actionId === EWebAction.Layup_R)) {
    stoppedLayup.set(cam, { id:p.id, owner:p.index, serial:p.actionSerial,
      mode:cam.getCameraMode(), time:s.live, height:p.z, pose:a });
    return;
  }
  if (!take) return;
  if (take.id !== p.id || take.owner !== p.index || take.mode !== cam.getCameraMode() ||
      s.live < take.time || s.live - take.time > .085 || !s.blocked || s.phase !== PlayPhase.Loose ||
      p.actionId !== EWebAction.Idle || ((p.actionSerial - take.serial) & 65535) !== 1 ||
      p.actionAge >= .16 || p.z || p.air) {
    stoppedLayup.delete(cam);
    return;
  }
  take.time = s.live;
  const from = take.pose, t = ease(p.actionAge / .16);
  const pos = cam.project(p.x, p.y, take.height * (1 - t));
  const b: Pose = { ...from, x:pos.x, y:pos.y, scale:a.scale, density:0, sprite:a.sprite,
    left:[...from.left], right:[...from.right], front:[...a.front], rear:[...a.rear] };
  for (const key of ['hip','lean','twist','tilt','squish'] as const)
    b[key] += (a[key] - from[key]) * t;
  for (const key of ['left','right'] as const) {
    const leg = b[key];
    for (const i of [0,1,2,3,4] as const) leg[i] += (a[key][i] - leg[i]) * t;
  }
  for (const key of ['front','rear'] as const) {
    const arm = b[key], side = key === 'front' ? -1 : 1;
    const u = key === 'front' ? ease(p.actionAge / .13) : t;
    blendArm(from[key], arm, u);
    arm[2] += side * 42 * u * (1 - u);
    arm[0] += side * 34 * u * (1 - u);
  }
  if (t > .52 && from.view === 'back' && a.view === 'front') {
    b.view = 'side';
    b.profile = true;
    b.faceQuarter = undefined;
    b.quarter = undefined;
  }
  return b;
}
