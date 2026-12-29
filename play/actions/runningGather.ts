import { createPivotSpin } from './pivotSpin';
import { Quaternion, type Vector3 } from 'three';
import { EWebAction as A, PlayPhase as P, type MatchState } from '../../../sim/types';
import { Joint, ankleY, armJoint, armLength, foreLength, clamp, digitIndex, hipY, legJoint, mix, smooth, v } from '../../toon/mesh';
import { grip, reach, yawPitch } from '../../toon/rig';
import { sides, type Body, type Side } from '../../toon/roster';
import { soleHeight } from '../../toon/shoes';
import { gameBallRadius } from '../size';
import type { Frame } from '../performance';
import { type Actor, type Shoe, step, horizontal, wrap, world, local, fresh, shoes, legs, reachPocket, offerGuide } from './dunkPose';
import { type Stride, approach, plant, type Gather, gatherShoe, runningFinish, isProtectedDrive } from './runningPlant';
import { createCutStep } from './cutStep';
import { createSetGather } from './setGather';
import { createRunningSupport } from './runningSupport';
import { createDunkFlight, createRimTravel, createLossStep } from './dunkFlight';
import { createAlleySteps } from './alleySteps';
import { createShowFinish } from './spinFinish';
import { createPowerGather, createPowerOutlet } from './powerGather';

// Preserve one history per player across the run, gather, throw and lift.
// A raised two-hand gather can extend beyond the reach of the shoulders.
// Keep the lift between the two hands even as the nearest pad changes.
function raisedPocket(b:Body,f:Frame,ball:Vector3){
  const r=gameBallRadius/b.unit;
  const center=local(ball,f,b);
  const left=f.pose[armJoint(1)+2].at,right=f.pose[armJoint(-1)+2].at;
  const mid=left.clone().lerp(right,.5),lift=center.clone().sub(mid);
  const d=lift.length();
  if(mid.y<f.pose[2].at.y||lift.y<=0||d<=r+.85||left.distanceTo(right)>2.55*r)return;
  const u=step(r+.85,r+4.15,d);
  const axis=lift.normalize();
  const span=right.clone().sub(left).normalize();
  if(Math.abs(axis.dot(span))>.25)return;
  center.copy(mid).addScaledVector(axis,mix(d,Math.min(d,r+3.65),u));
  f.pose=fresh(f.pose);
  for(const side of sides){
    const j=armJoint(side),wrist=f.pose[j+2],old=wrist.rotation.clone();
    const normal=span.clone().multiplyScalar(side);
    const palm=v(0,-1).applyQuaternion(old).lerp(axis,u);
    const face=v(0,0,1).applyQuaternion(old).lerp(normal,u);
    grip(f.pose,j,wrist.at,palm,face,.18,.65,{center,radius:r});
  }
  ball.copy(world(center,f,b));
}

