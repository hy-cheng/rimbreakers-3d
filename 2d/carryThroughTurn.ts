import type { CourtCamera, ProjectedPoint } from '../court';
import type { Pose } from '../cartoonRig';
import type { Arm, Balance, Joint } from './body';
import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import { ballPoint, bindGrip } from './ball';
import { hasDribbleSocket, shieldDribble } from './dribbleSocket';
import { clamp } from './ink';

type Carry = {
  id: string; slot: number; mode: string; at: number;
  x: number; y: number; rawX: number; rawY: number;
  dx: number; dy: number; moving: boolean;
  hand: number; action: Pose['action']; drawing?: Pose;
};
const tracks = new WeakMap<CourtCamera, Carry>();

type Pass = {
  receiver: number; actor: string; serial: number; sender: number;
  at: number; mode: string; x: number; y: number; dx: number; dy: number;
};
const passes = new WeakMap<CourtCamera, Pass>();
type Carom = {
  x:number; y:number; mode:string; at:number;
  reaching:{slot:number; id:string; serial:number}[];
};
const boards = new WeakMap<CourtCamera, Carom>();

// The final VFX arc can be different from the ball exported by the sim.
// Observe only a named, already catching teammate. Never redirect a pass
// in flight or a loose ball toward a prospective owner.
export function rememberCarryFlight(cam: CourtCamera, s: MatchState, b: ProjectedPoint) {
  // Do not predict the board winner. Remember the loose ball as seen
  // by everyone already reaching for the same carom. A pull-in is legal
  // only after the engine confirms possession in that very jump.
  if (s.phase === PlayPhase.Loose && s.rimHit && !s.ultimate && !s.oop && !s.blocked && !s.stop) {
    const reaching: Carom['reaching'] = [];
    for (const p of s.players) {
      if (p.actionId === EWebAction.ReboundGrab && p.air && p.z > 0 &&
          Math.hypot(p.x - s.ballX,p.y - s.ballY) < 1.3) {
        reaching.push({slot:p.index,id:p.id,serial:p.actionSerial});
      }
    }
    boards.set(cam,{x:b.x,y:b.y,mode:cam.getCameraMode(),at:s.live,reaching});
  } else boards.delete(cam);
  if ((s.phase !== PlayPhase.Pass && s.phase !== PlayPhase.Inbound) || s.ultimate || s.oop || s.stop || s.blocked) {
    passes.delete(cam);
    return;
  }
  const p = s.players.find(v => v.actionId === EWebAction.CatchBall && v.team === s.team && v.actionPartner === s.owner);
  if (!p) return;
  const old = passes.get(cam), mode = cam.getCameraMode();
  const same = old && old.receiver === p.index && old.actor === p.id && old.serial === p.actionSerial &&
    old.sender === s.owner && old.mode === mode && s.live >= old.at && s.live - old.at < .06;
  if (same && old.at === s.live) return;
  const dt = same ? (s.live-old.at)*60 : 0;
  passes.set(cam,{receiver:p.index, actor:p.id, serial:p.actionSerial, sender:s.owner, at:s.live,
    mode, x:b.x, y:b.y, dx:same ? (b.x-old.x)/dt : 0, dy:same ? (b.y-old.y)/dt : 0});
}

function incoming(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose) {
  if (p.actionId !== EWebAction.CatchBall || a.action !== 'catch' || p.air || p.lay || p.stun || p.down ||
      s.ultimate || s.stop || s.blocked || s.oop || p.team !== s.team || !a.illustrated) return;
  const f = passes.get(cam);
  if (f && f.mode === cam.getCameraMode() && f.receiver === p.index && f.actor === p.id &&
      f.serial === p.actionSerial && (p.actionPartner === f.sender || (p.index === s.owner && p.actionPartner === -1)) && s.live >= f.at && s.live-f.at < .06) return f;
}

