import type { MatchState, PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import { actorScale, ballPoint } from './ball';
import { clamp, gold, ink, paper } from './ink';

const heads = new WeakMap<PlayerState, { x: number; y: number; scale: number }>();

export function rememberStopHead(p: PlayerState, x: number, y: number, scale: number) {
  heads.set(p, { x, y, scale });
}

// Leave a clear centre for the hand, ball and contact pose. Timing comes
// entirely from the stop clock so the first drawing holds through hit-stop.
export function drawStopImpact(c: CanvasRenderingContext2D, cam: CourtCamera, s: MatchState) {
  const stop = s.stop;
  if (!stop) return;
  const actor = s.players[stop.actor];
  const elapsed = stop.age - stop.hit;
  if (!actor || elapsed > .14 || elapsed < -.26) return;
  const ball = ballPoint(cam, s);
  const source = cam.project(stop.fromX, stop.fromY, stop.fromZ + 1);
  const body = cam.project(actor.x, actor.y, actor.z + 1);
  const distance = Math.hypot(body.x - source.x, body.y - source.y);
  const trail = elapsed < 0;
  if (trail && distance < 12 * body.scale) return;
  const center = trail ? body : { x: ball.x, y: ball.y, scale: body.scale };
  if (!(center.scale > 0)) return;
  c.save();
  // Clip each exclusion independently. Overlapping heads must never
  // cancel one another out, even when the ball is directly over a face.
  function clear(x: number, y: number, radius: number) {
    if (Math.hypot(center.x - x, center.y - y) > center.scale * 64 + radius) return;
    c.beginPath();
    c.rect(center.x - center.scale * 70, center.y - center.scale * 70, center.scale * 140, center.scale * 140);
    c.moveTo(x + radius, y);
    c.arc(x, y, radius, 0, Math.PI * 2);
    c.clip('evenodd');
  }
  clear(ball.x, ball.y, 13 * ball.scale);
  for (const p of s.players) {
    const head = heads.get(p);
    if (head) {
      clear(head.x, head.y, 13 * head.scale);
      heads.delete(p);
      continue;
    }
    const root = cam.project(p.x, p.y, p.z);
    const scale = root.scale * actorScale(p);
    clear(root.x, root.y - 68 * scale, 21 * scale);
  }

  c.translate(center.x, center.y);
  c.scale(center.scale, center.scale);
  c.rotate(Math.atan2(center.y - source.y, center.x - source.x));
  c.lineJoin = 'round';
  c.strokeStyle = ink;
  if (trail) {
    const strength = clamp((elapsed + .26) / .1) * clamp(distance / (40 * body.scale));
    c.globalAlpha *= .83 * strength;
    c.lineWidth = .92;
    // Rake the lines behind the ribcage, clear of the reaching arm.
    for (const [i, y] of [-12, -7, 3, 10].entries()) {
      const reach = [21, 35, 26, 15][i] * strength;
      const x = -18 - (i % 2) * 5;
      c.beginPath();
      c.moveTo(x, y - 1);
      c.lineTo(x - reach, y * 1.23);
      c.lineTo(x - 2, y + .95);
      c.closePath();
      c.fillStyle = i === 1 ? gold : paper;
      c.stroke();
      c.fill();
    }
  } else {
    const t = clamp(elapsed / .14);
    const inner = 13 + 9 * t;
    c.globalAlpha *= 1 - t;
    c.lineWidth = 1.25;
    // Split the burst into uneven rays, with a gap toward the defender.
    for (const [angle, length] of rays) {
      const reach = length * (1 - .62 * t);
      c.save();
      c.rotate(angle * stop.side);
      c.beginPath();
      c.moveTo(inner, -.8);
      c.lineTo(inner + reach, -1.8);
      c.lineTo(inner + reach * .39, 1.3);
      c.lineTo(inner + reach * .51, 2.4);
      c.closePath();
      c.fillStyle = length > 13 ? gold : paper;
      c.stroke();
      c.fill();
      c.restore();
    }
  }
  c.restore();
}

const rays = [[-2.17, 10], [-1.52, 17], [-1.1, 7], [-.53, 13], [.09, 19], [.52, 8], [1.28, 14], [2.09, 9]];
