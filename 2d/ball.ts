import { ballScale, lineupScale } from './ballSize';
﻿import { crossingView, returningBetween, returningWrap, ramp } from './moves/handleArms';
import { spinPath } from './moves/spin';
import type { CourtCamera } from '../court';
import { EWebAction, MatchState, PlayerState, PlayPhase, WebActionFlags } from '../../sim/types';
import { loadTom } from './tomahawkPickup';
import { betweenBounce } from './betweenTransfer';
import { postPocket } from './postTurn';
import { boardPocket, watchSecondBoard } from './secondBoard';
import type { ProjectedPoint } from '../court';
import { look } from './cast';
import { driveTell, gatherBeats, hasOrbitalThree, orbitalShot } from '../abilities';
import { Ctx, clamp, gold, oval, shape } from './ink';
import { receiveSocket, valReceive } from './valReceive';
import { dunkFrame, ease } from './dunks/playback';
import type { JointPose } from './poseBlend';
import { handleBall } from './moves/handles';
import { retreatPocket } from './moves/handleWeight';
import { wrapPhase } from './moves/wrapStep';
import { hookLift, jumpHook } from './moves/jumpHook';
import { finishTake } from './finishTake';
import { layupPose } from './moves/layupVariants';
import { bankShot } from './bankShot';
import { fadeLift, jumperArc, jumperView } from './ordinaryJumper';
import { swatPoint, swatRise } from './shotSwat';
import { stepArc, stepGrip } from './firstStep';
import { relayLoad } from './relayLoad';
import { ultimateHandle } from './ultimateHandle';
import { helixAttached, helixBall, isHelix } from './doubleHelix';
import { entryBall } from './sprintEntry';
import { lobPoint } from './ultLobs';
import type { ActionPoseResult } from './moves/actionPoses';
import type { Arm } from './body';
import { reboundTurn } from './reboundTurn';

// The first lens basis vector is screen right on the (world X, world Z) court.
// Use its perpendicular for depth so pitch and zoom never change a pose.
export function viewMotion(cam: CourtCamera, x: number, y: number) {
  const right = cam.lens.matrixWorld.elements;
  return { across: right[0] * x + right[2] * y, depth: right[0] * y - right[2] * x };
}

