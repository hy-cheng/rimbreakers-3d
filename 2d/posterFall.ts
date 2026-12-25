import { ease } from './easing';
import type { Point } from './body';
import type { JointPose } from './poseBlend';

const rad = Math.PI / 180;

// Rotate the flung limbs around their sockets. Interpolating endpoints across
// the torso collapses the elbow and draws the shoe inside the shorts.
export function posterFall<T extends JointPose>(a: T, phase: number, joint: (pose: T, x: number, y: number) => Point) {
  if (phase <= .015 || phase >= .39) return;
  const [x, y] = joint(a, -8.6, -22);
  const t = ease((phase - .03) / .36);
  const weight = ease((phase - .015) / .023) * (1 - ease((phase - .32) / .07));
  const upper = (-97 - 76 * t) * rad;
  const lower = upper - (9 + 21 * Math.sin(Math.PI * t) + 16 * t) * rad;
  const ex = x + (17 - 6 * t) * Math.cos(upper), ey = y + (17 - 6 * t) * Math.sin(upper);
  const arm = [ex, ey, ex + (14 - 4 * t) * Math.cos(lower), ey + (14 - 4 * t) * Math.sin(lower)];
  for (const i of [0, 1, 2, 3] as const) a.front[i] += (arm[i] - a.front[i]) * weight;

  if (phase <= .044 || phase >= .29) return;
  // Keep the sweep nearly uniform over the few airborne drawings at 15 Hz.
  const z = Math.min(1, Math.max(0, (phase - .055) / .211));
  const kick = .8 * z + .2 * ease(z);
  const fade = ease((phase - .044) / .043) * (1 - ease((phase - .251) / .039));
  const thigh = (91 - 146 * kick) * rad, shin = thigh + (42 - 16 * kick) * rad;
  const kx = -5.625 * a.twist + 20 * Math.cos(thigh), ky = a.hip + 1 + 20 * Math.sin(thigh);
  const leg = [kx, ky, kx + 16 * Math.cos(shin), ky + 16 * Math.sin(shin) - 4];
  for (const i of [0, 1, 2, 3] as const) a.left[i] += (leg[i] - a.left[i]) * fade;
}
