import { EWebAction as Action, PlayPhase, WebActionFlags, type MatchState, type PlayerState } from '../../sim/types';
import { rememberReceiptTurn } from './ordinaryJumper';
import type { CourtCamera, ProjectedPoint } from '../court';
import type { Pose } from '../cartoonRig';
import type { Arm, Joint, Leg, Point } from './body';
import { inMotion } from './anticipation';
import { actorScale, ballPoint, bindGrip, facing } from './ball';
import { smoothStep as ramp } from './easing';
import { observedBounce } from './moves/shortBounce';
import { motionHistory } from './illustratedMotion';
import { turnFeet } from './posterTurn';
import { torsoQuarter, quarterView, illustratedHipSocket } from './illustratedVal';

// Remember the last *painted* pocket, relative to the passer. The camera can
// orbit between that two-hand grip and the first free sample.
interface Pocket {
  mode: ReturnType<CourtCamera['getCameraMode']>;
  owner: number;
  id: string;
  serial: number;
  peer: number;
  receiver: string;
  live: number;
  x: number;
  y: number;
  back: boolean;
  lean: number;
  launch?: { start:number; span:number; dx:number; dy:number; at:number; ball?:Point; vx:number; vy:number; across:number };
}
const pockets = new WeakMap<CourtCamera, Pocket>();
const pickups = motionHistory<{mode:Pocket['mode']; at:number; serial:number; hand:number; lean:number; back:boolean; dribble:boolean;
  x:number; y:number; guide:Point}>();

function interrupted(s: MatchState) {
  return s.stop || s.paused || s.freeze || s.ultimate || s.oop || s.blocked || s.rimHit || s.message === 'PASS TIP';
}

function grounded(p: PlayerState) {
  return !p.air && p.z <= .04 && !p.stun && !p.down && !p.hold && !p.lay && !p.crossAge;
}

// Project a reach in court space at shoulder height. A push along the lens
// changes height and apparent length even when it barely travels sideways.
function toward(cam: CourtCamera, p: PlayerState, peer: PlayerState, reach: number): Point {
  const dx=peer.x-p.x, dy=peer.y-p.y;
  const u=reach/Math.max(.35,Math.hypot(dx,dy));
  const origin=cam.project(p.x,p.y,p.z+1.36);
  const aim=cam.project(p.x+u*dx,p.y+u*dy,p.z+1.36);
  const scale=cam.project(p.x,p.y,p.z).scale*actorScale(p);
  return [(aim.x-origin.x)/scale,(aim.y-origin.y)/scale];
}

function matches(k: Pocket, cam: CourtCamera, p: PlayerState, peer: PlayerState) {
  return k.mode===cam.getCameraMode() && k.owner===p.index && k.id===p.id &&
    k.serial===p.actionSerial && k.peer===peer.index && k.receiver===peer.id && p.team===peer.team;
}

// A rear three-quarter catch puts the arm reaching around the ball in
// front of the guide. Keep that order on this contact drawing only.
export const nearCatchArm = new WeakSet<Arm>();

// A runner retreating from a long pass can leave CatchBall on the exact
// possession tick. The thrower may already be jogging. Track the receiver's
// catch serial through that handoff and settle both hands together.
interface RetreatCatch {
  heel?:Point;
  outlet?:{x:number;y:number;squish:number};
  mode:Pocket['mode']; sender:number; id:string; receiver:number; serial:number;
  start:number; at:number; span:number; x:number; y:number; lean:number; side:number;
  flight?:{ from:[number,number,number]; span:number };
}
const retreating=new WeakMap<CourtCamera,RetreatCatch>();

function leadRetreat(cam:CourtCamera,s:MatchState,b:ProjectedPoint,floor?:ProjectedPoint) {
  const k=retreating.get(cam);
  if (!k || k.sender!==s.owner || k.mode!==cam.getCameraMode() || s.phase!==PlayPhase.Pass ||
      interrupted(s) || s.live<k.at || s.live-k.at>.05) return;
  const q=s.players[k.receiver], left=k.start+k.span-s.live;
  if (!q || q.actionSerial!==k.serial || q.id!==k.id || q.actionPartner!==s.owner || left<=0 || !grounded(q)) return;
  // Blend only the free part of the delivery. Reproject both endpoints
  // under the current lens so neither hand inherits camera velocity.
  const f=k.flight ??= {from:[s.ballX,s.ballY,s.ballZ],span:left};
  const from=cam.project(...f.from);
  const to=cam.project(q.x+q.vx*left,q.y+q.vy*left,q.z), size=to.scale*actorScale(q);
  const w=1-Math.min(1,left/f.span)**1.45;
  b.x=from.x+(to.x+k.x*size-from.x)*w;
  b.y=from.y+(to.y+k.y*size-from.y)*w;
  // Keep the original perspective offset on entry, then arrive directly
  // below the painted ball at the same floor depth used in possession.
  if (floor) {
    const start=cam.project(f.from[0],f.from[1],0);
    const end=cam.project(q.x+q.vx*left,q.y+q.vy*left,0);
    floor.x=b.x+(start.x-from.x)*(1-w);
    floor.y=start.y+(end.y-start.y)*w;
  }
}

// Read the receiver’s heading throughout a long feed. A sideways running
// key can otherwise flash the opposite jersey and exchange both sleeves.
function receiveTurn(cam:CourtCamera,p:PlayerState,a:Pose) {
  const {across,depth}=facing(cam,p);
  if (depth>-.43 || Math.abs(across)<.38 || a.dir*across<0 || a.view==='front') return false;
  const shirt=torsoQuarter(a.illustrated,quarterView(depth,across));
  if (!shirt) return false;
  a.view='back'; a.profile=false; a.quarter=shirt;
  return true;
}

