import type { CourtCamera } from '../court';
import type { ContactLayers, Pose } from '../cartoonRig';
import type { Arm, Leg, Point } from './body';
import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';

interface ChestPass {
  mode: ReturnType<CourtCamera['getCameraMode']>;
  receiver: number;
  passer: number;
  serial: number;
  thrown: number;
  time: number;
  held: boolean;
}

const passes = new WeakMap<CourtCamera, ChestPass>();
const catches = new WeakMap<Pose, { pose: Pose; contact: ContactLayers }>();
const marked = new WeakSet<Leg>();

// Apply to the illustrated trailing leg only. Project from the actual shorts
// socket over the ankle, preserving the cached sole contact and direction.
export function minaKnee(leg: Leg, knee: Point, ankle: Point, hip: number, twist: number, lateral: number) {
  if (!marked.has(leg) || Math.abs(lateral) <= .14) return;
  const hx = -22.5 * .225 * twist, hy = hip + 1, dy = ankle[1] - hy;
  if (!(dy > 12)) return;
  const line = hx + (ankle[0] - hx) * (knee[1] - hy) / dy;
  knee[0] = lateral < 0 ? Math.min(knee[0], line - 1.4) : Math.max(knee[0], line + 2.25);
}

const lift = [[16,-51,7,-48],[10,-55,7,-44],[5,-54,9,-44],[3,-50,12,-47],[5,-47,12,-53],[8,-46,9,-56]];

export function minaCatch(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose | undefined,
    joint: (pose: Pose, x: number, y: number) => Point,
    balance: (arm: Arm, x: number, y: number, wx: number, wy: number, limit: number) => void) {
  if (p.id !== 'mina_takahashi') return;
  const prior = passes.get(cam), mode = cam.getCameraMode(), side = mode === 'sideline';
  passes.delete(cam);
  if (a) marked.delete(a.left);
  if (!a?.illustrated || a.action !== 'catch' || p.actionId !== EWebAction.CatchBall ||
      p.z || p.air || p.down || p.stun || p.crossAge || s.oop || s.ultimate || s.blocked ||
      p.team !== s.team || s.message !== 'CHEST' || a.view !== (side ? 'side' : 'back') ||
      Math.hypot(p.vx,p.vy) > 1.7 || Math.abs(p.faceX) < .88) return;
  const passer = s.players[p.actionPartner];
  if (!passer || passer.team !== p.team || passer.index === p.index) return;
  const linked = prior && prior.mode === mode && prior.receiver === p.index && prior.serial === p.actionSerial &&
    prior.passer === passer.index && s.live >= prior.time && s.live - prior.time <= .085;
  if (s.phase === PlayPhase.Carry && s.owner === p.index && linked) {
    prior.time = s.live;
    prior.held = true;
    passes.set(cam, prior);
    if (side) marked.add(a.left);
    return;
  }
  const t = (s.playDuration ?? 0) - (s.playElapsed ?? 0);
  if (s.phase !== PlayPhase.Pass || passer.index !== s.owner || passer.actionPartner !== p.index ||
      passer.actionId !== EWebAction.PassChest || t <= 0 || t > .17 ||
      s.ballZ < 1.25 || s.ballZ > 1.57 || Math.hypot(s.ballX-p.x,s.ballY-p.y) > 2.75 ||
      (passer.x-p.x)*p.faceX+(passer.y-p.y)*p.faceY < 2.5 ||
      Math.abs((passer.x-p.x)*p.faceY-(passer.y-p.y)*p.faceX) > 1.5 ||
      (prior ? !linked || prior.held || prior.thrown !== passer.actionSerial : t < .075)) return;
  passes.set(cam, { mode, receiver: p.index, serial: p.actionSerial, passer: passer.index,
    thrown: passer.actionSerial, time: s.live, held: false });
  if (side) marked.add(a.left);

  // The wrists meet the original chest socket. Keep the native release,
  // VFX ball and the two hands after possession untouched.
  let layer = catches.get(a);
  if (!layer) {
    layer = { pose: { ...a, density: 0, sprite: undefined, outletArms: true }, contact: {} };
    catches.set(a, layer);
  }
  const b = layer.pose;
  b.x = a.x; b.y = a.y; b.scale = a.scale;
  const u = Math.min(1, Math.max(0, (.166-t)/.147)), w = u*u*(3-2*u);
  for (const key of ['front','rear'] as const) {
    const front = key === 'front', sign = front ? -1 : 1;
    const start = side ? (front ? [-4,-51,3,-43] : [4,-47,17,-44]) : [-19,-52,-12,-44];
    const end = side ? (front ? [2,-50,15,-56] : [24,-47,33,-56]) : [-16,-43,-9,-56];
    const value = (i: number) => start[i] + w*(end[i]-start[i]);
    const arc = side ? 0 : Math.sin(u*Math.PI);
    const arm: Arm = [value(0)+sign*5.2*arc, value(1)+1.3*arc, value(2), value(3)-2*arc, 'open', -.3*sign];
    if (!side && !front) {
      // Let the bare arm open below the ball before the forearm turns up.
      const z = u*5, j = Math.min(4, Math.floor(z));
      for (const i of [0,1,2,3] as const) arm[i] = lift[j][i]+(z-j)*(lift[j+1][i]-lift[j][i]);
    }
    const [sx,sy] = joint(a, 8.6*sign, -22);
    balance(arm, sx, sy, arm[2], arm[3], 18);
    b[key] = arm;
  }
  return { ...layer, wristMoved: true };
}
