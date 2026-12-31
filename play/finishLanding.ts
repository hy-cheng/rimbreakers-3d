import {Quaternion} from 'three';
import {EWebAction as A,PlayPhase as P,WebActionFlags as F,type MatchState,type PlayerState} from '../../sim/types';
import {Joint as J} from '../toon/mesh';
import type {Frame} from './performance';

type Sample=MatchState&{finishAge?:number};
type Flight={z:number;rate:number};

const gravity=9.81;
const turn=6.45; // radians a second, the same limit as the finish gaze
const longest=2; // seconds, the same limit as finishClock

// The simulation stops on the horn with everyone where they were. Let each
// player who was off the floor come down on finishAge. Run on the state from
// finishClock, before the drivers, so their own landings do the acting. Every
// height depends only on finishAge. The match state is never edited.
export function createFinishLanding(){
  let flights:Flight[]=[],live=-Infinity;
  let input:Sample|undefined,output:MatchState|undefined;
  let dunker=-1,seen=-Infinity;
  const eyes=new Quaternion();
  function reset(){flights=[];live=seen=-Infinity;input=output=undefined;dunker=-1;}

  function remember(s:MatchState){
    const dt=s.live-live;
    if(dt===0)return;
    const follow=dt>0&&dt<.07&&flights.length===s.players.length;
    flights=s.players.map((p,i)=>({z:p.z,
      rate:follow&&p.z>0&&flights[i].z>0?Math.max(-10,Math.min(10,(p.z-flights[i].z)/dt)):0}));
    live=s.live;
  }

  function fall(p:PlayerState,rate:number,age:number):PlayerState{
    // A block has its own jump arc, quicker than a free fall. Finish it on time.
    const arc=p.air>0&&p.actionSpan-p.actionAge>.03;
    const land=arc?Math.max(.1,p.actionSpan-p.actionAge):(rate+Math.sqrt(rate*rate+2*gravity*p.z))/gravity;
    const pull=2*(p.z+rate*land)/(land*land);
    if(age>=land)return {...p,z:0,vx:0,vy:0,air:0,actionId:A.Idle,actionSerial:p.actionSerial+1,pose:'None',
      actionAge:age-land,actionPhase:0,actionFlags:p.actionFlags&~(F.Airborne|F.ContactActive)};
    // Spend what is left of the action clock on the drop, so the arms come
    // down with the body.
    const left=Math.max(0,p.actionSpan-p.actionAge)*age/land;
    const actionAge=p.actionAge+left;
    return {...p,z:Math.max(0,p.z+age*(rate-pull*age/2)),air:p.air>0?p.air+left:0,
      actionAge,actionPhase:p.actionSpan>0?Math.min(1,actionAge/p.actionSpan):p.actionPhase};
  }

  // A tie resets the court for overtime on the scoring tick, so its hold is
  // drawn from the tick before. Only that retained pose still has a clip.
  // Give the scorer what a resolved dunk publishes: over the rim, stopped, off
  // the ball and with no height. powerImpact owns the grip and drop from there.
  function resolve(s:Sample):Sample{
    const p=s.players[s.owner];
    if(!p||!s.dunkClip||s.blocked||s.rimHit||s.stop||p.down||p.stun)return s;
    const x=(p.team?-1:1)*(s.courtLen/2-s.rimInset),players=s.players.slice();
    players[p.index]={...p,x,y:0,z:0,vx:0,vy:0,air:0,pose:'Celebrate_Score',
      actionFlags:p.actionFlags|F.ReleasePassed};
    return {...s,players,ballX:x,ballY:0,dunkClip:undefined,dunkTakeoff:undefined,dunkApex:undefined,dunkCatch:undefined};
  }

  function sample(s:Sample):MatchState{
    if(s===input&&output)return output;
    input=s;
    if(s.phase!==P.Final){remember(s);return output=s;}
    const shown=resolve(s),age=Math.min(longest,Math.max(0,s.finishAge??0));
    const flying=shown.players.some(p=>p.z>0&&!p.down&&!p.stun);
    if(!flying)return output=shown;
    const players=shown.players.map((p,i)=>
      p.z>0&&!p.down&&!p.stun?fall(p,flights[i]?.rate??0,age):p);
    // finishClock runs on after a shot. With no shot left the drivers would
    // otherwise be asked for the same instant until the menu.
    const clock=Number.isFinite(live)?Math.max(shown.live,live+age):shown.live;
    return output={...shown,players,live:clock};
  }

  // The ball drops through on the scorer's own axis, where the driver's chin
  // flips from one end of its range to the other. Turn the head there instead.
  // Call on the finished pose with the state returned by sample.
  function settle(s:MatchState,actors:readonly {frame?:Frame}[]){
    const dt=s.live-seen,held=s.phase===P.Final;
    if(s.phase===P.Dunk)dunker=s.owner;
    else if(!held||s.owner!==dunker||s.stop||s.blocked||s.rimHit){dunker=-1;return;}
    const a=actors[dunker],f=a?.frame;
    if(!f){dunker=-1;return;}
    seen=s.live;
    const head=f.pose[J.Head];
    if(!held||dt<0||dt>.07){eyes.copy(head.rotation);return;}
    eyes.rotateTowards(head.rotation,turn*dt);
    if(eyes.angleTo(head.rotation)<1e-4)return;
    const pose=f.pose.slice(),neck=pose[J.Neck].at;
    const bend=eyes.clone().multiply(head.rotation.clone().invert());
    pose[J.Head]={rotation:eyes.clone(),at:head.at.clone().sub(neck).applyQuaternion(bend).add(neck)};
    a.frame={...f,pose};
  }
  return {sample,settle,reset};
}
