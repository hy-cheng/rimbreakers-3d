import { type Look, courtLook } from './cast';
import { type Ctx, clamp, courtLight, fabric, ink, piping, shape, uniformFabric, warmRim } from './ink';
import { crimson, isVal, valKnee, valLegContour, valLegKit, valShade, valSleeve, valUniform } from './valBody';

export type Point = [number, number];
export type Arm = [
  elbowX: number,
  elbowY: number,
  wristX: number,
  wristY: number,
  hand: 'open' | 'fist' | 'flick',
  tilt: number,
];
export type Leg = [kneeX: number, kneeY: number, ankleX: number, ankleY: number, tilt: number];

const compression = '#2C344D', seam = '#171D32', reflected = '#576889';
const { key, bounce, occlusion } = courtLight;

// Both segments wind in the same direction. Stroke the silhouette before
// filling so a bent joint never has an outline cutting through its centre.
function segment(c: Ctx, x: number, y: number, angle: number, length: number, w: number, lower: boolean, leg: boolean) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(w, w);
  const h = length / w;
  if (lower) {
    // The forearm peaks closer to the elbow than the calf does to the knee.
    const peak = h * (leg ? 0.39 : 0.27);
    c.moveTo(-2.45, 0);
    c.bezierCurveTo(-2.45, -3.25, 2.45, -3.25, 2.45, 0);
    c.bezierCurveTo(2.32, peak * 0.48, 2.85, peak * 0.62, 2.63, peak);
    c.bezierCurveTo(2.47, h * 0.62, 1.45, h * 0.84, 1.66, h);
    c.quadraticCurveTo(0, h + 1.6, -1.65, h);
    c.bezierCurveTo(-1.43, h * 0.78, -2.97, h * 0.61, -2.83, peak);
    c.quadraticCurveTo(-2.83, peak * 0.6, -2.45, 0);
  } else {
    c.moveTo(-3.48, 0);
    c.bezierCurveTo(-3.18, -4.8, 3.3, -4.55, 3.5, 0);
    c.quadraticCurveTo(3.75, h * 0.16, 3.1, h * 0.35);
    c.bezierCurveTo(3.36, h * 0.61, 2.62, h * 0.72, 2.39, h);
    c.bezierCurveTo(2.2, h + 3.27, -2.45, h + 3.25, -2.44, h);
    c.bezierCurveTo(-2.48, h * 0.8, -3.46, h * 0.71, -3.22, h * 0.4);
    c.quadraticCurveTo(-3.55, h * 0.18, -3.48, 0);
  }
  c.closePath();
  c.restore();
}

// Project the high key onto each segment's normal so the lit edge stays
// on top during a reach. The opposite edge picks up a thin band of sky.
function keySide(angle: number) {
  return 0.55 * Math.cos(angle) > Math.sin(angle) ? 1 : -1;
}

