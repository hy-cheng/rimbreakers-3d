import { runningRight, strideRight } from './strideTransfer';
import type { Pose } from '../cartoonRig';
import type { Joint, Leg } from './body';
import { ease } from './easing';
import { runSupport } from './offBallRun';
import { setRunShoe } from './runShoe';
import { stridePelvis } from './strideFlow';

// Sagittal thigh and shin angles from down, positive towards travel.
// CMU 127_08, F84-102 over support and F102-124 through flight. The
// opposite leg has its own fold. Mirror the phases, not the ball hand.
// Each part of a step is retimed separately to the player's strike clock.
const bearing = [[46,-14], [37,-30], [23,-42], [8,-51], [-10,-56]];
const trailing = [[-18,-93], [-2,-98], [18,-90], [34,-73], [44,-47]];
const peel = [bearing[4], [-26,-59], [-30,-70], [-23,-91], trailing[0]];
const landing = [trailing[4], [46,-17], [44,6], [43,10], bearing[0]];

function arc(path: number[][], u: number, axis: number) {
  const t = 4 * u;
  const i = Math.min(3, Math.floor(t));
  const a = path[i][axis], b = path[i+1][axis];
  const c = i ? .5*(b-path[i-1][axis]) : b-a;
  const d = i < 3 ? .5*(path[i+2][axis]-a) : b-a;
  const f = t - i;
  return (a + f*(c + f*(3*(b-a)-2*c-d + f*(2*(a-b)+c+d)))) * Math.PI/180;
}

export function runDepth(speed: number, forward: number, away: number) {
  return ease((speed-2.8)/1.75) * ease((forward-.38)/.48) * ease((away-.7)/.25);
}

// The sole already owns court depth and contact. Use the view projection
// for the knee, so a thigh pointing into the lens can hide behind the hem
// without cutting the shin in half. Only the airborne foot can change lift.
export function forwardStride(a: Pose, phase: number, speed: number, size: number, stiff: boolean,
    burst: number, blend: number, floor: WeakMap<Leg, number>, joint: Joint) {
  const spine = a.spine;
  if (!spine || blend <= .001 || !floor.has(a.left) || !floor.has(a.right)) return;
  const { support } = runSupport(speed, size, stiff, burst);
  const beat = phase / Math.PI;
  const step = beat - Math.floor(beat);
  const load = Math.cos(2*Math.PI*(step - .17));
  const swing = Math.cos(phase - .3);
  spine.stride = { phase, weight: blend };
  const oldNear = joint(a,-8.6,-22), oldFar = joint(a,8.6,-22);
  // Carry the pelvis over the pad. The rib cage pitches into depth and
  // rotates opposite the stride, pulling the unloaded shoulder through.
  a.hip += blend * (-41.5 + 1.22*load - a.hip);
  const height = spine.height ?? 1, slope = spine.slope ?? 0;
  spine.height = height + blend * (.805 - .032*load - height);
  a.lean += blend * (.47*a.lean + .042*swing - a.lean);
  spine.slope = slope + blend * (.2*swing - slope);
  spine.chest += blend * (1.35*swing - spine.chest);
  spine.ribs += blend * (-.64*swing - spine.ribs);
  const pelvis = stridePelvis(a);
  for (const side of [-1,1] as const) {
    const arm = side < 0 ? a.front : a.rear;
    const old = side < 0 ? oldNear : oldFar, now = joint(a,side*8.6,-22);
    arm[0] += now[0]-old[0];
    arm[1] += now[1]-old[1];
    arm[2] += now[0]-old[0];
    arm[3] += now[1]-old[1];
    const leg = side < 0 ? a.left : a.right;
    // A rear turn can exchange drawing slots after the gait was sampled.
    // Preserve the same leg's contact clock without changing the arm beat.
    const time = beat + ((side > 0) !== (runningRight(a) !== strideRight(a)) ? 1 : 0);
    const local = time - 2*Math.floor(time/2);
    const holding = step <= support;
    const u = holding ? step/support : (step-support)/(1-support);
    const path = local < 1 ? (holding ? bearing : peel) : (holding ? trailing : landing);
    const upper = Math.max(.16, Math.cos(arc(path,u,0)+.71));
    const lower = Math.max(.19, Math.cos(arc(path,u,1)+.71));
    const hy = a.hip + 1 + side*5.4*a.twist*(pelvis?.roll ?? 0);
    const depth = floor.get(leg)!;
    // Toe clearance peaks just after the opposite strike (F86), well
    // before the knee passes. Continuing to lift through the pass would
    // bury the trailing shoe in the shorts. Follow the existing pin into
    // and out of contact, independently of screen-space floor motion.
    if (local > support) {
      const peak = 15.6 + 1.2*burst;
      const lift = local < 1 ? peak*ease(u)
        : holding ? peak*(1 - .716*ease((u-.085)/1.11))
        : peak*(1 - .716*ease(.915/1.11))*(1-u)*(1-u*.65);
      const air = ease((-leg[3]-5)/1.85);
      leg[3] += blend * air * (-5-lift-leg[3]);
      // Keep the heel trailing its knee on the way out. When a runner
      // veers, only the airborne shoe can come back toward its hip.
      const track = side*5.4*a.twist + (pelvis?.shift ?? 0);
      const point = side*(leg[2]-track);
      const carry = Math.min(4.3, Math.max(0, -point-.65)) * ease(lift/8) * blend;
      leg[2] += side*carry;
      leg[0] += side*carry*.42;
    }
    const span = leg[3]+depth-hy;
    const drop = Math.max(span-21.6, Math.min(21.6, span*upper/(upper+lower)));
    leg[1] += blend * (hy + drop - leg[1]);
    setRunShoe(leg, local/2, support/2, blend);
  }
}
