import {Quaternion,type Vector3} from 'three';
import {EWebAction as A,PlayPhase as P,WebActionFlags as F,type MatchState} from '../../../sim/types';
import {smooth,v} from '../../toon/mesh';
import type {Body,Side} from '../../toon/roster';
import type {Frame} from '../performance';
import {dreamShakeDefender,dreamShakeUltimate,shakeTiming} from './dreamShakeUltimate';

type Actor={frame?:Frame;b:Body};

// At 90% speed the full 143-tick take reaches release on tick 159.
// All four moves share the planted pivot and both turns up to source tick 65.
const scoopTicks=159,shotTicks=122,returnTicks=124;
const rate=(shakeTiming.release-shakeTiming.post)/scoopTicks;
const lastFake=65;

// BBQ Chicken is authored as one attacker/defender pair in rim space.
// Keep the common ground mark even when the two rigs have different scales.
export function createDreamShake(){
  let index=-1,partner=-1,last=-Infinity,end=-Infinity,side:Side=1;
  const base=v(),yaw=new Quaternion(),release=v(),arc=v();
  let released=false;
  function reset(){index=partner=-1;last=end=-Infinity;released=false;}
  function apply(s:MatchState,actors:readonly Actor[],ball:Vector3,_radius:number){
    if(s.live<last||s.live-last>.08||s.stop||s.blocked||s.oop)reset();
    last=s.live;
    const p=s.players[s.owner];
    if(!p||p.down||p.stun||s.stop||s.blocked||s.oop)return reset();
    const span=Math.round(p.actionSpan*60),age=p.actionAge*60;
    const post=s.phase===P.Carry&&p.actionId===A.PumpFake&&(p.actionFlags&F.Signature);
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
    }else if(index<0||s.owner!==index||s.phase!==P.Shot)return reset();
    const t=post?age*rate+shakeTiming.post:shakeTiming.release+Math.max(0,(s.live-end)*60*rate);
    if(t>=shakeTiming.end)return reset();
    const w=smooth((t-shakeTiming.post)/12)*(1-smooth((t-shakeTiming.land)/24));
    function place(actor:Actor,pose:Frame['pose'],weight:number){
      const f=actor.frame!;
      const origin=base.clone().multiplyScalar(1/actor.b.unit).sub(f.origin);
      for(const [j,q] of pose.entries()){
        q.at.applyQuaternion(yaw).add(origin).lerp(f.pose[j].at,1-weight);
        q.rotation.premultiply(yaw).slerp(f.pose[j].rotation,1-weight);
      }
      actor.frame={...f,pose};
    }
    const a=actors[index];
    if(!a?.frame)return reset();
    const move=dreamShakeUltimate(a.b,t,side);
    place(a,move.pose,w);
    const d=actors[partner];
    // The defender has already landed at 96. Bring their feet back to
    // the live court during the scoop, before even a short shot reaches the rim.
    if(d?.frame&&s.players[partner]?.team!==p.team)
      place(d,dreamShakeDefender(d.b,t,side),w*(1-smooth((t-99)/28)));
    if(post&&move.ball){
      ball.lerp(move.ball.applyQuaternion(yaw).multiplyScalar(a.b.unit).add(base),w);
      a.frame={...a.frame,ball:ball.clone().multiplyScalar(1/a.b.unit)};
    }else if(!post&&!s.rimHit){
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
