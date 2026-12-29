import { EWebAction as A, WebActionFlags as F, PlayPhase as P, type MatchState, type PlayerState } from '../../../sim/types';
import { ScoreStyle } from './scoringStyle';

export const splitShotName='Between the Legs Stepback';

// Kenzo between260, seed 1, 60 Hz. Align the split, catch, hop, release
// and landing to the protected shot clock. The isolated shot starts at 295.
const crossPhase=[.0958,.3582,.5011,.5844,.6689,.8356,1];
export function splitShot(s:MatchState,p:PlayerState){
  if(p.actionId!==A.UltimateExec||p.ultName!==splitShotName||!(p.actionFlags&F.Ultimate)||
     p.index!==s.owner||!(s.phase===P.Tell||s.phase===P.Shot&&s.ultimate)||s.rimHit)return;
  const tick=p.actionAge*60;
  const t=tick<20?tick*.3:tick<47?6+(tick-20)*29/27:tick-12;
  const cross=t<18,shoot=t>=35,free=t>=112-1e-4;
  const k=Math.max(0,Math.min(5,Math.floor(t/3)));
  const span=cross?.4:shoot?2.149333:.824;
  const age=cross?span*(crossPhase[k]+(crossPhase[k+1]-crossPhase[k])*(t/3-k)):
    shoot?(t-35)/60:span*(.2408+.02*(t-18));
  const arc=(mid:number,width:number)=>Math.max(0,1-((t-mid)/width)**2);
  const z=.135*arc(58,10)+1.28*arc(114,26);
  // Use the live athlete's own rig, hand sockets and foot solver. Only the
  // pose reader sees these stages. The match retains its protected Ultimate.
  const actor:PlayerState={...p,actionId:cross?A.Crossover_L:shoot?A.StepBack:A.Dribble,
    actionAge:age,actionPhase:Math.min(1,age/span),actionSpan:span,
    actionSerial:p.actionSerial*3+(cross?0:shoot?2:1),actionSide:-1,actionMirror:true,
    actionFlags:(free?F.ReleasePassed:0)|(z>0?F.Airborne:0)|(!shoot&&!cross?F.Loop:0),
    pose:cross?'OB_Between_L':free?'Jumper':'None',crossAge:t<24?Math.max(1e-8,t/60):0,
    scoreStyle:cross||shoot?ScoreStyle.BetweenRetreat:ScoreStyle.Ordinary,
    hold:shoot&&!free?Math.max(1e-8,age):0,shotCue:shoot&&!free?1:0,z};
  const players=s.players.slice();
  players[p.index]=actor;
  return {actor,tick,state:{...s,players,ultimate:false,phase:free?P.Shot:P.Carry}};
}
