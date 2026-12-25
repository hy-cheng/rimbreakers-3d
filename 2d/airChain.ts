import type { CourtCamera } from '../court';
import type { GoalHit } from '../3d/goalImpact';
import type { Pose } from '../cartoonRig';
import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { Point } from './body';
import { ease } from './easing';
import { carryOutletFeet, paintedFootDirection, pushOffShoes, trackFootwear, turnShoes } from './illustratedFootwear';
import { viewMotion } from './ball';
import { illustratedHipSocket } from './illustratedVal';

type Joint = (a: Pose, x: number, y: number) => Point;
type Flight = {
  id: string; mode: string; time: number; height: number; peak: number;
  touch?: number; kind: 'board' | 'block' | 'layup';
};
const jumps = new WeakMap<CourtCamera, Map<number, Flight>>();

// Shift the free arms with the moving clavicles. During an actual catch,
// the existing grip, shoulder and wrist solvers keep the upper body.
function fold(a: Pose, joint: Joint, sink: number, pitch: number, depth = 1) {
  if (Math.abs(sink) + Math.abs(pitch) + Math.abs(depth - 1) < .001) return;
  const left = joint(a, -8.6, -22), right = joint(a, 8.6, -22);
  if (depth !== 1) a.spine = { ribs: 0, chest: 0, roll: 0, height: depth };
  a.hip += sink;
  a.lean += pitch;
  for (const side of [-1, 1]) {
    const from = side < 0 ? left : right;
    const to = joint(a, side * 8.6, -22);
    const dx = to[0] - from[0], dy = to[1] - from[1];
    const arm = side < 0 ? a.front : a.rear;
    arm[0] += dx;
    arm[1] += dy;
    arm[2] += dx;
    arm[3] += dy;
    const leg = side < 0 ? a.left : a.right;
    leg[1] += .5 * sink;
  }
}

// Along the basket line the airborne stride travels mostly in depth.
// Keep each heel under its own hip as the raised thigh foreshortens.
// The profile drawing keeps its full scissor and sees no correction.
function layupLine(a: Pose, depth: number, height: number) {
  if (a.view === 'side') return;
  const weight = ease((Math.abs(depth) - .36) / .51);
  const width = illustratedHipSocket(a, a.illustrated);
  const free = ease(height / 11);
  for (const side of [-1, 1]) {
    const leg = side < 0 ? a.left : a.right;
    const socket = side * width;
    const spread = leg[2] - side * 10.5;
    leg[2] -= weight * free * .59 * spread;
    const reach = leg[2] - socket;
    const knee = socket + .48 * reach;
    const lateral = 1.8 + 1.3 * free;
    const bend = Math.tanh((leg[0] - knee) / 5) * lateral;
    leg[0] += weight * (knee + bend - leg[0]);
    const overlap = a.hip + 1 + (leg[3] - a.hip - 1) * .36;
    leg[1] += weight * free * .66 * Math.max(0, overlap - leg[1]);
  }
}

