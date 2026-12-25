import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../../sim/types';
import type { CourtCamera } from '../../court';
import { facing } from '../ball';
import { type Ctx, clamp, gold, oval, paper, shape, teamColor } from '../ink';

export type BasketballMoveKind =
  | 'none' | 'crossover' | 'stepback' | 'fadeaway' | 'eurostep' | 'layup'
  | 'dunk' | 'alleyoop' | 'postup' | 'screen' | 'boxout' | 'handup' | 'block'
  | 'poke' | 'jumppass' | 'pumpfake' | 'stumble';

// Legacy snapshots without a recognized action can still supply a pose label.
const clips = new Map<string, BasketballMoveKind>([
  ['Crossover', 'crossover'], ['Crossover_L', 'crossover'], ['Crossover_R', 'crossover'],
  ['Crossover_Wide_L', 'crossover'], ['Crossover_Wide_R', 'crossover'],
  ['StepBack', 'stepback'], ['Fade', 'fadeaway'],
  ['Euro', 'eurostep'], ['EuroStep', 'eurostep'], ['OB_Euro_Step', 'eurostep'], ['OB_Rim_Euro', 'eurostep'],
  ['Layup', 'layup'],
  ['Post', 'postup'], ['PostUp', 'postup'], ['Power_Drop_Step', 'postup'],
  ['Box', 'boxout'], ['BoxOut', 'boxout'], ['Seal', 'boxout'], ['Plant', 'boxout'],
  ['BoxOut_Seal', 'boxout'], ['BoxOut_Contest', 'boxout'],
  ['Block', 'block'],
  ['Poke', 'poke'], ['JumpPass', 'jumppass'], ['Stumble', 'stumble'],
  ['Down', 'stumble'], ['AnkleBroken', 'stumble'], ['Ankle_Broken', 'stumble'],
]);

const rimX = (p: PlayerState, s: MatchState) => (p.team ? -1 : 1) * (s.courtLen / 2 - s.rimInset);
const speed = (p: PlayerState) => Math.hypot(p.vx, p.vy);
const gap = (p: PlayerState, q: PlayerState) => Math.hypot(p.x - q.x, p.y - q.y);

// Beat writes the same title to Message and Banner, but the latter and Pose
// can persist indefinitely. RB signatures only exist in the two-player mode.
export function activeSignature(p: PlayerState, s: MatchState, duration: number) {
  return s.teamSize === 2 && !s.ultimate && p.pose === 'Skill_Activate' &&
    s.pop > 1.15 - duration && !!s.banner && s.banner === p.sigName.toUpperCase() && s.message === s.banner;
}

// ResolveStop has already changed possession. StopLeft isn't exported, but
// Match::Step holds Beat's 1.17s Pop value until the counter tableau ends.
export function activeStop(p: PlayerState, s: MatchState) {
  return s.team === p.team && s.phase === PlayPhase.Carry && p.pose === 'Ultimate_Defense' &&
    Math.abs(s.pop - 1.17) < 0.0001 && !!s.banner && s.banner === p.ultName.toUpperCase() && s.message === s.banner;
}

export function aloneInPaint(p: PlayerState, s: MatchState) {
  return p.team !== s.team && s.courtLen / 2 - Math.abs(p.x) <= 5.8 && Math.abs(p.y) <= 2.45 &&
    !s.players.some(o => o.team === s.team && gap(p, o) <= 2.8);
}

