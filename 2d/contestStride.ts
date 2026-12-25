import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { Pose } from '../cartoonRig';
import type { Arm, Leg } from './body';
import { ease } from './easing';

type Foot = { x: number; floor: number; lift: number };
type Step = {
  id: string; mode: string; time: number; x: number; y: number; speed: number;
  push: number; turn: number; weight: number; lean: number; hip: number; chest: number;
  look?: { start: number; owner: number; serial: number; rear: boolean; fx: number; fy: number };
  closing: boolean;
  entry?: { x: number; floor: number; release: number; side: number };
  plant: number; phase: number; startLift: number; left: Foot; right: Foot;
  raised: number; reach: number; recover: number; swap: boolean;
};
const steps = new WeakMap<CourtCamera, Map<number, Step>>();
// A lower-body drawing may be a copy of the pose but retains its arms.
const held = new WeakSet<Arm>();
const handoff = new WeakMap<Arm, number>();
// A paired swat has one striking hand all the way through the shoulder
// turn. Keep this distinct from ordinary closeouts and never mark the
// incoming pose, which may be reused in another drawing.
const challenges = new WeakSet<Arm>();
export function registerGuardArm(arm: Arm) {
  Object.assign(arm, { palmForward: true });
  challenges.add(arm);
  held.add(arm);
}
export function guardArm(a: Pose) {
  return challenges.has(a.front) || challenges.has(a.rear);
}
export function contestGrip(a: Pose) {
  return held.has(a.front) || held.has(a.rear);
}
const sides = [-1, 1] as const;
const limit = (x: number, r: number) => Math.max(-r, Math.min(r, x));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