// Start opening the hands while the ball is still travelling. Use the
// observed approach, including bounce passes and receivers in motion.
function offer(a: Pose, f: Pass, s: MatchState, joint: Joint, balance: Balance) {
  const remaining = Math.max(0, (s.playDuration ?? 1) - (s.playElapsed ?? 0));
  if (remaining > .145) return;
  const lead = Math.min(3, (remaining + s.live-f.at)*60);
  const x = (f.x + f.dx*lead - a.x)*a.dir/(a.scale*(1+.6*a.squish));
  const y = (f.y + f.dy*lead - a.y)/(a.scale*(1-a.squish));
  const t = Math.min(1-remaining/.145, clamp((70-Math.abs(x))/45));
  if (t<=0) return;
  const weight = t*t*(3-2*t);
  const bx = clamp(x,-22,22), by = clamp(y,-66,-38);
  const reach = (side: -1 | 1, arm: Arm): Arm => {
    const [sx,sy] = joint(a,side*8.6,-22);
    const dx = bx + side*8.5 - sx, dy = by + Math.min(3.6, -.3*(by+51)) - sy;
    const span = Math.hypot(dx,dy);
    const u = Math.min(1, 34/Math.max(1,span));
    const wx = arm[2] + weight*(sx+dx*u-arm[2]), wy = arm[3] + weight*(sy+dy*u-arm[3]);
    const ex = arm[0] + weight*(sx+dx*u*.5+side*5-arm[0]);
    const ey = arm[1] + weight*(sy+dy*u*.5+5+11*clamp(1-span/32)-arm[1]);
    const result: Arm = [ex,ey,wx,wy,'open',arm[5]];
    balance(result,sx,sy,wx,wy,18);
    return result;
  };
  return { ...a, front:reach(-1,a.front), rear:reach(1,a.rear), density:0 };
}

function reachingBoard(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose) {
  if (!a.illustrated || p.hold || p.stun || p.down || p.lay || s.ultimate || s.oop || s.stop || s.blocked) return;
  const b = boards.get(cam);
  if (!b || b.mode !== cam.getCameraMode() || s.live < b.at || s.live-b.at >= .06) return;
  // Players sprinting into the paint have farther to lift the off arm.
  // Commit only when their near-future route actually crosses the carom.
  const stride = a.action === 'run' ? .05 : 0;
  if (s.phase === PlayPhase.Loose && s.rimHit &&
      (a.action === 'rebound' || a.action === 'run' || a.action === 'idle' || a.action === 'guard') &&
      s.ballZ >= 2 && s.ballZ <= 3.55 && Math.hypot(p.x+p.vx*stride-s.ballX,p.y+p.vy*stride-s.ballY)<1.45 &&
      (a.action === 'rebound' || Math.hypot(p.x+p.vx*stride-s.reboundX,p.y+p.vy*stride-s.reboundY)<.83)) return b;
  if (a.action === 'rebound' && p.actionId === EWebAction.ReboundGrab && p.air &&
      b.reaching.some(v => v.slot===p.index && v.id===p.id && v.serial===p.actionSerial)) return b;
}

function boardOffer(a: Pose, board: Carom, joint: Joint, balance: Balance) {
  const x = (board.x-a.x)*a.dir/(a.scale*(1+.6*a.squish));
  const y = (board.y-a.y)/(a.scale*(1-a.squish));
  if (Math.abs(x)>70 || y < -165 || y > -50) return;
  // Open on the low preparation step. Some rebounds are secured two
  // drawings after takeoff, too late to start with both wrists at the hips.
  const high = clamp((-y-83)/17);
  const aimX = x + high*(clamp(x,-21,21)-x);
  const aimY = Math.max(y,-87);
  // The hand nearest a wide miss meets the inside seam. The other
  // hand follows from the shoulder, without both elbows locking out.
  const pull = Math.sign(aimX) * clamp((Math.abs(aimX)-23)/17) * 12;
  const reach = (side: -1 | 1, target: Arm): Arm => {
    const [sx,sy] = joint(a,side*8.6,-22);
    const dx = aimX+side*7-pull-sx, dy = aimY+3-sy;
    const t = Math.min(1,31/Math.max(1,Math.hypot(dx,dy)));
    const wx = sx+dx*t, wy = sy+dy*t;
    const result: Arm = [sx+.5*dx*t+side*5,sy+.5*dy*t+6,wx,wy,'open',target[5]];
    balance(result,sx,sy,wx,wy,18);
    return result;
  };
  return {...a,front:reach(-1,a.front),rear:reach(1,a.rear),density:0};
}

