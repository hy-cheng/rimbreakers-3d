import type { Look, Mood } from './cast';
import { type Ctx, clamp, contour, ink, oval, paper, shape } from './ink';

type View = 'front' | 'quarter' | 'profile' | 'rear';
const wine = '#50142A', ruby = '#A41D37', flare = '#FF5656', gloss = '#FF9990';
const gold = '#FFBF31', lip = '#863B41', lash = '#200F1B', blush = '#F3A18D';

// The first turns wrap the shoulder. Only the free end follows the full swing.
const drape = [-0.24, -0.17, -0.02, 0.1, 0.19, 0.15, 0.04, -0.06];
const plaitWidth = [1.1, 1.18, 1.04, 1.1, 0.97, 0.9, 0.75, 0.62];
const plaitLength = [8.6, 9.3, 8.5, 8.9, 7.9, 7.1, 6.5, 5.7];
function braid(c: Ctx, d: Look, swing: number, view: View) {
  const behind = view === 'rear' || view === 'profile';
  c.save();
  c.translate(behind ? -19 : view === 'front' ? 21 : 22, 3);
  let angle = 0;
  for (let i = 0; i < drape.length; i++) {
    const t = i / (drape.length - 1);
    const next = behind
      ? (view === 'rear' ? 0.7 : 0.51) - drape[i] + swing * (0.45 + t)
      : drape[i] + (swing < 0 ? swing * (0.09 + 0.95 * t * t) : swing * (1.08 * t - 0.47));
    c.rotate(next - angle);
    angle = next;
    c.save();
    // Alternate which lock passes over the center. The tie clears the wrist
    // at full extension, even as the lower strands swing toward the ball.
    c.scale((i % 2 ? -1 : 1) * plaitWidth[i], plaitLength[i] / 8.2);
    shape(c, 'M-5.2 -5C-9 1 -6 9 2.2 12Q6 10 6.2 5Q8 1 5 -4Q2 0 -1 .8Z', wine, 0.87);
    shape(c, 'M5 -3Q7 1 4.5 6L0 2Q3 1 5 -3Z', ruby);
    shape(c, 'M-5 -4C-9 6 1 7 2.5 11C5 3 -2 2 -5 -4Z', ruby);
    if (i > 0) shape(c, 'M-5 -3Q-6 2 -3 4L-3.7 2Q-.8 5 2.8 6.5C2.1 3 -2 .8 -5 -3ZM5 -2L5.3 2L3.3 4L2 2Z', d.hair);
    if (i > 1) shape(c, 'M-4.8 -.9L-2 2L-2.3 .6L.3 3.7L-1 3.1L-.7 4Z', flare);
    if (i === 3 || i === 6) shape(c, 'M-4 0L-1 2.6L-2.8 2.2Z', gloss);
    c.restore();
    c.translate(0, plaitLength[i]);
  }
  c.rotate(behind ? swing * 0.3 : -0.18);
  c.scale(.88, .82);
  shape(c, 'M-2 1Q-3 11 -8 12Q-4 12 -2 9Q-3 15 -6 17Q-1 16 1 12L0 20Q6 15 5 8L9 13Q9 8 3 1Z', wine, 1.1);
  shape(c, 'M-2 1Q-2 9 -6 11L0 6Q0 12 -4 15Q0 14 2 9L1 17Q6 13 4 6L8 11L3 1Z', d.hair);
  shape(c, 'M0 2L-1 8L1 6L2 9L3 4L4 6L2 1Z', flare);
  shape(c, 'M-4 -1Q0 -3 4 -1L3 2Q0 1 -3 3Z', gold, 1);
  shape(c, 'M-3 1Q0 -1 3 0M-2 2L0 1', '', 0.6, paper);
  c.restore();
}

