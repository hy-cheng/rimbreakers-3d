import { ease as ramp } from './easing';
import { EWebAction as A, PlayPhase, type PlayerState, type MatchState } from '../../sim/types';
import type { CourtCamera } from '../court';
import { blendArm, type JointPose, type PoseBlend } from './poseBlend';
import type { Arm } from './body';

// Keep the reaching hand on its original screen side through an overrun,
// even when the rig mirrors as the shooter passes behind the defender.
const contacts = new WeakMap<JointPose, { hand: number; until: number; miss: boolean; tucked: boolean }>();
const turns = new WeakMap<JointPose, { from: JointPose; start: number }>();

export function refineDefense(a: JointPose, previous: JointPose | undefined, p: PlayerState,
  s: MatchState, cam: CourtCamera, age: number, blend?: PoseBlend, dt = .05) {
  const old = previous && contacts.get(previous);
  const miss = p.actionId === A.StealWhiff;
  const contest = a.poseAction === 'contest';
  const base = a.poseAction === 'guard' || a.poseAction === 'run' || a.poseAction === 'idle';
  const close = base && p.actionId === A.Closeout;
  if (p.down || (!miss && !contest && !base)) return;
  const active = miss || close || contest;
  if (!active && (!old || a.tick > old.until)) return;

  const r = cam.lens.matrixWorld.elements;
  const q = s.players[p.actionPartner] ?? s.players[s.owner];
  const dx = (q?.x ?? s.ballX) - p.x, dy = (q?.y ?? s.ballY) - p.y;
  const lateral = dx*r[0] + dy*r[2];
  const travel = p.vx*r[0] + p.vy*r[2];
  const hand = old && old.miss === miss && active ? old.hand :
    Math.abs(lateral) > .32 ? Math.sign(lateral) : Math.abs(travel) > .6 ? Math.sign(travel) : a.dir;
  const side = hand*a.dir;
  // If the live swipe already came back toward the body, do not
  // launch a second full reach through the ball handler on the miss.
  const tucked = miss && previous?.poseAction === 'swipe' &&
    (old?.miss ? old.tucked : Math.abs((previous.dir*hand > 0 ? previous.rear : previous.front)[2]) < 25);
  contacts.set(a, active ? {hand, until:a.tick+4, miss, tucked} : old!);

  if (active) {
    const speed = Math.hypot(p.vx,p.vy);
    const distance = Math.hypot(dx,dy);
    const approach = (p.vx*dx + p.vy*dy)/Math.max(.2,distance);
    const carry = ramp((speed - 1.1)/3.4);
    const over = ramp((1.2-approach)/3.6)*carry;
    const u = miss ? p.actionPhase : ramp((age+.05)/.17);
    // The underlying drawing remains a full swipe for the entire penalty.
    // Recover into a low guard here or blending out would repeat the poke.
    const recover = miss ? ramp((u-.08)/.76) : 0;
    // A catch can switch a pursuing defender to guard mid-stride.
    // Let the base pose finish turning before fully extending the reach.
    const settle = close && a.poseAction === 'guard' && blend?.from.poseAction === 'run'
      ? ramp(blend.weight) : 1;
    const load = miss ? 1 : close ? ramp((approach-.25)/2.3)*settle : u;
    // A closeout can begin across half court. Keep both arms pumping
    // until the final two strides, then lead with the ball-side palm.
    const show = close ? ramp((3.2 + 1.65 * carry - distance) / (1.45 + .85 * carry)) : 1;
    const forward = Math.tanh(travel*.55)*a.dir;
    const missLean = tucked ? .19-.27*recover : .31-.39*recover;
    const lean = miss ? side*missLean : close ? .17*forward : .04*side + .16*forward*over;
    const change = (lean-a.lean)*load;
    a.lean += change;
    a.tilt -= change*.62;
    if (miss) a.hip += 2.5*(1-recover);
    if (contest) {
      // A moving closeout has a staggered brake and a trailing heel.
      // Stay grounded unless the simulation actually grants lift.
      const step = u*carry;
      for (const sign of [-1,1]) {
        const leg = sign<0 ? a.left : a.right;
        leg[2] += step*(forward*3.4-sign*4);
        leg[0] += step*(forward*3-sign*2);
        if (sign*forward < 0) {
          leg[3] -= step*(2+3*over);
          leg[4] += step*.23*forward;
        }
      }
    }
    for (const sign of [-1,1]) {
      const arm = sign<0 ? a.front : a.rear;
      const lead = sign===side;
      // Angles measured away from the body. A tucked off hand balances
      // the high palm, it never becomes a second blocking arm.
      const upperMiss = tucked ? 1.87-.98*recover : .28+.61*recover;
      const lowerMiss = tucked ? -.22+.60*recover : -.04+.42*recover;
      const upper = !lead ? (close ? 1.08+.10*carry : .60+.18*carry-.08*recover)
        : miss ? upperMiss : close ? .27 : -.81-.34*u+.17*over;
      const lower = !lead ? (close ? .52-.28*carry : .12-.35*carry-.08*recover)
        : miss ? lowerMiss : close ? -.98 : -1.53-.12*u+.20*over;
      const span = sign*8.6*a.twist;
      const ex = 22*Math.sin(a.lean)+span*Math.cos(a.lean)+sign*16.5*Math.cos(upper);
      const ey = a.hip-22*Math.cos(a.lean)+span*Math.sin(a.lean)+16.5*Math.sin(upper);
      const w = (contest ? 1 : load)*show*(lead ? 1 : close ? .65-.27*carry : .76);
      // The raising hand travels around the elbow. Blending endpoints
      // directly makes it vanish into the sleeve halfway through a turn.
      if (close && w>0 && w<1) {
        const x = arm[2]-arm[0], y = arm[3]-arm[1];
        const dx = sign*Math.cos(lower), dy = Math.sin(lower);
        const angle = Math.atan2(y,x) + Math.atan2(x*dy-y*dx, x*dx+y*dy)*w;
        const radius = Math.hypot(x,y)*(1-w) + 16.5*w;
        arm[0] += (ex-arm[0])*w;
        arm[1] += (ey-arm[1])*w;
        arm[2] = arm[0] + radius*Math.cos(angle);
        arm[3] = arm[1] + radius*Math.sin(angle);
      } else {
        arm[0] += (ex-arm[0])*w;
        arm[1] += (ey-arm[1])*w;
        arm[2] += (ex+sign*16.5*Math.cos(lower)-arm[2])*w;
        arm[3] += (ey+16.5*Math.sin(lower)-arm[3])*w;
      }
      if (w>.5) arm[4]='open';
      arm[5] += (sign*(Math.PI/2+lower)-arm[5])*w;
    }
  }
  // As the last running step blends into a two-foot brake, the two
  // drawings can each have a different support foot. Retain the lower
  // shoe until the other sole is down, then allow the trailing heel up.
  if (contest && !p.air && !(p.z > .04)) {
    const foot = a.left[3] > a.right[3] ? a.left : a.right;
    foot[3] = -5;
    foot[4] = 0;
    // The old high-hand key straightens the hips while leaving the
    // knees at their crouched height. Set pelvis reach against both
    // ankles, then keep the authored bend inside both 22-unit circles.
    for (const sign of [-1,1]) {
      const leg = sign < 0 ? a.left : a.right;
      const dx = leg[2]-sign*5.4*a.twist;
      a.hip = Math.max(a.hip,leg[3]-1-Math.sqrt(Math.max(0,43.6**2-dx*dx)));
    }
    for (const sign of [-1,1]) {
      const leg = sign < 0 ? a.left : a.right;
      const x = sign*5.4*a.twist, y = a.hip+1;
      const dx = (leg[2]-x)*.5, dy = (leg[3]-y)*.5;
      const bx = leg[0]-x-dx, by = leg[1]-y-dy;
      const dot = Math.abs(dx*bx+dy*by);
      const bend = bx*bx+by*by;
      const room = 22**2-dx*dx-dy*dy;
      if (bend+2*dot <= room) continue;
      const w = room <= 0 ? 0 : room/(Math.sqrt(dot*dot+bend*room)+dot);
      leg[0] = x+dx+bx*w;
      leg[1] = y+dy+by*w;
    }
  }
  if (!previous) return;
  const flip = previous.dir*a.dir;
  // When the camera crosses the runner, the ordinary whole-body blend
  // drops out. Keep the arms on their screen sides and leave the feet live.
  if (close && !blend && a.poseAction === 'guard' && previous.view === a.view) {
    const turn = previous.poseAction === 'run' && flip < 0
      ? { from: previous, start: s.live } : turns.get(previous);
    if (turn && s.live >= turn.start && s.live-turn.start < .145) {
      const w = ramp((s.live-turn.start+1/60)/.145);
      const from = turn.from, sign = from.dir*a.dir;
      a.lean = from.lean*sign*(1-w) + a.lean*w;
      a.tilt = from.tilt*sign*(1-w) + a.tilt*w;
      for (const side of [-1,1]) {
        const arm = side*sign < 0 ? from.front : from.rear;
        const start: Arm = [arm[0]*sign,arm[1],arm[2]*sign,arm[3],arm[4],arm[5]*sign];
        blendArm(start,side < 0 ? a.front : a.rear,w);
      }
      turns.set(a,turn);
    }
  }
  // Spread the reach over the braking step without slowing sparse drawings.
  const braking = close && flip > 0 && a.view === 'back' && previous.view === 'back' &&
    s.phase === PlayPhase.Carry && !p.air && !p.reach && !p.palm && !p.stun && !s.ultimate;
  const cap = braking ? Math.min(16, Math.max(1, dt * 420)) : 16;
  for (const sign of [-1,1]) {
    const arm = sign<0 ? a.front : a.rear;
    const from = sign*flip<0 ? previous.front : previous.rear;
    const distance = Math.hypot(arm[2]-flip*from[2],arm[3]-from[3]);
    const weight = Math.min(1,cap/Math.max(1,distance));
    if (weight===1) continue;
    for (const i of [0,1,2,3] as const) {
      const start = from[i]*(i%2 ? 1 : flip);
      arm[i]=start+(arm[i]-start)*weight;
    }
    const delta = arm[5]-from[5]*flip;
    arm[5] = from[5]*flip + weight*Math.atan2(Math.sin(delta), Math.cos(delta));
  }
}


// The next authored tick remaps the arms on a turn. Do not mirror a held
// drawing alone or the high hand jumps across the head before the feet turn.
export function holdDefenseFacing(a: JointPose) {
  return contacts.has(a);
}
