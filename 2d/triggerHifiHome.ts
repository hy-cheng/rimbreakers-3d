import type { Look, Mood } from './cast';
import { type Ctx, dots, ink, oval, paper, shape } from './ink';
import { valHead } from './valHead';

// Retain the rig's style keys for gear, body proportions and HUD framing.
export type HeroDesign = Look;
export const HOME_TRIGGER_DESIGNS = {
  val_kovacs: {
    style: 'torch', number: '10', height: 1, build: 1,
    skin: '#FFB483', shade: '#D96250', hair: '#FF3B4E', low: '#681439', shine: '#FFAE36', trim: '#FF3652',
  },
  mina_takahashi: {
    style: 'dj', number: '8', height: 0.91, build: 0.94,
    skin: '#FFD4AE', shade: '#E88567', hair: '#F2FFFF', low: '#485EAE', shine: '#8EE6FF', trim: '#4FF0C0',
  },
  dani_reyes: {
    style: 'sunburst', number: '7', height: 1, build: 1.02,
    skin: '#F49B62', shade: '#B34648', hair: '#B9233F', low: '#421630', shine: '#FFEA64', trim: '#FF851A',
  },
} satisfies Record<string, HeroDesign>;

const navy = '#121B30', orange = '#FF914D';

// The two strips flex separately around the same knot, including in rear view.
function ties(c: Ctx, d: Look, whip: number, rear: boolean) {
  c.save();
  c.translate(rear ? -10 : -17, rear ? -5 : -7);
  c.rotate(whip);
  shape(c, 'M0 1Q-11 -8 -24 -3L-38 -5L-29 1L-33 4L-19 2Q-10 0 -1 7Z', paper, 2.4);
  shape(c, 'M-31 -3L-22 -1L-13 -2L-24 1Z', d.trim);
  c.rotate(0.24 + whip * 0.36);
  shape(c, 'M1 0Q-14 3 -17 17L-26 24L-14 22L-11 25Q-13 11 3 5Z', d.trim, 2.3);
  shape(c, 'M-18 19L-13 12L-15 18L-11 15L-13 20Z', paper);
  c.restore();
}

function flame(c: Ctx, d: Look, hud: boolean, rear: boolean) {
  c.save();
  c.translate(0, -10);
  if (hud) c.scale(0.84, 0.72);
  shape(c, 'M-16 11L-26 4L-21 3L-35 -10L-23 -8L-30 -26L-14 -17L-16 -32L-6 -23L5 -36L3 -26Q12 -32 20 -31L16 -26Q27 -28 36 -37Q33 -21 21 -16L31 -17L20 -7L25 -6L16 0L-12 4Z', d.low, 2.8);
  shape(c, 'M-20 1L-28 -7L-16 -4L-25 -20L-9 -11L-13 -25L-6 -17L1 -29L-1 -18Q6 -26 15 -29L9 -21Q20 -22 32 -31Q25 -19 13 -15L24 -15L12 -7L1 -4L8 -12L-6 -7L-5 -12Z', d.hair);
  shape(c, 'M-17 -14L-9 -9L-12 -10L-8 -5ZM-6 -16L-4 -11L-1 -14L-4 -7ZM3 -12Q9 -19 23 -23L11 -16L17 -17L6 -11L8 -14Z', d.shine);
  shape(c, 'M13 -17L21 -21L17 -18ZM-11 -19L-7 -14L-9 -14Z', paper);
  shape(c, 'M-22 -12L-16 -7L-17 -11L-10 -5L-18 -7Z', dots(c));
  c.restore();
  if (rear) {
    shape(c, 'M-22 -13Q-4 -7 21 -14L20 -7Q5 0 -22 -5Z', paper, 2.2);
    shape(c, 'M-3 -8L16 -11L10 -8L14 -8L1 -6Z', d.trim);
    return;
  }
  shape(c, 'M-21 -11Q-2 -20 18 -15L20 -9Q5 -13 -18 -4Z', paper, 2.3);
  shape(c, 'M-19 -10L-10 -13L-13 -10L-2 -12L-16 -6ZM-5 -13L1 -15L-1 -13Z', d.trim);
  shape(c, 'M-15 -5L-9 -8L-14 3Z', d.low, 1.4);
  // A hooked lock breaks the clean white band.
  shape(c, 'M-2 -17Q14 -30 22 -13L18 -14Q24 -7 21 1L15 -9L12 -7Q11 -15 -2 -17Z', d.low, 1.7);
  shape(c, 'M2 -18Q12 -24 19 -15L14 -17L19 -9L11 -16Z', d.hair);
  shape(c, 'M4 -18L11 -19L15 -16Z', d.shine);
}

