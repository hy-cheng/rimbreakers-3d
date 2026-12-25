import { ease } from './easing';
import { squarePickupFoot } from './illustratedFootwear';
import type { Motion, Pose } from '../cartoonRig';
import type { CourtCamera } from '../court';
import { EWebAction as Action, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { Arm, Balance, Joint } from './body';
import { ballPoint, bindGrip } from './ball';
import { clamp } from './ink';

interface Pickup {
  lowBounce?: {dir:number};
  catchArms?: {dir:number; front:Arm; rear:Arm};
  id: string; mode: string; time: number; serial: number; caught: number;
  x: number; y: number; start?: number; finish?: Pose; step?: { time:number; dir:number; leg:Pose['right'] };
}
const history = new WeakMap<CourtCamera, Pickup>();
// Keep the catch compact if the receiver takes a single bounce before a layup.
// The incoming socket is stored in screen space relative to the player so a
// change of drawing direction cannot swap the ball to the opposite hip.
export function runningPickup(cam: CourtCamera, p: PlayerState, s: MatchState, m: Motion, joint: Joint, balance: Balance) {
  if (p.index !== s.owner || !m.pose) return;
  const a = m.pose, mode = cam.getCameraMode();
  const last = history.get(cam);
  const valid = last && last.id === p.id && last.mode === mode && s.live >= last.time && s.live-last.time < .09;
  const lay = p.actionId === Action.Layup_L || p.actionId === Action.Layup_R;
  const flight = lay && s.phase === PlayPhase.Shot && a.action === 'release';
  const follow = p.actionId === Action.Block && s.phase === PlayPhase.Shot &&
    a.action === 'release' && p.actionAge < .11;
  if ((!flight && !follow && s.phase !== PlayPhase.Carry) || s.stop || s.ultimate || s.blocked || s.oop || p.stun || p.down) {
    if (last) history.delete(cam);
    return;
  }
  // A missed layup can switch straight to a block on the next tick.
  // Carry the last reach relative to each shoulder through the new drawing.
  if (valid && last.finish && follow) {
    const from = last.finish, weight = 1-ease(p.actionAge/.11);
    // The profile shooting arm becomes the far arm as the back turns into view.
    const turn = mode === 'sideline' && from.view === 'side' && a.view === 'back' &&
      from.dir === a.dir && from.front[2] > from.rear[2];
    const q: Pose = {...a, front:[...a.front], rear:[...a.rear], density:0};
    for (const sign of [-1,1]) {
      const oldSign = from.dir*a.dir*sign*(turn ? -1 : 1);
      const prev = oldSign < 0 ? from.front : from.rear;
      const arm = sign < 0 ? q.front : q.rear;
      const [x,y] = joint(q,sign*8.6,-22), [ox,oy] = joint(from,oldSign*8.6,-22);
      for (const i of [0,2] as const) {
        const shift = turn ? (ox-x)*(i === 2 ? .72 : .40) : 0;
        arm[i] += weight*(x+shift+(prev[i]-ox)*from.dir*a.dir-arm[i]);
        const j = i === 0 ? 1 : 3;
        arm[j] += weight*(y+prev[j]-oy-arm[j]);
      }
      balance(arm,x,y,arm[2],arm[3],18);
    }
    if (turn) {
      const hold = 1-ease(p.actionAge/.075);

      q.left = [...a.left];
      q.left[0] += (from.left[0]-q.left[0])*.55*hold;
      q.left[2] += (from.left[2]-q.left[2])*hold;
      q.left[3] += (from.left[3]-q.left[3])*.85*hold;
    }
    last.time=s.live;
    m.pose=q;
    m.wristMoved=true;
    return;
  }
  if (p.actionId === Action.CatchBall && a.action === 'catch') {
    const b = ballPoint(cam,s);
    history.set(cam,{id:p.id,mode,time:s.live,serial:p.actionSerial,caught:s.live,
      catchArms:a.view === 'back' && Math.hypot(p.vx,p.vy) > 3.5 && p.actionPhase > .85
        ? {dir:a.dir,front:[...a.front],rear:[...a.rear]} : undefined,
      x:(b.x-a.x)/a.scale,y:(b.y-a.y)/a.scale});
    return;
  }
  if (!valid) return;
  const bounce = p.actionId === Action.Dribble && a.action === 'dribble' && s.live-last.caught < .09;
  if (!bounce && !flight && !(lay && a.action === 'gather' && p.actionPhase < .43)) {
    history.delete(cam);
    return;
  }
  if (last.start !== undefined && last.serial !== p.actionSerial) { history.delete(cam); return; }
  last.time = s.live;
  const b = ballPoint(cam,s);
  const q: Pose = {...a, front:[...a.front], rear:[...a.rear], density:0};
  const sx = a.scale*a.dir*(1+.6*a.squish), sy = a.scale*(1-a.squish);
  const rawX = (b.x-a.x)/sx, rawY = (b.y-a.y)/sy;
  if (bounce) {
    if (mode === '2k' && a.view === 'back' && a.right[3] < a.left[3]-5)
      last.step = {time:s.live, dir:a.dir, leg:[...a.right]};
    else last.step = undefined;
    const arms = last.catchArms;
    last.catchArms = undefined;
    const oldX = last.x, oldY = last.y;
    last.x = (b.x-a.x)/a.scale;
    last.y = (b.y-a.y)/a.scale;
    // Ease the last catch grip into a low bounce without moving the layup socket.
    // Sparse playback may sample just one bounce between catch and gather.
    const sparse = s.live-last.caught >= .04;
    const firstBounce = s.ballZ > .52 && ((p.actionSerial-last.serial)&65535) === 1;
    if (arms && a.view === 'back' && arms.dir === a.dir && (!sparse || firstBounce) &&
        p.actionPhase > .8 && s.ballZ < .65 && oldX*a.dir > 12 &&
        ((mode === '2k' && a.ballX !== undefined && a.ballX < -12) ||
         (mode === 'sideline' && rawX > 12 && rawY-oldY > 8))) {
      const x = mode === '2k' ? (oldX*a.scale/sx+(sparse ? 0 : rawX))*.5 : Math.min(16,rawX);
      const y = (oldY*a.scale/sy+rawY)*.5;
      for (const key of ['front','rear'] as const) {
        const arm = q[key];
        for (const i of [0,1,2,3] as const) arm[i] = (arms[key][i]+arm[i])*.5;
        const [hx,hy] = joint(a,key === 'front' ? -8.6 : 8.6,-22);
        const guide = key === 'front';
        if (!guide && mode === '2k') arm[0] += 8;
        arm[2] = x + (guide ? -8 : mode === '2k' ? 1 : 4);
        arm[3] = y - (guide ? 2 : mode === '2k' ? 8.2 : 7.5);
        balance(arm,hx,hy,arm[2],arm[3],18);
      }
      if (sparse) {
        last.lowBounce = {dir:a.dir};
        last.x = x*sx/a.scale;
        last.y = y*sy/a.scale;
      }
      q.ballX=x; q.ballY=y;
      bindGrip(cam,p,q,[x,y]);
      q.postDepth = 'behind';
      return q;
    }
    // The guide hand lets go over several frames, even on a one-tick dribble.
    if (mode !== 'sideline' || rawX < 12 || a.front[2] > -4) return;
    const u = 1-ease((s.live-last.caught)/.09);
    const arm = q.front;
    const [x,y] = joint(a,-8.6,-22);
    const target = [x-3,y+13,Math.min(8,rawX-9),Math.min(y+16,rawY-3)];
    for (const i of [0,1,2,3] as const) arm[i]+=u*(target[i]-arm[i]);
    balance(arm,x,y,arm[2],arm[3],16);
  } else {
    if (last.start === undefined) {
      const throughBounce = last.lowBounce && ((p.actionSerial-last.serial)&65535) === 2;
      if (flight || p.lay > .018 || s.live-last.caught > (throughBounce ? .15 : .11)) { history.delete(cam); return; }
      last.start = s.live;
      last.serial = p.actionSerial;
    }
    const age = s.live-last.start, lift = ease((age+.016)/.22);
    // Preserve the airborne leg in screen space as the rim-facing basis reverses.
    const step = last.step;
    if (step && !last.lowBounce && !flight && s.live - step.time < .08 && a.view === 'back' && a.dir !== step.dir &&
        p.actionId === Action.Layup_L && a.right[3] < a.left[3]-5) {
      const w = 1 - clamp((s.live - step.time)/.08);
      q.right = [...a.right];
      for (const i of [0,1,2,3,4] as const) {
        const from = i === 1 || i === 3 ? step.leg[i] : -step.leg[i];
        q.right[i] += (from-q.right[i])*(i === 1 || i === 2 ? w*w : w);
      }
    }
    // Keep the shooting elbow under the rising wrist as the player turns away.
    // A skipped dribble still provides a facing reference, never a leg pose.
    const incoming = step?.dir ?? last.lowBounce?.dir ?? last.catchArms?.dir;
    const reverse = mode === '2k' && incoming !== undefined && a.view === 'back' && a.dir !== incoming && p.actionId === Action.Layup_L;
    if (reverse && !flight) q.postDepth = 'behind';
    if (mode === 'sideline' && a.view === 'side' && p.actionId === Action.Layup_L && !flight)
      q.nearPickup = true;
    const release = flight ? 1 : ease((p.actionPhase-.16)/.26);
    const side = a.ballHand === 'left' ? -1 : 1;
    const lead = a.view === 'front' ? -side : side;
    const pocket = a.view === 'side' ? 15 : 14*lead;
    const x = clamp(last.x*a.scale/sx,-16,16)*(1-lift)+pocket*lift;
    const y = last.y*a.scale/sy*(1-lift)+(a.hip-17)*lift;
    const grip: [number,number] = [x+(rawX-x)*release,y+(rawY-y)*release];
    for (const sign of [-1,1]) {
      const arm: Arm = sign < 0 ? q.front : q.rear;
      const [hx,hy] = joint(a,sign*8.6,-22);
      const wx = x+sign*6.8, wy = Math.min(hy+22,y+4.5);
      const elbowX = hx+sign*4 + (wx-hx)*.25;
      const target = [elbowX,hy+13,wx,wy];
      for (const i of [0,1,2,3] as const) arm[i]=target[i]+release*(arm[i]-target[i]);
      if (sign === lead && release < 1) {
        // Roll the shooting palm around the ball as it rises.
        const dx = arm[2]-grip[0], dy = arm[3]-grip[1];
        const radius = Math.hypot(dx,dy);
        const reach = Math.max(0,7.4-radius)*Math.min(1,(1-release)*8);
        arm[2] += reach*dx/Math.max(.01,radius);
        arm[3] += reach*dy/Math.max(.01,radius);
      } else if (sign !== lead) {
        // Fold the protecting forearm to the ribs as the shooting hand rises.
        const tuck = ease((p.actionPhase-.08)/.14) * (1-ease((p.actionPhase-.66)/.21));
        const guard = [hx+sign*7,hy+12,hx+sign*9,hy-1];
        for (const i of [0,1,2,3] as const) arm[i] += tuck*(guard[i]-arm[i]);
      }
      if (q.nearPickup && sign > 0 && age < .06 && arm[3] < y) {
        const dx = arm[2]-x, dy = arm[3]-y;
        const k = Math.min(1,8.3/Math.max(.01,Math.hypot(dx,dy)));
        arm[2] = x+dx*k*k*k;
        arm[3] = k < 1 ? y-Math.sqrt(8.3*8.3-(arm[2]-x)**2) : arm[3];
      }
      if (reverse && sign < 0) {
        const bend = ease((age-.015)/.09)*(1-release);
        arm[0] += 6*bend;
        arm[1] += 2*bend;
      }
      balance(arm,hx,hy,arm[2],arm[3],15+2*release);
    }
    if (!flight) {
      q.grip = grip;
      q.ballX = grip[0]; q.ballY = grip[1];
      bindGrip(cam,p,q,grip);
    }
  }
  if (flight && mode === 'sideline' && p.actionId === Action.Layup_L && a.view === 'side')
    squarePickupFoot(q,ease((p.actionPhase-.64)/.14));
  if (flight) last.finish=q;
  m.pose=q;
  m.wristMoved=true;
}
