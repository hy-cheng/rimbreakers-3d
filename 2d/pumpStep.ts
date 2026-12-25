import { EWebAction as Act, PlayPhase, WebActionFlags, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { Arm, Leg } from './body';
import { ballPoint, bindGrip } from './ball';
import { clamp } from './ink';
import { bodyView, segment, type BodyView } from './playerProjection';
import { actionPose } from './moves/actionPoses';
import { lineupScale } from './ballSize';
import type { JointPose } from './poseBlend';

interface Drawing extends JointPose {
  scale: number; x: number; y: number; density: number; squish: number;
  ballX?: number; ballY?: number;
  grip?: [number, number];
  shotPocket?: [number, number];
  liveGather?: boolean;
}
interface Anchor { x: number; y: number }
interface Sample {
  front: Arm; rear: Arm; left: Leg; right: Leg;
  local: [number, number]; dir: number; now: number; id: Act; back: boolean; lifted: boolean;
}
interface Fake {
  from: Sample; at: number; inside: boolean; jump?: boolean; out?: number;
  step?: { at: number; left: Leg; right: Leg; pivot: Anchor; plant?: Anchor };
}
interface History {
  cam: CourtCamera; mode: string; last: Sample; fake?: Fake;
}

const history = new WeakMap<object, History>();
interface FakePass {
  mode: string;
  owner: number;
  id: PlayerState['id'];
  live: number;
  serial?: number;
}
const fakePass = new WeakMap<CourtCamera, FakePass>();

export function resetFakePass(cam: CourtCamera) {
  fakePass.delete(cam);
}

// Called before drawing. A confirmed fake must lead directly into the same
// passer's grounded bounce gather and release, with no intervening action.
export function releasesFakePass(cam: CourtCamera, s: MatchState) {
  const from = fakePass.get(cam);
  if (!from) return false;
  fakePass.delete(cam);
  const p = s.players[s.owner];
  if (!p || from.owner !== s.owner || from.id !== p.id || from.mode !== cam.getCameraMode() ||
      s.live < from.live || s.live - from.live > .085 || s.ultimate || s.oop || s.blocked ||
      p.down || p.stun || p.crossAge || p.z > .04) return false;
  if (s.phase === PlayPhase.Carry && from.serial === undefined && (p.actionId === Act.PumpFake || p.pose === 'PumpFake')) {
    // The simulator can step again before the next rendered drawing.
    fakePass.set(cam, from);
    return false;
  }
  if (p.actionId !== Act.PassBounce || p.actionAge > .18 ||
      (from.serial !== undefined && p.actionSerial !== from.serial)) return false;
  if (s.phase === PlayPhase.Carry && !(p.actionFlags & WebActionFlags.ReleasePassed)) {
    from.live = s.live;
    from.serial = p.actionSerial;
    fakePass.set(cam, from);
    return false;
  }
  return s.phase === PlayPhase.Pass && from.serial === p.actionSerial &&
    !!(p.actionFlags & WebActionFlags.ReleasePassed);
}

const mix = (x: number, y: number, t: number) => x + (y - x) * t;
const smooth = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x));

// Project the bend into the overlap of two reach circles, leaving the hand
// or planted shoe at its authored target.
function fit<T extends Arm | Leg>(l: T, x: number, y: number, limit: number): T {
  const dx = (l[2] - x) / 2, dy = (l[3] - y) / 2;
  const bx = l[0] - x - dx, by = l[1] - y - dy;
  const h = dx*dx + dy*dy, v = bx*bx + by*by, dot = Math.abs(dx*bx + dy*by);
  if (h + v + 2*dot > limit*limit) {
    const t = v ? clamp((Math.sqrt(Math.max(0, dot*dot + v*(limit*limit - h))) - dot) / v) : 0;
    l[0] = x + dx + bx*t;
    l[1] = y + dy + by*t;
  }
  return l;
}

