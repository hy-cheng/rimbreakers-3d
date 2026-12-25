import { PlayPhase, type MatchState, type PlayerState } from '../../../sim/types';
import { activeSignature, activeStop } from './basketballMoves';
import type { CourtCamera } from '../../court';
import { hasOrbitalThree } from '../../abilities';
import { drawAwaySpecialBehind, drawAwaySpecialFront, getAwaySpecialPose } from './awaySpecials';
import { actorOrigin, actorScale, ballPoint, facing } from '../ball';
import { caption, clamp, gold, ink, paper, shape, type Ctx } from '../ink';

export type SpecialPoseOverride = import('./awaySpecials').AwaySpecialPoseOverride;

const coral = '#FF4D5A', mint = '#4FF0C0', orange = '#FF8C1A', tau = 2 * Math.PI;
enum Move { None, Skywire, Sender, Rush, Snatch, Comet, Under }

// A passing ultimate can grant a teammate a finish. Match the caller's
// title as well as the owner and phase before adding a personal effect.
function moveFor(p: PlayerState, s: MatchState): Move {
  if (p.team !== 0 || p.down || p.stun || s.blocked || s.rimHit) return Move.None;
  const own = s.owner === p.index;
  if (p.id === 'mina_takahashi') {
    if (own && activeStop(p, s)) return Move.Snatch;
    if (s.phase === PlayPhase.Carry && s.team !== p.team && activeSignature(p, s, 0.35)) return Move.Rush;
  }
  if (!own || s.team !== p.team) return Move.None;
  const ultimate = s.phase === PlayPhase.Tell || (s.phase === PlayPhase.Dunk &&
    s.ultimate && !!s.banner && s.banner === p.ultName.toUpperCase());
  if (p.id === 'val_kovacs' || p.id === 'rio') {
    if (ultimate) return Move.Sender;
    if (s.phase === PlayPhase.Dunk && s.sky && !s.ultimate && !s.oop) return Move.Skywire;
  }
  if (p.id === 'dani_reyes') {
    if (ultimate) return Move.Under;
    if (s.phase === PlayPhase.Carry && p.hold > 0 && activeSignature(p, s, 1.15)) return Move.Comet;
  }
  return Move.None;
}

// Shared pose keys. Angles are in radians, stretch is multiplicative and
// armRaise is normalized. Callers can retain these across sprite ticks.
const sky = { label: 'Skywire', auraColor: coral, leanAdd: -0.13, stretchX: 0.94, stretchY: 1.1, armRaise: 1 };
const wind = { label: 'Return to Sender', auraColor: coral, leanAdd: -0.2, armRaise: 1, spinAngle: -0.16 };
const slam = { ...wind, leanAdd: 0.14, stretchY: 1.08, spinAngle: 0.15 };
const load = { label: 'Needle Rush', auraColor: mint, leanAdd: 0.14, stretchX: 1.06, stretchY: 0.88 };
const dart = { ...load, leanAdd: 0.35, stretchX: 1.2, stretchY: 0.83, armRaise: 0.35 };
const steal = { label: 'Facing Snatch', auraColor: mint, leanAdd: -0.12, stretchY: 0.92, armRaise: 0.65 };
const jumper = { label: 'Glass Comet', auraColor: orange, leanAdd: -0.08, stretchY: 1.06, armRaise: 1 };
const fake = { label: 'Up and Under', auraColor: orange, leanAdd: -0.09, armRaise: 0.92 };
const pivot = { ...fake, leanAdd: 0.22, stretchX: 0.8, stretchY: 0.91, armRaise: 0.17, spinAngle: -0.1 };
const scoop = { ...fake, leanAdd: -0.18, stretchY: 1.1, spinAngle: 0.13 };

export function getHomeSpecialPose(p: PlayerState, state: MatchState, timeS: number): SpecialPoseOverride | null {
  // Both teams use the same Left Margin and Orbital Three animation clock.
  if (hasOrbitalThree(p.id) || p.id === 'malik' || p.id === 'kenzo') return getAwaySpecialPose(p, state, timeS);
  switch (beatFor(p, state, timeS)?.move) {
    case Move.Skywire: return sky;
    case Move.Sender: return state.phase === PlayPhase.Tell || state.pop > 0.23 ? wind : slam;
    case Move.Rush: return state.pop > 0.9 && !p.reach ? load : dart;
    case Move.Snatch: return steal;
    case Move.Comet: return jumper;
    case Move.Under: return state.phase === PlayPhase.Tell ? fake : p.z > 0.05 ? scoop : pivot;
    default: return null;
  }
}

