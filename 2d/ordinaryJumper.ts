import { smoothStep as ramp } from './easing';
import { EWebAction, PlayPhase, WebActionFlags, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera, ProjectedPoint } from '../court';
import type { Arm, Leg } from './body';
import type { JointPose } from './poseBlend';
import type { ActionPoseResult, WebActionPoseInput } from './moves/actionPoses';
import { elbow } from './dunks/mechanics.mjs';
import type { Spine } from './articulation';
import { shotBeat } from './jumpLoad';
import { inMotion } from './anticipation';
import { previousArm } from './armContinuity';
import { skillForm } from './skillForm';
import { bodyView, segment } from './playerProjection';
import { ballScale } from './ballSize';

type View = WebActionPoseInput['view'];
// The ball can be drawn before the body. Resolve both from the same
// camera history so a held three-quarter pose releases from its own hand.
const views = new WeakMap<CourtCamera, {
  player: PlayerState['id']; slot: number; mode: string; time: number; view: View;
}>();
export function jumperView(cam: CourtCamera, p: PlayerState, s: MatchState, depth: number): View | undefined {
  if (p.index !== s.owner || s.ultimate || p.lay || p.crossAge ||
      !((p.actionId === EWebAction.ShotGather && s.phase === PlayPhase.Carry) ||
        (p.actionId === EWebAction.Jumper && s.phase === PlayPhase.Shot))) return;
  const old = views.get(cam), mode = cam.getCameraMode();
  const prior = old && old.slot === p.index && old.player === p.id && old.mode === mode &&
    s.live >= old.time && s.live - old.time < .15 ? old.view : undefined;
  const view = depth < (prior === 'back' ? -.26 : -.42) ? 'back'
    : depth > (prior === 'front' ? .25 : .41) ? 'front' : 'side';
  views.set(cam, {player:p.id, slot:p.index, mode, time:s.live, view});
  return view;
}
// [profile reach, camera-facing reach, release height]. Both the pose
// and the first free-flight drawing must use the same point.
const release = [[33, 16, 90], [22, 9, 107], [17, 7, 111]] as const;
// The camera can mirror the jersey as a shooter turns through centre.
// Keep handedness in screen space, then project the reach toward the hoop.
function diagonalX(x: number, profile: number, across: number, dir: number) {
  const a = Math.min(1,Math.abs(across));
  return x*(1-.48*a*a) + dir*across*profile*.64;
}

// The post turn shares one clip across pickup and flight. Its action clock
// starts before release, while playElapsed resets when the ball leaves.
export function fadeLift(p: PlayerState, s: MatchState, cam?: CourtCamera) {
  const jump = shotBeat(p,s,cam);
  if (jump) return jump.height;
  return s.phase === PlayPhase.Carry && s.owner === p.index && !s.ultimate &&
    p.actionId === EWebAction.Fadeaway ? 1.28 * ramp(.025, .19, p.hold) : p.z;
}

type Pickup = JointPose & { dribbleSide?: -1 | 1; serial?: number; brakeLoad?: number; rollingPickup?: boolean; grip?: [number,number]; ballX?: number; ballY?: number; action?: string };
type Jumper = ActionPoseResult & {
  spine?: Spine; pushOff?: number; shotPocket?: [number,number];
  liveGather?: boolean; rollingPickup?: boolean; catchTurn?: boolean; view?: View;
};
interface LiveBounce {
  inlet?: boolean;
  control?: -1 | 1;
  slot: number; id: string; serial: number; time: number; mode: string; held: boolean; threat: boolean; view: View;
  x: number; y: number; height: number; radius: number; dir: number;
  hip: number; lean: number; twist: number; tilt: number;
  front: Arm; rear: Arm; guide?: Arm;
}
const bounces = new WeakMap<CourtCamera, LiveBounce>();

// A short walking command can end an incoming pass in a high dribble.
// Its painted hand can still be rolling as the shot gather starts.
interface PocketTurn {
  at:number; id:string; serial:number; slot:number; mode:string; dir:number;
  x:number; y:number; side:number; angle:number; other:[number,number];
}
const pocketTurns=new WeakMap<CourtCamera,PocketTurn>();
function recordTurn(cam:CourtCamera,p:PlayerState,at:number,serial:number,a:Pick<JointPose,'dir'|'front'|'rear'>,x:number,y:number) {
  const side=Math.sign(x),active=side>0 ? a.rear : a.front;
  const other=side>0 ? a.front : a.rear;
  const angle=Math.atan2(active[3]-y,(active[2]-x)*side);
  const turn:PocketTurn={at,id:p.id,serial,slot:p.index,mode:cam.getCameraMode(),dir:a.dir,
    x,y,side,angle,other:[other[2]-x,other[3]-y]};
  pocketTurns.set(cam,turn);
  return turn;
}

export function rememberReceiptTurn(cam:CourtCamera,p:PlayerState,s:MatchState,until:number,
    a:Pick<JointPose,'dir'|'front'|'rear'>,x:number,y:number) {
  recordTurn(cam,p,s.live+until,(p.actionSerial+1)&65535,a,x,y);
}

