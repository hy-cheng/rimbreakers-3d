import {EWebAction as Action,PlayPhase,type MatchState} from '../../../src/sim/types';

// Give the audience more time to see a change of hand, direction or level.
// Time the whole possession together. Simulation, support and grip still
// advance in the original 60 Hz increments, including at quarter speed.
export const handleRate=.85;

export function presentationRate(s:MatchState):number{
  if(s.phase!==PlayPhase.Carry||s.paused||s.freeze>0||s.stop||s.blocked||s.ultimate||s.oop)return 1;
  const p=s.players[s.owner];
  if(!p||p.lay>0||p.hold>0)return 1;
  switch(p.actionId){
    case Action.Crossover_L:
    case Action.Crossover_R:
    case Action.Spin_CW:
    case Action.Spin_CCW:
    case Action.Hesitation:
      return handleRate;
    case Action.StepBack:
      // The same action also covers a full gather and jump shot.
      return p.actionSpan<=.5?handleRate:1;
    default:return 1;
  }
}