// Share the same window across the rig and both layers. Only a confirmed
// Glass Comet gather may carry into the owner's uninterrupted shot.
interface Beat { move: Move; phase: PlayPhase; start: number; last: number }
const beats = new Map<number, Beat>();

function beatFor(p: PlayerState, s: MatchState, t: number) {
  let beat = beats.get(p.index);
  if (beat && (t < beat.last || t - beat.last > 0.5)) beat = undefined;
  let move = moveFor(p, s);
  if (beat?.move === Move.Comet && p.id === 'dani_reyes' && p.index === s.owner &&
      s.phase === PlayPhase.Shot && !p.stun && !p.down && !s.blocked && !s.rimHit && !s.ultimate)
    move = Move.Comet;
  if (!move) {
    beats.delete(p.index);
    return;
  }
  if (!beat || move !== beat.move || beat.phase !== s.phase) {
    beat = { move, phase: s.phase, start: t, last: t };
    beats.set(p.index, beat);
  }
  beat.last = t;
  if (move === Move.Snatch && t - beat.start >= 0.8) return;
  return beat;
}

function stroke(c: Ctx, width: number, color: string) {
  c.lineWidth = width;
  c.strokeStyle = color;
  c.stroke();
}

function spark(c: Ctx, color: string) {
  shape(c, 'M-34 -9L-15 -12L-18 -36L-4 -19L11 -45L12 -19L40 -27L23 -5L47 4L19 10L28 30L7 18L-4 38L-9 17L-38 28L-21 8L-50 3Z', color, 3);
  shape(c, 'M-25 -4L-5 -7L2 -24L7 -6L27 -11L12 2L19 13L2 8L-13 18L-9 5Z', paper);
}

function rimX(s: MatchState) { return s.courtLen / 2 - (s.rimInset || 1.5); }

function rush(c: Ctx, age: number, front: boolean) {
  const slash = clamp((age - 0.21) / 0.21);
  c.globalAlpha *= clamp((0.52 - age) * 9);
  c.translate(0, -42);
  if (front) {
    if (!slash) return;
    c.translate(37, 0);
    c.rotate(-0.74 + slash * 1.5);
    shape(c, 'M-17 -54Q93 -12 7 43L19 26L-24 40Q61 0 -17 -54Z', mint, 3);
    shape(c, 'M8 -36Q60 -5 4 27Q46 -4 8 -36Z', paper);
    return;
  }
  if (!slash) {
    // Telegraph the locked line before the lunge.
    c.scale(0.58 + age * 2, 1);
    shape(c, 'M7 5L86 -4L74 -9L115 -4L77 7L84 1Z', mint, 2);
    return;
  }
  c.save();
  c.globalAlpha *= 0.4;
  c.translate(-23 - slash * 23, 0);
  shape(c, 'M-55 -27L-10 -36Q3 -62 25 -48L32 -38L24 -24L74 -9L21 -13L4 10L-14 11L-38 38L-62 36L-28 9L-78 3L-19 -6L-6 -21Z', mint, 2);
  c.restore();
  shape(c, 'M-134 -26L-47 -28L-59 -41L94 -4L-89 34L-64 14L-133 23L-24 -4L-44 -14L-31 -14Z', mint, 3);
  shape(c, 'M-113 -16L-10 -15L-24 -26L72 -4L-64 22L-6 -3ZM-142 7L-56 0L-78 7ZM-95 -43L-38 -39L-55 -35Z', paper);
}

function snatch(c: Ctx, age: number, front: boolean, dir: number) {
  const u = clamp(age / 0.8);
  if (front) {
    c.translate(12, -136 - 9 * u);
    c.scale(dir, 1); // Keep lettering readable when facing left.
    caption(c, 'SNATCHED!', mint, 1 + Math.sin(Math.min(1, u * 4) * Math.PI) * 0.17);
    return;
  }
  c.translate(28, -48);
  c.rotate(u * 0.65);
  const radius = 38 + 49 * Math.sqrt(u);
  c.beginPath();
  for (let i = 0; i < 32; i++) {
    const a = i * tau / 32;
    const r = radius * (i % 2 ? 0.76 : i % 4 ? 1.13 : 1);
    c.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.83);
  }
  c.closePath();
  stroke(c, 10, ink);
  stroke(c, 6, mint);
  stroke(c, 2, gold);
  const scale = 1.45 - 0.6 * u;
  c.scale(scale, scale);
  spark(c, gold);
}

