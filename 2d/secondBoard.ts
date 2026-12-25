import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { Pose } from '../cartoonRig';
import type { Arm, Point } from './body';
import { clamp } from './ink';

interface Board {
  mode: string;
  index: number;
  last: number;
  secured?: number;
  serial?: number;
  armed: boolean;
  active: boolean;
  heading: number;
}
const boards = new WeakMap<CourtCamera, Board>();

// Require the same shooter to recover her missed putback. A loose ball alone
// cannot initiate a hand change. Repeated reads use simulation time.
export function watchSecondBoard(cam: CourtCamera, s: MatchState) {
  const p = s.players[s.owner], h = boards.get(cam);
  if (!h && (s.phase !== PlayPhase.Shot || p?.pose !== 'Putback')) return;
  boards.delete(cam);
  if (!p || p.id !== 'mina_takahashi' || p.team !== 0 || s.team !== p.team ||
      s.ultimate || p.down || p.stun || s.paused || s.freeze || s.blocked || s.oop) return;
  const mode = cam.getCameraMode();
  if (s.phase === PlayPhase.Shot && p.pose === 'Putback') {
    boards.set(cam, {mode, index: p.index, last: s.live, armed: false, active: false, heading: 1});
    return;
  }
  if (!h || h.index !== p.index || h.mode !== mode || s.live < h.last || s.live - h.last > .09) return;
  if (s.phase === PlayPhase.Loose && h.secured === undefined && p.pose === 'Frustrated_Miss' &&
      p.actionId === EWebAction.ReboundGrab) {
    h.serial = p.actionSerial;
  } else if (s.phase === PlayPhase.Carry && p.pose === 'Rebound_Catch' &&
      p.crossAge <= 0 && !p.hold && !p.lay) {
    if (p.actionId === EWebAction.ReboundGrab) {
      if (h.serial !== undefined && h.serial !== p.actionSerial) return;
      h.serial = p.actionSerial;
      h.secured = s.live;
    } else {
      if (h.secured === undefined || s.live - h.secured > .73) return;
      if (p.actionId === EWebAction.Dribble) {
        // Only the first sweeping turn out of a downhill dribble.
        if (p.faceY > .04 || p.faceX > h.heading + .10 || p.air || p.z) return;
        if (p.faceX > .77 && p.faceY < -.24) h.armed = true;
        if (h.armed && p.faceX < .78 && s.ballZ < .8) h.active = true;
        h.heading = p.faceX;
      } else if (p.actionId !== EWebAction.Idle || h.active) return;
    }
  } else return;
  h.last = s.live;
  boards.set(cam, h);
}

// Cross the floor on the projected heading rather than flipping a fixed
// pocket when the sprite reverses. Keep the original vertical bounce.
export function boardPocket(cam: CourtCamera, p: PlayerState, s: MatchState,
  x: number, across: number, depth: number) {
  const h = boards.get(cam);
  if (!h?.active || h.last !== s.live || p.index !== h.index || p.actionId !== EWebAction.Dribble) return x;
  const span = Math.abs(x) - 12 * clamp((s.ballZ - .33) / .29) * clamp((-p.faceX - .3) / .6);
  if (h.mode === 'sideline' && depth < .12) return span * clamp(across / .78, -1, 1);
  if (h.mode === '2k' && depth > .01) return span * clamp(1 + Math.atan2(across, depth) * 1.55, -1, 1);
  return x;
}

export function boardPickup(cam: CourtCamera, s: MatchState, p: PlayerState, a: Pose,
  x: number, y: number, radius: number, onBall: Arm,
  joint: (a: Pose, x: number, y: number) => Point,
  balance: (arm: Arm, sx: number, sy: number, wx: number, wy: number, limit: number) => void) {
  const h = boards.get(cam);
  if (!h?.active || h.last !== s.live || h.index !== p.index || p.actionId !== EWebAction.Dribble ||
      p.faceX >= .55) return false;
  if (p.faceX >= -.16) {
    // One sparse drawing can skip the entire downward arm swing.
    if (h.mode === 'sideline' && !a.density && a.view === 'back' && a.dir === 1 && x < 17 && a.front[2] > 5) {
      a.front = [-14, a.hip - 12, -1, a.hip - 6, 'open', -1.7];
      if (x < 0) a.rear = onBall;
    }
    return false;
  }
  if (!a.transfer) {
    a.transfer = true;
    a.density = 0;
  }
  // Keep the sleeve on the same anatomical arm as the body turns. The
  // second hand closes only as the ball comes up from its existing bounce.
  const sleeve = a.dir === (a.view === 'back' ? 1 : -1) ? -1 : 1;
  const gather = clamp((s.ballZ - .30) / .32);
  for (const k of [-1, 1]) {
    const [sx, sy] = joint(a, k * 8.6, -22);
    const distance = Math.max(.01, Math.hypot(sx - x, sy - y));
    const cup = k === sleeve ? 1 : gather;
    const wx = k * 8 + (x + (sx - x) * radius * .96 / distance - k * 8) * cup;
    const wy = a.hip + (y + (sy - y) * radius * .96 / distance - a.hip) * cup;
    const arm: Arm = [(sx + wx) * .5 + k * 7, (sy + wy) * .5 + 4, wx, wy, 'open', k * 1.55];
    balance(arm, sx, sy, wx, wy, 17.5);
    if (k === 1) a.rear = arm;
    else a.front = arm;
  }
  return true;
}
