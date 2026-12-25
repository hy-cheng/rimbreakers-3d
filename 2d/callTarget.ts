import { EWebAction, PlayPhase, type PlayerState, type MatchState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { Pose } from '../cartoonRig';
import type { Arm, Point } from './body';
import { clamp } from './ink';
import { ease } from './dunks/playback';

interface Signal {
  cam: CourtCamera;
  owner: number;
  serial: number;
  live: number;
  sign: number;
  dir: number;
  blocked: boolean;
  late?: boolean;
  descending?: boolean;
  start: number;
  runSerial?: number;
  source?: Pose;
  paint?: Pose;
}

type Approach = { cam: CourtCamera; owner: number; live: number; dir: number };
export interface CallLayer { call?: Signal; callApproach?: Approach }

// The first visible call can already be in profile at a lower frame rate.
// Only allow the trailing palm after an observed frontal walk.
function approach(layer: CallLayer, cam: CourtCamera, p: PlayerState, s: MatchState, a?: Pose) {
  const old = layer.callApproach;
  layer.callApproach = undefined;
  if (p.id !== 'tala_dizon' || !a?.illustrated || a.action !== 'run' || cam.getCameraMode() !== 'sideline' ||
      s.phase !== PlayPhase.Carry || s.owner === p.index || s.ultimate || s.paused || s.freeze ||
      p.stun || p.down || p.z || p.air) return false;
  if (p.actionId === EWebAction.Walk && a.view === 'front') {
    layer.callApproach = { cam, owner: s.owner, live: s.live, dir: a.dir };
    return false;
  }
  if (!old || old.cam !== cam || old.owner !== s.owner || old.dir !== a.dir ||
      a.view !== 'side' || p.actionId !== EWebAction.CallForBall) return false;
  const dt = s.live - old.live;
  return dt > .025 && dt < .08 && p.actionAge > 0 && p.actionAge < dt;
}

// Action ticks at 60 Hz, followed by shoulder-relative elbow and wrist.
// Extend before opening the palm and again while returning to the stride.
const trailingPalm = [
  [0,-6,14,6,22], [3,-8,14,-5,25], [5,-8,13,-14,21], [7,-11,11,-18,16],
  [10,-12,10,-22,4], [12,-13,9,-23,1], [14,-10,8,-21,11], [15,-9,8,-17.5,13],
  [17,-8,12,-13,20], [19,-9,14,-2,23], [21,-8,14,0,24],
];

function openPalm(a: Pose, t: number, [x, y]: Point) {
  const next = trailingPalm.findIndex(row => row[0] >= t);
  const i = next > 0 ? next : trailingPalm.length - 1;
  const from = trailingPalm[i - 1], to = trailingPalm[i];
  const u = clamp((t - from[0]) / (to[0] - from[0]));
  const key = from.map((z, j) => z + (to[j] - z) * u);
  if (t > 16 && a.front[2] > x + 7) {
    const relax = clamp((t - 16) / 3);
    key[1] += relax * 3;
    key[3] += relax * 4;
    key[4] -= relax * 3;
  }
  const w = clamp(t / 2) * clamp((21 - t) / 2);
  const arm: Arm & { palmForward?: boolean } = [...a.front];
  for (const j of [0, 1, 2, 3] as const) arm[j] += w * ((j % 2 ? y : x) + key[j + 1] - arm[j]);
  arm[4] = 'open';
  arm[5] = -.22;
  arm.palmForward = true;
  return arm;
}

// Called after the action-specific overlays have completed, including post recovery.
// The player's Motion owns this short-lived layer and resets it with the match.
export function callTarget(layer: CallLayer, cam: CourtCamera, p: PlayerState, s: MatchState,
  a: Pose | undefined, joint: (pose: Pose, x: number, y: number) => Point): Pose | undefined {
  let prior = layer.call;
  const missedStart = approach(layer, cam, p, s, a);
  if (prior && (prior.cam !== cam || prior.owner !== s.owner || prior.live > s.live || s.live - prior.live >= .08)) {
    prior = layer.call = undefined;
  }
  const o = s.players[s.owner];
  const run = p.actionId === EWebAction.Run;
  const t = run && prior ? (s.live - prior.start) * 60 : p.actionAge * 60;
  // A cancelled call may finish the far wrist's descent, but only while
  // still running free. Any receiving or higher priority action owns both arms.
  let finish = false;
  if (prior?.paint && !prior.blocked && prior.sign === 1 && prior.dir === a?.dir &&
      p.id === 'dani_reyes' && a.action === 'run' && a.view === 'side' && a.ballX === undefined &&
      t > 16.5 && t < 24.5 &&
      (run ? prior.runSerial === undefined || prior.runSerial === p.actionSerial :
        prior.runSerial === undefined && p.actionId === EWebAction.CallForBall &&
        prior.serial === p.actionSerial && p.actionPartner === s.owner) &&
      (s.phase === PlayPhase.Carry || (s.phase === PlayPhase.Pass &&
        o?.actionPartner !== p.index && s.relayReceiver !== p.index))) {
    const [x, y] = joint(a, 8.6, -22);
    finish = !!prior.descending || (t < 19.5 && a.rear[2] < x - 6 && a.rear[3] > y + 22 &&
      prior.paint.rear[2] > x + 10);
  }
  if (prior && !finish && (prior.serial !== p.actionSerial || prior.runSerial !== undefined)) {
    prior = layer.call = undefined;
  }
  if (!a?.illustrated || cam.getCameraMode() !== 'sideline' || !o || s.owner === p.index ||
      o.team !== p.team || p.team !== s.team || s.paused || s.freeze || s.ultimate ||
      p.air || p.z || p.stun || p.down || (a.action !== 'idle' && a.action !== 'run') ||
      (!finish && (prior?.descending || p.actionId !== EWebAction.CallForBall || p.actionPartner !== s.owner ||
        s.phase !== PlayPhase.Carry || t >= 22 ||
        s.players.some(d => d.team !== p.team && Math.hypot(d.x - p.x, d.y - p.y) < 1.4) ||
        (o.actionId !== EWebAction.Dribble && o.actionId !== EWebAction.Crossover_L && o.actionId !== EWebAction.Crossover_R)))) {
    layer.call = undefined;
    return;
  }
  const toward = (cam.project(o.x, o.y).x - a.x) / a.scale;
  let f = prior;
  if (!f) {
    // Do not ask for a feed on a side the runner will have left by the
    // first return drawing. Predict in court space and compare in screen space.
    const lead = 16 / 60 - p.actionAge;
    const ahead = cam.project(o.x + lead * o.vx, o.y + lead * o.vy).x -
      cam.project(p.x + lead * p.vx, p.y + lead * p.vy).x;
    const sign = Math.sign(toward) * a.dir;
    const late = missedStart && sign < 0;
    const blocked = ahead * toward <= 0 || (!late && a.view === 'side' && sign < 0) || p.actionAge > .055 || Math.abs(toward) < 30 ||
      s.players.some(d => d.team !== p.team && Math.hypot(d.x - p.x, d.y - p.y) < 2.35);
    f = layer.call = { cam, owner: s.owner, serial: p.actionSerial, live: s.live, start: s.live - p.actionAge, sign, dir: a.dir, blocked, late };
  }
  if (finish) {
    f.descending = true;
    if (run) f.runSerial = p.actionSerial;
  }
  f.live = s.live;
  // If either player unexpectedly cuts across, keep the ordinary stride
  // for the rest of this call. Never mirror a raised arm through the face.
  if (f.dir !== a.dir || toward * f.sign * a.dir <= 0 || (f.late && a.view !== 'side')) {
    f.blocked = true;
    f.descending = false;
    f.source = f.paint = undefined;
  }
  if (f.blocked || t <= 0) return;

  // On held gait drawings only placement moves. A new drawing
  // invalidates the raster but retains the same private canvas.
  if (f.source === a && f.paint && f.paint.dir === a.dir) {
    f.paint.x = a.x;
    f.paint.y = a.y;
    f.paint.scale = a.scale;
    return f.paint;
  }
  f.source = a;
  if (f.late) {
    const front = openPalm(a, t, joint(a, -8.6, -22));
    return f.paint = { ...a, front, density: 0, sprite: f.paint?.sprite };
  }
  if (f.descending) {
    const [x, y] = joint(a, 8.6, -22);
    const drop = clamp((t - 17) / 4, 0, 1);
    const rear: Arm & { palmForward?: boolean } = [
      x + 2 - 5 * drop, y + 12 + 3 * drop, x + 15 - 4 * drop, y + 11 + 7 * drop, 'open', .22
    ];
    rear.palmForward = true;
    return f.paint = { ...a, rear, density: 0, sprite: f.paint?.sprite };
  }
  const time = clamp(t / 10.5, 0, 1) * clamp((22 - t) / 11.5, 0, 1);
  const w = .86 * time + .14 * ease(time);
  if (w <= 0) return;
  const sign = f.sign, key = sign > 0 ? 'rear' : 'front';
  const [x, y] = joint(a, sign * 8.6, -22), arm = a[key];
  const [ex, ey, wx, wy] = arm;
  // Take the elbow out before bringing the hand up. On the way down,
  // the palm drops to shoulder level before folding back into the stride.

  let x1 = ex + (x + sign * 14 - ex) * w;
  let y1 = ey + (y + 7 - ey) * w;
  // A forearm folded across the jersey needs space below the elbow to open.
  const folded = t < 11 ? ease(((ex - wx) * sign - 6) / 9) * ease((ey - wy + 5) / 9) : 0;
  const cx = x + sign * (10 + 8 * folded), cy = y + 16 + 13 * folded;
  const u = 1 - w;
  const tx = u * u * wx + 2 * w * u * cx + w * w * (x + sign * 23);
  const ty = u * u * wy + 2 * w * u * cy + w * w * (y - 5);
  x1 -= sign * folded * Math.sin(Math.PI * clamp(t / 8)) * 5;
  const short = Math.max(0, 12 - Math.hypot(tx - x1, ty - y1));
  x1 -= sign * short * .32;
  y1 += short * (t < 11 ? 1 : -1);
  y1 = Math.max(y1, y + 8);
  const bound = Math.min(1, 17.3 / Math.hypot(x1 - x, y1 - y));
  x1 = x + (x1 - x) * bound; y1 = y + (y1 - y) * bound;
  const polar = Math.atan2(ty - y1, tx - x1);
  const dist = clamp(Math.hypot(tx - x1, ty - y1), 9, 17.5);
  // A change of stride beneath the offer can pull the wrist a second
  // time in the same drawing. Let the next held drawing finish the lift.
  let palmX = x1 + dist * Math.cos(polar), palmY = y1 + dist * Math.sin(polar);
  if (f.paint?.dir === a.dir && t < 10) {
    const prev = f.paint[key], dx = palmX - prev[2], dy = palmY - prev[3];
    const limit = Math.min(1, 21.75 / Math.hypot(dx, dy));
    const px = prev[2] + limit * dx, py = prev[3] + limit * dy;
    const reach = Math.hypot(x1 + px - palmX - x, y1 + py - palmY - y);
    if (limit < 1 && reach >= 8 && reach <= 17.3) { x1 += px - palmX; y1 += py - palmY; palmX = px; palmY = py; }
  }
  const hand: Arm & { palmForward?: boolean } = [x1, y1, palmX, palmY, 'open', sign * .22];
  hand.palmForward = true;
  return f.paint = { ...a, [key]: hand, density: 0, sprite: f.paint?.sprite };
}


