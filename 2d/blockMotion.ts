import { smoothStep as ramp } from './easing';
import { EWebAction, PlayPhase, WebActionFlags, type MatchState, type PlayerState } from '../../sim/types';
import { actorScale, ballPoint } from './ball';
import { elbow } from './dunks/mechanics.mjs';
import type { CourtCamera } from '../court';
import type { Arm, Leg } from './body';
import type { JointPose } from './poseBlend';

// Load on two feet, extend one shoulder over the shot, then open the
// counter arm for balance. The simulation owns height and contact timing.
export function blockMotion(cam:CourtCamera, p:PlayerState, s:MatchState,
  dir:number, view:JointPose['view'], age:number) {
  // The paired swat clock restarts at contact. Keep landing on jump time.
  const swat = s.blocked && p.air>0 && p.actionFlags & WebActionFlags.ContactActive;
  // Poster contact starts a short paired clip while the original jump
  // continues in slow motion. Stay on the jump clock through the slam.
  const paired = s.phase === PlayPhase.Dunk && (p.actionFlags & WebActionFlags.Poster);
  const t = swat || paired ? Math.min(1,p.air/.5) : p.actionSpan > 0 ? p.actionPhase : Math.min(1,age/.54);
  const air = ramp(0,.24,p.z);
  const shooter = s.players[s.owner];
  const layup = (s.phase === PlayPhase.Carry || s.phase === PlayPhase.Shot) && shooter &&
    (shooter.actionId === EWebAction.Layup_L || shooter.actionId === EWebAction.Layup_R ||
      shooter.actionId === EWebAction.ScoopLayup || shooter.actionId === EWebAction.Putback);
  const rimChallenge = (s.phase === PlayPhase.Dunk || layup) && p.team !== s.team &&
    !s.stop && !s.blocked && !s.rimHit;
  // Use the painted socket, including the dunker's reach beyond the native
  // arc. The ball can cross the defender's midline before the runner does.
  const target = rimChallenge ? ballPoint(cam,s) : undefined;
  const root = target && cam.project(p.x,p.y,p.z);
  const scale = root ? root.scale*actorScale(p) : 1;
  const ballX = target && root ? dir*(target.x-root.x)/scale : 0;
  const ballY = target && root ? (target.y-root.y)/scale : 0;
  const reach = ramp(.03,.42,t) * (1-ramp(.65,.98,t));
  const push = Math.max(reach, !rimChallenge && p.actionFlags & WebActionFlags.ContactActive ? .94*(1-ramp(.68,.96,t)) : 0);
  // Reach the existing contact pose before the active window opens.
  // The swat itself and its paired contact clock remain authoritative.
  const lift = !rimChallenge && !s.blocked && !s.ultimate && (p.actionFlags & WebActionFlags.Airborne) &&
    !(p.actionFlags & (WebActionFlags.ContactActive | WebActionFlags.Poster | WebActionFlags.Signature)) &&
    p.actionId === EWebAction.Block && p.actionSpan === .5 && t > 0 && t < .42
    ? Math.max(push, .94*Math.min(1,5*t)) : push;
  const swipe = ramp(.43,.69,t)*(1-ramp(.69,.94,t));
  const axis = cam.lens.matrixWorld.elements;
  const across = dir*(axis[0]*(s.ballX-p.x)+axis[2]*(s.ballY-p.y));
  const side = rimChallenge || view==='side' ? 1 : (p.actionSide || 1)*(view==='front' ? -1 : 1);
  const aim = Math.tanh(rimChallenge ? ballX/42 : across*.9);
  const hip = -35 - 9*air - 2*push;
  const lean = .17*(1-air) + .14*aim*air - .065*(rimChallenge ? aim : side)*push;
  const twist = (view==='side' ? .73 : .97) - .1*push;
  // Counter the torso's roll at the neck. A profile can pitch farther
  // than a frontal drawing, where the same rotation reads as a head roll.
  const elevation = Math.atan2(hip-34-ballY,Math.max(15,Math.abs(ballX)));
  const pitch = (view==='side' ? .47 : .19)*Math.tanh(elevation*1.5);
  const tilt = rimChallenge ? -.35*lean - .08 - Math.max(-.14,pitch) : -.4*lean - .16*push;
  const cos = Math.cos(lean), sin = Math.sin(lean);
  function arm(sign:number):Arm {
    // Trade the reach smoothly across the chest, independently of which
    // leg led the jump. Blend angles so neither forearm shortens in transit.
    const dunk = rimChallenge && s.phase === PlayPhase.Dunk;
    const strike = rimChallenge && !dunk ? ramp(-19,9,sign*ballX) : Number(sign===side);
    const sx = 22*sin + 8.6*twist*sign*cos;
    const sy = hip - 22*cos + 8.6*twist*sign*sin;
    // Angles from overhead. Rotate the elbow outside the face while the
    // wrist rises. A short forward follow-through replaces a rigid lock.
    const line = rimChallenge
      ? sign*Math.min(dunk ? .67 : 1.4,Math.atan2(Math.max(2,sign*(ballX-sx)),Math.max(5,sy-ballY)))
      : .18*sign + .32*aim + .27*swipe*sign;
    const bend = target && strike
      ? Math.acos(Math.min(.996,Math.max(.76,(Math.hypot(ballX-sx,ballY-sy)-11*target.scale/scale)/34)))
      : .08;
    const upper = strike*(2.25*sign*(1-lift) + (line+bend*sign)*lift)
      + (1-strike)*sign*(dunk ? 2.63 : 2.11-.70*air+.40*swipe);
    const lower = strike*(.82*sign*(1-lift) + (line-bend*sign)*lift)
      + (1-strike)*sign*(dunk ? 1.23 : 1.36+.68*air+.45*swipe);
    const x = sx+17*Math.sin(upper), y = sy-17*Math.cos(upper);
    return [x,y,x+17*Math.sin(lower),y-17*Math.cos(lower),'open',lower];
  }
  function leg(sign:number):Leg {
    const trailing = sign!==side;
    const ax = sign*(18-9*air) - (trailing ? 10 : 2)*air;
    const ay = -5 - (trailing ? 11 : 4)*air;
    const x = sign*5.4*twist, y = hip+1;
    const dx = ax-x, dy = ay-y, span = Math.hypot(dx,dy);
    const bend = Math.sqrt(Math.max(0,22*22-span*span/4))/span;
    const k = bend*(view==='side' ? .87 : sign*.58);
    return [x+dx*.5+k*dy,y+dy*.5-k*dx,ax,ay,air*(trailing?.57:.19)];
  }
  return {hip,lean,twist,tilt,front:arm(-1),rear:arm(1),left:leg(-1),right:leg(1)};
}