// A pose can change its near/far arm or face a teammate before the feet
// change direction. Follow the actual ball in body lengths on screen.
// Never retime a bounce, a pass, or a shot to smooth a switch of artwork.
export function carryThroughTurn(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose,
    joint: Joint, balance: Balance): Pose | undefined {
  if (s.phase === PlayPhase.Loose && s.rimHit) {
    if (p.index === s.owner) tracks.delete(cam);
    const board = reachingBoard(cam,p,s,a);
    return board && boardOffer(a,board,joint,balance);
  }
  if (p.index !== s.owner) {
    const f = (s.phase === PlayPhase.Pass || s.phase === PlayPhase.Inbound) && incoming(cam,p,s,a);
    return f ? offer(a,f,s,joint,balance) : undefined;
  }
  if (!a.illustrated || s.phase !== PlayPhase.Carry || s.ultimate || s.stop || p.lay || p.stun || p.down ||
      (p.actionId === EWebAction.PumpFake && a.shotPocket) ||
      (a.postDepth && a.action !== 'dribble') || a.clip?.startsWith('TT_') ||
      (a.action !== 'catch' && a.action !== 'rebound' && a.action !== 'dribble' && a.action !== 'cross')) {
    tracks.delete(cam);
    return;
  }
  const mode = cam.getCameraMode();
  let previous = tracks.get(cam);
  const flight = incoming(cam,p,s,a);
  if (flight && flight.at < s.live && (!previous || previous.at < flight.at)) {
    const x = (flight.x-a.x)/a.scale, y = (flight.y-a.y)/a.scale;
    previous = {id:p.id,slot:p.index,mode,at:flight.at,x,y,rawX:x,rawY:y,hand:0,action:'catch',
      dx:flight.dx/a.scale,dy:flight.dy/a.scale,moving:false};
  }
  if (a.action === 'rebound' && p.pose === 'Rebound_Catch') {
    const board = reachingBoard(cam,p,s,a);
    if (board && s.live > board.at && (!previous || previous.at < board.at)) {
      const x = (board.x-a.x)/a.scale, y = (board.y-a.y)/a.scale;
      if (Math.abs(x)<51 && y < -45 && y > -103) {
        previous = {id:p.id,slot:p.index,mode,at:board.at,x,y,rawX:x,rawY:y,hand:0,action:'rebound',
          dx:0,dy:0,moving:false};
      }
    }
  }
  const old = previous;
  const dt = old ? s.live - old.at : 0;
  const same = old && old.id === p.id && old.slot === p.index && old.mode === mode && dt >= 0 && dt < .075;
  if (same && !dt) {
    // A corrected dribble pocket is a separate copy of the same pose.
    if (old.drawing && a.transfer && a.action === 'dribble' && old.action === a.action) {
      old.drawing.x = a.x;
      old.drawing.y = a.y;
      old.drawing.scale = a.scale;
    }
    if (old.drawing) bindGrip(cam, p, old.drawing, [old.drawing.ballX!, old.drawing.ballY!]);
    return old.drawing;
  }
  const b = ballPoint(cam, s);
  const x = (b.x-a.x)/a.scale, y = (b.y-a.y)/a.scale;
  const near = (arm: Arm) => Math.hypot(arm[2]*a.dir-x,arm[3]-y);
  const intended = (a.dribbleSide ?? (near(a.front) < near(a.rear) ? -1 : 1))*a.dir;
  const q: Carry = {id:p.id, slot:p.index, mode, at:s.live, rawX:x, rawY:y, x, y, dx:0, dy:0, moving:false,
    action:a.action,hand:intended};
  tracks.set(cam,q);
  if (!same) return;
  const frames = 60*dt;
  const gap = Math.hypot(x-old.rawX, y-old.rawY);
  // A turn can swap the near and far drawings while a live bounce
  // stays on the same screen side. Keep the hand through the push,
  // including the release, until the ball crosses the sternum.
  // A secured interception already turns the dribble pocket with the
  // chest. In profile the near wrist and the ball may sit on opposite
  // sides of screen centre. Retain the physical hand in that case.
  const secure = a.dribbleSide != null && p.pose === 'Pass_Intercept' && p.actionId === EWebAction.Idle;
  // The animation already blends the two wrists as the physical socket
  // crosses at floor level. Preserve that handoff even if the projected
  // ball never crosses the torso. Keep smoothing ball travel independently.
  const assigned = (p.actionId === EWebAction.Dribble || shieldDribble(p)) && hasDribbleSocket(p, s, a);
  const keep = !assigned && !secure && a.action === 'dribble' && old.action === 'dribble' && old.hand !== intended &&
    old.hand*old.x > 4 && old.hand*x > 4;
  if (secure || !keep && !old.moving && gap < (flight ? 6.5 : Math.max(9, 8.8*frames))) {
    q.dx = (x-old.x)/frames;
    q.dy = (y-old.y)/frames;
    return;
  }
  // Ease onto the new side over a handful of live frames. Deliberate
  // crossover paths and vertical motion pass through once reconnected.
  const dx = x-old.x, dy = y-old.y;
  const gapX = Math.abs(dx), gapY = Math.abs(dy);
  const follow = (delta:number, speed:number, prior:number) => {
    const mag = Math.abs(delta);
    if (mag < 1) return delta;
    const d = Math.sign(delta);
    const enter = Math.max(0, d*prior) + 3.4*frames;
    const exit = Math.sqrt(mag*7.5);
    return d*Math.min(mag, frames*Math.min(speed, enter, exit));
  };
  q.x = old.x+follow(dx, 8.8, old.dx);
  q.y = old.y+follow(dy, 8.4, old.dy);
  if (y > -23 && gapY < 14) q.y = y;
  q.dx = (q.x-old.x)/frames;
  q.dy = (q.y-old.y)/frames;
  if (!keep && Math.abs(q.x-x)+Math.abs(q.y-y) < .1) return;
  q.moving = true;
  const bx = q.x*a.dir/(1+.6*a.squish), by = q.y/(1-a.squish);
  const radius = 11*b.scale/a.scale;
  const caught = a.action === 'catch' || a.action === 'rebound';
  q.hand = assigned ? intended
    : keep || (a.action === 'dribble' && old.hand*q.x > 4 && old.y < -24) ? old.hand : Math.sign(q.x) || intended;
  const hand = (q.hand*a.dir < 0 ? -1 : 1);
  const cross = clamp(1-Math.abs(bx)/17);
  const switching = a.action === 'dribble' && q.hand !== intended;
  // Shape the receiving hand ahead of a low bounce crossing the body.
  // A fake drifting farther out should keep the guard hand open instead.
  const lead = switching && q.dx*intended>0 && by>-36
    ? clamp((17-Math.abs(q.x))/12) * clamp(Math.abs(q.dx)*1.5) : 0;
  const weight = switching ? 1 : clamp(Math.max(gapX,gapY)/14);
  const arm = (side: -1 | 1, target: Arm): Arm => {
    const [sx,sy] = joint(a, side*8.6, -22);
    const active = hand === side;
    if (assigned && !active) return target;
    const near = clamp((-by - 20)/15);
    const cup = caught ? 1 : cross*near;
    const closed = near*Math.min(1, Math.max(cup, active ? 1 : 0));
    // On the way down, let go of the ball instead of lengthening the
    // forearm to reach the floor. The other hand opens to receive it.
    const pull = a.action === 'rebound' ? Math.sign(bx)*clamp((Math.abs(bx)-23)/17)*12 : 0;
    const wx = bx+side*radius*(.88*cup-.28*(1-cup))-pull;
    const wy = by+radius*(.17*cup-.95*(1-cup));
    const keep = (1-closed)*weight;
    const looseX = active ? bx-side*3 : (sx+side*(7+6*(1-near)))*(1-lead)+side*4*lead;
    const looseY = active ? Math.min(a.hip+6, by-radius) : (sy+15)*(1-lead)+(a.hip+4)*lead;
    let px = target[2]*(1-closed-keep)+wx*closed+looseX*keep;
    let py = target[3]*(1-closed-keep)+wy*closed+looseY*keep;
    const reach = Math.min(1, 35.5/Math.max(.001, Math.hypot(px-sx,py-sy)));
    px = sx+(px-sx)*reach;
    py = sy+(py-sy)*reach;
    const ex = .5*(sx+px)+side*(2+4*cup);
    const ey = .5*(sy+py)+7+3*cup;
    const w = Math.max(closed,keep);
    const limb: Arm = [ex*w+target[0]*(1-w),ey*w+target[1]*(1-w),px,py,
      caught || !active ? 'open' : 'flick', target[5]];
    balance(limb,sx,sy,px,py,18);
    return limb;
  };
  const result: Pose = {...a, ballX:bx, ballY:by, front:arm(-1,a.front), rear:arm(1,a.rear),
    density:0, transfer:true, dribbleSide:hand};
  if (a.action === 'dribble' && a.view === 'back') {
    result.postDepth = Math.abs(bx)<17 && by < -24 ? 'behind' : undefined;
  }
  bindGrip(cam, p, result, [bx,by]);
  return q.drawing = result;
}
