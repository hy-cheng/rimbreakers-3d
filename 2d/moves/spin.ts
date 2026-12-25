import { ease } from '../easing';
import { bindGrip, ballPoint } from '../ball';
import { EWebAction as Action, PlayPhase, type PlayerState, type MatchState } from '../../../sim/types';
import type { CourtCamera } from '../../court';
import type { Pose } from '../../cartoonRig';
import type { Arm, Leg } from '../body';
import { quarterView, torsoQuarter } from '../illustratedVal';

function direction(p: PlayerState) {
  return p.actionId === Action.Spin_CW ? 1 : p.actionId === Action.Spin_CCW ? -1 : 0;
}

function active(p: PlayerState, s: MatchState) {
  return direction(p) && p.index === s.owner && s.phase === PlayPhase.Carry &&
    !p.lay && !p.hold && !p.down && !p.stun && !s.ultimate && !s.oop;
}

// Guard OB_Spin_L/R. Centimetres relative to root, sampled at 30 Hz.
// Release 6, floor 10, opposite palm 15. The bridge can report a stationary
// carry ball during the move, so follow the authored socket through the turn.
const clockwise = [[37,52,82],[37,50,84],[43,43,81],[51,35,78],[57,32,76],
  [63,30,76],[66,27,76],[57,30,62],[47,33,47],[38,36,30],
  [30,39,12],[29,39,20],[29,39,27],[31,39,33],[32,39,38],
  [34,39,43],[47,27,51],[54,12,57],[55,-9,62],[45,-32,67],
  [28,-47,71],[7,-54,72],[-17,-53,73],[-36,-43,72],[-49,-28,69],
  [-56,-7,64],[-56,15,60],[-50,37,60],[-39,52,68],[-35,53,82],
  [-37,52,82]];
const counter = [[-37,52,82],[-37,50,84],[-42,46,80],[-51,39,69],[-54,34,63],
  [-55,27,57],[-52,19,51],[-45,25,44],[-37,31,35],[-31,38,24],
  [-24,46,12],[-27,41,23],[-31,37,33],[-36,33,42],[-41,30,50],
  [-46,26,57],[-53,11,64],[-53,-9,70],[-43,-31,76],[-27,-45,81],
  [-5,-52,83],[20,-49,83],[38,-37,82],[48,-25,78],[54,-10,71],
  [56,5,67],[55,22,64],[47,42,65],[37,54,71],[35,53,82],
  [37,52,82]];

export function spinPath(cam: CourtCamera, p: PlayerState, s: MatchState) {
  if (!active(p, s)) return;
  const f = Math.max(0, Math.min(30, p.actionPhase*30));
  const keys = direction(p) > 0 ? clockwise : counter;
  const i = Math.min(29, Math.floor(f));
  const sample = (k: number) => keys[i][k] + (keys[i+1][k]-keys[i][k])*(f-i);
  const right = cam.lens.matrixWorld.elements;
  const across = right[0]*p.faceX + right[2]*p.faceY;
  const depth = right[0]*p.faceY - right[2]*p.faceX;
  const dir = Math.abs(across) < .18 ? (p.team ? -1 : 1) : Math.sign(across);
  const lateral = sample(0), forward = sample(1);
  const z = sample(2), high = (z-12)/72;
  const near = depth*forward + across*lateral;
  return {
    x: dir * (across*forward - depth*lateral)*.40,
    y: -9 - high*(32 - .09*near),
    behind: near < -6,
  };
}

export function spinPose(a: Pose, cam: CourtCamera, p: PlayerState, s: MatchState) {
  if (!active(p, s) || a.action !== 'cross') return;
  const f = p.actionPhase * 30, sign = direction(p);
  const basis = cam.lens.matrixWorld.elements;
  const heading = Math.atan2(basis[0]*p.faceY - basis[2]*p.faceX, basis[0]*p.faceX + basis[2]*p.faceY);
  // The hips load over the inside foot, then the shoulders lead the step out.
  const load = ease(f/9)*(1-ease((f-19)/10));
  const turn = ease((f-6)/23);
  const angle = heading + sign * (Math.PI*2*turn - .24*Math.sin(Math.PI*ease(f/9)));
  const across = Math.cos(angle), depth = Math.sin(angle);
  a.dir = Math.abs(across) < .03 ? a.dir : Math.sign(across);
  a.view = Math.abs(depth) < .35 ? 'side' : depth > 0 ? 'front' : 'back';
  a.profile = a.view === 'side';
  a.quarter = torsoQuarter(a.illustrated, quarterView(depth, across));
  a.faceQuarter = a.profile ? undefined : quarterView(depth, across, undefined, true);
  a.hip = -39 + load*5 - 2*Math.sin(Math.PI*turn);
  a.twist = .56 + .38*Math.abs(depth);
  a.lean = a.dir*(.16*across - .09*sign*load*depth);
  a.tilt = -.08 - .12*load;
  a.squish = 0;
  const sweep = Math.sin(Math.PI*ease((f-10)/15));
  const leg = (side: number): Leg => {
    const planted = side*a.dir === sign*(Math.sin(heading) < 0 ? -1 : 1);
    const lift = planted ? 4*Math.sin(Math.PI*ease((f-23)/6)) : 11*sweep;
    const x = side*(17 - 9*load + (planted ? 0 : 7*sweep));
    const y = -5 - lift;
    const dx = x-side*5.4*a.twist, dy = y-a.hip-1;
    const bend = (side*Math.abs(depth)*.53 + across*a.dir*.68) *
      Math.sqrt(Math.max(0, 21*21-(dx*dx+dy*dy)*.25));
    const span = Math.hypot(dx,dy);
    return [x-dx*.5+bend*dy/span,y-dy*.5-bend*dx/span,x,y,.035*lift];
  };
  a.left = leg(-1);
  a.right = leg(1);
}

