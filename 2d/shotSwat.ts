import { dunkFrame } from './dunks/playback';
import { inMotion } from './anticipation';
import { guardArm, registerGuardArm } from './contestStride';
import type { CourtCamera, ProjectedPoint } from '../court';
import type { Pose } from '../cartoonRig';
import { EWebAction as Action, PlayPhase, WebActionFlags, type MatchState, type PlayerState } from '../../sim/types';
import { smoothStep as ramp } from './easing';
import { elbow } from './dunks/mechanics.mjs';
import { carryOutletFeet, pushOffShoes } from './illustratedFootwear';
import type { Arm } from './body';

type Projection = (cam: CourtCamera, s: MatchState) => ProjectedPoint;
type Trail = { actor: number; id: string; owner: number; ownerId?: string; mode: string; live: number };
interface Release extends Trail {
  serial: number; pose: Pose; height: number; duration: number;
  stopped?: boolean;
}
interface Swat extends Trail {
  dunk?: boolean;
  edge: number; actorScale: number;
  dx: number; dy: number;
  pose: Pose; side: number;
  x: number; y: number; z: number;
}
const releases = new WeakMap<CourtCamera, Release>();
// More than one defender can have a matching assignment at once.
const reaches = new WeakMap<CourtCamera, Swat[]>();
const shooting = (p?: PlayerState) => p && (p.actionId === Action.StepBack || p.actionId === Action.Jumper);
const loose = (s: MatchState) => s.blocked && s.phase === PlayPhase.Loose && !s.ultimate && !s.oop && !s.stop;
const mix = (x: number, y: number, k: number) => x + (y - x) * k;
function recent(cam: CourtCamera, s: MatchState, cut: Trail) {
  return cut.owner === s.owner && (!cut.ownerId || s.players[s.owner]?.id === cut.ownerId) &&
    cut.mode === cam.getCameraMode() &&
    s.live >= cut.live && s.live - cut.live < .105 && s.players[cut.actor]?.id === cut.id;
}

// A blocked jump can zero the shooter's height or restart a detached
// height curve. Continue the last painted release once, using the loose
// ball clock which stands still throughout hit stop. A new leap wins.
export function swatActor(cam: CourtCamera, p: PlayerState, s: MatchState): PlayerState {
  if (!loose(s) || p.index !== s.owner) return p;
  const cut = releases.get(cam);
  if (!cut) return p;
  const age = s.playElapsed ?? 0;
  if (!recent(cam, s, cut) || p.air || p.down || p.stun || age > .84 ||
    (!cut.stopped && (age > .087 || ((p.actionSerial - cut.serial) & 65535) !== 1))) {
    releases.delete(cam);
    return p;
  }
  cut.stopped = true;
  cut.live = s.live;
  const t = Math.min(1, age / cut.duration);
  const arc = cut.height * (1 - t) * (1 + (cut.height > .78 ? .86 : 1.28) * t);
  return Math.abs(arc - p.z) < .0001 ? p : { ...p, z: arc };
}

function followThrough(cut: Release, a: Pose, age: number): Pose | undefined {
  const from = cut.pose, t = age / cut.duration;
  if (t >= 1.41) return;
  const bend = ramp(.67, 1.075, t) * (1 - ramp(1.075, 1.41, t));
  const settle = ramp(.21, .99, t), out = ramp(1, 1.41, t);
  const b: Pose = {
    ...a, density: 0, action: 'release', poseAction: 'release',
    left: [...from.left], right: [...from.right], front: [...from.front], rear: [...from.rear]
  };
  b.hip = mix(mix(from.hip, -42, settle), a.hip, out) + 8 * bend;
  b.lean = mix(mix(from.lean, .095, settle), a.lean, out) + .115 * bend;
  b.twist = mix(from.twist, a.twist, out);
  b.tilt = mix(mix(from.tilt, -.16, settle), a.tilt, out) - .04 * bend;
  const sin = Math.sin(b.lean), cos = Math.cos(b.lean);
  for (const key of ['left', 'right'] as const) {
    const leg = b[key], sign = key === 'left' ? -1 : 1;
    const fall = ramp(.27, 1, t);
    for (const i of [0, 1, 2, 3, 4] as const) {
      const planted = i === 2 ? sign * 13 : i === 3 ? -5 : i === 0 ? sign * 11 : i === 1 ? (b.hip - 4) * .5 : 0;
      leg[i] = mix(mix(leg[i], planted, fall), a[key][i], out);
    }
  }
  carryOutletFeet(b, from, a, ramp(.29, 1.04, t));
  pushOffShoes(b, .61 * ramp(.75, .97, t) * (1 - ramp(.98, 1.22, t)));
  // Fold the guide arm first and let the shooting arm finish its reach.
  for (const key of ['front', 'rear'] as const) {
    const sign = key === 'front' ? -1 : 1, arm = b[key], goal = a[key];
    const guide = key === 'front';
    const u = guide ? ramp(0, .83, t) : ramp(.22, 1.10, t);
    const sx = sign * 8.6 * b.twist * cos + 22 * sin, sy = b.hip - 22 * cos + sign * 8.6 * b.twist * sin;
    const wx = mix(arm[2], sx + sign * (guide ? 6 : 10), u) + sign * (guide ? 10 : 12) * 4 * u * (1 - u);
    const wy = mix(arm[3], sy + (guide ? 16 : 22), u);
    const chain = elbow([sx, sy], wx, wy, sign, Math.PI / 2 - sign * .87);
    const reach = ramp(0, .26, u);
    for (const i of [0, 1, 2, 3] as const) arm[i] = mix(mix(arm[i], chain[i], reach), goal[i], out);
    arm[4] = u < .34 ? arm[4] : goal[4];
    arm[5] = mix(arm[5], goal[5], u);
  }
  return b;
}