function ice(c: Ctx, d: Look, rear: boolean) {
  shape(c, 'M-21 1L-35 7L-30 0L-40 -1L-27 -11L-37 -9L-23 -23L-30 -24Q-20 -31 -10 -29L-16 -36L0 -30L10 -36L9 -30Q24 -26 24 -7L18 -11L18 -7L8 -13L7 -8L-2 -13L-12 -1L-11 -7Z', d.low, 2.7);
  shape(c, 'M-33 3L-22 -7L-34 -3L-19 -17L-31 -13L-15 -24L-24 -25L-5 -27L-11 -32L2 -27L8 -32L6 -27Q20 -24 22 -11L13 -17L15 -12L6 -17L4 -12L0 -17L-15 -5L-12 -12Z', d.shine);
  shape(c, 'M-29 -15L-13 -25L-20 -25L-4 -27L-10 -32L1 -27L8 -32L5 -26Q17 -23 20 -15L10 -20L13 -16L5 -19L4 -15L1 -22L-15 -11L-11 -18L-23 -10L-17 -18Z', d.hair);
  shape(c, 'M-21 -19L-11 -23L-16 -22L-10 -22L-22 -15ZM6 -24L13 -22L9 -22Z', paper);
  if (rear) {
    shape(c, 'M-22 -10L4 -19L19 -14L11 1L6 -3L-3 10L-3 4L-18 12L-14 3L-23 6Z', d.shine, 2);
    shape(c, 'M-19 -10L0 -22L14 -17L7 -5L7 -11L-1 3L0 -4L-14 6L-10 -4L-20 1L-14 -8Z', d.hair);
  } else {
    // Sunglasses sit above the brows, separate from the headphone arch.
    shape(c, 'M-18 -12L-6 -18L22 -19L20 -12L13 -10L8 -14L4 -10L-5 -10L-9 -14L-17 -9Z', navy, 1.8);
    shape(c, 'M-8 -16L6 -17L3 -12L-4 -12ZM10 -17L20 -18L18 -13L14 -12Z', '#375183');
    shape(c, 'M-7 -16L1 -17L-4 -12ZM3 -17H5L0 -12H-2ZM12 -17L18 -18L14 -13Z', d.trim);
    shape(c, 'M-8 -17L7 -18L-6 -15ZM11 -18L20 -19L13 -17Z', paper);
  }
  const arch = rear ? 'M-21 1Q-23 -30 -2 -30Q17 -30 18 -1' : 'M-19 1Q-23 -26 -4 -30L1 -30';
  shape(c, arch, '', 5.5);
  shape(c, arch, '', 2, d.trim);
}

function headphones(c: Ctx, d: Look, rear: boolean, front = false) {
  c.save();
  c.translate(rear ? 17 : front ? -23 : -19, 2);
  c.rotate(rear ? 0.19 : -0.19);
  oval(c, rear ? -2 : 2, 0, 10.2, 12.5, navy, 2);
  oval(c, 0, 0, 9.6, 11.6, d.trim, 2);
  oval(c, 0, 0, 7, 9, navy);
  shape(c, 'M-7 -3L-5 -7L1 -9L-3 -7ZM4 8L7 3L7 6Z', paper);
  shape(c, 'M0 -7L5 -7L1 -1L5 -1L-3 8L-1 2L-5 2Z', d.trim);
  shape(c, 'M0 -6L3 -6L-2 0Z', paper);
  c.restore();
}

