import type { Pose } from '../cartoonRig';
import type { CourtCamera } from '../court';
import type { MatchState, PlayerState } from '../../sim/types';
import { motionHistory } from './illustratedMotion';
import { skillForm } from './skillForm';

interface Load {
  mode: string; time: number; chest: number; cloth: number; ends: number;
  pose: Pose; head: number; collar: number; waist: number;
}
const history = motionHistory<Load>();

// The shoulder drives, jersey follows, loose hair settles last. Differences
// between the responses vanish at steady speed, leaving the stride intact.
export function followThrough(a: Pose, cam: CourtCamera, p: PlayerState, s: MatchState, across: number) {
  const slot = history(cam, p);
  const last = slot.value;
  if (!a.illustrated || p.z > .04 || a.isolated ||
      (a.action !== 'run' && a.action !== 'dribble' && a.action !== 'idle') ||
      (a.action !== 'idle' && !a.spine)) {
    slot.value = undefined;
    return;
  }
  const speed = Math.hypot(p.vx, p.vy);
  const forward = (p.faceX * p.vx + p.faceY * p.vy) / Math.max(.35, speed);
  const drive = p.sprinting && a.action !== 'idle'
    ? Math.max(0, Math.min(1, (speed - 1) / 2.5)) * Math.max(0, Math.min(1, forward * 1.5)) : 0;
  const heading = Math.max(-1, Math.min(1, across / Math.max(3, speed)));
  const mode = cam.getCameraMode();
  const dt = last ? s.live - last.time : 0;
  if (!last || last.mode !== mode || dt < 0 || dt > .12 || s.paused || s.freeze) {
    slot.value = { mode, time: s.live, pose: a, head: heading, collar: heading, waist: heading, chest: drive, cloth: drive, ends: drive };
    return;
  }
  if (last.pose === a) return;
  last.pose = a;
  last.time = s.live;
  const stiff = skillForm(p).stiff;
  const rate = dt * (stiff ? .82 : 1);
  last.chest += (drive - last.chest) * -Math.expm1(-32 * rate);
  last.cloth += (drive - last.cloth) * -Math.expm1(-11 * rate);
  last.ends += (drive - last.ends) * -Math.expm1(-6 * rate);
  // Track screen travel independently of the sprite's discrete mirror.
  // The gaze picks up the new lane first, then collar, then the low ribs.
  last.head += (heading - last.head) * -Math.expm1(-36 * rate);
  last.collar += (heading - last.collar) * -Math.expm1(-15 * rate);
  last.waist += (heading - last.waist) * -Math.expm1(-7 * rate);
  const lead = a.dir * (last.head - last.collar);
  const trail = a.dir * (last.collar - last.waist);
  const load = (last.chest - last.cloth) * (stiff ? .58 : 1);
  const lag = last.cloth - last.ends;
  // Use existing painted hair pivots and jersey bands. No extra layers or
  // movement of the waistband, neck attachment, feet or hand targets.
  a.whip += .68 * lag + .32 * trail;
  // Cap the independent neck lead on hard direction changes.
  a.tilt += Math.max(-.105, Math.min(.105, .39 * lead));
  if (a.spine) {
    const reach = load * (a.view === 'side' ? 1 : .36);
    a.spine.chest += 1.55 * reach + 1.05 * trail;
    a.spine.roll += .058 * reach + .041 * lead;
    a.spine.ribs -= .85 * lag + .62 * trail;
  }
}