// Avoid the actor's head on a close challenge. A high release goes over
// the raised arm. A short release meets a bent arm beside the temple.
function pocket(x: number, y: number, side: number) {
  const high = ramp(76, 87, -y);
  const outside = side * Math.max(Math.abs(x), Math.min(18, Math.max(8, -y - 54)));
  const above = Math.min(y, -82 - Math.sqrt(Math.max(0, 18 ** 2 - x * x)));
  return [mix(outside, x, high), mix(Math.min(y, -62), above, high)];
}

// On a high challenge the near forearm can hide a clean release. Keep
// the hand on the same side of its shoulder and preserve the reach.
function clearRelease(a: Pose, x: number, y: number, r: number): Pose | undefined {
  const key = a.front[3] < a.rear[3] ? 'front' : 'rear';
  const side = key === 'front' ? -1 : 1;
  const v = a[key];
  if (side * x > 17 || y > -69 || y < -102 || v[3] > a.hip - 33) return;
  const sx = 22 * Math.sin(a.lean) + side * 8.6 * a.twist * Math.cos(a.lean);
  const sy = a.hip - 22 * Math.cos(a.lean) + side * 8.6 * a.twist * Math.sin(a.lean);
  // Estimate the projected wrist after the painter shortens an overhead arm.
  const py = Math.max(v[3], sy - 24);
  const near = Math.hypot(v[2] - x, py - y);
  const weight = (1 - ramp(12, 19, near)) * (1 - ramp(13, 17, side * x)) * ramp(-102, -96, y);
  const move = (x + side * (r + 7.25) - v[2]) * weight;
  if (side * move < .55) return;
  const wx = v[2] - sx, wy = v[3] - sy;
  const span = Math.min(32.7, Math.hypot(wx, wy));
  const tx = Math.max(-.87 * span, Math.min(.87 * span, wx + move));
  const ty = -Math.sqrt(span * span - tx * tx);
  const u = Math.atan2(ty, tx) - Math.atan2(wy, wx), sn = Math.sin(u), cs = Math.cos(u);
  const arm: Arm = [sx + (v[0] - sx) * cs - (v[1] - sy) * sn, sy + (v[0] - sx) * sn + (v[1] - sy) * cs,
  sx + tx, sy + ty, v[4], v[5]];
  return { ...a, [key]: arm };
}


// A late block can interrupt a tomahawk while the authored swing is still
// behind the dunker. Only an already jumping, paired defender with a timed
// swat cue can redirect the swing. Human play has no future samples.
function risingChallenge(s: MatchState) {
  const p = s.players[s.owner];
  // Dunk height comes from the takeoff clock. Only the defender uses
  // the separate jump timer during this airborne contact.
  if (!p || p.actionId !== Action.Dunk_Tomahawk || p.down || p.stun ||
      s.phase !== PlayPhase.Dunk || p.z <= 0 || s.blocked || s.ultimate || s.oop || s.dunkCatch || s.stop ||
      s.dunkPoster || s.rimHit || s.freeze || s.paused) return;
  const take = dunkFrame(s);
  const flight = (s.playElapsed ?? 0) - (s.playTakeoff ?? 0);
  if (flight <= 0 || flight > .105) return;
  if (take?.name !== 'Power_Long_Lever' && take?.name !== 'Dunk_Long') return;
  for (const d of s.players) {
    if (d.actionId !== Action.Block || d.actionPartner !== s.owner || !d.air ||
        d.team === p.team || d.z <= 0 || d.stun || d.down || d.actionFlags & WebActionFlags.Poster) continue;
    const dt = inMotion(s, d.index)?.swatIn;
    if (dt !== undefined && dt > 0 && dt <= .1001 && Math.hypot(d.x-p.x,d.y-p.y) < 1.95)
      return { index: d.index, dt, outer: take.name === 'Dunk_Long', rise: 1 - ramp(1/60, .105, dt) };
  }
}