function gather(plan:Gather,b:Body,f:Frame,ball:Vector3,elapsed:number,air:number,blend:number){
  const {axis,lateral,start,size}=plan;
  const t=plan.fraction(elapsed),run=plan.advance(t);
  const base=world(f.pose[0].at,f,b),live=shoes(b,f);
  const feet=live.map((shoe,i)=>{
    const key=gatherShoe(plan,i,t,b,air,shoe);
    if(air===0&&blend<1){
      key.at.lerp(shoe.at,1-blend);
      key.pitch=mix(shoe.pitch,key.pitch,blend);
      key.yaw+=wrap(shoe.yaw-key.yaw)*(1-blend);
    }
    return key;
  });
  const hip=start.hip.clone().lerp(plan.mark,run);
  // The game advances the next phase from the jump mark. Spend a small
  // part of the last stride on that first rise, before the flight takes over.
  if(!plan.launch||plan.launch==='lob')hip.addScaledVector(axis,-.061*size*step(.64,1,t)*Math.max(0,1-air/.104));
  const set=step(0,.20,t),dip=step(.33,.76,t)*(1-step(.76,1.04,t));
  const pre=Math.sin(Math.PI*clamp(t/.42));
  const low=mix(start.hip.y,b.height*.49,set)-size*(.068*pre+.112*dip);
  hip.y=mix(low,b.height*.523,step(.77,1.055,t));
  hip.addScaledVector(axis,size*(.017*pre-.031*dip));
  if(plan.protectedDrive){
    // Spend the running offset by launch without passing the live carrier.
    const lag=1-step(0,1,t);
    hip.x=plan.previous.x+(start.hip.x-start.centre.x)*lag;
    hip.z=plan.previous.z+(start.hip.z-start.centre.z)*lag;
    hip.y=mix(low,b.height*.49,step(.77,1,t));
  }
  if(plan.launch) {
    // Stay over the last support, then open the leg with an accelerating
    // drive. A flat ease-out here leaves a standing pose before launch.
    const quick=1-step(.25,.57,plan.duration);
    const length=.19+.28*quick;
    const press=clamp(1-(1-t)/length);
    hip.y=mix(mix(start.hip.y,b.height*.49,set)-size*(.055*pre+.13*step(.34-.19*quick,.76-.21*quick,t)),
      b.height*.533,press*press);
    hip.addScaledVector(axis,.031*size*dip);
  }
  const pitch=(.079*pre+(plan.launch?.224:.145)*dip)*blend;
  const protect=plan.cover*step(.015,.37,t)*(1-step(.03,.13,air))*blend;
  const rotate=yawPitch(protect*.54);
  const turn=new Quaternion().setFromAxisAngle(lateral,pitch).premultiply(rotate);
  const line=axis.clone().applyQuaternion(rotate);
  hip.lerp(base,1-blend);
  if(air>0)hip.y+=Math.max(0,base.y-.510*b.height)*blend;

  // Limit the dip by the actual span required for the two unchanged bone
  // lengths. During normal flight the authored hands and body take over.
  for(const [i,side] of sides.entries()){
    const leg=world(f.pose[legJoint(side)].at,f,b).sub(base).applyQuaternion(turn);
    const width=horizontal(hip.clone().add(leg),feet[i].at);
    const length=(hipY-ankleY-.035)*b.unit*(plan.special?.982:1);
    const top=feet[i].at.y-leg.y+Math.sqrt(Math.max(.28*size*size,length*length-width*width));
    hip.y=Math.min(hip.y,top);
  }
  f.pose=fresh(f.pose);
  const root=f.pose[0].at.clone(),target=local(hip,f,b);
  for(const joint of f.pose){
    joint.at.sub(root).applyQuaternion(turn).add(target);
    joint.rotation.premultiply(turn);
  }
  if(f.contact||f.guided||air===0)ball.sub(base).applyQuaternion(turn).add(hip);
  if(f.contact)reachPocket(b,f,ball);
  legs(b,f,feet);
  if((plan.launch||plan.protectedDrive)&&f.contact)
    liftPocket(b,f,ball,line,t,air,blend,plan.launch==='lob',Math.abs(protect));
  else if(plan.launch==='lob'&&protect&&air===0){
    const path=hip.clone().addScaledVector(line,.203*b.height).setY(ball.y);
    ball.lerp(path,Math.abs(protect));
  }
  if(plan.launch&&elapsed<.097&&air===0)
    offerGuide(start.guide,f,axis,elapsed);
  if(plan.rollThrough&&f.contact&&air===0){
    // Show the high fake in front of the face. Keep the palms in their
    // existing cup as the shoulders press forward over the first shoe.
    const depth=ball.clone().sub(world(f.pose[Joint.Head].at,f,b)).dot(axis);
    const press=clamp(.34*size-depth,0,.118*size)*step(.026,.23,t)*(1-step(.45,.68,t))*blend;
    if(press<=0)return;
    ball.addScaledVector(axis,press);
    for(const side of sides){
      const j=armJoint(side),pose=f.pose,root=pose[j].at,wrist=pose[j+2].at;
      const pole=pose[j+1].at.clone().sub(root);
      const goal=wrist.clone().addScaledVector(axis,press/b.unit);
      const delta=reach(pose,j,root,goal,pole,armLength,foreLength,lateral).sub(wrist);
      wrist.add(delta);
      pose[j+3].at.add(delta);
      for(let k=digitIndex(side,0);k<digitIndex(side,4)+3;k++)pose[k].at.add(delta);
    }
  }
}


// Aim a live swipe over the near side of the ball. A win begins the
// downward pull. Losing this challenge must leave the lift untouched.
type Contest={
  slot:number; from:number; hand:Side; ball:Vector3; hip:Vector3; shoes:Shoe[];
  lane:Vector3; won:number; first:number
};

