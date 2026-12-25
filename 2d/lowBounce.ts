import { ease } from './easing';
import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { Motion, Pose } from '../cartoonRig';
import type { Arm, Joint, Balance } from './body';
import { bindGrip } from './ball';
import { clamp } from './ink';
import { motionHistory } from './illustratedMotion';

export interface BounceFeed {
  mode: ReturnType<CourtCamera['getCameraMode']>;
  at: number; age: number; serial: number; free: boolean;
  peer: number; passer: string;
  src?: Pose; copy?: Pose; contact?: Motion['contact'];
}

// Both receivers follow the same pass through ownership transfer. Keep their
// history slots independent so a change of speed can't reuse the other pose.
export function bounceCatch(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose | undefined, v?: BounceFeed) {
  if (p.actionId !== EWebAction.CatchBall || !a?.illustrated || a.action !== 'catch' ||
      p.z || p.lay || p.hold || p.stun || p.down || s.blocked || s.ultimate ||
      s.paused || s.freeze || s.message !== 'BOUNCE') return;
  const peer = s.players[p.actionPartner], age = p.actionAge;
  if (!peer || peer.team !== p.team || s.actor !== peer.index) return;
  const mode = cam.getCameraMode(), side = mode === 'sideline';
  const free = s.phase === PlayPhase.Pass && s.owner === peer.index &&
    peer.actionId === EWebAction.PassBounce && peer.actionPartner === p.index;
  const same = v && v.mode === mode && p.actionSerial === v.serial && v.peer === peer.index &&
    v.passer === peer.id && s.live >= v.at && s.live - v.at < .08 && age >= v.age && (!free || v.free);
  if (!free && (!same || s.phase !== PlayPhase.Carry || p.index !== s.owner || a.ballX == null || a.ballY == null)) return;
  return { a, peer, age, mode, side, free, same };
}

interface LowFeed extends BounceFeed { feetOnly?: boolean }
const feeds = motionHistory<LowFeed>();

// Open a low target for a stationary receiver looking away from the bounce.
// Keep every free point and wait for actual ownership before seating the ball.
export function lowBounce(cam: CourtCamera, p: PlayerState, s: MatchState, m: Motion,
  joint: Joint, balance: Balance): Motion | undefined {
  const slot = feeds(cam, p), v = slot.value;
  slot.value = undefined;
  if (m.pose?.lowReception) m.pose.lowReception = false;
  const catchState = bounceCatch(cam, p, s, m.pose, v);
  if (!catchState) return;
  const { a, peer, age, mode, side, free } = catchState;
  const same = v && catchState.same;
  if (a.view !== (side ? 'side' : 'back')) return;
  if (free) {
    const dx = peer.x - p.x, dy = peer.y - p.y;
    if (-(dx * p.faceX + dy * p.faceY) < .75 * Math.hypot(dx, dy)) return;
  }

  // The hands finish the catch a few ticks before the planted shoes lift.
  // Keep the stance through that interval without re-entering the arm blend.
  const speed = Math.hypot(p.vx, p.vy);
  if (speed > 1.6 || (same && v.feetOnly)) {
    if (same && side && !free && age <= .37 && speed <= 2.35) {
      a.lowReception = true;
      v.feetOnly = true;
      v.at = s.live;
      v.age = age;
      slot.value = v;
    }
    return;
  }
  const k: LowFeed = same ? v : { mode, serial: p.actionSerial, peer: peer.index,
    passer: peer.id, at: s.live, age, free };
  const moved = k.src !== a || k.at !== s.live || k.age !== age || k.free !== free;
  k.at = s.live;
  k.age = age;
  k.free = free;
  slot.value = k;
  const w = ease((age - .165) / .17);
  const pocket = side ? 1 : 6, r = free ? clamp(age / .153) : 1 - w;
  const cup = (sign: -1 | 1): Arm => {
    const arm: Arm = [...(sign === 1 ? a.rear : a.front)];
    const [sx, sy] = joint(a, sign * 8.6, -22);
    const open = free && side;
    arm[2] += (sign * (open ? 14.5 : 8.1) + (free ? pocket : pocket * (1 - w)) - arm[2]) * r;
    arm[3] += ((free ? (side ? -45 : -46.5) : -39) - arm[3]) * r;
    arm[0] += (sx + sign * (open && sign === 1 ? 14 : 9) - arm[0]) * r;
    arm[1] += (sy + (open ? 10 : 14) - arm[1]) * r;
    balance(arm, sx, sy, arm[2], arm[3], 17);
    return arm;
  };
  if (k.src !== a || !k.copy) {
    k.src = a;
    k.copy = { ...a, lowReception: side };
  }
  const q = k.copy;
  Object.assign(q, { x: a.x, y: a.y, scale: a.scale, front: cup(-1), rear: cup(1),
    transfer: true, outletArms: true });
  if (!free && a.ballX != null && a.ballY != null) {
    q.ballX = pocket + (a.ballX - pocket) * w;
    q.ballY = -40 * (1 - w) + a.ballY * w;
    bindGrip(cam, p, q, [q.ballX, q.ballY]);
  }
  k.contact ??= {};
  return { ...m, pose: q, contact: k.contact, wristMoved: moved };
}

