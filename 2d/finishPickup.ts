import { finishArmSegment } from './moves/layupVariants';
import {rearDribblePose} from './movingDribble';
import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { Arm, Leg, Point } from './body';
import type { finishTake } from './finishTake';
import { ease } from './dunks/playback';
import { clamp } from './ink';
import { blendArm, type Action, type JointPose, type PoseBlend } from './poseBlend';

const span = 2 * finishArmSegment;
function seatFreeArm(arm: Arm, x: number, y: number, balance: Balance) {
  const dx = arm[2] - x, dy = arm[3] - y;
  const scale = Math.max(1, Math.hypot(dx, dy) / span);
  arm[2] = x + dx / scale;
  arm[3] = y + dy / scale;
  balance(arm, x, y, arm[2], arm[3], finishArmSegment);
}

type Take = NonNullable<ReturnType<typeof finishTake>>;
type Balance = (limb: Arm | Leg, x: number, y: number, wx: number, wy: number, limit: number) => void;
interface FinishPose extends JointPose {
  x: number;
  y: number;
  scale: number;
  squish: number;
  action: Action;
  clip?: string;
  ballX?: number;
  ballY?: number;
  grip?: Point;
  ballHand?: string;
  illustrated?: string;
}
interface Pickup {
  crossed?:boolean;
  receipt: boolean;
  start: number;
  x: number;
  y: number;
  dir: number;
  front: Arm;
  rear: Arm;
}

// Both hands sit beyond the jersey in the rear view. Keep the ball on
// that same plane until it clears the far shoulder.
export function crossingScoop(take?: Take) {
  return take && pickups.get(take)?.receipt;
}

// A new owner, interruption or action serial gets a different take. Keep the
// last dribble in the new drawing's local coordinates for the short pickup.
const pickups = new WeakMap<Take, Pickup>();
const originals = new WeakMap<JointPose, { front: Arm; rear: Arm }>();

export function beginPickup(a: FinishPose, last: FinishPose, take: Take, live: number, dt: number,
  grounded: boolean, balance: Balance) {
  if (!a.illustrated || !a.grip) return;
  const visible=take.style==='fingerRoll' && a.view==='side' && last.action==='dribble' && last.dir===a.dir && a.ballHand!=='left' && a.grip[0]>0 ? rearDribblePose.get(last) : undefined;
  const crossed=!!visible && visible.ballX!=null && visible.ballX< -20;
  if (crossed) last=visible;
  const receipt = take.style === 'scoop' && last.action === 'catch' && last.ballHand === 'both' &&
    a.view === 'back' && last.view === 'back' && last.dir === a.dir && (last.ballX ?? 0) * a.grip[0] < 0;
  if ((receipt || last.action === 'dribble') && last.ballX != null && last.ballY != null && a.tick - last.tick <= 2) {
    const bx = last.x + last.ballX * last.scale * last.dir * (1 + last.squish * .6);
    const by = last.y + last.ballY * last.scale * (1 - last.squish);
    const x = (bx - a.x) * a.dir / a.scale, y = (by - a.y) / a.scale;
    // A camera cut or seek can put the old screen point outside this player's reach.
    if (Math.abs(x) < 52 && y > -57 && y < 2)
      pickups.set(take, { receipt, crossed, start: live - dt, x, y, dir: last.dir, front: last.front, rear: last.rear });
  }
  // A rear-view stride can end with one knee crossing the centreline.
  // Open the knee over several drawings. Preserve the plant and Euro steps.
  if (!grounded || a.view !== 'back' || take.style === 'euro' || !pickups.has(take)) return;
  for (const key of ['left', 'right'] as const) {
    const leg = a[key], old = last[key];
    const distance = Math.hypot(leg[0] - old[0], leg[1] - old[1]);
    if (distance <= 7) continue;
    for (let j = 0; j < 2; j++) leg[j] = old[j] + (leg[j] - old[j]) * 7 / distance;
    balance(leg, (key === 'left' ? -1 : 1) * 5.4 * a.twist, a.hip + 1, leg[2], leg[3], 22);
  }
}

