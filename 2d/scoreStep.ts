import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { Pose } from '../cartoonRig';
import type { Leg } from './body';
import { aimScoreShoes } from './illustratedFootwear';
import { turnFeet } from './posterTurn';

type Foot = { x: number; lift: number; floor: number; width: number };
type Step = {
  source: Pose; owner: number; age: number; time: number; serial: number;
  mode: string; feet: Foot[]; out?: Pose; tuck?: boolean; follow?: boolean;
};
const trail = new WeakMap<CourtCamera, Step>();

// Match feet in screen order when Val changes facing during her celebration.
// Keep the unmodified pose as input to the next native running stride.
export function scoreStep(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose | undefined,
  sole: (pose: Pose, leg: Leg) => Foot): Pose | undefined {
  if (p.id !== 'val_kovacs') return;
  const prev = trail.get(cam);
  trail.delete(cam);
  if (!a || a.action !== 'run' || p.actionId !== EWebAction.CelebrateScore ||
      s.phase !== PlayPhase.Inbound || s.owner === p.index || p.down || p.stun ||
      p.air || p.z > 0 || s.ultimate || p.actionAge > .31 || p.actionAge < 0) return;

  const mode = cam.getCameraMode();
  const m: Step = { source: a, owner: s.owner, age: p.actionAge, time: s.live,
    serial: p.actionSerial, mode, feet: [sole(a, a.left), sole(a, a.right)] };
  trail.set(cam, m);
  if (!prev || prev.owner !== m.owner || prev.serial !== m.serial || prev.mode !== mode ||
      s.live < prev.time || s.live - prev.time > .081) return;
  if (prev.source === a) {
    // Reuse the painted body on the usual 15 Hz clock.
    prev.time = s.live;
    prev.age = p.actionAge;
    trail.set(cam, prev);
    if (prev.out) Object.assign(prev.out, { x: a.x, y: a.y, scale: a.scale });
    return prev.out;
  }
  if (a.tick !== prev.source.tick + 1 || s.live <= prev.time || p.actionAge <= prev.age) return;

  const same = a.dir === prev.source.dir;
  const lateral = mode === 'sideline';
  const spread = Math.abs(m.feet[0].x - m.feet[1].x);
  const tuck = prev.tuck && same && spread < 5 && m.feet[0].lift > 7 && m.feet[1].lift < 1;
  const follow = (prev.follow || tuck) && same;
  if (!follow && (same || a.view !== 'front')) return;
  // Allow one extra drawing for a wide stance closing or the trailing shoe
  // crossing the support shin at a low frame rate.
  m.tuck = !follow && lateral && m.feet[0].lift > 8;
  m.follow = !follow && lateral && Math.abs(prev.feet[0].x - prev.feet[1].x) > 30 && spread < 18;
  const out: Pose = { ...a, left: [...a.left], right: [...a.right] };
  if (lateral) aimScoreShoes(out);
  const raised = m.feet[1].lift > m.feet[0].lift ? 1 : 0;
  for (let i = 0; i < 2; i++) {
    const prior = prev.feet[1 - i], f = m.feet[i], side = i ? 1 : -1;
    const leg = i ? out.right : out.left;
    const swap = Math.abs(prior.lift - f.lift) > 4;
    const transfer = !lateral && swap && m.feet[1].lift > 5;
    const highTrail = lateral && i === 0 && f.lift > 8;
    let dx = (-prior.x - f.x) * (lateral ? .44 : .38) + (highTrail ? 4.4 : 0);
    if (tuck) dx = i ? 0 : -4.7 - f.x;
    else if (follow) dx = side * Math.max(0, 11 - side * f.x);
    else if (transfer) dx = i ? Math.max(2, 4.8 - Math.max(0, f.x - 6) * .58) : -3.7;

    // Ease the raised shoe without lifting the loaded one.
    const mid = Math.max(.2, f.lift + (prior.lift - f.lift) * (swap ? .46 : .25) - (lateral ? 0 : .85));
    const lift = follow ? f.lift : Math.min(mid, i === raised ? (lateral ? 10 : 4) : f.lift);
    leg[2] += dx;
    leg[3] -= lift - f.lift;
    const x = f.x + dx, y = f.floor - lift, root = side * 5.4 * a.twist, hip = a.hip + 1;
    const bias = highTrail ? 2 : !transfer && !lateral && swap ? -1.4 : 0;
    const bend = Math.min(tuck ? 12 : 10, Math.max(2.6, leg[0] - (f.x + root) * .5 + bias));
    leg[0] = (x + root) * .5 + bend;
    leg[1] = (hip + y) * .5 - bend * (x - root) / (y - hip) - (transfer || lateral && i === 0 ? 1.6 : 0);
    turnFeet.set(leg, { ...f, x, lift });
  }
  m.out = out;
  return out;
}
