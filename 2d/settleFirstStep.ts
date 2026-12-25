import { ease as smooth } from './easing';
import type { CourtCamera } from '../court';
import type { Pose } from '../cartoonRig';
import type { Leg } from './body';
import { EWebAction, PlayPhase, type PlayerState, type MatchState } from '../../sim/types';
import { openGuardFeet } from './illustratedFootwear';
type StartGuard = {
  id: string;
  owner: number;
  time: number;
  x: number;
  y: number;
  dir: number;
  left: number;
  right: number;
  start?: number;
  sign?: number;
  early?: boolean;
};
const guards = new WeakMap<CourtCamera, Map<number, StartGuard>>();
export function settleFirstStep(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose, size: number, sole: (a: Pose, l: Leg) => {
  x: number;
  lift: number;
}) {
  let list = guards.get(cam);
  if (cam.getCameraMode() !== 'sideline' || a.action !== 'guard' || a.view !== 'back' || s.phase !== PlayPhase.Carry || p.team === s.team || p.stun || p.down || p.z > .04 || s.freeze || s.paused ||
    (p.actionId !== EWebAction.Idle && p.actionId !== EWebAction.Walk && p.actionId !== EWebAction.Jog)) {
    list?.delete(p.index);
    return;
  }
  const speed = Math.hypot(p.vx, p.vy);
  if (p.actionId === EWebAction.Idle && speed < .25) {
    openGuardFeet(a);
    if (!list)
      guards.set(cam, list = new Map());
    list.set(p.index, { id: p.id, owner: s.owner, time: s.live, x: p.x, y: p.y, dir: a.dir, left: sole(a, a.left).x, right: sole(a, a.right).x });
    return;
  }
  const q = list?.get(p.index);
  if (!q)
    return;
  // Measure travel along the camera axis from the last stationary pose.
  const axis = cam.lens.matrixWorld.elements;
  const vx = (p.vx * axis[0] + p.vy * axis[2]) * a.dir;
  if (q.id !== p.id || q.owner !== s.owner || q.dir !== a.dir || q.time > s.live || s.live - q.time > .08 ||
    (q.start == null && (p.actionId !== EWebAction.Walk || p.actionAge > .075 || Math.abs(vx) < .7 * speed || speed < .16)) ||
    (q.sign != null && q.sign * vx < .15)) {
    list?.delete(p.index);
    return;
  }
  q.time = s.live;
  q.start ??= s.live - p.actionAge;
  q.sign ??= Math.sign(vx);
  const t = s.live - q.start;
  if (t > .425) {
    list?.delete(p.index);
    return;
  }
  const dist = ((p.x - q.x) * axis[0] + (p.y - q.y) * axis[2]) * a.dir * 42 / size;
  const progress = Math.min(t / .157, Math.abs(dist) / 5);
  const arc = smooth(progress);
  if (t > .125 && q.early == null)
    q.early = sole(a, q.sign < 0 ? a.right : a.left).lift > .5;
  for (const side of [-1, 1]) {
    const leg = side < 0 ? a.left : a.right, foot = sole(a, leg);
    const lead = side === q.sign;
    const start = side < 0 ? q.left : q.right;
    const target = start - dist + (lead ? 0 : q.sign * 19.3 * arc);
    const slowRise = smooth((t - .155) / .025);
    const weight = lead ? 1 - smooth((t - .135) / .147) : q.early ? 1 - smooth((t - .205) / .115) : 1 - smooth((t - .352) / .072);
    const swing = lead ? Math.max(foot.lift, 2.8 * Math.sin(Math.PI * smooth((t - .15) / (q.early ? .099 : .139)))) * slowRise :
      3.3 * Math.sin(Math.PI * arc) + foot.lift * smooth((t - .243) / .041);
    const roll = lead === !!q.early && swing < 1.5 && t > .36 && sole(a, side < 0 ? a.right : a.left).lift < .15
      ? Math.max(0, 1.35 * smooth((t - .36) / .026) - swing) : 0;
    const lift = swing + roll - foot.lift;
    let dx = Math.max(-14, Math.min(14, target - foot.x)) * weight;
    if (lead && q.early) {
      const land = smooth((t - .176) / .093) * (1 - smooth((t - .361) / .059));
      dx += land * (start + q.sign * 20 - dist - foot.x - dx);
    }
    leg[2] += dx;
    leg[0] += .47 * dx;
    leg[3] -= lift;
    leg[1] -= .56 * lift;
  }
  openGuardFeet(a);
}