function puffs(c: Ctx, d: Look, whip: number, hud: boolean, centered: boolean) {
  for (const right of [true, false]) {
    c.save();
    const far = right && !centered;
    c.translate(right ? 14 : -15, far ? -20 : -17);
    c.rotate(whip * (right ? -0.31 : 0.43));
    c.scale((right ? -1 : 1) * (hud ? 0.73 : far ? 0.87 : 1), far ? 0.87 : 1);
    shape(c, 'M3 3L-6 9L-18 8L-15 4L-27 4L-23 -2L-34 -11L-24 -13L-28 -24L-14 -20L-10 -31L-3 -20L3 -24L6 -13L4 -5Z', d.low, 2.9);
    shape(c, 'M-24 2L-20 -2L-31 -10L-21 -11L-26 -22L-13 -17L-10 -28L-4 -17L2 -22L4 -10L-3 -12L-7 -6L-15 -8L-11 -2Z', d.hair);
    shape(c, 'M-22 -4L-31 -10L-21 -11L-26 -22L-13 -17L-10 -28L-4 -17L2 -22L3 -15L1 -19L-5 -13L-10 -21L-11 -12L-21 -18L-17 -9L-26 -9Z', d.trim);
    shape(c, 'M-25 -21L-17 -18L-21 -18L-20 -14ZM-12 -19L-10 -27L-7 -21L-10 -23ZM-30 -10L-23 -10L-26 -8Z', d.shine);
    shape(c, 'M-7 2L1 -8L6 -6L-3 5Z', orange, 1.7);
    c.restore();
  }
}

function curls(c: Ctx, d: Look) {
  shape(c, 'M-14 2L-21 -5Q-23 -21 -10 -24L-13 -27L-3 -25Q4 -31 12 -25Q20 -22 21 -10L12 -12L10 -17L7 -13L0 -17L-9 -12Z', d.low, 2.5);
  shape(c, 'M-19 -10Q-16 -23 -4 -22Q5 -29 15 -20L8 -22L12 -18L5 -21L3 -18L-5 -20L-4 -17L-10 -18Z', d.hair);
  shape(c, 'M-14 -18L-6 -22L-10 -19ZM2 -24L8 -24L12 -21Z', orange);
  shape(c, 'M-14 -5Q-27 2 -21 18L-17 7L-17 12L-12 1Z', d.low, 1.9);
  shape(c, 'M-20 11L-19 2L-15 -1Z', d.trim);
}

function visor(c: Ctx, d: Look, front: boolean) {
  c.save();
  if (front) c.translate(-2, 0);
  // Leave the center clear enough to read the wink through the lens.
  shape(c, 'M-14 -8L23 -10L21 0L16 5L11 5L7 1L3 5L-7 5L-13 1Z', '#FF72072E', 1.1, '#E84C15');
  shape(c, 'M-19 -10L-6 -13L23 -13L25 -10L14 -8L-8 -7L-15 -4L-19 -5Z', d.trim, 1.9);
  shape(c, 'M-14 -10L-6 -12L20 -12L13 -10L-7 -9L-14 -6ZM-12 0L-7 4L0 4L-6 5ZM19 1L21 -6L22 -7Z', d.shine);
  shape(c, 'M-12 -5L-8 -7L-11 1ZM-6 -7H-4L-9 1ZM12 -11L22 -12L19 -10ZM18 -7H21L17 -1Z', '#FFFDF0BA');
  shape(c, 'M-19 -9L-14 -11L-11 -7L-15 -3L-20 -5Z', navy, 1.2);
  shape(c, 'M-18 -7L-14 -9L-16 -5Z', d.shine);
  c.restore();
}

