import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { Pose } from '../cartoonRig';
import type { CourtCamera, ProjectedPoint } from '../court';
import type { Leg, Joint, Balance } from './body';
import { turnFeet } from './posterTurn';
import { bindGrip } from './ball';
import { clamp } from './ink';
type Catch = {
  serial: number;
  time: number;
  mode: string;
  passer: number;
  sender: string;
  receiver: number;
  flight: number;
  y: number;
  scale: number;
  caught: boolean;
};
const catches = new WeakMap<CourtCamera, Catch>();

type Step = {
  receiver: number; time: number; start: number; mode: string; dir: number;
  x: number; y: number; foot: number; contact: boolean; lift: number;
};
const steps = new WeakMap<CourtCamera, Step>();
function continuing(p: PlayerState, s: MatchState, a: Pose) {
  return s.phase === PlayPhase.Carry && s.owner === p.index && p.team === s.team &&
    !p.down && !p.stun && !p.air && !p.z && !p.hold && !p.lay && !s.ultimate && !s.oop &&
    !s.blocked && !s.freeze && !s.paused && a.view === 'back' && a.illustrated &&
    Math.hypot(p.vx, p.vy) > 3;
}

// Carry the last loaded shoe into the rear dribble's staggered floor.
// Only adjust fresh leg drawings. Preserve an airborne arrival and never
// add swing height when the opposite shoe is already off the court.
export function plantMina(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose,
  sole: (a: Pose, leg: Leg) => {x: number; floor: number; lift: number; width: number}) {
  if (p.id !== 'mina_takahashi') return;
  const h = steps.get(cam);
  steps.delete(cam);
  if (!continuing(p, s, a)) return;
  const leg = a.right, r = sole(a, leg), mode = cam.getCameraMode();
  if (p.actionId === EWebAction.CatchBall) {
    const receipt = catches.get(cam);
    if (receipt?.caught && p.actionAge > .28 && receipt.receiver === p.index &&
      receipt.passer === p.actionPartner && receipt.serial === p.actionSerial &&
      receipt.mode === mode && s.live >= receipt.time && s.live - receipt.time <= .08) {
      steps.set(cam, {receiver: p.index, time: s.live, start: s.live, mode, x: p.x, y: p.y,
        foot: r.x, dir: a.dir, contact: r.lift < 1 && r.x > 3, lift: r.lift});
    }
    return;
  }
  if (!h || p.actionId !== EWebAction.Dribble || h.receiver !== p.index || s.live < h.time ||
    s.live - h.time > .08 || s.live - h.start > .55 || a.dir !== h.dir || mode !== h.mode) return;
  h.time = s.live;
  steps.set(cam, h);
  const supporting = sole(a, a.left).lift <= .25;
  if (!h.contact && !supporting) return;
  const t = (s.live - h.start) * 60, k = clamp((t - 8) / 8);
  const root = cam.project(p.x, p.y), hold = cam.project(h.x, h.y);
  const x = r.x + (h.contact ? clamp(h.foot + (hold.x - root.x) * a.dir / a.scale - r.x, -6.4, 6.4) * (1 - k) : 0);
  if (h.contact && leg[0] > x + 7 && r.lift < .25 && t < 10) {
    leg[0] -= 1.7;
    leg[1] += 1.6;
  }
  const maxFloor = leg[1] + 5 + Math.sqrt(Math.max(0, 22.55 ** 2 - (x - leg[0]) ** 2));
  const floor = h.contact ? r.floor * k + Math.min(3, Math.max(0, (hold.y - root.y) / a.scale),
    Math.max(0, maxFloor)) * (1 - k) : r.floor * clamp((t - 3) / 9);
  if (!h.contact && t <= 8.05 && r.width < 4) leg[0] -= clamp(leg[0] - x - 17, 0, 3.8);
  const swing = clamp((-leg[3] - 5) / 8) * clamp((32 - t) / 4);
  const lift = supporting ? Math.max(r.lift, swing * 4.8, h.lift * clamp(1 - t / 12)) : r.lift;
  turnFeet.set(leg, {...r, x, floor, lift});
}
// Observe the actual painted trajectory for high, sparse arrivals without changing the pass.
export function minaReceiver(cam: CourtCamera, s: MatchState, point?: ProjectedPoint) {
  const h = catches.get(cam);
  if (!h || h.caught || h.time !== s.live || h.mode !== cam.getCameraMode() ||
    s.phase !== PlayPhase.Pass || s.owner !== h.passer || s.blocked || s.ultimate || s.oop ||
    s.freeze || s.paused || s.message === 'PASS TIP')
    return;
  const p = s.players[h.receiver], q = s.players[h.passer];
  if (p?.id !== 'mina_takahashi' || p.stun || p.down || p.actionId !== EWebAction.CatchBall ||
    p.actionAge <= .04 || p.actionSerial !== h.serial || p.actionPartner !== h.passer ||
    q?.id !== h.sender || q.actionPartner !== h.receiver || q.pose !== 'OB_Pass_Chest' || q.team !== p.team)
    return;
  if (point)
    h.flight = (h.y - point.y) / h.scale;
  return p;
}
export function offerMina(cam: CourtCamera, s: MatchState, p: PlayerState, a: Pose, joint: Joint, balanceJoint: Balance) {
  if (p.id !== 'mina_takahashi')
    return;
  const step = steps.get(cam);
  if (step && (step.mode !== cam.getCameraMode() || step.receiver !== p.index || s.live < step.time ||
    !continuing(p, s, a) || (p.actionId !== EWebAction.Dribble && p.actionId !== EWebAction.CatchBall)))
    steps.delete(cam);
  const h = catches.get(cam), q = s.players[p.actionPartner], mode = cam.getCameraMode();
  catches.delete(cam);
  if (!q || q.team !== p.team || p.team !== s.team || p.actionId !== EWebAction.CatchBall || p.stun || p.air || p.down || p.z || p.hold || p.lay || s.ultimate || s.blocked || s.oop || s.paused || s.freeze || s.message === 'PASS TIP' || a.view !== 'back' || !a.illustrated)
    return;
  if (s.phase === PlayPhase.Pass && s.owner === p.actionPartner && q.pose === 'OB_Pass_Chest' && q.actionPartner === p.index) {
    const same = h && !h.caught && h.time === s.live && h.mode === mode && h.receiver === p.index &&
      h.serial === p.actionSerial && h.passer === q.index && h.sender === q.id;
    catches.set(cam, same ? h : {
      serial: p.actionSerial, mode, time: s.live, receiver: p.index, passer: q.index, sender: q.id,
      y: a.y, scale: a.scale, flight: (a.y - cam.project(s.ballX, s.ballY, s.ballZ).y) / a.scale, caught: false
    });
    if (a.density)
      return;
    const k = clamp((p.actionAge + .012) / .13);
    for (const sign of [-1, 1]) {
      const arm = sign === 1 ? a.rear : a.front;
      const [x, y] = joint(a, 8.6 * sign, -22);
      arm[2] += k * (sign * 9 + 2 - arm[2]);
      arm[3] += k * (-52 - arm[3]);
      arm[0] += k * ((x + arm[2]) * .5 + 12 * sign - arm[0]);
      arm[1] += k * ((y + arm[3]) * .5 + (sign === 1 ? 11 : 5) - arm[1]);
      if (sign === 1) {
        arm[0] += k * ((x + arm[2]) * .5 + 1 - arm[0]);
        arm[1] += k * ((y + arm[3]) * .5 + 12 - arm[1]);
      }
      balanceJoint(arm, x, y, arm[2], arm[3], 17.5);
      if (sign === 1 && Math.hypot(arm[0] - arm[2], arm[1] - arm[3]) < 7) {
        const dx = arm[2] - x, dy = arm[3] - y;
        const pull = 8 / Math.max(1, Math.hypot(dx, dy));
        arm[0] = x + dx * .5 - dy * pull;
        arm[1] = y + dy * .5 + dx * pull;
        balanceJoint(arm, x, y, arm[2], arm[3], 17.5);
      }
    }
    return;
  }
  if (!h || q.id !== h.sender || p.index !== h.receiver || s.phase !== PlayPhase.Carry || p.index !== s.owner || p.actionSerial !== h.serial || h.mode !== mode || p.actionPartner !== h.passer || s.live < h.time || s.live - h.time > .08)
    return;
  h.caught = true;
  h.time = s.live;
  catches.set(cam, h);
}
export function takeMina(cam: CourtCamera, s: MatchState, p: PlayerState, a: Pose, joint: Joint, balanceJoint: Balance) {
  const h = catches.get(cam);
  if (!h?.caught || p.index !== h.receiver || p.id !== 'mina_takahashi' || h.time !== s.live || s.phase !== PlayPhase.Carry || p.index !== s.owner || a.ballX === undefined || a.ballY === undefined)
    return;
  const u = clamp((p.actionAge - .165) / .234);
  const high = clamp((h.flight - 74) / 10) * (1 - clamp(u / .5));
  const x = 3 + 28 * u - 6 * high, y = -54 + 28 * u * u - 10 * high;
  a.ballX = x;
  a.ballY = y;
  bindGrip(cam, p, a, [x, y]);
  for (const side of [-1, 1]) {
    const arm = side === 1 ? a.rear : a.front;
    const [sx, sy] = joint(a, 8.6 * side, -22);
    const k = clamp((u - .2) / .66);
    const wx = x + side * 9, wy = y + 2;
    arm[2] = wx + ((side === 1 ? x - 5 : arm[2]) - wx) * k;
    arm[3] = wy + ((side === 1 ? y - 9 : arm[3]) - wy) * k;
    if (side === 1) {
      arm[0] = (sx + arm[2]) * .5 + 1;
      arm[1] = (sy + arm[3]) * .5 + 12;
    } else {
      arm[0] += (1 - k) * ((sx + wx) * .5 - 11 - arm[0]);
      arm[1] += (1 - k) * ((sy + wy) * .5 + 4 - arm[1]);
    }
    balanceJoint(arm, sx, sy, arm[2], arm[3], 17.5);
  }
}
