import { EWebAction as Action, PlayPhase, type PlayerState, type MatchState } from '../../sim/types';
import type { Arm, Leg, Point } from './body';
import type { JointPose } from './poseBlend';
import { ballPoint } from './ball';
import type { CourtCamera } from '../court';

type Pose = JointPose & {
  x: number;
  y: number;
  scale: number;
  squish: number;
  action: string;
  postDepth?: 'front' | 'behind';
  ballX?: number;
  ballY?: number;
};
type Sample = { x: number; y: number; dir: number; front: Arm; rear: Arm };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (v: number) => Math.min(1, Math.max(0, v));
function key(t: number, keys: number[][]) {
  const i = keys.findIndex((k) => k[0] >= t);
  if (i <= 0) return keys[i === 0 ? 0 : keys.length - 1].slice(1);
  const a = keys[i - 1],
    b = keys[i];
  return a.slice(1).map((v, j) => mix(v, b[j + 1], (t - a[0]) / (b[0] - a[0])));
}

// Time in 60 Hz animation units since the observed bounce. Transfer support first.
function support(a: Pose, t: number) {
  const [lx, ly, rx, ry, bend] = key(t, [
    [6, -5, -5, 10, -11, 11],
    [10, 0, -5, 7, -7, 10],
    [13, -1, -7, 6, -5, 9],
    [17, -4, -11, 10, -5, 6],
    [22, -12, -5, 13, -5, 4],
    [26, -15, -6, 14, -5, 4],
    [30, -19, -7, 14, -5, 5],
  ]);
  const weight = clamp(Math.min(t - 5, 31 - t) / 4);
  for (const [name, x, y, side, h] of [
    ['left', lx, ly, -1, bend],
    ['right', rx, ry, 1, 8],
  ] as const) {
    const dx = x - side * 5.4 * a.twist,
      dy = y - a.hip - 1,
      d = Math.max(0.01, Math.hypot(dx, dy));
    const goal: Leg = [x - dx / 2 + (h * dy) / d, y - dy / 2 - (h * dx) / d, x, y, side * (y + 5) * 0.025];
    a[name] = goal.map((v, i) => mix(a[name][i], v, weight)) as Leg;
  }
}

// Project the authored elbow onto the intersection of the two reach discs.
function reach(a: Pose, side: number, arm: Arm): Arm {
  const sx = side * 8.6 * a.twist * Math.cos(a.lean) + 22 * Math.sin(a.lean);
  const sy = a.hip + side * 8.6 * a.twist * Math.sin(a.lean) - 22 * Math.cos(a.lean);
  const dx = arm[2] - sx,
    dy = arm[3] - sy,
    d = Math.max(0.001, Math.hypot(dx, dy));
  const length = Math.min(d, 33.8),
    ux = dx / d,
    uy = dy / d;
  arm[2] = sx + length * ux;
  arm[3] = sy + length * uy;
  const along = Math.max(length - 17, Math.min(17, (arm[0] - sx) * ux + (arm[1] - sy) * uy));
  const h = Math.sqrt(Math.max(0, 289 - Math.max(along ** 2, (length - along) ** 2)));
  const bend = Math.max(-h, Math.min(h, (arm[1] - sy) * ux - (arm[0] - sx) * uy));
  arm[0] = sx + along * ux - bend * uy;
  arm[1] = sy + along * uy + bend * ux;
  return arm;
}

