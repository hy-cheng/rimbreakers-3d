import type { Motion, Pose } from '../cartoonRig';
import type { CourtCamera } from '../court';
import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import { dunkFrame, ease } from './dunks/playback';
import type { Leg } from './body';
import { inMotion } from './anticipation';

type Joint = (a: Pose, x: number, y: number) => readonly [number, number];

// The shared grounded exit uses the plant in moves/actionPoses. A lifted,
// turning or traveling animation needs to keep its own landing and reach.
const planted = (leg: Leg, x: number) => Math.abs(leg[2] - x) < 1 &&
  Math.abs(leg[3] + 5) < .5 && Math.abs(leg[4]) < .1;

// These two power finishes leave the rim with the right shoe leading.
// The old pose is the grounded exit. Preserve it and the history of the
// rim release, including the hand that the descent uses on its next tick.
export function braceDunkLanding(cam: CourtCamera, s: MatchState, p: PlayerState,
  m: Motion, contact: Motion, joint: Joint): Motion {
  if (s.phase !== PlayPhase.Inbound || p.pose !== 'Celebrate_Score' || p.z || p.air ||
      p.vx || p.vy || p.stun || p.down) return contact;
  const hit = cam.goalHits[p.team], source = hit?.finish;
  if (!hit?.dunk || !source || source.owner !== p.index || source.ultimate ||
      source.dunkPoster || source.oop || source.dunkCatch) return contact;
  const t = hit.age, old = m.pose!, base = contact.pose!;
  if (t <= .15 || t >= .82 || !base.illustrated || old.action !== 'dunk' || base.action !== 'dunk' ||
      old.view !== 'back' || base.view !== 'back' || old.dir !== base.dir ||
      !planted(old.left, -19) || !planted(old.right, 14) || old.rear[3] >= old.hip - 32) return contact;
  const name = dunkFrame(source)?.name;
  if (name !== 'Power_Breakaway_Swing' && name !== 'Power_Split_Tomahawk') return contact;
  const layer = m.finishLayer ??= { ...m, pose: undefined, contact: undefined };
  const a: Pose = { ...base, density: 0, sprite: layer.pose?.sprite,
    left: [...base.left], right: [...base.right], front: [...base.front], rear: [...base.rear] };

  // Meet the exit stance in court space before the shoe touches down.
  // Leave the far foot free to close and keep both authored floor heights.
  const foot = a.right;
  const target = (old.x - a.x) * a.dir / a.scale + old.right[2] * (1 + .6 * old.squish);
  const dx = (target / (1 + .6 * a.squish) - foot[2]) * ease((t - .15) / .14);
  foot[2] += dx;
  foot[0] += .5 * dx;

  // Soften before contact, fold the thighs in depth, then rise only when
  // the far heel has settled. Keep each knee on its own support line.
  const fold = ease((t - .18) / .21);
  const rise = ease((t - .415) / .19);
  const load = fold * (1 - rise);
  // Meet the next stride's projected hip height and knee lines while
  // the stance is still wide. The feet leave on their own motion clock.
  const tail = 1 - ease((t - .68) / .14);
  const exit = rise * ease(1 - (p.actionSpan - p.actionAge) / .13) * tail;
  // A scorer staying in the celebration sits back into the next beat.
  // Only use that cue when the feed has the following action.
  const hold = inMotion(s, p.index)?.next === EWebAction.CelebrateScore ? exit : 0;
  const sink = (-47 + 12 * fold - a.hip) * ease((t - .18) / .06) * (1 - rise)
    - (47 / (1 - a.squish) + a.hip) * exit + 2.5 * hold;
  a.hip += sink;
  for (const leg of [a.left, a.right]) {
    const hx = (leg === foot ? 5.4 : -5.4) * a.twist;
    leg[0] += (hx + .45 * (leg[2] - hx) - leg[0]) * .87 * (exit - .5 * hold);
    leg[1] += .5 * sink - 2.6 * load;
  }
  foot[0] += (foot[2] - foot[0]) * .52 * load;
  a.front[1] += sink;
  a.front[2] += 2 * exit + 4 * hold;
  a.front[3] += sink;

  // The release flows down past the jersey. Let the forearm curl up
  // beside the shoulder as the body rises, clear of the net.
  const relax = ease((t - .182) / .065) * tail;
  const [sx, sy] = joint(a, 8.6, -22);
  const upper = 1.06 - .85 * rise;
  const lower = .62 - 2.04 * ease((t - .42) / .20);
  const ex = sx + 15 * Math.cos(upper), ey = sy + 15 * Math.sin(upper);
  const wx = ex + 15 * Math.cos(lower), wy = ey + 15 * Math.sin(lower);
  // The next stride turns the forearm in depth. Start that turn on
  // the way up, using the remaining action time to meet its bent elbow.
  const arm = a.rear;
  arm[0] += (ex - 4 * exit - arm[0]) * relax;
  arm[1] += (ey - 6 * exit - 2 * hold - arm[1]) * relax;
  arm[2] += (wx + exit - arm[2]) * relax;
  arm[3] += (wy - 4.5 * hold - arm[3]) * relax;
  arm[5] += (lower + Math.PI / 2 - arm[5]) * relax * (1 - exit);
  layer.pose = a;
  layer.wristMoved = true;
  return layer;
}
