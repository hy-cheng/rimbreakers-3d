import { EWebAction as A, PlayPhase as P, WebActionFlags as F, type MatchState } from '../../../src/sim/types';
import { inMotion } from '../../../src/render/2d/anticipation';
import { v, Joint, hipY, kneeY, ankleY, smooth } from '../../../src/render/toon/mesh';
import { reach } from '../../../src/render/toon/rig';
import { soleHeight } from '../../../src/render/toon/shoes';
import type { Body } from '../../../src/render/toon/roster';
import type { Frame } from './performance';

type Actor = { b: Body; frame?: Frame };
type Load = { owner: number; against: number; action: number; leg: Joint; pressure: number; curl: number;
  last: number; received?: number;
  nearby?: { slot:number; gap:number; time:number };
  follow?: { first:number; launch:number; weight:number; contact?:number } };

function tread(frame: Frame, unit: number) {
  return Math.min(...[Joint.RFoot, Joint.LFoot].map(j=>{
    const foot = frame.pose[j], f = v(0,0,1).applyQuaternion(foot.rotation), u = v(0,1,0).applyQuaternion(foot.rotation);
    return (foot.at.y + frame.origin.y - soleHeight(Math.atan2(-f.y,u.y))*Math.hypot(f.y,u.y))*unit;
  }));
}

// Once the ball is in hand, another grounded contest can close under
// the returning shin. Measure the actual approach to the unmodified leg,
// including its turn. Simulated hip velocity alone misses that crossing.
function trackCrowd(s: MatchState, cast: readonly Actor[], load: Load, frame: Frame, unit: number) {
  const cue = inMotion(s,load.against), incoming = cue?.challengeIn;
  const following = load.follow;
  if (following?.weight===0 || (!following && (!incoming || incoming<=.15 || s.dunkChallenger!==load.against))) return;
  const foot = frame.pose[load.leg+2].at.clone().add(frame.origin).multiplyScalar(unit);
  const shin = frame.pose[load.leg+1].at.clone().sub(frame.pose[load.leg+2].at).multiplyScalar(unit);
  let close: Load['nearby'];
  for (const rival of s.players) {
    if (rival.team===s.players[load.owner].team || rival.index===load.against) continue;
    const body = cast[rival.index], f = body.frame;
    if (!f) continue;
    if (!following && (rival.actionPartner!==load.owner || rival.actionId!==A.Contest ||
        !(rival.actionFlags & F.ContactActive) || rival.down || rival.stun || rival.air ||
        rival.z || rival.actionFlags & F.Airborne || f.contact || f.guided || tread(f,body.b.unit)>.03)) continue;
    const head = f.pose[Joint.Head].at.clone().add(f.origin).multiplyScalar(body.b.unit).sub(foot);
    if (head.length()>(following ? .78 : .55)) continue;
    const height = head.dot(shin)/shin.lengthSq();
    if (!following && (height<0 || height>.65)) continue;
    const gap = head.addScaledVector(shin,-Math.max(0,Math.min(1,height))).length();
    if (!close || gap<close.gap) close={slot:rival.index,gap,time:s.live};
  }
  if (following) {
    // Read the bodies again. A slot or assignment can change with the head
    // still in the way. Let the heel unwind when the lane actually opens.
    const delta = (s.live-load.last)/.105;
    following.weight = Math.min(1,Math.max(0,following.weight+(close && close.gap<.53 ? delta : -delta)));
    if (cue?.swatIn!==undefined) following.contact=s.live+cue.swatIn;
    return;
  }
  const prev = load.nearby;
  if (incoming && close && prev && close.slot===prev.slot && close.gap<.49 && close.time>prev.time &&
      prev.gap-close.gap>.24*(close.time-prev.time)) {
    load.follow={first:s.live,launch:s.live+incoming,weight:1};
  }
  load.nearby=close;
}