function eye(c: Ctx, d: Look, mood: Mood, right: boolean, front: boolean) {
  const far = right && !front, wide = mood === 'shock';
  const fierce = mood === 'focus' || mood === 'roar';
  const mint = d.style === 'dj';
  c.save();
  c.translate(front ? (right ? 8 : -8) : right ? 13 : -3.5, 0);
  c.scale(far ? -0.76 : right ? -1 : 1, fierce ? 0.88 : 1);
  if (mood === 'dizzy') {
    shape(c, 'M-5 -5L5 5M-5 5L5 -5', '', 3.2);
  } else if (mood === 'blink' || (right && mood === 'grin' && d.style === 'sunburst')) {
    shape(c, mood === 'blink' ? 'M-9 -1Q-3 3 6 0Q-3 6 -9 -1Z' : 'M-9 -5L6 1L-8 4L-4 1Z', ink, 1);
  } else {
    shape(c, wide ? 'M-7 0C-7 -9 6 -9 6 0C6 8 -7 8 -7 0Z' : 'M-7 -4L-1 -4L6 -1Q5 5 -1 5Q-6 5 -7 -4Z', paper, 1.3);
    c.save();
    c.translate(front ? 0 : far ? -0.6 : 1.6, 0.7);
    if (wide) c.scale(0.65, 0.77);
    oval(c, 0, 0, 3.4, 4, ink);
    shape(c, 'M-2.6 -1L2.5 -1Q3 3 0 3.4Q-2.7 3 -2.6 -1Z', mint ? '#009891' : '#F83A31');
    shape(c, 'M-2 1L0 2L2 0Q2 3.4 -1 3Z', mint ? d.trim : '#FFDF49');
    oval(c, 0, -0.6, 1.25, 2, ink);
    oval(c, right ? 1.25 : -1.25, -1.35, 1, 1, '#FFFFFF');
    c.restore();
    shape(c, wide ? 'M-9 -4Q-1 -10 5 -4Q0 -7 -6 -2Z' : 'M-10 -7L-6 -5L-7 -7L0 -5L7 -1L-2 -3L-6 -2Z', ink);
  }
  if (mood !== 'dizzy') {
    shape(c, wide ? 'M-8 -7Q-4 -13 5 -8L0 -9Z' : fierce || d.style === 'torch'
      ? 'M-9 -11L7 -5L7 -2L-5 -7Z' : 'M-9 -7Q-5 -12 6 -6L6 -4L-4 -8Z', ink);
  }
  c.restore();
}

function expression(c: Ctx, d: Look, mood: Mood, front: boolean) {
  eye(c, d, mood, false, front);
  eye(c, d, mood, true, front);
  c.save();
  if (front) c.translate(-5, 0);
  shape(c, front ? 'M4 3L7 5L4 6Z' : 'M6 1L10 5L5 6Z', d.shade);
  shape(c, 'M6 6L8 5', '', 0.95);
  if (mood === 'roar') {
    shape(c, 'M-6 10L1 7L13 8L14 12L10 18L3 18Z', ink, 1.5);
    shape(c, 'M-4 10L1 8L12 9L10 12L9 10L1 11L0 13Z', paper);
    shape(c, 'M2 15Q6 12 11 15L9 17L4 17Z', '#FF536D');
  } else if (mood === 'shock') {
    oval(c, 6, 12, 3.6, 4.6, ink);
  } else if (mood === 'dizzy') {
    shape(c, 'M-4 12Q0 7 4 11T13 10', '', 2.2);
  } else if (mood === 'focus') {
    shape(c, 'M-3 13L2 10L12 10L14 12L3 12Z', ink);
  } else if (d.style === 'dj') {
    shape(c, 'M-5 7Q1 12 13 9Q3 17 -5 7Z', paper, 1.5);
    shape(c, 'M-6 9L-4 6', '', 1.3);
  } else if (d.style === 'sunburst') {
    shape(c, 'M-6 9Q3 11 15 6Q9 21 -6 9Z', paper, 1.6);
    shape(c, 'M-7 8L-4 9L-7 10Z', ink);
  } else {
    shape(c, 'M-6 7Q2 10 14 7L10 14L5 16L0 14Z', ink, 1.5);
    shape(c, 'M-4 8Q4 10 13 8L10 12L3 12L1 14L0 11Z', paper);
    shape(c, 'M3 14L9 13L6 15Z', '#FF6970');
  }
  c.restore();
}