function shadeBone(c: Ctx, x: number, y: number, angle: number, length: number, w: number,
  lower: boolean, leg: boolean, covered: boolean, shade: string) {
  if (length < 2) return;
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(keySide(angle) * w, length / 20);
  if (lower) {
    shape(c, leg
      ? 'M-2.26 -.5Q-2.88 7 -2.39 10C-2 13 -1.45 16 -1.56 20Q-.96 19.8 -.6 17Q-1.06 14 -.25 11Q.53 8 -.74 5L-.65 7Q-1.74 4 -1.01 1Q-2.01 .56 -2.26 -.5Z'
      : 'M-2.3 -.32Q-2.87 6 -2.21 10Q-1.85 16 -1.54 20Q-.3 19.1 -.88 14Q-.39 8 .59 5L-.81 6.83L-1.29 4Q-.46 1 -2.3 -.32Z', shade);
    shape(c, 'M-2.33 3Q-2.81 8 -1.98 12L-1.54 14Q-1.95 11 -1.56 10L-1.02 8Q-2.11 8 -2.33 3Z', occlusion);
    shape(c, 'M2.26 1.2Q2.93 6 2.03 10.24L1.63 12Q2.28 6 2.03 4Z', covered ? reflected : key);
    shape(c, 'M-2.39 3Q-2.86 7 -2.25 10.32Q-2.44 7 -2.18 5Z', bounce);
  } else {
    shape(c, 'M-3.32 0Q-3.16 12 -2.32 20Q-.84 19.35 -1.24 17Q-1.48 12 .41 9L-1.49 10.8Q-1.09 8 -1.47 6L-2.14 7Q-2.53 3 -1.53 0Q-2.63 -1 -3.32 0Z', shade);
    shape(c, 'M-3.08 7Q-3.28 13 -2.24 16L-2.34 13Q-1.08 12 -.37 10.21L-2.45 11.3Z', occlusion);
    shape(c, 'M3.27 -.2Q3.65 3 2.91 6L2.77 5.1Q3.09 2 2.81 .48ZM2.91 8Q3.15 11 2.41 15L2.43 12Z', covered ? reflected : key);
    shape(c, 'M-3.13 1Q-3.46 5 -2.96 8L-2.8 6Q-3.08 4 -3.13 1Z', bounce);
    if (!leg && !covered) {
      shape(c, 'M-2.4 7.4Q-.32 7.9 1.91 4Q.37 7.86 -1.64 8.22Z', shade);
    }
  }
  c.restore();
}

function limb(c: Ctx, d: Look, [x, y]: Point, [a, b, u, v]: Arm | Leg, leg: boolean, far: boolean, covered: boolean) {
  const val = isVal(d);
  const w = d.build * (val ? (leg ? 1.1 : 0.82) : (leg ? 1.24 : 0.92));
  const top = val ? w * (leg ? 1.14 : 1.07) : w;
  const upper = Math.hypot(a - x, b - y), lower = Math.hypot(u - a, v - b);
  const root = Math.atan2(x - a, b - y), bend = Math.atan2(a - u, v - b);
  const skin = courtLook(d), shade = covered ? seam : skin.shade;
  c.beginPath();
  if (val && leg) {
    valLegContour(c, x, y, root, upper, top, false);
    valLegContour(c, a, b, bend, lower, w, true);
  } else {
    segment(c, x, y, root, upper, top, false, leg);
    segment(c, a, b, bend, lower, w, true, leg);
  }
  c.strokeStyle = ink;
  c.lineWidth = val ? (leg ? .86 : .78) : 1.03;
  c.stroke();
  c.fillStyle = covered ? (val ? crimson : compression) : skin.skin;
  c.fill();
  if (far) {
    c.fillStyle = '#3023432B';
    c.fill();
  }

  if (val) {
    c.save();
    c.clip();
    valShade(c, d, x, y, root, keySide(root) * top, upper, false, leg, covered);
    valShade(c, d, a, b, bend, keySide(bend) * w, lower, true, leg, covered);
    // The left socket stays negative even in profile, where both feet face forward.
    if (leg) valKnee(c, d, a, b, root, bend, upper, lower, w, x < 0);
    c.restore();
    return { root, bend, upper, lower, w };
  }
  shadeBone(c, x, y, root, upper, w, false, leg, covered, shade);
  shadeBone(c, a, b, bend, lower, w, true, leg, covered, shade);
  c.save();
  c.translate(a, b);
  c.rotate(bend);
  c.scale(keySide(bend) * w, w);
  if (leg) {
    shape(c, 'M-2.26 -1.31Q-1.41 .7 -.41 .98Q.4 1.1 .99 .75Q-.2 1.31 -.36 2.33Q-2.18 1.56 -2.26 -1.31Z', shade);
    shape(c, 'M-1.24 .74Q-.41 1.52 .94 .83M1.39 -1.61Q1.94 -.5 1.48 .33', '', 0.19, courtLight.seam);
  } else {
    shape(c, 'M-2.18 -1Q-1.32 .32 .99 .15Q-.95 .58 -1.52 2.11Q-2.2 .89 -2.18 -1Z', shade);
    shape(c, 'M-1.65 -.47Q-.61 .67 .85 .21', '', 0.21, courtLight.seam);
  }
  if (covered) {
    // A flatlock panel bends around the joint and stretches down the shin.
    shape(c, 'M1.97 -1.14Q2.42 .8 .96 2.23L1.52 5.64', '', 0.2, reflected);
    shape(c, 'M-2.22 1.87L.62 2.32L-1.09 2.66L.07 3.61L-2.18 2.84Z', seam);
  }
  c.restore();
  return { root, bend, upper, lower, w };
}

