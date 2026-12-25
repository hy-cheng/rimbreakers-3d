import { alignStrideKnee } from './strideFlow';
import type { Pose } from '../cartoonRig';
import type { CourtCamera } from '../court';
import type { Leg } from './body';
import { paintedFootDirection } from './illustratedFootwear';
import { runRate } from './offBallRun';
import { ease } from './easing';
import { EWebAction as Action, PlayPhase, type PlayerState, type MatchState } from '../../sim/types';

type Contact = { lift: number; floor: number };
type Foot = { wx: number; wy: number; x: number; y: number; lift: number; pad: number; dx: number; dy: number };
type Exit = { arrived?: boolean; turned?: boolean; flank?: number; began: number; support: number; startLift: number; from: number; height: number };
type Pivot = { start: number; support: number; flank: number };
type Brake = { retreat: number; approach: number; rank: number; aligned: number; began: number; first: number; width: number; lift: number };
type Step = {
  crossed?: boolean; axial?: boolean; departing?: boolean; standing: number; heading: number; turn: number;
  id: string; mode: string; time: number; x: number; y: number; dir: number;
  rightSlot?: number; exchange?: number; orbit: number; lens: number; facing: number; yaw: number; hip: number; pivot?: Pivot;
  speed: number; guard: boolean; decel: number; exit?: Exit; brake?: Brake; load: number; left: Foot; right: Foot;
};
const padOffset = (toe: number) => toe * (5.65 + 2 * toe ** 2);
const stepSwap = new WeakMap<Pose, boolean>();
export function transferSwap(a: Pose) {
  return stepSwap.get(a);
}

// Arm opposition belongs to the gait clock. The painter can reorder
// the leg drawings when the lifted shoe passes the other ankle.
const phaseSides = new WeakMap<Pose, number>();
export function strideRight(a: Pose) {
  return phaseSides.get(a);
}

export const brakingSwing = new WeakMap<Pose, { x: number; rate: number }>();
const runningSides = new WeakMap<Pose, number>();
export function runningRight(a: Pose) {
  return runningSides.get(a);
}

const history = new WeakMap<CourtCamera, Map<number, Step>>();
const mix = (u: number, v: number, t: number) => u + (v - u) * t;
const clamp = (x: number, max: number) => Math.max(-max, Math.min(max, x));

// F153–165, 165–173 and 177–193. Open the attacking lane, settle,
// then draw the other shoe under the pelvis. All distances in court metres.
type GuardMark = {x:number; y:number; yaw:number; lift:number};
type GuardBase = {
  id:string; owner:number; time:number; x:number; y:number; weight:number; cue:number;
  left:GuardMark; right:GuardMark; slot:number; prior:number; rest:number;
  free?:GuardSwing; priorSwing?:GuardSwing;
};
type GuardSwing={
  side:number; began:number; duration:number; from:GuardMark; aim:GuardMark; height:number;
};
const guardBases = new WeakMap<CourtCamera,Map<number,GuardBase>>();

function shiftGuard(old:GuardBase|undefined,p:PlayerState,handler:PlayerState,
    owner:number,time:number,size:number,speed:number) {
  const n = Math.max(.01,Math.hypot(p.faceX,p.faceY));
  const fx=p.faceX/n, fy=p.faceY/n;
  const lateral=(x:number,y:number)=>fx*y-fy*x;
  const lane=lateral(handler.x-p.x,handler.y-p.y);
  const drift=lateral(handler.vx,handler.vy);
  const travel=lateral(p.vx,p.vy);
  const read=Math.tanh(1.4*lane+.23*drift+.16*travel);
  const scale=size/1.0675;
  const dt=old ? time-old.time : 0;
  const cue=old ? mix(old.cue,read,1-Math.exp(-20*dt)) : read;
  const fast=ease((speed-.20)/2.1);
  const period=.271-.047*fast;
  function mark(side:number,lead:number): GuardMark {
    const lateralReach=.369+.018*Math.abs(cue)-.139*fast;
    const width=scale*(side*lateralReach+cue*(.109-.103*fast));
    // Keep one toe forward even on a square read. Entries take their
    // angle from the handler, then change only through actual steps.
    const slant=(.081-.027*fast)*Math.tanh(3.4*cue+.78)+.002;
    const line=scale*(.019+side*slant);
    return {x:p.x+fx*line-fy*width+p.vx*lead,
            y:p.y+fy*line+fx*width+p.vy*lead,lift:0,
            yaw:Math.atan2(fy,fx)+side*(.335+.088*side*cue+.075*fast)};
  }
  const b:GuardBase=old ?? {id:p.id,owner,time,x:p.x,y:p.y,cue,weight:0,slot:0,prior:0,rest:time,
    left:mark(-1,0),right:mark(1,0)};
  b.cue=cue;
  b.time=time;
  b.x=p.x;
  b.y=p.y;
  if (!old || !dt) return b;
  const foot=(side:number)=>side>0?b.right:b.left;
  const error=(side:number,aim:GuardMark)=>{
    const at=foot(side);
    return Math.hypot(at.x-aim.x,at.y-aim.y);
  };
  const reach=(side:number)=>{
    const at=foot(side);
    return Math.hypot(at.x-p.x-p.vx*.038,at.y-p.y-p.vy*.038);
  };
  // Short flight is the exception. The receiver comes down before the
  // last pressure leaves unless the trailing leg has fully pushed away.
  const peeling=b.free && !b.priorSwing && speed>1.05 && (time-b.free.began)>b.free.duration-.055 && reach(-b.free.side)>.51*scale;
  if((!b.free && time>=b.rest) || peeling) {
    const drive=Math.tanh(2.4*travel+.49*drift+.4*cue);
    const score=(side:number)=>{
      const offset=error(side,mark(side,period*.55));
      return offset*(1+.24*side*drive)*(b.prior===side?.58:1)+1.6*Math.max(0,reach(side)-.42);
    };
    const lead=travel>0?1:-1;
    const toe=foot(lead);
    const ahead=lead*lateral(toe.x-p.x,toe.y-p.y);
    const short= Math.abs(travel)>.65 && ahead<.212*scale;
    const side=b.free ? -b.free.side : short ? lead : score(1)>score(-1)?1:-1;
    if (peeling || error(side,mark(side,period*.47))>(.083+.034*fast)*scale) {
      const aim=mark(side,period*1.19);
      const distance=error(side,aim);
      const duration=period*(.88+.12*ease(distance/.2));
      b.priorSwing=b.free;
      b.free={side,began:time-dt,duration,aim,from:{...foot(side)},
        height:1.35+2.4*ease((distance/scale-.05)/.38)};
    }
  }
  function swing(free:GuardSwing) {
    const u=Math.min(1,(time-free.began)/free.duration);
    const carry=ease((.93-u)/.42)*(1-Math.exp(-25*dt));
    const aim=mark(free.side,Math.min(.24,(1.24-u)*free.duration));
    free.aim.x=mix(free.aim.x,aim.x,carry);
    free.aim.y=mix(free.aim.y,aim.y,carry);
    // A reversal can shorten the available lane after the shoe leaves.
    // Adapt the moving mark while keeping the bearing heel untouched.
    const bearing=foot(-free.side);
    const room=free.side*lateral(free.aim.x-bearing.x,free.aim.y-bearing.y);
    const margin=.275*scale;
    const adjust=free.side*Math.max(0,margin-room);
    free.aim.x-=fy*adjust;
    free.aim.y+=fx*adjust;
    const steer=aim.yaw-free.aim.yaw;
    free.aim.yaw+=carry*Math.atan2(Math.sin(steer),Math.cos(steer));
    const at=foot(free.side);
    const f=ease((u-.05)/.9);
    at.x=mix(free.from.x,free.aim.x,f);
    at.y=mix(free.from.y,free.aim.y,f);
    const delta=free.aim.yaw-free.from.yaw;
    at.yaw=free.from.yaw+f*Math.atan2(Math.sin(delta),Math.cos(delta));
    at.lift=free.height*Math.sin(Math.PI*u);
    if(u>=1) {
      at.lift=0;
      b.prior=free.side;
      if (free===b.free) {
        b.free=undefined;
        b.rest=time+(free.side*travel<0?.052-.021*fast:.021);
      } else b.priorSwing=undefined;
    }
  }
  if(b.priorSwing)swing(b.priorSwing);
  if(b.free)swing(b.free);
  return b;
}

