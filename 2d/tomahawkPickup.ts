import { smoothStep as ramp } from './easing';
import { dunkArms, dunkFrame } from './dunks/playback';
import type { CourtCamera } from '../court';
import type { Pose } from '../cartoonRig';
import type { Arm, Point } from './body';
import { EWebAction, PlayPhase, type PlayerState, type MatchState } from '../../sim/types';

interface SetPoint {
  owner: number;
  id: PlayerState['id'];
  mode: ReturnType<CourtCamera['getCameraMode']>;
  serial: number;
  far: boolean;
  facing: number;
  shortEntry?: boolean;
  running: boolean;
  time: number;
  last: number;
  x: number;
  y: number;
  front: Arm;
  rear: Arm;
}
const pickups = new WeakMap<CourtCamera, SetPoint>();

// Save the drawn set point. A regular jumper or pass still uses it unchanged.
export function trackTom(cam: CourtCamera, p: PlayerState, s: MatchState, dir: number, a?: Pose) {
  if (p.index !== s.owner) {
    if (pickups.get(cam)?.owner === p.index) pickups.delete(cam);
    return;
  }
  if (s.phase === PlayPhase.Carry && !s.ultimate && !s.oop && !s.blocked &&
      p.actionId === EWebAction.ShotGather && a?.grip && !p.down && !p.stun) {
    pickups.set(cam, {
      running: !!a.liveGather && !p.shotCue && !!a.shotPocket,
      owner: p.index, id: p.id, facing: a.dir, far: a.view === 'back' && a.grip[0] < -5, mode: cam.getCameraMode(), serial: p.actionSerial, time: s.live, last: s.live,
      x: a.grip[0]*(1+a.squish*.6), y: a.grip[1]*(1-a.squish), front: [...a.front], rear: [...a.rear],
    });
  } else {
    const active = loadTom(cam,p,s,dir);
    if (active) active.pickup.last = s.live;
    else pickups.delete(cam);
  }
}

export function loadTom(cam: CourtCamera, p: PlayerState, s: MatchState, dir: number, ballX = 0) {
  const pickup = pickups.get(cam), age = s.playElapsed ?? 0;
  const carryThrough = p.actionId === EWebAction.Dunk_Tomahawk && pickup?.facing === dir &&
    (!pickup.far || pickup.running) && !s.dunkPoster && !s.ultimate && !s.oop && s.phase === PlayPhase.Dunk &&
    dunkFrame(s)?.name !== 'Power_Off_Axis';
  const regular = carryThrough || (p.actionId === EWebAction.Dunk_OneHand || p.actionId === EWebAction.Dunk_TwoHand) &&
    pickup?.facing === dir && cam.getCameraMode() === '2k';
  const duration = Math.min(.20,s.playTakeoff ?? .20);
  if (!pickup || pickup.id !== p.id || p.stun || p.down || p.index !== s.owner ||
      pickup.owner !== p.index || s.phase !== PlayPhase.Dunk || (!regular && p.actionId !== EWebAction.Dunk_Tomahawk) ||
      p.actionSerial !== ((pickup.serial+1) & 0xffff) || s.ultimate || s.oop || s.dunkCatch || s.dunkPoster ||
      s.blocked || age <= 0 ||
      age >= duration || s.live < pickup.last || s.live <= pickup.time ||
      Math.abs(s.live-pickup.time-age) > .058 || pickup.mode !== cam.getCameraMode()) return;
  // The simulation action covers several different illustrated takes.
  // Off Axis loads with both hands. Other takes retain the far-side transfer.
  const frame = dunkFrame(s);
  const paired = frame?.name === 'Power_Off_Axis';
  if (regular) {
    if (!frame) return;
    // Decide once at entry so the blend cannot switch off halfway through.
    pickup.shortEntry ??= Math.hypot(pickup.x-frame.x, pickup.y-frame.hip-frame.y) < 14;
    if (pickup.shortEntry && !pickup.running) return;
  } else if (!paired && !pickup.far) return;
  const t = age/duration;
  // The guide peels with the first reach. Once the carrier rolls to the
  // near hip, drawing the leather under the shirt hides the whole ball.
  // With the long lever, the wrist straddles the 17-unit layer test on
  // two consecutive drawings. Keep its sleeve over the leather until it
  // actually leaves the disc.
  const outside = pickup.running && frame?.name === 'Power_Long_Lever';
  const behind = (!pickup.running || t < .24) && (outside || ballX < 17);
  return { pickup, paired, behind, regularFrame: regular ? frame : undefined, x: pickup.x, y: pickup.y, u: t*t*(3-2*t) };
}


