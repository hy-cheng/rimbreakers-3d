import type {Vector3} from 'three';
import type {MatchState} from '../../sim/types';
import {armJoint,clamp,digitIndex,Joint,legJoint,smooth,v} from '../toon/mesh';
import {sides} from '../toon/roster';
import {soleHeight} from '../toon/shoes';
import {refitLimb} from '../play/pushOff';
import type {Frame} from '../play/performance';
import type {GearActor,GearCue} from './gearTypes';

// World metres and 60 Hz ticks.
const room=.5;        // hip to hip beside a swollen ball handler
const limit=.44;      // most room the drawing may borrow
const near=.74;       // an approach is read inside this distance
const pace=.008;      // closing speed per tick of a real approach, not a shuffle
const miss=.4;        // expected closest pass that needs an arc
const shove=.18;      // the same for a sudden push, which leaves less to read
const beside=.7;      // leave this much to everyone else
const ahead=8;        // ticks of lead on the spring
const swing=.09;      // radians per tick around the handler on the way out
const go=.3,back=.12; // spring rate per tick, leaving and returning
const stride=13;      // ticks for one recovery step
const grounded=.012;

type Actor=Pick<GearActor,'b'|'floor'|'frame'>;
type Foot={at:Vector3;from:Vector3;to:Vector3;age:number;lift:number;last:Vector3;seen:boolean};
const track=()=>({
  owner:-1,side:v(),body:v(),speed:v(),closing:0,pass:Infinity,sense:0,
  // Motion of the two hips as sampled, before this pass moves anyone.
  rel:v(),flow:v(),watching:-1,
  feet:sides.map(():Foot=>({at:v(),from:v(),to:v(),age:-1,lift:0,last:v(),seen:false})),
});
type Track=ReturnType<typeof track>;

const hip=(a:Actor,f:Frame)=>f.pose[Joint.Hip].at.clone().add(f.origin).multiplyScalar(a.b.unit).setY(0);
function sole(f:Frame,j:number,unit:number){
  const q=f.pose[j],y=v(0,0,1).applyQuaternion(q.rotation).y;
  return (q.at.y+f.origin.y-soleHeight(-Math.asin(clamp(y,-1,1))))*unit;
}
// Distance along side that brings rel out to the edge of the room.
function needed(rel:Vector3,side:Vector3){
  const along=rel.dot(side),across=rel.lengthSq()-along*along;
  return across>=room*room?0:clamp(Math.sqrt(room*room-across)-along,0,limit);
}
// Where a critically damped spring stands after some ticks.
function settle(at:Vector3,speed:Vector3,goal:Vector3,w:number,ticks:number){
  const gap=at.clone().sub(goal),push=speed.clone().addScaledVector(gap,w),k=Math.exp(-w*ticks);
  return {
    at:gap.addScaledVector(push,ticks).multiplyScalar(k).add(goal),
    speed:speed.clone().addScaledVector(push,-w*ticks).multiplyScalar(k),
  };
}