// Solve the two live arms from the unmodified 15 Hz drawing on every render.
// Return a socket only while the sprite needs its wrist layer refreshed.
export function pickupGrip<P extends FinishPose>(a: P, take: Take, live: number,
  joint: (a: P, x: number, y: number) => Point, balance: Balance, teardropPhase = 0): Point | undefined {
  const start = pickups.get(take);
  if (!start || !a.grip || live < start.start) return;
  const t = ease((live - start.start) / (start.receipt ? .21 : .185));
  let base = originals.get(a);
  const profileLift = teardropPhase > 0 && take.style === 'teardrop' && a.view === 'side' &&
    a.ballHand !== 'left' && start.dir === a.dir && start.x > 7 && start.y < -14 && start.y > -46;
  if (t >= 1) {
    // Slow gathers can finish with a chest-level drawing still held. Rotate
    // the upper arm toward release, translating the forearm and ball together.
    if (profileLift && teardropPhase > .275 && teardropPhase < .36 &&
        live - start.start < .242 && a.grip[1] > -72 && a.grip[1] < -65) {
      const [x, y] = joint(a, 8.6, -22);
      const arm = base?.rear ?? a.rear, dx = arm[0] - x, dy = arm[1] - y;
      if (dx > 0 && dy > 0) {
        if (!base) originals.set(a, base = { front: a.front, rear: a.rear });
        const length = Math.hypot(dx, dy);
        const lift = clamp((teardropPhase - .275) / .060) * Math.min(10, dy);
        const sweep = Math.sqrt(Math.max(0, length * length - (dy - lift) ** 2)) - dx;
        a.front = base.front;
        a.rear = [arm[0] + sweep, arm[1] - lift, arm[2] + sweep, arm[3] - lift, arm[4], arm[5]];
        return [a.grip[0] + sweep, a.grip[1] - lift];
      }
    }
    pickups.delete(take);
    if (!base) return;
    a.front = base.front;
    a.rear = base.rear;
    originals.delete(a);
    return a.grip;
  }
  if (!base) originals.set(a, base = { front: a.front, rear: a.rear });
  const lead = (a.ballHand === 'left') !== (a.view === 'front') ? 'front' : 'rear';
  const guide = lead === 'front' ? 'rear' : 'front';
  const from = (key: 'front' | 'rear'): Arm => {
    if (start.dir === a.dir) return start[key];
    const old = start[key === 'rear' ? 'front' : 'rear'];
    return [-old[0], old[1], -old[2], old[3], old[4], -old[5]];
  };
  // In profile the outside dribble and the far-hand floater have opposite
  // palm angles. Roll under the ball while the free arm clears the waist.
  // Straight interpolation here collapses both forearms through their elbows.
  const u = clamp((live - start.start) / .185);
  const keys = (points: number[][]) => {
    const i = Math.min(points.length - 2, Math.floor((points.length - 1) * u));
    const f = u * (points.length - 1) - i;
    return points[i].map((v, k) => v + (points[i + 1][k] - v) * f);
  };
  if (start.crossed) {
    // The depth-facing dribbler turns into profile. The bare and sleeved
    // arms exchange drawing slots, but the driving palm stays with the ball.
    const src=start.front, out=start.rear, shot=base.rear, protect=base.front;
    const [x,y]=joint(a,8.6,-22), [hx,hy]=joint(a,-8.6,-22);
    const [bx,by,ox,oy,ex,ey]=keys([
      [start.x,start.y,src[2]-start.x,src[3]-start.y,src[0],src[1]],
      [-17,-35,6,-4,0,-46],[-3,-39,4,6,-4,-45],
      [12,-48,2,7,3,-46],[16,-59,5,6,11,-46],
      [a.grip[0],a.grip[1],shot[2]-a.grip[0],shot[3]-a.grip[1],shot[0],shot[1]]
    ]);
    const radius=7.6/Math.max(.01,Math.hypot(ox,oy));
    const dx=bx+ox*radius-x,dy=by+oy*radius-y;
    const reach=Math.min(1,span/Math.max(.01,Math.hypot(dx,dy)));
    a.rear=[ex,ey,x+dx*reach,y+dy*reach,shot[4],Math.atan2(-oy,-ox)];
    balance(a.rear,x,y,a.rear[2],a.rear[3],finishArmSegment);
    const [kx,ky,wx,wy]=keys([
      [out[0],out[1],out[2],out[3]],[0,-49,10,-44],[-12,-50,3,-49],
      [-20,-53,-6,-52],[-22,-56,-8,-60],[protect[0],protect[1],protect[2],protect[3]]
    ]);
    a.front=[kx,ky,wx,wy,protect[4],Math.atan2(wx-kx,wy-ky)];
    seatFreeArm(a.front, hx, hy, balance);
    return [a.rear[2]-ox*radius,a.rear[3]-oy*radius];
  }

  if (profileLift) {
    const out = start.front, end = base.front;
    const [sx, sy] = joint(a, -8.6, -22);
    const [ex, ey, wx, wy] = keys([
      [out[0], out[1], out[2], out[3]], [sx - 1, sy + 14, sx + out[2] * .52, sy + 22],
      [sx - 2, sy + 14, sx - 4, sy + 27], [sx - 5, sy + 13, sx - 17, sy + 9],
      [end[0], end[1], end[2], end[3]],
    ]);
    a.front = [ex, ey, wx, wy, out[4], Math.atan2(wx - ex, wy - ey)];
    seatFreeArm(a.front, sx, sy, balance);

    const [x, y] = joint(a, 8.6, -22);
    // A slower approach stays at chest height until the rising drawing.
    const lift = clamp(Math.min((teardropPhase - .25) / .10, (teardropPhase - .286) / .049));
    // Ball centre, palm roll, and shooting elbow in local drawing units.
    const [bx, by, roll, elx, ely] = keys([
      [start.x, start.y, 1.04, 17, -49], [29, Math.max(-47, start.y - 10), .5, 9, -44],
      [30, -56, -.37, 10, -39], [27, -68, -1.06, 17, -42],
      [a.grip[0], -68 - 17 * lift, -1.26, base.rear[0], base.rear[1]],
    ]);
    const ox = 7.6 * Math.cos(roll), oy = 7.6 * Math.sin(roll);
    const dx = bx - ox - x, dy = by - oy - y, k = Math.min(1, span / Math.hypot(dx, dy));
    a.rear = [elx, ely, x + k * dx, y + k * dy, base.rear[4], roll];
    balance(a.rear, x, y, a.rear[2], a.rear[3], finishArmSegment);
    return [a.rear[2] + ox, a.rear[3] + oy];
  }
  const palm = base[lead], side = lead === 'front' ? -1 : 1;
  const [sx, sy] = joint(a, 8.6 * side, -22);
  let [gx, gy] = a.grip;
  // When the far hand comes across in profile, gather at the waist before
  // following the raised grip. Keep the wrist and ball on the same path.
  if (take.style === 'scoop' && a.view === 'side' && a.dir > 0 && side > 0) {
    const cross = ease((t - .18) / .80);
    gx = 33 + (gx - 33) * cross;
    gy = -53 + (gy + 53) * cross;
  }
  if (start.receipt) {
    // Keep a caught ball below the shoulders as it changes sides. Converge
    // on the authored grip when the shooting hand clears the silhouette.
    const seat = ease((t - .94) / .06);
    gx = Math.sign(gx) * 41 * (1 - seat) + gx * seat;
    gy = -56 * (1 - seat) + gy * seat;
  }
  // Roll from the top of the bounce to the authored cup along the short arc.
  const initial = start.receipt ? from(lead) : undefined;
  const begin = initial ? Math.atan2(start.y - initial[3], start.x - initial[2]) : Math.atan2(start.y - sy, start.x - sx);
  const end = start.receipt ? Math.atan2(-6.3, side * 4.2) : Math.atan2(gy - palm[3], gx - palm[2]);
  const roll = begin + Math.atan2(Math.sin(end - begin), Math.cos(end - begin)) * t;
  const ox = 7.6 * Math.cos(roll), oy = 7.6 * Math.sin(roll);
  const sweep = 4 * t * (1 - t), across = !start.receipt && a.view !== 'side' && side < 0 ? sweep : 0;
  const dx = start.x + (gx - start.x) * t - ox - sx - 14 * across;
  const dy = start.y + (gy - start.y) * t - oy - sy + 6 * across;
  const reach = Math.min(1, span / Math.max(.01, Math.hypot(dx, dy)));
  const wx = sx + reach * dx, wy = sy + reach * dy;
  const hand: Arm = [...palm];
  blendArm(from(lead), hand, t);
  hand[2] = wx;
  hand[3] = wy;
  balance(hand, sx, sy, wx, wy, finishArmSegment);
  a[lead] = hand;
  // Sweep the free wrist below its shoulder instead of crossing the socket.
  const guard: Arm = [...base[guide]];
  blendArm(from(guide), guard, t);
  const [x, y] = joint(a, -8.6 * side, -22);
  if (side > 0) guard[2] -= 12 * sweep;
  guard[3] += 17 * sweep;
  guard[1] += 9 * sweep;
  // As the inside hand crosses the body, turn its elbow up and sweep
  // the free hand clear of the far elbow. The ball keeps its original arc.
  if (a.view === 'back' && side < 0 && take.style === 'insideHand') {
    const open = sweep * sweep;
    hand[0] += 8 * open;
    hand[1] -= 3 * open;
    guard[2] += 14 * sweep * t;
    guard[3] -= 3 * open;
    balance(hand, sx, sy, wx, wy, finishArmSegment);
  }
  seatFreeArm(guard, x, y, balance);
  a[guide] = guard;
  return [wx + ox, wy + oy];
}

