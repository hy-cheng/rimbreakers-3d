import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { Pose } from '../cartoonRig';
import type { Leg } from './body';
import { poseHz } from './poseBlend';

// Only cloned legs use a court-relative floor.
const supportFloor = new WeakMap<Leg, number>();
type Plant = {
  x: number;
  y: number;
  lift?: number;
  done?: number;
  calf?: [number, number];
};
type Support = {
  serial: number;
  time: number;
  dir: number;
  x: number;
  y: number;
  last?: Plant[];
  exit?: number;
  first?: number;
  marks: Plant[];
};
const supports = new WeakMap<CourtCamera, Support>();
export const fumbleFloor = (leg: Leg) => supportFloor.get(leg);

export function valFumble(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose | undefined,
  sole: (a: Pose, leg: Leg) => { x: number; floor: number; lift: number },
  balanceJoint: (leg: Leg, hx: number, hy: number, x: number, y: number, limit: number) => void): Pose | undefined {
  if (p.id !== 'val_kovacs') return;
  const old = supports.get(cam);
  const loose = s.phase === PlayPhase.Loose && p.actionId === EWebAction.Fumble && a?.poseAction === 'stun';
  const duration = p.actionId === EWebAction.Idle ? .16 : .065;
  const guard = old && old.last && s.phase === PlayPhase.Carry &&
    s.owner !== p.index && a?.poseAction === 'guard' && old.dir === a.dir &&
    (p.actionId === EWebAction.Idle || p.actionId === EWebAction.Walk || p.actionId === EWebAction.Jog) &&
    s.live > old.time && s.live - old.time < .09 && s.live - (old.exit ?? old.time) < duration;
  if (!a || (!loose && !guard) ||
    s.freeze || s.paused || p.down || p.stun || s.ultimate || s.rimHit ||
    s.hasRebound || s.blocked) {
    supports.delete(cam);
    return;
  }
  const v = cam.lens.matrixWorld.elements;
  const sx = a.scale * a.dir * (1 + .6 * a.squish), sy = a.scale * (1 - a.squish);
  const scale = 42 * cam.project(p.x, p.y).scale;
  function mark(x: number): Plant {
    const d = x * sx / scale;
    return { x: p.x + d * v[0], y: p.y + d * v[2] };
  }
  const t = p.actionAge;
  if (!old || (!guard && (old.exit !== undefined || old.serial !== p.actionSerial || old.dir !== a.dir ||
    s.live <= old.time || s.live - old.time > .09 || t < .051))) {
    supports.set(cam, { serial: p.actionSerial, time: s.live, dir: a.dir, x: p.x, y: p.y,
      marks: [mark(sole(a, a.left).x), mark(sole(a, a.right).x)] });
    return;
  }
  const entering = old.first === undefined;
  // Velocity can be zero during a loss. Infer the trailing leg from displacement.
  old.first ??= ((p.x - old.x) * v[0] + (p.y - old.y) * v[2]) * a.dir < 0 ? 1 : 0;
  // Start only on an observed guard transition. Account for the elapsed render interval.
  if (guard) old.exit ??= old.time;
  const mix = guard ? 1 - Math.pow(Math.max(0, 1 - (s.live - old.exit!) / duration), 1.2) : 0;
  // Attenuate corrective flex as a sample approaches a full pose interval.
  const confidence = Math.max(0, Math.min(1, (1 / poseHz - (s.live - old.time)) * 20));
  old.time = s.live;
  if (!guard) old.last = [];
  const b: Pose = { ...a, sprite: undefined };
  for (const [k, key] of (['left', 'right'] as const).entries()) {
    const side = k ? 1 : -1, leg: Leg = b[key] = [...a[key]];
    const first = k === old.first;
    const start = first ? (t > .43 ? .43 : .05) : .24;
    const u = guard ? 1 : Math.max(0, Math.min(1, (t - start) / (first ? .17 : .12)));
    const stock = sole(a, a[key]);
    const lift = guard ? (1 - mix) * (old.last![k].lift ?? 0) + mix * stock.lift : (start > .4 ? 4 : 5.6) * Math.sin(Math.PI * u);
    const target = mark(side * (start === .05 ? 20 : (k ? 26 : 31)));
    const from = guard ? old.last![k] : old.marks[k], phase = Math.max(0, Math.min(1, (u - .09) / .82));
    const w = guard || from.done === start ? 0 : phase * phase * (3 - 2 * phase);
    const x = from.x + (target.x - from.x) * w, y = from.y + (target.y - from.y) * w;
    const point = cam.project(x, y);
    if (!guard) old.last!.push({ lift, x, y });
    if (!guard && u === 1 && from.done !== start) old.marks[k] = { ...target, done: start };
    const floor = (1 - mix) * (point.y - a.y) / sy + mix * stock.floor;
    supportFloor.set(leg, floor);
    leg[4] = 0;
    leg[2] += (1 - mix) * (point.x - a.x) / sx + mix * stock.x - sole(b, leg).x;
    leg[3] = Math.max(-11.95, floor - 5 - lift);
    const hx = side * 5.4 * a.twist, hy = a.hip + 1;
    const dx = leg[2] - hx, dy = leg[3] - hy, len = Math.hypot(dx, dy);
    // Release an unreachable anchor rather than stretching a straight leg.
    if (len > 43.1 || len < .001) {
      supports.delete(cam);
      return;
    }
    const bend = entering ? side * .7 : side * (2.4 + 3 * lift / 5.6);
    leg[0] = hx + .5 * dx + bend * dy / len;
    leg[1] = hy + .5 * dy - bend * dx / len;
    // Hold the bearing of a planted trailing shin as the other foot crosses.
    // Fade back to the original knee as the stance releases.
    if (cam.getCameraMode() === '2k' && old.first === 1 && (lift < .01 || guard)) {
      const planted = old.marks[k];
      const dx = leg[2] - leg[0], dy = leg[3] - leg[1];
      const calf = planted.calf ??= [dx, dy];
      const w = confidence * confidence * Math.min(1, 2.5 / Math.max(.001, Math.hypot(dx - calf[0], dy - calf[1])));
      leg[0] += (dx - calf[0]) * w;
      leg[1] += (dy - calf[1]) * w;
    }
    for (const j of [0, 1])
      leg[j] += mix * (a[key][j] - leg[j]);
    balanceJoint(leg, hx, hy, leg[2], leg[3], 21.55);
  }
  return b;
}
