import {EWebAction as A,WebActionFlags as F,type PlayerState,type MatchState} from '../../sim/types';
import {scoringStyle,ScoreStyle} from './actions/scoringStyle';

// The directional sweep finishes during ascent. Spend its measured
// displacement across the jump, never past the collision-limited endpoint.
export function createFadeTravel(){
  let serial=-1,x=0,y=0,side=false,peak=0,remaining=0;
  const lag={x:0,y:0};
  return (s:MatchState,p:PlayerState,dt:number,reset:boolean)=>{
    const fade=p.actionId===A.Fadeaway&&scoringStyle(p)===ScoreStyle.Ordinary&&
      !(p.actionFlags&(F.Signature|F.Ultimate))&&!s.ultimate&&!s.oop&&!p.stun&&!p.down;
    const dx=p.x-x,dy=p.y-y;
    x=p.x;y=p.y;
    if(reset||dt<=0||dt>.05||s.stop){
      serial=-1;lag.x=lag.y=0;
    }
    if(!fade||p.actionSerial!==serial){
      serial=fade?p.actionSerial:-1;
      side=false;
      peak=0;
    }else if(!(p.actionFlags&F.ReleasePassed)&&!s.blocked){
      const distance=Math.hypot(dx,dy);
      if(!side&&distance>.001&&p.actionAge<.36){
        const rim=(p.team?-1:1)*(s.courtLen/2-s.rimInset)-x;
        side=Math.abs(dx*y+dy*rim)>.71*distance*Math.hypot(rim,y);
      }
      if(side&&distance<dt*6){
        lag.x+=dx;lag.y+=dy;
      }
    }
    // Follow the observed parabolic descent to its exact landing rather
    // than running out of lateral travel at the top of the jump.
    const left=Math.hypot(lag.x,lag.y);
    if(left){
      let distance=Math.max(0,left-1.04*dt);
      if(!side||s.blocked)distance=Math.max(0,left-3.6*dt);
      else if(p.actionFlags&F.ReleasePassed){
        if(!peak&&p.z>0){peak=p.z;remaining=distance;}
        if(peak){
          const t=Math.sqrt(Math.max(0,1-p.z/peak));
          distance=Math.min(left,remaining*(1-t)*(1-.34*t));
        }
      }
      const k=distance/left;
      lag.x*=k;lag.y*=k;
    }
    return lag;
  };
}
