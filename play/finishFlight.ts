import type {Vector3} from 'three';
import {EWebAction as A,PlayPhase as P,WebActionFlags as F,type MatchState} from '../../../src/sim/types';
import {rimHeight,rimRadius} from '../3d/rimPull';
import {ScoreStyle,scoringStyle} from './actions/scoringStyle';

// The last visible grip and the first free Core sample belong to different
// sockets. Never use the vector between them as a launch velocity.
export function createFinishFlight(radius:number){
  let slot=-1,serial=-1,order=-1,action=-1,age=-1;
  let dx=0,dz=0,lift=0,height=0,bowX=0,bowZ=0,end=0,rise=0;
  let followX=0,followZ=0,followY=0,tracked=false;
  function reset(){slot=-1;age=-1;tracked=false;}

  function apply(s:MatchState,ball:Vector3,previous:Vector3,velocity:Vector3,dt:number,contact:boolean,grip:number){
    const p=s.players[s.owner];
    const finish=p&&(p.actionId===A.EuroStep||
      (p.actionId===A.ScoopLayup&&scoringStyle(p)===ScoreStyle.SpinLayup)||
      (p.actionId===A.HookShot&&scoringStyle(p)===ScoreStyle.RunningHook));
    const clear=finish&&!s.stop&&!s.freeze&&!s.rimHit&&!s.blocked&&!s.paused&&
      !s.ultimate&&!s.oop&&!p.down&&!p.stun;
    if(contact||s.phase!==P.Shot){
      const continuous=slot===s.owner&&grip===slot&&p&&serial===p.actionSerial&&
        order===s.possessionId&&action===p.actionId&&dt>0&&dt<=.025;
      reset();
      if(clear&&contact&&s.phase===P.Carry&&!(p.actionFlags&F.ReleasePassed)&&
         s.possessionId!==undefined&&Number.isFinite(s.possessionId)){
        tracked=!!continuous;
        slot=s.owner;serial=p.actionSerial;action=p.actionId;order=s.possessionId;
      }
      return false;
    }

    const t=s.playElapsed,duration=s.playDuration;
    if(!clear||slot<0||slot!==s.owner||serial!==p.actionSerial||order!==s.possessionId||
       action!==p.actionId||!(p.actionFlags&F.ReleasePassed)||!(dt>0&&dt<=.025)||
       t===undefined||duration===undefined||!Number.isFinite(t)||!Number.isFinite(duration)||
       !(duration>.35&&t>=0&&t<duration)){
      reset();
      // Do not let a stale grip enter the generic shot blend on a seek.
      return !!finish&&grip>=0;
    }
    if(age<0){
      if(grip!==slot||t>dt+.0001){reset();return grip>=0;}
      const high=previous.y>=rimHeight;
      if((high&&(!tracked||action!==A.EuroStep))||ball.y>=previous.y){reset();return false;}
      const goal=(p.team?-1:1)*(s.courtLen*.5-s.rimInset);
      const x=previous.x-goal,z=previous.z,range=Math.hypot(x,z);
      // Undo just the elapsed horizontal advance of the free shot. Retain
      // Core's subsequent motion, including any changes of direction.
      const scale=duration/(duration-t);
      dx=x-(ball.x-goal)*scale;
      dz=z-ball.z*scale;
      height=previous.y;
      if(high){
        // Above the iron there is no upward lip crossing. Carry the measured
        // grip tangent into a parabola aimed at the basket at shot time.
        end=duration-.18;
        lift=velocity.y;
        followX=velocity.x+(x-dx)/duration;
        followZ=velocity.z+(z-dz)/duration;
      }else{
        lift=(rimHeight-height)/duration+4.905*duration;
        rise=Math.min(.46*duration,duration-.18);

        // A high scoop can already be under the near lip. Allow room to
        // clear the tube on the way up, along the actual radial direction.
        const crossing=(rimHeight-height)/lift;
        const outside=rimRadius+.042+radius; // goalImpact outline plus ball
        const deficit=Math.max(0,outside+.02-range*(1-crossing/duration));
        const near=Math.min(1,deficit/radius);
        const under=Math.min(1,Math.max(0,(outside-range)/radius));
        end=rise+near*(duration-.18-rise);
        const bow=deficit/Math.max(range,rimRadius);
        bowX=x*bow;bowZ=z*bow;

        // Close to the hoop keep the component sweeping around the
        // lip. Farther away let the travelling hand turn into the shot.
        const radial=(velocity.x*x+velocity.z*z)/Math.max(range*range,rimRadius*rimRadius);
        const carry=(1-near)*.75;
        followY=(.4+.48*under)*(Math.max(0,velocity.y)-lift);
        followX=near*(velocity.x-radial*x)+carry*(velocity.x+x/duration);
        followZ=near*(velocity.z-radial*z)+carry*(velocity.z+z/duration);
        if(!tracked)followX=followY=followZ=0;
      }
    }else if(t<=age||Math.abs(t-age-dt)>.001){
      reset();return false;
    }
    if(t>=end||duration-t<=.18){reset();return false;}
    age=t;
    if(height>=rimHeight){
      // Match the incoming velocity, then give the unmodified shot its
      // position and slope back before the rim and rebound handlers run.
      const u=t/end,w=(1-u)**2;
      ball.x+=w*(dx*(1+2*u)+followX*t);
      ball.z+=w*(dz*(1+2*u)+followZ*t);
      const y=height+lift*t+(rimHeight-height-lift*duration)*(t/duration)**2;
      const v=Math.max(0,(u-.2)/.8);
      ball.y=y+(ball.y-y)*v**3*(10+v*(6*v-15));
      return true;
    }
    // Retire the horizontal translation with zero terminal slope. The
    // outward component also vanishes before rimRattle takes ownership.
    const u=t/end,w=(1-u)*(1-u*u*u*u);
    // Ease away from the lip on ascent and return with zero slope.
    const arc=u*(1-u)*(1-u)*(2+18*u);
    const follow=t*(1-u)**3;
    ball.x+=dx*w+bowX*arc+followX*follow;
    ball.z+=dz*w+bowZ*arc+followZ*follow;
    if(t<rise){
      // Blend the grip tangent into the live ascent continuously across
      // rim height. Leave the actual apex and descent to Core.
      const v=t/rise,q=v*v;
      ball.y+=(height+lift*t-ball.y)*(1-q)*(1-q)*(1+2*q);
      ball.y+=followY*t*(1-v)**3;
    }
    return true;
  }
  return {apply,reset};
}
