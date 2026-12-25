import { EWebAction as Act, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { Pose } from '../cartoonRig';
import type { Leg } from './body';
import type { EuroPlant } from './euroPlant';
import { clamp } from './ink';
import type { JointPose } from './poseBlend';

interface Return {
  index: number; serial: number; owner: number; phase: PlayPhase; time: number;
  aligned?: boolean; release?: boolean; support?: EuroPlant;
  walk?: {serial:number; speed:number}; brake?:number;
}
const returns = new WeakMap<CourtCamera, Return>();
const loaded = new WeakSet<JointPose>();

// The inbounder turns to follow a teammate's redirect. Only that pass may
// change hands while the rear shoe is carrying weight.
export function trackInboundReturn(cam: CourtCamera, p: PlayerState, s: MatchState) {
  const last = returns.get(cam);
  returns.delete(cam);
  if (p.down || p.air || p.z || p.stun || s.team !== p.team || s.blocked || s.oop ||
      s.ultimate || cam.getCameraMode() !== 'sideline') return;
  if (p.actionId === Act.InboundPass && s.phase === PlayPhase.Inbound && s.owner === p.index) {
    returns.set(cam, {index:p.index, serial:p.actionSerial, owner:s.owner, phase:s.phase, time:s.live});
    return;
  }
  if (!last || last.index !== p.index || s.live < last.time || s.live-last.time > .105 ||
      ((p.actionSerial-last.serial)&0xffff) > 7 || s.owner === p.index ||
      (s.phase !== PlayPhase.Carry && s.phase !== PlayPhase.Pass) ||
      (s.owner !== last.owner && last.phase !== PlayPhase.Inbound &&
        !(last.phase === PlayPhase.Pass && s.phase === PlayPhase.Carry))) return;
  // A sparse sample can skip the braking jog. Require two observed walks
  // straddling receipt, a skipped action and a slowing planted step.
  if (last.time !== s.live) {
    const before = last.walk;
    last.walk = undefined;
    if (p.actionId === Act.Walk && p.faceX > .86) {
      if (before && s.phase === PlayPhase.Carry && last.phase === PlayPhase.Pass &&
          s.live-last.time > .05 && ((p.actionSerial-before.serial)&0xffff) === 2 &&
          p.vx > 1 && before.speed > p.vx+.1 && p.actionAge < .04) last.brake = s.live;
      last.walk = {speed:p.vx,serial:p.actionSerial};
    }
  }
  last.release = last.aligned && p.actionId === Act.CallForBall && p.actionAge < .068;
  if (!last.release && p.actionId !== Act.Walk && p.actionId !== Act.Jog && p.actionId !== Act.Idle) return;
  if (last.support && s.phase === PlayPhase.Pass && last.phase === PlayPhase.Carry) return;
  last.time = s.live;
  last.phase = s.phase;
  last.owner = s.owner;
  returns.set(cam,last);
}

// Change only the painted yaw, never the source tracking used by the next stride.
export function returnShoes<T extends {yaw:number; profile:boolean}>(cam: CourtCamera, p: PlayerState, a: JointPose, feet:T[]) {
  const st = returns.get(cam);
  if (!st || st.index !== p.index || a.dir !== 1 || a.view !== 'side' || p.faceX < .86 ||
      p.vx < -.1 || (!st.release && p.vy > .65) || Math.sin(feet[0].yaw) > .14 ||
      a.left[3] < (st.release ? -8.8 : -6.6)) return;
  st.aligned = true;
  if (!st.release) loaded.add(a);
  return [{...feet[0],yaw:.79,profile:false},feet[1]];
}

export function returnSupport(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose | undefined,
    sole: (a:Pose,leg:Leg)=>{lift:number}) {
  const st = returns.get(cam);
  if (!st) return;
  const walk = st.brake !== undefined && (st.brake === s.live || st.support?.phase === st.brake);
  if (!a || (!loaded.has(a) && !walk) || a.dir !== 1 || a.view !== 'side' || p.faceX < .86 ||
      p.vx < -.1 || st.release || !(a.scale > 0) || sole(a,a.left).lift > .5) {
    if (st.support) st.support = undefined;
    return;
  }
  let q = st.support;
  if (!q) {
    if (p.actionId !== Act.Jog && (!walk || a.left[2] < -2 || a.left[2] > 3 ||
        sole(a,a.right).lift < 4 || a.left[0] < 6)) return;
    q = { cam, serial:p.actionSerial, dir:1, side:-1, x:p.x, y:p.y, offset:a.left[2]+(walk ? -.6 : 3.2),
      phase:s.live, live:s.live, dirty:true };
  }
  if (((p.actionSerial-q.serial)&0xffff)>3 || s.live-q.phase > .33) {
    st.support = undefined;
    return;
  }
  if (q.source !== a) q = {cam, serial:q.serial, dir:1, side:-1, x:q.x, y:q.y, offset:q.offset,
    phase:q.phase, live:s.live, source:a, dirty:true};
  st.support = q;
  const held = q.pose;
  if (held && s.live === q.live) return q;
  // Keep the existing body drawing and share the projected court travel
  // between the cuff and knee. Release at the first lifted drawing.
  const dx = (cam.project(q.x,q.y,0).x-a.x)/a.scale;
  const weight = walk ? clamp((.33-(s.live-q.phase))/.13) : 1;
  const delta = clamp(q.offset + dx - a.left[2],-9.7,3.2)*weight;
  const left:Leg = [...a.left];
  left[2] += delta;
  left[0] += delta*.45;
  q.live = s.live;
  q.dirty = !held || held.left[2] !== left[2];
  q.pose = {...a,left,density:held?.density ?? 0,sprite:held?.sprite,uniform:held?.uniform};
  return q;
}
