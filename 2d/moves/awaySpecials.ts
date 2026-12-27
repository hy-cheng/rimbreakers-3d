import { PlayPhase, type MatchState, type PlayerState } from '../../../sim/types';
import { activeSignature, activeStop } from './basketballMoves';
import type { CourtCamera } from '../../court';
import { hasOrbitalThree } from '../../abilities';
import { actorOrigin, actorScale, ballPoint } from '../ball';
import { clamp, gold, ink, paper, shape, star, type Ctx } from '../ink';

export interface AwaySpecialPoseOverride {
  leanAdd?: number;
  stretchX?: number;
  stretchY?: number;
  armRaise?: number;
  spinAngle?: number;
  auraColor?: string;
  label?: string;
}

const violet = '#8B5CF6', emerald = '#00D4A0', blue = '#2D7FF9', cyan = '#72FAFF';
const signatures = {
  camille_laurent: 'Left Margin',
  amara_okafor: 'Roofline',
  soraia_vance: 'Cut Thread',
  malik: 'Roofline',
  kenzo: 'Cut Thread',
} as const;
type Move = (typeof signatures)[keyof typeof signatures] | 'Orbital Three' | 'Rim Catch' | 'Dead Angle';
const duration: Record<Move, number> = {
  'Left Margin': .2, 'Orbital Three': 1.55, Roofline: .72,
  'Rim Catch': .95, 'Cut Thread': .25, 'Dead Angle': 1.05,
};

function cue(p: PlayerState, s: MatchState): Move | undefined {
  if (p.down || p.stun || s.blocked || s.rimHit) return;
  const own = s.owner === p.index;
  if (hasOrbitalThree(p.ultName) && own && s.team === p.team &&
      (s.phase === PlayPhase.Tell || (s.ultimate && s.phase === PlayPhase.Shot))) return 'Orbital Three';
  if (activeStop(p, s)) {
    // The Heist can send the ball directly to a teammate.
    if (p.ultName === 'The Heist' || p.ultName === 'Read Ahead') return 'Dead Angle';
    if (own && (p.ultName === 'No Fly Zone' || p.ultName === 'High Security')) return 'Rim Catch';
  }
  if (!Object.hasOwn(signatures, p.id)) return;
  const sig = signatures[p.id as keyof typeof signatures];
  if (!activeSignature(p, s, duration[sig])) return;
  if (sig === 'Left Margin' && own && s.phase === PlayPhase.Carry && !p.hold) return sig;
  if (s.team === p.team) return;
  if (sig === 'Roofline' && p.air > 0 && s.phase !== PlayPhase.Loose) return sig;
  if (sig === 'Cut Thread' && s.phase === PlayPhase.Pass) return sig;
}

// One clock for both paint layers and the pose. A notice refresh alone
// cannot restart a move, including the transition from Tell to Shot.
const beats = new Map<number, { move: Move; start: number }>();
function frame(p: PlayerState, s: MatchState, t: number) {
  const move = cue(p, s);
  if (!move || s.phase === PlayPhase.Final || s.phase === PlayPhase.Inbound) {
    beats.delete(p.index);
    return;
  }
  let beat = beats.get(p.index);
  if (!beat || beat.move !== move || t < beat.start) {
    beat = { move, start: t };
    beats.set(p.index, beat);
  }
  const age = t - beat.start;
  // The optional drift and slow motion change the wall time of the release.
  // Follow the actual ball from the launch spot to the attacking rim.
  let u = clamp(age / duration[move]);
  if (move === 'Orbital Three' && s.phase === PlayPhase.Shot) {
    const distance = Math.hypot(s.ballX - p.x, s.ballY - p.y);
    const rim = (p.team ? -1 : 1) * (s.courtLen / 2 - s.rimInset);
    const range = Math.hypot(p.x - rim, p.y);
    // Ignore hand offsets during the drift and rounding at the top of the leap.
    u = distance < .05 ? 0 : clamp(distance / Math.max(1, range));
  }
  if (u >= 1) return;
  return { move, u, fade: clamp((1 - u) * 4) };
}