// The loose-ball clock stops on contact while the interrupted dunker
// still comes down. Give those hands the same clock as the shoulders.
export function inDunkDrop(cam: CourtCamera, p: PlayerState, s: MatchState) {
  if (!loose(s) || p.index !== s.owner || p.pose !== 'Frustrated_Miss') return false;
  const hit = reaches.get(cam)?.[s.actor];
  return !!hit?.dunk && recent(cam, s, hit);
}

// Both the attacker's wrist solve and the defender read this same ball.
// Curl over the crown when the blocker is across the driving shoulder.
export function swatRise(cam: CourtCamera, s: MatchState, root: ProjectedPoint,
    scale: number, x: number, y: number) {
  const hit = risingChallenge(s);
  if (!hit) return;
  const progress = Math.max(0, 1 - hit.dt/.1);
  const side = Math.sign(x-root.x);
  const d = s.players[hit.index], at = cam.project(d.x,d.y,d.z);
  const offset = side*(at.x-root.x)/scale;
  const across = hit.outer && offset < -15;
  const reach = across ? -11 : hit.outer ? 27.8 : mix(18.8,13.8,ramp(6,28,offset));
  const height = across ? 93 : 91;
  return { x: mix(x, root.x + side*reach*scale, hit.rise),
    y: mix(y, root.y - scale*height, progress) };
}

type GuardPlan = Trail & { back: boolean; serial: number; hand: number; start: number };
const leads = new WeakMap<CourtCamera, GuardPlan[]>();

// Commit a physical hand while the ball is still in the dunker's pocket.
// The court-space approach and the ball offset turn together under the
// camera. In the dunk proper that offset has already collapsed to zero.
function guardPlan(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose) {
  if (p.actionId !== Action.Contest && p.actionId !== Action.Block) return;
  const q = s.players[s.owner];
  if (!q || q.stun || q.down || q.team === p.team || p.actionPartner !== q.index ||
      s.dunkPoster || s.dunkCatch || s.blocked || s.freeze || s.paused || p.actionFlags & WebActionFlags.Poster) return;
  const cue = inMotion(s, p.index);
  if (!cue) return;
  let group = leads.get(cam);
  let lead = group?.[p.index];
  const attack = inMotion(s, q.index);
  if (s.phase === PlayPhase.Carry && p.actionId === Action.Contest && q.actionId === Action.ShotGather &&
      !q.shotCue && attack?.next === Action.Dunk_Tomahawk) {
    if (!lead || lead.serial !== q.actionSerial || !recent(cam, s, lead)) {
      const x = q.x - p.x, y = q.y - p.y, distance = Math.hypot(x, y);
      const offset = x * (s.ballY - q.y) - y * (s.ballX - q.x);
      if (distance < .001 || distance > 1.90 || Math.abs(offset) < .12 * distance) return;
      // A trailing guard or a defender already breaking away can have a
      // nearby assignment. Keep that player's existing arm swing.
      const closing = x*(cue.vx-attack.vx) + y*(cue.vy-attack.vy);
      if (cue.next !== Action.Block && (cue.next != null || closing <= 0)) return;
      lead = { actor: p.index, id: p.id, owner: q.index, ownerId: q.id, mode: cam.getCameraMode(), live: s.live,
        back: a.view === 'back', hand: Math.sign(offset), serial: q.actionSerial, start: s.live - q.hold };
      if (!group) leads.set(cam, group = []);
      group[p.index] = lead;
    }
  } else if (s.phase !== PlayPhase.Dunk || q.actionId !== Action.Dunk_Tomahawk ||
      !lead || !recent(cam, s, lead) || ((q.actionSerial - lead.serial) & 65535) !== 1) return;
  const age = s.live - lead.start;
  if (age < 0 || age > .49) return;
  lead.live = s.live;
  const side = lead.hand * a.dir * (a.view === 'back' && !a.profileSleeve ? 1 : -1);
  const across = lead.mode === 'sideline' && s.phase === PlayPhase.Dunk && dunkFrame(s)?.name === 'Power_Long_Lever';
  return { side, back: lead.back, age, across, until: cue.next === Action.Block ? cue.until : undefined };
}

