import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { Pose } from '../cartoonRig';
import type { Arm, Point } from './body';
import { inDunkDrop } from './shotSwat';
import { guardArm } from './contestStride';
import { armFrame, freeStride, hookWrist, stageArm } from './armSpace';
import { guidePaintedHand } from './paintedHand';
import { dribbleHandTurn } from './dribbleHands';
import { receiveArm, receiveReach } from './moves/receiveArm';

// Cache the projection of each bone, not the target pose. The two sleeve
// sockets trade near/far names when the character turns through the camera.
interface Projection {
  dir: number;
  live: number;
  sx: number; sy: number;
  running: boolean; hip: number;
  ux: number; uy: number;
  vx: number; vy: number;
  arm: Arm;
  prior?: Arm;
}

interface Drawing {
  id: string;
  team: number;
  mode: ReturnType<CourtCamera['getCameraMode']>;
  live: number;
  left?: Projection;
  right?: Projection;
  callSide?: number;
  mirrorCall?: boolean;
  receivingBack?: boolean;
  runningBack?: boolean;
  pickupBack?: boolean;
  postRight?: boolean;
  guide?: -1 | 1;
}

const byCamera = new WeakMap<CourtCamera, Drawing[]>();
const drawings = new WeakMap<Pose, Drawing>();

// Last committed drawing, with X increasing toward screen right. A shoulder
// can change from front to rear while its wrist is still closing on a pass.
export function previousArm(cam: CourtCamera, p: PlayerState, s: MatchState, screenSide: number): Arm | undefined {
  const d = byCamera.get(cam)?.[p.index];
  if (!d || d.id !== p.id || d.team !== p.team || d.mode !== cam.getCameraMode()) return;
  const old = screenSide > 0 ? d.right : d.left;
  if (!old || old.live >= s.live || s.live - old.live > .085) return;
  const { arm, dir } = old;
  return [arm[0]*dir, arm[1], arm[2]*dir, arm[3], arm[4], dir < 0 ? Math.PI-arm[5] : arm[5]];
}

