import type {Vector3} from 'three';
import {PlayPhase as P,type MatchState} from '../../sim/types';
import {rimHeight} from '../3d/rimPull';
import {firstIron,rattleSpan} from './basketTiming';
import {gameBallRadius} from './height';

type Sample=MatchState&{finishAge?:number};
type Drop={x:number;start:number;top:number;vz:number;roll:number};

const g=9.81;

// Sample the collisions analytically. All subsequent rebounds start at the
// actual floor crossing, even on a long draw or a duplicate display sample.
export function bounce(age:number,top:number,vz:number){
  const speed=Math.sqrt(vz*vz+2*g*Math.max(0,top-gameBallRadius));
  const first=(speed+vz)/g;
  if(age<first)return {height:top+age*(vz-g*age/2),travel:0};
  let left=age-first,up=speed*.56;
  while(up>.22 && left>=2*up/g){
    left-=2*up/g;
    up*=.56;
  }
  return {height:gameBallRadius+(up>.22?left*(up-g*left/2):0),
    travel:1-Math.exp(-.82*(age-first))};
}

function release(p:Sample,s:Sample):Drop|undefined{
  if((p.phase!==P.Shot&&p.phase!==P.Dunk)||p.blocked||p.rimHit||p.stop||
     p.ot!==s.ot||s.owner!==p.owner||s.time>0||s.score[p.team]<=p.score[p.team]||
     s.live<p.live||s.live-p.live>.1||(s.finishAge??0)>.25)return;
  const span=rattleSpan(p),x=(p.team?-1:1)*(p.courtLen/2-p.rimInset);
  // Pick the less crowded side of the floor under the basket. A dead ball
  // loses forward speed in the net and picks up a small roll off the floor.
  let balance=0;
  for(const q of s.players){
    if(Math.abs(q.x-x)<1.4&&Math.abs(q.y)<1.6)balance+=Math.sign(q.y)/(1+Math.abs(q.y));
  }
  return {x,roll:balance>0?-.64:.64,start:span?span-firstIron:0,
    top:rimHeight+(span?.14:0),vz:span?-.98:p.phase===P.Dunk?-3.2:-2.35};
}

function falling(b:Vector3,d:Drop,age:number){
  const t=age-d.start;
  if(t<0)return;
  const {height,travel}=bounce(t,d.top,d.vz);
  b.y=height;
  // Keep the two horizontal iron contacts and the return to rim centre.
  if(t>=.13){
    b.x=d.x+Math.sign(d.x)*.34*travel;
    b.z=d.roll*travel;
  }
}

// The horn stops the match clock. Keep the one scored ball moving until
// the next period supplies its own inbound ball.
export function createFinishFollow(){
  let last:Sample|undefined,drop:Drop|undefined;
  function reset(){last=drop=undefined;}
  function sample(s:Sample,ball:Vector3){
    const p=last;
    last=s;
    if(!p||s.phase!==P.Final||s.live<p.live||s.live-p.live>.12||
        s.players.length!==p.players.length){
      drop=undefined;
      return;
    }
    if(p.phase!==P.Final)drop=release(p,s);
    else if((s.finishAge??0)<(p.finishAge??0)-1e-6||s.ot!==p.ot||
      s.score[0]!==p.score[0]||s.score[1]!==p.score[1])drop=undefined;
    if(drop)falling(ball,drop,s.finishAge??0);
  }
  return {sample,reset};
}