// The shoulder drawing can change during the rise. Let the elbow fold
// across the ribs while the hand continues to rise in the same lane.
function liftGuard(a: Pose, plan: NonNullable<ReturnType<typeof guardPlan>>) {
  if (a.action !== 'contest' || plan.age < .022) return;
  const { side, age, back, across, until } = plan;
  const key = side < 0 ? 'front' : 'rear', low = side < 0 ? 'rear' : 'front';
  const sin = Math.sin(a.lean), cos = Math.cos(a.lean);
  const sx = 22*sin + side*8.6*a.twist*cos, sy = a.hip - 22*cos + side*8.6*a.twist*sin;
  const t = ramp(.016, .161, age);
  const turning = back && a.view === 'back';
  const through = ramp(.014, .103, age), open = ramp(.083, .161, age);
  const cock = until == null ? 0 : 1 - ramp(.016, .124, until);
  const reach = turning ? -mix(10,18,through) : mix(back ? 3 : 14, 6, open);
  const x = sx + side*(reach + (across ? 1 : 5)*cock);
  const y = sy + (back ? mix(2,-24,ramp(.049,.157,age)) : mix(7,-24,t)) + (across ? 23 : 8)*cock;
  const k = elbow([sx,sy], x, y, side, Math.atan2(.63, side*(turning ? -.12 : .79)));
  const arm: Arm = [k[0], k[1], x, y, 'open', Math.atan2(x-k[0], k[1]-y)];
  registerGuardArm(arm);

  // Pull the balancing hand away from the ball as the dunker gathers.
  const ox = 22*sin - side*8.6*a.twist*cos, oy = a.hip - 22*cos - side*8.6*a.twist*sin;
  const offset = turning ? mix(15,-7,through) : back ? mix(-9,-4,open) : mix(-8,-12,t) + (across ? 6 : 15)*cock;
  const lower = back ? mix(9,21,t) : mix(19,15,t) + 5*cock;
  const l = elbow([ox,oy], ox-side*offset, oy+lower, -side, Math.atan2(.66,-side*.7));
  const counter: Arm = [l[0],l[1],l[2],l[3],'open',Math.atan2(l[2]-l[0],l[1]-l[3])];
  return { ...a, [key]: arm, [low]: counter, density: 0, outletArms: true, shotPocket: [x,y] as [number,number] };
}

