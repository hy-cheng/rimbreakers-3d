import type { MatchState, PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import { clamp, ink, lime, teamColor, type Ctx } from './ink';
import { broadcastColor, teamUniform } from './teamUniform';

import { attached } from './ball';
import { shortName } from '../shortName';
import { floorRole, type Role } from '../../courtRoles';

const sheet = new Image();
sheet.src = new URL('../../courtRoles.png', import.meta.url).href;
const scorerBadge = new Image();
scorerBadge.src = new URL('../../scorerBadge.svg', import.meta.url).href;
const decals = new Map<string, HTMLCanvasElement>();
let exhaustionGlow: CanvasGradient | undefined;

function floorDecal(role: Role, color: string) {
  const key = role.column + color;
  const cached = decals.get(key);
  if (cached) return cached;
  if (!sheet.naturalWidth) return;
  const tile = document.createElement('canvas');
  tile.width = tile.height = 192;
  const ctx = tile.getContext('2d')!;
  ctx.drawImage(sheet, role.column * 192, 0, 192, 192, 0, 0, 192, 192);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 192, 192);
  if (decals.size >= 72) decals.clear();
  decals.set(key, tile);
  return tile;
}

export function drawRoleBadge(c: Ctx, role: Role, x: number, y: number, size: number) {
  const badge = role.role === 'Scorer' && scorerBadge.naturalWidth ? scorerBadge : floorDecal(role, role.color);
  if (badge) c.drawImage(badge, x, y - size / 2, size, size);
}

export function drawArchetypeDisc(c: Ctx, cam: CourtCamera, p: PlayerState, s: MatchState, showName = true) {
  const role = floorRole(p,s);
  const empty = p.fuel <= 0;
  const color = broadcastColor(p.team) ?? teamUniform(p.team)?.primary ?? teamColor(p.team);
  const decal = role && floorDecal(role, color);
  // The selected player's Turbo gauge stays visible through turnovers.
  const local = s.human >= 0 && s.selected === p.index;
  const floor = cam.project(p.x, p.y);
  if (floor.scale <= 0) return;
  const scale = Math.max(0.5, floor.scale * (local ? 0.98 : 0.86));
  // Project the ground tangent toward the camera, keeping the mark upright
  // through possession changes and legible at the far end of the court.
  const right = cam.lens.matrixWorld.elements;
  const near = cam.project(p.x - right[2] * 0.5, p.y + right[0] * 0.5);
  const unit = 21 * floor.scale;
  const tilt = clamp((near.y - floor.y) / unit, 0.38, 0.85);
  const skew = clamp((near.x - floor.x) / unit, -0.45, 0.45);
  c.save();
  c.transform(scale, 0, scale * skew, scale * tilt, floor.x, floor.y);
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = 'high';
  const handler = s.players[s.owner];
  const locking = p.lockdownDrain && handler && handler.team !== p.team;
  const opacity = c.globalAlpha;
  if (empty) {
    // The decal and plain ring both end at radius 34 in floor space.
    if (!exhaustionGlow) {
      exhaustionGlow = c.createRadialGradient(0, 0, 33, 0, 0, 39);
      exhaustionGlow.addColorStop(0, '#FF353D00');
      exhaustionGlow.addColorStop(.27, '#FF353D');
      exhaustionGlow.addColorStop(.55, '#FF353D77');
      exhaustionGlow.addColorStop(1, '#FF353D00');
    }
    c.globalAlpha = opacity * (.41 + .16 * Math.cos(s.live * Math.PI * 1.6));
    c.fillStyle = exhaustionGlow;
    c.fillRect(-39, -39, 78, 78);
  }
  c.globalAlpha = opacity * .7;
  if (decal) c.drawImage(decal, -35, -35, 70, 70);
  else {
    c.beginPath();
    c.arc(0, 0, 32, 0, Math.PI * 2);
    c.strokeStyle = color;
    c.lineWidth = 3.5;
    c.stroke();
  }
  c.globalAlpha = opacity;
  if (locking) {
    // Undo the ring's skew and tilt so the tip tracks the handler's feet.
    const target = cam.project(handler.x, handler.y);
    const dy = (target.y - floor.y) / tilt;
    const dx = target.x - floor.x - skew * dy;
    if (dx * dx + dy * dy > 1) {
      c.save();
      c.rotate(Math.atan2(dy, dx));
      c.beginPath();
      c.moveTo(32, -14);
      c.lineTo(50, 0);
      c.lineTo(32, 14);
      c.lineTo(40, 0);
      c.closePath();
      c.globalAlpha *= .64;
      c.fillStyle = '#EE202B';
      c.fill();
      c.restore();
    }
  }
  if (local) {
    // The near edge reads left to right as the controlled player's Turbo gauge.
    const fuel = clamp(p.fuel / Math.max(1, p.maxFuel));
    c.lineCap = 'round';
    c.beginPath();
    c.arc(0, 0, 38, Math.PI * 0.84, Math.PI * 0.16, true);
    c.strokeStyle = ink;
    c.lineWidth = 6;
    c.stroke();
    if (fuel > 0) {
      c.beginPath();
      c.arc(0, 0, 38, Math.PI * 0.84, Math.PI * (0.84 - 0.68 * fuel), true);
      c.strokeStyle = fuel < 0.2 ? '#FF5537' : lime;
      c.lineWidth = 3.5;
      c.stroke();
    }
  }
  c.restore();

  // Keep the lettering upright below the projected disc or local Turbo arc.
  if (showName && p.index === s.owner && attached(s)) {
    const size = Math.max(12.5, clamp(20 * scale, 14, 23) * cam.floorNameScale);
    const y = floor.y + (local ? 41 : empty ? 39 : 34) * scale * tilt + 3;
    const name = shortName(p);
    c.save();
    c.font = '900 ' + size + 'px "Big Shoulders", sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'top';
    c.lineJoin = 'round';
    c.lineWidth = size * .16;
    c.strokeStyle = ink;
    c.fillStyle = color;
    c.strokeText(name, floor.x, y);
    c.fillText(name, floor.x, y);
    c.restore();
  }
}
