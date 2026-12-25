import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import { actorScale } from './ball';
import type { Leg } from './body';
import type { RecoveryPlant } from './guardRecovery';
import { clamp } from './ink';
import type { Action, JointPose } from './poseBlend';

type GuardPose = JointPose & { illustrated?: string; action: Action; recovery?: RecoveryPlant; rearClip?: boolean };
type Balance = (leg: Leg, x: number, y: number, wx: number, wy: number, limit: number) => void;
interface GuardStep {
  time: number;
  x: number;
  y: number;
  owner: number;
  action: EWebAction;
  pinEnd?: number;
  start?: number;
  direction?: number;
}
const steps = new WeakMap<GuardPose, GuardStep>();

export function minaGuardPivot(a: GuardPose, prev: GuardPose | undefined, p: PlayerState,
    s: MatchState, cam: CourtCamera, balanceJoint: Balance) {
  if (a.illustrated !== 'mina_takahashi' || cam.getCameraMode?.() !== '2k') return;
  // Keep the temple clip on its anatomical side until the head leaves rear view,
  // even if the rebound ends while Mina is still facing away.
  if (prev?.rearClip && a.view === 'back') a.rearClip = true;
  const before = prev && steps.get(prev);
  // Preserve the full pin release even across changes of view.
  const pinEnd = prev?.special === 'BoxPinned' ? s.live + .38 : before?.pinEnd;
  const mark: GuardStep = { time: s.live, x: p.x, y: p.y, owner: s.owner, action: p.actionId, pinEnd };
  const rearGuard = a.view === 'back' && a.action === 'guard' && a.poseAction === 'guard' &&
      !a.special && !a.sealStep && !a.recovery && a.modifier === 'none' && !p.down && !p.air && !p.stun &&
      p.z <= .04 && p.team !== s.team && s.phase === PlayPhase.Carry &&
      s.players[s.owner]?.actionId === EWebAction.ReboundGrab &&
      (p.actionId === EWebAction.Jog || p.actionId === EWebAction.Run);
  if (rearGuard && prev?.view !== 'back' && !s.ultimate && !s.oop) a.rearClip = true;
  if (pinEnd !== undefined && s.live <= pinEnd) {
    steps.set(a, mark);
    return;
  }
  if (!rearGuard) return;
  steps.set(a, mark);
  if (!prev || !before || before.owner !== mark.owner || prev.special || prev.recovery ||
      prev.view !== 'back' || prev.poseAction !== 'guard' || p.actionId !== EWebAction.Run) return;
  const dt = s.live - before.time;
  const width = a.right[2] - a.left[2];
  if (dt <= 0 || dt > .1 || width < 18) return;

  // Enter only when a wide jog collapses on a turn against projected travel.
  const basis = cam.lens.matrixWorld.elements;
  const dx = ((p.x - before.x) * basis[0] + (p.y - before.y) * basis[2]) * 42 / actorScale(p);
  if (before.start === undefined) {
    const priorWidth = prev.right[2] - prev.left[2];
    if (before.action !== EWebAction.Jog || a.dir === prev.dir || priorWidth < 46 ||
        priorWidth - width < 18 || dx * a.dir >= -1 || Math.min(prev.left[3], prev.right[3]) < -8) return;
  } else if (a.dir !== before.direction || prev.dir !== a.dir) return;
  const start = before.start ?? s.live, age = s.live - start;
  if (age < 0 || age > .095) return;
  mark.start = start;
  mark.direction = a.dir;

  // Match legs by screen side. Load the travel side and lift the opposite heel.
  // A serial redraw can precede the next drawing by only 1/60 s.
  const mirror = a.dir * prev.dir, u = Math.min(1, age * 15);
  for (const side of [-1, 1]) {
    const leg = side < 0 ? a.left : a.right;
    const old = side * mirror < 0 ? prev.left : prev.right;
    const x = old[2] * mirror;
    const limit = age === 0 ? (side < 0 ? Math.min(6.2, Math.abs(dx)) : 5.2) : 91 * dt;
    const tx = x + clamp(leg[2] - x, -limit, limit);
    const ty = side < 0 ? -5 + .56 * u * (leg[3] + 5) : -7.7 + 2.7 * u;
    // Let the knee follow the hip turn into the profile chase.
    const kx = old[0] * mirror, reach = age === 0 ? 7.8 : 119 * dt;
    leg[0] = kx + clamp(leg[0] + .26 * (tx - leg[2]) - kx, -reach, reach);
    leg[1] += .46 * (ty - leg[3]);
    leg[2] = tx;
    leg[3] = ty;
    leg[4] = 0;
    balanceJoint(leg, side * 5.4 * a.twist, a.hip + 1, tx, ty, 21.5);
  }
}
