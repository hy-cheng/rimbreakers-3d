import { EWebAction, PlayPhase, type PlayerState, type MatchState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { Pose } from '../cartoonRig';
import type { Leg } from './body';
import type { EuroPlant } from './euroPlant';
import { turnFeet } from './posterTurn';

type Call = { owner: number; serial: number; dir: number; live: number; support?: EuroPlant };
type Sole = (pose: Pose, leg: Leg) => { x: number; lift: number; floor: number; width: number };
const activeCalls = new WeakMap<CourtCamera, Call>();
export const callToe = new WeakSet<Leg>();

// Tala accelerates through an off-ball call. Keep the signaling hand and
// opposite leg on the held drawing while the supporting foot bears weight.
export function anchorCall(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose | undefined,
    sole: Sole, footDirection: (pose: Pose, side: 1 | -1) => number): EuroPlant | undefined {
  if (p.id !== 'tala_dizon') return;
  const prev = activeCalls.get(cam);
  activeCalls.delete(cam);
  if (a) callToe.delete(a.right);
  if (cam.getCameraMode() !== 'sideline' || a?.action !== 'run' || !a.illustrated || !(a.scale > 0) ||
      s.phase !== PlayPhase.Carry || s.owner === p.index || s.team !== p.team || s.ultimate || s.paused ||
      s.freeze || p.air || p.z || p.down || p.stun || p.vx*a.dir < 1.7 || Math.abs(p.vy) > 1.5) return;
  const call = p.actionId === EWebAction.CallForBall && p.actionPartner === s.owner;
  const linked = prev && prev.owner === s.owner && prev.dir === a.dir && s.live >= prev.live && s.live-prev.live < .085;
  const exit = linked && p.actionId === EWebAction.Run && p.actionSerial === prev.serial + 1 && p.actionAge < .13;
  if (!call && !exit) return;
  const current: Call = linked && (exit || prev.serial === p.actionSerial) ? prev :
    { owner: s.owner, serial: p.actionSerial, dir: a.dir, live: s.live };
  current.live = s.live;
  activeCalls.set(cam, current);
  // An early held shoe can still point into the old stride during the turn.
  if (call && p.actionAge < .20 && footDirection(a,1) < -.14 && a.right[0] > a.right[2]+3) callToe.add(a.right);
  if (a.view !== 'side' || (call && p.actionAge < .10)) return;
  const sign = sole(a,a.right).lift < .85 ? 1 : -1;
  const leg = sign === 1 ? a.right : a.left;
  if (sole(a,leg).lift > .85 || footDirection(a,sign) < .8 || sole(a,sign === 1 ? a.left : a.right).lift < 1.5) return;
  let plant = current.support;
  if (!plant || plant.source !== a) {
    // Never split an already painted torso halfway through an exposure.
    if (a.density) return;
    plant = { cam, serial: p.actionSerial, dir: a.dir, side: sign, source: a, x: p.x, y: p.y,
      offset: (a.x-cam.project(p.x,p.y,0).x)/a.scale, phase: s.live, live: s.live, dirty: true };
    current.support = plant;
  }
  if (plant.serial !== p.actionSerial || plant.side !== sign || s.live-plant.phase > .068) return;
  const held = plant.pose;
  if (held && s.live === plant.live) return plant;
  const dx = (cam.project(plant.x,plant.y,0).x-a.x)/a.scale + plant.offset;
  const delta = Math.max(-10, Math.min(0, dx*a.dir/(1+.6*a.squish)));
  const support: Leg = [...leg];
  support[2] += delta;
  // Let the heel leave as the hips move beyond comfortable leg reach.
  const peel = Math.max(0, -support[2]-22);
  support[2] += peel*.40;
  support[3] -= peel*.60;
  support[4] += peel*.025;
  const hx = sign*4.95*a.twist, hy = a.hip+1;
  const radius = Math.min(22.15, Math.hypot(leg[0]-hx, leg[1]-hy));
  // Account for the profile shoe rotating about the toe during the first run step.
  const roll = !call && sign === 1 && leg[2] < 0 && support[2] < -8 ? Math.min(.48,(-support[2]-8)*.04) : 0;
  const pivot = 5.15*(1-Math.exp(-roll*17));
  const vx = support[2]-hx+pivot*.68, vy = support[3]-hy, len = Math.hypot(vx,vy);
  if (!(len > 1 && len < 45)) return;
  if (delta < 0 || roll) {
    const lower = Math.hypot(leg[2]-leg[0], leg[3]-leg[1]);
    const along = (radius**2-lower**2+len**2)/(2*len);
    const curve = Math.sqrt(Math.max(0,radius**2-along**2));
    support[0] = hx+(vx*along+vy*curve)/len;
    support[1] = hy+(vy*along-vx*curve)/len;
  }
  if (pivot) {
    const origin = sole(a,support);
    turnFeet.set(support, { ...origin, x: origin.x + pivot });
  }
  plant.live = s.live;
  plant.dirty = true;
  plant.pose = { ...a, [sign === 1 ? 'right' : 'left']: support,
    density: held?.density ?? 0, sprite: held?.sprite, uniform: held?.uniform };
  return plant;
}