// Carry the running split through the plant. The lower shoe stays on its
// court mark while the trailing ankle continues towards the drive knee.
function rollStride(a: FinishPose, last: FinishPose, speed: number, z: number, balance: Balance) {
  if (!a.grip || a.view !== 'side' || last.dir !== a.dir || a.tick - last.tick > 2 ||
      Math.hypot(last.x - a.x, last.y - a.y) > 24 * a.scale) return;
  if (z === 0 && last.action === 'dribble' && speed > 3) {
    for (const key of ['left', 'right'] as const) {
      const leg = a[key], old = last[key];
      if (old[3] > -7) {
        leg[2] = clamp(((last.x - a.x) * a.dir + last.scale * old[2]) / a.scale, -18, 18);
      } else {
        const d = Math.hypot(old[2] - leg[2], old[3] - leg[3]);
        const u = Math.min(1, 5 / Math.max(1, d));
        for (let i = 0; i < 5; i++) leg[i] = old[i] + u * (leg[i] - old[i]);
      }
      balance(leg, (key === 'left' ? -1 : 1) * 5.4 * a.twist, a.hip + 1, leg[2], leg[3], 22);
    }
  } else if (z > 0 && z < .2 && last.clip === a.clip) {
    // Leave clearance as the drive ankle crosses the support shoe.
    const drive = a.ballHand === 'left' ? a.left : a.right;
    const lift = ease(z / .115);
    drive[3] = Math.min(drive[3], -5 - 8 * lift);
    drive[1] -= 4 * lift;
    balance(drive, (drive === a.left ? -1 : 1) * 5.4 * a.twist, a.hip + 1, drive[2], drive[3], 22);
  }
}

