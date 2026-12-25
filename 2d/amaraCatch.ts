import { EWebAction as Act, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { ContactLayers, Pose } from '../cartoonRig';
import type { Arm, Leg, Point } from './body';
import type { JointPose } from './poseBlend';
import { clamp } from './ink';
import type { EuroPlant } from './euroPlant';

interface Approach {
  time:number; mode:string; serial:number; index:number;
  front:Arm; rear:Arm;
}
interface Offer {
  index:number; mode:string; peer:number; serial:number; thrown:number;
  time:number; held?:number; start?:Approach;
  support?: { time:number; x:number; y:number; offset:number; last?:number; push?:number };
}
const approaches = new WeakMap<CourtCamera,Approach>();
const offers = new WeakMap<CourtCamera,Offer>();
const plants = new WeakMap<Pose, EuroPlant>();
type Sole = (pose: Pose, leg: Leg) => { x: number; lift: number };

function shiftSupport(leg: Leg, dx: number) {
  leg[2] += dx;
  leg[0] += dx * .39;
  leg[1] -= dx * .11;
}

// Mark the loaded foot on the last drawing of the confirmed chest reception.
export function amaraPush(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose, sole: Sole) {
  const state = offers.get(cam);
  if (!state || state.index !== p.index || state.mode !== 'sideline' || state.held === undefined) return;
  const old = state.support;
  state.support = undefined;
  if (!a.illustrated || a.view !== 'side' || a.dir !== -1 || !(a.scale > 0)) return;
  if (a.action === 'catch' && p.actionId === Act.CatchBall) {
    state.support = {time:s.live, x:p.x, y:p.y, offset:sole(a,a.right).x};
    return;
  }
  if (!old || s.live-old.time > .32 || p.actionId !== Act.Dribble || p.vx > -.4 || Math.abs(p.vy) > .5) return;
  const dt = s.live - (old.last ?? old.time);
  if (dt < 0 || dt > .085) return;
  old.last = s.live;
  state.support = old;
  const right = a.right, left = a.left;
  const weight = sole(a,right), swing = sole(a,left);
  const local = old.offset + (a.x-cam.project(old.x,old.y).x)/a.scale/(1+.6*a.squish);
  const advance = local-weight.x;
  // A sparse drawing can land both shoes near the floor midway through
  // the exchange. Keep the support down and lift the crossing foot.
  const cross = swing.lift < .7 && advance > 6 && weight.lift < 1.1 && local > 0;
  const dx = old.push = advance > 0 && (weight.lift < .85 || cross) && local >= 0
    ? Math.min(16, advance) : Math.max(0, (old.push ?? 0)-dt*115);
  if (dx < .05) return;
  shiftSupport(right, dx);
  if (weight.lift >= .85 && !cross) right[3] -= Math.min(2.5,dx*.25);
  if (cross) {
    left[3] -= 3.15;
    left[1] -= 1.7;
    right[3] += weight.lift;
  }
  if (swing.lift > 1.25 && weight.lift < .3 && dx > 3) {
    const w = clamp((11-Math.abs(sole(a,right).x-swing.x))/8);
    left[2] -= 5*w;
    left[3] -= 4.5*w;
    left[0] -= 4.9*w;
    left[1] -= .8*w;
  }
}
export const amaraSwing = new WeakSet<Leg>();

// Update only the support between body ticks. Retain the sprite which
// carries the hair history and the pose that owns the live dribbling arm.
export function amaraPlant(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose | undefined, sole: Sole) {
  const state = offers.get(cam), last = state?.support?.last;
  if (!state || state.index !== p.index || last === undefined || s.live-last > .068 || s.live < last ||
      !a?.illustrated || a.action !== 'dribble' || a.transfer || a.ballX === undefined ||
      a.view !== 'side' || a.dir !== -1 || p.actionId !== Act.Dribble || !(a.scale > 0)) return;
  let plant = plants.get(a);
  if (!plant) {
    if (a.density || sole(a,a.right).lift > .25) return;
    plant = {source:a, side:1, x:p.x, y:p.y, offset:(a.x-cam.project(p.x,p.y).x)/a.scale,
      live:-1, dir:a.dir, serial:p.actionSerial, phase:s.live, cam, dirty:true};
    plants.set(a,plant);
  }
  if (plant.serial !== p.actionSerial || plant.cam !== cam) return;
  if (plant.live !== s.live) {
    const dx = (a.x-cam.project(plant.x,plant.y).x)/a.scale-plant.offset;
    const right: Leg = [...a.right];
    shiftSupport(right,clamp(dx/(1+.6*a.squish),-7,0));
    const held = plant.pose;
    plant.pose = Object.assign(held ?? {}, a, {right, density:held?.density ?? 0,
      sprite:held?.sprite ?? a.sprite, uniform:held?.uniform});
    plant.live = s.live;
    plant.dirty = true;
  }
  return plant;
}
const drawings = new WeakMap<Pose,{pose:Pose;contact:ContactLayers}>();

// A short chest pass arriving from the left can interrupt a walking drawing.
// Track only an observed delivery and its receiver's first bounce.
export function trackAmaraOffer(cam:CourtCamera,p:PlayerState,s:MatchState) {
  const prev = offers.get(cam), walk = approaches.get(cam), mode = cam.getCameraMode();
  offers.delete(cam);
  approaches.delete(cam);
  if (p.down || p.air || p.z || p.stun || p.team !== s.team || s.oop || s.blocked || s.ultimate ||
      s.paused || s.freeze || p.faceX > -.87) return;
  const same = prev && prev.index === p.index && prev.mode === mode && s.live >= prev.time &&
    s.live-prev.time <= .085;
  if (s.phase === PlayPhase.Carry && s.owner === p.index && same) {
    const step = (p.actionSerial-prev.serial)&0xffff;
    if (p.actionId === Act.CatchBall && step === 0 && p.actionPartner === prev.peer) {
      prev.held = s.live;
    } else if (p.actionId !== Act.Dribble || !step || step > 2 || prev.held === undefined ||
        (s.live-prev.held >= .4 && !(mode === 'sideline' && step === 2 && p.actionAge < .4))) return;
    prev.time = s.live;
    offers.set(cam,prev);
    return;
  }
  const peer = s.players[p.actionPartner];
  const remaining = (s.playDuration ?? 0)-(s.playElapsed ?? 0);
  if (p.actionId !== Act.CatchBall || s.phase !== PlayPhase.Pass || s.message !== 'CHEST' ||
      !peer || peer.index !== s.owner || peer.team !== p.team || peer.actionId !== Act.PassChest ||
      peer.actionPartner !== p.index || p.x-peer.x < 1.7 || p.x-peer.x > 2.45 ||
      Math.abs(p.y-peer.y)>1.6 || remaining <= 0 || remaining > .17 || Math.hypot(p.vx,p.vy)>1.65) return;
  if (prev) {
    if (!same || prev.held !== undefined || prev.peer !== peer.index ||
        prev.serial !== p.actionSerial || prev.thrown !== peer.actionSerial) return;
    prev.time = s.live;
    offers.set(cam,prev);
    return;
  }
  if (remaining < .08) return;
  const state:Offer = {index:p.index,mode,peer:peer.index,serial:p.actionSerial,thrown:peer.actionSerial,time:s.live};
  if (walk && walk.index === p.index && walk.mode === mode && ((p.actionSerial-walk.serial)&0xffff)===1 &&
      s.live-walk.time > .055 && s.live-walk.time < .09 && remaining < .116) state.start = walk;
  offers.set(cam,state);
}

// Retain the tracked yaw for the next stride. Turn the painted toe into
// the bent knee as the supporting leg passes underneath the hips.
export function amaraShoes<T extends {yaw:number;profile:boolean}>(cam:CourtCamera,p:PlayerState,a:JointPose,feet:T[]) {
  const state = offers.get(cam);
  if (!state || state.index !== p.index || a.dir !== -1 || a.view !== 'side') return;
  // A lifted sneaker moves the collar beyond the ankle. Keep the run reach
  // limit for this swing without extending the earlier toe steering.
  if (state.held !== undefined) {
    if (p.actionId === Act.Dribble && ((p.actionSerial-state.serial)&0xffff) === 2 &&
        p.actionAge < .4) amaraSwing.add(a.right);
    if (state.time-state.held >= .4) return;
  }
  const pair = [...feet];
  if (Math.sin(feet[1].yaw)*a.dir < .14) pair[1] = {...feet[1],yaw:-.87,profile:false};
  const bend = a.left[0]-(a.left[2]-5.4*a.twist)*.5;
  const heading = Math.sin(feet[0].yaw)*a.dir;
  if (bend > 1 && heading < .14) pair[0] = {...feet[0],yaw:-.73,profile:false};
  if (bend < -1 && heading > -.14) pair[0] = {...feet[0],yaw:.45,profile:false};
  return pair;
}

export function amaraOffer(cam:CourtCamera,p:PlayerState,s:MatchState,a:Pose|undefined,
    joint:(pose:Pose,x:number,y:number)=>Point,
    balance:(arm:Arm,x:number,y:number,wx:number,wy:number,limit:number)=>void) {
  if (p.id !== 'amara_okafor' || !a?.illustrated) return;
  if (p.actionId === Act.Walk && s.phase === PlayPhase.Pass && !p.stun && !p.down && !p.air) {
    approaches.set(cam,{time:s.live,index:p.index,mode:cam.getCameraMode(),serial:p.actionSerial,
      front:[...a.front],rear:[...a.rear]});
    return;
  }
  const state = offers.get(cam), side = cam.getCameraMode() === 'sideline';
  if (!state || state.held !== undefined || a.dir !== -1 || a.view !== (side?'side':'back') ||
      a.action !== 'catch' || p.faceX > -.88) return;
  let layer = drawings.get(a);
  if (!layer) {
    layer = {pose:{...a,density:0,sprite:undefined,outletArms:true},contact:{}};
    drawings.set(a,layer);
  }
  const b = layer.pose;
  b.x=a.x; b.y=a.y; b.scale=a.scale;
  const t = (s.playDuration ?? 0)-(s.playElapsed ?? 0);
  const u = clamp((.165-t)/.15), w=u*u*(3-2*u), h=Math.sin(u*Math.PI);
  for (const key of ['front','rear'] as const) {
    const near=key==='front', sign=near?-1:1;
    const begin=side?(near?[-7,-51,2,-46]:[10,-46,17,-44]):near?[-16,-53,-13,-47]:[17,-54,16,-45];
    const end=side?(near?[2,-50,16,-57]:[23,-47,32,-57]):near?[-15,-44,-8,-57]:[7,-46,8,-57];
    const arm:Arm=[0,0,0,0,'open',-.3*sign];
    for (const i of [0,1,2,3] as const) arm[i]=begin[i]+(end[i]-begin[i])*w;
    arm[2]+=side?5*h:sign*2*h;
    arm[3]-=4*h;
    if (!side) {
      const arc=Math.sin(Math.PI*clamp(u/.86));
      arm[0]+=sign*8.4*arc;
      arm[1]-=1.7*arc;
    }
    if (state.start) {
      const fade=clamp((t-.036)/.119);
      for (const i of [0,1,2,3] as const) arm[i]+=(state.start[key][i]-arm[i])*fade;
    }
    const [x,y]=joint(a,sign*8.6,-22);
    balance(arm,x,y,arm[2],arm[3],18);
    b[key]=arm;
  }
  return {...layer,wristMoved:true};
}

