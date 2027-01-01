import {Quaternion,type Vector3} from 'three';
import {EWebAction as A,PlayPhase as P,WebActionFlags as F,type MatchState,type PlayerState} from '../../sim/types';
import {Joint as J,armJoint,clamp,digitIndex,legJoint,smooth,v} from '../toon/mesh';
import {sides,type Body} from '../toon/roster';
import type {Frame} from './performance';
import {soleHeight} from '../toon/shoes';
import {refitLimb} from './pushOff';

type Actor={b:Body;frame?:Frame};
type Balance={air:boolean;land:number;weight:number};
type Hit={
  contest?:{start:number;release:number;driver:Balance;guard:Balance;freedom:number[]};
  driver:number;guard:number;time:number;away:Vector3;
  drive:number;pull:number;pressure:number;ride:number;strength:number;twist:number;crossing:number;guide:number;fold:number[];
};
const up=v(0,1,0);
const world=(a:Actor,j:J)=>a.frame!.pose[j].at.clone().add(a.frame!.origin).multiplyScalar(a.b.unit);
const shooting=(p:PlayerState)=>p.actionId>=A.ShotGather&&p.actionId<=A.HookShot;
const driving=(p:PlayerState)=>p.actionId===A.Dribble||p.actionId===A.BallProtect;
const running=(p:PlayerState)=>p.actionId<=A.Closeout||p.actionId===A.Cut||p.actionId===A.DenyStance;
const scripted=(p:PlayerState)=>p.down>0||!!(p.actionFlags&(F.Signature|F.Ultimate|F.Poster))||!!p.scoreStyle;

// A closeout or a high arm alone does not mean the jerseys met. Test the
// actual shoulders along the other player's spine, including jump height.
function toSpine(point:Vector3,hip:Vector3,neck:Vector3){
  const axis=neck.clone().sub(hip),delta=point.clone().sub(hip);
  return delta.addScaledVector(axis,-clamp(delta.dot(axis)/Math.max(1e-6,axis.lengthSq())));
}
function proximity(a:Actor,b:Actor){
  const hip=world(b,J.Hip),neck=world(b,J.Neck);
  let gap=Infinity;
  for(const j of [J.Hip,J.Chest,J.RArm,J.LArm]){
    const skin=j===J.Hip||j===J.Chest?8.5:5;
    const radius=skin*a.b.unit*a.b.build+8.5*b.b.unit*b.b.build;
    gap=Math.min(gap,toSpine(world(a,j),hip,neck).length()-radius);
  }
  return gap;
}

// On an aerial crossing the low arm folds beside the defender's ribs.
// Rotate each link around its own joint, carrying the open hand with it.
function foldArm(out:Frame['pose'],j:number,away:Vector3,p:PlayerState,weight:number){
  function swing(k:number,to:Vector3){
    const root=out[k].at,tip=out[k+1].at;
    const from=tip.clone().sub(root).normalize();
    const q=new Quaternion().slerp(new Quaternion().setFromUnitVectors(from,to.normalize()),weight);
    tip.sub(root).applyQuaternion(q).add(root);
    out[k].rotation.premultiply(q);
    return q;
  }
  const elbow=out[j+1].at.clone();
  swing(j,v(0,-1,0).addScaledVector(away,p.actionId===A.Block?.34:.72));
  out[j+2].at.add(out[j+1].at).sub(elbow);
  return swing(j+1,v(p.faceX,.18,p.faceY).addScaledVector(away,.54));
}

