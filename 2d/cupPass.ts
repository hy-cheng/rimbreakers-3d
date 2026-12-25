import { EWebAction, PlayPhase, WebActionFlags, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';

interface Cup {
  slot: number; id: string; team: number; at: number; serial: number;
  seen: number; peer?: number; target?: string; age?: number; elapsed?: number;
}
const cups = new WeakMap<CourtCamera, Cup>();

// Call only after the actual rear-facing cup has been painted.
export function seatCup(cam: CourtCamera, p: PlayerState, s: MatchState) {
  cups.set(cam, { slot: p.index, id: p.id, team: p.team, at: s.live, seen: s.live, serial: p.actionSerial });
}

// Observe the transition before the originating strip state is cleared.
// Retain only a consecutive chest action by the same passer.
export function watchCupPass(cam: CourtCamera, s: MatchState) {
  const k = cups.get(cam);
  if (!k) return;
  const p = s.players[s.owner];
  const stop = () => { cups.delete(cam); };
  if (!p || s.owner !== k.slot || p.id !== k.id || p.team !== k.team || s.team !== k.team ||
      cam.getCameraMode() !== '2k' || s.freeze || s.paused || s.blocked || s.ultimate ||
      s.oop || p.air || p.down || p.stun || p.lay || p.crossAge || p.z > .045 ||
      s.live < k.seen || s.live-k.seen > .085 || s.live-k.at > .22) return stop();
  if (p.actionId === EWebAction.Dribble && k.peer === undefined &&
      s.phase === PlayPhase.Carry && p.actionSerial === k.serial) return;
  const target = s.players[p.actionPartner];
  if (p.actionId !== EWebAction.PassChest || ((p.actionSerial-k.serial)&65535) !== 1 ||
      !target || target.index === p.index || target.team !== p.team ||
      (k.peer !== undefined && (p.actionPartner !== k.peer || target.id !== k.target)) ||
      (k.age !== undefined && (p.actionAge < k.age || (s.live === k.seen && p.actionAge !== k.age)))) return stop();
  if (s.phase === PlayPhase.Pass) {
    const t = s.playElapsed;
    if (s.actor !== p.index || !(p.actionFlags & WebActionFlags.ReleasePassed) ||
        t === undefined || t < 0 || t > 4/60+.00001 ||
        (k.elapsed !== undefined && (t < k.elapsed || (s.live === k.seen && t !== k.elapsed))) ||
        cam.getDepth(target.x,target.y,0) >= cam.getDepth(p.x,p.y,0)) return stop();
    k.elapsed = t;
  } else if (s.phase !== PlayPhase.Carry || k.elapsed !== undefined ||
             (p.actionFlags & WebActionFlags.ReleasePassed)) return stop();
  k.peer = p.actionPartner;
  k.target = target.id;
  k.age = p.actionAge;
  k.seen = s.live;
}

export function cupPassDepth(cam: CourtCamera, s: MatchState, depth: number): number {
  const k = cups.get(cam);
  if (!k || k.seen !== s.live || k.elapsed === undefined) return depth;
  watchCupPass(cam,s);
  if (!cups.has(cam)) return depth;
  const p = s.players[k.slot];
  return Math.min(depth,cam.getDepth(p.x,p.y,p.z)-.001);
}
