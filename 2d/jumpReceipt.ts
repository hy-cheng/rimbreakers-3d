import { ease } from './easing';
import type { Motion, Pose, ContactLayers } from '../cartoonRig';
import type { CourtCamera } from '../court';
import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { Arm, Point } from './body';
import { bindGrip } from './ball';
import { clamp } from './ink';
import { farReturn } from './moves/delivery';

interface Receipt {
  id: string;
  passer: number;
  source: string;
  serial: number;
  mode: ReturnType<CourtCamera['getCameraMode']>;
  at: number;
  phase: PlayPhase;
  age: number;
  point?: Point;
  motion?: Motion;
  sourcePose?: Pose;
  socket?: Point;
  contact: ContactLayers;
  restored?: boolean;
  far?: { receiver: number; serial: number; passer: number; live: number };
}

const receipts = new WeakMap<CourtCamera, Map<number, Receipt>>();

export function jumpReceiver(cam: CourtCamera, s: MatchState) {
  const far = farReturn.get(cam);
  if (far && far.live === s.live && far.passer === s.owner && s.phase === PlayPhase.Pass &&
      receipts.get(cam)?.get(far.receiver)?.far === far) return far.receiver;
}

// Track an observed jump pass, even if the passer lands before the catch.
// Wait for a real ShotGather before moving either palm to a shooting pocket.
export function jumpReceipt(
  cam: CourtCamera, p: PlayerState, s: MatchState, base: Motion | undefined,
  joint: (a: Pose, x: number, y: number) => Point,
  balanceJoint: (l: Arm, x: number, y: number, wx: number, wy: number, limit: number) => void,
) {
  let entries = receipts.get(cam);
  let r = entries?.get(p.index);
  const incoming = s.phase === PlayPhase.Pass && p.actionId === EWebAction.CatchBall &&
    p.actionPartner === s.owner;
  if (!r && !incoming) return;
  const mode = cam.getCameraMode();
  const clearDepth = () => {
    if (r?.far && farReturn.get(cam) === r.far) farReturn.delete(cam);
  };
  const stop = () => {
    clearDepth();
    entries?.delete(p.index);
  };
  const a = base?.pose;
  const gather = p.actionId === EWebAction.ShotGather;
  if (!base || !a || p.stun || p.down || s.ultimate || s.oop || s.blocked || s.message === 'PASS TIP' ||
      (!gather && (p.z || p.air))) return stop();
  if (r && (r.mode !== mode || r.id !== p.id || s.live < r.at || s.live - r.at > .075 ||
      s.players[r.passer]?.id !== r.source || (r.phase === PlayPhase.Carry && incoming))) return stop();

  let gap = 0;
  if (incoming) {
    const source = s.players[s.owner];
    if (!source || source === p || source.team !== p.team) return stop();
    if (!r) {
      if (source.actionId !== EWebAction.JumpPass) return;
      if (!entries) receipts.set(cam, entries = new Map());
      r = { id: p.id, mode, serial: p.actionSerial, passer: s.owner, source: source.id,
        at: s.live, phase: s.phase, age: p.actionAge, contact: {} };
      entries.set(p.index, r);
    }
    if (r.passer !== s.owner || r.serial !== p.actionSerial || p.actionAge < r.age) return stop();
    gap = (s.playDuration ?? 1) - (s.playElapsed ?? 0);
    if (gap < 0) return stop();
    if (gap > .165) {
      r.at = s.live;
      return;
    }
    // Align the incoming depth with the existing back-facing chest hold.
    // The flight coordinates and ball locator stay under the normal VFX path.
    if (gap <= .122 && a.view === 'back' &&
        cam.getDepth(source.x, source.y, 0) < cam.getDepth(p.x, p.y, 0)) {
      r.far ??= { receiver: p.index, serial: r.serial, passer: s.owner, live: s.live };
      r.far.live = s.live;
      farReturn.set(cam, r.far);
    } else clearDepth();
    const f = cam.project(s.ballX, s.ballY, s.ballZ);
    const dx = (f.x - a.x) * a.dir / a.scale;
    const side = a.view === 'side' ? Math.max(-3, Math.min(9, dx)) : Math.max(-8, Math.min(8, dx));
    r.point = [a.dir * side * (.55 + .45 * clamp(gap / .065)), Math.max(-55, Math.min(-48, (f.y - a.y) / a.scale))];
  } else {
    clearDepth();
    if (!r || s.owner !== p.index || s.phase !== PlayPhase.Carry) return stop();
    if (gather) {
      // At low cadence the entire one-tick receipt can be between samples.
      if (((p.actionSerial - r.serial) & 65535) !== 1 || !a.grip) return stop();
      // The original drawing may still be held after the palms have settled.
      // Put its unmodified arms back on the cached torso until the next tick.
      if (p.actionAge >= .09) {
        if (r.sourcePose !== a || !r.motion?.pose) return stop();
        if (!r.restored) {
          const { sprite, density, uniform } = r.motion.pose;
          const pose = { ...a, sprite, density, uniform, outletArms: true };
          r.motion = { ...base, pose, contact: r.contact, wristMoved: true };
          r.restored = true;
        }
        Object.assign(r.motion.pose!, { x: a.x, y: a.y, scale: a.scale });
        r.at = s.live;
        return r.motion;
      }
    } else if (p.actionId !== EWebAction.CatchBall || p.actionSerial !== r.serial ||
        p.actionPartner !== r.passer || p.actionAge < r.age) return stop();
  }
  if (!r.point) return stop();
  if (r.motion?.pose && r.at === s.live && r.phase === s.phase && r.age === p.actionAge) {
    const held = r.motion.pose;
    held.x = a.x; held.y = a.y; held.scale = a.scale;
    if (!incoming && r.socket) bindGrip(cam, p, held, r.socket);
    return r.motion;
  }
  const u = gather ? ease((p.actionAge + .016) / .105) : 0;
  const reach = gap ? ease((.165 - gap) / .13) : 1;
  const x = r.point[0] * a.dir, y = r.point[1];
  const socket: Point = [x, y];
  if (gather && a.grip) {
    socket[0] += u * (a.grip[0] - x);
    socket[1] += u * (a.grip[1] - y);
  }
  // Repaint only the arms between body drawings.
  const pose: Pose = { ...a, sprite: r.motion?.pose?.sprite, density: r.sourcePose === a ? r.motion?.pose?.density ?? 0 : 0,
    uniform: r.motion?.pose?.uniform, outletArms: true };
  for (const side of [-1, 1]) {
    const key = side === 1 ? 'rear' : 'front';
    const arm: Arm = [...a[key]];
    const [sx, sy] = joint(a, side * 8.6, -22);
    const elbow = a.view === 'side' ? sx - 14 : sx + side * (a.view === 'back' ? 12 : 9);
    const aim = [elbow, sy + 11, x + side * 8, y + 4];
    for (const i of [0, 1, 2, 3] as const) arm[i] += (aim[i] - arm[i]) * reach * (1 - u);
    if (!gather) arm[4] = 'open';
    balanceJoint(arm, sx, sy, arm[2], arm[3], 17);
    pose[key] = arm;
  }
  if (!incoming) {
    if (!gather) [pose.ballX, pose.ballY] = socket;
    bindGrip(cam, p, pose, socket);
  }
  r.sourcePose = a;

  r.at = s.live;
  r.phase = s.phase;
  r.age = p.actionAge;
  r.socket = socket;
  return r.motion = { ...base, pose, contact: r.contact, wristMoved: true };
}
