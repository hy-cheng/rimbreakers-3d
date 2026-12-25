import type { Pose } from '../cartoonRig';
import type { BodyView } from './playerProjection';
import { smoothStep } from './easing';
import { soraiaKitReady } from './soraiaKit';

// A long outside plant lets the hips travel past the braking shoe. Choose
// the mark while the shoe is in flight, never chase the active camera
// once the foot has met the floor.
export function driveStride(a: Pose, lead: number, across: number, travel: number) {
  if (a.illustrated !== 'soraia_vance' || !soraiaKitReady() || lead * across < .82) return;
  const stride = smoothStep(14, 31, Math.abs(travel)) * smoothStep(.82, .97, lead * across);
  if (stride < .05) return;
  const ordinary = 12 - Math.min(11, Math.abs(travel) * .30);
  return ordinary + stride * (13.3 - ordinary);
}

export function loadDrive(a: Pose, view: BodyView, age: number) {
  if (a.illustrated !== 'soraia_vance' || !a.spine || !soraiaKitReady()) return;
  const drop = smoothStep(1.12, 1.32, age) * (1 - smoothStep(1.438, 1.61, age));
  if (!drop) return;
  const forward = view.f[0];
  const open = drop * smoothStep(.60, .94, Math.abs(forward));
  a.hip += 3.6 * drop;
  a.driveBrace = open;
  a.lean += .145 * open * forward;
  a.tilt -= .045 * open * forward;
  a.spine.chest += 1.02 * open * forward;
  a.spine.slope = (a.spine.slope ?? 0) - .23 * open * forward;
}