// Palm signals defensive intent. A lingering HandUp clip cannot establish a threat.
export function shouldRaiseDefenseHand(p: PlayerState, s: MatchState): boolean {
  if (!p.palm || p.team === s.team || s.phase === PlayPhase.Inbound ||
      s.phase === PlayPhase.Loose || s.phase === PlayPhase.Final) return false;

  // Match the drive tests' paint bounds. A lone help defender stays low even
  // when a pass crosses the key or a shooter is at the edge of closeout range.
  if (aloneInPaint(p, s)) return false;

  const bx = s.ballX - p.x, by = s.ballY - p.y;
  if (s.phase === PlayPhase.Pass) {
    // The owner is still the passer. React to the ball moving past the defender.
    return s.ballZ > 1.6 && Math.hypot(bx, by) <= 2.6 && p.faceX * bx + p.faceY * by > 0;
  }
  // Ordinary pressure and lane denial use the grounded stance solver.
  const carrier = s.players[s.owner];
  if (!carrier || carrier.team === p.team) return false;
  const dx = carrier.x - p.x, dy = carrier.y - p.y, distance = Math.hypot(dx, dy);
  const shooting = carrier.hold > .01 || carrier.lay > .01 || carrier.air > .02 ||
    s.phase === PlayPhase.Shot || s.phase === PlayPhase.Dunk || s.phase === PlayPhase.Tell;
  return shooting && distance <= 3.2 && p.faceX * dx + p.faceY * dy > .25 * distance;
}

// A slot holds just the previous move and a few live-clock markers. The sim
// creates new player objects every frame and may redraw one frame many times.
interface Read {
  id: string;
  team: number;
  live: number;
  pose: string;
  message: string;
  since: number;
  kind: BasketballMoveKind;
  holdRange: number;
  cross: number;
}
const reads: Read[] = [];

// Planted is also a shooting passive. Only an explicit off-ball brace can
// identify a pick, and the bridge can retain that pose after the feet move.
function braced(p: PlayerState, s: MatchState) {
  return (p.pose === 'Screen_Set' || p.pose === 'Screen' || p.pose === 'BodyBlock_Brace') &&
    s.phase === PlayPhase.Carry && s.team === p.team && s.owner !== p.index &&
    !p.air && !p.down && !p.stun && !p.lock && !p.sprinting && p.z < 0.02 && speed(p) <= 0.5;
}

function readMove(p: PlayerState, s: MatchState, r: Read): BasketballMoveKind {
  const own = p.index === s.owner, defense = p.team !== s.team;
  const pose = p.pose, age = s.live - r.since;
  const dx = rimX(p, s) - p.x, range = Math.hypot(dx, p.y);
  if (!p.hold) r.holdRange = 0;
  if (s.phase === PlayPhase.Inbound || s.phase === PlayPhase.Final) return 'none';
  if (p.stun || p.down || (age < 0.3 && (pose === 'Charge_Stumble' || pose === 'React_Seated')) ||
      (p.lock && (pose.includes('Fumble') ||
      (defense && (s.message === 'ANKLE BREAK' || s.message === 'BEATEN') && !p.air && !p.reach))))
    return 'stumble';
  if (own && s.phase === PlayPhase.Dunk)
    return s.oop || s.message === 'OOP' || pose === 'AlleyOop' || pose === 'Alley_Oop_Finish' ? 'alleyoop' : 'dunk';
  if (own && s.phase === PlayPhase.Pass && pose === 'Pass_Lob' && s.oop) return 'alleyoop';
  if (p.lay) {
    // The Euro uses the same LAYUP message and release pose as a straight
    // finish. Detect the lateral cut relative to the basket and latch it.
    const cut = Math.abs(dx * p.vy + p.y * p.vx);
    return r.kind === 'eurostep' || clips.get(pose) === 'eurostep' || (range > 0.1 && cut > range * 1.35)
      ? 'eurostep' : 'layup';
  }
  if (p.crossAge) {
    if (p.crossAge >= r.cross && r.cross && r.kind === 'stepback') return r.kind;
    if (s.message === 'STEP BACK' || pose === 'StepBack') return 'stepback';
    return 'crossover';
  }
  if (own && s.phase === PlayPhase.Shot) {
    if (pose === 'Fadeaway') return 'fadeaway';
    if (pose === 'Layup_L' || pose === 'Layup_R' || pose === 'Putback') return 'layup';
    if (pose === 'Hook_Left') return 'postup';
  }
  if (own && p.hold) {
    if (!r.holdRange) r.holdRange = range;
    // A short retreat can also be a fade. The release pose settles it.
    if (range > r.holdRange + 0.14) return p.hold < 0.3 && p.z > 0.02 ? 'fadeaway' : 'stepback';
  }
  if (pose === 'Pass_Chest' && p.z > 0.02 && !p.air && !p.hold &&
      (s.phase === PlayPhase.Pass || (own && s.phase === PlayPhase.Carry && p.lock))) return 'jumppass';
  if (p.reach || (age < 0.23 && (pose === 'Steal_Lunge' || pose === 'Swipe'))) return 'poke';
  if (defense && p.air && !s.rimHit && s.phase !== PlayPhase.Loose) return 'block';
  if (shouldRaiseDefenseHand(p, s)) return 'handup';
  if (!p.air && (defense && (p.planted || (p.stance >= 0.2 && speed(p) < 0.6)) ||
      p.stance && (s.phase === PlayPhase.Shot || s.phase === PlayPhase.Dunk))) return 'boxout';
  if (own && s.phase === PlayPhase.Carry && !p.hold) {
    if ((pose === 'PumpFake' && (p.lock || s.message === 'PUMP FAKE') && age < 0.32) ||
        (pose === 'OB_Pump_Fake' && age < 0.35)) return 'pumpfake';
    if (range > 0 && range <= 4 && speed(p) <= 1.3 && p.faceX * dx - p.faceY * p.y < -0.9 * range)
      return 'postup';
  }
  const clip = clips.get(pose);
  if (clip) return clip;
  // The bridge derives Screen_Set from ScreenUse::Planted on every read.
  if ((pose === 'Screen_Set' || age < 0.65) && braced(p, s)) return 'screen';
  return 'none';
}