export function facing(cam: CourtCamera, p: PlayerState, finishing?: MatchState) {
  // The sim turns out of the back-down during the gather. Keep the shooting
  // shoulder on one side of the drawing all the way through the hook.
  const { across, depth } = finishing || p.actionId === EWebAction.HookShot || p.actionId === EWebAction.Fadeaway
    ? viewMotion(cam, p.team ? -1 : 1, 0) : viewMotion(cam, p.faceX, p.faceY);
  let dir = Math.abs(across) < 0.18 ? (p.team ? -1 : 1) : Math.sign(across);
  if (finishing && Math.abs(across) > .94) {
    const take = finishTake(cam,finishing);
    if (take) dir = take.profileDir ??= Math.sign(rimOffset(cam,p,finishing)) || dir;
  }
  // A glance at the feeder can reverse the projected grip during takeoff.
  if (p.actionId === EWebAction.Dunk_AlleyOop && cam.getCameraMode() === 'sideline') {
    const lane = viewMotion(cam, p.team ? -1 : 1, 0);
    if (Math.abs(lane.across) > .94) dir = Math.sign(lane.across);
  }
  return { dir, across, depth };
}
export const lowWrapEntry = new WeakMap<CourtCamera, {id:string; serial:number; time:number; x:number}>();
const wrapExit = new WeakMap<CourtCamera, {
  id: string; index: number; serial: number; time: number; mode: string; side: number; between?: boolean;
}>();
export function handlePath(cam: CourtCamera, p: PlayerState, s: MatchState) {
  const spin = spinPath(cam, p, s);
  if (spin) return spin;
  const { depth, dir } = facing(cam, p);
  const view = depth < -.34 ? 'back' : depth > .33 ? 'front' : 'side';
  const size = actorScale(p);
  const path = handleBall(p, s, view, cam, dir, size, 11 * ballScale / size, entry.get(cam));
  returningWrap.delete(p);
  returningBetween.delete(p);
  const rig = crossingView.get(p);
  const angle = rig?.live === s.live && rig.cam === cam ? rig.view : view;
  const compact = cam.getCameraMode() === '2k' && Math.hypot(p.vx, p.vy) < .5;
  if (path && compact && p.pose.startsWith('OB_Between_') &&
      (p.actionId === EWebAction.Crossover_L || p.actionId === EWebAction.Crossover_R)) {
    if (p.actionPhase > .65 && !s.paused && !s.freeze && !s.blocked && !s.ultimate && !s.oop)
      wrapExit.set(cam, { id: p.id, index: p.index, serial: p.actionSerial, time: s.live,
        mode: cam.getCameraMode(), side: p.actionSide, between: true });
    else wrapExit.delete(cam);

    // In profile both palms project ahead of the hips. The bounce stays under the base.
    const t = p.actionPhase, exit = p.actionSide * dir * (angle === 'back' ? 1 : -1);
    if (angle === 'side') {
      const width = t < .5 ? (exit < 0 ? 23 : 19) : (exit < 0 ? 19 : 23);
      path.x = width * ramp(Math.abs(t - .5) / .32);
    } else {
      const tuck = Math.min(1, t / .22, (1 - t) / .22);
      const lane = 2 * ramp((t - .28) / .44) - 1;
      path.x = exit * lane * (17 + (dir < 0 ? 8 : 14) * ramp(tuck));
    }
    return path;
  }
  if (path && p.pose.startsWith('OB_Behind_') &&
      (p.actionId === EWebAction.Crossover_L || p.actionId === EWebAction.Crossover_R)) {
    if (p.actionPhase > .65 && !s.paused && !s.freeze && !s.blocked && !s.ultimate && !s.oop)
      wrapExit.set(cam, { id:p.id, index:p.index, serial:p.actionSerial, time:s.live, mode:cam.getCameraMode(), side:p.actionSide });
    else wrapExit.delete(cam);
    // The native move starts on the opposite physical hand. In profile
    // either hand starts ahead of the hip and wraps behind at the bounce.
    path.x *= dir;
    // A low crossover can enter the wrap while the ball is already at the midline.
    // Finish that descent instead of starting a new bounce at full arm span.
    const entry = lowWrapEntry.get(cam);
    if (compact && view === 'back' && entry?.id === p.id && ((p.actionSerial-entry.serial)&65535) === 1 &&
        s.live > entry.time && s.live-entry.time < .16 && p.actionPhase < .5) {
      const t = ramp(p.actionPhase/.5);
      path.x = entry.x*dir*(1-t);
    }
    if (view !== 'side' && dir < 0 && p.actionPhase > .55) {
      // The twisted receiving shoulder sits closer to the hip on the return.
      const t = clamp((p.actionPhase-.55)/.45);
      path.x *= 1-.22*Math.sin(Math.PI*t);
    }
    // The torso can still be in profile as the lens passes the rear threshold.
    if (view === 'side' || (compact && angle === 'side' && view === 'back' && p.actionPhase > .65)) {
      const exit = -(p.actionSide || (p.actionId === EWebAction.Crossover_L ? -1 : 1)) * dir;
      const t = wrapPhase(p), u = clamp((Math.abs(t-.5)-.015)/.30);
      const reach = (t < .5 ? -exit : exit) === 1 ? 31 : 21;
      const profile = -15 + (reach+15)*u*u*(3-2*u);
      // During an orbit the projected path enters profile before the torso.
      // Keep the receiving palm on the rising bounce through that overlap.
      const front = compact && exit === 1 && t > .5 ? ramp((depth-.09)/.24) * ramp((t-.5)/.12) : 0;
      const tuck = dir < 0 ? 1-.22*Math.sin(Math.PI*clamp((t-.55)/.45)) : 1;
      path.x = profile + (-path.x*tuck-profile)*front;
    }
  } else if (s.owner === p.index) {
    const last = wrapExit.get(cam);
    if (last) {
      // Only cover a residual crossAge on the next signed dribble.
      const lateral = (s.ballY-p.y)*p.faceX - (s.ballX-p.x)*p.faceY;
      if (!path && s.phase === PlayPhase.Carry && p.actionId === EWebAction.Dribble && p.crossAge > 0 &&
          last.mode === cam.getCameraMode() && last.id === p.id && last.index === p.index &&
          s.live > last.time && s.live-last.time < (last.between ? .08 : .22) && ((p.actionSerial-last.serial)&65535) === 1 &&
          lateral*last.side > .3 && !s.freeze && !s.paused && !s.blocked && !s.ultimate && !s.oop &&
          !p.hold && !p.stun && !p.down && !p.lay && !p.air) {
        const profile = view === 'side' || (cam.getCameraMode() === '2k' && angle === 'side' && view === 'back');
        const side = last.side * dir * (!profile && view === 'back' ? 1 : -1);
        if (last.between) {
          if (!compact) return;
          const exit = last.side * dir * (angle === 'back' ? 1 : -1);
          if (angle === 'side') {
            returningWrap.set(p, exit);
            returningBetween.add(p);
          }
          return { x: angle === 'side' ? (exit < 0 ? 19 : 23) : exit * 17,
            y: -10 - 19 * clamp((s.ballZ - .12) / .9), behind: false };
        }
        if (profile) returningWrap.set(p, side);
        // A quick wrap can leave eight ticks of crossAge on the ordinary dribble.
        // Ease the return to the normal hip pocket while that clock runs out.
        const settle = ramp((s.live-last.time-.065)/.085);
        const width = compact ? 31-12*settle : 31;
        return { x:profile ? (side > 0 ? 31 : 21) : side*width, y:-10-(28+4*settle)*clamp((s.ballZ-.12)/.9), behind:false };
      }
      wrapExit.delete(cam);
    }
  }
  return path;
}

// Shared by both cameras, player rigs and hand-contact calculations.
export const actorScale = (p: PlayerState) => lineupScale * look(p.id, p.team).height;

export function rimOffset(cam: CourtCamera, p: PlayerState, s: MatchState) {
  const root = cam.project(p.x,p.y,p.z);
  const rim = (p.team ? -1 : 1)*(s.courtLen/2-s.rimInset);
  return (cam.project(rim,0,3.05).x-root.x)/(root.scale*actorScale(p));
}

export function orbitalGrip(s: MatchState) {
  if (s.phase === PlayPhase.Tell) return hasOrbitalThree(s.players[s.owner]?.ultName);
  return orbitalShot(s)
    && (s.playApex ?? 0) > 0 && (s.playElapsed ?? Infinity) <= s.playApex!;
}
export function attached(s: MatchState) {
  return !s.stop && s.owner >= 0 && (s.phase === PlayPhase.Carry || s.phase === PlayPhase.Tell || s.phase === PlayPhase.Dunk || orbitalGrip(s) || helixAttached(s));
}