// Keep a hand on its socket through a gather, release or block. An open
// dribbling arm can still fold around the near side of the defender.
function arms(a:Actor,f:Frame,out:Frame['pose'],other:Actor,ball:Vector3,away:Vector3,
              turn:Quaternion,amount:number,p:PlayerState,hit:Hit,dt:number,elapsed:number,pull:number){
  const u=a.b.unit,src=f.pose,old=src[J.Chest].at,chest=out[J.Chest].at;
  const hip=world(other,J.Hip),neck=world(other,J.Neck);
  const c=hit.contest;
  const followThrough=c&&p.index===hit.driver?smooth((elapsed-c.release-.025)/.225):1;
  for(const side of sides){
    const j=armJoint(side),palm=j+2,root=out[j].at,wrist=out[palm].at;
    const before=src[palm].at;
    const gap=before.clone().add(f.origin).multiplyScalar(u).distanceTo(ball);
    const lowArm=p.actionId===A.Block&&hit.crossing?
      smooth((src[armJoint(side===1?-1:1)+2].at.y-before.y)*u/.30)*smooth((gap-.385)/.30):0;
    const open=smooth((gap-(p.actionId===A.Block?.375:driving(p)?.215:.265))/.30);
    // Let the guide arm peel off, but keep the shooting wrist on its
    // original line until the ball has left the fingers.
    let free=open;
    if(c&&p.index===hit.driver){
      const i=side===1?1:0,otherWrist=src[armJoint(side===1?-1:1)+2].at;
      const guide=smooth((gap-.4)/.28)*smooth((otherWrist.y-before.y)*u/.28);
      const target=open*(followThrough+(1-followThrough)*guide);
      c.freedom[i]=Math.min(target,c.freedom[i]+dt*8);
      free=c.freedom[i];
    }
    root.sub(old).applyQuaternion(turn).add(chest);
    const shift=before.clone().sub(old).applyQuaternion(turn).add(chest).sub(before);
    wrist.addScaledVector(shift,free*.85);
    if(pull)wrist.addScaledVector(away,pull*(1-free)/u);
    const rotate=new Quaternion().slerp(turn,free*.7);
    if(!hit.crossing){
      const hand=wrist.clone().add(f.origin).multiplyScalar(u);
      const near=toSpine(hand,hip,neck);
      const room=other.b.unit*other.b.build*8.6+u*4.5;
      const depth=Math.max(0,room-near.dot(away));
      const overlap=smooth((room+.115-near.length())/.17);
      const i=(p.index===hit.driver?0:2)+(side===1?1:0);
      // A wrist can cross the defender's centre line during one low bounce.
      const target=overlap*Math.min(.20*amount,depth);
      hit.fold[i]+=clamp(target-hit.fold[i],-dt*2.8,dt*3.8);
      wrist.addScaledVector(away,free*hit.fold[i]/u);
      if(driving(p)&&gap>.32&&hit.fold[i]>0){
        // Point the fingertips back down towards the low bounce before
        // the arm opens again to receive it.
        const aim=src[digitIndex(side,2)+3].at.clone().sub(before).normalize().applyQuaternion(rotate);
        const down=ball.clone().sub(hand).normalize();
        const curl=smooth((gap-.32)/.27)*smooth((hand.y-ball.y)/.44)*clamp(hit.fold[i]*6);
        rotate.premultiply(new Quaternion().slerp(new Quaternion().setFromUnitVectors(aim,down),curl));
      }
    }
    // Use scapular travel when the shooting arm is already straight.
    const length=src[j].at.distanceTo(src[j+1].at)+src[j+1].at.distanceTo(before);
    const stretch=root.distanceTo(wrist)-length;
    if(free<1&&stretch>0){
      if(c){
        // Elevate the clavicle on its arc instead of extending a straight elbow.
        const radius=root.distanceTo(chest),reach=wrist.clone().sub(chest);
        const span=Math.max(.001,reach.length()),unit=reach.normalize();
        const run=clamp((span*span+radius*radius-length*length)/(2*span),-radius,radius);
        const lateral=root.clone().sub(chest);
        lateral.addScaledVector(unit,-lateral.dot(unit));
        root.copy(chest).addScaledVector(unit,run).add(lateral.setLength(Math.sqrt(Math.max(0,radius*radius-run*run))));
      }else root.addScaledVector(wrist.clone().sub(root).normalize(),Math.min(2,stretch+.002));
    }
    refitLimb(src,out,j,0);
    const guide=p.index===hit.driver&&hit.guide===j;
    if(lowArm||guide){
      const fold=guide?.87*free:.67*lowArm;
      const weight=fold*hit.crossing*smooth(elapsed/.13)*(1-smooth((elapsed-.204)/.143));
      rotate.premultiply(foldArm(out,j,away,p,weight));
    }
    if(p.actionId===A.ShotGather&&p.index===hit.driver&&p.actionFlags&F.TwoHanded){
      // A guide elbow can cut through the defender's neck during a
      // two-hand pickup. Change the bend plane about the two fixed ends.
      const elbow=out[j+1],point=elbow.at.clone().add(f.origin).multiplyScalar(u);
      const axis=wrist.clone().sub(root).normalize();
      const lift=axis.clone().cross(elbow.at.clone().sub(root)).dot(away);
      const target=clamp(lift/3,-1,1)*smooth((.36-point.distanceTo(neck))/.22)*amount;
      const k=side===1?5:4;
      hit.fold[k]+=clamp(target-hit.fold[k],-dt*15,dt*15);
      const swivel=new Quaternion().setFromAxisAngle(axis,hit.fold[k]);
      elbow.at.sub(root).applyQuaternion(swivel).add(root);
      elbow.rotation.premultiply(swivel);out[j].rotation.premultiply(swivel);
    }
    const delta=wrist.clone().sub(before);
    const follow=(k:number)=>{
      out[k].at.sub(before).applyQuaternion(rotate).add(before).add(delta);
      out[k].rotation.premultiply(rotate);
    };
    out[palm].rotation.premultiply(rotate);
    follow(palm+1);
    const first=digitIndex(side,0);
    for(let k=first;k<first+19;k++)follow(k);
  }
}

