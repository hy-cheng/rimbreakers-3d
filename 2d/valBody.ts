import type { Leg, Point } from './body';
import type { Look } from './cast';
import { type Ctx, clamp, contour, gold, ink, oval, paper, shape, uniformFabric, type UniformFabric } from './ink';

const orange = '#FF914D', navy = '#121B30', coral = '#FF465A';
const sky = '#A5D7FF', pearl = '#FFF6EC', warm = '#FFECCB';
const fold = '#E55226', deep = '#A42134', slate = '#334367';
const skinDeep = '#994955', wine = '#50162C', thread = '#FFDA78';
export const crimson = '#DE3042';

// Stagger the mesh vents in a single cached contour. The print and seams
// cover them naturally, and the texture stays fixed to the rotating cloth.
const mesh = Array.from({ length: 8 }, (_, row) =>
  Array.from({ length: 5 }, (_, col) =>
    `M${col + (row % 2) * .5} ${row * .75}l.12 -.19 .12 .19 -.12 .18Z`
  ).join('')
).join('');

// Val's rank insignia repeats on the chest badge, shorts and shoe tongues.
function chevron(c: Ctx, x: number, y: number, size: number) {
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  shape(c, 'M-1 .25V-.36L0 -1L1 -.36V.25L0 -.39ZM-1 1V.49L0 -.14L1 .49V1L0 .43Z', thread, .1, wine);
  c.restore();
}

export function isVal(d: Look) {
  return d.style === 'torch' && d.number === '10';
}

// Keep the knee caps round as a bone turns into depth. The thigh narrows
// into the patella and the calf peaks behind the straighter shin.
export function valLegContour(c: Ctx, x: number, y: number, angle: number, length: number, w: number, lower: boolean) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(w, w);
  const h = length / w;
  if (lower) {
    c.moveTo(-2.38, 0);
    c.bezierCurveTo(-2.38, -3.14, 2.38, -3.14, 2.38, 0);
    c.bezierCurveTo(2.41, h * .17, 2.66, h * .24, 2.47, h * .42);
    c.bezierCurveTo(2.27, h * .63, 1.43, h * .88, 1.67, h);
    c.quadraticCurveTo(0, h + 1.45, -1.62, h);
    c.bezierCurveTo(-1.38, h * .77, -3.12, h * .56, -2.94, h * .36);
    c.bezierCurveTo(-2.88, h * .2, -2.22, h * .16, -2.38, 0);
  } else {
    c.moveTo(-3.53, 0);
    c.bezierCurveTo(-3.5, -4.67, 3.49, -4.67, 3.53, 0);
    c.bezierCurveTo(3.78, h * .3, 3.54, h * .54, 2.68, h * .76);
    c.bezierCurveTo(2.23, h * .88, 2.15, h * .9, 2.1, h);
    c.bezierCurveTo(2.07, h + 2.84, -2.06, h + 2.82, -2.1, h);
    c.bezierCurveTo(-2.02, h * .84, -3.12, h * .71, -3.4, h * .46);
    c.quadraticCurveTo(-3.74, h * .23, -3.53, 0);
  }
  c.closePath();
  c.restore();
}

function legLight(c: Ctx, d: Look, lower: boolean) {
  if (lower) {
    shape(c, 'M-2.6 -.3Q-1.68 1.7 .64 1.35L-1.01 3.76Q.46 6.05 -.43 9.27L-1.03 8.2Q-1.63 12.5 -.74 16.83L-1.73 20L-3.36 8Z', d.shade);
    shape(c, 'M-2.52 1.06L-1.58 3.46Q-2.71 6.5 -1.57 10.92L-2.85 9.55L-3.24 6.35Z', skinDeep);
    shape(c, 'M-2.54 2.79Q-3.48 6.23 -2.59 10.6L-2.31 8.28Q-2.76 6.75 -2.54 2.79Z', sky);
    shape(c, 'M2.38 1.45Q2.88 8.03 1.85 13.53L1.43 12.06L.61 14.7Q1.71 9.57 1.57 6.21Z', warm);
    shape(c, 'M2.19 3.56Q2.6 7.3 2.1 9.32L1.93 7.14Z', pearl);
  } else {
    shape(c, 'M-3.76 3L3.49 6.5L2.97 9.82Q.45 8.85 -1.45 9.92L.34 13.8L-1.1 12.62Q-1.43 16.08 -.69 16.99L-1.84 20.6L-3.8 15Z', d.shade);
    shape(c, 'M-3.55 7.02Q-.12 6.13 3.44 7.05L3.23 8.86Q-.05 7.96 -2.36 9.31L-1.72 12.72L-3.27 11.73Z', skinDeep);
    shape(c, 'M-3.42 8.35Q-3.25 12.62 -2.06 17.94L-2.19 14.65L-2.79 11.75Z', sky);
    shape(c, 'M3.41 9.04Q3.11 13.6 2.17 17.55L1.63 16.71L.77 17.71Q2.4 14.59 2.67 9.13Z', warm);
    shape(c, 'M3.22 9.74L2.67 13.66L2.44 12.77Z', pearl);
  }
}

