import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../../sim/types';
import type { CourtCamera, ProjectedPoint } from '../../court';
import { facing } from '../ball';

export function longPass(s: MatchState): boolean {
  const p = s.players[s.owner];
  return s.phase === PlayPhase.Pass && !s.ultimate && !s.oop &&
    p?.actionId === EWebAction.PassChest &&
    (p.pose === 'OB_Pass_Whip' || p.pose === 'OB_Pass_Baseball');
}

// A tip can end flight before we ever see a change of possession. Keep the
// original launch in traffic and when the previous 160 ms correction could
// still be visible on the last free sample.
export function clearLaunch(s: MatchState, dt: number): boolean {
  if (!longPass(s) || (s.playDuration ?? 0) - (s.playElapsed ?? 0) <= .16 + dt) return false;
  return launchLaneOpen(s);
}

export function launchLaneOpen(s: MatchState): boolean {
  const p = s.players[s.owner], q = s.players[p.actionPartner];
  if (!q || q.team !== p.team || p.down || p.stun || s.message === 'PASS TIP') return false;
  const dx = q.x - p.x, dy = q.y - p.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 1) return false;
  const length = Math.min(dist, 3.6);
  for (const d of s.players) {
    if (d.team === p.team || d.down || d.actionId === EWebAction.DefenderBite) continue;
    const x = d.x - p.x, y = d.y - p.y;
    const along = Math.max(0, Math.min(length, (x*dx + y*dy)/dist));
    if (Math.hypot(x - dx*along/dist, y - dy*along/dist) < 1) return false;
  }
  return true;
}

export interface PassGrip {
  cam: CourtCamera; owner: number; high: boolean; live: number; x: number; y: number;
  rearWhip?: { serial: number; partner: number };
}
export type ReleaseGrip = PassGrip & { serial: number; partner: number };

// A new action serial may begin at release. Remember the last actual pocket
// relative to the passer, then validate the new serial through flight.
export function gripAt(cam: CourtCamera, s: MatchState, b: ProjectedPoint): PassGrip {
  const p = s.players[s.owner];
  const root = cam.project(p.x, p.y, p.z);
  return { cam, owner: s.owner, high: p.pose === 'OB_Pass_Baseball', live: s.live,
    x: (b.x - root.x) / root.scale, y: (b.y - root.y) / root.scale };
}

export function stillPassing(g: ReleaseGrip, cam: CourtCamera, s: MatchState) {
  const p = s.players[s.owner];
  return longPass(s) && g.owner === s.owner && g.cam === cam &&
    g.serial === p.actionSerial && g.partner === p.actionPartner && s.message !== 'PASS TIP' &&
    !p.stun && !p.down && s.players[g.partner]?.team === p.team;
}

export function leaveGrip(g: ReleaseGrip, cam: CourtCamera, s: MatchState, b: ProjectedPoint) {
  const p = s.players[s.owner];
  const baseball = p.pose === 'OB_Pass_Baseball';
  const age = s.live - g.live;
  if (age <= 0 || age >= (baseball ? .16 : .09)) return;
  const root = cam.project(p.x, p.y, p.z);
  const x = root.x + root.scale*g.x, y = root.y + root.scale*g.y;
  if (baseball) {
    // At 15 Hz the first sample can be three ticks beyond release.
    const elapsed = s.playElapsed ?? age;
    if (elapsed <= 0 || elapsed >= .1) return;
    const q = s.players[g.partner];
    const target = cam.project(q.x, q.y, q.z + 1.4);
    const axis = (target.x - x) / Math.max(1, Math.hypot(target.x - x, target.y - y));
    const t = elapsed / .1, u = t*t*t*(4 - 3*t);
    const highFront = g.high && facing(cam, p).depth > .33;
    const reach = (highFront ? -10 : 9) * root.scale * (1 - (1-t)**5);
    b.x += (x + axis*root.scale*(highFront ? 8 : 24)*t - b.x)*(1-u);
    b.y += (y - reach - b.y)*(1-u);
    return;
  }
  const weight = (1 - age / .09)**2;
  b.x += (x - b.x)*weight;
  b.y += (y - b.y)*weight;
}

// Height can sort a raised pass over the back of the thrower's jersey.
export function farBaseball(cam: CourtCamera, p: PlayerState, s: MatchState) {
  if (s.owner !== p.index || cam.getCameraMode() !== 'sideline' ||
      (s.phase !== PlayPhase.Carry && s.phase !== PlayPhase.Pass) ||
      p.actionId !== EWebAction.PassChest || p.pose !== 'OB_Pass_Baseball' ||
      s.ultimate || s.oop || s.blocked || s.rimHit || p.down || p.stun || s.message === 'PASS TIP') return false;
  const q = s.players[p.actionPartner];
  if (!q || q.team !== p.team) return false;
  const from = cam.getDepth(p.x, p.y, 0), to = cam.getDepth(q.x, q.y, 0);
  return to - from < -.57 * Math.hypot(q.x - p.x, q.y - p.y);
}