function highTop(c: Ctx, d: Look, far: boolean, back: boolean, lifted: boolean) {
  const f = fabric(d.team ?? 0);
  const white = far ? '#DAD8D3' : piping;
  if (back) {
    if (lifted) {
      // A recovering foot points into depth. Show the tread in place
      // of the side-view toe so there is only one silhouette.
      shape(c, 'M-3.73 2.91L-3.58 -2.94Q-.17 -1.84 2.51 -3.05L3.19 -.81L3.04 .41Q5.88 4.99 4.17 8.36L1.79 9.85Z', f.shorts, 0.55);
      shape(c, 'M-3.43 -.89Q-.76 -.17 2.89 -1.16L2.78 1.15L4.28 3.91L3.63 7.68L-3.53 3.14Z', f.stripe);
      shape(c, 'M-2.72 -1.78Q-.76 -1.02 1.99 -1.77L1.27 -.65L-.94 -.23ZM2.42 1.57Q4.94 4.17 3.6 7.36Z', d.trim);
      shape(c, 'M-3.84 3.3Q-3.85 -.35 -.62 .04Q2.01 .11 3.41 3.64L4.1 7.8Q4 10.8 .76 11Q-2.83 10.94 -2.69 8Z', white, 0.52);
      shape(c, 'M-3.18 3Q-.5 -2.49 2.42 3.18L2.89 5.49L-2.5 5.77ZM-1.88 7.5L3.18 7Q3.04 10.64 .51 10.08Q-1.57 9.83 -1.88 7.5Z', seam);
      shape(c, 'M-2.57 2.96L-.59 1.93L1.78 2.53M-2.4 4.31L-.43 3.18L2.02 3.85M-1.46 8.16L.73 8.75L2.77 7.75', '', 0.32, '#9297A2');
      shape(c, 'M-2.19 5.73L1.41 5.5L.42 7.23L-1.22 7.35Z', d.trim, 0.21);
      return;
    }
    shape(c, 'M-3.7 3L-3.16 -.66L-3.58 -2.74Q-.9 -1.84 2 -2.63L3.08 -3.44L4 -.7L7.86 .7Q9 1.8 8.3 3.1L5 4L-2.6 4Z', f.shorts, 0.58);
    shape(c, 'M-3.22 -.85Q.33 .17 2.48 -1.12L3.17 1.38L4.68 2L2 4H-3.23Z', f.stripe);
    shape(c, 'M-2.77 -.44Q-.71 .57 1.75 -.05L.96 1.21L-1.1 1.83L-2.73 1.39ZM5.77 .45Q7.98 .82 8.16 1.68L6.01 2.02Z', white);
    shape(c, 'M-1.7 -2.14H-.38L-.11 .89L-1.42 1.34ZM1.96 .69L3.34 1.79L1.58 2.16Z', d.trim, 0.22);
    shape(c, 'M2.12 -2.38L3.06 -3.13L4.19 -.67L6.55 .55L5.02 1.64L3.08 .16Z', f.stripe);
    shape(c, 'M2.49 -1.76L3.43 -2.03M2.96 -.85L3.91 -1.22M3.65 .05L4.56 -.42M4.69 .78L5.51 .23', '', 0.33, white);
    shape(c, 'M-3.7 2.17Q.26 3.84 3 2.41L5 2.52L8.58 1.68L8.38 3Q6.28 4.21 3.71 4L1.77 4.72H-2.73L-3.84 4Z', white, 0.49);
    shape(c, 'M-3.52 3.13Q-1.38 4.16 2.36 3.46L1.5 4.4H-2.38ZM4.1 3.56L8.14 2.54Q6.7 3.83 4.1 3.56Z', reflected);
    shape(c, 'M-2.37 4.27H.32L-.1 4.78H-2.46ZM5.02 3.7L7.32 3.13L6.91 3.76L5.06 4.1Z', seam);
    return;
  }
  shape(c, 'M-3.83 3L-3.52 .37L-3.74 -2.75Q-.33 -1.71 1.71 -2.56L2.66 -3.38L4.14 -.8L6.71 .32L9.45 .86Q11.39 1.49 10.91 3.6L7.3 4H-3.24Z', f.shorts, 0.6);
  shape(c, 'M-3.11 -1.94Q.36 -.77 1.7 -2.15L2.95 .05L5.91 1.06L2.03 3.16H-3L-2.43 .46Z', f.stripe);
  shape(c, 'M-2.35 -.86L-.45 .51L1.2 -.08L3.54 1.8L1.46 2.74H-2.43ZM6.31 .61Q9.99 .89 10.46 2.27L7.37 2.42L5.36 1.43Z', white);
  shape(c, 'M-3.1 -2.29L-1.93 -1.97L-2.28 .39L1.56 1L.19 2.12L-2.72 1.41Z', d.trim, 0.22);
  shape(c, 'M1 -1.7L2.63 -3.11L4.01 -.65L6.67 .42L4.85 1.73L2.49 .17Z', seam);
  shape(c, 'M1.31 -1.68L3.1 -2.19M2.03 -.83L3.71 -1.41M2.94 -.04L4.48 -.65M4.13 .73L5.65 .03', '', 0.38, white);
  shape(c, 'M1.29 -.16L3.91 2.13M6.15 1.08Q7.99 1.47 8.06 2.65', '', 0.22, courtLight.seam);
  shape(c, 'M-3.79 2.69Q-1.26 3.44 2.34 2.73L4.4 3.02Q8.37 3.2 11 2.24L11.06 3.53Q10.46 4.8 6.71 4.75H3.4L1.65 4.3L.88 4.73H-3.31L-3.97 4.05Z', white, 0.52);
  shape(c, 'M-3.48 3.74L1.49 3.88L.48 4.54H-3ZM3.23 3.84Q9.5 4.09 10.51 3.16Q9.78 4.54 5.48 4.47L4.91 4.05L4.65 4.54H3.6Z', f.stripe);
  shape(c, 'M-2.81 3.36L.21 3.49L-.35 4.05H-2.86Z', d.trim);
}