// The cuff edges follow their respective bones. A single cap spans the
// bend, clipped with the cuffs to the continuous leg silhouette.
export function valKnee(c: Ctx, d: Look, x: number, y: number, root: number, bend: number,
  upper: number, lower: number, w: number, sleeve: boolean) {
  c.save();
  c.translate(x, y);
  c.scale(w, w);
  if (sleeve) {
    c.save();
    c.rotate(root);
    c.scale(1, clamp(upper / (19 * w), .57, 1.06));
    shape(c, 'M-3.8 .1V-5.03Q-.19 -3.68 3.8 -5.37V.1Z', navy);
    shape(c, 'M-3.8 -5.03Q-.19 -3.68 3.8 -5.37', '', .43, ink);
    shape(c, 'M-3.2 -4.11Q-.1 -3.04 3.13 -4.4L2.47 -3.18L.82 -2.55L1.37 -3.2Z', slate);
    shape(c, 'M-2.93 -3.95Q-.02 -3.17 2.87 -4.11', '', .36, warm);
    shape(c, 'M-2.96 -3.35Q-.08 -2.63 2.85 -3.45', '', .29, crimson);
    c.restore();
    c.save();
    c.rotate(bend);
    c.scale(1, clamp(lower / (20 * w), .55, 1.08));
    shape(c, 'M-3.3 -.1H3.3V5.23Q-.2 6.66 -3.3 5.08Z', navy);
    shape(c, 'M-3.3 5.08Q-.2 6.66 3.3 5.23', '', .41, ink);
    shape(c, 'M-2.85 4.46Q-.48 5.58 2.8 4.73L1.34 5.51L-1.51 5.59Z', slate);
    shape(c, 'M2.38 1.05L2.49 4.56L1.9 3.95ZM-2.38 1.54L-2.79 4.65L-2.14 3.84Z', sky);
    shape(c, 'M-2.7 2.68L-1.2 3.71M-2.63 3.38L-1.27 4.33M2.53 2.81L1.27 3.74M2.48 3.55L1.36 4.34', '', .24, warm);
    c.restore();
    oval(c, 0, 0, 2.43, 2.43, navy);
  }
  c.rotate(root + Math.atan2(Math.sin(bend - root), Math.cos(bend - root)) * .5);
  if (sleeve) {
    shape(c, 'M-2.03 -1.45L-.86 -2.5L.79 -2.62L2.07 -1.36L1.65 1.61L.11 2.76L-1.57 1.94Z', wine, .28);
    shape(c, 'M-1.99 -1.08L.07 -.3L1.9 -1.22L1.49 -.29L.06 .32ZM-1.56 .56L.02 1.37L1.48 .4L1.09 1.37L.03 1.95Z', deep);
    shape(c, 'M-1.68 -1.45L-.86 -2.23L1 -2.22L1.39 -1.79L-.82 -1.92Z', coral);
    chevron(c, .03, -1.43, .61);
    c.restore();
    return;
  }
  shape(c, 'M-2.32 -1.52Q-1.32 .42 -.48 .84L1.1 .71L-.34 1.63L-1.23 2.35Q-2.58 .61 -2.32 -1.52Z', d.shade);
  shape(c, 'M-.94 -1.36Q.56 -2.15 1.76 -.99L1.21 .27L.66 -.5Z', warm);
  shape(c, 'M1.6 -1.43Q2.65 -.19 1.67 1.12L1.87 -.28Z', pearl);
  shape(c, 'M-1.14 .75Q-.57 1.47 .68 .89', '', .21, skinDeep);
  c.restore();
}