function containStep(cam:CourtCamera,p:PlayerState,s:MatchState,a:Pose,
    prev:Pose|undefined,size:number,floor:WeakMap<Leg,number>,speed:number) {
  let group=guardBases.get(cam);
  const handler=s.players[s.owner];
  const guard=p.actionId===Action.GuardStance || p.actionId===Action.GuardShuffleL ||
    p.actionId===Action.GuardShuffleR || p.actionId<=Action.Sprint;
  if(!guard || a.action!=='guard' || a.guardRoll===undefined || a.recovery || a.stunExit ||
    a.postDepth || a.scorePlant || a.special || p.team===s.team || !handler ||
    s.phase!==PlayPhase.Carry || p.air || p.z>.01 || p.down || p.stun || p.palm || p.reach ||
    s.ultimate || s.blocked || s.stop || s.oop) {
    group?.delete(p.index);
    return false;
  }
  let last=group?.get(p.index);
  if(last && (last.id!==p.id || s.owner!==last.owner || s.live<last.time ||
      s.live-last.time>.095 || Math.hypot(p.x-last.x,p.y-last.y)>.48)) last=undefined;
  const x=handler.x-p.x,y=handler.y-p.y,dist=Math.max(.01,Math.hypot(x,y));
  // Fade to the normal chase or off-ball help. A bounce never moves a mark.
  const facing=(x*p.faceX+y*p.faceY)/dist;
  const threat=ease((3.15-dist)/.95)*ease((facing-.08)/.48)*ease((2.85-speed)/.66);
  if (!last && threat<.05) return false;
  const dt=last ? s.live-last.time : 0;
  const b=shiftGuard(last,p,handler,s.owner,s.live,size,speed);
  b.weight=last ? b.weight+clamp(threat-b.weight,8*dt) : (prev ? 0 : threat);
  if(!group) guardBases.set(cam,group=new Map());
  if (b.weight<.001 && !threat) {
    group.delete(p.index);
    return false;
  }
  group.set(p.index,b);
  const weight=ease(b.weight);
  // Rise on the push into a wider stride, then compress as the feet
  // gather. Carry both arms with the chest, preserving the gesture.
  const opening=Math.hypot(b.right.x-b.left.x,b.right.y-b.left.y)*1.0675/size;
  const rise=2.55*weight*ease((opening-.5)/.55)*ease((speed-.37)/1.25);
  a.hip-=rise;
  for (const arm of [a.front,a.rear]) {
    arm[1]-=rise;
    arm[3]-=rise;
  }
  const origin=cam.project(p.x,p.y,0);
  const left=cam.project(b.left.x,b.left.y,0);
  const right=cam.project(b.right.x,b.right.y,0);
  const basis=cam.lens.matrixWorld.elements;
  const look=(basis[0]*p.faceX+basis[2]*p.faceY)*a.dir;
  const oldSlot=b.slot;
  const sign=(basis[2]*p.faceX-basis[0]*p.faceY)*a.dir;
  if(!oldSlot || Math.abs(sign)>.19)
    b.slot=sign>=0?1:-1;
  if(weight>.5) {
    runningSides.set(a,b.slot);
    if(oldSlot) stepSwap.set(a,oldSlot!==b.slot);
  }
  const turn=ease((Math.abs(look)-.51)/.43);
  for (const side of [-1,1] as const) {
    const physical=side*b.slot;
    const foot=physical>0 ? b.right : b.left;
    const mark=physical>0 ? right : left;
    const leg=side>0 ? a.right : a.left;
    // Project the same physical boot as the marked knee. In three-quarter
    // containment the inside toe shortens into the court, instead of
    // reading as a profile shoe pointing through the other ankle.
    const fx=Math.cos(foot.yaw), fy=Math.sin(foot.yaw);
    const towards=basis[0]*fy-basis[2]*fx;
    const across=basis[0]*fx+basis[2]*fy;
    const yaw=Math.atan2(across,towards);
    const toe=side*a.dir;
    const inset=ease((.87-Math.abs(look))/.17)*ease((.19-toe*across)/.17);
    const adjusted=Math.atan2(mix(across,.072*toe,inset),towards);
    const turnToe=adjusted-yaw;
    const hint=yaw+Math.atan2(Math.sin(turnToe),Math.cos(turnToe));
    paintedFootDirection(a,side,hint,weight);
    // Guard marks track the ankle at the heel. The painted metatarsal
    // reaches out from that seat. Subtracting its length folds a quarter
    // stance toward the other leg and inverts the calf.
    const local=(mark.x-origin.x)*a.dir/(a.scale*(1+.6*a.squish));
    const ground=(mark.y-origin.y)/(a.scale*(1-a.squish));
    const hx=side*5.4*a.twist*(1-.4*turn), hy=a.hip+1;
    const dx=local-hx,dy=ground-5-foot.lift-hy;
    const span=Math.max(1,Math.hypot(dx,dy));
    const bend=Math.sqrt(Math.max(0,20.6**2-.25*span*span))/span;
    const kx=hx+.49*dx+look*turn*dy*bend;
    const ky=hy+.47*dy-turn*dx*bend*Math.sign(look);
    leg[0]=mix(leg[0],kx,weight);
    leg[1]=mix(leg[1],ky,weight);
    leg[2]=mix(leg[2],local,weight);
    leg[3]=mix(leg[3],-5-foot.lift,weight);
    leg[4]=mix(leg[4],.043*foot.lift,weight);
    floor.set(leg,mix(floor.get(leg)??0,ground,weight));
  }
  return true;
}


