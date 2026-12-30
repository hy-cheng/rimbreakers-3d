import type {Vector3} from 'three';
import {EWebAction as A,PlayPhase,WebActionFlags as F,type MatchState} from '../../../sim/types';
import {clamp,Joint,smooth,v} from '../../toon/mesh';
import type {CastPose} from '../contact';
import {gameBallRadius} from '../size';
import {openingGrip} from './openingGrip';

// A dead-ball reset can spend several seconds at the same hand-height
// proxy before the server arrives. Let it fall and lose energy on the floor.
function drop(height:number,time:number){
  const g=9.81,fall=Math.sqrt(2*Math.max(0,height-gameBallRadius)/g);
  if(time<fall)return height-.5*g*time*time;
  time-=fall;
  let rise=fall*.68;
  for(let i=0;i<5;i++,rise*=.68){
    if(time<2*rise)return gameBallRadius+g*time*(rise-.5*time);
    time-=2*rise;
  }
  return gameBallRadius;
}

// A queued outlet gets exactly one held tick. Receive the return on the
// last braking steps, then drive the first part of the flight with the hands.
export function createInboundReturn(){
  const pocket=v(),reach=v();
  let owner=-1,dropAt=Infinity,held=false;
  function reset(){owner=-1;dropAt=Infinity;held=false;}
  function apply(s:MatchState,actor:CastPose|undefined,ball:Vector3,valid:boolean){
    if(s.phase!==PlayPhase.Inbound){reset();return;}
    const p=s.players[s.owner],frame=actor?.frame;
    if(!valid||owner!==s.owner)reset();
    if(!actor||!frame||!p||s.stop||p.down||p.stun||p.air||s.freeze){
      reset();return;
    }
    const u=actor.b.unit;
    const ribs=frame.pose[Joint.Chest].at.y-4.5;
    owner=s.owner;
    if(p.actionId!==A.InboundPass){
      held=false;
      if(s.playElapsed!==0)return;
      if(!s.made){
        dropAt=Math.min(dropAt,s.live);
        ball.y=drop(ball.y,s.live-dropAt);
      }
      if(p.actionId>A.Sprint)return;
      const outside=Math.max(Math.abs(p.x)-s.courtLen*.5,Math.abs(p.y)-s.courtWid*.5);
      const speed=Math.hypot(p.vx,p.vy);
      const brake=clamp(Math.min((outside+.24)/.68,(3.35-speed)/2.35,(2.95-ball.y)/.9));
      if(!brake)return;
      // Open ahead of the incoming ball, then cushion it into the same
      // low rib pocket the driver uses for a stationary two-hand hold.
      const receive=smooth(brake),forward=19+5*(1-receive);
      pocket.set(p.faceX*forward,ribs,p.faceY*forward)
        .add(frame.origin).multiplyScalar(u);
      // Approach from in front of the open palms. A straight line from
      // under the rim cuts through the near hand on a diagonal return.
      const bow=4*receive*(1-receive);
      ball.lerp(pocket,receive*(2-receive));
      ball.x+=p.faceX*.33*bow;
      ball.z+=p.faceY*.33*bow;
      if(!s.made)ball.y+=.32*bow;
      pocket.add(reach.subVectors(ball,pocket).clampLength(0,5*u));
      openingGrip(p,frame,u,pocket,0,smooth(brake*1.12));
      return;
    }
    dropAt=Infinity;
    if(!(p.actionFlags&F.ReleasePassed)){
      if(!frame.contact)return;
      held=true;
      pocket.copy(ball);
      openingGrip(p,frame,u,ball,0,1);
      return;
    }
    // Use the pass clock even when a replay starts on a free tick. The
    // duration can change at release if the receiver has changed lanes.
    const duration=s.playDuration??0,pickup=p.actionSpan-duration;
    const age=p.actionAge-pickup,span=Math.min(.54,duration-.19);
    if(pickup<.001||age<=0||age>=span)return;
    if(!held){
      // No prior grip or flight offset survives a seek. Reconstruct the
      // chest-to-proxy difference only for the beginning of this throw.
      pocket.set(p.faceX*19,ribs,p.faceY*19).add(frame.origin).multiplyScalar(u);
      reach.set(p.x,1.30,p.y).sub(pocket);
      ball.addScaledVector(reach,-(1-age/span));
    }
    // Accelerate out of the grip on the release tick. Shed the small
    // distance lag well before the receiver starts their catch.
    const ramp=Math.min(.135,span*.5);
    const travel=age<ramp?age/(2*ramp)+.12*(1-age/ramp)**2:1-ramp/(2*age);
    const fade=1-smooth((age-ramp)/(span-ramp));
    ball.lerp(pocket,(1-travel)*fade);
    ball.y+=u*6.5*smooth(age/.075)*(1-smooth((age-ramp)/.20));
    openingGrip(p,frame,u,ball,age,1);
  }
  return {apply,reset};
}
