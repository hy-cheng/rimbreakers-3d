import { ease } from './easing';
import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { Motion, Pose } from '../cartoonRig';
import type { Arm, Point } from './body';
import { bindGrip, ballPoint } from './ball';
import { clamp } from './ink';
import { motionHistory } from './illustratedMotion';
import { settleBoard } from './settleBoard';

interface Reach {
  serial: number; direction: number; start: number; last: number; owner: number;
  x: number; y: number; caught?: number;
  source?: Pose; pose?: Pose; contact?: Motion['contact'];
}
const reaches = motionHistory<Reach>();
// Follow the loose ball with open hands. Only close on a confirmed recovery
// in the same leap, starting at the reachable edge of its last projection.
export function aerialSecure(cam: CourtCamera, p: PlayerState, s: MatchState, m: Motion,
  joint: (a: Pose, x: number, y: number) => Point,
  balance: (arm: Arm, x: number, y: number, wx: number, wy: number, limit: number) => void): Motion | undefined {
  const slot = reaches(cam,p), old = slot.value, a = m.pose;
  slot.value = undefined;
  const settled = settleBoard(cam, p, s, m, joint, balance);
  if (settled) return settled;
  const board = p.actionId === EWebAction.ReboundGrab;
  if ((!board && p.actionId !== EWebAction.Block) || !a?.illustrated || a.view !== 'front' ||
      (cam.getCameraMode() !== 'sideline' && (board || cam.getCameraMode() !== '2k')) ||
      !p.air || p.z < .32 || p.stun || p.down || p.lay ||
      p.hold || s.ultimate || s.oop || s.paused || s.freeze || s.blocked) return;
  const now = s.live;
  const depth = cam.getCameraMode() === '2k';
  const prev = old && old.serial === p.actionSerial && (old.direction === a.dir ||
    (depth && s.phase === PlayPhase.Carry)) &&
    now >= old.last && now-old.last < .08 ? old : undefined;
  let k: Reach;
  const free = s.phase === PlayPhase.Loose;
  if (free) {
    if (s.rimHit !== board || s.owner === p.index || Math.hypot(p.x-s.ballX,p.y-s.ballY)>1.55) return;
    const b = ballPoint(cam,s);
    const x = (b.x-a.x)*a.dir/(a.scale*(1+.6*a.squish));
    const y = (b.y-a.y)/(a.scale*(1-a.squish));
    if (y < -109 || y > -54 || (board ? x < 40 || x > 73 : x < 2 || x > 29)) return;
    k = prev && prev.owner === s.owner && prev.caught == null ? prev :
      { serial:p.actionSerial, direction:a.dir, owner:s.owner, start:now, last:now, x,y };
    k.x = board ? Math.min(53,x) : x;
    k.y = clamp(y,-84,-68);
  } else {
    if (!prev || s.phase !== PlayPhase.Carry || s.owner !== p.index || s.actor !== p.index ||
        a.ballX == null || a.ballY == null || (board ? a.action !== 'rebound' : a.action !== 'dribble')) return;
    k = prev;
    if (board && k.caught == null) k.x -= 6*clamp((now-k.last-.033)/.033);
    k.caught ??= now;
  }
  const t = k.caught == null ? 0 : (now-k.caught)/(depth ? .275 : .15);
  if (t >= 1) return;
  const moved = k.last !== now || k.source !== a;
  k.last = now;
  slot.value = k;
  // A front-facing recovery can turn in midair. Bring the catch to the
  // chest first, then open toward the currently observed dribble hand.
  const pull = depth ? ease((t-.46)/.54) : board ? t*(1.65-.65*t) : ease(t);
  // On a second effort the arms are already raised. Use elapsed air time
  // as a lower bound when the first visible approach sample arrives late.
  const approach = Math.max(now-k.start+.016, board ? Math.min(.063, p.air-.20) : 0);
  const weight = (free ? ease(approach/.113) : 1)*(1-pull);
  const pocket = depth ? k.x*k.direction*a.dir*(1-ease(t/.46)) : k.x;
  const x = pocket + ((a.ballX ?? pocket)-pocket)*pull;
  const y = k.y + ((a.ballY ?? k.y)-k.y)*(depth ? ease(t/.86) : pull);
  if (k.source !== a || !k.pose) {
    k.source = a;
    k.pose = {...a};
    if (board) {
      const load = weight*clamp((k.x-40)/12);
      k.pose.lean += .30*load;
      k.pose.tilt -= .10*load;
    }
  }
  const q = k.pose;
  const reach = (sign: -1 | 1): Arm => {
    const arm: Arm = [...(sign < 0 ? a.front : a.rear)];
    const [sx,sy] = joint(q,sign*8.6,-22);
    const lead = sign > 0;
    const tx = pocket + (board ? lead ? -9 : -28 : sign*9);
    const ty = (depth ? y : k.y) + (board ? lead ? 2 : 3 : 1);
    const blend = !lead && board ? weight*(free ? .72 : .53+.47*ease(t*3)) : weight;
    arm[2] += (tx-arm[2])*blend;
    arm[3] += (ty-arm[3])*blend;
    if (!free && lead && !board) arm[3] -= 5*Math.sin(Math.PI*pull);
    if (board && lead && !free) {
      const angle = Math.PI*(.93-.79*pull);
      arm[2] = x+9*Math.cos(angle);
      arm[3] = y+9*Math.sin(angle);
    }
    const length = Math.max(1,Math.hypot(arm[2]-sx,arm[3]-sy)/35);
    arm[2] = sx+(arm[2]-sx)/length;
    arm[3] = sy+(arm[3]-sy)/length;
    arm[0] += ((sx+arm[2])*.5+sign*9-arm[0])*blend;
    arm[1] += ((sy+arm[3])*.5+6-arm[1])*blend;
    if (board && !lead) {
      const arc = blend*(1-blend)*4;
      arm[0] += 13*blend - 4*arc;
      arm[1] += 16*blend + 2*arc;
      const u = ease((approach+.004)/.07)*(1-ease(t*3));
      arm[0] += ((sx+arm[2])*.5-7-arm[0])*u;
      arm[1] += ((sy+arm[3])*.5-4-arm[1])*u;
    }
    balance(arm,sx,sy,arm[2],arm[3],18);
    return arm;
  };

  Object.assign(q,{x:a.x,y:a.y,scale:a.scale,front:reach(-1),rear:reach(1),transfer:true,outletArms:true});
  if (!free) {
    q.ballX=x; q.ballY=y;
    bindGrip(cam,p,q,[x,y]);
  }
  k.contact ??= {};
  return {...m,pose:q,contact:k.contact,wristMoved:moved};
}