// The ankle is above the sole. Roll the tread around its toe before
// releasing it into flight. Reverse that sequence as the hips come down.
export function airChain(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose, joint: Joint, previous?: Pose) {
  let map = jumps.get(cam);
  const prior = map?.get(p.index);
  if (prior) map?.delete(p.index);
  if (s.stop && s.stop.actor === p.index && (s.stop.kind === 'catch' || s.stop.kind === 'block') &&
      s.stop.age < .095 && previous && !p.down && !p.stun && p.z < .04 &&
      previous.hip > a.hip + 7 && previous.action !== 'stun') {
    // A leaping stop replaces a recovering defender with idle before the
    // block track fades in. Use the recovery's low base for that fade.
    const mirror = a.dir * previous.dir;
    a.hip = previous.hip;
    a.lean = previous.lean * mirror;
    a.tilt = previous.tilt * mirror;
    a.twist = previous.twist;
    a.squish = previous.squish;
    for (const side of [-1, 1]) {
      const first = side * mirror < 0;
      const srcLeg = first ? previous.left : previous.right;
      const srcArm = first ? previous.front : previous.rear;
      const leg = side < 0 ? a.left : a.right;
      const arm = side < 0 ? a.front : a.rear;
      for (const i of [0, 1, 2, 3] as const) {
        leg[i] = srcLeg[i] * (i % 2 ? 1 : mirror);
        arm[i] = srcArm[i] * (i % 2 ? 1 : mirror);
      }
      leg[4] = srcLeg[4] * mirror;
      arm[5] = srcArm[5] * mirror;
    }
    const start = starts.get(cam);
    if (!start || start.id !== p.id || start.serial !== p.actionSerial || start.time > s.live ||
        s.live - start.time > .095 || start.mode !== cam.getCameraMode()) starts.set(cam, {
      id: p.id, serial: p.actionSerial, time: s.live, mode: cam.getCameraMode(), dir: a.dir,
      l: a.left[2], r: a.right[2],
    });
    return;
  }
  if (s.stop || p.stun || p.down || a.recovery || a.action === 'stun' ||
      p.actionId === EWebAction.Jumper || p.actionId === EWebAction.ShotGather ||
      p.actionId === EWebAction.Closeout || a.action === 'contest') return;
  const hit = cam.goalHits[p.team];
  if (hit?.dunk && hit.finish?.owner === p.index && s.phase === PlayPhase.Inbound) {
    // The existing rim contact track settles the lead sole at .30 seconds.
    // Leave its grip and flight untouched and finish the fold on the floor.
    const t = hit.age;
    // After .42 s the ordinary pose takes back the last few drawings.
    if (t >= .42 && t < .495 && cam.getCameraMode() === '2k') {
      const dir = lobApproach.get(hit);
      if (dir) rollOffRim(a, hit, dir, joint);
    }
    if (t > .19 && t < .48) {
      const touch = ease((t - .19) / .105) * (1 - ease((t - .295) / .112));
      const load = ease((t - .236) / .106) * (1 - ease((t - .342) / .138));
      pushOffShoes(a, .72 * touch);
      const room = Math.max(0, -a.hip - 41);
      fold(a, joint, load * room * .85, load * .075);
      // Only a profile landing should show the knee travelling forward.
      // The rim descent mixes this stance into the last part of its arc.
      if (load > 0 && a.view === 'side') {
        const socket = illustratedHipSocket(a, a.illustrated);
        for (const side of [-1, 1] as const) {
          const leg = side < 0 ? a.left : a.right;
          const yaw = paintedFootDirection(a, side);
          const mid = (side * socket + leg[2]) * .5;
          const d2 = (leg[3] - a.hip - 1) ** 2 + (leg[2] - side * socket) ** 2;
          const bend = Math.sqrt(Math.max(0, 21 * 21 - .25 * d2));
          const drive = mid + yaw * bend * .92;
          leg[0] += ease((Math.abs(yaw) - .4) / .48) * load * (drive - leg[0]);
        }
      }
    }
    return;
  }
  const owner = p.index === s.owner;
  if (owner && s.phase === PlayPhase.Dunk) {
    if (s.ultimate && a.view !== 'side' && (s.dunkClip === 'UpAndUnder' || s.dunkClip === 'PivotSpinDunk' ||
        s.dunkClip === 'VerticalMonsterDunk')) loadInDepth(a);
    // The authored dunk supplies the turn, rim grip and airborne timing.
    const t = (s.playElapsed ?? 0) - (s.dunkTakeoff ?? 0);
    if (s.ultimate && s.dunkClip === 'PivotSpinDunk' && t >= -.045 && t <= .0001 && p.z > 0) {
      // The pivot's last pre-launch sample is already above the court.
      // Keep the load at floor level until the actual takeoff clock.
      a.y = cam.project(p.x, p.y, 0).y;
    }
    if (t > -.078 && t < .066) {
      const heel = ease((t + .078) / .078) * (1 - ease(t / .066));
      pushOffShoes(a, .9 * heel);
    }
    return;
  }
  const finish = owner && !s.ultimate && !s.blocked &&
    (a.action === 'gather' || a.action === 'release') &&
    (a.clip === 'Layup_L' || a.clip === 'Layup_R' || a.clip === 'ScoopLayup' ||
      a.clip === 'EuroStep' || a.clip === 'Floater');
  const ballJump = (a.action === 'block' || a.action === 'rebound') && (p.air > 0 || p.z > .025);
  if (!finish && !ballJump && !prior) return;
  // A runner can leave a foreshortened stride on the first jump drawing.
  // Finish lifting the chest and collarbones over the next few ticks.
  if (ballJump && !owner && !s.ultimate && !s.blocked && !a.grip && !a.spine &&
      p.air > 0 && p.air < .082 && previous?.spine?.height && previous.view === a.view) {
    const keep = .61 * (1 - ease((p.air - .025) / .057));
    fold(a, joint, 0, 0, 1 + (previous.spine.height - 1) * keep);
  }
  const mode = cam.getCameraMode();
  const old = prior && prior.mode === mode && prior.id === p.id && s.live >= prior.time &&
    s.live - prior.time < .090 ? prior : undefined;
  const height = Math.max(0, (cam.project(p.x, p.y, 0).y - a.y) / a.scale);
  if (finish) {
    // The layup pose faces the rim even if the player keeps looking at
    // the passer. Swing the shoes through the same lane as the knees.
    const lane = viewMotion(cam, p.team ? -1 : 1, 0);
    const heading = a.view === 'side' ? Math.atan2(Math.abs(lane.across), lane.depth) :
      Math.atan2(lane.across * a.dir, lane.depth);
    if (s.phase === PlayPhase.Shot || p.lay > .065) turnShoes(a, heading);
    layupLine(a, lane.depth, height);
    if (s.phase === PlayPhase.Carry && p.lay > .11 && p.lay < .25) {
      const lift = ease((p.lay - .11) / .065) * (1 - ease((p.lay - .175) / .075));
      pushOffShoes(a, lift);
    }
  }
  const clear = height > .65;
  let flight = old;
  if (clear && (finish || ballJump)) {
    if (!old || old.touch !== undefined) flight = {
      id: p.id, mode, time: s.live, height, peak: height,
      kind: finish ? 'layup' : a.action === 'block' ? 'block' : 'board',
    };
    if (flight && a.action === 'rebound') flight.kind = 'board';
  }
  if (!flight) return;
  const down = height < flight.height || flight.peak > height + 1;
  if (flight.kind === 'layup' && !finish) return;
  if (clear && !finish && !ballJump) return;
  if (!clear) {
    if (flight.peak < 5 || a.action === 'run' || a.action === 'dribble' || a.action === 'pass') return;
    flight.touch ??= s.live;
  }
  const age = flight.touch === undefined ? 0 : s.live - flight.touch;
  if (age > .24) return;
  if (!map) jumps.set(cam, map = new Map());
  flight.height = height;
  flight.peak = Math.max(height, flight.peak);
  flight.time = s.live;
  map.set(p.index, flight);
  if (down || !clear) {
    const pressure = ease(1 - height / 12) * (1 - ease(age / .106));
    if (pressure > 0) pushOffShoes(a, .76 * pressure);
  } else if (ballJump && p.air > .022 && height < 12) {
    pushOffShoes(a, .96 * (1 - ease(height / 12)));
  }
  // The loose-ball state can retain the former shooter's slot while
  // they jump for their deflection. Their feet still need to take weight.
  const free = flight.kind === 'block' && s.blocked && s.phase === PlayPhase.Loose;
  if (flight.kind === 'layup' || ((owner || s.blocked) && !free) || s.ultimate || a.grip || a.ballX !== undefined) return;
  if (!clear && flight.kind === 'block' && (a.action === 'idle' || a.action === 'guard')) {
    // The forefoot takes the first contact. Keep the pelvis and chest
    // descending for another five drawings as the heels roll down.
    const load = ease(age / .092);
    const weight = (1 - ease((age - .075) / .154)) * (1 - ease((Math.hypot(p.vx, p.vy) - .7) / 1.6));
    const sink = (-41 + 7.6 * load - a.hip) * weight;
    // Squashing the full sprite on top of the bend doubles its descent
    // and changes the proportions of the head and shoulders in one tick.
    a.squish *= 1 - weight;
    fold(a, joint, sink, (.04 + .15 * load - a.lean) * weight);
  }
}

