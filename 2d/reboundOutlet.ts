import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { ContactLayers, Pose } from '../cartoonRig';
import type { Arm, Point } from './body';
import { bindGrip } from './ball';

interface Drawing {
  tick: number;
  pose: Pose;
  contact: ContactLayers;
  wristMoved: boolean;
}
interface Outlet {
  at: number;
  serial: number;
  dir: number;
  team: number;
  age?: number;
  phase?: PlayPhase;
  partner?: number;
  peer?: string;
  direction?: number;
  release?: number;
  socket?: Point;
  draw?: Drawing;
}

const history = new WeakMap<CourtCamera, Map<number, Outlet>>();
const mix = (a: number, b: number, u: number) => a + (b - a) * u;
function sample(keys: readonly number[], frame: number) {
  const t = Math.min(keys.length - 1, frame);
  return mix(keys[Math.floor(t)], keys[Math.ceil(t)], t % 1);
}

// Elbow and wrist tracks in screen-facing coordinates. The two wing passes
// share their follow-through once the ball leaves the hands.
const overhead = [
  [
    [4,-9,3,-13,-15,-24,-24,-24,-24,-23,-22,-21,-21,-21,-21],
    [-57,-62,-64,-61,-62,-60,-61,-58,-56,-54,-54,-55,-59,-62,-65],
    [18,10,10,-5,-19,-31,-38,-38,-34,-30,-25,-19,-14,-9,-4],
    [-70,-76,-78,-77,-78,-69,-62,-62,-65,-68,-70,-72,-73,-74,-75],
  ],
  [
    [22,16,-4,-4,3,-5,-5,-4,-3,-2,9,18,19,19,21],
    [-60,-67,-66,-74,-74,-65,-61,-61,-62,-58,-58,-62,-62,-62,-70],
    [33,24,-1,1,-9,-17,-19,-19,-15,-9,-3,4,10,15,20],
    [-70,-76,-82,-92,-88,-76,-75,-76,-78,-73,-73,-76,-78,-80,-85],
  ],
] as const;
const shortWing = [
  [
    [-23,-19,-17,-16,-19,-24,-24],
    [-59,-61,-62,-61,-62,-60,-61],
    [-34,-30,-26,-24,-24,-31,-38],
    [-70,-77,-82,-82,-80,-69,-62],
  ],
  [
    [-4,2,6,8,5,-5,-5],
    [-57,-62,-68,-70,-70,-65,-61],
    [-18,-14,-10,-8,-11,-17,-19],
    [-70,-77,-82,-85,-80,-76,-75],
  ],
] as const;

