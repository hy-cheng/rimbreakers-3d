import {Quaternion,type Vector3} from 'three';
import {EWebAction as A,PlayPhase as P,WebActionFlags as F,type MatchState} from '../../../sim/types';
import {clamp,legJoint,smooth,v} from '../../toon/mesh';
import {soleHeight} from '../../toon/shoes';
import {sides,type Body,type Side} from '../../toon/roster';
import type {Frame} from '../performance';
import {refitLimb} from '../pushOff';
import {dreamShakeDefender,dreamShakeUltimate,shakeTiming} from './dreamShakeUltimate';

type Actor={frame?:Frame;b:Body};

// At 90% speed the full 143-tick take reaches release on tick 159.
// All four moves share the planted pivot and both turns up to source tick 65.
const scoopTicks=159,shotTicks=122,returnTicks=124;
const rate=(shakeTiming.release-shakeTiming.post)/scoopTicks;
const lastFake=65;
const handoffTicks=9;
const busy=(a:A)=>a>A.Sprint&&a!==A.CelebrateScore;

// BBQ Chicken is authored as one attacker/defender pair in rim space.
// Keep the common ground mark even when the two rigs have different scales.
export function createDreamShake(){
  let index=-1,partner=-1,last=-Infinity,end=-Infinity,side:Side=1;
  const base=v(),yaw=new Quaternion(),release=v(),arc=v();
  let released=false,loose=false,cut=Infinity;
  let step:{from:number;ticks:number;first:Side}|undefined;
  function reset(){index=partner=-1;last=end=-Infinity;released=loose=false;cut=Infinity;step=undefined;}
  function apply(s:MatchState,actors:readonly Actor[],ball:Vector3,_radius:number){
    if(s.live<last||s.live-last>.08||s.stop||s.blocked||s.oop)reset();
    const before=last;
    last=s.live;
    // A miss or a make ends the Shot while the scorer is still settling.
    // Stay with that player, whoever owns the ball next.
    if(released&&s.phase!==P.Shot)loose=true;
    const p=s.players[loose?index:s.owner];
    if(!p||p.down||p.stun||s.stop||s.blocked||s.oop)return reset();
    const span=Math.round(p.actionSpan*60),age=p.actionAge*60;
    const post=!loose&&s.phase===P.Carry&&p.actionId===A.PumpFake&&(p.actionFlags&F.Signature);
    if(post){
      const rim=Math.atan2((p.team?-1:1)*(s.courtLen/2-s.rimInset)-p.x,-p.y);
      const actor=actors[p.index],hand=p.actionSide<0?-1:1;
      if(!actor?.frame)return reset();
      const intoShot=span===shotTicks&&(p.ultName==='Skyhook'||p.ultName==='Fade to Black');
      if(span===returnTicks||intoShot){
        reset();
        if(age<=0||age>=span)return;
        const source=shakeTiming.post+age*rate;
        const weight=smooth(age*rate/12)*(1-smooth((source-lastFake)/(shakeTiming.post+span*rate-lastFake)));
        const fakeSide=intoShot?(hand===1?-1:1):hand;
        const move=dreamShakeUltimate(actor.b,Math.min(lastFake,source),fakeSide);
        base.set(p.x,0,p.y);yaw.setFromAxisAngle(v(0,1),rim);
        place(actor,move.pose,weight);
        ball.lerp(move.ball!.applyQuaternion(yaw).multiplyScalar(actor.b.unit).add(base),weight);
        actor.frame={...actor.frame!,ball:ball.clone().multiplyScalar(1/actor.b.unit)};
        return;
      }
      if(span!==scoopTicks||p.ultName!=='BBQ Chicken')return reset();
      base.set(p.x,0,p.y);yaw.setFromAxisAngle(v(0,1),rim);
      index=p.index;partner=p.actionPartner;side=hand;
      end=s.live+(span-age)/60;released=false;
    }else if(index<0||!loose&&(s.owner!==index||s.phase!==P.Shot))return reset();
    const t=post?age*rate+shakeTiming.post:shakeTiming.release+Math.max(0,(s.live-end)*60*rate);
    if(t>=shakeTiming.end)return reset();
    // A rebound or a new possession needs its own feet and hands. Give it
    // the body over a few ticks instead of finishing the landing first.
    if(loose&&cut===Infinity&&(p.air||p.z>0||busy(p.actionId)||
       actors[index]?.frame?.contact||actors[index]?.frame?.guided))cut=s.live-1/60;
    const yieldTo=1-smooth((s.live-cut)*60/handoffTicks);
    if(yieldTo<=0)return reset();
    const w=smooth((t-shakeTiming.post)/12)*(1-smooth((t-shakeTiming.land)/24))*yieldTo;
    function place(actor:Actor,pose:Frame['pose'],weight:number){
      const f=actor.frame!;
      const origin=base.clone().multiplyScalar(1/actor.b.unit).sub(f.origin);
      for(const [j,q] of pose.entries()){
        q.at.applyQuaternion(yaw).add(origin).lerp(f.pose[j].at,1-weight);
        q.rotation.premultiply(yaw).slerp(f.pose[j].rotation,1-weight);
      }
      actor.frame={...f,pose};
    }
    // Step off the landing mark. The shoe carrying the live gait gets there
    // first, then the other swings through.
    function stepOut(actor:Actor,live:Frame){
      const f=actor.frame!,u=actor.b.unit;
      const clearance=(k:Side)=>{
        const foot=live.pose[legJoint(k)+2];
        return foot.at.y-soleHeight(-Math.asin(clamp(v(0,0,1).applyQuaternion(foot.rotation).y,-1,1)));
      };
      step??={from:Math.max(before,s.live-1/60),ticks:(shakeTiming.end-t)/rate+1,
        first:clearance(1)<=clearance(-1)?1:-1};
      const pose=f.pose.map(q=>({at:q.at.clone(),rotation:q.rotation.clone()}));
      for(const k of sides){
        const j=legJoint(k)+2,to=live.pose[j],foot=pose[j];
        const n=clamp((s.live-step.from)*60/(step.ticks*(k===step.first?.6:1)),0,1);
        const gap=Math.hypot(foot.at.x-to.at.x,foot.at.z-to.at.z)*u;
        if(k===step.first){
          foot.at.lerp(to.at,smooth(n));foot.rotation.slerp(to.rotation,smooth(n));
        }
        foot.at.y+=.07/u*Math.sin(Math.PI*n)**2*smooth(gap/.12)*yieldTo;
        refitLimb(f.pose,pose,j-2);
      }
      actor.frame={...f,pose};
    }
    const a=actors[index];
    if(!a?.frame)return reset();
    const move=dreamShakeUltimate(a.b,t,side);
    const live=a.frame;
    place(a,move.pose,w);
    if(loose&&t>=shakeTiming.land)stepOut(a,live);
    const d=actors[partner];
    // The defender has already landed at 96. Bring their feet back to
    // the live court during the scoop, before even a short shot reaches the rim.
    const guard=w*(1-smooth((t-99)/28));
    if(d?.frame&&guard>0&&s.players[partner]?.team!==p.team)
      place(d,dreamShakeDefender(d.b,t,side),guard);
    if(post&&move.ball){
      ball.lerp(move.ball.applyQuaternion(yaw).multiplyScalar(a.b.unit).add(base),w);
      a.frame={...a.frame,ball:ball.clone().multiplyScalar(1/a.b.unit)};
    }else if(!post&&!loose&&!s.rimHit){
      // The first Shot sample can still contain the waist-high carry socket.
      // Launch from the exact palm, then rejoin the live flight before contact.
      if(!released){
        const hand=dreamShakeUltimate(a.b,shakeTiming.release,side).ball!;
        release.copy(hand).applyQuaternion(yaw).multiplyScalar(a.b.unit).add(base);
        released=true;
      }
      const duration=s.playDuration||.58;
      const u=Math.max(0,s.playElapsed??(s.live-end))/duration;
      if(u<.75){
        arc.set((p.team?-1:1)*(s.courtLen/2-s.rimInset),3.05,0).lerp(release,1-u);
        arc.y+=4.905*duration*duration*u*(1-u);
        ball.lerp(arc,1-smooth((u-.35)/.4));
      }
    }
  }
  return {apply,reset};
}
