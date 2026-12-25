import { EWebAction as Action, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { Pose } from '../cartoonRig';
import { ballPoint } from './ball';

type Scan = {
  id: string; live: number; mode: string; owner: number; target: number;
  next: number; beat: number; yaw: number; rate: number; quarter?: Pose['quarter'];
};
const scans = new WeakMap<CourtCamera, Map<number, Scan>>();
type Look = { side: number; depth: number; scan: true; quarter?: Pose['quarter']; tilt: number };

function choose(p: PlayerState, s: MatchState, beat: number) {
  const owner = s.players[s.owner];
  let guard = -1, closest = Infinity, screen = -1, open = -1, room = 2.1;
  for (const q of s.players) {
    if (q.index === p.index || q.down) continue;
    const dx = q.x-p.x, dy = q.y-p.y;
    const distance = Math.hypot(dx,dy);
    if (q.team !== p.team) {
      if (distance < closest) { guard = q.index; closest = distance; }
      continue;
    }
    if (owner !== p || distance < .4) continue;
    if (q.actionId === Action.ScreenSet && distance < 4 &&
        dx*(p.vx-q.vx)+dy*(p.vy-q.vy) > 0) screen = q.index;
    if (beat % 3 !== 2 || distance > 9 || dx*p.faceX + dy*p.faceY < 0) continue;
    let margin = Infinity;
    for (const mark of s.players) if (mark.team !== p.team)
      margin = Math.min(margin,Math.hypot(mark.x-q.x,mark.y-q.y));
    if (margin > room) { open = q.index; room = margin; }
  }
  if (owner === p) return screen >= 0 ? screen : open >= 0 && closest > 1.1 ? open : guard;
  return beat % 2 && guard !== s.owner ? guard : s.owner;
}

// Track an angle relative to the athlete, so an orbit cannot accelerate a glance.
export function courtGaze(a: Pose, cam: CourtCamera, p: PlayerState, s: MatchState) {
  // The finishing hand can lead the attacker's chest by a shoulder width.
  // Keep following that hand as the defender turns and leaves the floor.
  if ((p.actionId === Action.Contest || p.actionId === Action.Block) && p.team !== s.team &&
      !p.down && !s.stop && !s.blocked && !s.rimHit &&
      (s.phase === PlayPhase.Dunk || s.players[s.owner]?.lay > 0)) {
    const ball = ballPoint(cam,s);
    const dx = (ball.x-a.x)/a.scale - 22*Math.sin(a.lean)*a.dir;
    const up = a.hip-34-(ball.y-a.y)/a.scale;
    const pitch = Math.atan2(Math.max(-5,up),Math.max(15,Math.abs(dx)));
    const side = Math.sign(dx);
    const rear = a.view === 'back';
    const turn = a.view === 'side' ? dx*a.dir < -9 : Math.abs(dx) > 9;
    const quarter = !turn ? undefined : rear ? side > 0 ? 'torso_back_right' : 'torso_back_left'
      : side > 0 ? 'torso_front_right' : 'torso_front_left';
    const amount = turn ? .34 : a.view === 'side' ? .47 : .14;
    const tilt = -.35*a.lean - .07 - amount*Math.tanh(1.5*pitch);
    const look: Look = { scan:true, side:side*a.dir, depth:rear ? -1 : 1, quarter, tilt:tilt-a.tilt };
    a.gaze = look;
    return;
  }
  const pass = p.actionId >= Action.PassChest && p.actionId <= Action.JumpPass;
  const target = s.players[p.actionPartner];
  const named = pass && s.owner === p.index && target && target.team === p.team && target.index !== p.index;
  const owner = s.players[s.owner];
  if (!owner || !a.illustrated || a.gaze || s.stop || s.ultimate || s.oop || s.blocked ||
      s.phase !== PlayPhase.Carry || p.air || p.z > .04 || p.stun || p.down || p.lay || p.sprinting ||
      (!named && p.actionId > Action.GuardShuffleR) ||
      (owner.actionPartner === p.index && owner.actionId >= Action.PassChest && owner.actionId <= Action.JumpPass)) return;
  let map = scans.get(cam);
  if (!map) scans.set(cam, map = new Map());
  let turn = map.get(p.index);
  const mode = cam.getCameraMode();
  if (!turn || turn.id !== p.id || turn.mode !== mode || turn.owner !== s.owner ||
      s.live < turn.live || s.live-turn.live > .16) {
    turn = { id:p.id, live:s.live, mode, owner:s.owner, target:-1, next:s.live, beat:p.index, yaw:0, rate:0 };
    map.set(p.index,turn);
  }
  const dt = s.paused || s.freeze ? 0 : s.live-turn.live;
  turn.live = s.live;
  if (named) turn.target = p.actionPartner;
  else if (s.live >= turn.next) {
    turn.target = choose(p,s,turn.beat++);
    turn.next = s.live + .54 + .07*((turn.beat + p.index*2)%5);
  }
  const q = s.players[turn.target];
  if (!q) return;
  const dx = q.x-p.x, dy = q.y-p.y;
  const angle = Math.atan2(p.faceX*dy - p.faceY*dx, p.faceX*dx + p.faceY*dy);
  // Don't chase a teammate passing directly behind the neck.
  const limit = named ? .53 : .43;
  const aim = Math.abs(angle) > 2.45 ? 0 : Math.max(-limit, Math.min(limit,angle*.64));
  const speed = named ? 26 : 14;
  const delta = turn.yaw-aim, v = turn.rate + speed*delta, decay = Math.exp(-speed*dt);
  turn.yaw = aim+(delta+v*dt)*decay;
  turn.rate = (turn.rate-speed*v*dt)*decay;
  if (Math.abs(turn.yaw) < .018) { turn.quarter = undefined; return; }
  const axis = cam.lens.matrixWorld.elements;
  const yaw = Math.atan2(axis[0]*p.faceY-axis[2]*p.faceX,axis[0]*p.faceX+axis[2]*p.faceY)+turn.yaw;
  const depth = Math.sin(yaw), side = Math.cos(yaw);
  // Preserve the body's visible hemisphere. Enter and leave the corner
  // drawing at different angles so small camera oscillations never chatter.
  const rear = a.view === 'back';
  const diagonal = !(a.view === 'side' && depth < 0) && Math.abs(side) > (turn.quarter ? .28 : .40) &&
    Math.abs(depth) > (turn.quarter ? .23 : .32);
  turn.quarter = diagonal ? rear ? side > 0 ? 'torso_back_right' : 'torso_back_left'
    : side > 0 ? 'torso_front_right' : 'torso_front_left' : undefined;
  const look: Look = { scan:true, side:side*a.dir, depth, quarter:turn.quarter, tilt:.15*turn.yaw*a.dir };
  a.gaze = look;
}

export function scanHead(a: Pose): Pose | undefined {
  const look = a.gaze as Look | undefined;
  if (!look?.scan) return;
  const quarter = look.quarter;
  const profile = !quarter && a.view === 'side';
  const back = a.view === 'back';
  return { ...a, gaze:undefined, quarter, faceQuarter:quarter, profile, square: !quarter && !profile && !back,
    centerLook:back && !quarter && look.side === 0,
    view:back ? 'back' : profile ? 'side' : 'front', tilt:a.tilt+look.tilt,
    dir:quarter ? quarter.endsWith('right') ? 1 : -1 : a.dir };
}