function crown(c: Ctx, d: Look) {
  shape(c, 'M-23 11C-28 3 -29 -16 -18 -27Q-13 -34 -6 -34C6 -39 24 -26 25 -8Q28 10 20 19Q10 24 10 29Q8 23 9 13L-11 14Q-8 22 -12 28Q-21 24 -23 11Z', wine, 1.48);
  shape(c, 'M-25 2C-29 -19 -14 -35 -6 -33Q7 -38 19 -22Q25 -14 24 0L16 -9L-11 -15Z', ruby);
  shape(c, 'M-25 -4Q-24 -23 -8 -32L-11 -29Q9 -41 22 -13Q16 -21 13 -21L16 -16L-9 -19Z', d.hair);
  shape(c, 'M-24 -10Q-20 -27 -7 -32Q-20 -25 -24 -10ZM-4 -33Q8 -35 17 -23Q7 -33 -4 -33Z', flare);
  shape(c, 'M-27 2C-31 -18 -16 -33 -7 -34C-17 -33 -31 -17 -27 2ZM-4 -34Q12 -41 23 -16Q11 -40 -4 -34Z', wine);
}

// The dark hair at the nape separates into outward-facing tips at the collar.
function looseHair(c: Ctx, d: Look, swing: number, profile = false) {
  c.save();
  c.transform(1, 0, -0.3 * swing, 1, 0, 0);
  shape(c, 'M-25 -7C-26 4 -30 10 -35 11Q-31 12 -27 9Q-30 16 -36 16Q-32 18 -27 15Q-29 22 -34 22Q-31 24 -26 21Q-30 30 -37 28Q-33 33 -25 28L-13 27Q-9 18 -11 -4', wine, 1.15);
  shape(c, 'M-24 -5Q-25 6 -33 11Q-28 10 -25 6Q-28 14 -34 16Q-24 15 -21 6L-23 11Q-26 21 -32 22Q-28 23 -24 18Q-27 29 -35 29Q-29 32 -21 22L-16 4Z', ruby);
  shape(c, 'M-25 1Q-27 7 -33 11Q-28 10 -25 6Q-26 12 -34 16Q-23 13 -22 1ZM-24 11Q-26 20 -32 22Q-26 21 -24 16Q-26 28 -35 29Q-26 31 -21 13Z', d.hair);
  shape(c, 'M-24 9L-26 11L-28 14L-25 12ZM-25 22Q-28 28 -34 29Q-28 29 -25 22Z', flare);
  shape(c, 'M-16 3Q-18 18 -13 26Q-16 19 -16 3ZM-14 1Q-12 23 -16 28Q-11 24 -14 1Z', ruby);
  if (profile) c.translate(-12, 0);
  shape(c, 'M15 -6Q13 4 16 13C19 29 14 30 12 34Q17 32 18 27L18 35Q25 26 22 12L29 16Q23 10 23 -5', wine, 1.05);
  shape(c, 'M17 -4C15 8 24 24 14 32Q21 29 20 18L19 32C25 23 18 13 21 2L26 14Q22 8 22 -3Z', ruby);
  shape(c, 'M19 0Q22 16 20 29Q23 23 21 9L24 12L21 3Z', d.hair);
  c.restore();
}

// Two lifted strands share a root with the central fringe.
function flyaways(c: Ctx, swing: number, hud: boolean) {
  c.save();
  c.translate(0, -33);
  c.transform(1, 0, 0.27 * swing, hud ? 0.44 : 1, 0, 0);
  shape(c, 'M-5 1C-7 -12 -29 -12 -30 2C-29 -8 -10 -10 -5 1ZM-6 0C-14 -5 -31 10 -30 19C-27 9 -14 -1 -6 0Z', ruby, 0.68);
  shape(c, 'M-6 -1C-11 -10 -26 -9 -29 -2C-23 -10 -11 -7 -6 -1ZM-8 -0.4Q-22 -1 -29 15Q-22 1 -8 -0.4Z', flare);
  c.restore();
}