export function getAwaySpecialPose(p: PlayerState, state: MatchState, timeS: number): AwaySpecialPoseOverride | null {
  const f = frame(p, state, timeS);
  if (!f) return null;
  const { move: label, u, fade } = f;
  const snap = Math.sin(Math.PI * clamp(u * 1.65));
  switch (label) {
    case 'Left Margin':
      return { label, auraColor: violet, leanAdd: -.28 * snap, stretchX: 1 + .17 * snap, stretchY: 1 - .14 * snap };
    case 'Orbital Three':
      return { label, auraColor: violet, leanAdd: -.1 * fade, armRaise: fade, stretchY: 1 + .13 * fade };
    case 'Roofline':
      return { label, auraColor: emerald, armRaise: fade, stretchX: 1 - .1 * snap, stretchY: 1 + .19 * snap };
    case 'Rim Catch':
      return { label, auraColor: gold, armRaise: clamp(1.3 - 1.8 * u), stretchX: 1 + .14 * snap, leanAdd: .14 * snap };
    case 'Cut Thread':
      return { label, auraColor: blue, leanAdd: .36 * snap, stretchX: 1 + .2 * snap, stretchY: 1 - .12 * snap };
    case 'Dead Angle':
      return { label, auraColor: blue, leanAdd: .3 * fade, spinAngle: -.12 * snap, armRaise: .6 * snap };
  }
}

function stroke(c: Ctx, color: string, width: number) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}

function glint(c: Ctx, x: number, y: number, size: number, color = paper) {
  c.save();
  c.translate(x, y);
  c.scale(size / 10, size / 10);
  shape(c, 'M0 -14L3 -3L11 0L3 3L0 14L-3 3L-11 0L-3 -3Z', color, 2);
  c.restore();
}

function margin(c: Ctx, u: number, front: boolean, p: PlayerState) {
  if (!p.team) c.scale(-1, 1);
  const step = 1 - (1 - clamp(u * 2.7)) ** 3;
  if (front) {
    shape(c, 'M-57 0Q-24 12 53 3Q1 19 -44 8L-42 14Z', violet, 2);
    shape(c, 'M-46 5Q-20 12 32 7', '', 2, paper);
    glint(c, 36 - 79 * step, 6, 7 + 3 * Math.sin(u * 15));
    return;
  }
  c.beginPath();
  c.ellipse(9, 0, 61, 13, -.06, Math.PI * .73, Math.PI * 1.98);
  stroke(c, '#8B5CF64D', 15);
  stroke(c, ink, 8);
  stroke(c, violet, 5);
  stroke(c, paper, 1.8);
  // The painted ponytail afterimage belongs to Camille alone.
  for (let i = p.id === 'camille_laurent' ? 2 : 0; i > 0; --i) {
    c.save();
    c.translate((15 + 23 * step) * i, -i * 2);
    c.globalAlpha *= (i === 1 ? .65 : .35) * (1 - u);
    // Recoil silhouette with a comet ponytail, bent lead knee and trailing sneaker.
    shape(c, 'M-18 -60Q-39 -83 -14 -99Q3 -107 16 -89Q24 -102 48 -82L31 -82L43 -72L15 -78Q17 -65 4 -60L33 -45L26 -38L8 -45L17 -29L12 -25L31 -12L43 -12L43 -4L26 -4L-1 -20L-20 -25L-24 -9L-21 -3L-43 -3L-40 -10L-35 -12L-32 -36L-12 -40L-16 -51L-34 -38L-40 -44Z', violet, 3);
    shape(c, 'M-25 -79Q-16 -104 8 -92L-11 -89ZM-30 -32L-5 -37L-23 -29ZM-7 -54L-4 -54L-2 -44L-5 -44ZM0 -54L3 -54L5 -44L2 -44Z', paper);
    star(c, 11, -84, 7);
    c.restore();
  }
  shape(c, 'M21 -62L113 -66L41 -58ZM9 -24L86 -26L27 -20Z', '#DBC9FF', 1.6);
}

