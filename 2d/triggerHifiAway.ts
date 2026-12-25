import type { Look, Mood } from './cast';
import { type Ctx, dots, gold, ink, oval, paper, shape, star, teamColor } from './ink';

export type HeroDesign = Look;

// Retain the rig's style keys for uniform details, idle poses and hair drag.
export const AWAY_TRIGGER_DESIGNS = {
  camille_laurent: {
    style: 'comet', number: '11', height: 1.03, build: 0.9,
    skin: '#F4AC85', shade: '#B94D58', hair: '#8B5CF6', low: '#301960',
    shine: '#E6B6FF', trim: '#302377',
  },
  amara_okafor: {
    style: 'crown', number: '21', height: 1.08, build: 1.19,
    skin: '#AC5838', shade: '#622337', hair: '#3C2B51', low: '#19152E',
    shine: '#88669B', trim: gold,
  },
  soraia_vance: {
    style: 'bolt', number: '24', height: 0.98, build: 0.92,
    skin: '#D48052', shade: '#863545', hair: '#058DEB', low: '#172870',
    shine: '#53FAFF', trim: '#B3FAFF',
  },
} satisfies Record<string, HeroDesign>;

const indigo = '#182054';
const ice = '#A8E6FF';

function flare(c: Ctx, x: number, y: number, color: string) {
  c.save();
  c.translate(x, y);
  shape(c, 'M-10 0L-2 -1L0 -7L1 -1L10 0L1 1L0 7L-2 1Z', color);
  shape(c, 'M-5 0L-1 -0.7L0 -4L0.8 -0.7L5 0L0.8 0.7L0 4L-1 0.7Z', '#FFFFFF');
  c.restore();
}

// Only the lower fan moves. The top lock and clip stay fixed to the temple.
function violetFan(c: Ctx, d: Look, whip: number, hud: boolean) {
  c.save();
  c.translate(-12, -11);
  c.rotate(hud ? -0.34 : whip * 0.58);
  if (hud) c.scale(0.62, 0.91);
  shape(c, 'M14 -10Q-3 -24 -24 -7L-18 -8Q-26 1 -41 -1L-31 7L-39 10Q-29 16 -16 10Q-19 18 -32 24Q-17 26 -6 18L-11 28L6 18Z', d.low, 2.8);
  shape(c, 'M6 -9Q-4 -19 -19 -6L-12 -9Q-25 4 -36 1L-28 6L-32 9Q-17 10 -10 4L-16 8L-4 5L-12 19L2 10Z', d.hair);
  shape(c, 'M-32 3L-23 3L-16 -1L-19 3L-9 0L-23 6ZM-23 22L-11 15L-14 20Z', d.shine);
  shape(c, 'M-31 11L-15 9L-25 13Z', dots(c));
  c.restore();
}

function starClip(c: Ctx, x: number, y: number) {
  oval(c, x, y, 9.5, 9.5, gold+'29');
  star(c, x, y, 7.6, -0.23);
  flare(c, x - 2, y - 3, '#FFF38E');
}

function violetBangs(c: Ctx, d: Look) {
  shape(c, 'M-17 2L-25 -7L-22 -12L-31 -11Q-26 -22 -13 -25L-19 -28Q-6 -32 4 -28L1 -34L13 -27Q24 -24 30 -10L22 -15Q27 -6 21 5L18 -6L14 -12L8 -5L10 -14Q3 -7 -7 -7L-3 -11L-11 -8L-12 10L-16 -2Z', d.low, 2.5);
  shape(c, 'M-23 -9L-17 -16L-27 -13Q-17 -26 -3 -24L-13 -28L6 -26L5 -30L13 -25Q21 -22 26 -14L18 -19L22 -9L14 -17L11 -11L12 -19Q4 -10 -3 -9L3 -15L-13 -9L-14 3L-16 -8Z', d.hair);
  shape(c, 'M-22 -16L-13 -22L-2 -23L-8 -20L6 -22L-6 -16L-4 -19L-15 -15L-12 -18ZM14 -23L20 -20L22 -17L17 -20Z', d.shine);
  shape(c, 'M-11 -22L-2 -23L-9 -21ZM4 -20L9 -22L4 -18Z', paper);
  shape(c, 'M-12 -12L2 -19L-5 -14ZM13 -21L17 -17L14 -18Z', d.low);
  starClip(c, -18, -9);
}

