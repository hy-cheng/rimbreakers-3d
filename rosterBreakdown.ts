import type { MatchState } from '../sim/types';
import { clamp, gold, ink, lime, paper, teamColor } from './2d/ink';
import { drawRoleBadge } from './2d/archetypeDisc';

import { floorRole, playerRoles } from '../courtRoles';

const cues: Record<string, string> = {
  Highflyer: 'Cut for lobs',
  Lockdown: 'Pressure the ball',
  Shooter: 'Space for threes',
  'Rim Protector': 'Contest at the rim',
  Playmaker: 'Feed cutters',
  'Ball Hawk': 'Jump passing lanes',
  Screener: 'Set picks',
  Powerhouse: 'Finish through contact',
  Scorer: 'Attack one-on-one',
};

export function drawRosterBreakdown(
  c: CanvasRenderingContext2D, w: number, h: number, s: MatchState, hudBottom: number,
): void {
  const top = Math.max(72, hudBottom + 4);
  const bottom = h - (h <= 450 ? Math.ceil(h * 0.13) + 6 : 66);
  const width = Math.min(880, w - 16);
  const height = Math.min(104 + s.teamSize * 86, bottom - top);
  if (width < 1 || height < 1) return;

  const scale = Math.min(1, height / (74 + 58 * s.teamSize), width / 720);
  const pad = Math.round(5 + 9 * scale);
  const col = (width - 3 * pad) / 2;
  const title = Math.round(height * 0.17);
  const header = Math.round(height * 0.12);
  const row = (height - title - header - pad) / s.teamSize;
  const meter = Math.round(col * 0.23);
  const badge = Math.max(0, Math.min(row - 6, col * 0.18));
  const textWidth = col - meter - 3 * pad - badge;
  const compact = textWidth < 150;

  c.save();
  c.translate(Math.round((w - width) / 2), Math.round(top + (bottom - top - height) / 2));
  c.textBaseline = 'middle';
  function rect(x: number, y: number, dx: number, dy: number, color: string) {
    c.fillStyle = color;
    c.fillRect(x, y, dx, dy);
  }
  function label(value: string, x: number, y: number, room: number, size: number,
                 color: string, right = false, display = false) {
    c.font = display ? `900 ${size}px "Big Shoulders", sans-serif`
      : `700 ${size}px "Tomorrow", sans-serif`;
    c.textAlign = right ? 'right' : 'left';
    c.fillStyle = color;
    c.fillText(value, x, y, room);
  }

  rect(0, 0, width, height, ink);
  rect(0, 0, width, 3, gold);
  label('PAUSED  /  ROSTER', pad, title / 2 + 2, width * 0.36, Math.min(32, title * 0.73), gold, false, true);
  label('Release Shift / RT to recover Turbo.', width - pad, title / 2 + 2,
    width * 0.59, Math.min(10 + 7 * scale, title * 0.55), paper, true);

  for (const team of [0, 1]) {
    const x = pad + team * (col + pad);
    const color = teamColor(team);
    const right = x + col - pad;
    const mid = title + header / 2;
    rect(x, title, col, header, color);
    label(team ? 'AWAY' : 'HOME', x + pad, mid, col / 2, header * 0.76, ink, false, true);
    label('TURBO', right, mid, col * 0.4, Math.min(16, header * 0.58), ink, true);

    let slot = 0;
    for (const p of s.players) {
      if (p.team !== team) continue;
      const y = title + header + row * slot++;
      const list = playerRoles(p.name);
      const badgeRole = floorRole(p,s) ?? list[0];
      const role = list.map(r => r.role).join(' / ') || p.starArchetype;
      const cue = cues[role] ?? 'Find open space';
      const fraction = p.maxFuel > 0 ? clamp(p.fuel / p.maxFuel) : 0;
      const fuelColor = fraction < 0.2 ? '#FF795C' : lime;
      const selected = s.human >= 0 && p.index === s.selected;
      rect(x, y, col, row - 2, selected ? '#25334B' : '#141D30');
      if (selected) rect(x, y, 3, row - 2, gold);
      const nameY = y + row * 0.2;
      const detail = Math.min(11 + 6 * scale, row * 0.25);
      const textX = x + pad + badge;
      if (badgeRole) drawRoleBadge(c, badgeRole, x + pad / 2, y + row * 0.5, badge);
      label(p.name, textX, nameY, textWidth, Math.min(16 + 11 * scale, row * 0.35), paper, false, true);
      label(compact || list.length > 1 ? role : role + '  /  ' + cue, textX, y + row * 0.51, textWidth, detail, color);
      label('ULT  ' + p.ultName, textX, y + row * 0.79, right - textX, detail, gold);
      label(Math.round(fraction * 100) + '%', right, nameY, meter, detail + 2, fuelColor, true);
      const barY = Math.round(y + row * 0.46);
      const thickness = Math.max(3, Math.round(row * 0.08));
      rect(right - meter, barY, meter, thickness, '#44506B');
      rect(right - meter, barY, meter * fraction, thickness, fuelColor);
    }
  }
  c.restore();
}