// Continue the last step at game rate, including through the 15 Hz
// idle drawing cache. The last planted stance itself can still be held.
export function finishingStep(cam: CourtCamera, p: PlayerState, time: number) {
  const guard=guardBases.get(cam)?.get(p.index);
  if(guard && guard.id===p.id && time>=guard.time && time-guard.time<.1 &&
    (guard.free || (guard.weight>0 && guard.weight<1))) return true;
  const step = history.get(cam)?.get(p.index);
  if (!step || step.id !== p.id || time - step.time > .09 || time < step.time) return false;
  return !!(step.pivot || step.exit || (step.brake &&
    (time - step.brake.began < .33 || step.orbit > .04 ||
      Math.cos(Math.atan2(p.faceY, p.faceX) - step.facing) < .998)));
}

// A speed-band change does not end the supporting step. Track each actual
// contact in court space while the opposite foot folds and takes the load.
export function strideTransfer(cam: CourtCamera, p: PlayerState, s: MatchState,
    a: Pose, previous: Pose | undefined, phase: number, size: number,
    floor: WeakMap<Leg, number>, sole: (a: Pose, leg: Leg) => Contact) {
  let group = history.get(cam);
  if (s.paused || s.freeze) return;
  const speed = Math.hypot(p.vx, p.vy);
  if (containStep(cam,p,s,a,previous,size,floor,speed)) {
    group?.delete(p.index);
    return;
  }
  const offBall = p.actionId === Action.Cut || p.actionId === Action.CallForBall;
  const closing = p.actionId === Action.Closeout;
  const guard = ((closing && speed >= 2.05) || p.actionId === Action.Contest) &&
    (a.action === 'guard' || a.action === 'contest');
  const shuffle = a.action === 'guard' && (p.actionId <= Action.Sprint || closing);
  // The shot can still belong to the shooter while the ball is in flight.
  // Only the ordinary run after the authored landing is free to step.
  const runout = s.phase === PlayPhase.Shot && p.actionId <= Action.Sprint && a.action === 'run';
  if ((p.index === s.owner && !runout) || (a.clip || (!guard && !closing && !offBall && p.actionId > Action.Sprint)) || !previous || a.special ||
      a.ballX !== undefined || a.recovery || a.postDepth || a.stunExit || a.scorePlant ||
      p.crossAge || p.air || p.z > .01 || p.stun || p.hold || p.down || p.reach ||
      s.ultimate || s.blocked || s.stop || s.oop || s.phase === PlayPhase.Final ||
      (!guard && !shuffle && a.action !== 'run' && a.action !== 'idle') || a.modifier !== 'none') {
    group?.delete(p.index);
    return;
  }
  const mode = cam.getCameraMode();
  let old = group?.get(p.index);
  if (old && (old.id !== p.id || old.mode !== mode || old.time > s.live ||
      s.live - old.time > .09 || Math.hypot(p.x - old.x, p.y - old.y) > .62)) old = undefined;
  if (old?.guard && !guard) old = undefined;
  if (old && old.time === s.live) return;
  const dt = old ? s.live - old.time : 1 / 60;
  const decel = old ? mix(old.decel, clamp((old.speed - speed) / dt, 12), 1 - Math.exp(-dt * 18)) : 0;
  const stopping = ease((decel - .32) / 1.8);
  const launch = guard || shuffle ? 0 : ease((-decel - .8) / 4.2) * ease((4.3 - speed) / 1.55);
  const basis = cam.lens.matrixWorld.elements;
  const forward = (p.vx * p.faceX + p.vy * p.faceY) / Math.max(.1, speed);
  const across = (p.vx * basis[0] + p.vy * basis[2]) / Math.max(.1, speed);
  const angle = Math.abs(across);
  const diagonal = a.action === 'run' && previous.action !== 'guard' && !guard && a.view !== 'side' && !a.profile && (!old?.exit || old.exit.arrived) ?
    ease((angle - .31) / .31) * ease((forward - .61) / .29) *
    ease((speed - .55) / 1.15) * ease((5 - speed) / 1.15) : 0;
  // Slowing while curving into a new route is still a live step.
  // A catch-and-set needs most of the acceleration along the path.
  const heading = Math.atan2(p.vy, p.vx);
  const change = old ? heading - old.heading : 0;
  const steer = Math.abs(Math.atan2(Math.sin(change), Math.cos(change))) / dt;
  const turn = old ? mix(old.turn, steer, 1 - Math.exp(-dt * 18)) : 0;
  const straight = speed * turn < .55 * decel;
  let brake = old?.brake;
  if (guard || speed > 2.05 || decel < -1.4 || (brake && (s.live - brake.began > .7 ||
      (speed > .45 && decel < .5)))) brake = undefined;
  if (!guard && !brake && straight && old && speed > .5 && speed < 1.95 && decel > Math.max(1.2, speed * 1.7) && (a.action === 'run' || shuffle)) {
    const l = old.left.lift, r = old.right.lift;
    brake = { retreat: old.rightSlot ? ease((-forward - .52) / .37) * ease((angle - .63) / .25) * Math.sign(across) : 0,
      approach: diagonal, rank: old.rightSlot ? -old.rightSlot * old.dir : a.view === 'back' ? -1 : 1,
      aligned: ease((p.vx * p.faceX + p.vy * p.faceY) / speed),
      began: old.time, first: (l > r ? -1 : 1) * old.dir, width: a.view === 'side' ? 9 : 12, lift: Math.max(l,r) };
  }
  const lens = Math.atan2(basis[2], basis[0]);
  const spin = old ? lens - old.lens : 0;
  const orbit = Math.abs(Math.atan2(Math.sin(spin), Math.cos(spin))) + (old?.orbit ?? 0) * Math.exp(-dt * 4);
  let rightSlot = old?.rightSlot;
  // Seed the physical step from travel. Reflection reverses the run
  // phase and the drawing slots, but the other camera does neither.
  if (rightSlot && old && (old.brake || old.pivot || old.exit)) {
    if (old.dir !== a.dir && !old.exit?.turned) rightSlot = -rightSlot;
  } else if (guard || speed < .35 || (!rightSlot && forward < .72)) rightSlot = undefined;
  else if (!rightSlot && a.action === 'run' && Math.abs(p.vx) > .64 * speed)
    rightSlot = -Math.sign(p.vx);
  const facing = Math.atan2(p.faceY, p.faceX);
  const delta = old ? facing - old.facing : 0;
  const yaw = speed > .45 ? 0 : (old?.yaw ?? 0) * Math.exp(-dt * 5) +
    Math.atan2(Math.sin(delta), Math.cos(delta));
  let pivot = old?.pivot;
  if (pivot && (guard || s.live - pivot.start > .34 || speed > 1.6)) pivot = undefined;
  const standing = speed < .35 ? (old?.standing ?? 0) + dt : 0;
  if (old && (old.brake || standing > .125) && !guard && !pivot && !old.exit && speed < .35 && Math.abs(yaw) > .42 &&
      Math.max(old.left.lift, old.right.lift) < .6) {
    const support = Math.abs(old.left.lift - old.right.lift) > .2 ?
      (old.left.lift > old.right.lift ? 1 : -1) * old.dir :
      brake ? -brake.first : -Math.sign(yaw);
    const flank = old.rightSlot ? old.rightSlot * old.dir * support : -Math.sign(yaw);
    pivot = { start: old.time, support, flank };
  }
  let exit = old?.exit;
  if (exit?.turned && old && old.dir !== a.dir) {
    // A second facing change must not choose a different gait clock.
    exit = { ...exit, support: -exit.support };
  }
  if (exit && (guard || brake || s.live - exit.began > (exit.turned ? .43 : .32))) exit = undefined;
  if (old?.brake && !brake && !guard && decel < 0 && speed < 1.2 &&
      s.live - old.brake.began > .205) {
    // The second shoe takes the push. The first shoe can now unfold,
    // even where a new running drawing starts with the other leg.
    const support = -old.brake.first;
    const foot = support * old.dir < 0 ? old.left : old.right;
    const free = support * old.dir < 0 ? old.right : old.left;
    exit = { began: old.time, support, startLift: foot.lift, from: free.x, height: free.lift };
  }
  if (pivot && old && speed > .34) {
    const support = pivot.support;
    const free = support * old.dir < 0 ? old.right : old.left;
    exit = { turned: true, flank: pivot.flank, began: old.time, support, startLift: 0, from: free.x, height: free.lift };
    brake = pivot = undefined;
  }
  if (pivot) brake = exit = undefined;
  // The shoe coming around the pivot receives weight on the first short
  // step back. Hand that shoe to the current stance in the running clock.
  // A label exchange here never moves either contact on the floor.
  let returnSwap = false;
  const plantTime = .14;
  if (exit?.turned && !exit.arrived && s.live - exit.began >= plantTime) {
    const strike = Math.floor(phase / Math.PI) % 2 ? 1 : -1;
    returnSwap = strike === exit.support * a.dir;
    exit = { ...exit, arrived: true, support: -strike * a.dir };
    if (rightSlot && returnSwap) rightSlot = -rightSlot;
  }
  if (rightSlot) {
    runningSides.set(a, rightSlot);
    phaseSides.set(a, rightSlot);
  }
  const load = guard || shuffle || offBall ? 0 : Math.max(launch, stopping * ease((4.4 - speed) / 1.45),
    (old?.load ?? 0) * Math.exp(-dt * 6));
  let fold = Math.min(3.7, Math.max(0, -38 - a.hip) * .62 * load);
  if (old && (pivot || exit || brake || old.brake || old.exit)) {
    const depth = Math.max(old.left.lift < .5 ? old.left.y : 0, old.right.lift < .5 ? old.right.y : 0, 0);
    const room = Math.min(8, depth) * ease((orbit - .06) / .24);
    // As the camera turns, allow the pelvis to settle over the near
    // shoe instead of pulling the toe back to fit an upright leg.
    const intended = Math.max(a.hip + fold, pivot ? -44.3 : -50, -47.7 + room);
    fold = old.hip + clamp(intended - old.hip, 1.5 * 60 * dt) - a.hip;
  }
  // The transfer replaces the raw reach. Leave room for the landing without
  // carrying the raw pose's second dip into the two-foot catch.
  if (brake && a.view === 'side' && !brake.retreat && brake.approach < .01)
    fold -= Math.max(0, a.hip + fold + 37.85) * ease((s.live - brake.began)/.125) *
      (1 - ease((s.live - brake.began - .48)/.21));
  a.hip += fold;
  // The ordinary oscillation dies with speed, but two short braking
  // steps still exchange the arms. Follow the receiving shoe until
  // both feet are down, including the first idle drawing.
  if (brake && (a.action === 'run' || a.action === 'idle')) {
    const age = s.live - brake.began;
    const contact = .145 - .067 * brake.approach;
    const shift = ease((age - .36 * contact) / (.67 * contact + .09));
    const swing = brake.first * a.dir * mix(-.68, .56, shift) *
      (1 - ease((age - contact - .075) / .145));
    const x = mix(a.armStride ?? 0, swing, ease(age / .065));
    const before = previous ? brakingSwing.get(previous)?.x ?? previous.armStride ?? x : x;
    brakingSwing.set(a, {x, rate: clamp((x - before) / (.16 * dt * 60), 1)});
  }

  const origin = cam.project(p.x, p.y, 0);
  const prior = old && cam.project(old.x, old.y, 0);
  const dx = prior ? (prior.x - origin.x) / (a.scale * (1 + .6 * a.squish)) : 0;
  const dy = prior ? (prior.y - origin.y) / (a.scale * (1 - a.squish)) : 0;
  // During a genuine airborne change of direction both shoes are
  // already in flight. Let the existing exchange take that step.
  const freeTurn = !!(old && old.dir !== a.dir && Math.min(old.left.lift, old.right.lift) > 1 &&
    Math.max(a.left[3], a.right[3]) < -6.25 && forward < .9);
  const carrying = !freeTurn && old && rightSlot && old.rightSlot === rightSlot && !brake && !exit && !pivot &&
    a.action === 'run' && previous.action === 'run';
  // While running through a head-on turn, the two drawing lanes need
  // to reverse together. A jersey flip alone never throws the free
  // shin over the loaded one.
  const opening = old && !old.rightSlot && rightSlot && previous.action === 'idle' && a.action === 'run' &&
    speed < 1.5 && launch && angle < .56 && rightSlot !== a.dir;
  const axial = !!(old && !a.profile && a.view === 'back' &&
    (opening || carrying && (old.axial ? angle < .81 : old.dir !== a.dir && angle < .41)));
  const departing = axial && !!(opening || old?.departing);
  const reorder = axial && rightSlot !== a.dir;
  const shift = returnSwap || !!(opening && reorder) || !!(old && old.dir !== a.dir && !old.exit?.turned && !carrying);
  let exchange = old?.exchange;
  if (exchange && (guard || s.live - exchange > .29 || speed < 1.85)) exchange = undefined;
  if (shift && old && !guard && a.action === 'run' && previous.action === 'run' &&
      Math.min(old.left.lift, old.right.lift) > 1 && Math.max(a.left[3], a.right[3]) < -6.25 &&
      p.vx * p.faceX + p.vy * p.faceY < .9 * speed)
    exchange = old.time;
  const pin = ease((4.45 - speed) / 1.1);
  const before = launch * ease((speed - .4) / 1.65);
  const toward = before > 0 || axial ? cam.project(p.x + p.vx / speed, p.y + p.vy / speed, 0) : undefined;
  const stride = toward ? (toward.y - origin.y) / (42 * origin.scale) : 0;

  // The free knee steps around the planted forefoot. Its position in
  // the drawing depends on the body turning relative to the camera.
  const swivel = pivot?.flank ?? exit?.flank;
  const lateral = basis[0] * p.faceY - basis[2] * p.faceX;
  const gaze = basis[0] * p.faceX + basis[2] * p.faceY;
  const around = swivel ? (swivel * lateral * 8.7 + gaze * 7.5) * a.dir : 0;
  function place(side: -1 | 1) {
    const leg = side < 0 ? a.left : a.right;
    const last = old && ((side < 0) !== shift ? old.left : old.right);
    const contact = sole(a, leg), y = contact.floor;
    // A flat foot pivots around the ball of the shoe. Its ankle has to
    // follow the changing projected toe, including through a sprite turn.
    const across = paintedFootDirection(a, side) * a.dir;
    const pad = padOffset(across);
    const rock = last ? clamp(last.pad - pad, 2 * dt * 60) : 0;
    // When the camera revolves, the previous pixel offset is no longer
    // the contact point. Reproject the foot on the actual court plane.
    const mark = last && (brake || pivot || exit) && orbit > .02 && cam.project(last.wx, last.wy, 0);
    const roll = mark ? ease((orbit - .02) / .1) : 0;
    const footX = (last?.x ?? 0) + dx, footY = (last?.y ?? 0) + dy;
    const plantX = mark ? mix(footX, (mark.x - origin.x) / (a.scale * (1 + .6 * a.squish)) - last.pad, roll) : footX;
    const plantY = mark ? mix(footY, (mark.y - origin.y) / (a.scale * (1 - a.squish)), roll) : footY;
    const step = phase / Math.PI + (side === 1 ? 1 : 0);
    const flight = step - 2 * Math.floor(step / 2);
    let x = leg[2], depth = y, clear = contact.lift, cx = 0, cy = 0;
    if (axial && !departing && (flight > 1.58 || flight < .24)) {
      const landed = flight < .24;
      const reach = landed ? 1 - ease(flight / .24) : ease((flight - 1.58) / .37);
      const along = 42 * speed * Math.PI / (Math.max(.001, runRate(speed, false, size)) * size);
      // A full sprint already places its strike in depth. Keep that
      // projection as the gait takes over from the slower padded roll.
      depth = mix(y, clamp((16.45 - (landed ? along * flight : 0)) * stride, 12.4), reach * pin);
    } else if (before && (flight > 1.58 || flight < .23)) {
      // Set the first strike in perspective before it arrives.
      const landed = flight < .23;
      const reach = landed ? 1 - ease(flight / .23) : ease((flight - 1.58) / .34);
      const sweep = landed ? 0 : Math.sin(Math.PI * ease((flight - 1.65) / .35));
      clear += 3.1 * launch * sweep * ease(speed - .3);
      const stepSize = 42 * speed * Math.PI / (Math.max(.001, runRate(speed, false, size)) * size);
      const ahead = 13.6 - (landed ? stepSize * flight : 0);
      depth = mix(y, clamp(ahead * stride - 5.4 * Math.abs(stride), 13), before * reach);
      if (a.view !== 'side') {
        const lane = side * (5.4 * a.twist + 1.25);
        x = mix(x, lane, before * reach * ease((Math.abs(stride) - .4) / .22));
      }
    }

    if (diagonal && !brake && (!exit || exit.arrived) && !pivot) {
      // On a diagonal the legs pass near the line of travel. Project
      // the free heel underneath its own knee before the next strike.
      const roll = ease((flight - .48) / .39) * ease((2 - flight) / .21);
      const reach = (x - side * 5.4 * a.twist) * (.97 - .42 * roll);
      x = mix(x, side * 1.1 + reach, diagonal);
    }
    if (reorder) {
      const target = x - side * 2 * mix(5.4 * a.twist, 1.1, diagonal);
      // When the first step comes out of a standstill the loaded shoe
      // is already on the opposite side of the drawing. Begin there.
      x = mix(target, -x, departing ? 1 - ease((speed - .65) / 2.15) : 0);
    }
    if (exchange && !brake && !pivot && !exit) {
      // The airborne leg turns over the incoming support. Project the
      // shoe under its own hip through that exchange, keeping the bend.
      const age = s.live - exchange;
      const u = ease(age / .098) * ease((.29 - age) / .17);
      x += side * Math.max(0, 5.6 * a.twist - x * side) * u;
    }

    if (pivot && last) {
      // Step around the loaded forefoot while the player opens up.
      const time = (s.live - pivot.start) / .215;
      const held = side * a.dir === pivot.support;
      const t = held ? 0 : ease(time) - ease(time - dt / .215);
      const reach = t / Math.max(1e-6, 1 - ease(time - dt / .215));
      x = mix((plantX + rock) * a.dir, around, reach);
      depth = mix(plantY, -2.5, reach);
      clear = held ? 0 : 3 * Math.sin(Math.PI * ease(time * .82));
      leg[4] = 0;
    } else if (exit?.turned && last) {
      const age = s.live - exit.began;
      const pushing = side * a.dir === exit.support;
      const x0 = (plantX + rock) * a.dir;
      if (pushing) {
        // Keep the forefoot loaded until the other shoe touches. Peel
        // the heel before taking the ankle into the free run.
        const release = ease((age - plantTime) / .09);
        const swing = ease((age - plantTime - .014) / .145);
        x = mix(x0, x, swing);
        depth = mix(plantY, depth, swing);
        clear *= release;
        leg[4] *= swing;
      } else if (age < plantTime + dt) {
        // Put the first step a short distance into the new travel.
        // Aim the tread rather than the ankle at its mark.
        const u = ease((age - .041) / (plantTime - .041));
        const reach = .229 * size + Math.max(0, plantTime - age) * speed;
        const width = (exit.flank ?? 1) * .124 * size;
        const ahead = cam.project(p.x + (p.vx * reach - p.vy * width) / Math.max(.3, speed),
          p.y + (p.vy * reach + p.vx * width) / Math.max(.3, speed), 0);
        const tx = ((ahead.x - origin.x) / (a.scale * (1 + .6 * a.squish)) - pad) * a.dir;
        const ty = (ahead.y - origin.y) / (a.scale * (1 - a.squish));
        x = mix(mix(x0, around, ease(age / .11)), tx, u);
        depth = mix(plantY, ty, u);
        clear = (exit.height + 2.2 * ease(age / .064)) * (1 - u);
        leg[4] = 0;
      } else {
        const peel = Math.max(ease((clear - .08) / 4.5), ease((age - .35) / .08));
        x = mix(x0, x, peel);
        depth = mix(plantY, depth, peel);
        leg[4] *= peel;
      }
    } else if (exit && last) {
      const age = s.live - exit.began;
      const fade = ease((age - .175) / .145);
      if (side * a.dir === exit.support) {
        x = mix((plantX + rock) * a.dir, x, fade);
        depth = mix(plantY, depth, fade);
        clear = mix(exit.startLift * (1 - ease(age / .05)), clear, fade);
      } else {
        const reach = ease((age - .025) / .19);
        x = mix(exit.from * a.dir, x, reach);
        depth = mix(plantY, depth, reach);
        const peel = exit.height + 5.8 * ease(age / .138);
        clear = mix(peel, clear, fade);
      }
      leg[4] *= fade;
    } else if (guard && last) {
      const bearing = 1 - ease((Math.max(clear, last.lift) - .08) / .7);
      const easing = Math.exp(-dt * 20) * (1 - ease(clear / 6));
      const entering = !old?.guard;
      const carry = entering ? last.x + dx - x * a.dir : last.dx;
      cx = clamp(carry * (bearing + (1 - bearing) * easing) + rock * bearing, 5.2) * a.dir;
      cy = clamp(entering ? last.y + dy - depth : last.dy, 5.2) * (bearing + (1 - bearing) * easing);
      x += cx;
      depth += cy;
    } else if (brake && last) {
      // Let the arriving shoe land before the old support comes free.
      const first = brake.first === side * a.dir;
      const closingTime = .145 - .067 * brake.approach;
      const age = s.live - brake.began - (first ? 0 : closingTime);
      const duration = first ? closingTime : .16;
      const fraction = ease(age / duration);
      const was = ease((age - dt) / duration);
      const t = (fraction - was) / Math.max(1e-6, 1 - was);
      const distance = Math.min(.145, speed / Math.max(4, 2 * decel));
      const x0 = (plantX + rock * (1 - ease(last.lift / .6))) * a.dir, y0 = plantY;
      // Aim the rolling heel so its pad arrives where the next stance
      // can keep it. Only the contact moves, never the pose's heading.
      const lens = cam.lens.matrixWorld.elements;
      const toward = lens[0] * p.faceX + lens[2] * p.faceY;
      const stance = clamp(toward + side * a.dir * .2 * (1 - toward ** 2), 1);
      const turn = clamp(padOffset(stance) - pad, 4.8);
      // The footprint belongs to the pad, even when the toe projects
      // a complete shoe length beyond the ankle on a changed heading.
      const square = 7.6 - side * a.dir * (turn + pad);
      const width = mix(a.view === 'side' ? 9 : brake.width, first ? 2.5 : square, brake.approach);
      let target = side * width + (turn - dx * distance / dt * (1 - .68 * brake.approach)) * a.dir;
      let toY = -dy * distance / dt;
      if (brake.retreat) {
        // Carry the passing foot beyond the support when braking while
        // running backwards. A screen-side plant would recross the shins.
        const lane = first ? 15.4 : -6;
        target = mix(target, Math.sign(brake.retreat) * lane * a.dir, Math.abs(brake.retreat));
      }
      // On a revolving camera the other foot is already landing on
      // the far side. Aim beside the player's travel, before the torso
      // opens. A screen-space stance would force a second crossover.
      const sweep = brake.aligned * ease((orbit - .1) / .24);
      if (sweep) {
        const offset = side * a.dir * brake.rank * (first ? .18 : .21) * size;
        const roll = (first ? .135 : .01) * size;
        const near = cam.project(p.x + p.vx * distance + p.faceY * offset + p.faceX * roll,
          p.y + p.vy * distance - p.faceX * offset + p.faceY * roll);
        target = mix(target, ((near.x - origin.x) / (a.scale * (1 + .6 * a.squish)) - pad) * a.dir, sweep);
        toY = mix(toY, (near.y - origin.y) / (a.scale * (1 - a.squish)), sweep);
      }
      x = mix(x0, target, t);
      depth = mix(y0, toY, t);
      const profile = a.view === 'side' && !brake.retreat && brake.approach < .01;
      const toe = Math.sin(Math.PI * (profile ? Math.min(1,Math.max(0,age/duration)) : fraction));
      clear = first ? mix(brake.lift, 0, fraction) + (profile ? 2.9 : 1.5) * toe : toe * (profile ? 5.35 : 3.5);
      leg[4] = 0;
      const settle = (1 - roll) * ease((s.live - brake.began - .48) / .21);
      x = mix(x, leg[2], settle);
      depth = mix(depth, y, settle);
    } else if (last && pin > 0) {
      // A walking turn can catch both shoes close to the floor. Keep
      // that low approach in its own lane. A running strike needs room
      // to reach ahead while the opposite heel rolls off under load.
      const rolling = axial && !departing ? (flight < 1 && clear >= last.lift ? 1 : 1 - ease((speed - 1.28) / .58)) : 0;
      const held = (1 - ease((Math.max(clear, last.lift) - mix(.08, .52, rolling)) / mix(.46, 1.6, rolling))) * pin *
        Math.max(ease((speed - .06) / .45), launch);
      const peel = Math.exp(-dt * 18) * (1 - ease(clear / 6));
      const radius = axial ? 13.6 : (5.5 + 1.8 * diagonal) / size;
      // The torso can turn to follow a pass with a shoe fully loaded.
      // Keep the same pressure as the local running axes reverse.
      // Keep the approaching toe on its court mark as the torso turns at touchdown.
      const landingTurn = carrying && old && a.dir !== old.dir && a.view === 'front' && previous?.view === 'front'
        ? (1 - ease((Math.max(clear, last.lift) - .78) / .72)) * ease((speed - 1.1) / .6) : 0;
      const turningBack = carrying && forward < -.45 && stopping > .5;
      const through = axial || landingTurn || turningBack || (carrying && !a.profile && angle < .6 && a.view !== 'side');
      const travel = through ? 14 : 0;
      const slackX = Math.max(Math.abs(last.dx) - dt * 30,
        radius + travel + 5 * ease((2.4 - speed) / 1.1) * launch);
      const yaw = through || (carrying && speed < 3) ? rock : rock * stopping * ease((3.6 - speed) / 1.2);
      const contact = Math.max(held, landingTurn);
      cx = mix(last.dx * a.dir * peel, clamp((last.x + dx + yaw) * a.dir - x, slackX), contact);
      cy = mix(last.dy * peel, clamp(last.y + dy - depth, radius), contact);
      x += cx;
      depth += cy;
      if (axial && !departing && clear > last.lift && speed < 1.9) {
        // The releasing shoe clears the supporting shin in one arc.
        const reach = (1.45 + 2.2 * ease((clear - .52) / 3.6)) * dt * 60;
        x = mix(x, footX * a.dir + clamp(x - footX * a.dir, reach), 1 - ease((speed - 1.25) / .65));
      }
      if (turningBack && clear > .5 && angle > .6) {
        // A backwards brake still needs a receiving foot. Reach along
        // travel while the shoe is up, before settling over the pad.
        const reach = ease((angle - .6) / .26) * ease((-forward - .45) / .48) *
          ease((2.8 - speed) / .82) * ease((clear - .5) / 4);
        x = mix(x, clamp(-dx * .205 / dt, 16) * a.dir, reach);
      }
    }
    const rise = contact.lift - clear;
    leg[3] = brake || exit || pivot ? -5 - clear : leg[3] + rise;
    leg[1] += .47 * (rise + fold);
    // A rear roll ends at toe-off. A projection correction must not
    // extend either bone beyond the stride's available reach.
    const offset = x - (reorder ? -side : side) * 5.4 * a.twist;
    const slack = Math.sqrt(Math.max(0, 43.2 ** 2 - offset ** 2)) + a.hip + 1 - leg[3];
    depth = Math.min(depth, Math.max(slack, y));
    // Share a shift between the thigh and shin. Keep the existing knee
    // pole, foreshortening and final alignment on the painted leg.
    const change = x - leg[2];
    leg[2] = x;
    leg[0] += .5 * change;
    if (Math.abs(depth - y) > .001) {
      floor.set(leg, (floor.get(leg) ?? 0) + depth - y);
      leg[1] += .47 * (depth - y);
    }
    const projection = cam.lens.projectionMatrix.elements;
    const u = (2 * (origin.x + (x * a.dir + pad) * a.scale * (1 + .6 * a.squish)) / cam.width - 1 + projection[8]) / projection[0];
    const v = (1 - 2 * (origin.y + depth * a.scale * (1 - a.squish)) / cam.height + projection[9]) / projection[5];
    const distance = -basis[13] / (basis[1] * u + basis[5] * v - basis[9]);
    const wx = basis[12] + distance * (basis[0] * u + basis[4] * v - basis[8]);
    const wy = basis[14] + distance * (basis[2] * u + basis[6] * v - basis[10]);
    return { wx, wy, x: x * a.dir, y: depth, lift: clear, pad, dx: cx * a.dir, dy: cy };
  }
  const left = place(-1), right = place(1);
  // A reoriented stance can exchange screen lanes without exchanging
  // the bearing shoe. Re-seat the legs at the actual pass-through.
  const transfer = !!(pivot || exit?.turned || brake);
  const crossed = reorder || transfer && a.left[2] - a.right[2] > (old?.crossed ? -.5 : .5);
  if (carrying || opening) stepSwap.set(a, opening ? false : !!old?.crossed !== crossed);
  if (transfer && old && rightSlot) stepSwap.set(a, !!shift !== (!!old.crossed !== crossed));
  if (crossed) {
    const l = a.left;
    a.left = a.right;
    a.right = l;
    a.left[0] -= 5.4 * a.twist;
    a.right[0] += 5.4 * a.twist;
    if (rightSlot) runningSides.set(a, -rightSlot);
  }
  // The contact arc can move a boot a whole step from its raw swing
  // pose. Solve the posed thigh and calf against that final contact.
  if (brake && a.view === 'side' && !brake.retreat && brake.approach < .01) {
    const toward = (basis[0]*p.faceX + basis[2]*p.faceY)*a.dir;
    const weight = ease((Math.abs(toward)-.64)/.34) * (1 - ease((s.live - brake.began - .48)/.21));
    const onset = ease((s.live-brake.began)/.096);
    const phase = (s.live - brake.began - .145) / .16;
    const passing = brake.first*a.dir*toward < 0;
    const first = (s.live - brake.began)/.145;
    const gap = passing ? 1 - ease((phase+.16)/.55)*ease((1.35-phase)/.64)
      : 1 - ease((first+.05)/.44)*ease((1.24-first)/.52);
    for (const side of [-1, 1]) {
      const leg = side < 0 ? a.left : a.right;
      const hx = side*5.4*a.twist;
      const hy = a.hip+1;
      const center = hx*gap;
      const dx = leg[2]-center, dy = leg[3]+(floor.get(leg) ?? 0)-hy;
      const span = Math.max(1,Math.hypot(dx,dy));
      const swing = (.28+.72*ease(speed/.88))*(.70+.30*gap);
      const bend = swing*Math.sign(toward)*Math.sqrt(Math.max(0,22*22-span*span*.25))/span;
      const start = leg[0] - (crossed ? hx : 0);
      const stop = center + .5*dx + dy*bend;
      leg[0] += weight*(start + onset*(stop-start) - leg[0]);
      leg[1] += onset*weight*(hy + .5*dy - dx*bend - leg[1]);
      if (weight > 0) {
        const knee: [number, number] = [leg[0], leg[1]];
        alignStrideKnee([hx, hy], knee, [leg[2], hy+dy], Math.sign(toward));
        leg[0] += weight*(knee[0] - leg[0]);
        leg[1] += weight*(knee[1] - leg[1]);
      }
    }
  }
  if (!group) history.set(cam, group = new Map());
  group.set(p.index, { id: p.id, mode, time: s.live, x: p.x, y: p.y, dir: a.dir,
    crossed, axial, departing, standing, heading, turn, rightSlot, exchange, lens, orbit, facing, yaw, hip: a.hip, pivot, speed, guard, decel, brake, exit, load, left, right });
}

