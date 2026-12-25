import { EWebAction, PlayPhase, type PlayerState, type MatchState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { Leg, Point } from './body';

type Transfer = { live: number; serial: number; face: number; partner?: number };
const transfers = new WeakMap<CourtCamera, Transfer>();
const support = new WeakSet<Leg>();

// Carry the facing of Dani's stationary between-the-legs take through the
// immediate chest pass. A brief dribble may be skipped at the pose cadence.
export function betweenPass(cam: CourtCamera, p: PlayerState, s: MatchState) {
  if (p.id !== 'dani_reyes') return false;
  const prev = transfers.get(cam);
  transfers.delete(cam);
  if (cam.getCameraMode?.() !== 'sideline' || p.air || p.z || p.stun || p.down ||
      s.blocked || s.oop || s.ultimate || s.team !== p.team || Math.hypot(p.vx, p.vy) > .8) return false;
  const carrying = s.phase === PlayPhase.Carry && s.owner === p.index;
  if (carrying && p.actionId === EWebAction.Crossover_R && p.pose === 'OB_Between_R') {
    transfers.set(cam, { live: s.live, serial: p.actionSerial, face: p.faceX });
    return false;
  }
  if (!prev || s.live < prev.live || s.live - prev.live > .085 || prev.face * p.faceX < .35) return false;
  if (carrying && p.actionId === EWebAction.Dribble && p.actionSerial === prev.serial + 1 &&
      p.actionAge < .29 && prev.partner === undefined) {
    prev.live = s.live;
    transfers.set(cam, prev);
    return false;
  }
  if (p.actionId !== EWebAction.PassChest || p.pose !== 'OB_Pass_Chest' || p.actionSerial !== prev.serial + 2 ||
      p.actionPartner === p.index || s.players[p.actionPartner]?.team !== p.team ||
      (prev.partner !== undefined && prev.partner !== p.actionPartner) ||
      (s.phase !== PlayPhase.Pass && s.phase !== PlayPhase.Carry) ||
      (s.owner !== p.index && s.owner !== p.actionPartner)) return false;
  prev.partner = p.actionPartner;
  prev.live = s.live;
  transfers.set(cam, prev);
  return true;
}

export function markBetweenBase(a: { left: Leg; right: Leg }) {
  support.add(a.left);
  support.add(a.right);
}

// The front-view pass opens both soles toward one sideline. Project from
// the actual painted collar so the trailing leg bends toward its own toe.
export function betweenKnee(leg: Leg, knee: Point, ankle: Point, side: number, hip: number, twist: number, lateral: number) {
  if (lateral <= .14 || !support.has(leg)) return;
  const hx = side * 23 * .225 * twist, hy = hip + 1, dy = ankle[1] - hy;
  if (dy > 12) knee[0] = Math.max(knee[0], hx + (ankle[0] - hx) * (knee[1] - hy) / dy + 2.8);
}
