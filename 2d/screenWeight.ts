import { EWebAction as A, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { Pose } from '../cartoonRig';
import type { Leg } from './body';
import { actorScale } from './ball';
import { ease } from './easing';
import { offBallArms } from './offBallArms';
import { offBallRun } from './offBallRun';
import { holdResetFacing } from './resetAndCut';
import { skillForm } from './skillForm';

const lastRoot = new WeakMap<Pose, { x:number; y:number; t:number; mode:string; cut:boolean }>();
const limit = (x:number, max:number) => Math.max(-max, Math.min(max,x));

// Turn each segment around its own joint. Blending screen positions can
// close a forearm to a point when the pumping hand crosses the raised one.
function arc(x:number, y:number, u:number, v:number, w:number) {
  const angle = Math.atan2(y,x) + w*Math.atan2(x*v-y*u,x*u+y*v);
  const length = (1-w)*Math.hypot(x,y) + w*Math.hypot(u,v);
  return [length*Math.cos(angle),length*Math.sin(angle)];
}

// The release cue can restart halfway through a step. Keep the running
// clock under the screen keys and offer the hand nearer the passer.
export function screenWeight(cam: CourtCamera, p: PlayerState, s: MatchState,
  a: Pose, previous: Pose | undefined, cycle: number, travel: [number, number] | undefined,
  floor: WeakMap<Leg, number>) {
  const roll = p.actionId === A.ScreenRoll, pop = p.actionId === A.ScreenPop;
  // The decoy keeps cutting when the ball goes to the setter. Do not
  // borrow that run for the passer, the target or an incoming relay.
  const target = p.actionId === A.Cut && s.phase === PlayPhase.Pass && p.actionPartner === s.owner
    ? s.players[s.players[s.owner]?.actionPartner] : undefined;
  const decoy = target?.actionId === A.ScreenSet && target.team === p.team &&
    p.index !== target.index && p.index !== s.relayReceiver && p.index !== s.actor &&
    previous?.serial === p.actionSerial && a.poseAction === 'run' && a.special === 'Cut';
  // The roller can still be mid-step when a teammate takes off.
  // Let that grounded shoe finish loading without extending the signal.
  const finish = roll && s.phase === PlayPhase.Dunk && s.actor !== p.index &&
    previous?.clip === 'ScreenRoll' && previous.serial === p.actionSerial
    ? 1-ease((s.playElapsed ?? .15)/.15) : 0;
  if ((!roll && !pop && p.actionId!==A.Cut && p.actionId!==A.ScreenSet) || !a.illustrated ||
      p.team !== s.team || p.index === s.owner || (s.phase !== PlayPhase.Carry && !finish && !decoy) ||
      p.z || p.air || p.stun || p.down || p.hold || p.palm || p.reach ||
      s.ultimate || s.oop || s.stop || s.blocked || s.freeze || s.paused ||
      a.grip || a.ballHand || a.ballX !== undefined) return;
  const prior = previous && lastRoot.get(previous);
  const mode = cam.getCameraMode();
  const dt = prior && prior.mode === mode ? s.live-prior.t : 0;
  if ((decoy || finish) && (dt <= 0 || dt >= .085)) return;
  if (decoy && !prior?.cut) return;
  // Only project a cut that has actually passed beside a teammate's pick.
  const cut = decoy || p.actionId === A.Cut && holdResetFacing(a) &&
    ((prior?.cut && dt > 0 && dt < .085 && previous?.serial === p.actionSerial) ||
      s.players.some(q => q.team === p.team && q.actionId === A.ScreenSet &&
        Math.hypot(q.x-p.x,q.y-p.y) < 2));
  lastRoot.set(a,{ x:p.x, y:p.y, t:s.live, mode, cut });
  if ((!roll && !pop && !cut) || !travel || a.action !== 'run') return;
  const speed = Math.hypot(p.vx,p.vy);
  if (speed <= .55) return;
  const v = cam.lens.matrixWorld.elements;
  const lateral = a.dir * (v[0]*p.vx + v[2]*p.vy) / speed;
  if (decoy) {
    // resetAndCut hands back the pose when the pass starts. Keep the
    // existing gait clock instead of dropping into a stationary brace.
    const stiff = skillForm(p).stiff;
    const depth = Math.abs(v[0]*p.vy-v[2]*p.vx)/speed;
    const gait = offBallRun(cycle,speed,lateral,depth,p.sprinting,0,actorScale(p),0,stiff);
    const { hip, lean, twist, tilt, left, right } = gait;
    Object.assign(a, { hip, lean, twist, tilt, left, right, squish:0, special:undefined },
      offBallArms(cycle,speed,lateral,a.view,hip,lean,twist,0,stiff));
    travel = gait.travel;
  }
  // A cutter can drop into a wide two-foot check. Wait for a swing
  // heel, carrying the weight through its first frame back on the floor.
  const swing = -Math.min(a.left[3], a.right[3], previous?.left[3] ?? 0, previous?.right[3] ?? 0);
  const release = decoy ? 1-ease((s.playElapsed ?? 0)/.17) : 1;
  const stride = cut ? ease((swing-5.5)/.7)*release : finish || 1;
  if (!stride) return;
  const run = stride*ease((speed-.55)/2.75);

  // A roll turns the head to the ball before the chest stops driving.
  // Let the outside elbow swing while the inside hand is available.
  const clear = cut || finish ? 0 : run * (pop ? ease((p.actionPhase-.14)/.27) : ease((p.actionPhase-.44)/.12));
  if (clear) {
    const passer = s.players[s.owner];
    const toward = passer ? Math.tanh(a.dir * (v[0]*(passer.x-p.x) + v[2]*(passer.y-p.y))) : 0;
    const lean = lateral*(pop ? .14 : .25) + .055*Math.cos(cycle)*(1-Math.abs(lateral));
    a.lean += .88*clear*(lean-a.lean);
    a.tilt += .82*clear*(-.42*lean-a.tilt);
    const swing = offBallArms(cycle, speed, lateral, a.view, a.hip, a.lean, a.twist);
    const sin = Math.sin(a.lean), cos = Math.cos(a.lean);
    for (const side of [-1,1]) {
      const key = side < 0 ? 'front' : 'rear';
      const arm = a[key], pump = swing[key];
      const offer = .5+.5*toward*side;
      const sx = side*8.6*a.twist*cos+22*sin;
      const sy = a.hip+side*8.6*a.twist*sin-22*cos;
      const up = side*((pop ? .68 : .82)+.22*side*Math.cos(cycle+.1));
      const fore = side*(.22+.35*side*Math.cos(cycle-.25));
      const [ex,ey] = arc(pump[0]-sx,pump[1]-sy,15*Math.sin(up),15*Math.cos(up),offer);
      const [wx,wy] = arc(pump[2]-pump[0],pump[3]-pump[1],15*Math.sin(fore),-15*Math.cos(fore),offer);
      const upper = arc(arm[0]-sx,arm[1]-sy,ex,ey,clear);
      const lower = arc(arm[2]-arm[0],arm[3]-arm[1],wx,wy,clear);
      arm[0] = sx+upper[0];
      arm[1] = sy+upper[1];
      arm[2] = arm[0]+lower[0];
      arm[3] = arm[1]+lower[1];
      if (clear > .5) arm[4] = offer > .5 ? 'open' : 'fist';
      arm[5] = -Math.atan2(lower[0],lower[1]);
    }
  }

  // The authored upper body bypasses normal stride projection. Restore
  // the depth of each step and compensate for perspective across court.
  const root = cam.project(p.x,p.y);
  const ahead = cam.project(p.x+p.vx/speed,p.y+p.vy/speed);
  const k = run/(42*root.scale);
  const slope = k*(ahead.y-root.y);
  const drift = k*(ahead.x-root.x)*a.dir-run*lateral;
  const was = prior && dt>0 && dt<.085 && previous?.dir===a.dir ? cam.project(prior.x,prior.y) : undefined;
  let load = 0;
  for (let i=0;i<2;i++) {
    const leg = i ? a.right : a.left;
    let dx = travel[i]*drift;
    let dy = travel[i]*slope-6.8*Math.abs(slope);
    if (was && previous) {
      const last = i ? previous.right : previous.left;
      const hold = stride*(1-ease((-Math.min(leg[3],last[3])-5.5)/2.3));
      const x = last[2]+(was.x-root.x)*a.dir/a.scale;
      const y = (floor.get(last)??0)+(was.y-root.y)/a.scale;
      dx += hold*limit(x-leg[2]-dx,decoy ? 14 : 7);
      dy += hold*limit(y-dy,6);
    }
    // At the end of the plant, keep a little weight over the support
    // before the heel leaves. Do not pull the calf longer to reach it.
    const span = leg[2]+dx-(i ? 5.4 : -5.4)*a.twist;
    const limitY = a.hip+1+Math.sqrt(Math.max(0,43.4*43.4-span*span))-leg[3];
    const settle = 2.4*ease((dy-limitY+2)/4)*(1-ease((-leg[3]-5.5)/5));
    load = Math.max(load,settle);
    const shift = Math.max(-15, Math.min(dy, Math.max(0,limitY+settle)));
    leg[0] += .5*dx;
    leg[1] += .48*shift;
    leg[2] += dx;
    floor.set(leg,shift);
  }
  if (load) {
    a.hip += load;
    a.left[1] += .5*load;
    a.right[1] += .5*load;
    for (const arm of [a.front,a.rear]) {
      arm[1] += load;
      arm[3] += load;
    }
  }
}
