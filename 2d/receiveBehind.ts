import { ease } from './easing';
import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { Pose, ContactLayers } from '../cartoonRig';
import type { Arm, Leg, Joint, Balance } from './body';
import { bindGrip } from './ball';
import { clamp } from './ink';
import { footDirection } from './illustratedFootwear';

type Sole = (a: Pose, leg: Leg) => { x: number; lift: number };
interface Feed {
  receiver: string;
  stationary: boolean;
  skipped?: boolean;
  delayedFold?: boolean;
  pending?: {speed: number; serial: number; remaining: number};
  received?: number;
  exit?: { pose: Pose; original: Arm; guide: Arm };
  mode: ReturnType<CourtCamera['getCameraMode']>;
  at: number;
  age: number;
  serial: number;
  partner: number;
  team: number;
  plant?: { start: number; bend: number; dir: number; x: number; y: number; offset: number };
}
interface Layer {
  pose: Pose;
  contact: ContactLayers;
  time: number;
}
const feeds = new WeakMap<CourtCamera, Map<number, Feed>>();
const layers = new WeakMap<Pose, Layer>();
const planted = new WeakSet<Pose>();

export function receivePlant(a: Pose) {
  return planted.has(a);
}

// Keep the flat sneaker on its court mark while the rest of the held pose
// moves forward. Give the foot back to the running drawing at heel lift.
function plantSupport(cam: CourtCamera, p: PlayerState, a: Pose, feed: Feed, sole: Sole) {
  if (feed.mode !== 'sideline' || a.view !== 'side' || footDirection(a, 1) < .8 ||
      feed.age < .11 || feed.age > .33 || Math.abs(a.right[4]) > .02) {
    feed.plant = undefined;
    return;
  }
  const foot = sole(a, a.right);
  if (foot.lift > .8 || sole(a, a.left).lift < 5) {
    feed.plant = undefined;
    return;
  }
  const scale = 1+.6*a.squish;
  if (!feed.plant || feed.plant.dir !== a.dir) {
    feed.plant = { start: feed.at, bend: a.right[0]-a.right[2], dir: a.dir,
      x: p.x, y: p.y, offset: foot.x*a.dir*scale };
  }
  const mark = feed.plant;
  const dx = ((cam.project(mark.x, mark.y, 0).x-a.x)/a.scale+mark.offset)*a.dir/scale-foot.x;
  const [kx, ky, x, y, angle] = a.right;
  const shin = Math.hypot(kx-x, ky-y);
  if (Math.abs(dx) > 11 || shin < 17 || shin > 23 || mark.bend < 0 || mark.bend > .9*shin) {
    feed.plant = undefined;
    return;
  }
  const t = clamp((feed.at-mark.start)/.14);
  const bend = mark.bend+(Math.min(15.65, .9*shin)-mark.bend)*t*(2-t);
  const kneeX = x+dx+bend, kneeY = y-Math.sqrt(shin*shin-bend*bend);
  const hipX = 5.4*a.twist;
  if (kneeX < (hipX+x+dx)*.5 || Math.hypot(kneeX-hipX, kneeY-a.hip-1) > 23) {
    feed.plant = undefined;
    return;
  }
  a.right = [kneeX, kneeY, x+dx, y, angle];
  planted.add(a);
}

function separateCuff(arm: Arm, length: number) {
  const dx = arm[2]-arm[0];
  arm[3] = Math.min(arm[3], arm[1]-Math.sqrt(Math.max(0, length*length-dx*dx)));
}