const lobApproach = new WeakMap<GoalHit, number>();

// The scoring ball falls in front of an alley-oop receiver in Action Cam.
// Carry the shoulders back along the approach until the ball clears the
// face. Both feet keep their landing points as the hips take the load.
function rollOffRim(a: Pose, hit: GoalHit, dir: number, joint: Joint) {
  const t = hit.age;
  if (t <= 0 || t >= .495) return;
  const away = -dir * a.dir;
  const release = .44 * ease(t / .094) + .56 * ease((t - .127) / .191);
  const swing = release * (1 - ease((t - .316) / .179));
  const shift = away * 12.45 * swing * (1 - ease((t - .326) / .09));
  const plant = shift * ease((t - .10) / .135);
  const grip = 1 - ease((t - .09) / .108);
  const left = joint(a, -8.6, -22), right = joint(a, 8.6, -22);
  a.lean += (away * .345 - a.lean) * swing;
  a.x += shift * a.dir * a.scale * (1 + .6 * a.squish);
  for (const side of [-1, 1]) {
    const leg = side < 0 ? a.left : a.right;
    leg[2] -= plant;
    leg[0] -= .52 * plant;
    // The wrist stays at the rim as the shoulder moves. After release
    // the arm swings with its shoulder again.
    const from = side < 0 ? left : right;
    const to = joint(a, 8.6 * side, -22);
    const dx = to[0] - from[0], dy = to[1] - from[1];
    const wx = dx - (dx + shift) * grip, wy = dy * (1 - grip);
    const arm = side < 0 ? a.front : a.rear;
    arm[0] += .5 * (dx + wx);
    arm[1] += .5 * (dy + wy);
    arm[2] += wx;
    arm[3] += wy;
  }
}

