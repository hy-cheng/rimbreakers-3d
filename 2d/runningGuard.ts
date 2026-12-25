import type { Arm } from './body';
import type { BodyView } from './playerProjection';
import { segment } from './playerProjection';
import { smoothStep } from './easing';

// CMU 127_08 F46–67, 67–84, 84–102, 102–124. Strike, peel,
// opposite strike, opposite peel. Degrees forward from down. Blend the
// ends at the repeating strike. This is the empty arm only.
const swing = [
  [-55, 16], [-52, 22], [-39, 39], [-31, 68],
  [-26, 98], [-23,106], [-25, 95], [-30, 74],
  [-35, 53], [-42, 34], [-52, 20], [-59, 15],
  [-66, 13], [-67, 14], [-63, 18], [-56, 23],
];

function angle(t: number, bone: number) {
  const k = Math.floor(t), f = t - k;
  const a = swing[k % 16][bone], b = swing[(k + 1) % 16][bone];
  const m = (b - swing[(k + 15) % 16][bone]) / 2;
  const n = (swing[(k + 2) % 16][bone] - a) / 2;
  return a + f * (m + f * (3 * (b - a) - 2 * m - n + f * (2 * (a - b) + m + n)));
}

// Drive the elbow from the shoulder and unfold the forearm from there.
// Two independent targets near the hip can put the hand behind its elbow.
export function runningGuard(arm: Arm, view: BodyView, x: number, y: number, beat: number,
    support: number, physical: number, pressure: number, weight: number) {
  const u = beat - 2 * Math.floor(beat / 2), step = u % 1;
  const t = 8 * Math.floor(u) + (step < support ? 4 * step / support :
    4 + 4 * (step - support) / (1 - support));
  const upper = angle(t, 0), lower = angle(t, 1);
  // Shorten the forward sweep in a dribble and protect the ribs in traffic.
  const guard = smoothStep(20, 102, lower);
  const a = (upper + 6 * guard + pressure * 5) * Math.PI / 180;
  const b = (lower - 29 * guard + pressure * 6) * Math.PI / 180;
  const e = segment(view, Math.sin(a), -Math.cos(a), physical * (.23 + .15 * guard), 14.5);
  const w = segment(view, Math.sin(b), -Math.cos(b), physical * (.06 - .32 * guard), 12.4);
  const elbow = view.distance / (view.distance - e[2]);
  const wrist = view.distance / (view.distance - e[2] - w[2]);
  arm[0] += weight * (x + e[0] * elbow - arm[0]);
  arm[1] += weight * (y + e[1] * elbow - arm[1]);
  arm[2] += weight * (x + (e[0] + w[0]) * wrist - arm[2]);
  arm[3] += weight * (y + (e[1] + w[1]) * wrist - arm[3]);
}
