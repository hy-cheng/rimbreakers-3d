import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import { clamp } from './ink';
import { ease } from './dunks/playback';
import { footworkPose } from './moves/footwork';
import type { Leg } from './body';
import type { JointPose, Action } from './poseBlend';

export interface RecoveryPlant {
  x: number;
  y: number;
  end: number;
  lead: number;
  phase: number;
  stamp: number;
  push?: number;
}

type RecoveryPose = JointPose & { recovery?: RecoveryPlant; squish: number; action: Action };
type Balance = (leg: Leg, x: number, y: number, wx: number, wy: number, limit: number) => void;

// Use the same lateral projection as the locomotion rig. The floor support
// stays on one screen side through a front/profile mirror and changes shoes
// after the recovering defender gets their weight over the new support.
export function guardRecovery(a: RecoveryPose, previous: RecoveryPose | undefined,
    p: PlayerState, s: MatchState, t: number, basis: ArrayLike<number>, size: number, balanceJoint: Balance) {
  if (p.air || p.z > .04 || s.owner === p.index) return;
  const move = a.action;
  // Draw only the grounded severe read. Leave short downs and posters alone.
  const seat = p.actionId === EWebAction.AnkleBroken && !p.down && p.actionPhase >= .46;
  const stamp = previous?.recovery;
  const prior = stamp && t >= stamp.stamp && t-stamp.stamp < .12 ? stamp : undefined;
  const interrupted = prior && s.phase === PlayPhase.Tell && p.actionId === EWebAction.Idle && prior.phase >= .76;
  const accelerating = prior && p.actionId === EWebAction.DefenderRecover && move === 'run' &&
    Math.hypot(p.vx,p.vy) > .6 && t > prior.end && t < prior.end + .48;
  const stepping = prior && (interrupted || t >= prior.end - .001) && t < prior.end + .21 &&
    (interrupted || p.actionId === EWebAction.DefenderRecover ||
     (s.phase === PlayPhase.Pass && (p.actionId === EWebAction.Walk || p.actionId === EWebAction.Idle)) || (move === 'guard' &&
      (p.actionId === EWebAction.Contest || p.actionId === EWebAction.Closeout)));
  const returnStep = stepping || accelerating;
  if (!seat && !returnStep) return;
  const { view, dir } = a;
  const side = (p.actionSide || (p.actionMirror ? -1 : 1)) * (view === 'front' ? -1 : 1);
  const lead = prior?.lead ?? side * dir;
  const end = seat ? t + p.actionSpan - p.actionAge : Math.min(t,prior!.end);
  a.recovery = { x:p.x, y:p.y, end, lead, phase: seat ? p.actionPhase : 1, stamp:t };
  if (interrupted && previous) {
    // Complete the push with the original brace when the Tell interrupts it.
    const offset = Math.max(0, previous.hip - 143 * Math.max(0, t-prior.stamp) - a.hip);
    a.hip += offset;
    for (const arm of [a.front, a.rear]) {
      arm[1] += offset;
      arm[3] += offset;
    }
  }
  // A front-to-side turn must not move the bracing palm across the body.
  if (seat && lead !== side * dir) {
    const corrected = footworkPose({...p, actionSide: (lead * dir * (view === 'front' ? -1 : 1)) as PlayerState['actionSide']}, s, view);
    if (corrected) Object.assign(a, corrected);
  }
  if (!seat || p.actionPhase > .61) {
    const shift = prior ? 42*((p.x-prior.x)*basis[0]+(p.y-prior.y)*basis[2])/size : 0;
    const stretch = 1+.6*a.squish;
    const swingLeft = a.left[3] === a.right[3] ? lead === dir : a.left[3] < a.right[3];
    for (const sign of [-1,1]) {
      const leg = sign < 0 ? a.left : a.right;
      const leading = sign * dir === lead;
      const old = previous && (sign*dir*previous.dir<0 ? previous.left : previous.right);
      const land = leading ? .76 : .93;
      const drawIn = clamp((p.actionPhase-(leading ? .61 : .74))/(leading ? .15 : .19));
      let x = leg[2], lift = -leg[3]-5;
      let weight = 1;
      if (seat) {
        const smooth = ease(drawIn);
        const width = (leading ? 23 : 21)*(view==='side' ? .9 : 1);
        x += (sign*width/stretch-x)*smooth;
        lift = leading ? Math.max(lift*(1-smooth),5*Math.sin(Math.PI*drawIn))
                       : lift*(1-smooth)+4*Math.sin(Math.PI*drawIn);
        leg[4] *= 1-smooth;
      }
      if (prior && previous && old && (!seat || prior.phase >= land)) {
        const plant = (previous.dir*old[2]*(1+.6*previous.squish)-shift)*dir/stretch;
        const swing = (sign<0 ? swingLeft : !swingLeft);
        if (accelerating) {
          const age = t-end;
          // Preserve the load side through the initial lateral push. Permit
          // a small roll across the drawing hold as speed increases.
          const support = prior.push || Math.sign(shift) || -lead;
          a.recovery.push = support;
          if (sign * dir === support) {
            const drive = clamp((age-.26)/.18);
            const roll = shift*dir/stretch*clamp((age-.14)/.11)*.38;
            x += (plant+roll-x)*(1-ease(drive));
            lift = 7*Math.sin(Math.PI*drive);
          } else {
            const step = clamp((age-.1)/.2);
            const release = clamp((age-.39)/.09);
            const roll = shift*dir/stretch*.4;
            const landing = sign * 9;
            x = prior.stamp-end >= .299 ? plant + roll + (x-plant-roll)*ease(release) : plant + (landing-plant)*ease(step);
            lift = 6*Math.sin(Math.PI*step)+4*Math.sin(Math.PI*release);
          }
          weight = 1-ease(clamp((age-.33)/.16));
          leg[4] *= 1-weight;
        } else if (interrupted) {
          // Finish on the bracing side while the other foot returns, then close.
          const age = t-end;
          const transfer = leading ? clamp((age-.085)/.085) : clamp(age/.13);
          x = plant + (x-plant)*ease(transfer);
          lift = 4*Math.sin(Math.PI*transfer);
          leg[4] *= transfer;
          weight = Math.max(.75,1-ease(transfer));
        } else {
          const u = seat ? 0 : clamp((t-end-(swing ? .015 : .03))/.115);
          weight = 1-ease(u);
          const stride = Math.abs(plant-x);
          x += clamp(plant-x,-18,18)*weight;
          lift = (1-weight)*Math.max(0,lift)+(swing ? Math.min(4,stride*.6)*Math.sin(Math.PI*u) : 0);
          leg[4] *= 1-weight;
          // The next assignment may be a pass. The upright idle has a much
          // narrower stance. Step into it instead of snapping both ankles in.
          if (!seat && !swing && t-end < .20 && old[3] >= -6) {
            const distance = clamp(x-plant,-3.6,3.6);
            x = plant+distance;
            weight = Math.max(weight,.65);
            leg[4] = 0;
            lift = 0;
          }
        }
      }
      // A bent knee advances out and up as the heel comes under the hip.
      const hx = sign*5.4*a.twist, hy = a.hip+1;
      const y = -5-lift;
      const dx = x-hx, dy = y-hy, d = Math.max(.01,Math.hypot(dx,dy));
      const fold = Math.min(10,Math.sqrt(Math.max(0,19*19-d*d*.25)));
      const bend = sign*Math.max(2,fold)/d;
      const k = seat ? clamp((p.actionPhase-.61)/.16) : weight;
      leg[0] += (hx+dx*.5+dy*bend-leg[0])*k;
      leg[1] += (hy+dy*.5-dx*bend-leg[1])*k;
      leg[2] = x;
      leg[3] = y;
      balanceJoint(leg,hx,hy,x,y,22);
    }
  }
}