// Split the crown into interlocking planes, keeping a single solid outline.
function puff(c: Ctx, d: Look, whip: number, hud: boolean) {
  c.save();
  c.translate(-2, -9);
  c.rotate(whip);
  if (hud) c.scale(0.87, 0.78);
  shape(c, 'M-17 17L-26 15L-30 9Q-40 8 -38 -3L-42 -6L-36 -12Q-39 -23 -26 -24L-23 -31L-13 -32L-8 -37L1 -34Q9 -41 17 -31L25 -32L29 -25Q40 -23 36 -13L40 -7L34 -1L34 5L25 11L18 10L8 14Z', d.low, 3.2);
  shape(c, 'M-34 5L-35 -4L-39 -6L-32 -12L-35 -15L-31 -21L-23 -22L-21 -29L-12 -30L-7 -34L2 -31L9 -35L15 -29L23 -30L27 -22L34 -20L33 -12L37 -7L31 -1L27 -8L21 -6L15 -13L7 -10L2 -15L-6 -10L-16 -12L-20 -5L-27 -5L-26 2Z', d.hair);
  shape(c, 'M-34 -14L-31 -20L-22 -22L-20 -28L-9 -29L-14 -25L-13 -21L-19 -23L-23 -17L-28 -18ZM-7 -33L0 -29L9 -34L14 -28L22 -29L25 -23L19 -25L13 -22L7 -28L-2 -24L-1 -29ZM28 -21L33 -19L32 -14Z', d.shine);
  shape(c, 'M-29 -7L-23 -15L-17 -15L-23 -12ZM-14 -13L-8 -23L1 -18L-6 -19ZM6 -14L12 -21L21 -15L13 -17ZM24 -10L29 -16L27 -9Z', d.low);
  shape(c, 'M-21 -28L-13 -29L-19 -26ZM2 -30L9 -34L11 -32ZM24 -28L25 -24L21 -26Z', '#DCC9FF');
  shape(c, 'M-36 -6L-27 -11L-28 -2L-24 -3L-27 9L-34 6ZM29 -7L36 -8L30 1L30 5L25 7Z', dots(c));
  c.restore();
}

function championBand(c: Ctx, d: Look) {
  shape(c, 'M-22 -10L-17 -18L-7 -17L1 -22L8 -19L16 -21L21 -12L18 -8L-12 -5L-15 1Z', d.low, 2.5);
  shape(c, 'M-23 -12Q-5 -22 20 -18L22 -9Q0 -13 -21 -3Z', gold, 2.5);
  shape(c, 'M-21 -8L-11 -13L-13 -9L-2 -13L-4 -10L-20 -5ZM11 -16L19 -17L20 -11L13 -12Z', '#E87512');
  shape(c, 'M-19 -12Q-6 -18 14 -17L8 -15L-6 -14L-3 -16Z', paper);
  shape(c, 'M-3 -16L2 -13L6 -20L10 -14L16 -18L13 -11L0 -10Z', gold, 1.5);
  shape(c, 'M3 -13L6 -18L7 -14Z', paper);
  flare(c, -11, -13, '#FFF98B');
}

function ponytail(c: Ctx, d: Look, whip: number, hud: boolean) {
  c.save();
  c.translate(-12, -22);
  c.rotate(hud ? -0.62 : whip * 0.78);
  c.scale(hud ? 0.65 : 1 + Math.abs(whip) * 0.18, 1);
  shape(c, 'M4 5Q4 -27 -24 -25L-18 -21Q-32 -21 -48 -11L-38 -12L-60 0L-44 -2L-51 6L-31 0L-39 10Q-24 6 -16 -5L-18 1L-8 -6L-5 7Z', d.low, 3);
  shape(c, 'M1 -3Q-3 -23 -19 -23L-12 -18Q-27 -21 -41 -13L-29 -14L-52 -2L-39 -5L-45 2L-25 -7L-30 1L-14 -10L-15 -5L-8 -11Z', d.hair);
  shape(c, 'M-4 -10L-13 -17L-29 -16L-22 -14L-41 -6L-26 -10L-28 -7L-15 -13Z', d.shine);
  shape(c, 'M-21 -13L-14 -15L-10 -13ZM-33 -8L-25 -12L-27 -10Z', paper);
  shape(c, 'M-11 -6L-5 -10L3 -3L-4 6Z', gold, 2);
  c.restore();
}

