import { ease } from './easing';
import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { Motion, Pose } from '../cartoonRig';
import type { Arm, Point } from './body';
import { ballPoint, bindGrip } from './ball';
import { motionHistory } from './illustratedMotion';
import { clamp } from './ink';

interface Poke {
  victim: number; id: string; serial: number; dir: number; at: number; x: number; y: number;
  free?: { age:number; x:number; y:number }; caught?: boolean; source?: Pose; pose?: Pose; contact?: Motion['contact'];
}
const memory = motionHistory<Poke>();
// A poke can cancel a windup directly into possession. Keep the original
// holder's socket until the turnover, then move through the new owner's palms.
export function pokeRecovery(cam: CourtCamera, p: PlayerState, s: MatchState, m: Motion,
  joint: (a: Pose, x: number, y: number) => Point,
  balance: (arm: Arm, x: number, y: number, wx: number, wy: number, limit: number) => void): Motion | undefined {
  const slot = memory(cam,p), k = slot.value, a = m.pose;
  slot.value = undefined;
  const depth = cam.getCameraMode() === '2k';
  if (!a?.illustrated || (!depth && cam.getCameraMode() !== 'sideline') || p.z || p.air || p.down || p.stun ||
      p.hold || p.lay || s.oop || s.paused || s.blocked || s.freeze || s.ultimate || s.actor !== p.index) return;
  if (s.phase === PlayPhase.Tell && p.actionId === EWebAction.Swipe && a.view === 'front' &&
      p.actionPartner === s.owner && s.players[s.owner]?.actionId === EWebAction.UltimateTell) {
    const victim = s.players[s.owner];
    const b = ballPoint(cam,s);
    const x = (b.x-a.x)*a.dir/(a.scale*(1+a.squish*.6));
    const y = (b.y-a.y)/(a.scale*(1-a.squish));
    const reachable = depth ? x > -19 && x < 0 : x > -37 && x < -19;
    if (victim.team !== p.team && reachable && y < -29 && y > -49) {
      slot.value = { victim:s.owner, id:victim.id, serial:p.actionSerial, dir:a.dir, at:s.live, x,y };
    }
    return;
  }
  const age = p.actionAge;
  if (!k || (!depth && a.dir !== k.dir) || !['front','side'].includes(a.view) || s.live < k.at || s.live-k.at >= .08 ||
      s.phase !== PlayPhase.Carry || s.owner !== p.index || s.players[k.victim]?.id !== k.id ||
      p.actionId !== EWebAction.Idle || ((p.actionSerial-k.serial)&65535) !== 1 ||
      a.action !== 'dribble' || a.ballX == null || a.ballY == null || a.ballX < 21 ||
      age < 0 || age >= .15 || (!k.caught && age > s.live-k.at+.001)) return;
  const moved = k.at !== s.live || k.source !== a;
  const previousTime = k.at;
  k.caught = true;
  k.at = s.live;
  slot.value = k;
  const t = age/.15, pull = ease(t);
  // During a head-on steal the near palm can stay on the same screen
  // side while the body turns underneath it. Carry that side through the turn.
  const side = a.dir === k.dir ? 1 : -1;
  const transfer = depth ? ease((t-.32)/.68) : pull;
  const x = side*k.x+(a.ballX-side*k.x)*transfer;
  const y = k.y+(a.ballY-k.y)*pull-5*Math.sin(Math.PI*t);
  if (side > 0 || !depth || a.view !== 'front') k.free = undefined;
  // Track the physical off hand through the mirror, only after observing its pre-turn pose.
  if (depth && side < 0 && !k.free && k.pose && k.pose.dir === k.dir &&
      k.pose.view === 'front' && a.view === 'front' && age < .12) {
    k.free = { age:age - Math.min(.05,s.live - previousTime), x:-k.pose.rear[2], y:k.pose.rear[3] };
  }
  const arm = (sign: -1|1): Arm => {
    const b: Arm = [...(sign < 0 ? a.front : a.rear)];
    const [sx,sy] = joint(a,sign*8.6,-22);
    let w = sign < 0 ? 1-ease((t-.45)/.33) : ease(t/.45)*(1-ease((t-.7)/.3));
    let wx = sign < 0 ? x+4-11*ease(t/.5) : x+7-12*ease((t-.5)/.35);
    if (depth) {
      const release = 1-ease((t-.75)/.25);
      if (side < 0) w = sign > 0 ? release : 0;
      else w = sign < 0 ? 1-ease((t-.55)/.28) : ease((t-.28)/.3)*release;
      wx = x+sign*5;
    }
    b[2] += (wx-b[2])*w;
    b[3] += (y-7-b[3])*w;
    if (k.free && depth && side < 0 && sign < 0 && a.view === 'front') {
      const u = clamp((age-k.free.age)/Math.min(.085,.15-k.free.age));
      b[2] = k.free.x+(b[2]-k.free.x)*ease(u);
      b[3] = k.free.y+(b[3]-k.free.y)*u+5*Math.sin(Math.PI*u);
    }
    const length = Math.max(1,Math.hypot(b[2]-sx,b[3]-sy)/35);
    b[2] = sx+(b[2]-sx)/length;
    b[3] = sy+(b[3]-sy)/length;
    b[0] += ((b[2]+sx)*.5+sign*10-b[0])*w;
    b[1] += ((b[3]+sy)*.5+6-b[1])*w;
    balance(b,sx,sy,b[2],b[3],18);
    return b;
  };
  if (a !== k.source || !k.pose) { k.source = a; k.pose = {...a}; }
  Object.assign(k.pose,{x:a.x,y:a.y,scale:a.scale,front:arm(-1),rear:arm(1),ballX:x,ballY:y,transfer:true,outletArms:true});
  bindGrip(cam,p,k.pose,[x,y]);
  k.contact ??= {};
  return {...m,pose:k.pose,contact:k.contact,wristMoved:moved};
}
