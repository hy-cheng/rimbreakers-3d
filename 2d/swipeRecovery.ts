import { ease } from './easing';
import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { ContactLayers, Pose } from '../cartoonRig';
import type { Arm, Point, Joint, Balance } from './body';
import { bindGrip } from './ball';

type Mode = ReturnType<CourtCamera['getCameraMode']>;
interface Tip {
  index: number;
  id: string;
  serial: number;
  mode: Mode;
  at: number;
  height: number;
  falling?: boolean;
  start?: Point;
  dir?: number;
  cut?: number;
  free?: Arm;
  freeDir?: number;
}
interface Layer {
  pose: Pose;
  contact: ContactLayers;
  time: number;
  tip: Tip;
  owner: number;
  phase: number;
  serial: number;
  age: number;
  bx: number;
  by: number;
  bz: number;
}

const history = new WeakMap<CourtCamera, Tip>();
const layers = new WeakMap<Pose, Layer>();
function elbow(l: Arm, sx: number, sy: number, side: number, balance: Balance) {
  if (Math.hypot(l[0]-l[2], l[1]-l[3]) < 8) {
    l[0] = sx + side*5;
    l[1] = sy + 16;
  }
  balance(l, sx, sy, l[2], l[3], 17);
}

// Preserve each physical arm when the recovered ball crosses the body on a turn.
function turn(a: Pose, x: number, y: number, u: number, weight: number, joint: Joint, balance: Balance): Pose {
  const b: Pose = { ...a, postDepth: 'behind', ballX: x, ballY: y };
  for (const side of [-1, 1]) {
    const key = side < 0 ? 'front' : 'rear';
    const src = a[key], l: Arm = [...src];
    const [sx, sy] = joint(a, side*8.6, -22);
    const q = side < 0 ? 1-ease((u-.52)/.46) : ease((u-.16)/.33);
    const dx = x + side*6 - sx, dy = y - 5 - sy, k = Math.min(1, 32/Math.hypot(dx, dy));
    const end = [sx+side*7, sy+15, sx+k*dx, sy+k*dy];
    const prev = a[side < 0 ? 'rear' : 'front'];
    const old = [-prev[0], prev[1], -prev[2], prev[3]];
    for (let i = 0; i < 4; i++) {
      const origin = old[i] + ((src[i] as number)-old[i])*ease(u/.55);
      l[i] = origin + (end[i]-origin)*q*weight;
    }
    elbow(l, sx, sy, side, balance);
    b[key] = l;
  }
  return b;
}

function follow(a: Pose, x: number, y: number, weight: number, loose: boolean, joint: Joint, balance: Balance) {
  const side = x < 0 ? -1 : 1, key = side < 0 ? 'front' : 'rear';
  const l: Arm = [...a[key]];
  const [sx, sy] = joint(a, side*8.6, -22);
  const dx = x-sx, dy = y-sy, span = Math.hypot(dx, dy) || 1;
  const k = Math.min(33, Math.max(4, span-8))/span;
  const wx = sx+dx*k, wy = sy+dy*k;
  if (loose) {
    // A falling tip can still be won by another player. Offer the hand
    // without drawing a second touch before the simulator awards possession.
    const gap = Math.hypot(l[2]-x, l[3]-y), delta = Math.hypot(l[2]-wx, l[3]-wy);
    weight = Math.min(weight, Math.max(0, gap-16.5)/Math.max(.001, delta), .5);
    if (!weight) return;
  }
  const bend = Math.sqrt(Math.max(0, 16*16-(k*span)**2/4));
  const end = [(sx+wx)*.5-side*dy*bend/span, (sy+wy)*.5+side*dx*bend/span, wx, wy];
  for (let i = 0; i < 4; i++) {
    const start = l[i] as number;
    l[i] = start + (end[i]-start)*weight;
  }
  elbow(l, sx, sy, side, balance);
  const b: Pose = { ...a, [key]: l };
  if (!loose) {
    if (a.view === 'back') b.postDepth = 'behind';
    b.ballX = x;
    b.ballY = y;
  }
  return b;
}

