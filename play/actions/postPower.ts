import { EWebAction as A, PlayPhase as P, type MatchState, type PlayerState } from '../../../sim/types';
import { courtHeight } from '../../../playerProfiles';
import { postGuardCue } from './post';

const clamp=(x:number)=>Math.min(1,Math.max(0,x));
function ease(t:number){
  const x=clamp(t);
  return x*x*(3-2*x);
}
const pulse=(t:number,start:number,peak:number,end:number)=>
  ease((t-start)/(peak-start))*(1-ease((t-peak)/(end-peak)));

// A visual estimate only. The simulation owns displacement and possession.
function advantage(h:PlayerState,d:PlayerState){
  const a=courtHeight(h.id),b=courtHeight(d.id);
  return a&&b?clamp(.5+(a-b)/.54):.5;
}

const rest={turn:0,pitch:0,roll:0,drop:0,depth:0,lateral:0,stance:0,width:0,split:0};

// X06-F16, F31–46 and F61–91. Gather over the outside shoe, drive
// through the near hip, then let the defender's ribs follow the belt.
// Sample the attacker's looping clock on both rigs, never the mark's
// actionAge (a change from shuffle to contest can occur mid-bump).
function bump(s:MatchState,p:PlayerState,h:PlayerState){
  const attack=p===h;
  const d=attack?s.players[h.actionPartner]:p;
  const cue=d&&postGuardCue(s,d);
  if(!attack&&!cue)return;
  const t=h.actionPhase,side=cue?.side||-h.actionSide||1;
  const weight=cue?.weight??0;
  // Live contact reports the same yield used by the simulation to move
  // the pair. Height is only a fallback on approach and older tapes.
  const yieldAtContact=h.postYield;
  const force=cue?(yieldAtContact===undefined?advantage(h,d):clamp(yieldAtContact)):.5;
  const load=pulse(t,.035,.32,.56);
  if(attack){
    const push=pulse(t,.32,.565,.87);
    const hit=push*weight;
    // A smaller handler has to sit harder and rocks back to the pocket.
    const recoil=pulse(t,.56,.69,.91)*weight*(1-force);
    return {
      drop:2.3+load*(2.5+1.6*(1-force))+recoil*1.6,
      depth:1.8*load-1.35*push-1.7*hit*force+2.1*recoil,
      lateral:side*(1.8*load-1.5*push),pitch:.076*load-.059*push+.093*recoil,
      turn:side*(.075*load-.095*push),roll:side*(.04*load-.055*push),
      stance:.88,width:15.5,split:side*7
    };
  }
  const yieldHip=pulse(t,.5,.655,.945)*(.36+.64*force);
  const yieldChest=pulse(t,.545,.695,.98)*(.25+.75*force);
  return {
    drop:weight*(1.5+load*2.5+yieldHip*1.6),depth:weight*(1.1*load-4.2*yieldHip),
    lateral:weight*side*1.65*yieldHip,pitch:weight*(.048*load-.157*yieldChest),
    turn:weight*side*.115*yieldChest,roll:-weight*side*.091*yieldChest,
    stance:weight*.84,width:16.8,split:-side*6
  };
}

// tt-7593710161252912392 F5–10 low seal, F15–20 rise to receive,
// F25–29 sit into the pivot. The catch solver retains both wrists.
function seal(s:MatchState,p:PlayerState){
  if(p.catchIntent!==1)return;
  const incoming=s.phase===P.Pass&&(p.actionId===A.CatchBall||p.actionId===A.CallForBall||
    p.actionId===A.ElbowSeal||p.actionId<=A.Jog);
  const held=s.phase===P.Carry&&s.owner===p.index&&
    (p.actionId===A.CatchBall||p.actionId===A.TT_Hold||p.actionId===A.BallProtect);
  if(!incoming&&!held)return;
  const side=-p.actionSide||1;
  // On a clean receipt CatchBall already includes .165 s of flight.
  const age=p.actionAge-(p.actionId===A.CatchBall?.165:0);
  const load=incoming?ease((Math.hypot(s.ballX-p.x,s.ballY-p.y)-.55)/1.55):ease(age/.145);
  return {
    drop:1.4+4.1*load,depth:-1.6*load,lateral:side*1.8*load,
    turn:-side*.14*load,pitch:.078*load,roll:side*.05*load,
    stance:.94,width:17.4,split:side*5.5
  };
}