function streamers(c: Ctx, whip: number) {
  c.save();
  c.translate(-20, -8);
  c.rotate(0.48 * whip);
  shape(c, 'M1 -3Q-12 -5 -33 5L-24 5L-30 10L-11 4L-16 8L1 2Z', paper, 2);
  shape(c, 'M-17 2L-6 -2L-1 1L-10 2L-8 0Z', ice);
  c.rotate(0.26 * whip);
  shape(c, 'M0 0L-11 7L-22 23L-15 19L-15 24L-5 11L3 4Z', paper, 2);
  shape(c, 'M-2 4L-9 8L-15 17L-8 11Z', ice);
  c.restore();
}

function whiteBand(c: Ctx, d: Look) {
  shape(c, 'M-19 0L-25 -11L-22 -16L-26 -24L-18 -21L-18 -30L-11 -26Q12 -35 23 -12L18 -9L-11 -6L-13 5Z', d.low, 2.7);
  shape(c, 'M-22 -17L-19 -16L-22 -21L-15 -18L-16 -26L-11 -22Q6 -33 19 -15L5 -19L-9 -14L-15 -6Z', d.hair);
  shape(c, 'M-14 -21L-8 -20Q4 -28 13 -21L5 -22L8 -20L-3 -19L-1 -21L-11 -17Z', d.shine);
  shape(c, 'M-22 -13Q-1 -21 20 -18L22 -10Q3 -13 -20 -4Z', paper, 2.3);
  shape(c, 'M-20 -11L-11 -15L-14 -10L-4 -12L-6 -10L-19 -6ZM15 -17L19 -17L20 -12L13 -13Z', ice);
  shape(c, 'M-13 -19L-4 -21L-10 -12L-5 -13L-13 1L-12 -8L-17 -6Z', d.low, 1.5);
  shape(c, 'M-13 -17L-8 -19L-12 -11L-9 -11L-12 -7L-12 -10L-15 -9Z', d.shine);
  shape(c, 'M6 -24Q22 -22 26 -6L20 -13L21 -7L15 -16Z', d.hair, 1.8);
  shape(c, 'M11 -22L18 -19L22 -13Z', d.shine);
}

function ear(c: Ctx, d: Look, rear = false) {
  c.save();
  if (rear) c.scale(-1, 1);
  shape(c, 'M-13 1Q-19 -5 -21 1Q-22 7 -15 9L-12 7Z', d.skin, 1.9);
  shape(c, 'M-19 4Q-19 -1 -15 3L-17 4L-15 7Z', d.shade);
  if (d.style === 'crown') {
    shape(c, 'M-17 7C-26 10 -18 21 -13 12', '', 4.1);
    shape(c, 'M-17 7C-26 10 -18 21 -13 12', '', 2.1, gold);
  } else {
    shape(c, 'M-17 6L-14 8L-17 13L-19 8Z', d.style === 'bolt' ? d.shine : gold, 1.5);
  }
  c.restore();
}