export function spinArms(a: Pose, p: PlayerState, x: number, y: number, r: number,
  balance: (arm: Arm, sx: number, sy: number, wx: number, wy: number, limit: number) => void) {
  if (!direction(p) || a.action !== 'cross' || p.stun || p.down || p.lay || p.hold) return false;
  const sin = Math.sin(a.lean), cos = Math.cos(a.lean);
  const touch = ease((p.actionPhase*30-10)/5)+ease((10-p.actionPhase*30)/4);
  const hand = (side: number): Arm => {
    const sx = 22*sin + side*8.6*a.twist*cos;
    const sy = a.hip-22*cos + side*8.6*a.twist*sin;
    const reach = ease((side*x+17)/19);
    const ready = side*(13 + 3*Math.sin(Math.PI*p.actionPhase)) + sin*6;
    const wx = ready + reach*(x-side*2-ready);
    const wy = a.hip-6 + reach*((y-r+1.3)*touch+(a.hip+4)*(1-touch)-a.hip+6);
    const dx = wx-sx, dy = wy-sy;
    const d = Math.max(1,Math.hypot(dx,dy));
    const w = Math.min(1,35/d);
    const bend = side*(3 + 5*ease((34-d)/22));
    const arm: Arm = [sx+dx*w*.5+bend*dy/d,sy+dy*w*.5+3-bend*dx/d,sx+dx*w,sy+dy*w,'open',0];
    balance(arm,sx,sy,arm[2],arm[3],18);
    arm[5] = Math.atan2(arm[3]-arm[1],arm[2]-arm[0])-Math.PI/2;
    return arm;
  };
  a.front=hand(-1);
  a.rear=hand(1);
  return true;
}


type Edge = {
  id: string; serial: number; live: number; mode: string; pose: Pose; x: number; y: number;
  spin: boolean; until: number;
};
const edges = new WeakMap<CourtCamera, Edge>();

// Meet the actual catch socket on entry. The bridge can retain crossAge
// for two Dribble drawings after the spin, before the normal run takes over.
export function settleSpin(a: Pose, cam: CourtCamera, p: PlayerState, s: MatchState,
  balance: (limb: Arm | Leg, sx: number, sy: number, wx: number, wy: number, limit: number) => void) {
  const spinning = !!active(p, s);
  const past = edges.get(cam);
  if (s.phase !== PlayPhase.Carry || s.stop || s.ultimate || s.oop || p.stun || p.down || p.hold || p.lay ||
      (!spinning && p.actionId !== Action.Dribble && p.actionId !== Action.CatchBall && p.actionId !== Action.Contest)) {
    if (past) edges.delete(cam);
    return false;
  }
  const mode = cam.getCameraMode();
  const dt = past ? s.live-past.live : Infinity;
  if (past && past.id === p.id && past.mode === mode && !dt && past.pose === a) return false;
  const prev = past && past.id === p.id && past.mode === mode && dt > 0 && dt < .09 &&
    ((p.actionSerial-past.serial)&65535) <= 1 ? past : undefined;
  const exit = p.actionId === Action.Dribble && prev?.spin;
  const until = spinning ? 0 : exit ? s.live+.14 : prev?.until ?? 0;
  if (!spinning && !exit && s.live >= until && p.actionId !== Action.CatchBall && p.actionId !== Action.Contest && a.ballX == null) {
    if (past) edges.delete(cam);
    return false;
  }
  const point = !spinning && p.actionId === Action.Dribble && s.live >= until && a.ballX != null && a.ballY != null ? undefined : ballPoint(cam,s);
  let x = point ? (point.x-a.x)/a.scale : a.ballX!*a.dir*(1+a.squish*.6);
  let y = point ? (point.y-a.y)/a.scale : a.ballY!*(1-a.squish);
  const weight = spinning ? ease(p.actionAge/.13) : 1-ease((until-s.live)/.14);
  if (prev && weight < 1) {
    const k = Math.max(weight, Math.min(1,dt*10));
    x = prev.x + k*(x-prev.x);
    y = prev.y + k*(y-prev.y);
    const bx = x*a.dir/(1+a.squish*.6), by = y/(1-a.squish);
    a.ballX = bx;
    a.ballY = by;
    bindGrip(cam,p,a,[bx,by]);
    const old = prev.pose;
    const flip = old.dir !== a.dir;
    for (const side of [-1,1]) {
      const prevSide = flip ? -side : side;
      const arm = side < 0 ? a.front : a.rear;
      const from = prevSide < 0 ? old.front : old.rear;
      const leg = side < 0 ? a.left : a.right;
      const foot = prevSide < 0 ? old.left : old.right;
      for (const i of [0,1,2,3] as const) {
        const axis = flip && i%2 === 0 ? -1 : 1;
        arm[i] = from[i]*axis*(1-k) + arm[i]*k;
        leg[i] = foot[i]*axis*(1-k) + leg[i]*k;
      }
      const sx = side*8.6*a.twist*Math.cos(a.lean)+22*Math.sin(a.lean);
      const sy = a.hip-22*Math.cos(a.lean)+side*8.6*a.twist*Math.sin(a.lean);
      balance(arm,sx,sy,arm[2],arm[3],18);
      balance(leg,side*5.4*a.twist,a.hip+1,leg[2],leg[3],22);
    }
    a.density = 0;
  }
  edges.set(cam,{id:p.id,serial:p.actionSerial,live:s.live,mode,pose:a,x,y,spin:spinning,until});
  return !!prev && weight < 1;
}