function counterReach(actor:Actor,side:Side,ball:Vector3,across:Vector3,open:number,air:number){
  const {b,frame:f}=actor;
  if(!f||open<=0)return;
  const pose=f.pose=fresh(f.pose),j=armJoint(side),root=pose[j].at;
  const r=gameBallRadius/b.unit,center=local(ball,f,b);
  const fore=across.clone().negate(),normal=v(0,-1);
  const target=center.clone().addScaledVector(across,5.12).setY(center.y+r+.78+air/b.unit);
  const home=pose[j+2].at.clone(),old=pose[j+2].rotation.clone();
  const pole=pose[j+1].at.clone().sub(root);
  const lateral=v(-across.z,0,across.x);
  const newPole=across.clone().addScaledVector(lateral,side*.58).setY(-.53);
  pole.normalize().lerp(newPole,open);
  const from=home.lerp(target,open).addScaledVector(across,(air>0 ? .259 : 0)*Math.sin(Math.PI*open)/b.unit);
  const wrist=reach(pose,j,root,from,pole,armLength,foreLength,lateral);
  const seat=air>0?undefined:{center,radius:r};
  grip(pose,j,wrist,fore,normal,.16,.72,seat);
  if(open<1){
    const hand=old.slerp(pose[j+2].rotation,open);
    grip(pose,j,wrist,v(0,-1).applyQuaternion(hand),v(0,0,1).applyQuaternion(hand),.16,.72,seat);
  }
}

function counterOffer(old:Contest|undefined,s:MatchState,actors:Actor[],player:Actor,f:Frame,ball:Vector3){
  const challenger=s.players[s.actor],defender=actors[s.actor],other=defender?.frame;
  if(!other||challenger.actionId!==A.Swipe||challenger.actionPartner!==s.owner||
    challenger.team===s.players[s.owner].team||other.contact||other.guided)return;
  const hip=world(f.pose[0].at,f,player.b);
  const lane=world(other.pose[0].at,other,defender.b).sub(hip).setY(0);
  if(lane.lengthSq()>2.25)return;
  lane.normalize();
  const dist=(side:Side)=>world(other.pose[armJoint(side)].at,other,defender.b).distanceToSquared(ball);
  const hand=old?.slot===s.actor?old.hand:dist(-1)<dist(1)?-1:1;
  const time=challenger.actionAge;
  const weight=step(-.020,.108,time)*(1-step(.14,.26,time));
  counterReach(defender,hand,ball,lane,weight,.045+.082*(1-step(.059,.122,time)));
  const feet=shoes(player.b,f);
  const first=feet[0].at.clone().sub(feet[1].at).dot(lane)>0?0:1;
  return {slot:s.actor,from:s.owner,hand,ball:ball.clone(),hip,shoes:feet,lane,first,won:Infinity};
}

function followSwipe(c:Contest,s:MatchState,actors:Actor[],ball:Vector3){
  const winner=actors[c.slot],loser=actors[c.from],f=loser?.frame;
  if(s.owner!==c.slot||s.phase!==P.Carry||s.stop||!winner.frame?.contact||!f||f.contact||f.guided)return false;
  c.won=Math.min(c.won,s.live);
  const elapsed=s.live-c.won;
  if(elapsed>.25)return false;
  // Take the high edge once. Carry down the same side into the first
  // secure hip socket instead of hopping across the winner's torso.
  const t=elapsed+1/60;
  if(t<.10){
    const finish=step(.012,.10,t);
    const pocket=world(winner.frame.pose[0].at,winner.frame,winner.b);
    const next=c.ball.clone().addScaledVector(c.lane,.18*step(-.023,.052,t));
    next.y=mix(c.ball.y,pocket.y-.1,step(0,.1,t));
    ball.lerp(next,1-finish);
    counterReach(winner,c.hand,ball,c.lane,1-step(.055,.10,t),0);
  }
  const {b}=loser,feet=shoes(b,f);
  // Release the nearer shoe first as the pursuit starts, letting the
  // planted foot rise and land rather than sliding both at the turnover.
  const first=c.first;
  const delta=c.hip.clone().sub(world(f.pose[0].at,f,b));
  f.pose=fresh(f.pose);
  delta.multiplyScalar((1-step(0,.11,t))/b.unit);
  for(const joint of f.pose)joint.at.add(delta);
  for(const [i,foot]of feet.entries()){
    const start=c.shoes[i],a=i===first ? .021 : .121;
    const u=clamp((t-a)/(i===first ? .096 : .12)),travel=smooth(u);
    foot.at.lerp(start.at,1-travel);
    foot.pitch=mix(start.pitch,foot.pitch,travel);
    foot.yaw+=wrap(start.yaw-foot.yaw)*(1-travel);
    foot.at.y=soleHeight(foot.pitch)*b.unit+mix(start.lift,foot.lift,travel)+.053*Math.sin(Math.PI*u);
  }
  legs(b,f,feet);
  return true;
}