type GuideRoot = (a: Pose, x: number, y: number) => Point;

// The leading forearm points downcourt while the throwing arm winds up.
// Keep the elbow below the cheek in projection until the chest opens.
function peelGuide(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose, joint: GuideRoot) {
  if (s.owner !== p.index || s.phase !== PlayPhase.Dunk ||
      p.actionId !== EWebAction.Dunk_Tomahawk || s.ultimate || s.oop || s.dunkCatch || s.blocked ||
      s.dunkPoster || p.stun || p.down) return;
  const f = dunkFrame(s);
  if (f?.name !== 'Power_Long_Lever' || f.t < .039 || f.t >= .415) return;
  const back = a.view === 'back' && cam.getCameraMode() === '2k';
  const open = ramp(.039, back ? .068 : .125, f.t) * (1-ramp(.226, .415, f.t));
  const front = a.front, [sx,sy] = joint(a,-8.6,-22);
  // Let the elbow lead the hand away from the two-hand gather.
  const advance = 28.4, lift = 5.7*ramp(.075,.19,f.t);
  const sweep = ramp(.033,.124,f.t);
  const rise = ramp(.08,.185,f.t);
  const goal = back
    ? [sx+9+5*sweep,sy+8+4*Math.sin(sweep*Math.PI)-7*rise,
        sx-13+42*sweep,sy+8-12*rise]
    : [sx+advance*.46,sy+5.5-.37*lift,sx+advance,sy-lift];
  for (const i of [0,1,2,3] as const) front[i] += (goal[i]-front[i])*open;
  front[5] = Math.atan2(front[3]-front[1],front[2]-front[0])-Math.PI/2;
}