// HUD callers already translate, scale and clip to the angled card.
function bust(c: Ctx, d: Look) {
  shape(c, 'M-38 -44L12 -44L-35 4ZM38 -20L38 19L-9 28Z', dots(c));
  shape(c, 'M-38 -16L-17 -12L-38 -10ZM14 11L38 -4L35 3ZM26 -20L34 -36L36 -30Z', paper);
  shape(c, 'M-30 31L-24 19L-8 12L10 13L23 19L29 30Z', orange, 2.5);
  shape(c, 'M-26 28L-22 19L-12 15L-16 23L-6 20L-17 30ZM13 16L20 19L24 28L18 26Z', navy);
  shape(c, 'M-11 14L3 26L15 15L9 13L-5 11Z', navy, 1.8, paper);
  shape(c, 'M-7 12L2 22L10 16Z', d.shade);
  if (d.style === 'sunburst') {
    shape(c, 'M-21 12L-7 14L1 24L13 20L0 29L-14 24Z', d.low, 2);
    shape(c, 'M-18 15L-8 18L-4 24L-13 20Z', d.trim);
  }
}

function drawFace(c: Ctx, d: Look, mood: Mood, whip: number, hud: boolean, front: boolean, profile = false) {
  if (d.style === 'torch' && d.number === '10') {
    return valHead(c, d, mood, whip, hud, profile ? 'profile' : front ? 'front' : 'quarter');
  }
  const val = d.style === 'torch', mina = d.style === 'dj';
  if (val) ties(c, d, whip, false);
  else if (mina) {
    shape(c, 'M-23 -8L-31 12L-22 9L-25 16L-8 12L6 9L24 12L20 6L27 7L20 -13Z', d.low, 2.6);
    shape(c, 'M-21 3L-27 9L-18 6L-22 13L-11 7ZM16 4L21 8L21 4Z', d.shine);
    if (front) {
      c.save();
      c.scale(-1, 1);
      headphones(c, d, false, true);
      c.restore();
    } else oval(c, 18, 1, 6.5, 10, d.trim, 2.8);
  } else puffs(c, d, whip, hud, front);

  const face = front
    ? 'M-19 -6Q-15 -24 1 -21Q18 -21 19 -6L16 8L3 20H-3L-16 8Z'
    : val ? 'M-17 -3Q-15 -24 3 -20Q19 -20 19 1L21 5L17 13L9 20L4 20L-13 10Z'
    : mina ? 'M-17 -3Q-15 -24 3 -20Q19 -20 19 1L20 6L16 12L7 19L3 18L-13 9Z'
    : 'M-17 -3Q-15 -24 3 -20Q19 -20 19 1L21 6Q19 15 7 19L1 18L-13 10Z';
  shape(c, face, d.skin, 2.8);
  shape(c, front ? 'M-17 -7L10 -12L-13 -4L-12 6L-2 19L-15 8Z'
    : 'M-16 -5L10 -12L-10 -5L-9 8L4 17L-13 9Z', d.shade);
  shape(c, 'M-14 -1L-9 8L-12 7Z', dots(c));
  if (!mina) {
    shape(c, 'M-14 0C-24 -9 -25 9 -14 9', d.skin, 2.1);
    shape(c, 'M-19 2L-16 3L-16 6', '', 1.6, d.shade);
    if (front) shape(c, 'M17 0C24 -7 24 6 16 8', d.skin, 2);
  }
  if (val) flame(c, d, hud, false);
  else if (mina) ice(c, d, false);
  else curls(c, d);
  expression(c, d, mood, front);

  if (val) {
    // Angled strips of athletic tape on the near cheek.
    shape(c, front ? 'M-17 7L-12 5L-10 8L-14 10Z' : 'M-15 6L-9 3L-7 6L-12 9Z', paper, 0.95);
    shape(c, front ? 'M-15 6L-13 9' : 'M-12 5L-10 8', '', 1, d.shade);
  } else if (mina) headphones(c, d, false, front);
  else {
    visor(c, d, front);
    shape(c, 'M-17 7L-13 10L-17 15L-19 10Z', d.shine, 1.6);
    oval(c, -12, 6, 0.95, 0.95, d.low);
    oval(c, -9, 7, 0.8, 0.8, d.low);
    oval(c, -11, 9, 0.8, 0.8, d.low);
  }
}

