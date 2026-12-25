import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { Motion, Pose } from '../cartoonRig';
import type { Arm, Joint, Balance } from './body';
import { actorScale, bindGrip } from './ball';
import { clamp } from './ink';

interface Lift {
  index: number; id: string; mode: ReturnType<CourtCamera['getCameraMode']>;
  at: number; serial: number; dir: number; x: number; y: number;
  partner?: number; target?: string; age?: number; full?: boolean;
  src?: Pose; copy?: Pose; contact?: Motion['contact'];
}
const feedSide = new WeakMap<CourtCamera, Lift>();

function interrupted(p: PlayerState, s: MatchState) {
  return s.owner !== p.index || s.ultimate || s.blocked || s.oop || p.z || p.down ||
    p.stun || p.hold || p.lay || s.freeze || s.paused || s.message === 'PASS TIP';
}

// Flight may run before the pose, even when all three gathers are skipped.
export function carriedChest(cam: CourtCamera, p: PlayerState, s: MatchState): boolean {
  const old = feedSide.get(cam);
  if (!old || old.index !== p.index || old.id !== p.id || interrupted(p, s) ||
      old.mode !== cam.getCameraMode() || s.live < old.at || s.live - old.at > .08 ||
      p.actionId !== EWebAction.PassChest || p.pose !== 'OB_Pass_Chest' || p.actionAge > .28 ||
      (s.phase !== PlayPhase.Carry && s.phase !== PlayPhase.Pass)) return false;
  const peer = s.players[p.actionPartner];
  if (!peer || peer.team !== p.team) return false;
  if (old.partner != null) return old.partner === peer.index && old.target === peer.id &&
    old.serial === p.actionSerial && p.actionAge >= (old.age ?? 0);
  if (((p.actionSerial - old.serial) & 65535) !== 1 || p.actionAge > .12) return false;
  const origin = cam.project(p.x, p.y, 0), dest = cam.project(peer.x, peer.y, 0);
  return (dest.x - origin.x) * old.dir >= 36 * origin.scale * actorScale(p);
}

export function carryToChest(cam: CourtCamera, p: PlayerState, s: MatchState, m: Motion,
  joint: Joint, balance: Balance): Motion | undefined {
  const old = feedSide.get(cam);
  if (p.index !== s.owner) {
    if (old?.index === p.index) feedSide.delete(cam);
    return;
  }
  const a = m.pose, mode = cam.getCameraMode();
  const carry = s.phase === PlayPhase.Carry, side = mode === 'sideline';
  if (!a?.illustrated || interrupted(p, s)) {
    feedSide.delete(cam);
    return;
  }
  // The last drawn dribble supplies the socket without projecting the ball again.
  if (carry && p.actionId === EWebAction.Dribble && a.ballX != null && a.ballY != null) {
    const x = a.ballX * (1 + .6 * a.squish), y = a.ballY * (1 - a.squish);
    if (x > 24 && x < 36 && y < -28 && y > -46) {
      feedSide.set(cam, { index: p.index, id: p.id, serial: p.actionSerial, mode,
        dir: a.dir, x, y, at: s.live });
    } else feedSide.delete(cam);
    return;
  }
  if (!old || old.dir !== a.dir || a.view !== (side ? 'side' : 'back') || !carriedChest(cam, p, s)) {
    feedSide.delete(cam);
    return;
  }

  const moved = old.src !== a || old.age !== p.actionAge || old.at !== s.live;
  if (old.partner == null) {
    old.full = s.live - old.at < .022;
    old.partner = p.actionPartner;
    old.target = s.players[p.actionPartner].id;
    old.serial = p.actionSerial;
  }
  old.at = s.live;
  old.age = p.actionAge;

  const t = clamp(p.actionAge * 20);
  const w = carry ? 1 : 1 - clamp((p.actionAge - .117) / .15);
  const snap = clamp((p.actionAge - .117) / .045);
  const x = old.x + ((side ? 33 : 23) - old.x) * t - (side ? 4 : 1) * Math.sin(Math.PI * t);
  const y = old.y + (-55 - old.y) * t;

  // Let the guide hand meet the rising ball on the second full-rate sample.
  const cup = (sign: -1 | 1): Arm => {
    const rear = sign === 1;
    const arm: Arm = [...(rear ? a.rear : a.front)];
    const [sx, sy] = joint(a, sign * 8.6, -22);
    const xx = rear ? x - 3 : x - 9 - (old.full ? 8 : 0) * clamp(2 - 3 * t);
    const yy = rear ? y - 8 : y + 1;
    arm[2] += ((carry ? xx : xx + 4 - 8 * snap) - arm[2]) * w;
    arm[3] += ((carry ? yy : yy - 2 + 7 * snap) - arm[3]) * w;
    arm[0] += ((rear ? (side ? 23 : 12) : (side ? 8 : 0)) - arm[0]) * w;
    arm[1] += ((!side && rear ? -47 : -44) - arm[1]) * w;
    const len = Math.max(1, Math.hypot(arm[2] - sx, arm[3] - sy) / 34);
    arm[2] = sx + (arm[2] - sx) / len;
    arm[3] = sy + (arm[3] - sy) / len;
    balance(arm, sx, sy, arm[2], arm[3], 17);
    return arm;
  };
  if (old.src !== a || !old.copy) {
    old.src = a;
    old.copy = { ...a };
  }
  const q = old.copy;
  Object.assign(q, { x: a.x, y: a.y, scale: a.scale, front: cup(-1), rear: cup(1),
    transfer: true, outletArms: true });
  if (carry) {
    q.ballX = x;
    q.ballY = y;
    q.grip = [x, y];
    bindGrip(cam, p, q, q.grip);
  }
  old.contact ??= {};
  return { ...m, pose: q, contact: old.contact, wristMoved: moved };
}

