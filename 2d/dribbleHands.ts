import { EWebAction, PlayPhase, type PlayerState, type MatchState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { Pose } from '../cartoonRig';
import type { Arm } from './body';

interface RearPocket {
  serial: number;
  slot: number;
  dir: number;
  live: number;
  guide: Arm;
  crossing?: number;
}

const rearPocket = new WeakMap<CourtCamera, RearPocket>();
const crossedSlots = new WeakSet<Pose>();

// Arm continuity is stored by screen side. Only the rear boundary
// exchanges those slots. A handoff or a change of dir alone does not.
export function recordDribbleTurn(a: Pose, swap: boolean) {
  if (swap) crossedSlots.add(a);
  else crossedSlots.delete(a);
}

export function dribbleHandTurn(a: Pose) {
  return crossedSlots.has(a);
}

// Dani checks a covered dribble over the outside hip. On this turn the
// body drawing trades near and far arms while the ball stays in one hand.
export function dribbleHands(cam: CourtCamera, p: PlayerState, s: MatchState, base: Pose,
  carried: Pose | undefined): Pose | undefined {
  if (carried && crossedSlots.has(base)) crossedSlots.add(carried);
  if (p.id !== 'dani_reyes' || p.index !== s.owner || cam.getCameraMode() !== '2k') return carried;
  const outside = ((s.ballY-p.y)*p.faceX - (s.ballX-p.x)*p.faceY)*base.dir;
  if (s.phase !== PlayPhase.Carry || p.actionId !== EWebAction.Dribble || base.action !== 'dribble' ||
      s.stop || s.ultimate || s.oop || s.blocked || p.crossAge || p.air || p.down || p.stun || outside > -.3) {
    rearPocket.delete(cam);
    return carried;
  }

  if (base.view === 'back' && base.dribbleSide === -1) {
    const m = cam.lens.matrixWorld.elements;
    const across = (p.faceX*m[0] + p.faceY*m[2])*base.dir;
    if (carried || across < .48 || !base.transfer || base.ballY == null || base.ballY > -30 ||
        Math.hypot(p.vx,p.vy) > 1.35 ||
        !s.players.some(q => q.team !== p.team && !q.down && Math.hypot(q.x-p.x,q.y-p.y) < 1.24)) {
      rearPocket.delete(cam);
      return carried;
    }
    // Raise the guard hand with the turn, before the profile shoulder appears.
    const t = Math.min(1, (across-.48)/.415), w = t*t*(3-2*t);
    const guide: Arm = [...base.rear];
    guide[0] -= 5.6*w;
    guide[1] += .7*w;
    guide[2] -= 1.4*w;
    guide[3] -= 5.4*w;
    rearPocket.set(cam, { serial:p.actionSerial, slot:p.index, dir:base.dir, live:s.live, guide });
    return { ...base, rear:guide };
  }

  const old = rearPocket.get(cam);
  if (!old || old.serial !== p.actionSerial || old.slot !== p.index || old.dir !== base.dir ||
      s.live <= old.live || s.live-old.live > .108 || (old.crossing != null && s.live < old.crossing) ||
      base.view !== 'side' || base.dribbleSide !== 1 || carried?.dribbleSide !== -1 ||
      base.ballX == null || base.ballY == null || carried.ballX == null || carried.ballY == null ||
      Math.hypot(base.ballX-carried.ballX, base.ballY-carried.ballY) > .05) return carried;

  // Identical pockets allow the authored ball arm to take over immediately.
  // Fold the free elbow under the guard as that wrist comes across the chest.
  const t = Math.min(1, (s.live-old.live)/.078);
  const w = t*t*(3-2*t), fold = Math.sin(Math.PI*t);
  const front: Arm = [...base.front];
  for (const i of [0,1,2,3] as const) front[i] = old.guide[i]*(1-w) + front[i]*w;
  front[0] -= 5*fold;
  front[2] += 5*(1-w)*(1-w) - 3*fold;
  front[3] -= 3*fold;
  const pose = { ...carried, dribbleSide:base.dribbleSide, front, rear:base.rear };
  old.crossing ??= s.live;
  if (s.live === old.crossing) crossedSlots.add(pose);
  return pose;
}
