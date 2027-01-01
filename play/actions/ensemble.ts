import {EWebAction as A,PlayPhase as P,WebActionFlags as F,type MatchState,type PlayerState} from '../../../../src/sim/types';
import {clamp,mix,smooth,tau} from '../../../../src/render/toon/mesh';
import type {Side} from '../../../../src/render/toon/roster';
import type {Approach} from '../../../../src/render/2d/anticipation';
import {basketDelayTicks} from '../basketTiming';
import {dunkAPhase} from '../dunkArc';
import type {Phrase,Phrases} from './score';
import {actionLayer} from './curves';
import type {createReaction} from './react';
import handles from './handles';
import spin from './spin';
import stepback,{stepBackForSpan,fadePhase,openPullback} from './stepback';
import euro from './euro';
import layup from './layup';
import touch from './touch';
import power,{twoHandOop} from './power';
import {powerFinish} from './powerDunks';
import {rimgrazerFinish} from './rimgrazer';
import windmill from './windmill';
import threat from './threat';
import screen from './screen';
import post from './post';
import box,{boxContact} from './box';
import glass,{groundBoard,missedBoard,putbackReload} from './glass';
import delivery,{inboundPhase,highOutlet,bounceRecovery} from './delivery';
import celebrate,{celebrationWeight} from './celebrate';
import offball,{createOffballCue} from './offball';
import {createStaggerCue} from './stagger';
import {driveEntry,steadyDrive} from './drive';

const regular:Phrases={...handles,...spin,...stepback,...euro,...layup,...touch,...power,...windmill,...threat,...screen,...post,...box,...glass,...delivery,...celebrate};
const isScreen=(a:A)=>a>=A.ScreenSet&&a<=A.ScreenHit||a===A.ScreenOver||a===A.ScreenUnder;
const isBox=(a:A)=>a===A.BoxOut||a===A.BoxPinned||a===A.BoxSpinOff;
export const cheering=(a:A)=>a===A.CelebrateScore||a===A.CelebratePoster;
const sign=(n:number):Side=>n>0?1:-1;
type Response=ReturnType<ReturnType<typeof createReaction>>;

