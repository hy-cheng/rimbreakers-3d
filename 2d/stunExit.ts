import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { Pose } from '../cartoonRig';
import type { Arm, Leg, Point } from './body';
import { turnShoes } from './illustratedFootwear';

export interface StunExit {
  camera: CourtCamera;
  owner: number;
  start: number;
  opening: boolean;
  rolling: boolean;
  pose: Pose;
}

// Hip-relative elbow and wrist keys. Keep the hands apart as the near and
// far arm trade sides, then let the far elbow lead into the normal run.
const swing = [
  [[-15, -9, -19, 4], [17, -10, 20, 3]],
  [[-16, -9, -6, 3], [12, -7, 14, 6]],
  [[-8, -7, 5, -2], [9, -7, 15, 6]],
] as const;

function eligible(p: PlayerState, s: MatchState) {
  return s.phase === PlayPhase.Shot && p.team !== s.team && p.index !== s.owner &&
    p.actionId <= EWebAction.Sprint && !p.stun && !p.down && !p.air && p.z <= .04 &&
    !s.ultimate && !s.blocked;
}

// A staggered defender can start moving back across the shot before her head
// turns. Keep a single profile through that first step so the legs don't swap
// places on a one-drawing rear view. Only the projected copy carries the turn.
export function startStunExit(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose,
  previous: Pose, speed: number, velocity: { across: number; depth: number },
  joint: (pose: Pose, x: number, y: number) => Point,
  balance: (limb: Leg | Arm, x: number, y: number, ax: number, ay: number, limit: number) => void) {
  if (!eligible(p, s) || (a.action !== 'idle' && a.action !== 'run')) return;
  const prior = previous.stunExit;
  if (prior && (prior.camera !== cam || prior.owner !== s.owner || s.live < prior.start || s.live - prior.start >= .24)) return;
  const compression = a.action === 'run' && a.view === 'back' && speed < 2.35 &&
    a.right[0] > 15 && a.left[0] > 4 && a.left[3] >= -5.5 && a.right[3] < -8;
  const across = velocity.across * a.dir;
  const opening = previous.clip === 'Stun' && previous.view === 'side' && across < -.12 &&
    Math.abs(across) > 2 * Math.abs(velocity.depth) && speed < 1 &&
    ((a.action === 'idle' && a.view === 'side') || compression);
  const finishing = prior?.rolling && a.view === 'back' && a.action === 'run' && across > 1;
  if (!opening && !(prior && compression) && !finishing) return;

  const q: Pose = { ...a, sprite: undefined, density: 0, view: 'side', profile: true, twist: opening ? .8 : .83 };
  const turn = !opening && compression && across < 0;
  if (opening) q.lean = .005;
  else if (turn) {
    q.dir = -q.dir;
    q.lean *= .34;
    q.tilt *= .4;
  }
  turnShoes(q, opening ? 1.15 : finishing && !compression ? .85 : 1.25);
  if (opening || compression) {
    if (opening) {
      q.left = [1, -26, -6, -14, -.2];
      q.right = [14, -22, 14.5, -5, 0];
    } else if (turn || prior?.opening) {
      q.left = [-2, -21, -16, -5, 0];
      q.right = [11, -29, 5, -14, .44];
    } else {
      q.left = [2, -21, -9, a.left[3], a.left[4]];
      q.right = [18, -28, Math.max(9, a.right[2]), a.right[3], a.right[4]];
    }
    for (const side of [-1, 1]) {
      const leg = side < 0 ? q.left : q.right;
      const [x, y] = joint(q, 5.4 * side, 1);
      balance(leg, x, y, leg[2], leg[3], 22.7);
    }
  }
  const arms = swing[opening ? 0 : prior?.opening ? 1 : 2];
  for (const key of ['front', 'rear'] as const) {
    const near = key === 'front';
    const [ex, ey, wx, wy] = arms[near ? 0 : 1];
    const arm: Arm = [ex, q.hip + ey, wx, q.hip + wy, q[key][4], Math.atan2(wx - ex, wy - ey)];
    const [x, y] = joint(q, near ? -8.6 : 8.6, -22);
    balance(arm, x, y, wx, q.hip + wy, 17.5);
    q[key] = arm;
  }
  a.stunExit = { camera: cam, owner: s.owner, start: prior?.start ?? s.live, opening, rolling: !opening, pose: q };
}

export function heldStunExit(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose, interrupted: boolean) {
  const exit = a.stunExit!;
  if (interrupted || !eligible(p, s) || exit.camera !== cam || exit.owner !== s.owner ||
      cam.getCameraMode() !== 'sideline' || s.live < exit.start || s.live - exit.start > .24) {
    a.stunExit = undefined;
    return;
  }
  const q = exit.pose;
  q.x = a.x;
  q.y = a.y;
  q.scale = a.scale;
  return q;
}
