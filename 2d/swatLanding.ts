import type { CourtCamera } from '../court';
import type { Pose, ContactLayers } from '../cartoonRig';
import type { Arm, Leg, Point } from './body';
import { recoverBlock } from './blockMotion';
import { EWebAction, PlayPhase, WebActionFlags, type MatchState, type PlayerState } from '../../sim/types';

type Jump = {
  id: string;
  camera: string;
  owner: number;
  serial: number;
  time: number;
  airborne: Pose;
  confirmed: boolean;
  landed?: number;
};

const jumps = new WeakMap<CourtCamera, Map<number, Jump>>();
const layers = new WeakMap<Pose, { pose: Pose; contact: ContactLayers }>();

function samePlay(jump: Jump, cam: CourtCamera, p: PlayerState, s: MatchState) {
  return jump.camera === cam.getCameraMode() && jump.id === p.id &&
    jump.owner === s.owner && s.live >= jump.time && s.live - jump.time <= .09;
}

function landing(jump: Jump, cam: CourtCamera, p: PlayerState, s: MatchState, pose: Pose) {
  return jump.confirmed && samePlay(jump, cam, p, s) && p.actionSerial === jump.serial &&
    !s.ultimate && !s.dunkPoster && s.phase === PlayPhase.Loose && s.blocked &&
    p.actionId === EWebAction.Block && p.actionPartner === s.owner &&
    !(p.actionFlags & WebActionFlags.Poster) && !p.air && !p.z && pose.action === 'idle' &&
    jump.airborne.dir === pose.dir && jump.airborne.view === pose.view;
}

// The hip drop and squash normally start together. Spread that load across
// two body drawings when a paired swat ends in a stationary landing.
export function absorbSwat(cam: CourtCamera, p: PlayerState, s: MatchState, pose: Pose,
  elapsed: number, speed: number) {
  const hip = pose.hip;
  recoverBlock(pose, elapsed, speed);
  if (elapsed < 0 || elapsed >= .07) return;
  const jump = jumps.get(cam)?.get(p.index);
  if (!jump || !landing(jump, cam, p, s, pose)) return;
  const load = Math.min(1, .43 + 15 * elapsed);
  const restore = (hip - pose.hip) * (1 - load);
  pose.squish *= load;
  pose.hip += restore;
  for (const arm of [pose.front, pose.rear]) {
    arm[1] += restore;
    arm[3] += restore;
  }
  for (const leg of [pose.left, pose.right]) leg[1] += .5 * restore;
}

function socket(a: Pose, side: number) {
  const sin = Math.sin(a.lean), cos = Math.cos(a.lean);
  return [side * 8.6 * a.twist * cos + 22 * sin, a.hip + side * 8.6 * a.twist * sin - 22 * cos];
}

// Interpolate the two segments independently. A straight wrist lerp would
// drag the forearm back into the elbow when the idle hand turns inward.
function lowerArm(before: Pose, a: Pose, side: number, t: number): Arm {
  const key = side > 0 ? 'rear' : 'front';
  const v = a[key], u = before[key];
  const [sx, sy] = socket(a, side), [px, py] = socket(before, side);
  const start = Math.atan2(u[1] - py, (u[0] - px) * side);
  const end = Math.atan2(u[3] - u[1], (u[2] - u[0]) * side);
  const x = start + (Math.atan2(v[1] - sy, (v[0] - sx) * side) - start) * t;
  const y = end + (Math.atan2(v[3] - v[1], (v[2] - v[0]) * side) - end) * t;
  const upper = 17 + (Math.hypot(v[0] - sx, v[1] - sy) - 17) * t;
  const lower = 17 + (Math.hypot(v[2] - v[0], v[3] - v[1]) - 17) * t;
  const ex = sx + side * upper * Math.cos(x), ey = sy + upper * Math.sin(x);
  return [ex, ey, ex + side * lower * Math.cos(y), ey + lower * Math.sin(y), v[4], side * (y + Math.PI / 2)];
}

export function swatLanding(cam: CourtCamera, p: PlayerState, s: MatchState,
  pose: Pose | undefined, landed: number | undefined) {
  if (pose && p.id === 'dani_reyes') standing.delete(pose.left);
  let map = jumps.get(cam);
  function clear() {
    map?.delete(p.index);
    return undefined;
  }
  if (!pose || s.ultimate || s.dunkPoster || p.actionId !== EWebAction.Block ||
      p.actionPartner !== s.owner || p.actionFlags & WebActionFlags.Poster) return clear();
  if (!map) jumps.set(cam, map = new Map());
  if (s.phase === PlayPhase.Dunk && !s.blocked && p.air && pose.action === 'block' &&
      p.actionFlags & WebActionFlags.ContactActive) {
    map.set(p.index, {
      id: p.id, camera: cam.getCameraMode(), owner: s.owner, serial: p.actionSerial,
      time: s.live, airborne: pose, confirmed: false,
    });
    return;
  }

  const jump = map.get(p.index);
  if (!jump || !samePlay(jump, cam, p, s) || !s.blocked || s.phase !== PlayPhase.Loose) return clear();
  if (p.air) {
    if (jump.landed !== undefined || !(p.actionFlags & WebActionFlags.ContactActive) ||
        pose.action !== 'block') return clear();
    if (!jump.confirmed) {
      if (jump.serial === p.actionSerial || p.actionAge > .001) return clear();
      jump.confirmed = true;
      jump.serial = p.actionSerial;
    }
    if (jump.serial !== p.actionSerial) return clear();
    jump.airborne = pose;
    jump.time = s.live;
    return;
  }
  const align = p.id === 'dani_reyes' && jump.camera === 'sideline' &&
    pose.view === 'front' && pose.dir === 1;
  if (!landing(jump, cam, p, s, pose) || landed === undefined ||
      (jump.landed ?? s.live) !== landed || s.live - landed >= (align ? .31 : .15)) return clear();
  jump.landed = landed;
  jump.time = s.live;
  // The standing drawing outlasts the arm blend. Keep only the stance
  // correction until the next jump, interruption or end of the block.
  if (align) standing.add(pose.left);
  if (s.live - landed >= .15) return;
  const t = Math.min(1, (s.live - landed + .003) / .15);
  const front = lowerArm(jump.airborne, pose, -1, t);
  const rear = lowerArm(jump.airborne, pose, 1, t);

  let layer = layers.get(pose);
  if (!layer) {
    layer = { pose: { ...pose, density: 0, sprite: undefined, uniform: undefined }, contact: {} };
    layers.set(pose, layer);
  }
  const { density, sprite, uniform } = layer.pose;
  Object.assign(layer.pose, pose, { front, rear, outletArms: true, density, sprite, uniform });
  return layer;
}

const standing = new WeakSet<Leg>();

// Reflect the painted joint across the hip-cuff line. Both projected bone
// lengths and the shoe remain fixed. Never change the underlying simulation.
export function standKnee(leg: Leg, knee: Point, ankle: Point, hip: number, twist: number, lateral: number) {
  if (!standing.has(leg) || lateral > -.20) return;
  const x = -23*.225*twist, y = hip+1;
  const dx = ankle[0]-x, dy = ankle[1]-y;
  if (dy < 12 || dx > -2) return;
  const n = ((knee[0]-x)*dy-(knee[1]-y)*dx)/(dx*dx+dy*dy);
  if (n <= 0) return;
  knee[0] -= 2*n*dy;
  knee[1] += 2*n*dx;
}
