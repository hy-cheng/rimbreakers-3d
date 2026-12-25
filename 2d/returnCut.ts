import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { Pose } from '../cartoonRig';
import { ease } from './dunks/playback';
import { clamp } from './ink';

interface Plant {
  at: number;
  age: number;
  x: number;
  y: number;
  index: number;
  owner: number;
  serial: number;
  base: Pose;
  right: number;
  floor: boolean;
  target?: number;
  drawing?: Pose;
}
const plants = new WeakMap<CourtCamera, Plant>();

interface Release {
  index: number;
  owner: number;
  dir: number;
  at: number;
  age: number;
  serial: number;
  source?: Pose;
  drawing?: Pose;
}
const releases = new WeakMap<CourtCamera, Release>();

// On the first walk after a cut, the old lifted forearm and the new
// swinging one can cancel each other. Keep the sleeve and hand distinct.
function lowerHands(a: Pose) {
  let pose: Pose | undefined;
  for (const side of [-1, 1]) {
    const key = side > 0 ? 'rear' : 'front';
    const arm = a[key];
    const length = Math.hypot(arm[0]-arm[2], arm[1]-arm[3]);
    if (length >= 8) continue;
    pose ??= { ...a, sprite: undefined, density: 0, uniform: undefined };
    const l = pose[key] = [...arm];
    const x = side*8.6*a.twist, cos = Math.cos(a.lean), sin = Math.sin(a.lean);
    const sx = x*cos+22*sin, sy = a.hip+x*sin-22*cos;
    l[1] -= clamp(8.5-length, 0, side < 0 ? 2.6 : 1.2);
    if (side < 0 && l[2] < l[0]) l[0] += 2.8;
    const scale = 17 / Math.max(17, Math.hypot(l[0]-sx, l[1]-sy));
    l[0] = sx+scale*(l[0]-sx);
    l[1] = sy+scale*(l[1]-sy);
    l[3] = Math.max(l[3], l[1]+Math.sqrt(Math.max(0, 7.9**2-(l[2]-l[0])**2)));
  }
  return pose;
}

export function returnCut(cam: CourtCamera, p: PlayerState, s: MatchState, a?: Pose): Pose | undefined {
  const prior = releases.get(cam);
  if (p.id !== 'dani_reyes') {
    if (prior?.index === p.index) releases.delete(cam);
    return;
  }
  const cut = cutLegs(cam, p, s, a);
  if (cut && p.actionId === EWebAction.Cut && s.phase === PlayPhase.Tell) {
    releases.set(cam, { index: p.index, owner: s.owner, dir: cut.dir, at: s.live,
      age: -1, serial: p.actionSerial });
    return cut;
  }
  if (!prior) return cut;
  const source = cut ?? a;
  if (!source?.illustrated || cam.getCameraMode() !== 'sideline' || source.view !== 'front' ||
      p.actionId !== EWebAction.Walk || p.actionAge > .14 || p.actionAge < prior.age ||
      ((p.actionSerial-prior.serial) & 65535) !== 1 || prior.index !== p.index ||
      prior.dir !== source.dir || prior.at > s.live || s.live-prior.at > .08 ||
      prior.owner !== s.owner || s.phase !== PlayPhase.Tell || p.team !== s.team ||
      s.paused || s.freeze || s.ultimate || s.oop || s.rimHit || s.blocked ||
      p.air || p.z || p.stun || p.down) {
    releases.delete(cam);
    return cut;
  }
  prior.at = s.live;
  prior.age = p.actionAge;
  if (prior.source !== source) {
    prior.source = source;
    prior.drawing = lowerHands(source);
  } else if (prior.drawing) {
    Object.assign(prior.drawing, { x: source.x, y: source.y, scale: source.scale });
  }
  return prior.drawing ?? cut;
}