// Drawn room for a defender who closes on, or is pushed through, a High Rise
// post. The side is chosen once on the way in, so crossing the ball handler
// cannot flip it. Call after every other pass and before the gear effects.
// The handler, the ball and the simulation stay as they arrived.
export function createGearPostSpace(){
  let tracks=Array.from({length:6},track),live=-Infinity,warm=false;
  // A paused redraw can hand back a frame that already carries the room.
  const drawn=new WeakSet<Vector3>();
  function reset(){tracks=Array.from({length:6},track);live=-Infinity;warm=false;}

  type Spot={at:Vector3;index:number}|undefined;
  const spare=(at:Vector3,spots:Spot[],q:number,p:number)=>{
    let gap=Infinity;
    for(const o of spots)if(o&&o.index!==q&&o.index!==p)gap=Math.min(gap,o.at.distanceTo(at));
    return gap;
  };

  function pick(t:Track,own:Vector3,spots:Spot[],q:number,p:number){
    const out=t.rel.lengthSq()>1e-4?t.rel.clone().normalize():v(1,0,0);
    let best=Infinity;
    for(let i=0;i<13;i++){
      const turn=(i%2?-1:1)*Math.ceil(i/2)*Math.PI/12,c=Math.cos(turn),s=Math.sin(turn);
      const side=v(out.x*c-out.z*s,0,out.x*s+out.z*c),amount=needed(t.rel,side);
      const tight=Math.max(0,beside-spare(own.clone().addScaledVector(side,Math.max(amount,.3)),spots,q,p));
      const cost=amount+.1*Math.abs(turn)+4*tight;
      if(cost<best-1e-9){best=cost;t.side.copy(side);}
    }
  }

  function advance(s:MatchState,q:number,actors:readonly Actor[],spots:Spot[],posts:number[],t:Track,ticks:number){
    const actor=actors[q],f=actor.frame!,d=s.players[q],own=spots[q]!.at;
    // Watch the nearest post until an arc starts, then stay with that player.
    let p=t.owner;
    if(p<0){
      let gap=Infinity;
      for(const i of posts)if(s.players[i].team!==d.team&&spots[i]){
        const x=spots[i]!.at.distanceTo(own);
        if(x<gap){gap=x;p=i;}
      }
    }
    if(p>=0&&spots[p]){
      const rel=own.clone().sub(spots[p]!.at);
      if(t.watching===p&&ticks){
        const step=rel.clone().sub(t.rel).divideScalar(ticks);
        t.closing=step.dot(rel)<-pace*rel.length()?t.closing+ticks:0;
        const fast=step.lengthSq(),time=fast>1e-8?clamp(-rel.dot(step)/fast,0,16):0;
        t.pass=rel.clone().addScaledVector(step,time).length();
        t.flow.lerp(step,1-Math.pow(.55,ticks));
      }else if(t.watching!==p){t.flow.set(0,0,0);t.closing=0;t.pass=Infinity;}
      t.watching=p;t.rel.copy(rel);
    }else{t.watching=-1;t.closing=0;t.flow.set(0,0,0);}

    const standing=!d.down&&!d.air&&d.z<=0;
    if(t.owner<0&&p>=0&&posts.includes(p)&&standing&&!f.contact&&!f.guided){
      const gap=t.rel.length(),rate=t.flow.lengthSq();
      const time=rate>1e-8?clamp(-t.rel.dot(t.flow)/rate,0,16):0;
      const pass=t.rel.clone().addScaledVector(t.flow,time).length();
      // A walk in has a history. A push has to be heading through the body.
      // Joining a replay in the middle has neither, so go by the distance.
      if(!warm&&gap<miss||gap<near&&(t.closing>=8&&pass<miss||pass<shove&&t.pass<shove)){
        t.owner=p;t.sense=0;
        pick(t,own,spots,q,p);
        if(!warm){
          t.body.copy(t.side).multiplyScalar(needed(t.rel,t.side));
          for(const foot of t.feet)foot.at.copy(t.body);
        }
      }
    }
    const goal=v();
    if(t.owner>=0){
      if(t.rel.dot(t.flow)>0&&t.rel.lengthSq()>1e-4){
        // Past the handler. Come around the outside to where the body went,
        // and keep the same way round while that is still behind them.
        const turn=Math.atan2(t.side.x*t.rel.z-t.side.z*t.rel.x,t.side.dot(t.rel));
        if(!t.sense||Math.abs(turn)<Math.PI/2)t.sense=Math.sign(turn);
        // Hurry if the push went the other way and the bodies are still close.
        const late=smooth((room*.84-t.rel.clone().add(t.body).length())/.1);
        const a=t.sense*Math.min(Math.abs(turn),swing*(1+2*late)*ticks),c=Math.cos(a),k=Math.sin(a);
        t.side.set(t.side.x*c-t.side.z*k,0,t.side.x*k+t.side.z*c);
      }
      let amount=0;
      for(let k=0;k<=ahead;k+=2)amount=Math.max(amount,needed(t.rel.clone().addScaledVector(t.flow,k),t.side));
      const at=(k:number)=>own.clone().addScaledVector(t.side,k);
      const usual=Math.min(.55,spare(own,spots,q,t.owner));
      while(amount>0&&spare(at(amount),spots,q,t.owner)<usual-1e-6)amount=Math.max(0,amount-.02);
      goal.copy(t.side).multiplyScalar(amount);
      if(!amount&&t.rel.length()>=room&&t.rel.dot(t.flow)>=-1e-5)t.owner=-1;
    }
    if(t.owner<0&&t.body.lengthSq()<1e-10&&t.feet.every(foot=>foot.at.lengthSq()<1e-10))return;
    // A fallen body keeps its place on the floor until it is up again.
    if(d.down){goal.copy(t.body);t.speed.set(0,0,0);}
    const w=goal.lengthSq()>=t.body.lengthSq()?go:back;
    const next=settle(t.body,t.speed,goal,w,ticks);
    t.body.copy(next.at);t.speed.copy(next.speed);

    const heights=sides.map(h=>sole(f,legJoint(h)+2,actor.b.unit));
    for(const [i,h] of sides.entries()){
      const foot=t.feet[i],other=t.feet[1-i];
      const at=f.pose[legJoint(h)+2].at.clone().add(f.origin).multiplyScalar(actor.b.unit).setY(0);
      const moving=heights[i]>grounded||foot.seen&&at.distanceTo(foot.last)>.008*Math.max(1,ticks);
      foot.last.copy(at);foot.seen=true;
      if(!ticks)continue;
      const lag=foot.at.distanceTo(t.body);
      if(foot.age<0&&(moving||d.down)){
        // Ride the player's own step, without a jump as the shoe lets go.
        // On the way home a swinging shoe lands where the hips are going.
        const to=w===back&&!d.down?settle(t.body,t.speed,goal,w,10).at:t.body;
        foot.at.add(to.clone().sub(foot.at).multiplyScalar(1-Math.pow(.72,ticks)).clampLength(0,.05*ticks));
        if(lag<1e-4)foot.at.copy(t.body);
        continue;
      }
      if(foot.age<0&&other.age<0&&heights[1-i]<grounded&&lag>=other.at.distanceTo(t.body)*.95){
        // Step once the hips have left the shoe, or to close up at the end.
        const rest=t.owner<0&&t.speed.length()<.004;
        if(lag>.15||rest&&lag>.012){foot.age=0;foot.from.copy(foot.at);}
        else if(rest&&lag>0)foot.at.add(t.body.clone().sub(foot.at).clampLength(0,.0006*ticks));
      }
      if(foot.age>=0){
        foot.age+=ticks;
        const k=clamp(foot.age/stride);
        foot.to.copy(settle(t.body,t.speed,goal,w,stride-Math.min(stride,foot.age)+5).at);
        foot.at.lerpVectors(foot.from,foot.to,smooth(k));
        foot.lift=Math.min(.05,.025+.1*foot.from.distanceTo(foot.to))*Math.sin(Math.PI*k)**2;
        if(k===1){foot.age=-1;foot.lift=0;}
      }
    }
    if(t.owner<0&&t.body.length()<.0015&&t.feet.every(foot=>foot.age<0&&foot.at.length()<.0015)){
      t.body.set(0,0,0);t.speed.set(0,0,0);
      for(const foot of t.feet)foot.at.set(0,0,0);
    }
  }

  function draw(actor:Actor,t:Track){
    const src=actor.frame!,u=actor.b.unit;
    const pose=src.pose.map(q=>({at:q.at.clone(),rotation:q.rotation.clone()}));
    const origin=src.origin.clone().addScaledVector(t.body,1/u);
    let drop=0;
    for(const [i,h] of sides.entries()){
      const j=legJoint(h),foot=t.feet[i],ankle=pose[j+2].at;
      ankle.addScaledVector(foot.at,1/u).addScaledVector(t.body,-1/u);
      ankle.y+=foot.lift/u;
      if(ankle.distanceToSquared(src.pose[j+2].at)<1e-10)continue;
      // Sit into the leg before its shoe has to leave the mark.
      const a=src.pose[j].at,b=src.pose[j+1].at,c=src.pose[j+2].at;
      const reach=a.distanceTo(b)+b.distanceTo(c)-.1,flat=Math.hypot(a.x-ankle.x,a.z-ankle.z);
      drop=Math.max(drop,a.y-ankle.y-Math.sqrt(Math.max(0,reach*reach-flat*flat)));
    }
    drop=7*Math.tanh(drop/7);
    const shoes=sides.map(h=>legJoint(h)+2);
    if(drop>0)for(const [j,q] of pose.entries())if(!shoes.includes(j))q.at.y-=drop;
    for(const h of sides){
      const j=legJoint(h);
      if(drop>0||pose[j+2].at.distanceToSquared(src.pose[j+2].at)>1e-10)refitLimb(src.pose,pose,j,0);
      // A hand that wins the ball on the way stays on the ball.
      if(src.contact||src.guided){
        const k=armJoint(h),wrist=pose[k+2].at;
        wrist.copy(src.pose[k+2].at).addScaledVector(t.body,-1/u);
        refitLimb(src.pose,pose,k,0);
        const shift=wrist.clone().sub(src.pose[k+2].at),start=digitIndex(h,0);
        pose[k+3].at.copy(src.pose[k+3].at).add(shift);
        for(let n=start;n<start+19;n++)pose[n].at.copy(src.pose[n].at).add(shift);
      }
    }
    actor.frame={...src,pose,origin};
    actor.floor={...actor.floor,x:actor.floor.x+t.body.x,y:actor.floor.y+t.body.z};
    drawn.add(origin);
  }

  function apply(s:MatchState,actors:readonly Actor[],cues:readonly GearCue[]){
    if(s.live<live-1e-6||warm&&s.live-live>.12)reset();
    const ticks=s.paused||!warm?0:Math.round((s.live-live)*60);
    const first=!warm;
    const posts=cues.filter(c=>c.id==='highRise'&&c.phase==='post'&&c.tier>0&&c.age>=0&&c.age<c.duration).map(c=>c.slot);
    // Read every body before moving one of them.
    const spots=actors.map((a,index):Spot=>a?.frame&&{at:hip(a,a.frame),index});
    for(const p of s.players){
      const q=p.index,actor=actors[q],t=tracks[q];
      if(!actor?.frame||drawn.has(actor.frame.origin))continue;
      if(ticks>0||first)advance(s,q,actors,spots,posts,t,ticks);
      if(t.body.lengthSq()>0||t.feet.some(foot=>foot.at.lengthSq()>0))draw(actor,t);
    }
    live=s.live;warm=true;
  }
  return {apply,reset};
}
