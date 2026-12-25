import { EWebAction, PlayPhase, WebActionFlags, type MatchState, type PlayerState } from '../../../sim/types';
import type { CourtCamera, ProjectedPoint } from '../../court';
import { launchLaneOpen, type PassGrip } from './longPass';

// Only a high, lateral dribble pocket can seed a pass with no gather drawing.
const pockets = new WeakMap<PassGrip, { id: string; serial: number }>();
export function rememberDribble(g: PassGrip, s: MatchState) {
  const p = s.players[s.owner];
  if (p?.actionId === EWebAction.Dribble && g.cam.getCameraMode() === '2k' &&
      s.ballZ >= .85 && Math.abs(g.x) > 16 && g.y < -24 &&
      !p.crossAge && !p.air && !p.hold && !p.lay && !p.stun && !p.down &&
      !s.ultimate && !s.oop && !s.blocked && !s.freeze && !s.paused)
    pockets.set(g, { id: p.id, serial: p.actionSerial });
}

export interface DirectChest {
  grip: PassGrip; serial: number; partner: number; receiver: string;
  live: number; elapsed: number;
}

const active = new WeakMap<CourtCamera, DirectChest>();

export function directChestActive(cam: CourtCamera, p: PlayerState, s: MatchState): boolean {
  const d = active.get(cam);
  return !!d && d.live === s.live && d.elapsed === s.playElapsed && p.index === s.owner &&
    s.owner === d.grip.owner && p.id === pockets.get(d.grip)?.id && p.actionSerial === d.serial &&
    p.actionPartner === d.partner && s.players[d.partner]?.id === d.receiver && !!openPass(cam,s);
}

export function clearDirectChest(cam: CourtCamera) {
  active.delete(cam);
}

function openPass(cam: CourtCamera, s: MatchState) {
  const p = s.players[s.owner];
  return s.phase === PlayPhase.Pass && cam.getCameraMode() === '2k' &&
    !s.paused && !s.freeze && !s.ultimate && !s.oop && !s.blocked && !s.rimHit &&
    p?.actionId === EWebAction.PassChest && p.pose === 'OB_Pass_Chest' &&
    (p.actionFlags & WebActionFlags.ReleasePassed) && launchLaneOpen(s);
}

export function directChest(g: PassGrip | undefined, cam: CourtCamera, s: MatchState, wristX: number) {
  if (!g || g.cam !== cam || g.owner !== s.owner || !pockets.has(g) || !openPass(cam,s)) return;
  const prior = pockets.get(g)!, p = s.players[s.owner], q = s.players[p.actionPartner];
  const elapsed = s.playElapsed ?? 0, dt = s.live - g.live;
  if (p.id !== prior.id || ((p.actionSerial-prior.serial) & 65535) !== 1 ||
      elapsed <= 0 || elapsed > .07 || dt < elapsed-.001 || dt > .075 ||
      (s.playDuration ?? 0) < .23 || q.stun || q.down) return;
  const root = cam.project(p.x,p.y,p.z), target = cam.project(q.x,q.y,q.z);
  // The fallback wrist is on the opposite side to both the last hand and target.
  if ((wristX-root.x)*g.x >= 0 || (target.x-root.x)*g.x <= 0) return;
  return { grip: g, serial: p.actionSerial, partner: p.actionPartner, receiver: q.id, live: s.live, elapsed };
}

export function placeDirectChest(d: DirectChest, cam: CourtCamera, s: MatchState, b: ProjectedPoint) {
  const p = s.players[s.owner], t = s.playElapsed ?? 0, g = d.grip;
  if (t >= .16 || cam !== g.cam || g.owner !== s.owner || !openPass(cam,s) || p.id !== pockets.get(g)?.id ||
      p.actionSerial !== d.serial || p.actionPartner !== d.partner || s.players[d.partner]?.id !== d.receiver ||
      s.live < d.live || s.live-d.live > .08 || t < d.elapsed || (s.live === d.live && t !== d.elapsed))
    return false;
  d.live = s.live;
  d.elapsed = t;
  active.set(cam,d);
  const root = cam.project(p.x,p.y,p.z);
  // Lift outside the recovering hand before turning into the passing lane.
  const u = Math.max(0, (t-.055)/.105);
  b.x += (root.x+g.x*root.scale-b.x)*(1-u*u*(3-2*u));
  b.y += (root.y+g.y*root.scale-b.y)*Math.max(0,1-t/.09)**2;
  return true;
}
