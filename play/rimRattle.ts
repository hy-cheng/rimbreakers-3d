import type {Vector3} from 'three';
import type {CourtCamera} from '../court';
import {PlayPhase, type MatchState} from '../../sim/types';
import {dropHeight,firstIron,rattleBlend,rattleSpan} from './basketTiming.ts';
import {rimHeight} from '../3d/rimPull';
import {rimDrop} from '../3d/goalImpact';

function ease(u:number){
  u=Math.max(0,Math.min(1,u));
  return u*u*(3-2*u);
}

// The score clock never waits for the ball. Borrow the end of flight and
// the free fall before the first inbound bounce for two contacts with iron.
export function createRimRattle(){
  let camera:CourtCamera|undefined;
  let side=0,score=0,goal=0,x=0,z=0,at=0,span=0;
  function reset(){
    if(camera)rimDrop.delete(camera);
    camera=undefined;
  }
  function sample(cam:CourtCamera,s:MatchState & {finishAge?:number},ball:Vector3){
    if(camera&&camera!==cam)reset();
    const left=(s.playDuration??Infinity)-(s.playElapsed??0);
    const contact=rattleSpan(s);
    const shot=contact>0;
    const final=s.phase===PlayPhase.Final;
    let age=-left;
    if(shot){
      // Account for the flight still running after the game clock expires.
      // Use time to contact, including on repeated paints at 0:00.
      if(!camera||side!==s.team||s.score[side]!==score||Math.abs(s.live+left-at)>.05){
        reset();
        camera=cam;
        side=s.team;
        score=s.score[side];
        goal=(side?-1:1)*(s.courtLen/2-s.rimInset);
        const angle=Math.atan2(s.ballY,s.ballX-goal)+(s.owner%2 ? .38 : -.38);
        x=Math.cos(angle);z=Math.sin(angle);
        span=contact;
      }
      at=s.live+left;
    }else{
      // A basket can be credited a few ticks before the horn. The same
      // rattle then spans Inbound and Final. Preserve its elapsed part.
      age=final ? Math.max(0,s.live-at)+(s.finishAge??0) : s.live-at;
      if(!camera||(!final&&s.phase!==PlayPhase.Inbound)||s.score[side]<=score||
         age<-.001||age>=.54||s.blocked||s.stop||s.rimHit){
        reset();
        return;
      }
    }

    const t=age+firstIron;
    if(t<0){
      const mix=ease((t+.14)/.14);
      // Retain the descent velocity right up to the first contact.
      ball.x+=(goal+.18*x-ball.x)*mix;
      ball.z+=(.18*z-ball.z)*mix;
      ball.y+=(rimHeight+.17-2.6*t-ball.y)*mix*mix;
      return;
    }
    const u=Math.min(1,t/span);
    const fall=Math.max(0,t-span);
    const radial=.18-.30*u+.12*ease(fall/.115);
    const rise=fall>0 ? dropHeight(fall) : .17-.03*u+1.8*span*u*(1-u);
    const join=rattleBlend(age);
    ball.x+=(goal+x*radial-ball.x)*(1-join);
    ball.z+=(z*radial-ball.z)*(1-join);
    ball.y+=(rimHeight+rise-ball.y)*(1-join);
    if(!shot){
      const delay=span-firstIron+.10;
      rimDrop.set(cam,{side,ball,age:Math.max(0,age-delay*(1-ease((age-.32)/.22)))});
    }
  }
  return {sample,reset};
}