function eye(c: Ctx, d: Look, m: Mood, far: boolean, front: boolean) {
  const cool = d.style === 'comet', heavy = d.style === 'crown';
  const focused = m === 'focus' || m === 'roar', wide = m === 'shock';
  const lit = heavy && focused;
  c.save();
  c.translate(front ? (far ? 8 : -8) : (far ? 13 : -3.5), far && !front ? -0.4 : 0);
  if (far) c.scale(front ? -1 : -0.73, 1);
  if (m === 'dizzy') {
    shape(c, 'M-5 -4L4 4M4 -4L-5 4', '', 2.6);
    c.restore();
    return;
  }
  shape(c, wide ? 'M-7 -7Q-2 -13 5 -8L5 -6Q0 -10 -7 -7Z'
    : heavy ? 'M-9 -9L-5 -9L6 -5L7 -2L-6 -6Z'
    : focused ? 'M-9 -9L6 -4L7 -2L-6 -6Z'
    : 'M-9 -7L-5 -9L6 -6L6 -4L-5 -7Z', ink);
  if (m === 'blink') {
    shape(c, 'M-9 -1Q-4 3 6 0Q-2 6 -9 -1Z', ink, 1);
    c.restore();
    return;
  }

  // Compress the entire eye and its reflections under Camille's lowered lid.
  if (cool && !wide) c.scale(1, focused ? 0.56 : 0.75);
  const white = wide ? 'M-7 0Q-6 -7 0 -6Q6 -6 6 0Q6 6 0 6Q-6 6 -7 0Z'
    : 'M-7 -4L0 -3L6 0L4 4L-1 5Q-6 5 -7 -4Z';
  shape(c, white, lit ? '#FFF38F' : paper, 1.3);
  if (!wide) shape(c, 'M-6 -3L0 -3L6 0L-2 -1L-5 0Z', lit ? gold : '#B6B6E2');
  c.save();
  c.translate(front ? 0 : far ? -1 : 1.6, 1);
  if (wide) c.scale(0.68, 0.85);
  oval(c, 0, 0, 3, 3.9, lit ? '#F06409' : ink);
  oval(c, 0, 0.5, 2.1, 2.7, heavy ? gold : cool ? '#CE67FF' : d.shine);
  oval(c, 0, -0.5, 1.25, 2.1, lit ? paper : ink);
  oval(c, far ? -1.4 : 1.4, -1.1, 1, 1, '#FFFFFF');
  c.restore();
  if (!wide) {
    shape(c, 'M-10 -6L-6 -5L-7 -7L1 -4L7 0L-1 -2L-6 -2L-6 1Z', ink);
    shape(c, 'M-5 4L-1 5L-5 5Z', ink);
  }
  if (lit) shape(c, 'M-14 -2L-5 0L3 1L-5 1Z', '#FFF580');
  c.restore();
}

function expression(c: Ctx, d: Look, m: Mood, front: boolean) {
  eye(c, d, m, true, front);
  eye(c, d, m, false, front);
  if (d.style === 'comet' && m === 'focus') {
    c.save();
    c.translate(front ? -9 : -3.5, -0.5);
    shape(c, 'M-23 1L0 -1.2L18 -1L1 1.2Z', '#FF3789BD');
    shape(c, 'M-21 1L1 -0.5L16 -1L1 0.6Z', paper);
    c.scale(0.71, 0.75);
    flare(c, 0, 0, '#FFF580');
    c.restore();
  }
  if (d.style === 'bolt') shape(c, 'M-13 4L-7 7L-10 7L-5 12L-13 8L-10 8Z', d.shine);
  if (d.style === 'comet') oval(c, -8, 6, 0.85, 0.85, ink);
  c.save();
  if (front) c.translate(-5, 0);
  shape(c, 'M6 1L9 5L5 6L7 5Z', d.shade);
  shape(c, 'M6 6L9 5', '', 0.95);
  if (m === 'dizzy') shape(c, 'M-3 12Q0 7 4 11T12 10', '', 2);
  else if (m === 'shock') oval(c, 5, 12, 3.2, 4, ink);
  else if (m === 'roar') {
    shape(c, 'M-4 9Q4 6 12 8L11 15Q3 21 -4 9Z', ink, 1.5);
    shape(c, 'M-3 9L11 8L10 10L-1 11Z', paper);
    shape(c, 'M1 14Q5 11 10 14Q6 18 1 14Z', '#FF526D');
  } else if (m === 'focus' && d.style === 'crown') {
    shape(c, 'M-4 13L0 9L11 9L13 13L8 12Z', paper, 1.6);
  } else if (m === 'focus') {
    shape(c, 'M-2 12L5 10L11 11L5 11.6Z', ink, 0.7);
  } else if (d.style === 'bolt') {
    shape(c, 'M-2 9L5 11L12 10L4 12Z', ink, 0.8);
  } else if (d.style === 'comet') {
    shape(c, 'M-3 9Q3 12 12 9Q3 15 -3 9Z', ink, 0.8);
  } else shape(c, 'M-5 8Q4 11 13 8Q6 20 -5 8Z', paper, 1.7);
  c.restore();
}

