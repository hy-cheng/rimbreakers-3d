import { EWebAction as A, PlayPhase, type PlayerState, type MatchState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { JointPose } from './poseBlend';
import type { Leg, Point } from './body';
import { offBallRun } from './offBallRun';
import { offBallArms } from './offBallArms';
import { clamp } from './ink';
import { ease } from './dunks/playback';
import { elbow } from './dunks/mechanics.mjs';

type Pose = JointPose & {
  clip?: string;
  squish: number;
  grip?: Point;
  ballHand?: string;
  ballX?: number;
  ballY?: number;
  postDepth?: 'front' | 'behind';
  hookDepth?: number;
  paintTurn?: {body: number};
};
type Contact = {
  x: number;
  y: number;
  swing?: number;
  shove?: number;
  rightSlot?: number;
  shield?: {
    lane: number;
    profile: boolean;
    upperLength: number;
    across: number;
    upper: number;
    lower: number;
    width: number;
  };
  load?: {
    start?: Point;
    hip: number;
    lean: number;
    squish: number;
    mirror: number;
    left: Leg;
    right: Leg;
  };
};
const contacts = new WeakMap<JointPose,Contact>();

// The seal flag is often present for the entire route to the elbow. Ease
// into the call and brace only as the player decelerates into position.
function approach(a:Pose, last:Pose | undefined, p:PlayerState, speed:number, step:number,
  across:number, depth:number, size:number, phase:number, impulse:number) {
  const k = ease((speed-.45)/2.15);
  if (k>0) {
    const lateral = across*a.dir/speed;
    const run = offBallRun(phase,speed,lateral,depth/speed,p.sprinting,impulse,size);
    a.hip += (run.hip-a.hip)*k;
    a.lean += (run.lean-a.lean)*k;
    a.twist += (run.twist-a.twist)*k;
    a.squish *= 1-k;
    const arms = offBallArms(phase,speed,lateral,a.view,a.hip,a.lean,a.twist);
    for (const key of ['front','rear'] as const)
      for (const i of [0,1,2,3,5] as const) a[key][i] += (arms[key][i]-a[key][i])*k*.72;
    for (const key of ['left','right'] as const)
      for (let i=0;i<5;i++) a[key][i] += (run[key][i]-a[key][i])*k;
  }
  if (last && speed<.8 && last.dir===a.dir) {
    for (const key of ['left','right'] as const) {
      const leg = a[key], prior = last[key];
      if (leg[3]>=-5.8 && prior[3]>=-5.8) leg[2] = prior[2]-step*a.dir;
    }
  }
}

// Follow the projected ball through the body turn. A facing flip changes
// the sprite coordinates, not the court side on which the ball was held.
function protect<T extends Pose>(a:T,last:T|undefined,p:PlayerState,projected:number,
  hook:boolean,drop:boolean,joint:(a:T,x:number,y:number)=>Point,priorRight?:number) {
  const mirror = (last?.dir ?? a.dir)*a.dir;
  const fromX = (last?.grip?.[0] ?? last?.ballX ?? 0)*mirror;
  const fromY = last?.grip?.[1] ?? last?.ballY ?? -45;
  // On the rear view the ball has farther to travel around the hip.
  // Start the transfer behind the body before the first dribble.
  const send = drop && a.view==='front' ? ease((p.actionPhase-.55)/.33) :
    drop && a.view==='back' ? ease((p.actionPhase-.39)/.51) : 0;
  let x = projected+(24-projected)*send, y = a.hip-10+(-43-(a.hip-10))*send;
  const lead = (a.ballHand==='left') !== (a.view==='front') ? -1 : 1;
  // A hook and a back-down register their hands differently. Follow
  // the same physical wrist, then convert its x into this sprite.
  const slots = hook && priorRight ? priorRight * (a.view==='front' ? -1 : 1) : mirror;
  if (hook) {
    const target = lead<0 ? a.front : a.rear;
    x = target[2]; y = target[3]-12;
  }
  const weight = Math.min(1,(hook ? 12 : 14)/Math.max(.01,Math.hypot(x-fromX,y-fromY)));
  x = fromX+(x-fromX)*weight;
  y = fromY+(y-fromY)*weight;
  a.grip = [x,y];
  const turn = hook || (drop && a.view==='side' && p.actionPhase<.35);
  a.postDepth = a.view==='back' || (turn && Math.abs(x)<18) ? 'behind' : 'front';
  for (const side of [-1,1]) {
    const arm = side<0 ? a.front : a.rear;
    const guide = hook && side!==lead;
    let wx = guide ? arm[2] : hook ? x : x+side*6.8-send*(side<0 ? 15 : 3);
    let wy = guide ? arm[3] : hook ? y+12 : y+4.3-send*(side<0 ? 1 : 10);
    const startHand = hook && !guide && contacts.get(a)?.load;
    if (startHand && startHand.start && p.actionPhase < .152) {
      // Roll the carrying hand over the outside of the pocket, from
      // the last bounce to the underside of the upward sweep.
      const roll = ease((p.actionPhase + .01) / .162) * Math.PI;
      const outer = Math.sign(startHand.start[0] * startHand.mirror * a.dir) || side;
      wx = x + outer * Math.sin(roll) * 10.5;
      wy = y - Math.cos(roll) * 12;
    }
    const prior = last && (slots*side<0 ? last.front : last.rear);
    const ox = prior ? prior[2]*mirror : wx, oy = prior ? prior[3] : wy;
    const rate = Math.min(1,15/Math.max(.01,Math.hypot(wx-ox,wy-oy)));
    const root = joint(a,side*8.6,-22);
    // Keep the physical shield elbow below the collar as the shoulders
    // turn. Rotate it into the open hook before the takeoff pose resumes.
    if (guide && last && prior && priorRight) {
      const contact = contacts.get(a);
      let start = contacts.get(last)?.shield;
      const profile = start?.profile ?? (a.view === 'side');
      if (!start && last.clip === 'PostBackDown') {
        const from = slots*side;
        const prevRoot = joint(last,from*8.6,-22);
        const prev = last.view === 'side' ? joint(last,from*2.6,-22) : prevRoot;
        const ex = (prior[0]+.57*(prev[0]-prevRoot[0]))*mirror;
        const ey = prior[1]+.57*(prev[1]-prevRoot[1]);
        start = {
          lane:side*a.dir, profile, upperLength:Math.hypot(ex-prev[0]*mirror,ey-prev[1]),
          across:side*(prev[0]-joint(last,0,-22)[0])*mirror,
          upper:Math.atan2(side*(ex-prev[0]*mirror),ey-prev[1]),
          lower:Math.atan2(side*(ox-ex),ey-oy),
          width:Math.hypot(ox-ex,oy-ey)
        };
      }
      if (contact && start) {
        contact.shield = start;
        const u = clamp((p.actionPhase + .018) / .28);
        if (a.hookDepth != null && last.paintTurn) {
          const ahead = Math.cos(last.paintTurn.body)*a.dir;
          const out = side*a.hookDepth;
          // Measure both segments in the saved sleeve frame, then open
          // the shielding hand over the shoulder that actually turns.
          const lane = start.lane*a.dir;
          const fraction = ease(u/.97);
          const upper = 12*out + 6*ahead;
          const lower = 5*out + 9*ahead;
          const top = lane*start.upper;
          const low = lane*start.lower;
          const mix = (a:number,b:number) => a+(b-a)*fraction;
          const elbow = mix(top,Math.atan2(upper,7));
          const forearm = mix(low,Math.atan2(lower,10));
          const armLength = mix(start.upperLength, Math.hypot(upper,7));
          const armSpan = mix(start.width, Math.hypot(lower,10));
          const spine = joint(a,0,-22);
          const sx = mix(spine[0]+lane*start.across, root[0]);
          arm[0] = sx + armLength*Math.sin(elbow);
          arm[1] = root[1] + armLength*Math.cos(elbow);
          arm[2] = arm[0] + armSpan*Math.sin(forearm);
          arm[3] = arm[1] - armSpan*Math.cos(forearm);
        } else {
          const travel = ease(u/.69);
          const amount = ease(Math.max(lead*x+12,a.hip-y-21)/37);
          const reach = start.across+((profile ? 2.6 : 8.6)*a.twist-start.across)*amount;
          const socket = joint(a,side*reach/Math.max(.2,a.twist),-22);
          const theta = start.upper+((profile ? 1.75 : 1.43)-start.upper)*(1-(1-u)**(1.36+.3*Math.sin(start.upper)));
          const arc = profile ? 0 : .55*Math.sin(Math.PI*u);
          const phi = start.lower+((profile ? .9 : .35)-start.lower)*travel+arc;
          const folded = Math.max(0, Math.cos(theta+phi));
          const span = Math.max(6,Math.min(11.6,start.width));
          const fore = span+(11.6-5*folded-span)*travel;
          const ex = socket[0]+side*14.4*Math.sin(theta);
          const ey = socket[1]+14.4*Math.cos(theta);
          arm[0] = ex+.57*(root[0]-socket[0]);
          arm[1] = ey+.57*(root[1]-socket[1]);
          arm[2] = ex+side*fore*Math.sin(phi);
          arm[3] = ey-fore*Math.cos(phi);
        }
        arm[4] = 'open';
        continue;
      }
    }
    const tx = ox+(wx-ox)*rate, ty = oy+(wy-oy)*rate;
    // When the ball clears the ribs the elbow opens onto the hook arc.
    const opening = hook && !guide ? ease((side*(tx-root[0])+4)/24) : 0;
    const [ex,ey,px,py] = elbow(root,tx,ty,side,1.57+side*(.65-.97*opening));
    arm[0]=ex; arm[1]=ey; arm[2]=px; arm[3]=py; arm[4]='open';
  }
}

// One power dribble per hip check. Sit first, open the rim-side foot,
// drive off the opposite sole, then gather the trailing foot under load.
// The native motor owns horizontal displacement and the contact clock.
function backDown<T extends Pose>(a:T,last:T|undefined,p:PlayerState,step:number,
  across:number,old:Contact|undefined,contact:Contact,joint:(a:T,x:number,y:number)=>Point,
  sole:(a:T,leg:Leg)=>{x:number}) {
  const t = p.actionPhase;
  const beat = (start:number,peak:number,end:number) =>
    ease((t-start)/(peak-start)) * ease((end-t)/(end-peak));
  const sit = beat(0,.32,.59), hit = beat(.35,.57,.82), settle = beat(.58,.77,1);
  contact.rightSlot = a.dir*(a.view==='front' ? -1 : 1);
  const side = Math.abs(across), hand = (p.actionSide || 1)*contact.rightSlot;
  const entry = old && last?.clip==='PostBackDown' ? 1 : ease(t/.22);
  // The pelvis leads; hold the chest out over the loaded knee. Carry
  // the same root shift into the sole solver to keep floor contact.
  const hipDrive = beat(.28,.51,.72);
  const shove = contact.shove = side*(2.5*sit-7*hipDrive)*a.dir*entry;
  if (a.x!==undefined && a.scale) a.x+=shove*a.scale;
  step+=shove-(old?.shove ?? 0);
  a.hip += (-37+6*sit+2*hit+3*settle-a.hip)*entry;
  a.squish += (.012+.05*sit+.032*hit+.018*settle-a.squish)*entry;
  a.lean += (side*(.15+.13*sit+.27*hipDrive-.26*settle)+hand*(1-side)*(.06+.1*sit-.18*hit)-a.lean)*entry;
  a.tilt += (hand*(.04+.1*sit-.16*hit)-a.tilt)*entry;
  const rearFoot = side>.4 ? -1 : -hand;
  for (const sign of [-1,1]) {
    const leg=sign<0 ? a.left : a.right;
    const prior=last && (sign*last.dir*a.dir<0 ? last.left : last.right);
    const swing=sign===rearFoot ? beat(.08,.29,.5) : beat(.58,.77,.98);
    const goal=sign*(13+side*3-(sign===rearFoot ? -6 : 5)*side);
    const shift=sole(a,leg).x-leg[2];
    const anchor=old && last && prior
      ? (sole(last,prior).x*last.dir*a.dir*(1+.6*last.squish)-step*a.dir)/(1+.6*a.squish)-shift
      : goal;
    leg[2]=sign*clamp(sign*(anchor+clamp(goal-anchor,-5,5)*swing),5,28);
    leg[3]=-5-7*swing;
    leg[4]=0;
    leg[0]=(sign*5.4*a.twist+leg[2])*.5+side*(9+4*sit);
    leg[1]=(a.hip+leg[3])*.5-4-3*swing;
  }

  // Ball leaves the open palm, hits the floor during the drive and
  // returns to the pocket. The free forearm stays bent as a shield.
  const fall=clamp((t-.13)/.34), rise=clamp((t-.47)/.39);
  const bounce=fall*fall-rise*(2-rise);
  const pocket=side*24+(1-side)*hand*21;
  const x=pocket+side*(5*sit+7*hipDrive-6*settle), y=(a.hip-6)*(1-bounce)-8*bounce;
  const mirror=(last?.dir ?? a.dir)*a.dir;
  const fromX=(last?.grip?.[0] ?? last?.ballX ?? x)*mirror;
  const fromY=last?.grip?.[1] ?? last?.ballY ?? y;
  a.grip=[fromX+(x-fromX)*entry,fromY+(y-fromY)*entry];
  a.postDepth=a.view==='back' ? 'behind' : 'front';
  const shield=ease((side-.18)/.5);
  for (const sign of [-1,1]) {
    const arm=sign<0 ? a.front : a.rear;
    const palm=sign===hand;
    // The low post puts a shorter defender's face beside the free hand.
    // When seen across the lane, fold that forearm back over the ribs.
    const tuck=a.view==='back' && !palm;
    const open=-hand*(18-13*side)-side*7;
    const wx=palm ? a.grip[0]-side*2 : tuck ? -hand*7 :
      open+(-hand*(10-9*side)-open)*shield;
    const wy=palm ? a.grip[1]-8-13*bounce : tuck ? a.hip-13-2*hit :
      a.hip-22-5*hit+(8+6*hit)*shield;
    const prior=last && (sign*mirror<0 ? last.front : last.rear);
    const px=prior ? prior[2]*mirror : wx, py=prior ? prior[3] : wy;
    const angle=side*.95-sign*(1-side)*.85;
    const pole=tuck ? -sign*.46 : palm ? side*.85-sign*(1-side)*.6 :
      angle+(-sign*.82-angle)*shield;
    const [ex,ey,hx,hy]=elbow(joint(a,sign*8.6,-22),px+(wx-px)*entry,
      py+(wy-py)*entry,sign,1.57+pole);
    arm[0]=ex; arm[1]=ey; arm[2]=hx; arm[3]=hy;
    arm[4]='open'; arm[5]=palm ? 1.57-.45*bounce : -1.4;
  }
}

function pivot<T extends Pose>(a:T,last:T|undefined,p:PlayerState,drop:boolean,step:number,
  toward:number,old:Contact|undefined,contact:Contact,sole:(a:T,leg:Leg)=>{x:number}) {
  const stride = drop ? ease(p.actionPhase/.41) : 0;
  for (const sign of [-1,1]) {
    const leg = sign<0 ? a.left : a.right;
    const side = sign*a.dir;
    const swing = side===toward, goal = sign*18;
    const prior = last && (side*last.dir<0 ? last.left : last.right);
    // Subtract the shoe's own profile-dependent toe offset. Anchoring only
    // the ankle makes a planted foot drift whenever the athlete turns.
    const shift = sole(a,leg).x-leg[2];
    const anchor = old && prior && last
      ? (sole(last,prior).x*last.dir*a.dir*(1+.6*last.squish)-a.dir*step)/(1+.6*a.squish)-shift
      : goal;
    const replant = (sign*anchor>22 || sign*anchor<10) && old?.swing!==side;
    const lift = drop ? Math.sin(Math.PI*(swing ? stride : clamp((p.actionPhase-.39)/.61))) :
      replant ? .6 : 0;
    if (lift>.1) contact.swing = side;
    const to = drop ? (swing ? goal+sign*8 : goal) : sign*16;
    const transfer = lift>.1 || (!drop && old?.swing===side);
    leg[2] = !old || !prior ? goal : transfer ? anchor+clamp(to-anchor,-11,11) : clamp(anchor,goal-15,goal+11);
    leg[3] = -5-8*lift;
    leg[4] = 0;
    leg[0] = (sign*5.4*a.twist+leg[2])*.5+(a.view==='side' ? 10 : sign*9);
    leg[1] = (a.hip+leg[3])*.5-2;
  }
}

const recoveryStart = new WeakMap<JointPose, number>();

// Keep the forearm length through the turn. Interpolating wrist positions
// directly would tuck the hand inside the elbow midway through this arc.
function unwind(a: Pose, last: Pose, p: PlayerState, s: MatchState) {
  if (s.phase !== PlayPhase.Shot || p.index !== s.owner || p.air || p.down || p.stun || s.ultimate ||
      p.actionId < A.Walk || p.actionId > A.Sprint || last.dir !== a.dir) return;
  const time = last.clip === 'HookShot' ? s.live : recoveryStart.get(last);
  if (time === undefined || s.live < time || s.live - time > .18) return;
  recoveryStart.set(a, time);
  for (const key of ['rear', 'front'] as const) {
    const from = last[key], to = a[key], side = key === 'rear' ? 1 : -1;
    const dx = to[2] - to[0], dy = to[3] - to[1];
    const angle = Math.atan2(from[3] - from[1], side * (from[2] - from[0]));
    let change = Math.atan2(dy, side * dx) - angle;
    // A tucked hand aims near +/- PI. Travel down through the open
    // side of the torso instead of reversing over the shoulder.
    if (change < -Math.PI || (change < -2 && angle > -.95)) change += 2 * Math.PI;
    if (change > Math.PI && angle < -.95) change -= 2 * Math.PI;
    const frac = Math.min(1, .83 / Math.max(.001, Math.abs(change)),
      10 / Math.max(.01, Math.hypot(to[0] - from[0], to[1] - from[1])));
    if (frac === 1) continue;
    const length = Math.hypot(dx, dy) * frac + Math.hypot(from[2] - from[0], from[3] - from[1]) * (1 - frac);
    to[0] = from[0] + (to[0] - from[0]) * frac;
    to[1] = from[1] + (to[1] - from[1]) * frac;
    to[2] = to[0] + side * length * Math.cos(angle + change * frac);
    to[3] = to[1] + length * Math.sin(angle + change * frac);
    to[5] = from[5] + frac * Math.atan2(Math.sin(to[5] - from[5]), Math.cos(to[5] - from[5]));
    if (frac < .65) to[4] = 'open';
  }
}

export function postPlay<T extends Pose>(a:T,last:T|undefined,p:PlayerState,s:MatchState,cam:CourtCamera,
  size:number,phase:number,impulse:number,joint:(a:T,x:number,y:number)=>Point,sole:(a:T,leg:Leg)=>{x:number},
  balance:(leg:Leg,x:number,y:number,wx:number,wy:number,limit:number)=>void) {
  if (last && a.poseAction === 'run') unwind(a, last, p, s);
  const seal = p.actionId===A.ElbowSeal, back = p.actionId===A.PostBackDown;
  const drop = p.actionId===A.PostDropStep, hook = p.actionId===A.HookShot;
  if ((!seal && !back && !drop && !hook) || p.down || p.stun || s.ultimate) return;
  const old = last && contacts.get(last);
  // Enter a hook from the load already on the floor. A backdown
  // can be mid-step, and its profile can reverse at the handoff.
  let load = old?.load;
  if (hook && old && last) {
    if (!load && last.clip !== 'HookShot') {
      load = { start:last.clip==='PostBackDown' ? last.grip : undefined, hip:last.hip, lean:last.lean, squish:last.squish, mirror:last.dir,
        left:[...last.left], right:[...last.right] };
    }
    if (load) {
      const t = p.actionPhase, flip = load.mirror*a.dir;
      if (load.start && last.paintTurn) {
        a.hookDepth = (a.view==='front'?1:-1)*a.dir*Math.sin(last.paintTurn.body);
        a.lean *= a.hookDepth;
      }
      const hold = 1-ease((t+.022)/.19);
      a.hip += (load.hip-a.hip)*hold;
      a.squish += (load.squish-a.squish)*hold;
      a.lean += (load.lean*flip-a.lean)*hold;
      const settle = 1-ease((t+.022)/.12);
      const plant = 1-ease((t-.286)/.144);
      for (const side of [-1,1]) {
        const leg = side < 0 ? a.left : a.right;
        const from = side*flip < 0 ? load.left : load.right;
        const k = (1+.6*load.squish)/(1+.6*a.squish);
        // The illustrated shoe is seated from the ankle. A change in
        // the profile's toe offset must not pull the planted heel.
        leg[2] += (from[2]*flip*k-leg[2])*plant;
        leg[3] += (from[3]-leg[3])*settle;
        leg[4] += (from[4]*flip-leg[4])*settle;
        leg[0] += (from[0]*flip*k-leg[0])*hold;
        leg[1] += (from[1]-leg[1])*hold;
      }
      // The lead and the shield are a single gesture. The hand and its
      // socket keep their physical side when the camera changes slots.
      if (load.start && last.paintTurn && a.hookDepth != null) {
        const axis = last.paintTurn.body;
        const depth = a.hookDepth;
        const lead = (a.ballHand==='left') === (a.view==='front') ? 1 : -1;
        const hand = lead>0 ? a.rear : a.front;
        const ahead = Math.cos(axis) * a.dir;
        const up = ease((t+.016)/.265);
        const out = 1 - ease((t-.37)/.23);
        const from = load.start[0]*flip;
        const socket = joint(a,lead*8.6,-22);
        const across = lead * depth;
        const ex = (lead*hand[0] - 12*a.twist) * .79;
        const wx = (lead*hand[2] - 12*a.twist) * .79;
        // The shooting arm lands pointing to the rim. In profile its
        // follow-through opens forward as the upper arm descends.
        const finish = ease((t-.71)/.19) * ease((Math.abs(ahead)-.58)/.37);
        const lateral = across*(1-.74*finish);
        const sweep = socket[0] + lateral * wx + ahead*(5+5*out+18*finish);
        hand[2] = from + (sweep-from)*up;
        hand[0] = socket[0] + lateral * ex + ahead*(3+2*out+10*finish);
        // A hand returning straight down the sight line remains high
        // until the upper arm clears the shoulder in projection.
        const shoulder = -across*Math.sign(ahead);
        const near = ease((t-.785)/.20) * ease((shoulder-.28)/.30) * ease((.90-shoulder)/.26);
        // Let the elbow carry the lowering forearm out beside the head.
        const open = across*near*ease((shoulder-.47)/.22);
        hand[0] += 5*open;
        hand[2] += 9*open;
        hand[1] -= 13*near;
        hand[3] -= 17*near;
        if (t < .19) hand[3] = load.start[1]+12 + (hand[3]-load.start[1]-12) * ease((t+.016)/.19);
        // Carry the ball under the chin while transferring across the body.
        const cross = ease((-Math.sign(from)*across-.05)/.49);
        const sweepLow = ease((t-.048)/.10)*(1-ease((t-.205)/.14));
        hand[3] += 21*cross*sweepLow;
        if (t>=.28) {
          const shield = lead === 1 ? a.front : a.rear;
          const guard = joint(a,-lead*8.6,-22);
          const follow = ease((t-.67)/.33);
          shield[0] = guard[0] - across*(12-4*follow) + ahead*6;
          shield[1] = guard[1] + 7 + 6*follow;
          shield[2] = guard[0] - across*(17-8*follow) + ahead*15;
          shield[3] = guard[1] - 3 + 18*follow;
        }
      }
      if (t>=.28) contacts.set(a,{x:p.x,y:p.y,load});
    }
  }
  if (hook && (!old || p.actionPhase>=.28)) {
    // Keep each planted ankle fixed as the knee compresses on landing.
    for (const side of [-1, 1]) {
      const leg = side < 0 ? a.left : a.right;
      balance(leg, side*5.4*a.twist, a.hip+1, leg[2], leg[3], 22);
    }
    return;
  }
  if (!seal && (p.index!==s.owner || s.phase!==PlayPhase.Carry)) return;
  const v = cam.lens.matrixWorld.elements;
  const screen = (x:number,y:number) => v[0]*x+v[2]*y;
  const step = old ? screen(p.x-old.x,p.y-old.y)*42/size : 0;
  const contact:Contact = {x:p.x,y:p.y};
  contacts.set(a,contact);
  if (seal) {
    approach(a,old ? last : undefined,p,Math.hypot(p.vx,p.vy),step,screen(p.vx,p.vy),
      Math.abs(v[0]*p.vy-v[2]*p.vx),size,phase,impulse);
    // A view change moves the shoe's contact point relative to its ankle.
    // Preserve the floor contact while the player turns in a settled seal.
    if (old && last && last.dir === a.dir && last.view !== a.view && Math.hypot(p.vx,p.vy) < .8) {
      for (const key of ['left','right'] as const) {
        const leg = a[key], prior = last[key];
        if (leg[3] < -5.8 || prior[3] < -5.8) continue;
        const offset = sole(a,leg).x - leg[2];
        leg[2] = (sole(last,prior).x * (1 + .6*last.squish) - step*a.dir) / (1 + .6*a.squish) - offset;
      }
    }
  } else if (back) {
    backDown(a,last,p,step,screen(p.faceX,p.faceY),old,contact,joint,sole);
  } else {
    if (hook) contact.load = load;
    if (hook) contact.rightSlot = a.view==='front' ? -1 : 1;
    protect(a,last,p,screen(s.ballX-p.x,s.ballY-p.y)*42*a.dir/size*1.27,hook,drop,joint,old?.rightSlot);
    if (!hook) pivot(a,last,p,drop,step,Math.sign(screen(p.team ? -1 : 1,0)) || a.dir,old,contact,sole);
  }
  for (const side of [-1,1]) {
    const leg = side<0 ? a.left : a.right;
    if (last && !seal) {
      const prior = side*last.dir*a.dir<0 ? last.left : last.right;
      const x = prior[0]*last.dir*a.dir, y = prior[1];
      const rate = Math.min(1,10/Math.max(.01,Math.hypot(leg[0]-x,leg[1]-y)));
      leg[0] = x+(leg[0]-x)*rate;
      leg[1] = y+(leg[1]-y)*rate;
    }
    balance(leg,side*5.4*a.twist,a.hip+1,leg[2],leg[3],22);
  }
}
