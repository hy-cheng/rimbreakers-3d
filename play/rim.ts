import type { CourtCamera } from '../../../src/render/court';
import { missFlex } from '../../../src/render/3d/goalImpact';
import { PlayPhase as P, type MatchState } from '../../../src/sim/types';
import { rimHold } from './actions/rimHands';

// Player sampling sees every fixed tick in a catch-up batch. TV replays
// can run effects before the cast, so either path may see a state first.
interface Pull {
  finish:MatchState;
  holdTicks:number;
  ageTicks?:number;
}
const pulls=new WeakMap<CourtCamera,Pull>();
export function clearRimContact(cam:CourtCamera){
  pulls.delete(cam);
}

function sampleRimContact(cam:CourtCamera,s:MatchState){
  const pull=pulls.get(cam),last=pull?.finish;
  const p=s.players[s.owner];
  if(s.phase===P.Dunk&&p&&!s.blocked&&!s.rimHit){
    // Only the launch knows the variant. Keep the last owned frame for
    // the physical hand, action and any poster awarded during the flight.
    if(!pull||!last||pull.ageTicks!==undefined||last.owner!==s.owner||last.team!==s.team||
       last.players[last.owner].actionSerial!==p.actionSerial||s.live<last.live){
      pulls.set(cam,{finish:s,holdTicks:rimHold(s,p)});
    }else pull.finish=s;
    return;
  }
  if(!pull||!last)return;
  // At the horn the scorer remains owner in Final. The box score, not
  // the change to an inbounder, confirms the make in both cases.
  if(!s.blocked&&!s.rimHit&&s.live>=last.live&&s.live-last.live<=.21&&
     s.score[last.team]>last.score[last.team]&&s.players[last.owner]?.dunks>last.players[last.owner].dunks){
    return pull;
  }
  pulls.delete(cam);
}

// Consume the score once. VFX advances the spring by presentation time
// after this point, including during a held Final and a fractional replay.
export function takeRimContact(cam:CourtCamera,s:MatchState){
  const pull=sampleRimContact(cam,s);
  if(pull)pulls.delete(cam);
  return pull;
}

// A spring with one small overshoot. Settle exactly at rest, with zero
// slope, rather than perpetually vibrating the highlighted edge.
export function springResponse(age:number) {
  if(age<=0||age>=.258)return 0;
  if(age<.05)return Math.sin(age/.05*Math.PI*.5);
  if(age<.145)return .36+.64*Math.cos((age-.05)/.095*Math.PI);
  return -.14*(1+Math.cos((age-.145)/.113*Math.PI));
}

export function liveRim(){
  const angles:[number,number]=[0,0];
  let previous:MatchState|undefined,camera:CourtCamera|undefined;
  let side:0|1=0,impact=-Infinity,power=0;
  function reset(){
    if(camera&&missFlex.get(camera)===angles)missFlex.delete(camera);
    if(camera)clearRimContact(camera);
    camera=previous=undefined;
    angles[0]=angles[1]=power=0;
    impact=-Infinity;
  }
  function sample(cam:CourtCamera,s:MatchState){
    if(cam!==camera||previous&&s.live<previous.live)reset();
    const prev=previous;
    previous=s;
    camera=cam;
    // live can freeze before a buzzer dunk scores. Count the fixed samples
    // since contact inside this display batch, starting at zero on the make.
    const pull=sampleRimContact(cam,s);
    if(pull&&s!==prev)pull.ageTicks=pull.ageTicks===undefined?0:pull.ageTicks+1;
    // RimHit stays latched for the loose ball. A real iron miss is the
    // transition out of flight, never proximity alone or a block.
    if(prev && !prev.rimHit && s.rimHit && !s.blocked && !s.made &&
        (prev.phase===P.Shot||prev.phase===P.Dunk) && s.phase===P.Loose){
      side=s.ballX<0?1:0;
      const dt=Math.max(.001,s.live-prev.live);
      const descent=Math.max(0,(prev.ballZ-s.ballZ)/dt);
      power=.068+Math.min(.044,.015*descent);
      impact=s.live;
    }
    angles[0]=angles[1]=0;
    angles[side]=power*springResponse(s.live-impact);
    if(angles[side])missFlex.set(cam,angles);
    else if(missFlex.get(cam)===angles)missFlex.delete(cam);
  }
  return {reset,sample};
}
