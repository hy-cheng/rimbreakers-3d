import { EWebAction as Action, PlayPhase, type MatchState, type PlayerState } from '../../../sim/types';
import type { CourtCamera } from '../../court';
import type { Pose } from '../../cartoonRig';
import type { Leg } from '../body';
import { padBasis } from '../dribblePlant';
import { viewMotion } from '../ball';
import { ease } from '../easing';
import { motionHistory } from '../illustratedMotion';
import { dunkFrame } from '../dunks/playback';
import { illustratedHipSocket } from '../illustratedVal';
import { paintedFootDirection, inheritShoeKeys, pushOffShoes } from '../illustratedFootwear';
import { inMotion } from '../anticipation';
import { turnFeet } from '../posterTurn';

// Running finish. The first strike receives the moving gather. The other
// knee comes through to the launch foot before the first heel leaves.
type TakeSole = (pose: Pose, leg: Leg) => { x: number; lift: number; floor: number; width: number };
const pair = (a: number, b: number, t: number) => a + (b - a) * t;

type EntryMark = {
  at: number; serial: number; dir: number; x: number; y: number; mode: string;
  side: -1 | 1; down: number; arriving: boolean; gather?: number;
  stance: Leg; swing: Leg; floor: number; lift: number;
  strike?: { x: number; y: number };
};
const entryMark = motionHistory<EntryMark>();

