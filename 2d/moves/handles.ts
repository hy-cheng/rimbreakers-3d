import { EWebAction as Action, PlayPhase, type MatchState, type PlayerState } from '../../../sim/types';
import type { Leg } from '../body';
import type { CourtCamera } from '../../court';
import { crossingView } from './handleArms';
import { crossBall } from './crossPlane';
import { hesitate, hesitationExit, hesitationSide, type Entry } from './handleWeight';
import { wrapPhase } from './wrapStep';
import type { ActionPoseResult, WebActionPoseInput } from './actionPoses';

type View = WebActionPoseInput['view'];
const clamp = (t: number) => Math.min(1, Math.max(0, t));
function smooth(t: number) {
  t = clamp(t);
  return t * t * (3 - 2 * t);
}

// The action ID guards against stale clip strings after the ball changes hands.
function take(p: PlayerState, s: MatchState) {
  if (s.phase !== PlayPhase.Carry || s.owner !== p.index || p.lay || p.stun || p.down) return;
  switch (p.actionId) {
    case Action.Crossover_L: case Action.Crossover_R:
      if (p.pose.startsWith('OB_Between_')) return 'between';
      if (p.pose.startsWith('OB_Behind_')) return 'behind';
      if (p.pose.startsWith('OB_DoubleCross_')) return 'double';
      if (p.pose.startsWith('OB_Carry')) return 'carry';
      return 'quick';
    case Action.Hesitation: return 'hesitation';
    case Action.StepBack:
      // The shooting rig owns the actual jump. The retreat hop starts at .20 s.
      if (p.actionSpan < 1 || p.actionAge < .8 || (p.hold && p.z<=0 && p.actionAge<1.14)) return 'retreat';
  }
}

type Handle = NonNullable<ReturnType<typeof take>>;
function direction(p: PlayerState, view: View) {
  const side = p.actionSide || (p.actionId === Action.Crossover_L ? -1 : 1);
  return view === 'front' ? -side : side;
}

// Floor contacts from HandleRhythm::Takes in normalized source time.
// Quick's first dribble stays on the entry hand. Double returns to that hand.
function lane(move: Handle, t: number) {
  switch (move) {
    case 'double': return 1 - 2 * smooth((54*t - 8)/10) + 2 * smooth((54*t - 36)/10);
    case 'quick': return 2 * smooth((45*t - 29)/10) - 1;
    case 'hesitation': return 1 - .47 * Math.sin(Math.PI * smooth(t/.82));
    case 'retreat': return 1 - .5 * smooth(t);
    default: return 2 * smooth((t - .28)/.44) - 1;
  }
}

export function handleBall(p: PlayerState, s: MatchState, view: View,
    cam?: CourtCamera, dir=1, size=1, radius=10, prior?:Entry) {
  const move = take(p, s);
  if (cam && !p.hold && (move==='hesitation' || (p.actionId===Action.Dribble && p.crossAge))) {
    const path=hesitate(cam,s,p,prior,size,radius,dir,direction(p,view),view);
    if (path) return path;
  }
  if (p.hold) return;
  if (cam && !s.ultimate && !s.stop && (move || p.crossAge)) {
    const path=crossBall(cam,p,s,dir,size,radius,prior);
    if (path) return path;
  }
  if (!move) return;
  const t = clamp(move === 'behind' ? wrapPhase(p) : p.actionPhase);
  const side = direction(p, view);
  const x = lane(move, t);
  const protectedSide = move === 'behind';
  // Preserve the simulation's bounce height. Raise the hesi pocket only
  // near the apex so the ball still strikes the court on the actual beat.
  const high = move === 'hesitation' ? 33 + 6 * Math.sin(Math.PI*t) :
    move === 'between' ? 18 : 24;
  const y = -10 - high * clamp((s.ballZ - .12) / .9);
  return {
    x: side * x * (protectedSide ? 35 : 32), y,
    behind: protectedSide && Math.abs(x) < .78 && view !== 'back',
  };
}

