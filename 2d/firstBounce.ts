import { ease } from './easing';
import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { ContactLayers, Pose } from '../cartoonRig';
import type { Arm, Joint, Balance } from './body';
import { bindGrip, facing } from './ball';
import { clamp } from './ink';


interface Pocket {
  time: number;
  index: number;
  mode: ReturnType<CourtCamera['getCameraMode']>;
  from: number;
  across: number;
  x: number;
  near: Arm;
  far: Arm;
  start?: number;
}
interface Layer {
  pose: Pose;
  contact: ContactLayers;
  time: number;
  pocket: Pocket;
}
const pockets = new WeakMap<CourtCamera, Pocket>();
const layers = new WeakMap<Pose, Layer>();
// Only the first dribble after a standing recovery. Changing the projected
// facing can exchange the two hands while the ball is still at waist height.
export function firstBounce(cam: CourtCamera, p: PlayerState, s: MatchState,
  a: Pose | undefined, joint: Joint, balance: Balance) {
  if (!a || p.id !== 'dani_reyes') return;
  const stop = () => { pockets.delete(cam); };
  if (s.owner !== p.index || s.actor !== p.index || s.phase !== PlayPhase.Carry ||
      s.message !== 'RECOVERY' || s.ultimate || s.blocked || s.oop || s.rimHit ||
      p.stun || p.down || p.z || s.selected === p.index || a.action !== 'dribble' ||
      a.ballX == null || a.ballY == null ||
      (p.actionId !== EWebAction.Idle && p.actionId !== EWebAction.Dribble)) return stop();

  const old = pockets.get(cam), mode = cam.getCameraMode();
  const { across, depth } = facing(cam, p);
  const now = s.live, x = a.ballX*a.dir, y = a.ballY;
  const remember = (from: number) => {
    pockets.set(cam, { time: now, index: p.index, mode, from, across, x, near: [...a.rear], far: [...a.front] });
  };
  if (p.actionId === EWebAction.Idle) return remember(p.actionSerial);
  if (!old || mode !== old.mode || old.index !== p.index || now < old.time ||
      now-old.time > .085 || ((p.actionSerial-old.from)&65535) !== 1) return stop();

  const saved = layers.get(a);
  if (saved?.time === now && saved.pocket === old) {
    if (old.start !== undefined) bindGrip(cam, p, saved.pose, [saved.pose.ballX!, saved.pose.ballY!]);
    return { pose: saved.pose, wristMoved: false, contact: saved.contact };
  }
  let prime = false;
  if (old.start === undefined) {
    if (x*old.x > 0) {
      remember(old.from);
      // Cache the unchanged torso on the entering drawing. Wait for an
      // actual grip change before moving a wrist or redirecting the ball.
      if (mode !== 'sideline' || x > 0 || a.view !== 'front' || across < -.94 || across < old.across) return;
      prime = true;
    } else {
      if (old.x > -24 || x < 24 || across <= old.across || depth < .3 ||
          a.view !== 'front' || s.ballZ < .9 || a.dir !== 1) return stop();
      old.start = old.time;
    }
  }
  const duration = .173;
  const elapsed = now-(old.start ?? now);
  if ((elapsed >= duration && !saved) || (!prime && a.dir !== 1) || a.view === 'back') return stop();
  old.time = now;
  // A held torso cannot be mirrored across a turn without reversing the jersey and legging.
  const pose: Pose = { ...a, transfer: true, outletArms: true, density: saved?.pose.dir === a.dir ? saved.pose.density : 0,
    sprite: saved?.pose.sprite, uniform: saved?.pose.uniform };
  const contact = saved?.contact ?? {};
  layers.set(a, { pose, contact, time: now, pocket: pockets.get(cam)! });
  if (!prime && elapsed < duration) {
    const t = clamp(elapsed/duration), u = .65*t + .35*ease(t);
    const bx = pose.ballX = old.x + (x-old.x)*u;
    const arc = Math.sin(u*Math.PI);
    for (const side of [-1, 1]) {
      const key = side < 0 ? 'front' : 'rear';
      const arm: Arm = [...a[key]], prior = side < 0 ? old.near : old.far;
      const [sx, sy] = joint(a, side*8.6, -22);
      const weight = side < 0 ? 1-ease((u-.44)/.56) : ease(u/.48);
      const k = side < 0 ? 1-u : u;
      const wx = bx + side*(6-11.2*ease((k-.47)/.39)), wy = y-7.3+7*arc;
      const ex = -prior[0]*(1-u) + arm[0]*u, ey = prior[1]*(1-u) + arm[1]*u;
      arm[0] = ex + (side*20-ex)*arc;
      arm[1] = ey + (sy+9-ey)*arc;
      const baseX = -prior[2]*(1-u) + arm[2]*u, baseY = prior[3]*(1-u) + arm[3]*u;
      arm[2] = baseX + (wx-baseX)*weight;
      arm[3] = baseY + (wy-baseY)*weight;
      if (Math.hypot(arm[2]-arm[0], arm[3]-arm[1]) < 9)
        arm[1] = arm[3] - Math.sqrt(Math.max(0, 81-(arm[0]-arm[2])**2));
      if (side < 0 && u < .2) {
        const open = ease((u-.075)/.125);
        arm[0] = arm[0]*open + (1-open)*(sx*.45+arm[2]*.55);
        arm[1] = arm[1]*open + (1-open)*(sy*.45+arm[3]*.55);
      }
      balance(arm, sx, sy, arm[2], arm[3], 17);
      pose[key] = arm;
    }
    // Preserve the simulator's descent and the native bounce frame.
    bindGrip(cam, p, pose, [bx, y]);
  }
  return { pose, wristMoved: true, contact };
}