// A gather can last longer than the impact. Follow the defender while
// planted, then keep the takeoff direction through the air. Each athlete
// absorbs their own landing, even when the defender comes down first.
function balance():Balance{return {air:false,land:Infinity,weight:0};}
function brace(hit:Hit,p:PlayerState,q:PlayerState,t:number,dt:number){
  const x=q.x-p.x,z=q.y-p.y,d=Math.hypot(x,z);
  // Some finishes have their pickup inside the layup or hook clip.
  const gathering=p.actionId===A.ShotGather||
    (p.actionId>=A.Layup_L&&p.actionId<=A.HookShot&&!(p.actionFlags&F.ReleasePassed));
  if(!hit.contest&&gathering&&(p.z===0||p.layContest)&&d<.81&&!hit.crossing)
    hit.contest={start:t,release:Infinity,driver:balance(),guard:balance(),freedom:[0,0]};
  const c=hit.contest;
  // Track continuous shoulder pressure once per approach. A later gather
  // inherits the load without replaying the initial jolt.
  const sustain=!c&&driving(p)&&!q.stun&&p.z===0&&q.z===0?smooth((.84-d)/.19):0;
  hit.pressure+=clamp(sustain-hit.pressure,-dt*6,dt*5);
  if(!c){
    if(sustain&&d>.15)hit.away.lerp(v(x/d,0,z/d),1-Math.exp(-10*dt)).normalize();
    return;
  }
  if(!c.driver.air&&d>.1&&d<.92)
    hit.away.lerp(v(x/d,0,z/d),1-Math.exp(-16*dt)).normalize();
  if(!gathering||d>1.04||t-c.start>1.15)
    c.release=Math.min(t,c.release);
  function support(b:Balance,player:PlayerState){
    if(player.z>.05)b.air=true;
    if(b.air&&player.z<=.01)b.land=Math.min(b.land,t);
    const target=player.stun||player.actionId===A.Stun?0:1;
    b.weight+=clamp(target-b.weight,-dt*9,dt*9);
  }
  support(c.driver,p);support(c.guard,q);
}

