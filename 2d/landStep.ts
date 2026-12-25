import { ease } from './easing';
import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { Pose } from '../cartoonRig';
import { turnFeet } from './posterTurn';

// Val can start running while the shooting arm is still descending. Move
// only the illustrated lower layer between the cached follow-through poses.
export function landStep(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose): Pose | undefined {
  if (p.actionId !== EWebAction.Jumper || p.id !== 'val_kovacs' || p.z || p.air || p.stun || p.down ||
      p.index !== s.owner || s.phase !== PlayPhase.Shot || s.ultimate || s.blocked || p.lay || p.crossAge ||
      a.action !== 'release' || !a.illustrated || !(a.scale > 0)) return;
  const side = cam.getCameraMode() === 'sideline';
  if (a.view !== (side ? 'side' : 'back')) return;

  // Only the acceleration from a stationary two-foot landing. The first
  // velocity sample contributes a full simulation step to the distance.
  const t = p.actionAge - .50, speed = Math.hypot(p.vx, p.vy);
  if (!(t > 0 && t <= .40 && speed >= .06 && speed / t >= 9 && speed / t <= 16)) return;
  const travel = (t + 1 / 60) * .5;
  const progress = speed * travel;
  if (progress > 1.16) return;
  const o = cam.project(p.x, p.y, 0);
  const origin = cam.project(p.x - p.vx * travel, p.y - p.vy * travel, 0);
  const dx = (o.x - origin.x) * a.dir / a.scale, dy = (o.y - origin.y) / a.scale;
  if (!Number.isFinite(dx + dy) || (side ? dx <= 0 : dy >= 0)) return;

  const pose: Pose = { ...a, left: [...a.left], right: [...a.right] };
  for (const sign of [-1, 1] as const) {
    const lead = sign === 1, leg = lead ? pose.right : pose.left;
    // First bring the trailing shoe under the hips. Only then advance
    // the leading foot, allowing the trailing heel to rise into the run.
    const u = lead ? ease((progress - .225) / .625) : ease((progress - .036) / .22);
    const release = ease((progress - .55) / .47);
    const reach = lead ? (side ? 1.02 : .98) : .47;
    const factor = reach * u / progress - 1;
    const lift = (side ? (lead ? 6 : 5) : 3) * Math.sin(u * Math.PI) + (lead ? 0 : release * 4);
    let floor = side ? Math.min(3.3, Math.max(-3.3, dy * factor)) * (1 - release)
      : Math.min(4.4, Math.max(-5.2, dy * factor)) * (1 - ease((progress - .70) / .35));
    let x = sign * (side ? 14 : 18) + dx * factor + (side ? (lead ? -4 : 2) : (lead ? -6 : 5)) * u;
    x += ((lead ? 11 : -12) - x) * ease(lead ? (progress - .91) / .20 : (progress - .665) / .445);

    // Trade a little projected floor travel for knee flex at the rear view's longest reach.
    const hx = sign * 5.4 * a.twist, hy = a.hip + 1, vx = x - hx;
    floor = Math.min(floor, Math.sqrt(Math.max(0, 43.45 ** 2 - vx ** 2)) + hy + 5 + lift);
    const y = floor - lift, vy = y - 5 - hy, span = Math.hypot(vx, vy);
    if (!(span >= 1 && span <= 43.46)) return;
    const bend = (side ? .91 : .57 * sign) * Math.sqrt(484 - span * span / 4);
    leg[0] = hx + vx * .5 + bend * vy / span;
    leg[1] = hy + vy * .5 - bend * vx / span;
    leg[2] = x;
    leg[3] = y - 5;
    leg[4] = 0;
    turnFeet.set(leg, { x: x + (side ? 3.4 : 2 * sign), floor, lift, width: side ? 7.5 : 6.2 });
  }
  return pose;
}