export function reboundOutlet(a: Pose | undefined, tick: number, cam: CourtCamera, p: PlayerState, s: MatchState,
    joint: (pose: Pose, x: number, y: number) => Point,
    balance: (arm: Arm, sx: number, sy: number, wx: number, wy: number, limit: number) => void): Drawing | undefined {
  let players = history.get(cam);
  const stop = () => { players?.delete(p.index); return undefined; };
  if (!a || p.id !== 'mina_takahashi' || cam.getCameraMode() !== '2k' || p.index !== s.owner ||
      s.blocked || s.ultimate || s.oop || p.down || p.stun) return stop();
  const carry = s.phase === PlayPhase.Carry;
  if (p.actionId === EWebAction.Putback && carry && a.view === 'back' && a.ballX !== undefined && p.z < .6) {
    if (!players) history.set(cam, players = new Map());
    players.set(p.index, { at: s.live, serial: p.actionSerial, dir: a.dir, team: p.team });
    return;
  }
  const h = players?.get(p.index);
  if (!h) return;
  const peer = s.players[p.actionPartner];
  if (!peer || peer.team !== p.team || peer === p || p.team !== h.team || p.actionId !== EWebAction.JumpPass ||
      (!carry && s.phase !== PlayPhase.Pass) || p.actionAge > .2834 || ((p.actionSerial - h.serial) & 65535) !== 1 ||
      s.live < h.at || s.live - h.at > .081 || p.actionAge < (h.age ?? 0) || (h.release !== undefined && carry)) return stop();
  const dx = (cam.project(peer.x, peer.y, 0).x - cam.project(p.x, p.y, 0).x) / a.scale;
  const direction = -Math.sign(dx), sameWing = direction !== h.dir;
  if (Math.abs(dx) < 20 || (!h.draw && (!carry || p.actionAge > .07))) return stop();
  if (h.draw && (h.partner !== p.actionPartner || h.peer !== peer.id || h.direction !== direction)) return stop();
  if (h.draw && h.at === s.live) {
    if (h.age !== p.actionAge || h.phase !== s.phase) return stop();
    if (carry) bindGrip(cam, p, h.draw.pose, h.socket);
    return h.draw;
  }
  h.partner = p.actionPartner;
  h.peer = peer.id;
  h.direction = direction;
  h.at = s.live;
  h.phase = s.phase;
  h.age = p.actionAge;

  // Align the extension to the first observed free frame even if a display
  // interval skipped the release. Never alter the free ball trajectory.
  let frame = p.actionAge * 60;
  if (!carry) {
    h.release ??= p.actionAge;
    if (h.release >= .28) return stop();
    frame = Math.max(6, 6 + (p.actionAge - h.release) * 60 * (11 / (17 - h.release * 60)));
  }
  const last = h.draw;
  const holdTurn = last?.pose.view === 'back' && carry && frame >= 1.5 && frame < 2.5;
  const fresh = !last || (tick !== last.tick && !holdTurn);
  const pose: Pose = fresh ? { ...a, sprite: last?.pose.sprite, density: 0 } : last.pose;
  pose.x = a.x;
  pose.y = a.y;
  pose.scale = a.scale;
  if (fresh) {
    const back = carry && frame < 1.5;
    pose.view = back ? 'back' : 'side';
    pose.dir = back ? h.dir : -direction;
    if (!sameWing && frame < 6) for (const side of [-1, 1]) {
      const key = side === 1 ? 'right' : 'left';
      pose[key] = [...a[key]];
      const stage = frame < 2.5 ? frame / 5 : (6 - frame) / 7;
      pose[key][2] += (side * 16.5 - pose[key][2]) * 2 * stage;
    }
  }
  const sign = pose.dir * direction;
  const fade = Math.max(0, Math.min(1, (frame - 14) / 3));
  for (const lead of [false, true]) {
    const side = lead ? -sign : sign;
    const key = side > 0 ? 'rear' : 'front';
    const [sx, sy] = joint(pose, side * 8.6, -22);
    const old = a[key];
    const tracks = sameWing && frame <= 6 ? shortWing : overhead;
    const [ex, ey, wx, wy] = holdTurn && !sameWing
      ? (lead ? [-11, -69, -2, -77] : [3, -70, 10, -80])
      : tracks[lead ? 0 : 1].map(keys => sample(keys, frame));
    const arm: Arm = [mix(ex * sign, old[0], fade), mix(ey, old[1], fade),
      mix(wx * sign, old[2], fade), mix(wy, old[3], fade), old[4], old[5] * fade];
    const length = Math.hypot(arm[2] - sx, arm[3] - sy);
    if (length > 33.9) {
      arm[2] = sx + (arm[2] - sx) * 33.9 / length;
      arm[3] = sy + (arm[3] - sy) * 33.9 / length;
    }
    if (lead && frame >= 14 && frame < 17) {
      arm[0] -= sign * Math.sin(Math.PI * fade) * 7;
      arm[1] -= 5 * Math.sin(Math.PI * fade);
    }
    balance(arm, sx, sy, arm[2], arm[3], 17);
    pose[key] = arm;
  }
  if (carry) {
    pose.ballX = sample(sameWing ? [-26,-22,-18,-17,-20,-28,-43] : [26,17,6,-4,-16,-28,-43], frame) * sign;
    pose.ballY = sample([-76,-82,-86,-87,-84,-77,-65], frame);
    h.socket = [pose.ballX, pose.ballY];
    bindGrip(cam, p, pose, h.socket);
  } else {
    pose.ballX = pose.ballY = undefined;
  }
  pose.outletArms = !carry;
  h.draw = { tick: holdTurn && last ? last.tick : tick, pose, contact: last?.contact ?? {}, wristMoved: true };
  return h.draw;
}
