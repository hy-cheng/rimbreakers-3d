import { bodyView, dribblePlane, type BodyView } from './playerProjection';
import { recordDribbleTurn } from './dribbleHands';
import { profileInset } from './profileSockets';
import { armLane, lateralSocket, shieldDribble } from './dribbleSocket';
import { runningGuard } from './runningGuard';
import { runSupport } from './offBallRun';
import { directChestActive } from './moves/directChest';
import { dribbleTransfer } from './articulation';
import { rememberSprint } from './sprintEntry';
import { authoredPocket, keepShieldGuide } from './moves/preThrow';
import { EWebAction, PlayPhase, WebActionFlags, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { Motion, Pose } from '../cartoonRig';
import type { Arm, Joint, Balance } from './body';
import { lowWrapEntry, actorScale, ballPoint, bindGrip, ballScale } from './ball';
import { skillForm } from './skillForm';
import { clamp } from './ink';

// Keep the two paint passes on the same pocket even when the input was cloned.
export function repeatMovingDribble(cam: CourtCamera, p: PlayerState, s: MatchState) {
  if (p.index === s.owner && p.actionId === EWebAction.CatchBall &&
      cam.getCameraMode() === '2k' && s.phase === PlayPhase.Carry && p.actionPhase > .75)
    receipts.set(cam, { id: p.id, serial: p.actionSerial, time: s.live });
  const repeated = beforeExit(cam,p,s); if (repeated) return repeated;
  const crossing = beforeCarry(cam, p, s); if (crossing) return crossing;
  const handoff = keepPickup(cam, p, s);
  if (handoff) return handoff;
  return retryPush(cam, p, s);
}

// A stationary shield keeps the live dribble on the outside hip. Redirects
// share this action ID, so require actual pressure and an extended pocket.
function highShield(p: PlayerState, s: MatchState, profileDir?: number, rear = false) {
  if (p.actionId !== EWebAction.BallProtect ||
      s.ballZ <= .74 || Math.hypot(p.vx, p.vy) >= .01) return false;
  const tier = skillForm(p).handle;
  if (tier !== 1 && !(rear && tier === 0)) return false;
  const lateral = (s.ballY - p.y) * p.faceX - (s.ballX - p.x) * p.faceY;
  // Only the outside pocket leaves the profile guide free to guard the ribs.
  if (profileDir != null && lateral * profileDir > -.36) return false;
  return Math.abs(lateral) > .34 && s.players.some(q => q.team !== p.team && !q.down &&
    Math.hypot(q.x - p.x, q.y - p.y) <= 1.05);
}

export function rearShield(p: PlayerState, s: MatchState) {
  return highShield(p, s, undefined, true);
}

export function movingDribble(cam: CourtCamera, p: PlayerState, s: MatchState, m: Motion, joint: Joint, balance: Balance) {
  if (s.owner !== p.index) return;

  if (cam.getCameraMode()==='sideline' && s.phase===PlayPhase.Carry && p.actionId===EWebAction.CatchBall && m.pose?.action==='catch' && m.pose.view==='back' && m.pose.ballX!=null && m.pose.ballY!=null)
    rearCatch.set(cam,{id:p.id, serial:p.actionSerial,time:s.live, prior:m.pose});
  if (cam.getCameraMode() === '2k' && m.pose?.view === 'side' && m.pose.ballX != null && s.phase === PlayPhase.Carry &&
      p.pose.startsWith('OB_Behind_') && p.actionPhase > .65 && !s.ultimate && !s.blocked && !s.freeze)
    lastWrap.set(cam,{ id:p.id, serial:p.actionSerial, time:s.live, prior:m.pose });
  if (cam.getCameraMode() === '2k' && m.pose?.view === 'back' && m.pose.ballX != null && s.phase === PlayPhase.Carry &&
      !s.ultimate && !s.blocked && !s.freeze && !s.paused && !s.oop &&
      ((p.actionId === EWebAction.Dribble && p.crossAge && p.pose.startsWith('Fumble_') && m.pose.action === 'cross') ||
       (p.pose.startsWith('OB_Behind_') && p.actionPhase > .65)))
    rearWrap.set(cam, { id:p.id, time:s.live, prior:m.pose,
      serial:p.actionId === EWebAction.Dribble ? p.actionSerial : (p.actionSerial + 1) & 65535 });
  if (shieldDribble(p)) shieldRise.delete(cam);
  else riseFromShield(cam, p, s, m.pose);
  if (exits.has(cam)) return pocketExit(cam,p,s,m,joint,balance);
  if (carries.has(cam)) return carryEntry(cam, p, s, m, joint, balance);
  if (p.actionId === EWebAction.PassChest && s.phase === PlayPhase.Pass) return directFollow(cam, p, s, m, joint, balance);
  if (p.actionId === EWebAction.PassChest) return pickupPass(cam, p, s, m, joint, balance);
  // A protected bounce can cross the running line before the ordinary
  // dribble resumes. Use the measured lateral socket through that turn.
  if (p.actionId !== EWebAction.Dribble && !shieldDribble(p)) {
    if (p.actionId !== EWebAction.BallProtect || !m.pose) return;
    const rear = m.pose.view === 'back' &&
      ((cam.getCameraMode() === '2k' && skillForm(p).handle === 0) || highShield(p, s));
    const profile = m.pose.view === 'side' && cam.getCameraMode() === 'sideline' && highShield(p, s, m.pose.dir);
    if (!rear && !profile) return;
  }
  pickups.delete(cam);
  return speedPush(cam, p, s, m, joint, balance);
}

const lastWrap = new WeakMap<CourtCamera, { id:string; serial:number; time:number; prior:Pose }>();
const rearWrap = new WeakMap<CourtCamera, { id:string; serial:number; time:number; prior:Pose }>();
const rearCatch = new WeakMap<CourtCamera,{id:string;serial:number;time:number;prior:Pose}>();
export const rearDribblePose=new WeakMap<object,Pose>();
interface PocketView { body: BodyView; shift: number; ground: number }
interface Push {
  pocket?: PocketView;
  shieldStart?: number;
  index: number; id: string; mode: string; time: number; serial: number; age: number; z: number;
  forward: number; dir: number; view: Pose['view'];
  bounce?: { x:number; y:number; vx:number; vy:number; lead:number; impact:number; span:number; braced?:boolean };
  turn?: { pocket?: PocketView; receipt?:boolean; at: number; prior: Pose; gap?: number; shoulder?:number }; base?: Pose; draw?: Motion; weight: number;
}
const drives = new WeakMap<CourtCamera, Push>();
const receipts = new WeakMap<CourtCamera, { id: string; serial: number; time: number }>();

function ordinary(p: PlayerState, s: MatchState) {
  return (p.actionId === EWebAction.Dribble || p.actionId === EWebAction.BallProtect) && s.phase === PlayPhase.Carry && !s.freeze && !s.paused &&
    !s.blocked && !s.ultimate && !s.oop && !p.stun && !p.down && !p.z && !p.air && !p.crossAge && !p.hold && !p.lay;
}
function retryPush(cam: CourtCamera, p: PlayerState, s: MatchState) {
  const old = drives.get(cam);
  if (!old) return;
  const owner = s.players[s.owner];
  if (old.index !== s.owner || old.id !== owner?.id || old.mode !== cam.getCameraMode() ||
    s.live < old.time || s.live - old.time > .08 || !ordinary(owner, s)) {
    drives.delete(cam);
    return;
  }
  if (old.index !== p.index || old.time !== s.live) return;
  const q = old.draw?.pose;
  if (old.serial !== p.actionSerial || old.age !== p.actionAge || old.z !== s.ballZ || !q || q.ballX == null || q.ballY == null) {
    drives.delete(cam);
    return;
  }
  // The lens can move between two draws of the same grounded push.
  // Reproject the root without advancing either arm or the bounce.
  const root = cam.project(p.x, p.y, p.z);
  q.x = root.x;
  q.y = root.y;
  q.scale = root.scale * actorScale(p);
  bindGrip(cam, p, q, [q.ballX, q.ballY]);
  return old.draw;
}
function smooth(x: number) { const t = clamp(x); return t * t * (3 - 2 * t); }

function speedPush(cam: CourtCamera, p: PlayerState, s: MatchState, m: Motion, joint: Joint, balance: Balance) {
  const a = m.pose;
  const old = drives.get(cam);
  drives.delete(cam);
  if (!ordinary(p, s) || !a?.illustrated || a.grip || a.transfer || a.action !== 'dribble' ||
    a.modifier !== 'none' || a.special || a.ballX == null || a.ballY == null || Math.abs(a.ballX) < 20 || Math.abs(a.ballX) > 36) return;
  const speed = Math.hypot(p.vx, p.vy);
  const tier = skillForm(p).handle;
  const pace = clamp((speed - 3.25) / 1.25);

  const d: Push = old ?? {
    index: p.index, id: p.id, mode: cam.getCameraMode(), time: s.live, serial: p.actionSerial,
    age: p.actionAge, z: s.ballZ, forward: 0, dir: a.dir, view: a.view, weight: 0
  };
  // A continuous push already has a guard arm. Only unfold a fresh pose.
  const brace = shieldDribble(p);
  const bounce = p.actionId === EWebAction.Dribble || brace;
  if (!brace && p.actionId === EWebAction.BallProtect && tier === 0) d.shieldStart ??= old?.draw ? s.live - .085 : s.live;
  else d.shieldStart = undefined;
  const unfold = d.shieldStart == null ? 1 : smooth((s.live - d.shieldStart + .012) / .085);
  const dt = old ? s.live - d.time : 0;
  const delta = (p.actionSerial - d.serial) & 65535;
  if (delta > 1) return;
  const plain = bounce && a.wrapAge == null;
  const swapSlots = plain && !!d.pocket && (d.view === 'back') !== (a.view === 'back');
  if (d.dir !== a.dir || d.view !== a.view) {
    const prior = d.draw?.pose;
    if (!prior || prior.ballX == null) return;
    // The rear boundary swaps both sleeves. Carry the last signed
    // clavicle span, including a turn interrupted before it settles.
    const pending = prior.dribbleShoulder?.guard == null ? prior.dribbleShoulder : undefined;
    const span = (8.6 - 6 * profileInset(prior)) * prior.twist;
    const from = pending ? span + (pending.from - span) * pending.weight : span;
    const shoulder = plain && d.pocket && (swapSlots || pending)
      ? from * (swapSlots ? -1 : 1) : undefined;
    d.turn = { at: d.time, prior, pocket: d.pocket, shoulder };
    d.dir = a.dir;
    d.view = a.view;
  }
  // Unfold the same pocket through the first bounce after a rear catch.
  const entry = rearCatch.get(cam);
  rearCatch.delete(cam);
  if (!old && entry?.id===p.id && p.actionId===EWebAction.Dribble && d.mode==='sideline' &&
      ((p.actionSerial-entry.serial)&65535)===1 && s.live>entry.time && s.live-entry.time<.085 &&
      a.view==='back' && entry.prior.dir===a.dir && (entry.prior.ballX ?? 0) * a.dir * ((s.ballY-p.y)*p.faceX-(s.ballX-p.x)*p.faceY)<-5)
    d.turn={at:entry.time, prior:entry.prior,receipt:true};
  // A skipped profile dribble leaves no ordinary push to turn from. Use the
  // last visible wrap, allowing at most one 15 Hz interval of elapsed blend.
  const wrap = lastWrap.get(cam);
  lastWrap.delete(cam);
  if (!old && wrap?.id === p.id && d.mode === '2k' && p.actionId === EWebAction.Dribble &&
      ((p.actionSerial-wrap.serial)&65535) === 1 && s.live > wrap.time && s.live-wrap.time < .15 &&
      a.view === 'back' && wrap.prior.dir === a.dir)
    d.turn = { at:Math.max(wrap.time,s.live-1/15), prior:wrap.prior };
  // If the last crossover drawing was skipped, the visible grip is from
  // the preceding wrap. Keep the same hand through either transition.
  const rear = rearWrap.get(cam);
  rearWrap.delete(cam);
  if (!old && rear?.id === p.id && d.mode === '2k' && p.actionId === EWebAction.Dribble &&
      p.pose.startsWith('Fumble_') && p.actionSerial === rear.serial &&
      s.live > rear.time && s.live-rear.time < .08 &&
      a.view === 'back' && rear.prior.dir === a.dir && (rear.prior.ballX ?? 0) * a.dir * ((s.ballY-p.y)*p.faceX-(s.ballX-p.x)*p.faceY) > 7)
    d.turn = {at:rear.time, prior:rear.prior, receipt:true};
  const turn = d.turn;
  if (turn) turn.gap ??= s.live - turn.at;
  const roll = turn ? smooth((s.live - turn.at) / (turn.receipt ? .135 : .2)) : 1;
  if (roll >= 1) d.turn = undefined;
  // CarryBounce::FBeat interpolates the two 36 cm lateral sockets.
  // Its signed offset is continuous across the floor. Map physical right
  // to the same local arm used by the illustrated sleeve, in either view.
  const lateral = lateralSocket(p, s);
  const hand = armLane(clamp(lateral / .36, -1, 1), a);
  d.weight += clamp(pace - d.weight, -dt * 5, dt * 7);

  // Protect the pocket with a tighter push when traffic closes in.
  let space = 3.4;
  for (const v of s.players) {
    if (v.team !== p.team && !v.down && !v.stun) space = Math.min(space, Math.hypot(v.x - p.x, v.y - p.y));
  }
  const runway = smooth((space - 1.85) / 1.55);
  const burst = (m.burst ?? 0) * d.weight;
  // Bring the bounce back under the hand on the approach to the rim.
  // A gather can interrupt any part of this beat, even on the way down.
  const rimX = s.courtLen * .5 - s.rimInset;
  const rimDx = Math.sign(p.x) * rimX - p.x;
  const toRim = Math.hypot(rimDx, p.y);
  const approach = smooth((5.9 - toRim) / 2.2) * smooth((rimDx * p.vx - p.y * p.vy) / 9);
  const drive = burst * runway * (1 - approach);
  const lead = pace * (.47 + .34 * (a.turboWeight ?? 0)) * (.45 + .55 * runway) * (1 - .72 * burst * approach) + .35 * drive;
  d.forward += clamp(lead - d.forward, -dt * 3, dt * 5);
  // Follow the actual height and impact beat. A duplicated visual bounce
  // can put the ball on the floor while a gather already expects it high.
  const height = clamp((s.ballZ - .12) / .9);
  const radius = 11 * ballScale / (actorScale(p) * (1 - a.squish));
  // Broad, exposed chest-high pocket versus a protected thigh-high one.
  const lift = tier === 0 ? 42 : 26;
  const ballY = tier === 1 ? a.ballY : -radius - height * lift;
  const profile = a.view === 'side';
  const root = cam.project(p.x, p.y, 0);
  // Reserve the free part of the bounce for forward travel.
  // A brace stops the body, not the last release. Only that push can
  // keep its pre-contact lead through the floor and into the catching hand.
  // The action clock during a brace belongs to the body, never the ball.
  if (brace && d.bounce) d.bounce.braced = true;
  const incoming = d.bounce?.braced ? d.bounce : undefined;
  const beat = incoming ? (s.live - incoming.impact) / incoming.span : p.actionPhase;
  const catchAt = .36;
  const seconds = p.actionSpan * catchAt;
  // The running arm folds back as the ball rises. Use only the portion
  // of the stride the palm can cover before braking starts at phase .16.
  const reach = Math.min(d.forward * (tier === 2 ? .42 + .36 * drive : 1), speed * seconds * .30);
  const ux = p.vx / Math.max(.01,speed), uy = p.vy / Math.max(.01,speed);
  let aheadX = 0, aheadY = 0;
  if (!brace && !incoming && beat >= 1 - catchAt) {
    const extension = reach * (1 - smooth((1 - beat) / catchAt));
    // A cut after release cannot reverse an airborne push.
    const flight = plain && d.pocket && d.bounce?.lead ? d.bounce : undefined;
    const vx = flight?.vx ?? ux, vy = flight?.vy ?? uy;
    aheadX = vx * extension;
    aheadY = vy * extension;
    d.bounce = { x:p.x, y:p.y, vx, vy, lead:extension,
      impact:s.live + (1 - beat) * p.actionSpan, span:p.actionSpan };
  } else if (beat < catchAt && d.bounce) {
    const b = d.bounce;
    const traveled = (p.x-b.x)*b.vx + (p.y-b.y)*b.vy;
    const remaining = Math.min(b.lead * (1 - smooth(beat / catchAt)), Math.max(0,b.lead-.55*traveled));
    if (!incoming) {
      b.impact = s.live - beat * p.actionSpan;
      b.span = p.actionSpan;
    }
    aheadX = b.vx * remaining;
    aheadY = b.vy * remaining;
  } else d.bounce = undefined;
  const mark = cam.project(p.x + aheadX, p.y + aheadY, 0);
  const dx = (mark.x - root.x) * a.dir / (a.scale * (1 + .6 * a.squish));
  const dy = (mark.y - root.y) / (a.scale * (1 - a.squish));
  // In Action Cam keep the rebound just outside the hip. The forward
  // push belongs to the free bounce, not the lateral reach of the arm.
  const compact = d.mode === '2k';
  const receipt = compact && receipts.get(cam);
  const settle = receipt && receipt.id === p.id && ((p.actionSerial - receipt.serial) & 65535) === 1 &&
    s.live >= receipt.time ? 1 - smooth((s.live - receipt.time) / .12) : 0;
  const wide = Math.abs(a.ballX) + (tier === 0 ? 6 - 3 * height : tier === 2 ? -5 : 0)
    + (profile ? 4 * drive : 0);
  // Project the bounce toward the running line. Keep clearance for the
  // leading knee in profile, where lateral travel projects into depth.
  const inward = compact && !profile && bounce;
  const hip = (inward ? 18.5 - 2 * (1 - height) : 23 + 1.5 * (1 - height)) +
    (tier === 0 ? 1 : tier === 2 ? -2 : 0) + (profile ? 2 + 2 * burst : 0);
  const width = compact ? hip + (wide - hip) * settle : wide;
  const separation = compact ? 2 : 4.7;
  const pushX = compact ? dx * .65 : dx;
  const body = plain
    ? bodyView(cam,p,a.dir,a.scale/root.scale,0) : undefined;
  const plane = body && dribblePlane(body, clamp(lateral/.36,-1,1),height);
  const oldPocket = profile ? width-separation*(1-hand) : width*hand;
  const pocket = plane ? plane.x + (oldPocket-plane.x)*settle : oldPocket;
  const pocketX = pocket + pushX;
  // Evaluate the live lane through both body angles. Carry the unfinished
  // offset if the player turns again before the first turn has settled.
  const prior = plain && turn?.pocket;
  const from = prior && plane && dribblePlane(prior.body, clamp(lateral/.36,-1,1), height);
  const startX = turn && (from && prior ? (from.x + prior.shift) * turn.prior.dir * a.dir + pushX
    : turn.prior.ballX! * turn.prior.dir * a.dir);
  const x = startX != null ? startX * (1 - roll) + pocketX * roll : pocketX;
  const ground = from && prior && plane ? (from.ground + prior.ground) * (1 - roll) + plane.ground * roll : plane?.ground ?? 0;
  d.pocket = body && plane && { body, shift:x - pushX - plane.x, ground:ground - plane.ground };
  const y = ballY + dy + ground*(1-height)*(1-settle);
  const q = d.base === a && d.draw?.pose || { ...a };
  if (a !== d.base) {
    dribbleTransfer(q, p, s, hand, d.weight);
    if (q.spine && q.spine !== a.spine && q.spine.height != null) {
      const drop = (1 - q.spine.height) * .55 * Math.cos(m.runPhase);
      q.spine.slope = (q.spine.slope ?? 0) + drop;
    }
  }
  if (q.dribbleShoulder) q.dribbleShoulder = undefined;
  if (plain && turn?.shoulder != null && roll < 1 && !a.receiveLook && !a.turnLook && !a.boardTurn) {
    if (a.shirtYaw == null) q.dribbleShoulder = { from:turn.shoulder, weight:1-roll };
    // The positive sleeve carries the far hand in profile. Keep its
    // opposite guard near as the slots exchange. Leave a far guard
    // behind the shirt and release this correction at the hand change.
    else if (p.actionId === EWebAction.Dribble && !p.crossAge && a.view === 'back' &&
        turn.prior.view === 'side' && turn.prior.dir === a.dir && turn.prior.dribbleSide === 1 && hand < 0) {
      q.dribbleShoulder = { from:turn.shoulder, weight:(1-roll)*smooth(Math.abs(hand)/.28),
        guard:turn.prior.dribbleSide };
    }
  }
  const contact = inward ? smooth((height - .32) / .46) * (1 - settle) : 0;
  const arm = (side: -1 | 1): Arm => {
    const [sx, sy] = joint(q, 8.6 * side, -22);
    const b: Arm = [...(side === 1 ? a.rear : a.front)];
    // At contact the wrist sits just outside the crown. Release the ball
    // before folding the hand back instead of pulling it up from inside.
    const oldReach = profile ? width - (side === 1 ? 5 : compact ? 9 : 14) : side * (width - 5 + 7 * contact);
    // The high wrist sits on the near edge of the projected ball. As the
    // ball drops, the hand lets go instead of reaching after the floor.
    const offset = body ? -2.4*body.f[0] + 1.8*body.side[0]*side*a.dir*(a.view==='back'?1:-1) : 0;
    const reach = plane ? plane.x+offset + (oldReach-plane.x-offset)*settle : oldReach;
    const amt = (1 + side * hand) * .5;
    // Stop reaching once the ball leaves the fingers. The loose handler's
    // shoulder pulls back early. The quick wrist follows the push, then
    // folds up into the return, staying over the ball at both apices.
    const released = 1 - smooth((height - .35) / .5);
    const retract = tier === 0 ? 7 * released : 0;
    // During a brace, use the measured upstroke or downstroke for the
    // quick wrist. The reaction phase carries no information about height.
    const pulse = brace ? Math.sign(s.ballZ - d.z) * smooth((s.ballZ - .135) / .63)
      : Math.sin(2 * Math.PI * beat);
    const snap = tier === 2 ? -2.2 * pulse * released : 0;
    const wx = reach + clamp(pushX * .40, -5, 6) - (profile ? 1 : side) * retract;
    const wy = Math.min(a.hip + 6, ballY - radius + 1.65) + clamp(dy * .4, -3, 3) + snap - retract * .45;
    const active: Arm = [(sx + wx) * .5 - (profile ? 4 : side * 3.5), (sy + wy) * .5 + 6, wx, wy, 'open', 0];
    if (compact) {
      // Keep the elbow behind the palm in profile and outside the ribs
      // head-on. Let it extend on the downswing and fold on the return.
      active[0] = (sx + wx) * .5 - (profile ? 5 : side * 7);
      active[1] = (sy + wy) * .5 + 6 + 3 * height;
    }
    const free: Arm = [profile ? -9 : sx + side * 7, sy + 14, profile ? 4 : side * 12, sy + 19, 'open', 0];
    // Follow the same stride as the hips when the free arm is released.
    // Keep the guard up in traffic and the catching hand open at impact.
    const recovery = d.weight * smooth((space - 1.85) / .65) * (1 - amt);
    const swing = side * Math.cos(m.runPhase - .18) * recovery;
    free[0] += (profile ? 8 : -side * 3) * swing;
    free[1] -= 3 * recovery;
    free[2] += (profile ? 12 : -side * 4) * swing;
    free[3] -= 6 * swing;
    // Keep the pumping hand off the high pocket when it swings forward.
    if (profile) free[2] -= 9 * Math.max(0, swing) * (1-hand)*.5;
    // Drive the free elbow back as the opposite knee comes through.
    // Shorten the swing in traffic and open the hand before a transfer.
    if (burst > 0) {
      const pump = side * Math.cos(m.runPhase - .12);
      const weight = burst * (.48 + .52 * runway) * (1 - amt);
      const elbow = profile ? sx - 13 + 8 * pump : sx + side * (8 - 4 * pump);
      const wrist = profile ? 2 + 14 * pump : sx + side * (5 - 6 * pump);
      free[0] += weight * (elbow - free[0]);
      free[1] += weight * (sy + 9 + 4 * pump - free[1]);
      free[2] += weight * (wrist - free[2]);
      free[3] += weight * (sy + 9 - 11 * pump - free[3]);
    }
    // The base pose reaches for the provisional pocket. When the far
    // lane turns across the torso, seat only its controlling palm on
    // the projected return, even before the next sleeve swap.
    // Ease in from a true profile. Carry any prior reach out with the
    // same shoulder roll, even when the player turns twice in a bounce.
    const away = body && amt > .5 ? Math.max(smooth(-body.f[2] / .07),
      prior ? smooth(-prior.body.f[2] / .07) * (1 - roll) : 0) : 0;
    const clear = away * smooth((amt - .5) / .46);
    const seatPalm = smooth((height - .39) / .42) * clear * smooth((Math.abs(x - a.ballX!) / radius - .75) / .9);
    const mix = !compact && profile && tier === 1 ? Math.max(d.weight, (1-hand)*.5, seatPalm) : 1;
    // Start tracking the projected pocket as soon as it separates.
    // Keep the original downstroke and vertical lift.
    const lane = plane ? clear * smooth(Math.abs(plane.x - a.ballX!) / (.75 * radius)) : 0;
    const laneMix = Math.max(mix, lane);
    for (const k of [0, 1, 2, 3] as const)
      b[k] += (free[k] + (active[k] - free[k]) * amt - b[k]) * (k === 0 || k === 2 ? laneMix : mix);
    if (profile) b[3] -= side * (1 - hand * hand) * 5 * mix;
    // When the running swing recedes, lead with a bent shielding elbow.
    // The forearm follows the weight shift a little later. Release the
    // shield before either hand starts to receive the next crossing.
    if (amt < .28) {
      const pressure = 1 - smooth((space - 1.85) / .65);
      const move = smooth(speed / 3.1);
      // A narrow near-side pocket leaves less room for the far forearm.
      const room = profile ? .35 + .65 * smooth((x - sx - 10) / 7) : 1;
      const shield = smooth(1 - amt / .28) * (1 - burst) * room *
        (1 - d.weight * (1 - pressure)) * (.35 + .65 * Math.max(move, pressure));
      if (shield > 0) {
        const stride = move * (1 - .35 * pressure) * side;
        const elbowDrive = stride * Math.cos(m.runPhase + .12);
        const follow = stride * Math.cos(m.runPhase - .26);
        const load = (height - .5) * (1 - move);
        const ex = profile ? sx - 7 + 5 * elbowDrive : sx + side * (10 - 2 * elbowDrive);
        const ey = sy + 13 - 3 * pressure - 2 * elbowDrive + (profile ? 0 : 1);
        const guardX = profile ? Math.min(x - 12, ex + 13 + 2 * follow)
          : side * (19 + 4 * follow);
        const guardY = profile ? sy + 19 - 8 * pressure - 6 * follow - 3 * load
          : ey + 12 - 2 * follow - 2 * pressure;
        b[0] += (ex - b[0]) * shield;
        b[1] += (ey - b[1]) * shield;
        b[2] += (guardX - b[2]) * shield;
        b[3] += (guardY - b[3]) * shield;
      }
    }
    if (turn) {
      const sign = turn.prior.dir * a.dir;
      const swap = (turn.prior.view === 'back') !== (a.view === 'back');
      const limb = side === (swap ? -sign : sign) ? turn.prior.rear : turn.prior.front;
      for (const k of [0, 2] as const) b[k] = b[k] * roll + limb[k] * sign * (1 - roll);
      const seat = smooth(roll/.25);
      b[1] = b[1]*seat + limb[1]*(1-seat);
      if (amt<.5) b[3]=b[3]*seat + limb[3]*(1-seat);
    }
    if (unfold < 1 && amt < .5) {
      const source = side === 1 ? a.rear : a.front;
      for (const k of [0, 1, 2, 3] as const) b[k] = source[k] + (b[k] - source[k]) * unfold;
    }
    b[4] = 'open';
    if (profile && amt < .5) {
      // Tuck the free forearm clear of the ball as it passes the chest.
      const fold=turn ? Math.sin(Math.PI*roll) : 0;
      const pull=turn ? fold * smooth((height-.54)/.28) : smooth((b[2] - (x-18))/10)*smooth((height-.56)/.25);
      b[3]-=(1-2*amt)*10*pull;
    }
    // Swing the free arm opposite the step when the camera foreshortens
    // forward travel. Yield to the receiving hand before a transfer.
    if (a.view === 'back' && cam.getCameraMode() === '2k' && p.actionId === EWebAction.Dribble && amt < .25) {
      const lens = cam.lens.matrixWorld.elements;
      const across = Math.abs(p.vx*lens[0] + p.vy*lens[2]) / Math.max(speed,.1);
      const forward = (p.faceX*p.vx + p.faceY*p.vy) / Math.max(speed,.1);
      const pump = smooth((.25-across)/.17) * smooth((forward-.58)/.35) *
        smooth((speed-3.2)/1.35) * smooth((.25-amt)/.25) * (1 - .36 * burst);
      const swing = side * Math.cos(m.runPhase-.12);
      b[0] += side*(1-2*swing)*pump;
      b[1] += (1+2*swing)*pump;
      b[2] -= side*4*swing*pump;
      b[3] -= (2+4.5*swing)*pump;
    }
    // During a live turn meet the rising ball above its crown. Ease
    // back to the usual reach as the shoulder settles into its new view.
    if (from && amt > .5) {
      const touch = (1 - roll) * smooth((height - .62) / .28) * smooth((amt - .5) / .48);
      b[2] += touch * (x + clamp(b[2] - x, -.5 * radius, .5 * radius) - b[2]);
      b[3] += touch * (y - radius + 1.65 - b[3]);
    }
    const wx0=b[2]-sx, wy0=b[3]-sy;
    const span=Math.hypot(wx0,wy0);
    // Release the long push below the hip, leaving room to bend at full extension.
    const pushReach = plane ? 26.5 : 30.4;
    if (span>pushReach) {
      b[2]=sx+wx0*pushReach/span;
      b[3]=sy+wy0*pushReach/span;
    }
    // A hand passing edge-on can overlap its own cuff. Keep the elbow
    // on its original side of the arm and shorten its forward reach.
    const dx1=b[2]-sx,dy1=b[3]-sy;
    const dist=Math.max(1,Math.hypot(dx1,dy1));
    const along=((b[0]-sx)*dx1+(b[1]-sy)*dy1)/dist;
    const inset=Math.max(0,along-Math.max(.53*dist,dist-7.7));
    b[0]-=inset*dx1/dist;
    b[1]-=inset*dy1/dist;
    // From behind, the forearm points away from the camera. Project the
    // elbow over it while the palm is on the ball, then unfold on release.
    if (compact && a.view === 'back' && amt > .5) {
      const lens = cam.lens.matrixWorld.elements;
      const across = Math.abs(p.faceX * lens[0] + p.faceY * lens[2]);
      const fold = .18 + .82 * smooth((height - .58) / .30);
      const weight = smooth((.94 - across) / .37) * smooth(2 * amt - 1) * roll * (1 - settle) * fold;
      const alongReach = Math.min(.69, 15 / dist);
      // Preserve space for the painted cuff when the wrist passes the shoulder.
      const clearance = 4 - 3 * contact * roll;
      const elbowX = sx + side * Math.min(side * dx1 - clearance, side * dx1 * alongReach + 1.2 + 3.6 * contact);
      const elbowY = sy + Math.max(6, dy1 * alongReach + 1);
      b[0] += (elbowX - b[0]) * weight;
      b[1] += (elbowY - b[1]) * weight;
      // On a straight push away from Action Cam, the triceps masks the
      // forearm through the bounce. Let the elbow open again into a cut.
      if (p.actionId === EWebAction.Dribble && !p.crossAge && a.wrapAge === undefined) {
        const drift = Math.abs(ux * lens[0] + uy * lens[2]);
        const forward = ux * p.faceX + uy * p.faceY;
        const tuck = smooth((.5 - Math.max(across, drift)) / .32) *
          smooth((forward - .8) / .16) * smooth(speed / 1.5) *
          smooth(2 * amt - 1) * smooth((roll - .5) * 2) * (1 - settle);
        const reach = Math.min(.64, 16 / dist);
        const bend = side * (1 + 1.4 * contact) / dist;
        b[0] += (sx + dx1 * reach + dy1 * bend - b[0]) * tuck;
        b[1] += (sy + dy1 * reach - dx1 * bend - b[1]) * tuck;
      }
    }
    // The free arm changes drawing layers as the camera passes behind the
    // retreat. Keep its elbow low while the wrist crosses the waist.
    if (amt < .5 && a.wrapTurn !== undefined) {
      if (a.view === 'side' && side === -1 && a.wrapTurn < 0) {
        const tuck = -a.wrapTurn * smooth((b[2] - sx + 3) / 7);
        b[0] += (sx - 2 - b[0]) * tuck;
        b[1] += (sy + 14 - b[1]) * tuck;
      } else if (turn && a.view === 'back' && side === 1) {
        // A skipped setup pose leaves less room to bring the elbow forward.
        const skipped = smooth(((turn.gap ?? 0) - .034) / .03);
        const lead = b[2] + 4 - b[0] + (turn.prior.wrapAge !== undefined ? 4.5 * skipped : 0);
        const tuck = (1 - smooth(roll / .85)) * (1 - .8 * skipped) * smooth(lead / 3);
        b[0] += lead * tuck;
        b[1] += (sy + 14 - b[1]) * tuck;
      }
    }
    // The free hand trails the hip after a retreat. Swing below the elbow
    // before returning to the guard pose as the next bounce starts.
    if (a.wrapAge !== undefined && side === -1 && amt < .5) {
      const broadcast = d.mode === 'sideline';
      const trail = 1 - smooth(a.wrapAge / (broadcast ? .16 : .11));
      b[2] += (-16 - b[2]) * trail;
      // In profile, let the wrist pass below the elbow before lifting it.
      const low = broadcast ? 1 - smooth((a.wrapAge - .12) / .08) : trail;
      b[3] += (a.hip + (broadcast ? 1 : 2) - b[3]) * low;
      // A skipped setup can fold the wrist into the elbow before the
      // profile artwork insets it again. Let the hand hang below the elbow.
      if (a.wrapTurn !== undefined && a.wrapTurn < 0) {
        const span = Math.hypot(b[2] - b[0], b[3] - b[1]);
        const unfold = smooth((7.5 - span) / 2.5);
        b[0] += (b[2] + 1.5 - b[0]) * unfold;
        b[1] += (a.hip - 10 - b[1]) * unfold;
        b[3] += (a.hip - 1.5 - b[3]) * unfold;
      }
    }
    // Give the off arm a running swing only on a committed forward
    // drive. Hand changes pass through neutral at the floor. The active
    // palm, catch and guard in a turn keep their own targets.
    if (body && amt < .5 && !p.crossAge && !turn && speed > 2.5) {
      const running = smooth((speed - 2.5) / 1.9) * smooth((ux * p.faceX + uy * p.faceY - .5) / .38);
      const weight = running * smooth((.5 - amt) / .39);
      if (weight > 0) {
        const { support } = runSupport(speed, actorScale(p), skillForm(p).stiff, m.burst ?? 0);
        runningGuard(b, body, sx, sy, m.runPhase / Math.PI + (side > 0 ? 1 : 0),
          support, armLane(side, a), 1 - runway, weight);
      }
    }
    balance(b, sx, sy, b[2], b[3], 15.5);
    return b;
  };
  Object.assign(q, {
    x: a.x, y: a.y, scale: a.scale, front: arm(-1), rear: arm(1), ballX: x, ballY: y,
    dribbleCurl: contact * hand * roll,
    // Both hands project ahead of the body in profile. Keep the actual
    // pushing arm for the palm pass instead of inferring it from ballX.
    dribbleSide: (plane || profile) && bounce ? (hand < 0 ? -1 : 1) : undefined,
    transfer: true, outletArms: true, postDepth: a.view === 'back' && Math.abs(x) < 21 ? 'behind' : a.postDepth
  });
  recordDribbleTurn(q, swapSlots);
  const liftFrom = shieldRise.get(cam);
  if (liftFrom && liftFrom.index === p.index && liftFrom.id === p.id && liftFrom.dir === a.dir &&
      ((p.actionSerial - liftFrom.serial) & 65535) === 1 && s.live > liftFrom.time &&
      s.live - liftFrom.time < .12 && liftFrom.y > y + 3 && Math.abs(liftFrom.x - x) < 9) {
    const w = smooth((s.live - liftFrom.time) / .12);
    q.ballX = liftFrom.x + (x - liftFrom.x) * w;
    q.ballY = liftFrom.y + (y - liftFrom.y) * w;
    for (const side of [-1, 1] as const) {
      const key = side === 1 ? 'rear' : 'front', arm = q[key], prior = liftFrom[key];
      for (const i of [0, 1, 2, 3] as const) arm[i] = prior[i] + (arm[i] - prior[i]) * w;
      const [sx, sy] = joint(q, side * 8.6, -22);
      balance(arm, sx, sy, arm[2], arm[3], 15.5);
    }
  }
  // A low dribble can crest below a tucked wrist. Bring only
  // the top of the rebound into the painted palm, leaving the floor hit
  // and the free flight between hands intact.
  if (plane && height > .72 && bounce) {
    const palm = hand < 0 ? q.front : q.rear;
    const dx = palm[2] - q.ballX!, dy = palm[3] - q.ballY!;
    const distance = Math.hypot(dx, dy);
    if (dy < 0 && distance > radius + 2) {
      const weight = smooth((height - .72) / .28) * smooth((Math.abs(hand) - .75) / .25);
      const allowance = from ? 4 + (radius - 4) * (1 - roll) : 4;
      const pull = weight * Math.min(allowance, distance - radius - 2) / distance;
      q.ballX! += dx * pull;
      q.ballY! += dy * pull;
    }
  }
  bindGrip(cam, p, q, [q.ballX!, q.ballY!]);
  keepShieldGuide(cam, p, s, q);
  if (burst > .55) rememberSprint(cam,s,q);
  d.time = s.live; d.base = a; d.age = p.actionAge; d.serial = p.actionSerial; d.z = s.ballZ;
  if (a.view==='back' && d.mode==='sideline' && p.actionId===EWebAction.Dribble && a.ballX * (q.ballX ?? 0) < -400)
    rearDribblePose.set(a,q);
  if (compact && a.view === 'back' && p.actionId === EWebAction.Dribble && s.ballZ < .42 && Math.abs(x) < 13)
    lowWrapEntry.set(cam,{id:p.id, serial:p.actionSerial, time:s.live, x:x*a.dir});
  drives.set(cam, d);
  if (q.view === 'back' && x < -12 && y < -18)
    pickups.set(cam, { id: p.id, index: p.index, serial: p.actionSerial, time: s.live, mode: d.mode, pose: q });
  return d.draw = { ...m, pose: q, contact: d.draw?.contact ?? {}, wristMoved: true };
}


interface Pick {
  id: string; index: number; serial: number; time: number; mode: string; pose: Pose;
  partner?: number; draw?: Motion; age?: number; launch?: ReturnType<typeof ballPoint>;
}
const pickups = new WeakMap<CourtCamera, Pick>();
function keepPickup(cam: CourtCamera, p: PlayerState, s: MatchState) {
  const prior = pickups.get(cam);
  if (!prior) return;
  const owner = s.players[s.owner];
  if (owner && directChestActive(cam, owner, s)) return;
  if (s.owner !== prior.index || owner?.id !== prior.id || cam.getCameraMode() !== prior.mode ||
    s.live < prior.time || s.live - prior.time > .08 || s.phase !== PlayPhase.Carry || s.ultimate ||
    s.oop || s.blocked || s.freeze || s.paused || owner.down || owner.stun || owner.air ||
    owner.hold || owner.z || owner.lay || owner.crossAge ||
    !(owner.actionId === EWebAction.PassChest || owner.actionId === EWebAction.Dribble)) {
    pickups.delete(cam);
    return;
  }
  if (p.index !== prior.index || p.actionId !== EWebAction.PassChest) return;
  if (((p.actionSerial - prior.serial) & 65535) !== 1 || p.actionAge >= .067 || p.actionAge < 0 ||
    p.actionFlags & WebActionFlags.ReleasePassed || s.players[p.actionPartner]?.team !== p.team ||
    (prior.partner != null && p.actionPartner !== prior.partner)) {
    pickups.delete(cam);
    return;
  }
  if (prior.time === s.live && prior.draw?.pose?.grip && prior.launch && p.actionAge === prior.age) {
    bindGrip(cam, p, prior.draw.pose, prior.draw.pose.grip);
    authoredPocket.set(ballPoint(cam, s), prior.launch);
    return prior.draw;
  }
}

// A pass pickup starts at the palm which actually received the bounce.
function pickupPass(cam: CourtCamera, p: PlayerState, s: MatchState, m: Motion, joint: Joint, balance: Balance) {
  const prior = pickups.get(cam), a = m.pose;
  const tx = a?.ballX ?? a?.grip?.[0], ty = a?.ballY ?? a?.grip?.[1];
  pickups.delete(cam);
  if (!prior || !a?.illustrated || a.view !== 'back' || a.dir !== prior.pose.dir ||
    tx == null || ty == null || prior.pose.ballX == null || prior.pose.ballY == null ||
    prior.time >= s.live || p.actionSpan < .48 || p.actionSpan > .51 || p.actionAge > .066) return;
  const launch = ballPoint(cam, s);
  const chest = p.pose === 'OB_Pass_Chest';
  const u = clamp(p.actionAge * (a.ballX == null ? 19 : chest ? 16 : 14.7));
  const x = prior.pose.ballX * (1 - u) + (a.ballX == null ? tx : Math.min(tx, chest ? 23 : 7)) * u;
  const y = prior.pose.ballY * (1 - u) + ty * u;
  const arm = (side: -1 | 1): Arm => {
    const key = side === -1 ? 'front' : 'rear';
    const b: Arm = [...a[key]], old = prior.pose[key];
    const [sx, sy] = joint(a, 8.6 * side, -22);
    for (const k of [0, 1, 2, 3] as const) b[k] = old[k] * (1 - u) + b[k] * u;
    b[2] = side < 0 ? x + 4 - 11 * u : x + 8 + (old[2] - prior.pose.ballX! - 8) * (1 - u);
    b[3] = side < 0 ? y - 8 + 6 * u : old[3] * (1 - u) + (y - 4) * u;
    const stretch = Math.max(1, Math.hypot(b[2] - sx, b[3] - sy) / 35);
    b[2] = sx + (b[2] - sx) / stretch; b[3] = sy + (b[3] - sy) / stretch;
    // Fold out away from the jersey, holding the palm on the ball.
    const dx = b[2] - sx, dy = b[3] - sy, span = Math.hypot(dx, dy);
    if (span > .1) {
      const bend = Math.min(5, Math.sqrt(Math.max(0, 17.5 ** 2 - (span * .5) ** 2)));
      b[0] = sx + dx * .61 + side * dy / span * bend;
      b[1] = sy + dy * .61 - side * dx / span * bend;
    }
    balance(b, sx, sy, b[2], b[3], 17.5);
    return b;
  };
  const q: Pose = { ...a, front: arm(-1), rear: arm(1), ballX: x, ballY: y, grip: [x, y], postDepth: 'behind' };
  bindGrip(cam, p, q, [x, y]);
  prior.launch = authoredPocket.get(launch) ?? launch;
  authoredPocket.set(ballPoint(cam, s), prior.launch);
  prior.partner = p.actionPartner; prior.time = s.live; prior.age = p.actionAge;
  pickups.set(cam, prior);
  return prior.draw = { ...m, pose: q, wristMoved: true };
}

interface SetUp {
  index: number; id: string; mode: string; serial: number; last: number; prev: Pose; pose: string;
  draw?: Motion; age?: number;
}
const carries = new WeakMap<CourtCamera, SetUp>();

function beforeCarry(cam: CourtCamera, p: PlayerState, s: MatchState) {
  const old = carries.get(cam);
  const drive = drives.get(cam);
  if (!old && !drive) return;
  const owner = s.players[s.owner];
  if (!owner || owner.index !== (old ?? drive)!.index || owner.id !== (old ?? drive)!.id ||
    s.phase !== PlayPhase.Carry || s.freeze || s.paused || s.blocked || s.oop || s.ultimate ||
    owner.down || owner.stun || owner.air || owner.z || owner.hold || owner.lay ||
    cam.getCameraMode() !== (old ?? drive)!.mode ||
    (owner.actionId !== EWebAction.Crossover_R && owner.actionId !== EWebAction.Crossover_L) ||
    (!owner.pose.startsWith('OB_Carry08_') && !owner.pose.startsWith('OB_Carry05_')) || owner.actionPhase >= .29) {
    carries.delete(cam);
    return;
  }
  if (old) {
    if (s.live < old.last || s.live - old.last > .08 || old.serial !== owner.actionSerial ||
      old.pose !== owner.pose || (old.age != null && owner.actionAge < old.age)) {
      carries.delete(cam);
      return;
    }
    const q = old.draw?.pose;
    if (old.last === s.live && old.age === p.actionAge && old.index === p.index &&
      q?.ballX != null && q.ballY != null) {
      bindGrip(cam, p, q, [q.ballX, q.ballY]);
      return old.draw;
    }
  } else if (drive?.draw?.pose && ((owner.actionSerial - drive.serial) & 65535) === 1 &&
    s.live > drive.time && s.live - drive.time <= .08 && owner.actionPhase < .11 &&
    (owner.pose.startsWith('OB_Carry05_') ? drive.z < .32 && drive.view !== 'side' : drive.z > .85)) {
    carries.set(cam, {
      index: owner.index, id: owner.id, mode: drive.mode, serial: owner.actionSerial,
      last: drive.time, prev: drive.draw.pose, pose: owner.pose
    });
  }
}

function carryEntry(cam: CourtCamera, p: PlayerState, s: MatchState, m: Motion, joint: Joint, balance: Balance) {
  const old = carries.get(cam), a = m.pose;
  if (!old || !a?.illustrated || a.ballX == null || a.ballY == null ||
    old.prev.ballX == null || old.prev.ballY == null || old.prev.view !== a.view) return;
  const prior = old.prev, sign = prior.dir * a.dir;
  const from = old.prev.ballX * sign;
  if (a.ballX * from >= 0 || Math.abs(from - a.ballX) < 36) return;
  // Bridge a low crossover at floor level. The hands stay in the
  // authored move while the ball is out of reach.
  if (old.pose.startsWith('OB_Carry05_')) {
    const u = smooth(p.actionPhase / .29);
    const x = from + (a.ballX - from) * u;
    const q = { ...a, ballX: x };
    bindGrip(cam, p, q, [x, a.ballY]);
    old.age = p.actionAge;
    old.last = s.live;
    return old.draw = { ...m, pose: q };
  }
  // Enter the authored carry from the visible pocket. The setup is above
  // the waist, before the original change of hands and untouched bounce.
  const u = smooth(p.actionPhase / .29);
  const targetX = a.ballX;
  const x = from * (1 - u) + targetX * u;
  const y = old.prev.ballY * (1 - u) + a.ballY * u - 3 * Math.sin(Math.PI * u);
  const arm = (side: -1 | 1): Arm => {
    const b: Arm = [...(side < 0 ? a.front : a.rear)];
    const prev = side === sign ? prior.rear : prior.front;
    const [sx, sy] = joint(a, side * 8.6, -22);
    for (const k of [0, 1, 2, 3] as const) b[k] = prev[k] * (k % 2 ? 1 : sign) * (1 - u) + b[k] * u;
    if (a.view === 'side' && side === Math.sign(targetX)) {
      b[2] = x + (prev[2] * sign - from) * (1 - u) + ((side === -1 ? a.front : a.rear)[2] - targetX) * u;
      b[3] = y - 8;
    } else if (a.view !== 'side') {
      const movingIn = side === Math.sign(targetX);
      const t = movingIn ? smooth((u - .12) / .4) : 1 - smooth((u - .47) / .41);
      b[2] += (x + side * (4 - 6 * Math.abs(2 * u - 1)) - b[2]) * t;
      b[3] += (y - 8 - b[3]) * t;
    }
    // Bend beneath the wrist during the high sweep, including the edge-on drawing.
    const dx = b[2] - sx, dy = b[3] - sy, span = Math.max(.1, Math.hypot(dx, dy));
    const bend = 4 + 8 * smooth((34 - span) / 22);
    b[0] = sx + dx * .5 - side * bend * dy / span;
    b[1] = sy + dy * .5 + side * bend * dx / span;
    // In profile this arm passes across the chest. Compress its projected
    // forearm as the palm passes the elbow, without lifting it past the shoulder.
    if (a.view === 'side' && side === Math.sign(targetX)) {
      const w = smooth(u / .35) * (1 - smooth((u - .50) / .32));
      b[1] += (sy + 1 - b[1]) * w;
    }
    const into = .3 + .7 * smooth(p.actionPhase / .10);
    b[0] = prev[0] * sign * (1 - into) + b[0] * into;
    b[1] = prev[1] * (1 - into) + b[1] * into;
    balance(b, sx, sy, b[2], b[3], 18);
    return b;
  };
  const q: Pose = {
    ...a, front: arm(-1), rear: arm(1), ballX: x, ballY: y, transfer: true,
    postDepth: a.view === 'back' && Math.abs(x) < 21 ? 'behind' : a.postDepth
  };
  bindGrip(cam, p, q, [x, y]);
  old.age = p.actionAge;
  old.last = s.live;
  return old.draw = { ...m, pose: q, wristMoved: true };
}



// No gather drawing was available. Keep the releasing sleeve with the same
// palm and let the free ball leave it before folding toward the torso.
function directFollow(cam: CourtCamera, p: PlayerState, s: MatchState, m: Motion, joint: Joint, balance: Balance) {
  const old = pickups.get(cam), a = m.pose, t = s.playElapsed;
  if (!old || !a?.illustrated || t == null || t <= 0 || t >= .135 ||
    old.index !== p.index || old.id !== p.id || old.mode !== cam.getCameraMode() ||
    old.pose.dir !== a.dir || old.pose.view !== a.view ||
    ((p.actionSerial - old.serial) & 65535) !== 1 || !directChestActive(cam, p, s)) {
    pickups.delete(cam);
    return;
  }
  if (old.time === s.live && old.age === t && old.draw) return old.draw;
  const u = smooth(t / .135);
  const release = smooth(t / .096);
  const b: Arm = [...a.front], prev = old.pose.front;
  const [sx, sy] = joint(a, -8.6, -22);
  for (const k of [0, 1, 2, 3] as const) b[k] = prev[k] + (b[k] - prev[k]) * u;
  b[2] -= .4 * Math.sin(Math.PI * release);
  b[3] += 3 * Math.sin(Math.PI * release);
  const turn = Math.sin(Math.PI * t / .135);
  b[0] += 7 * turn;
  b[1] += turn;
  balance(b, sx, sy, b[2], b[3], 18);
  const q: Pose = { ...a, front: b, outletArms: true };
  old.time = s.live;
  old.age = t;
  return old.draw = { ...m, pose: q, wristMoved: true, contact: old.draw?.contact ?? {} };
}

interface PocketExit {
  source: Push; serial: number; partner: number; action: number;
  time: number; age: number; draw?: Motion; launch?: ReturnType<typeof ballPoint>;
}
const exits = new WeakMap<CourtCamera, PocketExit>();
function beforeExit(cam: CourtCamera, p: PlayerState, s: MatchState) {
  const old = exits.get(cam), drive = old?.source ?? drives.get(cam), owner = s.players[s.owner];
  if (!drive) return;
  const action = owner?.actionId;
  if (!owner || shieldDribble(owner) || (drive.view === 'back' && rearShield(owner, s)) ||
      drive.index !== s.owner || owner.id !== drive.id || drive.mode !== '2k' ||
      cam.getCameraMode() !== drive.mode || s.phase !== PlayPhase.Carry || s.freeze || s.paused ||
      s.blocked || s.ultimate || s.oop || owner.down || owner.stun || owner.crossAge ||
      owner.actionFlags & WebActionFlags.ReleasePassed ||
      ![EWebAction.PassBounce,EWebAction.ShotGather,EWebAction.Floater,EWebAction.Layup_L,EWebAction.Layup_R,EWebAction.BallProtect].includes(action) ||
      ((owner.actionSerial-drive.serial)&65535) !== 1 ||
      s.live-drive.time > (action === EWebAction.PassBounce ? .074 : .12) ||
      s.live < (old?.time ?? drive.time) || s.live-(old?.time ?? drive.time) > .08 ||
      (old && (old.serial !== owner.actionSerial || old.partner !== owner.actionPartner ||
        old.action !== action || owner.actionAge < old.age))) {
    exits.delete(cam);
    return;
  }
  if (!old) {
    if (s.live > drive.time && drive.draw?.pose?.view === 'back')
      exits.set(cam,{source:drive,serial:owner.actionSerial,partner:owner.actionPartner,action,time:drive.time,age:0});
    return;
  }
  if (p.index !== s.owner || old.time !== s.live || old.age !== p.actionAge || !old.draw?.pose?.grip) return;
  bindGrip(cam,p,old.draw.pose,old.draw.pose.grip);
  if (old.launch) authoredPocket.set(ballPoint(cam,s),old.launch);
  return old.draw;
}

function pocketExit(cam: CourtCamera, p: PlayerState, s: MatchState, m: Motion, joint: Joint, balance: Balance) {
  const o=exits.get(cam), a=m.pose, prev=o?.source.draw?.pose;
  if (!o || !a?.illustrated || a.view!=='back' || prev?.ballX==null || prev.ballY==null) return;
  const sx=prev.dir*a.dir, px=prev.ballX*sx, py=prev.ballY;
  const goal=ballPoint(cam,s), gx=(goal.x-a.x)*a.dir/(a.scale*(1+.6*a.squish)), gy=(goal.y-a.y)/(a.scale*(1-a.squish));
  if (!o.draw && (px*gx>=0 || Math.abs(px-gx)<24)) { exits.delete(cam); return; }
  const pass=p.actionId===EWebAction.PassBounce;
  const t=clamp((s.live-o.source.time)/(pass ? .066 : .12));
  if (t>=1) return;
  const x=px+(gx-px)*t, y=py+(gy-py)*t;
  const arm=(side:-1|1):Arm=>{
    const old=side*sx===1?prev.rear:prev.front, target=side===1?a.rear:a.front;
    const [shx,shy]=joint(a,8.6*side,-22);
    const b:Arm=[...target];
    for(const k of [0,1,2,3] as const) b[k]=old[k]*(k%2?1:sx)*(1-t)+target[k]*t;
    const original=side*px>0;
    const follow=original?clamp(1-(t-.37)*2.4):clamp(t*2.5)*clamp((1-t)*3.5);
    const wx=x+side*6,wy=y-5;
    b[2]+=(wx-b[2])*follow;
    b[3]+=(wy-b[3])*follow;
    const scale=Math.max(1,Math.hypot(b[2]-shx,b[3]-shy)/35);
    b[2]=shx+(b[2]-shx)/scale;b[3]=shy+(b[3]-shy)/scale;
    balance(b,shx,shy,b[2],b[3],18);
    const segment=Math.hypot(b[0]-b[2],b[1]-b[3]);
    if(segment<6){ const length=Math.hypot(shx-b[2],shy-b[3])||1; b[0]=b[2]+6*(shx-b[2])/length; b[1]=b[3]+6*(shy-b[3])/length; }
    return b;
  };
  const pose:Pose={...a,front:arm(-1),rear:arm(1),ballX:x,ballY:y,grip:[x,y],outletArms:true,postDepth:'behind'};
  bindGrip(cam,p,pose,[x,y]);
  if(pass){o.launch=authoredPocket.get(goal)??goal;authoredPocket.set(ballPoint(cam,s),o.launch);}
  o.time=s.live;o.age=p.actionAge;
  return o.draw={...m,pose,wristMoved:true};
}

interface ShieldRise {
  id: string; index: number; serial: number; time: number; dir: number;
  x: number; y: number; front: Arm; rear: Arm;
}
const shieldRise = new WeakMap<CourtCamera, ShieldRise>();

// The stationary shield draws a lower pocket than the open dribble.
// Lift both arms with the ball only while that same high bounce is rising.
function riseFromShield(cam: CourtCamera, p: PlayerState, s: MatchState, a?: Pose) {
  if (cam.getCameraMode() !== 'sideline' || !ordinary(p, s) || a?.view !== 'side' ||
      !a.illustrated || a.action !== 'dribble' || a.special || a.modifier !== 'none' ||
      Math.hypot(p.vx, p.vy) > 1.25 || s.ballZ < .75 || a.ballX == null || a.ballY == null || skillForm(p).handle !== 0) {
    shieldRise.delete(cam);
    return;
  }
  if (p.actionId === EWebAction.BallProtect) {
    shieldRise.set(cam, { id: p.id, index: p.index, serial: p.actionSerial, time: s.live,
      dir: a.dir, x: a.ballX, y: a.ballY, front: [...a.front], rear: [...a.rear] });
  }
}
