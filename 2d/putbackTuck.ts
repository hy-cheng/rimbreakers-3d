import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { JointPose } from './poseBlend';

type Tuck = {
  owner: number; serial: number; dir: number; time: number; since: number; x: number; y: number;
};
const tucks = new WeakMap<CourtCamera, Tuck>();

// The projected hold drops to waist height on landing. Ease both hands
// down together from a high, near-side catch. Cross-body catches use putbackSeat.
export function putbackTuck(cam: CourtCamera, s: MatchState, a: JointPose, p: PlayerState,
  x: number, y: number): [number, number] | undefined {
  if (p.actionId !== EWebAction.Putback || s.phase !== PlayPhase.Carry || p.index !== s.owner ||
      s.ultimate || s.blocked || a.view !== 'back' || cam.getCameraMode() !== '2k') return;
  const last = tucks.get(cam);
  if (!last || last.owner !== p.index || last.serial !== p.actionSerial || a.dir !== last.dir ||
      s.live < last.time || s.live - last.time > .07) {
    if (p.z > .95 && y < -76 && x > 0)
      tucks.set(cam, { owner: p.index, serial: p.actionSerial, dir: a.dir, time: s.live, since: s.live, x, y });
    return;
  }
  if (s.live - last.since > .31) return;
  const step = 285 * (s.live - last.time);
  last.time = s.live;
  const dx = x - last.x, dy = y - last.y;
  const span = Math.hypot(dx, dy);
  if (dy > 0 && p.z < .7 && span > step) {
    last.x += dx * step / span;
    last.y += dy * step / span;
    return [last.x, last.y];
  }
  last.x = x;
  last.y = y;
}
