import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { Motion, Pose } from '../cartoonRig';
import { clamp } from './ink';

type Joint = (a: Pose, x: number, y: number) => [number, number];
const opened = new WeakMap<Pose, { cam: CourtCamera; mode: string; owner: number; serial: number; time: number }>();

// The receiver is running away from a chest pass. Fold the offered hands
// inward for the last free samples without attaching the ball early.
export function cutOffer(base: Motion, p: PlayerState, s: MatchState, cam: CourtCamera, joint: Joint): Motion | undefined {
  const a = base.pose;
  if (!a) return;
  const prior = opened.get(a);
  const q = s.players[s.owner];
  const interrupted = prior && (prior.cam !== cam || prior.mode !== cam.getCameraMode() ||
    prior.owner !== s.owner || prior.serial !== q?.actionSerial || s.live < prior.time || s.live - prior.time > .075);
  const offer = !interrupted && offerDrawing(base, p, s, cam, joint);
  if (offer) return offer;
  if (prior) {
    opened.delete(a);
    // The base still owns the sprite. Recompose its original arms on a held
    // interruption instead of leaving the last offer painted on the surface.
    base.wristMoved = true;
  }
}

function offerDrawing(base: Motion, p: PlayerState, s: MatchState, cam: CourtCamera, joint: Joint): Motion | undefined {
  const a = base.pose;
  if (!a?.illustrated || a.action !== 'catch' || a.serial !== p.actionSerial || p.actionId !== EWebAction.CatchBall ||
      p.pose !== 'Pass_Chest' || s.phase !== PlayPhase.Pass || p.actionPartner !== s.owner ||
      p.down || p.stun || p.air || p.z || p.hold || s.paused || s.freeze || s.blocked || s.oop ||
      s.ultimate || s.message === 'PASS TIP' || !(a.scale > 0)) return;
  const q = s.players[s.owner], t = (s.playDuration ?? 0) - (s.playElapsed ?? -1);
  if (q?.actionId !== EWebAction.PassChest || q.pose !== 'OB_Pass_Chest' ||
      q.actionPartner !== p.index || q.team !== p.team || !(t > 0 && t < .109)) return;
  const dx = p.x - q.x, dy = p.y - q.y, dist = Math.hypot(dx,dy);
  if (!(dist > 2 && dist < 5 && dx*p.vx + dy*p.vy > dist*1.05)) return;
  const behind = (dx*p.faceX + dy*p.faceY)/dist, flank = (dx*p.faceY - dy*p.faceX)/dist;
  if (!(behind > .33 && Math.abs(flank) > .55) || (a.transfer && Math.hypot(p.vx,p.vy) >= 1.55)) return;
  const back = cam.getCameraMode() === '2k';
  if (a.view !== (back ? 'back' : 'side')) return;
  const ball = cam.project(s.ballX, s.ballY, s.ballZ);
  const across = (ball.x - a.x)*a.dir/a.scale, rise = (ball.y - a.y)/a.scale;
  if (!(back ? across < 0 && across > -22 && rise < -12 && rise > -40 :
        across < -16 && across > -55 && rise < -42 && rise > -64)) return;

  // Start on a new drawing. Reuse its torso, head and sprite on handoff.
  if (a.density && !opened.has(a)) return;
  opened.set(a, { cam, mode: cam.getCameraMode(), owner: s.owner, serial: q.actionSerial, time: s.live });
  const u = clamp((.109-t)/.1);
  const [x,y] = joint(a,-8.6,-22), [h,k] = joint(a,8.6,-22);
  const front: Pose['front'] = [...a.front], rear: Pose['rear'] = [...a.rear];
  Object.assign(front, back ? [x-14.5,y+8.2,-10+4*u,-49-4*u] : [-9,-53-4*u,-2.5,-48-4*u]);
  Object.assign(rear, back ? [22,-48,11,-54] : [19,-47,27-15*u,-56]);
  for (const [arm,ox,oy] of [[rear,h,k],[front,x,y]] as const) {
    const len = Math.hypot(arm[0]-ox, arm[1]-oy);
    if (len > 17) {
      arm[0] = ox+(arm[0]-ox)*17/len;
      arm[1] = oy+(arm[1]-oy)*17/len;
    }
  }
  const pose: Pose = {
    ...a, front, rear, outletArms: true,
    get sprite() { return a.sprite; }, set sprite(v) { a.sprite = v; },
    get density() { return a.density; }, set density(v) { a.density = v; },
    get uniform() { return a.uniform; }, set uniform(v) { a.uniform = v; },
  };
  return { ...base, pose, wristMoved: true, contact: base.contact ??= {} };
}