function glass(c: Ctx, cam: CourtCamera, s: MatchState, t: number) {
  // Same plane and shooter's square as the painted hoop.
  const x = rimX(s) + 0.45, pulse = 0.5 + 0.5 * Math.sin(t * 21);
  const w = 0.34 + pulse * 0.075, h = 0.265 + pulse * 0.06;
  const a = cam.project(x, -w, 3.315 + h), b = cam.project(x, w, 3.315 + h);
  const d = cam.project(x, -w, 3.315 - h), e = cam.project(x, w, 3.315 - h);
  // In profile, open the marker toward the viewer so it never reads as a line.
  const half = (b.x - a.x) * 0.5;
  const pad = (half < 0 ? -1 : 1) * Math.max(0, w * 32 * a.scale - Math.abs(half));
  const skew = (b.y - a.y) * 0.38;
  c.beginPath();
  c.moveTo(a.x - pad, a.y + skew);
  c.lineTo(b.x + pad, b.y - skew);
  c.lineTo(e.x + pad, e.y - skew);
  c.lineTo(d.x - pad, d.y + skew);
  c.closePath();
  stroke(c, (10 + pulse * 6) * a.scale, '#FF8C1A55');
  stroke(c, 7 * a.scale, ink);
  stroke(c, 4.5 * a.scale, orange);
  stroke(c, 1.8 * a.scale, paper);
}

function comet(c: Ctx, cam: CourtCamera, p: PlayerState, s: MatchState, t: number) {
  const ball = ballPoint(cam, s);
  const flight = s.phase === PlayPhase.Shot;
  const start = cam.project(p.x, p.y, p.z + 2.1);
  const board = cam.project(rimX(s) + 0.45, 0, 3.315);
  // Interpolate the flight tangent from the release, through the current
  // ball position and down to the bank. The flame always terminates at the ball.
  const dx = board.x - start.x, dy = board.y - start.y;
  const fraction = clamp(Math.hypot(s.ballX - p.x, s.ballY - p.y) /
    Math.max(1, Math.hypot(rimX(s) + 0.45 - p.x, p.y)));
  const tilt = Math.atan2(dy + (2 * fraction - 1) * 340 * ball.scale, dx);
  const length = flight ? clamp(0.45 + fraction * 2.3) : 0.28 + 0.32 * clamp(p.hold * 2);
  c.translate(ball.x, ball.y);
  c.rotate(flight ? tilt : -1.18);
  c.scale(ball.scale * length, ball.scale);
  c.translate(-3, 0);
  shape(c, 'M6 -10Q-19 -21 -68 0L-50 0Q-90 10 -128 48Q-82 23 -58 24L-71 31Q-34 14 1 13Q16 4 6 -10Z', '#F44426', 3);
  shape(c, 'M3 -9Q-21 -16 -49 0L-34 -1Q-68 6 -102 33Q-57 13 -36 17L-46 21Q-12 9 3 11Z', orange);
  shape(c, 'M1 -5Q-19 -10 -38 5L-26 4L-62 16Q-24 7 1 8Z', '#FFF799');
  c.translate(-((t * 118) % 24), 0);
  shape(c, 'M-42 -12L-66 -8L-56 -15ZM-77 6L-100 18L-90 7ZM-31 23L-46 30L-39 23Z', gold, 1.7);
}

function draw(c: Ctx, cam: CourtCamera, p: PlayerState, s: MatchState, t: number, front: boolean) {
  if (hasOrbitalThree(p.id) || p.id === 'malik' || p.id === 'kenzo') {
    const drawLayer = front ? drawAwaySpecialFront : drawAwaySpecialBehind;
    return drawLayer(c, cam, p, s, t);
  }
  const beat = beatFor(p, s, t);
  if (!beat) return;
  const age = t - beat.start;
  // Dunk motion stays in the pose rig. The only accent is the 3D floor wave.
  if (beat.move === Move.Skywire || beat.move === Move.Sender || beat.move === Move.Under) return;
  c.save();
  c.lineCap = c.lineJoin = 'round';
  switch (beat.move) {
    case Move.Rush:
    case Move.Snatch: {
      const root = actorOrigin(cam, p, s), scale = root.scale * actorScale(p), dir = facing(cam, p).dir;
      c.translate(root.x, root.y);
      c.scale(dir * scale, scale);
      if (beat.move === Move.Rush) rush(c, age, front);
      else snatch(c, age, front, dir);
      break;
    }
    case Move.Comet:
      if (front) glass(c, cam, s, t);
      else comet(c, cam, p, s, t);
      break;
  }
  c.restore();
}

// Both layers take the untransformed court context, bracketing the sprite.
export function drawHomeSpecialBehind(ctx: Ctx, cam: CourtCamera, p: PlayerState, state: MatchState, timeS: number): void {
  draw(ctx, cam, p, state, timeS, false);
}

export function drawHomeSpecialFront(ctx: Ctx, cam: CourtCamera, p: PlayerState, state: MatchState, timeS: number): void {
  draw(ctx, cam, p, state, timeS, true);
}