export function classifyBasketballMove(p: PlayerState, state: MatchState): BasketballMoveKind {
  // The pose string and banner can both outlive a take. Even a neutral action
  // is authoritative, so a stale string cannot revive a finished move.
  switch (p.actionId) {
    case EWebAction.Crossover_L: case EWebAction.Crossover_R: return 'crossover';
    case EWebAction.StepBack: return 'stepback';
    case EWebAction.Fadeaway: return 'fadeaway';
    case EWebAction.EuroStep: return 'eurostep';
    case EWebAction.Layup_L: case EWebAction.Layup_R: case EWebAction.ScoopLayup:
    case EWebAction.Floater: case EWebAction.Putback: return 'layup';
    case EWebAction.Dunk_OneHand: case EWebAction.Dunk_TwoHand:
    case EWebAction.Dunk_Tomahawk: case EWebAction.Dunk_Windmill: return 'dunk';
    case EWebAction.Dunk_AlleyOop: return 'alleyoop';
    case EWebAction.PassLob: return state.oop ? 'alleyoop' : 'none';
    case EWebAction.UltimateExec:
      return p.index === state.owner && state.phase === PlayPhase.Dunk ? 'dunk' : 'none';
    case EWebAction.PostBackDown: case EWebAction.PostDropStep:
    case EWebAction.HookShot: case EWebAction.ElbowSeal: return 'postup';
    case EWebAction.ScreenSet: return 'screen';
    case EWebAction.BoxOut: case EWebAction.BoxPinned: return 'boxout';
    case EWebAction.Contest: return shouldRaiseDefenseHand(p, state) ? 'handup' : 'none';
    case EWebAction.Block: return 'block';
    case EWebAction.Swipe: case EWebAction.StealWhiff: return 'poke';
    case EWebAction.JumpPass: return 'jumppass';
    case EWebAction.TT_Pump: case EWebAction.PumpFake: return 'pumpfake';
    case EWebAction.Stun: case EWebAction.Down: case EWebAction.AnkleBroken:
    case EWebAction.Fumble: return 'stumble';
    default: if (EWebAction[p.actionId] !== undefined) return 'none';
  }
  let r = reads[p.index];
  const t = state.live;
  if (!r || r.id !== p.id || r.team !== p.team || t < r.live || t - r.live > 0.4) {
    r = reads[p.index] = {
      id: p.id, team: p.team, live: t, pose: p.pose, message: state.message, since: t, kind: 'none',
      holdRange: 0, cross: 0,
    };
  }
  if (r.pose !== p.pose || (state.message === 'PUMP FAKE' && r.message !== state.message && state.owner === p.index))
    r.since = t;
  r.kind = readMove(p, state, r);
  r.live = t;
  r.pose = p.pose;
  r.message = state.message;
  r.cross = p.crossAge;
  return r.kind;
}