// Lead with the elbow as Dani turns into profile. A direct wrist interpolation
// would collapse the extended forearm into the elbow before it reaches the hip.
function releaseFree(a: Pose, previous: Arm, age: number, joint: Joint, balance: Balance): Arm {
  const arm: Arm = [...a.front];
  const [sx, sy] = joint(a, -8.6, -22);
  const q = ease(age/.09);
  const finish = ease((age-.08)/.075);
  const ex = (sx-8)*(1-finish) + arm[0]*finish;
  const ey = (sy+14)*(1-finish) + arm[1]*finish;
  const start = Math.atan2(previous[3]-previous[1], previous[2]-previous[0]);
  const length = Math.hypot(arm[3]-arm[1], arm[2]-arm[0]);
  // A foreshortened first hip pose gives an unreliable facing. Aim down and in.
  const end = length < 10 ? .78 : Math.atan2(arm[3]-arm[1], arm[2]-arm[0]);
  const t = age/.16;
  const theta = start + Math.atan2(Math.sin(end-start), Math.cos(end-start))*t;
  const span = Math.hypot(previous[3]-previous[1], previous[2]-previous[0]);
  const radius = span + (Math.max(15, length)-span)*t - 3.4*Math.sin(t*Math.PI);
  arm[0] = previous[0] + (ex-previous[0])*q;
  arm[1] = previous[1] + (ey-previous[1])*q;
  arm[2] = arm[0] + radius*Math.cos(theta);
  arm[3] = arm[1] + radius*Math.sin(theta);
  balance(arm, sx, sy, arm[2], arm[3], 17);
  return arm;
}