function guardRange(p:PlayerState,h:PlayerState){
  if(p.team===h.team||p.reach||p.stun||p.down||p.air||p.z>.04||
    (p.actionPartner>=0&&p.actionPartner!==h.index)||
    !(p.actionId<=A.Sprint||p.actionId===A.DenyStance||
      p.actionId>=A.GuardStance&&p.actionId<=A.Contest))return Infinity;
  const x=h.x-p.x,z=h.y-p.y,gap=Math.hypot(x,z);
  if(gap<.01||gap>=1.05||x*p.faceX+z*p.faceY<=gap*.5)return Infinity;
  return gap;
}

function sealRead(s:MatchState,p:PlayerState){
  // Movement actions can omit the assignment. Prefer an explicit mark,
  // otherwise only the nearest facing opponent can meet the seal.
  const receiver=s.phase===P.Carry?s.players[s.owner]:s.players.find(q=>q.catchIntent===1);
  if(!receiver||receiver.catchIntent!==1||receiver.air||receiver.down||receiver.stun)return;
  const gap=guardRange(p,receiver);
  if(!Number.isFinite(gap))return;
  const request=seal(s,receiver);
  if(!request)return;
  const priority=gap+(p.actionPartner<0?2:0);
  for(const q of s.players){
    if(q===p)continue;
    const other=guardRange(q,receiver)+(q.actionPartner<0?2:0);
    if(other<priority||other===priority&&q.index<p.index)return;
  }
  const x=receiver.x-p.x,z=receiver.y-p.y;
  const w=ease((1.05-gap)/.32)*ease(((x*p.faceX+z*p.faceY)/gap-.5)/.46);
  if(!w)return;
  const size=advantage(receiver,p);
  const give=size*w;
  // Sink below a larger receiver. Equal-size bigs can defend upright.
  const brace=clamp((size-.5)*2)*w;
  return {
    drop:request.drop*w*.73+3.8*brace,depth:-2.3*give,lateral:0,
    turn:-request.turn*w,pitch:.07*w-.11*give+.16*brace,roll:-request.roll*w,
    stance:.8*w,width:16,split:-request.split
  };
}

export function createPostPower(){
  const out={...rest};
  return (s:MatchState,p:PlayerState,dt:number,init:boolean)=>{
    const h=s.players[s.owner];
    if(!init&&(s.freeze||s.paused))return out;
    if(s.stop||s.ultimate||s.oop||s.blocked||p.air||p.down||p.stun||p.z>.04||
        (s.phase!==P.Carry&&s.phase!==P.Pass)){
      return Object.assign(out,rest);
    }
    const target=s.phase===P.Carry&&h?.actionId===A.PostBackDown?bump(s,p,h):seal(s,p)??sealRead(s,p);
    if(!target&&out.stance===0)return out;
    if(!target&&(init||out.stance<.001))return Object.assign(out,rest);
    const weight=init||dt>.06?1:1-Math.exp(-Math.max(0,dt)*41);
    const goal=target??rest;
    // The shoe targets are absolute widths. Fade their influence only,
    // otherwise a releasing seal briefly pulls both shoes into the pelvis.
    if(target){
      out.width=goal.width;
      out.split=goal.split;
    }
    for(const key of ['turn','pitch','roll','drop','depth','lateral','stance'] as const)
      out[key]+=(goal[key]-out[key])*weight;
    return out;
  };
}
