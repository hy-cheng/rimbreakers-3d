import type { PlayerState, MatchState } from '../../sim/types';
import type { CourtCamera } from '../court';
import { receiveSocket } from './valReceive';
import { facing } from './ball';
import type { Pose } from '../cartoonRig';

// The player layer can consume the prepared pose before the ball is drawn.
// Retain just the raised wrist for this particular throw and camera sample.
const wrists = new WeakMap<PlayerState, {
  cam: CourtCamera; mode: string; live: number; serial: number; dir: number; x: number; y: number;
}>();

export function recordThrowWrist(cam: CourtCamera, s: MatchState, p: PlayerState, a?: Pose) {
  if (a?.view !== 'back' || p.pose !== 'OB_Pass_Baseball') {
    wrists.delete(p);
    return;
  }
  const arm = a.front[3] < a.rear[3] ? a.front : a.rear;
  wrists.set(p, {
    cam, mode: cam.getCameraMode(), live: s.live, serial: p.actionSerial, dir: a.dir,
    x: a.x + arm[2] * a.scale * a.dir * (1 + .6 * a.squish),
    y: a.y + arm[3] * a.scale * (1 - a.squish),
  });
}

export function throwWrist(cam: CourtCamera, s: MatchState) {
  const p = s.players[s.owner];
  const w = wrists.get(p);
  if (w && w.cam === cam && w.mode === cam.getCameraMode() && w.serial === p.actionSerial && w.live === s.live)
    return w;
}

const lead = new WeakMap<CourtCamera, { live: number; receiver: number; serial: number }>();

// A set receiver facing a distant passer can meet the ball at chest height.
export function setReceiver(p: PlayerState, passer?: PlayerState) {
  return !!passer && Math.hypot(p.vx, p.vy) < .1 &&
    (passer.x - p.x) * p.faceX + (passer.y - p.y) * p.faceY >= 4;
}

export function markBaseball(cam: CourtCamera, s: MatchState, p: PlayerState) {
  lead.set(cam, { live: s.live, receiver: p.index, serial: p.actionSerial });
}
export function baseballSocket(cam: CourtCamera, s: MatchState, p: PlayerState) {
  const cue = lead.get(cam);
  if (cue?.live !== s.live || cue.receiver !== p.index || cue.serial !== p.actionSerial) return;
  const { across, dir } = facing(cam, p);
  // The existing custom catch has a different grip in depth.
  if (p.id === 'val_kovacs') return receiveSocket({ kind: 'catch', start: s.live }, s, across, dir, 0);
  const e = Math.max(0, Math.min(1, (Math.abs(across) - .65) / .33));
  return { x: 24 * e * e * (3 - 2 * e), y: -61 };
}
