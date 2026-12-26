import {Quaternion, type Vector3} from 'three';
import {EWebAction as A, PlayPhase as P, type MatchState, type PlayerState} from '../../../sim/types';
import {ankleY, armJoint, armLength, foreLength, clamp, digitIndex, fingerPath, hipY, kneeY, legJoint, mix, smooth, v} from '../../toon/mesh';
import {grip, reach, yawPitch, type Pose} from '../../toon/rig';
import {sides, type Body, type Side} from '../../toon/roster';
import {soleHeight} from '../../toon/shoes';
import {fingerPads} from '../../toon/grip';
import {gameBallRadius} from '../size';
import type {Frame} from '../performance';

type Actor={b:Body;frame?:Frame};
type Shoe={at:Vector3; yaw:number; pitch:number; lift:number};
type Stride={slot:number; hip:Vector3; shoes:Shoe[]; speed:number; axis:Vector3; centre:Vector3};
const gatherRadius=2.8; // Match.cpp · DunkGatherM
const step=(start:number,end:number,time:number)=>smooth((time-start)/(end-start));
const horizontal=(a:Vector3,b:Vector3)=>Math.hypot(a.x-b.x,a.z-b.z);
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
const world=(p:Vector3,f:Frame,b:Body)=>p.clone().add(f.origin).multiplyScalar(b.unit);
const local=(p:Vector3,f:Frame,b:Body)=>p.clone().divideScalar(b.unit).sub(f.origin);
const fresh=(pose:Pose)=>pose.map(j=>({at:j.at.clone(),rotation:j.rotation.clone()}));

function shoes(b:Body,f:Frame){
  return sides.map(side=>{
    const foot=f.pose[legJoint(side)+2],at=world(foot.at,f,b);
    const toe=v(0,0,1).applyQuaternion(foot.rotation);
    const pitch=-Math.asin(clamp(toe.y,-1,1));
    return {at,pitch,yaw:Math.atan2(toe.x,toe.z),lift:Math.max(0,at.y-soleHeight(pitch)*b.unit)};
  });
}

// Keep the loaded leg over its actual shoe. A stretched free leg bends in
// the direction of travel, even when the attacking end changes.
function legs(b:Body,f:Frame,feet:Shoe[]){
  for(const [i,side] of sides.entries()){
    const j=legJoint(side),foot=feet[i],pose=f.pose;
    const lat=v(Math.cos(foot.yaw),0,-Math.sin(foot.yaw));
    const pole=v(-lat.z,0,lat.x);
    const target=local(foot.at,f,b);
    const end=reach(pose,j,pose[j].at,target,pole,hipY-kneeY,kneeY-ankleY,lat);
    pose[j+2].at.copy(end);
    pose[j+2].rotation.copy(yawPitch(foot.yaw,foot.pitch));
  }
}

// Settle into the last dribble over the approach, keeping any supporting
// tread still. The held ball and the striker move in one coordinate frame.
function approach(s:MatchState,p:PlayerState,b:Body,f:Frame,ball:Vector3,prev?:Stride):Stride{
  const axis=v(p.faceX,0,p.faceY).normalize(),centre=v(p.x,0,p.y);
  const speed=Math.hypot(p.vx,p.vy);
  const dist=Math.hypot((p.team?-1:1)*(s.courtLen/2-s.rimInset)-p.x,p.y);
  const span=clamp(.30*speed,1,2.2);
  const near=clamp(1-(dist-gatherRadius)/span);
  const lag=near*near*span*.25;
  if(lag>0){
    const delta=axis.clone().multiplyScalar(-lag),feet=shoes(b,f);
    f.pose=fresh(f.pose);
    for(const j of f.pose)j.at.addScaledVector(delta,1/b.unit);
    ball.add(delta);
    for(const [i,foot] of feet.entries()){
      const old=prev?.shoes[i];
      foot.at.add(delta);
      if(!old||old.lift>.14||foot.lift>.14)continue;
      // The approaching hips slow down, but a shoe already on the floor
      // must keep its world position. Leave it free to advance on toe-off.
      const rising=foot.lift>old.lift;
      const support=1-step(rising ? .05 : .013,rising ? .14 : .073,Math.max(foot.lift,old.lift));
      const travel=foot.at.clone().sub(old.at);
      const roll=(pitch:number)=>(7.36*Math.cos(pitch)-ankleY*Math.sin(pitch))*b.unit;
      const forward=travel.dot(axis)+roll(foot.pitch)-roll(old.pitch);
      if(forward<0)foot.at.addScaledVector(axis,-forward*support);
      if(forward<.01) {
        const sideways=v(axis.z,0,-axis.x);
        foot.at.addScaledVector(sideways,-travel.dot(sideways)*support);
      }
    }
    legs(b,f,feet);
  }
  return {slot:p.index,hip:world(f.pose[0].at,f,b),shoes:shoes(b,f),speed,axis,centre};
}