// A bounce, catch or triple-threat transfer can replace the base grip.
// Save the actual painted grip in the player's screen plane.
export function rememberJumperBounce(cam: CourtCamera, s: MatchState, point: ProjectedPoint,
    a: Pickup & { x:number; y:number; scale:number; squish:number }) {
  const p = s.players[s.owner];
  const id = p?.actionId;
  const jab = id === EWebAction.TT_Jab_L || id === EWebAction.TT_Jab_R;
  const threat = jab || id === EWebAction.TT_Go_L || id === EWebAction.TT_Go_R;
  const held = jab || (id === EWebAction.CatchBall && a.action === 'catch');
  if (!p || s.phase !== PlayPhase.Carry || s.ultimate || s.stop || s.blocked || s.oop ||
      (!held && !threat && id !== EWebAction.Dribble) || p.stun || p.down || p.hold || p.lay || p.air) return;
  const x = (point.x-a.x)/a.scale, y = (point.y-a.y)/a.scale;
  if (Math.abs(x)>46 || y>0 || y < (held ? -78 : -58)) return;
  const palm = (arm:Arm):Arm => [arm[0]*(1+.6*a.squish),arm[1]*(1-a.squish),
    arm[2]*(1+.6*a.squish),arm[3]*(1-a.squish),arm[4],arm[5]];
  const inlet = held && !threat && p.actionPartner < 0 && Math.hypot(p.vx,p.vy)<1.5 &&
    !!(p.actionFlags & WebActionFlags.TwoHanded) && !!(p.actionFlags & WebActionFlags.ContactActive);
  bounces.set(cam, {inlet, held, threat, control: id === EWebAction.Dribble ? a.dribbleSide : undefined, view:a.view, slot:p.index, id:p.id, serial:p.actionSerial, time:s.live, mode:cam.getCameraMode(),
    x, y, height:s.ballZ, radius:11*point.scale/a.scale, dir:a.dir, hip:a.hip, lean:a.lean, twist:a.twist, tilt:a.tilt,
    front:palm(a.front), rear:palm(a.rear)});
}

// A short running pickup precedes the rim take. The shot command shares a
// name with a jumper, but the high dribble never dips into a shooting pocket.
// Keep the control hand on its original edge until the guide closes.
function gatherRun(p: PlayerState, s: MatchState, cam: CourtCamera, view: View, dir: number,
    hip: number, twist: number): Pick<Jumper, 'front' | 'rear' | 'lean' | 'shotPocket' | 'grip' | 'ballHand' | 'liveGather'> | undefined {
  if (p.actionId !== EWebAction.ShotGather || p.shotCue ||
      p.stun || p.down || p.air || p.z || s.oop || s.dunkPoster || s.dunkCatch || s.blocked || s.stop ||
      Math.abs(p.actionSpan - .15) > .001 || p.vx*p.faceX + p.vy*p.faceY < 2.5) return;
  const next = inMotion(s,p.index)?.next;
  if (next != null && next !== EWebAction.Dunk_Tomahawk) return;
  const b = bounces.get(cam);
  if (!b || b.slot !== p.index || b.id !== p.id || b.mode !== cam.getCameraMode() ||
      b.view !== view || (b.dir !== dir && view !== 'back') || !b.control || b.held || b.threat ||
      ((p.actionSerial - b.serial) & 65535) !== 1 || s.live <= b.time ||
      Math.abs(s.live - b.time - p.actionAge - 1/60) > .038) return;
  // Below the waist the ball is still climbing toward the fingertips.
  // Let its measured rise start the fold before the two-hand cradle.
  const low = b.y > -40;
  if (low && (next !== EWebAction.Dunk_Tomahawk || b.height >= .8 || s.ballZ <= b.height)) return;
  // A straight rear approach can cross the screen axis. Match the
  // physical wrist when the drawing slots exchange at the pickup.
  const flip = b.dir*dir;
  const side = view === 'side', start = b.x*dir;
  const elapsed = p.actionAge + 1/60;
  const fold = ramp(.06, 1, elapsed/p.actionSpan);
  const rise = low ? fold + (1-fold)*.64*ramp(b.height,1.42,s.ballZ) : fold;
  const close = ramp(0, .135, elapsed), roll = ramp(0, .105, elapsed);
  const release = ramp(0, .15, p.actionAge);
  const lean = b.lean*flip + ((view === 'back' ? .21 : .28) - b.lean*flip)*release;
  const x = start + (Math.sign(start)*(side ? 19.5 : 17.5)-start)*(.45*close+.55*rise);
  const y = b.y + (-60-b.y)*rise;
  const lateral = (s.ballY-p.y)*p.faceX - (s.ballX-p.x)*p.faceY;
  const control = low && Math.abs(lateral) > .12
    ? Math.sign(lateral)*dir*(view === 'back' ? 1 : -1) : b.control*flip;

  // The driving hand rolls from the top of the bounce under the leather.
  // Its path shortens in depth while the other hand travels to the seam.
  const palm = (sign: -1 | 1): Arm => {
    const old = sign*flip < 0 ? b.front : b.rear;
    const active = sign === control;
    const angle = Math.atan2(old[3]-b.y,sign*(old[2]*flip-start));
    const cup = active ? angle + ((side ? .5 : 1.14)-angle)*roll : .32;
    const r = b.radius*(.86 - (active && !side ? .47*Math.sin(Math.PI*roll) : 0));
    const wx = old[2]*flip + (x+sign*Math.cos(cup)*r-old[2]*flip)*(active ? 1 : close);
    const wy = old[3] + (y+Math.sin(cup)*r-old[3])*(active ? 1 : close);
    const h = sign*8.6*twist;
    const root: [number, number] = [h*Math.cos(lean)+22*Math.sin(lean), hip+h*Math.sin(lean)-22*Math.cos(lean)];
    const chain = elbow(root,wx,wy,sign,Math.atan2(1,side ? -.56 : sign*(active ? 1.05 : .65)));
    const ex = old[0]*flip+(chain[0]-old[0]*flip)*close;
    const ey = old[1]+(chain[1]-old[1])*close;
    return [ex,ey,wx,wy,'open',Math.atan2(wy-ey,wx-ex)-Math.PI/2];
  };
  return { front:palm(-1), rear:palm(1), lean, grip:[x,y], shotPocket:[x,y], ballHand:'both', liveGather:true };
}

