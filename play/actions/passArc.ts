import type {Vector3} from 'three';
import {EWebAction as A,PlayPhase as P,WebActionFlags as F,type MatchState,type PlayerState} from '../../../../src/sim/types';
import {Joint,clamp,smooth,v} from '../../toon/mesh';
import {gameBallRadius} from '../size';
import {handRoom,type PassActor} from './passArrival';

// Use the last visible grip, not the simulation's chest-height launch.
// The pass clock already includes the time the hands spend closing.
function heightAt(release:number,meet:number,elapsed:number,flight:number){
  const u=clamp(elapsed/flight);
  // Gravity over the free flight. Keep even a long outlet below a lob.
  const lift=Math.min(.44,9.81*flight*flight/8);
  return release+(meet-release)*u+4*lift*u*(1-u);
}

// Closest approach of two moving points over the rest of the pass.
function clearance(x:number,z:number,vx:number,vz:number,seconds:number){
  const t=clamp(-(x*vx+z*vz)/Math.max(.001,vx*vx+vz*vz),0,seconds);
  return Math.hypot(x+t*vx,z+t*vz);
}

// Render only the airborne ball. Never ask the catch pose to follow a
// correction, and never assume the intended player will win the pass.
export function createPassArc(){
  const release=v(),aim=v(),lane=v(),point=v(),shown=v(),raw=v(),pocket=v(),velocity=v(),initial=v(),tangent=v();
  let last=-Infinity,owner=-1,target=-1,age=0,duration=0,weight=0,open=0,begin=0,span=0;
  let crowded=false,departure=0;
  let possession:number|undefined;
  function reset(){
    last=-Infinity;
    owner=target=-1;
  }

  // Estimate a destination from the live runner on the first sample.
  // Refine it once from the measured throw, then leave it fixed in space.
  function readThrow(s:MatchState,receiver:PlayerState,height:number,manual:boolean,t:number,total:number){
    if(!age){
      raw.set(s.ballX,0,s.ballY);
      lane.set(receiver.x-s.ballX,0,receiver.y-s.ballY).normalize();
      velocity.copy(lane).multiplyScalar(14);
      open=1;
      departure=0;
      crowded=false;
      begin=t;
    }else{
      // Two actual ball samples give the throw direction even for an
      // offset release. Limit the lead to the receiver's reach.
      velocity.set(s.ballX-raw.x,0,s.ballY-raw.z).multiplyScalar(1/(t-age));
      if(velocity.length()<6||velocity.length()>22)return false;
      raw.addScaledVector(velocity,total-age);
      lane.copy(velocity).normalize();
    }
    // Most passes meet a chest just short of the simulated end point.
    // A cutter carries that pocket sideways. A receiver still turning
    // around offers it on the near shoulder instead.
    const cutting=manual?0:smooth((Math.abs(receiver.vy*lane.x-receiver.vx*lane.z)-2.4)/1.8);
    const turning=smooth((receiver.faceX*lane.x+receiver.faceY*lane.z+.18)/.62)*smooth((.43-total)/.15);
    span=total-(manual ? .081 : .045-.014*cutting+.01*turning);
    const lead=(span-t)*(.3+.65*Math.max(cutting,turning));
    aim.set(receiver.x+receiver.vx*lead,0,receiver.y+receiver.vy*lead);
    const reach=manual ? .315 : .38-.12*turning;
    if(age){
      const carry=smooth((aim.distanceTo(raw)-.2)/.5)*turning;
      span+=.028*carry;
      aim.sub(raw).clampLength(0,.53*height).multiplyScalar(Math.max(cutting,carry)).add(raw);
    }
    aim.addScaledVector(lane,-height*(reach-.06*cutting));
    const side=receiver.faceY*lane.x-receiver.faceX*lane.z;
    aim.x-=lane.z*side*turning*.35*height;
    aim.z+=lane.x*side*turning*.35*height;
    if(manual&&total>.31){
      // A sprinting receiver brakes into the catch. Lead the throw from
      // release, before the catch animation starts moving the wrist target.
      const speed=Math.hypot(receiver.vx,receiver.vy);
      const drift=Math.min(span-t,speed/14);
      const lead=drift*(1-.5*14*drift/Math.max(.01,speed))+.16*height/Math.max(1,speed);
      const advance=smooth((speed-2.7)/2.3)*smooth((total-.31)/.13);
      point.set(receiver.x+receiver.vx*lead,0,receiver.y+receiver.vy*lead);
      point.addScaledVector(lane,-height*.29);
      point.sub(aim).clampLength(0,.65*height);
      aim.addScaledVector(point,advance);
    }
    if(!age)initial.copy(aim);
    return true;
  }

  // A screen can block the direct line without threatening possession.
  // Keep the existing detour there. A potential steal takes priority
  // over both the detour and the new height.
  function checkLane(s:MatchState,ball:Vector3,t:number,flight:number,dt:number){
    let challenged=false;
    const left=flight-t;
    let clear=age>0&&!open&&t>=.06&&left>.085;
    for(const p of s.players){
      if(p.index===owner||p.index===target)continue;
      if(!age){
        const dx=(aim.x-release.x)/flight,dz=(aim.z-release.z)/flight;
        const gap=clearance(p.x-release.x-p.vx*t,p.y-release.z-p.vy*t,p.vx-dx,p.vy-dz,Math.min(.16,flight));
        open=Math.min(open,smooth((gap-.48)/.32));
        if(p.team!==s.team&&gap<.52)crowded=true;
      }
      if(clear){
        const dx=(aim.x-ball.x)/left,dz=(aim.z-ball.z)/left;
        clear=clearance(p.x-ball.x,p.y-ball.z,p.vx-dx,p.vy-dz,Math.min(.12,left))>.39;
      }
      if(p.team===s.team)continue;
      if(p.pose==='Pass_Intercept')challenged=true;
      const x=p.x-s.ballX,z=p.y-s.ballY;
      const vx=p.vx-velocity.x,vz=p.vy-velocity.z;
      if((crowded||x*vx+z*vz<0)&&clearance(x,z,vx,vz,Math.min(.075,duration-t))<.98)challenged=true;
    }
    if(!age&&(crowded||challenged)){
      open=weight=0;
      crowded=true;
    }
    if(challenged)weight=Math.max(0,weight-dt/.065);
    else if(crowded)weight=Math.min(1,weight+dt/.15);
    // Once past a screen, leave from the actual clearance point. Going
    // back to the simulation line first would add a second sideways turn.
    if(clear&&!challenged){
      departure=t;
      // Carry the sideways velocity out of the detour, then ease it
      // away over the next few frames without moving the destination.
      tangent.subVectors(ball,shown).multiplyScalar(1/dt);
      tangent.addScaledVector(ball,1/left).addScaledVector(aim,-1/left).setY(0).clampLength(0,14);
      release.x=ball.x;release.z=ball.z;
      if(crowded)release.y=ball.y;
      open=weight=1;
    }
  }

  function apply(s:MatchState,actors:readonly PassActor[],ball:Vector3){
    const dt=s.live-last,t=s.playElapsed??0,total=s.playDuration??0;
    const passer=s.players[s.owner],actor=actors[s.owner];
    if(!passer||!actor?.frame||s.stop||s.oop||s.ultimate||s.blocked||s.rimHit||s.freeze||s.paused||
       passer.team!==s.team||s.phase!==P.Carry&&s.phase!==P.Pass){
      reset();return;
    }
    if(dt<0||dt>.075||s.owner!==owner||s.possessionId!==possession)reset();
    if(s.phase===P.Carry){
      // The dribble and backdown outlets have their own release solvers.
      owner=actor.frame.contact&&!actor.frame.guided&&passer.actionId!==A.Dribble&&
        passer.actionId!==A.PostBackDown?s.owner:-1;
      possession=s.possessionId;
      last=s.live;
      target=-1;
      release.copy(ball);
      age=0;
      return;
    }
    if(owner<0)return;
    if(!t&&target<0&&dt===0)return;
    if(dt===0&&target>=0&&t===age&&total===duration&&
       (passer.actionId!==A.PassChest||passer.actionPartner===target)){ball.copy(shown);return;}
    if(Math.abs(t-age-dt)>.006||t<=age){
      reset();return;
    }
    if(target<0){
      // On a touch pass the original hand paths already overlap.
      if(total<.165||passer.actionId!==A.PassChest||!(passer.actionFlags&F.ReleasePassed)||
         passer.actionFlags&(F.Airborne|F.Signature|F.Ultimate)||passer.air){
        reset();return;
      }
      target=passer.actionPartner;
      duration=total;
      weight=1;
    }
    const receiver=s.players[target],take=actors[target];
    if(!take?.frame||!receiver||receiver===passer||receiver.team!==passer.team||total!==duration||
       passer.actionId===A.PassBounce||passer.actionId===A.PassLob||passer.actionId===A.JumpPass||
       passer.actionId===A.PassChest&&passer.actionPartner!==target||
       receiver.actionId===A.CatchBall&&receiver.actionPartner!==owner||
       actors.some((a,i)=>a.frame?.guided||i!==target&&a.frame?.contact)){
      reset();return;
    }
    const gap=take.frame.contact?handRoom(take,ball):Infinity;
    if(t>=total||gap<=gameBallRadius+.05){reset();return;}
    const manual=s.human===s.team,height=take.b.height;
    if((!age||age===begin)&&!readThrow(s,receiver,height,manual,t,total)){
      reset();return;
    }
    let flight=span;
    const closing=manual?smooth((2.7-Math.hypot(receiver.vx,receiver.vy))/1.85):0;
    if(manual&&receiver.actionId===A.CatchBall){
      // A manual receiver can take the pass early. The approach clock
      // already includes the runner's closing speed.
      const grip=t+.15-.005*closing-receiver.actionAge;
      flight+=clamp(grip-flight,-.065,.065)*(.75+.25*closing)*smooth(receiver.actionPhase/.27);
    }
    checkLane(s,ball,t,flight,dt);
    point.lerpVectors(initial,aim,smooth((t-begin)/.065));
    if(receiver.actionId===A.CatchBall){
      const {pose,origin}=take.frame;
      pocket.copy(pose[Joint.LFingers].at).lerp(pose[Joint.RFingers].at,.5).add(origin).multiplyScalar(take.b.unit);
      const eta=Math.max(0,flight-t);
      pocket.x+=receiver.vx*eta;pocket.z+=receiver.vy*eta;
      pocket.addScaledVector(lane,-height*(manual ? .018 : .10));
      pocket.sub(point).setY(0).clampLength(0,(.43+.20*closing)*height);
      point.addScaledVector(pocket,(manual ? .80+.13*closing : .24)*smooth((receiver.actionPhase-.03)/.26));
    }
    point.lerpVectors(release,point,clamp((t-departure)/(flight-departure)));
    if(departure){
      const u=t-departure;
      point.addScaledVector(tangent,u*clamp(1-u/Math.min(.13,flight-departure))**2);
    }
    const start=crowded?departure:0;
    const path=heightAt(release.y,(manual ? .705 : .716)*height,t-start,flight-start);
    ball.y+=(path-ball.y)*smooth(weight);
    ball.x+=(point.x-ball.x)*weight*open;
    ball.z+=(point.z-ball.z)*weight*open;
    shown.copy(ball);
    last=s.live;
    age=t;
  }
  return {apply,reset};
}