// The signed width puts the key on the upper edge through the whole reach.
// Keep the shoulder cap round even when the elbow is foreshortened.
export function valShade(c: Ctx, d: Look, x: number, y: number, rotation: number, width: number,
  length: number, lower: boolean, leg: boolean, sleeve: boolean) {
  c.save();
  c.translate(x, y);
  c.rotate(rotation);
  c.scale(width, Math.abs(width));
  if (leg) {
    if (length > 1) {
      c.scale(1, length / (20 * Math.abs(width)));
      legLight(c, d, lower);
    }
    c.restore();
    return;
  }
  if (!lower) {
    if (sleeve) {
      shape(c, 'M-3.48 0C-3.18 -4.8 3.3 -4.55 3.5 0L3.45 .35H-3.45Z', d.skin);
    }
    shape(c, 'M-1.85 -2.69Q1.76 -4.54 3.29 -.36L1.17 -1.93L1.5 -1.29Z', warm);
    shape(c, 'M-.79 -3.09Q1.3 -3.65 2.56 -1.85Z', paper);
  }
  if (length > 1) {
    c.scale(1, length / (20 * Math.abs(width)));
    const first = sleeve ? '#982237' : d.shade, second = sleeve ? '#571D31' : skinDeep;
    if (lower) {
      shape(c, 'M-2.34 -.35L-.57 1.78L.4 1.49L-1.01 3.64L-.16 7.65L.48 6.48L-1.02 12.55L-1.53 19Q-1.67 15 -2.55 10Q-2.93 6 -2.34 -.35Z', first);
      shape(c, 'M-2.31 .27L-1.36 2.53L-1.95 3.47L-1.42 8.58L-2.46 10.15Q-3.09 6.25 -2.31 .27Z', second);
      shape(c, 'M-2.49 2.5Q-2.93 6 -2.44 9.76L-2.01 7.27Z', sky);
      shape(c, 'M2.28 .87Q3.05 6.9 1.94 12.28L1.57 8.37L1.05 9.58L1.92 5.47Z', sleeve ? '#FF7469' : warm);
      shape(c, 'M2.32 2.52L2.58 6.17L2.1 7.71Z', pearl);
      if (sleeve) {
        shape(c, 'M-1.99 14.43Q-.4 15.23 2.02 14.91L1.7 19.29Q-.14 19.85 -1.73 18.96Z', pearl, .3);
        shape(c, 'M-1.91 14.69L-.67 15.11L-.43 16.41L.38 16.93L-.39 17.23L.21 19.35L-1.77 18.99Z', '#ADB0C5');
        shape(c, 'M-1.94 15.47L1.94 16.58M-1.94 16.76L1.83 17.73M-1.76 17.83L1.68 18.63', '', .16, wine);
        shape(c, 'M-1.93 12.99L-1.25 9.29L-.71 7.81M.92 13.48L1.73 7.19', '', .18, coral);
      } else {
        shape(c, 'M-1.98 15.48Q-.4 16.43 1.85 15.74L1.7 18.71Q-.14 19.35 -1.73 18.29Z', navy, .24);
        shape(c, 'M-1.82 16.18L.54 16.87L-.34 17.91L-1.75 17.48Z', coral);
      }
    } else {
      shape(c, 'M-3.33 -.2L-2.4 1.18L-2.25 4.61L-.45 8.1L-1.24 7.71L.65 11.81L-1.17 10.63L-.47 15.28L-1.69 17.25L-1.94 20.74Q-3.23 14.44 -3.15 8Z', first);
      shape(c, 'M-3.07 7.5L-2.22 10.18L-.81 11.93L-2.37 11.27L-1.62 15.49L-2.49 17.85Z', second);
      shape(c, 'M-3.21 5.14L-2.77 9.85L-2.93 12.71Z', sky);
      shape(c, 'M3.38 .1L3.05 7.82L2.13 10.67L2.44 6.52L1.31 7.67L2.86 3.41Z', sleeve ? '#FF786B' : warm);
      shape(c, 'M2.93 1.83L3.35 1.01L3.12 5.88L2.59 6.53Z', pearl);
      if (sleeve) {
        shape(c, 'M-3.65 -.09H3.65V4.69Q.25 6.12 -3.65 4.84Z', d.skin);
        shape(c, 'M-3.53 -.07L-2.23 2.55L-2.21 1.55Q-.94 4.67 .59 5.22L-3.55 5.07Z', d.shade);
        shape(c, 'M2.89 .49L3.45 1.03L2.86 3.67L2.26 2.57Z', pearl);
      }
    }
  }
  c.restore();
}

// The split hem rotates with the thigh. Only ink the exposed sides and hem
// so the shorts can disappear under the waist in a deep defensive stance.
function shorts(c: Ctx, far: boolean, length: number, kit?: UniformFabric) {
  c.scale(far ? -1 : 1, clamp(length / 19, .56, 1.04));
  shape(c, 'M-4.94 4L4.65 3L4.97 8.08Q-.24 7.55 -4.72 8.92Z', kit?.deep ?? navy, .34);
  shape(c, 'M-4.21 7.19L4.41 6.6L4.59 7.97Q-1.25 7.19 -4.23 8.58Z', wine);
  const panel = 'M2.12 -4.55Q5.58 -2.84 5.42 .86L5.23 2.17L5.93 4.07L5.53 4.23L6.17 6.16Q5.05 7.38 2.82 7.16Q-2 7.24 -5.28 8.31L-6.08 2.8L-5.28 -2.07';
  shape(c, panel, kit?.shorts ?? (far ? '#202942' : '#283456'));
  shape(c, 'M-5.76 2.65L3.31 -2.53L-.85 1.29L2.47 .61L-3.72 3.51L.72 5.37L-2.39 4.96L-1.83 6.78L-5.24 7.88Z', kit?.deep ?? navy);
  shape(c, 'M-5.59 3.58L-2.75 4.45L-4.23 4.54L-3.53 6.1L-5.28 7.84Z', ink);
  shape(c, 'M-2.25 3.58L2.13 1.53L.29 3.16L2.04 3.08L.29 4.04Z', kit?.light ?? '#51628B');
  shape(c, 'M.16 -3.66L2.28 -4.33Q5.27 -2.8 5.39 1.01L5.18 2.17L5.87 4.12L5.46 4.23L6.15 6.14L4.62 6.87L.38 6.76L2.13 4.81Z', kit?.stripe ?? orange);
  shape(c, 'M.16 -3.66L2.33 -3.86L2.65 1.08L4.97 3.64L3.22 3.18L5.81 6.14L3.46 6.81L.92 6.63L2.34 4.82Z', kit?.fold ?? fold);
  shape(c, 'M3.4 -3.04Q4.81 .16 4.06 2.07L5.5 5.47L3.28 4.61L4.05 6.43L1.29 6.06L.52 6.82L4.69 6.77L6.09 6.16L5.52 4.24L5.87 4.11L5.15 2.24Q5.56 -1.48 3.4 -3.04Z', kit?.deep ?? deep);
  shape(c, 'M2.8 -2.6L3.87 .41L3.56 1.74L3.11 .61ZM2.63 5.07L4.9 6.01L3.29 5.8Z', warm);
  c.save();
  c.translate(.94, -.92);
  c.scale(.74, .85);
  shape(c, mesh, '#7F142D55');
  c.restore();
  shape(c, 'M.09 -2.45Q.38 1.86 2.03 4.8L.26 6.81M-5.41 7.2Q-2.24 6.04 2.63 6.13', '', .19, thread);
  shape(c, 'M-5.37 7.38Q-2.28 6.31 1.71 6.39Q4.85 6.54 5.87 5.43L6.17 6.16Q5.05 7.38 2.82 7.16Q-2 7.24 -5.28 8.31Z', warm, .18);
  chevron(c, -.28, 4.74, .96);
  shape(c, panel, '', .42);
}

