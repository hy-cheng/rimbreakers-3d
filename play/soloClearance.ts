import {Quaternion,type Vector3} from 'three';
import {EWebAction as A,PlayPhase as P,WebActionFlags as F,type MatchState,type PlayerState} from '../../sim/types';
import {Joint,armJoint,clamp,digitIndex,legJoint,smooth,v} from '../toon/mesh';
import {sides} from '../toon/roster';
import {soleHeight} from '../toon/shoes';
import type {Moment} from './moment';
import type {Frame} from './performance';
import {refitLimb} from './pushOff';

type Actor={b:{unit:number};frame?:Frame;floor:PlayerState};

// World metres and 60 Hz ticks.
const limit=.6;     // most room the drawing may borrow
const room=.62;     // hip to hip, enough for the ribs and a folded thigh
const trail=.1;     // the finisher's legs hang behind the hips on the way in
const pass=.5;      // hip to hip while walking back around the landing
const hang=.46;     // the hips settle this far short of the iron
const rise=30;      // ticks to drift aside in the air
const settle=3;     // ticks to absorb the landing before the feet move
const walk=32;      // ticks to walk the room back
const stride=14;    // ticks for one recovery step
const grounded=.012;

type Foot={at:Vector3;from:Vector3;to:Vector3;age:number;lift:number;last:Vector3;seen:boolean};
function memory(){
  return {mode:'' as ''|'air'|'land',serial:-1,room:v(),span:rise,age:0,brace:0,knee:0,open:0,body:v(),owner:-1,push:v(),drift:v(),
    feet:sides.map(():Foot=>({at:v(),from:v(),to:v(),age:-1,lift:0,last:v(),seen:false})),
    origin:undefined as Vector3|undefined};
}
type Track=ReturnType<typeof memory>;

function sole(f:Frame,j:number,unit:number){
  const q=f.pose[j],y=v(0,0,1).applyQuaternion(q.rotation).y;
  return (q.at.y+f.origin.y-soleHeight(-Math.asin(clamp(y,-1,1))))*unit;
}

// The one finish that ignores a block. Ordinary contests, the paired
// hurdle and anything the simulation has already stopped keep their contact.
function solo(s:MatchState,m:Moment|undefined){
  const p=s.players[s.owner];
  return !!m&&m.kind==='death'&&m.dunk&&m.owner===s.owner&&m.partner<0&&m.hitAge<0&&
    s.phase===P.Dunk&&s.ultimate&&s.dunkClip==='ProtectedDunk'&&!s.stop&&!s.blocked&&!s.rimHit&&
    !!p&&p.actionPartner<0;
}