function roofline(c: Ctx, u: number, front: boolean) {
  const rise = Math.sin(Math.PI * clamp(u * 1.13));
  if (front) {
    c.translate(0, -109);
    c.rotate(.95 - 1.65 * clamp(u * 1.7));
    shape(c, 'M-35 64Q-104 -52 41 -57Q-69 -30 -35 64Z', emerald, 3);
    shape(c, 'M-44 33Q-74 -36 24 -55Q-61 -31 -44 33Z', gold);
    shape(c, 'M-50 16Q-59 -24 -14 -42', '', 3, paper);
    glint(c, 36, -56, 10 + rise * 5);
    return;
  }
  c.scale(1, .68 + .43 * rise);
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    shape(c, 'M6 -22L32 -134L39 -112L72 -173L57 -99L86 -120L60 -69L78 -79L44 -34L28 -43Z', emerald, 3.5);
    shape(c, 'M12 -29L34 -94L32 -63L68 -142L43 -57L65 -75L40 -39L28 -48Z', '#007B75');
    shape(c, 'M25 -55L35 -113L37 -92L63 -149L39 -72L34 -80ZM50 -73L77 -108L57 -75Z', gold, 1.8);
    shape(c, 'M37 -92L60 -144L39 -86ZM12 -81L17 -151L20 -110Z', paper);
    c.restore();
  }
}

function rimCatch(c: Ctx, u: number, x: number, y: number, front: boolean, clear: number) {
  if (!front) {
    c.save();
    const spread = .68 + .32 * clamp(u * 7);
    c.scale(spread, spread);
    for (let i = 0; i < 7; ++i) {
      const a = i * Math.PI / 3;
      c.save();
      if (i) c.translate(45 * Math.cos(a), 45 * Math.sin(a));
      const hex = 'M0 -25L22 -12L22 12L0 25L-22 12L-22 -12Z';
      shape(c, hex, gold+'40', 5);
      shape(c, hex, '', 2.6, gold);
      shape(c, 'M-18 5V-10L0 -20L14 -12', '', 2, paper);
      c.restore();
    }
    c.restore();
    return;
  }
  // Keep the real ball readable as the shield swings across the camera.
  c.beginPath();
  c.rect(-8192, -8192, 16384, 16384);
  c.moveTo(x + clear, y);
  c.arc(x, y, clear, 0, 2 * Math.PI, true);
  c.clip('evenodd');
  const travel = clamp((u - .25) * 1.65);
  if (travel > 0) {
    c.save();
    c.globalAlpha *= 1 - travel * .65;
    // A tapered pulse follows the original arc without suggesting another ball.
    const arc = (t: number) => y * t - 136 * t * (1 - t);
    const tail = Math.max(0, travel - .34);
    const mid = (tail + travel) * .5;
    const cy = 2 * arc(mid) - (arc(tail) + arc(travel)) * .5;
    const dy = y - 136 * (1 - 2 * mid);
    const w = 5 * Math.min(1, travel * 6) / Math.max(1, Math.hypot(x, dy));
    const cx = x * mid;
    c.beginPath();
    c.moveTo(x * tail, arc(tail));
    c.quadraticCurveTo(cx + dy * w, cy - x * w, x * travel, arc(travel));
    c.quadraticCurveTo(cx - dy * w, cy + x * w, x * tail, arc(tail));
    c.closePath();
    stroke(c, ink, 2);
    c.fillStyle = gold;
    c.fill();
    c.restore();
  }
  if (u >= .65) return;
  c.globalAlpha *= clamp((.65 - u) * 4);
  const pinch = clamp(u * 6);
  c.scale(.75 + pinch * .35, .75 + pinch * .35);
  shape(c, 'M0 -55L10 -23L41 -37L26 -9L58 4L24 11L38 43L6 25L-11 53L-16 22L-50 33L-30 4L-59 -14L-21 -16L-26 -44L-7 -26Z', gold, 3);
  glint(c, 0, 0, 24);
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    c.translate(13 + 25 * (1 - pinch), 0);
    shape(c, 'M14 19Q-1 16 -7 4Q-8 -2 -2 0L5 5L0 -11L-9 -18Q-12 -23 -5 -23L7 -17L15 -8L10 -18L2 -25Q0 -30 6 -29L19 -20L27 -4L24 14Z', paper, 2.6);
    shape(c, 'M3 9L15 12L23 -7L24 12L14 17Z', emerald);
    c.restore();
  }
}

