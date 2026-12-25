import { ease } from './easing';
import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { Motion, Pose } from '../cartoonRig';
import type { CourtCamera } from '../court';
import type { Arm, Leg } from './body';
import { isHelix } from './doubleHelix';

const pivots = new WeakMap<Motion, { cam: CourtCamera; mode: string; time: number;
  from: Pose; serial?: number }>();

// A steal interrupts the spin with the shooter's chest facing the camera.
// Follow the new handler through profile while the inside foot replants.
export function helixRecovery(cam: CourtCamera, s: MatchState, p: PlayerState, m: Motion,
  a: Pose, balance: (limb: Arm | Leg, sx:number, sy:number, wx:number, wy:number, limit:number)=>void) {
  if (p.index === s.owner && s.phase === PlayPhase.Tell && isHelix(s)) {
    if (a.view === 'front' || (a.view === 'side' && cam.getCameraMode() === '2k'))
      pivots.set(m,{cam,mode:cam.getCameraMode(),time:s.live,from:a});
    else pivots.delete(m);
    return;
  }
  const pivot = pivots.get(m);
  if (!pivot) return;
  const t = s.live - pivot.time;
  if (cam !== pivot.cam || cam.getCameraMode() !== pivot.mode || t < 0 || t >= .25 ||
      (pivot.serial == null ? t > .068 || s.phase !== PlayPhase.Carry : pivot.serial !== p.actionSerial) ||
      p.actionId !== EWebAction.Closeout || p.team === s.team || p.down || p.stun || p.air ||
      a.action !== 'guard' || s.ultimate || s.blocked) {
    pivots.delete(m);
    return;
  }
  pivot.serial = p.actionSerial;
  const old = pivot.from;
  const side = pivot.mode === 'sideline';
  const turn = ease((t-.025)/.14);
  const dir = old.dir;
  const sign = a.dir * dir;
  const sway = Math.sin(Math.PI * turn);
  a.dir = dir;
  a.view = side && t >= .07 ? 'side' : 'front';
  a.profile = a.view === 'side';
  a.lean = old.lean + (a.lean*sign-old.lean)*turn + .1*sway;
  a.tilt = old.tilt + (a.tilt*sign-old.tilt)*turn;
  a.hip = old.hip + (a.hip-old.hip)*turn + 1.7*sway;
  a.twist = old.twist + (a.twist-old.twist)*turn - .2*sway;
  const [left,right,front,rear] = sign < 0 ? [a.right,a.left,a.rear,a.front] : [a.left,a.right,a.front,a.rear];
  a.left = left; a.right = right; a.front = front; a.rear = rear;
  const sin = Math.sin(a.lean), cos = Math.cos(a.lean);
  for (const lane of [-1,1]) {
    const key = lane < 0 ? 'front' : 'rear';
    const arm = a[key], start = old[key];
    const reach = ease(t/.21);
    for (const i of [0,1,2,3] as const)
      arm[i] = start[i] + (arm[i]*(i%2 ? 1 : sign)-start[i])*reach;
    arm[5] *= sign;
    const x = lane*8.6*a.twist;
    balance(arm,x*cos+22*sin,a.hip+x*sin-22*cos,arm[2],arm[3],18);
    const foot = lane < 0 ? 'left' : 'right';
    const leg = a[foot], source = old[foot];
    const step = ease(t/(source[3]<-7 ? .135 : .19));
    for (let i=0;i<5;i++) leg[i] = source[i]+(leg[i]*(i%2 ? 1 : sign)-source[i])*step;
    leg[3] -= 3*Math.sin(Math.PI*step);
    balance(leg,lane*5.4*a.twist,a.hip+1,leg[2],leg[3],22);
  }
}