// The stance key assumes a stationary shot. Use the actual court travel
// to roll through a last pair of steps underneath that high hand.
export function contestStride(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose, previous: Pose | undefined,
  floor: WeakMap<Leg, number>) {
  let group = steps.get(cam);
  let g = group?.get(p.index);
  if (!previous || p.team === s.team || !a.illustrated || a.special || p.z > .001 || p.air || p.stun || p.down || p.reach ||
    s.ultimate || s.oop || s.stop || s.blocked || a.recovery || a.postDepth ||
    (s.phase !== PlayPhase.Carry && s.phase !== PlayPhase.Shot && s.phase !== PlayPhase.Pass) ||
    (a.action !== 'guard' && a.action !== 'contest' && a.action !== 'run' && a.action !== 'idle')) {
    group?.delete(p.index);
    return;
  }
  if (s.paused || s.freeze) return;
  const mode = cam.getCameraMode();
  if (g && (g.id !== p.id || g.mode !== mode || s.live < g.time || s.live - g.time > .1)) {
    group?.delete(p.index);
    g = undefined;
  }
  const speed = Math.hypot(p.vx, p.vy);
  const contest = a.poseAction === 'contest';
  const drive = contest || (a.action === 'guard' &&
    (p.actionId === EWebAction.Closeout || p.actionId === EWebAction.Contest));
  if (speed < 1.72 && (!g || s.live - g.push > .15)) {
    if (g) group?.delete(p.index);
    quietGuard(a, previous, p, s, floor);
    return;
  }
  if (!g && !drive) return;
  const root = cam.project(p.x, p.y), next = cam.project(p.x + p.vx / 60, p.y + p.vy / 60);
  const vx = (next.x - root.x) / a.scale * 60, vy = (next.y - root.y) / a.scale * 60;
  const source = previous;
  if (!g) {
    const foot = (side: number): Foot => {
      const leg = side * source.dir > 0 ? source.right : source.left;
      return { x: leg[2] * source.dir, floor: floor.get(leg) ?? 0, lift: Math.max(0, -5 - leg[3]) };
    };
    const left = foot(-1), right = foot(1);
    const plant = Math.abs(left.lift - right.lift) > 1 ? Math.sign(left.lift - right.lift) : Math.sign(vx) || a.dir;
    if (!group) steps.set(cam, group = new Map());
    g = {
      id: p.id, mode, time: s.live - 1 / 60, x: p.x - p.vx / 60, y: p.y - p.vy / 60, speed,
      push: s.live, turn: 0, weight: 0, lean: source.lean * source.dir, hip: source.hip, chest: 0, closing: false,
      plant, phase: 0, startLift: plant > 0 ? left.lift : right.lift, left, right, raised: 0, reach: 0, recover: 0, swap: false
    };
    group.set(p.index, g);
  }
  const dt = s.live - g.time;
  if (dt <= 0) return;
  // Preserve the loaded running step or an unfinished shuffle when the
  // guard closes again. A change of pace can restart the crouch key
  // before its foot has cleared the floor.
  const closing = p.actionId === EWebAction.Closeout;
  if (closing && !g.closing && !g.entry && speed >= 1.72 && a.action === 'guard' &&
      ((g.weight === 0 && source.action === 'run') || (s.live - g.push > .06 && source.action === 'guard'))) {
    g.look = { start: s.live, owner: s.owner, serial: p.actionSerial, rear: a.view === 'back', fx: p.faceX, fy: p.faceY };
    const side = g.plant;
    const foot = side * source.dir > 0 ? source.right : source.left;
    const free = side * source.dir > 0 ? source.left : source.right;
    const depth = floor.get(foot);
    if (depth !== undefined && foot[3] >= -5.75 && free[3] < -6.5) {
      // A runner is already pushing off. A shuffling defender must load first.
      const release = g.weight === 0 ? s.live : s.live + .075;
      g.entry = { x: foot[2] * source.dir, floor: depth, release, side };
    }
  }
  g.closing = closing;
  if (drive && speed > 1.15) g.push = s.live;
  if (s.live - g.push > .19) {
    group?.delete(p.index);
    return;
  }
  const before = cam.project(g.x, g.y);
  const dx = (before.x - root.x) / a.scale, dy = (before.y - root.y) / a.scale;
  const frames = dt * 60;
  const braking = ease((g.speed - speed) / (.31 * frames));
  const w = g.weight = Math.min(1, g.weight + dt * 13);
  const fade = 1 - ease((s.live - g.push - .04) / .15);
  const blend = w * fade;
  const adjacent = previous.view !== 'side' && a.view === 'side' && previous.dir === a.dir;
  // A tiny yaw reversal at release can otherwise flash the front of the
  // jersey between two rear keys. Let the eyes lead a committed turn.
  g.turn = adjacent ? g.turn + dt : 0;
  if (adjacent && g.turn < .078 && contest && g.recover < .6) {
    a.view = previous.view;
    a.quarter = previous.quarter;
    a.faceQuarter = previous.faceQuarter;
    a.square = previous.square;
    a.twist = previous.twist;
    a.profile = false;
  }
  // Keep moving toward the shooter when responsibility briefly changes.
  // A straight chase needs running lanes. Keep the wide base for containment.
  const along = (p.vx * p.faceX + p.vy * p.faceY) / Math.max(.1, speed);
  const axis = cam.lens.matrixWorld.elements;
  const lateral = Math.abs(axis[0] * p.vx + axis[2] * p.vy) / Math.max(.1, speed);
  const pursuit = ease((speed - 1.85) / 2.2) * ease((along - .52) / .38) * ease((.91 - lateral) / .48);
  const stepBlend = Math.max(blend, w * pursuit);
  const u = advanceFeet(g, dx, dy, vx, vy, speed, dt, a.view !== 'side', pursuit);
  const across = limit(vx / 170, 1);
  const decel = s.phase === PlayPhase.Shot ? 1 : braking;
  const goal = across * (contest ? mix(.185, -.19, decel) : .21);
  const rate = Math.min(1, dt * 16);
  g.lean = mix(g.lean, goal, rate);
  const oldLean = a.lean;
  a.lean = mix(a.lean, g.lean * a.dir, blend);
  a.tilt -= (a.lean - oldLean) * .66;
  const oldHip = a.hip;
  const loaded = contest ? 3.85 : 1.6;
  const pressure = 1.7 * braking;
  let hip = oldHip + loaded + pressure - .9 * Math.sin(Math.PI * u);
  for (const side of sides) {
    const leg = side < 0 ? a.left : a.right;
    const f = side * a.dir < 0 ? g.left : g.right;
    const x = f.x * a.dir;
    const pitch = Math.min(1, f.lift / 4) * (side * a.dir === g.plant ? .2 : .22 - .4 * u);
    leg[2] = mix(leg[2], x, stepBlend);
    leg[3] = mix(leg[3], -5 - f.lift, stepBlend);
    leg[4] = mix(leg[4], pitch * a.dir * Math.sign(vx), stepBlend);
    const depth = mix(floor.get(leg) ?? 0, f.floor, stepBlend);
    floor.set(leg, depth);
    const span = leg[2] - side * 5.2 * a.twist;
    hip = Math.max(hip, leg[3] + depth - 1 - Math.sqrt(Math.max(0, 43.4 ** 2 - span ** 2)));
  }
  g.hip = mix(g.hip, hip, Math.min(1, dt * 22));
  a.hip = mix(oldHip, g.hip, blend);
  const basis = cam.lens.matrixWorld.elements;
  const face = limit((p.faceX * basis[0] + p.faceY * basis[2]) * a.dir, 1);
  for (const side of sides) {
    const leg = side < 0 ? a.left : a.right;
    const hx = side * 5.2 * a.twist, hy = a.hip + 1;
    const ex = leg[2] - hx, ey = leg[3] + (floor.get(leg) ?? 0) - hy;
    const length = Math.max(.1, Math.hypot(ex, ey));
    const bend = face * Math.sqrt(Math.max(0, 21.5 ** 2 - .25 * length ** 2));
    leg[0] = mix(leg[0], hx + ex * .5 + ey / length * bend, stepBlend);
    leg[1] = mix(leg[1], hy + ey * .5 - ex / length * bend, stepBlend);
  }
  raiseHands(a, g, p, s, cam, oldLean, oldHip, face, dt, blend);
  if (contest || g.raised || g.chest * blend > .08) {
    held.add(a.front);
    held.add(a.rear);
  }
  finishSupport(g, a, floor, dx, dy, s.live);
  g.time = s.live; g.speed = speed; g.x = p.x; g.y = p.y;
}

