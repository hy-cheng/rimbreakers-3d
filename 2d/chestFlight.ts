import { EWebAction, PlayPhase, WebActionFlags, type MatchState } from '../../sim/types';
import type { CourtCamera, ProjectedPoint } from '../court';
import { actorScale } from './ball';
import { clamp } from './ink';
import { carriedChest } from './carryToChest';
import { launchLaneOpen, type PassGrip } from './moves/longPass';

export interface ChestFlight {
  mode: ReturnType<CourtCamera['getCameraMode']>;
  owner: number; passer: string; serial: number;
  partner: number; receiver: string; dir: number;
  live: number; elapsed: number;
}

export function chestFlight(g: PassGrip | undefined, cam: CourtCamera, s: MatchState): ChestFlight | undefined {
  const p = s.players[s.owner], elapsed = s.playElapsed ?? 0;
  if (!g || g.cam !== cam || g.owner !== s.owner || s.live <= g.live || s.live - g.live > .08 ||
      !p || elapsed <= 0 || elapsed > .07 || (s.playDuration ?? 0) <= .25 ||
      !carriedChest(cam, p, s) || !launchLaneOpen(s)) return;
  const q = s.players[p.actionPartner], a = cam.project(p.x, p.y, p.z);
  const target = cam.project(q.x, q.y, 0), dir = Math.sign(g.x);
  if ((target.x - a.x)*dir < 36*a.scale*actorScale(p)) return;
  return { mode: cam.getCameraMode(), owner: p.index, passer: p.id, serial: p.actionSerial,
    partner: q.index, receiver: q.id, dir, live: s.live, elapsed };
}

// Rejoin the unmodified trajectory before the receiver.
export function placeChest(v: ChestFlight, cam: CourtCamera, s: MatchState, b: ProjectedPoint): boolean {
  const p = s.players[s.owner], q = s.players[v.partner], t = s.playElapsed ?? 0;
  if (s.phase !== PlayPhase.Pass || s.owner !== v.owner || !p || !q ||
      p.id !== v.passer || q.id !== v.receiver || p.actionSerial !== v.serial ||
      p.actionId !== EWebAction.PassChest || p.pose !== 'OB_Pass_Chest' ||
      !(p.actionFlags & WebActionFlags.ReleasePassed) || p.actionPartner !== v.partner ||
      s.blocked || s.rimHit || s.ultimate || s.oop || s.paused || s.freeze ||
      p.down || p.stun || q.stun || q.down || cam.getCameraMode() !== v.mode ||
      s.live < v.live || s.live-v.live > .08 || t < v.elapsed ||
      (s.live === v.live && t !== v.elapsed) || t >= .16 || !launchLaneOpen(s)) return false;
  v.live = s.live;
  v.elapsed = t;
  const a = cam.project(p.x,p.y,p.z), k = actorScale(p)*a.scale, side = v.mode === 'sideline';
  const w = clamp((t-.025)/.135), z = w*w*(3-2*w);
  b.x += v.dir*k*(side ? 40 : 26)*(1-t/.16);
  b.y = (a.y-k*(55+t*(side ? 185 : 324)))*(1-z)+b.y*z;
  return true;
}