// A compact dip, one continuous lift through the set point and a delayed
// wrist break. Keep the guide hand outside the ball as it peels away.
export function ordinaryJumper(p: PlayerState, s: MatchState, view: View, previous?: Pickup, dir = 1,
  broadcast = false, lastSpeed = 0, across = 0, cam?: CourtCamera): Jumper | undefined {
  const fade = p.actionId === EWebAction.Fadeaway;
  const gather = (fade || p.actionId === EWebAction.ShotGather) && s.phase === PlayPhase.Carry;
  const shot = (fade || p.actionId === EWebAction.Jumper) && s.phase === PlayPhase.Shot;
  if ((!gather && !shot) || s.owner !== p.index || s.ultimate || p.lay || p.crossAge) return;
  const beat = shotBeat(p,s,cam);
  const t = beat?.phase ?? (gather ? (fade ? Math.min(1,p.hold/.18) : p.actionPhase) : 1);
  const age = beat?.handAge ?? (shot ? (fade ? s.playElapsed ?? 0 : p.actionAge) : 0);
  const side = view === 'side';
  const form = fade ? 1 : skillForm(p).shot;
  const push = form === 0, pure = form === 2;
  const profileLift = side && !fade && !push;
  const hand = side ? 1 : (p.actionSide || 1) * (view === 'front' ? -1 : 1) * (fade || push ? 1 : dir);
  const rise = beat?.drive ?? ramp(push ? .34 : .20,.87,t);
  const set = beat ? ramp(.08,pure ? .67 : .75,t) : ramp(.06,pure ? .58 : .70,t);
  const extend = beat ? ramp(push ? .4 : .48,1,t) : ramp(push ? .51 : .60,.98,t);
  const flick = ramp(0,pure ? .065 : .095,age);
  const dip = beat?.load ?? Math.sin(Math.PI*ramp(0,.45,t));
  const air = beat?.floating ?? ramp(0,.48,fade ? fadeLift(p,s) : p.z);
  const land = beat?.land ?? ramp(.30,.50,age)*(1-ramp(.51,.71,age))*(1-air);
  const relax = ramp(pure ? .54 : .42,.83,age)*(1-air);
  const peel = push ? ramp(.09,.34,age) : pure ? ramp(.02,.30,age) : ramp(.04,.43,age);
  let twist = (side ? .74 : .93) - .07*extend + .06*relax;
  // The simulation stops the ball handler at gather. Only carry momentum
  // across an observed dribble-to-shot boundary, never across a catch.
  let brakeLoad = 0;
  if (gather && !fade && previous && p.shotCue === 1 && !s.blocked && !s.oop &&
      !p.stun && !p.down && !p.air && !p.z && t < .55) {
    if (previous.action === 'gather' && previous.serial === p.actionSerial) {
      brakeLoad = previous.brakeLoad ?? 0;
    } else if (previous.action === 'dribble' && previous.serial !== undefined &&
        ((p.actionSerial - previous.serial) & 65535) === 1 && p.actionAge < .08 && lastSpeed > 2.4) {
      const rim = (p.team ? -1 : 1) * (s.courtLen / 2 - s.rimInset);
      const range = Math.hypot(p.x - rim, p.y);
      if (range > 3 && range <= s.threeRadius && Math.abs(p.y) <= 5.7 &&
          !s.players.some(q => q.team === p.team && q.actionId === EWebAction.ScreenSet &&
            Math.hypot(q.x - p.x, q.y - p.y) < 1.9)) {
        brakeLoad = ramp(2.4, 4.5, lastSpeed);
      }
    }
  }
  const stopLoad = brakeLoad * ramp(0, .18, t) * (1 - ramp(.20, .49, t));
  // Extra force comes from loading the legs during the grounded gather.
  // The ordinary shot pocket remains in its original world-space trajectory.
  const rim = (p.team ? -1 : 1) * (s.courtLen * .5 - s.rimInset);
  const depth = !fade && s.threeRadius > 0
    ? ramp(0, 1.5, Math.hypot(p.x - rim, p.y) - s.threeRadius) : 0;
  const load = depth * ramp(0, .19, t) * (1 - ramp(.21, .39, t));
  // Gather can end early. Follow the actual flight and footfall for the
  // sweep and the staggered return of the guide hand.
  const sweep = depth * air * ramp(.56, .86, t) * (1 - ramp(.23, .47, age));
  const absorb = depth * land;
  const guide = depth * ramp(.14, .36, age) * (1 - ramp(.42, .70, age));
  const socketHip = -39 + 4*dip - 8*rise + 12*land + 5*relax +
    (push ? 2*dip + 5*rise*(1-relax) : pure ? -rise*(1-relax) : 0);
  let hip = socketHip + 4 * stopLoad + (push ? 2.4 : 3.6) * load + 2.2 * absorb;
  const drift = fade ? air * rise : 0;
  let lean = (beat && !side ? hand*.39 : side ? 1 : hand)*(.19 + (side ? .13 : .045)*stopLoad - .14*rise + .05*dip + (side ? .11 : .035)*load + .13*land + .04*relax - .26*drift
    + (push ? .14*dip + .17*rise : pure ? -.07*rise : 0)*(1-relax));
  let tilt = -.12-.06*stopLoad-.07*rise+.12*relax-(side ? .065 : .02)*load;
  // Fold at the waist, then lift the sternum over the driving leg.
  // Counter-rotate the neck so the eyes stay on the rim throughout.
  const fold = dip + .71*land + .35*stopLoad;
  const reach = extend*(1-relax);
  const spine: Spine | undefined = beat && {
    ribs: side ? -.95*fold + .44*rise : -.66*hand*fold,
    chest: side ? 2.53*fold + .89*reach : hand*(1.23*fold + .69*reach),
    roll: side ? -.139*fold - .046*reach : -.057*hand*fold,
    height: 1 - (side ? .035 : .115)*fold,
    slope: -hand*((side ? .036 : .127)*reach - .048*fold),
  };
  let x = hand * ((side ? 23 - 5*set - 3*extend : 16 - 3*set - 4*extend) - 6*drift);
  // A novice pushes from the chest with both hands. A practiced shooter
  // stacks the wrist over the elbow early and lifts straight up.
  const [profile, frontal] = release[form];
  if (!fade) x += hand*((side ? profile-15 : frontal-9)*extend +
    (push ? 6 : profileLift ? (pure ? 1 : 4) : pure ? -3 : 0)*set*(1-extend));
  if (!side && !fade && !push) x = diagonalX(x,profile,across,dir);
  // The post-up can finish on the opposite side of the body. Keep the
  // screen-space pickup, then sweep across the chest into the shooting hand.
  const pickup = fade && gather && previous ? previous.grip?.[0] ?? previous.ballX : undefined;
  if (pickup !== undefined && previous && t < .78) {
    const old = pickup * previous.dir * dir;
    x = old + (x-old) * ramp(0,.78,t);
  }
  let y = socketHip - 8 - 30*set - 22*extend;
  if (push) y += 12*set;
  if (pure) y -= 3*set;
  // A moving pickup can arrive on the guide-hand side, well outside the
  // shot pocket. Bring that bounce across before opening the shooting elbow.
  const pocketX=x,pocketY=y;
  const receive = !fade && gather && t < .55 && previous &&
    (previous.action === 'dribble' || previous.action === 'gather');
  // Roll the shooting palm around the outside of a high dribble as the
  // guide hand closes. A skipped pickup keeps the original shot timing.
  const last = gather && !fade && beat && cam && !s.blocked && !s.stop && bounces.get(cam);
  const bounce = last && last.id === p.id && last.slot === p.index && last.mode === cam?.getCameraMode() &&
    ((p.actionSerial - last.serial) & 65535) === 1 && s.live > last.time && s.live - last.time < .19 &&
    Math.abs(s.live - last.time - p.actionAge) < .072 && (!last.held || p.shotCue === 1) ? last : undefined;
  const join = bounce ? Math.min(1, Math.max((s.live - bounce.time)/.16, (t + .067)/.665)) : 1;
  let roll: number | undefined;
  let catchTurn = false, quarterTurn = false, profileTurn = false;
  if (bounce && join < 1) {
    // A wide bounce can put the shoulder over the outside knee. Unfold
    // across the dip before the toe push. Keep a rushed lift on its clock.
    const room = ramp(.57, 1.01, Math.min(s.time, s.clock) + p.hold);
    // A jab brings both hands with it. Its legs and torso already turn in the threat exit.
    const carry = bounce.threat ? 0 : room * (1-ramp(0, .76, join)) * (1-ramp(.13, .27, t));
    const flip = bounce.dir * dir;
    lean += (bounce.lean*flip - lean)*carry;
    tilt += (bounce.tilt*flip - tilt)*carry;
    twist += (bounce.twist - twist)*carry;
    hip += (bounce.hip - hip)*carry;
    // The ball lifts off the floor immediately, but the transfer can
    // take the whole dip. Bring rush shots through on the existing clock.
    const width = bounce.threat ? .32*join+.68*ramp(0,1,join) : .62*join+.38*ramp(0,1,join);
    // Turn the shot pocket through the same silhouette before a crossing
    // of the profile threshold. Preserve the original set and release.
    if (bounce.inlet && !side && !p.pose && !push && p.actionSpan >= .36) {
      const sideX = 23 - 5*set - 3*extend + (profile-15)*extend +
        (pure ? 1 : 4)*set*(1-extend);
      const bearing = across * dir;
      const reach = ramp(.64, .966, Math.abs(bearing)) * (1-ramp(.75,1,join));
      x += (sideX*bearing-x)*reach;
    }
    x += (bounce.x*dir-x)*(1-width);
    // Turn the shoulder before moving the ball through the jersey's
    // silhouette. The wrists travel on this same arc in both cameras.
    if (bounce.held && !bounce.threat && bounce.view !== view) {
      const chest = bounce.x*bounce.dir;
      if (bounce.view === 'back' && view === 'side') {
        catchTurn = join < .79;
        // A wide reception has already cleared the ribs. The head has
        // looked back for the pass and can turn directly toward the rim.
        quarterTurn = Math.abs(chest) < 13 && join < .28;
      } else if (bounce.view === 'side' && view === 'back' && chest > -4 && chest < 13) {
        const outside = bounce.dir*dir;
        const open = ramp(.065,.50,join)*(1-ramp(.49,1,join));
        x += outside*Math.max(0,13 - x*outside)*open;
        profileTurn = join < .46;
        quarterTurn = !profileTurn && join < .84;
      }
    }
    y += (bounce.y-y)*(bounce.held ? 1-width : (1-join)**2);
    if (bounce.control && !bounce.held && !bounce.threat) {
      // The previous ball may be returning from the floor, still below
      // both palms. Meet it above the trough on the two-hand pickup.
      const palm = bounce.control > 0 ? bounce.rear : bounce.front;
      const rising = ramp(1.45,3.3,(bounce.y-palm[3])/bounce.radius);
      y -= 4.5*rising*(1-ramp(.12,.44,join));
    }
  } else if (receive) {
    const prevX = previous.grip?.[0] ?? previous.ballX;
    const prevY = previous.grip?.[1] ?? previous.ballY;
    if (prevX !== undefined && prevY !== undefined) {
      const old = prevX * previous.dir * dir;
      const wrist = hand > 0 ? previous.rear : previous.front;
      // Only a bounce can start the wrist roll. A held pocket can hit
      // the same radius on alternate frames as the hand turns under it.
      if ((previous.action === 'dribble' || previous.rollingPickup) &&
          view === 'back' && previous.view === view && previous.dir === dir && t < .18 && p.actionSpan >= .45 &&
          (previous.action === 'dribble' ? p.actionAge < .01 && old*hand > 22 && wrist[3] < prevY-4 : old*hand > 12 && (wrist[2]-old)*hand > -3) && x*hand > 0 && prevY < -35 && prevY > -50 && (wrist[3] - prevY < 7.7 || (wrist[2]-old)*hand > 0) &&
          Math.abs(Math.hypot(wrist[2]-old,wrist[3]-prevY)-9) < 1.5) {
        const angle = Math.atan2(wrist[3]-prevY,(wrist[2]-old)*hand);
        roll = Math.min(1.93,Math.max(angle, -1.23 + p.actionAge*40));
        x=old+Math.max(-4.5,Math.min(4.5,x-old));
        y=prevY+Math.max(-2,Math.min(2,y-prevY));
      } else x = old + Math.max(-11, Math.min(11, x-old));
      if (roll === undefined) y = Math.min(-35,prevY + Math.max(-14, Math.min(14, y-prevY)));
    }
  }
  // A high dribble after the long receiver turn keeps the shooting
  // palm under the ball as the chest comes through. Ease off before
  // the authored set point and release.
  const rearReceipt=gather && !fade && !push && view==='back' && !bounce &&
    !s.stop && !s.blocked && !s.oop && !p.stun && !p.down &&
    p.pose==='Pass_Intercept' && p.actionSpan>=.45 && t<.82;
  const cradle=rearReceipt ? ramp(.04,.16,t)*(1-ramp(.51,.82,t)) : 0;
  let entry:PocketTurn|undefined, carry=0;
  if (rearReceipt && receive && cam && p.shotCue===1 && p.actionAge<4/60-1e-4 &&
      previous.dir===dir && previous.view===view) {
    const last=pocketTurns.get(cam);
    const oldX=previous.grip?.[0]??previous.ballX, oldY=previous.grip?.[1]??previous.ballY;
    if (last && last.mode===cam.getCameraMode() && last.id===p.id && last.slot===p.index && last.dir===dir &&
        last.serial===p.actionSerial && Math.abs(s.live-last.at-p.actionAge)<.012) entry=last;
    else if (previous.action==='dribble' && oldX!=null && oldY!=null && p.actionAge<.01 &&
        Math.abs(oldX)>22 && oldY>-50 && oldY<-35) {
      // A manual gather has no forecast. Start on the observed high dribble.
      const palm=oldX>0 ? previous.rear : previous.front;
      if (palm[3]<oldY-2 && Math.hypot(palm[2]-oldX,palm[3]-oldY)<12)
        entry=recordTurn(cam,p,s.live,p.actionSerial,previous,oldX,oldY);
    }
    if (entry) {
      const u=(p.actionAge*60+1)/5;
      carry=.76*u+.24*ramp(0,1,u);
      x=entry.x+(pocketX-entry.x)*carry;
      y=entry.y+(pocketY-entry.y)*carry;
      if (entry.side===hand) roll=-1.23+40*p.actionAge;
    }
  }
  const basis = bounce?.control && cam && !bounce.held && !bounce.threat && join < 1 && bounce.radius > 0
    ? bodyView(cam,p,dir,11*ballScale/bounce.radius,22-hip) : undefined;
  function arm(sign: number): Arm {
    const shooter = sign === hand;
    const axis = sign*8.6*twist;
    const cx = axis + (spine?.chest ?? 0);
    const cy = (-22 + axis*(spine?.slope ?? 0))*(spine?.height ?? 1);
    const sx = cx*Math.cos(lean) - cy*Math.sin(lean);
    const sy = hip + cx*Math.sin(lean) + cy*Math.cos(lean);
    const drop = !shooter ? peel : push ? ramp(.065,.32,age) : relax;
    const wx = x + hand*(shooter ? -3 + (push ? 2 : 6)*flick : -9 - (push || pure ? 0 : 7)*extend);
    const wy = y + (shooter ? 8 - 4*flick : 1 + (push ? 4 : pure ? 8 : 14)*extend);
    let wristX = wx + (sign*21-wx)*drop;
    let wristY = wy + (socketHip-10-wy)*drop;
    if (!side && !fade && !push) {
      // The guide stays high after separation. Let the elbow lead it
      // back down alongside the ribs while the shooting wrist hangs.
      const settle = shooter ? relax : ramp(pure ? .23 : .19, pure ? .62 : .56, age);
      const high = ramp(.55,.96,t);
      const palmX = x + hand*(shooter ? 1 - 2*flick + 5*(1-ramp(.44,.75,t)) : -10 - high - 4*flick);
      const palmY = y + (shooter ? 9 - 5*flick : 3 + 7*high + 3*flick);
      wristX = palmX*(1-settle) + sign*(14*settle + 1.5*Math.sin(Math.PI*settle));
      wristY = palmY*(1-settle) + (hip - 12)*settle;
    } else if (!side && !fade) {
      // Seen downcourt the guide hand cups the side, then sweeps out
      // past the temple before coming down alongside the body.
      const rim = shooter ? x + hand * (1 + 2*flick) : x - hand * 10;
      const lift = shooter ? y + 9 - 4*flick : y + 3 + (push ? 0 : 4)*extend;
      const out = Math.sin(Math.PI*drop);
      wristX = rim*(1-drop) + sign*((push ? 27 : 19)*drop + (shooter ? 4 : 8)*out);
      wristY = lift*(1-drop) + (hip - 5 - (push ? -4 : 23)*(1-relax))*drop;
    } else if (profileLift && !shooter) {
      // The far wrist slides off the side of the ball and falls in front
      // of the chest, so the forearm never folds behind the head.
      const reach = pure ? 24 : 28;
      wristX = (x - 8)*(1-drop) + (reach - (reach + 21)*relax)*drop;
      wristY = (y + 3 + 8*extend)*(1-drop) + (hip - 10 - (pure ? 17 : 12)*(1-relax))*drop;
    } else if (pure && !shooter) {
      // Keep the guide hand in front as it lowers past the face.
      wristX += hand * 4 * drop * (1-relax);
      wristY -= 17 * drop * (1-relax);
    }
    if (!shooter && guide) {
      wristX += (profileLift ? -4 : sign * 3) * guide;
      wristY -= 6 * guide;
    }
    if (receive && x*hand < 0 && !bounce) {
      const sweep = ramp(0,16,-x*hand);
      wristX += hand*(shooter ? 12 : 4)*sweep;
      wristY -= (shooter ? 8 : 6)*sweep;
    }
    if (pickup !== undefined && previous && t < .7) {
      const left = sign*previous.dir*dir < 0;
      const old = left ? previous.front : previous.rear;
      const other = left ? previous.rear : previous.front;
      const follow = ramp(.04,.70,t);
      const oldX = old[2] * previous.dir * dir;
      // Keep the protecting arm out until the ball approaches that palm.
      const oldY = previous.grip?.[1] ?? previous.ballY ?? y;
      const distance = (arm: Arm) => Math.hypot(arm[2]-pickup,arm[3]-oldY);
      if (distance(old) > distance(other) && distance(old) > 12) {
        wristX = oldX + (wristX-oldX)*follow;
        wristY = old[3] + (wristY-old[3])*follow;
      }
    }
    // Follow the palm that actually touched the ball. It may be the
    // guide hand, and the drawing can mirror on the first pickup frame.
    function rollAroundBall(dx: number, dy: number, u: number) {
      const angle = Math.atan2(dy,dx);
      const aim = Math.atan2(wristY-y,wristX-x);
      const turn = Math.atan2(Math.sin(aim-angle), Math.cos(aim-angle));
      const r = Math.hypot(dx,dy)*(1-u) + Math.hypot(wristX-x,wristY-y)*u;
      wristX = x + r*Math.cos(angle+turn*u);
      wristY = y + r*Math.sin(angle+turn*u);
    }
    const flip = bounce ? bounce.dir * dir : 1;
    // A rear/profile exchange trades the sleeve names, not the palm
    // around the live dribble. Mirror coordinates only for drawing dir.
    const exchanged = bounce && !bounce.held && !bounce.threat && bounce.control != null &&
      (bounce.view === 'back') !== (view === 'back');
    const source = exchanged ? -sign : sign;
    function paintedPalm(cam: CourtCamera, dirBefore: number): Arm | undefined {
      const q = previousArm(cam,p,s,source*dir);
      if (q) return [q[0]*dirBefore, q[1], q[2]*dirBefore, q[3], q[4],
        dirBefore < 0 ? Math.PI-q[5] : q[5]];
    }
    const previousSide = source * flip > 0 ? 'rear' : 'front';
    if (bounce?.held && previous?.serial === bounce.serial && cam) {
      // A jab can tuck the palm behind the ball. A fast catch can also
      // bring the second hand in late. Close the last half-radius of
      // that gap during the dip without drawing the hand through the ball.
      const wrist = paintedPalm(cam, bounce.dir);
      if (wrist) {
        const cx = bounce.x*bounce.dir;
        const dx = wrist[2]-cx, dy = wrist[3]-bounce.y;
        const r = Math.hypot(dx,dy);
        // During a hard lean the player reaches across the near edge.
        // Keep the foreshortened wrist there until the shoulders recover.
        const reach = r < .66*bounce.radius && Math.abs(bounce.lean) > .36;
        if (bounce.threat || reach) bounce[previousSide] = wrist;
        else if (r > 1.5*bounce.radius) {
          const close = 1.5*bounce.radius/r;
          wrist[2] = cx + dx*close;
          wrist[3] = bounce.y + dy*close;
          bounce[previousSide] = wrist;
        }
      }
    }
    let old = bounce?.[previousSide];
    if (bounce?.held && old && join < 1) {
      // Catches and jabs have both hands on the ball already. Keep each palm
      // on its side of the ball until it can pivot under the shot.
      const dx = old[2]*flip-bounce.x*dir, dy = old[3]-bounce.y;
      rollAroundBall(dx,dy,ramp(.025,.88,join));
    } else if (bounce && old && join < 1) {
      const other = source * flip > 0 ? bounce.front : bounce.rear;
      const range = (a: Arm) => Math.hypot(a[2]*bounce.dir - bounce.x, a[3] - bounce.y);
      const gap = range(old), opposite = range(other);
      // At the bottom of a bounce the parked hand may project nearer
      // the ball than the controlling wrist. Keep the recorded lane.
      const active = bounce.control != null ? source*flip === bounce.control :
        gap < opposite || (gap === opposite && shooter);
      // The free wrist can be shortened in projection. Capture its painted
      // pose once on pickup, then close that palm around the rising ball.
      if (!active && cam && gap > 15) {
        if (!bounce.guide && previous?.serial === bounce.serial) {
          bounce.guide = paintedPalm(cam, bounce.dir);
        }
        old = bounce.guide ?? old;
      }
      const radius = bounce.radius * .94;
      const angle = Math.atan2(old[3] - bounce.y, (old[2]*flip - bounce.x*dir)*sign);
      const start = Math.min(-.2, Math.max(-2.25, angle));
      const turn = ramp(.03, .78, join);
      const arc = active ? start + ((shooter ? 1.03 : .36) - start)*turn : shooter ? .88 : .27;
      const meet = bounce.control ? ramp(1.15,2.20,gap/bounce.radius) : 0;
      const seal = active ? ramp(0, 2, gap - radius)*(1-ramp(0, .46, join))*(1-.72*meet) : 1-ramp(-.08, .80, join);
      const catchX = x + sign*radius*Math.cos(arc), catchY = y + radius*Math.sin(arc);
      const exit = ramp(.72, 1, join);
      wristX += (catchX + (old[2]*flip - catchX)*seal - wristX)*(1-exit);
      wristY += (catchY + (old[3] - catchY)*seal - wristY)*(1-exit);
    } else if (receive && cam && previous?.action === 'gather' && !bounce && roll === undefined &&
        p.actionSpan >= .45 && p.actionAge < .105 && p.shotCue === 1 && t < .23) {
      // Turn the existing grip under the ball when lifting from a held pocket.
      const q = previousArm(cam,p,s,sign*dir);
      if (q) {
        const dx = q[2]*dir-x, dy = q[3]-y;
        const r = Math.hypot(dx,dy);
        if (r > .5 && r <= 13) rollAroundBall(dx,dy,.34 + .66*ramp(0,.105,p.actionAge));
      }
    } else if (roll !== undefined && previous) {
      if (shooter) {
        wristX=x+hand*8.55*Math.cos(roll);
        wristY=y+8.55*Math.sin(roll);
      } else {
        const guide = hand > 0 ? previous.front : previous.rear;
        const k=Math.min(1,4.5/Math.max(.1,Math.hypot(wristX-guide[2],wristY-guide[3])));
        wristX=guide[2]+(wristX-guide[2])*k;
        wristY=guide[3]+(wristY-guide[3])*k;
      }
    }
    if (rearReceipt) {
      if (shooter && roll!==undefined) {
        // Brake on the lower tangent, so losing the dribble clock
        // cannot throw the wrist across to the opposite side.
        const arc=roll-.5*Math.max(0,roll-.55)*ramp(.22,1.93,roll);
        const r=8.55-1.05*cradle;
        wristX=x+hand*r*Math.cos(arc);
        wristY=y+r*Math.sin(arc);
      } else {
        wristX+=(x+hand*(shooter?2.43:-7.32)-wristX)*cradle;
        wristY+=(y+(shooter?7.1:1.9)-wristY)*cradle;
      }
    }
    if (entry) {
      if (sign===entry.side) {
        // Roll over the top before turning up into the underside of the ball.
        const a=entry.angle+((shooter ? 1.09 : .27)-entry.angle)*carry;
        wristX=x+sign*7.8*Math.cos(a);
        wristY=y+7.8*Math.sin(a);
      } else {
        wristX=x+entry.other[0]*(1-carry)+sign*(shooter ? 3.5 : 8.25)*carry;
        wristY=y+entry.other[1]*(1-carry)+(shooter ? 7.8 : 2.25)*carry;
      }
    }
    const pole = Math.PI/2 - sign*(.36 + (push && side ? .15 : 1.04)*set);
    const profilePole = Math.PI/2 - (shooter ? .26 + (pure ? .31 : .12)*set + .49*extend : .35*set);
    // From the front or back the elbow stays below the shooting hand.
    const downcourt = !side && !fade && roll === undefined;
    const lowPole = Math.PI/2 - sign*(push ? (shooter ? .22 : .45)
      : shooter ? .24 - .86*(1-ramp(.44,.75,t)) : 1.05 - .56*ramp(.18,.49,age));
    const path=rearReceipt && roll!==undefined ? pole+(lowPole-pole)*ramp(.026,.151,t)
      : profileLift ? profilePole : downcourt ? lowPole : pole;
    const chain = elbow([sx,sy],wristX,wristY,sign,path);
    if (old && join < .58) {
      const stay = 1-ramp(0, .58, join);
      chain[0] += (flip*old[0] - chain[0])*stay;
      chain[1] += (old[1] - chain[1])*stay;
    }
    if (basis) {
      // As a live dribble comes in from an outside lane, carry the elbow
      // behind the hand and under the shoulder until the pocket closes.
      const armSide = sign*dir*(view === 'back' ? 1 : -1);
      // 124_06 F330–346 starts with the elbow well behind the palm.
      const close = ramp(.15,.56,join);
      const [u,v] = segment(basis,-9.2+3.7*close,-2.7-4.3*close,(2.6+1.8*close)*armSide);
      const low = ramp(-2,8,wristY-sy)*ramp(.03,.29,join)*(1-ramp(.58,.94,join));
      chain[0] += ((sx+wristX)*.5 + u - chain[0])*low;
      chain[1] += ((sy+wristY)*.5 + v - chain[1])*low;
    }
    if (roll !== undefined && shooter) {
      const dx = chain[0]-chain[2], dy = chain[1]-chain[3];
      const length = Math.hypot(dx,dy);
      if (length < 5 && length > .01) {
        const ex = chain[2]+5*dx/length, ey = chain[3]+5*dy/length;
        const ratio = Math.min(1,17 / Math.hypot(ex-sx,ey-sy));
        chain[0] = sx + ratio*(ex-sx); chain[1] = sy + ratio*(ey-sy);
      }
    }
    return [chain[0],chain[1],chain[2],chain[3],shooter && shot && !push ? 'flick' : 'open',
      shooter ? hand*(-.4 + (push ? .36 : pure ? 1.85 : 1.51)*flick + .51*relax) : -hand*(.65 + 1.1*peel)];
  }
  // On Val's last running stride the lead shoe can be on the opposite
  // drawing layer. Match by ankle position once, before settling the feet.
  const crossedStride = broadcast && side && gather && !fade && p.id === 'val_kovacs' &&
    previous?.action === 'dribble' && previous.dir === dir && previous.left[2] > previous.right[2] + 8;
  function leg(sign: number): Leg {
    const sx = sign*5.4*twist, sy = hip+1;
    // A front or rear view foreshortens the split. Keep knees tracking
    // over the toes, with a small widening as the player absorbs the landing.
    const square = !side && !fade;
    let ax = sign*((side ? 11 : square ? 13 : 15) - 5*air + (square ? .75 : 3)*land) + (side ? 4*air : 0);
    let ay = -5 - air*(sign === hand ? 3 : 6);
    if (push && side) {
      ax += sign*(5 + 5*air)*(1-relax);
      if (sign !== hand) ay -= 7*air;
    } else if (push) {
      // Seen downcourt, the long split is mostly in depth. Extend the
      // takeoff leg and tuck the trailing heel under its own hip.
      ax += sign*(2*(1-air)*(1-relax) - (sign === hand ? 1 : 5)*air);
      ay += (sign === hand ? 3 : -1)*air;
    } else if (pure) {
      ax -= sign*3*(1-relax);
      ay += air*(sign === hand ? 1 : 3);
    }
    if (sweep) {
      const lead = sign === hand;
      ax += sweep * (side ? (lead ? 5 : 2) : sign * 2);
      ay -= sweep * (lead ? 1 : 4);
    }
    if (side) ax += drift * (sign === hand ? 8 : 2);
    // A driving knee can still point across the lens on the first gather
    // drawing. Set the feet down before opening the knees into the shot.
    const prior = gather && t < .42 && previous && (fade || previous.view === view)
      ? ((sign < 0) !== crossedStride ? previous.left : previous.right) : undefined;
    if (prior) {
      const settle = fade ? ramp(0,.55,t) : .40 + .6*ramp(.08,.42,t);
      ax = prior[2] + (ax-prior[2])*settle;
      ay = prior[3] + (ay-prior[3])*settle;
    }
    const dx=ax-sx, dy=ay-sy, span=Math.hypot(dx,dy);
    const maxBend = Math.sqrt(Math.max(0,484-span*span/4));
    let flex = (side ? .91 : sign*(square ? .45 : .57))*maxBend;
    if (pure) flex *= 1 - .7*air;
    if (push && side) flex *= 1 - .22*dip;
    if (push && !side) flex *= 1 - (sign === hand ? .84 : .67)*air;
    flex *= 1 + .075 * absorb;
    if (prior) {
      const old = ((prior[0]-sx)*dy-(prior[1]-sy)*dx)/span;
      const limit = 6 + 12*ramp(.18,.42,t);
      flex = Math.max(-maxBend,Math.min(maxBend,old+Math.max(-limit,Math.min(limit,flex-old))));
    }
    const bend=flex/span;
    return [sx+dx*.5+dy*bend, sy+dy*.5-dx*bend, ax, ay, air*(side ? .35 : .18*sign)];
  }
  const angle = dir < 0 ? 'torso_back_left' : 'torso_back_right';
  const turn = quarterTurn ? {view:'back', profile:false, square:false, quarter:angle, faceQuarter:angle} as const
    : profileTurn ? {view:'side', profile:true, square:false, quarter:undefined, faceQuarter:undefined} as const
    : undefined;
  const running = cam && gather && !beat ? gatherRun(p,s,cam,view,dir,hip,twist) : undefined;
  return {...turn, ...(catchTurn ? {catchTurn} : {}),
    ...(brakeLoad ? { brakeLoad } : {}), ...(beat ? {spine, pushOff:beat.toe} : {}),
    liveGather:join < 1, ...(roll !== undefined ? {rollingPickup:true} : {}),
    shotPocket: beat && age < .051 ? [x,y] : undefined,
    hip,lean,twist,tilt,squish:0,mood:'focus',
    left:leg(-1),right:leg(1),front:running?.front ?? arm(-1),rear:running?.rear ?? arm(1),
    grip:gather ? [x,y] : undefined,ballHand:gather ? 'both' : undefined, ...running};
}