// The sim pins a dunk to the centre of the hoop. Offset the body toward
// the takeoff side, leaving the rim contact point free for the ball.
export function actorOrigin(cam: CourtCamera, p: PlayerState, s: MatchState) {
  const pt = cam.project(p.x, p.y, fadeLift(p,s,cam));
  // The bridge clears jump height at release. Finish the descent on screen.
  if (p.index === s.owner && s.phase === PlayPhase.Shot && broadcastPutback(cam, p, s)) {
    pt.y -= (1 - ease((s.playElapsed ?? 0) / .21)) * pt.scale * actorScale(p) * 21;
  }
  if (p.actionId === EWebAction.HookShot) pt.y -= hookLift(p.actionPhase) * pt.scale * actorScale(p);
  if (p.index === s.owner && s.phase === PlayPhase.Dunk) {
    const f = dunkFrame(s), size = pt.scale * actorScale(p);
    const dir = facing(cam, p).dir;
    if (f) {
      // Retarget the last beat to the projected rim in either camera.
      const rim = cam.project((s.team ? -1 : 1) * (s.courtLen / 2 - s.rimInset), 0, 3.05);
      const lock = ease((f.t - .59) / .13);
      pt.x += (rim.x - dir * size * 18 - pt.x) * lock;
      pt.y += (rim.y + size * 103 - pt.y) * lock;
    } else pt.x -= dir * size * (16 + 19 * clamp(p.z));
  }
  return pt;
}

// The rig, seams and hand-contact solver use an 11-unit template. Apply
// the on-court size once here so the wrist and bounce share the same radius.
export { ballScale };

// Return to Sender is a give-and-go. The simulation's ordinary dunk ball
// points at the rim throughout the exchange, so both players must instead
// share a projected relay socket. Times match Val's 0.22 s relay marker.
const sling = .045, relay = .22, lob = .285;
const relayRest = new WeakMap<JointPose, [Arm, Arm]>();
function partner(s: MatchState) {
  const p = s.players[s.relayReceiver ?? -1];
  return p && p.team === s.team && p.index !== s.owner ? p :
    s.players.find(q => q.team === s.team && q.index !== s.owner);
}
function relaySocket(cam: CourtCamera, p: PlayerState, now: number) {
  const root = cam.project(p.x, p.y, p.z), size = root.scale * actorScale(p);
  const lift = ease((now - relay) / (lob - relay));
  return { x: root.x + facing(cam,p).dir * size * (22 - 5 * lift),
    y: root.y - size * (68 + 24 * lift), scale: root.scale * ballScale };
}
export function reachRelay(cam: CourtCamera, s: MatchState, p: PlayerState,
  a: JointPose & { x:number; y:number; scale:number; squish:number }) {
  const now = s.playElapsed ?? 0;
  if (s.phase !== PlayPhase.Dunk || s.dunkClip !== 'PartnerMonsterDunk' ||
      now > lob + .15 || partner(s)?.index !== p.index) return false;
  const pt = relaySocket(cam, p, now);
  const weight = ease((now - .04) / .14) * (1 - ease((now - lob) / .15));
  const sx = a.scale * (1 + .6 * a.squish), sy = a.scale * (1 - a.squish);
  const x = (pt.x - a.x) * a.dir / sx, y = (pt.y - a.y) / sy;
  const arm = (side:number, current:Arm):Arm => {
    const wx = x + side * 8 * pt.scale / sx, wy = y + 5 * pt.scale / sy;
    const tx = side * 11 * a.twist, c = Math.cos(a.lean), sn = Math.sin(a.lean);
    const ex = (tx*c + 24*sn + wx) / 2 + side * 5;
    const ey = (a.hip + tx*sn - 24*c + wy) / 2 + 10;
    const blend = (i:0|1|2|3,v:number) => current[i] + (v-current[i])*weight;
    return [blend(0,ex),blend(1,ey),blend(2,wx),blend(3,wy),'open',side*2.3];
  };
  // The 15 Hz body pose can service several render frames. Always solve
  // against its original arms to avoid compounding the blend every draw.
  let rest = relayRest.get(a);
  if (!rest) relayRest.set(a, rest = [a.front, a.rear]);
  a.front = arm(-1,rest[0]);
  a.rear = arm(1,rest[1]);
  return true;
}
// For controlled fakes the drawing drives the ball. A generic dribble socket
// would pull the elbows apart and drag a pump fake back down to the hip.
// A hook may release before the chest has squared to the basket. Freeze
// the painted launch once. Reproject its horizontal offset with the lens
// instead of selecting another hand from the flight frame's raw view.
const hookOrigins = new WeakMap<CourtCamera, {
  index: number; time: number; x: number; z: number; y: number; mode: string;
  possession: number | undefined; held: boolean;
}>();
export function rememberHook(cam: CourtCamera, p: PlayerState, s: MatchState, a:
  Pick<ActionPoseResult, 'ballHand' | 'front' | 'rear' | 'grip'> &
  { view: JointPose['view']; dir: number; hookDepth?: number }) {
  if (a.hookDepth == null || s.owner !== p.index || p.actionId !== EWebAction.HookShot) return;
  const held = s.phase === PlayPhase.Carry;
  if (held ? p.actionPhase < .53 : s.phase !== PlayPhase.Shot || (s.playElapsed ?? 1) > .10) return;
  // Supply an origin even if the effects pass runs before the first free
  // drawing. Carry updates it. Flight latches once and never follows the flick.
  const time = held ? s.live + (23/37-p.actionPhase)*p.actionSpan : s.live - (s.playElapsed ?? 0);
  const prev = hookOrigins.get(cam), mode = cam.getCameraMode();
  if (!held && prev?.index === p.index && prev.possession === s.possessionId && prev.mode === mode &&
      Math.abs(prev.time - time) < .05 && (!prev.held || (s.playElapsed ?? 0) > .03)) return;
  const v = cam.lens.matrixWorld.elements;
  const [x,y] = gripPoint(a, a.view, true);
  const along = x * a.dir;
  hookOrigins.set(cam, { index:p.index, time, mode, held, possession:s.possessionId, x:v[0]*along, z:v[2]*along, y });
}