export function beginArms(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose) {
  if (!a.illustrated) return;
  const exchange = receiveArm(cam, p, s, a, previousArm);
  armFrame(cam, p, s, a);
  let actors = byCamera.get(cam);
  if (!actors) byCamera.set(cam, actors = []);
  // Remember the first pair of sleeves too. A free guard can turn
  // through profile on the very next drawing or leave on a running step.
  const runBack = freeStride(a,true) && !guardArm(a) && !a.profileSleeve && !a.shotPocket &&
    !a.liveGather && !a.postDepth && a.runCatch == null ? a.view === 'back' : undefined;
  // Only a recorded dribble into a two-hand shot pocket can hand
  // this history on. A bounce and a jersey turn are independent.
  const pickupBack = p.index === s.owner && s.phase === PlayPhase.Carry && !a.profileSleeve &&
    ((p.actionId === EWebAction.Dribble && a.dribbleSide != null) ||
     (a.shotPocket && ((p.actionId === EWebAction.ShotGather && a.liveGather) ||
       p.actionId === EWebAction.PumpFake))) ? a.view === 'back' : undefined;
  // The backdown keys orient the right hand by facing. A hook
  // is already handed and mirrors the whole drawing for the other end.
  const postRight = a.clip === 'PostBackDown' ? a.view !== 'front' :
    a.clip === 'HookShot' ? (a.view !== 'front') === (a.dir > 0) : undefined;
  let d = actors[p.index];
  const mode = cam.getCameraMode?.();
  if (!d || d.id !== p.id || d.team !== p.team || d.mode !== mode ||
      s.live < d.live || s.live - d.live > .14) {
    d = actors[p.index] = { id: p.id, team: p.team, live: s.live, mode, runningBack: runBack, pickupBack, postRight };
  }
  // Rim impact slows the dunk while the ball and players keep moving.
  // A frozen arm would hold for 140 ms, then jump at the stale-state reset.
  const finishing = a.action === 'dunk' && s.owner === p.index && s.phase === PlayPhase.Dunk;
  if (!s.paused && (!s.freeze || finishing || inDunkDrop(cam, p, s) || guardArm(a)) && d.live !== s.live) {
    // Keep each fitted elbow with its physical arm as the drawing slots trade places.
    const spinning = p.index === s.owner && s.phase === PlayPhase.Carry && a.action === 'cross' &&
      (p.actionId === EWebAction.Spin_CW || p.actionId === EWebAction.Spin_CCW);
    const back = guardArm(a) ? a.view === 'back' && !a.profileSleeve :
      a.runCatch == null && !spinning ? undefined : a.view === 'back';
    const pivot = back != null && d.receivingBack != null && back !== d.receivingBack;
    const turning = runBack != null && d.runningBack != null && runBack !== d.runningBack;
    const lift = p.actionId !== EWebAction.Dribble && d.pickupBack != null &&
      pickupBack != null && pickupBack !== d.pickupBack;
    const hooking = a.clip === 'HookShot' && d.postRight != null && d.postRight !== postRight;
    d.postRight = postRight;
    d.pickupBack = pickupBack;
    if (exchange || dribbleHandTurn(a) || pivot || turning || lift || hooking) [d.left, d.right] = [d.right, d.left];
    d.runningBack = runBack;
    d.receivingBack = back;
    d.live = s.live;
    d.guide = undefined;
    // If one hand is already controlling a catch, let the other one close
    // naturally. A brief two-handed key can otherwise pull a guard hand
    // across the entire torso while the first palm is still on the ball.
    const collecting = a.action === 'gather' && p.pose === 'OB_Pass_Chest' && !a.outletArms && !a.postDepth;
    if (a.runCatch == null && (a.action === 'catch' || collecting) && a.ballX != null && a.ballY != null && d.left && d.right) {
      const bx = a.ballX*a.dir, by = a.ballY;
      const gap = (q: Projection) => Math.hypot(q.sx+q.ux+q.vx-bx,q.sy+q.uy+q.vy-by);
      const x = gap(d.left), y = gap(d.right);
      const lead = x < y ? -1 : 1;
      const palm = lead*a.dir > 0 ? a.rear : a.front;
      if (Math.min(x,y)<(collecting ? 17 : 12) && Math.max(x,y)>16 && Math.hypot(palm[2]*a.dir-bx,palm[3]-by)<11)
        d.guide = lead > 0 ? -1 : 1;
    }
  }
  // The cut keys mirror their high signal between profile and front
  // views. Keep one hand up through the turn and its untagged follow-up.
  if (a.special === 'Cut' || d.callSide) {
    const raised = a.ballX === undefined && (a.action === 'run' || a.action === 'idle') &&
      Math.min(a.front[3], a.rear[3]) < a.hip - 25 && Math.abs(a.front[3]-a.rear[3]) > 12;
    const side = (a.front[3] < a.rear[3] ? -1 : 1) * a.dir;
    if (a.special === 'Cut' && raised) d.callSide ??= side;
    else if (!raised || a.special || !d.mirrorCall) d.callSide = undefined;
    d.mirrorCall = !!d.callSide && d.callSide !== side;
  }
  drawings.set(a, d);
}

// The ball solver has the last word on wrist position, including the palm
// coming down on a live dribble and the second hand closing on a catch.
function inContact(a: Pose, target: Arm, far: boolean) {
  if (hookWrist(a, far) || (a.clip==="HookShot" && a.grip)) return true;
  if (a.shotPocket && guardArm(a)) return true;
  // After a live bounce both arms already carry the pickup in from the
  // previous hand positions. A second delay would undo that approach.
  if (a.liveGather || a.runCatch != null && (a.runCatch <= .48 || a.dribbleSide === (far ? 1 : -1))) return true;
  // A shot has a two-hand grip separate from the ordinary dribble socket.
  // Keep its control wrist attached even when a raised elbow trails the lift.
  if (a.shotPocket) return Math.hypot(target[2]-a.shotPocket[0], target[3]-a.shotPocket[1]) <= 14;
  if (a.ballX == null || a.ballY == null) return false;
  if ((a.action === 'dribble' || a.action === 'cross') && a.dribbleSide !== undefined && a.dribbleSide !== (far ? 1 : -1)) return false;
  return Math.hypot(target[2] - a.ballX, target[3] - a.ballY) <= 15;
}

function turn(x: number, y: number, u: number, v: number) {
  return Math.atan2(x * v - y * u, x * u + y * v);
}

