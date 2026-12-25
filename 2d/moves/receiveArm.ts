import { EWebAction as Action, PlayPhase, type MatchState, type PlayerState } from '../../../sim/types';
import type { CourtCamera } from '../../court';
import type { Pose } from '../../cartoonRig';
import type { Arm } from '../body';
import { smoothStep as ramp } from '../easing';

type Previous = typeof import('../armContinuity').previousArm;
type ArmCue =
  | { kind:'reach'; t:number; rear:boolean }
  | { kind:'contact'; rear:boolean }
  | { kind:'settle'; t:number }
  | { kind:'lift'; t:number; lead:Arm; guard:Arm }
  | { kind:'close'; t:number; rear:boolean; prior:Arm };

interface Position {
  live: number;
  dir: number;
  serial: number;
  mode: ReturnType<CourtCamera['getCameraMode']>;
  receiving?: boolean;
  contact?: number;
  profile?: boolean;
  falling?: number;
  pickup?: boolean;
  lift?: { live:number; lead:Arm; guard:Arm };
}

const routes = new WeakMap<CourtCamera,Position[]>();
const cues = new WeakMap<Pose,ArmCue>();

// Soraia reaches across the shirt, turns into a left-handed bounce and
// brings the opposite hand around. Mirror the motion with the pass lane.
export function receiveArm(cam:CourtCamera,p:PlayerState,s:MatchState,a:Pose,previous:Previous):boolean {
  if (p.id!=='soraia_vance' || s.stop || s.ultimate || s.oop || p.air || p.down || p.stun) return false;
  const mode=cam.getCameraMode(), rear=mode==='2k';
  let route=routes.get(cam);
  if (!route) routes.set(cam,route=[]);
  const old=route[p.index];
  const prior=old && old.dir===a.dir && old.mode===mode &&
    s.live>=old.live && s.live-old.live<.075 ? old : undefined;
  // Compare animation time once per athlete. A repeated paint at the same
  // clock reads the same press, bounce and pickup origins.
  const at:Position={live:s.live,dir:a.dir,serial:p.actionSerial,mode};
  if (s.phase===PlayPhase.Pass && p.team!==s.team && p.pose==='Pass_Intercept' && p.actionId===Action.DenyStance &&
      a.action==='run' && p.actionPartner>=0 && p.actionPartner===s.players[s.owner]?.actionPartner &&
      a.view===(rear?'back':'front') && !p.palm) {
    const x=s.ballX-p.x, y=s.ballY-p.y, d=Math.hypot(x,y);
    if (d>2.12 || x*p.faceX+y*p.faceY<.85*d || (y*p.faceX-x*p.faceY)*a.dir<0 ||
        (cam.project(s.ballX,s.ballY,s.ballZ).x-a.x)*a.dir<=0) return false;
    // Reach as the ball closes the lane. Keep the far arm behind the
    // defender's guard until their wrists have crossed on screen.
    const t=ramp(2.12,.91,d);
    at.receiving=true;
    at.profile=rear && t>.875;
    if (at.profile) a.profileSleeve=true;
    cues.set(a,{kind:'reach',t,rear});
  } else if (s.phase===PlayPhase.Carry && p.index===s.owner && !p.hold) {
    if (prior?.receiving && p.pose==='Pass_Intercept' && p.actionId===Action.Walk && p.actionAge<.05 && a.action==='dribble' &&
        a.view===(rear?'back':'front') && (a.ballX??0)>19 && a.dribbleSide===undefined) {
      at.receiving=true;
      at.profile=rear;
      if (rear) a.profileSleeve=true;
      at.contact=s.live;
      cues.set(a,{kind:'contact',rear});
    } else if (!rear && prior?.contact!=null && s.live-prior.contact<.044 && p.pose==='Pass_Intercept' &&
        p.actionId===Action.Idle && a.action==='dribble' && a.view==='front' && a.dribbleSide===undefined) {
      at.contact=prior.contact;
      cues.set(a,{kind:'settle',t:ramp(.012,.040,s.live-prior.contact)});
    } else if (rear && p.pose.startsWith('OB_Quick_') && p.crossAge>0 && p.crossAge<.5 && a.dribbleSide) {
      if (a.view==='side' && a.dribbleSide===-1) at.falling=s.ballZ;
      if (prior?.serial===p.actionSerial && a.view==='back' && a.dribbleSide===1) {
        at.lift=prior.lift;
        // Retain the released hand in screen space when the shirt turns.
        // Starting this after the rebound would separate a loaded palm.
        if (prior.falling && s.ballZ<prior.falling && s.ballZ<.67) {
          const lead=previous(cam,p,s,-a.dir), guard=previous(cam,p,s,a.dir);
          if (lead && guard) at.lift={live:s.live,lead,guard};
        }
        if (at.lift && s.live-at.lift.live<.105) {
          cues.set(a,{kind:'lift',t:s.live-at.lift.live,lead:at.lift.lead,guard:at.lift.guard});
        }
      }
    } else if (p.actionId===Action.Dribble && p.crossAge>1.38 && a.dribbleSide===(rear?-1:1)) {
      at.pickup=true;
    } else if (prior?.pickup && ((p.actionSerial-prior.serial)&65535)===1 && a.action==='gather' &&
        p.actionId===Action.PassBounce && p.actionAge<.045 && !a.liveGather && a.ballX!=null &&
        (rear ? a.view==='back' && a.ballX<0 : a.view!=='back' && a.ballX>0)) {
      // Only the two preparation drawings. The pass takes both hands
      // back as soon as its live gather has attached.
      const guard=previous(cam,p,s,rear?a.dir:-a.dir);
      if (guard) cues.set(a,{kind:'close',t:ramp(.012,.038,p.actionAge),rear,prior:guard});
      return false;
    } else return false;
  } else return false;
  route[p.index]=at;
  return !!(at.profile && !prior?.profile) || at.lift?.live===s.live;
}

