import { EWebAction, PlayPhase, WebActionFlags, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { Motion, Pose, ContactLayers } from '../cartoonRig';
import { bindGrip, facing } from './ball';
import { clamp } from './ink';
import { liftPocket } from './moves/preThrow';
import { seatCup, watchCupPass } from './cupPass';

type Hook = Parameters<typeof liftPocket>;
type Exit = {
  slot: number; id: string; peer: number; serial: number; dir: Pose['dir'];
  at: number; age: number; action: EWebAction; last: number; cross?: boolean;
  start?: number; painted?: Motion;
};
const exits = new WeakMap<CourtCamera, Exit>();
const layers = new WeakMap<Pose, { pose: Pose; contact: ContactLayers }>();

// Keep one anatomical hand through a stationary face-on mirror after a steal.
// A second preparation of the same drawing must not feed the edited ball back
// into the native pose, even if the renderer cloned this player record.
export function watchStripExit(cam: CourtCamera, p: PlayerState, s: MatchState) {
  if (p.index === s.owner || !s.players[s.owner]) watchCupPass(cam, s);
  const k = exits.get(cam);
  if (k && (k.slot !== s.owner || k.id !== s.players[s.owner]?.id)) exits.delete(cam);
  if (p.index !== s.owner) return;
  exits.delete(cam);
  if (cam.getCameraMode() !== '2k' || s.phase !== PlayPhase.Carry || s.blocked || s.oop || s.ultimate ||
      s.freeze || s.paused || p.air || p.down || p.stun || p.lay || p.crossAge || p.z > .045 ||
      Math.hypot(p.vx, p.vy) > .3) return;
  const same = k && p.index === k.slot && p.id === k.id && s.live >= k.at && s.live - k.at < .085;
  if (p.actionId === EWebAction.UltimateExec && p.ultName === 'Hijack' &&
      s.players[p.actionPartner] && s.players[p.actionPartner].team !== p.team &&
      (p.actionFlags & WebActionFlags.ContactActive) && (p.actionFlags & WebActionFlags.Ultimate)) {
    if (!same || k.serial !== p.actionSerial) {
      if (p.actionAge < .07) exits.set(cam, { slot:p.index, id:p.id, peer:p.actionPartner, serial:p.actionSerial,
        dir:facing(cam,p).dir, at:s.live, age:p.actionAge, action:p.actionId, last:p.actionSerial });
      return;
    }
    if (k.peer !== p.actionPartner || k.start !== undefined || p.actionAge < k.age) return;
  } else if (same && k.cross && p.actionId === EWebAction.Dribble && p.actionPartner < 0 &&
             ((p.actionSerial - k.serial) & 0xffff) <= 2 && ((p.actionSerial - k.last) & 0xffff) <= 2) {
    k.start ??= s.live;
    if (s.live - k.start >= .21) return;
  } else return;
  if (k.at === s.live && (p.actionAge !== k.age || k.last !== p.actionSerial || p.actionId !== k.action)) return;
  exits.set(cam,k);
  if (k.at === s.live && k.painted?.pose) {
    bindGrip(cam,p,k.painted.pose,k.painted.pose.grip);
    return k.painted;
  }
  k.painted = undefined;
  k.at = s.live;
  k.age = p.actionAge;
  k.action = p.actionId;
  k.last = p.actionSerial;
}

export function stripExit(cam: CourtCamera, p: PlayerState, s: MatchState, m: Motion,
    isDelivery: Hook[4], joint: Hook[5], balance: Hook[6]) {
  const a = m.pose, k = exits.get(cam);
  if (!k || k.slot !== p.index || k.at !== s.live || !a?.illustrated || a.action !== 'dribble' ||
      (p.actionId === EWebAction.UltimateExec && p.actionAge < .13)) return;
  if (!k.cross && (k.dir === a.dir || a.view !== 'front')) return;
  k.cross = true;
  let layer = layers.get(a);
  if (!layer) {
    layer = { pose:{ ...a, density:0, sprite:undefined, outletArms:true, transfer:true }, contact:{} };
    layers.set(a,layer);
  }
  const b = layer.pose;
  b.dir = a.view === 'back' ? a.dir : k.dir;
  b.postDepth = a.view === 'back' ? 'behind' : undefined;
  b.x = a.x; b.y = a.y; b.scale = a.scale;
  const elapsed = k.start === undefined ? p.actionAge : .8 + s.live - k.start;
  const u = clamp((elapsed - .62) / .245), q = u*u*(3 - 2*u);
  b.ballX = (31 - 30*q) * k.dir * b.dir;
  b.ballY = -41 - 4*q;
  b.grip = [b.ballX,b.ballY];
  b.front = [...a.front]; b.rear = [...a.rear];
  // The open guide arcs around the outside of the ball as the carrying
  // palm moves to the middle. Keep the existing hand art and elbow poles.
  const angle = -2.67 - 3.12*q, span = 9 + 3*q;
  b.front[0] = -16 - 4*q;
  b.front[1] = -68 + 15*q;
  b.front[2] = b.front[0] + Math.cos(angle)*span;
  b.front[3] = b.front[1] + Math.sin(angle)*span;
  b.rear[0] = 14*(1-q) + 19*q + 4*Math.sin(q*Math.PI);
  b.rear[1] = -51*(1-q) - 52*q - 7*Math.sin(q*Math.PI);
  b.rear[2] = 26*(1-q) + 8*q;
  b.rear[3] = -49*(1-q) - 46*q;
  for (const h of [-1,1]) {
    const arm = h === 1 ? b.rear : b.front;
    const [sx,sy] = joint(a,h*8.6,-22);
    balance(arm,sx,sy,arm[2],arm[3],17);
  }
  bindGrip(cam,p,b,b.grip);
  liftPocket(cam,p,s,b,isDelivery,joint,balance);
  if (k.cross && k.start !== undefined && b.postDepth === 'behind') seatCup(cam, p, s);
  k.painted = { ...m, ...layer, wristMoved:true };
  return k.painted;
}