// Interpolating the two absolute angles independently can fold a free
// hand back through its shoulder. In an exposed swing, unwrap the elbow
// relative to its own upper arm and move through the straight position.
// A foreshortened projection or an attached hand must keep its own solve.
function freeHinge(last: Projection, ux: number, uy: number, vx: number, vy: number,
  upper: number, lower: number, ta: number, tb: number, dt: number) {
  const ordinary = lower*tb;
  if (Math.min(Math.hypot(last.ux,last.uy), Math.hypot(last.vx,last.vy),
      Math.hypot(ux,uy), Math.hypot(vx,vy)) < 5) return ordinary;
  const from = turn(last.ux,last.uy,last.vx,last.vy);
  const to = turn(ux,uy,vx,vy);
  const bend = to-from;
  const drive = upper*ta;
  const change = ordinary-drive;
  // Signed bend is ambiguous for two already doubled projections.
  if (Math.min(Math.abs(from),Math.abs(to)) > 2.5) return ordinary;
  if (Math.abs(lower-upper-bend) < Math.PI && change*bend >= 0 &&
      Math.abs(change) <= Math.abs(bend)+.04) return ordinary;
  // At the existing angular rates the wrist can always follow the upper
  // arm, so this correction cannot swing away from the desired bend.
  const step = drive + bend*tb;
  return Math.max(-.46*dt, Math.min(.46*dt, step));
}

// Rotate through the short arc and interpolate projected length separately.
// Cartesian crossfades collapse and invert the forearm during a sharp cut.
function arc(x: number, y: number, u: number, v: number, rotation: number, t: number): Point {
  const a = Math.atan2(y, x) + rotation;
  const length = Math.hypot(x, y) * (1 - t) + Math.hypot(u, v) * t;
  return [length * Math.cos(a), length * Math.sin(a)];
}

// Keep a moving elbow in the intersection of the upper arm and forearm
// reaches. A pinned ball can move faster than the free arm can swing.
function support(x: number, y: number, wx: number, wy: number, reach: number): Point {
  const u = Math.hypot(x,y), v = Math.hypot(x-wx,y-wy);
  if (Math.max(u,v) <= reach) return [x,y];
  const scale = reach / Math.max(u,v);
  const px = x * scale + (u < v ? wx * (1-scale) : 0);
  const py = y * scale + (u < v ? wy * (1-scale) : 0);
  if (Math.hypot(px - (u < v ? 0 : wx), py - (u < v ? 0 : wy)) <= reach) return [px,py];
  // Only an elbow beyond both circles has to sit on their shared edge.
  const span2 = wx*wx + wy*wy;
  const bend = span2 > 1e-8 ? Math.sign(x * wy - y * wx) * Math.sqrt(Math.max(0, reach*reach / span2 - .25)) : 0;
  return [wx*.5 + wy*bend, wy*.5 - wx*bend];
}

// The two arms have different expressive shapes. Mirror the opposite
// arm around its own sleeve and keep the fitted lengths from this one.
function signal(a: Pose, target: Arm, sx: number, sy: number, far: boolean): Arm {
  const other = far ? a.front : a.rear;
  const shoulder = (far ? -8.6 : 8.6) * a.twist;
  const sin = Math.sin(a.lean), cos = Math.cos(a.lean);
  const ux = shoulder * cos + 22 * sin - other[0], uy = other[1] - a.hip - shoulder * sin + 22 * cos;
  const vx = other[0] - other[2], vy = other[3] - other[1];
  const upper = Math.hypot(target[0] - sx, target[1] - sy) / Math.max(1, Math.hypot(ux, uy));
  const lower = Math.hypot(target[2] - target[0], target[3] - target[1]) / Math.max(1, Math.hypot(vx, vy));
  const ex = sx + ux * upper, ey = sy + uy * upper;
  return [ex, ey, ex + vx * lower, ey + vy * lower, other[4], -other[5]];
}

