import { ease as ramp } from './easing';
import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { Pose } from '../cartoonRig';
import { trackFootwear } from './illustratedFootwear';
import type { Quarter } from './illustratedVal';
import type { JointPose, Action } from './poseBlend';
import { viewMotion } from './ball';
import { approach } from './moves/meetPass';

type Facing = { dir: number; across: number; depth: number };
type Look = JointPose & { action?: Action; quarter?: Quarter; faceQuarter?: Quarter; gaze?: { side: number; depth: number } };

function incoming(p: PlayerState, s: MatchState) {
  const sender = s.players[s.owner];
  if (!sender || s.stop || s.oop || s.ultimate || s.blocked || p.team !== s.team ||
      p.stun || p.down || p.z > .04 || p.index === s.owner) return;
  const named = sender.actionPartner === p.index;
  const windup = s.phase === PlayPhase.Carry && named &&
    sender.actionId >= EWebAction.PassChest && sender.actionId <= EWebAction.JumpPass;
  const flight = s.phase === PlayPhase.Pass && (named ||
    (p.actionId === EWebAction.CatchBall && p.actionPartner === s.owner));
  if (!windup && !flight) return;
  const dx = s.ballX - p.x, dy = s.ballY - p.y;
  if (Math.hypot(dx, dy) < .23) return { angle: undefined, sender: sender.index };
  return { angle: Math.atan2(dy, dx), sender: sender.index };
}

type Turn = {
  id: string; sender: number; live: number; heading: number; target: number;
  load: number; mode: string; dir?: number;
  glance?: { at: number; side: number; aim: number; since: number; middle: number };
};
const turns = new WeakMap<CourtCamera, Map<number, Turn>>();
const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

// Keep the heading on the court so an orbit does not add to the player's turn.
// The gaze can follow a wider arc than the shoulders. Once caught, the ball
// at the hip is no longer a meaningful direction to look in.
export function receiveFacing(cam: CourtCamera, p: PlayerState, s: MatchState, base: Facing): Facing {
  const ball = incoming(p, s);
  const runner = approach(cam,p,s);
  let map = turns.get(cam);
  if (!map) turns.set(cam, map = new Map());
  let turn = map.get(p.index);
  const mode = cam.getCameraMode();
  if (turn && (turn.id !== p.id || turn.mode !== mode || s.live < turn.live ||
      s.live - turn.live > .1 || (ball && turn.sender !== ball.sender))) {
    map.delete(p.index);
    turn = undefined;
  }
  const caught = turn && s.phase === PlayPhase.Carry && s.owner === p.index &&
    p.actionId === EWebAction.CatchBall && !s.stop && !s.ultimate && !p.stun && !p.down;
  if (!ball && !caught) {
    if (turn) map.delete(p.index);
    return base;
  }
  const face = Math.atan2(p.faceY, p.faceX);
  if (!turn) {
    if (ball?.angle === undefined) return base;
    turn = {id:p.id, sender:ball.sender, live:s.live, heading:face, target:ball.angle, load:0, mode};
    map.set(p.index,turn);
  }
  const dt = s.live - turn.live;
  turn.live = s.live;
  if (ball) {
    turn.target = runner ? Math.atan2(runner.y, runner.x) : ball.angle ?? turn.target;
    turn.load = Math.min(1, turn.load + dt / .16);
  } else {

    turn.load = Math.max(0, turn.load - dt / (runner ? .114 : .19));
  }
  const delta = wrap(turn.target - face);
  const offset = Math.max(-.60, Math.min(.60, delta * .72)) * ramp(turn.load);
  const error = wrap(face + offset - turn.heading);
  // Match a braking runner's actual turn before the first dribble. The
  // usual receiving glance turns slower than a planted change of direction.
  const limit = (runner ? 12.3 : 3.35) * dt;
  const step = Math.max(-limit, Math.min(limit, error));
  turn.heading += step;
  if (!ball && !turn.load && Math.abs(error) < .01) return base;
  const {across, depth} = viewMotion(cam, Math.cos(turn.heading), Math.sin(turn.heading));
  if (runner) {
    if (Math.abs(across) > .22) turn.dir = Math.sign(across);
    return {across,depth,dir:turn.dir ?? base.dir};
  }
  return { across, depth, dir: Math.abs(across) < .52 ? base.dir : Math.sign(across) };
}