// Shoulder-line yaw follows the opposite knee. Keep the clock and socket
// assignment used by armSpace. Image x is mirrored only after projection.
export function strideShoulders(cam:CourtCamera,p:PlayerState,s:MatchState,a:Pose) {
  const spine=a.spine, turn=a.turnLook;
  if (!spine || !turn || a.action!=='run' || a.poseAction!=='run' || a.special ||
      p.index===s.owner || a.isolated || a.grip || a.ballX!==undefined || a.receiveLook ||
      a.boardTurn || a.recovery || a.guardExit!==undefined || a.postDepth || p.air ||
      p.z>.04 || p.stun || p.down || p.hold || p.reach || p.palm || s.ultimate || s.stop) return;
  const speed=Math.hypot(p.vx,p.vy);
  const facing=(p.vx*p.faceX+p.vy*p.faceY)/Math.max(.25,speed);
  const weight=ease((speed-.42)/1.72)*ease((facing-.25)/.52)*turn.weight;
  if (!weight) return;
  const side=(a.view==='back'?1:-1)*a.dir;
  const strike=strideRight(a)??side;
  const brake=brakingSwing.get(a);
  const swing=brake?.x??a.armStride??0, rate=brake?.rate??a.armRate??0;
  // Undo the 0.12-radian wrist lag. Positive lead means the right
  // shoulder is ahead. Remove any one-sided bias from the capture.
  const c=strike*(.992809*swing+.119712*rate);
  const z=strike*(.119712*swing-.992809*rate);
  const fast=ease((speed-2.6)/2.25);
  const yaw=(.184-.007*fast)*c-(.050-.036*fast)*z;
  const lift=(.033-.017*fast)*c+(.027-.020*fast)*z;
  const lateral=turn.across*a.dir;
  const front=turn.depth;
  const elevation=Math.max(.08,Math.min(.82,cam.lens.matrixWorld.elements[9]));
  // Carry the advancing clavicle into depth, projecting its forward and
  // vertical offsets onto the visible yoke. The profile inset keeps its
  // signed width. Sleeve order follows the existing turn.
  const width=turn.reach*Math.cos(yaw)+side*lateral*Math.sin(yaw);
  turn.reach+=weight*(clamp(width,1)-turn.reach);
  const opening=ease((Math.abs(front)-.06)/.57);
  const bank=side*(elevation*front*yaw-Math.sqrt(1-elevation*elevation)*lift);
  // Depth pumping in offBallRun is local to the leading sprite slot.
  // Resolve the visible sway once from the physical stance so changing
  // which half of the shirt is nearer does not reverse the whole spine.
  const across=-front*a.dir;
  const lock=spine.stride?.weight??0;
  const headOn=ease((Math.abs(front)-.85)/.15);
  const cruise=a.lean-.075*Math.abs(front)*(a.armStride??0)*(1-lock);
  const centered=mix(cruise,lateral*(.12+.13*fast),headOn);
  const inclination=mix(a.lean,centered-.011*across*c,weight*opening);
  a.tilt+=.43*(a.lean-inclination);
  a.lean=inclination;
  // Off-load the leaning trunk before adding its measured shoulder tilt.
  const slope=bank/Math.max(.7,a.twist)-.58*a.lean*opening;
  const sway=-(.25+.74*fast)*c+(-.49+.79*fast)*z;
  const press=.5*(1+.4*(c*c-z*z)+1.82*c*z);
  const carry=across*sway + lateral*(.9*press-.22)*fast;
  const depth=weight;
  const upper=spine.chest*.35*(1-headOn)+carry;
  const rib=spine.ribs*.55*(1-headOn)-.47*carry;
  spine.slope=mix(spine.slope??0,slope,weight*opening);
  spine.chest=mix(spine.chest,upper,depth);
  spine.ribs=mix(spine.ribs,rib,depth);
  // Head counterbalances the moving yoke. Contact, leg pose, the base of
  // the jersey and the existing foreshortening stay on their own clocks.
  spine.roll=mix(spine.roll,(1-headOn)*spine.roll-.036*carry,depth);
  spine.height=(spine.height??1)*(1-depth*(.006+.019*fast)*press);
}

