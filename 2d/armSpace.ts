import { keepArmDepth } from './runVisibility';
import { PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { Pose } from '../cartoonRig';
import type { Arm } from './body';
import { smoothStep as ramp } from './easing';
import { bodyView, segment as along, type Axis, type BodyView } from './playerProjection';
import { inMotion } from './anticipation';
import { pressurePose } from './postBalance';
import { contestGrip } from './contestStride';
import { brakingSwing, strideRight } from './strideTransfer';

// Forward, up and lateral directions at the athlete's place on the floor.
// The screen shoulder is the anchor of the jersey. Off centre, the viewing
// ray through it is different from the optical axis.
interface Frame extends BodyView {
  shuffle: number;
  sign: number;
  speed: number;
  stride: number;
  forward: number;
  reach: number;
  pressure: number;
  lead: number;
  ready: number;
  guarding: boolean;
  running: boolean;
  open: number;
  strike: number;
  rate: number;
  passing: number;
  exact: boolean;
  closing: boolean;
  follow: number;
}
const frames = new WeakMap<Pose, Frame>();
const clamp = (v:number) => Math.max(-1,Math.min(1,v));

export function armFrame(cam:CourtCamera, p:PlayerState, s:MatchState, a:Pose) {
  const cue=inMotion(s,p.index);
  const look=cue?.seconds && cue.next===undefined ? .32 : 0;
  const vx=p.vx+look*((cue?.vx??p.vx)-p.vx), vy=p.vy+look*((cue?.vy??p.vy)-p.vy);
  const speed=Math.hypot(vx,vy);
  const facing=(vx*p.faceX+vy*p.faceY)/Math.max(.25,speed);
  const stride=a.action==='run' && !a.special && a.poseAction==='run' && !a.isolated;
  const tracking=stride && facing<.25 && p.team!==s.team;
  const settling = a.action==='idle' && !a.special && !a.isolated && (brakingSwing.has(a) || !!a.turnLook);
  const running=(stride && !tracking) || settling;
  const guarding=(tracking || (a.action==='guard' && a.poseAction==='guard')) && p.team!==s.team &&
    !p.air && !p.down && !p.stun && !p.reach && !a.isolated && !a.postDepth &&
    s.phase!==PlayPhase.Final && !s.ultimate && !s.stop &&
    (!a.special || /^(Guard|DefenderRecover|DenyStance|Closeout)/.test(a.special));
  // A recovering defender can run across a shooter while watching the ball.
  // Keep the fist on the facing side while the defender backpedals.
  const along=running ? ramp(.55,3.6,speed)*ramp(.22,.92,facing)*.76 : 0;
  const u=(1-along)*p.faceX+along*vx/Math.max(.1,speed);
  const v=(1-along)*p.faceY+along*vy/Math.max(.1,speed);
  const size=a.scale/cam.project(p.x,p.y,p.z).scale;
  const basis=bodyView(cam,p,a.dir,size,22-a.hip,u,v);
  if (!basis) return;
  const n=Math.hypot(u,v), fx=u/n, fy=v/n;
  const target=s.players[s.owner];
  const bx=s.ballX-p.x, by=s.ballY-p.y;
  const separation=target?Math.hypot(target.x-p.x,target.y-p.y):8;
  const pressure=.33+.67*(1-ramp(1.1,4.3,separation));
  const lead=clamp((by*fx-bx*fy)*1.12+.23);
  const ready=target?Math.max(ramp(.02,.37,target.hold),target.lay?1:0):0;
  const closing=contestGrip(a);
  const exact=pressurePose(a) || a.clip==='ScreenRoll' || a.clip==='ScreenPop';
  const forward=clamp((vx*fx+vy*fy)/5.8);
  const reach=clamp((-vx*fy+vy*fx)/4.6);
  // A chase can involve a near-perpendicular sprint while watching the
  // ball. Only the ball-side arm probes. The other balances the stride.
  const shuffle=(tracking ? 1 : 0)*ramp(1.8,5.1,speed);
  frames.set(a,{...basis,shuffle,sign:(a.view==='back'?1:-1)*a.dir,
    speed,stride:brakingSwing.get(a)?.x??a.armStride??0,forward,reach,pressure,lead,ready,guarding,running,closing,exact,
    open:a.turnLook ? (a.profile ? 0 : 1)*(1-a.turnLook.weight)+a.turnLook.open*a.turnLook.weight : a.profile ? 0 : 1,strike:strideRight(a) ?? (a.view==='back'?1:-1)*a.dir,
    rate:brakingSwing.get(a)?.rate??a.armRate??0,
    passing:a.turnLook && a.turnLook.depth*(a.view==='back'?-1:1) < 0 ? -1 : 1,
    follow:a.action==='release' ? 1-ramp(.063,.216,s.playElapsed??p.actionAge) : 0 });
}

// The illustrated figure is about 80 units tall with 23 between the
// shoulder and hip centres. The rest lengths are fixed before projection.
// Compare Winter fig. 4.1 (0.186 H, 0.146 H and 0.288 H, respectively).
const upperLength = 14.5;
const foreLength = 11.9;

function place(view:Frame,sx:number,sy:number,upper:Axis,lower:Axis,a:Arm,open:boolean):Arm {
  const scale=view.distance/(view.distance-upper[2]);
  const end=view.distance/(view.distance-upper[2]-lower[2]);
  const ex=sx+upper[0]*scale,ey=sy+upper[1]*scale;
  const wx=sx+(upper[0]+lower[0])*end,wy=sy+(upper[1]+lower[1])*end;
  const arm:Arm=[ex,ey,wx,wy,open?'open':a[4],a[5]];
  if (lower[2]>0) Object.assign(arm,{palmForward:true});
  return arm;
}

function defense(view:Frame,l:number,sx:number,sy:number,a:Arm):Arm {
  // Preserve the stance's court-side read when the near and far sockets
  // exchange. A tracking run can arrive without a stance key.
  const read=(a as Arm & {guardRead?: {press:number; shade:number; lane:number;
    contain:number; ballHand:number; wave?:number; reach?:number; man:number; jam:number; high:number;
    ready:number; arc:number; stagger:number; leadMan:number; leadJam:number; leadHigh:number; leadReady:number; leadArc:number}}).guardRead;
  const press=read?.press ?? ramp(.46,.97,view.pressure);
  const side=l*(read?.shade ?? clamp(view.lead-.23));
  const probe=press*Math.max(0,side);
  const lane=Math.max(0,l*(read?.lane ?? 0));
  const contain=read?.contain ?? 0;
  const drive=Math.max(probe*(1-.55*contain),lane);
  const wide=contain*(.54-.46*l*(read?.ballHand ?? 0));
  const reach=read?.reach ?? wide, wave=read?.wave ?? 0;
  const rest=read ? press*(1-lane)*(1-ramp(.22,.76,contain)) : 0;
  const slide=l*view.reach*(1-.54*contain), swing=view.stride*l*view.sign;
  const back=view.shuffle*(1-.65*drive);
  // On a high rear view the lane can point straight down the viewing ray.
  // Let the reaching arm drop into that lane instead of folding over itself.
  const vertical=Math.max(.55,-view.up[1]);
  const slope=Math.max(0,-l*view.side[1])/vertical;
  const away=drive*Math.max(0,-view.f[1]-.92*l*view.side[1])/vertical
    + wide*(slope+.16*Math.max(0,-view.f[1])/vertical)
    + Math.max(.36,reach,wide)*Math.max(0,slope-.5);
  // A trailing elbow hangs clear of the shorts. Send only the chosen
  // hand forward and turn it out at the ribs when the lane opens.
  let lead=-.14+.12*press+.25*drive+.19*lane-.11*rest+.11*slide+.16*swing+back*(-.31+.52*swing);
  let height=-1+.12*drive+.22*lane+.31*reach+.11*wave-.48*away;
  let spread=.4+.1*press+.08*side+.13*slide+.24*lane+.43*reach+.06*wave+.1*rest;
  let forward=.21+.1*press+.44*drive+.12*lane-.34*rest+.08*view.forward+.12*swing+back*(.44+.28*swing);
  let lateral=l*(.46+.07*press+.1*side+.13*slide+.18*lane+.78*wide-.045*wave-.15*rest);
  let lift=-.98+.28*drive+.53*lane+.39*wide+.2*wave+.08*slide-1.13*away+back*(.46+.39*swing);
  if (read?.man) {
    // In close man coverage open both elbows. Bring just the threatened
    // hand in to jam a drive or up to meet a gather. The elbow leads.
    const man=read.man+(1-read.man)*(Math.abs(read.jam)+read.ready);
    // Filtering total and signed lift separately keeps the first
    // hand moving as its partner picks up the other shoulder.
    const jam=Math.max(0,l*read.jam), high=.5*(read.ready+l*read.high);
    const open=man+.24*(read.leadMan-man);
    const brace=Math.max(0,l*(read.jam+.24*(read.leadJam-read.jam)));
    const rise=high+.24*(.5*(read.leadReady+l*read.leadHigh)-high);
    const bias=l*read.ballHand;
    // Open away from the body between a low jam and a high read.
    const release=4*jam*high;
    lead+=open*(.07+.045*bias-lead)+.57*brace+.065*rise-.22*release;
    height+=open*(-.395-.055*bias+.08*wave-height)-.125*brace+.68*rise-.22*release;
    spread+=open*(1-spread)-.35*brace-.16*rise+.22*release;
    forward+=man*(.27+.05*bias-forward)+.8*jam+.02*high-.48*release;
    lift+=man*(.26-.045*bias+.13*wave-lift)-.44*jam+.79*high-.74*release;
    lateral+=l*(man*(1-l*lateral)-.53*jam-.54*high+.25*release);
    // When the lane runs into the lens, reach forward beyond the cheek.
    // Keep each hand's intended rise relative to the local vertical.
    const [x,y]=view.up, norm=Math.max(.25,x*x+y*y);
    const f=(view.f[0]*x+view.f[1]*y)/norm;
    const r=(view.side[0]*x+view.side[1]*y)/norm;
    const a=view.f[0]*y-view.f[1]*x,b=view.side[0]*y-view.side[1]*x;
    const span=Math.max(.01,Math.hypot(a,b)), profile=Math.abs(a)/span;
    const depth=ramp(.755,.995,profile), near=l*view.side[2], turn=ramp(.28,.90,profile);
    lead+=depth*((.68+.075*near)*(open-brace-rise)+.93*rise)+turn*.48*brace;
    forward+=depth*((.64+.115*near)*(man-jam-high)+.85*high)+turn*.32*jam;
    // In front three-quarter, let the near forearm clear the jersey.
    const across=ramp(.17,.67,near)*ramp(0,.4,view.f[2])*(1-depth);
    spread-=(turn*.205+.39*across)*brace;
    lateral-=l*(turn*.10+.45*across)*jam;
    // A direct line between the jam and a raised palm can pass straight
    // through the socket in projection. Sweep the elbow round that line.
    // Allow the lifting elbow to lead while the other hand comes down.
    // Ease out of the side view early enough to clear a turning shoulder.
    const change=4*high*(1-high)*(1+.7*(read.ready-high));
    const edge=ramp(.70,.82,profile)*ramp(.94,.87,profile)*ramp(0,.24,-l*a*b/(span*span));
    const trail=read.arc**3;
    const path=trail+ramp(0,.5,release)*(ramp(.2,.8,read.leadArc)-trail);
    const arc=change*(1.45*path-.45)*edge;
    // As the two hands exchange heights in profile, let one travel deeper.
    const trade=read.ready*(1-read.ready)+.22*(read.ready*read.ready-read.high*read.high);
    const pass=.52*ramp(.935,.995,profile)*near*read.man*read.stagger*ramp(0,.205,trade);
    lead+=.5*arc-pass;
    forward+=.64*arc-pass;
    spread-=.07*arc;
    lateral-=l*.14*arc;
    // Keep the outgoing palm up while the other hand takes its place.
    const exchange=.16*edge*(read.ready-Math.abs(read.high));
    height+=exchange;
    lift+=exchange;
    // A high sideline view can line the two palms up before profile.
    // Separate them in height with the slope of the shoulder line.
    const split=(.18+.5*Math.min(1.25,Math.abs(r)))*near;
    const pressure=Math.abs(read.jam);
    const stagger=depth*(split*(1-read.ready-pressure)+.49*pressure*ramp(.22,-.03,near*view.f[2]));
    height+=(turn*.15-depth*.245)*brace+stagger*(open-brace-rise);
    lift+=(turn*.19-depth*.245)*jam+stagger*(man-jam-high);
    // Drop a receding open hand through the turn. A raised hand clears
    // the cheek on the other side of the same arc.
    const top=ramp(.76,.04,Math.abs(lead*a+l*spread*b)/span);
    const tip=ramp(.75,.065,Math.abs(forward*a+lateral*b)/span);
    height-=open*(lead*f+l*spread*r)*.88+top*(.18*open-.59*rise+.35*Math.max(0,l*r)*(open-rise));
    lift-=man*(forward*f+lateral*r)*.85+.41*depth*(man-jam-high);
    lift-=tip*((.43+.25*tip*depth+.36*Math.max(0,forward*f+lateral*r))*(man-high)-.18*jam);
  }
  const upper=along(view,lead,height,l*spread,upperLength);
  if (!read && back>0) {
    // On a retreat the forward swing can project back up the triceps.
    // Resolve the receding part against this shoulder's local vertical,
    // keeping half the step's lift and the leading hand slightly higher.
    const [x,y]=view.up;
    const dx=forward*view.f[0]+lateral*view.side[0],dy=forward*view.f[1]+lateral*view.side[1];
    const rise=(dx*x+dy*y)/Math.max(.25,x*x+y*y);
    lift-=back*ramp(0,.65,rise)*Math.max(0,.5*lift+rise+1.1-.15*slide);
  }
  const lower=along(view,forward,lift,lateral,foreLength);
  const arm=keepArmDepth(place(view,sx,sy,upper,lower,a,true),view,l,upper,lower);
  if (!read) return arm;
  const fan=(read.man??0)-Math.max(0,l*(read.jam??0))-.45*((read.ready??0)+l*(read.high??0));
  const guardDrop=(1-Math.max(lane,.7*wide))*(1-(read.man??0))-fan;
  return Object.assign(arm,{guardDrop});
}

function run(view:Frame,l:number,sx:number,sy:number,a:Arm):Arm {
  const jog=ramp(.4,3.2,view.speed), fast=ramp(3.2,5.1,view.speed), sprint=ramp(5.1,8,view.speed);
  const swing=view.stride*l*view.strike, rate=view.rate*l*view.strike;
  // 35_17 and 127_08, relative to the shoulder. The elbow starts
  // back before the wrist. Keep the same arm through a sleeve exchange.
  const drive=(.62-.24*fast)*swing+(.78+.145*fast)*rate;
  // Into the lens the trailing elbow passes below the shoulder.
  // Going away, the leading hand recedes behind the triceps.
  // Off centre, the projected vertical tilts toward the vanishing
  // point. Resolve both axes against that same local vertical.
  const {f,up,side}=view;
  const pitch=Math.atan2(-f[0]*up[0]-f[1]*up[1],up[0]*up[0]+up[1]*up[1]);
  const across=f[0]*up[1]-f[1]*up[0], lane=side[0]*up[1]-side[1]*up[0];
  const depth=ramp(.32,.90,Math.abs(lane)/Math.max(.01,Math.hypot(across,lane)));
  // Carry the elbow far enough ahead of the turned ribs that an
  // advancing hand reads with its forearm, even on the far side.
  const carry=jog*(1-depth)*(.2+.16*fast)*ramp(-1,.55,drive);
  const lift=-.16-.24*jog-.28*fast+(.34+.21*fast+.13*sprint)*drive+carry
    +depth*Math.max(0,pitch)*ramp(.08,.93,-drive);
  // The returning forearm rolls in toward the chest. Its quicker
  // fold and longer release share the foot's clock.
  // In profile the descending and rising palms pass on different
  // arcs. Let their projected separation recede with the clavicles.
  const trail=.34*jog*(1-depth)*(.9*swing-.5*rate);
  const flex=(.34+.09*fast)*swing+(.28+.43*fast)*rate+trail;
  const follow=.24+1.14*jog-.31*fast+flex+.10*fast*(rate*rate-swing*swing+2*rate*swing)
    +jog*depth*(Math.min(0,pitch)-.33*ramp(.01,.22,-pitch))*ramp(-.85,.45,drive);
  const upper=along(view,Math.sin(lift),-Math.cos(lift),l*(.12+.07*swing+.02*rate),upperLength);
  const lower=along(view,Math.sin(follow),-Math.cos(follow),l*(.06-.24*jog-.24*swing-.19*rate),foreLength);
  return keepArmDepth(place(view,sx,sy,upper,lower,a,false),view,l,upper,lower);
}

// For authored contact the hand is the constraint. Keep the elbow on its
// side of the shoulder-wrist chord, even as the wrist moves into depth.
// This hand also drives the live grip. Keep its wrist fixed while the
// upper arm is fitted to the illustrated shoulder and the elbow turns.
export function hookWrist(a:Pose, far:boolean) {
  return a.clip==='HookShot' && (a.ballHand==='left' || a.ballHand==='right') &&
    far === ((a.ballHand==='left') === (a.view==='front'));
}

function reach(view:Frame,a:Pose,t:Arm,sx:number,sy:number,far:boolean):Arm {
  let ux=t[0]-sx,uy=t[1]-sy,vx=t[2]-t[0],vy=t[3]-t[1];
  let top=Math.hypot(ux,uy),fore=Math.hypot(vx,vy);
  let x=ux+vx,y=uy+vy,d=Math.hypot(x,y);
  const bx=a.shotPocket?.[0] ?? a.ballX, by=a.shotPocket?.[1] ?? a.ballY;
  const side=far?1:-1;
  const guided=bx!=null && by!=null && (a.dribbleSide===undefined || a.dribbleSide===side)
    ? 1-ramp(15,29,Math.hypot(t[2]-bx,t[3]-by)) : 0;
  // Pin the wrist to a grip, a seal, a live catch or an airborne target.
  // The free arm relaxes once the ball moves out of reach.
  const anchored=hookWrist(a,far) || (a.action==='catch' && bx!=null) || view.exact || !!a.shotPocket || !!a.liveGather || !!a.grip ||
    (!!a.outletArms && !a.transfer);
  if (!view.exact && !view.closing && (a.action==='block'||a.action==='contest') && !a.postDepth) {
    const other=far?a.front:a.rear;
    if (other[3]<t[3]-8 && t[3]>sy-8) {
      const l=(far?1:-1)*view.sign;
      return place(view,sx,sy,along(view,.04,-.87,l*.45,upperLength),along(view,.78,-.25,l*.31,foreLength),t,true);
    }
  }
  if (d<.01 || top<.01 || fore<.01) return t;
  // Recover depth along the direction of the upper arm. A side reach
  // can be full-length even in a rear view, e.g. across the passing lane.
  const reachAhead=ramp(.18,.86,Math.abs(view.f[2]))*ramp(.04,.76,Math.abs(view.f[0]));
  const line=Math.abs(view.f[0]*ux+view.f[1]*uy)/top;
  const forward=reachAhead*ramp(.18,.79,line);
  const elbowMax=upperLength*(1-.19*forward);
  const wristMax=foreLength*(1-.085*forward);
  if (top<=elbowMax && fore<=wristMax) return t;
  // Ease out of a grip as the bounce falls away. During a shot both
  // wrists carry through release before the arms recover.
  const support=anchored ? 1 : Math.max(guided,view.follow);
  if (support<1) {
    const u=1-(1-support)*Math.max(0,1-elbowMax/top);
    const v=1-(1-support)*Math.max(0,1-wristMax/fore);
    const ex=sx+ux*u,ey=sy+uy*u;
    t=Object.assign([...t] as Arm,t,{0:ex,1:ey,2:ex+vx*v,3:ey+vy*v});
    if (support<=0) return t;
    ux*=u; uy*=u; vx*=v; vy*=v; top*=u; fore*=v;
    x=ux+vx; y=uy+vy; d=Math.hypot(x,y);
  }
  // Keep contact fixed. The two reach discs may overlap in projection.
  // Use the point in their intersection nearest the authored elbow, so
  // folding through depth retains a bend instead of flattening onto the
  // straight shoulder-wrist line. Fully extended contacts take priority.
  const room=Math.max(0,d+.23-elbowMax-wristMax);
  const aLen=elbowMax+room*.445, bLen=wristMax+room*.555;
  if(top<=aLen && fore<=bLen) return t;
  const u=Math.min(1,aLen/top),v=Math.min(1,bLen/fore);
  let ex=ux*u,ey=uy*u;
  if ((x-ex)**2+(y-ey)**2>bLen*bLen+.0001) {
    ex=x-vx*v; ey=y-vy*v;
    if (ex*ex+ey*ey>aLen*aLen+.0001) {
      const span=(d*d+aLen*aLen-bLen*bLen)/(2*d);
      const bend=Math.sign(uy*x-ux*y)*Math.sqrt(Math.max(0,aLen*aLen-span*span));
      ex=(x*span-y*bend)/d; ey=(y*span+x*bend)/d;
    }
  }
  return Object.assign([...t] as Arm,t,{0:sx+ex,1:sy+ey});
}

export function freeStride(a:Pose, includeGuard=false) {
  const frame=frames.get(a);
  return !!frame && (frame.guarding ? includeGuard : frame.running) &&
    !frame.exact && !frame.closing && !a.grip && a.ballX===undefined;
}

export function stageArm(a:Pose,target:Arm,sx:number,sy:number,far:boolean):Arm {
  const view=frames.get(a);
  if(!view) return target;
  const l=(far?1:-1)*view.sign;
  if(!view.exact && !view.closing && !a.grip && a.ballX===undefined) {
    if(view.guarding)return defense(view,l,sx,sy,target);
    if(view.running) {
      const arm=run(view,l,sx,sy,target);
      const turn=a.turnLook;
      if (a.guardExit !== undefined && turn) {
        // The two sleeves pass in depth on a retreat. Project the
        // outward bend with the actual chest, including through zero.
        const x=turn.across*a.dir, z=turn.depth;
        const side=-z*l*a.dir, step=view.stride*l*view.strike;
        const raise=ramp(-.33,.38,step);
        const k=turn.weight*ramp(.35,.9,Math.abs(x))*ramp(.7,3,turn.frame-a.guardExit)*
          (1-ramp(5,9,turn.frame-a.guardExit));
        const ex=sx+4.8*side-x*(6.6-5.3*raise);
        const ey=sy+Math.min(12.2,Math.sqrt(Math.max(0,14.1**2-(ex-sx)**2)));
        const fore=x*(1.65+7.6*raise)-side*(1+4.3*raise);
        const drop=10.9-14.6*raise;
        arm[0]+=(ex-arm[0])*k;
        arm[1]+=(ey-arm[1])*k;
        arm[2]+=(ex+fore-arm[2])*k;
        arm[3]+=(ey+drop-arm[3])*k;
      }
      return arm;
    }
  }
  return reach(view,a,target,sx,sy,far);
}