// Let the body animation carry routine footwork. Keep the pick marker inside
// the footprint and let it fade out even if the pose string sticks.
export function drawBasketballMoveFloor(
  c: Ctx, cam: CourtCamera, p: PlayerState, state: MatchState, kind: BasketballMoveKind,
): void {
  if (kind !== 'screen' || !braced(p, state)) return;
  const age = p.actionId === EWebAction.ScreenSet ? p.actionAge : state.live - (reads[p.index]?.since ?? state.live);
  if (age < 0 || age >= 0.3) return;
  const pos = cam.project(p.x, p.y), axis = facing(cam, p);
  c.save();
  c.translate(pos.x, pos.y);
  c.scale(pos.scale, pos.scale * 0.45);
  c.rotate(Math.atan2(axis.depth, axis.across));
  c.globalAlpha *= 0.28 * clamp(1 - age / 0.3);
  shape(c, 'M14 -19H23V19H14V16H20V-16H14Z', teamColor(p.team));
  c.restore();
}

function rimEffect(c: Ctx, cam: CourtCamera, p: PlayerState, s: MatchState, lob: boolean, t: number) {
  const rim = cam.project(rimX(p, s), 0, 3.05), scale = rim.scale;
  const b = cam.project(s.ballX, s.ballY, s.ballZ);
  const x = (b.x - rim.x) / scale, y = (b.y - rim.y) / scale;
  const d = Math.hypot(x, y), color = teamColor(p.team);
  c.save();
  c.translate(rim.x, rim.y);
  c.scale(scale, scale);
  c.lineJoin = 'round';
  if (lob && d > 32) {
    // Start outside the ball silhouette. End on the visible goal, never
    // reveal a predicted catch or a hidden outcome.
    const count = Math.min(22, Math.ceil(d / 14) + 3);
    const lift = Math.min(78, d * 0.35);
    for (let i = 1; i < count; i++) {
      const u = (i + (t * 4) % 1) / count;
      const px = x * (1 - u), py = (y - 4 * lift * u) * (1 - u);
      if (Math.hypot(px - x, py - y) > 15 && Math.hypot(px, py) > 16)
        oval(c, px, py, 3.6, 3.6, i % 2 ? paper : color, 1.8);
    }
    oval(c, 0, 0, 21, 10, '', 6);
    c.strokeStyle = color;
    c.lineWidth = 3;
    c.stroke();
  }
  if (p.z > 0.25 && d < 46) {
    const punch = 0.65 + 0.5 * clamp(1 - d / 46);
    c.scale(punch, punch);
    c.rotate(0.1 * Math.sin(t * 17));
    // Cut out the centre to keep the knuckles, net and orange ball visible.
    for (let i = 0; i < 4; i++) {
      shape(c, 'M18 -7L57 -14L29 0L42 8L15 9L21 3Z', i % 2 ? color : gold, 2.5);
      shape(c, 'M21 -4L42 -9L26 -1L32 4L21 5L25 1Z', paper);
      shape(c, 'M22 15L37 21L27 22Z', paper, 2);
      c.rotate(Math.PI / 2);
    }
  }
  c.restore();
}

// Paint after the body in screen space. All contours passed to shape() are
// static so the shared Path2D cache stays bounded throughout the match.
export function drawBasketballMoveVfx(
  ctx: Ctx, cam: CourtCamera, p: PlayerState, state: MatchState, kind: BasketballMoveKind, timeS: number,
): void {
  // A jump or a stun timer alone does not prove a block or an ankle break.
  // VfxManager handles confirmed outcomes once for the whole court.
  if (p.index !== state.owner || state.blocked || state.rimHit) return;
  if (kind !== 'dunk' && kind !== 'alleyoop') return;
  if (state.phase !== PlayPhase.Dunk &&
      !(kind === 'alleyoop' && state.phase === PlayPhase.Pass && state.oop)) return;
  rimEffect(ctx, cam, p, state, kind === 'alleyoop', Math.floor(timeS * 15) / 15);
}
