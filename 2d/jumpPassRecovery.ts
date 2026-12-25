import { ease } from './easing';
import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { Pose, ContactLayers } from '../cartoonRig';
import type { Arm, Point, Joint, Balance } from './body';
import { bindGrip } from './ball';
import { clamp } from './ink';

interface Layer {
  pose: Pose;
  contact: ContactLayers;
  time: number;
}
interface ReturnPath {
  mode: ReturnType<CourtCamera['getCameraMode']>;
  index: number;
  id: string;
  team: number;
  last: number;
  x: number;
  y: number;
  serial: number;
  since?: number;
  palmOffset?: Point;
  retry?: { source: Pose; layer: Layer; action: number; serial: number; age: number };
}

const paths = new WeakMap<CourtCamera, ReturnPath>();
const arms = new WeakMap<Pose, Layer>();

function overlay(source: Pose, next: Pose, time: number) {
  let layer = arms.get(source);
  if (!layer) {
    layer = { pose: { ...next, density: 0, sprite: undefined, uniform: undefined }, contact: {}, time: -1 };
    arms.set(source, layer);
  }
  // The front drawing can change facing inside the same 15 Hz exposure.
  // Repaint the number then, otherwise only the arms need to be recomposed.
  const q = layer.pose;
  const refresh = q.dir !== source.dir || q.view !== source.view;
  Object.assign(q, next, {
    sprite: q.sprite, density: refresh ? 0 : q.density, uniform: refresh ? undefined : q.uniform,
    outletArms: true, transfer: true,
  });
  const wristMoved = refresh || layer.time !== time;
  layer.time = time;
  return { layer, wristMoved };
}

function recoveryElbow(l: Arm, sx: number, sy: number, side: number, balance: Balance) {
  const dx = l[2]-sx, dy = l[3]-sy, d = Math.hypot(dx, dy) || 1;
  const h = Math.sqrt(Math.max(0, 15*15-d*d*.25));
  l[0] = sx+dx*.5+side*dy/d*h;
  l[1] = sy+dy*.5-side*dx/d*h;
  const low = sy+6;
  // Lower the elbow only as far as the illustrated cuff can follow.
  if (l[1] < low) {
    const span = Math.hypot(l[2]-l[0], l[3]-low);
    l[1] = span >= 9 ? low : Math.min(low, l[3]-Math.sqrt(Math.max(0, 81-(l[2]-l[0])**2)));
  }
  balance(l, sx, sy, l[2], l[3], 17);
}