export function takeoffBase(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose, sole: TakeSole, floorOnly = false): Pose | undefined {
  if (!a.illustrated || p.index !== s.owner || p.team !== s.team || s.ultimate ||
      s.oop || s.dunkCatch || s.dunkPoster || s.blocked || s.stop || p.down || p.stun ||
      p.crossAge || p.lay || p.air || p.shotCue) return;
  const lane = p.team ? -1 : 1;
  const hint = inMotion(s, p.index);
  const run = p.actionId === Action.Dribble && a.action === 'dribble' && s.phase === PlayPhase.Carry;
  const gathering = p.actionId === Action.ShotGather && s.phase === PlayPhase.Carry &&
    a.action === 'gather' && Math.abs(p.actionSpan - .15) < .001 &&
    (hint?.next == null || hint.next === Action.Dunk_Tomahawk);
  const dunk = p.actionId === Action.Dunk_Tomahawk && s.phase === PlayPhase.Dunk &&
    s.dunkClip === 'Dunk_Tomahawk' && a.action === 'dunk' && dunkFrame(s);
  if (!run && !gathering && !dunk) return;
  const speed = Math.hypot(p.vx, p.vy);
  const dx = lane * (s.courtLen * .5 - s.rimInset) - p.x, dy = -p.y;
  const distance = Math.hypot(dx, dy);
  if (distance > 3.7 || (!dunk && (speed < 3.4 || distance < 1.25 || p.z ||
      p.vx * p.faceX + p.vy * p.faceY < 2.5 || lane * p.vx < .48 * speed ||
      p.vx * dx + p.vy * dy < .8 * distance * speed))) return;
  const history = entryMark(cam, p);
  const mode = cam.getCameraMode();
  // A forecast can avoid work on unrelated dribbles. The actual last
  // stride supplies the support, including when there is no lookahead.
  if (run) {
    if (hint?.next != null && (hint.next !== Action.ShotGather || (hint.until ?? 0) > .06)) return;
    const left = sole(a, a.left), right = sole(a, a.right);
    const side = left.lift < right.lift ? -1 : 1;
    const leg = side < 0 ? a.left : a.right, swing = side < 0 ? a.right : a.left;
    const g = side < 0 ? left : right, free = side < 0 ? right : left;
    const prior = history.value;
    const arriving = g.lift > .4 && prior?.mode === mode && prior.serial === p.actionSerial &&
      (prior.at === s.live ? prior.arriving :
        s.live > prior.at && s.live - prior.at < .04 && (prior.side === side ? prior.down : prior.lift) > g.lift);
    // Back-project the painted forefoot onto the actual floor plane.
    // The camera may move several pixels before this shoe unweights.
    const pad = leg[2] + 7.67 * padBasis(paintedFootDirection(a, side));
    const x = a.x + pad * a.dir * a.scale * (1 + .6 * a.squish);
    const y = cam.project(p.x, p.y).y + g.floor * a.scale * (1 - a.squish);
    const eye = cam.lens.position;
    const ray = eye.clone().set(2 * x / cam.width - 1, 1 - 2 * y / cam.height, .5).unproject(cam.lens).sub(eye);
    if (Math.abs(ray.y) > .01) history.value = {
      at: s.live, serial: p.actionSerial, dir: a.dir, mode, side, down: g.lift, arriving,
      x: eye.x - eye.y * ray.x / ray.y, y: eye.z - eye.y * ray.z / ray.y,
      stance: [...leg], swing: [...swing], floor: free.floor, lift: free.lift,
    };
    return;
  }
  // The first sample of the finish includes one simulation interval.
  // Track the real dribble and running pickup through the change of clip.
  const clock = gathering ? p.actionAge - p.actionSpan + 1 / 60 : s.playElapsed ?? p.actionAge;
  if (clock < -.151 || clock > .300 || speed < (clock > .21 ? 1 : 3.4)) return;
  const mark = history.value;
  if (!mark || mark.mode !== mode || s.live <= mark.at ||
      ((p.actionSerial - mark.serial) & 65535) !== (gathering ? 1 : 2)) return;
  if (gathering) {
    if (Math.abs(s.live - mark.at - p.actionAge - 1 / 60) > .038) return;
    mark.gather = s.live;
  } else if (mark.gather == null || Math.abs(s.live - mark.gather - clock) > .038) return;
  // A foot descending on entry receives the first load. A planted foot
  // instead finishes its old stride and comes through for the second.
  const direction = mark.arriving ? (mark.side === 1 ? -1 : 1) : mark.side;
  const ux = p.vx / speed, uy = p.vy / speed;
  const air = clock - (gathering ? .21 : (s.playTakeoff ?? .21));
  const from = ease((clock + .153) / .075);
  const weight = from * (1 - ease((air - .018) / .063));
  if (!weight) return;
  const q = { ...a };
  // Keep eyes and both hands over their marks as the hips take weight.
  // Let the collar follow a fraction of the change through the spine.
  const release = ease((air + .095) / .1);
  const low = -36.7 - 1.45 * ease((clock + .09) / .08) + 2.5 * ease((clock + .008) / .117);
  const shift = Math.max(-4, Math.min(4, low - 4.4 * release - a.hip)) * weight;
  const spine = a.spine ?? { ribs: 0, chest: 0, roll: 0 };
  q.hip += shift;
  q.spine = { ...spine, height: (spine.height ?? 1) + shift * Math.cos(a.lean) / 28,
    chest: spine.chest - shift * Math.sin(a.lean) };
  const sx = q.dir * q.scale * (1 + .6 * q.squish), sy = q.scale * (1 - q.squish);
  const hip = illustratedHipSocket(q, q.illustrated);
  const root = cam.project(p.x, p.y);
  // A straight rear view shows the sole underside as the heel lifts.
  // Around the corner use the visible crease beside the tread so that
  // the rise does not also pull the contact edge up in profile.
  const roll = ease((air + .079) / .078);
  if (roll) {
    const axis = Math.abs(paintedFootDirection(q, direction));
    const pressure = q.view === 'back' ? pair(.97, .09 + .23 * axis, ease((axis - .22) / .26)) : .97;
    pushOffShoes(q, pair(pressure, .97, ease(air / .047)) * roll * weight);
  }
  const entry = clock < .059 && mark.dir === a.dir && mark.down <= .4 &&
    Math.hypot(p.x - mark.x, p.y - mark.y) < 1.49 ? mark : undefined;
  const landing = mark.arriving && clock < -.068 ? cam.project(mark.x, mark.y) : undefined;
  const step = ease((clock + .087) / .143);
  const tuck = ease((clock - .068) / .153);
  const drive = ease((clock - .106) / .122);
  // On the near side of a diagonal drive the moving heel travels
  // around its support before lifting across the loaded shin.
  const travel = viewMotion(cam, ux, uy);
  const oblique = ease((-travel.depth - .22) / .25);
  const inside = oblique * ease((-travel.across * direction - .15) / .22);
  const outside = oblique * ease((travel.across * direction - .32) / .26);
  const switchOrder = air > 0 && direction > 0;
  const original = { left: paintedFootDirection(q, -1), right: paintedFootDirection(q, 1) };
  for (const slot of [-1, 1] as const) {
    const side = slot === 1 ? 'right' : 'left';
    const launch = slot === direction;
    const source = switchOrder ? (slot === 1 ? 'left' : 'right') : side;
    const held = entry && !launch && clock < -.068 ? entry : undefined;
    const old = landing && (launch ? mark.swing : mark.stance);
    const reflect = landing ? a.dir * mark.dir : 1;
    const leg = old ?? held?.swing ?? (launch && entry ? entry.stance : a[source]), foot = sole(a, a[source]);
    const bearing = original[side], bias = padBasis(bearing);
    const load = launch && entry ? 1 : weight;
    // Keep the two footfalls 26 cm apart in the lane. Each fixed phase
    // subtracts the current travel from its mark, so the runner advances
    // relative to the planted shoe. The free knee continues into flight.
    const excursion = launch ? pair(-.177, .127, step) : -.014 + .238 * ease((clock - .086) / .157);
    const separation = (launch ? .13 : -.13) * direction;
    const along = (excursion - Math.min(clock, .219)) * speed + (launch ? .125 * step : .172 + .196 * drive);
    let px = p.x + along * ux + separation * uy, py = p.y + along * uy - separation * ux;
    if (entry && launch) {
      const target = (.127 - clock) * speed + .125;
      const across = (entry.x - p.x) * uy - (entry.y - p.y) * ux;
      const early = ease((clock + .087) / .064);
      const move = pair(across, separation, early) - pair(across, separation, step);
      px = pair(entry.x, p.x + target * ux + separation * uy, step) + move * uy;
      py = pair(entry.y, p.y + target * uy - separation * ux, step) - move * ux;
    }
    if (launch) {
      const clear = .105 * inside * direction * Math.sin(Math.PI * step);
      px += clear * uy;
      py -= clear * ux;
    } else {
      if (mark.arriving && weight === 1 && clock < .068) mark.strike ??= { x: px, y: py };
      if (mark.strike && clock < .123) {
        const depart = ease((clock - .068) / .055);
        px = pair(mark.strike.x, px, depart);
        py = pair(mark.strike.y, py, depart);
      }
      const trail = outside * Math.max(0, 5.4 - speed) * .085 * Math.sin(Math.PI * tuck);
      px -= trail * ux;
      py -= trail * uy;
    }
    const pad = cam.project(px, py);
    const rear = q.view === 'back' ? 1 - ease((Math.abs(bearing) - .24) / .22) : 0;
    // An end-on shoe exposes its sole through the roll. As the body
    // becomes airborne, bring the forefoot along with that raised heel.
    const peel = rear * 3.48 * ease(air / .008);
    const clear = step - .65 * inside * step * (1 - step);
    const arc = launch ? 9 * Math.sin(Math.PI * clear) + peel : 13.2 * Math.sin(1.68 * tuck) + 3.4 * drive;
    const fromX = landing && !launch ? (landing.x - a.x) / sx - 7.67 * bias : leg[2] * reflect;
    const x = pair(fromX, (pad.x - a.x) / sx - 7.67 * bias, load);
    // The hand reach can move the drawn origin up on the first dunk
    // frames. Keep the planted foot on its court mark through that shift.
    const floorY = p.z || floorOnly ? root.y : a.y;
    const start = landing ? (launch ? mark.floor : (landing.y - floorY) / sy) : held?.floor ?? foot.floor;
    const fromLift = landing ? (launch ? mark.lift : mark.down) : held?.lift ?? foot.lift;
    const plane = pair(start, (pad.y - floorY) / sy + .28 * (.78 + .22 * bearing * bearing), load);
    const lift = pair(fromLift, arc, load);
    // End-on knees flex in depth. The load stays over that foot as it
    // passes in front of the other one.
    const behind = rear * ease((clock + .14) / .078);
    const hx = slot * hip * (direction > 0 ? 1 - 2 * Math.max(behind, ease((air + .049) / .094)) : 1), hy = q.hip + 1;
    const dx = x - hx, dy = plane - lift - 5.5 - hy;
    const span = Math.max(1, Math.hypot(dx, dy));
    const pole = .87 * bearing * Math.sqrt(Math.max(0, 20.2 ** 2 - .25 * span ** 2));
    const bend = pole * Math.min(1, .166 * dy * span / Math.max(.001, -pole * dx));
    const loadX = hx + .5 * dx + bend * dy / span;
    const kx = pair(leg[0] * reflect, pair(loadX, x, behind * .55), weight);
    const collar = plane - lift - 14.5 - (launch ? 0 : 1.2 * drive);
    const ky = pair(leg[1], Math.min(collar, hy + .5 * dy - bend * dx / span), weight);
    // In rear three-quarter views the visible heel bends about the flat
    // forefoot. Drive the crease directly instead of raising both edges.
    const flex = launch && q.view === 'back' ? .70 * Math.sign(bearing) * roll : 0;
    const raw: Leg = [kx, ky, x, pair(leg[3], -5 - arc, load), leg[4] * reflect * (1 - load) + flex * load];
    q[side] = raw;
    turnFeet.set(raw, { ...foot, x: x + bias * 3.35, floor: plane, lift });
  }
  // The mirrored air clip orders legs by depth. Match its slots only
  // after takeoff and retain the separate forefoot mark on each leg.
  if (switchOrder) [q.left, q.right] = [q.right, q.left];
  // The painted yaw depends on the final ankle separation. Correct the
  // socket after the pair is known so a yaw change cannot walk the pad.
  for (const slot of [-1, 1] as const) {
    const side = slot === 1 ? 'right' : 'left';
    const leg = q[side], held = turnFeet.get(leg);
    const bias = padBasis(paintedFootDirection(q, slot)) - padBasis(original[side]);
    const dx = -(slot === direction && entry ? 1 : weight) * 7.67 * bias;
    leg[0] += .5 * dx;
    leg[2] += dx;
    if (held) held.x += dx;
  }
  inheritShoeKeys(q, a);
  return q;
}
