import { ease } from './easing';
import type { ContactLayers, Motion, Pose } from '../cartoonRig';
import type { CourtCamera } from '../court';
import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { Arm, Leg, Point } from './body';
import { clamp } from './ink';

import { turnFeet } from './posterTurn';

type Ground = { x: number; floor: number; lift: number; width: number };
type Balance = (l: Arm | Leg, sx: number, sy: number, wx: number, wy: number, limit: number) => void;
type Outlet = { pose: Pose; contact?: ContactLayers };
interface Turn {
  slot: number;
  team: number;
  serial: number;
  mode: ReturnType<CourtCamera['getCameraMode']>;
  at: number;
  peer?: number;
  id?: string;
  heading?: number;
  thrown?: boolean;
  finished?: boolean;
  received?: boolean;
  start?: number;
  root?: { x: number; y: number; dir: number };
  source?: Pose;
  draw?: Pose;
  age?: number;
  layers?: ContactLayers;
}
const turns = new WeakMap<CourtCamera, Turn>();
const split = new WeakSet<Pose>();
const rolls = new WeakMap<Leg, number>();
export const landingRoll = (leg: Leg) => rolls.get(leg);
export const landingLegs = (pose: Pose) => split.has(pose);

// When a completed outlet settles into idle, remember the receiver only
// through the first backward walk and jog. The turn itself is already over.
interface Backstep {
  slot: number;
  peer: number;
  id: string;
  serial: number;
  at: number;
  last: number;
}
const stops = new WeakMap<CourtCamera, Backstep>();
const opening = new WeakSet<Leg>();
export const landingWalk = (leg: Leg) => opening.has(leg);

function trackBackstep(r: ReturnType<typeof track>, a: Pose | undefined, cam: CourtCamera, p: PlayerState, s: MatchState) {
  if (p.id !== 'soraia_vance') return;
  if (cam.getCameraMode() !== 'sideline') {
    stops.delete(cam);
    return;
  }
  if (r?.received && r.peer != null && r.id && p.actionId === EWebAction.Idle) {
    stops.set(cam, { slot:p.index, peer:r.peer, id:r.id, at:s.live, last:s.live, serial:p.actionSerial });
    return;
  }
  const stop = stops.get(cam);
  if (!stop) return;
  const n = (p.actionSerial - stop.serial) & 65535;
  const stride = (n === 1 && p.actionId === EWebAction.Walk) || (n === 2 && p.actionId === EWebAction.Jog);
  if (!stride || !a || s.live < stop.last || s.live - stop.last > .08 || s.live - stop.at > .38 ||
      p.index !== stop.slot || p.air || p.z || p.stun || p.down || s.phase !== PlayPhase.Carry ||
      s.owner !== stop.peer || s.players[s.owner]?.id !== stop.id || s.ultimate || s.blocked || s.oop ||
      p.vx*p.faceX > -.15 || s.message === 'PASS TIP') {
    stops.delete(cam);
    return;
  }
  stop.last = s.live;
  if (!r && a.action === 'run' && a.view === 'side') opening.add(a.right);
}