function catchSwing(cam: CourtCamera, s: MatchState, p: PlayerState, a: Pose, ball: Projection, committed?: number) {
  const hit = risingChallenge(s);
  if (!hit || hit.index !== p.index) return;
  const at = ball(cam,s), r = 11*at.scale/a.scale;
  const dx = (at.x-a.x)/a.scale, dy = (at.y-a.y)/a.scale;
  const side = committed ?? (a.front[3] < a.rear[3] ? -1 : 1);
  const key = side < 0 ? 'front' : 'rear';
  const arm: Arm = [...a[key]];
  const sx = 22*Math.sin(a.lean) + side*8.6*a.twist*Math.cos(a.lean);
  const sy = a.hip - 22*Math.cos(a.lean) + side*8.6*a.twist*Math.sin(a.lean);
  const x = dx*a.dir;
  const u = 1 - ramp(1/60, .106, hit.dt);
  // Sweep into the contact plane, avoiding a dip to the trailing hip.
  const across = cam.getCameraMode() === 'sideline' && (committed ? side*(x-sx) < -10 : hit.outer);
  const margin = committed ? (across ? .56 : .50) : (across ? .87 : .38);
  const ex = x + (across ? side : Math.sign(sx-x))*r*margin;
  const ey = Math.min(dy, sy + 4.8) - r*(across ? .18 : .49);
  const vx = ex-sx, vy = ey-sy;
  const k = Math.min(1,32.7/Math.max(.1,Math.hypot(vx,vy)));
  const approach = across ? Math.min(1, Math.max(0, (.1-hit.dt)*12)*(committed ? mix(.73,1,u) : 1)) : u;
  const start = committed ? (across ? 7 : 11) : 5;
  const wx = mix(sx+side*start, sx+vx*k, approach);
  const fold = Math.sin(Math.PI*approach);
  // Bring the striking forearm under the chin before extending across.
  const height = committed ? (across ? 1 : 16) : 24;
  const bend = across ? (committed ? 8*fold : 5.5*fold*fold) : -fold;
  const wy = mix(sy-height, sy+vy*k, approach) + bend;
  const pole = across && committed ? Math.atan2(1,side*.66) : Math.atan2(.5,side*.9);
  const chain = elbow([sx,sy],wx,wy,side,pole);
  arm[0] = mix(arm[0], chain[0], u);
  arm[1] = mix(arm[1], chain[1], u);
  arm[2] = wx;
  arm[3] = wy;
  arm[5] = Math.atan2(wy-arm[1],wx-arm[0]) - Math.PI/2;
  const b: Pose = { ...a, [key]: arm, density:0, outletArms:true };
  // Carry the low hand clear of the incoming wrist, so only the
  // striking hand locks to the target as it crosses the chest.
  if (committed) registerGuardArm(arm);
  const low = key === 'front' ? 'rear' : 'front';
  if (committed || cam.getCameraMode() === 'sideline') {
    const tx = 22*Math.sin(a.lean) - side*8.6*a.twist*Math.cos(a.lean);
    const ty = a.hip - 22*Math.cos(a.lean) - side*8.6*a.twist*Math.sin(a.lean);
    const lower: Arm = [...a[low]];
    lower[0] = tx-side*(committed ? 6.3 : 7.5);
    lower[1] = ty+12;
    const offset = across ? -6 : cam.getCameraMode() === '2k' ? -4 : 3;
    lower[2] = tx-side*(committed ? offset : 9);
    lower[3] = ty+(committed ? 19.8 : 22.5);
    lower[5] = Math.atan2(lower[3]-lower[1],lower[2]-lower[0])-Math.PI/2;
    b[low] = lower;
  }
  b.shotPocket = [wx,wy];
  let group = reaches.get(cam);
  if (!group) reaches.set(cam, group = []);
  group[p.index] = { actor:p.index, id:p.id, owner:s.owner, ownerId:s.players[s.owner].id, mode:cam.getCameraMode(), live:s.live,
    dx, dy, side, edge: Math.sign(dx), dunk: true, pose:b, x:p.x,y:p.y,z:p.z,
    actorScale: a.scale / cam.project(p.x,p.y,p.z).scale };
  return b;
}

// Let the loose ball travel past the chest. A low sweep would meet the
// leather a second time. Fold the palm into the original landing only
// after the disc has cleared the guard.
function sweepBack(hit: Swat, a: Pose, age: number) {
  const b: Pose = { ...a, density: 0, outletArms: true };
  const settle = ramp(.035, .258, age), drop = ramp(.012, .166, age);
  const out = .57 * ramp(.248, .419, age);
  const sin = Math.sin(a.lean), cos = Math.cos(a.lean);
  const crosses = hit.side * hit.dx * hit.pose.dir < 0;
  const clearing = ramp(.002, .098, age) * (1 - ramp(.168, .268, age));
  const roll = ramp(.137, .227, age);
  const sweep = hit.mode === '2k' ? -7.7*(1-roll) : crosses ? 1 : 14;
  for (const key of ['front','rear'] as const) {
    const side = key === 'front' ? -1 : 1, active = side === hit.side;
    const sx = 22*sin + side*8.6*a.twist*cos, sy = a.hip - 22*cos + side*8.6*a.twist*sin;
    const old = hit.pose[key], goal = a[key];
    const tuck = active && hit.mode === '2k' ? clearing : 0;
    const x = active ? mix(old[2], sx+side*8, drop) + side*sweep*clearing :
      mix(old[2], sx+side*7, ramp(.14,.245,age));
    const y = active ? mix(old[3], sy+20, settle) + 4.7*tuck : mix(old[3], sy+21, settle);
    const chain = elbow([sx,sy], x, y, side, Math.atan2(.86,side*.74));
    // In the end-on projection the disc drops down the open lane beside
    // the elbow. Fold toward the ribs first, then roll the wrist out.
    if (tuck) {
      chain[0] = mix(chain[0], sx + side*(1.55 - 3.4*ramp(.102,.175,age)), tuck);
      chain[1] = mix(chain[1], Math.min(sy+12-roll, y+10), tuck);
    }
    const arm: Arm = [...old];
    const u = ramp(.005, .07, age);
    for (const i of [0,1,2,3] as const)
      arm[i] = mix(i < 2 ? mix(old[i], chain[i], u) : chain[i], goal[i], out);
    arm[5] = mix(old[5], goal[5], settle);
    if (active) registerGuardArm(arm);
    b[key] = arm;
  }
  if (age < .225) b.shotPocket = [hit.dx*a.dir, hit.dy];
  return b;
}