function catchStep(cam:CourtCamera,p:PlayerState,k:RetreatCatch,t:number,a:Pose) {
  receiveTurn(cam,p,a);
  // The physical right shoe takes the weight. Its drawing slot differs
  // across the court and as the camera looks along the flight path.
  const right=a.view==='front' ? -a.dir : a.dir;
  const lead=ramp(-k.span,-.055,t), load=ramp(-k.span,-.022,t);
  const sink=ramp(-.128,.051,t), fade=ramp(.128,.256,t);
  const weight=lead*(1-fade), close=ramp(.008,.112,t);
  const from=(x:number,y:number,w:number)=>x+(y-x)*w;
  const support=cam.project(p.x,p.y);
  const across=Math.abs(facing(cam,p).across);
  a.hip=from(a.hip,-39.4+7.1*sink-4*close,load*(1-fade));
  a.twist=from(a.twist,.78+.14*lead,1-fade);
  a.lean=from(a.lean,.16+.089*load-.134*ramp(-.033,.078,t),weight);
  const socket=illustratedHipSocket(a,a.illustrated);
  // The receiver can stop on the next simulation sample. Project the
  // landing once, then hold that court point as the pelvis passes over it.
  if (t>-.027 && !k.heel) k.heel=[p.x+p.vx*Math.max(0,-t),p.y+p.vy*Math.max(0,-t)];
  const predict=Math.max(0,-t)*ramp(-.072,-.027,t);
  const anchor=k.heel?cam.project(...k.heel):cam.project(p.x+p.vx*predict,p.y+p.vy*predict);
  const dx=(anchor.x-support.x)/(a.dir*a.scale),dy=(anchor.y-support.y)/a.scale;
  const step=(slot:number,leg:Leg):Leg=>{
    const bearing=slot===right;
    const trailing=slot<0;
    const swing=ramp(-.06,.056,t);
    const stride=trailing ? 11.4+5.6*swing : 11.8+9.7*swing-5.4*close;
    const x=bearing ? slot*(trailing ? 13.4 : 11.6)+dx : slot*stride;
    const y=bearing ? dy-.7 : trailing ? -2.1 : -4.3;
    const lift=bearing ? 3.2*(1-ramp(-.095,-.025,t))
      : (trailing ? 4.6 : 5.3)*ramp(-.122,-.034,t)*(1-close);
    // The heel lags the raised knee, then swings through as the chest settles.
    const hx=socket*slot,hy=a.hip+1;
    const ey=y-lift-5.8;
    const u=bearing ? .47 : trailing ? .36 : .35+.1*close;
    const tilt=bearing ? (trailing ? 9.4 : 10.4) : trailing ? 6.9 : 10.7-5.5*swing;
    const kneeX=hx+(x-hx)*u+tilt*across;
    const kneeY=hy+(ey-hy)*u-(bearing ? 0 : trailing ? .4 : 2.2)*(1-close);
    const w=ramp(-k.span,-.036,t)*(1-fade);
    // A reflected dribble can put both heels on the same side just
    // before the gather. Leave room for the recovering foot to land.
    const restore=slot*leg[2]<7.25 && t>0;
    const ankleX=from(restore?slot*10:leg[2],x,w);
    const rest=a.view==='back'&&(a.action==='dribble'||t>0)?(slot<0?-1.6:-5):0;
    const floor=from(rest,y,w);
    const height=from(Math.max(0,rest-leg[3]-5),lift,w);
    const result:Leg=[from(restore?slot*7+across*2.2:leg[0],kneeX,w),from(restore?-22.7:leg[1],kneeY,w),ankleX,
      floor-height-5.8,from(leg[4],bearing?0:.12*(1-close),w)];
    turnFeet.set(result,{x:ankleX,floor,lift:height,width:6.2});
    return result;
  };
  a.left=step(-1,a.left);a.right=step(1,a.right);
}

