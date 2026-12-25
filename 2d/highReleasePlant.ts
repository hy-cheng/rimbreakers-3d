import { ease } from './easing';
import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { Pose } from '../cartoonRig';
import { finishTake } from './finishTake';
import { footDirection } from './illustratedFootwear';
import { turnFeet } from './posterTurn';

// Only the painted legs follow court travel between held gather drawings.
// The original stance remains available for takeoff and interrupted shots.
export function highReleasePlant(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose): Pose | undefined {
  if (p.actionId !== EWebAction.Floater || p.index !== s.owner || s.phase !== PlayPhase.Carry ||
      p.z || p.air || p.down || p.stun || s.blocked || s.ultimate || p.lay <= 0 ||
      a.view !== 'side' || a.action !== 'gather' || !a.illustrated || a.ballX === undefined ||
      cam.getCameraMode() !== 'sideline' || finishTake(cam, s)?.style !== 'teardrop') return;
  const t = p.actionAge, speed = Math.hypot(p.vx, p.vy);
  if (t <= 0 || t >= .18 || speed <= 2) return;

  // During the ground approach the layup clock advances about .2306 s/m.
  const origin = cam.project(p.x, p.y, 0);
  const at = (time: number) => cam.project(p.x + (time - t) * p.vx / (.2306 * speed),
    p.y + (time - t) * p.vy / (.2306 * speed), 0);
  if ((at(.18).x - origin.x) * a.dir < 0) return;
  const pose: Pose = { ...a, left: [...a.left], right: [...a.right] };
  for (const side of [-1, 1] as const) {
    const lead = side > 0, leg = lead ? pose.right : pose.left;
    const point = at(lead ? .12 : .171);
    const weight = lead ? 1 - ease((t - .115) / .065) : ease((t - .002) / .101);
    const dx = (point.x - origin.x) * a.dir / (a.scale * (1 + .6 * a.squish));
    const dy = ((lead ? at(.078) : point).y - origin.y) / (a.scale * (1 - a.squish));
    const floor = Math.min(4, dy) * weight;
    const lift = lead ? 3.5 * Math.sin(Math.PI * (1 - weight)) + 3 * (1 - ease(t / .057)) : 11 * (1 - weight);
    const roll = lead && Math.abs(footDirection(a, 1)) > .83 ? .155 * ease((t - .076) / .047) * weight : 0;
    const reach = lead ? Math.min(18, dx) * (.28 + .72 * ease(t / .057)) : dx;
    const x = leg[2] + reach * weight - (lead ? 0 : 8 * (1 - weight)), y = floor - lift;
    const hx = side * 5.4 * a.twist, hy = a.hip + 1;
    const vx = x - hx, vy = y - 5 - hy, span = Math.hypot(vx, vy);
    if (span < 1 || span > 45) return;
    const bend = Math.sqrt(Math.max(1, 21.9 ** 2 - span * span / 4));
    leg[0] = hx + vx * .5 + bend * vy / span;
    leg[1] = hy + vy * .5 - bend * vx / span;
    leg[2] = x;
    leg[3] = y - 5;
    leg[4] = roll;
    // Counter the profile shoe's heel rotation about the painted toe.
    turnFeet.set(leg, { x: x + 3.4 + 5.15 * (1 - Math.exp(-roll * 1.45 * 17)), floor, lift, width: 7.5 });
  }
  return pose;
}
