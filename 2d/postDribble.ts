import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { Motion, Pose } from '../cartoonRig';
import type { CourtCamera } from '../court';
import type { Arm, Joint, Balance } from './body';
import { bindGrip } from './ball';
import { clamp } from './ink';


interface PostGrip {
  x: number; y: number; at: number; last: number; serial: number;
  src?: Pose; copy?: Pose;
}
export const postPalm = new WeakSet<Pose>();
const memo = new WeakMap<CourtCamera, PostGrip>();

// Keep the same palm over the high first dribble as Amara leaves the post.
export function postDribble(cam: CourtCamera, p: PlayerState, s: MatchState, m: Motion,
  joint: Joint, balanceJoint: Balance): Motion | undefined {
  if (p.id !== 'amara_okafor') return;
  const a = m.pose, v = memo.get(cam);
  memo.delete(cam);
  if (!a?.illustrated || s.phase !== PlayPhase.Carry || s.owner !== p.index ||
      cam.getCameraMode() !== 'sideline' || s.freeze || s.paused || s.blocked ||
      s.ultimate || p.stun || p.down || p.z || s.ballZ < .9 || a.dir !== -1) return;
  if (p.actionId === EWebAction.PostBackDown && a.grip && a.view === 'front' && a.grip[0] < 7) {
    memo.set(cam, { x: a.grip[0], y: a.grip[1], at: s.live, last: s.live, serial: p.actionSerial });
    return;
  }
  if (!v || s.live < v.last || s.live - v.last > .08 || s.live - v.at > .22 ||
      p.actionId !== EWebAction.Dribble || a.action !== 'dribble' || p.crossAge ||
      a.ballX === undefined || a.ballY === undefined ||
      ![1, 2].includes((p.actionSerial - v.serial) & 65535)) return;
  const u = clamp((s.live - v.at) / .15), j = u * u * (3 - 2 * u);
  if (u === 1 && v.src !== a) return;
  v.last = s.live;
  memo.set(cam, v);
  const x = v.x + (a.ballX - v.x) * j, y = v.y + (a.ballY - v.y) * u;
  const arm: Arm = [...a.rear];
  const w = clamp((u - .64) / .36), offset = .46 - 2.12 * j;
  const wx = x + 7.8 * Math.cos(offset), wy = y + 7.8 * Math.sin(offset);
  arm[2] = wx + (a.rear[2] - wx) * w;
  arm[3] = wy + (a.rear[3] - wy) * w;
  arm[0] = -6 + 21 * j + (a.rear[0] + 6 - 21 * j) * w;
  arm[1] = -43 - 2 * j + (a.rear[1] + 43 + 2 * j) * w;
  const [sx, sy] = joint(a, 8.6, -22);
  balanceJoint(arm, sx, sy, arm[2], arm[3], 17.5);
  if (v.src !== a || !v.copy) {
    v.src = a;
    v.copy = { ...a };
  }
  const q = v.copy;
  Object.assign(q, { x: a.x, y: a.y, scale: a.scale, rear: arm, ballX: x, ballY: y });
  postPalm.add(q);
  bindGrip(cam, p, q, [x, y]);
  return { ...m, pose: q };
}