// Some grounded contests enter or leave through a single held idle drawing.
// Keep the stance under the hand as the guard bends into the next step.
function quietGuard(a: Pose, old: Pose, p: PlayerState, s: MatchState, floor: WeakMap<Leg, number>) {
  const q = s.players[s.owner];
  const closing = old.action === 'idle' && a.action === 'guard' && !!q &&
    Math.hypot(q.x - p.x, q.y - p.y) < 2.3 && (s.phase === PlayPhase.Shot || s.phase === PlayPhase.Carry) &&
    (Math.abs(a.hip - old.hip) > 4 || (q.actionId === EWebAction.ShotGather || q.actionId === EWebAction.CatchBall));
  const exiting = old.action === 'contest' && a.action === 'idle' && s.phase === PlayPhase.Shot;
  const start = exiting || closing ? s.live : handoff.get(old.front);
  const adjust = start !== undefined && s.live >= start && s.live - start < .14 && a.action !== 'run';
  if (!adjust && a.action !== 'contest') return;
  const change = a.hip - old.hip;
  let offset = adjust ? limit(change, exiting ? 0 : 2.5) - change : 0;
  if (adjust) {
    for (const side of sides) {
      const leg = side < 0 ? a.left : a.right;
      const span = leg[2] - side * 5.2 * a.twist;
      const load = leg[3] + (floor.get(leg) ?? 0) - 1 - Math.sqrt(Math.max(0, 44 ** 2 - span ** 2));
      offset = Math.max(offset, load - a.hip);
    }
    a.hip += offset;
    a.left[1] += offset * .5;
    a.right[1] += offset * .5;
    handoff.set(a.front, start);
  }
  const lead = a.action === 'contest' && Math.abs(a.front[3] - a.rear[3]) > 3
    ? (a.front[3] < a.rear[3] ? -1 : 1) : 0;
  for (const side of sides) {
    const arm = side < 0 ? a.front : a.rear;
    const x = side * 8.6 * a.twist * Math.cos(a.lean) + 22 * Math.sin(a.lean);
    const y = a.hip + side * 8.6 * a.twist * Math.sin(a.lean) - 22 * Math.cos(a.lean);
    arm[1] += offset;
    arm[3] += offset;
    // Sweep the ball-side forearm around the sleeve instead of folding
    // back through the shoulder on the way up.
    if (lead === side) {
      const open = ease((24 - Math.abs(arm[3] - y)) / 13);
      const reach = Math.max(0, 20 - side * (arm[2] - x)) * open;
      arm[0] += side * reach * .34;
      arm[2] += side * reach;
    }
    if (adjust) {
      const flip = a.dir * old.dir;
      const from = side * flip < 0 ? old.front : old.rear;
      const step = Math.hypot(arm[2] - from[2] * flip, arm[3] - from[3]);
      const t = Math.min(1, (closing || exiting ? 5.1 : 7.4) / Math.max(.01, step));
      arm[0] = mix(from[0] * flip, arm[0], t);
      arm[1] = mix(from[1], arm[1], t);
      arm[2] = mix(from[2] * flip, arm[2], t);
      arm[3] = mix(from[3], arm[3], t);
    }
    held.add(arm);
  }
}