// Instantiate once per actor and camera. Call on every observation, including cuts.
export function postEscape() {
  let last = -Infinity,
    owner = -1,
    hero = '',
    phase = 0,
    post = false,
    exit = -Infinity,
    bounce = -Infinity;
  let transfer = false,
    previous: Sample | undefined,
    serial = -1;
  function clear() {
    post = false;
    transfer = false;
    previous = undefined;
    serial = -1;
    exit = bounce = -Infinity;
  }
  return function apply<T extends Pose>(p: PlayerState, s: MatchState, base: T, cam: CourtCamera) {
    const dt = s.live - last;
    last = s.live;
    if (dt <= 0 || dt > 0.069 || owner !== p.index || hero !== p.id) clear();
    owner = p.index;
    hero = p.id;
    if (
      cam.getCameraMode() !== '2k' ||
      s.owner !== p.index ||
      s.phase !== PlayPhase.Carry ||
      s.paused ||
      s.ultimate ||
      s.oop ||
      p.air ||
      (p.z > 0.01 &&
        !(serial === p.actionSerial && p.actionId === Action.ShotGather && p.actionPhase > 0.55)) ||
      p.down ||
      p.stun ||
      p.crossAge
    ) {
      clear();
      return;
    }
    if (p.actionId === Action.PostBackDown) {
      clear();
      post = true;
      return;
    }
    if (!post) return;
    const b = ballPoint(cam, s);
    const x = (b.x - base.x) / (base.dir * base.scale * (1 + 0.6 * base.squish));
    const y = (b.y - base.y) / (base.scale * (1 - base.squish));
    if (p.actionId === Action.Dribble && base.action === 'dribble' && serial < 0) {
      if (!previous) exit = s.live;
      if (s.live - exit > 1.3) {
        clear();
        return;
      }
      if (
        previous &&
        phase > 0.8 &&
        p.actionPhase < 0.2 &&
        base.view === 'back' &&
        s.live - exit > 0.3 &&
        p.actionSpan > 0.63 &&
        bounce === -Infinity
      )
        bounce = s.live - p.actionAge;
      phase = p.actionPhase;
      previous = { x, y, dir: base.dir, front: [...base.front], rear: [...base.rear] };
      const t = (s.live - bounce) * 60;
      if (
        t >= 3.5 &&
        t < 8.5 &&
        base.view === 'back' &&
        base.left[0] > 4 &&
        base.left[2] > -9 &&
        base.left[2] < 2 &&
        base.right[2] >= 0
      )
        transfer = true;
      if (!transfer || base.view !== 'back' || t <= 5 || t >= 31) return;
      const pose = { ...base };
      support(pose, t);
      return { pose };
    }
    if (
      !previous ||
      p.actionId !== Action.ShotGather ||
      base.action !== 'gather' ||
      base.view !== 'back' ||
      previous.dir !== base.dir ||
      p.actionSpan < 0.45 ||
      previous.x < 18 ||
      previous.y > -22 ||
      (serial < 0 ? p.actionAge > dt + 0.001 : serial !== p.actionSerial)
    ) {
      clear();
      return;
    }
    serial = p.actionSerial;
    const age = p.actionAge * 60;
    // At sparse sampling distribute the first interval across both the entry and lift.
    const cadence = clamp((dt * 60 - 1) / 3);
    const t = mix(
      age,
      key(age, [
        [0, 1.65],
        [3, 2.15],
        [10, 8.7],
        [16, 15.1],
        [21, 21],
      ])[0],
      cadence,
    );
    const pose = { ...base, postDepth: 'behind' as const };
    if (t >= 21) return { pose };
    const crossing = p.actionMirror;
    const [bx, by] = key(
      t,
      crossing
        ? [
            [-1, previous.x, previous.y],
            [2, 20, -42],
            [6, 5, -46],
            [9, -6, -49],
            [13, -15, -61],
            [17, -14, -71],
            [21, -13, -79],
          ]
        : [
            [-1, previous.x, previous.y],
            [2, 20, -42],
            [6, 16, -46],
            [9, 16, -49],
            [13, 15, -61],
            [17, 14, -71],
            [21, 13, -79],
          ],
    );
    const weight = clamp((21 - t) / 4);
    const grip: Point = [mix(x, bx, weight), t > 17 ? by : mix(y, by, weight)];
    for (const [name, side] of [
      ['front', -1],
      ['rear', 1],
    ] as const) {
      const start = previous[name],
        old = base[name],
        u = clamp((t + 1) / 5);
      const [ex, ey] = key(
        t,
        crossing
          ? [
              [-1, start[0], start[1]],
              [5, side < 0 ? -9 : 12, side < 0 ? -40 : -45],
              [13, side < 0 ? -23 : 9, side < 0 ? -46 : -52],
              [17, side < 0 ? -26 : 10, side < 0 ? -55 : -62],
            ]
          : [
              [-1, start[0], start[1]],
              [5, side < 0 ? -2 : 16, side < 0 ? -43 : -40],
              [13, side < 0 ? -9 : 22, side < 0 ? -48 : -44],
              [17, side < 0 ? -10 : 26, side < 0 ? -60 : -53],
            ],
      );
      const wx = mix(start[2], bx + (crossing ? side * 6 : side * 3 - 6), u),
        wy = mix(start[3], by + (crossing ? -side * 4 : 4 + side * 3), u);
      pose[name] = reach(pose, side, [
        mix(old[0], ex, weight),
        mix(old[1], ey, weight),
        mix(old[2], wx, weight),
        t > 17 ? mix(wy, old[3] + by - y, 1 - weight) : mix(old[3], wy, weight),
        old[4],
        old[5],
      ]);
    }
    [pose.ballX, pose.ballY] = grip;
    return { pose, grip };
  };
}
