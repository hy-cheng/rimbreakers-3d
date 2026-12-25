import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { CameraMode, CourtCamera } from '../court';
import type { Arm, Point } from './body';
import type { Action, JointPose } from './poseBlend';

interface Board {
  mode: CameraMode;
  id: string;
  index: number;
  last: number;
  secured: number;
  mark?: number;
  dir: number;
  turn?: { start: number; target: number; serial: number };
}

const boards = new WeakMap<CourtCamera, Board>();
const smooth = (u: number) => u * u * (3 - 2 * u);

// VFX and the rig can read the same socket repeatedly between pose ticks.
// Measure from live time and remember the last secured side in this projection.
export function reboundTurn(cam: CourtCamera, s: MatchState,
  facing: (cam: CourtCamera, p: PlayerState) => { dir: number }) {
  const p = s.players[s.owner], board = boards.get(cam);
  if (!board && p?.actionId !== EWebAction.ReboundGrab) return;
  if (!p || s.phase !== PlayPhase.Carry || s.ultimate || p.hold || p.lay || p.crossAge > 0 ||
      (p.actionId !== EWebAction.ReboundGrab && p.actionId !== EWebAction.Idle && p.actionId !== EWebAction.Dribble)) {
    boards.delete(cam);
    return;
  }
  const mode = cam.getCameraMode(), t = s.live, { dir } = facing(cam, p);
  if (board?.mark != null && (s.paused || s.freeze || s.blocked || s.oop || p.stun || p.down ||
      mode !== board.mode || t < board.last || t - board.last > .09 ||
      ((p.actionSerial - board.mark) & 0xffff) !== (p.actionId === EWebAction.ReboundGrab ? 0 : 1))) {
    boards.delete(cam);
    return;
  }
  if (p.actionId === EWebAction.ReboundGrab) {
    const same = board?.mode === mode && board.last === t && board.id === p.id &&
      board.index === p.index && board.mark === p.actionSerial;
    if (!same) boards.set(cam, { mode, id: p.id, index: p.index, last: t, secured: t, dir });
    return;
  }
  if (!board || board.mode !== mode || board.id !== p.id || board.index !== p.index ||
      t < board.last || t - board.last > .09 ||
      (board.turn ? board.turn.serial !== p.actionSerial || dir !== board.turn.target : t - board.secured > .29)) {
    boards.delete(cam);
    return;
  }
  board.last = t;
  if (!board.turn && dir !== board.dir && p.actionId === EWebAction.Dribble) {
    board.turn = { start: t, target: dir, serial: p.actionSerial };
  }
  if (!board.turn) return;
  const u = (t - board.turn.start) / .20;
  if (u >= 1) {
    boards.delete(cam);
    return;
  }
  return 2 * smooth(u) - 1;
}

export interface ReboundHands {
  transfer?: boolean;
  restPalm?: Arm;
}

// Both palms meet at the centerline. Release the outgoing hand back to guard.
export function reboundHands<T extends JointPose & ReboundHands & { density: number; action: Action }>(
  cam: CourtCamera, a: T, x: number, wrist: number, armOnBall: Arm,
  joint: (pose: T, x: number, y: number) => Point) {
  const active = a.action === 'dribble' && !!boards.get(cam)?.turn;
  if (!active && !a.transfer) return;
  if (!!a.transfer !== active) a.density = 0;
  a.transfer = active;
  if (!active) {
    if (a.restPalm) a.front = [...a.restPalm];
    return;
  }
  a.restPalm ??= [...a.front];
  const side = x < 0 ? -1 : 1, w = smooth(Math.min(1, Math.abs(x) / 22));
  for (const k of [-1, 1]) {
    const [sx, sy] = joint(a, k * 8.6, -22);
    const target: Arm = k === side ? armOnBall : k < 0 ? a.restPalm : [sx + 10, sy + 12, 7, wrist + 10, 'open', .42];
    const reach = k * 4.4 + (target[2] - k * 4.4) * w;
    const wx = k === side ? x + Math.max(-4.6, Math.min(4.6, reach - x)) : reach;
    const wy = wrist + (target[3] - wrist) * w + (k === side ? .55 : 0);
    const arm: Arm = [sx + k * 9, sy + 13, wx, wy, k < 0 ? 'open' : 'flick', k < 0 ? -1.7 : 1.3];
    for (const n of [0, 1, 5] as const) arm[n] += (target[n] - arm[n]) * w;
    if (k < 0) a.front = arm;
    else a.rear = arm;
  }
}

// Keep the actual exit hand when VFX samples the same catch again.
export function recordBoard(cam: CourtCamera, p: PlayerState, side: number) {
  const b = boards.get(cam);
  if (!b || b.index !== p.index || b.id !== p.id || b.mode !== cam.getCameraMode()) return;
  b.dir = side;
  b.mark = p.actionSerial;
}