const handPoints = new WeakMap<PlayerState, { cam: CourtCamera; point: ProjectedPoint }>();
export function gripPoint(a: Pick<ActionPoseResult, 'ballHand' | 'front' | 'rear' | 'grip'>, view: JointPose['view'], hook: boolean) {
  if (a.grip) return a.grip;
  if (a.ballHand === 'both') return [(a.front[2] + a.rear[2]) / 2, (a.front[3] + a.rear[3]) / 2];
  const hand = (a.ballHand === 'left') !== (view === 'front') ? a.front : a.rear;
  return [hand[2], hand[3] + (hook ? -12 : 8)];
}

export function bindGrip(cam: CourtCamera, p: PlayerState, a: JointPose &
  { x: number; y: number; scale: number; squish: number; ballHand?: ActionPoseResult['ballHand'] },
  socket?: [number, number]) {
  const [x, y] = socket ?? gripPoint(a, a.view, p.actionId === EWebAction.HookShot);
  if (p.actionId === EWebAction.StepBack && p.actionSpan >= 1 && p.hold)
    stepGrip(cam,p,x*a.dir*(1+a.squish*.6),y*(1-a.squish),a.dir);
  handPoints.set(p, { cam, point: {
    x: a.x + x * a.dir * a.scale * (1 + a.squish * .6),
    y: a.y + y * a.scale * (1 - a.squish),
    scale: a.scale * ballScale / actorScale(p),
  } });
}

// A missing step-back grip or a late replay may still yield a raw point.
const wristArcs = new WeakSet<ProjectedPoint>();
export function startsAtWrist(point: ProjectedPoint) {
  return wristArcs.has(point);
}

export function broadcastPutback(cam: CourtCamera, p: PlayerState, s: MatchState) {
  return p.actionId === EWebAction.Putback && !s.ultimate && cam.getCameraMode() === 'sideline' &&
    (s.phase === PlayPhase.Carry || (s.phase === PlayPhase.Shot && !s.blocked && !s.rimHit));
}

// Observe the rising bounce, but wait for the confirmed Orbital Three tell.
interface OrbitalPickup {
  last: number; owner: number; mode: string; serial: number;
  remaining: number; height: number; age: number;
}
const pickups = new WeakMap<CourtCamera, OrbitalPickup>();

function trackOrbital(cam: CourtCamera, s: MatchState) {
  const p = s.players[s.owner], v = pickups.get(cam);
  if (!v && !hasOrbitalThree(p?.ultName)) return;
  pickups.delete(cam);
  if (!p || !hasOrbitalThree(p.ultName) || s.paused || s.freeze || s.blocked || s.oop ||
      p.stun || p.down || p.lay || p.hold) return;
  const mode = cam.getCameraMode();
  if (s.phase === PlayPhase.Carry && p.actionId === EWebAction.Dribble && !p.crossAge &&
      !p.z && !p.air && s.ballZ >= .12 && s.ballZ < .7) {
    const height = -11 * ballScale / actorScale(p) - clamp((s.ballZ - .12) / .9) * 32;
    pickups.set(cam, { owner: p.index, last: s.live, serial: p.actionSerial, mode,
      remaining: p.actionSpan - p.actionAge, height, age: 0 });
    return;
  }
  if (!v || p.index !== v.owner || mode !== v.mode) return;
  const dt = s.live - v.last, delta = (p.actionSerial - v.serial) & 0xffff;
  if (dt < 0 || dt >= .09) return;
  if (s.phase === PlayPhase.Tell && s.caller === p.index && p.actionId === EWebAction.UltimateTell) {
    // At 15 Hz the dribble can loop once before the first observed tell.
    const rolled = !v.age && delta === 2 && v.remaining >= 0 && v.remaining < dt - p.actionAge;
    if ((delta !== 1 && !rolled) || p.actionAge >= .8 || p.actionAge < v.age ||
        (!v.age && p.actionAge > dt + .001)) return;
    v.serial = (p.actionSerial - 1) & 0xffff;
    v.age = p.actionAge;
  } else if (v.age && s.phase === PlayPhase.Shot && orbitalGrip(s) &&
      p.actionId === EWebAction.UltimateExec && delta === 2) {
    v.age = 1; // Retain rear depth until the ball clears her hair.
  } else return;
  v.last = s.live;
  pickups.set(cam, v);
}

export function farOrbit(cam: CourtCamera, s: MatchState) {
  const v = pickups.get(cam);
  return !!v && v.last === s.live && v.owner === s.owner && v.age > 0 && orbitalGrip(s);
}

export function orbitalCatch(cam: CourtCamera, s: MatchState) {
  return s.phase === PlayPhase.Tell && s.players[s.owner]?.actionAge < .31 && farOrbit(cam, s)
    ? pickups.get(cam) : undefined;
}

// The last visible dribble or gather can sit well away from the root
// exported by the sim. Decay that offset before the hands meet.
const entry = new WeakMap<CourtCamera, { live: number; owner: number; mode: string; x: number; y: number }>();
export function rememberStopEntry(cam: CourtCamera, s: MatchState, b: { x: number; y: number }) {
  entry.set(cam,{live:s.live, owner:s.owner, mode:cam.getCameraMode(), x:b.x, y:b.y});
}