// The gathered sleeve ends above the elbow. Keep the cuff on the humerus
// and let the clipped compression layer follow the bend underneath it.
export function valSleeve(c: Ctx, shoulder: Point, root: number, w: number, length: number, team: number) {
  if (length < 1) return;
  const kit = uniformFabric(team);
  c.save();
  c.translate(...shoulder);
  c.rotate(root);
  c.scale(w, w);
  c.translate(0, 4.54 * length / (20 * w));
  c.scale(1, Math.min(length / 15, 1));
  const sleeve = 'M-3.67 -.57Q-.48 .77 3.54 -.68L4.14 1.12L3.67 1.62L4.76 4.09L4.35 4.52L4.94 6.18L3.24 7.68L2.91 8.84Q.14 9.84 -3.25 8.73L-3.24 7.54L-4.73 6.34L-4.02 5.33L-4.67 4.69L-3.88 2.05L-4.14 1.35Z';
  shape(c, sleeve, kit?.jersey ?? crimson, .5);
  shape(c, 'M-3.62 .94L2.77 2.34L.92 2.41L3.52 4.28L-1.71 2.91L-3.81 4.8L-1.86 4L.15 5.45L-2.73 5.15L1.63 7.34L-2.15 6.94L-2.89 8.11L-4.49 6.27L-3.81 5.31L-4.41 4.61L-3.56 2.01Z', kit?.fold ?? deep);
  shape(c, 'M-4.34 6.21L-2.04 6.49L-.93 7.54L1.86 7.81L-2.96 8.11ZM4.53 6.11L1.46 6.87L3.5 5.55L2.58 5.53L4.11 4.52Z', wine);
  shape(c, 'M-2.93 1.29L3.41 .88L3.19 1.7L4.32 3.91L1.13 2.52L2.88 2.67ZM-1.26 3.47L1.71 4.53L.83 4.91Z', kit?.light ?? orange);
  shape(c, 'M-3.66 -.57Q-.48 .77 3.54 -.68L3.94 .65Q.2 2.15 -3.99 .96Z', kit?.stripe ?? navy, .22);
  shape(c, 'M-3.69 .42Q-.47 1.52 3.67 .19M3.41 1.15L3.05 1.67L4.32 4.06L3.84 4.47L4.51 6.02', '', .28, thread);
  shape(c, 'M-3.49 7.31Q-.06 8.4 3.44 7.28L3.01 8.81Q.16 9.92 -3.26 8.82Z', kit?.stripe ?? navy, .29);
  shape(c, 'M-3.1 8.21Q.08 9.29 3.06 8.19', '', .55, pearl);
  c.restore();
}

// Keep the outside tread at ankle + 4.7 in both projections. A broad toe
// foreshortens the vamp without flattening the tongue or losing the laces.
function frontSneaker(c: Ctx, far: boolean) {
  const white = far ? '#E3E4ED' : pearl;
  shape(c, 'M-3.79 2.73Q-3.8 .75 -3.01 -.74L-3.27 -3.74L-2.72 -4.04L-1.21 -3.55L1.97 -3.69L3.08 -4.1L3.29 -1.05Q4.33 .9 4.24 2.73L3.61 4.17Q.37 5.07 -3.42 4.12Z', navy, .48);
  shape(c, 'M-3.32 2.05L-2.69 -.83L-2.96 -3.55L-1.62 -2.94L-.91 .28L1.78 .18L2.05 -3.21L2.91 -3.63L2.83 -.74L3.92 1.77L.61 3.33Z', orange);
  shape(c, 'M-1.69 -2.78L-1.32 -4.78Q0 -5.21 1.44 -4.72L1.77 -2.52L2.64 .92L-2.22 1.01Z', wine, .28);
  chevron(c, .06, -4.02, .67);
  shape(c, 'M-1.76 -2.84L2.02 -1.83L-2.03 -.84L2.37 .05M1.77 -2.9L-1.83 -1.84L2.19 -.94L-2.17 .18', '', .32, white);
  shape(c, 'M-3.51 2.76Q-3.11 .39 -.78 -.05Q2.79 -.45 3.87 2.31L3.26 3.64L-2.76 3.68Z', crimson, .24);
  shape(c, 'M-2.99 2.1Q-2.49 .26 -.36 .2Q2.41 -.06 3.18 1.93Q.46 1.27 -2.99 2.1Z', white);
  shape(c, 'M-2.73 1.82Q-2.37 .94 -1.36 .77L-1.92 1.39L.83 1.58Z', '#AFB7CB');
  shape(c, 'M-3.72 2.48Q.11 3.26 4.09 2.31L4.04 3.88L3.57 4.45L-3.06 4.66L-3.71 4.17Z', white, .34);
  shape(c, 'M-3.33 4.39Q-.02 2.68 3.78 4.26L2.58 4.66H-2.41Z', slate, .19);
  shape(c, 'M-1.65 4.19L-.79 3.91L-.5 4.24M.04 4.24L.48 3.95L1.4 4.24', '', .18, sky);
}

