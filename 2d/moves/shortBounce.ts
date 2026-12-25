import type { PlayerState } from '../../../sim/types';
import type { Pose } from '../../cartoonRig';
import type { Arm, Point } from '../body';
import { EWebAction, PlayPhase, type MatchState } from '../../../sim/types';
import type { CameraMode, CourtCamera, ProjectedPoint } from '../../court';
import { facing } from '../ball';
import { clamp } from '../ink';
import type { RecoveryGrip } from './recoveryBounce';

type ShortMark = {
  cam: CourtCamera; mode: CameraMode; serial: number; peer: number; owner: number; at: number;
};
export type ShortPush = ShortMark & {
  target: number; start: number; elapsed: number; across: number; done?: boolean;
};
const shortMarks = new WeakMap<RecoveryGrip, ShortMark>();

// A grounded, short bounce with a witnessed two-hand gather. Other feeds
// continue to use the existing recovery, pump, and long pass paths.
export function markShort(g: RecoveryGrip, s: MatchState) {
  const p = s.players[s.owner];
  if (s.phase !== PlayPhase.Carry || !p || p.actionId !== EWebAction.PassBounce ||
      p.pose !== 'Pass_Bounce' || p.z || p.down || p.stun || p.air || p.hold ||
      s.paused || s.freeze || s.ultimate || s.oop || s.blocked || s.rimHit) return;
  shortMarks.set(g, { cam: g.cam, mode: g.cam.getCameraMode(), serial: p.actionSerial,
    peer: p.actionPartner, owner: s.owner, at: s.live });
}

function shortValid(m: ShortMark, cam: CourtCamera, s: MatchState, moving = false) {
  const p = s.players[m.owner], q = s.players[m.peer];
  return s.phase === PlayPhase.Pass && m.owner === s.owner && m.cam === cam &&
    m.mode === cam.getCameraMode() && s.live >= m.at && s.live-m.at <= .071 &&
    p?.actionId === EWebAction.PassBounce && p.pose === 'Pass_Bounce' &&
    p.actionSerial === m.serial && p.actionPartner === m.peer &&
    q && (moving || (q.actionId === EWebAction.CatchBall && q.actionPartner === s.owner)) && q.team === p.team &&
    !s.blocked && !s.rimHit && !s.ultimate && !s.oop && !s.paused && !s.freeze &&
    s.message !== 'PASS TIP' && !p.z && !p.air && !p.stun && !p.down && !q.stun && !q.down;
}

export function shortPush(g: RecoveryGrip | undefined, cam: CourtCamera, s: MatchState): ShortPush | undefined {
  const m = g && shortMarks.get(g), start = s.playElapsed ?? -1;
  if (!m || s.live <= m.at || start < 0 || start > .071 || !shortValid(m, cam, s)) return;
  const p = s.players[m.owner], q = s.players[m.peer];
  const d = Math.hypot(q.x-p.x, q.y-p.y), duration = s.playDuration ?? 0;
  if (!(d > 1 && d < 2.3 && duration > .13 && duration < .21)) return;
  const { across, depth } = facing(cam, p);
  if (m.mode === 'sideline' ? depth > -.67 : (m.mode !== '2k' || Math.abs(across) < .85)) return;
  return { ...m, at: s.live, across, start, elapsed: start, target: q.actionSerial };
}

export function shortPoint(m: ShortPush, cam: CourtCamera, s: MatchState, b: ProjectedPoint) {
  // Looking down the passing lane, the simulated ball already leaves the
  // palm. Side-on, project the short forward push only until the bounce.
  if (m.mode !== '2k' || m.done) return;
  const t = s.playElapsed ?? -1;
  if (t < m.elapsed || t >= .1 || !shortValid(m, cam, s) || s.players[m.peer].actionSerial !== m.target) {
    m.done = true;
    return;
  }
  m.at = s.live;
  m.elapsed = t;
  const delayed = clamp((m.start-.034)/.032) * clamp((.1-t)/(.1-m.start));
  const weight = Math.sin(Math.PI*t/.1);
  b.x += m.across*b.scale*(15*weight-22*delayed);
  b.y += b.scale*(12*weight-17*delayed);
}