// finishTake ends when the ball is loose. Remember only the drawing that
// started this blend, so another shooter or a later rebound cannot inherit it.
const releases = new WeakMap<JointPose, Take['style']>();
const folding = new WeakSet<JointPose>();
const incoming = new WeakMap<CourtCamera, {
  player: number; serial: number; dir: number; x: number; y: number; live: number; caught?: number;
}>();

export function finishRecovery<P extends FinishPose>(a: P, last: P, take: Take | undefined,
  p: PlayerState, s: MatchState, blend: PoseBlend | undefined, speed: number,
  joint: (a: P, x: number, y: number) => Point, balance: Balance, cam?: CourtCamera) {
  if (!a.illustrated || s.ultimate) return;
  if (take) {
    if (take.style === 'fingerRoll' && s.phase === PlayPhase.Carry)
      rollStride(a, last, speed, p.z, balance);
    if (a.poseAction === 'release' && (take.style === 'doubleClutch' ||
        (take.style === 'fingerRoll' && a.modifier === 'block'))) releases.set(a, take.style);
    return;
  }
  if (s.phase !== PlayPhase.Loose || a.view !== last.view || a.dir !== last.dir) return;
  if (!blend && a.action === 'idle' && folding.has(last) && a.tick === last.tick + 1) {
    // Finish the last part of the elbow-to-hip fold over a second drawing.
    for (const key of ['front', 'rear'] as const) {
      const arm = a[key], prior = last[key];
      const d = Math.hypot(arm[2] - prior[2], arm[3] - prior[3]);
      if (d > 10) blendArm(prior, arm, 10 / d);
    }
    return;
  }
  if (blend?.from.poseAction !== 'release') return;
  const style = releases.get(blend.from);
  const blocked = style === 'doubleClutch' && s.blocked && a.action === 'idle';
  const missed = style === 'fingerRoll' && !s.blocked && s.rimHit && p.z > .35 &&
    p.actionId === EWebAction.ReboundGrab && a.action === 'rebound';
  if (!blocked && !missed) return;
  if (blocked) folding.add(a);
  // On the reverse angle the carom can arrive across the body from the
  // two-hand putback socket. Prepare the hands only. The ball is still free.
  let far = false;
  if (missed && a.view === 'back' && cam?.getCameraMode?.() === '2k') {
    const point = cam.project(s.ballX, s.ballY, s.ballZ);
    const x = (point.x - a.x) * a.dir / a.scale, y = (point.y - a.y) / a.scale;
    if (x < -5 && x > -33 && y < -67 && y > -105) {
      incoming.set(cam, { player: p.index, serial: p.actionSerial, dir: a.dir, x, y, live: s.live });
      far = true;
    }
  }
  for (const key of ['front', 'rear'] as const) {
    const arm = a[key], prior = last[key], side = key === 'front' ? -1 : 1;
    const [sx, sy] = joint(a, 8.6 * side, -22);
    if (blocked) {
      // Sweep the raised wrist outside the elbow as the shot is knocked away.
      if (blend.from[key][3] > blend.from.hip - 38) continue;
      const t = blend.weight, outer = 4 * t * (1 - t);
      arm[2] += side * 13 * outer * (1 - .55 * ease((t - .51) / .29));
      arm[3] += 5 * outer;
      arm[0] -= side * (1 + 8 * ease((t - .4) / .4)) * outer;
      arm[1] += 2 * outer * (1 - ease((t - .45) / .24));
      for (const x of [0, 2] as const) {
        const y = x === 0 ? 1 : 3;
        const dx = arm[x] - prior[x], dy = arm[y] - prior[y];
        const u = Math.min(1, (x === 0 ? 8 : 16) / Math.max(1, Math.hypot(dx, dy)));
        arm[x] = prior[x] + u * dx;
        arm[y] = prior[y] + u * dy;
      }
    } else {
      // Keep both hands high without targeting the free ball. If a skipped
      // drawing left the elbow wide, give it room to return before the catch.
      const wide = prior[0] < sx - 5;
      const tx = far ? sx - 14 : clamp(arm[2], sx + (wide ? 12 : 9), sx + 16);
      const ty = far ? sy - 17 : Math.min(arm[3], sy - 20);
      const k = Math.min(1, (far ? 14 : wide ? 11 : 8) / Math.max(1, Math.hypot(tx - prior[2], ty - prior[3])));
      arm[2] = prior[2] + k * (tx - prior[2]);
      arm[3] = prior[3] + k * (ty - prior[3]);
      const ex = sx + side * 3 + .65 * (arm[2] - sx), ey = sy + .5 * (arm[3] - sy) + 2;
      arm[0] = prior[0] + clamp(ex - prior[0], -5, wide ? 8 : 5);
      arm[1] = prior[1] + clamp(ey - prior[1], -6, 6);
    }
    seatFreeArm(arm, sx, sy, balance);
  }
}