function recovery(cam: CourtCamera, s: MatchState, p: PlayerState, a: Pose, joint: Joint, balance: Balance) {
  const old = history.get(cam);
  if (s.actor !== p.index && old?.index !== p.index) return;
  const clear = () => {
    history.delete(cam);
    layers.delete(a);
  };
  if (s.actor !== p.index || s.selected === p.index || s.ultimate || p.stun || p.down ||
      s.rimHit || s.blocked || s.hasRebound || (p.id !== 'mina_takahashi' && p.id !== 'dani_reyes')) {
    if (old?.index === p.index) clear();
    return;
  }

  const mode = cam.getCameraMode();
  const loose = p.actionId === EWebAction.Swipe && s.phase === PlayPhase.Loose &&
    s.message === 'PASS TIP' && p.team !== s.team && s.ballZ >= 1.35 && s.ballZ < 2.3;
  const same = old && old.index === p.index && old.id === p.id && mode === old.mode && s.live >= old.at;
  if (loose) {
    const gap = Math.hypot(p.x-s.ballX, p.y-s.ballY);
    if (gap > 1.16 || p.z > 0) return clear();
    if (!same || old.serial !== p.actionSerial || old.start || s.live-old.at > .08 || s.ballZ > old.height+.001) {
      clear();
      if (s.ballZ >= 1.70 && gap < .85 && p.actionAge <= .075) {
        history.set(cam, { index: p.index, id: p.id, mode, serial: p.actionSerial, at: s.live, height: s.ballZ });
      }
      return;
    }
    if (s.ballZ < old.height-.001) old.falling = true;
    old.height = s.ballZ;
    old.at = s.live;
    if (!old.falling || p.actionAge < .082) return;
  } else if (!same || !old.falling || p.actionId !== EWebAction.Block || s.phase !== PlayPhase.Carry ||
      s.owner !== p.index || s.message !== 'RECOVERY' || ((p.actionSerial-old.serial)&65535) !== 1 ||
      s.live-old.at > .085 || a.ballX == null || a.ballY == null) return clear();

  const held = layers.get(a);
  if (held && held.tip === old && held.time === s.live && held.serial === p.actionSerial &&
      held.age === p.actionAge && held.owner === s.owner && held.phase === s.phase &&
      held.bx === s.ballX && held.by === s.ballY && held.bz === s.ballZ) {
    const q = held.pose;
    q.x = a.x;
    q.y = a.y;
    q.scale = a.scale;
    if (!loose) bindGrip(cam, p, q, [q.ballX!, q.ballY!]);
    return { pose: q, contact: held.contact, wristMoved: false };
  }

  const ball = cam.project(s.ballX, s.ballY, s.ballZ);
  let x = (ball.x-a.x)/(a.dir*a.scale*(1+.6*a.squish)), y = (ball.y-a.y)/(a.scale*(1-a.squish));
  let next: Pose | undefined;
  if (loose) {
    if (Math.abs(x) <= 50) next = follow(a, x, y, ease((p.actionAge-.082)/.12), true, joint, balance);
  } else {
    const bx = a.ballX!, by = a.ballY!;
    if (!old.start) {
      if (p.actionAge > .075 || p.z <= 0) return clear();
      if (a.view === 'side' && x > 0 && p.actionAge > .017) x = Math.max(x, bx);
      if (a.view === 'back' && Math.abs(x) < 16) x = Math.sign(x || 1)*16;
      old.start = [x*a.dir, y];
      old.dir = a.dir;
    }
    old.at = s.live;
    const t = ease((p.actionAge-.0167)/.16);
    x = bx*t + old.start[0]*a.dir*(1-t);
    y = by*t + old.start[1]*(1-t);
    if (old.dir !== a.dir) old.cut ??= s.live;
    if (old.cut !== undefined) {
      const u = ease((s.live-old.cut+.0167)/.163);
      x = bx*(2*u-1);
      y = by-5*Math.sin(Math.PI*u);
      const w = 1-ease((s.live-old.cut-.13)/.04);
      if (w > 0) next = turn(a, x, y, u, w, joint, balance);
    } else {
      const w = 1-ease((p.actionAge-.13)/.067);
      if (w > 0) next = follow(a, x, y, w, false, joint, balance);
    }
  }
  if (loose && mode === 'sideline' && p.id === 'dani_reyes') {
    const arm = next?.front ?? a.front;
    old.free = a.view !== 'back' && arm[2] < -24 ? [...arm] : undefined;
    old.freeDir = a.dir;
  } else if (next && !loose && old.free && old.freeDir === a.dir && old.cut === undefined &&
             x > 0 && a.view === 'side' && p.actionAge < .16) {
    next.front = releaseFree(a, old.free, p.actionAge, joint, balance);
  }
  // The torso belongs to this held drawing. Only the overlay arms advance.
  if (!next && held?.tip !== old) return;
  const prior = held?.tip === old ? held : undefined;
  const pose = Object.assign(prior?.pose ?? {}, next ?? a, {
    sprite: prior?.pose.sprite, density: prior?.pose.density ?? 0, uniform: prior?.pose.uniform,
    postDepth: next ? next.postDepth : a.postDepth,
    ballX: next ? next.ballX : a.ballX, ballY: next ? next.ballY : a.ballY,
    outletArms: true, transfer: true,
  });
  if (!loose && next) bindGrip(cam, p, pose, [x, y]);
  const contact = prior?.contact ?? {};
  layers.set(a, { pose, contact, tip: old, time: s.live, serial: p.actionSerial, age: p.actionAge,
    phase: s.phase, owner: s.owner, bx: s.ballX, by: s.ballY, bz: s.ballZ });
  return { pose, contact, wristMoved: true };
}

interface Transfer {
  tip: Tip;
  at: number;
  serial: number;
  age: number;
  turned?: number;
}
const transfers = new WeakMap<CourtCamera, Transfer>();
const cancelled = new WeakSet<Tip>();
const drawings = new WeakMap<Pose, { turn: Transfer; pose: Pose; contact: ContactLayers; at: number }>();