interface BlockedDrive extends Trail {
  serial: number; pose: Pose; outer: boolean; contact?: number;
}
const dropped = new WeakMap<CourtCamera, BlockedDrive>();

// Release the shooting wrist first. The old guard target is across the
// body during the miss, so keep the palm on its approach side until the
// legs have absorbed the landing and the run takes over.
function turnOffBlock(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose) {
  if (s.phase === PlayPhase.Dunk) {
    const hit = risingChallenge(s);
    if (hit) dropped.set(cam, {actor:p.index, owner:p.index, id:p.id, live:s.live,
      mode:cam.getCameraMode(), serial:p.actionSerial, pose:a, outer:hit.outer});
    return;
  }
  const t = dropped.get(cam);
  if (!t || !inDunkDrop(cam,p,s) || !recent(cam,s,t) || t.pose.dir!==a.dir ||
      (t.contact == null && ((p.actionSerial-t.serial)&65535)!==1)) return;
  const from = t.pose;
  t.contact ??= s.live;
  t.live = s.live;
  const age = s.live - t.contact;
  if (age < 0 || age > .36) return;
  const u = ramp(.003,.193,age);
  const out = ramp(.244,.355,age);
  const b: Pose = {...a,density:0,outletArms:true};
  for (const key of ['front','rear'] as const) {
    const guide = key === 'front', sign = guide ? -1 : 1;
    const back = a.view === 'back';
    const side = back || !t.outer ? -sign : sign;
    const old = from[key], goal = a[key], arm: Arm = [...old];
    const sx = 22*Math.sin(a.lean) + sign*8.6*a.twist*Math.cos(a.lean);
    const sy = a.hip - 22*Math.cos(a.lean) + sign*8.6*a.twist*Math.sin(a.lean);
    const bend = Math.sin(u * Math.PI);
    const anchor = back ? 44*Math.sin(a.lean)-sx : sx;
    const ratio = guide ? Math.min(1,26.3/Math.max(.1,Math.hypot(old[2]-anchor,old[3]-sy))) : 1;
    const wx = mix(anchor+(old[2]-anchor)*ratio,anchor + side*(guide?8:12), u) + side*4*bend;
    const wy = mix(old[3] - (guide ? 0 : 1.25), sy+(guide ? 21 : 17), u);
    const chain = elbow([sx,sy],wx,wy,side,Math.atan2(.85,side*.78));
    const release = ramp(0,.083,age);
    for (const i of [0,1,2,3] as const)
      arm[i] = mix(i<2 ? mix(old[i],chain[i],release) : chain[i], goal[i], out);
    arm[5] = mix(old[5],goal[5],u);
    b[key] = arm;
  }
  if (age < .04) b.shotPocket = [b.rear[2], b.rear[3]];
  return b;
}