function plant(start:Stride,s:MatchState,p:PlayerState,b:Body){
  const {axis,hip,shoes:feet}=start;
  const lateral=v(axis.z,0,-axis.x),yaw=Math.atan2(axis.x,axis.z);
  const duration=s.playDuration??p.actionSpan;
  const size=b.height/2;
  // Manual drives retain momentum into a short braking interval. A drive
  // against pressure may already be at rest at the gather. Use only the
  // velocity still present at the change of action.
  const rolling=Math.max(0,p.vx*axis.x+p.vy*axis.z);
  const mark=v(p.x,0,p.y).addScaledVector(axis,Math.min(duration,.38)*.5*rolling);
  const distance=clamp(mark.clone().sub(hip).dot(axis),.04,2.35);
  const along=(i:number)=>feet[i].at.clone().sub(hip).dot(axis);
  const lead=along(0)-feet[0].lift>along(1)-feet[1].lift?0:1;
  const other=1-lead,driving=distance>1.02*size;
  const land=feet[lead].lift<.008?0:clamp(.052+feet[lead].lift*.22,.052,.112);
  const front=along(lead)+(land?clamp(.16*start.speed*land*2,.07,.22):0);
  const first=feet[lead].at.clone().addScaledVector(axis,front-along(lead));
  const follow=driving?Math.max(distance-.42*size,Math.min(distance-.18*size,front+.89*size)):
    (front>distance-.18*size?distance-.22*size:distance+.085*size);
  const toe=distance+.075*size;
  const wide=(side:Side)=>side*(b.hip*b.unit+.054*size);
  const point=(side:Side,along:number)=>mark.clone().addScaledVector(axis,along-distance).addScaledVector(lateral,wide(side));
  const second=point(sides[other],follow);
  const last=point(sides[lead],driving?toe:distance-.19*size);
  const collect=driving||distance-front>.40*size;
  const bend=clamp(start.speed*duration/distance*0.88,1.4,6.2);
  function advance(u:number){
    const progress=(1-Math.exp(-bend*u))/(1-Math.exp(-bend));
    return mix(progress,u,driving ? .2 : .46);
  }
  const receive=driving?clamp((follow-.43*size)/distance*.6,.31,.46):.43;
  const liftOff=driving?receive-.055:receive+.025;
  const stepIn=clamp(receive+.31,.62,.84);
  const fraction=(age:number)=>clamp((age+1/60)/(duration+1/60));
  return {start,duration,mark,previous:v(p.x,0,p.y),axis,lateral,yaw,size,lead,other,land,first,second,last,collect,advance,receive,liftOff,stepIn,fraction};
}
type Gather=ReturnType<typeof plant>;

function gatherShoe(plan:Gather,i:number,t:number,b:Body,air:number,live:Shoe):Shoe{
  const {start,lead,first,second,last,land,collect,receive,liftOff,stepIn,yaw,size}=plan;
  const side=sides[i],old=start.shoes[i];
  const at=old.at.clone(),endYaw=yaw+side*.105;
  let lift=old.lift,pitch=old.pitch,turn=old.yaw;
  if(i===lead){
    const plant=land?step(0,land/plan.duration,t):1;
    at.lerp(first,plant);
    lift*=1-plant;
    pitch*=1-plant;
    if(land)turn+=wrap(endYaw-turn)*plant;
    if(collect){
      const u=clamp((t-liftOff)/(stepIn-liftOff));
      at.lerp(last,smooth(u));
      turn+=wrap(endYaw-turn)*smooth(u);
      lift+=Math.sin(Math.PI*u)*.125*size;
      pitch+=Math.sin(Math.PI*u)*(.62-.63*u);
    }
  }else{
    const u=clamp(t/receive),arc=Math.sin(Math.PI*u);
    at.lerp(second,smooth(u));
    turn+=wrap(endYaw-turn)*smooth(u);
    lift=lift*(1-smooth(u))+.15*size*arc;
    pitch=mix(old.pitch,0,smooth(u))+arc*(.62-.7*u);
  }
  // Rock over the forefoot as the hips rise. Keep the planted toe under
  // the knee rather than translating a flat sole across the floor.
  const push=step(.86,1,t)*(i===lead ? .18 : .34)*clamp((plan.duration-.24)/.3);
  pitch+=push;
  at.addScaledVector(plan.axis,.12*size*push);
  at.y=soleHeight(pitch)*b.unit+lift;
  if(air>0){
    const blend=step(0,.132,air);
    at.lerp(live.at,blend);
    pitch=mix(pitch,live.pitch,blend);
    turn+=wrap(live.yaw-turn)*blend;
    at.y=Math.max(at.y,soleHeight(pitch)*b.unit+live.lift);
  }
  return {at,yaw:turn,pitch,lift};
}