// Sweep the long lock behind the hoop. The temple wisps sit in front of it.
function temple(c: Ctx, d: Look, view: View, swing: number) {
  c.save();
  if (view === 'quarter') c.translate(1.2, 0);
  if (view === 'profile') c.translate(9, 0);
  c.transform(1, 0, -0.16 * swing, 1, 0, 0);
  shape(c, 'M-15 -22C-24 -19 -24 -4 -24 9C-24 21 -31 33 -23 41Q-26 35 -24 27Q-23 37 -17 42Q-20 36 -19 30Q-17 35 -10 36C-21 29 -15 10 -16 -2Q-16 7 -12 9Q-16 3 -12 -13Z', wine, 1.12);
  shape(c, 'M-16 -19C-25 -10 -21 6 -24 18Q-28 34 -24 39Q-26 29 -22 20Q-24 33 -18 40Q-21 31 -20 22Q-18 32 -12 35C-21 25 -14 3 -17 -7L-14 -11Z', ruby);
  shape(c, 'M-19 -8C-24 -4 -20 9 -24 22Q-26 27 -25 33Q-24 24 -21 19Q-22 31 -19 36Q-21 24 -20 13C-19 28 -15 32 -12 35Q-19 26 -18 16L-19 19L-17 3Z', d.hair);
  shape(c, 'M-20 12Q-20 30 -12 35Q-19 31 -20 12ZM-22 17Q-25 31 -18 40Q-24 34 -22 17Z', '#FF663D');
  shape(c, 'M-21 4L-22 14L-21 12L-21 15L-20 10ZM-18 12L-18 16L-17.5 13ZM-25 26L-26 32L-25 30Z', gloss);
  shape(c, 'M-22 -6Q-20 9 -24 23Q-19 10 -22 -6ZM-19 2Q-21 18 -16 28Q-20 16 -19 2ZM-23 17C-31 34 -24 41 -22 43C-28 39 -29 30 -23 17ZM-20 21Q-20 39 -14 46Q-19 38 -20 21Z', wine);
  c.restore();
}

function profileSweep(c: Ctx, d: Look) {
  shape(c, 'M-26 -5Q-22 -33 1 -34Q15 -34 18 -22C2 -21 -10 -2 -24 5Q-18 0 -17 -5L-27 2Z', ruby);
  shape(c, 'M-26 -4Q-19 -32 1 -33Q9 -33 16 -26Q6 -31 -6 -18Q-11 -10 -23 1Q-18 -6 -16 -13L-19 -10L-16 -16Z', d.hair);
  shape(c, 'M-24 -11Q-15 -31 0 -32Q-16 -29 -24 -11ZM-22 -10L-18 -19L-18 -16L-13 -21L-14 -18L-9 -22L-12 -16L-14 -17L-20 -11L-19 -14Z', flare);
  shape(c, 'M-16 -17L-13 -20L-15 -16L-18 -15ZM-11 -19L-9 -21L-10 -19Z', gloss);
  shape(c, 'M-28 -2Q-24 -32 3 -34Q-22 -33 -28 -2ZM-26 6Q-11 -2 -8 -17Q-13 -3 -26 6ZM-18 -11Q-11 -31 10 -31Q-11 -32 -18 -11Z', wine);
}