export function ordinarySwat(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose, ball: Projection): Pose | undefined {
  if (!a.illustrated || s.oop || s.ultimate || s.stop || s.rimHit || p.down || p.stun) return;
  if (p.index === s.owner) {
    const recoil = turnOffBlock(cam, p, s, a);
    if (recoil) return recoil;
    if (s.phase === PlayPhase.Shot && shooting(p) && a.action === 'release' && !s.blocked) {
      const floor = cam.project(p.x, p.y), unit = floor.y - cam.project(p.x, p.y, 1).y;
      const height = (floor.y - a.y) / Math.max(1, unit);
      if (height > .06) releases.set(cam, {
        actor: p.index, owner: p.index, id: p.id, serial: p.actionSerial,
        mode: cam.getCameraMode(), live: s.live, height, duration: .234 + .118 * Math.min(1, height), pose: a
      });
    } else if (loose(s)) {
      const cut = releases.get(cam);
      if (cut?.stopped && recent(cam, s, cut)) return followThrough(cut, a, s.playElapsed ?? 0);
    }
    return;
  }
  const plan = guardPlan(cam, p, s, a);
  if (plan && p.actionId === Action.Contest) return liftGuard(a, plan);
  if (!loose(s) && (p.actionId !== Action.Block || p.actionPartner !== s.owner || p.actionFlags & WebActionFlags.Poster)) return;
  const hit = reaches.get(cam)?.[p.index];
  // The block animation can end before the defender has landed.
  if (loose(s)) {
    const age = s.playElapsed ?? 0;
    if (!hit || p.index !== s.actor || hit.actor !== p.index || !recent(cam, s, hit)) return;
    if (hit.dunk && guardArm(hit.pose) && age <= .392 && p.air && p.actionId === Action.Block) {
      hit.live = s.live;
      return sweepBack(hit, a, age);
    }
    if (age > .29) return;
    hit.live = s.live;
    const b: Pose = { ...a, density: 0, outletArms: true };
    const out = ramp(.175, .29, age);
    const u = ramp(.005, .25, age);
    for (const key of ['front', 'rear'] as const) {
      const side = key === 'front' ? -1 : 1;
      const arm: Arm = [...a[key]], old = hit.pose[key];
      const sx = 22 * Math.sin(a.lean) + side * 8.6 * a.twist * Math.cos(a.lean);
      const sy = a.hip - 22 * Math.cos(a.lean) + side * 8.6 * a.twist * Math.sin(a.lean);
      const active = side === hit.side;
      const wx = mix(old[2], sx + side * 11, u) + side * (active ? 13 : 2) * 4 * u * (1 - u);
      const wy = mix(old[3], sy + 22, u);
      const chain = elbow([sx, sy], wx, wy, side, Math.PI / 2 - side * .86);
      for (const i of [0, 1, 2, 3] as const) arm[i] = mix(mix(old[i], chain[i], ramp(0, .32, u)), arm[i], out);
      arm[5] = mix(old[5], arm[5], u);
      b[key] = arm;
    }
    if (age < .045) b.shotPocket = [hit.dx * a.dir, hit.dy];
    return b;
  }
  if (s.phase === PlayPhase.Dunk) return catchSwing(cam, s, p, a, ball, plan?.side);
  const shooter = s.players[s.owner];
  const loading = s.phase === PlayPhase.Carry && (shooter?.actionId === Action.StepBack || shooter?.actionId === Action.ShotGather && shooter.shotCue === 1);
  if (!shooter || !(loading || s.phase === PlayPhase.Shot && shooting(shooter)) || s.blocked ||
    p.z < .04 || !p.air || p.team === shooter.team || Math.hypot(p.x - shooter.x, p.y - shooter.y) > 1.95) return;
  const cue = inMotion(s, p.index);
  const point = ball(cam, s), r = 11 * point.scale / a.scale;
  const x = (point.x - a.x) / a.scale, y = (point.y - a.y) / a.scale;
  // A known clean shot only needs a little palm clearance. The ball,
  // shoulder and guide arm should follow the original animation.
  if (cue && cue.swatIn === undefined) return clearRelease(a, x * a.dir, y, r);
  // Pick the striking hand on the way up. Re-evaluating near the apex
  // can make both arms trade places as the hand crosses the body.
  const last = hit && hit.actor === p.index && recent(cam, s, hit) ? hit : undefined;
  const raised = a.front[3] < a.rear[3] ? -1 : 1;
  const orientation = last?.edge ?? (Math.abs(x) > 5 ? Math.sign(x) : a.dir * raised);
  const side = last?.side ?? (a.view === 'side' ? raised : orientation * a.dir);
  const [cx, cy] = pocket(x, y, orientation);
  const key = side > 0 ? 'rear' : 'front', arm: Arm = [...a[key]];
  const b: Pose = { ...a, density: 0, outletArms: true };
  const sx = 22 * Math.sin(b.lean) + side * 8.6 * b.twist * Math.cos(b.lean);
  const sy = b.hip - 22 * Math.cos(b.lean) + side * 8.6 * b.twist * Math.sin(b.lean);
  const pivot = ramp(77, 97, -cy);
  const aim = Math.max(.69 * ramp(.082, .244, p.air), loading ? 0 : ramp(0, .066, s.playElapsed ?? 0));
  let wx = mix(sx + side * 9, cx * a.dir + side * r * (.82 - .02 * pivot), aim);
  let wy = mix(sy - 29, cy + r * mix(-1.04, .57, pivot), aim);
  // Manual play cannot know whether the attempt will be blocked. Leave a
  // small gap outside the ball until the actual contact arrives.
  if (!cue) {
    const margin = r + 3.65;
    if (a.view === 'back' && side * x * a.dir > 16) wx = side * Math.min(side * wx, side * x * a.dir - margin * .95);
    const dx = wx - x * a.dir, dy = wy - y;
    const gap = Math.hypot(dx, dy), k = Math.max(0, margin - gap) / Math.max(1, gap);
    wx += dx * k;
    wy += dy * k;
  }
  const u = ramp(0, .095, p.air) * (1 - ramp(.34, .48, p.air));
  const dist = Math.hypot(wx - sx, wy - sy), k = Math.min(1, 32.7 / Math.max(1, dist));
  let ex = sx + (wx - sx) * k;
  const ey = sy + (wy - sy) * k;
  // Shortening the reach can put a wide contest back across the shot.
  // Catch the tangent on the shoulder side to preserve the upper arm and forearm lengths.
  if (!cue && k < 1) {
    const dx = ex - x * a.dir, dy = ey - y, margin = r + 3.65;
    if (dx * dx + dy * dy < margin * margin && side * (x * a.dir - sx) > margin) {
      ex = x * a.dir - side * Math.sqrt(margin * margin - dy * dy);
    }
  }
  const pole = mix(-.76, .15, pivot);
  const chain = elbow([sx, sy], ex, ey, side, side > 0 ? pole : Math.PI - pole);
  // Keep the elbow visible above a low swat. At a longer reach the
  // ordinary two-bone solution takes over before the forearm can stretch.
  if (pivot < 1) {
    const ox = sx + side * 8, oy = sy - 14;
    const over = (1 - pivot) * ramp(.10, .19, p.air) * (1 - ramp(13, 16.6, Math.hypot(ex - ox, ey - oy)));
    chain[0] = mix(chain[0], ox, over);
    chain[1] = mix(chain[1], oy, over);
  }
  for (const i of [0, 1, 2, 3] as const) arm[i] = mix(arm[i], chain[i], u);
  b[key] = arm;
  {
    const other = side > 0 ? 'front' : 'rear', counter: Arm = [...a[other]];
    const ox = sx - side * 17.2 * b.twist * Math.cos(b.lean);
    const guard = elbow([ox, sy], ox - side * 10, sy + 21, -side, Math.PI / 2 + side * .92);
    for (const i of [0, 1, 2, 3] as const) counter[i] = mix(counter[i], guard[i], u);
    b[other] = counter;
  }
  if (!loading && (cue?.swatIn ?? 0) < .024) b.shotPocket = [cx * a.dir, cy];
  const nearX = arm[2] * a.dir, nearY = arm[3], gap = Math.max(.1, Math.hypot(cx - nearX, cy - nearY));
  const contact = r * mix(1.05, .90, pivot);
  let group = reaches.get(cam);
  if (!group) reaches.set(cam, group = []);
  group[p.index] = {
    actor: p.index, id: p.id, owner: s.owner, mode: cam.getCameraMode(), live: s.live,
    dx: nearX + (cx - nearX) * contact / gap, dy: nearY + (cy - nearY) * contact / gap, side, edge: orientation,
    actorScale: a.scale / cam.project(p.x, p.y, p.z).scale, pose: b, x: p.x, y: p.y, z: p.z
  };
  return b;
}