// Rotate the palm around the ball. Blending wrist positions directly would
// cut through its center and the native elbow pole flips at the shoulder.
export function swingTom(a: Pose, cam: CourtCamera, p: PlayerState, s: MatchState, dir: number, x: number, y: number, r: number,
  joint: (a: Pose, x: number, y: number) => Point,
  balance: (arm: Arm, sx: number, sy: number, wx: number, wy: number, limit: number) => void) {
  const active = loadTom(cam,p,s,dir);
  if (!active) {
    peelGuide(cam,p,s,a,joint);
    // The free wrist crosses its shoulder after the plant. Direct IK swaps
    // poles there. Swing the elbow below the wrist until the arm opens.
    if (s.phase !== PlayPhase.Dunk || p.index !== s.owner || s.ultimate || s.oop || s.blocked ||
        p.actionId !== EWebAction.Dunk_Tomahawk || p.stun || p.down) return;
    const frame = dunkFrame(s);
    if (frame?.name !== 'Power_Off_Axis' || frame.t <= .15 || frame.t >= .258) return;
    const flight = frame.t - .15;
    const [sx,sy] = joint(a,-8.6,-22);
    const arm = a.front, wx = arm[2], wy = arm[3];
    const t = Math.min(1,flight/.091);
    const angle = .64 + t*2.07;
    const w = Math.min(1,flight/.025,(.108-flight)/.026);
    arm[0] += w*((sx+wx)*.5 + Math.cos(angle)*15 - arm[0]);
    arm[1] += w*((sy+wy)*.5 + Math.sin(angle)*15 - arm[1]);
    balance(arm,sx,sy,wx,wy,17);
    arm[5] = Math.atan2(wy-arm[1],wx-arm[0])-Math.PI/2;
    return;
  }
  const { pickup, u } = active, bend = Math.sin(Math.PI*u);
  const mix = (from: number, to: number) => from+(to-from)*u;
  const frame = active.regularFrame;
  const goal = frame && { ...a };
  if (frame && goal) dunkArms(goal, frame, frame.x, frame.hip + frame.y, r, side => joint(a, side*8.6, -22));
  for (const key of ['front','rear'] as const) {
    const rear = key === 'rear', old = pickup[key], dest = a[key];
    if (frame && goal) {
      const arm: Arm = [...dest], end = goal[key];
      if (frame.weights[rear ? 1 : 0] > .95) {
        // Follow the short arc around the ball as the receiving palm turns.
        const ox = old[2]-pickup.x, oy = old[3]-pickup.y;
        const tx = end[2]-frame.x, ty = end[3]-frame.hip-frame.y;
        const angle = Math.atan2(oy,ox) + u*Math.atan2(ox*ty-oy*tx,ox*tx+oy*ty);
        const radius = mix(Math.min(1.05*r,Math.hypot(ox,oy)),Math.hypot(tx,ty));
        arm[2] = x + Math.cos(angle)*radius;
        arm[3] = y + Math.sin(angle)*radius;
      } else {
        arm[2] = mix(old[2],dest[2]);
        arm[3] = mix(old[3],dest[3]);
      }
      const both = frame.weights[0] > .95 && frame.weights[1] > .95;
      arm[0] = mix(old[0],end[0]) + (both ? (rear ? -3 : -8) : (rear ? 2 : 4))*bend;
      arm[1] = mix(old[1],end[1]) + (both ? (rear ? -2 : -4) : (rear ? -3 : 0))*bend;
      arm[5] = mix(old[5],end[5]);
      balance(arm,...joint(a,rear ? 8.6 : -8.6,-22),arm[2],arm[3],18);
      a[key] = arm;
      continue;
    }
    if (!active.paired) {
      const angle = mix(.10,-2.30), grip = .865*r;
      const wx = rear ? x+Math.cos(angle)*grip : mix(old[2],dest[2]);
      const wy = rear ? y+Math.sin(angle)*grip : mix(old[3],dest[3]);
      const arm: Arm = [
        rear ? mix(old[0],5.6)+16*bend : mix(old[0],dest[0])-3*bend,
        rear ? mix(old[1],a.hip-4.6)+2*bend : mix(old[1],dest[1])+11*bend,
        wx,wy,'open',mix(old[5],dest[5]),
      ];
      const [sx,sy] = joint(a,rear ? 8.6 : -8.6,-22);
      balance(arm,sx,sy,wx,wy,17);
      a[key] = arm;
      continue;
    }
    const start = Math.atan2(old[3]-pickup.y,old[2]-pickup.x);
    const angle = mix(start,Math.atan2(.42,rear ? .76 : -.76));
    const grip = mix(Math.hypot(old[2]-pickup.x,old[3]-pickup.y),r*.868);
    const wx = x+Math.cos(angle)*grip, wy = y+Math.sin(angle)*grip;
    const arm: Arm = [
      mix(old[0],rear ? 2 : 6) + (rear ? 8 : -12)*bend,
      mix(old[1],a.hip - (rear ? 6 : 12)) + (rear ? 6 : 8)*bend,
      wx,wy,'open',mix(old[5],dest[5]),
    ];
    const [sx,sy] = joint(a,rear ? 8.6 : -8.6,-22);
    balance(arm,sx,sy,wx,wy,17);
    a[key] = arm;
  }
  peelGuide(cam,p,s,a,joint);
}