function fringe(c: Ctx, d: Look, view: View, swing: number, hud: boolean) {
  c.save();
  const profile = view === 'profile';
  if (profile) {
    c.translate(18.5, 0);
    c.scale(0.78, 0.93);
  } else if (view === 'quarter') {
    c.translate(4.4, 0);
    c.scale(0.95, 1);
  }
  flyaways(c, swing, hud);
  c.transform(1, 0, -0.065 * swing, 1, -2 * swing, 0);
  // Long, swept blade above the near temple.
  if (profile) shape(c, 'M-32 -4Q-25 -23 -6 -32L-23 -3Z', ruby);
  shape(c, 'M-5 -34C-19 -31 -22 -11 -33 -3Q-28 -4 -25 -8Q-30 0 -36 2Q-19 4 -9 -11L-6 -16Z', wine, 1.06);
  shape(c, 'M-6 -33Q-17 -31 -23 -15Q-27 -6 -32 -4Q-26 -6 -22 -12Q-26 -2 -34 2Q-16 0 -7 -17Z', ruby);
  shape(c, 'M-6 -33C-18 -28 -20 -13 -31 -5Q-22 -11 -17 -19C-20 -11 -25 -2 -34 2C-19 -2 -15 -11 -10 -16L-13 -11Q-5 -17 -6 -33Z', d.hair);
  shape(c, 'M-8 -31Q-16 -26 -20 -14L-15 -20L-17 -16L-11 -22L-12 -18Q-8 -25 -8 -31ZM-17 -14Q-25 0 -33 1Q-25 0 -17 -14Z', flare);
  shape(c, 'M-17 -20L-19 -15L-15 -19L-15 -17L-11 -21L-10 -19L-8 -24L-12 -21L-11 -23L-17 -18Z', gloss);
  shape(c, 'M-6 -33Q-13 -30 -20 -15Q-13 -28 -6 -33ZM-8 -29Q-14 -13 -25 -6Q-13 -12 -8 -29ZM-32 1Q-19 -2 -13 -14Q-20 -2 -32 1ZM-7 -32C-24 -32 -28 -4 -36 -3C-26 -6 -23 -31 -7 -32Z', wine);

  // Counter-sweep at the far brow, with copper along its lower edge.
  c.save();
  if (view === 'quarter') {
    c.translate(0.5 + 2 * swing, 0);
    c.scale(0.94, 1);
  }
  if (profile) {
    shape(c, 'M-8 -33Q-2 -35 3 -21Q9 -4 17 -4C11 0 2 -4 -5 -16Z', wine, 1.15);
    shape(c, 'M-7 -33Q-1 -35 4 -18Q10 -4 15 -4C10 -3 1 -8 -5 -22Z', d.hair);
    shape(c, 'M-4 -23Q6 -5 15 -4Q6 -3 -4 -18Z', '#FF733B');
    shape(c, 'M-4 -26L0 -22L-1 -25L4 -16L0 -19L0 -17Z', gloss);
  } else {
    shape(c, 'M-6 -33C3 -38 13 -30 17 -17C20 -11 20 -2 27 0Q21 2 17 -3Q16 7 11 9Q16 4 13 -11Q7 -6 -2 -14Z', wine, 1);
    shape(c, 'M-4 -33Q8 -36 15 -19Q21 -2 25 0Q20 0 16 -7Q16 4 13 7L14 -11Q1 -13 -4 -33Z', ruby);
    shape(c, 'M-4 -33C6 -35 12 -25 17 -14Q13 -20 9 -20Q16 -15 16 -11Q20 -2 24 0Q17 -3 14 -11Q0 -17 -4 -33Z', d.hair);
    shape(c, 'M-4 -33C4 -31 12 -10 22 -15Q14 -4 -1 -13Z', wine, 0.91);
    shape(c, 'M-3 -32C4 -28 10 -11 21 -14Q13 -7 -1 -15Z', ruby);
    shape(c, 'M-3 -32C5 -28 8 -14 20 -14Q10 -11 3 -18L7 -14Q2 -15 -2 -22Z', d.hair);
    shape(c, 'M2 -15Q13 -9 21 -14Q15 -6 2 -15Z', '#FF7031');
    shape(c, 'M11 -11Q15 -10 19 -13Q16 -10 11 -11Z', gold);
    shape(c, 'M0 -30L7 -22L6 -25L12 -18L9 -19L11 -16L5 -20L6 -17L3 -20Z', flare);
    shape(c, 'M1 -24L5 -21L5 -23L9 -19L6 -20L6 -18ZM10 -24L14 -19L12 -20Z', gloss);
    shape(c, 'M-1 -33Q7 -31 15 -16Q8 -32 -1 -33ZM-2 -30Q9 -11 20 -14Q9 -12 -2 -30ZM13 -11Q19 0 24 0Q18 1 13 -11Z', wine);
  }
  c.restore();

  // A pointed central bang breaks the forehead silhouette between the eyes.
  shape(c, 'M-6 -34C-13 -30 -10 -9 2 4Q-1 -3 0 -13Q1 -30 -6 -34Z', wine, 0.98);
  shape(c, 'M-6 -34C-12 -30 -8 -9 1 2Q-2 -8 -1 -17Q0 -30 -6 -34Z', ruby);
  shape(c, 'M-6 -33Q-12 -28 -6 -15L-7 -22Q-6 -10 0 0Q-4 -9 -3 -17L-1 -12Q-1 -31 -6 -33Z', d.hair);
  shape(c, 'M-6 -33Q-10 -29 -8 -22L-7 -26L-6 -21L-4 -23L-2 -19Q-2 -31 -6 -33Z', flare);
  shape(c, 'M-9 -23L-7 -20L-7 -22L-5 -19L-5 -21L-2 -18L-3 -23L-4 -21L-7 -24L-7 -22Z', gloss);
  shape(c, 'M-6 -33Q-3 -28 -3 -20Q-2 -29 -6 -33ZM-6 -25Q-7 -13 -1 -5Q-6 -14 -6 -25ZM-9 -23Q-9 -6 4 5Q-8 -7 -9 -23Z', wine);
  c.restore();
}