// Store both feet in screen space. A jersey turn can change a.dir while
// the loaded foot remains in the same place on court.
function advanceFeet(g: Step, dx: number, dy: number, vx: number, vy: number, speed: number, dt: number, square: boolean, pursuit: number) {
  const frames = dt * 60;
  const speedMix = ease((speed - .8) / 4.6);
  const duration = .212 - .064 * speedMix;
  const width = mix(square ? 13.5 : 4, 4.5, pursuit);
  const stride = mix(square ? 9 : 17, 17, pursuit);
  const from = g.phase;
  const plant = g.plant > 0 ? g.right : g.left;
  const room = limit(vx * g.plant > 0 ? plant.x * g.plant : 24 - Math.abs(plant.x), 24);
  const quick = square ? (1 - pursuit) * ease((7 - room) / 7) * ease((from - .2) / .5) : 0;
  const u = g.phase = Math.min(1, from + (1 + .55 * quick) * dt / duration);
  const t = (ease(u) - ease(from)) / Math.max(.00001, 1 - ease(from));
  for (const side of sides) {
    const f = side < 0 ? g.left : g.right;
    const planted = side === g.plant;
    const old = f.x;
    f.x += dx;
    f.floor += dy;
    if (planted) {
      // Peel the heel before the shoe reaches its rear limit. A sprint
      // has a brief unweighted exchange. A slower shuffle stays loaded.
      const margin = side * vx > 0 ? side * f.x - (square ? 1.5 : -14) : 24 - Math.abs(f.x);
      const peel = Math.max(ease((3 - margin) / 3), ease((Math.abs(f.floor) - 5) / 3));
      f.lift = peel * (1.3 + 1.9 * speedMix);
    } else {
      const reach = side * width + limit(vx * duration * .48, stride);
      f.x = old + limit(mix(f.x, reach, t) - old, 5.8 * frames);
      f.floor = mix(f.floor, limit(vy * duration * .47, 4.8), t);
      f.lift = (1 - u) * g.startLift + (3.7 + 5 * speedMix) * Math.sin(Math.PI * u) ** 1.45;
      // The forefoot must clear the wood until the stride reaches its mark.
      if (u < 1) f.lift = Math.max(f.lift, 1.1 * pursuit * ease((u - .62) / .25));
    }
    f.floor = limit(f.floor, 7);
    f.x = limit(f.x, 24);
    if (square && side * f.x < 1.5) f.x += limit(side * 1.5 - f.x, 3 * frames);
  }
  if (square) {
    const free = g.plant > 0 ? g.left : g.right;
    const pinch = Math.max(0, 9 - 2 * pursuit - g.right.x + g.left.x);
    free.x -= g.plant * Math.min(3 * frames, pinch);
  }
  if (u >= 1) {
    g.phase = 0;
    g.plant = -g.plant;
    g.startLift = (g.plant > 0 ? g.left : g.right).lift;
  }
  return u;
}

