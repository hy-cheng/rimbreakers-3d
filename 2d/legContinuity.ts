import { runningRight, transferSwap } from './strideTransfer';
import type { CourtCamera } from '../court';
import type { Pose } from '../cartoonRig';
import { EWebAction as Action, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { Leg, Point } from './body';
import { alignGroundKnee } from './kneeAlignment';
import { ease } from './easing';
import { gatherPad, paintedFootDirection, activeScreenTurn, inheritShoeKeys } from './illustratedFootwear';
import { hasAlternateLeg, illustratedHipSocket, paintedRightLeg } from './illustratedVal';
import { stridePelvis } from './strideFlow';
import { landingRoll, landingWalk } from './landingTurn';
import { callToe } from './callPlant';
import { amaraSwing } from './amaraCatch';
import { fumbleFloor } from './valFumble';
import { dribblePlant } from './dribblePlant';
import { runShoe, setRunShoe } from './runShoe';

type Ground = { x: number; floor: number; lift: number; width: number };
type Gather = { at: number; support: boolean; pad: number; plane: number; free: number; square: boolean; yaw?: number; origin: number; bearing: number };
type Foot = { leg: Leg; x: number; y: number; gather?: Gather };
type Sample = {
  id: string; mode: string; at: number; dir: number; rise: number; wx: number; wy: number;
  hookStart?: number;
  left: Foot; right: Foot; wideTurn: boolean; rightSlot: number; source: Pose; result?: Pose;
};
const players = new WeakMap<CourtCamera, Map<number, Sample>>();

// The two-hand hold projects its own flexion. Seed the blend from the
// actual shins after the dribble contact and ground alignment have resolved.
export function pumpStance(cam: CourtCamera, p: PlayerState, s: MatchState, prior: Pose): Pose {
  const last = players.get(cam)?.get(p.index);
  const legs = last && last.id === p.id && last.mode === cam.getCameraMode() &&
    last.at < s.live && s.live - last.at <= .085 && last.source.serial === prior.serial &&
    last.dir === prior.dir ? last.result ?? last.source : prior;
  const socket = illustratedHipSocket(legs, p.id);
  const atRest = (side: number): Leg => {
    const leg: Leg = [...(side < 0 ? legs.left : legs.right)];
    const knee: Point = [leg[0], leg[1]];
    alignGroundKnee(legs, side, [side * socket, legs.hip + 1], knee);
    leg[0] = knee[0];
    return leg;
  };
  return { ...prior, left: atRest(-1), right: atRest(1) };
}

// Preserve the authored arc at normal speed. A change of facing or action
// can substitute an entirely different drawing for one frame. Roll into it
// only as quickly as the foot could swing, with a soft shoulder at the limit.
function advance(dx: number, dy: number, reach: number) {
  const distance = Math.hypot(dx, dy);
  const free = .64 * reach;
  if (distance <= free) return 1;
  return (free + (reach - free) * Math.tanh((distance - free) / (reach - free))) / distance;
}

function swingDistance(leg: Leg, prior: Foot, sign: number) {
  return Math.hypot(leg[2] - sign * prior.leg[2], (leg[3] - prior.leg[3]) * 1.2);
}

// Work on the final drawing only. Pose keys, planted turns, contact clocks
// and the underlying simulation all retain their original coordinates.
export function legContinuity(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose,
    sole: (a: Pose, leg: Leg) => Ground, stepFloor: WeakMap<Leg, number>,
    turnFeet: WeakMap<Leg, Ground>): Pose | undefined {
  let track = players.get(cam);
  if (!track) players.set(cam, track = new Map());
  if (p.down || p.stun || a.action === 'stun' || a.recovery || activeScreenTurn.has(a)) {
    track.delete(p.index);
    return;
  }
  const mode = cam.getCameraMode();
  let old = track.get(p.index);
  if (old && (old.id !== p.id || old.mode !== mode || s.live < old.at || s.live - old.at > .105)) old = undefined;
  if (old && old.at === s.live) return old.source === a ? old.result : undefined;
  const input = a;
  const slide = dribblePlant(cam, p, s, a, sole, turnFeet, old?.rightSlot);
  if (slide) a = slide;
  const frames = old ? Math.min(5, Math.max(.25, (s.live - old.at) * 60)) : 1;
  const sign = old ? old.dir * a.dir : 1;
  const pelvis = stridePelvis(a);
  const socket = illustratedHipSocket(a, a.illustrated);
  const jump = a.action === 'release' && !a.clip;
  const board = a.action === 'rebound' || (a.action === 'block' && !a.clip);
  // The jumper's painted arc can touch down before the simulation does.
  // Release the tuck at the actual drawing's ground line.
  const height = jump ? Math.max(0, (cam.project(p.x, p.y, 0).y - a.y) / (42 * a.scale)) : p.z;
  const rise = (jump || board) && height > .06 ? (old?.rise ?? 0) + frames : 0;
  const lift = ease((height - .05) / .65);
  const leftToe = paintedFootDirection(a, -1), rightToe = paintedFootDirection(a, 1);
  const across = .5 * (leftToe + rightToe);
  const heading = leftToe !== 0 || rightToe !== 0;
  const profile = a.profile || a.view === 'side';
  const gait = a.action === 'guard' || a.action === 'run' || a.action === 'dribble' || a.action === 'catch';
  const basis = cam.lens.matrixWorld.elements;
  const look = a.dir * (basis[0] * p.faceX + basis[2] * p.faceY);
  const checking = gait ? ease((-look * across - .18) / .72) : 0;
  const lane = (profile ? 2.6 : 1.35) + 20 * ease((Math.abs(across) - .09) / .81);
  const fixed = (leg: Leg) => turnFeet.has(leg) || fumbleFloor(leg) !== undefined || callToe.has(leg) ||
    amaraSwing.has(leg) || landingRoll(leg) !== undefined || landingWalk(leg);
  const leftLock = fixed(a.left), rightLock = fixed(a.right);
  // In a wide frontal shuffle the chest can mirror while the shoes are
  // still apart. Keep each support attached to its visible hip until the
  // ankles meet. A genuine crossover starts with the feet moving first.
  const glance = a.action === 'run' && across < -.6;
  const wideTurn = transferSwap(a) === undefined && !!old && !leftLock && !rightLock && (!profile || (old.wideTurn && glance)) &&
    (a.action === 'guard' || a.action === 'run') && a.left[2] > a.right[2] &&
    (old.wideTurn || (sign < 0 && old.right.leg[2] - old.left.leg[2] > 12 &&
      a.left[2] - a.right[2] > 8 && (Math.abs(across) < .6 || glance)));
  // Leaving a turn can restore the drawing slots as the shoes pass one
  // another. Keep the swinging shoe high and the support on the floor.
  const restore = old?.wideTurn && !wideTurn && !leftLock && !rightLock;
  // Both running shoes are clear. If the torso turns over the airborne
  // exchange, keep the rising calf with its original stride slot. The
  // nearest ankle can now be the incoming shoe on the opposite side.
  const flight = old && sign < 0 && !restore && !wideTurn && !leftLock && !rightLock &&
    old.source.action === 'run' && a.action === 'run' && p.actionId <= Action.Sprint &&
    p.vx * p.faceX + p.vy * p.faceY < .9 * Math.hypot(p.vx, p.vy) &&
    !a.clip && !old.source.clip && !p.air && !p.z && !p.stun && !p.down && !p.hold &&
    Math.max(old.left.leg[3], old.right.leg[3], a.left[3], a.right[3]) < -6.25 &&
    (old.left.leg[3] - old.right.leg[3]) * (a.left[3] - a.right[3]) > 0;
  // Keep the planted foot assignments through takeoff. A hook can
  // reverse the chest long before the two feet cross in the air.
  const pivot = p.actionId === Action.HookShot && a.hookDepth != null && p.actionPhase >= .286;
  const hookStart = pivot && old ? old.hookStart ??
    (p.actionPhase < .46 && !profile && old.rightSlot * old.dir !== (a.view === 'back' ? 1 : -1)
      ? old.rightSlot * old.dir : undefined) : undefined;
  const roll = hookStart ? Math.PI * ease((p.actionPhase - .286) / .465) : 0;
  const spanTurn = Math.cos(roll);
  const narrow = Math.sin(roll);
  const hookRight = hookStart && hookStart * a.dir * (spanTurn >= 0 ? 1 : -1);
  const hookNear = hookRight && hookStart ? hookRight * -hookStart * (p.actionSide || 1) : 0;
  const swap = hookRight && old ? old.rightSlot !== hookRight : transferSwap(a) ?? (old && !flight && (sign < 0 || restore) && (wideTurn ||
    swingDistance(a.left, old.right, sign) + swingDistance(a.right, old.left, sign) <
    swingDistance(a.left, old.left, sign) + swingDistance(a.right, old.right, sign) + (sign < 0 ? 7 : -3)));
  const crossing = a.action === 'guard' && !profile && !wideTurn
    ? ease((a.left[2] - a.right[2] - 2) / 14) * (1 - ease((Math.abs(across) - .18) / .3)) : 0;
  let result: Pose | undefined = slide;
  // A square set after a moving dribble can reverse the drawing slots
  // before reaching the ground. Follow the loaded shoe through that turn.
  const stationary = !leftLock && !rightLock && !slide && !p.air && !p.lay &&
    p.z < .025 && !p.crossAge && !s.stop && !s.blocked && !s.oop && !s.ultimate &&
    s.phase === PlayPhase.Carry && p.team === s.team && p.index === s.owner && !!a.shotPocket && Math.hypot(p.vx, p.vy) < .12 &&
    (p.actionId === Action.ShotGather || p.actionId === Action.PumpFake);
  const enter = stationary && old && p.actionId === Action.ShotGather &&
    p.actionAge < .07 && p.actionSpan >= .36 && old.source.action === 'dribble' &&
    !old.source.shotPocket && Math.max(old.left.leg[3], old.right.leg[3]) > -5.35 &&
    Math.min(old.left.leg[3], old.right.leg[3]) < -7;
  const base = stationary && old && (enter || old.left.gather) ? cam.project(old.wx, old.wy, 0) : undefined;


  function replace(side: number, source: Leg, leg: Leg) {
    result ??= { ...a };
    if (side < 0) result.left = leg;
    else result.right = leg;
    const held = slide && turnFeet.get(source);
    if (held) turnFeet.set(leg, held);
    const floor = stepFloor.get(source);
    if (floor !== undefined) stepFloor.set(leg, floor);
    const stride = runShoe(source);
    if (stride) setRunShoe(leg, stride.progress, stride.contactEnd, stride.blend);
    return leg;
  }

  function solve(side: -1 | 1): Foot {
    const sourceSide = wideTurn ? -side : side;
    const previousSide = swap ? -side : side;
    const leg = sourceSide < 0 ? a.left : a.right;
    const prior = old && (previousSide < 0 ? old.left : old.right);
    const previous = prior?.leg;
    const locked = side < 0 ? leftLock : rightLock;
    let [kx, ky, x, y, tilt] = leg;
    let gather: Gather | undefined;
    let floor: number | undefined;
    if (wideTurn) kx += side * socket;
    // A shuffle owns the pad on the court. The knee still follows its
    // normal alignment through the pivot and the return to a resting pose.
    if (!locked || slide) {
      const hx = side * socket + (pelvis?.shift ?? 0);
      const hy = a.hip + 1 + side * socket * (pelvis?.roll ?? 0);
      const toe = side < 0 ? leftToe : rightToe;
      const aim = Math.abs(across) > .45 ? across : profile ? 1 : .16 * side;

      if (crossing) {
        // In a defensive crossover the recovering foot passes behind the
        // loaded shin. Show clearance in depth, keeping the support fixed.
        const travel = a.dir * (basis[0] * p.vx + basis[2] * p.vy);
        const swing = crossing * ease((-y - 5) / 2) * ease((-side * travel - .3) / 1.6);
        const through = .85 * swing * Math.max(0, -side * x - 1);
        x += side * through;
        kx += side * (through * .5 + swing);
        y -= swing * 6;
        ky -= swing * 3;
      }

      if (hookNear && narrow > .001) {
        // The two ankles exchange places at different depths, inside
        // the actual airborne interval. The far heel folds up first.
        const tuck = side === hookNear ? .8 : 6.2;
        x *= Math.abs(spanTurn);
        kx = kx * Math.abs(spanTurn) + narrow * 3.8 * (hookNear === hookRight ? a.dir : -a.dir);
        y -= tuck * narrow;
        ky -= tuck * narrow * .48;
      }

      if (rise) {
        // The takeoff foot peels up last. Let it tuck under the shorts,
        // then lengthen toward the floor before the second foot lands.
        const trail = a.view === 'front' ? side > 0 : side < 0;
        const age = rise - (trail ? 2 : 0);
        const uncoil = ease((age - 8) / 17);
        const tuck = lift * ease(age / 10) * (1 - .6 * uncoil) * (jump ? 1 : .55);
        const open = uncoil * (1 - .3 * lift) * ease(height / .17);
        x += aim * ((trail ? -4.9 : 2.5) * tuck + 2 * open);
        y += (trail ? -3.8 : -1.8) * tuck + Math.min(2.8, -5 - y) * open;
        ky -= (trail ? 2 : 3.3) * tuck;
        kx += aim * (trail ? .8 : 3) * tuck;
      }
      if (base && old && prior && previous && (enter || prior.gather)) {
        const first = prior.gather;
        const at = first?.at ?? s.live;
        const time = s.live - at;
        if (time < .235) {
          const support = first?.support ?? previous[3] > -5.35;
          const free = first?.free ?? Math.max(0, -5 - previous[3]);
          const delta = a.dir * (base.x - a.x) / a.scale;
          const origin = sign * (first?.origin ?? previous[2]) + delta;
          const bearing = first?.bearing ?? Math.abs(look);
          const square = first?.square ?? !profile;
          const placement = !support && square ?
            (1 - ease((bearing - .61) / .21)) * ease((time + .016) / .089) * (1 - ease((time - .104) / .083)) : undefined;
          const { offset, yaw } = gatherPad(a, side, placement, first?.yaw);
          const oldPad = first?.pad ?? previous[2] + gatherPad(old.result ?? old.source, previousSide).offset;
          const pad = sign * oldPad + delta;
          const plane = first?.plane ?? Math.min(0, prior.y + (base.y - a.y) / a.scale);
          const catchTime = .084;
          if (support) {
            const move = ease((time - catchTime) / .142);
            const arc = 4 * move * (1 - move);
            x = (pad - offset) * (1 - move) + x * move;
            floor = plane * (1 - move);
            y = -5 - 2.65 * arc;
            tilt = 0;
          } else {
            const fall = ease((time + 1 / 60) / (catchTime + 1 / 60));
            const hold = 1 - ease((time - .167) / .065);
            if (time > catchTime) x += (pad - offset - x) * hold;
            else {
              // Match the neutral stance across the camera. Approach that
              // lane while the shoe is still aloft, before the flat plant.
              const reach = square ? Math.max(13, 14.85 - 3.6 * bearing) : 10.1;
              if (square && origin * side > 3) x += (origin - x) * .82 * (1 - fall);
              x += (side * reach - x) * fall;
            }
            y = -5 - free * (1 - fall);
            tilt = 0;
          }
          // Move the lower part of the chain with the proposed ankle before
          // the existing alignment resolves the bend in the hip frame.
          if (square) {
            kx += (x - leg[2]) * .68;
            // Bring the measured shin over the arriving heel before
            // letting the new bent stance take full load on both feet.
            const carry = (support ? .46 : .26) * (1 - ease(time / catchTime));
            kx += (sign * previous[0] + delta - kx) * carry;
          }
          gather = { at, support, pad: support || time > catchTime ? pad : x + offset, plane, free, square, yaw, origin, bearing };
        }
      }
      if (previous && !locked) {
        const dx = x - previous[2] * sign, dy = y - previous[3];
        const travel = advance(dx, dy, (flight ? 4.3 : 6.4) * frames);
        x -= dx * (1 - travel);
        y -= dy * (1 - travel);
        const turn = tilt - sign * previous[4];
        tilt -= turn * (1 - advance(turn, 0, .38 * frames));
      }
      // Resolve in the hip-to-ankle frame. In a head-on jump the knees
      // move toward camera, shortening each projected thigh instead of
      // swinging the kneecaps out past the feet. Retain real profile cuts.
      const depth = (runShoe(leg)?.blend ?? 0) * (stepFloor.get(leg) ?? 0);
      const dx = x - hx, dy = y + depth - hy, d = Math.hypot(dx, dy);
      if (d > 7 && dy > 4) {
        const ux = dx / d, uy = dy / d;
        let bend = (kx - hx) * uy - (ky - hy) * ux;
        if ((jump || board) && !profile) {
          const straight = 1 - ease((Math.abs(across) - .15) / .63);
          const excess = Math.max(0, side * bend - 1.3);
          bend -= side * straight * excess;
        }
        if (bend * toe < 0 && toe * across > 0 && a.action !== 'dunk') {
          const open = ease((Math.abs(across) - .08) / .4) * ease((Math.abs(toe) - .02) / .27);
          // Through a turn the knee swings forward in depth first.
          bend += (Math.sign(toe) * Math.abs(bend * toe) - bend) * open;
        }
        if (gait && heading) {
          // A side-step can have full horizontal speed while both knees
          // face camera. Project its flexion into depth, preserving the
          // crossing ankles and the timing of the contact under the hips.
          bend = Math.max(-lane, Math.min(lane, bend));
          // Checking over the shoulder turns the pelvis partway, while
          // the feet keep moving downcourt. Leave a three-quarter bend.
          bend *= 1 - checking * .32;
        }
        if (previous) {
          const px = sign * previous[0] - hx, py = previous[1] - hy;
          const priorBend = px * uy - py * ux;
          bend -= (bend - priorBend) * (1 - advance(bend - priorBend, 0, 5.6 * frames));
        }
        const span = Math.max(22.6, d * .5 + .15);
        const limit = Math.sqrt(Math.max(0, span * span - .25 * d * d));
        bend = Math.max(-limit, Math.min(limit, bend));
        const length = Math.sqrt(Math.max(0, span * span - bend * bend));
        const along = Math.max(d - length, Math.min(length, (kx - hx) * ux + (ky - hy) * uy));
        kx = hx + along * ux + bend * uy;
        ky = hy + along * uy - bend * ux;
      }
      if (previous) {
        const mx = kx - sign * previous[0], my = ky - previous[1];
        // Ground alignment already draws the kneecap in as the ball is
        // secured. Avoid stacking a full stride on top of that first tuck.
        const secure = old?.source.action === 'rebound' &&
          (a.action === 'dribble' || a.action === 'catch' || a.action === 'pass');
        const speed = advance(mx, my, (secure ? 2.65 : gait ? 5.35 : 6.3) * frames);
        kx -= mx * (1 - speed);
        ky -= my * (1 - speed);
      }
    }
    let actual = leg;
    if (wideTurn || Math.abs(kx - leg[0]) + Math.abs(ky - leg[1]) + Math.abs(x - leg[2]) +
        Math.abs(y - leg[3]) + Math.abs(tilt - leg[4]) > .02) {
      actual = replace(side, leg, [kx, ky, x, y, tilt]);
    }
    let shoe = sole(result ?? a, actual);
    if (floor !== undefined && Math.abs(floor - shoe.floor) > .01) {
      if (actual === leg) actual = replace(side, leg, [...leg]);
      shoe = { ...shoe, floor };
      turnFeet.set(actual, shoe);
    }
    const stride = gait && stepFloor.has(actual);
    const contactX = stride ? x : shoe.x;
    if (prior && !locked) {
      // The projected tread and floor offset can switch ends in one tick,
      // even while the ankle itself is still. Carry the contact point too.
      const dx = contactX - sign * prior.x, dy = shoe.floor - shoe.lift - prior.y;
      const travel = advance(dx, dy, 7.1 * frames);
      if (stride && Math.abs(dy * (1 - travel)) > .03) {
        // The stride artist rolls the shoe around its ankle. Move the
        // floor in depth without pinning the toe during a running turn.
        if (actual === leg) actual = replace(side, leg, [...leg]);
        stepFloor.set(actual, stepFloor.get(actual)! - dy * (1 - travel));
        shoe = sole(result ?? a, actual);
      } else if (!stride && (1 - travel) * (Math.abs(dx) + Math.abs(dy)) > .03) {
        if (actual === leg) actual = replace(side, leg, [...leg]);
        const height = shoe.floor - shoe.lift - dy * (1 - travel);
        // A jumping leg can still be on the far side of the stride. The
        // airborne painter follows the ankle, so retain the floor offset
        // rather than turning that depth into extra toe lift.
        const floor = rise ? height + shoe.lift : Math.max(shoe.floor, height);
        shoe = { x: shoe.x - dx * (1 - travel), floor, lift: floor - height, width: shoe.width };
        turnFeet.set(actual, shoe);
      }
    }
    return { leg: actual === leg ? [...leg] : actual, x: stride ? x : shoe.x, y: shoe.floor - shoe.lift, gather };
  }
  const left = solve(-1), right = solve(1);
  const canonical = a.view === 'back' ? a.dir : -a.dir;
  // The body turns before the feet. Wait for the silhouettes to overlap
  // before handing the alternate thigh and calf back to the new view.
  const joined = Math.hypot(left.leg[2] - right.leg[2], left.leg[3] - right.leg[3]) < 4 &&
    Math.hypot(left.leg[0] - right.leg[0], left.leg[1] - right.leg[1]) < 5;
  // On Dani's transverse cut the track carries the far foot in depth.
  // Its raw ankle can miss the other ankle even as both painted shoes
  // pass through the same spot. Re-seat the sleeve on that overlap, while
  // the steps cross and before the catching foot takes her weight.
  const cutting = p.id === 'dani_reyes' && p.actionId === Action.Cut &&
    p.team === s.team && p.index !== s.owner && p.pose === 'Pass_Chest' && a.action === 'run' &&
    Math.abs(p.vy) > Math.abs(p.vx) && sign > 0;
  const passThrough = old && cutting && a.view !== 'back' && old.left.x < old.right.x &&
    left.x >= right.x && left.x - right.x < 4 && Math.abs(left.y - right.y) < 6.5;
  const opening = old && cutting && a.view === 'back' && old.source.action === 'idle' &&
    Math.hypot(old.left.leg[2] - old.right.leg[2], old.left.y - old.right.y) < 6;
  if (hookNear && narrow > .001) {
    result ??= { ...a };
    result.hookPivot = { near: hookNear, narrow };
  }
  const rightSlot = hookRight ?? runningRight(a) ?? (opening ? -a.dir : old && !joined && !passThrough ? (swap ? -old.rightSlot : old.rightSlot) : canonical);
  if (rightSlot !== canonical && (runningRight(a) !== undefined || hasAlternateLeg(a.illustrated))) {
    result ??= { ...a };
    paintedRightLeg.set(result, rightSlot);
  }
  if (result) inheritShoeKeys(result, input);
  track.set(p.index, {id: p.id, mode, at: s.live, dir: a.dir, rise, wx: p.x, wy: p.y, left, right, hookStart, wideTurn, rightSlot, source: input, result});
  return result;
}