function ear(c: Ctx, d: Look, x: number, mirror = false) {
  c.save();
  c.translate(x, 0);
  if (mirror) c.scale(-1, 1);
  shape(c, 'M1 -3C-6 -13 -8 0 -2 6L1 7', d.skin, 0.95);
  shape(c, 'M-5 -3Q-4 -7 0 -1Q-4 -3 -1 4L-4 1Z', d.shade);
  shape(c, 'M-5 -3Q-4 -7 0 -1Q-4 -3 -2 2', '', 0.44, wine);
  c.restore();
}

function hoop(c: Ctx, x: number, swing: number) {
  c.save();
  c.translate(x, 6.6);
  c.rotate(swing * 0.36);
  oval(c, 0, 5.3, 1.55, 4.35, '', 1.42);
  shape(c, 'M0 1C-2 1 -2 9.6 0 9.6S2 1 0 1Z', '', 0.74, gold);
  shape(c, 'M-1.4 6Q-1.6 3 -0.6 1.4M0 9.5Q1 9 1.3 7', '', 0.5, paper);
  oval(c, 0, 0.3, 0.98, 1.18, gold, 0.54);
  oval(c, -0.28, -0.1, 0.37, 0.4, paper);
  c.restore();
}

function face(c: Ctx, d: Look, view: View) {
  if (view === 'profile') {
    shape(c, 'M-7 -7Q4 -27 16 -16Q20 -10 18 -2Q18 0 22.7 4.8L19 6.3L18.4 9.7L17.7 11.4L18.1 13Q18 19 15 20Q9 19 -4 12L-7 5Z', d.skin, 1.25);
    shape(c, 'M-6 -8L12 -17Q2 -13 0 3Q-1 11 8 17L-6 10Z', d.shade);
    shape(c, 'M17 5L22 4.8L19 6Z', d.shade);
    shape(c, 'M-9 -5Q-5 -20 11 -23L0 -6L-6 -1Z', ruby);
    ear(c, d, -5);
  } else if (view === 'front') {
    shape(c, 'M-17 -10Q0 -33 17 -10L15.8 5C15 11 3 19 0 20C-3 19 -15 11 -15.8 5Z', d.skin, 1.28);
    shape(c, 'M-16 -6L-8 -19L-14 -3Q-16 8 -7 15Q-15 9 -15.4 4ZM15 0Q14 9 9 13Q16 7 15 0Z', d.shade);
    ear(c, d, -15.6);
    ear(c, d, 15.6, true);
  } else {
    shape(c, 'M-17 -9Q-3 -29 19 -14L19 2Q19 9 14 13L6.6 19.4Q5 20.7 3 19.6Q-12 11.8 -16 5Z', d.skin, 1.3);
    shape(c, 'M-16 -6L-4 -20Q-14 -6 -12 5Q-11 10 -3 15L-15 6Z', d.shade);
    shape(c, 'M18 3Q17 10 11 15Q18 9 18 3Z', paper);
    ear(c, d, -16);
  }
  c.save();
  c.translate(view === 'front' ? 0 : view === 'quarter' ? 4.6 : 16.5, 0);
  if (view === 'profile') {
    shape(c, 'M-12 -6L-6 -15Q-4 -5 2 3L-1 -12Z', blush);
    c.restore();
    return;
  }
  shape(c, 'M-18 0Q-12 -3 -8 -11Q-6 -3 2 4Q-1 -3 -1 -12Q6 -6 12 -10L-3 -17L-11 -16Z', '#DB806F');
  shape(c, 'M-17 0Q-12 -1 -8 -9Q-4 -1 3 5Q-6 -5 -8 -14Z', blush);
  c.restore();
}