// Mount each panel on its thigh so the hem rolls up with a raised knee.
function shortsLeg(c: Ctx, d: Look, far: boolean, length: number) {
  const f = uniformFabric(d.team ?? 0) ?? fabric(d.team ?? 0);
  c.scale((far ? -1 : 1) * d.build, clamp(length / 18, 0.53, 1.05));
  // The upper edge tucks under the moving waist. Keep the ink on the hem and sides.
  shape(c, 'M-6 -3Q-2 -6 4 -5Q6 -4 6.15 .38L5.93 2L6.88 6.46L6.44 7.31L7.03 10.24Q.17 9.44 -6.14 11.32L-6.92 4.25Z', f.shorts);
  shape(c, 'M4 -5Q6 -4 6.15 .38L5.93 2L6.88 6.46L6.44 7.31L7.03 10.24Q.17 9.44 -6.14 11.32L-6.92 4.25L-6 -3', '', .53);
  // A compressed inseam fans out toward the knee. The second shadow
  // tucks under the gathered fabric while the outer panel stays taut.
  shape(c, 'M-6.55 4.2L-5.48 -.09L4.21 -3.91Q1.68 .51 -4.08 2.58Q-2.11 4.62 2.31 5.43Q-.72 5.66 -3.46 4.97L-.43 8.29Q-3.59 7.51 -5.88 10.2Z', f.fold);
  shape(c, 'M-6.45 3.58Q-4.36 5.28 -1.37 5.93L-4.51 5.55L-2.68 7.7L-5.04 6.71L-5.79 9.36Z', f.deep);
  shape(c, 'M-4.28 2.8Q-1.2 2.98 2.14 .29L.92 2.11L2.91 1.69Q.26 3.52 -4.28 2.8Z', f.jersey);
  shape(c, 'M2.62 -3L5.72 -1.6L5.67 2.19L6.52 6.44L6.09 7.43L6.55 9.61L3.89 9.46L4.16 7.28L2.22 6.34L3.75 5.88Z', f.stripe);
  shape(c, 'M3.79 9.18L4.06 7.35L2.06 6.29L3.62 5.76L2.98 .15', '', 0.27, courtLight.thread);
  shape(c, 'M3.53 6.35L6.17 5.22L6.39 6.29L4.69 6.98Z', d.trim);
  shape(c, 'M-6.21 9.35Q.2 7.85 6.38 8.58L6.75 10Q-1.16 9.35 -5.87 11.04Z', f.stripe);
  shape(c, 'M-6.12 9.41Q-.11 7.96 6.42 8.64', '', 0.44, piping);
  shape(c, 'M-4.49 8.43Q-.92 7.26 2.11 7.8L.81 7.95Q-1.92 7.96 -4.49 8.43Z', f.light);
}