function sneakers(c: Ctx, far: boolean, back: boolean, lifted: boolean) {
  const white = far ? '#DBE3F1' : pearl;
  if (back && lifted) {
    // Toe points away. The forefoot and heel tread replace the side view.
    shape(c, 'M-3.6 -3.5L.17 -2.51L2.86 -3.28L3.71 .27L4.32 6.07L-2.89 5.11Z', navy, .68);
    shape(c, 'M-3.17 -1.68L.37 -.55L2.86 -1.87L3.5 .99L.12 3.76L-3.13 1.25Z', orange);
    shape(c, 'M-1.59 -3.42L-.23 -3.06L.21 .59L-1.14 .24Z', coral, .26);
    shape(c, 'M-3.54 3.94Q-3.81 .33 -.78 .23Q2.59 .12 3.34 3.77L4.15 7.4Q4.32 10.64 1.1 10.9Q-2.2 11.17 -2.73 8.66Z', white, .61);
    shape(c, 'M-2.92 4.25Q-2.87 .53 -.49 .96L2.08 2.15L2.62 4.78L-.42 4.1L-2.41 5.96ZM-2.09 7.86L.41 6.46L3.41 6.98Q4.14 10.26 .77 10.19Q-1.85 10.2 -2.09 7.86Z', navy);
    shape(c, 'M-2.73 3.19L-.86 2.04L1.98 3.16M-1.24 8.19L.97 8.86L2.64 7.75', '', .47, orange);
    shape(c, 'M-2.04 6.51L-.27 4.81L2.46 5.47L.02 5.98Z', coral);
    return;
  }
  if (back) c.scale(.8, 1);
  shape(c, 'M-3.87 2.96L-3.25 .36L-3.95 -3.68L-2.86 -3.86Q-.17 -2.11 1.58 -2.94L2.75 -4.05L4.05 -1.14L6.98 .39Q11.01 .33 11.18 2.72L10.73 3.66L-2.96 4.03Z', navy, .46);
  shape(c, 'M-3.26 -3.19L-1.24 -2.16L-.81 .06L3.24 -.13L6.1 1.76L3.67 2.94L-2.78 2.57Z', orange);
  shape(c, 'M-3.43 2.7L-2.99 -.06L-1.14 1.24L3.74 .36L1.61 2.36L5.19 2.79Z', coral);
  shape(c, 'M-2.73 -1.46L-.42 .78L4.43 -.59L1.61 1.88L2.36 1.03L-.65 1.98Z', white, .24);
  shape(c, 'M1.04 -1.95L2.66 -3.65L3.97 -1.04L6.77 .65L5.24 2.09L2.79 .52Z', '#303F61');
  shape(c, 'M1.58 -1.79L3 -2.3M2.34 -.82L3.86 -1.45M3.29 .03L4.92 -.73M4.46 .78L5.71 .05', '', .41, paper);
  shape(c, 'M5.68 1.84L7.25 .76Q10.1 .63 10.77 2.28L8.05 2.96Z', white);
  shape(c, 'M-3.51 -2.41L-3.69 -4.46L-2.72 -4.77L-2.41 -2.08ZM5.54 2.46L8.67 2.04Q10.59 1.19 11.08 2.27L7.42 3.21Z', crimson, .22);
  shape(c, 'M-2.86 -.29L-.84 1.76L1.14 1.29M6.89 .98L7.88 1.87', '', .18, thread);
  shape(c, 'M-3.92 2.08L-.42 2.68L2.26 2.08Q5.41 3.61 11.13 2.03L11.09 3.32Q10.32 4.8 5.41 4.72L2.09 4.03L1.01 4.69H-3.11L-4.1 3.73Z', white, .4);
  shape(c, 'M-3.43 3.16L1.7 3.28L.53 4.28L-2.94 4.17ZM3.87 3.56L6.12 3.91L10.42 2.98Q9.77 4.36 5.2 4.29Z', slate);
  shape(c, 'M-2.72 3.48H.51L-.15 4.06H-2.58ZM7.11 3.95L9.71 3.31L8.91 4.03Z', orange);
}

export function valLegKit(c: Ctx, d: Look, hip: Point, pose: Leg, far: boolean, back: boolean,
  root: number, bend: number, upper: number, lower: number, front = false) {
  const kit = uniformFabric(d.team ?? 0);
  const [, , x, y, tilt] = pose;
  c.save();
  c.translate(...hip);
  // Keep the hip rounded even when the knee points up and the leg panel
  // turns horizontal. The seat stays between the sockets through torso twists.
  oval(c, 0, 0, 5.23, 5.23, kit?.shorts ?? '#283456', .4);
  c.rotate(root);
  shorts(c, far, upper, kit);
  c.restore();
  if (!far) {
    c.save();
    c.translate(0, hip[1] - 4);
    shape(c, 'M-8.49 -.83Q0 -2.05 8.49 -.83L7.59 3.19L2.5 7.53Q0 6.27 -2.5 7.53L-7.59 3.19Z', kit?.shorts ?? '#283456');
    shape(c, 'M-7.33 2.51L-.36 4.24L6.58 2.72L1.27 5.18L2.5 7.53Q0 6.27 -2.5 7.53L-1.4 5.37Z', kit?.deep ?? navy);
    shape(c, 'M-2.5 7.53Q0 6.27 2.5 7.53M.08 6.74L.19 4.79', '', .4);
    c.restore();
  }
  c.save();
  c.translate(x, y);
  c.rotate(bend);
  c.scale(d.build, clamp(lower / 18, .48, 1));
  shape(c, 'M-1.92 .4L-2.01 -3.94L-2.43 -7.54Q-.34 -6.51 2.37 -7.58L1.87 -3.92L1.92 .4', pearl, .41);
  shape(c, 'M-2.18 -7.21L-.65 -6.81L-.48 -4.82L.23 -4.41L-.86 -3.62L-.23 -.36H-1.76Z', '#96A4C5');
  shape(c, 'M-2.14 -6.21Q0 -5.41 2.07 -6.25', '', .59, navy);
  shape(c, 'M-1.97 -5.18L-.22 -4.94L1.93 -5.23', '', .42, coral);
  c.restore();
  c.save();
  c.translate(x, y);
  c.rotate(tilt);
  if (far && (front || back || Math.abs(tilt) < .25)) c.scale(-1, 1);
  if (front && !back) frontSneaker(c, far);
  else sneakers(c, far, back, y < -12);
  c.restore();
}