// The cue can put the ball further out than two short arms can lift.
// Settle it on the actual finger pads while both hands are carrying it.
const tips=sides.map(side=>fingerPads.map((pads,i)=>{
  const chain=fingerPath(side,i);
  return chain[pads.length].sub(chain[pads.length-1]);
}));
function reachPocket(b:Body,f:Frame,ball:Vector3){
  const point=local(ball,f,b),delta=v(),near=v(),pad=v();
  const radius=gameBallRadius/b.unit;
  let best=Infinity;
  for(const [index,side] of sides.entries()){
    for(const [digit,widths] of fingerPads.entries()){
      const first=digitIndex(side,digit);
      for(let i=0;i<widths.length;i++){
        const j=f.pose[first+i];
        if(i+1<widths.length)delta.subVectors(f.pose[first+i+1].at,j.at);
        else delta.copy(tips[index][digit]).applyQuaternion(j.rotation);
        const t=clamp(near.subVectors(point,j.at).dot(delta)/Math.max(.0001,delta.lengthSq()));
        near.copy(j.at).addScaledVector(delta,t);
        const d=point.distanceTo(near)-widths[i];
        if(d<best){
          best=d;
          pad.copy(near).sub(point).setLength(d).add(point);
        }
      }
    }
  }
  if(best>radius+.05){
    // Retract along the lift rather than pulling to a particular hand.
    const axis=delta.copy(point).sub(f.pose[2].at).normalize();
    const depth=near.subVectors(point,pad).dot(axis);
    const h2=radius*radius-(best*best-depth*depth);
    if(h2>0&&depth>0)point.addScaledVector(axis,Math.sqrt(h2)-depth);
    else point.sub(pad).setLength(radius).add(pad);
    ball.copy(point.add(f.origin).multiplyScalar(b.unit));
  }
}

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
  hip.addScaledVector(axis,-.061*size*step(.64,1,t)*Math.max(0,1-air/.104));
  const set=step(0,.20,t),dip=step(.33,.76,t)*(1-step(.76,1.04,t));
  const pre=Math.sin(Math.PI*clamp(t/.42));
  const low=mix(start.hip.y,b.height*.49,set)-size*(.068*pre+.112*dip);
  hip.y=mix(low,b.height*.523,step(.77,1.055,t));
  hip.addScaledVector(axis,size*(.017*pre-.031*dip));
  const pitch=(.079*pre+.145*dip)*blend;
  const turn=new Quaternion().setFromAxisAngle(lateral,pitch);
  hip.lerp(base,1-blend);
  if(air>0)hip.y+=Math.max(0,base.y-.510*b.height)*blend;

  // Limit the dip by the actual span required for the two unchanged bone
  // lengths. During normal flight the authored hands and body take over.
  for(const [i,side] of sides.entries()){
    const leg=world(f.pose[legJoint(side)].at,f,b).sub(base).applyQuaternion(turn);
    const width=horizontal(hip.clone().add(leg),feet[i].at);
    const length=(hipY-ankleY-.035)*b.unit;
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
  let contest:Contest|undefined;
  let run:Stride|undefined,plan:Gather|undefined;
  let last=-Infinity,exit:Vector3|undefined,retreat=Infinity;
  function reset(){
    run=plan=exit=undefined;
    last=-Infinity;retreat=Infinity;contest=undefined;
  }
  function apply(s:MatchState,actors:Actor[],ball:Vector3){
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
      run=approach(s,p,b,f,ball,run?.slot===p.index?run:undefined);
      return;
    }
    const tell=s.phase===P.Tell&&p.actionId===A.UltimateTell;
    if(run&&run.slot===p.index&&tell&&elapsed<.06&&run.speed>1.5){
      plan=plant(run,s,p,b);
      retreat=Infinity;
    }
    run=undefined;
    const finish=s.phase===P.Dunk&&s.ultimate&&!s.oop;
    if(tell&&f.contact&&!plan)raisedPocket(b,f,ball);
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
  return {apply,reset};
}
