import { ballScale } from './ballSize';
import type { MatchState } from '../../sim/types';
import type { CourtCamera, ProjectedPoint } from '../court';

const impact = .67;
const rimHeight = 3.05;
// The drawn ball is 11 sprite units in radius at 42 units per metre.
const radius = 11 * ballScale / 42;

// Project a bank without changing the simulation's scoring or rebound point.
// ShotPoint moves linearly in plan view until the miss correction at u=.84.
export function bankShot(cam: CourtCamera, s: MatchState, release: ProjectedPoint,
  raw: ProjectedPoint): ProjectedPoint {
  if (!s.playDuration || s.playElapsed == null || s.blocked) return raw;
  const u = s.playElapsed / s.playDuration;
  if (u <= 0) return release;
  if (u >= 1) return raw;
  const dir = s.team ? -1 : 1;
  const rim = dir * (s.courtLen / 2 - s.rimInset);
  // GLB Goal_placed / SA_Glass inner face, or the Canvas fallback pane.
  const glass = rim + dir * ((cam.arenaVisible ? .398 : .45) - radius);
  // Remove the late miss vector before reconstructing the point on the glass.
  // Otherwise the lateral bank target itself drifts toward the rebound.
  const miss = s.hasRebound ? Math.max(0, (u - .84) / .16) : 0;
  const deflect = miss * miss * (3 - 2 * miss);
  const dx = s.reboundX - rim;
  const dy = s.reboundY;
  const length = Math.hypot(dx, dy);
  const spread = length > 0 ? .315 * deflect / length : 0;
  const bankY = Math.max(-.32, Math.min(.32, (s.ballY - dy * spread) * (1 - impact) / (1 - u)));

  if (u < impact) {
    const t = u / impact;
    const target = cam.project(glass, bankY, rimHeight + .5);
    // Interpolate in camera depth, not linear pixels. The ball leaves the
    // actual hand, including mirrored and underhand release offsets.
    const scale = target.scale * ballScale;
    const f = t * release.scale / (t * release.scale + (1 - t) * scale);
    const size = release.scale + (scale - release.scale) * f;
    const rise = Math.max(0, (release.y - target.y) * ballScale / (42 * size));
    // Reach the glass on the descending side of the arc.
    const lift = (rise + .51) * t * (1 - t);
    return {
      x: release.x + (target.x - release.x) * f,
      y: release.y + (target.y - release.y) * f - lift * 42 * size / ballScale,
      scale: size,
    };
  }

  const t = (u - impact) / (1 - impact);
  // Reverse the normal velocity on contact. Match the game's late miss
  // correction (Match::Travel, LooseRace) without reversing back upcourt.
  const p = cam.project(glass + (rim - glass) * t + dx * spread,
    bankY * (1 - t) + dy * spread,
    rimHeight + .5 - .25 * t * (1 + t) + .135 * deflect);
  p.scale *= ballScale;
  return p;
}