function stepLegs(a: Drawing, p: PlayerState, h: NonNullable<Fake['step']>, cam: CourtCamera, dt: number) {
  const offset = (pt: Anchor) => (cam.project(pt.x, pt.y).x - cam.project(p.x, p.y).x) * a.dir / a.scale;
  const load = smooth(dt / .275), push = h.plant ? smooth(p.lay / .18) : 0;
  const back = a.view === 'back', dx = offset(h.pivot), landing = h.plant ? offset(h.plant) : 0;
  const arc = Math.sin(Math.PI * load);
  const left: Leg = [mix(h.left[0], back ? -18 : 9, load), a.hip + 16,
    mix(h.left[2] + dx, (back ? -10 : -1) + landing, load), -5 - 8*arc, -.15*arc];
  const right: Leg = [mix(h.right[0], back ? 15 : 12, push), a.hip + 17,
    h.right[2] + dx, -5 - 6*push, .35*push];
  const release = smooth((p.z + .035) / .46);
  for (let i = 0; i < 5; i++) {
    left[i] = mix(left[i], a.left[i], release);
    right[i] = mix(right[i], a.right[i], release);
  }
  a.left = fit(left, -5.4*a.twist, a.hip + 1, 22);
  a.right = fit(right, 5.4*a.twist, a.hip + 1, 22);
}

function seatHands(a: Drawing, base: Sample, x: number, y: number, radius: number, show: number, exit: number, view?: BodyView,
    settle = 0, target?: Pick<Sample, 'front'|'rear'>) {
  for (const side of [-1, 1]) {
    const key = side < 0 ? 'front' : 'rear', start = base[key], end = a[key];
    const sx = side*8.6*a.twist*Math.cos(a.lean) + 22*Math.sin(a.lean);
    const sy = a.hip + side*8.6*a.twist*Math.sin(a.lean) - 22*Math.cos(a.lean);
    let wx = x + side*radius*.82, wy = y + radius*.52;
    if (target) {
      const hold = target[key];
      wx = mix(wx, x + hold[2] - (target.front[2]+target.rear[2])*.5, settle);
      wy = mix(wy, y + hold[3] - (target.front[3]+target.rear[3])*.5, settle);
    }
    let u: number, v: number;
    if (view) {
      // From 15_12 low pocket to 06_15 lift. Carry the elbow forward
      // under the rising wrist and project on the same camera ray.
      const l = side * a.dir * (a.view === 'back' ? 1 : -1);
      const rise = smooth((sy + 14*view.f[1] + 14 - wy)/26);
      [u,v] = segment(view, -5.5+10.2*rise, -6.8+1.45*rise, l*(4.4+.5*rise));
    } else {
      const pole = Math.atan2(1, side*.75);
      const bend = Math.sqrt(Math.max(0, 16.6**2 - ((wx-sx)**2 + (wy-sy)**2)/4));
      u = Math.cos(pole)*bend;
      v = Math.sin(pole)*bend;
    }
    const arm: Arm = [(wx + sx)/2 + u, (wy + sy)/2 + v,
      wx, wy, show <= .5 ? start[4] : exit > .5 ? end[4] : 'open', side*.42];
    for (const i of [0, 1, 2, 3, 5] as const)
      arm[i] = mix(mix(start[i], arm[i], show), end[i], exit);
    // Roll the carrying hand around the outside instead of through the ball.
    if (show < 1 && (side === 1 || Math.abs(base.local[0]) < 24)) {
      const dx = start[2] - base.local[0], dy = start[3] - base.local[1];
      const theta = Math.atan2(dy, dx), delta = Math.atan2(.52, side*.82) - theta;
      const angle = theta + Math.atan2(Math.sin(delta), Math.cos(delta))*show;
      // The loose hand comes in from outside the other hip. Seat the
      // heel before the arc carries it around the bottom of the ball.
      const length = Math.hypot(dx, dy);
      const wide = view && side * dx < 0 ? smooth((length / radius - 1.3) / .75) : 0;
      const close = show + wide * (1 - show) * smooth(show / .54);
      const reach = mix(length, radius*.97, close);
      arm[2] = x + Math.cos(angle)*reach;
      arm[3] = y + Math.sin(angle)*reach;
    }
    // The shirt can still be showing the previous pair of sleeves.
    // Fit a transferring arm only at the shoulder used for painting.
    a[key] = view && show < 1 ? arm : fit(arm, sx, sy, 18);
  }
}

