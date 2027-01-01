import {PlayPhase as P,type MatchState} from '../../../src/sim/types';
import {gameBallRadius} from './height';

// Live and TV can redraw a final score at a fractional age. Interactive
// play continues sampling fixed 60 Hz snapshots, including at the horn.
type Sample = MatchState & {finishAge?:number};

// A rim-out or an earlier make can leave the ball in free flight at
// the horn. That Final snapshot has no new shot for the product to play.
function freeFlight(a:Sample,b:Sample){
  const dt=b.live-a.live;
  if(!(dt>0 && dt<.07) || b.phase!==a.phase || b.owner!==a.owner ||
    b.ot!==a.ot || b.ballZ<gameBallRadius || b.stop || b.blocked)return;
  const inbound=b.phase===P.Inbound && b.made && !b.playElapsed && !a.playElapsed;
  if(!inbound && !(b.phase===P.Loose && b.rimHit))return;
  const dx=(b.ballX-a.ballX)/dt,dy=(b.ballY-a.ballY)/dt,dz=(b.ballZ-a.ballZ)/dt;
  if(Math.hypot(dx,dy,dz)>15 || (inbound && (dz>=0 || b.ballZ<.4)))return;
  const g=9.81,vz=dz-g*dt/2;
  const impact=Math.sqrt(vz*vz+2*g*(b.ballZ-gameBallRadius));
  const landed=(impact+vz)/g;
  return (age:number)=>{
    const t=age-landed, distance=Math.min(age,landed)+.55*Math.max(0,t);
    const height=t<0 ? b.ballZ+age*(vz-g*age/2) : gameBallRadius+t*(impact*.55-g*t/2);
    return {ballX:b.ballX+dx*distance,ballY:b.ballY+dy*distance,ballZ:Math.max(gameBallRadius,height)};
  };
}

export function createFinishClock(){
  let previous:Sample|undefined, displayed:MatchState|undefined;
  let release:number|undefined, free:ReturnType<typeof freeFlight>;
  function reset(){
    previous=displayed=undefined;
    free=undefined;
    release=undefined;
  }
  function sample(s:Sample):MatchState {
    if(previous===s && displayed)return displayed;
    const last=previous, prior=displayed;
    previous=s;
    let live=s.live;
    if(s.phase!==P.Final)free=last&&s.time<.25?freeFlight(last,s):undefined;
    else if(free){
      if(last && !s.stop && !s.blocked && s.time<=0 && s.ot===last.ot &&
        s.live>=last.live && s.live-last.live<.07 && s.owner===last.owner &&
        s.score[0]===last.score[0] && s.score[1]===last.score[1]){
        const elapsed=Math.max(0,Math.min(2,s.finishAge??0));
        release=undefined;
        displayed={...s,...free(elapsed),live:s.live+elapsed};
        return displayed;
      }
      free=undefined;
    }
    // The clock can run out during an active shot or dunk. The play clock
    // keeps running until the shot is resolved, including the scoring tick.
    if(last && prior && s.time<=0 && s.live>=last.live && s.live-last.live<.21 &&
       !s.stop && !s.rimHit && !s.blocked && s.ot===last.ot){
      if(last.phase===P.Shot && s.owner===last.owner && (s.phase===P.Shot||s.phase===P.Final)){
        // A shooter can land and switch to idle before the ball arrives.
        // Track the shot, not the shooter's current skeleton action.
        release=undefined;
        const step=(s.playElapsed??0)-(last.playElapsed??0);
        if(step>0 && step<.21)live=Math.max(live,prior.live+step);
        else if(step===0)live=Math.max(live,prior.live);
        if(s.phase===P.Final){
          // The OT presentation reuses the last pose with the new score.
          // Its playElapsed has no final step but the ball still has one.
          if(live<=prior.live)live=prior.live+1/60;
          release=live;
          live+=s.finishAge??0;
        }
      }else if(last.phase===P.Dunk && s.owner===last.owner && (s.phase===P.Dunk||s.phase===P.Final)){
        release=undefined;
        const p=last.players[last.owner];
        const scored=s.phase===P.Final && p && s.score[p.team]>last.score[p.team] &&
          s.players[p.index]?.dunks>p.dunks;
        const step=(s.playElapsed??0)-(last.playElapsed??0);
        if((s.phase===P.Dunk && p && s.players[s.owner]?.actionSerial===p.actionSerial) || scored){
          if(step>0 && step<.21)live=Math.max(live,prior.live+step);
          else if(scored)live=prior.live+1/60;
          else if(!step)live=prior.live;
          if(scored){
            release=live;
            live+=s.finishAge??0;
          }
        }
      }else if(release!==undefined && s.phase===P.Final && last.phase===P.Final &&
               s.owner===last.owner && s.live===last.live && s.score[0]===last.score[0] && s.score[1]===last.score[1]){
        const age=s.finishAge??(prior.live-release+(s.paused?0:1/60));
        live=release+Math.min(2,Math.max(0,age));
      }else release=undefined;
    }else release=undefined;
    // Final leaves the scorer at the strike forever. Finish only that
    // action on the same clock as the free ball, without starting another.
    if(release!==undefined && live>release){
      const p=s.players[s.owner];
      if(p && p.actionSpan>0 && p.actionPhase<1){
        const age=Math.min(p.actionSpan,p.actionAge+(live-release));
        const players=s.players.slice();
        players[p.index]={...p,actionAge:age,actionPhase:age/p.actionSpan};
        displayed={...s,players,live};
        return displayed;
      }
    }
    // Keep the simulator, VFX and camera on their original clocks.
    displayed=live===s.live?s:{...s,live};
    return displayed;
  }
  return {sample,reset};
}
