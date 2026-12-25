import type { CourtCamera } from '../court';
import { EWebAction, PlayPhase, type PlayerState, type MatchState } from '../../sim/types';
import type { Motion, Pose } from '../cartoonRig';
import type { Arm, Point } from './body';
import { bindGrip } from './ball';
import { clamp } from './ink';
import { recordBoard } from './reboundTurn';
import { motionHistory } from './illustratedMotion';
interface Settle {
  mode: string;
  x: number;
  serial: number;
  side: number;
  at: number;
  source?: Pose;
  pose?: Pose;
  contact?: Motion['contact'];
}
const boardSettle = motionHistory<Settle>();
export function settleBoard(cam: CourtCamera, p: PlayerState, s: MatchState, m: Motion, joint: (a: Pose, x: number, y: number) => Point, balance: (arm: Arm, sx: number, sy: number, wx: number, wy: number, limit: number) => void): Motion | undefined {
  const slot = boardSettle(cam, p), old = slot.value, a = m.pose;
  slot.value = undefined;
  const mode = cam.getCameraMode();
  if (!a?.illustrated || a.view !== 'front' || a.action !== 'rebound' || a.ballX == null || a.ballY == null ||
    (mode !== 'sideline' && mode !== '2k') || p.actionId !== EWebAction.ReboundGrab ||
    s.phase !== PlayPhase.Carry || s.owner !== p.index || s.paused || s.freeze || s.oop || s.blocked || s.ultimate ||
    p.crossAge > 0 || p.stun || p.down || p.hold || p.lay || p.z || p.air)
    return;
  // Transfer toward the observed carry side before the facing change.
  const lateral = (s.ballY - p.y) * p.faceX - (s.ballX - p.x) * p.faceY;
  const side = -Math.sign(lateral), remaining = p.actionSpan - p.actionAge;
  if (Math.abs(lateral) < .26 || remaining > .19 || remaining < 0)
    return;
  const prev = old && old.mode === mode && old.serial === p.actionSerial && old.side === side && s.live >= old.at && s.live - old.at < .08 ? old : undefined;
  if (old && !prev)
    return;
  if (!prev && (side === a.dir || remaining < .102))
    return;
  const k: Settle = prev ?? { mode, x: a.ballX * a.dir, side, serial: p.actionSerial, at: s.live };
  const moved = k.source !== a || s.live !== k.at;
  k.at = s.live;
  slot.value = k;
  const u = clamp(1 - remaining / .18), t = u * u * (3 - 2 * u);
  const x = (k.x + (side * 30 - k.x) * t) * a.dir, y = a.ballY;
  const arm = (sign: number): Arm => {
    const b: Arm = [...(sign < 0 ? a.front : a.rear)], holding = side * a.dir === sign;
    const [sx, sy] = joint(a, 8.6 * sign, -22);
    const open = clamp((t - .36) / .64), w = open * open * (3 - 2 * open);
    const angle = .44 - 2.64 * w;
    b[2] = holding ? x + sign * 9.3 * Math.cos(angle) : x + sign * 8.5 + w * (sign * 11 - x - sign * 8.5);
    b[3] = holding ? y + 9.3 * Math.sin(angle) : y + 4 - w;
    b[0] = (sx + b[2]) * .5 + sign * (10 - 9 * w * Number(holding));
    b[1] = (sy + b[3]) * .5 + 11;
    balance(b, sx, sy, b[2], b[3], 18);
    return b;
  };
  if (!k.pose || k.source !== a) {
    k.source = a;
    k.pose = { ...a };
  }
  Object.assign(k.pose, { x: a.x, y: a.y, scale: a.scale, ballX: x, ballY: y, front: arm(-1), rear: arm(1), outletArms: true, transfer: true });
  if (t > .5)
    recordBoard(cam, p, side);
  bindGrip(cam, p, k.pose, [x, y]);
  k.contact ??= {};
  return { ...m, pose: k.pose, contact: k.contact, wristMoved: moved };
}
