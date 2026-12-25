import type { CourtCamera } from '../court';
import type { Pose } from '../cartoonRig';
import type { Arm, Point } from './body';
import { EWebAction, PlayPhase, type PlayerState, type MatchState } from '../../sim/types';
import { clamp } from './ink';
import { ease } from './dunks/playback';

type Jump = { slot: number; serial: number; live: number; shot: boolean };
const jumps = new WeakMap<CourtCamera, Jump>();
const native = new WeakMap<Pose, Arm>();

// The sim clears the airborne height at launch. Complete only a witnessed
// high rebound-to-putback, keeping the camera and free ball independent.
function height(cam: CourtCamera, p: PlayerState, s: MatchState) {
  const last = jumps.get(cam);
  jumps.delete(cam);
  if (cam.getCameraMode?.() !== '2k' || p.index !== s.owner || p.team !== s.team ||
      p.actionId !== EWebAction.Putback || p.stun || p.down || s.ultimate || s.oop ||
      s.blocked || s.rimHit) return;
  if (s.phase === PlayPhase.Carry && p.z >= .5 && p.pose === 'Rebound_Catch') {
    jumps.set(cam, { slot: p.index, serial: p.actionSerial, live: s.live, shot: false });
    return;
  }
  const t = s.playElapsed ?? 1;
  if (!last || p.z || p.pose !== 'Putback' || s.phase !== PlayPhase.Shot ||
      last.slot !== p.index || last.serial !== p.actionSerial || s.live < last.live ||
      s.live - last.live > .084 || (!last.shot && t > .084) || t < 0 || t > .34) return;
  last.live = s.live;
  last.shot = true;
  jumps.set(cam, last);
  return 23.5 * (1 - ease(t / .24));
}

export function putbackDrop(cam: CourtCamera, p: PlayerState, s: MatchState, old?: Pose) {
  if (p.id !== 'mina_takahashi') return 0;
  const lift = height(cam, p, s);
  if (old && lift === undefined) {
    const saved = native.get(old);
    if (saved) {
      old.rear = saved;
      old.density = 0;
      native.delete(old);
    }
  }
  return lift ?? 0;
}

function rising(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose, x: number) {
  return p.id === 'mina_takahashi' && p.index === s.owner && p.team === s.team &&
    s.phase === PlayPhase.Carry && p.actionId === EWebAction.Putback &&
    p.pose === 'Rebound_Catch' && !p.stun && !p.down && !s.ultimate && !s.oop &&
    !s.blocked && !s.rimHit && a.action === 'gather' && a.illustrated &&
    a.view === 'back' && a.dir === -1 && cam.getCameraMode() === '2k' &&
    p.z > .02 && p.lay > .185 && p.lay <= .38 && x > 0;
}

// The high rear hold overshoots the launch. Ease the palms toward the
// release through the second rise only, leaving free flight independent.
export function putbackRise(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose,
  x: number, y: number): Point | undefined {
  if (!rising(cam, p, s, a, x)) return;
  const w = ease((p.lay - .185) / .119);
  const tx = 33 - 4.1 * clamp((p.lay - .26) / .107);
  const ty = -76 - 6.2 * Math.pow(clamp((p.lay - .263) / .104), 1.9);
  return [x + (tx - x) * w, y + (ty - y) * w];
}

// Clear the released ball on its outer edge, with the original elbow pole.
// Work only on fresh drawings, keeping both arm segments under 18 units.
export function guideRelease(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose,
  joint: (pose: Pose, x: number, y: number) => Point) {
  // Slide the elbows along the shoulder-to-palm axes. Keep the original
  // bend and both grip points while sharing reach between the bones.
  if (rising(cam, p, s, a, a.ballX ?? 0)) {
    for (const side of [-1, 1]) {
      const [x, y] = joint(a, 8.6 * side, -22);
      const arm = side === 1 ? a.rear : a.front;
      const dx = arm[2] - x, dy = arm[3] - y;
      const span = dx * dx + dy * dy;
      if (span < 1) continue;
      const projection = ((arm[0] - x) * dx + (arm[1] - y) * dy) / span;
      const shift = clamp(projection, .4, .6) - projection;
      arm[0] += dx * shift;
      arm[1] += dy * shift;
    }
    return;
  }
  if (p.id !== 'mina_takahashi' || a.density || a.view !== 'back' || a.dir !== -1 ||
      (s.playElapsed ?? 1) > .26 || !jumps.get(cam)?.shot || native.has(a)) return;
  const w = 1 - ease(((s.playElapsed ?? 1) - .025) / .236);
  const arm = a.rear;
  const [sx, sy] = joint(a, 8.6, -22);
  const dx = arm[2] + (38 - arm[2]) * w - sx;
  const dy = arm[3] + (-88 - arm[3]) * w - sy;
  const d = Math.hypot(dx, dy);
  if (d < 1) return;
  const k = Math.min(1, 35 / d);
  native.set(a, arm);
  a.rear = [sx + dx*k*.5 - dy/d, sy + dy*k*.5 + dx/d, sx + dx*k, sy + dy*k, 'open', arm[5]];
}

