import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { Pose } from '../cartoonRig';
import type { Leg } from './body';
import { ease, smoothStep } from './easing';
import { turnFeet } from './posterTurn';
import { runShoe, setRunShoe } from './runShoe';

type Ground = { x: number; floor: number; lift: number; width: number };
type Mark = { x: number; y: number };
type Step = {
  id: string; team: number; mode: string; live: number; began: number;
  beat: number; support?: Mark; release?: number; drift: number;
  catchBeat?: number; brake?: number; touch?: Mark;
};
const retreats = new WeakMap<CourtCamera, Map<number, Step>>();
const mix = (a: number, b: number, t: number) => a + t * (b - a);

// A receiver brakes, then backs out while still squared to the basket.
// A runner glancing over a shoulder at speed keeps the normal running gait.
export function retreatStart(p: PlayerState) {
  const speed = Math.hypot(p.vx, p.vy);
  const f = p.team ? -1 : 1;
  return speed > .35 && speed < 2.35 && f * p.vx < -.46 * speed &&
    f * p.faceX > .6 && p.faceX * p.vx + p.faceY * p.vy < -.26 * speed;
}

// Entering during a stance inherits the existing floor point. Sampling
// it at toe-off instead would already include the runner's travel.
function planted(cam: CourtCamera, a: Pose, sole: Ground, rootY: number): Mark {
  const x = a.x + a.dir * sole.x * (1 + .6 * a.squish) * a.scale;
  const y = rootY + sole.floor * (1 - a.squish) * a.scale;
  const eye = cam.lens.position;
  const ray = eye.clone().set(2*x/cam.width - 1, 1 - 2*y/cam.height, .5).unproject(cam.lens).sub(eye);
  const distance = -eye.y / ray.y;
  return {x: eye.x + ray.x * distance, y: eye.z + ray.z * distance};
}