function raiseHands(a: Pose, g: Step, p: PlayerState, s: MatchState, cam: CourtCamera, oldLean: number, oldHip: number, face: number, dt: number, blend: number) {
  const basis = cam.lens.matrixWorld.elements;
  const contest = a.poseAction === 'contest';
  const speed = Math.hypot(p.vx, p.vy);
  const rate = Math.min(1, dt * 16);
  // A decision interval can briefly re-label a contest "Closeout" while
  // the shooter is still ascending. Carry that arm through the same arc.
  const shooter = s.players[s.owner];
  const stay = !!g.raised && p.actionId === EWebAction.Closeout && s.phase === PlayPhase.Carry &&
    !!shooter && shooter.z > .15 && Math.hypot(shooter.x - p.x, shooter.y - p.y) < 3.8;
  if (contest && !g.raised && Math.abs(a.front[3] - a.rear[3]) > 7) {
    const current = (a.front[3] < a.rear[3] ? -1 : 1) * a.dir;
    const offset = shooter ? (shooter.x - p.x) * basis[0] + (shooter.y - p.y) * basis[2] : 0;
    // An earlier closeout can target a helper on the opposite side. Resolve
    // that stale hand before it reaches shoulder height. Never switch aloft.
    g.swap = !!shooter && shooter.team !== p.team && s.phase === PlayPhase.Carry &&
      Math.hypot(shooter.x - p.x, shooter.y - p.y) < 3.6 && offset * current < -.55 &&
      Math.min(a.front[3], a.rear[3]) > oldHip - 31;
    g.raised = g.swap ? -current : current;
  }
  if (!contest && !stay && (s.phase !== PlayPhase.Shot || Math.min(a.front[3], a.rear[3]) > oldHip - 17)) {
    g.raised = 0;
    g.swap = false;
  }
  if (g.swap) {
    const x = 44 * Math.sin(oldLean), y = 17.2 * a.twist * Math.sin(oldLean);
    const l = a.front, r = a.rear;
    a.front = [x - r[0], r[1] - y, x - r[2], r[3] - y, r[4], -r[5]];
    a.rear = [x - l[0], l[1] + y, x - l[2], l[3] + y, l[4], -l[5]];
  }
  g.reach = mix(g.reach, stay && !contest ? 1 : 0, Math.min(1, dt * 19));
  g.recover = mix(g.recover, s.phase === PlayPhase.Shot ? 1 : 0, Math.min(1, dt * 12));
  const follow = contest || stay ? ease((speed - 1.1) / 3.5) : 0;
  g.chest = mix(g.chest, follow, rate);
  for (const side of sides) {
    // Carry the whole arm with the ribcage and let the guide elbow fold
    // while the high hand follows the gather. The free palm fans back out.
    const arm = side < 0 ? a.front : a.rear;
    const shiftX = 22 * (Math.sin(a.lean) - Math.sin(oldLean));
    const shiftY = a.hip - oldHip + side * 8.6 * a.twist * (Math.sin(a.lean) - Math.sin(oldLean));
    const change = g.chest * blend;
    const high = ease((oldHip - arm[3] - 22) / 18);
    const fold = change * (1 - high) * (1 - .62 * g.recover);
    arm[0] += shiftX - side * 3.8 * fold;
    arm[1] += shiftY + 2.2 * fold;
    arm[2] += shiftX + change * high * 10 * face - side * 10 * fold;
    arm[3] += shiftY - fold * 10 + change * (high * 2 + 7 * (1 - high) * g.recover);
    if (g.reach > .005 && g.raised === side * a.dir) {
      const sx = side * 8.6 * a.twist * Math.cos(a.lean) + 22 * Math.sin(a.lean);
      const sy = a.hip + side * 8.6 * a.twist * Math.sin(a.lean) - 22 * Math.cos(a.lean);
      const weight = blend * g.reach;
      arm[0] = mix(arm[0], sx + side * 10, weight);
      arm[1] = mix(arm[1], sy - 13, weight);
      arm[2] = mix(arm[2], sx + side * 9 + face * 4, weight);
      arm[3] = mix(arm[3], sy - 29.5, weight);
      arm[4] = 'open';
      arm[5] = mix(arm[5], side * .1, weight);
    }
  }
}

// Follow the court for the first loaded frame. As the heel peels up,
// release the planted shoe into the ongoing stride over roughly six frames.
function finishSupport(g: Step, a: Pose, floor: WeakMap<Leg, number>, dx: number, dy: number, time: number) {
  const foot = g.entry;
  if (!foot) return;
  const w = 1 - ease((time - foot.release) / .11);
  if (!w) {
    g.entry = undefined;
    return;
  }
  const leg = foot.side * a.dir < 0 ? a.left : a.right;
  foot.x += dx;
  foot.floor += dy;
  const depth = floor.get(leg) ?? 0;
  let u = w * limit(foot.x * a.dir - leg[2], 7.5);
  let v = w * limit(foot.floor - depth, 7);
  // Keep the ankle inside the same reach used to solve hip height.
  const span = leg[2] - foot.side * a.dir * 5.2 * a.twist;
  const height = leg[3] + depth - a.hip - 1;
  const reach = Math.max(43.4, Math.hypot(span, height));
  const distance = Math.hypot(span + u, height + v);
  if (distance > reach) {
    u -= (span + u) * (1 - reach / distance);
    v -= (height + v) * (1 - reach / distance);
  }
  leg[2] += u;
  leg[0] += .5 * u;
  leg[1] += .5 * v;
  floor.set(leg, depth + v);
}