export function leg(c: Ctx, d: Look, hip: Point, pose: Leg, far: boolean, back: boolean, front = false) {
  const [, , x, y, tilt] = pose;
  const tights = d.style === 'comet' || d.style === 'bolt' || (d.style === 'dj' && !far);
  const { root, bend, upper, lower, w } = limb(c, d, hip, pose, true, far, tights);
  if (isVal(d)) return valLegKit(c, d, hip, pose, far, back, root, bend, upper, lower, front);
  c.save();
  c.translate(...hip);
  c.rotate(root);
  shortsLeg(c, d, far, upper);
  c.restore();
  c.save();
  c.translate(x, y);
  c.rotate(bend);
  c.scale(w, clamp(lower / 17, 0.56, 1));
  shape(c, 'M-1.78 .65Q-1.51 -2.44 -2.05 -3.7L-2.1 -7Q0 -5.98 2.05 -7Q1.73 -4.44 2.04 -3.53Q1.65 -1.48 1.74 .65', far ? '#D3D5D5' : piping, 0.39);
  shape(c, 'M-1.94 -6.61L-.8 -6.32L-.45 -3.79L.21 -3.45L-.61 -3L.14 0H-1.53Z', '#9EA2AC');
  shape(c, 'M-2 -5.91Q.13 -5.23 1.96 -5.98M-1.92 -4.84L.87 -4.49', '', 0.34, fabric(d.team ?? 0).fold);
  c.restore();
  c.save();
  c.translate(x, y);
  c.rotate(tilt);
  if (far && (back || Math.abs(tilt) < 0.25)) c.scale(-1, 1);
  highTop(c, d, far, back, y < -12);
  c.restore();
}

// Cupped fingers descend in a staggered arc. For an active reach, open
// the web spaces and extend the index and middle fingers independently.
const relaxedHand = 'M-1.37 .44L-1.94 -1.37L-3.27 -2.78Q-3.83 -3.76 -3.34 -3.93Q-3.06 -4.06 -2.55 -3.48L-1.51 -2.94L-1.46 -4.34L-1.22 -6.36L-.48 -7.73Q.06 -8.16 .24 -7.53L-.31 -6.04L-.27 -4.68L.32 -6.69L1.24 -8.15Q1.78 -8.46 1.87 -7.86L1.11 -6.25L.79 -4.44L1.57 -6.05L2.64 -7.21Q3.28 -7.45 3.17 -6.77L2.3 -5.49L1.71 -3.92L2.57 -4.95L3.52 -5.52Q4.07 -5.54 3.88 -4.99L2.91 -4.06L2.04 -2.09L1.28 .52';
const spreadHand = 'M-1.34 .42L-2.12 -1.42L-4.28 -3.04Q-4.97 -3.81 -4.41 -4.07Q-4.04 -4.27 -3.4 -3.72L-2.11 -3.22L-1.67 -3.9L-2.52 -6.13L-2.79 -7.59Q-2.69 -8.29 -2.05 -7.79L-1.5 -6.39L-.64 -4.42L-.55 -6.94L-.32 -8.74Q.14 -9.39 .51 -8.68L.47 -6.93L.48 -4.56L1.38 -6.61L2.22 -8.06Q2.8 -8.49 2.97 -7.85L2.35 -6.25L1.67 -4.04L2.84 -5.43L4.02 -6.46Q4.63 -6.62 4.52 -5.98L3.52 -4.75L2.44 -2.86L1.92 -1.12L1.26 .46';

