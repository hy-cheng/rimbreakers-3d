import { EWebAction, PlayPhase, type MatchState } from '../../../sim/types';
import type { CameraMode, CourtCamera, ProjectedPoint } from '../../court';
import { facing } from '../ball';
import { clamp } from '../ink';
import type { PassGrip } from './longPass';

export type RecoveryGrip = PassGrip & { recovery?: { mode: CameraMode; serial: number } };

export interface BounceLaunch {
  cam: CourtCamera; mode: CameraMode; owner: number; peer: number;
  serial: number; target: number; live: number; elapsed: number;
  x: number; y: number; across: number;
}

export function tagRecovery(g: RecoveryGrip, s: MatchState) {
  const p = s.players[s.owner];
  if (s.phase === PlayPhase.Carry && p?.actionId === EWebAction.Dribble &&
      p.pose === 'Rebound_Catch' && !p.air && !p.z && !p.stun && !p.down &&
      !s.paused && !s.freeze && !s.ultimate && !s.oop && !s.blocked &&
      g.y < -30 && g.y > -53 && Math.abs(g.x) > 20 && Math.abs(g.x) < 39)
    g.recovery = { mode: g.cam.getCameraMode(), serial: p.actionSerial };
}

function valid(cam: CourtCamera, s: MatchState, k: BounceLaunch) {
  const p = s.players[s.owner], q = s.players[k.peer];
  const elapsed = s.playElapsed ?? -1, duration = s.playDuration ?? -1;
  return s.phase === PlayPhase.Pass && k.cam === cam && k.mode === cam.getCameraMode() &&
    s.live >= k.live && s.live - k.live <= .071 && duration > .13 && duration < .21 &&
    elapsed >= 0 && elapsed >= k.elapsed && elapsed < .065 &&
    !s.blocked && !s.rimHit && !s.paused && !s.freeze && !s.ultimate && !s.oop &&
    s.message !== 'PASS TIP' && k.owner === s.owner && p?.actionId === EWebAction.PassBounce &&
    p.pose === 'Pass_Bounce' && p.actionSerial === k.serial && p.actionPartner === k.peer &&
    !p.air && !p.z && !p.stun && !p.down && q?.actionId === EWebAction.CatchBall &&
    q.actionSerial === k.target && q.actionPartner === s.owner && q.team === p.team && !q.stun && !q.down;
}

// Only the ordinary fallback launch can inherit a low rebound pocket.
export function startBounce(g: RecoveryGrip | undefined, cam: CourtCamera, s: MatchState,
                            dx: number): BounceLaunch | undefined {
  if (!g?.recovery || s.phase !== PlayPhase.Pass || g.owner !== s.owner ||
      g.cam !== cam || g.recovery.mode !== cam.getCameraMode() ||
      !(s.live > g.live && s.live - g.live <= .071 && g.x * dx > 0)) return;
  const p = s.players[s.owner], q = p && s.players[p.actionPartner];
  if (!p || !q || ((g.recovery.serial + 1) & 0xffff) !== p.actionSerial) return;
  const k = { cam, mode: g.recovery.mode, owner: s.owner, peer: p.actionPartner,
    serial: p.actionSerial, target: q.actionSerial, live: s.live, elapsed: 0,
    x: g.x, y: g.y, across: facing(cam, p).across };
  return valid(cam, s, k) ? k : undefined;
}

// Ease from the actual last pocket into the current projected pass.
// A pass across the screen travels laterally first. Looking along the lane,
// the same push rises sooner in screen space. Leave the bounce untouched.
export function projectBounce(k: BounceLaunch, cam: CourtCamera, s: MatchState, b: ProjectedPoint) {
  if (!valid(cam, s, k)) return false;
  k.live = s.live;
  k.elapsed = s.playElapsed!;
  const p = s.players[k.owner], root = cam.project(p.x, p.y, p.z);
  const u = clamp(k.elapsed / .06666667), wide = clamp((Math.abs(k.across) - .35) / .5);
  const x = root.x + root.scale * (k.x + k.across * (21 + 4 * wide) * u);
  const y = root.y + root.scale * (k.y + 6 * wide * u);
  b.x += (x - b.x) * (1 - u ** (6 - 3 * wide));
  b.y += (y - b.y) * (1 - ((1 - wide) * (.4 * u + .6 * u * u) + wide * u ** 10));
  return true;
}