export function jumpPassRecovery(cam: CourtCamera, s: MatchState, p: PlayerState, a: Pose, joint: Joint, balance: Balance) {
  const old = paths.get(cam);
  if (old && s.owner !== old.index) paths.delete(cam);
  if (p.index !== s.owner) return;
  const stop = () => { paths.delete(cam); };
  if (!a.illustrated || s.paused || s.freeze || p.down || p.stun || s.blocked ||
      s.ultimate || s.hasRebound || s.rimHit) return stop();
  const mode = cam.getCameraMode();
  if (s.phase === PlayPhase.Loose && s.message === 'PASS TIP' && s.actor !== p.index &&
      p.actionId === EWebAction.JumpPass && p.actionAge > .34 && p.z < .32 &&
      s.ballZ > .60 && s.ballZ < 1.45 && Math.hypot(s.ballX-p.x, s.ballY-p.y) < 1.32) {
    const z = cam.project(s.ballX, s.ballY, s.ballZ);
    const x = (z.x-a.x)/(a.scale*(1+.6*a.squish)), y = (z.y-a.y)/(a.scale*(1-a.squish));
    paths.set(cam, { mode, index: p.index, id: p.id, team: p.team, last: s.live, x, y, serial: p.actionSerial });
    const t = clamp((.27-p.z)/.28);
    if (t < .05) return;
    // Lower the passer's arms for landing. The loose ball stays in flight.
    const b: Pose = { ...a, front: [...a.front], rear: [...a.rear] };
    for (const side of [-1, 1]) {
      const l = side < 0 ? b.front : b.rear, [sx, sy] = joint(a, side*8.6, -22);
      const goal = [sx+side*16, sy+7, sx+side*19, sy+21];
      const gap = Math.hypot(x*a.dir-l[2], y-l[3]);
      const delta = Math.hypot(goal[2]-l[2], goal[3]-l[3]);
      const w = Math.min(t*.87, Math.max(0, gap-16.5)/Math.max(.001, delta));
      for (const j of [0, 1, 2, 3] as const) l[j] += (goal[j]-l[j])*w;
      balance(l, sx, sy, l[2], l[3], 17);
    }
    const { layer, wristMoved } = overlay(a, b, s.live);
    return { pose: layer.pose, contact: layer.contact, wristMoved };
  }

  if (!old || old.mode !== mode || old.id !== p.id || old.index !== p.index || old.team !== p.team ||
      s.live < old.last || s.live-old.last > .078 || s.phase !== PlayPhase.Carry || s.actor !== p.index ||
      s.message !== 'RECOVERY' || p.z > .01 || a.ballX == null || a.ballY == null ||
      (p.actionId !== EWebAction.Idle && p.actionId !== EWebAction.Walk)) return stop();
  // A skipped walk sample may go directly from JumpPass to Idle.
  const change = (p.actionSerial-old.serial)&65535;
  if (change < 1 || change > 2) return stop();
  old.last = s.live;
  const retry = old.retry;
  if (retry && retry.source === a && retry.layer.time === s.live && retry.layer.pose.dir === a.dir &&
      retry.layer.pose.view === a.view && retry.action === p.actionId &&
      retry.age === p.actionAge && retry.serial === p.actionSerial) {
    const { pose, contact } = retry.layer;
    pose.x = a.x;
    pose.y = a.y;
    pose.scale = a.scale;
    bindGrip(cam, p, pose, [pose.ballX!, pose.ballY!]);
    return { pose, contact, wristMoved: false };
  }
  old.since ??= s.live;
  const dt = p.actionAge + (p.actionId === EWebAction.Idle ? 1/60 : 0);
  if (dt > .185 || s.live-old.since > .19) return stop();

  // Receive on the incoming screen side. Pass through a two-hand pocket
  // before returning to the native grip, even if the body has turned.
  const reach = ease((dt+.02)/.10), leave = ease((dt-.08)/.10);
  let x = clamp(old.x, -39, 39)*(1-reach)*a.dir + a.ballX*leave;
  let y = clamp(old.y, -54, -30)*(1-reach) - 44*(reach-leave) + a.ballY*leave;
  const [cx, cy] = joint(a, x > 0 ? 8.6 : -8.6, -22);
  const dist = Math.hypot(x-cx, y-cy);
  if (dist > 40) {
    x = cx+(x-cx)*40/dist;
    y = cy+(y-cy)*40/dist;
  }
  const b: Pose = { ...a, ballX: x, ballY: y, front: [...a.front], rear: [...a.rear] };
  for (const side of [-1, 1]) {
    const l = side < 0 ? b.front : b.rear, [sx, sy] = joint(a, 8.6*side, -22);
    const match = x*side;
    const w = (match >= 0 ? 1 : 1-ease((-match-1)/16))*(1-ease((dt-.125)/.058));
    const dx = x+side*(7-12*ease((match-16)/12))-sx, dy = y-6-sy;
    const k = Math.min(1, 33/(Math.hypot(dx, dy) || 1));
    l[2] += (sx+dx*k-l[2])*w;
    l[3] += (sy+dy*k-l[3])*w;
    if (mode === '2k' && dt > .08 && match < -5 && Math.hypot(l[2]-x, l[3]-y) > 11) {
      const toward = a.view === 'front' ? .73 : .47*(1-ease((dt-.133)/.05));
      l[2] += (x-side*3-l[2])*toward;
      l[3] += (y-3-l[3])*toward;
    }
    recoveryElbow(l, sx, sy, side, balance);
  }
  // A skipped walk can make the first visible receipt land halfway through
  // the transfer. Seat it outside the incoming palm for this drawing only,
  // easing back into the pocket if the frame rate recovers mid-transfer.
  if (mode === '2k' && a.view === 'front' && s.live === old.since && dt > .04 &&
      Math.abs(old.x-x*a.dir) > 37) {
    const side = old.x*a.dir < 0 ? -1 : 1;
    const hand = side < 0 ? b.front : b.rear;
    const dx = (hand[2]+side*5-x)*a.dir, dy = hand[3]+8.3-y;
    if (dx*old.x > 0 && Math.hypot(dx, dy) < 14) old.palmOffset = [dx, dy];
  }
  if (old.palmOffset) {
    const t = 1-ease((s.live-old.since)/.064);
    const dx = old.palmOffset[0]*a.dir*t, dy = old.palmOffset[1]*t;
    if ([b.front, b.rear].some(l => Math.hypot(l[2]-x-dx, l[3]-y-dy) < 10.1)) {
      x += dx;
      y += dy;
      b.ballX = x;
      b.ballY = y;
    }
  }
  bindGrip(cam, p, b, [x, y]);
  const { layer, wristMoved } = overlay(a, b, s.live);
  old.retry = { source: a, layer, action: p.actionId, serial: p.actionSerial, age: p.actionAge };
  return { pose: layer.pose, contact: layer.contact, wristMoved };
}