// The cut can persist during the teammate's shot tell. Dani needs to load
// the lead shoe, set the trailing one and step out instead of sliding apart.
function cutLegs(cam: CourtCamera, p: PlayerState, s: MatchState, a?: Pose): Pose | undefined {
  const old = plants.get(cam);
  const cancel = (): undefined => { plants.delete(cam); return undefined; };
  const walk = p.actionId === EWebAction.Walk;
  if (!a?.illustrated || cam.getCameraMode() !== 'sideline' || a.view !== 'front' ||
      (s.phase !== PlayPhase.Carry && s.phase !== PlayPhase.Tell) ||
      s.owner < 0 || p.team !== s.team || p.index === s.owner || p.z || p.air || p.stun || p.down ||
      s.ultimate || s.oop || s.blocked || s.rimHit || a.scale <= 0 ||
      (!walk && (p.actionId !== EWebAction.Cut || p.actionPartner !== s.owner || p.actionPhase >= 1))) return cancel();
  const speed = Math.hypot(p.vx, p.vy);
  if (!old) {
    // Only start on an observed running approach with this support order.
    if (walk || p.actionAge > .085 || speed < 2.4 || a.left[2] >= -10 || a.right[2] < 10) return;
  } else {
    const nextWalk = walk && old.drawing && ((p.actionSerial - old.serial) & 65535) === 1;
    if (old.index !== p.index || old.owner !== s.owner || old.base.dir !== a.dir ||
        s.live < old.at || s.live - old.at > .1 ||
        (!nextWalk && (old.serial !== p.actionSerial || p.actionAge < old.age)) ||
        (walk && (p.actionAge >= .035 || (!nextWalk && old.base !== a)))) return cancel();
    if (old.base === a && !nextWalk) {
      // Keep the body raster at its original cadence while the root moves.
      if (old.drawing) Object.assign(old.drawing, { x: a.x, y: a.y, scale: a.scale, front: a.front, rear: a.rear });
      return old.drawing;
    }
  }
  const step: Plant = { at: s.live, age: p.actionAge, x: p.x, y: p.y, index: p.index, owner: s.owner,
    serial: p.actionSerial, base: a, right: a.right[2], floor: a.right[3] >= -5.6 };
  plants.set(cam, step);
  if (!old || (!walk && (p.actionAge < .102 || p.actionAge > .47 || speed > 1.92))) return;

  // Keep the unmodified gait as input to the next stride and all other actions.
  const pose: Pose = { ...a, left: [...a.left], right: [...a.right] };
  const l = pose.left, r = pose.right;
  if (l[2] < -17) {
    l[0] = Math.max(-9, l[0] + .67 * (-18 - l[2]));
    l[2] = -17;
    l[1] = Math.max(l[1], -21.3);
    if (l[3] > -6.25) { l[3] = -5; l[4] = 0; }
  }
  // Project the previous support through the current lens. A late sample
  // can already have a wide base, in which case no extra step is needed.
  const t = walk ? .48 : p.actionAge;
  const travel = (a.x - cam.project(old.x, old.y, 0).x) / (a.dir * a.scale * (1 + .6 * a.squish));
  const start = old.target ?? (old.floor && old.right < 12 ? Math.max(2.5, old.right - travel) : Math.min(18, r[2]));
  step.target = old.target !== undefined && t <= .22 ? Math.max(2.5, start - travel) : start;
  if (step.target < 11 && r[3] > -7) {
    const u = clamp((t - .209) / .146);
    const lift = Math.sin(Math.PI * u);
    r[2] = step.target + (16 - step.target) * ease(u);
    r[3] = -5 - 4.2 * lift;
    r[0] = Math.min(r[0] + 2.5 * lift, r[2] * .47 + 10);
    r[1] -= 2.4 * lift;
  } else r[2] = Math.min(17, r[2]);
  if (t > .19) {
    if (!walk || r[2] >= 15) r[4] = 0;
    if (r[3] > -6.4) r[3] = -5;
  }
  step.right = r[2];
  step.drawing = pose;
  return pose;
}
