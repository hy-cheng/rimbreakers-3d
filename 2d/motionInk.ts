import type { MatchState, PlayerState } from '../../sim/types';
import type { Pose } from '../cartoonRig';
import type { CourtCamera } from '../court';
import { clamp, ink, teamColor, paper, type Ctx } from './ink';
import { broadcastColor, teamUniform } from './teamUniform';
import { armExposure } from './armContinuity';

const reduced = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : undefined;

// Cache feathered masks so the live pass never filters the court or sprite.
const masks = new Map<string, HTMLCanvasElement>();
function exposure(color: string, torso: boolean) {
  const key = torso ? 'body:' + color : color;
  const cached = masks.get(key);
  if (cached) return cached;
  const tile = document.createElement('canvas');
  tile.width = 128;
  tile.height = 64;
  const ctx = tile.getContext('2d')!;
  const across = ctx.createLinearGradient(0, 0, 0, 64);
  for (let i = 0; i <= 16; i++) {
    const alpha = Math.round(255 * (1 - (i / 8 - 1) ** 2) ** 4);
    across.addColorStop(i / 16, color + alpha.toString(16).padStart(2,'0'));
  }
  ctx.fillStyle = across;
  ctx.fillRect(0, 0, 128, 64);
  const along = ctx.createLinearGradient(0, 0, 128, 0);
  // Feather the leading edge inside the jersey, not ahead of the runner.
  along.addColorStop(torso ? .12 : 0, '#0000');
  along.addColorStop(torso ? .15 : .07, '#0009');
  along.addColorStop(.16, '#000F');
  along.addColorStop(.38, torso ? '#000E' : '#000A');
  along.addColorStop(.68, torso ? '#0006' : '#0003');
  along.addColorStop(1, '#0000');
  ctx.globalCompositeOperation = 'destination-in';
  ctx.fillStyle = along;
  ctx.fillRect(0, 0, 128, 64);
  masks.set(key, tile);
  return tile;
}

function blur(c: Ctx, x: number, y: number, ux: number, uy: number,
  length: number, width: number, color: string, opacity: number, torso = false) {
  c.save();
  c.transform(ux, uy, -uy, ux, x, y);
  c.globalAlpha = opacity;
  c.drawImage(exposure(color, torso), -length * .16, -width, length, 2 * width);
  c.restore();
}

const ends = ['left', 'right', 'front', 'rear'] as const;

// The rig only supplies shutter endpoints on consecutive drawings with
// matching view and action. Nothing is accumulated across paint passes.
export function drawMotionInk(c: Ctx, cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose) {
  if (reduced?.matches || !a.illustrated || s.paused || s.freeze || p.stun || p.down ||
      (a.action !== 'run' && a.action !== 'dribble' && a.action !== 'guard' && a.action !== 'cross')) return;
  const speedMps = Math.hypot(p.vx, p.vy);
  const turbo = !p.exhausted && speedMps > 4.5 && (a.action === 'run' || a.action === 'dribble')
    ? (a.turboWeight ?? 0) * clamp((speedMps - 2.65) / 2.25) : 0;
  const previous = a.shutter;
  if (!previous && !turbo) return;
  const alpha = c.globalAlpha;
  c.save();
  c.translate(a.x, a.y);
  c.scale(a.scale, a.scale);
  if (turbo) {
    // Project the player's velocity in this camera, excluding camera pan.
    const root = cam.project(p.x, p.y);
    const tail = cam.project(p.x - p.vx * .12, p.y - p.vy * .12);
    const dx = tail.x - root.x, dy = tail.y - root.y;
    const distance = Math.hypot(dx, dy);
    if (distance > .01) {
      const ux = dx / distance, uy = dy / distance;
      const burst = turbo * clamp(distance / (13 * a.scale));
      // Follow the painted hip-to-shoulder line. Each layer starts under
      // the current sprite, even on a cut or camera turn.
      const depth = uy * uy;
      const sin = Math.sin(a.lean), cos = Math.cos(a.lean);
      const chest = a.spine?.chest ?? 0, height = 22 * (a.spine?.height ?? 1);
      const dxBody = (chest * cos + height * sin) * a.dir * (1 + .6 * a.squish);
      const dyBody = (chest * sin - height * cos) * (1 - a.squish);
      const hip = a.hip * (1 - a.squish);
      const length = (14 + 62 * burst) * (1 - .26 * depth);
      const tint = broadcastColor(p.team) ?? teamUniform(p.team)?.primary ?? teamColor(p.team);
      // Fade in with court speed, independent of the trail's dimensions.
      const strength = alpha * burst * .85 * clamp(speedMps - 4.5);
      blur(c, dxBody * .72, hip + dyBody * .72, ux, uy, length * .88, 19, tint, strength * .55, true);
      blur(c, dxBody * .16, hip + dyBody * .16, ux, uy, length, 20, tint, strength * .72, true);
      blur(c, dxBody * .42, hip + dyBody * .42, ux, uy, length * .94, 13, '#FFFFFF', strength * .34, true);
    }
  }
  if (previous) {
    const sx = a.dir * (1 + .6 * a.squish), sy = 1 - a.squish;
    for (const key of ends) {
      const foot = key === 'left' || key === 'right';
      const arm = !foot ? armExposure(a, key === 'rear') : undefined;
      const now = arm?.arm ?? a[key], old = arm?.prior ?? previous[key];
      if (foot && now[3] > -8) continue;
      const dx = (old[2] - now[2]) * sx * previous.exposure;
      const dy = (old[3] - now[3]) * sy * previous.exposure;
      const speed = Math.hypot(dx, dy);
      if (speed <= 1.55 || speed >= 8) continue;
      const strength = alpha * clamp((speed - 1.55) / 2.1) * clamp(8 - speed);
      const ux = dx / speed, uy = dy / speed;
      const x = now[2] * sx, y = now[3] * sy;
      const length = (foot ? 9 : 7) + speed * 2.5;
      blur(c, x, y, ux, uy, length, foot ? 10 : 8, ink, .36 * strength);
      blur(c, x, y, ux, uy, length * .94, foot ? 6 : 4.5, paper, .34 * strength);
    }
  }
  c.restore();
}