// The side-view pocket can otherwise stay fully extended until the camera
// sees a front-facing release. Bring both hands through centre on the load.
function bounceGather<T extends Drawing>(cam: CourtCamera, p: PlayerState, a: T): T | undefined {
  const from = fakePass.get(cam);
  if (!from || from.serial !== p.actionSerial || from.owner !== p.index ||
      from.mode !== '2k' || a.view !== 'side' || !a.grip) return;
  const x = Math.min(a.grip[0], 12 - 12 * clamp(p.actionAge / .067));
  const shift = x - a.grip[0];
  if (!shift) return;
  const pose: T = { ...a, front: [...a.front], rear: [...a.rear], grip: [x, a.grip[1]], density: 0 };
  for (const sign of [-1, 1]) {
    const arm = sign < 0 ? pose.front : pose.rear;
    arm[2] += shift;
    arm[0] += .5 * shift;
    const sx = sign * 8.6 * a.twist * Math.cos(a.lean) + 22 * Math.sin(a.lean);
    const sy = a.hip + sign * 8.6 * a.twist * Math.sin(a.lean) - 22 * Math.cos(a.lean);
    // Open the elbows around the low pocket without moving the cupped hands.
    const gap = Math.hypot(arm[2] - arm[0], arm[3] - arm[1]);
    if (gap < 9 && arm[3] > sy + 8) {
      arm[0] += sign * (9 - gap) * .68;
      arm[1] -= 9 - gap;
    }
    fit(arm, sx, sy, 18);
  }
  bindGrip(cam, p, pose, pose.grip);
  return pose;
}