function hand(c: Ctx, d: Look, pose: Arm[4], far: boolean, relaxed: boolean) {
  if (pose === 'fist') {
    shape(c, 'M-1.5 .6L-2.51 -1.5Q-2.81 -2.42 -2.27 -3.81L-1.21 -4.56Q-.49 -5.06 .1 -4.87L1.4 -4.54L2.34 -3.94Q2.88 -3.01 2.29 -1.72L1.28 .6', d.skin, 0.41);
    shape(c, 'M-2.4 -2.14L-.41 -2.81L.12 -1.82L2.24 -2.39L1.1 .27L-.95 .36Z', d.shade);
    shape(c, 'M-2.42 -1.8L-1.26 -2.62L.62 -2.65Q1.13 -2.23 .72 -1.93L-.11 -1.42M-1.24 -4.51L-.91 -3.24M.1 -4.62L.32 -3.34M1.36 -4.44L1.69 -3', '', 0.24);
  } else if (pose === 'flick') {
    shape(c, 'M-1.48 .21L-.97 -2.45Q-.56 -3.99 .98 -3.91L4.74 -2.82L6.99 -.56L7.52 1.94Q7.37 2.67 6.81 2.14L6.16 .39L6.07 3.21Q5.68 3.87 5.29 3.17L4.92 1.17L4.46 .38L4.51 2.81Q4.08 3.52 3.78 2.72L3.18 .62L3.04 2.01Q2.63 2.49 2.34 1.88L1.87 .44L.79 -.04L.53 .82', d.skin, 0.36);
    shape(c, 'M-1.16 -.14L-.36 -1.41L2.96 -.86L4.05 2.6L2.51 .01L.07 .64Z', d.shade);
    shape(c, 'M6.16 .39L5.66 -.26L4.3 -1.54M4.46 .38L3.69 -.68L2.7 -1.25M3.18 .62L2.65 -.38', '', 0.22);
  } else {
    if (!far) c.scale(-1, 1);
    shape(c, relaxed ? relaxedHand : spreadHand, d.skin, 0.35);
    shape(c, relaxed
      ? 'M-3.14 -3.41L-1.43 -2.57L-.59 -3.17L-.81 -1.76L.24 -1.23L-.4 .07L-1.73 -1.48Z'
      : 'M-4.32 -3.63L-2.01 -2.75L-.93 -3.69L-.51 -2.47L.29 -2.16L-.82 -.13L-2.01 -1.48Z', d.shade);
    shape(c, 'M-1.28 -2.66Q-.24 -2.65 .07 -1.57M-.24 -3.59Q.74 -3.68 1.47 -3.12', '', 0.2, courtLight.seam);
  }
}