// Tala's running catch from the trailing diagonal. Keep the free ball on the
// original flight and bring the hands down to her ribs before possession.
export function receiveBehind(cam: CourtCamera, s: MatchState, p: PlayerState, a: Pose, joint: Joint, balance: Balance, sole?: Sole) {
  const players = feeds.get(cam);
  const last = players?.get(p.index);
  if (!last && p.actionId !== EWebAction.CatchBall) return;
  const stop = () => {
    if (last?.exit?.pose === a && last.exit.guide === a.front) {
      a.front = last.exit.original;
      a.density = 0;
    }
    players?.delete(p.index);
  };
  const mode = cam.getCameraMode();
  const sideOn = mode === 'sideline' && a.view === 'side';

  if (last?.stationary && last.received !== undefined && last.mode === '2k' &&
      mode === last.mode && a.view === 'back' && a.illustrated && last.receiver === p.id &&
      last.team === p.team && p.actionId === EWebAction.Dribble && a.action === 'dribble' &&
      s.live >= last.at && s.live-last.at < .08 &&
      (s.live-last.received < .43 || (last.exit?.pose === a && last.exit.guide === a.front)) &&
      s.owner === p.index && s.phase === PlayPhase.Carry && !p.crossAge && !s.freeze &&
      !s.paused && !s.blocked && !s.ultimate && !p.stun && !p.down && !p.hold && !p.lay &&
      p.z <= .06 && [1, 2].includes((p.actionSerial-last.serial) & 65535)) {
    // Withdraw the empty hand behind the waist once per held drawing.
    last.at = s.live;
    if (last.exit?.pose !== a || last.exit.guide !== a.front) {
      const w = 1-ease((s.live-last.received-.31)/.11);
      const guide: Arm = [...a.front];
      guide[2] += (Math.min(-2, guide[2])-guide[2])*w;
      guide[3] += 4*w;
      last.exit = { pose: a, original: a.front, guide };
      a.front = guide;
    }
    return;
  }
  if (p.actionId !== EWebAction.CatchBall || !a.illustrated ||
      (!sideOn && !(mode === '2k' && a.view === 'back')) || p.z > .06 || p.down || p.air ||
      p.stun || p.hold || s.paused || s.freeze || s.ultimate || s.blocked || s.hasRebound ||
      s.rimHit || s.message !== 'CHEST' || p.actionPartner < 0 || s.actor !== p.actionPartner) return stop();

  const speed = Math.hypot(p.vx, p.vy);
  const source = s.players[p.actionPartner];
  // A receiver can accelerate out of a stationary catch before the ball
  // reaches the dribble pocket. Keep the entry stance through that transfer.
  // The carry branch below still checks feed continuity and ownership.
  const stopped = speed < 1.55 || (sideOn && s.phase === PlayPhase.Carry &&
    last?.stationary === true && !last.pending && last.serial === p.actionSerial);
  // The last free exposure may precede the planted drawing at low rates.
  // Record the trailing feed only. Do not touch free arms or the live ball.
  const remaining = (s.playDuration ?? 0) - (s.playElapsed ?? -1);
  const pending = sideOn && !stopped && speed < 2.6 && s.phase === PlayPhase.Pass &&
    remaining > 0 && remaining < .067 && source?.pose === 'OB_Pass_Chest' &&
    p.pose === 'Pass_Chest' && !p.crossAge && !s.oop;
  if ((!pending && !stopped && (speed < 2.6 || p.id !== 'tala_dizon')) ||
      !source || source.team !== p.team || source.index === p.index) return stop();
  const age = p.actionAge;
  const free = s.phase === PlayPhase.Pass && s.owner === p.actionPartner && source.actionId === EWebAction.PassChest;
  const same = last && last.mode === mode && s.live >= last.at && s.live-last.at <= .08 &&
    age >= last.age && last.serial === p.actionSerial && last.partner === p.actionPartner && last.team === p.team;
  let feed: Feed;
  if (free) {
    const u = source.x-p.x, v = source.y-p.y;
    // Along-track distance must be negative, with the feed crossing from the
    // exposed side. Exclude straight trail passes and the opposite hand.
    if (stopped || pending) {
      // Only the trailing diagonal. Amara's forward-facing offer remains
      // with amaraCatch, which runs after this helper in the rig.
      const distance = Math.hypot(u,v);
      const behind = -(u*p.faceX+v*p.faceY);
      const flank = v*p.faceX-u*p.faceY;
      if (pending && (!(distance > 2 && distance < 5) || p.vx*u+p.vy*v >= -distance)) return stop();
      if (source.actionPartner !== p.index || behind <= .33*distance || flank <= .55*distance) return stop();
    } else if (p.vx*u+p.vy*v >= 0 || (p.vx*v-p.vy*u)/speed > -1.7) return stop();
    const map = players ?? new Map<number, Feed>();
    if (!players) feeds.set(cam, map);
    feed = { stationary: stopped || pending, pending: pending ? {speed, serial: source.actionSerial, remaining} : undefined, receiver: p.id, mode, at: s.live, age,
      serial: p.actionSerial, partner: p.actionPartner, team: p.team,
      plant: same ? last.plant : undefined };
    map.set(p.index, feed);
    if (pending) return;
  } else {
    if (!same || last.receiver !== p.id || stopped !== last.stationary ||
        s.phase !== PlayPhase.Carry || s.owner !== p.index || a.ballX == null ||
        (stopped && a.ballY == null)) return stop();
    if (last.pending && (speed >= 1.55 || speed >= last.pending.speed || source.actionSerial !== last.pending.serial ||
        source.actionPartner !== p.index || source.actionId !== EWebAction.PassChest ||
        s.live-last.at+.001 < last.pending.remaining || age <= last.age ||
        s.live <= last.at || s.oop || p.crossAge)) return stop();
    feed = last;
    if (feed.pending) feed.skipped = true;
    feed.pending = undefined;
    if (feed.received === undefined && sideOn && stopped && !feed.skipped &&
        s.live-feed.at > .055 && age > .205 && age < .228) feed.delayedFold = true;
    feed.received ??= s.live;
    feed.at = s.live;
    feed.age = age;
  }

  const b: Pose = { ...a, front: [...a.front], rear: [...a.rear], transfer: true, outletArms: true };
  // A sparse arrival can land straight in the fold. Space the next
  // drawing between the held catch and the regular release pocket.
  const since = s.live - (feed.received ?? s.live);
  const stagger = feed.delayedFold && since > 0 && since < .13 ? Math.sin(Math.PI*since/.13) : 0;
  const pocket = age - .033*stagger;
  const fold = ease((pocket-.165)/.176), press = ease((age-.302)/.105);
  let x = (sideOn ? 0 : 3)*(1-fold)+(sideOn ? 28 : 21)*fold+(sideOn ? 2 : 9)*press;
  let y = (sideOn ? -53 : -49)*(1-fold)-39*fold+10*press;
  const back = feed.skipped ? clamp((age-.165)/.185) : stopped && !free ? ease((pocket-.212)/.145) : 0;
  if (back) {
    if (feed.skipped) { x = 0; y = -53; }
    x += (a.ballX!-x)*back;
    y += (a.ballY!-y)*back;
  }
  if (!free) {
    b.ballX = x;
    b.ballY = y;
    bindGrip(cam, p, b, [x, y]);
  }
  for (const side of [-1, 1]) {
    const arm = side < 0 ? b.front : b.rear;
    const [sx, sy] = joint(a, side*8.6, -22);
    let tx = (feed.skipped ? 0 : x)+side*8, ty = y+.5;
    if (free) {
      const ready = ease((age-.024)/.115);
      const start = sideOn ? (side < 0 ? 3 : 15) : (side < 0 ? -6 : 7);
      tx = start*(1-ready)+(5+side*6)*ready;
      if (stopped) tx += ready*(sideOn ? 3.3 : -4);
      ty = sideOn ? (-41-(side === 1 ? 2 : 0))*(1-ready)-46*ready : -47-(stopped ? 12 : side < 0 ? 11 : 5)*ready;
    } else if (feed.skipped) {
      ty = -52.5;
    } else if (side === 1) {
      const high = ease((pocket-.203)/.13);
      tx -= 13*high;
      ty -= 10*high;
    } else {
      const pull = ease((age-.26)/.147);
      tx += (7-tx)*pull;
      ty += (-39-ty)*pull;
    }
    const dx = tx-sx, dy = ty-sy, d = Math.hypot(dx, dy) || 1, k = Math.min(1, 33/d);
    arm[2] = sx+dx*k;
    arm[3] = sy+dy*k;
    const h = Math.sqrt(Math.max(0, 12*12-k*k*d*d/4));
    const theta = Math.atan2(side*dx, dy)-.56;
    arm[0] = sx+dx*k*.5+side*Math.cos(theta)*h;
    arm[1] = sy+dy*k*.5-Math.sin(theta)*h;
    // Unfold the guide arm from the previous running swing without letting
    // the hand double back over its sleeve as the elbow opens.
    const guide = sideOn && free && side > 0;
    if (guide) {
      const open = ease((age-.001)/.13), flare = Math.sin(Math.PI*open);
      arm[0] = 4+(arm[0]-4)*open;
      arm[1] = -46+(arm[1]+46)*open+7*flare;
      arm[3] -= 5*flare;
      separateCuff(arm, 8.5);
    }
    if (back) {
      const normal = side < 0 ? a.front : a.rear;
      for (const i of [0,1,2,3] as const) arm[i] += (normal[i]-arm[i])*back;
    }
    if (stopped && !free && !sideOn) {
      if (side < 0) {
        const retract = ease((age-.203)/.083);
        arm[2] += (Math.min(arm[2],-2)-arm[2])*retract;
        arm[3] += 4*retract;
        arm[0] -= 8*retract;
      } else {
        const lift = (1-stagger)*ease((age-.185)/.075)*(1-ease((age-.283)/.065));
        arm[1] -= 6*lift;
        arm[0] -= 3*lift;
      }
    }
    balance(arm, sx, sy, arm[2], arm[3], 17);
    if (guide) separateCuff(arm, 8);
  }

  // Reuse the held torso and head, only recompositing the arms between poses.
  let layer = layers.get(a);
  if (!layer) {
    layer = { pose: { ...b, density: 0, uniform: undefined, sprite: undefined }, contact: {}, time: -1 };
    layers.set(a, layer);
  }
  const q = layer.pose;
  const refresh = q.dir !== a.dir || q.view !== a.view;
  Object.assign(q, b, { density: refresh ? 0 : q.density, uniform: refresh ? undefined : q.uniform, sprite: q.sprite });
  planted.delete(q);
  if (sole && !stopped) plantSupport(cam, p, q, feed, sole);
  const wristMoved = refresh || layer.time !== s.live;
  layer.time = s.live;
  return { pose: q, contact: layer.contact, wristMoved };
}
