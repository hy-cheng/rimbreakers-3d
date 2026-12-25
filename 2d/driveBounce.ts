import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { Pose } from '../cartoonRig';
import type { Arm, Joint, Balance } from './body';
import { actorScale, bindGrip, gripPoint } from './ball';
import { ballScale } from './ballSize';
import { clamp } from './ink';

interface Pocket {
  slot:number; time:number; dir:number; x:number; y:number; front:Arm; rear:Arm; carry?:number;
}
const pockets = new WeakMap<CourtCamera,Pocket>();

const starts = new WeakMap<CourtCamera, {
  slot:number; serial:number; time:number; lay:number; beats?:number; pocket?:Pocket;
}>();

function smooth(t:number) {
  const f = clamp(t);
  return f*f*(3-2*f);
}

// RunIn stretches the first .045 seconds of the finish clip over the drive.
// Measure that stretch once, before the clip accelerates into its plant.
export function driveBounce(cam:CourtCamera, p:PlayerState, s:MatchState, a:Pose,
  joint:Joint, balance:Balance):Pose | undefined {
  if (p.index !== s.owner) return;
  if (a.action === 'dribble' && a.ballX != null && a.ballY != null && s.phase === PlayPhase.Carry) {
    pockets.set(cam,{slot:p.index,time:s.live,dir:a.dir,x:a.ballX,y:a.ballY,front:[...a.front],rear:[...a.rear]});
  }
  if (s.phase !== PlayPhase.Carry || s.ultimate || s.blocked || s.oop || p.air || p.stun ||
      p.down || !a.illustrated || p.lay <= 0 || p.lay >= .045 ||
      (p.actionId !== EWebAction.Layup_L && p.actionId !== EWebAction.Layup_R)) {
    starts.delete(cam);
    return;
  }
  let state = starts.get(cam);
  if (!state || state.slot !== p.index || state.serial !== p.actionSerial ||
      s.live < state.time || p.lay < state.lay) {
    const prior = pockets.get(cam);
    const pocket = prior && prior.slot === p.index && s.live > prior.time && s.live-prior.time < .05 &&
      p.lay < .125*(s.live-prior.time) && p.lay <= .009 ? prior : undefined;
    if (pocket) {
      // A hand can change drawing layers while the ball already follows
      // a continuous arc. Only carry over a displaced ball socket.
      const [x,y] = a.ballX != null && a.ballY != null ? [a.ballX,a.ballY] : gripPoint(a,a.view,false);
      pocket.carry = smooth((Math.hypot(x-pocket.x*pocket.dir*a.dir,y-pocket.y)-13)/10);
    }
    state = {slot:p.index, serial:p.actionSerial, time:s.live, lay:p.lay, pocket};
    starts.set(cam,state);
  }
  if (state.beats === undefined && s.live > state.time) {
    if (p.lay <= state.lay) return;
    const duration = .045 * (s.live-state.time)/(p.lay-state.lay);
    state.beats = duration < .36 || state.lay > .009 ? 0 : duration > .75 ? 2 : 1;
  }
  // Before the run-in length is known, keep the seated pickup unless
  // the ball itself needs to move with the prior dribble wrist.
  if (state.beats === 0 || (!state.beats && !state.pocket?.carry)) return;
  const t = p.lay/.045;
  const push = smooth(t/(state.beats === 2 ? .21 : .36));
  const pickup = smooth((t-.68)/.32);
  const weight = push*(1-pickup);
  const [gx,gy] = a.ballX != null && a.ballY != null ? [a.ballX,a.ballY] : gripPoint(a,a.view,false);
  const side = a.view === 'side' || p.actionId === EWebAction.Layup_R ? 1 : -1;
  const radius = 11*ballScale/actorScale(p)/(1-a.squish);
  const phase = state.beats === 2 ? Math.min(2,t/.44) : t;
  // Allow the ball to compress at contact between adjacent samples.
  const u = clamp((Math.abs(phase-Math.floor(phase)-.5)*2-.04)/.96);
  const height = u*(2-u);
  const x = side*(a.view === 'side' ? 23 : 20);
  const y = -radius - 33*height;
  // A turn can mirror the sprite on the first gather frame. Carry the
  // previous bounce and wrists in screen-left/right order through that cut.
  const prior = state.pocket;
  const flip = prior && prior.dir !== a.dir ? -1 : 1;
  // Catch a low rebound before the next push. Keep the same clock
  // for the ball and receiving palm when crossing the body.
  const time = prior && prior.y > -16 ? .113 : .15;
  const blend = prior ? 1-smooth((s.live-prior.time)/time) : 0;
  const arm = (sign:number, source:Arm):Arm => {
    const [sx,sy] = joint(a,sign*8.6,-22);
    const active = sign === side;
    const wx = active ? x-sign*2 : sx+sign*9;
    const wy = active ? Math.min(y-radius+1,sy+26) : sy+18;
    const ex = active ? (sx+wx)*.5 + (a.view === 'side' ? -6 : sign*1.5) : sx+sign*10;
    const ey = active ? (sy+wy)*.5+4 : sy+11;
    const b:Arm = [...source];
    b[0] += (ex-b[0])*weight;
    b[1] += (ey-b[1])*weight;
    b[2] += (wx-b[2])*weight;
    b[3] += (wy-b[3])*weight;
    if (prior && blend) {
      const last = sign*flip === 1 ? prior.rear : prior.front;
      const wrist = active && !prior.carry ? blend*smooth((Math.hypot(flip*last[2]-b[2],last[3]-b[3])-8)/12) : blend;
      b[0] += (flip*last[0]-b[0])*blend;
      b[1] += (last[1]-b[1])*blend;
      b[2] += (flip*last[2]-b[2])*wrist;
      b[3] += (last[3]-b[3])*wrist;
    }
    const reach = Math.hypot(b[2]-sx,b[3]-sy);
    if (reach > 35.8) {
      b[2] = sx+(b[2]-sx)*35.8/reach;
      b[3] = sy+(b[3]-sy)*35.8/reach;
    }
    balance(b,sx,sy,b[2],b[3],18);
    return b;
  };
  let ballX = gx+(x-gx)*weight, ballY = gy+(y-gy)*weight;
  if (prior?.carry && blend) {
    ballX += (flip*prior.x-ballX)*blend*prior.carry;
    ballY += (prior.y-ballY)*blend*prior.carry;
  }
  const pose:Pose = {...a,front:arm(-1,a.front),rear:arm(1,a.rear),ballX,ballY,density:0};
  bindGrip(cam,p,pose,[ballX,ballY]);
  return pose;
}