export function arm(c: Ctx, d: Look, shoulder: Point, pose: Arm, far: boolean) {
  const [, , x, y, gesture, tilt] = pose;
  const sleeves = d.style === 'bolt' || d.style === 'comet' || (d.style === 'torch' && far);
  const { root, bend, w, upper } = limb(c, d, shoulder, pose, false, far, sleeves);
  const skin = courtLook(d);
  if (isVal(d)) {
    if (sleeves) valSleeve(c, shoulder, root, w, upper, d.team ?? 0);
    drawHand(c, skin, x, y, gesture, tilt, far);
    return;
  }
  c.save();
  c.translate(...shoulder);
  c.rotate(root);
  c.scale(keySide(root) * w, w);
  if (sleeves) {
    c.scale(1, clamp(upper / 15, 0.66, 1));
    shape(c, 'M-3.39 -.12C-3.21 -4.72 3.17 -4.58 3.46 .03L3.22 4.39Q-.17 3.04 -3.24 4.74Z', skin.skin, 0.32);
    shape(c, 'M-3.1 4.38L-3.05 -.89L-1.81 -2.39Q-2.1 .61 -.2 1.96L-1.15 2L.07 3.55Z', skin.shade);
    shape(c, 'M-3.14 4.83Q-.11 3.18 3.07 4.51L2.99 5.61Q-.19 4.39 -3.1 5.99Z', seam);
    shape(c, 'M-3.02 5.93Q.05 4.49 2.89 5.58', '', 0.23, reflected);
    shape(c, 'M.45 4.1L1.38 4.22L.81 5.03L-.14 4.91Z', d.trim);
  }
  shape(c, 'M-.76 -3.12Q2.59 -3.66 3.14 -.34Q2.17 -2.88 -.76 -3.12Z', key);
  c.restore();

  c.save();
  c.translate(x, y);
  c.rotate(bend);
  c.scale(keySide(bend) * w, w);
  // A single curved tape stripe follows the forearm above the wrist.
  shape(c, 'M-1.79 -3.56Q-.35 -2.37 1.89 -3.05L1.78 -1.93Q-.18 -1.15 -1.72 -2.55Z', d.trim);
  shape(c, 'M-1.72 -2.55Q-.18 -1.15 1.78 -1.93', '', .2, courtLight.seam);
  c.restore();
  drawHand(c, skin, x, y, gesture, tilt, far);
}

function drawHand(c: Ctx, skin: Look, x: number, y: number, gesture: Arm[4], tilt: number, far: boolean) {
  c.save();
  c.translate(x, y);
  c.rotate(tilt);
  c.scale(skin.build, skin.build);
  hand(c, skin, gesture, far, Math.abs(tilt) > 2.35);
  c.restore();
}