// A make and a block both freeze the shot, sometimes between pose ticks.
// Seat just the striking palm against the projected ball during the swat.
export function seatBlock(cam:CourtCamera,p:PlayerState,s:MatchState,
  a:JointPose & {x:number;y:number;scale:number;squish:number}) {
  if (!s.blocked || p.actionId!==EWebAction.Block || p.actionAge>.16 ||
    !(p.actionFlags & WebActionFlags.ContactActive) || p.actionFlags & WebActionFlags.Poster) return false;
  const b=ballPoint(cam,s);
  const x=(b.x-a.x)*a.dir/(a.scale*(1+.6*a.squish));
  const y=(b.y-a.y)/(a.scale*(1-a.squish));
  const distance=(arm:Arm)=>Math.hypot(arm[2]-x,arm[3]-y);
  const sign=distance(a.rear)<distance(a.front)?1:-1;
  const hand=sign>0?a.rear:a.front;
  if (distance(hand)>36) return false;
  const sin=Math.sin(a.lean), cos=Math.cos(a.lean);
  const sx=22*sin+sign*8.6*a.twist*cos, sy=a.hip-22*cos+sign*8.6*a.twist*sin;
  const dx=x-sx,dy=y-sy,d=Math.hypot(dx,dy);
  const radius=11*b.scale/a.scale;
  if(d<radius+2 || d>36+radius) return false;
  const w=1-ramp(.07,.16,p.actionAge);
  const k=1-.92*radius/d;
  const [ex,ey,wx,wy]=elbow([sx,sy],sx+k*dx,sy+k*dy,sign);
  hand[0]+=w*(ex-hand[0]); hand[1]+=w*(ey-hand[1]);
  hand[2]+=w*(wx-hand[2]); hand[3]+=w*(wy-hand[3]);
  const angle=Math.atan2(dx,-dy);
  hand[5]+=w*Math.atan2(Math.sin(angle-hand[5]),Math.cos(angle-hand[5]));
  return true;
}

// Absorb the plant on the next two drawings. Move the shoulder sockets
// with the hips without interrupting the guard's lateral footwork.
export function recoverBlock(a:JointPose, elapsed:number, speed:number) {
  if (elapsed<0 || elapsed>=.25) return;
  const load = (1-ramp(.05,.25,elapsed))*(1-.65*ramp(1,4,speed));
  const drop = Math.max(0,-33-a.hip)*load;
  a.hip += drop;
  a.lean += .09*load;
  a.tilt -= .05*load;
  for (const arm of [a.front,a.rear]) {
    arm[1] += drop;
    arm[3] += drop;
  }
  for (const leg of [a.left,a.right]) leg[1] += .5*drop;
}