// Require the observed grounded putback, original partner and matching free
// flight. Exit on a new task, a change of direction or an unobserved interval.
function track(cam: CourtCamera, p: PlayerState, s: MatchState, outlet?: Outlet) {
  if (p.id !== 'soraia_vance') return;
  if (p.actionId === EWebAction.Putback && p.actionAge > .04 && !p.z && !p.air &&
      s.phase === PlayPhase.Carry && s.owner === p.index) {
    turns.set(cam, { slot:p.index, serial:p.actionSerial, team:p.team, mode:cam.getCameraMode(), at:s.live });
    return;
  }
  const r = turns.get(cam);
  if (!r) return;
  const stop = () => { turns.delete(cam); };
  if (r.slot !== p.index || r.mode !== cam.getCameraMode() || s.live < r.at || s.live-r.at > .08 ||
      s.team !== r.team || s.blocked || s.oop || s.ultimate || s.message === 'PASS TIP' || p.stun || p.down)
    return stop();
  r.at = s.live;
  const n = (p.actionSerial-r.serial)&65535;
  if (n === 1 && p.actionId === EWebAction.JumpPass) {
    if (r.finished || s.owner !== p.index || (s.phase !== PlayPhase.Carry && s.phase !== PlayPhase.Pass) ||
        (r.thrown && s.phase !== PlayPhase.Pass)) return stop();
    const peer = s.players[p.actionPartner];
    if (!peer || peer.team !== p.team || peer.index === p.index) return stop();
    r.peer ??= peer.index;
    r.id ??= peer.id;
    if (r.peer !== peer.index || r.id !== peer.id) return stop();
    if (s.phase === PlayPhase.Pass) r.thrown = true;
    if (p.actionAge <= .41) r.heading = Math.sign(p.faceX);
    if (outlet && p.actionAge > .15 && p.actionAge < .4 && r.thrown && p.z > 0)
      r.start = s.live-p.actionAge;
  } else {
    if (!r.thrown || n < 2 || n > 5 || p.actionId > EWebAction.Jog || r.peer == null ||
        s.players[r.peer]?.id !== r.id || p.z > 0 || p.air || (!r.finished && p.actionId === EWebAction.Idle))
      return stop();
    r.finished = true;
    if (s.phase === PlayPhase.Carry && s.owner === r.peer) r.received = true;
    else if (r.received || s.phase !== PlayPhase.Pass || s.owner !== p.index) return stop();
  }
  if (r.thrown && r.heading && (!p.z || r.finished) &&
      (p.vx*r.heading < -.1 || Math.abs(p.vy) > .5 || (r.finished && p.faceX*r.heading > .1))) return stop();
  if (r.start == null || s.live-r.start < .425) return;
  if (s.live-r.start > .865) return stop();
  return r;
}

