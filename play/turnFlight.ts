import {movingFade} from './fadeRise';
import {inMotion} from '../2d/anticipation';
import type {Vector3} from 'three';
import {EWebAction as A,PlayPhase as P,WebActionFlags as F,type MatchState} from '../../../src/sim/types';
import {ScoreStyle,scoringStyle} from './actions/scoringStyle';

// Core moves from its carry socket to a different launch socket. That
// displacement is not a velocity. Translate the live shot from the last
// visible grip, then shed only the translation, with zero slope at rejoin.
export function createTurnFlight(){
  let slot=-1,serial=-1,order=-1,action=-1,age=-1,end=0,heldY=0;
  let dx=0,dy=0,dz=0,low=false,style=0;
  let moving=false,vx=0,vy=0,vz=0;
  let descent=0;
  let sample=-1,rawY=0,expected=0,adjustY=0,flatten=0;
  function reset(){slot=-1;age=-1;moving=false;}
  function apply(s:MatchState,ball:Vector3,previous:Vector3,dt:number,contact:boolean,grip:number){
    const p=s.players[s.owner];
    const fade=p&&movingFade(p);
    const tagged=fade||p&&p.actionId===A.StepBack&&scoringStyle(p)===ScoreStyle.BetweenRetreat;
    const same=slot===s.owner&&slot>=0&&p&&scoringStyle(p)===style&&
      p.actionSerial===serial&&p.actionId===action&&s.possessionId===order;
    const clear=tagged&&!s.stop&&!s.paused&&!s.freeze&&!s.blocked&&!s.rimHit&&!s.oop&&!s.ultimate&&!p.down&&!p.stun;
    if(contact||s.phase!==P.Shot){
      reset();
      if(clear&&contact&&s.phase===P.Carry&&!(p.actionFlags&F.ReleasePassed)&&
         s.possessionId!==undefined&&Number.isFinite(s.possessionId)){
        // Measure only consecutive displayed grips. A registration
        // change between Core sockets is never a sample of velocity.
        if(fade&&same&&grip===s.owner&&dt>0&&dt<=.025){
          vx=(ball.x-previous.x)/dt;
          vy=(ball.y-previous.y)/dt;
          vz=(ball.z-previous.z)/dt;
          moving=Number.isFinite(Math.hypot(vx,vy,vz));
        }
        style=scoringStyle(p);slot=s.owner;serial=p.actionSerial;action=p.actionId;order=s.possessionId;heldY=s.ballZ;
      }
      return false;
    }
    const t=s.playElapsed,duration=s.playDuration;
    if(!clear||!same||!(p.actionFlags&F.ReleasePassed)||!(dt>0&&dt<=.025)||
       t===undefined||duration===undefined||!Number.isFinite(t)||!Number.isFinite(duration)||
       !(duration>.35&&t>=0&&t<duration)){
      reset();
      // A different shooter or a seek cannot borrow the old grip through
      // the generic carry blend either. Leave the raw shot untouched.
      return !!tagged&&grip>=0;
    }
    if(age<0){
      if(grip!==slot||t>dt+.0001){reset();return grip>=0;}
      // With measured grips use the same launch on either side of
      // the registration boundary. A single grip keeps the stock path.
      low=!!fade&&(moving||previous.y<=3.05||ball.y>=previous.y);
      if(!low&&scoringStyle(p)===ScoreStyle.OneLegFade){
        reset();
        return false;
      }
      if((!low&&(previous.y<=3.05||ball.y>=previous.y))||(!moving&&ball.y<=heldY)||
         previous.distanceToSquared(ball)>=2.56){
        reset();
        return false;
      }
      // Estimate only the first free tangent from the actual exit to
      // the basket over the shot clock. Never sample a second arc.
      const goal=(p.team?-1:1)*(s.courtLen*.5-s.rimInset);
      const first=moving?t:dt;
      const span=duration-t+first;
      const step=first/span;
      dx=previous.x+(goal-previous.x)*step-ball.x;
      dz=previous.z-previous.z*step-ball.z;
      // Expire on Core time, including a partial first sample.
      // Leave the last two thirds and any known swat to the live path.
      const blend=moving?Math.min(.30,duration/3):Math.min(.23,duration*.25);
      end=blend;
      if(fade){
        // A paired replay swat has a real contact deadline. Leave an
        // immediate swat to the contact pass, without a competing blend.
        for(const defender of s.players){
          if(defender.team===p.team||defender.actionId!==A.Block||defender.actionPartner!==s.owner)continue;
          const swat=inMotion(s,defender.index)?.swatIn;
          if(swat!==undefined&&Number.isFinite(swat))end=Math.min(end,t+swat);
        }
        if(end<=t+dt){reset();return true;}
      }
      if(moving){
        // Estimate the forward tangent from range and remaining flight.
        // Bound the 45-degree estimate by the vertical speed budget of
        // a return to rim height under one to two gravities.
        const x=(goal-previous.x)/span,z=-previous.z/span;
        const horizontal=Math.hypot(x,z);
        const y=Math.max(4.905*span,Math.min(horizontal,9.81*span)+(3.05-previous.y)/span);
        // Ignore implausible held displacements continuously, including
        // registration noise across very small display intervals.
        const speed=Math.hypot(x,y,z);
        const ratio=Math.hypot(vx,vy,vz)/speed;
        // The registration has to be covered over the entire blend.
        // Allow part of that catch-up while the fingers still support
        // the ball. A descending grip cannot drive the new arc down.
        dy=previous.y+y*first-ball.y;
        const miss=Math.hypot(dx,dy,dz);
        const trust=Math.max(0,1-Math.max(ratio*ratio,miss/(speed*end)));
        const along=horizontal>0?(vx*x+vz*z)/(horizontal*horizontal):0;
        // On a flat shot more of the forward push must precede separation.
        const carry=horizontal>y?y/horizontal:1;
        const forward=Math.min(1,Math.max(0,4*along));
        // On a descending post the last grip follows the falling torso.
        // Compare its downward travel with the vertical registration
        // error before trusting it as an outgoing tangent.
        const fall=-vy*end;
        const falling=style===ScoreStyle.PostTurn&&fall>0&&end===blend
          ?fall/(fall+Math.max(Math.abs(dy),Math.abs(ball.y-previous.y))):0;
        descent=falling>0?falling*(-vy)/(y-vy):0;
        vx=(forward*vx-x)*trust*carry;
        vz=(forward*vz-z)*trust*carry;
        vy=(Math.max(0,vy)-y)*trust;
        if(falling){
          // Open on the rim bearing. Retain the shallow arc bound.
          vx+=falling*(x*(carry-1)-vx);
          vz+=falling*(z*(carry-1)-vz);
          vy*=1-falling;
        }
        sample=t;rawY=ball.y;expected=y;adjustY=flatten=0;
        // Start shedding the offset at release. Only a shortened, known
        // contact window needs normalization to avoid a large first step.
        if(end<blend){
          const u=t/end,start=(1-u)**3*(1+3*u);
          dx/=start;dy/=start;dz/=start;
        }
      }else{
        // A single grip keeps the original socket translation.
        dy=low?previous.y-heldY:previous.y+(3.05-previous.y)*step+4.905*(duration-t)*dt-ball.y;
        const u=t/end,w=(1-u)*(1-u);
        dx/=w*(1+2*u);
        dz/=w*(1+2*u);
        if(!low)dy/=w;
      }
    }else if(t<=age||Math.abs(t-age-dt)>.001){
      reset();
      return false;
    }
    const second=age>=0&&age===sample;
    age=t;
    const u=t/end;
    if(u>=1){reset();return false;}
    const w=(1-u)*(1-u);
    if(moving){
      // Only two consecutive free samples can measure the live tangent.
      // For y = y0 + slope*t - bend*t², subtract the rim chord from
      // the measured secant to estimate bend. Ignore falls and impulses.
      const elapsed=t-sample;
      if(second){
        const rise=(ball.y-rawY)/elapsed;
        const bend=(rise-(3.05-rawY)/(duration-sample))/(duration-t);
        const slope=rise+bend*(sample+t);
        // Fade unreliable observations outside the launch estimate's
        // acceleration range instead of switching tangents at a cutoff.
        const confidence=Math.min(1,bend/4.905,2-bend/9.81,rise/(4.905*(duration-t)));
        if(confidence>0){
          const shallow=Math.max(0,1-slope/expected);
          flatten=confidence*shallow;
          // A falling grip already gave up its opposing tangent.
          // Avoid reapplying the full braking correction one sample later.
          adjustY=confidence*(expected-slope)*(1-shallow)*(slope>expected?1-descent:1);
        }
      }
      // Ease out the held tangent earlier on a shallow arc. The slope
      // refinement starts at the first free point, never at a grip.
      // Both translations vanish with zero slope and curvature at end.
      const tail=w*(1-u),shift=tail*(1+3*u);
      const fraction=1-tail;
      const forward=t*tail*(1-flatten*fraction*fraction*(3-2*fraction));
      const v=elapsed/(end-sample);
      ball.x+=dx*shift+vx*forward;
      ball.y+=dy*shift+vy*t*tail+adjustY*elapsed*(1-v)**3*(1+3*v);
      ball.z+=dz*shift+vz*forward;
      return true;
    }
    ball.x+=dx*w*(1+2*u);
    ball.z+=dz*w*(1+2*u);
    ball.y+=dy*w*(low?1+2*u:1);
    return true;
  }
  return {apply,reset};
}