// The simulation launches from a lower socket. Advance out of the fingers
// and ease back onto the original trajectory well before the rim.
export function jumperArc(p:PlayerState,s:MatchState,raw:ProjectedPoint,root:ProjectedPoint,
  size:number, facing:{dir:number;depth:number;across:number}, view?:View, cam?:CourtCamera):ProjectedPoint {
  const beat = shotBeat(p,s,cam);
  const age = beat?.handAge ?? s.playElapsed ?? p.actionAge;
  const end = Math.min(.38, .52*(s.playDuration ?? .9));
  if (age >= end || p.lay || p.crossAge) return raw;
  const front = view ? view === 'front' : facing.depth > .33;
  const side = view ? view === 'side' : !front && facing.depth >= -.34;
  const hand = side ? 1 : (p.actionSide || 1)*(front ? -1 : 1);
  const scale = root.scale*size;
  if (beat && beat.phase < 1 && view) {
    const grip = ordinaryJumper(p,s,view,undefined,facing.dir,false,0,facing.across,cam)?.shotPocket;
    if (grip) return {x:root.x+scale*facing.dir*grip[0],y:root.y+scale*grip[1],scale:raw.scale};
  }
  const fade = p.actionId === EWebAction.Fadeaway;
  const [profile,frontal,height] = release[fade ? 1 : skillForm(p).shot];
  const diagonal = !side && !fade && skillForm(p).shot !== 0;
  const socket = diagonal ? diagonalX(hand*frontal*facing.dir, profile, facing.across, facing.dir)
    : (side ? (fade ? 15 : profile) : hand*frontal) - (fade ? hand*6 : 0);
  const travel = fade || diagonal ? facing.across : facing.dir;
  const startX = root.x + scale*(facing.dir*socket + travel*94*age);
  const startY = root.y - scale*(height + 122*age);
  const blend = ramp(0,end,age);
  return {x:startX+(raw.x-startX)*blend,y:startY+(raw.y-startY)*blend,scale:raw.scale};
}
