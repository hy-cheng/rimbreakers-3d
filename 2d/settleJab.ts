import type { CourtCamera } from '../court';
import type { Pose } from '../cartoonRig';
import type { Leg } from './body';
import { EWebAction as A, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import { ease } from './easing';

interface JabStart {
  id: string; slot: number; serial: number; time: number; mode: string;
  free: number; drive: boolean;
  from: Pick<Pose, 'left'|'right'|'hip'|'lean'|'tilt'|'twist'|'dir'>;
}
const jabHistory = new WeakMap<CourtCamera, JabStart>();

// On the way out of a jab the ball is already held. Keep the loaded
// shoulder over the plant as the free shoe steps into the shooting base.
export function settleJab(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose) {
  if (p.index !== s.owner) return;
  if (s.phase !== PlayPhase.Carry || s.stop || s.blocked || s.ultimate || s.oop ||
      p.lay || p.stun || p.down || p.air || !a.illustrated) return;
  const drive = p.actionId === A.TT_Go_L || p.actionId === A.TT_Go_R;
  if (drive || p.actionId === A.TT_Jab_L || p.actionId === A.TT_Jab_R) {
    const leftSide = p.actionId === A.TT_Jab_L || p.actionId === A.TT_Go_L;
    const free = drive && a.view === 'side' ? 1 : (leftSide ? -1 : 1) * (a.view === 'front' ? -1 : 1);
    const { left, right, hip, lean, tilt, twist, dir } = a;
    jabHistory.set(cam,{id:p.id, slot:p.index, serial:p.actionSerial, time:s.live,
      mode:cam.getCameraMode(), free, drive, from:{left,right,hip,lean,tilt,twist,dir}});
    return;
  }
  if (p.actionId !== A.ShotGather || p.shotCue !== 1 || !p.actionSpan) return;
  const j = jabHistory.get(cam);
  if (!j || j.id !== p.id || j.slot !== p.index || j.mode !== cam.getCameraMode() ||
      ((p.actionSerial-j.serial)&65535) !== 1 || s.live <= j.time ||
      Math.abs(s.live-j.time-p.actionAge) > .072) return;
  const old = j.from, sign = old.dir*a.dir;
  const t = s.live - j.time;
  const beat = Math.min(.185, .27*p.actionSpan);
  const body = ease(t / beat);
  const rise = (cam.project(p.x,p.y,0).y-a.y)/a.scale;
  // Keep the support heel planted until the existing jump clears the floor.
  const push = ease(rise/10);
  if (push===1) return;
  const mix = (x:number,y:number,w=body) => x + (y-x)*w;
  // Knee alignment treats a grounded jab and a two-hand carry differently.
  // Bring in the support knee as the other foot lands, keeping the grip.
  const pose: Pose & { jabStance: number } = {...a, jabStance:body, hip:mix(old.hip,a.hip),
    lean:mix(sign*old.lean,a.lean),tilt:mix(sign*old.tilt,a.tilt),
    twist:mix(old.twist,a.twist),density:0,shutter:undefined};
  for (const dir of [-1,1] as const) {
    const limb = dir < 0 ? 'left' : 'right';
    const source = dir*sign < 0 ? old.left : old.right;
    const leg:Leg = pose[limb] = [...a[limb]];
    const free = dir*sign === j.free;
    // In a first-step pull-up the lead shoe is down and the old pivot
    // is already lifting. Set the trailing foot before bringing the lead in.
    const plant = j.drive ? ease(t / .068) : push;
    const travel = free ? ease((t - (j.drive ? .052 : 0)) / (beat*.85)) : plant;
    const foot = mix(sign*source[2],leg[2],travel);
    const lift = free ? Math.min(3.2, .36*Math.abs(source[2]*sign - leg[2])) * 4*travel*(1-travel) : 0;
    leg[0] = mix(sign*source[0],leg[0]) + .54*(foot-mix(sign*source[2],leg[2]));
    leg[1] = mix(source[1],leg[1]) - .55*lift;
    // Roll off the trailing toe instead of dropping the angle at the view cut.
    if (j.drive && !free) leg[4] = mix(sign*source[4],leg[4],ease(t/.155));
    leg[2] = foot;
    leg[3] = mix(source[3],leg[3],j.drive && !free ? plant : body) - lift;
  }
  return pose;
}