// Only the same shooter's immediately following putback may consume the
// recorded miss. Guide the catch up over the brow before the regular tuck.
export function putbackSeat(a: FinishPose, p: PlayerState, s: MatchState, cam: CourtCamera): Point | undefined {
  const prior = incoming.get(cam);
  if (!prior || prior.player !== p.index) return;
  if (p.index !== s.owner || s.ultimate || s.live < prior.live || s.live - prior.live > .09 ||
      prior.dir !== a.dir || a.view !== 'back' || cam.getCameraMode() !== '2k') {
    incoming.delete(cam);
    return;
  }
  if (prior.caught === undefined && s.phase === PlayPhase.Loose && p.actionSerial === prior.serial) {
    const b = cam.project(s.ballX, s.ballY, s.ballZ);
    prior.x = (b.x - a.x) * a.dir / a.scale;
    prior.y = (b.y - a.y) / a.scale;
    prior.live = s.live;
    return;
  }
  if (s.phase !== PlayPhase.Carry || p.actionId !== EWebAction.Putback ||
      p.actionSerial !== prior.serial + 1 || a.action !== 'gather' || p.z <= 0) {
    incoming.delete(cam);
    return;
  }
  prior.live = s.live;
  prior.caught ??= s.live;
  const t = ease((s.live - prior.caught) / .125);
  if (t >= 1) {
    incoming.delete(cam);
    return;
  }
  const x = clamp(prior.x, -19, -7);
  const y = clamp(prior.y - 4, -92, -85);
  return [x + (18 - x) * t, y + (-92 - y) * t - 19 * t * (1 - t)];
}