// A moving receiver can still be running at release. Start at the observed
// two-hand pocket and rejoin the existing path before floor contact.
export function gatheredBounce(g: RecoveryGrip | undefined, cam: CourtCamera, s: MatchState) {
  const mark = g && shortMarks.get(g);
  const duration = s.playDuration ?? 0, elapsed = s.playElapsed ?? -1;
  if (!g || !mark || duration <= .21 || duration > .4 || elapsed < 0 ||
      s.live <= mark.at || elapsed > s.live - mark.at + .002 || !shortValid(mark, cam, s, true)) return;
  const end = Math.min(.14, duration * .4);
  const receiver = s.players[mark.peer].id;
  const m = { ...mark, at: s.live };
  let last = elapsed;
  return (camera: CourtCamera, state: MatchState, ball: ProjectedPoint) => {
    const t = state.playElapsed ?? -1;
    if (t < last || t >= end || !shortValid(m, camera, state, true) ||
        state.players[m.peer].id !== receiver || Math.abs(state.live - m.at - (t - last)) > .002) return false;
    const p = state.players[m.owner], root = camera.project(p.x, p.y, p.z);
    const w = (1 - t / end) ** 1.6;
    ball.x += (root.x + g.x * root.scale - ball.x) * w;
    ball.y += (root.y + g.y * root.scale - ball.y) * w;
    projected.set(camera, { state, live: state.live, mode: m.mode, owner: m.owner,
      serial: m.serial, ball: { ...ball }, g });
    last = t;
    m.at = state.live;
    return true;
  };
}

// Only solve the hands against a release witnessed on this camera and frame.
const projected = new WeakMap<CourtCamera, {
  state: MatchState;
  live: number;
  mode: CameraMode;
  owner: number;
  serial: number;
  ball: ProjectedPoint;
  g: RecoveryGrip;
}>();
// The ball leaves a witnessed two-hand gather before the player draws.
// Only this camera's current release may drive the outgoing wrists.
export function observedBounce(cam: CourtCamera, p: PlayerState, s: MatchState) {
  const f = projected.get(cam);
  if (!f || f.state !== s || f.live !== s.live || f.mode !== cam.getCameraMode() ||
      f.owner !== s.owner || f.owner !== p.index || f.serial !== p.actionSerial ||
      s.phase !== PlayPhase.Pass || s.paused || s.freeze || s.blocked || s.oop || s.ultimate || s.rimHit) return;
  return f.ball;
}

export function followGather(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose, joint: (a: Pose, x: number, y: number) => Point, balance: (b: Arm, x: number, y: number, u: number, v: number, l: number) => void): Pose | undefined {
  const f = projected.get(cam), t = s.playElapsed ?? -1;
  if (!f || f.state !== s || f.live !== s.live || cam.getCameraMode() !== f.mode || s.paused || s.freeze || s.blocked || s.oop || s.ultimate || s.rimHit || f.owner !== p.index || p.index !== s.owner || p.actionSerial !== f.serial ||
    s.phase !== PlayPhase.Pass || t <= 0 || !a.illustrated)
    return;
  const end = Math.min(.14, (s.playDuration ?? 0) * .4);
  if (t >= end)
    return;
  const u = clamp((t - .018) / (end - .018)), w = 1 - u * u * (3 - 2 * u);
  const x = (f.ball.x - a.x) * a.dir / (a.scale * (1 + .6 * a.squish)), y = (f.ball.y - a.y) / (a.scale * (1 - a.squish));
  const start = f.g.x * f.ball.scale * a.dir / a.scale;
  const forward = Math.sign(x - start) || 1;
  const advance = clamp((t - .01667) / .055);
  const aim = start + forward * Math.min(Math.abs(x - start), 11 + 4 * advance);
  function arm(side: -1 | 1): Arm {
    const ref = side === -1 ? a.front : a.rear;
    const [sx, sy] = joint(a, side * 8.6, -22);
    const tx = aim + side * (7 - advance * 3), ty = Math.min(-39, Math.max(-42, y + 4)) - advance * 1.5;
    const scale = Math.min(1, 33 / Math.max(.01, Math.hypot(tx - sx, ty - sy)));
    const wx = sx + (tx - sx) * scale, wy = sy + (ty - sy) * scale;
    const ex = (sx + wx) / 2 + side * 8, ey = (sy + wy) / 2 + 2;
    const b: Arm = [ex, ey, wx, wy, 'open', ref[5]];
    for (const i of [0, 1, 2, 3] as const)
      b[i] = ref[i] + (b[i] - ref[i]) * w;
    const dx = b[2] - sx, dy = b[3] - sy, len = Math.max(1, Math.hypot(dx, dy));
    const depth = Math.min(side * forward > 0 ? 4.5 : 8, Math.sqrt(Math.max(0, 306 - len * len * .25)));
    const k = clamp(w * 1.6);
    b[0] += k * (sx + dx * .5 + side * dy * depth / len - b[0]);
    b[1] += k * (sy + dy * .5 - side * dx * depth / len - b[1]);
    balance(b, sx, sy, b[2], b[3], 18);
    return b;
  }
  return { ...a, front: arm(-1), rear: arm(1), outletArms: true };
}
