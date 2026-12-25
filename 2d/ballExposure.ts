import type { MatchState } from '../../sim/types';
import type { CourtCamera, ProjectedPoint } from '../court';
import { clamp, type Ctx } from './ink';

interface Sample {
  time: number; mode: string; owner: number; x: number; y: number;
  dx: number; dy: number; amount: number;
}
const samples = new WeakMap<CourtCamera, Sample>();
const reduced = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : undefined;

// Paint a short exposure behind the sharp ball. Exclude cuts, floor
// contacts and skipped frames so a stale position cannot leave a trail.
export function ballExposure(c: Ctx, cam: CourtCamera, s: MatchState, b: ProjectedPoint) {
  if (reduced?.matches || s.freeze || s.paused || s.rimHit || s.ballZ < .18) {
    samples.delete(cam);
    return;
  }
  const mode = cam.getCameraMode();
  const last = samples.get(cam);
  if (!last || last.mode !== mode || last.owner !== s.owner || last.time > s.live || s.live - last.time > .035) {
    samples.set(cam, { time:s.live, mode, owner:s.owner, x:b.x, y:b.y, dx:0, dy:0, amount:0 });
    return;
  }
  const dt = s.live - last.time;
  if (dt > 0) {
    const dx = last.x - b.x, dy = last.y - b.y;
    const dist = Math.hypot(dx, dy);
    const speed = dist / (60 * dt * b.scale);
    const exposure = Math.min(1 / (120 * dt), 9 * b.scale / Math.max(dist, .01));
    last.dx = dx * exposure;
    last.dy = dy * exposure;
    last.amount = clamp((speed - 5) / 8) * clamp((28 - speed) / 7);
    last.x = b.x;
    last.y = b.y;
    last.time = s.live;
  }
  if (!last.amount || last.x !== b.x || last.y !== b.y) return;
  const alpha = c.globalAlpha * last.amount;
  c.save();
  c.fillStyle = '#DF7435';
  for (let i = 1; i <= 4; i++) {
    c.globalAlpha = alpha * (.18 - i * .027);
    c.beginPath();
    c.arc(b.x + last.dx * i / 4, b.y + last.dy * i / 4, 11 * b.scale, 0, 2 * Math.PI);
    c.fill();
  }
  c.restore();
}