const turns = new WeakMap<object, { time: number; pose: FinishPose; dir: number; front: Arm; rear: Arm;
  targetFront: Arm; targetRear: Arm }>();

// During the orbit a profile cheer turns through a frontal drawing in
// one pose. Keep a copy of the destination while the drawing is held.
function turnCheer(a: FinishPose, balance: Balance, hit: object, time: number, two: boolean) {
  const prior = turns.get(hit);
  const held = prior?.pose === a;
  const targetFront = held ? prior.targetFront : a.front;
  const targetRear = held ? prior.targetRear : a.rear;
  let changed = false;
  const exiting = time >= .6;
  const folded = (arm: Arm) => Math.hypot(arm[2] - arm[0], arm[3] - arm[1]) < 10;
  // Return to the runner before the .83 s cutoff, including at 15 Hz.
  const tuck = exiting ? clamp((.77 - time) / .06, 0, 1) : 0;
  const both = tuck > 0 && a.view === 'front' && folded(targetFront) && folded(targetRear);
  if (prior && time >= prior.time && time - prior.time < .09 &&
      (exiting || two || (prior.dir === a.dir && a.view === 'front' &&
        (prior.pose.view === 'side' || prior.front !== prior.targetFront)))) {
    for (const side of [-1, 1]) {
      const key = side < 0 ? 'front' : 'rear';
      // Match the hand on the same side of the screen through a mirror.
      const hand = prior[side < 0 ? 'rear' : 'front'];
      const from: Arm = prior.dir === a.dir ? prior[key] :
        [-hand[0], hand[1], -hand[2], hand[3], hand[4], -hand[5]];
      let target = side < 0 ? targetFront : targetRear;
      const x = side * 8.6 * a.twist;
      const sx = x * Math.cos(a.lean) + 22 * Math.sin(a.lean);
      const sy = a.hip + x * Math.sin(a.lean) - 22 * Math.cos(a.lean);
      // Stagger the hands when the idle drawing folds both wrists onto
      // the shoulders. Keep the trailing hand wide as the first drops.
      if (tuck && folded(target)) {
        const drop = clamp((time - .68) / .1, 0, 1);
        const intermediate: Arm = both
          ? side < 0
            ? [sx - 12, sy + 7, sx + 4, sy + 14, target[4], target[5]]
            : [sx + 8, sy + 14, sx + 16, sy + 1, target[4], target[5]]
          : [sx + side * 13, sy + 10, sx - side, sy - 4 + drop * 21, target[4], target[5]];
        target = [...target];
        blendArm(intermediate, target, 1 - tuck);
      }
      const distance = Math.hypot(target[2] - from[2], target[3] - from[3]);
      const elbow = exiting ? Math.hypot(target[0] - from[0], target[1] - from[1]) : 0;
      const travel = Math.min(both ? 31 : Infinity, (time - prior.time) * (exiting ? 575 : 365));
      const t = Math.min(1, travel / Math.max(.001, distance, elbow));
      let arm = target;
      if (t < 1 || target !== (side < 0 ? targetFront : targetRear)) {
        arm = [...target];
        blendArm(from, arm, t);
        if (both) {
          const lead = Math.min(1, travel / Math.max(.001, elbow));
          arm[0] = from[0] + (target[0] - from[0]) * lead;
          arm[1] = from[1] + (target[1] - from[1]) * lead;
        }
        // Keep the trailing forearm readable as the runner turns in profile.
        if (exiting && side > 0 && arm[3] > sy && target[3] > sy + 20) {
          const length = Math.hypot(arm[2] - arm[0], arm[3] - arm[1]);
          arm[1] -= Math.max(0, 10 - length);
        }
        seatFreeArm(arm, sx, sy, balance);
      }
      changed ||= a[key] !== arm;
      a[key] = arm;
    }
  }
  turns.set(hit, {time, pose: a, dir: a.dir, front: a.front, rear: a.rear, targetFront, targetRear});
  return changed;
}

