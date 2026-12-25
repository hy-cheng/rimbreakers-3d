import { ease as ramp } from '../easing';
import type { Motion, Pose } from '../../cartoonRig';
import type { CourtCamera } from '../../court';
import { EWebAction, PlayPhase, type PlayerState, type MatchState } from '../../../sim/types';
import type { Leg } from '../body';

export const lowWrapFrames = new WeakSet<PlayerState>();
interface WrapStep { low:boolean; x: number; y: number; serial: number; retreat: boolean; firstScreen?: number; landing?: number }
const recovery = new WeakMap<Motion,{
  serial:number; time:number; dir:number; x:number; y:number;
  mode:ReturnType<CourtCamera["getCameraMode"]>; view:Pose["view"];
  knees?:number[][]; soles?:number[]; stance:number[]; track:number[]; start?:number;
  handStart?:number;
  profile?: {time:number; lean:number; hip:number; tilt:number};
}>();
const starts = new WeakMap<Motion, WrapStep>();
const retreatFrames = new WeakSet<PlayerState>();

// Open the sweep a little earlier. Slow its horizontal travel through
// the bounce, then return to authored timing before the second plant.
export function wrapPhase(p: PlayerState) {
  const t = p.actionPhase;
  return retreatFrames.has(p) ? t + (.5 - t) * .14 * (1 - ramp((t - .5) * 6)) : t;
}