export function uniform(c: Ctx, d: Look, team: number, flap: number, back: boolean, profile = false) {
  const custom = uniformFabric(team);
  if (isVal(d)) return valUniform(c, d, flap, back, profile, custom);
  const f = custom ?? fabric(team), skin = courtLook(d);
  c.save();
  c.scale(d.build, 1);
  // A continuous seat between the two moving leg panels.
  shape(c, 'M-10 -3L10 -3L9 4L5 5L2.7 7.75Q0 6 -2.7 7.75L-6 5L-9 4Z', f.shorts);
  shape(c, 'M-10 -.3L10.5 .2L8.86 3.14L4.34 2.99L7.79 4.28Q3.62 3.7 .7 4.23L3.87 6.29L.07 5.19L-2.7 7L-1.52 5.21Q-4.05 4.09 -8.31 4.09L-5.4 3.19Z', f.fold);
  shape(c, 'M-9.41 .63Q-1 2.8 10.43 1.21Q3.06 4.32 -3.52 3.21L-.19 4.37Q-5.94 3.15 -9.41 .63ZM-1.6 6.81L-.31 4.84L1.93 6.74L.05 6.01Z', f.deep);
  shape(c, 'M-2.7 7.75Q0 6 2.7 7.75M.08 6.8Q-.45 5.32 .13 3.71', '', 0.37);
  // Fill into each deltoid, but ink only the exposed neck contour. A closed
  // stroke here would draw a box over the rotating upper arm on either side.
  const neck = 'M-10.45 -27.9Q-7.51 -28.45 -5 -29.58Q-3.01 -30.37 -3.21 -35.1H3.55Q3.07 -30.91 5.21 -29.77Q7.74 -28.49 10.45 -27.9';
  shape(c, neck + 'Q13.6 -26.93 12.04 -24.3Q10.09 -22.12 9.52 -20.5H-9.52Q-10.09 -22.12 -12.04 -24.3Q-13.6 -26.93 -10.45 -27.9Z', skin.skin);
  shape(c, neck, '', 0.55);
  shape(c, 'M-3 -34.44L3.3 -34.81L2.74 -31.44L.41 -30.06L-.41 -27.39L-3.23 -29.35L-8.69 -27.56L-4.49 -29.89Z', skin.shade);
  shape(c, 'M3.24 -32L4.81 -29.21L9.61 -27.83L4.49 -28.31Z', warmRim);
  const neckline = back ? 'M-5.64 -29.43Q-.25 -25.29 5.98 -29.46' : 'M-5.64 -29.43Q-4.82 -23.74 .43 -22.67Q5.2 -24.16 5.98 -29.46';
  const jersey = neckline + 'L10.58 -27.99Q7.21 -20.57 11.64 -15.59L10.14 -9.61L10.88 -7.57L10.4 -6.66L12.38 -.81L12.02 1.12Q.66 4.19 -12.1 .81L-11.83 -2.54L-10.55 -6.3L-11.44 -7.32L-10.57 -9.59L-11.92 -15.43Q-7.5 -21.35 -10.62 -27.97Z';
  shape(c, jersey, f.jersey, 0.67);
  shape(c, 'M-9.34 -26.28L-7.78 -20.11L-7.72 -15.96L-5.24 -11.03L-7.61 -12.71Q-5.41 -7.35 .5 -7.04L-3.04 -6.17L-1.5 -5.68Q-5.98 -5.85 -8.01 -7.53L-5.34 -3.49L-9.44 -5.2L-10.04 -.41L-11.55 -.19L-10.09 -6.79L-11.11 -7.52L-10.2 -9.28L-11.45 -15.23Q-7.76 -20.94 -9.34 -26.28Z', f.fold);
  shape(c, 'M-9.1 -2.62Q-1.85 .23 6.49 -4.64L2.04 -1.22L4.85 -1.65Q-2.61 .82 -9.1 -2.62ZM4.31 -6.46L10.34 -10.47L9.45 -8.23Z', f.fold);
  shape(c, 'M-6.6 -26L-5.04 -25.54L-6.28 -21.85ZM6.21 -28.33L9.6 -27.78L7.78 -23.5L7.95 -26.69ZM5.5 -7.62L8.61 -13.97L8.4 -10.54ZM-4.5 1.36Q1.57 1.84 8.53 -.25L7.24 .96Q1.71 2.11 -4.5 1.36Z', f.light);
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    shape(c, 'M9.02 -18.9L11.38 -15.58L9.85 -9.54L10.54 -7.76L10.02 -6.53L12.07 -.53L11.75 .89L8.58 1.52L7.35 -5.73L8.35 -7.63L7.64 -9.29Z', f.stripe);
    shape(c, 'M9 -17.69L7.78 -9.22L8.42 -7.6L7.44 -5.83L8.55 1.33', '', 0.33, piping);
    const binding = 'M10.09 -28Q6.61 -20.57 11.26 -15.1';
    shape(c, binding, '', 1.47, f.stripe);
    shape(c, binding, '', 0.65, piping);
    c.restore();
  }
  shape(c, neckline, '', 1.65, f.stripe);
  shape(c, neckline, '', 0.62, piping);
  c.save();
  c.rotate(clamp(flap, -0.6, 0.6) * 0.09);
  shape(c, 'M-11.49 -.87Q-3.71 3.46 11.62 .03L11.61 1.03Q.29 4.31 -11.72 .81Z', f.fold);
  shape(c, 'M-11.92 .81Q.25 4.23 11.91 1.04', '', 0.51);
  c.restore();
  c.restore();
}

export type Joint = (pose: import('../cartoonRig').Pose, x: number, y: number) => Point;
export type Balance = (arm: Arm, sx: number, sy: number, wx: number, wy: number, limit: number) => void;
