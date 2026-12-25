import { ease } from './easing';
import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { Pose } from '../cartoonRig';
import { turnFeet } from './posterTurn';
import { turnShoes } from './illustratedFootwear';

type Plant = {
  x: number; y: number; time: number; age: number; serial: number; slot: number;
  dir: number; id: string; rear: boolean;
};
const profilePlants = new WeakMap<CourtCamera, Plant>();

// The first grounded velocity can arrive one simulation step before
// the diagonal turn. Both projections use the same initial court mark.
export function profileDeparture(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose): Pose | undefined {
  const old = profilePlants.get(cam);
  if (old && old.slot !== s.owner) profilePlants.delete(cam);
  if (p.index !== s.owner) return;
  profilePlants.delete(cam);
  if (p.actionId !== EWebAction.Jumper || p.down || p.stun || s.phase !== PlayPhase.Shot ||
      s.oop || s.ultimate || s.blocked || p.lay || p.crossAge || a.action !== 'release' ||
      !a.illustrated || s.paused || s.freeze || !(a.scale > 0)) return;
  const mode = cam.getCameraMode(), rear = mode === '2k';
  if (rear ? a.view !== 'back' : mode !== 'sideline' || a.view !== 'side') return;
  const speed = Math.hypot(p.vx,p.vy);
  if (speed < .1 && p.actionAge <= .49) {
    profilePlants.set(cam,{ x:p.x, y:p.y, time:s.live, age:p.actionAge, slot:p.index,
      serial:p.actionSerial, dir:a.dir, id:p.id, rear });
    return;
  }
  if (!old || old.slot !== p.index || old.id !== p.id || old.serial !== p.actionSerial ||
      old.rear !== rear || (!rear && old.dir !== a.dir) || p.z > .001 || p.air ||
      s.live < old.time || s.live-old.time > .085 ||
      p.actionAge < old.age || (old.time === s.live && p.actionAge !== old.age)) return;
  const t = p.actionAge - 28/60, mx = p.x-old.x, my = p.y-old.y, dist = Math.hypot(mx,my);
  if (!(dist > 0 && dist < 1.3 && t > 0 && t <= .426 && speed/t > 9 && speed/t < 16 &&
      Math.abs(p.vy) > Math.abs(p.vx) && Math.abs(p.vy) < 1.12*Math.abs(p.vx) &&
      mx*p.vx+my*p.vy > .98*dist*speed)) return;
  // Rear travel is in screen space even when the drawing changes facing.
  const pt = cam.project(old.x,old.y,0);
  const dx = (a.x-pt.x)*(rear ? 1 : a.dir)/a.scale, dy = (a.y-pt.y)/a.scale;
  if (!(dx > 0 && Number.isFinite(dx+dy))) return;
  if (rear ? !(mx > 0 && my > 0 && dy < 0) : dy < 0) return;

  const b: Pose = { ...a,left:[...a.left],right:[...a.right] };
  for (const sign of [-1,1]) {
    const leg = sign === -1 ? b.left : b.right;
    const hx = 5.4*sign*a.twist, hy = a.hip+1;
    let x: number, y: number, lift: number, pole: number;
    if (rear) {
      // Follow the anatomical foot as the back view exchanges drawing slots.
      const lead = sign*a.dir === -1;
      const u = lead ? ease((t-.047)/.199) : ease((t-.221)/.202);
      const lane = lead ? -.489+.845*u : .489+.723*u;
      const anchor = cam.project(old.x+.807*u, old.y+lane, 0);
      x = (anchor.x-a.x)*a.dir/a.scale;
      lift = (lead ? 4.5 : 7)*Math.sin(Math.PI*u);
      const reach = Math.sqrt(Math.max(0,43.5**2-(x-hx)**2));
      y = Math.min((anchor.y-a.y)/a.scale, hy+lift+5+reach);
      pole = sign*(lead ? .54-.30*ease((t-.065)/.108)*(1-ease((t-.238)/.16)) : .54);
    } else {
      const lead = sign === -1;
      const u = lead ? ease((t-.04)/.257) : ease((t-.28)/.143);
      x = (lead ? -10.54 : 17.34) - dx + (lead ? 41 : 29)*u;
      y = -dy + (lead ? 12 : 19)*u;
      lift = (lead ? 9 : 6)*Math.sin(Math.PI*u);
      pole = .91;
    }
    const vx = x-hx, vy = y-lift-5-hy, length = Math.hypot(vx,vy);
    if (!(length > 1 && length <= 45)) return;
    const bend = Math.sqrt(Math.max(0,484-length*length/4))*pole;
    leg[0] = hx+vx*.5+bend*vy/length;
    leg[1] = hy+vy*.5-bend*vx/length;
    leg[2] = x;
    leg[3] = y-lift-5;
    leg[4] = 0;
    turnFeet.set(leg,{ x,floor:y,lift,width:7.5 });
  }
  if (!rear) turnShoes(b,1.17);
  old.time = s.live;
  old.age = p.actionAge;
  profilePlants.set(cam,old);
  return b;
}


