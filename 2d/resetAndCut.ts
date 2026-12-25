import { EWebAction, PlayPhase, WebActionFlags, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import { actorScale, ballPoint, viewMotion } from './ball';
import type { Arm, Leg, Point } from './body';
import { elbow } from './dunks/mechanics.mjs';
import { ease } from './dunks/playback';
import { clamp } from './ink';
import { offBallArms } from './offBallArms';
import { offBallRun } from './offBallRun';
import { skillForm } from './skillForm';
import { blendArm, type Action, type JointPose } from './poseBlend';

type Pose = JointPose & {
  action: Action;
  illustrated?: string;
  postDepth?: 'front' | 'behind';
  clip?: string;
  x: number;
  y: number;
  scale: number;
  squish: number;
  square: boolean;
  profile: boolean;
};

// The stamped location belongs to a drawing, not its moving paint origin.
const resetDrawings = new WeakMap<Pose, { x: number; y: number; route: boolean; time: number }>();

export function holdResetFacing(a: Pose) {
  return resetDrawings.has(a);
}

// Shoulder-relative elbow and wrist offsets keep Amara's forearms visible
// as the short outlet moves away from her and up the court.
type PressKey = readonly [seconds: number, ex: number, ey: number, wx: number, wy: number];
const downCourt: readonly PressKey[][] = [
  [[.01,-7,15,1,16],[.036,-7,14,2,8],[.10,-5,12,6,6],[.17,2,9,13,-1],
    [.26,0,11,10,4],[.34,-8,14,1,17],[.44,-7,15,-8,26]],
  [[.01,10,14,3,16],[.034,1,9,10,16],[.10,4,12,16,9],[.17,10,8,23,-1],
    [.26,7,9,22,7],[.34,6,10,16,19],[.44,7,15,8,26]],
];
const acrossCourt: readonly PressKey[][] = [
  [[.01,-7,15,2,16],[.034,1,10,-4,16],[.10,0,12,-11,11],[.17,-6,14,-17,8],
    [.26,-10,9,-21,8],[.34,-7,10,-16,17],[.44,-7,15,-6,26]],
  [[.01,8,15,1,15],[.035,7,14,-4,9],[.10,4,14,-7,10],[.17,-6,10,-19,6],
    [.26,-3,11,-15,9],[.34,5,12,-4,19],[.44,7,15,6,26]],
];

function outletPress(arm: Arm, [sx,sy]: Point, keys: readonly PressKey[], time: number) {
  const i = keys.findIndex(k => k[0] >= time);
  if (i < 1) return;
  const lo = keys[i-1], hi = keys[i];
  const t = (time-lo[0]) / (hi[0]-lo[0]);
  const mix = ease((time-.01)/.025) * ease((.44-time)/.06);
  const at = (j: number) => lo[j]+t*(hi[j]-lo[j]);
  arm[0] += mix*(sx+at(1)-arm[0]);
  arm[1] += mix*(sy+at(2)-arm[1]);
  arm[2] += mix*(sx+at(3)-arm[2]);
  arm[3] += mix*(sy+at(4)-arm[3]);
  arm[5] = Math.atan2(arm[3]-arm[1],arm[2]-arm[0])+Math.PI/2;
}

export function cutRoute(p: PlayerState, s: MatchState) {
  if (p.actionId !== EWebAction.Cut || p.air || p.z > .04 || p.stun || p.down ||
      s.ultimate || p.actionFlags & (WebActionFlags.Poster | WebActionFlags.Ultimate)) return false;
  const passer = s.players[s.owner];
  const holder = passer?.actionId;
  // A pass between teammates leaves the third runner in the same stride.
  // The target still needs the receiving pose, even before CatchBall starts.
  const throughPass = s.phase === PlayPhase.Pass && !s.oop && !s.blocked &&
    passer && passer.actionPartner !== p.index && s.players[passer.actionPartner]?.team === p.team;
  return (s.phase === PlayPhase.Carry || throughPass) &&
    holder !== undefined && holder !== EWebAction.Crossover_L && holder !== EWebAction.Crossover_R &&
    holder !== EWebAction.PassLob && holder !== EWebAction.PostBackDown &&
    holder !== EWebAction.PostDropStep && holder !== EWebAction.ElbowSeal &&
    !(holder >= EWebAction.ShotGather && holder <= EWebAction.Dunk_AlleyOop) &&
    p.team === s.team && p.index !== s.owner && p.actionPartner === s.owner && p.actionPhase < 1;
}

export function resetAndCut<T extends Pose>(a: T, previous: T | undefined, cam: CourtCamera,
    p: PlayerState, s: MatchState, runPhase: number, lateral: number,
    travelDepth: number, sprint: boolean, impulse: number,
    joint: (a: T, x: number, y: number) => Point, sole: (a: T, leg: Leg) => { x: number; lift: number }) {
  if (!a.illustrated || a.postDepth || p.down || p.stun || p.air || p.z > .04 ||
      p.actionFlags & (WebActionFlags.Poster | WebActionFlags.Ultimate) ||
      s.ultimate || a.poseAction === 'stun' || a.poseAction === 'swipe' || (a.action !== 'run' && a.action !== 'idle')) return;
  const route = cutRoute(p, s);
  const scoring = p.actionId === EWebAction.CelebrateScore && s.phase === PlayPhase.Inbound;
  const inbound = p.actionId === EWebAction.InboundPass && p.index === s.owner &&
    s.phase === PlayPhase.Inbound && s.made && s.playDuration && s.players[p.actionPartner];
  if (!route && !scoring && !inbound) return;
  const speed = Math.hypot(p.vx, p.vy);
  const stride = ease((speed - .45) / 2.35);
  const runningCut = route && a.poseAction === 'run';
  if (runningCut && stride === 1) return;
  resetDrawings.set(a, { x: p.x, y: p.y, route, time: s.live });
  // For a pass into depth, show the open shoulder. A back-facing jersey
  // would place the foreground ball on the player's spine at release.
  const orbit = cam.getCameraMode() === '2k';
  if (inbound && orbit) {
    a.dir = Math.sign(cam.project(inbound.x, inbound.y).x - a.x) || a.dir;
  }
  const { dir, scale } = a;
  if (route || scoring) {
    // Keep the load when stopped. As travel resumes, carry the same running
    // phase through the release of the cut and through the score reaction.
    const stiff = a.action === 'run' && skillForm(p).stiff;
    const gait = offBallRun(runPhase, speed, lateral, travelDepth, sprint, impulse, actorScale(p), 0, stiff);
    const load = route ? 1 - stride : 0;
    // At speed the ordinary run has already paid for its lean and braking.
    // Ease into the held stance over the remaining steps of the cut.
    const weight = runningCut ? load : route ? 1 : stride;
    // A moving cut already has a bearing shoe. Keep its gait until
    // the player is slow enough to set both feet under the hips.
    const stanceWeight = route && a.action === 'run' ? weight * (1 - ease((speed - .27) / .78)) : weight;
    const oldHip = a.hip;
    a.hip += weight * (gait.hip + load * 6 - a.hip);
    a.squish *= 1 - weight;
    a.lean += weight * (gait.lean * stride + load * (.14 * a.lean + .12 * lateral * Math.max(0, impulse)) - a.lean);
    a.tilt += weight * (-.48 * a.lean - a.tilt);
    a.twist += weight * (gait.twist + load * (.91 - gait.twist) - a.twist);
    for (const side of [-1,1]) {
      const name = side < 0 ? 'left' : 'right';
      // Keep both knees a little forward of the projected hip-to-ankle line.
      const stance: Leg = [side * 11 + 2,-22,side * 18,-5,0];
      const l = a[name];
      for (let n=0;n<5;n++) l[n] += stanceWeight * (gait[name][n] * (1-load) + stance[n] * load - l[n]);
    }
    const pump = offBallArms(runPhase, speed, lateral, a.view, a.hip, a.lean, a.twist, 0, stiff);
    for (const side of ['front','rear'] as const) {
      const arm = a[side];
      arm[1] += a.hip-oldHip; arm[3] += a.hip-oldHip;
      if (route) {
        const sign = side === 'front' ? -1 : 1;
        const ready: Arm = [sign*21,-45,sign*29,-55,'open',sign*.65];
        blendArm(ready, pump[side], stride);
        if (runningCut) blendArm(arm, pump[side], weight);
        a[side] = pump[side];
      } else if (scoring) {
        // The authored fist swaps arms with view. Keep it on the side
        // of travel while the runner turns, then lower it into the stride.
        const sign = side === 'front' ? -1 : 1;
        const lift = Math.sin(Math.PI*clamp(p.actionPhase/.72));
        const high = sign*dir === (p.team ? 1 : -1);
        const target: Arm = high
          ? [sign*22,a.hip-27-lift*7,sign*24,a.hip-30-lift*22,'fist',sign*.25]
          : [sign*22,a.hip-12,sign*31,a.hip-3,'open',-sign*2];
        blendArm(target,pump[side],ease((p.actionPhase-.4)/.2));
        blendArm(arm,pump[side],ease(p.actionPhase/.16));
        a[side]=pump[side];
      }
    }
  }
  let gathering = false;
  if (inbound) {
    // The scored reset lifts to 1.30 m, then flight starts at the inbounder's
    // centre. The simulation can still face the baseline. Open to the floor.
    const target = inbound;
    const outlet = viewMotion(cam, target.x - p.x, target.y - p.y);
    const toward = Math.sign((cam.project(target.x,target.y).x-a.x)*dir);
    const away = orbit
      ? clamp(-outlet.depth / Math.max(.01, Math.hypot(outlet.across, outlet.depth))) : 0;
    const release = p.actionAge - (p.actionSpan - s.playDuration!);
    const shortOutlet = p.id === 'amara_okafor' && target.id === 'camille_laurent' &&
      p.team === 1 && target.team === p.team && s.team === p.team && !s.blocked && !s.oop &&
      p.x - target.x > 1 && p.x - target.x < 3 && Math.abs(target.y-p.y) < .65 &&
      toward === (orbit ? 1 : -1) && release > .01 && release < .44;
    // Ease the first pickup only. Leave the final pre-release drawing
    // free to meet the ball even when the release falls inside its hold.
    gathering = release < -.05;
    const scoop = ease((-release-.05)/.04);
    const push = ease((release+.005)/.16);
    const settle = ease((release-.17)/.27);
    const load = 1-push;
    const at = cam.project(p.x,p.y,1.3);
    const x = (at.x-a.x)*dir/scale, y = (at.y-a.y)/scale;
    a.view=orbit ? 'side' : 'front'; a.profile=orbit; a.square=!orbit;
    a.hip=-42+7*load; a.squish=0;
    a.lean=toward*(.23*push*(1-settle)-.07*load);
    a.tilt=-.44*a.lean; a.twist=(orbit ? .76 : .94)-.21*push*(1-settle);
    const r = 9.7*ballPoint(cam,s).scale/scale;
    for (const side of [-1,1]) {
      const key = side < 0 ? 'front' : 'rear';
      const reach = push*(1-settle);
      const wx = (x + side*r + scoop*12)*(1-settle) + toward*(25-12*away)*reach + side*14*settle;
      const wy = y*(1-settle) + scoop*4 - ((side===toward ? 6 : 10)+21*away)*reach - 38*settle;
      const [ex,ey,hx,hy] = elbow(joint(a,side*8.6,-22),wx,wy,side,Math.atan2(.7+reach,side*(1-reach)));
      a[key]=[ex,ey,hx,hy,'open',Math.atan2(hy-ey,hx-ex)+Math.PI/2];
      if (shortOutlet) {
        outletPress(a[key], joint(a,side*8.6,-22), (orbit ? downCourt : acrossCourt)[side<0 ? 0 : 1], release);
      }
      a[side<0?'left':'right']=[side*(14+5*load)+toward*push*3,-24+load*4,side*15,-5,0];
    }
  }

  if (previous) {
    const stamp = route ? resetDrawings.get(previous) : undefined;
    const flip = previous.dir !== dir;
    for (const side of [-1,1]) {
      const wasLeft = flip ? side>0 : side<0;
      const old = wasLeft ? previous.left : previous.right;
      const now = side<0 ? a.left : a.right;
      const dx = flip ? -1 : 1;
      // In a restart the wide stance can collapse before toe-off. Carry
      // the loaded shoe across the drawing, allowing a small amount of roll.
      // Move the knee with the segment midpoint to preserve its bend.
      if (stamp?.route && !flip && speed >= 2 && impulse > 0 && previous.tick + 1 === a.tick) {
        const from = sole(previous, old), to = sole(a, now);
        if (from.lift <= 1 && to.lift <= 1) {
          const travel = viewMotion(cam, p.x - stamp.x, p.y - stamp.y).across;
          const slip = from.x - to.x - travel * dir * 42 / actorScale(p);
          const shift = clamp(slip - clamp(slip, -1, 1), -12, 12);
          now[2] += shift;
          now[0] += shift * .5;
        }
      }
      // A new Cut serial may ask for another drawing one sim tick later.
      // Let the foot lift, but stagger the horizontal recovery.
      if (stamp?.route && !flip && previous.tick === a.tick) {
        const budget = clamp(240 * (s.live - stamp.time), 0, 16);
        const delta = now[2] - old[2];
        const excess = delta - clamp(delta, -budget, budget);
        now[2] -= excess;
        now[0] -= excess * .5;
      }
      const step = Math.max(Math.hypot(now[0]-dx*old[0],now[1]-old[1]),
        Math.hypot(now[2]-dx*old[2],now[3]-old[3]));
      const limit = inbound ? 6.5 : 16;
      if (step>limit) for (let i=0;i<5;i++) {
        const start = old[i]*(i%2 ? 1 : dx);
        now[i] = start+(now[i]-start)*limit/step;
      }
      if (!inbound || gathering) {
        const arm = side<0 ? a.front : a.rear;
        const then = wasLeft ? previous.front : previous.rear;
        const oldArm: Arm = [dx*then[0],then[1],dx*then[2],then[3],then[4],dx*then[5]];
        const travel = Math.hypot(oldArm[2]-arm[2],oldArm[3]-arm[3]);
        const reach = scoring && previous.clip !== a.clip ? 11 : 17;
        if (travel>reach) blendArm(oldArm,arm,reach/travel);
      }
    }
  }
}
