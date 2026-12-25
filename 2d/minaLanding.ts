import type { CourtCamera } from '../court';
import type { Pose } from '../cartoonRig';
import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { Leg, Point } from './body';
import { ease } from './dunks/playback';
import { clamp } from './ink';
import { footDirection } from './illustratedFootwear';
import { turnFeet } from './posterTurn';

type Support = {
  slot: number; serial: number; time: number; side: boolean;
  anchor: Point; next?: Point; end?: Point;
};
const supports = new WeakMap<CourtCamera, Support>();

function eligible(p: PlayerState, s: MatchState, a: Pose) {
  return p.id === 'mina_takahashi' && a.illustrated && s.phase === PlayPhase.Shot &&
    p.index === s.owner && p.team === s.team && p.pose === 'Layup_R' &&
    !s.blocked && !s.ultimate && !s.oop && !p.stun && !p.down;
}

function current(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose) {
  const mark = supports.get(cam);
  if (!mark) return;
  if (eligible(p, s, a) && p.index === mark.slot && mark.side === (cam.getCameraMode() === 'sideline') &&
      s.live >= mark.time && s.live - mark.time <= .085) return mark;
  supports.delete(cam);
}

// Only carry a witnessed landing through the immediate run or second
// jump. The simulator owns lift and timing, including skips over the run.
export function minaPushOff(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose,
  sole: (a: Pose, leg: Leg) => { x: number }) {
  const mark = current(cam, p, s, a);
  if (!mark) return;
  if (p.actionId === EWebAction.Layup_R && p.actionSerial === mark.serial) return;
  const drive = p.actionId === EWebAction.Run && p.z === 0 && a.action === 'run';
  const leap = p.actionId === EWebAction.Block && p.z > 0 && a.action === 'release';
  if ((!drive && !leap) || p.actionAge > .07 || p.actionSerial - mark.serial !== (drive ? 1 : 2) ||
      a.dir !== 1 || a.view !== (mark.side ? 'front' : 'side')) {
    supports.delete(cam);
    return;
  }
  mark.time = s.live;
  for (const sign of [-1, 1] as const) {
    const leg = sign < 0 ? a.left : a.right;
    const toe = mark.side ? footDirection(a, sign) : sign;
    const aim = Math.abs(toe) < .14 ? sign : Math.sign(toe);
    const heel = sign * (drive ? 11 : 9) + (mark.side ? -2 : 0);
    leg[4] = 0;
    leg[2] = heel - (sole(a, leg).x - leg[2]);
    leg[3] = drive ? -5 : -9;
    // The trailing toe is rolling toward the viewer on the next drawing.
    const bend = drive ? 6 : mark.side && sign === 1 && aim < 0 ? .35 : 4.4;
    leg[0] = (sign * 5.06 * a.twist + heel) * .5 + aim * bend;
    leg[1] = (a.hip + 1 + leg[3]) * .5;
  }
}

// Repaint only the two legs during a low right-hand follow-through.
// Facing drives the turn. Neither a make nor a subsequent jump is assumed.
export function minaLanding(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose): Pose | undefined {
  let mark = current(cam, p, s, a);
  if (!eligible(p, s, a) || p.actionId !== EWebAction.Layup_R) return;
  const side = cam.getCameraMode() === 'sideline';
  if (a.action !== 'release' || p.z > .04 || p.vx > -1.3 || p.vy >= 0 || p.faceY < .08 ||
      a.view !== (side ? 'side' : 'back') || a.dir !== (side ? -1 : 1) || !(a.scale > 0)) {
    supports.delete(cam);
    return;
  }
  const toWorld = (dx: number): Point => {
    const v = cam.lens.matrixWorld.elements;
    const t = dx * a.scale * (1 + a.squish * .6) / (42 * cam.project(p.x, p.y).scale);
    return [p.x + t * v[0], p.y + t * v[2]];
  };
  const local = (point: Point): Point => {
    const v = cam.project(...point);
    return [(v.x - a.x) / (a.scale * (1 + a.squish * .6)), (v.y - a.y) / (a.scale * (1 - a.squish))];
  };
  if (!mark || mark.serial !== p.actionSerial) {
    supports.delete(cam);
    if (p.faceY > .42) return;
    mark = { slot: p.index, serial: p.actionSerial, time: s.live, side, anchor: toWorld(side ? -12.5 : -14) };
    supports.set(cam, mark);
  }
  mark.time = s.live;
  const pose: Pose = { ...a, left: [...a.left], right: [...a.right] };
  const u = clamp((p.faceY - .2) / .77), start = local(mark.anchor);
  let tape: Point, bare: Point;
  if (!side) {
    const step = ease(u / .74), release = ease((u - .74) / .26);
    if (!mark.end && step === 1) mark.end = toWorld(-11 - 6 * (1 - u) / .26);
    const end = mark.end ? local(mark.end) : [-17, 0];
    tape = [14 + (end[0] - 14) * step, end[1] * step - 10 * Math.sin(Math.PI * step)];
    bare = [start[0] * (1 - release) + 11 * release, start[1] * (1 - release) - 3 * Math.sin(Math.PI * release)];
    // Turn the shorts when the taped leg passes in front of the other knee.
    pose.twist = a.twist * (1 - .48 * Math.sin(Math.PI * u));
    if (tape[0] <= bare[0]) pose.view = 'side';
  } else {
    const release = ease((u - .34) / .42), step = ease(u / .34);
    const dest = local(mark.next ??= toWorld(-4.5));
    if (!mark.end && release === 1) mark.end = toWorld(-13 - 8 * (1 - u) / .24);
    const end = mark.end ? local(mark.end) : [-19, 0];
    tape = [start[0] * (1 - release) + end[0] * release,
      start[1] * (1 - release) + end[1] * release - 6 * Math.sin(Math.PI * release)];
    const roll = ease((u - .76) / .24);
    bare = [7 * (1 - step) + (dest[0] * (1 - roll) + 10 * roll) * step,
      dest[1] * step * (1 - roll) - 5 * Math.sin(Math.PI * step) - 4 * Math.sin(Math.PI * roll)];
  }
  for (const sign of [-1, 1]) {
    const taped = sign * pose.dir === (pose.view === 'back' ? 1 : -1);
    const [px, y] = taped ? tape : bare;
    const x = px * a.dir, hx = sign * 5.0625 * pose.twist, hy = a.hip + 1;
    const leg = sign < 0 ? pose.left : pose.right;
    const aim = side ? 1 : sign;
    const dx = x - hx, dy = y - 6 - hy, span = Math.hypot(dx, dy);
    if (!(span > 1 && span <= 43.5)) {
      supports.delete(cam);
      return;
    }
    const bend = aim * Math.sqrt(Math.max(0, 21.3 ** 2 - span * span / 4)) *
      (side ? .73 : .72 - .66 * Math.sin(Math.PI * u));
    leg[0] = hx + dx * .5 + bend * dy / span;
    leg[1] = hy + dy * .5 - bend * dx / span;
    leg[2] = x - aim * 3;
    leg[3] = y - 5;
    leg[4] = 0;
    turnFeet.set(leg, { x, floor: Math.max(0, y), lift: Math.max(0, -y), width: 6 });
  }
  return pose;
}