// A free knee on a turning lob can sweep into a standing defender. Read
// the two bodies before the catch, while the receiver leaves the floor.
export function createApproachRoom() {
  let read: Load | undefined;
  function reset() { read = undefined; }
  function apply(s: MatchState, cast: readonly Actor[]) {
    const p = s.players[s.owner];
    const lift = s.dunkTakeoff ?? 0, meet = s.dunkCatch ?? 0, clock = s.playElapsed ?? 0;
    if (s.phase !== P.Dunk || !p || s.freeze || s.stop || s.ultimate || s.blocked ||
        !(meet > lift && clock > lift) || p.actionId !== A.Dunk_AlleyOop ||
        !(p.actionFlags & F.Airborne) || p.z <= 0 || p.actionFlags & (F.Poster | F.ContactActive | F.ReleasePassed | F.Signature | F.Ultimate)) return reset();
    const a = cast[p.index], frame = a.frame, unit = a.b.unit;
    if (!frame) return reset();
    const { pose, origin } = frame, free = tread(frame,unit);
    if (free <= .035) return reset();
    if (read && (read.owner!==p.index || read.action!==p.actionSerial ||
        s.live < read.last || s.live - read.last > .05)) reset();
    // The original contest starts this fold. Later assignment changes do
    // not undo an airborne step or authorize a fresh mid-flight pickup.
    if (!read) {
      const q = s.players[s.dunkChallenger ?? -1];
      if (!q || q.team===p.team || q.down || q.stun || q.air || q.z || q.actionFlags & F.Airborne ||
          s.paused || clock-lift>.05 || clock>=meet || frame.guided || frame.contact) return;
      const guard=cast[q.index], held=guard.frame;
      if (!held || held.contact || held.guided || tread(held,guard.b.unit)>.03) return;
      const m = inMotion(s,p.index), n = inMotion(s,q.index);
      if (!m?.seconds || !n?.seconds || Math.hypot(m.vx,m.vy)<.8) return;
      const head = held.pose[Joint.Head].at.clone().add(held.origin).multiplyScalar(guard.b.unit);
      for (const j of [Joint.RThigh, Joint.LThigh]) {
        const base = pose[j].at.clone().add(origin).multiplyScalar(unit);
        const approach = head.clone().sub(base).setY(0);
        const f = v(0,0,1).applyQuaternion(pose[j+2].rotation).setY(0).normalize();
        const along = approach.dot(f), across = Math.abs(approach.x*f.z-approach.z*f.x);
        const closing = (m.vx-n.vx)*f.x + (m.vy-n.vy)*f.z;
        const knee = pose[j+1].at.clone().sub(pose[j].at).dot(f)*unit;
        const depth = along - knee - .07*closing;
        if (along <= .1 || closing < -.45 || depth > .43 || across > .34) continue;
        const pressure = smooth((.43-depth)/.115)*smooth((.34-across)/.15);
        // A heel already behind the hip can fold up. An advancing toe
        // keeps its existing lower path during the turn.
        const reachIn = pose[j+2].at.clone().sub(pose[j].at).dot(f);
        const curl = smooth((3-reachIn)/6);
        if (pressure > (read?.pressure ?? 0)) read={ owner:p.index, against:q.index,
          leg:j, pressure, curl, action:p.actionSerial, last:s.live };
      }
      if (!read) return;
    }
    if (frame.contact || frame.guided) read.received ??= s.live;
    const grip = read.received === undefined ? Math.max(0,clock-meet) : s.live-read.received;
    if (read.received!==undefined && !s.paused && s.live>read.last) trackCrowd(s,cast,read,frame,unit);
    read.last=s.live;
    const follow=read.follow;
    const remaining=follow ? (follow.contact ?? follow.launch+.067)-s.live : 0;
    const second=follow ? smooth((s.live-follow.first)/.225)*smooth((remaining-.017)/.034)*smooth(follow.weight) : 0;
    const ease = read.follow ? smooth((s.live-read.follow.first)/.060) : 0;
    const extension = 1 - smooth((grip-.056)/(.168+.072*Math.max(read.curl,ease)));
    if (!extension && !second) return reset();
    const j = read.leg, ankle = pose[j+2], base = pose[j].at;
    const forward = v(0,0,1).applyQuaternion(ankle.rotation).setY(0).normalize();
    const lateral = v(forward.z,0,-forward.x);
    const dt = clock-lift;
    const load = smooth(Math.min(dt/.139,(free-.035)/.91))*read.pressure*extension;
    const turn = smooth(((dt/(meet-lift))-.37)/.64);
    const advance = ankle.at.clone().sub(base).dot(forward);
    const fold = turn*read.curl;
    const sweep = Math.max(0,(12.5+advance)*(1-turn) + Math.min(36.4,32+advance)*turn - 3.4*fold);
    // Finish the catch over a second closing head with the same free leg.
    // Release toward the original pose as the challenge reaches the ball.
    const unwind = follow && s.live>=follow.launch ? smooth((remaining-.033)/.052) : 1;
    const pull = sweep*load + (1.5+1.5*unwind)*second*(1-load);
    if (pull<=0) return;
    const target = ankle.at.clone().addScaledVector(forward,-pull);
    // Keep the original shoe axis and let the free heel follow its
    // existing outstep a little farther as it rises behind the knee.
    const out = ankle.at.clone().sub(base).dot(lateral);
    target.addScaledVector(lateral,.18*out*fold*load*(1-second)+out*(.27-.055*unwind)*second);
    target.y += 8.25*fold*load*(1-second) + (6.45+.65*unwind)*second;
    const next = pose.slice();
    for (let k=j;k<=j+2;k++) next[k]={at:pose[k].at.clone(),rotation:pose[k].rotation.clone()};
    next[j+2].at.copy(reach(next,j,base.clone(),target,forward,hipY-kneeY,kneeY-ankleY,lateral));
    a.frame = { ...frame, pose:next };
  }
  return { apply, reset };
}