// Register each phrase to the real hand, plant and action clock. Ball
// constraints run after these targets and always own the contacting arms.
export function createEnsemble(){
  const layer=actionLayer(),off=createOffballCue(),stagger=createStaggerCue();
  let prior=-1,serial=-1,side:Side=1,lastHand:Side=1,airStart=0,atFloor=false;
  let longA=false,goalTime=-Infinity,signalAt=-Infinity;
  let outgoing:MatchState|undefined, clearAt=-Infinity;
  let finish:Phrase|undefined;
  let oldSpeed=0,driveAt=-Infinity,driving=false,previousBounce=0,settled=false,settledAt=-Infinity;
  let priorX=0,priorY=0,hipSpeed=0,turn=0,tilt=0,nod=0;
  let driveLaunch=false;
  let fadeHand:Side|undefined;
  let shoulder=0,spinOff=0,reseal=-Infinity;
  function sample(s:MatchState,p:PlayerState,cue:Approach|undefined,response:Response,hand:Side,
    held:boolean,both:boolean,anticipate:boolean,prePass:number,passed:number,sendSide:Side,
    left:boolean,right:boolean,phase:number,ballY:number,tAngle:number,dt:number,init:boolean,openStep=false){
    // Core may already report CelebrateScore during the two rim contacts.
    // Wait for both the planted support and the visible drop through the net.
    if(init){outgoing=undefined;clearAt=-Infinity;}
    if(outgoing && s.phase===P.Inbound && s.score[p.team]>outgoing.score[p.team])
      clearAt=s.live+basketDelayTicks(outgoing)/60;
    else if(s.phase!==P.Inbound)clearAt=-Infinity;
    outgoing=s.owner===p.index&&(s.phase===P.Shot||s.phase===P.Dunk)?s:undefined;
    const a=p.actionId,t=clamp(p.actionPhase);
    const changed=init||prior!==a;
    const entry=changed||serial!==p.actionSerial;
    const released=!!(p.actionFlags&F.ReleasePassed);
    const two=!!(p.actionFlags&F.TwoHanded);
    const reset=!!s.stop||anticipate||prePass>0;
    const speed=Math.hypot(p.vx,p.vy);
    const follow=init?1:1-Math.exp(-dt*24);
    if(init){
      oldSpeed=hipSpeed=speed;turn=nod=tilt=0;
      goalTime=signalAt=driveAt=-Infinity;lastHand=hand;
      driving=settled=false;airStart=spinOff=0;
    }
    const changeHand=hand!==lastHand;
    hipSpeed=mix(hipSpeed,init?speed:Math.hypot(p.x-priorX,p.y-priorY)/dt,follow);
    priorX=p.x;priorY=p.y;
    const opponent=s.players[p.actionPartner];
    const reverse=a===A.BoxSpinOff&&prior===A.BoxPinned;
    const teammate=a===A.ScreenRoll||a===A.ScreenPop||a===A.ElbowSeal;
    const target=teammate?s.players[s.owner]:opponent;
    if(changed&&!reverse){
      const cross=target?(target.x-p.x)*p.faceY-(target.y-p.y)*p.faceX:0;
      if(isScreen(a)||isBox(a)||a===A.ElbowSeal){
        const slide=p.vx*p.faceY-p.vy*p.faceX;
        side=Math.abs(cross)>.045?sign(cross):Math.abs(slide)>.1?sign(slide):side;
      }else side=p.actionSide?sign(-p.actionSide):hand;
    }
    let phrase:Phrase|undefined=regular[a],clock=t,weight=1;
    const offCue=off(s,p,hand,left,right,reset||both||held&&a!==A.BallProtect,init);
    const check=stagger(s,p,init);
    shoulder=0;
    if(changed||changeHand){
      settled=init||prior===A.TT_Go_L||prior===A.TT_Go_R;
      if(changeHand&&!init)settled=false;
      settledAt=settled?-Infinity:s.live;
      driveAt=-Infinity;
    }
    if(a!==A.Dribble||speed<.98)driving=false;
    if(a===A.Dribble&&held&&!both&&!reset){
      const straight=1-smooth((Math.abs(tAngle)-.16)/.225);
      const loaded=hand>0?left:right;
      const increasing=cue&&cue.seconds>0?Math.hypot(cue.vx,cue.vy)>speed+.026:speed>oldSpeed+.01;
      if(!settled&&ballY>.79&&ballY>=previousBounce-.005){
        settled=true;settledAt=s.live;
      }
      if(!driving&&loaded&&straight>.6&&increasing&&speed>1.03&&speed<2.35&&t>.72&&t<.87&&!p.crossAge&&
         (settled||!changeHand&&s.live-signalAt>.14)){
        const ahead=cue?.next===A.Dribble?cue.until??.2:.2;
        driveAt=s.live-clamp(.2-ahead,0,.067);
        driving=settled=true;settledAt=-Infinity;
      }
      if(!straight||changeHand)driveAt=-Infinity;
      const step=(phase/tau+(hand>0?.5:0)+1)%1;
      const elapsed=s.live-driveAt;
      const entryWeight=1-smooth((elapsed-19/60)/.25);
      weight=(settled?smooth((s.live-settledAt)/.117):0)*straight*smooth((speed-.77)/.92);
      const out=cue?.different;
      if(out&&(out.action===A.PassChest||out.action===A.PassBounce||out.action===A.PassLob))
        weight*=smooth((out.until-.162)/.118);
      phrase=entryWeight>0?driveEntry:steadyDrive;
      clock=entryWeight>0?clamp(elapsed/.4):step;
    }else if(response.phrase){
      phrase=response.phrase;clock=response.phase;weight=response.weight;
    }else if(check){
      phrase=check.phrase;clock=check.phase;
    }else if(offCue&&(a===A.CallForBall||a===A.Cut||a===A.BallProtect)){
      phrase=offball[a];weight=offCue.weight;
    }else if(a===A.StepBack&&openStep){
      phrase=p.actionSpan<1?openPullback:stepBackForSpan(p.actionSpan);
      // The lane is anatomical. The action-side label can survive a court reflection.
      if(p.actionSpan<1)side=t<.5?sign(-hand):hand;
      else{
        // A mirrored shot can have an inherited label on the other side.
        // Yield to its unaltered exit only after both arms have lowered.
        const exit=p.actionSide?sign(-p.actionSide):hand;
        side=t<.886?hand:exit;
        if(hand!==exit)weight=1-smooth((t-.84)/.046)*(1-smooth((t-.886)/.042));
      }
    }else if(a===A.StepBack)phrase=stepBackForSpan(p.actionSpan);
    else if(a===A.Fadeaway)clock=fadePhase(t,p.actionAge,p.actionSpan,released,cue?.fadeRelease);
    else if(a===A.Dunk_AlleyOop){
      if(two)phrase=twoHandOop;
      if(p.actionSpan>0&&s.dunkCatch&&s.phase===P.Dunk&&p.index===s.owner){
        const meet=clamp(s.dunkCatch/p.actionSpan,.18,.748);
        clock=t<meet?.54*t/meet:t>=.79?t:mix(.54,.79,(t-meet)/(.79-meet));
      }
    }else if(a>=A.Dunk_OneHand&&a<=A.Dunk_Windmill){
      // The game can clear the clip on the slam tick. Keep this take until landing.
      if(entry){
        const ordinary=!(p.actionFlags&(F.Ultimate|F.Signature))&&!s.ultimate;
        longA=ordinary&&a===A.Dunk_OneHand&&s.dunkClip==='Dunk_A';
        finish=ordinary&&!s.oop&&!s.sky?rimgrazerFinish(s,p)??powerFinish(s.dunkClip,a,s,p):undefined;
      }
      if(longA){phrase=windmill[45];clock=dunkAPhase(p.actionAge);}
      else if(finish)phrase=finish;
    }else if(a===A.JumpPass){
      if(two)phrase=highOutlet;
    }else if(a===A.InboundPass)clock=inboundPhase(t,p.actionSpan,s.playDuration);
    else if(a===A.PassBounce&&released&&p.actionSpan>.401&&passed>=.19&&passed<.45&&p.z<.005){
      phrase=bounceRecovery;side=sendSide;weight=1-smooth((Math.max(speed,hipSpeed)-.04)/.15);
    }else if(a===A.ReboundGrab){
      if(changed)atFloor=p.z<.015&&held;
      if(held&&atFloor){
        phrase=groundBoard;clock=clamp((p.actionAge-.25)/.54);
      }else if(!held&&p.air>.25){
        phrase=missedBoard;clock=clamp((p.air-.25)/.25);
      }
    }else if(a===A.Putback){
      if(changed)airStart=prior===A.ReboundGrab?p.air:0;
      if(held&&t<.0001&&airStart>0){
        phrase=putbackReload;
        clock=p.z>.0005?.60*clamp((p.air-airStart)/Math.max(.01,.5-airStart)):
          .60+.40*(1-clamp(p.lock/.30));
      }
    }else if(cheering(a)){
      if(p.z>.001||p.air>0)goalTime=-Infinity;
      else if(goalTime===-Infinity)goalTime=Math.max(s.live,clearAt);
      weight=celebrationWeight(s,p,goalTime===-Infinity?0:s.live-goalTime,
        cue?.next!==undefined&&!cheering(cue.next)?cue.until:undefined,hipSpeed);
    }
    if(!cheering(a))goalTime=-Infinity;
    if(a===A.ScreenHit&&(p.actionSpan>=1.199||p.down>0||opponent?.actionId===A.ScreenSet&&
       opponent.actionPartner===p.index||(p.actionFlags&F.ContactActive)))weight=0;
    if(a===A.ScreenPop||a===A.ElbowSeal)
      weight*=1-smooth((speed-1.65)/2.45)*(a===A.ElbowSeal?1:1-smooth(t/.51));
    if(changed)reseal=!init&&a===A.BoxOut&&prior===A.BoxSpinOff?s.live:-Infinity;
    if(isBox(a)){
      // When the players exchange places, let the former spinner finish
      // clearing the near elbow before folding back into the seal.
      if(a===A.BoxOut)weight*=.22+.78*smooth((s.live-reseal-.10)/.12);
      const other=a===A.BoxOut?A.BoxPinned:A.BoxOut;
      if(a===A.BoxSpinOff){
        spinOff=changed?t:Math.max(spinOff,t);
        clock=spinOff;
      }else if(s.phase===P.Shot&&opponent?.actionId===other&&opponent.team!==p.team&&
          opponent.actionPartner===p.index&&p.z<.01&&opponent.z<.01&&
          opponent.index!==s.owner&&p.index!==s.owner&&
          p.actionFlags&opponent.actionFlags&F.ContactActive){
        shoulder=smooth((1.12-Math.hypot(p.x-opponent.x,p.y-opponent.y))/.29);
      }
      if(p.index===s.owner||a===A.BoxSpinOff&&s.phase===P.Loose)weight=0;
      if(!shoulder)weight*=1-.77*smooth((speed-1.5)/2.1);
    }
    if(a>=A.Dunk_OneHand&&a<=A.Dunk_AlleyOop&&
        (p.actionFlags&(F.Ultimate|F.Signature)||s.ultimate||s.dunkClip==='Dunk_H'||s.dunkClip==='Dunk_I'))
      weight=0;
    if(a>=A.StepBack&&a<=A.EuroStep||a>=A.Fadeaway&&a<=A.Putback){
      if(s.phase!==P.Carry&&s.phase!==P.Shot||s.oop||s.stop||s.ultimate||(!held&&!released&&s.owner!==p.index))
        weight=0;
    }
    if(a>=A.TT_Hold&&a<=A.Hesitation&&!held&&!released&&a!==A.StepBack&&a!==A.EuroStep)weight=0;
    if(reset&&a!==A.Down&&a!==A.DefenderBite&&a!==A.Block)weight=0;
    const lead=response.phrase?response.side:offCue?.side??check?.side??(phrase?.lead==='hand'?hand:
      phrase?.lead==='left'?1:phrase?.lead==='right'?-1:phrase?.lead==='reverse'?sign(-side):side);
    driveLaunch=phrase===driveEntry;
    // A reflected turn keeps its action-side label. Keep that turn
    // on the torso but give the follow-through to the last carrying hand.
    if(init||a!==A.Fadeaway||reset||s.owner!==p.index||s.ultimate||s.oop||p.down)fadeHand=undefined;
    else if(s.phase!==P.Shot)fadeHand=held?hand:undefined;
    const armLead=fadeHand&&released&&phrase===regular[A.Fadeaway]?fadeHand:lead;
    layer.sample(phrase,clock,armLead,weight);
    if(phrase===driveEntry)layer.crossfade(steadyDrive,(phase/tau+(hand>0?.5:0)+1)%1,
      smooth((s.live-driveAt-19/60)/.25));
    if(shoulder&&Math.abs(p.actionSpan-1.116)<.001&&(a===A.BoxPinned||a===A.BoxOut))
      layer.crossfade(boxContact[a],clamp((31*p.actionAge/p.actionSpan-8)/3),shoulder);
    // Ease the torso independently of pelvis and gaze. Do not let an old
    // movement push an already committed catch/pass or release off its seat.
    const rate=init||reset||held||released?1:1-Math.exp(-dt*32);
    const torsoSign=armLead===lead?1:-1;
    nod=mix(nod,layer.pitch,rate);turn=mix(turn,torsoSign*layer.twist,rate);tilt=mix(tilt,torsoSign*layer.roll,rate);
    if(changeHand)signalAt=s.live;
    previousBounce=ballY;oldSpeed=speed;lastHand=hand;
    serial=p.actionSerial;prior=a;
  }
  return {sample,steer:layer.steer,
    get side(){return layer.side;},get weight(){return layer.weight;},
    get twist(){return turn;},get pitch(){return nod;},get roll(){return tilt;},
    get driveLaunch(){return driveLaunch;},
    get brace(){return shoulder;}};
}