export function receiveReach(a:Pose,target:Arm,sx:number,sy:number,far:boolean) {
  const cue=cues.get(a);
  if (!cue || (cue.kind==='settle' && far)) return;
  const carried=cue.kind==='settle' || cue.kind==='lift' || cue.kind==='contact' || (cue.kind==='reach' && cue.rear && cue.t>.46);
  const arm = Object.assign([...target] as Arm, target);
  if (cue.kind==='reach') {
    const {t,rear}=cue;
    const lead=rear?far===!!a.profileSleeve:far;
    // Rear and Broadcast project the same reach differently. The free
    // elbow folds toward the ribs before the receiving elbow extends.
    let wx:number,wy:number,ex:number,ey:number;
    if (lead && rear) {
      wx=12.2+17.4*t+(far?1.4:0);
      wy=sy+2.8+2.7*t;
      ex=far?wx-14.8:sx+(wx-sx)*.506;
      ey=sy+9.4-4.4*t;
    } else if(lead) {
      wx=sx+12.5;
      wy=sy+24.2;
      ex=sx+3.25;
      ey=sy+13.9;
    } else {
      wx=rear?(far?4.8:2.4):sx-4.2;
      wy=sy+(rear?(far?14.4:15.8):20.7);
      ex=sx+(rear?(far?1.7:6.5):-6.8);
      ey=sy+(rear?11.2:12.1);
    }
    arm[0]+=(ex-arm[0])*t;
    arm[1]+=(ey-arm[1])*t;
    arm[2]+=(wx-arm[2])*t;
    arm[3]+=(wy-arm[3])*t;
    arm[4]='open';
  } else if (cue.kind==='contact') {
    if (far && cue.rear) {
      arm[0]=sx+.455*(target[2]-sx);
      arm[1]=sy+3.65;
    } else if (!far) {
      arm[0]=sx+(cue.rear?1.2:-7.4);
      arm[1]=sy+11.6;
      arm[2]=cue.rear?1.5:sx-7.9;
      arm[3]=sy+18.4;
    }
  } else if (cue.kind==='settle') {
    // Unfold the free elbow into the checked dribble. Keep a line of
    // daylight between this hand and the incoming defender.
    arm[0]=sx-7.8-1.5*cue.t;
    arm[1]=sy+11.3-.8*cue.t;
    arm[2]=sx-9.25-1.4*cue.t;
    arm[3]=sy+19.6+.9*cue.t;
  } else if (cue.kind==='lift') {
    const old=far?cue.lead:cue.guard;
    // Continue the rise of the loose fingertips, then lower them to
    // wait for the returning ball. The empty hand shields the lane.
    const w=1-ramp(-.02,.105,cue.t);
    for (const k of [0,1,2,3] as const) {
      const drift=k===3 && far?-1.28:k===2 && !far?-1.6:0;
      arm[k]+=w*(old[k]*(k%2?1:a.dir)+drift-arm[k]);
    }
  } else if(far===cue.rear) {
    // Cushion from the real preceding guide instead of reaching the
    // middle of the shirt and recoiling on the following drawing.
    const w=cue.rear ? .40+.12*cue.t : .31+.61*cue.t;
    for (const k of [0,1,2,3] as const) {
      const start=cue.prior[k]*(k%2?1:a.dir);
      arm[k]=start+(arm[k]-start)*w;
    }
  } else if (!cue.rear) {
    arm[2]-=2.05-.46*cue.t;
    arm[3]-=.5*cue.t;
  }
  // A different approach angle can put this arc outside the skeleton.
  // In that case retain the ordinary fitted reach and its exact grip.
  if (Math.max(Math.hypot(arm[0]-sx,arm[1]-sy),Math.hypot(arm[2]-arm[0],arm[3]-arm[1]))>17.6) return;
  arm[5]=Math.atan2(arm[3]-arm[1],arm[2]-arm[0]);
  return { arm, carried };
}