// Apply only to a confirmed grounded fake. Keep the held drawing pristine so
// a pass, a renewed bounce or the existing layup can take over immediately.
export function pumpStep<T extends Drawing>(motion: object, cam: CourtCamera, s: MatchState, p: PlayerState, a: T): T | undefined {
  if (s.owner !== p.index || s.phase !== PlayPhase.Carry || s.ultimate || s.oop || p.down || p.stun || p.crossAge) {
    history.delete(motion);
    return;
  }
  const id = p.actionId, now = s.live, mode = cam.getCameraMode();
  const prev = history.get(motion);
  const lay = id === Act.Layup_L || id === Act.Layup_R;
  if (!lay && id !== Act.PumpFake && id !== Act.Idle && id !== Act.Dribble && id !== Act.ShotGather) {
    history.delete(motion);
    if (id === Act.PassBounce) return bounceGather(cam, p, a);
    return;
  }
  const b = ballPoint(cam, s);
  const local: [number, number] = [(b.x-a.x)*a.dir/(a.scale*(1+.6*a.squish)), (b.y-a.y)/(a.scale*(1-a.squish))];
  const state: History = { cam, mode, last: { id, dir: a.dir, now, local, back: a.view === 'back',
      lifted: id === Act.ShotGather && !!a.liveGather && !!a.shotPocket,
    front: [...a.front], rear: [...a.rear], left: [...a.left], right: [...a.right] } };
  history.set(motion, state);
  if (!prev || prev.cam !== cam || prev.mode !== mode || now < prev.last.now || now - prev.last.now > .1 ||
      (prev.last.dir !== a.dir && !prev.fake?.step &&
       !(id === Act.PumpFake && (prev.last.lifted || prev.fake?.from.lifted)))) return;
  let h = prev.fake;
  if (id === Act.PumpFake && prev.last.id !== Act.PumpFake && p.pose === 'PumpFake' && p.z === 0 && p.actionAge < .18) {
    const rim = (p.team ? -1 : 1) * (s.courtLen/2 - s.rimInset);
    // Only the close finish can carry a planted step around a flying defender.
    // Longer fakes return to the dribble, even when the defense bites.
    h = { from: prev.last, at: now, inside: Math.hypot(p.x-rim, p.y) < 3 };
  }
  // A committed fake may outlive its source pose label. Never start a new
  // fake from the command alone or keep a grip over a different command.
  const committed = id === Act.PumpFake && prev.last.id === id && h?.from.lifted;
  if (!h || now - h.at > 1.09 || id === Act.ShotGather ||
      (!lay && !committed && p.pose !== 'PumpFake') || s.ballZ < .66) return;
  const t = now - h.at, speed = Math.hypot(p.vx, p.vy);
  if (s.players.some(q => q.team !== p.team && q.z > .2 && Math.hypot(p.x-q.x, p.y-q.y) < 1.6)) h.jump = true;
  if (h.inside && !h.step && h.jump && id === Act.Dribble && speed > .28 && t < .49) {
    h.step = { at: now, left: prev.last.left, right: prev.last.right, pivot: {x: p.x, y: p.y} };
  }
  const dt = h.step ? now - h.step.at : 0;
  if ((lay && !h.step) || dt > .62 || (!lay && dt > .29) || p.z >= .425) return;
  const pose = { ...a, density: 0 };
  if (h.step) {
    if (lay && !h.step.plant) h.step.plant = { x: p.x, y: p.y };
    stepLegs(pose, p, h.step, cam, dt);
  }
  if (!h.inside && id === Act.Dribble && speed > .4) h.out ??= now;
  const exit = lay ? smooth(p.lay/.086) : h.out !== undefined ? smooth((now-h.out)/.12) : 0;
  if (exit === 1 && !lay) return;
  state.fake = h;
  if (exit === 1) return pose;
  const up = smooth((t+.012)/.15), lift = up * (1 - smooth((t-.15)/.166));
  // At the gather the camera may be on the other side of the
  // facing axis. Keep each wrist, and the ball, in screen space.
  const liftGrip = id === Act.PumpFake && h.from.id === Act.ShotGather && h.from.lifted;
  const flip = liftGrip && h.from.dir !== a.dir;
  const swap = liftGrip && flip !== (h.from.back !== (a.view === 'back'));
  const mirror = (l: Arm): Arm => flip ? [-l[0], l[1], -l[2], l[3], l[4], -l[5]] : l;
  const from: Sample = flip || swap ? { ...h.from,
    local:[flip ? -h.from.local[0] : h.from.local[0], h.from.local[1]],
    front:mirror(swap ? h.from.rear : h.from.front), rear:mirror(swap ? h.from.front : h.from.rear) } : h.from;
  const pocket = Math.abs(from.local[0]) < 24 ? 17 : 21;
  // A pocket on the other hip travels across below the collar before
  // rising along the shot line. Keep both palms on the same arc.
  const cross = liftGrip ? smooth((10-from.local[0])/18) : 0;
  const sweep = up*(1-up)*cross;
  const showX = mix(mix(from.local[0], pocket, up+sweep), 13, lift);
  const showY = mix(mix(from.local[1], -45, up), a.hip - 41, lift) + 32*sweep;
  let x = mix(mix(showX, a.view === 'back' ? 10 : 19, smooth(dt/.26)), local[0], exit);
  let y = mix(showY, local[1], exit);
  // The preceding gather is included in actionAge. Aim the returning
  // pocket at the actual two-hand hold while the player is grounded.
  const settle = liftGrip && !h.step && !p.z && p.actionSpan > 0 ? smooth((p.actionPhase-.62)/(1-.62)) : 0;
  const target = settle ? actionPose({actionId:'TT_Hold', phase:0, side:0, view:a.view,
    actorHeight:a.scale/cam.project(p.x,p.y,p.z).scale/lineupScale, airborne:false, z:0}) : undefined;
  if (target) {
    // Drop below the collar before folding back toward the ribs.
    x=mix(x,(target.front[2]+target.rear[2])*.5,settle**3);
    y=mix(y,(target.front[3]+target.rear[3])*.5,settle);
  }
  seatHands(pose, from, x, y, 11*b.scale/a.scale, smooth((t+.014)/.116), exit,
    liftGrip ? bodyView(cam,p,a.dir,a.scale/cam.project(p.x,p.y,p.z).scale,22-a.hip) : undefined,
    settle, target);
  if (liftGrip) pose.shotPocket = [x, y];
  pose.ballX = pose.ballY = undefined;
  bindGrip(cam, p, pose, [x, y]);
  if ((committed || p.pose === 'PumpFake') && p.z <= .04) fakePass.set(cam, { mode, owner: p.index, id: p.id, live: now });
  return pose;
}