export function continuousArm(a: Pose, target: Arm, [sx, sy]: Point, far: boolean): Arm {
  const d = a.illustrated && drawings.get(a);
  if (!d) return target;
  const dir = a.dir;
  const key = (far ? 1 : -1) * dir > 0 ? 'right' : 'left';
  const last = d[key];
  // The main silhouette, upper-only sleeve and palm overlay must use the
  // exact same solved chain. Never integrate twice on a paused drawing.
  if (last && last.live === d.live) return last.arm;
  if (d.mirrorCall) target = signal(a, target, sx, sy, far);
  target = stageArm(a, target, sx, sy, far);
  const handoff = receiveReach(a, target, sx, sy, far);
  if (handoff) target = handoff.arm;

  let ux = dir * (target[0] - sx), uy = target[1] - sy;
  let vx = dir * (target[2] - target[0]), vy = target[3] - target[1];
  const wx = ux + vx, wy = uy + vy;
  let arm = target;
  // A measured shoulder exchange already continues the preceding hand.
  // A second arc in the new socket would drag it along with the shoulder.
  // The two-handed fake already carries the elbow and both wrists
  // through the lift. A second independent arc can reverse the fold.
  const lifted = (a.clip === 'HookShot' && !!a.grip) || (a.shotPocket && a.modifier === 'pumpfake');
  if (last && !handoff?.carried && !lifted && d.live - last.live < .12) {
    const dt = Math.max(.35, 60 * (d.live - last.live));
    const upper = turn(last.ux, last.uy, ux, uy);
    let lower = turn(last.vx, last.vy, vx, vy);
    const gap = Math.max(
      Math.hypot(ux - last.ux, uy - last.uy) / 4.4,
      Math.hypot(vx - last.vx, vy - last.vy) / 5.5,
      Math.hypot(wx - last.ux - last.vx, wy - last.uy - last.vy) / 7.5,
    );
    // Leave the ordinary gait, dribble and hand-authored reaches untouched.
    // Only re-arc a discontinuity in the final fitted silhouette.
    if (gap > dt || Math.abs(upper) > .64*dt || Math.abs(lower) > .82*dt) {
      // At a half turn prefer a coherent swing to the elbow and wrist
      // travelling opposite ways around the body.
      if (Math.abs(lower - upper) > Math.PI * 1.5) lower -= Math.sign(lower) * Math.PI * 2;
      // When a free running arm comes out of profile, lead it under
      // the elbow. The short arc can take the fist back over the ribs
      // while the upper arm is still travelling down.
      if (freeStride(a) && a.view !== 'side' &&
          Math.abs(lower) > 1.9 && last.vx * vx < 0 && last.vx * lower < 0) {
        lower -= Math.sign(lower) * Math.PI * 2;
      }
      const pinned = d.guide !== (far ? 1 : -1)*dir && inContact(a, target, far);
      const u = Math.hypot(ux, uy), v = Math.hypot(vx, vy);
      // A shortening forearm points along the viewing axis. Turn the
      // fingers through that foreshortening without stalling the shoulder.
      const progress = Math.min(1, dt / gap);
      const ta = Math.min(progress, .35 * dt / Math.abs(upper));
      // A turning palm can unfold faster while the forearm is aimed at
      // the lens. Let it open before contact instead of on the grip frame.
      const open = a.action === 'catch' && a.ballX === undefined && Math.hypot(last.vx,last.vy) < 10;
      const tb = Math.min(open ? Math.min(1,progress*1.5) : progress,
        (open ? .76 : .46 + .36 * Math.max(0, 1 - v / 8)) * dt / Math.abs(lower));
      const exposed = !pinned && !a.shotPocket && !a.grip && !a.liveGather &&
        a.ballX == null && !a.postDepth && !guardArm(a) &&
        (a.action === 'run' || a.action === 'guard' || a.action === 'idle' ||
         a.action === 'contest' || a.action === 'stun');
      const rotation = exposed ? freeHinge(last, ux, uy, vx, vy, upper, lower, ta, tb, dt) : lower*tb;
      [ux, uy] = arc(last.ux, last.uy, ux, uy, upper*ta, ta);
      [vx, vy] = arc(last.vx, last.vy, vx, vy, rotation, tb);
      if (pinned) {
        // Solve around both endpoints. Weight the shoulder more than the
        // wrist where the forearm is hidden by the triceps on a rear bounce.
        const adjust = Math.min(1, 3.8 * dt / Math.hypot(wx - ux - vx, wy - uy - vy));
        const bias = adjust * (a.action === 'dribble' && a.view === 'back' ? .22 : .52);
        ux += bias * (wx - ux - vx);
        uy += bias * (wy - uy - vy);
        [ux, uy] = support(ux, uy, wx, wy, Math.max(17.6, u, v));
        vx = wx - ux;
        vy = wy - uy;
      }
      if (pinned && guardArm(a)) {
        // The shoulder swaps projection on an over-the-back turn. Carry the
        // same physical elbow into the new socket while the wrist rises.
        const x = last.sx + last.ux - sx*dir, y = last.sy + last.uy - sy;
        const advance = Math.min(1, 4.8*dt / Math.max(.01, Math.hypot(ux-x, uy-y)));
        [ux, uy] = support(x + (ux-x)*advance, y + (uy-y)*advance, wx, wy, Math.max(16.8,u,v));
        vx = wx - ux;
        vy = wy - uy;
      }
      // On a late receiving turn the sleeves can cross the jersey in
      // one drawing. Let both palms continue toward the pass while the
      // shoulders turn underneath them.
      if (a.action === 'catch' && a.ballX === undefined) {
        const dx = sx*dir - last.sx, dy = sy - last.sy;
        const jump = Math.hypot(dx,dy);
        if (jump > 5*dt) {
          const w = 1 - 5*dt/jump;
          const x0 = last.ux + last.vx - dx, y0 = last.uy + last.vy - dy;
          const stepX = ux + vx + (wx-ux-vx)*w - x0;
          const stepY = uy + vy + (wy-uy-vy)*w - y0;
          const advance = Math.min(1, 8.5*dt/Math.max(.01,Math.hypot(stepX,stepY)));
          const tx = x0+stepX*advance, ty = y0+stepY*advance;
          const reach = Math.max(17.6,u,v);
          const fit = Math.min(1, 2*reach/Math.max(.01,Math.hypot(tx,ty)));
          [ux,uy] = support(ux-.5*w*dx, uy-.5*w*dy, tx*fit, ty*fit, reach);
          vx = tx*fit-ux;
          vy = ty*fit-uy;
        }
      }
      arm = Object.assign([...target] as Arm, target);
      arm[0] = sx + ux * dir;
      arm[1] = sy + uy;
      if (!pinned) {
        arm[2] = sx + (ux + vx) * dir;
        arm[3] = sy + uy + vy;
      }
    }
  }
  // When the shoulders cross, the two arc steps already spend much of
  // the available wrist travel. Keep the sleeve moving underneath the
  // same hand instead of adding the full shoulder step a second time.
  const freeGuard = d.runningBack != null && !freeStride(a);
  if (last?.running && d.runningBack != null && (a.turnLook || freeGuard) && d.live-last.live < .085) {
    const dt = Math.max(.35, 60*(d.live-last.live));
    const dx = sx*dir - last.sx, dy = sy - last.sy - (a.hip-last.hip);
    const x = dx + ux+vx - last.ux-last.vx, y = dy + uy+vy - last.uy-last.vy;
    const step = Math.hypot(x,y);
    if (step > 5.3*dt && x*dx+y*dy>0) {
      const w = Math.min(1-5.3*dt/step, Math.hypot(dx,dy)/step);
      const tx = ux+vx - w*x, ty = uy+vy - w*y;
      // A low guard is nearly extended. Share the offset in proportion
      // to upper and lower reach so the wrist stays below a soft elbow.
      const follow = freeGuard ? w * (14.5 / (14.5 + 11.9)) : w;
      [ux, uy] = support(ux-follow*x,uy-follow*y,tx,ty,16.8);
      vx=tx-ux;
      vy=ty-uy;
      arm = Object.assign([...arm] as Arm,arm);
      arm[0] = sx + ux * dir;
      arm[1] = sy + uy;
      arm[2] = sx + tx * dir;
      arm[3] = sy + ty;
    }
  }
  // On a head-on stride the hand rising toward the chest passes
  // in front of the biceps. Draw the palm even at full foreshortening.
  if (a.frontalJumper || (a.view === 'front' && (a.action === 'run' || a.action === 'guard' || a.action === 'catch') && uy > 0 && vy < 1)) {
    arm = Object.assign([...arm] as Arm, arm, { palmForward: true });
  }
  guidePaintedHand(a, arm, far, last?.arm, last ? d.live - last.live : 0,
    d.runningBack != null && !freeGuard && a.action === 'run', a.action === 'gather' && hookWrist(a, far));
  d[key] = { dir, live: d.live, sx: sx*dir, sy, ux, uy, vx, vy, arm, prior: a.shutter && last?.arm,
    running: d.runningBack != null, hip:a.hip };
  return arm;
}


// Ink exposure is applied after the body raster. Use the two actual drawn
// wrists so a mirrored signal or a corrected swing cannot leave a third hand.
export function armExposure(a: Pose, far: boolean) {
  const d = drawings.get(a);
  const joint = d?.[(far ? 1 : -1) * a.dir > 0 ? 'right' : 'left'];
  if (d && joint?.live === d.live && joint.prior) return joint;
}