// Keep receipt and delivery in athlete-relative screen units. Retain
// the original inbound heading through a turn, including a camera mirror.
interface InboundGrip {
  id: string; owner: number; serial: number; live: number; mode: string;
  possession?: number; faceX: number; faceY: number; x: number; y: number;
}
const inboundGrip = new WeakMap<CourtCamera, InboundGrip>();

function inboundContact(cam: CourtCamera, p: PlayerState, s: MatchState, advance: number, age = 0) {
  const g = inboundGrip.get(cam);
  if (g && g.owner === p.index && g.id === p.id && g.mode === cam.getCameraMode() &&
      g.possession === s.possessionId && ((p.actionSerial - g.serial) & 65535) === advance &&
      s.live >= g.live && Math.abs(s.live - g.live - age) < .085) return g;
}

export function lastInboundGrip(cam: CourtCamera, p: PlayerState, s: MatchState, age = 0) {
  return inboundContact(cam, p, s, 1, age);
}

export function ballPoint(cam: CourtCamera, s: MatchState) {
  if (s.stop) {
    const b = cam.project(s.ballX, s.ballY, s.ballZ);
    b.scale *= ballScale;
    const old = entry.get(cam);
    const t = s.stop.age;
    if (old && old.owner === s.stop.victim && old.mode === cam.getCameraMode() &&
        s.live >= old.live && s.live - old.live < t + .11 && t < .14) {
      const u = clamp(t / .14), k = (1-u)*(1-u)*(1+2*u);
      const origin = cam.project(s.stop.originX, s.stop.originY, s.stop.originZ);
      b.x += (old.x - origin.x) * k;
      b.y += (old.y - origin.y) * k;
    }
    return b;
  }
  watchSecondBoard(cam, s);
  trackOrbital(cam, s);
  const turn = reboundTurn(cam, s, facing);
  const feed = lobPoint(cam,s,ballScale);
  if (feed) return feed;
  const receive = valReceive(cam, s),
    p = s.players[s.owner],
    raw = cam.project(s.ballX, s.ballY, s.ballZ);
  raw.scale *= ballScale;
  if (s.phase === PlayPhase.Pass && p && (p.actionFlags & WebActionFlags.TwoHanded) &&
      (p.actionId === EWebAction.PassLob || p.actionId === EWebAction.JumpPass)) {
    const elapsed = s.playElapsed ?? 1;
    const span = Math.min(.34, (s.playDuration ?? .5) * .8);
    if (elapsed < span) {
      // Translate the start of the native arc to the painted overhead
      // socket. The follow-through must never pull the pass back down.
      const jump = p.actionId === EWebAction.JumpPass;
      const root = cam.project(p.x, p.y, p.z);
      const high = cam.project(p.x, p.y, p.z + 2.15);
      const u = elapsed / span, k = 1 - u*u*(3 - 2*u);
      const size = root.scale * actorScale(p);
      const dir = viewMotion(cam,p.faceX,p.faceY);
      raw.x += (root.x + dir.across * (jump ? 9 : 14) * size - high.x) * k;
      raw.y += (root.y - (jump ? 108 : 105) * size - high.y) * k;
    }
    wristArcs.add(raw);
    return raw;
  }
  if (p && isHelix(s)) {
    const size = actorScale(p);
    return entryBall(cam,s,helixBall(cam,s,raw,size,facing(cam,p).dir),size);
  }
  // Let a flushed ball clear the lip before the breakaway reaches full tilt.
  // Rejoin the simulation's falling ball before the inbound catch.
  if (s.phase === PlayPhase.Inbound) {
    const hit = cam.goalHits[1 - s.team];
    if (hit?.dunk && hit.age < .34) {
      const drop = .51 * ease(hit.age / .115) * (1 - ease((hit.age - .115) / .225));
      const through = cam.project(s.ballX, s.ballY, s.ballZ - drop);
      raw.y = through.y;
    }
  }
  if (p && s.phase === PlayPhase.Carry) {
    const grip = handPoints.get(p);
    if (grip?.cam === cam) return grip.point;
  }
  const take = finishTake(cam, s);
  if (p && take && s.phase === PlayPhase.Shot && !s.rimHit) {
    if (!take.release) {
      const { dir, depth } = facing(cam, p, s);
      const view = depth < -.34 ? 'back' : depth > .33 ? 'front' : 'side';
      const pose = layupPose({ actionId: take.actionId, phase: .72,
        side: take.side, view, airborne: true, z: p.z }, take.style, rimOffset(cam,p,s), dir);
      const [x,y] = pose.grip!;
      take.release = { x:p.x, y:p.y, z:p.z, dx:x * dir * actorScale(p), dy:y * actorScale(p) };
    }
    const r = take.release;
    const start = cam.project(r.x,r.y,r.z);
    start.x += r.dx * start.scale;
    start.y += r.dy * start.scale;
    start.scale *= ballScale;
    if (take.actionId !== 'Floater') return bankShot(cam, s, start, raw);
    // Floaters leave the fingertips high, then join the simulated descent.
    const u = clamp((s.playElapsed ?? 0) / Math.max(.01,s.playDuration ?? .56));
    const rim = cam.project((p.team ? -1 : 1) * (s.courtLen / 2 - s.rimInset), 0, 3.05);
    const lift = (take.style === 'teardrop' ? 1.13 : .72) * 4 * u * (1-u);
    const blend = ease((u-.68)/.31);
    raw.x += (start.x + (rim.x-start.x)*u - raw.x)*(1-blend);
    raw.y += (start.y + (rim.y-start.y)*u - lift*42*raw.scale/ballScale - raw.y)*(1-blend);
    return raw;
  }
  if (p?.actionId === EWebAction.StepBack && s.phase === PlayPhase.Shot && !s.ultimate && !s.blocked && !s.rimHit) {
    const { x, y } = raw;
    const point = stepArc(cam,p,raw,actorOrigin(cam,p,s),actorScale(p),s.playElapsed ?? 1,s.playDuration ?? .9);
    if (p.actionSpan >= 1 && (point.x !== x || point.y !== y)) wristArcs.add(point);
    return point;
  }
  if (p && s.phase === PlayPhase.Shot && broadcastPutback(cam, p, s)) {
    const root = cam.project(p.x, p.y), scale = root.scale * actorScale(p);
    const t = clamp((s.playElapsed ?? 0) / .38), k = 1 - ease(t);
    raw.x += (root.x + facing(cam, p).dir * scale * (20 + 20*t) - raw.x) * k;
    raw.y += (root.y - scale * (122 + 59*t - 25*t*t) - raw.y) * k;
    wristArcs.add(raw);
    return raw;
  }
  if (p?.actionId === EWebAction.HookShot && s.phase === PlayPhase.Shot && (s.playElapsed ?? 1) < .28) {
    const release = 23 / 37;
    const { dir, depth } = facing(cam, p);
    const view = depth < -.34 ? 'back' : depth > .33 ? 'front' : 'side';
    const pose = jumpHook({ actionId: 'HookShot', phase: release, side: p.actionSide, view, airborne: true, z: 0 });
    const origin = hookOrigins.get(cam);
    const v = cam.lens.matrixWorld.elements;
    const [x,y] = origin?.index === p.index && origin.possession === s.possessionId && origin.mode === cam.getCameraMode() &&
      Math.abs(s.live - (s.playElapsed ?? 0) - origin.time) < .05
      ? [dir * (v[0]*origin.x + v[2]*origin.z), origin.y] : gripPoint(pose, view, true);
    const root = cam.project(p.x, p.y);
    const scale = root.scale * actorScale(p);
    // The ordinary layup arc starts below this extended wrist. Keep rising
    // until it catches up, then hand off before the follow-through ends.
    const t = s.playElapsed! / .28;
    raw.x += (root.x + x * dir * scale - raw.x) * (1 - t);
    const arc = root.y + (y - hookLift(release) - 11 * t + 3 * t * t) * scale;
    raw.y += (arc - raw.y) * (1 - ease(clamp((t - .72) / .28)));
    // This branch already supplies a wrist path, including the fallback
    // before the first actor pass. Skip the generic jumper displacement.
    wristArcs.add(raw);
    return raw;
  }
  if (p && orbitalShot(s) && s.playApex && s.playElapsed != null) {
    const age = s.playElapsed - s.playApex;
    if (age >= .23) return raw;
    const root = cam.project(p.x, p.y, age <= 0 ? p.z : 1.5);
    const size = root.scale * actorScale(p);
    const u = ease(s.playElapsed / s.playApex);
    const x = root.x + facing(cam,p).dir * size * (-18 + 13*u);
    const y = root.y - size * (69 + 37*u);
    if (age <= 0) return { x, y, scale: root.scale * ballScale };
    // Carry the release offset onto the simulated arc without losing velocity.
    const socket = cam.project(p.x, p.y, 3.7);
    const weight = 1 - ease(age / .23);
    raw.x += (x - socket.x) * weight;
    raw.y += (y - socket.y) * weight;
    raw.scale += (root.scale - socket.scale) * ballScale * weight;
    return raw;
  }
  if (s.phase === PlayPhase.Loose && s.ballZ < 0.6) {
    // The ink ball is larger than the physical sphere. Put its bottom on the
    // shadow at contact and taper the offset out as it rebounds.
    const floor = cam.project(s.ballX, s.ballY, 0);
    const contact = cam.project(s.ballX, s.ballY, 0.12);
    raw.y += (floor.y - contact.y - 11 * ballScale * contact.scale) * clamp((0.6 - s.ballZ) / 0.48);
  }
  if (s.phase === PlayPhase.Loose && s.blocked && (s.playElapsed ?? 1) < .24) return swatPoint(cam, s, raw);
  if (p && s.phase === PlayPhase.Shot && (p.actionId === EWebAction.Jumper || p.actionId === EWebAction.Fadeaway) && !s.ultimate && !s.blocked && !s.rimHit) {
    const aim = facing(cam,p);
    const point = jumperArc(p,s,raw,actorOrigin(cam,p,s),actorScale(p),aim,jumperView(cam,p,s,aim.depth),cam);
    if (point !== raw) wristArcs.add(point);
    return point;
  }
  if (!p || !attached(s)) return raw;
  const root = actorOrigin(cam, p, s),
    scale = root.scale * actorScale(p),
    { dir, across, depth } = facing(cam, p);
  let x = 31,
    y = -11 * ballScale / actorScale(p) - clamp((s.ballZ - 0.12) / 0.9) * 32;
  const relayPose=relayLoad(s);
  const handle=ultimateHandle(s,11*ballScale/actorScale(p));
  if (relayPose) {
    ({ x, y } = relayPose);
  } else if (handle && handle.weight===1) {
    x=handle.x;
    y=handle.y;
  } else if (driveTell(s)) {
    const { lift, drive } = gatherBeats(s);
    x = 19 - 13 * lift + 10 * drive;
    y = -59 - 36 * lift + (p.ultName === 'Shooting Star' ? 14 : 9) * drive;
  } else if (s.phase === PlayPhase.Tell && orbitalGrip(s)) {
    x = -18;
    y = -69;
    const pickup = orbitalCatch(cam, s);
    if (pickup) {
      const u = clamp(pickup.age / .29), start = Math.min(-18, pickup.height);
      x = 31 - 49 * (u * u * (3 - 2 * u));
      y = start + (-69 - start) * (1 - (1 - u) ** 1.75);
    }
  } else if (receive) {
    ({ x, y } = receiveSocket(receive, s, across, dir, y));
    const from = receive.incoming;
    if (from && p.actionSerial === from.serial && from.mode === cam.getCameraMode()) {
      const last = cam.project(...from.point);
      const duration = from.mode === '2k' ? .14 : .10;
      const weight = Math.max(0, 1-(s.live-receive.start)/duration)**1.5;
      x += (Math.max(4,Math.min(25,(last.x-root.x)/scale*dir))-x)*weight;
      y += (Math.max(-65,Math.min(-49,(last.y-root.y)/scale))-y)*weight;
    }
  } else if (s.phase === PlayPhase.Carry && p.actionId === EWebAction.ReboundGrab && !p.hold && !p.lay) {
    // The bridge starts the secured board at the jump apex with .54s left.
    const age = p.actionAge - (p.actionSpan - .54);
    const tuck = ease((age - .04) / .19), drop = ease((age - .31) / .23);
    const high = 61 + 26 * ease(p.z / .52) * (1 - tuck);
    x = (19 - 6 * tuck) * (1 - drop) + x * drop;
    y = -high * (1 - drop) + y * drop;
  } else if (s.phase === PlayPhase.Carry && p.actionId === EWebAction.CatchBall && !p.hold && !p.lay) {
    // deliveryPose anticipates contact by .165 s. Receive in the open
    // palms first, then carry the ball out to the first dribble pocket.
    const release = ease((p.actionAge - .165) / Math.max(.06, Math.min(.19, p.actionSpan - .165)));
    const extension = ease((Math.abs(across) - .65) / .33);
    x = 24 * extension * (1 - release) + x * release;
    y = -61 * (1 - release) + y * release;
    // Settle only the slow two-handed inbound. Keep a moving pickup
    // on its existing dribble clock even while the catch label remains.
    const weight = 1 - ease((Math.hypot(p.vx, p.vy) - .65) / .85);
    if (weight && p.actionPartner < 0 && p.index === s.owner && p.team === s.team &&
        (p.actionFlags & WebActionFlags.ContactActive) && (p.actionFlags & WebActionFlags.TwoHanded) &&
        !p.air && !p.down && !p.stun && !p.crossAge && p.z <= .04 &&
        !s.ultimate && !s.oop && !s.blocked && !s.rimHit) {
      const from = inboundContact(cam, p, s, 0) ?? p;
      const received = viewMotion(cam, from.faceX, from.faceY);
      const start = received.across;
      const reach = 24 * Math.sign(start) * ease((Math.abs(start) - .65) / .33);
      const close = ease((p.actionAge - .165) / .145);
      // A look down court can reverse before the pass. Retain the
      // incoming shoulder until the next action commits the hands.
      const pocket = 11 * start + 3 * across;
      x += ((reach * (1-close) + pocket * close) * dir - x) * weight;
      y += (-61 + (9 + 1.8 * received.depth + .6 * depth) * close - y) * weight;
      inboundGrip.set(cam, { id: p.id, owner: p.index, serial: p.actionSerial, mode: cam.getCameraMode(),
        live: s.live, possession: s.possessionId, faceX: from.faceX, faceY: from.faceY, x: x * dir, y });
    }
  } else if (s.phase === PlayPhase.Dunk) {
    const f = dunkFrame(s);
    if (f) {
      const rim = cam.project((s.team ? -1 : 1) * (s.courtLen / 2 - s.rimInset), 0, 3.05);
      const lock = ease((f.t - (s.dunkClip === 'PartnerMonsterDunk' ? .676 : .63)) /
        (s.dunkClip === 'PartnerMonsterDunk' ? .044 : .09));
      let reachX = root.x + dir * scale * (handle ? f.x+(handle.x-f.x)*handle.weight : f.x);
      let reachY = root.y + scale * (handle ? f.hip+f.y+(handle.y-f.hip-f.y)*handle.weight : f.hip+f.y);
      const grip = loadTom(cam, p, s, dir);
      if (grip) {
        const t = grip.u;
        reachX = root.x + scale * dir * grip.x * (1-t) + (reachX-root.x) * t;
        reachY = root.y + scale * grip.y * (1-t) + (reachY-root.y) * t;
      }
      const swat = swatRise(cam, s, root, scale, reachX, reachY);
      if (swat) { reachX = swat.x; reachY = swat.y; }
      const catchAt = s.dunkCatch ?? 0;
      const now = s.playElapsed!;
      if (s.dunkClip === 'PartnerMonsterDunk' && now < catchAt && catchAt > lob) {
        const mate = partner(s);
        if (mate) {
          const feed = relaySocket(cam, mate, now);
          const outbound = now < relay;
          const u = outbound ? clamp((now-sling)/(relay-sling)) : clamp((now-lob)/(catchAt-lob));
          const onVal = outbound ? 1-u : u;
          const radiusScale = feed.scale + (root.scale*ballScale-feed.scale)*onVal;
          // The partner cups the ball before lifting into a high return arc.
          // Both flights resolve exactly to the corresponding live palm.
          return {
            x: feed.x + (reachX-feed.x)*onVal,
            y: feed.y + (reachY-feed.y)*onVal - 4*u*(1-u)*radiusScale*(outbound ? 8 : 56),
            scale: radiusScale,
          };
        }
      }
      // Bring ordinary lobs down from above the receiver's forehead.
      const lobCatch = catchAt > 0 && !s.ultimate && p.actionId === EWebAction.Dunk_AlleyOop &&
        cam.getCameraMode() === 'sideline';
      const u = lobCatch ? clamp(1 + (now - catchAt) / .55) : 0;
      const gather = catchAt ? ease(1 + (now - catchAt) / (lobCatch ? .37 : .12)) : 1;
      return {
        x: raw.x * (1-gather) + gather * (reachX + (rim.x-reachX)*lock),
        y: raw.y * (1-gather) - 4*u*(1-u)*32*root.scale + gather * (reachY + (rim.y-reachY)*lock
          - 15 * root.scale * lock * ease((s.playDuration! - now) / .145)),
        scale: root.scale * ballScale,
      };
    }
    const t = clamp(p.z / 0.81);
    // Lift outside the face, wind behind the crown, then snap down to the rim.
    x = 41 - 83 * Math.sin(Math.PI * clamp((t - 0.23) / 0.58));
    y = -55 - 83 * clamp(t / 0.35);
    if (t > 0.81) {
      const blend = clamp((t - 0.81) / 0.19);
      x += (((raw.x - root.x) * dir) / scale - x) * blend;
      y += ((raw.y - root.y) / scale - y) * blend;
    }
  } else if (p.lay > 0 || p.hold > 0 || s.phase === PlayPhase.Tell) {
    const lift = clamp(p.z * 1.7 + Math.max(0, p.hold - 0.1) * 2.7);
    y = -49 - 66 * lift;
    x = 41 - 6 * lift;
    if (p.actionId === EWebAction.StepBack && p.actionSpan >= 1 && s.phase === PlayPhase.Carry &&
        !s.ultimate && !p.lay && p.hold > 0 && p.actionAge < .83) {
      const size = actorScale(p);
      ({ x, y } = retreatPocket(cam, s, p, entry.get(cam), size, dir, 11 * ballScale / size, depth));
    }
  } else {
    const path = handlePath(cam, p, s);
    if (path) ({ x, y } = path);
    else if (p.crossAge > 0) {
      x = 32 * Math.cos(p.crossAge * 13);
      y = Math.max(y, -28);
    } else if (turn !== undefined) x *= turn;
  }
  if (p.id === 'dani_reyes') [x, y] = betweenBounce(cam, p, s) ?? [x, y];
  const acrossX = p.id === 'camille_laurent' ? postPocket(cam, p, s, x*dir)
    : p.id === 'mina_takahashi' ? boardPocket(cam, p, s, x*dir, across, depth) : x*dir;
  return { x: root.x + acrossX * scale, y: root.y + y * scale, scale: root.scale * ballScale };
}

