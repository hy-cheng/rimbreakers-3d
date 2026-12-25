import { EWebAction as Act, PlayPhase, type PlayerState, type MatchState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { JointPose } from './poseBlend';
import type { Arm } from './body';
import { clamp } from './ink';
import { ballPoint, bindGrip } from './ball';

type Pose = JointPose & {
  scale: number; x: number; y: number; squish: number; density: number;
};
type Pocket = { x: number; y: number; time: number; front: Arm; rear: Arm };
type Track = { pocket: Pocket; time: number; dir: number; cam: CourtCamera; shot?: number; sweep?: boolean };
type Balance = (arm: Arm, x: number, y: number, wx: number, wy: number, span: number) => void;
const turns = new WeakMap<object, Track>();
const guides = new WeakMap<object, { cam: CourtCamera; time: number; x: number; y: number; dir: number; arm: Arm }>();
// Key depth to this sample, never to a cached drawing that may survive release.
export const behindScreenJumper = new WeakSet<PlayerState>();
const mix = (x: number, y: number, t: number) => x + (y-x)*t;
const smooth = (n: number) => { const t = clamp(n); return t*t*(3-2*t); };

function offScreen(p: PlayerState, s: MatchState) {
  return s.players.some(q => q.team === p.team && q.index !== p.index &&
    q.actionId === Act.ScreenSet && Math.hypot(q.x-p.x,q.y-p.y) < 1.9);
}

// At sparse sample rates the last stride and guide-hand reach can land on
// the same drawing. Split only that reach while the other hand has the ball.
function guideHand<P extends Pose>(m: object, cam: CourtCamera, s: MatchState,
    p: PlayerState, a: P, balance: Balance): P | undefined {
  if (p.actionId === Act.Dribble) {
    guides.set(m, {cam, time: s.live, x: a.x, y: a.y, dir: a.dir, arm: [...a.front]});
    return;
  }
  const prev = guides.get(m);
  guides.delete(m);
  if (!prev || cam !== prev.cam || a.dir !== prev.dir || s.live <= prev.time || s.live-prev.time > .08 ||
      p.actionId !== Act.ShotGather || p.lay || p.shotCue !== 1 || p.hold > .068 || !offScreen(p,s)) return;
  const dx = (a.x-prev.x)*a.dir/a.scale, dy = (a.y-prev.y)/a.scale;
  if (Math.hypot(a.front[2]-prev.arm[2]+dx, a.front[3]-prev.arm[3]+dy) < 14) return;
  const b = ballPoint(cam,s);
  if (Math.hypot(b.x-a.x-a.dir*a.rear[2]*a.scale, b.y-a.y-a.rear[3]*a.scale) > 11.35*b.scale) return;
  const front: Arm = [...a.front];
  for (const i of [0,2] as const) {
    front[i] = mix(prev.arm[i]-dx, front[i], .56);
    const j = i === 0 ? 1 : 3;
    front[j] = mix(prev.arm[j]-dy, front[j], .56);
  }
  balance(front,-8.6*a.twist*Math.cos(a.lean)+22*Math.sin(a.lean),
    a.hip-8.6*a.twist*Math.sin(a.lean)-22*Math.cos(a.lean),front[2],front[3],18);
  return {...a, front, density: 0};
}

// When the last bounce is on the guide side, the free hand has to cross the
// body before meeting the ball. A normal two-hand gather would snap it there.
export function screenJumper<P extends Pose>(m: object, cam: CourtCamera, s: MatchState,
    p: PlayerState, a: P, balance: Balance): P | undefined {
  const old = turns.get(m);
  if (old) turns.delete(m);
  behindScreenJumper.delete(p);
  const eligible = s.owner === p.index && s.phase === PlayPhase.Carry &&
    !s.ultimate && !s.oop && !p.stun && !p.down && !p.crossAge;
  if (eligible && cam.getCameraMode() === 'sideline' && a.view === 'side')
    return guideHand(m,cam,s,p,a,balance);
  guides.delete(m);
  if (!eligible || cam.getCameraMode() !== '2k' || a.view !== 'back') return;
  const dribble = p.actionId === Act.Dribble;
  if (!dribble && (!old || p.actionId !== Act.ShotGather ||
      !p.hold || p.lay || p.shotCue !== 1 || p.actionSide !== -1)) return;
  const b = ballPoint(cam, s);
  const x = (b.x-a.x)*a.dir/(a.scale*(1+.6*a.squish)), y = (b.y-a.y)/(a.scale*(1-a.squish));
  if (dribble) {
    if (x > 22 && y < -30) turns.set(m, {cam, dir: a.dir, time: s.live,
      pocket: {x, y, time: s.live, front: [...a.front], rear: [...a.rear]}});
    return;
  }
  if (!old || old.cam !== cam || old.dir !== a.dir || s.live < old.time || s.live-old.time > .08) return;
  const h = old.pocket, t = s.live-h.time;
  if (old.shot === undefined) {
    if (p.hold >= .068 || x >= h.x-5 || !offScreen(p,s)) return;
    old.shot = p.actionSerial;
    old.sweep = h.front[2] < 0;
  }
  if (old.shot !== p.actionSerial) return;
  old.time = s.live;
  turns.set(m, old);
  behindScreenJumper.add(p);
  if (!old.sweep || t >= .19) return;

  const progress = mix(smooth(t/.18), clamp(t/.18), .4), release = smooth((t-.116)/.07);
  const bx = mix(mix(h.x, -15, progress), x, release), by = mix(mix(h.y, -49, progress), y, release);
  const pose = { ...a, density: 0 }, radius = 11*b.scale/a.scale;
  for (const side of [-1,1]) {
    const key = side < 0 ? 'front' : 'rear', start = h[key], target = a[key];
    const sx = 8.6*side*a.twist*Math.cos(a.lean)+22*Math.sin(a.lean);
    const sy = a.hip+8.6*side*a.twist*Math.sin(a.lean)-22*Math.cos(a.lean);
    const wx = bx+side*.82*radius, wy = by+.46*radius;
    const bend = Math.sqrt(Math.max(0, 16.6**2-((wx-sx)**2+(wy-sy)**2)/4));
    const pole = Math.atan2(1,side*.75), join = smooth(t/(side < 0 ? .085 : .095));
    const arm: Arm = [(sx+wx)/2+Math.cos(pole)*bend, (sy+wy)/2+Math.sin(pole)*bend, wx, wy,
      release > .5 ? target[4] : join > .5 ? 'open' : start[4], side*.42];
    for (const i of [0,1,2,3,5] as const) arm[i] = mix(mix(start[i], arm[i], join), target[i], release);
    if (side > 0) {
      const angle = mix(Math.atan2(start[3]-h.y,start[2]-h.x), Math.atan2(.46,.82), join);
      arm[2] = mix(bx+Math.cos(angle)*radius, target[2], release);
      arm[3] = mix(by+Math.sin(angle)*radius, target[3], release);
    }
    balance(arm,sx,sy,arm[2],arm[3],18);
    pose[key] = arm;
  }
  bindGrip(cam,p,pose,[bx,by]);
  return pose;
}