function catchRetreat(cam:CourtCamera,p:PlayerState,s:MatchState,a:Pose,joint:Joint) {
  const reaching=s.phase===PlayPhase.Pass;
  let k=retreating.get(cam);
  if (k && (s.live<k.at || s.live-k.at>.05 || k.mode!==cam.getCameraMode())) k=undefined;
  if (reaching) {
    if (p.actionId!==Action.CatchBall || p.actionPartner!==s.owner) return;
    const passer=s.players[s.owner];
    if (!passer || passer.team!==p.team || s.actor!==s.owner) return;
    if (!k || k.id!==p.id || k.serial!==p.actionSerial || k.receiver!==p.index || k.sender!==s.owner) {
      const span=(s.playDuration??0)-(s.playElapsed??0);
      // A set target and a player running toward the passer already use
      // their existing receipts. Only bridge a distant backward cut.
      if (passer.pose!=='OB_Pass_Baseball' || passer.actionPartner!==p.index ||
          span<.074 || span>.17 || (s.playDuration??0)<.39 ||
          p.vx*p.faceX+p.vy*p.faceY>-.75 ||
          (passer.x-p.x)*p.faceX+(passer.y-p.y)*p.faceY<4) return;
      k={mode:cam.getCameraMode(),sender:s.owner,receiver:p.index,id:p.id,serial:p.actionSerial,
        start:s.live,at:s.live,span,x:0,y:0,lean:0,side:facing(cam,p).dir};
      retreating.set(cam,k);
    }
    const [x,y]=toward(cam,p,passer,.38);
    // A pass arriving in depth comes around a shoulder, never through the head.
    const open=ramp(.54,.82,-facing(cam,p).depth);
    k.x=x+(k.side*20.5-x)*open;
    k.y=-45.1+.1*y;
    k.lean=a.lean*a.dir;
  } else if (!k?.flight || p.index!==s.owner || k.receiver!==p.index || k.id!==p.id ||
      p.pose!=='Pass_Intercept' || (a.action!=='dribble' && a.action!=='catch') ||
      a.ballX==null || a.ballY==null) return;

  const t=s.live-k.start-k.span;
  if (t>.27) {
    // Use a confirmed shot cue to take up the slack on the high dribble.
    // Live input without a cue starts its transfer on the gather itself.
    const cue=t<.34 && k.outlet && a.action==='dribble' && a.view==='back' &&
      p.actionId===Action.Walk && p.actionAge<.064 ? inMotion(s,p.index) : undefined;
    if (cue?.next!==Action.ShotGather || cue.until==null || cue.until>.061 ||
        a.ballX==null || a.ballY==null || Math.abs(a.ballX)<29 || a.ballY>-35 || a.ballY<-50) return;
    k.at=s.live;
    const pull=ramp(.067,-.015,cue.until), side=Math.sign(a.ballX);
    const dx=-11.5*side*pull, dy=-3.8*pull;
    const ballX=a.ballX+dx,ballY=a.ballY+dy;
    const pose={...a,ballX,ballY};
    const palm=side>0 ? a.rear : a.front;
    const angle=Math.atan2(palm[3]-a.ballY,(palm[2]-a.ballX)*side)+1.24*pull;
    const arm:Arm=[palm[0]+dx*.14,palm[1]+dy*.41,ballX+side*7.6*Math.cos(angle),
      ballY+7.6*Math.sin(angle),palm[4],palm[5]];
    if (side>0) pose.rear=arm;
    else pose.front=arm;
    rememberReceiptTurn(cam,p,s,cue.until,pose,ballX,ballY);
    bindGrip(cam,p,pose,[ballX,ballY]);
    return pose;
  }
  k.at=s.live;
  const load=ramp(-k.span,-.029,t), settle=ramp(0,.17,t), release=ramp(.18,.27,t);
  const pose=driveBody(a,k.lean,1-settle);
  catchStep(cam,p,k,t,pose);
  // On an incoming depth pass the simulated endpoint can be on the
  // opposite shoulder. Turn the glance to the painted pocket as it opens.
  if (a.view==='back' && t<.1) pose.gaze={side:.57*Math.sign(k.x)*a.dir*ramp(-.12,-.02,t),depth:-.87};
  const sign=Math.sign(a.ballX??0)||1;
  const fromX=k.x*a.dir/(1+.6*a.squish), fromY=k.y/(1-a.squish);
  const bx=fromX+(sign*26-fromX)*settle;
  const by=fromY+(-42-fromY)*settle;
  // Start the cradle on the same arc used by leadRetreat. Bound the
  // reach before contact so the hands wait for a distant ball.
  let gx=bx,gy=by;
  if (t<0 && k.flight) {
    const from=cam.project(...k.flight.from), h=Math.min(1,-t/k.flight.span)**1.45;
    const aim=cam.project(p.x-p.vx*t,p.y-p.vy*t,p.z);
    const guide=ramp(-.101,-.044,t);
    const dx=((from.x-aim.x)*h+(aim.x-a.x))*a.dir/a.scale-h*fromX;
    const dy=((from.y-aim.y)*h+(aim.y-a.y))/a.scale-h*fromY;
    gx+=Math.max(-8,Math.min(8,dx))*guide;
    gy+=Math.max(-4,Math.min(4,dy))*guide;
  }
  // CatchBall can briefly return after the drive hand has rolled over
  // this receipt. Keep the established high dribble and let the guide
  // leave once, including through those last samples of the same catch.
  if (!reaching && t>.13 && a.action==='dribble' && a.ballX!=null && a.ballY!=null &&
      Math.abs(a.ballX)>26 && Math.abs(a.ballY+42)<8) k.outlet={x:a.ballX,y:a.ballY,squish:a.squish};
  const peel=!reaching && k.outlet && Math.sign(k.outlet.x)===sign ? k.outlet : undefined;
  if (peel) {
    if (a.action==='catch') {
      pose.action='dribble';
      pose.transfer=false;
      pose.squish=peel.squish;
    }
    gx+=(peel.x-gx)*release;
    gy+=(peel.y-gy)*release;
  }
  const roll=1-ramp(.032,.138,t), reach=load*(1-(peel ? ramp(.242,.27,t) : release));
  // The ball-side wrist rolls over the top as the guide peels away.
  const hand=(side:-1|1):Arm=>{
    const angle=side===sign ? settle*1.38 : 0;
    const outer=side*k.x*pose.dir>0;
    const grasp=angle+(outer?-.57:.5)*roll+(peel && side===sign ? .94*release : 0);
    const guide=peel && side!==sign ? ramp(.166,.314,t) : 0;
    const grip=offer(pose,joint,side,gx+side*(7.35*Math.cos(grasp)+11*guide),gy-7.35*Math.sin(grasp)-3.3*guide,reach);
    const wrap=reach*roll;
    const [sx,sy]=joint(pose,side*8.6,-22);
    const targetX=outer ? sx+(gx-sx)*.39+1-2.2*ramp(-.04,.04,t) : sx+(gx-sx)*.45;
    const targetY=outer ? sy+14.5 : sy+13;
    grip[0]+=wrap*(targetX-grip[0]);
    grip[1]+=wrap*(targetY-grip[1]);
    return grip;
  };
  pose.front=hand(-1); pose.rear=hand(1);
  if (pose.view==='back' && k.x*a.dir>0 && t<.10) {
    nearCatchArm.add(pose.rear);
    pose.transfer=true;
  }
  if (a.ballX!=null && a.ballY!=null && !reaching) {
    pose.ballX=peel ? gx : bx+(a.ballX-bx)*release;
    pose.ballY=peel ? gy : by+(a.ballY-by)*release;
    if (pose.view==='back') pose.postDepth=Math.abs(pose.ballX)<18?'behind':'front';
    bindGrip(cam,p,pose,[pose.ballX,pose.ballY]);
  }
  return pose;
}

// A short or pressured whip can use the generic 46-unit chest-pass offset.
// Give the first free drawing the direction of the push and remove the
// correction before the catch. Never bind the free ball to a future owner.
export function deliveryPoint(cam: CourtCamera, s: MatchState, b: ProjectedPoint, floor?: ProjectedPoint) {
  leadRetreat(cam,s,b,floor);
  const p=s.players[s.owner], peer=p && s.players[p.actionPartner];
  const t=s.playElapsed, duration=s.playDuration;
  if (s.phase!==PlayPhase.Pass || !p || !peer || p.team!==peer.team || interrupted(s) ||
      s.actor!==s.owner || p.actionId!==Action.PassChest || (p.pose!=='OB_Pass_Chest' && p.pose!=='OB_Pass_Whip') ||
      !(p.actionFlags & WebActionFlags.ReleasePassed) || !grounded(p) || peer.stun || peer.down ||
      t==null || duration==null || t<=0 || t>=duration) {
    pockets.delete(cam);
    return;
  }
  let k=pockets.get(cam);
  if (!k || !matches(k,cam,p,peer)) {
    // A quick outlet can release directly from the last dribble. Only
    // use the observed hand of this owner in the immediately prior action.
    const q=pickups(cam,p).value;
    if (!q?.dribble || q.serial+1!==p.actionSerial || q.mode!==cam.getCameraMode() ||
        t>.043 || s.live<=q.at || s.live-q.at>.043 || Math.abs(q.x)>37 || q.y>-16 || q.y< -65) return;
    k={mode:q.mode,owner:p.index,id:p.id,serial:p.actionSerial,peer:peer.index,receiver:peer.id,
      live:q.at,x:q.x,y:q.y,back:q.back,lean:q.lean};
    pockets.set(cam,k);
  }
  if (s.live<=k.live) return;
  if (!k.launch) {
    const dt=s.live-k.live;
    if (dt>.043 || t>.043 || duration-t<.075) return;
    const raw=cam.project(s.ballX,s.ballY,s.ballZ);
    if (Math.hypot(b.x-raw.x,b.y-raw.y)<.01) return;
    const root=cam.project(p.x,p.y,p.z), scale=root.scale*actorScale(p);
    const x=(b.x-root.x)/scale-k.x, y=(b.y-root.y)/scale-k.y;
    if (Math.hypot(x,y)<14) return;
    // With no windup after a low bounce the palm must first lift over
    // the ball. The chest-height push follows the teammate immediately.
    const low=ramp(-33,-18,k.y);
    const [fx,fy]=toward(cam,p,peer,(.255-.18*low)*60*dt);
    // A low dribble already held outside the shoulder has less reach
    // left to give. Keep the ball just beyond the pushing fingertips.
    const reach=1-.6*ramp(23,31,Math.sign(fx)*k.x)*ramp(-46,-34,k.y);
    const lift=2.8+.25*Math.max(0,k.y+45)+4*low;
    // When the fingertips point away, the heel of the palm stays low
    // behind the jersey for the first drawing of the extension.
    const push=1-.34*ramp(3,6,-fy)*ramp(-34,-45,k.y);
    k.launch={start:t,span:Math.min(.14,duration-t-.034),dx:reach*push*fx-x,dy:push*(fy-lift)-y,at:s.live,vx:0,vy:0,across:0};
  }
  const f=k.launch;
  if (s.live<f.at || s.live-f.at>.071 || t<f.start) {
    pockets.delete(cam);
    return;
  }
  if (t<f.start+f.span) {
    // The underlying flight is already moving. Start the correction
    // with zero slope so the ball does not accelerate twice on release.
    const u=(t-f.start)/f.span;
    const weight=1-u+u*(1-u)**2;
    const scale=cam.project(p.x,p.y,p.z).scale*actorScale(p);
    b.x+=f.dx*scale*weight;
    b.y+=f.dy*scale*weight;
  }
  if (f.ball && s.live>f.at) {
    const dt=60*(s.live-f.at);
    const vx=(b.x-f.ball[0])/dt;
    f.across=vx*f.vx>0 ? Math.min(Math.abs(vx),Math.abs(f.vx)) : 0;
    f.vx=vx;
    f.vy=(b.y-f.ball[1])/dt;
  }
  f.at=s.live;
  f.ball=[b.x,b.y];
}

