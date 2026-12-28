import { fibaCorner, fibaRadius } from './courtLines';
import { gold } from '../2d/ink';
import { homePaintColor } from './homePaint';
import type { MatchState } from '../../sim/types';
import type { CourtCamera } from '../court';
import { type Context, type Vertex, face, halftone, ink, path, stroke, tau, teams } from './ink';

function arc(x: number, y: number, r: number, start = 0, end = tau, segments = 72): Vertex[] {
  const points: Vertex[] = [];
  for (let i = 0; i <= segments; i++) {
    const a = start + (end - start) * i / segments;
    points.push([x + r * Math.cos(a), y + r * Math.sin(a)]);
  }
  return points;
}

function rect(x0: number, y0: number, x1: number, y1: number): Vertex[] {
  return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
}

function maple(c: Context, cam: CourtCamera, l: number, w: number, unit: number) {
  const far = cam.project(0, -w).y;
  const near = cam.project(0, w).y;
  const varnish = c.createLinearGradient(0, far, 0, near);
  varnish.addColorStop(0, '#d88853');
  varnish.addColorStop(.22, '#ffcd88');
  varnish.addColorStop(.56, '#f8c47f');
  varnish.addColorStop(1, '#d28854');
  c.fillStyle = varnish;
  c.fillRect(0, far, cam.width, near - far);

  // Each row has constant perspective depth. Project its two edges once,
  // then interpolate the joints along them, keeping the grain fixed in world space.
  const stains = ['#fff8ce24', '#b14b1e12', '#fff6c517', '#a449251c', '#ffd47214'];
  const rows = Math.round(w * 6);
  c.beginPath();
  for (let i = 0; i < rows; i++) {
    const y0 = -w + 2 * w * i / rows;
    const a = cam.project(-l, y0);
    const b = cam.project(-l, y0 + 2 * w / rows);
    const u = a.scale * 42, v = b.scale * 42;
    c.moveTo(a.x, a.y);
    c.lineTo(a.x + 2 * l * u, a.y);
    for (let j = 0, x = -(i * 2.43 % 4.6); x < 2 * l; j++, x += 4.6) {
      const x0 = a.x + x * u, x1 = b.x + x * v;
      c.fillStyle = stains[(i * 3 + j * 7 + i * j) % stains.length];
      c.fillRect(x0, a.y, 4.6 * u, b.y - a.y);
      c.moveTo(x0, a.y);
      c.lineTo(x1, b.y);
      const grain = a.y + (.2 + .15 * ((j + i) % 4)) * (b.y - a.y);
      c.moveTo(x0 + .4 * u, grain);
      c.lineTo(x0 + (1 + (i + j) % 3) * u, grain);
    }
  }
  stroke(c, '#7a351d36', .72 * unit);
  for (const s of [-1, 1]) {
    // Reflected banks of overhead lamps and broken glints.
    for (const [x, width, color] of [[3, 1.8, '#fffdd22a'], [5.1, .33, '#ffffe044'],
      [9, 2.4, '#fffdd21e'], [11.65, .14, '#ffffff44']] as const) {
      face(c, cam, [[s*x,-w],[s*(x+width),-w],[s*(x+width-5),w],[s*(x-5),w]], color);
    }
    for (let j = 0; j < 12; j++) {
      const x = s * (1.2 + (j * 2.81) % 9);
      const y = ((j * 3.53 + s) % 11) - 5;
      face(c, cam, [[x,y],[x+.74,y-.06],[x+.16,y+.04]], '#fff8d765');
      if (j % 3 === 0) {
        path(c, cam, arc(x, y, .42, .8, 1.7, 8), false);
        stroke(c, '#6e342339', 1.4 * unit);
      }
    }
    c.save();
    c.globalAlpha = .15;
    face(c, cam, [[-l,s*w],[l,s*w],[l,s*(w-1.5)],[0,s*(w-.22)],[-l,s*(w-1.5)]], halftone(c));
    c.restore();
  }
}