// The launcher can enter a self-lob on a moving dribble. Bend the free
// arc out of the last held socket, then meet the authored feed again well
// before the live catch. Never turn an interruption into a held ball.
export function createRunningGather(){
  const spin=createPivotSpin();
  const flight=createDunkFlight(),support=createRunningSupport(),rimTravel=createRimTravel();
  const loss=createLossStep(),alley=createAlleySteps(),show=createShowFinish(),protect=createPowerGather();
  const outlet=createPowerOutlet(),brake=createSetGather(),cut=createCutStep();
  let contest:Contest|undefined;
  let run:Stride|undefined,plan:Gather|undefined;
  let last=-Infinity,exit:Vector3|undefined,retreat=Infinity;
  function reset(){
    run=plan=exit=undefined;
    last=-Infinity;retreat=Infinity;contest=undefined;
    spin.reset();flight.reset();support.reset();rimTravel.reset();loss.reset();alley.reset();
    show.reset();protect.reset();outlet.reset();brake.reset();cut.reset();
  }
  function apply(s:MatchState,actors:Actor[],ball:Vector3){
    const dt=s.live-last;
    if(!dt)return;
    const incoming=dt<0||dt>.1?undefined:run;
    advance(s,actors,ball);
    flight.apply(s,actors,ball,plan);
    support.apply(s,actors);
    brake.apply(s,actors);
    cut.apply(s,actors,ball,incoming);
    rimTravel.apply(s,actors,ball);
    protect.apply(s,actors,ball);
    outlet.apply(s,actors,ball);
    loss.apply(s,actors);
    alley.apply(s,actors);
    show.apply(s,actors,ball);
    spin.apply(s,actors,ball);
  }
  function advance(s:MatchState,actors:Actor[],ball:Vector3){
    const dt=s.live-last,p=s.players[s.owner],actor=actors[s.owner];
    // The driver returns its already posed frame on a same-tick redraw.
    // The following swat pass restores the cached world ball as well.
    if(!dt)return;
    if(dt<0||dt>.1)reset();
    last=s.live;
    if(contest&&s.phase!==P.Tell&&!followSwipe(contest,s,actors,ball))contest=undefined;
    if(!p||!actor?.frame||s.stop||s.blocked||s.rimHit||p.down||p.stun||s.caller!==p.index){
      run=plan=exit=undefined;
      return;
    }
    const {b,frame:f}=actor,elapsed=s.playElapsed??p.actionAge;
    if(s.phase===P.Carry&&p.actionId===A.Dribble&&elapsed===0&&!s.ultimate){
      plan=exit=undefined;
      // The Swing goes straight into the power stride. Slowing the last
      // dribble for a stationary tell would snap the body forward on #45.
      run=p.ultName==='Breakaway Swing'?undefined:approach(s,p,b,f,ball,run?.slot===p.index?run:undefined);
      return;
    }
    const tell=s.phase===P.Tell&&p.actionId===A.UltimateTell;
    // The live tell may shorten on the first moving beat. Keep the
    // approaching support and rebuild the plant from its remaining travel.
    if(tell&&plan&&plan.start.slot===p.index&&elapsed<.06&&
       Math.abs((s.playDuration??p.actionSpan)-plan.duration)>.001){
      plan=plant(plan.start,s,p,b);
    }
    if(run&&run.slot===p.index&&tell&&elapsed<.06&&(run.speed>1.5||runningFinish(p))){
      plan=plant(run,s,p,b);
      retreat=Infinity;
    }
    run=undefined;
    const finish=s.phase===P.Dunk&&s.ultimate&&!s.oop;
    if(!plan&&f.contact){
      if((tell||finish)&&isProtectedDrive(p)){
        const axis=v(p.faceX,0,p.faceY).normalize();
        liftPocket(b,f,ball,axis,tell?clamp(elapsed/Math.max(.01,s.playDuration??p.actionSpan)):1,tell?0:elapsed,1,false,0);
      }else if(tell)raisedPocket(b,f,ball);
    }
    if(!plan||plan.start.slot!==p.index||(!tell&&!finish)){
      plan=exit=undefined;
      return;
    }
    const air=tell?0:elapsed;
    // A pivot has its own backward step. Blend into that step as soon
    // as the actual movement reverses. A swipe can interrupt either foot.
    if(tell&&v(p.x,0,p.y).sub(plan.previous).dot(plan.axis)<-.0002)
      retreat=Math.min(retreat,s.live);
    plan.previous.set(p.x,0,p.y);
    const back=step(0,.16,s.live-retreat);
    if(back===1){plan=undefined;return;}
    if(air<.132){
      gather(plan,b,f,ball,tell?elapsed:plan.duration,air,(1-step(0,.132,air))*(1-back));
    }
    if(tell&&f.contact)contest=counterOffer(contest,s,actors,actor,f,ball);
    if(finish&&s.dunkClip==='PartnerMonsterDunk'&&!f.contact){
      if(!exit&&elapsed<.008)exit=ball.clone().sub(v(p.x,ball.y,p.y));
      const end=Math.min(.74,(s.dunkCatch??.9)*.82);
      if(exit&&elapsed>0&&elapsed<end)ball.addScaledVector(exit,1-step(0,end,elapsed));
    }else exit=undefined;
    if(air>=.132&&(!exit||air>=.74))plan=exit=undefined;
  }
  return {apply,remember:alley.remember,reset};
}

