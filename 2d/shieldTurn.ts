import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { Motion, Pose } from '../cartoonRig';
import type { CourtCamera } from '../court';
import type { Arm, Joint, Balance } from './body';
import { bindGrip } from './ball';
import { clamp } from './ink';


interface ShieldGrip {
  mode: ReturnType<CourtCamera['getCameraMode']>;
  serial: number; id: number; last: number; x: number; y: number;
  start?: number; src?: Pose; copy?: Pose; contact?: Motion['contact'];
}
export const shielded = new WeakSet<Pose>();
const trackedShield = new WeakMap<CourtCamera, ShieldGrip>();

// A stationary turn reverses local X while the ball stays on the protected side.
export function shieldTurn(cam: CourtCamera, p: PlayerState, s: MatchState, m: Motion,
  joint: Joint, balanceJoint: Balance): Motion | undefined {
  if (p.id !== 'amara_okafor') return;
  const a = m.pose, v = trackedShield.get(cam), mode = cam.getCameraMode();
  trackedShield.delete(cam);
  if (!a?.illustrated || s.phase !== PlayPhase.Carry || s.owner !== p.index ||
      s.freeze || s.paused || s.blocked || s.ultimate || p.stun || p.down || p.z ||
      p.crossAge || p.actionId !== EWebAction.BallProtect || a.action !== 'dribble' ||
      a.ballX === undefined || a.ballY === undefined ||
      Math.hypot(p.vx, p.vy) > (v?.src === a ? 1.25 : .05)) return;
  if (a.dir === 1) {
    trackedShield.set(cam, { mode, serial: p.actionSerial, id: p.actionPartner,
      last: s.live, x: a.ballX, y: a.ballY });
    return;
  }
  if (!v || v.id !== p.actionPartner || v.mode !== mode || p.actionSerial !== v.serial ||
      s.live < v.last || s.live - v.last > .08 || a.view !== 'back' || s.ballZ > .75) return;
  v.start ??= v.last;
  const u = clamp((s.live - v.start) / (mode === '2k' ? .1 : .15));
  if (u === 1 && v.src !== a) return;
  v.last = s.live;
  trackedShield.set(cam, v);
  const x = -v.x + (v.x + a.ballX) * u;
  const y = v.y + (a.ballY - v.y) * u - 8 * Math.sin(Math.PI * u);

  const guide = (k: 1 | -1): Arm => {
    const live = k === 1 ? a.rear : a.front;
    const out: Arm = [...live];
    const w = k === 1 ? clamp((u - .58) / .32) : clamp((u - .25) / .36);
    const gx = x + (k === 1 ? 6.8 : 2.5), gy = y - (k === 1 ? 4.8 : 7.2);
    const [sx, sy] = joint(a, k * 8.6, -22);
    out[2] = k === 1 ? Math.max(-6, gx) : gx;
    out[3] = gy;
    out[0] = sx + k * 9;
    out[1] = sy + 13;
    for (const n of [0, 1, 2, 3] as const) out[n] += (live[n] - out[n]) * w;
    balanceJoint(out, sx, sy, out[2], out[3], 17.5);
    return out;
  };
  if (v.src !== a || !v.copy) {
    v.src = a;
    v.copy = { ...a };
  }
  const q = v.copy;
  Object.assign(q, { x: a.x, y: a.y, scale: a.scale, transfer: true,
    rear: guide(1), front: guide(-1), ballX: x, ballY: y });
  shielded.add(q);
  bindGrip(cam, p, q, [x, y]);
  v.contact ??= m.contact ?? {};
  return { ...m, pose: q, wristMoved: true, contact: v.contact };
}