function react(a:Actor,other:Actor,p:PlayerState,ball:Vector3,hit:Hit,elapsed:number,attacking:boolean,dt:number,owns=false){
  if(!a.frame||p.stun||p.actionId===A.Stun)return;
  const f=a.frame,src=f.pose,u=a.b.unit;
  const away=hit.away.clone().multiplyScalar(attacking?-1:1);
  const mass=clamp((other.b.height*other.b.build)/(a.b.height*a.b.build),.68,1.42);
  const impulse=hit.crossing?hit.strength:Math.min(1.14,hit.strength*1.45);
  const load=impulse*(attacking?.88:1.04)*mass;
  // The rib cage turns first. The legs take the load a beat later. The
  // free stride and the existing launch own their own contact clocks.
  const blend=(peak:number,end:number)=>smooth(elapsed/peak)*(1-smooth((elapsed-peak)/(end-peak)));
  const c=hit.contest,b=c&&(attacking?c.driver:c.guard);
  const landing=b?elapsed-b.land:-Infinity;
  const contact=c&&b?b.weight*smooth((elapsed-c.start)/.145)*
    (1-smooth((landing-.07)/.26))*(1-smooth((elapsed-c.release-.49)/.34)):0;
  // Relative reach matters more than bulk when shooting over a defender.
  // Full mismatch at a 29% height gap relative to the pair's mean height.
  const mismatch=clamp((other.b.height-a.b.height)/(.145*(other.b.height+a.b.height)),-1,1);
  const evade=attacking?1+.58*mismatch:1;
  const push=contact*clamp(.72+.46*hit.strength)*clamp(mass,.84,1.15);
  const extend=c?Math.max(smooth((elapsed-c.start-.17)/.25),smooth(p.z/.36)):0;
  const air=smooth(p.z/.74);
  const catchLoad=smooth(landing/.105)*(1-smooth((landing-.105)/.22));
  // A trailing guard rides the hip. A square collision recoils through
  // the ribs, then loads the knees before the pair presses back.
  const delay=attacking||hit.crossing?0:.012;
  const clock=elapsed-delay;
  const jolt=smooth(clock/.082)*(1-smooth((clock-.082)/.245));
  const give=hit.crossing?blend(.111,.36):smooth((clock-.025)/.096)*(1-smooth((clock-.121)/.239));
  const resistance=hit.pressure*smooth((elapsed-.10)/.13)*load;
  const ride=resistance*hit.ride;
  // Only the first grounded drive collision gets a recoil. Keep the
  // shoulder ride separate, and hand back to the gather without a second hit.
  const recoil=hit.drive*(.72+.42*mismatch)*(c?1-smooth((elapsed-c.start)/.10):1);
  const body=load*jolt*(1+.62*recoil)+.47*resistance;
  const seat=load*give*(1+.44*recoil)+.48*resistance;
  const retreat=recoil*blend(.151,.36)*(1-smooth(p.z/.12));
  const step=(attacking?.09:.109)*retreat;
  // Draw the existing bounce behind the collision. Preserve its height
  // and floor beat, then meet it on the way up with the same palm.
  if(attacking){
    const target=owns&&p.actionId===A.Dribble&&!c ? .235*recoil*blend(.16,.355):0;
    hit.pull=Math.max(target,hit.pull-dt*3.2);
  }
  const pull=owns&&(f.guided||f.contact)?hit.pull:0;
  const fly=hit.crossing*smooth(elapsed/.112)*(1-smooth((elapsed-.17)/.182))*smooth(p.z/.24);
  const ground=1-smooth(p.z/.22);
  if(body+seat+fly+push<.00001)return;
  const out=src.map(j=>({at:j.at.clone(),rotation:j.rotation.clone()}));
  const carry=.16*fly*clamp(mass,.91,1.27);
  // Yield on the first step, push back from the planted leg, then
  // counterbalance the tilted chest with the pelvis during flight.
  const post=push*((1-extend)*.05+.035*catchLoad);
  const counter=air*push*(attacking?.052*evade:.03);
  const slide=away.clone().multiplyScalar(((hit.crossing?.033:.045)*seat*ground+step+carry+post-counter)/u);
  const sink=seat*ground*(hit.crossing?(attacking?2.45:3.1):(attacking?2.85:3.65))+push*((1-extend)*3.2+catchLoad*1.45);
  slide.y=-sink;
  // Do not drag either planted shoe. Keep an airborne leg following
  // the translated pelvis, then hand it back before the tread lands.
  for(const side of sides){
    const j=legJoint(side);
    const hip=out[j].at.add(slide);
    if(carry||counter||step){
      const shoe=out[j+2],pitch=-Math.asin(clamp(v(0,0,1).applyQuaternion(shoe.rotation).y,-1,1));
      const height=u*(shoe.at.y+f.origin.y-soleHeight(pitch))-.02;
      const clear=smooth(height/.14);
      shoe.at.addScaledVector(away,((carry-counter*1.55)*clear+step*smooth(height/.08))/u);
    }
    const max=src[j].at.distanceTo(src[j+1].at)+src[j+1].at.distanceTo(src[j+2].at);
    if(hip.distanceTo(out[j+2].at)>max)hip.sub(out[j+2].at).setLength(max).add(out[j+2].at);
    refitLimb(src,out,j,0);
  }
  out[J.Hip].at.add(slide);
  const axis=v(away.z,0,-away.x);
  const bank=(hit.crossing?(attacking?.098:.166):(attacking?.126:.20))*body+.054*fly+
    (attacking?-.07:.04)*resistance+
    push*((1-extend)*.16*Math.min(1,evade)+air*(attacking?.28*evade:.165)+
      .19*catchLoad*(attacking?1+.36*mismatch:1));
  const winding=load*jolt*(1+.20*recoil)+.47*resistance;
  const twist=hit.twist*(attacking?-1:1)*((hit.crossing?.24:.30)*winding+.15*ride+
    push*(.39-.18*extend+.1*air)*Math.min(1,evade));
  const lean=new Quaternion().setFromAxisAngle(axis,bank);
  const turn=lean.clone().multiply(new Quaternion().setFromAxisAngle(up,twist));
  const belt=new Quaternion().setFromAxisAngle(up,twist*.24);
  out[J.Hip].rotation.premultiply(belt);
  const low=new Quaternion().slerp(turn,.58);
  const neck=new Quaternion().slerp(turn,.55);
  const follow=(k:number,q:Quaternion)=>{
    out[k].at.sub(src[k-1].at).applyQuaternion(q).add(out[k-1].at);
  };
  follow(J.Spine,low);out[J.Spine].rotation.premultiply(low);
  follow(J.Chest,turn);out[J.Chest].rotation.premultiply(turn);
  follow(J.Neck,turn);out[J.Neck].rotation.premultiply(neck);
  // The head follows the chest a beat late, then settles before the hips.
  const nod=new Quaternion().setFromAxisAngle(axis,.125*recoil*
    smooth((clock-.023)/.08)*(1-smooth((clock-.103)/.134)));
  neck.premultiply(nod);
  follow(J.Head,neck);out[J.Head].rotation.premultiply(new Quaternion().slerp(turn,.26)).premultiply(nod);
  if(attacking&&(push||body||fly)){
    // Limit the actual hip-to-head line, not the angle at a single
    // vertebra. Preserve any deeper crouch already in the base pose.
    const trunk=out[J.Head].at.clone().sub(out[J.Hip].at);
    const base=src[J.Head].at.clone().sub(src[J.Hip].at);
    const excess=trunk.angleTo(up)-Math.max(20*Math.PI/180,base.angleTo(up));
    if(excess>0){
      const correction=new Quaternion().setFromAxisAngle(trunk.cross(up).normalize(),excess);
      const hip=out[J.Hip].at;
      for(const j of [J.Spine,J.Chest,J.Neck,J.Head]){
        out[j].at.sub(hip).applyQuaternion(correction).add(hip);
        out[j].rotation.premultiply(correction);
      }
      turn.premultiply(correction);
    }
  }
  arms(a,f,out,other,ball,away,turn,clamp(load*blend(.04,.25)*2.55),p,hit,dt,elapsed,pull);
  if(pull)ball.addScaledVector(away,pull);
  a.frame={...f,pose:out,...(pull?{ball:ball.clone().divideScalar(u)}:{}),expression:{...f.expression,effort:Math.max(f.expression.effort,clamp(.78*body+.8*push))}};
}