// The pass can cross the line of the shoulders as the receiver turns away.
// Follow it around the nape. Looking at a ball behind a shoulder should
// never replace the face with a full frontal portrait on a rear jersey.
export function watchOverShoulder(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose) {
  if (a.view !== 'back' || cam.getCameraMode() !== '2k' || !a.illustrated ||
      a.illustrated === 'soraia_vance' || a.illustrated === 'dani_reyes' || a.boardTurn) return;
  const turn = turns.get(cam)?.get(p.index);
  if (!turn || turn.live !== s.live || (!turn.load && !turn.glance)) return;
  // Once the hands have caught the pass the painted wrist can be on
  // the opposite side of the chest from the simulation's carry point.
  const ballX = p.index === s.owner && a.ballX != null
    ? a.ballX * a.dir * (1 + .6 * a.squish)
    : (cam.project(s.ballX,s.ballY,s.ballZ).x - a.x) / a.scale;
  const dx = ballX - 22 * Math.sin(a.lean) * a.dir;
  const now = Math.round(s.live*60);
  const aim = Math.abs(dx) > 6.8 ? Math.sign(dx) : 0;
  const h = turn.glance ??= { at: now, side: aim, aim, since: now, middle: now };
  if (now > h.at) {
    if (aim !== h.aim) { h.aim = aim; h.since = now; }
    // Keep the last clear side through brief centre crossings. Show the
    // rear drawing for two exposures before revealing the opposite cheek.
    if (aim && aim !== h.side && now - h.since >= 1) {
      if (h.side) { h.side = 0; h.middle = now; }
      else if (now - h.middle >= 2) h.side = aim;
    }
    h.at = now;
  }
  const side = h.side;
  const quarter: Quarter | undefined = side ? (side > 0 ? 'torso_back_right' : 'torso_back_left') : undefined;
  const look = { scan: true, quarter, side: side * a.dir * .62, depth: -.79, tilt: .028 * side * a.dir };
  a.gaze = look;
}

export function receiveFeet(cam: CourtCamera, p: PlayerState, s: MatchState, a: Look) {
  const turn = turns.get(cam)?.get(p.index);
  if (!turn || turn.live !== s.live || !turn.load) return;
  const angle = turn.heading + wrap(turn.target - turn.heading) * ramp(turn.load * 2);
  const look = viewMotion(cam, Math.cos(angle), Math.sin(angle));
  const profile = Math.abs(look.across) > .76;
  if (!a.faceQuarter || profile)
    a.gaze = { side: look.across * a.dir, depth: profile ? 0 : look.depth };
  if (a.view !== 'side' && !a.quarter) {
    const side = look.across * a.dir * ramp(turn.load);
    a.twist *= 1 - .15 * Math.abs(side);
    a.lean += .09 * side;
  }
  if (cam.getCameraMode() === '2k')
    trackFootwear(cam, receivePlant(p, s), a, s.live, undefined, p, s);
}
// Open the shoes toward the attacking basket even when backpedaling to receive.
export function receivePlant(p: PlayerState, s: MatchState): PlayerState {
  if (!incoming(p, s) && !(s.phase === PlayPhase.Carry && s.owner === p.index && p.actionId === EWebAction.CatchBall)) return p;
  const speed = Math.hypot(p.vx, p.vy);
  if (speed < .8) return p;
  const lane = p.team ? -1 : 1;
  const x = lane + .48 * p.vx / speed, y = .48 * p.vy / speed;
  const angle = Math.atan2(p.faceY, p.faceX);
  const delta = Math.atan2(y, x) - angle;
  const yaw = angle + ramp((speed - .8) / 1.25) * Math.atan2(Math.sin(delta), Math.cos(delta));
  return { ...p, faceX: Math.cos(yaw), faceY: Math.sin(yaw) };
}