export function landingTurn(
  base: Motion, outlet: Outlet | undefined, cam: CourtCamera, p: PlayerState, s: MatchState,
  footDirection: (a: Pose, side: -1 | 1) => number,
  joint: (a: Pose, x: number, y: number) => Point, balanceJoint: Balance, sole: (a: Pose, l: Leg) => Ground,
): Motion | undefined {
  const r = track(cam,p,s,outlet);
  trackBackstep(r,base.pose,cam,p,s);
  const original = outlet?.pose ?? base.pose;
  if (!r || r.start == null || !original) return;
  const age = s.live-r.start;
  const same = !!r.draw && r.source === original && r.draw.dir === original.dir && r.draw.view === original.view;
  if (same && r.draw && r.age === age) return { ...base, pose:r.draw, contact:r.layers, wristMoved:false };
  const a: Pose = { ...original, density:0, outletArms:true };
  const tv = r.mode === '2k';
  const u = ease((age-.425)/.172)*(1-ease((age-.68)/.10));
  const pivot = ease(1-Math.abs((tv ? .60 : .67)-age)/.088);
  const at = joint(a,0,-22);
  // Bring the wrists toward the midline before their sleeve identities exchange
  // screen sides. Resolve the other elbow relative to its own physical wrist.
  if (age <= .78) for (const side of [-1,1] as const) {
    const key = side === 1 ? 'rear' : 'front';
    const arm: Arm = a[key] = [...original[key]];
    const [x,y] = joint(a,side*8.6,-22);
    const anatomical = side*a.dir*(a.view === 'back' ? 1 : -1);
    const target = [(x*.7+5*side)*(1-.55*pivot), y+14, at[0]*.25+side*14*(1-.52*pivot), at[1]+27+anatomical*1.5];
    for (const j of [0,1,2,3] as const) arm[j] += (target[j]-arm[j])*u;
    if (r.draw && r.age != null && age < .72) {
      const last = r.draw;
      const was = last.dir*(last.view==='back'?1:-1)===anatomical ? last.rear : last.front;
      for (const i of [0,2] as const) {
        const j = i === 0 ? 1 : 3;
        const ox = was[i]*a.dir*last.dir, oy = was[j];
        const dx = arm[i]-ox, dy = arm[j]-oy;
        const t = Math.min(1,(age-r.age)*(i===2?535:380)/(Math.hypot(dx,dy)||1));
        arm[i] = ox+t*dx;
        arm[j] = oy+t*dy;
      }
    }
    const fx = arm[2]-arm[0], fy = arm[3]-arm[1], len = Math.hypot(fx,fy);
    if (len < 10 && len > 0) {
      arm[0] -= fx*(10/len-1);
      arm[1] -= fy*(10/len-1);
    }
    balanceJoint(arm,x,y,arm[2],arm[3],17);
  }
  // Reuse the outlet's current torso until its drawing changes. Only split
  // the leg layer once the plant is active. A facing flip needs fresh numbers.
  if (age < .5) r.root = {x:p.x,y:p.y,dir:a.dir};
  const planted = age >= .5 && r.root;
  if (planted) {
    split.add(a);
    const ref = cam.project(planted.x,planted.y,0);
    const sign = planted.dir, sx = a.scale*(1+.6*a.squish), sy = a.scale*(1-a.squish);
    const move = sign*(a.x-ref.x)/sx, rise = (a.y-ref.y)/sy;
    for (const side of [-1,1] as const) {
      const key = side===1?'right':'left';
      const l: Leg = a[key] = [...original[key]];
      const lead = side*a.dir*(a.view==='back'?1:-1)*sign===1;
      const t = lead?ease((age-.50)/.077):ease((age-.577)/(tv?.136:.158));
      const hold = lead?age>=.577&&(!tv||age<.713):age<=.577||tv&&age>=.713;
      const fade = 1-ease((age-.785)/.08);
      const lift = lead ? (tv?6:5)*Math.sin(t*Math.PI)+(tv?5*ease((age-.716)/.072):0)
        : tv ? 5*Math.sin(t*Math.PI) : 8.5*Math.sin(t*Math.PI)+5.5*ease((age-.689)/.075);
      const roll = hold?.18*Math.sin(Math.PI*clamp((age-(lead?.577:.50))/(lead?.14:.077))):0;
      const target = tv ? (lead?-17+25*t:18-24*t) : (lead?18.552-9*t:-16+11*t);
      const ax = (target-move)*a.dir*sign;
      const native = sole(original,original[key]);
      const yaw = footDirection(a,side), aim = Math.abs(yaw)<.14 ? side : Math.sign(yaw);
      const tx = ax-(tv?0:aim*2.9*.88*Math.cos(roll));
      const floor = tv ? (lead?-Math.max(-1,rise-1.6)*(1-ease((age-.716)/.08)):-rise*(1-t)) : -rise;
      const contact = {...native,x:native.x+(tx-native.x)*fade,floor:floor*fade,lift:native.lift*(1-fade)+lift*fade};
      l[4] *= 1-fade;
      l[2] += (tx-l[2])*fade;
      l[3] += (floor-5-lift-l[3])*fade;
      if (roll > 0) rolls.set(l,roll*fade);
      turnFeet.set(l,contact);
      const hx = side*5.4*a.twist, hy = a.hip+1;
      const kx = contact.x-(tv?0:.88*aim*(1-6*roll)), ky = contact.floor-contact.lift-(tv?6:6.28+.88*roll);
      const mid = (kx+hx)/2, bend = tv?side*3:aim*(3+lift*.48);
      l[0] += (mid+bend-l[0])*fade;
      l[1] += ((hy+ky)*.5-l[1])*fade;
      balanceJoint(l,hx,hy,kx,ky,22);
    }
  }
  const cached = same?r.draw:!planted && outlet?.contact?.torso?outlet.pose:undefined;
  a.density = cached?.density ?? 0;
  a.sprite = r.draw?.sprite;
  a.uniform = cached?.uniform;
  if (cached === outlet?.pose && outlet) r.layers = outlet.contact;
  r.layers ??= {};
  r.age = age;
  r.source = original;
  r.draw = a;
  return {...base, pose:a, wristMoved:true, contact:r.layers};
}

