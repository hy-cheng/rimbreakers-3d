import {EWebAction as A,type MatchState,type PlayerState} from '../../../../src/sim/types';

// The Ultimate uses the power draw's circle, single grip and landing.
// A self-lob also uses #45, so require the actual clip.
export function breakaway(s:Pick<MatchState,'dunkClip'>,p?:Pick<PlayerState,'actionId'>){
  return p?.actionId===A.Dunk_Windmill&&s.dunkClip==='Power_Breakaway_Swing';
}

// Evaluate once at the start of the action. The throw and the pose both
// keep that choice after scoring clears the playback sidecar.
export function powerVariant(s:Pick<MatchState,'dunkClip'|'dunkRoll'>,
  p:Pick<PlayerState,'actionId'|'y'|'vx'|'vy'>){
  const odd=((s.dunkRoll??0)+Math.round(Math.abs(p.y)*4)+Math.round(Math.hypot(p.vx,p.vy)*3))%2===1;
  const legacy=s.dunkRoll===undefined;
  switch(s.dunkClip){
    case 'Power_High_Ball':
    case 'Power_Inside_Clutch':
    case 'Power_Off_Axis':
    case 'Power_Long_Lever':
      if(p.actionId===42)return !legacy&&odd?'PD1A03':'pd2-f4185';
      break;
    case 'Power_Crowd_Hammer':
    case 'Power_Drop_Step':
      if(p.actionId===43)return !legacy&&!odd?'pd2-f0000':'PD1A04';
      break;
    case 'Dunk_Tomahawk':
    case 'Power_Split_Tomahawk':
      if(p.actionId===44)return !legacy&&odd?'pd2-f1943':'pd2-f0223';
      break;
    case 'Power_Breakaway_Swing':
      if(p.actionId===45)return 'PD1B08';
  }
}