// A high ball in depth can sort across the back of either player's head.
// Hide it behind that one player. Intervening defenders retain their marker.
export function deliveryBehind(cam: CourtCamera, s: MatchState) {
  const retreat=retreating.get(cam);
  if (retreat?.flight && retreat.mode===cam.getCameraMode() && s.phase===PlayPhase.Pass &&
      retreat.sender===s.owner && s.live>=retreat.at && s.live-retreat.at<.05 && !interrupted(s)) {
    const q=s.players[retreat.receiver];
    if (q?.actionSerial===retreat.serial && q.id===retreat.id && facing(cam,q).depth<-.52) return q;
  }
  const k=pockets.get(cam);
  if (k?.launch?.at!==s.live || s.phase!==PlayPhase.Pass || interrupted(s)) return;
  const p=s.players[s.owner],peer=p && s.players[p.actionPartner];
  if (!p || !peer || !matches(k,cam,p,peer)) return;
  const depth=cam.getDepth(peer.x,peer.y,0)-cam.getDepth(p.x,p.y,0);
  if (depth>0 && peer.actionId===Action.CatchBall && peer.actionPartner===p.index &&
      (s.playDuration??1)-(s.playElapsed??0)<.055 && facing(cam,peer).depth<-.56) return peer;
  if (k.back && depth<-.24 && s.live-k.live<.14) return p;
}

// The elbow drops underneath the reaching hand. Keep the lateral guide
// even when wrist and shoulder nearly coincide along the viewing ray.
function offer(a: Pose, joint: Joint, side: -1|1, x: number, y: number, w: number, flick=false): Arm {
  const arm=side<0 ? a.front : a.rear;
  const [sx,sy]=joint(a,side*8.6,-22);
  const dx=x-sx,dy=y-sy,d=Math.hypot(dx,dy);
  const u=Math.min(1,30.8/Math.max(.01,d));
  const wx=sx+dx*u,wy=sy+dy*u;
  const fold=1-ramp(12,31,d);
  const ex=(sx+wx)*.5+side*(2+4*fold);
  const ey=(sy+wy)*.5+3+8*fold;
  return [arm[0]+(ex-arm[0])*w,arm[1]+(ey-arm[1])*w,
    arm[2]+(wx-arm[2])*w,arm[3]+(wy-arm[3])*w,flick?'flick':'open',arm[5]];
}

function driveBody(a:Pose, x:number, blend:number): Pose {
  const turn=blend*(x*a.dir-a.lean);
  return {...a,lean:a.lean+turn,tilt:a.tilt-.34*turn,density:0};
}