/** Fresh joint arrays are required because the live wrist solver mutates them. */
export function handlePose(p: PlayerState, s: MatchState, view: View): ActionPoseResult | undefined {
  const cam=crossingView.get(p)?.cam;
  const tail=cam && hesitationExit(cam,p,s);
  const move = tail?'hesitation':take(p, s);
  if (!move) return;
  const side = cam && move==='hesitation'?hesitationSide(cam,p,s,direction(p,view)):
    move==='retreat' && view==='side'?1:direction(p,view);
  const t = tail?1:clamp(p.actionPhase);
  const x = lane(move, t);
  const arc = Math.sin(t * Math.PI);
  const switchHand = 1 - Math.abs(x);
  let hip = -37, lean = .2 * x, twist = .91, tilt = 0;
  let trail: Leg = [-16, -21, -22, -5, 0], lead: Leg = [16, -21, 22, -5, 0];
  // Solve each knee from its own ankle and hip. The knee opens towards
  // the toe in a wide stance. In profile both bend forwards instead.
  function plant(ankle: number, lift = 0, pitch = 0, depth = .66): Leg {
    const k = Math.sign(ankle);
    const socket = k * (view === 'side' ? 4 : 7);
    const y = -5 - lift;
    const dx = ankle - socket, dy = y - hip - 4;
    const span = Math.hypot(dx, dy);
    const outward = view === 'side' ? side : k;
    const fold = outward * Math.sqrt(Math.max(0, 20 ** 2 - .25 * span ** 2)) * depth;
    const knee = (socket + ankle) * .5 + fold * dy / span;
    return [k * Math.max(4, k * knee), (hip + 4 + y) * .5 - fold * dx / span, ankle, y, pitch];
  }
  switch (move) {
    case 'between': {
      const split = smooth(t/.29) - smooth((t-.69)/.31);
      const lift = Math.sin(Math.PI * split);
      hip += 5 * split;
      lean = .36 * x;
      twist -= .22 * arc;
      // Step out early, then plant both shoes while the ball passes under.
      trail = plant(-22 - 11*split, 6*lift, -.22*lift, .54);
      lead = plant(22, 0, 0, .62 + .2*split);
      break;
    }
    case 'behind': {
      const stride = smooth((t-.16)/.32) - smooth((t-.67)/.33);
      const lift = Math.sin(Math.PI * stride);
      hip += 4 * arc - 2 * lift;
      twist -= .42 * arc;
      lean = -.38 * Math.sin(2*Math.PI*t);
      tilt = -.55 * lean;
      trail = plant(-22, 0, 0, .64 + .12*arc);
      lead = plant(22 + 7*stride, 7*lift, .29*lift, .54);
      break;
    }
    case 'double': {
      // Sink into each bounce, push through the opposite knee and keep a
      // broad base between the two transfers. No hopping on the return.
      const dip = 1 - x*x;
      hip += 5*dip + 2*arc;
      lean = .41*x;
      twist -= .19 * switchHand;
      tilt = -.4 * lean;
      trail = plant(-25, 0, 0, .64 - .23*x);
      lead = plant(25, 0, 0, .64 + .23*x);
      break;
    }
    case 'quick': case 'carry': {
      const fake = move === 'quick' ? Math.sin(Math.PI * smooth(t/.51)) : 0;
      hip += 6*switchHand + 3*fake;
      lean = .41*x + .28*fake;
      twist -= .19 * switchHand;
      tilt = -.4 * lean;
      trail = [-16 + 8*x, -21, -29, -5 - 7*Math.max(0, x), -.28*Math.max(0, x)];
      lead = [16 + 8*x, -21, 29, -5 - 7*Math.max(0, -x), .28*Math.max(0, -x)];
      break;
    }
    case 'hesitation': {
      // The loaded shoe stays put for the shoulder fake. The free foot
      // opens only as the ball is sent down, then takes the return.
      const hang = smooth((t-.03)/.32) * (1-smooth((t-.50)/.28));
      const sell = hang * (.48+.52*smooth((s.ballZ-.22)/.64));
      const burst = smooth((t-.55)/.32), settle = smooth((t-.85)/.15);
      const step = smooth((t-.54)/.43), lift = Math.sin(Math.PI*step);
      const catchUp = tail ? smooth((p.crossAge-.71)/.4) : 0;
      const pickup = Math.sin(Math.PI*catchUp);
      const check = tail ? smooth((p.crossAge-.69)/.23)*(1-smooth((p.crossAge-.96)/.31)) : 0;
      hip += 1 - 6.5*sell + 3.2*burst - 1.9*settle - 2.4*catchUp - 2.2*check;
      lean = .105 - .295*sell + .23*burst - .19*settle - .14*check;
      tilt = -.12*sell - .06*burst + .06*settle + .07*check;
      twist -= .10*sell + .15*lift + .09*check;
      trail = plant(-14-8*step+6*catchUp, 5.8*lift+3.8*pickup, -.26*lift-.18*pickup, .51);
      lead = plant(16, 0, 0, .59+.18*burst);
      break;
    }
    case 'retreat': {
      const u = p.actionSpan >= 1 ? clamp(p.actionAge/.8) : t;
      // The outside shoe arrests the retreat first. The late foot closes
      // the stance while clear of the floor and before the set point rises.
      const drive = smooth(u/.18)*(1-smooth((u-.18)/.18));
      const catchStep = smooth((u-.19)/.48), close = smooth((u-.49)/.37);
      const air = Math.sin(Math.PI*catchStep);
      const load = smooth((u-.52)/.24)*(1-smooth((u-.77)/.23));
      const plantLift = Math.sin(Math.PI*close);
      hip += 3.6*drive - 3*air + 4.7*load;
      lean = .13 + .12*drive - .29*catchStep + .19*close - .10*load;
      tilt = -.31*lean;
      twist -= .12*air;
      trail = plant(-17-4*air+2*catchStep,4.7*air,-.31*air,.58);
      lead = plant(20+4*air-5*close,6*air+4*plantLift,.32*air+.12*plantLift,.62);
      break;
    }
  }
  const mirror = ([kx, ky, ax, ay, angle]: Leg): Leg => [side*kx, ky, side*ax, ay, side*angle];
  const shift = 22 * Math.sin(lean) * side;
  const gather = move === 'retreat' && p.hold;
  return {
    hip, lean: side*lean, tilt: side*tilt, twist: twist * (view === 'side' ? .88 : 1),
    squish: (hip + 37) * .005, mood: 'focus',
    left: mirror(side > 0 ? trail : lead), right: mirror(side > 0 ? lead : trail),
    rear: gather ? [shift + 15, hip - 6, shift + 9, hip - 6, 'open', .65]
      : [shift + 21, hip - 11, shift + 29, hip - 1, 'open', 1.3],
    front: gather ? [shift - 15, hip - 6, shift - 9, hip - 6, 'open', -.65]
      : [shift - 21, hip - 11, shift - 29, hip - 1, 'open', -1.3],
    ballHand: gather ? 'both' : undefined,
  };
}