// Preserve the release socket through the deflection. Blend only the
// visual offset back into the new loose ball flight.
export function swatPoint(cam: CourtCamera, s: MatchState, raw: ProjectedPoint): ProjectedPoint {
  const hit = reaches.get(cam)?.[s.actor];
  const age = s.playElapsed ?? 0;
  if (!hit || !loose(s) || hit.actor !== s.actor || age > .24 || !recent(cam, s, hit)) return raw;
  hit.live = s.live;
  const anchor = cam.project(hit.x, hit.y, hit.z), scale = anchor.scale * hit.actorScale;
  const f = 1 - ramp(0, .24, age);
  if (hit.dunk) {
    const x = mix(raw.x, anchor.x + hit.dx*scale, f);
    const y = mix(raw.y, anchor.y + (hit.dy-1.15)*scale, f);
    return { ...raw, x, y };
  }
  const low = hit.dy > -78;
  const x = mix(raw.x, anchor.x + hit.dx * scale, low ? 1 - ramp(.067, .24, age) : f);
  const y = mix(raw.y, anchor.y + hit.dy * scale, f);
  const wrap = low ? hit.edge * scale * Math.max(0, 23 - Math.abs(hit.dx)) * ramp(0, .073, age) * (1 - ramp(.08, .24, age)) : 0;
  return { ...raw, x: x + wrap, y };
}