// A loose strap hangs from the belt at the hip. The buckle stays registered
// to the belt while the free end trails the motion of the upper body.
function hipStrap(c: Ctx, flap: number) {
  c.save();
  c.translate(-4.7, -1.35);
  c.rotate(.54 + .43 * flap);
  shape(c, 'M-.94 -.71L1 -.84L1.23 3.37Q1.17 6.84 2.3 10.76L-.14 10.03Q-.91 6.38 -.94 -.71Z', wine, .36);
  shape(c, 'M-.61 .12L.79 1.16Q.32 5.61 1.75 10.2L.52 9.77L-.44 5.05L.09 5.8Z', crimson);
  shape(c, 'M-.58 3.66Q-.48 7.21 .13 9.53L1.84 10.04M.92 5.97L1.58 9.01', '', .22, thread);
  shape(c, 'M-1.26 .86L1.37 .63L1.53 2.72L-1.11 2.94ZM-.74 1.25L-.68 2.44L1.03 2.3L.93 1.12Z', gold, .15, wine);
  shape(c, 'M-1.16 1.9L-1.22 .88L1.21 .68L.53 .99L-.94 1.21Z', paper);
  c.restore();
}

function waistband(c: Ctx, back: boolean, profile: boolean, flap: number, kit?: UniformFabric) {
  c.save();
  if (profile) c.scale(1.34, 1);
  // Carry fabric down behind the belt to bridge a leaning waist to level hips.
  shape(c, 'M-9.1 -2.17L9.1 -2.17Q9.92 1.08 8.07 4.45L-.25 4.52L-8.07 4.45Q-9.92 1.08 -9.1 -2.17Z', kit?.shorts ?? '#283456');
  shape(c, 'M-9.37 -.49Q-.6 1.39 9.6 -.65L5.73 2.62L8.44 2.26L1.09 4.02L.19 3.44L-8.02 3.53L-5.62 3.03Z', kit?.deep ?? navy);
  shape(c, 'M-9.4 -.55L8.88 -.21L.99 1.93L4.02 2.96L-3.1 2.27Z', ink);
  // The belt rises over the leading hip, with a cord-laced front closure.
  shape(c, 'M-9.05 -3.31Q-.1 -1.98 9.06 -3.86L10.34 -.45Q.53 1.52 -10.45 .02Z', wine, .47);
  shape(c, 'M-9.23 -2.75Q.02 -1.34 9.17 -3.26L9.54 -1.53L2.41 -.3L5.36 -1.34L-6.14 -.33L-9.83 -.79Z', kit?.stripe ?? deep);
  shape(c, 'M-8.89 -2.82Q.1 -1.49 9.09 -3.38', '', .29, warm);
  shape(c, 'M-9.18 -3.39L-8.21 -3.39L-9.05 .51L-10.27 .44ZM7.1 -3.78L8.13 -3.87L9.15 -.1L7.95 .13Z', navy, .24);
  if (!back) {
    if (profile) c.translate(4.26, 0);
    hipStrap(c, flap);
    c.save();
    c.rotate(flap * .61);
    shape(c, 'M-.56 -.46Q.38 1.01 -1.03 4.86L.59 4.38L.86 2.21L1.68 3.24L2.47 2.87L.91 -.41Z', wine, .27);
    shape(c, 'M.24 .61L-.56 4.28L.23 4.01ZM.91 .13L1.51 2.41L2.06 2.7Z', crimson);
    shape(c, 'M-1.05 4.69L-.57 4.54L-.72 5.59L-1.22 5.67ZM1.94 3.11L2.4 2.92L2.68 3.68L2.2 3.84Z', thread, .14);
    c.restore();
    shape(c, 'M-1.05 -1.89L1.14 -.16M1.11 -1.98L-1.02 -.14M2.11 -2.25L3.87 -2.48L4.11 -.43L2.31 -.23ZM2.23 -1.18L3.96 -1.38', '', .35, thread);
  } else {
    chevron(c, 0, -1.11, .97);
  }
  c.restore();
}

// A standing inner collar peeks out above the bound V. Compress the opening
// toward the far shoulder as the chest rotates into profile.
function neckline(c: Ctx, back: boolean, profile: boolean, v: string) {
  const edge = back ? 'M-5.44 -31.61Q-.02 -30.04 5.38 -31.61'
    : profile ? 'M-4.18 -31.98Q.44 -30.72 3.74 -29.69L6.73 -25.75L6.27 -30.45'
    : 'M-5.44 -31.61L-2.89 -30.28L-2.1 -27.87L.17 -25.92L2.75 -28.29L3.05 -30.25L5.38 -31.61';
  shape(c, edge + (profile ? 'L7.51 -29.03L6.78 -22.76L-4.69 -29.73Z'
    : back ? 'L5.86 -29.53Q0 -24.17 -5.85 -29.53Z'
    : 'L5.86 -29.53L.15 -23.07L-5.85 -29.53Z'), navy, .37);
  shape(c, edge, '', .29, thread);
  shape(c, v, '', 1.68, navy);
  shape(c, v, '', .82, warm);
  shape(c, v, '', .25, wine);
  if (!back) {
    c.save();
    if (profile) c.translate(6.62, .34);
    shape(c, 'M-1.49 -24.02L.22 -23.04L1.9 -24.11L.17 -21.95Z', gold, .19, wine);
    c.restore();
  }
}

