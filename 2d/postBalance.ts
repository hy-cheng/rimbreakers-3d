import { EWebAction as A, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { Arm, Leg, Point } from './body';
import type { JointPose } from './poseBlend';
import { actorScale } from './ball';
import { ease } from './easing';
import { paintedFootDirection } from './illustratedFootwear';
import { clamp } from './ink';
import { profileInset } from './profileSockets';

// A guard absorbing a backdown may still be labelled Shuffle or Contest.
// Keep this on the drawing, including shallow copies made for the painter.
const brace = Symbol('contact'), anchor = Symbol('seal'), breakStep = Symbol('post exit');
type Tagged = { special?: string; postDepth?: string; [brace]?: true | Mark };
export function pressurePose(a: Tagged) {
  return !!(a[brace] || a.postDepth || a.special === 'PostBackDown' ||
    a.special === 'BoxOut' || a.special === 'BoxPinned' || a.special === 'BoxSpinOff');
}

type Body = JointPose & Tagged & {
  x: number; y: number; scale: number; squish: number; profile: boolean;
  [anchor]?: Hold; [breakStep]?: Exit;
};
type Sole = { x: number; floor: number; lift: number };
type Plant = { x: number; y: number };
type Hold = {
  time: number; start: number; serial: number; partner: number; side: number; exit?: number; step?: Plant & { side: number };
  x: number; y: number; shift: number; weight: number; feet: Plant[];
};
type Socket<T> = (a: T, x: number, y: number) => Point;
type Fit = (limb: Arm | Leg, x: number, y: number, wx: number, wy: number, limit: number) => void;

// Fold the elbow under the palm using the socket the painter will actually
// draw. Leave room for the fingers to rest against the other jersey.
function fold<T extends Body>(a: T, side: number, wx: number, wy: number, w: number,
  joint: Socket<T>, fit: Fit) {
  const arm = side < 0 ? a.front : a.rear;
  const [x, y] = joint(a, side*8.6, -22);
  const [sx, sy] = joint(a, side*(8.6 - 6*profileInset(a)), -22);
  const dx = wx-sx, dy = wy-sy, d = Math.max(.01, Math.hypot(dx,dy));
  const span = Math.min(26,d), bend = Math.sqrt(13.65**2 - span*span*.25);
  const bx = side*dy/d, by = -side*dx/d;
  const out = Math.max(.18, 1-ease((Math.abs(dx)-1)/8));
  const ex = sx + dx*span/(2*d) + bx*bend*out - .57*(sx-x);
  const ey = sy + dy*span/(2*d) + Math.abs(by)*bend - .57*(sy-y);
  arm[0] += w*(ex-arm[0]); arm[1] += w*(ey-arm[1]);
  arm[2] += w*(sx+dx*span/d-arm[2]); arm[3] += w*(sy+dy*span/d-arm[3]);
  arm[4] = 'open';
  fit(arm,x,y,arm[2],arm[3],17.5);
}

// The front and side drawings seat the toe on opposite sides of the
// ankle. Follow the painted tread through that change of view.
function tread(a: Body, sign: -1 | 1) {
  const u = paintedFootDirection(a,sign);
  return 2.975*u*(.78+.22*u*u)*(.94+.06*Math.abs(u));
}

// u covers the first tenth of a second out of the pin. As the run takes
// over, step with the shoe furthest from its new footprint and land the
// other under the hips. Store the side in screen space through a turn.
function stepOut<T extends Body>(cam: CourtCamera, p: PlayerState, a: T, old: Hold, u: number,
  carry: number, sx: number, sy: number, fit: Fit, sole: (a: T, leg: Leg) => Sole, floor: WeakMap<Leg, number>) {
  const origin = cam.project(old.x,old.y);
  const running = p.actionId === A.Run || p.actionId === A.Jog || p.actionId === A.Walk;
  let step = running ? old.step : undefined;
  if (running && !step && u > .2 && u < .46) {
    let distance = 5.8;
    for (const sign of [-1,1] as const) {
      const leg = sign < 0 ? a.left : a.right;
      const plant = old.feet[sign*a.dir<0 ? 0 : 1];
      const shoe = sole(a,leg), other = sign < 0 ? a.right : a.left, foot = sole(a,other);
      const dx = (origin.x+plant.x-a.x)*a.dir/sx-tread(a,sign)-leg[2];
      const dy = (origin.y+plant.y-a.y)/sy-shoe.floor;
      const travel = Math.hypot(dx,dy)+old.weight*Math.max(0,foot.lift-1.5);
      if (travel <= distance || shoe.lift > 3) continue;
      distance = travel;
      const seat = foot.lift > 2.2 ? {
        x:a.x-origin.x+(other[2]+tread(a,sign<0 ? 1 : -1))*a.dir*sx,
        y:a.y-origin.y+foot.floor*sy
      } : old.feet[sign*a.dir<0 ? 1 : 0];
      step = { ...seat, side:sign*a.dir };
    }
  }
  // A glancing pin can end with the running leg already swinging through.
  // Keep the low foot under the hips until that stride or takeoff takes over.
  const hold = 1-ease((u-.54)/.46);
  const light = running && !step ? 1-ease((old.weight-.3)/.4) : 0;
  const release = carry+(hold-carry)*light;
  for (const sign of [-1,1] as const) {
    const leg = sign < 0 ? a.left : a.right;
    const foot = sole(a,leg);
    const swing = step?.side === sign*a.dir;
    const support = swing ? undefined : step;
    const plant = support ?? old.feet[sign*a.dir<0 ? 0 : 1];
    const keep = support ? hold : release*(1-ease((foot.lift-.65)/2.4));
    const y = (origin.y+plant.y-a.y)/sy;
    floor.set(leg,(floor.get(leg) ?? 0)+clamp(y-foot.floor,-8,8)*keep);
    let x = (origin.x+plant.x-a.x)*a.dir/sx-tread(a,sign);
    const hx = sign*5.4*a.twist, hy = a.hip+1;
    let rise = 0;
    if (support) {
      // A fully extended lunge lands later and rolls off earlier.
      const reach = Math.max(ease((Math.abs(leg[2])-21)/9), ease((Math.abs(x-leg[2])-6)/4));
      const weight = ease((u-.09-.19*reach)/.24)*(1-ease((u-.54)/(.46-.25*reach)));
      rise = weight*(leg[3]+5);
      leg[4] *= 1-weight;
      const limit = Math.sqrt(Math.max(0,41.5**2-(leg[3]-rise-hy)**2));
      x = clamp(x,hx-limit,hx+limit);
    } else if (swing || (running && u < .2 && p.actionId === A.Run)) {
      const lift = swing ? 4.15*Math.sin(Math.PI*clamp((u-.13)/.81,0,1))
        : 2.5*ease((Math.max(Math.abs(x-leg[2]),Math.abs(y-foot.floor))-8)/5);
      rise = Math.max(0,lift-foot.lift);
    }
    const move = clamp(x-leg[2],-8,8)*keep;
    leg[2] += move;
    leg[3] -= rise;
    leg[0] += .5*move;
    leg[1] -= .55*rise;
    fit(leg,hx,hy,leg[2],leg[3],22);
  }
  return step;
}

type Mark = {
  x: number; y: number; hx: number; hy: number; age: number; weight: number; size: number;
  handler: number; time: number; x0: number; y0: number; side: number; possession?: number;
};
type Exit = { mark: Mark; serial: number; feet: Plant[] };

// A reach can interrupt a backdown before the normal two-step recovery.
// Free the arms at once. Step off the back foot, then release the toe
// beside the opponent. Stay out of all other swipes and possession changes.
function pushOff<T extends Body>(cam: CourtCamera, p: PlayerState, s: MatchState, a: T, last: T,
  fit: Fit, sole: (a: T, leg: Leg) => Sole, floor: WeakMap<Leg, number>) {
  const prev = last[breakStep];
  const c = prev?.mark ?? last[brace];
  if (!c || c === true || c.weight < .28 || c.handler !== s.owner || s.possessionId !== c.possession ||
      s.players[s.owner]?.actionId !== A.PostBackDown || !p.reach || p.air || p.z > .04 ||
      s.phase !== PlayPhase.Carry || s.stop || s.blocked || s.ultimate || s.oop || p.stun || p.down ||
      (prev && prev.serial !== p.actionSerial)) return;
  const t = s.live-c.time;
  if (t < 0 || t > .14 || (!prev && t > .055)) return;
  const origin = cam.project(c.x0,c.y0);
  const feet = prev?.feet ?? [];
  const v = cam.lens.matrixWorld.elements;
  const pivot = Math.abs(v[0]*c.x + v[2]*c.y) > .37;
  for (const sign of [-1,1] as const) {
    const side = sign*a.dir, slot = side < 0 ? 0 : 1;
    if (!prev) {
      const before = side*last.dir < 0 ? -1 : 1;
      const leg = before < 0 ? last.left : last.right, foot = sole(last,leg);
      const center = pivot ? foot.x-tread(last,before)*(.375/2.975) : leg[2]+tread(last,before);
      feet[slot] = {
        x:last.x-origin.x+center*last.scale*last.dir*(1+.6*last.squish),
        y:last.y-origin.y+foot.floor*last.scale*(1-last.squish)
      };
    }
    const progress = clamp((t-(side === c.side ? .009 : .064))/.071,0,1);
    if (progress >= 1) continue;
    const leg = sign < 0 ? a.left : a.right, foot = sole(a,leg);
    const dx = (origin.x+feet[slot].x-a.x)*a.dir/(a.scale*(1+.6*a.squish))-tread(a,sign)-leg[2];
    const dy = (origin.y+feet[slot].y-a.y)/(a.scale*(1-a.squish))-foot.floor;
    const hold = 1-ease(progress);
    const lift = Math.max(0,3.1*Math.sin(Math.PI*progress)*ease(Math.hypot(dx,dy)/6)-foot.lift);
    const step = hold*clamp(dx,-18,18), stagger = hold*clamp(dy,-13,13);
    leg[2] += step;
    leg[0] += .5*step;
    leg[3] -= lift;
    leg[1] += .56*stagger - lift*.65;
    floor.set(leg,(floor.get(leg) ?? 0)+stagger);
    fit(leg,sign*5.4*a.twist,a.hip+1,leg[2],leg[3]+stagger,22);
  }
  a[breakStep] = prev ?? { mark:c, serial:p.actionSerial, feet };
}

// On the return of a power dribble the handler leans away from the post.
// Follow with the pelvis over the planted shoes, then let the hip check
// drive it back. Keep both postHands arcs, including the dipping near hand.
function follow(cam: CourtCamera, a: Body, post: Mark, fit: Fit) {
  const v = cam.lens.matrixWorld.elements;
  const toward = -(v[0]*post.x + v[2]*post.y);
  const profile = ease((Math.abs(toward)-.79)/.17);
  if (!profile) return;
  const other = cam.project(post.hx,post.hy);
  const gap = Math.abs(other.x-a.x)/(other.scale*post.size);
  const room = ease((gap-18.5)/3.6);
  const t = post.age;
  const returnToBack = 1-ease((t-.16)/.11)+ease((t-.48)/.12);
  const w = profile*room*post.weight*returnToBack;
  if (!w) return;
  const shift = Math.sign(toward)*a.dir*w*(4.15+1.05*ease(t/.09)*(1-ease((t-.16)/.11)));
  a.x += shift*a.dir*a.scale*(1+.6*a.squish);
  for (const sign of [-1,1]) {
    const leg = sign < 0 ? a.left : a.right;
    leg[2] -= shift;
    leg[0] -= .54*shift;
    fit(leg,sign*5.4*a.twist,a.hip+1,leg[2],leg[3],22);
  }
}

export function postBalance<T extends Body>(cam: CourtCamera, p: PlayerState, s: MatchState,
  a: T, last: T | undefined, post: Mark | undefined,
  joint: Socket<T>, fit: Fit, sole: (a: T, leg: Leg) => Sole, floor: WeakMap<Leg, number>) {
  if (post) {
    a[brace] = post;
    follow(cam,a,post,fit);
    return;
  }
  if (last && p.actionId === A.Swipe) return pushOff(cam,p,s,a,last,fit,sole,floor);
  let old = last?.[anchor];
  const seal = p.actionId === A.BoxOut;
  if (!old && !seal && p.actionId !== A.BoxPinned) return;
  if (s.ultimate || s.oop || s.blocked || s.stop || s.owner === p.index ||
      p.down || p.stun || (s.phase !== PlayPhase.Shot && s.phase !== PlayPhase.Loose)) return;
  if (old && (s.live < old.time || s.live-old.time > .09)) old = undefined;
  const q = s.players[p.actionPartner];
  const sx = a.scale*(1+.6*a.squish), sy = a.scale*(1-a.squish);
  if ((!seal && p.actionId !== A.BoxPinned) || !q || q.team === p.team || q.actionPartner !== p.index ||
      q.actionId !== (seal ? A.BoxPinned : A.BoxOut) || s.phase !== PlayPhase.Shot || s.owner === q.index ||
      p.air || q.air || q.down || q.stun || p.z > .04 || q.z > .04) {
    // Follow the existing get-up for just the first six ticks, while the
    // ball is above the reach of either player. Free the wrists immediately.
    if (!old || !old.weight) return;
    const exit = old.exit ?? old.time;
    const carry = (1-ease((s.live-exit)/.1))*ease((s.ballZ-p.z-2.25)/.5);
    if (carry) {
      a.x += old.shift*sx*carry;
      const step = !p.air && p.z <= .04
        ? stepOut(cam,p,a,old,(s.live-exit)/.1,carry,sx,sy,fit,sole,floor) : undefined;
      a[anchor] = { ...old, step, exit, time:s.live };
    }
    return;
  }
  const gap = Math.hypot(q.x-p.x,q.y-p.y);
  if (gap < .2 || gap > 1.18) return;
  if (old && (old.exit !== undefined || p.actionSerial !== old.serial || q.index !== old.partner)) old = undefined;
  const dt = old ? s.live-old.time : 1/60;
  const start = old?.start ?? s.live-dt, t = s.live-start;
  const prev = old?.weight ?? 0;
  const w = prev+clamp(ease((1.12-gap)/.29)-prev,-dt*8,dt*9);
  const from = cam.project(p.x,p.y), to = cam.project(q.x,q.y);
  const dx = (to.x-from.x)/sx;
  // Keep the same checking arm as the pair turn through the camera axis.
  const edge = old?.side ?? (Math.sign(dx) || p.actionSide || 1);
  const side = edge*a.dir, axis = clamp(dx/23,-1,1)*a.dir;
  const load = ease(t/.125)*(1-.46*ease((t-.14)/.16));
  const rise = ease((t-.19)/.145);
  const size = to.scale*actorScale(q);
  const space = Math.max(0,Math.abs(to.x-from.x)-10.5*(size+sx));
  const amount = Math.sign(dx)*Math.min(5.3,space*(seal ? .53 : .47)/sx)*w;
  const shift = old ? old.shift+clamp(amount-old.shift,-dt*74,dt*74) : amount;
  const h: Hold = { time:s.live, start, serial:p.actionSerial, partner:q.index, side:edge,
    x:p.x, y:p.y, shift, weight:w, feet:[] };
  a[anchor] = h;
  if (!w) return;
  a[brace] = true;
  // The inside player sits first. The pursuing player bends into that hip
  // and keeps the high shoulder free to go after the ball.
  a.x += shift*sx;
  a.hip += w*((seal ? -34+4.1*load : -36+2.7*load)-a.hip);
  a.lean += w*(axis*(seal ? .105+.05*load-.095*rise : .22+.095*load-.06*rise)-a.lean);
  a.tilt += w*(-.56*a.lean+side*(seal ? -.065 : .05)-a.tilt);
  a.twist += w*((a.view==='side' ? .8 : .96)-.075*load+.055*rise-a.twist);
  const before = old && cam.project(old.x,old.y);
  for (const sign of [-1,1] as const) {
    const leg = sign < 0 ? a.left : a.right;
    const prior = old?.feet[sign*a.dir<0 ? 0 : 1];
    const foot = sole(a,leg);
    // Shift weight over the existing stance. A step initiated by footwork
    // still rolls off and lands on its own schedule.
    const swing = ease(foot.lift/3.1);
    const support = 1-swing;
    const shoe = tread(a,sign);
    const center = leg[2]+shoe;
    const base = before && prior ? (before.x+prior.x-a.x)*a.dir/sx : center-shift*a.dir;
    const hx = sign*5.4*a.twist, hy = a.hip+1;
    // A chasing foot may still be crossing. Preserve the incoming stride
    // and allow the trailing leg to extend only within its reach.
    const reach = Math.sqrt(Math.max(0,41**2-(leg[3]-hy)**2));
    const offset = support*(clamp(base-shoe,hx-reach,hx+reach)-leg[2]);
    leg[2] += offset;
    if (before && prior) {
      const y = clamp((before.y+prior.y-a.y)/sy,-5,5);
      floor.set(leg,(floor.get(leg) ?? 0)+(y-foot.floor)*support);
    }
    leg[0] += .52*offset;
    leg[1] += w*(seal ? 1.45 : .9)*load;
    fit(leg,hx,hy,leg[2],leg[3],22);
    const planted = sole(a,leg);
    h.feet[sign*a.dir<0 ? 0 : 1] = {
      x:a.x-from.x+(leg[2]+shoe)*sx*a.dir, y:a.y-from.y+planted.floor*sy
    };
  }
  const chest = clamp((to.y-a.y-size*(seal ? 45 : 43))/sy,a.hip-20,a.hip-7);
  const guard = side*clamp(Math.abs(dx)-Math.abs(shift)*2-9,8.5,19);
  fold(a,side,guard,chest+(seal ? 3 : -1.5)+2*load,w,joint,fit);
  fold(a,-side,-side*(seal ? 24+3*rise : 15+4*rise),
    a.hip-(seal ? 10+7*rise : 19+6*rise),w,joint,fit);
}