// The previous assignment can keep the defender facing the wrong way for
// several frames after a pass. Turn the painted upper body toward the new
// carrier without changing the stance used by leg IK, shadows or collision.
export function closeoutPaint(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose) {
  if (a.action !== 'guard' || !a.illustrated || p.actionId !== EWebAction.Closeout ||
      a.ballX !== undefined || a.outletArms || a.gaze || s.phase !== PlayPhase.Carry) return;
  const g = steps.get(cam)?.get(p.index), look = g?.look;
  if (!g || !look || g.id !== p.id || g.mode !== cam.getCameraMode() || g.time !== s.live ||
      look.owner !== s.owner || look.serial !== p.actionSerial) return;
  const time = s.live - look.start;
  const other = s.players[s.owner];
  if (time < 0 || time > .18 || !other || other.team === p.team) return;
  const x = other.x - p.x, y = other.y - p.y;
  const length = Math.hypot(x, y);
  const alignment = look.fx * x + look.fy * y;
  // Keep a clean read and a full reversal on their authored trajectories.
  if (length < .35 || length > 5 || alignment > .96 * length || alignment < -.5 * length) return;
  const basis = cam.lens.matrixWorld.elements;
  const side = (basis[0] * x + basis[2] * y) / length;
  const depth = (basis[0] * y - basis[2] * x) / length;
  let view = a.view, chest = a.view, twist = a.twist, arms = a.twist;
  if (depth > .65 && side * a.dir > .25 && a.view !== 'front') {
    // On a frontal approach get the eye line there first. The ribcage
    // opens over the plant and the arms track the same arc in court space.
    view = 'front';
    chest = time < .025 && a.view === 'side' ? 'side' : 'front';
    twist = .72 + .18 * ease(time / .085);
    arms = .24 + .66 * ease((time + .01) / .096);
  } else if (look.rear && a.view !== 'front' && side * a.dir > .78 && depth > -.22 && time < .092) {
    // A defender turning out of the back drawing exposes a slim edge of
    // the near shoulder under the nape before the cheek comes into view.
    view = time < .01 ? 'back' : 'side';
    chest = 'side';
    twist = .78;
    arms = .88 - .65 * ease((time + .009) / .047);
  } else if (a.view !== 'back' || depth > -.25 || side * a.dir > -.55) return;
  // The rear view keeps the shirt and looks over the shoulder. Both views
  // use the same court-space guard direction through the weight transfer.
  let mark = p;
  if (view === 'front' || chest === 'back') {
    const arc = Math.atan2(look.fx * y - look.fy * x, alignment) * ease((time + .01) / .133);
    const c = Math.cos(arc), sn = Math.sin(arc);
    mark = { ...p, faceX: look.fx * c - look.fy * sn, faceY: look.fy * c + look.fx * sn };
  }
  const faceQuarter = view === 'side' ? undefined : view === 'back'
    ? side > 0 ? 'torso_back_right' : 'torso_back_left'
    : side > 0 ? 'torso_front_right' : 'torso_front_left';
  const head: Pose = { ...a, twist: arms, view, faceQuarter, square: false, profile: false, quarter: undefined };
  const body: Pose = { ...a, view: chest, profile: chest === 'side', square: false, twist, quarter: undefined };
  if (view === 'side') {
    // Turn the shirt around the loaded hip so its armhole follows the
    // nearer shoulder. Let the leading wrist ease back into its stride.
    body.lean -= Math.max(0, arms - .23) * .30;
    head.armStride = Math.min(1, (a.armStride ?? 0) + .38 * (1 - ease((time - .015) / .055)));
  }
  return { head, body, mark };
}
