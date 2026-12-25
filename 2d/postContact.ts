import { EWebAction as A, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { Arm, Point, Leg } from './body';
import type { JointPose } from './poseBlend';
import { ease } from './easing';
import { pivotShoes } from './illustratedFootwear';
import { actorScale } from './ball';
import { clamp } from './ink';
import { postHands } from './postHands';

type Stance = {
  x:number; y:number; time:number; dir:number; sx:number; sy:number;
  left:{x:number;floor:number}; right:{x:number;floor:number};
};
type Contact = {
  x:number; y:number; x0:number; y0:number; time:number; age:number; weight:number;
  index:number; id:string; speed:number; handler:number; handlerId:string; possession?:number;
  hx:number; hy:number; size:number; side:number; release?:number;
  prior?:Stance; feet?:Stance;
};
type Body = JointPose & { x:number; y:number; scale:number; squish:number };
const marks = new WeakMap<CourtCamera,Map<number,Contact>>();
const recovery = .2;

// Ordinary collision spacing leaves daylight between the shirts. Move the
// mark into the post along the court, keeping both cameras on the same plant.
export function postContact(p:PlayerState,s:MatchState,cam:CourtCamera,pos:{x:number;y:number}):Contact | undefined {
  const h = s.players[s.owner];
  let track = marks.get(cam);
  let old = track?.get(p.index);
  if (!old && h?.actionId !== A.PostBackDown) return;
  track?.delete(p.index);
  if (!h || h.team === p.team || s.ultimate || s.oop || s.blocked ||
      (s.stop && (p.index === s.stop.actor || p.index === s.stop.victim || p.index === s.stop.receiver)) ||
      p.reach || p.stun || p.air || p.down || p.z > .04 ||
      !(p.actionId <= A.Sprint || p.actionId === A.DenyStance ||
       (p.actionId >= A.GuardStance && p.actionId <= A.Closeout) || (p.actionId === A.Contest && p.palm))) return;
  if (old && (old.id !== p.id || old.handler !== h.index || old.handlerId !== h.id ||
      old.possession !== s.possessionId || s.live < old.time || s.live-old.time>.09)) old = undefined;
  const x = p.x-h.x, y = p.y-h.y, gap = Math.hypot(x,y);
  if (gap < .01) return;
  // Until the sim names a partner, only someone already marking the
  // handler can tuck the elbows and move in to meet the turning back.
  const active = !s.stop && s.phase === PlayPhase.Carry && h.actionId === A.PostBackDown &&
    (h.actionPartner === p.index || (h.actionPartner < 0 && p.actionPartner === h.index && gap < 1));
  if (!active && !old) return;
  const back = -(x*h.faceX+y*h.faceY)/gap;
  const desired = active ? ease((back+.18)/.97)*ease((1.22-gap)/.34) : 0;
  const dt = old ? s.live-old.time : 1/60;
  const previous = old?.weight ?? 0;
  const weight = previous+clamp(desired-previous,-dt/recovery,dt*8);
  if (weight <= .0001) return;
  if (old && !dt) {
    const base = cam.project(old.x0,old.y0);
    pos.x = base.x;
    pos.y = base.y;
    track!.set(p.index,old);
    return old;
  }
  const age = active ? h.actionPhase*.6 : old!.age;
  const give = ease((age-.31)/.1)*ease((.535-age)/.125);
  const close = weight*clamp(gap-.595-.035*give,0,.32);
  let x0 = p.x-close*x/gap, y0 = p.y-close*y/gap;
  // A guard directly behind the post looks over one shoulder. Keep that
  // side throughout the possession even if a power step crosses center.
  const other = cam.project(h.x,h.y);
  const axis = cam.lens.matrixWorld.elements;
  const side = old?.side ?? (Math.sign(pos.x-other.x) || h.actionSide || 1);
  const across = (pos.x-other.x)/(42*other.scale);
  const shade = weight*side*clamp(.416-side*across*(1-close/gap),0,.42);
  x0 += shade*axis[0];
  y0 += shade*axis[2];
  // Shading to one side must not open the pocket again.
  const radius = Math.min(1,(gap-close)/Math.hypot(x0-h.x,y0-h.y));
  x0 = h.x+(x0-h.x)*radius;
  y0 = h.y+(y0-h.y)*radius;
  const base = cam.project(x0,y0);
  pos.x = base.x;
  pos.y = base.y;
  const contact:Contact = {x:x/gap,y:y/gap,x0,y0,time:s.live,age,weight,
    prior:old?.feet,index:p.index,id:p.id,speed:Math.hypot(p.vx,p.vy),
    handlerId:h.id, possession:s.possessionId,
    release:active ? undefined : (old?.release ?? s.live-dt),
    hx:h.x,hy:h.y,handler:h.index,size:actorScale(h),side};
  if (!track) marks.set(cam,track=new Map());
  track.set(p.index,contact);
  return contact;
}

// Ground graphics follow the same compensated position as the shoes.
export function postFloor(cam:CourtCamera, p:PlayerState, s:MatchState) {
  const c = marks.get(cam)?.get(p.index);
  return c && c.time === s.live ? {...p,x:c.x0,y:c.y0} : p;
}

export function absorbPost<T extends Body>(a:T, last:T|undefined, c:Contact, cam:CourtCamera,
  joint:(a:T,x:number,y:number)=>Point,
  balance:(limb:Arm|Leg,x:number,y:number,wx:number,wy:number,limit:number)=>void,
  sole:(a:T,leg:Leg)=>{x:number;floor:number}, floor:WeakMap<Leg,number>) {
  const prior = c.prior;
  const t = c.age, w = c.weight;
  const pulse = (start:number, peak:number, end:number) =>
    ease((t-start)/(peak-start))*ease((end-t)/(end-peak));
  const load = pulse(.03,.25,.385), hit = pulse(.25,.36,.485), give = pulse(.32,.425,.555);
  const v = cam.lens.matrixWorld.elements;
  const push = (v[0]*c.x+v[2]*c.y)*a.dir;
  // Resist through a bent knee and forward shoulder. Yield at the hips.
  const dip = w*(-33+2.6*load+1.5*hit-2*give-a.hip);
  a.hip += dip;
  a.lean += w*(-push*(.23+.07*load-.17*pulse(.33,.455,.57))-a.lean);
  a.tilt += w*(push*(.065*give-.055*hit)-a.tilt);
  const profile = ease((Math.abs(push)-.37)/.55);
  const elapsed = c.release === undefined ? 0 : c.time-c.release;
  // A steal can cut off entry before the defender is fully set.
  const support = Math.min(1,w+elapsed/recovery);
  const before = prior && cam.project(prior.x,prior.y);
  const sx = a.scale*(1+.6*a.squish), sy = a.scale*(1-a.squish);
  const look = Math.atan2(-push*a.dir,v[2]*c.x-v[0]*c.y);
  pivotShoes(a,look,w*profile,cam,c.index,c.speed);
  for (const side of [-1,1]) {
    const leg = side < 0 ? a.left : a.right;
    // Retreat with the baseline shoe, then catch the weight on the other
    // side. Unwind in two low steps as the handler turns out of the post.
    const step = side < 0 ? pulse(.18,.274,.346) : pulse(.366,.445,.555);
    const returning = ease((elapsed/recovery-(side<0 ? 0 : .45))/.49);
    const lift = Math.max(w*step,.8*support*Math.sin(Math.PI*returning));
    const stance = support*(1-returning);
    const raw = sole(a,leg);
    leg[3] += (-5-leg[3])*stance - 4*lift;
    leg[4] += .075*lift-leg[4]*stance;
    const to = sole(a,leg);
    if (before && prior && c.time-prior.time<.075) {
      // Keep the same painted sole across a change of view, even where
      // the two underlying stance drawings have different heel offsets.
      const from = side*prior.dir*a.dir < 0 ? prior.left : prior.right;
      const anchor = (before.x-a.x+prior.dir*from.x*prior.sx)*a.dir/sx;
      const ground = (before.y-a.y+from.floor*prior.sy)/sy;
      const goal = elapsed ? raw.x : side*16+push*3*profile;
      const move = Math.max(ease(lift/.8),returning);
      const limit = 240*(c.time-prior.time);
      const x = clamp(anchor+clamp((goal-anchor)*move,-limit,limit),-28,28);
      const y = clamp(ground+clamp((raw.floor-ground)*move,-limit*.55,limit*.55),-6,6);
      leg[2] += x-to.x;
      floor.set(leg,(floor.get(leg) ?? 0)+y-to.floor);
    }
    // Facing the camera, flex into depth. In profile the knee leads
    // toward the post, staying between the hip and the supporting foot.
    const hx = side*5.4*a.twist, hy = a.hip+1;
    const dx = leg[2]-hx, dy = leg[3]-hy;
    const bend = -push*profile*(6.5+load)/Math.max(1,Math.hypot(dx,dy));
    leg[0] += (hx+dx*.5+bend*dy-leg[0])*stance;
    leg[1] += (hy+dy*.5-bend*dx-leg[1])*stance;
    balance(leg,hx,hy,leg[2],leg[3],22);
  }
  // Store only this frame’s sole positions, never a chain of poses.
  c.feet = {x:c.x0,y:c.y0,time:c.time,dir:a.dir,sx,sy,left:sole(a,a.left),right:sole(a,a.right)};
  c.prior = undefined;
  // Reach to the jersey below the shoulder line. Foreshorten the arms
  // as the contact turns into depth.
  const other = cam.project(c.hx,c.hy);
  const size = other.scale*c.size;
  const target:Point = [
    ((other.x-a.x)*a.dir+push*size*(8-4*load))/sx,
    (other.y-a.y-size*(52-8*load-4*hit-4*give))/sy
  ];
  postHands(a,last,c,push,target,joint);
}
