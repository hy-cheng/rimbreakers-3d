import { EWebAction as Action, PlayPhase, WebActionFlags as Flags, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { Pose } from '../cartoonRig';
import type { Arm, Leg, Point } from './body';
import { bindGrip, viewMotion } from './ball';
import { clamp } from './ink';
import { turnShoes } from './illustratedFootwear';

function smooth(t: number) {
  const u = clamp(t);
  return u * u * (3 - 2 * u);
}
const mix = (a: number, b: number, u: number) => a + (b - a) * u;

// Keep both palms on a single socket through the last in-hand sample.
// The simulation supplies vertical travel and the throw direction.
export function overheadPass(cam: CourtCamera, p: PlayerState, s: MatchState, base: Pose,
  joint: (a: Pose, x: number, y: number) => Point,
  balance: (arm: Arm, sx: number, sy: number, x: number, y: number, limit: number) => void) {
  const jump = p.actionId === Action.JumpPass;
  if ((!jump && p.actionId !== Action.PassLob) || !(p.actionFlags & Flags.TwoHanded) ||
      p.stun || p.down || s.stop || s.ultimate) return;
  const release = jump ? .1 : Math.max(.2, p.actionSpan - .4);
  const t = p.actionAge, flight = t - release;
  const gather = smooth(t / (release * .79));
  const thrust = smooth((flight + release * .28) / (.075 + release * .28));
  const snap = smooth(flight / .10), drop = smooth((flight - .075) / .22);
  const settle = smooth((t - p.actionSpan + .17) / .17);
  const aim = s.players[p.actionPartner];
  const offset = aim ? Math.hypot(aim.x - p.x, aim.y - p.y) : 0;
  const direction = offset > .01 && aim ?
    viewMotion(cam, (aim.x - p.x) / offset, (aim.y - p.y) / offset) : viewMotion(cam, p.faceX, p.faceY);
  const side = direction.across * base.dir, depth = direction.depth;
  const profile = Math.abs(side);
  const spring = jump ? Math.sin(Math.PI * clamp(t / .5)) : 0;
  const land = jump ? Math.sin(Math.PI * clamp((t - .425) / .175)) : 0;
  const a: Pose = { ...base, sprite: undefined, density: 0, transfer: true, outletArms: true,
    frontalJumper: base.view === 'front', spine: undefined, guardRoll: undefined, wristTurn: 0,
    shutter: undefined, grip: undefined, ballX: undefined, ballY: undefined };
  a.hip = mix(-43 - 4 * gather + 2 * drop + 5 * land, base.hip, settle);
  a.lean = mix(side * (.065 - .15 * gather + .22 * thrust - .12 * drop), base.lean, settle);
  a.squish = mix(.022 * (1 - gather) - .012 * gather + .035 * land, base.squish, settle);
  const [cx, cy] = joint(a, 0, -22);
  const reach = 5 + 26 * thrust - 20 * drop;
  const bx = cx + side * mix(20, reach, gather);
  const by = cy + mix(13, -40 + 13 * thrust + 42 * drop, gather) + depth * 5 * thrust;
  function hand(sign: number, old: Arm): Arm {
    const [sx, sy] = joint(a, sign * 8.6, -22);
    const spread = 8 - profile * 4 + 6 * snap + 3 * drop;
    const x = bx + sign * spread - side * (4 + snap);
    const y = by + 6 + sign * side * 1.5 + 3 * snap;
    const d = Math.max(1, Math.hypot(x - sx, y - sy));
    const u = Math.min(1, 34.8 / d);
    // The generic one-hand throw has a wide off-arm finish. Fold the
    // elbows back into a relaxed stance before returning to locomotion.
    const relaxed = jump && Math.hypot(p.vx,p.vy) < .45;
    const wx = mix(sx + (x - sx) * u, relaxed ? sx + sign * 7 + side * 5 : old[2], settle);
    const wy = mix(sy + (y - sy) * u, relaxed ? sy + 29 : old[3], settle);
    const elbow = sign * (14 - 8 * profile) * (1 - .68 * thrust) + side * (8 - 6 * thrust);
    const arm: Arm = [mix((sx + wx) / 2 + elbow, relaxed ? sx + sign * 8 : old[0], settle),
      mix((sy + wy) / 2 + 9 * (1 - gather + thrust), relaxed ? sy + 14 : old[1], settle),
      wx, wy, settle > .65 ? old[4] : snap > .2 ? 'flick' : 'open',
      mix(Math.atan2(side * 5 - sign * spread, 5) + side * snap * 1.32, relaxed ? 2.9 : old[5], settle)];
    balance(arm,sx,sy,wx,wy,17.5);
    return arm;
  }
  a.front = hand(-1,base.front);
  a.rear = hand(1,base.rear);
  if (jump && settle > .75) {
    base.front = a.front;
    base.rear = a.rear;
  }
  function leg(sign: number, old: Leg): Leg {
    const flex = 1 - gather + land;
    const ankle = sign * (12 + 3 * profile - 2 * spring);
    const knee = ankle * (.86 - .23 * profile) + side * (4 + 5 * flex + 6 * spring);
    return [mix(knee,old[0],settle), mix(-24 - 4 * spring,old[1],settle),
      mix(ankle,old[2],settle), mix(-5 - (3 + 2 * sign) * spring,old[3],settle),
      mix(.17 * spring * side,old[4],settle)];
  }
  a.left = leg(-1,base.left);
  a.right = leg(1,base.right);
  if (a.view === 'side' && !a.quarter) turnShoes(a, Math.PI / 2);
  if (s.owner === p.index && (s.phase === PlayPhase.Carry || s.phase === PlayPhase.Pass)) {
    const socket: Point = [bx, by];
    if (s.phase === PlayPhase.Carry) {
      a.grip = socket;
      a.ballHand = 'both';
      [a.ballX,a.ballY] = socket;
    }
    if (s.phase === PlayPhase.Carry) bindGrip(cam,p,a,socket);
  }
  return a;
}