function endZone(c: Context, cam: CourtCamera, team: 0 | 1, state: MatchState, unit: number) {
  const s = team ? -1 : 1;
  const baseline = s * cam.courtLen / 2;
  const inset = state.rimInset || 1.5;
  const rim = baseline - s * inset;
  const r = state.threeRadius || 6;
  const sweep = r === fibaRadius ? Math.asin(fibaCorner / r) : Math.acos(-Math.min(1, inset / r));
  const mid = team ? 0 : Math.PI;
  const three = arc(rim, 0, r, mid - sweep, mid + sweep, 96);
  if (r === fibaRadius) {
    three.unshift([baseline, s * fibaCorner]);
    three.push([baseline, -s * fibaCorner]);
  }
  face(c, cam, three, team ? '#6456ba12' : '#f34d2614');
  path(c, cam, three, false);
  stroke(c, '#fff1ba', 5 * unit);
  stroke(c, '#25213b', 2.7 * unit);

  const line = baseline - 4.6 * s;
  const halfKey = 2.35;
  const lane = rect(baseline, -halfKey, line, halfKey);
  c.save();
  c.globalAlpha *= .93;
  face(c, cam, lane, homePaintColor());
  c.restore();
  c.save();
  c.clip();
  for (let i = -2; i < 9; i++) {
    const x = baseline - i * s * .88;
    face(c, cam, [[x,-halfKey],[x-.39*s,-halfKey],[x-2.8*s,halfKey],[x-2.41*s,halfKey]], '#11183724');
  }
  face(c, cam, [[baseline,-halfKey],[line,-halfKey],[baseline,-.78]], '#121f4950');
  face(c, cam, [[baseline,halfKey],[line,halfKey],[line,halfKey-.27]], '#ffffff60');
  c.restore();
  path(c, cam, lane);
  stroke(c, ink, 4 * unit);
  stroke(c, '#fff2cf', 1.6 * unit);
  for (const edge of [-1, 1]) {
    for (const offset of [1.15, 2.1, 3.05, 4]) {
      const x = baseline - offset * s;
      face(c, cam, rect(x, edge * halfKey, x - .085*s, edge*(halfKey+.23)), ink);
    }
  }
  path(c, cam, arc(line, 0, 1.65, mid - Math.PI/2, mid + Math.PI/2), false);
  stroke(c, ink, 2.4 * unit);
  c.save();
  c.setLineDash([6 * unit, 5 * unit]);
  path(c, cam, arc(line, 0, 1.65, mid + Math.PI/2, mid + 1.5*Math.PI), false);
  stroke(c, '#ffefcc', 1.7 * unit);
  c.restore();
  path(c, cam, arc(rim, 0, 1.22, mid - Math.PI/2, mid + Math.PI/2), false);
  stroke(c, '#fff5d5', 2.5 * unit);
}

export function paintFloor(c: Context, cam: CourtCamera, state: MatchState, t: number) {
  const l = cam.courtLen / 2, w = cam.courtWid / 2;
  const unit = cam.project(0, 0).scale;
  const apron = rect(-l-1.65, -w-1, l+1.65, w+1.15);
  face(c, cam, apron, '#222747', ink, 7 * unit);
  for (const s of [-1, 1]) {
    const tint = teams[s > 0 ? 0 : 1];
    face(c, cam, [[s*(l+.12),-w-.12],[s*(l+1.46),-w-.91],[s*(l+1.46),w+.98],[s*(l+.12),w+.12]],
      s > 0 ? '#972f38' : '#194782', tint, 2*unit);
    for (let j = 0; j < 8; j++) {
      const x = s * (l - .6 - j*.46);
      face(c, cam, [[x,w+.23],[x-.23*s,w+.23],[x-.74*s,w+.88],[x-.51*s,w+.88]], tint);
    }
    face(c, cam, rect(0, -w-.31, s*l, -w-.22), tint);
    face(c, cam, rect(0, w+.21, s*(l-5), w+.27), tint);
  }
  const boundary = rect(-l, -w, l, w);
  c.save();
  path(c, cam, boundary);
  c.clip();
  maple(c, cam, l, w, unit);
  endZone(c, cam, 0, state, unit);
  endZone(c, cam, 1, state, unit);
  path(c, cam, [[0,-w],[0,w]], false);
  stroke(c, ink, 2.6 * unit);
  path(c, cam, arc(0, 0, 1.8));
  stroke(c, ink, 2.6 * unit);
  c.restore();
  path(c, cam, boundary);
  stroke(c, ink, 6 * unit);
  stroke(c, '#fff1ce', 2.3 * unit);
  paintRebound(c, cam, state, t);
}

export function paintRebound(c: Context, cam: CourtCamera, state: MatchState, t: number) {
  if (state.hasRebound) {
    const unit = cam.project(state.reboundX, state.reboundY).scale;
    path(c, cam, arc(state.reboundX, state.reboundY, .46 + .07 * Math.sin(t * 14)));
    stroke(c, ink, 5 * unit);
    stroke(c, gold, 3 * unit);
  }
}