function push(cam:CourtCamera,p:PlayerState,s:MatchState,a:Pose,joint:Joint) {
  const peer=s.players[p.actionPartner];
  const whip=p.pose==='OB_Pass_Whip';
  if (!peer || peer.team!==p.team || peer.down || peer.stun || (!whip && p.pose!=='OB_Pass_Chest')) return;
  if (s.phase===PlayPhase.Carry && p.index===s.owner && a.action==='gather' &&
      !(p.actionFlags & WebActionFlags.ReleasePassed)) {
    const b=ballPoint(cam,s),root=cam.project(p.x,p.y,p.z);
    const k=root.scale*actorScale(p);
    let x=(b.x-root.x)/k,y=(b.y-root.y)/k;
    if (Math.abs(x)>37 || y>-29 || y< -73) return;
    const mode=cam.getCameraMode();
    const pocket:Pocket={mode, owner:p.index, id:p.id, serial:p.actionSerial,
      peer:peer.index,receiver:peer.id,live:s.live,x,y,back:a.view==='back',lean:a.lean*a.dir};
    pockets.set(cam,pocket);
    if (a.outletArms || a.postDepth) return;
    const slot=pickups(cam,p), prior=slot.value;
    const last=prior && prior.mode===mode && prior.at<=s.live && s.live-prior.at<.043 &&
      (prior.serial===p.actionSerial || prior.serial+1===p.actionSerial) ? prior : undefined;
    // A four-drawing whip can share the same pickup. Only take over an
    // unbound gather that skips the rising ball. Keep its final grip.
    if (whip && (!last || a.ballX!=null || p.actionSpan<.48 || p.actionAge>.075 ||
        (last.dribble && Math.hypot(x-last.x,y-last.y)<13.4))) return;
    const dt=last ? (s.live-last.at)*60 : 1;
    const liftBall=!whip || p.actionAge<.043;
    if (last && liftBall) {
      // A low final bounce can leave just two drawings to find the chest.
      // Let the receiving palm travel up with it, keeping the guide free.
      const dx=x-last.x,dy=y-last.y;
      const step=whip ? 13.4+7*ramp(-31,-5,last.y) : 13.4;
      const t=Math.min(1,dt*step/Math.max(.01,Math.hypot(dx,dy)));
      x=pocket.x=last.x+dx*t;
      y=pocket.y=last.y+dy*t;
    }
    const [aim]=toward(cam,p,peer,.4);
    a=driveBody(a,.011*aim,ramp(.012,.085,p.actionAge));
    if (last) a=driveBody(a,last.lean+Math.max(-.108*dt,Math.min(.108*dt,a.lean*a.dir-last.lean)),1);
    pocket.lean=a.lean*a.dir;
    const bx=(root.x+x*k-a.x)*a.dir/(a.scale*(1+.6*a.squish)),by=(root.y+y*k-a.y)/(a.scale*(1-a.squish));
    const hand=last?.hand || Math.sign(x) || a.dir;
    const cup=(side:-1|1)=>{
      const guide=hand!==side*a.dir;
      const low=ramp(-44,-25,by);
      let wx=bx+side*(6.6-(guide?0:4*low)),wy=by+1.5-7*low;
      if (guide && last) {
        const dx=wx-last.guide[0]*a.dir,dy=wy-last.guide[1];
        const t=Math.min(1,dt*7.2/Math.max(.01,Math.hypot(dx,dy)));
        wx=last.guide[0]*a.dir+dx*t;
        wy=last.guide[1]+dy*t;
      }
      return offer(a,joint,side,wx,wy,1);
    };
    const drawing={...a,ballX:bx,ballY:by,front:cup(-1),rear:cup(1)};
    const guide=hand*a.dir>0 ? drawing.front : drawing.rear;
    slot.value={mode,at:s.live,serial:p.actionSerial,hand,x,y,lean:pocket.lean,back:pocket.back,dribble:false,
      guide:[guide[2]*a.dir,guide[3]]};
    if (liftBall) bindGrip(cam,p,drawing,[bx,by]);
    return drawing;
  }
  const k=pockets.get(cam);
  if (a.action!=='pass') return;
  if (!k || !matches(k,cam,p,peer)) {
    // A drive exit can own the entire pickup and release. Leave its
    // wrists and ball alone as the rear view crosses the passing lane.
    const age=s.playElapsed, span=s.playDuration;
    if (whip || a.view!=='back' || a.outletArms || a.postDepth || s.phase!==PlayPhase.Pass ||
        p.index!==s.owner || !age || !span) return;
    const weight=ramp(-.32,-.77,facing(cam,p).depth)*(1-ramp(.14,.26,age*Math.max(1,.26/span)));
    if (!weight) return;
    const [aim]=toward(cam,p,peer,.4);
    return driveBody(a,.016*aim*ramp(0,.06,age),weight);
  }
  if (!k.launch) return;
  const age=s.live-k.live;
  if (age<=0 || age>=.38) return;
  const u=ramp(0,.06,age), w=1-ramp(.085,.205,age);
  const [dx,dy]=toward(cam,p,peer,.18+.28*u);
  const [aim]=toward(cam,p,peer,.4);
  const body=driveBody(a,k.lean+(.016*aim-k.lean)*u,1-ramp(.15,.38,age));
  if (!w) return body;
  const lift=2.1+3*u+Math.max(0,k.y+45)*ramp(0,.085,age);
  const hand=(side:-1|1)=>{
    const guide=whip && side*a.dir*dx<0;
    return offer(body,joint,side,(k.x+dx)*a.dir+side*6.3,k.y+dy-lift,guide ? .27*w : w,!guide && age<.116);
  };
  return {...body,front:hand(-1),rear:hand(1)};
}

// Across a moving chest the last free ball can travel a whole palm in
// one frame, even when the pass looks slow relative to the camera.
type Approach = { live:number; dir:number; x:number; y:number; dx:number };
function catchAcross(cam:CourtCamera,p:PlayerState,a:Pose,joint:Joint,start:Approach,live:number) {
  if (a.ballX==null || a.ballY==null || a.ballX<=0 || start.dx<=6 ||
      start.x<=-12 || start.x>=6 || start.y>=-38) return;
  const t=(live-start.live)*60;
  if (t<=0 || t>=14) return;
  // Brake into a pocket beside the ribs. Hold the pressure stance below
  // the shoulders, then yield both palms to the original outlet together.
  const travel=Math.min(4,t);
  const x=(start.x+Math.min(9.4,start.dx)*travel*(1-travel/8))/(1+.6*a.squish);
  const y=start.y/(1-a.squish);
  const bx=x+(a.ballX-x)*ramp(5,14,t);
  const by=y+(a.ballY-y)*ramp(.2,8,t);
  const brace=ramp(.2,6,t)*(1-ramp(6,11,t));
  const pose:Pose={...a,ballX:bx,ballY:by,postDepth:'front',profileSleeve:true,
    lean:a.lean+.233*brace,tilt:a.tilt-.076*brace};
  // The far hand folds behind the ball. Its fingertips appear beside
  // the seam without extending the wrist beyond the rim of the disc.
  const roll=1-ramp(1,4.5,t);
  pose.front=offer(pose,joint,-1,bx-6.4,by-1.5*roll,1-ramp(8.5,14,t));
  pose.rear=offer(pose,joint,1,bx+1.65*roll,by-2.55-1.95*roll,1-ramp(6.5,14,t));
  bindGrip(cam,p,pose,[bx,by]);
  return pose;
}

const receivers=motionHistory<{mode:ReturnType<CourtCamera['getCameraMode']>; serial:number; at:number;
  sender:number; source:string; lean:number; approach?:Approach}>();