// One impact per approach, independent of action serials. The dribble,
// gather, and airborne shot can all belong to the same physical encounter.
export function createBodyContact(){
  const history=Array.from({length:36},()=>({x:0,z:0,speed:0,time:-Infinity,latched:false}));
  const active:Hit[]=[];
  let previous=-Infinity;
  function reset(){
    active.length=0;previous=-Infinity;
    for(const row of history){row.speed=row.x=row.z=0;row.time=-Infinity;row.latched=false;}
  }
  function apply(s:MatchState,actors:readonly Actor[],ball:Vector3){
    const dt=s.live-previous;
    if(dt<0||dt>.07)reset();
    if(s.stop||s.blocked||s.ultimate||s.oop||s.rimHit||s.dunkPoster||
       (s.phase!==P.Carry&&s.phase!==P.Shot)){reset();return;}
    if(s.freeze||s.paused)return;
    const busy=new Set<number>();
    for(let i=active.length-1;i>=0;i--){
      const hit=active[i],p=s.players[hit.driver],q=s.players[hit.guard];
      const age=s.live-hit.time,c=hit.contest;
      const end=c?Math.min(c.release+.83,Math.max(c.driver.land,c.guard.air?c.guard.land:0)+.33):.36;
      // A cancelled gather must hand the dribble back immediately.
      const cancelled=c&&!c.driver.air&&!shooting(p);
      const pressing=!c&&hit.pressure>0&&s.owner===p.index&&(driving(p)||shooting(p));
      if(cancelled||(age>=end&&!pressing)||scripted(p)||scripted(q)||
         !(running(p)||driving(p)||shooting(p))||
         !(running(q)||q.actionId===A.Contest||q.actionId===A.Block||q.actionId===A.Stun)){
        active.splice(i,1);continue;
      }
      busy.add(hit.driver);busy.add(hit.guard);
    }
    const options:Hit[]=[];
    if(dt>0)for(const p of s.players){
      if(p.team!==s.team)continue;
      const handler=s.owner===p.index;
      if(handler?!(driving(p)||shooting(p)):!running(p)||s.phase!==P.Carry)continue;
      for(const q of s.players){
        if(q.team===p.team)continue;
        const h=history[p.index*6+q.index];
        const x=q.x-p.x,z=q.y-p.y,d=Math.hypot(x,z);
        const dx=(x-h.x)/dt,dz=(z-h.z)/dt;
        const prior=h.time===previous?Math.hypot(h.x,h.z):0,closing=(prior-d)/dt;
        h.x=x;h.z=z;h.time=s.live;
        if(d>.98)h.latched=false;
        const speed=h.speed=prior?Math.max(0,h.speed-dt*15,closing):0;
        if(!(d>.001&&d<.90)||!prior||previous===-Infinity||h.latched||
           busy.has(p.index)||busy.has(q.index)||scripted(p)||scripted(q)||p.stun||
           !(running(q)||q.actionId===A.Contest||q.actionId===A.Block||q.actionId===A.Stun))continue;
        const a=actors[p.index],b=actors[q.index];
        if(!a.frame||!b.frame)continue;
        const gap=Math.min(proximity(a,b),proximity(b,a));
        const shot=handler&&shooting(p);
        const inAir=shot&&p.z>.10&&q.z>.10;
        const relative=Math.hypot(dx,dz);
        const miss=relative>.01?(x*dz-z*dx)/relative:d;
        const crossing=inAir&&closing>2.2&&gap<.46&&d<.79?
          smooth((.42-Math.abs(miss))/.31)*smooth((closing-2.2)/2.6):0;
        // A stopped drive can already report zero velocity at collision.
        // Retain relative approach over the last few samples. A high
        // jumper passing above a grounded guard has no torso overlap.
        const residual=((p.vx-q.vx)*x+(p.vy-q.vy)*z)/d;
        const stop=p.z===0&&q.z===0&&d<.665&&speed>1.25&&Math.min(residual,closing)<speed*.64&&gap<.32;
        const jersey=gap<.058&&speed>(handler?.8:2.2);
        const squeeze=shot&&gap<.15&&d<.715&&speed>.52;
        const loaded=shot&&p.layContest&&d<.69&&gap<(p.layContest===3?.23:.15)&&!(p.actionFlags&F.ReleasePassed);
        if(!crossing&&!jersey&&!squeeze&&!loaded&&!(handler&&stop))continue;
        if(!handler&&(!jersey||d>.655||p.actionPartner>=0||q.actionPartner>=0))continue;
        const away=v(x/d,0,z/d);
        if(crossing){
          // The centres may cross completely during a missed swat. Pick
          // the passing shoulder once, while their approach is still clear.
          const slip=v(dz,0,-dx).normalize().multiplyScalar(miss<0?-1:1);
          away.lerp(slip,crossing).normalize();
        }
        const flank=(p.faceX*z-p.faceY*x)/d;
        const twist=Math.abs(flank)>.12?Math.sign(flank):Math.sign(miss)||1;
        const depth=jersey||crossing?1:squeeze||loaded?.78:.53;
        const strength=clamp(.30+speed*.12)*depth;
        const guide=crossing?(world(a,J.LPalm).distanceTo(ball)>world(a,J.RPalm).distanceTo(ball)?J.LArm:J.RArm):-1;
        options.push({driver:p.index,guard:q.index,time:s.live-Math.min(dt,1/60),
          away,drive:handler&&p.actionId===A.Dribble&&!p.z&&!q.z?
            smooth((speed-.9)/2.9)*(.55+.45*smooth((p.faceX*x+p.faceY*z)/d)):0,
          pull:0,pressure:0,ride:smooth((Math.abs(flank)-.32)/.53),strength,twist,crossing,guide,fold:[0,0,0,0,0,0]});
      }
    }
    previous=s.live;
    // Resolve a double team once, with the strongest incoming contact.
    for(const h of options.sort((a,b)=>b.strength-a.strength)){
      if(busy.has(h.driver)||busy.has(h.guard))continue;
      active.push(h);busy.add(h.driver);busy.add(h.guard);
      history[h.driver*6+h.guard].latched=true;
    }
    for(const hit of active){
      const a=actors[hit.driver],b=actors[hit.guard];
      if(!a.frame||!b.frame)continue;
      const t=s.live-hit.time;
      brace(hit,s.players[hit.driver],s.players[hit.guard],t,Math.min(dt,1/60));
      const incoming={b:a.b,frame:a.frame};
      react(a,b,s.players[hit.driver],ball,hit,t,true,Math.min(dt,1/60),s.owner===hit.driver&&s.phase===P.Carry);
      react(b,incoming,s.players[hit.guard],ball,hit,t,false,Math.min(dt,1/60));
    }
  }
  return {apply,reset};
}