// Fly both players to the end of the dunk and find the least room that keeps
// the blocker outside the hanging body. Holding up short of the jump reads
// best, so the other directions have to earn their place.
function plan(s:MatchState,p:PlayerState,m:Moment,span:number){
  const d=s.players[m.owner],left=Math.max(0,(s.playDuration||1)-(s.playElapsed??0));
  const back=v(d.x-m.rim.x,0,d.y-m.rim.z);
  if(back.lengthSq()<1e-4)back.set(-m.rim.x,0,0);
  const rest=back.clone().normalize().multiplyScalar(hang).add(m.rim).setY(0);
  const from=v(d.x,0,d.y),legs=back.clone().normalize();
  const clearance=(x:number,z:number,amount:number)=>{
    let gap=Infinity;
    for(let i=0;i<=12;i++){
      const t=i/12,k=amount*smooth(t*left*60/span);
      const at=v(p.x+p.vx*left*t+x*k,0,p.y+p.vy*left*t+z*k);
      const body=from.clone().lerp(rest,1-Math.pow(1-t,1.5));
      body.addScaledVector(legs,clamp(at.clone().sub(body).dot(legs),0,trail));
      gap=Math.min(gap,at.distanceTo(body)-room);
      // The ball and both arms come down here.
      if(i===12)gap=Math.min(gap,at.distanceTo(v(m.rim.x,0,m.rim.z))-.5);
      for(const q of s.players){
        if(q===p||q===d)continue;
        const near=Math.hypot(at.x-q.x-q.vx*left*t,at.z-q.y-q.vy*left*t);
        const usual=Math.hypot(p.x+p.vx*left*t-q.x-q.vx*left*t,p.y+p.vy*left*t-q.y-q.vy*left*t);
        if(near<usual)gap=Math.min(gap,near-.5);
      }
    }
    return gap;
  };
  const best=v();
  if(clearance(0,0,0)>=0)return best;
  const speed=Math.hypot(p.vx,p.vy);
  const heading=speed>.3?Math.atan2(-p.vy,-p.vx):Math.atan2(p.y-rest.z,p.x-rest.x);
  let score=-Infinity;
  for(let i=0;i<12;i++){
    const turn=(i%2?-1:1)*Math.ceil(i/2)*Math.PI/6,x=Math.cos(heading+turn),z=Math.sin(heading+turn);
    let amount=0,gap=clearance(0,0,0);
    while(amount<limit-1e-6&&gap<0){amount+=.03;gap=clearance(x,z,amount);}
    const value=Math.min(0,gap)*4-amount-.12*Math.abs(turn);
    if(value>score){score=value;best.set(x*amount,0,z*amount);}
  }
  return best;
}