// The last dribble crosses both hands before this stationary bounce pass.
// Use the actual projected departure for the push. Rolling the guide around
// the upper seam leaves room for the sleeve to follow through underneath.
function crossPush(cam:CourtCamera,p:PlayerState,s:MatchState,a:Pose,joint:Joint,
  aim:number,t:number,cross:CrossExit) {
  if (s.owner!==p.index || t<.045 || Math.abs(aim)<7 || a.view==='side') return;
  const held=s.phase===PlayPhase.Carry && a.action==='gather' && !(p.actionFlags&WebActionFlags.ReleasePassed);
  const age=held ? 0 : s.playElapsed;
  if (age==null || age<0 || age>=.16 || (held && t>.081)) return;
  const b=held ? ballPoint(cam,s) : observedBounce(cam,p,s);
  const axis=Math.sign(aim)*a.dir;
  if (!b) {
    // The ball has left the projection window. Return only from a witnessed
    // push by this passer, never from a replay seek into the recovery.
    if (age<.06 || !cross.push || cross.push.peer!==p.actionPartner ||
        s.live<cross.push.at || s.live-cross.push.at>.085 || s.phase!==PlayPhase.Pass) return;
  } else if (!held) cross.push={at:s.live,peer:p.actionPartner};
  // Work along the throw so the same grip survives a change of end.
  const x=b ? (b.x-a.x)*a.dir*axis/(a.scale*(1+.6*a.squish)) : 0;
  const y=b ? (b.y-a.y)/(a.scale*(1-a.squish)) : 0;
  const rise=ramp(.047,.101,t), extend=ramp(.034,.052,age);
  const guide=.21+2.39*rise, palm=.7*rise;
  const blend=1-ramp(.066,.16,age), back=a.view==='back';
  if (age<.04) {
    // These sockets guide the painted fingers only. Flight owns the ball.
    a.liveGather=true;
    a.ballX=axis*x;
    a.ballY=y;
  }
  const arm=(side:-1|1):Arm=>{
    const ref=side<0?a.front:a.rear, drive=side*axis<0;
    const r=drive ? -7.4 : 7.4, angle=drive ? palm : guide;
    let wx=x+r*Math.cos(angle), wy=y-r*Math.sin(angle);
    wx+=((drive?21:33)-wx)*extend;
    wy+=((drive?-40:-48)-(back?5:0)-wy)*extend;
    const [sx,sy]=joint(a,side*8.6,-22);
    const ex=drive ? sx+.43*(axis*wx-sx)-axis*(3.7-2*rise)
      : sx+axis*(5-10*ramp(.041,.078,t)+13*ramp(.014,.055,age));
    const ey=sy+(drive ? 13.4-3*rise : 11.2-6*rise-2*extend);
    const ret:Arm=[ex,ey,axis*wx,wy,!drive&&back?'flick':'open',ref[5]];
    for (const j of [0,1,2,3] as const) ret[j]=ref[j]+(ret[j]-ref[j])*blend;
    return ret;
  };
  a.front=arm(-1);
  a.rear=arm(1);
  // In depth the forearm points into the lens. Rotate the palm toward
  // the lane while the fingers still touch the upper seam.
  if (back) a.wristTurn=1.5*ramp(-.006,.024,age)*(1-ramp(.033,.071,age));
  return a;
}

interface CrossExit { at:number; mode:Pocket['mode']; serial:number; push?:{at:number; peer:number} }
const crossExits=motionHistory<CrossExit>();

// A stationary crossover can exit through one normal dribble sample into
// a bounce pass. The side and front keys have opposite signs for the lean.
// Turn the shoulders through the passing lane over the existing shoe plant.
function bouncePickup(cam:CourtCamera,p:PlayerState,s:MatchState,a:Pose,joint:Joint) {
  if (p.pose!=='Pass_Bounce' || (a.action!=='gather' && a.action!=='pass')) return;
  const cross=crossExits(cam,p).value, prior=pickups(cam,p).value, peer=s.players[p.actionPartner];
  if (!cross || !prior?.dribble || !peer || peer.team!==p.team || peer.stun || peer.down ||
      cross.mode!==cam.getCameraMode() || prior.mode!==cross.mode || prior.serial!==cross.serial ||
      p.actionSerial!==prior.serial+1 || prior.at<=cross.at || prior.at-cross.at>.045 ||
      Math.hypot(p.vx,p.vy)>.65) return;
  const t=s.live-prior.at;
  if (t<=0 || t>=.42) return;
  const [aim]=toward(cam,p,peer,.4);
  const lean=prior.lean+(.019*aim-prior.lean)*ramp(0,.115,t);
  const drawing=driveBody(a,lean,1-ramp(.14,.42,t));
  const push=crossPush(cam,p,s,drawing,joint,aim,t,cross);
  if (push) return push;
  if (t<.025 && a.view==='side') {
    const turn=ramp(.15,.34,facing(cam,p).depth);
    // Shorten the profile bend toward the loaded ankle before the frontal
    // drawing. Leave the foot, hip and final ground-knee projection intact.
    const plant=(leg:Leg,side:number):Leg=>{
      if (leg[3]<-6 || (leg[0]-leg[2])*side<=0) return leg;
      return [leg[0]+turn*(leg[2]-leg[0]),leg[1],leg[2],leg[3],leg[4]];
    };
    drawing.left=plant(a.left,-1);
    drawing.right=plant(a.right,1);
  }
  // A pickup may change hands as the stance squares. Carry the attached
  // ball across the shirt over the first two preparation drawings. The
  // final socket and the dedicated bounce effect keep their own path.
  if (t<.045 && a.action==='gather' && s.phase===PlayPhase.Carry && p.index===s.owner &&
      !(p.actionFlags & WebActionFlags.ReleasePassed)) {
    const b=ballPoint(cam,s);
    const x=a.ballX ?? (b.x-a.x)*a.dir/(a.scale*(1+.6*a.squish));
    const by=a.ballY ?? (b.y-a.y)/(a.scale*(1-a.squish));
    const start=prior.x*a.dir/(1+.6*a.squish), step=7.4*60*t;
    const skip=Math.abs(x-start)>step;
    if (skip || a.view!=='back') {
      const bx=skip ? start+Math.sign(x-start)*step : x;
      // Come down from the top of the dribble to the sides of the ball.
      const wrap=a.view==='back' ? 0 : ramp(.016,.038,t);
      const hold=(side:-1|1)=>{
        const width=side*a.dir===prior.hand ? 6.6+wrap : 10.2-2*ramp(.016,.034,t);
        return offer(drawing,joint,side,bx+side*width,by-3.8+4*wrap,1);
      };
      drawing.ballX=bx;
      drawing.ballY=by;
      drawing.front=hold(-1);
      drawing.rear=hold(1);
      if (skip) bindGrip(cam,p,drawing,[bx,by]);
      return drawing;
    }
  }
  const follow=(side:-1|1):Arm=>{
    const arm=side<0 ? a.front : a.rear;
    const [sx,sy]=joint(a,side*8.6,-22),[ux,uy]=joint(drawing,side*8.6,-22);
    // The off hand can still be protecting the dribble on the first
    // drawing. Close it from the same side while the active wrist stays put.
    const guide=t<.045 && a.ballX!=null && a.postDepth && side*a.dir!==prior.hand;
    const dx=guide ? .5*(prior.guide[0]*a.dir-arm[2]) : 0;
    return [arm[0]+.5*(ux-sx+dx),arm[1]+.5*(uy-sy),arm[2]+dx,arm[3],arm[4],arm[5]];
  };
  drawing.front=follow(-1);
  drawing.rear=follow(1);
  return drawing;
}