// A backpedal carries the pelvis across the support. Using the same
// lateral velocity to swing the free heel sends it through the other leg.
export function retreatStride(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose,
    phase: number, size: number, sole: (a: Pose, leg: Leg) => Ground) {
  let table = retreats.get(cam);
  let step = table?.get(p.index);
  const run = a.action === 'run' && (p.actionId === EWebAction.Run || p.actionId === EWebAction.Jog ||
    p.actionId === EWebAction.Walk);
  const catchBall = a.action === 'catch' && p.actionId === EWebAction.CatchBall;
  const dribble = a.action === 'dribble' && p.actionId === EWebAction.Dribble && p.index === s.owner;
  const facing = p.team ? -1 : 1;
  const mode = cam.getCameraMode();
  if (step && (step.id !== p.id || step.team !== p.team || step.mode !== mode ||
      s.live < step.live || s.live - step.live > .09)) {
    table!.delete(p.index);
    step = undefined;
  }
  if (!a.illustrated || p.team !== s.team || p.z > .04 || p.air || p.stun || p.down || s.stop ||
      s.ultimate || s.oop || s.blocked || p.crossAge || p.hold || a.boardTurn ||
      (s.phase !== PlayPhase.Carry && s.phase !== PlayPhase.Pass) || !(run || catchBall || dribble)) {
    if (step) table!.delete(p.index);
    return;
  }
  const beat = phase / Math.PI;
  const strike = Math.floor(beat);
  if (!step) {
    if (!run || !retreatStart(p) || s.owner === p.index) return;
    if (!table) retreats.set(cam, table = new Map());
    step = { id:p.id, team:p.team, mode, live:s.live, began:s.live, beat:strike, drift:0 };
    table!.set(p.index,step);
  }
  const dt = s.live - step.live;
  step.live = s.live;
  const speed = Math.hypot(p.vx,p.vy);
  const retreat = -facing * p.vx;
  if (catchBall && s.owner === p.index && step.catchBeat == null && retreat > 1.55)
    step.catchBeat = Math.ceil(beat - .025);
  const contact = step.catchBeat;
  const brake = contact != null && beat >= contact;
  if (!brake && (retreat < -.25 || facing * p.faceX < .4 || dribble)) step.release ??= s.live;
  const amount = ease((s.live - step.began) / .14) * (1 - ease((s.live - (step.release ?? s.live)) / .1));
  const push = brake ? beat - contact : 0;
  if (brake && step.brake == null) step.brake = s.live;
  if ((step.release != null && !amount) || push >= 1.14 || (step.brake != null && s.live - step.brake > .7)) {
    table!.delete(p.index);
    return;
  }
  const tick = beat - strike;
  const bearing = (brake ? contact : strike) % 2 ? 1 : -1;
  const root = cam.project(p.x,p.y);
  const forward = cam.project(p.x + facing,p.y);
  const aim = (forward.x - root.x) / (42 * root.scale) * a.dir;
  const stepLength = (.62 + .156 * Math.min(5.5, speed)) * 42 / size;
  const hold = Math.min(.83 - .25 * Math.min(1, Math.max(0, (speed-1.3)/4)), 30 / stepLength);
  const length = Math.min(.198, .052 * Math.max(0,retreat) + .042);
  // Anticipate the side of travel on the outside step. The inside
  // step closes beneath its hip, even on a fast diagonal retreat.
  const drift = Math.max(-.155, Math.min(.155, .064*p.vy));
  step.drift += (drift-step.drift)*(1-Math.exp(-dt*12));
  const lead = (side: number) => side*.15 + (side*step.drift > 0 ? step.drift : .22*step.drift);
  if (step.beat !== strike && push < 1) {
    step.beat = strike;
    // Register a court mark once. A fractional beat accounts for an
    // exposure arriving just after the instant of ground contact.
    const lag = tick * stepLength * size / (42 * Math.max(1,speed));
    step.support = {x:p.x - facing*length - lag*p.vx, y:p.y + lead(bearing) - lag*p.vy};
  }
  if (!step.support && tick < hold) {
    const foot = sole(a,bearing < 0 ? a.left : a.right);
    if (foot.lift < .5) step.support = planted(cam,a,foot,root.y);
  }
  if (!amount) return;
  const settle = step.brake == null ? 0 : ease((s.live - step.brake) / .19);
  const recover = smoothStep(.375,.74,push);
  const backward = Math.max(0,retreat) / Math.max(1,speed);
  for (const side of [-1,1] as const) {
    const old = side < 0 ? a.left : a.right;
    const support = bearing === side;
    const w = amount * (brake ? 1 - (support ? smoothStep(.661,1.14,push) : recover) : 1);
    if (w <= 0 || (!step.support && support && tick < hold)) continue;
    const age = tick + (support ? 0 : 1);
    const swing = smoothStep(hold,2,age);
    const q = Math.max(0,(age-hold)/(2-hold));
    const reach = .5 * hold * stepLength * size / 42 * backward;
    const arc = (2-hold)*stepLength/(2*Math.PI);
    const sweep = Math.tanh(arc*Math.sin(2*Math.PI*q)/8);
    const move = mix(-reach, length, swing) - .12*sweep*backward;
    let x = p.x - facing*move;
    let y = p.y + mix(side*(.16+.024*Math.sin(Math.PI*q)),lead(side),smoothStep(1.4,2,age));
    let lift = Math.sin(Math.PI*q) * (7+2.5*smoothStep(1,5,speed)) * (1+.16*Math.cos(Math.PI*q));
    if (support && step.support) {
      const off = brake ? 0 : smoothStep(hold,hold+.23,age);
      x = mix(step.support.x,x,off);
      y = mix(step.support.y,y,off);
      if (brake) lift = 0;
    }
    if (brake && !support) {
      // A dribble can start while the trailing heel is still returning.
      // Finish that step once, then transfer onto the new running arc.
      const targetX = p.x + facing * .245;
      const targetY = p.y + side * .205;
      if (settle > .94) step.touch ??= {x:targetX,y:targetY};
      x = mix(x,step.touch?.x ?? targetX,settle);
      y = mix(y,step.touch?.y ?? targetY,settle);
      // Let the heel unload before the foot travels back into the run.
      lift = mix(6.1, .92 * Math.sin(Math.PI * recover), settle);
    }
    const pt = cam.project(x,y);
    const ax = (pt.x-a.x) / (a.dir * (1+.6*a.squish) * a.scale);
    const floor = (pt.y-root.y) / ((1-a.squish) * a.scale);
    const ground = sole(a,old);
    const X = mix(old[2],ax,w), Y = mix(ground.floor,floor,w);
    // The outgoing run already lifts the toe gradually. Multiplying two
    // ease curves stalls it for two frames, then whips it up to the heel.
    const H = brake && support && push > .661 ? ground.lift * Math.sqrt(1-w) : mix(ground.lift,lift,w);
    const hx = side * 5.4*a.twist, hy = a.hip + 1;
    const dx = X-hx, dy = Math.max(3,Y-H-6-hy), d = Math.hypot(dx,dy);
    // Leave some give at full extension. Near a straight leg, a
    // hard IK limit would turn a small landing into a sudden knee snap.
    const flex = 21.65**2 - .25*d*d;
    const bend = Math.min(15.2,Math.sqrt(.5*(flex + Math.hypot(flex,46)))) * aim;
    const kneeX = hx + dx*.51 + dy*bend/d;
    const kneeY = hy + dy*.47 - dx*bend/d;
    const leg: Leg = [mix(old[0],kneeX,w),mix(old[1],kneeY,w),X,-5-H,mix(old[4],0,w)];
    turnFeet.set(leg,{x:mix(ground.x,ax,w),floor:Y,lift:H,width:ground.width});
    const clock = runShoe(old);
    if (clock) setRunShoe(leg, clock.progress, clock.contactEnd, clock.blend * (1-w));
    if (side < 0) a.left = leg;
    else a.right = leg;
  }
}
