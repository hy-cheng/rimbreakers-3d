import { shotBite } from './shotBite';
import { EWebAction as A, PlayPhase as P, WebActionFlags as F, type MatchState, type PlayerState } from '../../../../src/sim/types';
import { clamp, mix, smooth } from '../../../../src/render/toon/mesh';
import type { Side } from '../../../../src/render/toon/roster';
import type { Phrase } from './score';
import onball from './onball';
import contest, {contestCues} from './contest';
import recovery, {highBite, pumpBite} from './recovery';
import { postGuard, postGuardCue } from './post';

const sign=(x:number):Side=>x>0?1:-1;
const guard=(a:A):a is keyof typeof onball=>a>=A.GuardStance&&a<=A.Closeout||a===A.DenyStance;
const fake=(a:A)=>a===A.TT_Pump||a===A.PumpFake;

// A forced fake in the match can set every defender airborne on the same
// tick. Commit once, while support is still available. A distant help read
// must not grow into a full jump just because the scorer runs closer later.
// This has no effect on the simulation, an actual block, or a secured ball.
export function createReaction(){
  let prior=-1,serial=-1,stance:Side=1,commit=1,side:Side=1;
  let speed=0,dx=0,dz=0,high=0,post=0,peak=-Infinity;
  let jumpSell=false,pump=false,blockPhase=0,tipSide:Side=1;
  const out={phrase:undefined as Phrase|undefined,side:1 as Side,phase:0,weight:0,
    jump:0,moving:false,vx:0,vy:0,groundedRead:false,commit:1,pressure:0};
  return (s:MatchState,p:PlayerState,init:boolean,dt:number,pinned:boolean)=>{
    const a=p.actionId;
    const owner=s.players[s.owner],partner=s.players[p.actionPartner];
    const mark=partner?.team!==p.team&&partner?partner:owner?.team!==p.team?owner:undefined;
    const changed=init||a!==prior;
    const entry=changed||p.actionSerial!==serial;
    const blend=init?1:1-Math.exp(-dt*18);
    if(init){
      side=stance=tipSide=p.actionSide?sign(-p.actionSide):1;
      high=post=blockPhase=speed=0;peak=-Infinity;commit=1;
      jumpSell=pump=false;
    }
    const u=(mark?.x??s.ballX)-p.x,v=(mark?.y??s.ballY)-p.y;
    const gap=Math.hypot(u,v),toward=(u*p.faceX+v*p.faceY)/Math.max(.03,gap);
    const lane=(s.ballX-p.x)*p.faceY-(s.ballY-p.y)*p.faceX;
    const cross=u*p.faceY-v*p.faceX;
    const shade=a===A.DenyStance?cross:lane;
    const lift=!!(p.actionFlags&F.Airborne)||p.z>.01;
    const pressure=smooth((2.52-gap)/1.78)*smooth((toward+.28)/1.02);
    const vx=init?p.vx:clamp((p.x-dx)/dt,-9,9);
    const vy=init?p.vy:clamp((p.y-dz)/dt,-9,9);
    speed=mix(speed,Math.hypot(vx,vy),blend);
    dx=p.x;dz=p.y;
    const chase=smooth((Math.max(speed,Math.hypot(p.vx,p.vy))-1.65)/2.75);
    out.phase=clamp(p.actionPhase);out.side=side;out.jump=Math.max(0,p.z);
    out.phrase=undefined;out.weight=0;out.groundedRead=out.moving=false;
    out.vx=p.vx;out.vy=p.vy;out.pressure=pressure;out.commit=1;
    if(Math.abs(shade)>.23||init)stance=sign(shade);
    if(changed){
      if(a===A.DefenderRecover&&(prior===A.AnkleBroken||prior===A.DefenderBite)){
        // Retain the shoulder that took the wrong step through its return.
      }else if(a===A.StealWhiff&&prior===A.Swipe)side=tipSide;
      else if(a!==A.Block||prior!==A.Contest)
        side=p.actionSide?sign(-p.actionSide):stance;
    }
    if(a===A.DefenderBite){
      if(entry){
        jumpSell=!!(p.actionFlags&F.Ultimate)&&s.phase===P.Dunk&&s.dunkClip==='UpAndUnder';
        pump=!!mark&&fake(mark.actionId);
        // Reach budget is measured at the sell, not recalculated mid-jump.
        const reach=smooth((2.02-gap)/1.12)*smooth((toward+.14)/.93);
        commit=jumpSell?reach*(pinned||p.planted||lift||init?1:.91):1;
        if(Math.abs(cross)>.12&&jumpSell)side=sign(cross);
      }
      out.commit=commit;
      const bite=owner&&mark===owner&&(s.phase===P.Tell||s.phase===P.Shot&&s.ultimate)&&(p.actionFlags&F.Ultimate)
        ?shotBite(owner.ultName):undefined;
      if(bite){
        side=bite.side;
        out.phrase=bite.phrase;
        // The wrong foot lands .42 seconds after this specific fake.
        if(p.actionSpan>.42){
          const age=p.actionAge;
          out.phase=age<=.42?.51*age/.42:.51+.49*(age-.42)/(p.actionSpan-.42);
        }
        out.weight=1;
        out.groundedRead=out.moving=true;
        out.vx=vx;out.vy=vy;
      }else if(jumpSell){
        // Distant help opens the trailing shoulder and adjusts on the floor.
        // A late defender shows one hand and can still contest the real rise.
        const hop=smooth((commit-.29)/.56);
        out.jump*=hop;
        out.moving=hop<.65;
        out.groundedRead=out.moving;
        if(out.moving){out.vx=vx;out.vy=vy;}
        out.phrase=hop>.6?highBite:commit>.06?pumpBite:recovery[31];
        out.phase=clamp((out.phase-.107*(1-commit))/(.893+.107*commit));
        out.weight=.48+.52*smooth(commit/.52);
      }else{
        out.phrase=pump?pumpBite:recovery[31];
        out.weight=.74+.26*pressure;
      }
    }else if(a===A.DefenderRecover||a===A.AnkleBroken){
      out.phrase=recovery[a];
      out.weight=a===A.DefenderRecover?1-.74*chase:1;
    }else if(a===A.Contest||guard(a)){
      const brace=postGuardCue(s,p);
      const challenge=!!owner&&owner.team!==p.team&&(owner.actionId===A.ShotGather||
        owner.actionId===A.Fadeaway||owner.actionId===A.EuroStep||
        owner.actionId===A.StepBack&&owner.actionSpan>1||fake(owner.actionId)||
        s.phase===P.Dunk||s.phase===P.Shot);
      const committed=challenge&&(mark===owner||a===A.Contest);
      const near=committed?smooth((2.45-Math.hypot(owner.x-p.x,owner.y-p.y))/1.57):0;
      const rising=committed?smooth((s.ballZ-1.16)/.66):0;
      const late=chase*(1-pressure*.8);
      const hard=clamp(near*smooth((toward+.05)/.93)*(1-.65*late));
      const liftCue=rising*hard;
      if(changed&&a===A.Contest)peak=-Infinity;
      if(liftCue>.18&&peak===-Infinity)peak=s.live;
      if(liftCue<.06&&s.live-peak>.39)peak=-Infinity;
      high=mix(high,liftCue,blend);
      post=mix(post,brace?.weight??0,blend);
      if(brace&&post>.085){
        out.phrase=postGuard;out.phase=brace.phase;
        side=brace.side;out.weight=post;
      }else if(a===A.Contest){
        out.groundedRead=true;
        const t=s.live-peak;
        const held=p.actionPhase>.94;
        const show=clamp((held?high:Math.max(.24*pressure,hard))*1.44);
        if(held&&show>.06&&Number.isFinite(t)){
          const start=contestCues[10].load;
          // A held contest cannot repeat its original reach. Answer a new
          // upward movement, with the elbow leading the wrist, then fold.
          out.phase=mix(start,.57,smooth(t/(.158+.077*late)))+.43*smooth((t-.238)/.291);
        }
        out.phrase=contest[10];
        out.weight=clamp(.11+.89*show)*(1-.42*late);
      }else{
        out.phrase=onball[a];
        out.weight=1-(a===A.Closeout||a===A.DenyStance?.88:.44)*chase;
        if((a===A.GuardStance||a===A.DenyStance)&&!p.actionSide&&
           (entry||Math.abs(shade)>.38&&p.actionPhase<.13))side=stance;
      }
    }else if(a===A.Block){
      if(changed)blockPhase=p.actionPhase;
      else if(!s.freeze){
        const step=dt/Math.max(.36,p.actionSpan);
        blockPhase=clamp(Math.max(p.actionPhase,Math.min(.96,blockPhase+step)));
      }
      out.phase=blockPhase;
      out.phrase=contest[11];
      out.weight=p.down>0||p.actionFlags&F.Poster?0:lift||s.stop?.actor===p.index?1:.55+.45*pressure;
    }else if(a===A.Swipe||a===A.StealWhiff){
      if(a===A.Swipe)tipSide=side;
      out.phrase=contest[a];
      if(a===A.Swipe&&s.phase===P.Loose&&p.actionSpan>=.20)
        out.phase=.70+.30*p.actionPhase;
      out.weight=1;
    }else{
      high=post=0;peak=-Infinity;
    }
    if(s.owner===p.index&&s.phase===P.Carry||p.down>0)out.weight=0;
    out.side=side;
    prior=a;serial=p.actionSerial;
    return out;
  };
}