// On the way out of a reverse the feet reach the floor before the hanging
// torso settles. Bring the pelvis and arms down together, keeping both ankles.
export function settleReverse(a: FinishPose, balance: Balance, time: number, hit?: object, two = false) {
  if (!a.illustrated) return false;
  const hip = a.hip;
  for (const side of [-1, 1]) {
    const leg = side < 0 ? a.left : a.right;
    const dx = leg[2] - side * 5.4 * a.twist;
    a.hip = Math.max(a.hip, leg[3] - 1 - Math.sqrt(Math.max(0, 44 * 44 - dx * dx)));
  }
  if (a.hip > hip) for (const arm of [a.front, a.rear]) {
    arm[1] += a.hip - hip;
    arm[3] += a.hip - hip;
  }
  for (const side of [-1, 1]) {
    const leg = side < 0 ? a.left : a.right;
    balance(leg, side * 5.4 * a.twist, a.hip + 1, leg[2], leg[3], 22);
  }
  if (!hit || time < .28) return false;
  const cheer = a.action === 'dunk' && (two || time >= .55 || (a.front[3] < a.hip - 22 && a.rear[3] < a.hip - 22));
  const exit = time >= .6 && (a.action === 'run' || a.action === 'idle') && turns.has(hit);
  return (cheer || exit) && turnCheer(a, balance, hit, time, two);
}