function eye(c: Ctx, mood: Mood, x: number, sx: number, gaze: number) {
  const wide = mood === 'shock', tense = mood === 'focus' || mood === 'roar';
  c.save();
  c.translate(x, 0);
  c.scale(sx, mood === 'focus' ? 0.85 : 1);
  shape(c, 'M-5 5L-4 3.9L-4.6 5.5ZM-3.6 5.7L-2.4 4.1L-3.2 5.9ZM-2 5.3L-1.3 4.5L-1.7 5.4Z', blush);
  if (mood === 'dizzy') {
    shape(c, 'M-6 -4L5 0L-6 4L1 0Z', ink, 0.8);
  } else if (mood === 'blink') {
    shape(c, 'M-8 -2L-5 0L-6 -2Q-2 2 6 0Q-1 5 -8 -2Z', lash);
  } else {
    const lid = wide ? 'M-5.5 0C-6 -7 5 -8 5.5 0C5 6 -5 6 -5.5 0Z'
      : 'M-5.9 -2.8Q-0.2 -3.9 5.9 1.1Q4 3.9 -0.6 3.35Q-5.4 3.1 -5.9 -2.8Z';
    shape(c, wide ? 'M-6 -2Q0 -11 5 -3L0 0Z'
      : 'M-6 -4.6C-1 -5.2 3 -2 6.7 1.5Q2 -0.6 -3 -1Z', '#E58C79');
    shape(c, lid, '#FFFDFD');
    c.save();
    c.clip(contour(lid));
    shape(c, wide ? 'M-6 0Q0 -6 6 -1L6 -7H-6Z'
      : 'M-6 -5L6 -1L6 1.7Q1 -1.4 -6 -0.6Z', '#CDC6D4');
    c.translate(gaze, -0.34);
    if (wide) c.scale(0.74, 0.78);
    oval(c, 0, 0, 3.16, 3.55, lash);
    oval(c, 0, 0, 2.79, 3.13, '#862023');
    shape(c, 'M-2.75 -0.6L-1 -1.1L0 -0.35L2.7 -1Q2.8 2.9 0 3.1Q-2.6 3 -2.75 -0.6Z', '#F57120');
    shape(c, 'M-2.65 0L-1.5 1L-1 0.3L0 1.3L1.7 0L1.6 0.84L2.7 0Q2 3.2 0 3.1Q-2.25 3 -2.65 0Z', '#FFBD39');
    shape(c, 'M-2.5 1.2L-1.3 1.9L-1 1L0 2L1.1 1.2L1 1.9L2.5 1Q1.8 3.1 0 3.1Q-1.8 3.1 -2.5 1.2Z', '#FFE994');
    oval(c, 0, -0.32, 0.86, 1.72, lash);
    if (sx < 0) c.scale(-1, 1);
    oval(c, -2.02, -0.66, 0.96, 0.77, '#FFFFFF', 0, -0.34);
    oval(c, 1.52, 1.6, 0.46, 0.52, '#FFFFFF');
    c.restore();
    shape(c, wide ? 'M-8 -4L-5 -3Q0 -9 5 -3L6 0Q1 -8 -5 -1L-5 1Z'
      : 'M-8.7 -4.5Q-7 -3.4 -5.6 -3.6L-6.9 -5.4L-4.3 -3.8L-4.9 -5.1L-3.1 -3.95Q1.2 -3.8 6.7 1.7Q0.2 -2.9 -5.1 -2L-5.05 0.1L-6.2 -1.8L-8.1 -2.6L-6.6 -2.5Z', ink);
    shape(c, wide ? 'M-5 1Q-2 6 4 3Q-2 7 -5 1Z'
      : 'M-5.3 0Q-3.3 4 2.9 2.9Q1.2 3.8 -1.4 3.4L-2.5 4.2L-2.25 3.3L-4 3.65L-3.3 2.85L-5 2.7L-4.2 2.15Z', lash);
    shape(c, wide ? 'M-5 -5Q0 -9 4 -5Q0 -8 -5 -5Z'
      : 'M-5.8 -4.6Q0 -6.5 4.5 -1.65Q-0.2 -5.75 -5.8 -4.6ZM1 -3.5Q4 -2.7 5.9 -0.3Q3 -2.9 1 -3.5Z', lip);
  }
  shape(c, wide ? 'M-6 -8Q-2 -11 5 -8L5 -7Q-1 -10 -6 -8Z'
    : tense ? 'M-7 -9.3C-3 -9 4 -2 6.9 -2.7Q5 -1.1 2 -3.2Z'
    : mood === 'dizzy' ? 'M-6 -5L5 -8L5 -7Z'
    : 'M-7 -8.6C-2 -8.2 4 -2.2 6.6 -3.5Q6 -2.1 3.4 -3.1Q-3 -7.4 -7 -8.6Z', wine, 0.24, lash);
  c.restore();
}

