import { EWebAction as Act, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { Pose } from '../cartoonRig';
import type { Arm, Leg } from './body';
import { ballPoint, bindGrip } from './ball';
import { footDirection } from './illustratedFootwear';
import { ease } from './dunks/playback';

interface Reach {
  cam: CourtCamera;
  mode: string;
  owner: number;
  team: number;
  serial: number;
  dir: number;
  time: number;
  start?: number;
  began?: number;
  x: number;
  y: number;
  front: Arm;
  rear: Arm;
  base?: Pose;
  layer?: Pose;
  socket?: [number, number];
}
const histories = new WeakMap<object, Reach>();

function track(t: number, keys: readonly [number, number][]) {
  let v = keys[0][1];
  for (let i = 1; i < keys.length; ++i) {
    const [before, a] = keys[i-1], [now, b] = keys[i];
    v += (b-a)*Math.min(1, Math.max(0, (t-before)/(now-before)));
  }
  return v;
}

function swing(t: number, at: number, duration: number, height: number) {
  const u = (t-at)/duration;
  return u <= 0 || u >= 1 ? 0 : height*Math.sin(Math.PI*u);
}

// The rear shoe opens first. The other leg passes underneath before the stop.
// Preserve the tracked yaw and solve the knee toward the toe in local space.
function retreatStep(a: Pose, t: number) {
  function leg(side: -1 | 1, x: number, lift: number): Leg {
    const hx = side*5.4*a.twist, hy = a.hip+1, y = -5-lift;
    const dx = x-hx, dy = y-hy, span = Math.hypot(dx,dy);
    const bend = Math.max(3,Math.sqrt(Math.max(0,21.8**2-span**2*.25)))/span;
    return [hx+dx*.5+bend*dy, hy+dy*.5-bend*dx, x,y,0];
  }
  a.left = leg(-1,track(t,[[0,-17],[.08,-20],[.15,-23],[.23,-7.1],[.27,-7.1],[.37,-16],[.46,-16.3]]),
    swing(t,.025,.12,3.4)+swing(t,.227,.148,6));
  a.right = leg(1,track(t,[[0,17],[.07,17],[.125,22],[.205,13],[.28,6],[.36,15],[.46,16.3]]),
    swing(t,.117,.165,6.2));
}

// Limit only a fast outward sweep of the free arm during the turn.
// Moving both endpoints together preserves forearm length and pole.
function softenSweep(front: Arm, previousX: number | undefined) {
  if (previousX === undefined) return;
  const correction = Math.min(6, Math.max(0,previousX-front[2]-11));
  front[0] += correction;
  front[2] += correction;
}

// Isolate the projection from the underlying gait and its next blend.
// Keep the same drawing and sprite while only the live dribble arm moves.
export function threatRetreat(key: object, cam: CourtCamera, s: MatchState, p: PlayerState,
  a: Pose, balance: (pose: Pose, player: PlayerState, armsOnly: boolean) => void): Pose | undefined {
  const h = histories.get(key), mode = cam.getCameraMode(), now = s.live, id = p.actionId;
  if (p.index !== s.owner || s.team !== p.team || s.phase !== PlayPhase.Carry ||
      s.ultimate || s.oop || s.blocked || p.stun || p.down || p.air || p.z > .04 || p.crossAge) {
    histories.delete(key);
    return;
  }
  if (id === Act.TT_Hold || id === Act.TT_Pump || id === Act.TT_Jab_L || id === Act.TT_Jab_R) {
    const b = ballPoint(cam,s);
    histories.set(key,{cam,mode,owner:s.owner,team:s.team,serial:p.actionSerial,time:now,dir:a.dir,
      x:(b.x-a.x)*a.dir/a.scale,y:(b.y-a.y)/a.scale,front:[...a.front],rear:[...a.rear]});
    return;
  }
  if (!h) return;
  if (id !== Act.TT_Retreat || h.cam !== cam || h.mode !== mode || h.owner !== s.owner ||
      h.team !== s.team || h.dir !== a.dir || now < h.time || now-h.time > .085 ||
      a.action !== 'dribble' || a.ballX === undefined || a.transfer ||
      ((h.serial+1)&65535) !== p.actionSerial || Math.abs(p.actionSpan-.46) > .002 ||
      (h.start === undefined ? p.actionAge > .067 || now === h.time :
        h.began === undefined || Math.abs(now-h.began-p.actionAge) > .002)) {
    histories.delete(key);
    return;
  }
  if (h.layer && h.time === now && h.base === a) {
    if (h.socket) bindGrip(cam,p,h.layer,h.socket);
    return h.layer;
  }
  h.began ??= now-p.actionAge;
  h.start ??= now;
  h.time = now;
  const fresh = h.base !== a;
  const w = p.actionAge > .175 ? 1 : ease((now-h.start)/.145);
  const previousX = fresh && mode === '2k' && a.view === 'side' && now-h.start <= .205
    ? h.layer?.front[2] : undefined;
  if (fresh || !h.layer) {
    h.base = a;
    const step = mode === 'sideline' && a.illustrated && a.view === 'side' && footDirection(a,-1) > .3;
    // The torso can turn through the free arm just as the catch-up ends.
    const easeOut = previousX !== undefined && previousX-a.front[2] > 11;
    if (!step && w >= 1 && !easeOut) {
      h.layer = undefined;
      return;
    }
    h.layer = { ...a, front:[...a.front], rear:[...a.rear] };
    if (step) retreatStep(h.layer,p.actionAge);
  }
  const out = h.layer;
  out.x = a.x;
  out.y = a.y;
  out.scale = a.scale;
  out.rear = [...a.rear];
  out.ballX = a.ballX;
  out.ballY = a.ballY;
  h.socket = undefined;
  if (w >= 1) {
    softenSweep(out.front,previousX);
    return out;
  }
  const b = ballPoint(cam,s), rawX = (b.x-a.x)*a.dir/a.scale, rawY = (b.y-a.y)/a.scale;
  const x = h.x+w*(rawX-h.x), y = h.y+w*(rawY-h.y)-2*w*(1-w);
  for (const arm of ['front','rear'] as const) {
    if (arm === 'front' && !fresh) continue;
    for (const i of [0,1,2,3] as const) out[arm][i] = h[arm][i]+w*(a[arm][i]-h[arm][i]);
  }
  const from = Math.atan2(h.rear[3]-h.y,h.rear[2]-h.x);
  const delta = Math.atan2(a.rear[3]-rawY,a.rear[2]-rawX)-from;
  // A far hand shown straight through the ball leaves a detached row of fingers.
  // Let the palm travel behind the sphere and emerge over its crown.
  const sideGrip = a.view === 'side' && Math.cos(from) > .7;
  const sweep = sideGrip ? .56+.44*Math.sqrt(w) : w;
  const angle = from+sweep*Math.atan2(Math.sin(delta),Math.cos(delta));
  const radius = (11*b.scale/a.scale-(1-w)*.22)*(sideGrip ? 1-.64*(1-Math.sqrt(w))**2 : 1);
  out.rear[2] = x+radius*Math.cos(angle);
  out.rear[3] = y+radius*Math.sin(angle);
  if (sideGrip) {
    const reach = 1-w;
    out.rear[0] -= 4*reach;
    out.rear[1] -= 6*reach;
    if (fresh) {
      out.front[0] -= 2*reach;
      out.front[2] -= 4*reach;
      out.front[3] += 6*reach;
    }
  }
  // The front-facing wrist passes through the straight elbow interpolation.
  // Lift the elbow around the crown without moving the dribble socket.
  if (mode === 'sideline' && a.view === 'front' && Math.cos(from) > .7) {
    const arc = Math.sin(Math.PI*(now-h.start)/.145);
    out.rear[0] += 2*arc;
    out.rear[1] -= 8.7*arc;
  }
  softenSweep(out.front,previousX);
  balance(out,p,true);
  h.socket = [x/(1+.6*a.squish),y/(1-a.squish)];
  bindGrip(cam,p,out,h.socket);
  return out;
}
