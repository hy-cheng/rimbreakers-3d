import { Quaternion, Vector3 } from 'three';
import { inMotion } from '../2d/anticipation';
import { EWebAction as A, WebActionFlags as F, PlayPhase as P, type MatchState, type PlayerState } from '../../sim/types';
import { ScoreStyle, scoringStyle } from './actions/scoringStyle';
import { armJoint, smooth } from '../toon/mesh';
import type { Side } from '../toon/roster';
import type { Pose } from '../toon/rig';

function betweenShot(p:PlayerState){
  return p.actionId===A.StepBack && p.actionSpan>1 &&
    scoringStyle(p)===ScoreStyle.BetweenRetreat &&
    !(p.actionFlags&(F.Signature|F.Ultimate));
}

// The first airborne interval belongs to the retreat. Only the second
// push leaves the loaded set. Keep the sampled lift through a swat.
export function createBetweenRise(){
  let airborne=false;
  return (p:PlayerState,z:number,reset:boolean,excluded:boolean)=>{
    if(reset)airborne=false;
    const shot=betweenShot(p);
    const returning=airborne&&(p.actionId===A.Idle||p.actionId===A.Down);
    const set=p.actionSpan>2.18?.429:.411;
    if(excluded||!(shot&&p.actionPhase>=set-.05||returning)){
      airborne=false;
      return;
    }
    airborne=z>0;
    const t=p.actionPhase-set;
    const push=shot?smooth((t+.05)/.19)*(1-smooth((t-.17)/.18)):0;
    const heel=shot?smooth((t+.035)/.074)*(1-smooth((t-.13)/.20)):0;
    const absorb=shot?smooth((t-.385)/.064)*(1-smooth((t-.449)/.127)):0;
    const extend=shot?smooth((t-.119)/.067):0;
    // The stock two gathers use different set phases. Fold in toward
    // the brow before extending above the shooting shoulder.
    const pocket=shot?smooth((t+.05)/.076):0;
    const tuck=shot?4*pocket+7*smooth((t-.069)/.078)-2*extend:0;
    // Core reaches 1.28 m. Retain the measured quadratic rise and
    // descent, with 0.78 m of sole clearance before leg articulation.
    return {offset:-.39*z,push,heel,absorb,extend,pocket,tuck};
  };
}

// Bend relative to the solved forearm. A fixed downward hand would
// fold back through the wrist as the elbow lowers. Move the whole hand
// with the same rotation, leaving the release contact and arm IK intact.
export function betweenFollow(p:PlayerState,elbow:Vector3,wrist:Vector3,knuckle:Vector3,across:Vector3){
  const follow=p.actionPhase-(p.actionSpan>2.18?.609:.597);
  const weight=smooth((follow+.001)/.056)*(1-smooth((follow-.24)/.105));
  if(!weight)return;
  const bend=1.19*smooth((follow+.006)/.065)-.48*smooth((follow-.14)/.17);
  const aim=wrist.clone().sub(elbow).normalize().applyAxisAngle(across,bend);
  const ray=knuckle.clone().sub(wrist).normalize();
  return new Quaternion().slerp(new Quaternion().setFromUnitVectors(ray,aim),weight);
}

// A credited tip replaces the airborne shot with Idle before descent.
// Ease the extended pose into the live recovery on the display clock.
// Follow the measured jump, including the pause in vertical travel.
export function createBetweenExit(blendPose:typeof import('../toon/bridge').blendPose,
  turn:(pose:Pose,side:Side,to:Vector3,delta:Quaternion)=>void){
  let from:Pose|undefined,order=-1,age=0,height=0,serial=-1;
  let side:Side=1,phase=0,span=0;
  const axis=new Vector3();
  return (s:MatchState,p:PlayerState,pose:Pose,dt:number,init:boolean,busy:boolean,jump:number,hand:Side,across:Vector3)=>{
    if(init||!(dt>0&&dt<=.06)||busy||p.down||p.stun||s.stop||s.oop||s.ultimate||s.rimHit||
       s.owner!==p.index||!(p.z>0)||!Number.isFinite(jump)||s.possessionId===undefined||!Number.isFinite(s.possessionId)){
      from=undefined;return pose;
    }
    if(s.phase===P.Shot&&!s.blocked&&betweenShot(p)&&Number.isFinite(p.actionPhase)&&
       Number.isFinite(p.actionSpan)&&(p.actionFlags&F.ReleasePassed)){
      from??=pose.map(()=>({at:new Vector3(),rotation:new Quaternion()}));
      for(let i=0;i<pose.length;i++){
        from[i].at.copy(pose[i].at);from[i].rotation.copy(pose[i].rotation);
      }
      order=s.possessionId;age=0;height=jump;
      side=hand;phase=p.actionPhase;span=p.actionSpan;axis.copy(across);
      return pose;
    }
    if(!from||s.phase!==P.Loose||!s.blocked||s.actor===p.index||order!==s.possessionId||
       p.actionId!==A.Idle||(age>0&&serial!==p.actionSerial)){
      from=undefined;return pose;
    }
    serial=p.actionSerial;
    age+=dt;
    const weight=smooth(age/.28);
    if(weight===1){from=undefined;return pose;}
    for(const joint of from)joint.at.y+=jump-height;
    height=jump;
    const result=blendPose(from,pose,weight);
    // Complete the release roll relative to the extended forearm.
    // Fade it out with the same recovery as the elbow.
    const j=armJoint(side),wrist=result[j+2].at;
    const roll=betweenFollow({...p,actionSpan:span,actionPhase:phase+age/span},
      from[j+1].at,from[j+2].at,from[j+3].at,axis);
    if(roll)turn(result,side,wrist.clone(),new Quaternion().slerp(roll,(1-Math.exp(-24*age))*(1-weight)));
    return result;
  };
}