// During the final catch the rim pass replaces the legs with its own
// drawing. Paired outward bends mean a tuck into depth. Preserve the
// difference between the two legs as the leading knee turns to profile.
export function lobTuck(a: Pose, hit?: GoalHit, joint?: Joint) {
  if (hit && joint) {
    const dir = lobApproach.get(hit) ?? a.dir;
    lobApproach.set(hit, dir);
    rollOffRim(a, hit, dir, joint);
  }
  loadInDepth(a, true);
}

const starts = new WeakMap<CourtCamera, {
  id: string; serial: number; time: number; mode: string; dir: number; l: number; r: number;
}>();

// These two overlays replace the normal jump after the base pose is built.
// Both supply fresh limbs. Keep the underlying idle and release poses intact.
export function finishAirChain(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose, joint: Joint) {
  const st = s.stop;
  if (!st) {
    if (!s.blocked || s.phase !== PlayPhase.Loose || s.owner !== p.index || p.z || p.air ||
        p.actionId !== EWebAction.Idle || p.actionAge >= .16 || a.action !== 'release' ||
        (a.clip !== 'Layup_L' && a.clip !== 'Layup_R')) return;
    const landing = ease((p.actionAge - .036) / .124);
    if (!landing) return;
    // The held layup carries a frozen leg frame from before the swat.
    // Read each painted heel again as the release comes to ground.
    const from = { ...a };
    trackFootwear(cam, p, a, s.live);
    carryOutletFeet(a, from, a, landing);
    pushOffShoes(a, .66 * (1 - landing));
    const tuck = Math.sin(Math.PI * landing);
    fold(a, joint, 2.1 * tuck, .045 * tuck);
    return;
  }
  if (st.actor !== p.index || (st.kind !== 'catch' && st.kind !== 'block') ||
      a.action !== 'block' || !a.transfer) return;
  const start = starts.get(cam);
  if (!start || start.serial !== p.actionSerial || start.id !== p.id || start.mode !== cam.getCameraMode() ||
      s.live < start.time || s.live - start.time > st.duration) return;
  // Keep the original supports through the low gather. The trail foot
  // releases first as the body leaves the lunge. A projected crossover
  // must not collapse both takeoff shoes into a single silhouette.
  const t = st.age, weight = 1 - ease((t - st.duration + .135) / .135);
  const hold = 1 - ease((t - .035) / .17);
  const from = cam.project(st.fromX, st.fromY, 0);
  const origin = (from.x - a.x) * a.dir / a.scale;
  const span = a.right[2] - a.left[2];
  const open = ease((18 - span) / 12) * weight;
  const gather = Math.sin(Math.PI * hold);
  for (const side of [-1, 1] as const) {
    const leg = side < 0 ? a.left : a.right;
    const base = (side * a.dir === start.dir ? start.r : start.l) * a.dir * start.dir;
    const target = leg[2] + (side * 9.5 - leg[2]) * open;
    const dx = target + hold * (base + origin - target) - leg[2];
    const lift = gather * (side === 1 ? 2 : 6);
    leg[0] += .52 * dx;
    leg[2] += dx;
    leg[1] -= lift * .68;
    leg[3] -= lift;
  }
}