function chest(c: Ctx, back: boolean, profile: boolean, kit?: UniformFabric) {
  // The dark sash underlaps a lit orange panel. Its stepped edge echoes
  // the rank chevrons and continues around the side seam in profile.
  c.save();
  if (profile) {
    c.translate(6.12, -.22);
    c.scale(.52, 1);
  }
  if (back) c.scale(-1, 1);
  shape(c, 'M-12 -31L-7.71 -30.1L-1.65 -22.55L3.96 -20.69L1.04 -20.52Q6.32 -15.23 11.3 -8.36L9.37 -7.16L-11.58 -18.92Z', wine);
  shape(c, 'M-10.56 -28.99L-8.6 -29.79L-2.24 -22.4L2.13 -21.16L-.62 -21.02L7.58 -12.63L1.53 -16.22L-4.56 -16.39L-10.48 -20.46Z', kit?.fold ?? deep);
  shape(c, 'M-10.21 -19.23L-5.48 -18L-1.4 -18.33L6.1 -12.36L4.39 -14.78L10.13 -9.38L8.87 -7.56L.92 -10.65L-4.82 -14.55L-2.55 -12.32Z', kit?.stripe ?? navy);
  shape(c, 'M-7.86 -29.42L-1.51 -22.34L3.72 -20.81L.89 -20.55Q6.09 -15.66 10.3 -9.65', '', .43, warm);
  shape(c, 'M-7.35 -16.89L-3.92 -15.31L-1.38 -13.14M3.72 -18.46L7.4 -14.31', '', .19, thread);
  if (!back && !profile) {
    oval(c, -5.62, -21.31, 1.95, 1.95, navy, .17);
    oval(c, -5.62, -21.31, 1.69, 1.69, thread);
    oval(c, -5.62, -21.31, 1.38, 1.38, wine);
    chevron(c, -5.62, -21.3, 1.03);
  }
  c.restore();
}