// Drawn room for a blocker who jumps into a finish that cannot be blocked.
// Core lets the two bodies share one spot. Run once per sample, after the
// moment clock and before its acting. The simulation, the finisher, the ball
// and the height and timing of the jump stay as they arrived.
export function createSoloClearance(){
  let tracks=Array.from({length:6},memory),live=-Infinity,warm=false;
  function reset(){tracks=Array.from({length:6},memory);live=-Infinity;warm=false;}

  function advance(s:MatchState,p:PlayerState,actor:Actor,finisher:Actor|undefined,m:Moment|undefined,t:Track,ticks:number){
    const f=actor.frame!,u=actor.b.unit;
    const heights=sides.map(h=>sole(f,legJoint(h)+2,u));
    const airborne=heights.every(y=>y>.02);
    if(airborne&&p.actionId===A.Block&&p.actionFlags&F.Airborne&&t.serial!==p.actionSerial&&
        !p.down&&!p.stun&&!f.contact&&!f.guided&&m&&solo(s,m)&&p.team!==m.team&&
        // A contest names the shooter it answers. The hurdle names both ways.
        (p.actionPartner<0||p.actionPartner===m.owner)){
      t.serial=p.actionSerial;
      // A held room from an earlier jump is still walking home.
      if(!t.mode){
        t.span=clamp((p.actionSpan-p.actionAge)*60-2,8,rise);
        t.room.copy(plan(s,p,m,t.span));
        if(t.room.lengthSq()>1e-6){
          t.mode='air';t.owner=m.owner;
          // Joining a replay in the middle has no earlier picture to leave.
          t.age=warm?0:t.span;
          t.body.copy(t.room).multiplyScalar(smooth(t.age/t.span));
        }
      }
    }
    if(!t.mode)return;
    if(t.mode==='air'){
      if(Math.min(...heights)<grounded&&!p.air){
        t.mode='land';t.age=0;t.room.copy(t.body);
      }else{
        t.age+=ticks;
        t.body.copy(t.room).multiplyScalar(smooth(t.age/t.span));
      }
      for(const foot of t.feet)foot.at.copy(t.body);
    }else t.age+=ticks;

    // On a crowded descent the finisher's free arm comes down beside the
    // blocker's ear. Make room at the ribs before they meet. Leave the
    // jumper upright when the drift alone already opened the lane.
    if(t.mode==='air'&&finisher?.frame&&t.room.length()>.54){
      const other=finisher.frame;
      const head=f.pose[Joint.Head].at.clone().add(f.origin).multiplyScalar(u).add(t.body);
      let close=Infinity,reach=Infinity;
      for(const h of sides){
        const j=armJoint(h);
        const hand=f.pose[j+2].at.clone().add(f.origin).multiplyScalar(u).add(t.body);
        for(const side of sides){
          const knee=other.pose[legJoint(side)+1].at.clone().add(other.origin).multiplyScalar(finisher.b.unit);
          reach=Math.min(reach,knee.distanceTo(hand));
        }
        for(let k=j;k<=j+3;k++){
          const at=other.pose[k].at.clone().add(other.origin).multiplyScalar(finisher.b.unit);
          close=Math.min(close,at.distanceTo(head));
        }
      }
      const pressure=Math.max(smooth((.87-close)/.47),smooth((.85-reach)/.59))*smooth((t.room.length()-.54)/.06);
      t.brace=Math.max(t.brace,Math.min(pressure,t.brace+(warm?ticks/12:1)));
      if(!t.knee&&close<.56&&t.brace>.5){
        // Open the knee facing the finisher toward free space as the feet
        // descend. Latch the side so a change of facing can't reverse it.
        const right=f.pose[Joint.RThigh].at.clone().sub(f.pose[Joint.Hip].at);
        t.knee=right.dot(t.room)<0?-1:1;
      }
      if(t.knee)t.open=Math.min(1,t.open+(warm?ticks/10:1));
    }
    const left=(age:number)=>1-smooth((age-settle)/walk);
    if(t.mode==='land'){
      t.body.copy(t.room).multiplyScalar(left(t.age));
      // Core walks both players off the same spot. Go around the finisher.
      const goal=v();
      if(finisher?.frame){
        const hip=(a:Actor)=>a.frame!.pose[Joint.Hip].at.clone().add(a.frame!.origin).multiplyScalar(a.b.unit).setY(0);
        const own=hip(actor),gap=own.clone().add(t.body).sub(hip(finisher)),near=gap.length();
        if(near<pass)goal.copy(near>.02?gap:t.room).setLength((pass-near)*left(t.age-walk/2));
      }
      for(let i=0;i<ticks*4;i++){
        const h=1/240,w=17;
        t.drift.addScaledVector(goal.clone().sub(t.push).multiplyScalar(w*w).addScaledVector(t.drift,-2*w),h);
        t.push.addScaledVector(t.drift,h);
      }
      t.body.add(t.push).clampLength(0,limit);
    }
    for(const [i,h] of sides.entries()){
      const foot=t.feet[i],j=legJoint(h)+2;
      const at=f.pose[j].at.clone().add(f.origin).multiplyScalar(u).setY(0);
      const moving=heights[i]>grounded||foot.seen&&at.distanceTo(foot.last)>.008*Math.max(1,ticks);
      foot.last.copy(at);foot.seen=true;
      if(t.mode!=='land')continue;
      if(airborne&&heights.every(y=>y>.1)){
        // A new jump. No shoe is holding the floor.
        foot.age=-1;foot.lift=0;foot.at.lerp(t.body,1-Math.exp(-ticks/4));
        continue;
      }
      const other=t.feet[1-i],lag=foot.at.distanceTo(t.body);
      if(foot.age<0&&t.age>settle&&lag>.004&&other.age<0&&
          // The shoe with further to go gets the first step.
          lag>=other.at.distanceTo(t.body)*.95){
        // Ride the player's own step. Take one only if they stand still.
        const idle=lag>.22&&t.age>settle+8||t.age>settle+12&&lag>.03&&heights[1-i]<grounded;
        if(moving||idle){
          foot.age=0;foot.from.copy(foot.at);
        }
      }
      if(foot.age>=0){
        foot.age+=ticks;
        const k=clamp(foot.age/stride);
        // Reach for where the hips will be once this shoe takes the weight.
        foot.to.copy(t.room).multiplyScalar(left(t.age-foot.age+stride+8)).addScaledVector(t.push,.5*(1-k));
        foot.at.lerpVectors(foot.from,foot.to,smooth(k*1.1));
        foot.lift=Math.min(.055,.2*foot.from.distanceTo(foot.to))*Math.sin(Math.PI*k);
        if(k===1){foot.age=-1;foot.lift=0;}
      }
    }
    if(t.mode==='land'&&t.age>=settle+walk&&t.push.lengthSq()<1.6e-5&&t.feet.every(foot=>foot.age<0&&foot.at.lengthSq()<1.6e-5)){
      const serial=t.serial;
      Object.assign(t,memory(),{serial});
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
      // Sit into the leg instead of lifting its shoe off the mark.
      const a=src.pose[j].at,b=src.pose[j+1].at,c=src.pose[j+2].at;
      const reach=a.distanceTo(b)+b.distanceTo(c)-.1,flat=Math.hypot(a.x-ankle.x,a.z-ankle.z);
      if(ankle.distanceToSquared(c)>1e-10)
        drop=Math.max(drop,a.y-ankle.y-Math.sqrt(Math.max(0,reach*reach-flat*flat)));
    }
    drop=7*Math.tanh(drop/7);
    if(drop>0){
      const shoes=sides.map(h=>legJoint(h)+2);
      for(const [j,q] of pose.entries())if(!shoes.includes(j))q.at.y-=drop;
    }
    // Turn the upper body about the hips, keeping the eyes on the play.
    // Carry shoulders, hands and fingers as one rigid chain. Absorb the
    // landing first, then ease back up through the first recovery step.
    const brace=t.brace*(t.mode==='air'?1:1-smooth((t.age-settle)/stride));
    if(brace&&!src.contact&&!src.guided){
      const axis=v(t.room.z,0,-t.room.x).normalize();
      const turn=new Quaternion().setFromAxisAngle(axis,.47*brace);
      const pivot=pose[Joint.Hip].at;
      for(let j=Joint.Spine;j<pose.length;j++){
        if(j>=Joint.RThigh&&j<=Joint.RFoot||j>=Joint.LThigh&&j<=Joint.LFoot)continue;
        pose[j].at.sub(pivot).applyQuaternion(turn).add(pivot);
        if(j!==Joint.Head)pose[j].rotation.premultiply(turn);
      }
    }
    for(const h of sides){
      const j=legJoint(h);
      if(drop>0||pose[j+2].at.distanceToSquared(src.pose[j+2].at)>1e-10)refitLimb(src.pose,pose,j,0);
      if(t.knee===h&&brace){
        // Swivel about the line between the hip socket and the ankle. Both
        // endpoints and both segment lengths survive the landing unchanged.
        const root=pose[j].at,axis=root.clone().sub(pose[j+2].at).normalize();
        const open=.48*brace*smooth(t.open)*(t.mode==='air'?smooth((1.42-sole(src,j+2,u))/.65):1);
        const q=new Quaternion().setFromAxisAngle(axis,-h*open);
        pose[j+1].at.sub(root).applyQuaternion(q).add(root);
        pose[j].rotation.premultiply(q);pose[j+1].rotation.premultiply(q);
      }
      // Hands on the ball stay on the ball if they pick it up on the way.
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
    t.origin=origin;
  }

  function apply(s:MatchState,actors:readonly Actor[],m:Moment|undefined){
    if(s.live<live-1e-6||warm&&s.live-live>.12)reset();
    const ticks=s.paused||!warm?0:Math.round((s.live-live)*60);
    const first=!warm;
    for(const p of s.players){
      const actor=actors[p.index],t=tracks[p.index];
      // A pause hands back the frame from the last redraw. Its origin
      // already carries the room, so leave the body and its disc alone.
      if(!actor?.frame||t.origin&&actor.frame.origin===t.origin)continue;
      if(ticks>0||first)advance(s,p,actor,actors[t.owner],m,t,ticks);
      if(t.mode)draw(actor,t);
      else t.origin=undefined;
    }
    live=s.live;warm=true;
  }
  return {apply,reset};
}