// Local +X follows the lunge.
function cutThread(c: Ctx, u: number, front: boolean) {
  if (front) {
    c.translate(39 + 25 * u, -4);
    c.rotate(-.2);
    shape(c, 'M-41 -32L0 -5L36 -24L9 0L31 27L0 6L-48 29L-8 0Z', blue, 2.7);
    shape(c, 'M-32 -25L0 -2L26 -17L4 0L19 17L0 2L-31 20L-4 0Z', paper);
    glint(c, 0, 0, 12, cyan);
    return;
  }
  for (const side of [-1, 1]) {
    c.save();
    c.scale(1, side);
    c.translate(42, 0);
    c.rotate(.42 - .72 * clamp(u * 1.7));
    shape(c, 'M-178 0L-38 -6L28 0L-49 6Z', blue, 2.5);
    shape(c, 'M-121 0L-27 -3L20 0ZM-126 11L-66 9L-76 13Z', cyan);
    c.restore();
  }
}

function draw(c: Ctx, cam: CourtCamera, p: PlayerState, s: MatchState, t: number, front: boolean) {
  const f = frame(p, s, t);
  // Interceptions retain the pose and shared action alert without an outlet overlay.
  if (!f || f.move === 'Orbital Three' || f.move === 'Dead Angle') return;
  const { move, u, fade } = f;
  const root = actorOrigin(cam, p, s);
  const ball = ballPoint(cam, s);
  let anchor = root;
  if (move === 'Rim Catch') anchor = cam.project((p.team ? 1 : -1) * (s.courtLen / 2 - s.rimInset), 0, 3.05);
  const scale = anchor.scale * actorScale(p);
  if (scale <= 0) return;
  const x = (ball.x - anchor.x) / scale, y = (ball.y - anchor.y) / scale;
  c.save();
  c.translate(anchor.x, anchor.y);
  c.scale(scale, scale);
  c.globalAlpha *= fade;
  c.lineJoin = c.lineCap = 'round';
  switch (move) {
    case 'Left Margin': margin(c, u, front, p); break;
    case 'Roofline': roofline(c, u, front); break;
    case 'Rim Catch': rimCatch(c, u, x, y, front, 15 * ball.scale / scale); break;
    case 'Cut Thread': {
      c.translate(0, -49);
      const moving = Math.hypot(p.vx, p.vy) > 1;
      const aim = cam.project(p.x + (moving ? p.vx : p.faceX), p.y + (moving ? p.vy : p.faceY), p.z);
      c.rotate(Math.atan2(aim.y - root.y, aim.x - root.x));
      cutThread(c, u, front);
      break;
    }
  }
  c.restore();
}

export function drawAwaySpecialBehind(ctx: CanvasRenderingContext2D, cam: CourtCamera, p: PlayerState, state: MatchState, timeS: number): void {
  draw(ctx, cam, p, state, timeS, false);
}

export function drawAwaySpecialFront(ctx: CanvasRenderingContext2D, cam: CourtCamera, p: PlayerState, state: MatchState, timeS: number): void {
  draw(ctx, cam, p, state, timeS, true);
}