export function valUniform(c: Ctx, d: Look, flap: number, back: boolean, profile: boolean, kit?: UniformFabric) {
  c.save();
  c.scale(d.build, 1);
  const swing = clamp(flap, -.85, .85);
  // Show the shaded lining of the vent clear of the rib cage.
  shape(c, 'M-10.44 -9.71L-11.49 -6.76Q-10.58 -5.02 -7.46 -5.04L8.79 -6.21L10.37 -8.49Z', wine, .39);
  shape(c, 'M-8.57 -11Q-6.71 -6.47 -9.09 -2.21L9.11 -2.27Q7.08 -6.21 8.42 -11Z', d.skin, .46);
  shape(c, 'M-8.21 -9.07L8.32 -10.02L7.8 -6.59L3.67 -5.44L5.58 -6.78L-2.71 -5.61L-1.12 -6.45L-6.49 -5.65L-7.09 -3.05L-8.33 -3.13Z', d.shade);
  shape(c, 'M-7.91 -8.33L7.47 -8.66L-7.74 -6.46Z', skinDeep);
  shape(c, 'M7.54 -6.99L8.34 -3.67L6.93 -3.28ZM-6.67 -5.04L-6.61 -3.14L-7.38 -3.28Z', warm);
  if (!back) shape(c, 'M.09 -5.84L.51 -4.22L.18 -3.61L-.09 -4.48Z', skinDeep);
  waistband(c, back, profile, swing, kit);

  const neck = 'M-11.54 -27.76L-5.46 -29.53Q-2.68 -30.71 -3.14 -35.59H3.27Q2.99 -30.54 5.79 -29.48L11.7 -27.7';
  shape(c, neck + 'Q13.2 -24.67 9.35 -20.27L-9.38 -20.27Q-13.26 -24.56 -11.54 -27.76Z', d.skin);
  shape(c, neck, '', .4);
  shape(c, 'M-2.8 -34.8L3.01 -35.03L2.82 -31.57L.44 -30.39L-.61 -27.02L-3.11 -29.34L-8.74 -27.87L-4.02 -29.78Z', d.shade);
  shape(c, 'M-2.81 -34.87L2.99 -34.8L2.01 -32.6L-1.09 -30.9L-2.91 -31.67Z', skinDeep);
  shape(c, 'M3.55 -30.49L5.33 -29.21L9.86 -27.76L5.07 -28.27Z', pearl);

  const opening = back ? 'M-5.85 -29.53Q-.43 -26.27 5.86 -29.53'
    : profile ? 'M-4.69 -29.73Q.81 -27.58 6.78 -23.49L7.51 -29.03'
    : 'M-5.85 -29.53Q-3.76 -26.38 .15 -23.91Q4.17 -26.24 5.86 -29.53';
  const vest = opening + (profile
    ? 'L9.36 -28.42C9.66 -24.04 14.32 -22.74 12.63 -18.21L9.21 -12.27L9.78 -10.67L9.03 -10.15L10.16 -8.42'
    : 'L11.58 -27.86C10.38 -24.86 10.12 -22.69 11.82 -18.16L8.94 -12.38L9.71 -11.19L8.91 -10.64L10.16 -8.42')
    + 'Q1.12 -9.01 -6.82 -7.34L-11.49 -6.76L-10.14 -10.36L-10.68 -10.81L-9.21 -12.46L-11.73 -18.29'
    + (profile ? 'L-9.84 -20.65Q-2.79 -20.72 -6.12 -29.16Z' : 'Q-8.27 -22.13 -10.38 -28.31Z');
  shape(c, vest, kit?.jersey ?? orange);
  c.save();
  c.clip(contour(vest));
  shape(c, 'M-11.91 -30.09L-6.17 -24.27L-5.04 -17.01L-.06 -14.29L-3.56 -14.94L4.69 -10.41L-.17 -11.33L2.25 -10.07L-6.19 -11.09L-3.06 -8.95L-10.9 -6.11L-12 -17Z', kit?.fold ?? fold);
  shape(c, 'M-10.46 -17.89L-6.34 -13.52L-7.54 -13.75L-1.64 -10.21L-6.81 -11.63L-5.46 -10.21L-9.76 -10.48ZM1.43 -8.54L9.83 -14.65L7.75 -11.66L9.62 -11.54L4.5 -9.6L5.42 -10.87Z', kit?.deep ?? deep);
  shape(c, 'M4.47 -28.33L9.66 -28.33L7.99 -23.8L7.54 -25.45L4.26 -22.8ZM2.26 -22.74Q8.45 -22.33 10.62 -19.78L8.51 -20.19L9.46 -18.74L4.39 -20.89L5.61 -21.09ZM-6.43 -10.32L-.49 -9.13L-5.44 -9.17Z', kit?.light ?? '#FFC174');
  shape(c, 'M6.21 -28.72L9.62 -27.71L7.86 -27.39L6.51 -25.76ZM7.77 -21.65L10.31 -20.13L8.91 -20.34ZM6.63 -12.41L10.78 -18.16L8.83 -14.79Z', warm);
  c.save();
  c.translate(profile ? 8.04 : 5.27, -22.26);
  c.rotate(.26);
  shape(c, mesh, '#A220263D');
  c.restore();
  chest(c, back, profile, kit);
  if (profile) {
    shape(c, 'M-11 -22L-5.68 -29.29L-3.76 -29.88Q-1.43 -22.13 -.15 -19.37L-2.91 -11.46L-1.15 -6.12L-10.62 -5.96L-12 -17Z', kit?.stripe ?? navy);
    shape(c, 'M-10.02 -20.92Q-3.17 -20.88 -6.12 -29.16', '', 1.31, kit?.jersey ?? crimson);
    shape(c, 'M-10.02 -20.92Q-3.17 -20.88 -6.12 -29.16', '', .29, warm);
    shape(c, 'M-11.3 -18.67L-4.14 -16.96L-6.48 -12.07L-6.86 -15.41Z', slate);
    shape(c, 'M-2.26 -23.48L-.57 -19.13L-3.09 -11.54L-2.39 -8.02', '', .29, thread);
  } else {
    for (const side of [-1, 1]) {
      c.save();
      c.scale(side, 1);
      const binding = side < 0 ? 'M10.01 -27.99Q7.68 -22.32 11.24 -17.98' : 'M11.12 -27.94Q9.21 -22.54 11.41 -17.84';
      shape(c, binding, '', 1.43, kit?.stripe ?? navy);
      shape(c, binding, '', .38, warm);
      shape(c, 'M9.66 -20.13L11.92 -17.78L9.34 -12.32L10.03 -10.22L11.41 -6.12L7.11 -6.65L7.62 -11.53Z', kit?.stripe ?? navy);
      shape(c, 'M9.35 -16.18L8.04 -11.08L8.54 -9.72L8.13 -8.72', '', .21, kit?.jersey ?? crimson);
      c.restore();
    }
  }
  // Pinched folds and topstitching sit on top of the colour blocking.
  shape(c, 'M-8.99 -12.38L-6.74 -11.04L-8.06 -11.42L-6.44 -10.33ZM4.36 -10.26L8.83 -12.71L7.31 -11.43L8.91 -11.31Z', wine);
  shape(c, 'M-6.53 -10.27L-4.14 -9.78M5.68 -10.08L7.97 -10.79M8.44 -24.74L9.19 -26.44', '', .17, warm);
  c.restore();
  shape(c, vest, '', .43);
  neckline(c, back, profile, opening);
  c.save();
  c.translate(-7.1, -7.83);
  c.rotate(.12 * swing);
  shape(c, 'M-4.39 1.07L-3.29 -.68Q5.02 -2.61 16.64 -1.96L17.37 -.36Q6.98 -.74 -4.39 1.07Z', kit?.stripe ?? navy, .28);
  shape(c, 'M-3.73 .32Q5.61 -1.54 16.9 -1.35', '', .46, warm);
  c.restore();
  if (!profile && !back) {
    shape(c, 'M-8.68 -17.74Q-7.05 -14.29 -7.42 -8.02', '', .55, wine);
    shape(c, 'M-8.68 -17.74Q-7.05 -14.29 -7.42 -8.02', '', .25, thread);
    oval(c, -7.44, -7.43, .57, .87, gold, .16);
    oval(c, -7.44, -7.37, .29, .53, wine);
  }
  c.restore();
}