// Attached balls are painted with their owner, free balls with their trail.
// Share the VFX sample without modifying simulation snapshots or advancing on redraw.
export const ballMotion = new WeakMap<MatchState, { angle: number; impact: number }>();

// Draw under the ink so the white rim follows the bounce and sprite depth.
export function ballHalo(c: Ctx, outerRadius: number) {
  c.beginPath();
  c.arc(0, 0, outerRadius, 0, Math.PI * 2);
  c.strokeStyle = '#FFFFFF30';
  c.lineWidth = 4;
  c.stroke();
  c.strokeStyle = '#FFFFFFAB';
  c.lineWidth = 2;
  c.stroke();
}

export function basketball(c: Ctx, cam: CourtCamera, s: MatchState, b = ballPoint(cam, s)) {
  const motion = ballMotion.get(s);
  const squish = valReceive(cam, s) ? 0 : clamp((0.22 - s.ballZ) / 0.1) * (motion?.impact ?? 1);
  c.save();
  // Squash about the lower pole to keep the contact patch planted.
  c.translate(b.x, b.y + b.scale * 11 * squish * 0.16);
  c.scale(b.scale * (1 + squish * 0.14), b.scale * (1 - squish * 0.16));
  c.lineJoin = 'round';
  ballHalo(c, 11 + .82 / 2);
  oval(c, 0, 0, 11, 11, '#DF7435');
  shape(c, 'M-10.81 2A11 11 0 0 0 10.25 -4Q5 6 -4 5L-3 6Q-8 5 -10.81 2Z', '#A74625');
  shape(c, 'M-8 -6Q-2 -13 6 -8Q1 -8 -2 -5L-1 -6Q-5 -4 -8 -2Z', '#FA9D51');
  shape(c, 'M2 -10.8A11 11 0 0 1 10.96 1Q9 -7 2 -10.8Z', '#FFE3A3');
  c.save();
  c.rotate(motion?.angle ?? s.live * 9);
  shape(c, 'M-11 0Q0 -3 11 0M0 -11Q-4 1 0 11M-7.8 -7.8Q.5 0 -7.8 7.8M7.8 -7.8Q-3 0 7.8 7.8', '', .54, '#411D1D');
  c.restore();
  oval(c, -4.5, -7.2, 1.65, .48, '#FFE6BC', 0, -.58);
  oval(c, 0, 0, 11, 11, '', .82);
  if (s.ultimate && s.phase !== PlayPhase.Dunk && !driveTell(s) && !hasOrbitalThree(s.players[s.owner]?.ultName))
    shape(c, 'M-11 -4Q-6 -14 5 -10', '', 2, gold);
  c.restore();
}
