import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { Pose } from '../cartoonRig';
import { motionHistory } from './illustratedMotion';
import { smoothStep as ramp } from './easing';

type Feed = { from: number; sender: string; team: number; began: number; last: number; receive?: number; dir: number };
const glances = motionHistory<Feed>();
const sweeps = new WeakMap<NonNullable<Pose['gaze']>, { weight: number; pull: number; bow: number }>();
export function retreatSweep(a: Pose) {
  return a.gaze && sweeps.get(a.gaze);
}
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

// A fast retreat can put the pass behind the shoulder while the receiving
// hip is still in profile. Turn the eyes through the front drawing once,
// then follow the hands down to the pocket as they cross the sternum.
export function backpedalLook(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose) {
  if (a.illustrated !== 'nadege_pierre_louis' || cam.getCameraMode() !== 'sideline') return;
  const slot = glances(cam, p);
  const held = s.owner === p.index && s.phase === PlayPhase.Carry && p.actionId === EWebAction.CatchBall;
  const sender = s.players[held ? p.actionPartner : s.owner];
  const feed = s.phase === PlayPhase.Pass && sender?.actionPartner === p.index;
  if ((!held && !feed) || !sender || sender.team !== p.team || sender.index === p.index ||
      s.stop || s.blocked || s.oop || s.ultimate || p.z > .04 || p.air || p.stun || p.down ||
      (a.action !== 'run' && a.action !== 'catch')) {
    slot.value = undefined;
    return;
  }
  let step = slot.value;
  if (step && (step.sender !== sender.id || step.from !== sender.index || step.team !== p.team ||
      step.dir !== a.dir || s.live < step.last || s.live - step.last > .08 || s.live - step.began > .58))
    step = slot.value = undefined;
  if (!step) {
    if (!feed || a.view !== 'side') return;
    const v = cam.lens.matrixWorld.elements;
    const speed = Math.hypot(p.vx, p.vy);
    const back = (p.vx * v[0] + p.vy * v[2]) * a.dir;
    const across = ((s.ballX - p.x) * v[0] + (s.ballY - p.y) * v[2]) * a.dir;
    if (speed < 2.5 || back > -.55 * speed || across > -.85 ||
        p.faceX * p.vx + p.faceY * p.vy > -.4 * speed) return;
    step = slot.value = { from: sender.index, sender: sender.id, team: p.team,
      began: s.live, last: s.live, dir: a.dir };
  }
  step.last = s.live;
  if (held) step.receive ??= s.live;
  const turn = clamp01((s.live - step.began) / .103);
  const remaining = step.receive !== undefined ? step.receive - s.live
    : s.playDuration ? Math.max(0, s.playDuration - (s.playElapsed ?? 0)) : Infinity;
  const settle = clamp01((.045 - remaining) / .110);
  // The original camera look can still swing behind her ear after the catch.
  // Keep the profile through that trailing sweep, then release it immediately.
  if (settle >= 1 && a.view === 'side' && (!a.gaze || (a.gaze.side > .63 && a.gaze.depth > -.48))) return;
  const side = 1 - 2 * turn * (1 - settle);
  return (source: Pose) => {
    // Preserve the original sockets while the near forearm crosses the
    // jersey. Only the sleeve's visible side and its paint order turn.
    const gaze = { side, depth: .24 };
    const head: Pose = { ...source, profileSleeve: true, gaze };
    // During a fast retreat the braids first trail the moving shoulders,
    // then overtake them as the stance brakes underneath the catch.
    const weight = ramp(0, .15, s.live - step.began) * (1 - ramp(.068, .145, -remaining));
    const pull = step.dir * (1 - 2 * ramp(-.052, .096, -remaining));
    const bow = step.dir * (1 - 2 * ramp(-.11, .058, -remaining));
    sweeps.set(gaze, { weight, pull, bow });
    const body: Pose = { ...source, view: 'side', profile: true, square: false, quarter: undefined };
    return { head, body, mark: p, acrossChest: source.view === 'back' };
  };
}