// Carry the two-hand lift through the change of clips. The elbow moves
// with the shoulder, leaving room in front of the face for the ball.
function liftPocket(b:Body,f:Frame,ball:Vector3,axis:Vector3,t:number,air:number,blend:number,lob:boolean,cover:number){
  const weight=step(.045,.36,t)*(lob?1-(1-cover)*step(.72,.967,t):1-step(.045,.132,air));
  if(!weight||!blend)return;
  const lateral=v(axis.z,0,-axis.x);
  const power=step(.69,1.10,t);
  const target=world(f.pose[0].at,f,b).addScaledVector(axis,b.height*(.24-.025*power));
  target.y+=b.height*(.224+.11*power+air*.72);
  if(lob){
    const height=ball.y;
    target.lerp(ball,1-cover);
    target.y=height;
  }
  // Keep the advancing gather outside the face while the shoulders
  // pitch ahead of the hips. Unfold the elbows under it into the lift.
  const diff=target.clone().sub(world(f.pose[Joint.Head].at,f,b));
  const clear=gameBallRadius+.10*b.height+.012;
  const depth=diff.dot(axis);
  const span=Math.max(0,clear*clear-diff.lengthSq()+depth*depth);
  if(span>0)target.addScaledVector(axis,Math.max(0,Math.sqrt(span)-depth));
  ball.lerp(target,weight);
  const center=local(ball,f,b),radius=gameBallRadius/b.unit;
  for(const side of sides){
    const j=armJoint(side),root=f.pose[j].at,old=f.pose[j+2].rotation.clone();
    const above=.22+power*.35;
    const fingers=axis.clone().setY(above).normalize();
    const normal=lateral.clone().multiplyScalar(-side);
    const goal=local(target,f,b).addScaledVector(normal,-radius-.67).addScaledVector(fingers,-4.8);
    const pole=f.pose[j+1].at.clone().sub(root).normalize();
    pole.lerp(lateral.clone().multiplyScalar(side*.5).setY(-.88).addScaledVector(axis,-.29),weight);
    const to=f.pose[j+2].at.clone().lerp(goal,weight);
    const wrist=reach(f.pose,j,root,to,pole,armLength,foreLength,lateral);
    grip(f.pose,j,wrist,v(0,-1).applyQuaternion(old).lerp(fingers,weight),
      v(0,0,1).applyQuaternion(old).lerp(normal,weight),.18,.65,{center,radius});
  }
}