function mouth(c: Ctx, mood: Mood, view: View) {
  c.save();
  if (view === 'profile') {
    c.translate(13.5, -0.25);
    c.scale(-0.62, 0.94);
  } else if (view === 'quarter') c.translate(5, 0);
  switch (mood) {
    case 'roar':
      shape(c, 'M-7.6 9Q-2 6.8 7 8Q6 16 1 17Q-4 17 -7.6 9Z', '#511129', 1.05);
      shape(c, 'M-6.7 9.3Q-2 7.6 6.4 8.5L5 11L4 10L-3 10L-4 12Z', paper);
      shape(c, 'M-4 14Q0 11 5 14Q1 19 -4 14Z', '#FF5573');
      break;
    case 'grin':
      shape(c, 'M-5.7 11Q-0.6 12 6.2 9.6Q3.2 14.3 -0.2 14.7Q-2.9 14.6 -5.7 11Z', lash, 0.33, lash);
      shape(c, 'M-4.6 11.6Q0.5 12.5 5 10.55Q2.1 14.3 -0.4 14.26Q-2.6 14.1 -4.6 11.6Z', '#FFFFFF');
      shape(c, 'M-3.6 12.5Q-1.5 13.1 0.65 12.6L1.45 12.9L1.94 12.1L2.75 12.35L4.2 11.2L2.7 12.7L2 12.45L1.48 13.2L0.6 12.85Q-1 13.36 -3.6 12.5Z', '#817380');
      shape(c, 'M-6.6 10.4L-4.3 11.3L-5.4 11.6ZM5 10.2Q6.1 9.8 6.9 8.6Q6.7 10 5 10.2Z', lash);
      shape(c, 'M-1.8 15.2Q-0.3 15.75 1 15.1Q0 16.2 -1.8 15.2Z', blush);
      break;
    case 'shock':
      oval(c, 1, 11.8, 2.75, 3.45, '#53142D', 0.8);
      shape(c, 'M-1 14Q0 11 3 13Q2 16 -1 14Z', gloss);
      break;
    case 'dizzy':
      shape(c, 'M-6 12Q-4 9 -1 11T6 10', '', 1.1);
      break;
    case 'focus':
      shape(c, 'M-5.5 12L-2 10.8L4 11L5 12L-2 11.6Z', ink);
      shape(c, 'M-1 13L3 12.8L1 13.6Z', lip);
      break;
    case 'blink':
      shape(c, 'M-6 10Q-1 13 5 11Q1 14 -6 10Z', ink);
  }
  c.restore();
}

function features(c: Ctx, mood: Mood, view: View) {
  const front = view === 'front';
  if (view === 'profile') {
    eye(c, mood, 11.5, 0.85, 1.55);
  } else {
    eye(c, mood, front ? -8.35 : -4.7, 1, front ? 0.1 : 0.72);
    eye(c, mood, front ? 8.35 : 12.5, front ? -1 : -0.79, front ? 0.1 : -0.55);
    c.save();
    c.translate(front ? 0 : 6.6, mood === 'roar' ? -1.2 : 0);
      shape(c, 'M-.6 5.1Q1.8 6 .5 7.4L-.85 6Z', '#B27066');
      if (mood !== 'roar') shape(c, 'M0.7 7.6L-.15 9L0 7.6Z', lip);
    c.restore();
  }
  mouth(c, mood, view);
}

