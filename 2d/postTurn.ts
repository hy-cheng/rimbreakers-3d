import { EWebAction as A, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { Pose } from '../cartoonRig';
import type { Point } from './body';

type Turn = {
  owner: number; mode: string; live: number; start: number; since: number;
  action: A; serial: number; dir: number; x: number; active: boolean;
};
const turns = new WeakMap<CourtCamera, Turn>();

function eligible(p: PlayerState, s: MatchState) {
  return p.id === 'camille_laurent' && p.index === s.owner && s.phase === PlayPhase.Carry &&
    !s.ultimate && !s.blocked && !s.paused && !s.freeze && !p.z && !p.stun && !p.down && !(p.crossAge > 0);
}

// RECOVERY alone can linger into another move. Require the same recovering
// dribbler to enter a new back-down before moving the protected pocket.
export function postTurn(cam: CourtCamera, s: MatchState, p: PlayerState, dir: number, depth: number, previous?: Pose) {
  const last = turns.get(cam), mode = cam.getCameraMode();
  if (p.index !== s.owner && last?.owner !== p.index) return dir;
  turns.delete(cam);
  if (!eligible(p, s)) return dir;
  const post = p.actionId === A.PostBackDown, protect = p.actionId === A.BallProtect, run = p.actionId === A.Dribble;
  if (!post && !protect && !run) return dir;
  if (last && last.live === s.live) {
    if (last.mode !== mode || last.owner !== p.index || last.serial !== p.actionSerial || last.action !== p.actionId) return dir;
    turns.set(cam, last);
    return last.dir;
  }
  const stable = last && last.mode === mode && last.live < s.live && s.live-last.live <= .08 &&
    last.owner === p.index && (p.actionSerial === last.serial || p.actionSerial === ((last.serial+1) & 65535));
  if (!stable || !last.active) {
    if (s.actor !== p.index || s.message !== 'RECOVERY') return dir;
    if (run) {
      turns.set(cam, { mode, owner: p.index, dir, start: s.live, live: s.live, action: p.actionId,
        since: s.live, x: 31, serial: p.actionSerial, active: false });
      return dir;
    }
    if (!stable || !post || p.actionPhase > .22 || previous?.action !== 'dribble') return dir;
  }
  if (!last || s.live-last.start > .75) return dir;
  // Keep the planted side as the camera crosses her facing axis. Let the
  // profile open on the new side before bringing the ball clear of the hip.
  const side = mode === 'sideline' && (protect || (post && depth > -.26)) ? dir : last.dir;
  const since = last.action === p.actionId ? last.since : s.live;
  const age = (s.live-since)*60;
  let x = 31;
  if (protect && mode === 'sideline') x = Math.min(31, 8+age*5);
  if (run) x = Math.min(31, 23+age*2.5);
  turns.set(cam, { ...last, dir: side, live: s.live, action: p.actionId, since, x, serial: p.actionSerial, active: true });
  return side;
}

export function postPocket(cam: CourtCamera, p: PlayerState, s: MatchState, x: number) {
  const t = turns.get(cam);
  return t?.active && t.live === s.live && t.owner === p.index && t.serial === p.actionSerial &&
    t.action === p.actionId && t.mode === cam.getCameraMode() && eligible(p, s) &&
    (p.actionId === A.BallProtect || p.actionId === A.Dribble) ? t.dir*t.x : x;
}

// The lower hand cups the outside of the ball. Unfold the projected elbow
// toward its own shoulder while leaving both palm targets in place.
export function postBend(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose,
  joint: (a: Pose, x: number, y: number) => Point) {
  const turn = turns.get(cam);
  if (!turn?.active || turn.owner !== p.index || turn.live !== s.live || !a.postDepth) return;
  for (const sign of [-1, 1]) {
    const arm = sign < 0 ? a.front : a.rear, [sx, sy] = joint(a, sign*8.6, -22);
    // The more compressed side view needs a second projection pass.
    for (let pass = 0; pass < (turn.mode === 'sideline' ? 2 : 1); pass++) {
      const [ex, ey, wx, wy] = arm;
      if (sign > 0 && a.grip && wx-a.grip[0] < 5.5 && wy-a.grip[1] > 2) arm[2] = a.grip[0]+5.5;
      const d = Math.hypot(arm[2]-ex, wy-ey);
      if (d >= 9) break;
      const k = (9-d)/Math.max(.1, Math.hypot(wx-sx, wy-sy));
      arm[0] += (sx-wx)*k;
      arm[1] += (sy-wy)*k;
    }
  }
}

// Rotate the visible toe around the planted shoe. Leave the tracked yaw
// untouched so the next step inherits the original footwork.
export function postShoes<T extends { yaw: number; profile: boolean }>(cam: CourtCamera, p: PlayerState,
  time: number, a: Pick<Pose, 'right'|'left'|'twist'|'dir'>, feet: T[]): T[] {
  const t = turns.get(cam);
  if (!t?.active || t.owner !== p.index || t.mode !== 'sideline' || t.live !== time) return feet;
  return feet.map((foot, i) => {
    const leg = i ? a.right : a.left, hinge = (leg[0]-(leg[2]+(i ? 1 : -1)*5.06*a.twist)*.5)*a.dir;
    const yawX = Math.sin(foot.yaw), aim = Math.abs(yawX) < .14 ? (i ? 1 : -1)*a.dir : yawX;
    if (aim*hinge >= 0 || Math.abs(hinge) < .7) return foot;
    const yaw = Math.max(-1.06, Math.min(1.06, hinge*.16));
    return { ...foot, yaw, profile: Math.abs(yaw) > 1.04 };
  });
}