const frontFace = 'M-18 0L-16 -14L0 -20L17 -13L18 2L14 11L2 20L-2 20L-14 11Z';
const broadFace = 'M-17 0L-15 -15L4 -20L19 -14L21 4L18 13L10 20L1 20L-13 12Z';
const slimFace = 'M-17 1L-14 -15L3 -20L19 -14L19 0L21 5L17 12L8 20L3 19L-12 11Z';

function drawFace(c: Ctx, d: Look, m: Mood, whip: number, hud: boolean, front: boolean) {
  const heavy = d.style === 'crown', bolt = d.style === 'bolt';
  if (heavy) puff(c, d, whip, hud);
  else if (bolt) {
    ponytail(c, d, whip, hud);
    streamers(c, whip);
  } else violetFan(c, d, whip, hud);

  shape(c, front ? frontFace : heavy ? broadFace : slimFace, d.skin, 2.8);
  shape(c, front
    ? 'M-17 -5L-10 -14L16 -13L-9 -7L-14 0L-10 11L-1 19L-13 10L-17 1Z'
    : 'M-16 -5L-9 -15L18 -12L-8 -7L-12 1L-7 11L6 19L-12 10Z', d.shade);
  shape(c, 'M-13 1L-7 11L-12 9Z', dots(c));
  shape(c, front ? 'M17 1L14 10L12 10Z' : 'M18 0L20 5L17 7Z', heavy ? '#F69656' : '#FFDFAC');
  if (front) ear(c, d, true);
  ear(c, d);
  expression(c, d, m, front);
  if (heavy) championBand(c, d);
  else if (bolt) whiteBand(c, d);
  else violetBangs(c, d);
}

// The cheek faces screen right, as in the rig. Leave the jersey number clear.
export function backHead(c: Ctx, d: Look, whip = 0) {
  const heavy = d.style === 'crown', bolt = d.style === 'bolt';
  c.save();
  c.lineJoin = c.lineCap = 'round';
  if (heavy) puff(c, d, whip, false);
  else if (bolt) streamers(c, whip);
  else violetFan(c, d, whip, false);

  shape(c, 'M-10 5L-8 19L4 21L10 17L19 12L22 4L19 -12L-14 -13Z', d.shade, 2.6);
  shape(c, 'M9 16L16 8L19 -4L21 4L18 11Z', d.skin);
  if (heavy) {
    shape(c, 'M-28 -7L-22 -16L12 -21L25 -12L22 1L16 7L8 8L4 14L-4 12L-13 15L-18 10L-24 9Z', d.low, 2.6);
    shape(c, 'M-24 -4L-15 -10L-7 -5L0 -9L7 -5L19 -10L12 0L5 2L1 8L-6 5L-12 10L-17 4L-21 4Z', d.hair);
    shape(c, 'M-29 -15Q-4 -6 26 -17L25 -9Q-2 2 -27 -7Z', gold, 2.2);
    shape(c, 'M-25 -13Q-10 -8 15 -13L8 -10L11 -9L-6 -8L-3 -10L-18 -9Z', paper);
    shape(c, 'M-6 -12L-1 -9L3 -14L8 -10L13 -14L11 -7L-4 -6Z', gold, 1.6);
    flare(c, 16, -11, '#FFF395');
  } else if (bolt) {
    shape(c, 'M-21 0L-25 -13L-22 -24L-15 -21L-13 -29L-8 -26Q10 -33 22 -15L25 -8L20 -11L13 3L6 6L2 13L-4 9L-10 14Z', d.low, 2.8);
    shape(c, 'M-21 -12L-21 -20L-11 -14L-5 -24Q8 -30 19 -16L8 -19L14 -14L4 -16L10 -10L4 2L-4 -6L-5 6L-15 -4L-14 5Z', d.hair);
    shape(c, 'M-6 -20L3 -25L11 -22L4 -22L12 -18L1 -20L3 -17Z', d.shine);
    shape(c, 'M-22 -12Q-3 -6 22 -14L21 -6Q0 1 -22 -4Z', paper, 2.2);
    shape(c, 'M-21 -10L-9 -8L-14 -6L-4 -5L-20 -5Z', ice);
    shape(c, 'M-25 -8L-20 -13L-14 -9L-18 -2L-24 -3Z', paper, 2);
    ponytail(c, d, whip, false);
  } else {
    shape(c, 'M-24 -6L-28 -19L-18 -18Q-7 -32 9 -27L7 -32L17 -25L28 -15L21 -17L24 -5L19 -9L12 5L7 3L2 14L-1 9L-9 15L-10 8L-21 11Z', d.low, 2.8);
    shape(c, 'M-21 -6L-24 -16L-17 -14Q-9 -28 11 -25L10 -28L22 -18L16 -20L21 -10L12 -14L6 0L6 -7L-4 6L-3 -2L-15 6L-12 -2L-19 3Z', d.hair);
    shape(c, 'M-16 -13L-8 -21L1 -23L-4 -19L11 -22L0 -16L2 -13L-9 -10L-5 -16ZM12 -19L19 -14L15 -14Z', d.shine);
    shape(c, 'M-11 3L1 -6L-2 4L-8 10Z', dots(c));
    starClip(c, -15, -9);
  }
  ear(c, d, true);
  c.restore();
}