function rear(c: Ctx, d: Look, swing: number) {
  braid(c, d, swing, 'rear');
  crown(c, d);
  c.save();
  c.scale(-1, 1);
  looseHair(c, d, -swing);
  c.restore();
  shape(c, 'M-25 0Q-26 -24 -7 -32Q7 -36 21 -19L19 9L-19 11Z', ruby);
  shape(c, 'M-24 -3Q-23 -28 0 -33Q11 -33 19 -20Q8 -28 3 -25L6 -22Q-8 -23 -16 -12L-15 -18Z', d.hair);
  shape(c, 'M-22 -6Q-16 -26 4 -32Q-13 -25 -22 -6ZM-15 -4Q5 -20 6 -32Q12 -19 -15 -4Z', flare);
  shape(c, 'M-25 6Q-29 -21 -3 -32Q-26 -22 -25 6ZM-21 5Q-20 -22 6 -33Q-17 -25 -21 5ZM-22 5Q2 -10 7 -33Q5 -10 -22 5Z', wine);
  shape(c, 'M-21 9C-18 -6 16 -5 13 -26Q29 -18 22 0Q17 14 -4 15Q-15 15 -21 9Z', wine, 1.15);
  shape(c, 'M-21 8C-18 -6 18 -8 10 -27Q26 -20 22 -5Q22 4 5 9Q11 6 13 1Q2 11 -17 12Z', ruby);
  shape(c, 'M-21 7C-12 -9 15 -10 8 -28Q20 -23 19 -12Q17 -4 3 0L9 -6Q0 1 -21 7Z', d.hair);
  shape(c, 'M-21 5Q-9 -14 -15 -25Q-8 -19 -14 -8Q0 -22 -3 -30C5 -12 -16 -4 -21 5Z', ruby);
  shape(c, 'M-22 -11L-19 -17L-18 -13L-14 -18L-15 -12L-10 -16L-11 -12L-4 -17L-7 -12L-1 -15L-11 -8L-11 -10L-19 -7L-19 -10ZM2 -11L11 -18L10 -15L15 -19L14 -15L17 -16Q12 -9 3 -8L6 -11Z', flare);
  shape(c, 'M-21 -12L-19 -15L-19 -11L-17 -12L-20 -9ZM8 -13L12 -15L11 -13L15 -15L10 -11Z', gloss);
  shape(c, 'M-20 5Q-6 -3 13 -10Q4 -5 -20 5ZM-19 7Q10 4 19 -9Q14 3 -19 7ZM-14 12Q10 13 20 2Q11 14 -14 12Z', wine);
  shape(c, 'M9 10Q13 15 11 20L21 12L23 2Z', d.shade, 1.08);
  shape(c, 'M14 17L20 12L22 5L16 8Z', d.skin);
  c.save();
  c.translate(4, -1);
  c.scale(-1, 1);
  temple(c, d, 'front', -swing);
  c.translate(1, 0);
  flyaways(c, -swing, false);
  c.restore();
  ear(c, d, 14, true);
  hoop(c, 16.5, swing);
}

export function valHead(c: Ctx, d: Look, mood: Mood, whip: number, hud: boolean, view: View) {
  const swing = clamp(whip, -0.85, 0.85);
  if (view === 'rear') return rear(c, d, swing);
  const profile = view === 'profile';
  if (profile) braid(c, d, swing, view);
  c.save();
  if (profile) {
    c.translate(-4, 0);
    c.scale(0.91, 1);
  }
  crown(c, d);
  looseHair(c, d, swing, profile);
  c.restore();
  if (!profile) braid(c, d, swing, view);
  if (profile) profileSweep(c, d);
  temple(c, d, view, swing);
  face(c, d, view);
  hoop(c, profile ? -7 : view === 'front' ? -15.8 : -17, swing);
  if (view === 'front') hoop(c, 15.8, swing);
  features(c, mood, view);
  fringe(c, d, view, swing, hud);
}