// The 2K camera can cross Mina's shoulders while she lands. The same
// screen-side grip then belongs to the opposite anatomical hand. Keep
// the second palm on the inside of the ball until the shoulders turn.
export function swipeLayer(cam: CourtCamera, s: MatchState, p: PlayerState, a: Pose, joint: Joint, balance: Balance) {
  const native = recovery(cam,s,p,a,joint,balance);
  if (p.id !== 'mina_takahashi') return native;
  const tip = history.get(cam);
  let state = transfers.get(cam);
  if (tip?.cut !== undefined && tip.start && tip.mode === '2k' && tip.index === p.index &&
      tip !== state?.tip && !cancelled.has(tip)) {
    state = { tip, at:s.live, serial:p.actionSerial, age:p.actionAge };
    transfers.set(cam,state);
  }
  if (!state || state.tip.cut === undefined) return native;
  const b = native?.pose ?? a;
  const n = (p.actionSerial-state.tip.serial)&65535;
  const valid = (n === 1 && p.actionId === EWebAction.Block) || (n === 2 && p.actionId === EWebAction.Idle);
  const time = s.live-state.tip.cut;
  if (!valid || cam.getCameraMode() !== '2k' || s.owner !== p.index || s.phase !== PlayPhase.Carry ||
      s.actor !== p.index || s.message !== 'RECOVERY' || s.selected === p.index || p.stun || p.down ||
      s.ultimate || s.rimHit || s.hasRebound || s.blocked || p.index !== state.tip.index ||
      s.live < state.at || s.live-state.at > .085 || time > .5 || b.ballX == null || b.ballY == null ||
      b.dir === state.tip.dir || (state.serial === p.actionSerial && p.actionAge < state.age) ||
      (state.serial !== p.actionSerial && n !== 2)) {
    // An interrupted arm overlay must not resume on a still-live recovery.
    cancelled.add(state.tip);
    transfers.delete(cam);
    return native;
  }
  state.at = s.live;
  state.serial = p.actionSerial;
  state.age = p.actionAge;
  if (b.view !== 'back') state.turned ??= s.live;
  const weight = ease((time-.067)/.044)*(state.turned === undefined ? 1 : 1-ease((s.live-state.turned)/.115));
  const layer = drawings.get(a);
  const saved = layer?.turn === state ? layer : undefined;
  if (!weight && !saved) return native;

  const front: Arm = [...b.front];
  if (weight) {
    const [sx,sy] = joint(b,-8.6,-22);
    const u = ease((time-.081)/.057);
    const dx = b.ballX-7.5+2.7*u-sx, dy = b.ballY+3+u*(b.rear[3]+5.75-b.ballY-3)-sy;
    const span = Math.hypot(dx,dy) || 1, k = Math.min(1,32.9/span);
    const bend = Math.sqrt(Math.max(0,16.5**2-(span*k/2)**2));
    const goal = [sx+dx*k*.5-bend*dy/span,sy+dy*k*.5+bend*dx/span,sx+dx*k,sy+dy*k];
    for (const i of [0,1,2,3] as const) front[i] += (goal[i]-front[i])*weight;
    balance(front,sx,sy,front[2],front[3],17);
  }
  // Keep a held drawing split until the next exposure, even once the
  // guide hand has settled. The native ball socket stays authoritative.
  const prior = saved?.pose ?? native?.pose;
  const pose: Pose = { ...b, front, outletArms:true, transfer:true,
    sprite:prior?.sprite, uniform:prior?.uniform, density:prior?.density ?? 0 };
  const contact = saved?.contact ?? native?.contact ?? {};
  drawings.set(a,{ turn:state, pose, contact, at:s.live });
  return { pose, contact, wristMoved:saved?.at !== s.live };
}