// A carry socket and a shot socket have different registration. Carry
// only their position difference and spend it on the live shot clock.
export function createBetweenFlight(){
  let order:number;
  let stalled=0,speed=0;
  let owner=-1,serial=-1,age=-1,start=0,end=0,heldY=0;
  const delta=new Vector3(),raw=new Vector3();
  function reset(){owner=-1;age=-1;stalled=0;}
  function apply(s:MatchState,ball:Vector3,last:Vector3,dt:number,contact:boolean,grip:number){
    const p=s.players[s.owner];
    const shot=p&&betweenShot(p);
    const free=shot&&s.phase===P.Shot&&!contact;
    const clear=shot&&!s.stop&&!s.paused&&!s.freeze&&!s.blocked&&!s.rimHit&&
      !s.oop&&!s.ultimate&&!p.down&&!p.stun&&Number.isFinite(s.possessionId);
    if(!free){
      reset();
      if(clear&&s.possessionId!==undefined&&contact&&s.phase===P.Carry&&!(p.actionFlags&F.ReleasePassed)){
        owner=s.owner;order=s.possessionId;serial=p.actionSerial;heldY=s.ballZ;
      }
      return false;
    }
    const t=s.playElapsed,duration=s.playDuration;
    if(!clear||owner!==s.owner||serial!==p.actionSerial||order!==s.possessionId||
       !(p.actionFlags&F.ReleasePassed)||!(dt>0&&dt<=.025)||t===undefined||
       duration===undefined||!Number.isFinite(duration)||!(duration>.35&&t>=0&&t<duration)){
      reset();return true;
    }
    if(age<0){
      if(grip!==owner||t>dt+1/60+.0001||ball.y<=heldY||last.distanceToSquared(ball)>=2.56){
        reset();return true;
      }
      end=Math.min(.38,duration*.44);
      for(const d of s.players){
        if(d.team===p.team||d.actionId!==A.Block||d.actionPartner!==owner)continue;
        const swat=inMotion(s,d.index)?.swatIn;
        if(swat!==undefined)end=Math.min(end,t+swat);
      }
      if(end<.14){reset();return true;}
      const rim=(p.team?-1:1)*(.5*s.courtLen-s.rimInset);
      const step=dt/(duration-t+dt);
      // A fractional last grip can already contain some of the next
      // socket. Bound its upward increment by the physical launch rate.
      const lift=Math.min(8*dt,Math.max(0,ball.y-heldY));
      delta.set(last.x+(rim-last.x)*step-ball.x,last.y+lift-ball.y,last.z*(1-step)-ball.z);
      start=t-dt;
    }else if(t===age&&stalled+dt<1/60-.0001){
      // At a phase boundary only the raw ball interpolates. Ease toward
      // it for less than one simulation tick, without predicting a hit.
      // Keep the last visible speed as the scale for registration recovery.
      stalled+=dt;
      if(raw.equals(ball))ball.copy(last);
      else {
        raw.copy(ball);
        ball.sub(last).clampLength(0,2*speed*dt).add(last);
      }
      return true;
    }else if(t<=age||Math.min(Math.abs(t-age-dt),Math.abs(t-age-dt-stalled))>.001){
      reset();return true;
    }else stalled=0;
    age=t;
    if(t>=end){reset();return true;}
    const u=(t-start)/(end-start);
    // Ease the lateral registration at both ends. The lower hand
    // starts catching up vertically while the ball is still rising.
    const w=(1-u)*(1-u);
    raw.copy(ball);
    ball.x+=delta.x*w*(1+2*u);
    ball.z+=delta.z*w*(1+2*u);
    ball.y+=delta.y*w;
    // Sub-millisecond registration noise must not become a launch speed.
    speed=Math.min(16,ball.distanceTo(last)/Math.max(dt,.001));
    return true;
  }
  return {apply,reset};
}
