import { ease } from './easing';
import { EWebAction, PlayPhase, type PlayerState, type MatchState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { Pose } from '../cartoonRig';
import { turnFeet } from './posterTurn';

type Release = {
  x: number; y: number; at: number; age: number; mode: string;
  slot: number; id: string; serial: number; dir: number;
};
const departures = new WeakMap<CourtCamera, Release>();

// A stationary jumper can accelerate diagonally before the release clip ends.
// Keep the support on its court mark and step through the profile-to-rear turn.
export function jumpRunout(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose): Pose | undefined {
  const old = departures.get(cam);
  if (old && old.slot !== s.owner) departures.delete(cam);
  if (p.index !== s.owner) return;
  departures.delete(cam);
  if (p.actionId !== EWebAction.Jumper || p.down || p.stun || s.phase !== PlayPhase.Shot ||
      s.oop || s.ultimate || s.blocked || p.lay || p.crossAge || a.action !== 'release' ||
      !a.illustrated || s.paused || s.freeze || !(a.scale > 0)) return;
  const mode = cam.getCameraMode(), side = mode === 'sideline';
  if (!side && mode !== '2k') return;
  const speed = Math.hypot(p.vx,p.vy);
  if (speed < .1 && p.actionAge <= .5) {
    if (a.view === (side ? 'side' : 'back')) {
      departures.set(cam,{ x:p.x, y:p.y, at:s.live, age:p.actionAge,
        mode, slot:p.index, id:p.id, serial:p.actionSerial, dir:a.dir });
    }
    return;
  }
  if (!old || old.mode !== mode || old.slot !== p.index || old.id !== p.id ||
      old.serial !== p.actionSerial || old.dir !== a.dir || p.z > 0 || p.air ||
      s.live < old.at || s.live - old.at > .085 || p.actionAge < old.age ||
      (a.view !== 'back' && !(side && a.view === 'side'))) return;
  const t = p.actionAge - .483333;
  const mx = p.x-old.x, my = p.y-old.y, dist = Math.hypot(mx,my);
  if (!(dist > 0 && dist < 1.21 && t > 0 && t <= .425 && speed/t > 8 && speed/t < 17 &&
      Math.abs(p.vy) > .8*Math.abs(p.vx) && Math.abs(p.vy) < 1.1*Math.abs(p.vx) &&
      mx*p.vx + my*p.vy > .98*dist*speed)) return;
  const pt = cam.project(old.x,old.y,0);
  const dx = (a.x-pt.x)*a.dir/a.scale, dy = (a.y-pt.y)/a.scale;
  if (!Number.isFinite(dx+dy) || (side ? dx <= 0 || dy <= 0 : dy >= 0 || dx >= 0)) return;

  const b: Pose = { ...a, left:[...a.left], right:[...a.right] };
  const back = a.view === 'back';
  for (const sign of [-1,1]) {
    // The trailing leg changes drawing slots as the shooter turns away.
    const lead = !side || back ? sign === 1 : sign === -1;
    const leg = sign === 1 ? b.right : b.left;
    let x: number, y: number, lift: number;
    if (side) {
      const u = ease((t-.049)/.31), v = ease((dist-.50)/.55);
      x = lead ? -10.54*(1-u)+(16+Math.max(0,1.098-dist)*16)*u-dx*(1-u) : 17.34-dx+(dx-33.34)*v;
      y = lead ? -dy*(1-u) : -dy*(1-v);
      lift = lead ? 9*Math.sin(Math.PI*u) : 3*Math.sin(Math.PI*v);
    } else {
      const u = lead ? ease((dist-.045)/.57) : ease((dist-.28)/.78);
      x = sign*(20-6*u)-dx*(1-u);
      y = -dy*(1-u);
      lift = 6*Math.sin(Math.PI*u);
    }
    const hx = 5.4*sign*a.twist, hy = a.hip+1;
    const vx = x-hx, vy = y-lift-5-hy, length = Math.hypot(vx,vy);
    if (!(length >= 1 && length <= 45)) return;
    const pole = side ? (lead ? .91-.52*ease((dist-.53)/.28) : .91-.75*ease((dist-.53)/.47)) : .57*sign;
    const bend = Math.sqrt(Math.max(0,484-length*length/4))*pole;
    leg[0] = hx+vx*.5+bend*vy/length;
    leg[1] = hy+vy*.5-bend*vx/length;
    if (side) {
      const roll = lead ? 1 : -1;
      if (!back) leg[0] += roll*ease((dist-.55)/.21)*1.6;
      else leg[0] -= roll*(1-ease((dist-.76)/.19))*1.3;
    }
    const thigh = Math.hypot(leg[0]-hx, leg[1]-hy);
    if (thigh > 22.5) {
      leg[0] = hx+(leg[0]-hx)*22.5/thigh;
      leg[1] = hy+(leg[1]-hy)*22.5/thigh;
    }
    leg[2] = x;
    leg[3] = y-lift-5;
    leg[4] = 0;
    turnFeet.set(leg,{ x, floor:y, lift, width:back ? 6.2 : 7.5 });
  }
  old.at = s.live;
  old.age = p.actionAge;
  departures.set(cam,old);
  return b;
}
