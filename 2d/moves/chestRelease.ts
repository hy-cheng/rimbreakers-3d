import { EWebAction, PlayPhase, WebActionFlags, type MatchState, type PlayerState } from '../../../sim/types';
import type { CourtCamera, ProjectedPoint } from '../../court';
import type { Pose } from '../../cartoonRig';
import type { Arm, Joint } from '../body';
import type { ReleaseGrip } from './longPass';

interface Pickup {
  owner: number;
  live: number;
  mode: ReturnType<CourtCamera['getCameraMode']>;
  flight?: { state: MatchState; grip: ReleaseGrip; b: ProjectedPoint; swap?: boolean };
}
const pickups = new WeakMap<CourtCamera, Pickup>();

export function resetChestRelease(cam: CourtCamera) {
  pickups.delete(cam);
}

// Read the final launch without writing either wrist back into the ball path.
export function observeChestRelease(cam: CourtCamera, s: MatchState, grip: ReleaseGrip | undefined, b: ProjectedPoint) {
  const pickup = pickups.get(cam);
  if (!pickup) return;
  if (!grip || grip.cam !== cam || grip.high || grip.live !== pickup.live ||
      grip.owner !== pickup.owner || pickup.mode !== cam.getCameraMode() ||
      s.live <= grip.live || s.live - grip.live > .22 || s.players[s.owner]?.pose !== 'OB_Pass_Baseball') {
    pickups.delete(cam);
    return;
  }
  const swap = pickup.flight?.grip === grip ? pickup.flight.swap : undefined;
  pickup.flight = { state: s, grip, b, swap };
}

// Solve the two links on the same elbow branch, keeping both lengths.
function support(joint: Joint, a: Pose, b: ProjectedPoint): Pose {
  if (a.view !== 'side' || a.ballHand !== 'both' || !a.grip || a.rear[4] !== 'open') return a;
  const x = (b.x-a.x)/(a.scale*a.dir*(1+.6*a.squish)), y = (b.y-a.y)/(a.scale*(1-a.squish));
  const [ex, ey, wx, wy] = a.rear;
  if (Math.hypot(x-a.grip[0], y-a.grip[1]) > .5 || Math.abs(wx-x-10) > 1 || Math.abs(wy-y) > 3) return a;
  const [hx, hy] = joint(a, 8.6, -22);
  const u = Math.hypot(ex-hx, ey-hy), v = Math.hypot(wx-ex, wy-ey);
  const dx = x+5-hx, dy = y-hy, d = Math.hypot(dx, dy);
  if (d <= Math.abs(u-v) || d >= u+v) return a;
  const along = (u*u-v*v+d*d)/(2*d);
  const across = Math.sign((wx-hx)*(ey-hy)-(wy-hy)*(ex-hx))*Math.sqrt(Math.max(0, u*u-along*along));
  if (!across) return a;
  const rear: Arm = [...a.rear];
  rear[0] = hx + (along*dx-across*dy)/d;
  rear[1] = hy + (along*dy+across*dx)/d;
  rear[2] = x + 5;
  rear[3] = y;
  return { ...a, rear };
}

// Work only on a draw copy after the cached pose and PreThrow socket are settled.
export function chestRelease(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose,
  joint: Joint, held?: ProjectedPoint): Pose {
  if (s.owner !== p.index || p.down || p.stun || s.ultimate || s.oop || s.blocked || s.rimHit ||
      s.message === 'PASS TIP') return a;
  const mode = cam.getCameraMode();
  if (s.phase === PlayPhase.Carry) {
    if (!held || p.pose !== 'Pass_Chest') return a;
    const supported = support(joint, a, held);
    if (supported !== a) pickups.set(cam, { owner: p.index, live: s.live, mode });
    return mode === 'sideline' ? supported : a;
  }
  const flight = pickups.get(cam)?.flight;
  if (!flight || flight.state !== s || s.phase !== PlayPhase.Pass || p.pose !== 'OB_Pass_Baseball' ||
      p.actionId !== EWebAction.PassChest || !(p.actionFlags & WebActionFlags.ReleasePassed)) return a;
  const { grip, b } = flight;
  if (grip.owner !== p.index || grip.serial !== p.actionSerial || grip.partner !== p.actionPartner ||
      s.players[grip.partner]?.team !== p.team) return a;
  const t = (s.playElapsed ?? 0)*60;
  if (!(t > 0 && t < 8.5)) return a;
  function turn(key: 'front' | 'rear', angle: number, source = a[key]): Arm {
    const arm: Arm = [...source], [x,y] = joint(a, key === 'front' ? -8.6 : 8.6, -22);
    const c = Math.cos(angle), d = Math.sin(angle);
    for (const i of [0,2] as const) {
      const j = i === 0 ? 1 : 3, u = arm[i]-x, v = arm[j]-y;
      arm[i] = x + c*u - d*v;
      arm[j] = y + d*u + c*v;
    }
    return arm;
  }
  const lift = Math.min(1, (4-t)/3);
  if (mode === '2k') {
    if (a.view !== 'side' || a.front[4] !== 'flick' || a.rear[4] !== 'open' || lift <= .001) return a;
    const low = a.front[2] < 13;
    return { ...a, front: turn('front', (low ? .12 : .28)*lift), rear: turn('rear', (low ? .83 : .46)*lift) };
  }
  if (mode !== 'sideline' || a.view !== 'front') return a;
  const side = Math.sign(grip.x)*a.dir;
  const load = side < 0 ? 'front' : 'rear', guide = side < 0 ? 'rear' : 'front';
  if (flight.swap === undefined) {
    const arm = a[load];
    const distance = Math.hypot(a.x + arm[2]*a.dir*a.scale*(1+.6*a.squish)-b.x,
      a.y + arm[3]*a.scale*(1-a.squish)-b.y);
    flight.swap = Math.abs(grip.x) >= 6 && distance < 1.2*11*b.scale &&
      arm[4] === 'open' && a[guide][4] === 'flick';
  }
  let result = a;
  if (flight.swap) {
    // Preserve the anatomical throwing hand as the profile turns to face us.
    const fade = Math.min(1, (8.5-t)/4);
    const flick = turn(load, -side*(.36-.13*Math.min(4,t-1))*fade);
    const open = turn(guide, -side*.38*fade);
    flick[4] = 'flick';
    flick[5] = a[guide][5];
    open[4] = 'open';
    open[5] = a[load][5];
    result = { ...a, [load]: flick, [guide]: open };
  }
  // Spread the elbow rise across the first three release intervals.
  if (t >= 3.999 || result[load][4] !== 'flick') return result;
  return { ...result, [load]: turn(load, side*(side < 0 ? .36 : .58)*lift, result[load]) };
}
