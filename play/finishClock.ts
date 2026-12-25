import {PlayPhase as P,type MatchState} from '../../../src/sim/types';

// Live and TV can redraw a final score at a fractional age. Interactive
// play continues sampling fixed 60 Hz snapshots, including at the horn.
type Sample = MatchState & {finishAge?:number};

export function createFinishClock(){
  let previous:Sample|undefined, displayed:MatchState|undefined;
  let release:number|undefined;
  function reset(){
    previous=displayed=undefined;
    release=undefined;
  }
  function sample(s:Sample):MatchState {
    if(previous===s && displayed)return displayed;
    const last=previous, prior=displayed;
    previous=s;
    let live=s.live;
    // The game clock can run out during an active dunk. The play clock
    // keeps running until the shot is resolved, including the scoring tick.
    if(last && prior && s.time<=0 && s.live>=last.live && s.live-last.live<.21 &&
       !s.stop && !s.rimHit && !s.blocked && s.ot===last.ot){
      if(last.phase===P.Dunk && s.owner===last.owner && (s.phase===P.Dunk||s.phase===P.Final)){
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