// The authored cross moves the root with zero reported velocity. Measure travel
// along the facing axis so a sideways wrap keeps its original footwork.
export function wrapStep(m: Motion, a: Pose, p: PlayerState, s: MatchState, cam: CourtCamera, floor: WeakMap<Leg,number>,
  sole: (pose: Pose, leg: Leg) => {floor:number;x:number}) {
  // When the retreat ends, keep each shoe over the court until its own
  // recovery step. The second foot waits until the first is coming down.
  const mark = recovery.get(m);
  const turningBack = mark?.mode==='2k' && mark.view==='side' && a.view==='back';
  if (mark && s.phase === PlayPhase.Carry && s.owner === p.index && !s.ultimate && !p.air && !p.stun &&
      // The intercept label can persist into ordinary dribbling after a wrap.
      p.actionId === EWebAction.Dribble && (p.pose.startsWith('Fumble_') || p.pose === 'None' ||
        (mark.view === 'side' && p.pose === 'Pass_Intercept')) &&
      mark.mode === cam.getCameraMode() && (mark.view === a.view || turningBack) && a.dir === mark.dir &&
      ((p.actionSerial-mark.serial)&65535) === 1 &&
      s.live >= mark.time && s.live - mark.time < .40 && Math.hypot(p.vx,p.vy) < 2.5) {
    mark.start ??= s.live;
    const age=s.live-mark.start;
    // Broadcast can keep showing the crossover after the feet start to settle.
    // Begin the free-hand return on the first visible dribble.
    if (mark.mode==='sideline' && mark.view==='side' && a.action==='dribble') {
      mark.handStart ??= s.live;
      a.wrapAge=s.live-mark.handStart;
    }
    // Widen the profile before the rear view takes over, then open the back.
    if (mark.mode==='2k' && mark.view==='side' && !a.quarter && !a.boardTurn && age<.2) {
      // Carry the last profile stance through the change of drawing layer.
      if (!turningBack) mark.profile={time:s.live,lean:a.lean,hip:a.hip,tilt:a.tilt};
      else if (mark.profile) {
        const from=mark.profile;
        const hold=1-ramp((s.live-from.time)/.066);
        a.lean+=(from.lean-a.lean)*hold;
        a.hip+=(from.hip-a.hip)*hold;
        a.tilt+=(from.tilt-a.tilt)*hold;
      }
      const axis=cam.lens.matrixWorld.elements;
      const depth=axis[2]*p.faceX-axis[0]*p.faceY;
      const turn=turningBack ? 1-ramp((depth-.42)/.36) : -ramp((depth-.20)/.22);
      a.wrapTurn=turn*(1-ramp((age-.1)/.1));
      // If the first recovery draw was skipped, time the wrist from the last wrap.
      if (a.view==='side') a.wrapAge=age || (turn ? s.live-mark.time : 0);
    }
    const was=cam.project(mark.x,mark.y), root=cam.project(p.x,p.y);
    for (const [i,leg] of [a.left,a.right].entries()) {
      const sideOn = mark.view==='side';
      const leads = sideOn ? i===0 : i===1;
      const u=turningBack ? ramp(age/.14) : ramp((age-(leads ? 0 : .095))/.16);
      // Project the staggered rear stance in court metres through the orbit.
      // The trailing shoe settles before the other foot takes its reset step.
      if (turningBack && age<.33) {
        const step = i ? u : ramp((age-.12)/.16);
        const settle=1-ramp(Math.hypot(p.vx,p.vy)/.5);
        const hold=settle*(1-ramp((age-.23)/.10));
        const weight=step*hold;
        const along=i ? .18 : .06, across=(i ? .316 : -.316)*a.dir;
        const target=cam.project(p.x+p.faceX*along-p.faceY*across,p.y+p.faceY*along+p.faceX*across);
        const foot=sole(a,leg);
        const move=((target.x-root.x)*a.dir/a.scale-foot.x)*weight;
        leg[2]+=move;
        leg[0]+=move*.47;
        floor.set(leg,(floor.get(leg)??0)+((target.y-root.y)/a.scale-foot.floor)*weight);
        const lift=3*settle*Math.sin(Math.PI*step);
        const contact=foot.floor-5;
        leg[3]=Math.min(leg[3],contact-lift+(1-hold)*(leg[3]-contact));
      }
      if (u>=1) continue;
      const dx=(was.x-root.x)*a.dir/a.scale, dy=(was.y-root.y)/a.scale;
      const dest = sole(a,leg).floor-(turningBack ? (floor.get(leg)??0) : 0);
      const drift=(mark.track[i]+dy-dest)*(1-u);
      // Correct for the sole changing direction as the camera passes behind.
      const toe = turningBack && mark.soles ? mark.soles[i]-mark.stance[i]-(sole(a,leg).x-leg[2]) : 0;
      const reach=mark.stance[i]+toe+dx-leg[2];
      // Sparse playback can skip the leading foot's landing. Limit the reach.
      const offset=(mark.mode==='2k' && sideOn && !i ? Math.min(5,reach) : reach)*(1-u);
      leg[2]+=offset;
      if (mark.knees) {
        const knee=mark.knees[i];
        leg[0]+=(knee[0]+dx*.47-leg[0])*(1-u);
        leg[1]+=(knee[1]-leg[1])*(1-u);
      }
      else if (sideOn) {
        // Keep the knee over the toe even before the ankle clears the hip.
        const hip = (i ? 5.4 : -5.4)*a.twist;
        leg[0] = Math.max(leg[0]+offset*.47, hip+(leg[2]-hip)*.47+(i ? 7 : 5.5));
      }
      const lift=turningBack && !i ? 0 : 2.2*Math.sin(Math.PI*u);
      leg[3]=Math.min(leg[3],dest-5-lift);
      floor.set(leg,(floor.get(leg) ?? 0)+drift);
    }
  }
  retreatFrames.delete(p);
  lowWrapFrames.delete(p);
  if (s.phase !== PlayPhase.Carry || s.owner !== p.index || s.ultimate || p.air || p.stun ||
      (p.actionId !== EWebAction.Crossover_L && p.actionId !== EWebAction.Crossover_R) ||
      !p.pose.startsWith('OB_Behind_')) {
    starts.delete(m);
    return;
  }
  let start = starts.get(m);
  if (!start || start.serial !== p.actionSerial) {
    start = {low:s.ballZ < .42, x:p.x, y:p.y, serial:p.actionSerial, retreat:false};
    starts.set(m,start);
  }
  if (start.low) lowWrapFrames.add(p);
  const distance = (start.x-p.x)*p.faceX + (start.y-p.y)*p.faceY;
  if (distance > .012) start.retreat = true;
  if (!start.retreat) return;
  retreatFrames.add(p);
  const t = p.actionPhase;
  const root = cam.project(p.x,p.y);
  const ahead = cam.project(p.x+p.faceX,p.y+p.faceY);
  const dx = (ahead.x-root.x)*a.dir/a.scale, dy = (ahead.y-root.y)/a.scale;
  const width = Math.min(1,Math.abs(dx)/42);
  const exit = (p.actionSide || 1)*a.dir*(a.view === 'front' ? -1 : 1);
  // Hold the same support leg as the camera pans across a diagonal.
  start.firstScreen ??= (width > .55 ? -1 : exit) * a.dir;
  // Keep the first shoe over its landing point as the hips retreat.
  if (t >= .45) start.landing ??= distance;
  const rear = cam.getCameraMode()==='2k' && a.view==='back' && !p.pose.endsWith('_Repeat');
  const profile = a.view==='side' && !p.pose.endsWith('_Repeat');
  const plant = profile ? ramp((width-.65)/.25) : rear ? 1-ramp((width-.25)/.30) : 0;
  const enter = ramp((t-.04)/.29), fade = .64*ramp((t-.70)/.30);
  for (const side of [-1,1]) {
    // In profile the trailing shoe always steps away first.
    const first = side*a.dir === start.firstScreen;
    // Keep the support foot planted until the other shoe lands.
    const mix = enter * (1 - fade * (first ? 1-plant : 1));
    // The authored phase accelerates after the wrap. Let the second shoe
    // start earlier and settle at a steadier rate across that timing key.
    const step = first ? ramp((t-.04)/.45) : ramp((t-.43-.53*Math.max(0,t-2/3))/.42);
    const lift = Math.sin(Math.PI*step);
    const leg = side > 0 ? a.right : a.left;
    const travel = distance - step * (first ? Math.min(.74, (start.landing ?? distance) + .31) : distance) + (first ? .06 : -.06);
    const ankle = side*(13-4*width) + Math.max(-12, Math.min(12, travel*dx));
    const depth = Math.max(-11,Math.min(11,travel*dy));
    const y = -5 - 7*lift;
    const knee = .5*(side*5.4+ankle) + width*(7+3*lift);
    const goal = [knee,(a.hip+3+y+depth)*.5,ankle,y,-.22*lift];
    for (let k=0;k<5;k++) leg[k] += mix*(goal[k]-leg[k]);
    floor.set(leg,depth*mix);
  }

  if ((rear || profile) && p.actionPhase>.72)
    recovery.set(m,{mode:cam.getCameraMode(),view:a.view,serial:p.actionSerial,time:s.live,dir:a.dir,x:p.x,y:p.y,
      knees:profile && cam.getCameraMode()==='2k' ? [a.left.slice(0,2),a.right.slice(0,2)] : undefined,
      soles:profile && cam.getCameraMode()==='2k' ? [sole(a,a.left).x,sole(a,a.right).x] : undefined,
      stance:[a.left[2],a.right[2]],track:[floor.get(a.left)??0,floor.get(a.right)??0]});
}