// A body turn during a running chest pass can swap the drawing slots
// while the same heel is loaded. Only intervene when a short cross-feed
// projects an incoming ankle onto or beyond its own knee.
const chestSteps=motionHistory<{mode:Pocket['mode']; at:number; source:string; serial:number;
  side:number; heel?:Point}>();
function chestStride(cam:CourtCamera,p:PlayerState,sender:PlayerState,a:Pose,live:number): Pose | undefined {
  if (a.view!=='back' || !a.illustrated || (a.action!=='run' && a.action!=='catch') ||
      sender.actionId!==Action.PassChest || sender.actionPartner!==p.index ||
      (sender.pose!=='OB_Pass_Chest' && sender.pose!=='OB_Pass_Whip')) return;
  const t=sender.actionAge;
  if (t>=.38) return;
  const v=cam.lens.matrixWorld.elements, speed=Math.max(1,Math.hypot(p.vx,p.vy));
  const across=(v[0]*p.vx+v[2]*p.vy)/speed;
  const state=chestSteps(cam,p), mode=cam.getCameraMode();
  let k=state.value;
  if (!k || k.mode!==mode || k.source!==sender.id || k.serial!==sender.actionSerial ||
      live<k.at || live-k.at>.06) {
    const dx=sender.x-p.x,dy=sender.y-p.y;
    // A nearby handoff also tucks a heel for one beat. Only brace across
    // the running lane when the pass spans more than a running step.
    if (t>.09 || v[8]*p.vx+v[10]*p.vy>-3.5 || Math.abs(across)>.32 ||
        Math.abs(dx*p.vy-dy*p.vx)<speed*1.3 || dx*dx+dy*dy>7.84 ||
        Math.abs(dx*p.vx+dy*p.vy)>speed*1.3) return;
    const left=a.left[3]-a.left[1],right=a.right[3]-a.right[1];
    if (Math.min(left,right)>3 || Math.max(left,right)<12) return;
    k=state.value={mode,source:sender.id,serial:sender.actionSerial,at:live,side:left<right?-a.dir:a.dir};
  }
  k.at=live;
  // Reach for the floor ahead of the center of mass. Hold that court
  // point until toe-off, then bring the other foot through into the stop.
  const over=Math.max(-.041,Math.min(.046,.163-t));
  const ahead:Point=[p.x+p.vx*over,p.y+p.vy*over];
  if (t>=.115 && t<=.18 && !k.heel) k.heel=ahead;
  const root=cam.project(p.x,p.y), plant=cam.project(...(k.heel??ahead));
  const set=ramp(0,.082,t), off=ramp(.193,.292,t);
  const hip=illustratedHipSocket(a,a.illustrated), pass=ramp(.08,.25,t), land=ramp(.216,.315,t);
  const w=set*(1-ramp(.26,.38,t))*ramp(.59,.33,Math.abs(across));
  if (!w) return;
  const mix=(x:number,y:number)=>x+w*(y-x);
  const bearing=k.side*a.dir;
  const step=(side:number,leg:Leg):Leg=>{
    const load=side===bearing;
    const floor=load ? set*Math.min(5,(plant.y-root.y)/a.scale)*(1-off) : 4-11*pass+4*land;
    const lift=load ? 0 : (22-7*set-9*pass)*(1-land);
    const toe=side*(6.8+.95*pass)+a.dir*(load ? (plant.x-root.x)/a.scale*set*(1-off) : across*(-8+13*pass));
    const kx=(side*hip+toe)*.5+a.dir*across*3.2;
    const ky=a.hip+1+(floor-lift-7-a.hip)*(load ? .45 : .36);
    const x=mix(leg[2],toe);
    // The runner's old ground plane already includes its depth stagger.
    const begin=(load ? 0 : -19)*(1-set)+(leg[3]+5.8)*set;
    const y=mix(begin,floor-lift);
    const rise=mix(Math.max(0,-begin),lift);
    const result:Leg=[mix(leg[0],kx),mix(leg[1],ky),x,y-5.8,mix(leg[4],load ? 0 : .19*(1-land))];
    turnFeet.set(result,{x,floor:y+rise,lift:rise,width:6.2});
    return result;
  };
  return {...a,left:step(-1,a.left),right:step(1,a.right)};
}