export function head(c: Ctx, d: Look, m: Mood, whip = 0, hud = false, front = false, profile = false) {
  if (hud) return portrait(c, d, m, front);
  c.save();
  c.lineJoin = c.lineCap = 'round';
  drawFace(c, d, m, whip, false, front, profile);
  c.restore();
}

export function portrait(c: Ctx, d: Look, m: Mood = 'grin', front = false) {
  c.save();
  c.lineJoin = c.lineCap = 'round';
  c.translate(0, -2);
  bust(c, d);
  if (d.style !== 'sunburst') c.scale(0.98, 0.95);
  drawFace(c, d, m, 0, true, front);
  c.restore();
}

export function backHead(c: Ctx, d: Look, whip = 0) {
  c.save();
  c.lineJoin = c.lineCap = 'round';
  if (d.style === 'torch' && d.number === '10') {
    valHead(c, d, 'focus', whip, false, 'rear');
    c.restore();
    return;
  }
  if (d.style === 'sunburst') puffs(c, d, whip, false, true);
  shape(c, 'M-9 5L-8 18Q0 22 9 18L10 15L19 10L22 2L18 -13L-13 -12Z', d.shade, 2.6);
  shape(c, 'M10 14L16 0L21 2L18 9Z', d.skin);
  shape(c, 'M-23 -6Q-20 -26 1 -26Q19 -25 21 -9L16 2L12 10L7 9L1 15L-5 11L-9 15L-19 6Z', d.low, 2.8);
  shape(c, 'M-21 -8L15 -13L8 4L6 1L0 10L-4 4L-10 10L-11 3L-16 5Z', d.hair);
  shape(c, 'M-18 -4L-8 4L-11 9L-17 5Z', dots(c));
  shape(c, 'M12 2C17 -7 26 3 14 9', d.skin, 2);
  shape(c, 'M15 5L16 2L18 2', '', 1.5, d.shade);
  if (d.style === 'torch') {
    flame(c, d, false, true);
    ties(c, d, whip, true);
    shape(c, 'M-17 -7L-10 -11L-5 -5L-12 0Z', paper, 2);
    shape(c, 'M-16 -7L-11 -8L-13 -4Z', d.trim);
  } else if (d.style === 'dj') {
    ice(c, d, true);
    oval(c, -21, 2, 5.5, 10, d.trim, 2.7);
    headphones(c, d, true);
  } else {
    shape(c, 'M-19 -12L-10 -21L-13 -14L-2 -23L-6 -15L8 -22L4 -15L14 -18L19 -10Z', d.hair);
    shape(c, 'M-23 -12Q-5 -5 21 -13L27 -12L21 -6Q-5 3 -23 -5Z', d.trim, 2.2);
    shape(c, 'M-21 -10Q-4 -6 17 -11L10 -8L13 -8L-13 -6Z', d.shine);
    shape(c, 'M12 -7L17 -10L21 -6L16 -3Z', navy, 1.3);
    shape(c, 'M16 7L20 10L16 15L14 10Z', d.shine, 1.6);
  }
  c.restore();
}
