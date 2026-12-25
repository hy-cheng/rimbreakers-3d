import { motionHistory } from './illustratedMotion';
import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { Motion, Pose } from '../cartoonRig';
import type { CourtCamera } from '../court';
import type { Arm, Joint, Balance } from './body';
import { ballPoint, bindGrip } from './ball';
import { clamp } from './ink';


interface Receipt {
  mode: ReturnType<CourtCamera['getCameraMode']>;
  dir: number; view: Pose['view']; serial: number;
  last: number; at: number; x: number; y: number;
  front: Arm; rear: Arm;
  src?: Pose; copy?: Pose; contact?: Motion['contact'];
}
const receives = motionHistory<Receipt>();

// A quick return from the guide side can skip the one-tick catch at low rates.
// Record the visible pass, but wait for actual possession and a shot to move either hand.
export function catchShot(cam: CourtCamera, p: PlayerState, s: MatchState, m: Motion,
  joint: Joint, balanceJoint: Balance): Motion | undefined {
  const slot = receives(cam, p);
  const a = m.pose, v = slot.value, mode = cam.getCameraMode();
  slot.value = undefined;
  if (!a?.illustrated || s.freeze || s.paused || s.blocked || s.ultimate ||
      p.stun || p.down || p.crossAge || p.lay) return;
  if (p.actionId === EWebAction.CatchBall && a.action === 'catch' && p.actionPartner >= 0 &&
      ((s.phase === PlayPhase.Pass && s.owner === p.actionPartner) ||
       (s.phase === PlayPhase.Carry && s.owner === p.index))) {
    const side = mode === 'sideline' && a.view === 'side' && a.dir === 1;
    const back = mode === '2k' && a.view === 'back' && a.dir === -1;
    if (!side && !back) return;
    const b = ballPoint(cam, s);
    const x = (b.x - a.x) * a.dir / a.scale / (1 + .6 * a.squish);
    const y = (b.y - a.y) / a.scale / (1 - a.squish);
    if (y < -64 || y > -35 || (side ? x < -17 || x > 0 : x < -2 || x > 27)) return;
    slot.value = { mode, dir: a.dir, view: a.view, serial: p.actionSerial, last: s.live,
      at: s.live, x, y, front: [...a.front], rear: [...a.rear] };
    return;
  }
  if (!v || !a.grip || s.phase !== PlayPhase.Carry || s.owner !== p.index ||
      v.mode !== mode || v.dir !== a.dir || v.view !== a.view ||
      p.actionId !== EWebAction.ShotGather || ((p.actionSerial - v.serial) & 65535) !== 1 ||
      s.live < v.last || s.live - v.last > .08 || (p.actionAge >= .17 && v.src !== a) ||
      (!v.src && p.actionAge > .06)) return;
  const grip = a.grip;
  const u = clamp((s.live - v.at) / .18), w = u * u * (3 - 2 * u);
  const x = v.x + (grip[0] - v.x) * u, y = v.y + (grip[1] - v.y) * u;
  const arm = (sign: 1 | -1): Arm => {
    const key = sign === 1 ? 'rear' : 'front';
    const out: Arm = [...a[key]], start = v[key];
    for (const i of [0, 1] as const) out[i] = start[i] + (out[i] - start[i]) * w;
    out[2] = x + sign * 8.3 + (out[2] - grip[0] - sign * 8.3) * w;
    out[3] = y - 1.7 + (out[3] - grip[1] + 1.7) * w;
    const [sx, sy] = joint(a, 8.6 * sign, -22);
    // Keep the projected elbow clear as the wrists rotate into the shot pocket.
    if (sign === 1 && a.view === 'side') {
      const tuck = clamp((u - .37) / .35);
      out[0] += (out[2] + 6 - out[0]) * tuck * .93;
      out[1] += (out[3] - 2 - out[1]) * tuck * .8;
    }
    if (a.view === 'back' && sign === 1) out[0] = Math.max(out[0], out[2] + 7);
    if (a.view === 'side' && sign === -1) out[0] = Math.min(out[0], out[2] - 6);
    balanceJoint(out, sx, sy, out[2], out[3], 17.5);
    return out;
  };
  const front = arm(-1), rear = arm(1);
  for (const sign of [-1, 1] as const) {
    const [sx, sy] = joint(a, 8.6 * sign, -22);
    const hand = sign === 1 ? rear : front;
    if (Math.hypot(hand[2] - sx, hand[3] - sy) > 35) return;
  }
  v.last = s.live;
  slot.value = v;
  if (v.src !== a || !v.copy) {
    v.src = a;
    v.copy = { ...a };
  }
  const q = v.copy;
  Object.assign(q, { x: a.x, y: a.y, scale: a.scale, transfer: true,
    front, rear, grip: [x, y], ballX: x, ballY: y });
  bindGrip(cam, p, q, [x, y]);
  v.contact ??= m.contact ?? {};
  return { ...m, pose: q, wristMoved: true, contact: v.contact };
}