export function receiveFlow(cam:CourtCamera,p:PlayerState,s:MatchState,a:Pose,joint:Joint): Pose | undefined {
  if (!a.illustrated || p.team!==s.team || interrupted(s) ||
      (s.phase!==PlayPhase.Carry && s.phase!==PlayPhase.Pass)) return;
  const held=p.index===s.owner;
  if (held && s.phase===PlayPhase.Carry && a.action==='cross' && p.actionId===Action.Dribble)
    crossExits(cam,p).value={at:s.live,mode:cam.getCameraMode(),serial:p.actionSerial};
  if (!grounded(p)) return;
  const retreat=catchRetreat(cam,p,s,a,joint);
  if (retreat) return retreat;
  if (s.phase===PlayPhase.Pass && !held) {
    const sender=s.players[s.owner];
    if (sender?.pose==='OB_Pass_Baseball' && sender.actionPartner===p.index &&
        (s.playDuration??0)>.39 && (a.action==='run' || a.action==='idle') &&
        p.vx*p.vx+p.vy*p.vy<4.7 && (sender.x-p.x)*p.faceX+(sender.y-p.y)*p.faceY>=4) {
      const turn={...a,density:0};
      if (receiveTurn(cam,p,turn)) return turn;
    }
  }
  if (p.actionId===Action.PassBounce) return bouncePickup(cam,p,s,a,joint);
  if (held && s.phase===PlayPhase.Carry && a.ballX!=null && a.ballY!=null &&
      (a.action==='dribble' || a.action==='cross' ||
       (p.actionId===Action.PassChest && a.action==='gather' && p.pose!=='OB_Pass_Chest'))) {
    const hand=(a.dribbleSide || Math.sign(a.ballX) || 1)*a.dir;
    const guide=hand*a.dir>0 ? a.front : a.rear;
    pickups(cam,p).value={mode:cam.getCameraMode(),at:s.live,serial:p.actionSerial,hand,back:a.view==='back',dribble:a.action==='dribble',
      x:a.ballX*a.dir*(1+.6*a.squish),y:a.ballY*(1-a.squish),lean:a.lean*a.dir,guide:[guide[2]*a.dir,guide[3]]};
    if (p.pose!=='OB_Pass_Whip') return;
  }
  if (p.actionId===Action.PassChest) return push(cam,p,s,a,joint);
  const sender=s.players[held ? p.actionPartner : s.owner];
  if (!sender || sender.team!==p.team || sender.index===p.index) return;
  const step=chestStride(cam,p,sender,a,s.live);
  if (step) a=step;
  const catching=p.actionId===Action.CatchBall && a.action==='catch' && p.actionPartner===sender.index;
  const last=pockets.get(cam);
  const flight=last && matches(last,cam,sender,p) && last.launch?.at===s.live ? last.launch : undefined;
  const named=sender.actionId===Action.PassChest && sender.actionPartner===p.index &&
    (sender.pose==='OB_Pass_Chest' || (sender.pose==='OB_Pass_Whip' && !!flight));
  const cue=!held && !catching && (a.action==='run' || a.action==='idle') ? inMotion(s,p.index) : undefined;
  if (!named && !catching && cue?.next!==Action.CatchBall) return step;
  const slot=receivers(cam,p), old=slot.value;
  const remember=(lean:number,approach?:Approach)=>{ slot.value={mode:cam.getCameraMode(),serial:p.actionSerial,at:s.live,
    sender:sender.index,source:sender.id,lean,approach}; };
  const continued=old && old.mode===cam.getCameraMode() && old.sender===sender.index && old.source===sender.id &&
    s.live>=old.at && s.live-old.at<.043 && (old.serial===p.actionSerial ||
      (named && catching && !held && old.serial+1===p.actionSerial));
  if (!named && catching && !continued) return step;
  // A manual player has no tape. Open on the observed CatchBall there.
  const lead=named && cue?.next===Action.CatchBall && cue.until!=null ? ramp(.115,.008,cue.until) : 0;
  if (!catching && !lead) {
    remember(a.lean*a.dir);
    return step;
  }
  const speed=Math.hypot(p.vx,p.vy);
  const [x,y]=toward(cam,p,sender,.39);
  const v=cam.lens.matrixWorld.elements;
  const stride=(v[0]*p.vx+v[2]*p.vy)/Math.max(1.5,speed);
  const remain=(s.playDuration??0)-(s.playElapsed??0);
  // A front/profile key can reverse lean in a single tick. Keep the ribs
  // travelling over the same leg as the hands turn back toward the passer.
  const run=ramp(1.3,3.5,speed)*(catching ? 1-ramp(.76,.99,p.actionPhase) : lead);
  let drawing=driveBody(a,.28*stride+.004*x,run);
  // Brake the cut through the ribs. A known catch-and-shoot can begin
  // squaring now. On manual input use only two consecutive observations
  // of the ball travelling across the body into the forward hand.
  const crossing=flight && catching ? ramp(6.5,9,flight.across/a.scale) : 0;
  const next=catching ? inMotion(s,p.index) : undefined;
  const rise=next?.next===Action.ShotGather && next.until!=null ? ramp(.16,.012,next.until) : 0;
  if (crossing || rise) {
    const face=facing(cam,p).across, side=Math.sign(flight?.vx??0);
    const brake=crossing*ramp(.126,.006,remain)*ramp(.45,.88,side*face)*ramp(0,.24,-side*drawing.lean*a.dir);
    drawing=driveBody(drawing,.19*face,Math.max(rise,brake));
  }
  if (continued) {
    const step=6.5*(s.live-old.at);
    const lean=old.lean+Math.max(-step,Math.min(step,drawing.lean*a.dir-old.lean));
    drawing.tilt-=.34*(lean*a.dir-drawing.lean);
    drawing.lean=lean*a.dir;
  }
  // Only Nadège's rearward sideline catch uses the crossing cue. Leave
  // gathers and quick releases on their own clock, even under pressure.
  let approach=continued && old.approach?.dir===a.dir ? old.approach : undefined;
  if (catching && !rise && p.id==='nadege_pierre_louis' && cam.getCameraMode()==='sideline') {
    if (!held && flight?.ball && stride*a.dir<-.55 && speed>2.5 &&
        p.faceX*p.vx+p.faceY*p.vy<-.4*speed && flight.vx*a.dir>0) {
      const x=(flight.ball[0]-a.x)*a.dir/a.scale, y=(flight.ball[1]-a.y)/a.scale;
      const dt=approach ? (s.live-approach.live)*60 : 0;
      const dx=approach && dt>0 ? (x-approach.x)/dt : approach?.dx ?? 0;
      approach={x,y,dx,live:s.live,dir:a.dir};
    }
  } else approach=undefined;
  remember(drawing.lean*a.dir,approach);
  if (approach && held && s.phase===PlayPhase.Carry) {
    const pocket=catchAcross(cam,p,drawing,joint,approach,s.live);
    if (pocket) return pocket;
  }
  const w=held ? 0 : catching ? flight ? 1 : ramp(.023,.10,remain) : lead;
  if (!w && drawing.lean===a.lean) return step;
  // Only lead a sustained lateral pass by up to two drawings. A late
  // change of direction needs the nearer pocket, especially in depth.
  const close=flight && catching && !held ? 1-ramp(.008,.085+.04*crossing,remain) : 0;
  const advance=(v:number)=>Math.min(4,Math.max(-4,.5*v/a.scale));
  const ahead=flight ? (1-crossing)*advance(flight.vx)+crossing*flight.vx/a.scale*Math.min(2,remain*60+.32) : 0;
  const follow=approach && approach.dx>6 && !held ? ramp(.107,.045,remain) : 0;
  const pocket=flight?.ball ? Math.min(21,Math.max(-21,((flight.ball[0]-a.x)/a.scale+ahead)*a.dir+5.2*follow)) : 0;
  const height=flight?.ball ? Math.min(-39,Math.max(-62,(flight.ball[1]-a.y)/a.scale+advance(flight.vy)-.25*follow)) : 0;
  const target=(side:-1|1): Arm=>{
    const limb=side<0 ? a.front : a.rear;
    const [sx,sy]=joint(a,side*8.6,-22), [ux,uy]=joint(drawing,side*8.6,-22);
    const ready:Arm=[limb[0]+(ux-sx)*.52,limb[1]+(uy-sy)*.52,limb[2],limb[3],limb[4],limb[5]];
    if (!w) return ready;
    const front=x*side*a.dir>0;
    const wx=(1-close)*(x*a.dir+side*(front?8:10)+.32*(ux-side*8.6))+close*(pocket+side*7.6);
    const wy=(1-close)*(drawing.hip-19+y*.55+(front?0:4))+close*height;
    return offer(drawing,joint,side,wx,wy,w);
  };
  drawing.front=target(-1);
  drawing.rear=target(1);
  if (!catching) drawing.isolated=true;
  return drawing;
}