// Fold the thighs in depth along the hip-to-ankle axes. A lob keeps its
// asymmetric tuck, while a square load narrows only the over-wide split.
// Crossed ankles and strongly staggered strides keep their original shape.
function loadInDepth(a: Pose, lob = false) {
  const l = a.left, r = a.right;
  const socket = illustratedHipSocket(a, a.illustrated);
  const hip = a.hip + 1;
  const square = 1 - ease((Math.abs(l[3] - r[3]) - 3) / 8);
  if (!lob) {
    if (!square || l[2] >= r[2]) return;
    const over = Math.max(0, r[2] - l[2] - 34);
    const step = .39 * over * ease(over / 7) * square;
    l[2] += step;
    r[2] -= step;
    l[0] += .52 * step;
    r[0] -= .52 * step;
  }
  const lx = l[2] + socket, ly = l[3] - hip;
  const rx = r[2] - socket, ry = r[3] - hip;
  if (Math.min(ly, ry) < (lob ? 5 : 8)) return;
  const dl = Math.hypot(lx, ly), dr = Math.hypot(rx, ry);
  const left = ((l[0] + socket) * ly - (l[1] - hip) * lx) / dl;
  const right = ((r[0] - socket) * ry - (r[1] - hip) * rx) / dr;
  const outward = Math.min(-left, right);
  if (lob) {
    if (outward <= 1.5) return;
    const tuck = (outward - 1.5) * .89;
    const gather = .31 * Math.max(0, r[2] - l[2] - 16) * ease((outward - 1.5) / 8);
    l[2] += gather;
    r[2] -= gather;
    l[0] += tuck * ly / dl + .59 * gather;
    l[1] -= tuck * lx / dl;
    r[0] -= tuck * ry / dr + .59 * gather;
    r[1] += tuck * rx / dr;
    return;
  }
  if (outward < .85) return;
  const w = ease((outward - .85) / 5.4) * square;
  const leftShift = w * (5.4 * paintedFootDirection(a, -1) - 1.12 - left);
  const rightShift = w * (5.4 * paintedFootDirection(a, 1) + 1.12 - right);
  l[0] += leftShift * ly / dl;
  l[1] -= leftShift * lx / dl;
  r[0] += rightShift * ry / dr;
  r[1] -= rightShift * rx / dr;
}
