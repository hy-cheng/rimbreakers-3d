import {Quaternion,type Vector3} from 'three';
import {EWebAction as A,PlayPhase as P,WebActionFlags as F,type MatchState,type PlayerState} from '../../sim/types';
import {Joint as J,armJoint,clamp,digitIndex,legJoint,smooth,v} from '../toon/mesh';
import {sides,type Body} from '../toon/roster';
import type {Frame} from './performance';
import {refitLimb} from './pushOff';

type Actor={b:Body;frame?:Frame};
type Hit={
  driver:number;guard:number;time:number;away:Vector3;
  strength:number;twist:number;crossing:number;guide:number;fold:number[];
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
              turn:Quaternion,amount:number,p:PlayerState,hit:Hit,dt:number,elapsed:number){
  const u=a.b.unit,src=f.pose,old=src[J.Chest].at,chest=out[J.Chest].at;
  const hip=world(other,J.Hip),neck=world(other,J.Neck);
  for(const side of sides){
    const j=armJoint(side),palm=j+2,root=out[j].at,wrist=out[palm].at;
    const before=src[palm].at;
    const gap=before.clone().add(f.origin).multiplyScalar(u).distanceTo(ball);
    const lowArm=p.actionId===A.Block&&hit.crossing?
      smooth((src[armJoint(side===1?-1:1)+2].at.y-before.y)*u/.30)*smooth((gap-.385)/.30):0;
    const free=smooth((gap-(p.actionId===A.Block?.375:driving(p)?.215:.265))/.30);
    root.sub(old).applyQuaternion(turn).add(chest);
    const shift=before.clone().sub(old).applyQuaternion(turn).add(chest).sub(before);
    wrist.addScaledVector(shift,free*.85);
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
    if(free<1&&stretch>0)
      root.addScaledVector(wrist.clone().sub(root).normalize(),Math.min(2,stretch+.002));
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

function react(a:Actor,other:Actor,p:PlayerState,ball:Vector3,hit:Hit,elapsed:number,attacking:boolean,dt:number){
  if(!a.frame||p.stun||p.actionId===A.Stun)return;
  const f=a.frame,src=f.pose,u=a.b.unit;
  const away=hit.away.clone().multiplyScalar(attacking?-1:1);
  const mass=clamp((other.b.height*other.b.build)/(a.b.height*a.b.build),.68,1.42);
  const load=hit.strength*(attacking?.88:1.04)*mass;
  // The rib cage turns first. The legs take the load a beat later. The
  // free stride and the existing launch own their own contact clocks.
  const blend=(peak:number,end:number)=>smooth(elapsed/peak)*(1-smooth((elapsed-peak)/(end-peak)));
  const body=load*blend(.082,.327),seat=load*blend(.111,.36);
  const fly=hit.crossing*smooth(elapsed/.112)*(1-smooth((elapsed-.17)/.182))*smooth(p.z/.24);
  const ground=1-smooth(p.z/.22);
  if(body+seat+fly<.00001)return;
  const out=src.map(j=>({at:j.at.clone(),rotation:j.rotation.clone()}));
  const carry=.16*fly*clamp(mass,.91,1.27);
  const slide=away.clone().multiplyScalar((.033*seat*ground+carry)/u);
  const sink=seat*ground*(attacking?2.45:3.1);
  slide.y=-sink;
  // Do not drag either planted shoe. Keep an airborne leg following
  // the translated pelvis, then hand it back before the tread lands.
  for(const side of sides){
    const j=legJoint(side);
    const hip=out[j].at.add(slide);
    if(carry>0)out[j+2].at.addScaledVector(away,carry/u);
    const max=src[j].at.distanceTo(src[j+1].at)+src[j+1].at.distanceTo(src[j+2].at);
    if(hip.distanceTo(out[j+2].at)>max)hip.sub(out[j+2].at).setLength(max).add(out[j+2].at);
    refitLimb(src,out,j,0);
  }
  out[J.Hip].at.add(slide);
  const axis=v(away.z,0,-away.x);
  const bank=(attacking?.098:.166)*body+.054*fly;
  const twist=hit.twist*(attacking?-.24:.24)*body;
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
  follow(J.Head,neck);out[J.Head].rotation.premultiply(new Quaternion().slerp(turn,.26));
  arms(a,f,out,other,ball,away,turn,clamp(load*blend(.04,.25)*2.55),p,hit,dt,elapsed);
  a.frame={...f,pose:out,expression:{...f.expression,effort:Math.max(f.expression.effort,clamp(.78*body))}};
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
      if(s.live-hit.time>=.36||scripted(p)||scripted(q)||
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
        if(!crossing&&!jersey&&!squeeze&&!(handler&&stop))continue;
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
        const depth=jersey||crossing?1:squeeze?.78:.53;
        const strength=clamp(.30+speed*.12)*depth;
        const guide=crossing?(world(a,J.LPalm).distanceTo(ball)>world(a,J.RPalm).distanceTo(ball)?J.LArm:J.RArm):-1;
        options.push({driver:p.index,guard:q.index,time:s.live-Math.min(dt,1/60),
          away,strength,twist,crossing,guide,fold:[0,0,0,0,0,0]});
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
      const incoming={b:a.b,frame:a.frame};
      react(a,b,s.players[hit.driver],ball,hit,t,true,Math.min(dt,1/60));
      react(b,incoming,s.players[hit.guard],ball,hit,t,false,Math.min(dt,1/60));
    }
  }
  return {apply,reset};
}
