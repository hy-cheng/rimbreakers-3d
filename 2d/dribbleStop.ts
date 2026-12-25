import type { Motion, Pose } from '../cartoonRig';
import type { CourtCamera } from '../court';
import type { PlayerState } from '../../sim/types';
import { ease } from './dunks/playback';

// Keep the lower shoe planted through a hard stop. Step out with the
// recovering foot instead of sliding both feet to the default stance.
const stops = new WeakMap<Motion, {
  start: number; cam: CourtCamera; x: number; y: number; support: number;
  from: Pose;
}>();

export function dribbleStop(m: Motion, cam: CourtCamera, p: PlayerState, a: Pose,
  previous: Pose | undefined, lastSpeed: number, dt: number) {
  let stop = stops.get(m);
  if (!previous || previous.action !== 'dribble' || a.view !== previous.view ||
      a.dir !== previous.dir || dt > .085 || p.air || p.crossAge || p.hold || p.lay ||
      a.special || a.modifier !== 'none') {
    stops.delete(m);
    return;
  }
  if (lastSpeed >= 2.45 && m.pace < 2.45 && m.drive < -.65) {
    stop = {start:m.time-dt, cam, x:p.x-p.vx*dt, y:p.y-p.vy*dt,
      support:previous.left[3] >= previous.right[3] ? -1 : 1,
      from:previous};
    stops.set(m,stop);
  }
  if (!stop) return;
  const age = m.time-stop.start;
  if (age < 0 || age >= .39 || stop.cam !== cam) {
    stops.delete(m);
    return;
  }
  const origin = cam.project(stop.x,stop.y,0);
  const offset = (origin.x-a.x)*a.dir/(a.scale*(1+.6*a.squish));
  const profile = a.view === 'side';
  // Carry the chest over the braking foot, then unload into the next stride.
  // End-on, the same pitch shortens the projected spine instead of leaning sideways.
  if (a.spine) {
    const load = ease((age - .045) / .13) * (1 - ease((age - .19) / .20));
    if (profile) {
      a.lean += (.23 - a.lean) * load;
      a.tilt += .075 * load;
    }
    a.spine.height = (a.spine.height ?? 1) * (1 - (profile ? .075 : .085) * load);
  }
  const supportX = stop.from[stop.support < 0 ? 'left' : 'right'][2];
  // A trailing support foot must unload earlier to come through on the next stride.
  const exit = profile && supportX < 0 ? ease((age-.12)/.26) : ease((age-.20)/.19);
  for (const side of [-1,1]) {
    const key = side < 0 ? 'left' : 'right';
    const leg = a[key], old = stop.from[key];
    const plant = side === stop.support;
    const land = ease(age/(plant ? .05 : .15));
    const step = profile ? -Math.sign(supportX || side)*14 : side*10;
    const anchor = Math.max(-19,Math.min(19,old[2]+offset));
    const x = plant ? anchor : anchor+(step-anchor)*land;
    const y = old[3]+(-5-old[3])*land-(plant ? 0 : 3*Math.sin(Math.PI*land));
    const release = (plant || !profile ? 1 : 0)*Math.sin(Math.PI*exit)*Math.min(5,Math.abs(leg[2]-x)*.35);
    leg[2] += (x-leg[2])*(1-exit);
    leg[3] += (y-leg[3])*(1-exit)-release;
    leg[4] += (old[4]*(1-land)-leg[4])*(1-exit);
    // Depth travel can hide the first step when seen from behind.
    if (!profile && !plant) {
      const roll = Math.sin(Math.PI*ease((age-.16)/.20))*ease((m.pace-1)/1.5);
      leg[3] -= 4*roll;
      leg[4] += .24*roll;
    }
    const root = side*5.4*a.twist, dx = leg[2]-root, dy = leg[3]-a.hip-1;
    const length = Math.max(1,Math.hypot(dx,dy));
    const fold = Math.sqrt(Math.max(0,484-length*length/4))/length*(profile ? .91 : .44*side);
    const bend = ease(age/.09);
    leg[0] += (old[0]+(root+dx*.5+dy*fold-old[0])*bend-leg[0])*(1-exit);
    leg[1] += (old[1]+(a.hip+1+dy*.5-dx*fold-old[1])*bend-leg[1])*(1-exit);
  }
}