function jersey(c: Ctx, d: Look) {
  c.save();
  c.scale(d.build, 1);
  shape(c, 'M-32 34L-25 20L-9 13L10 12L23 19L31 34Z', teamColor(1), 2.8);
  shape(c, 'M-30 33L-24 21L-13 18L-17 25L-8 32ZM20 19L28 32L21 30Z', indigo);
  shape(c, 'M-12 16L4 29L15 16L8 12L-6 12Z', indigo, 2, paper);
  shape(c, 'M-8 13L4 24L11 13Z', d.shade, 1.5);
  if (d.style === 'crown') {
    shape(c, 'M-29 30L-24 20L-14 16L-19 26ZM15 16L22 20L28 30L19 25Z', gold, 1.4);
    shape(c, 'M-26 25L-23 21L-17 19L-19 22ZM17 19L22 21L24 25L19 22Z', paper);
  } else if (d.style === 'bolt') {
    shape(c, 'M-28 30L-17 17L-18 23L-10 20L-21 33L-19 26ZM16 16L24 25L19 24L23 32L13 21L18 22Z', d.shine, 1.3);
  } else {
    shape(c, 'M-27 26L-22 20L-12 16L-19 23ZM17 17L23 21L26 26L20 23Z', paper);
  }
  c.restore();
}

// HUD supplies the plate clip, team reflection, and head-local transform.
export function portrait(c: Ctx, d: Look, m: Mood = 'grin', front = false) {
  c.save();
  c.lineJoin = c.lineCap = 'round';
  shape(c, 'M-48 -46L-5 -46L-48 12ZM-15 28L35 -36L35 28Z', indigo);
  shape(c, 'M-48 -24L-19 -46L15 -46L-48 23ZM0 28L35 -11L35 28Z', dots(c));
  shape(c, 'M-47 9L-14 -33L-32 -6ZM15 -14L35 -37L35 -29Z', paper);
  c.translate(d.style === 'bolt' ? -3 : 0, d.style === 'bolt' ? -4 : -2);
  if (d.style === 'crown') c.scale(0.88, 0.88);
  jersey(c, d);
  drawFace(c, d, m, 0, true, front);
  c.restore();
}

export function head(c: Ctx, d: Look, m: Mood, whip = 0, hud = false, front = false) {
  if (hud) return portrait(c, d, m, front);
  c.save();
  c.lineJoin = c.lineCap = 'round';
  drawFace(c, d, m, whip, false, front);
  c.restore();
}
