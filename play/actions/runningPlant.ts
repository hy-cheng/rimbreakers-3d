import { grip, reach } from '../../toon/rig';
import type { Vector3 } from 'three';
import type { MatchState, PlayerState } from '../../../sim/types';
import { ankleY, armJoint, armLength, clamp, foreLength, mix, smooth, v } from '../../toon/mesh';
import { sides, type Body, type Side } from '../../toon/roster';
import { soleHeight } from '../../toon/shoes';
import type { Frame } from '../performance';
import { type Shoe, type Guide, step, wrap, world, fresh, shoes, legs } from './dunkPose';

// Plan the last two shoes from the incoming stride and the time left before takeoff.
export type Stride={guide:Guide;slot:number; hip:Vector3; shoes:Shoe[]; speed:number; axis:Vector3; centre:Vector3; escape:number; check:number};

// Let the live bounce return round the hip on the outside step.
// A carry through the defender's thigh reads as a change of possession.
function shieldDrive(b:Body,f:Frame,ball:Vector3,axis:Vector3,side:Side,amount:number,t:number){
  if(amount<=0)return;
  const pose=f.pose,hip=world(pose[0].at,f,b);
  const j=armJoint(side),lateral=v(axis.z,0,-axis.x);
  const hand=pose[j+2],root=pose[j].at;
  const old=hand.rotation.clone();
  const low=1-step(.57,1.085,ball.y);
  const target=hip.clone().addScaledVector(axis,.099-.059*low)
    .addScaledVector(lateral,side*(.44+.12*low));
  target.y=ball.y;
  const delta=target.sub(ball).multiplyScalar(amount);
  ball.add(delta);
  const goal=hand.at.clone().addScaledVector(delta,1/b.unit);
  const pole=pose[j+1].at.clone().sub(root).normalize()
    .lerp(lateral.clone().multiplyScalar(.41*side).addScaledVector(axis,-.71).setY(-.69),amount);
  const tips=v(0,-1).applyQuaternion(old),palm=v(0,0,1).applyQuaternion(old);
  // Roll the receiving wrist over the top on the way down. The hand
  // follows through at knee height while the live ball goes to the floor.
  const press=step(.017,.049,t)*(1-step(.109,.151,t))*step(.641,.906,ball.y);
  if(press>0){
    const turn=mix(-.49,1.175,step(.023,.115,t));
    const n=axis.clone().multiplyScalar(Math.cos(turn)).setY(-Math.sin(turn))
      .addScaledVector(lateral,-side*.34).normalize();
    const direction=axis.clone().multiplyScalar(Math.sin(turn)).setY(Math.cos(turn));
    const from=ball.clone().addScaledVector(n,-.17).addScaledVector(direction,-.034);
    goal.lerp(from.divideScalar(b.unit).sub(f.origin),press);
    tips.lerp(direction,press).normalize();
    palm.lerp(n,press).normalize();
  }
  const wrist=reach(pose,j,root,goal,pole,armLength,foreLength,lateral);
  grip(pose,j,wrist,tips,palm,.18,.61);
}

const gatherRadius=2.8; // Match.cpp ? DunkGatherM

// Settle into the last dribble over the approach, keeping any supporting
// tread still. The held ball and the striker move in one coordinate frame.
export function approach(s:MatchState,p:PlayerState,b:Body,f:Frame,ball:Vector3,prev?:Stride):Stride{
  const axis=v(p.faceX,0,p.faceY).normalize(),centre=v(p.x,0,p.y);
  const speed=Math.hypot(p.vx,p.vy);
  const dist=Math.hypot((p.team?-1:1)*(s.courtLen/2-s.rimInset)-p.x,p.y);
  const span=clamp(.30*speed,1,2.2);
  const near=clamp(1-(dist-gatherRadius)/span);
  const lag=near*near*span*.25*step(.72,1.63,speed);
  // Double Take carries a low, live dribble into the fake. If the
  // defender occupies that lane, start the check on the free shoulder
  // while the preceding shoe is still swinging toward its post.
  let escape=prev?.escape??0;
  let check=prev?.check??0;
  if(p.ultName==='Double Take'&&!escape&&dist<6.25&&speed>3.5){
    const hand=ball.clone().sub(centre).dot(v(axis.z,0,-axis.x));
    if(Math.abs(hand)>.10&&s.players.some(other=>{
      if(other.team===p.team||other.down)return false;
      const gap=v(other.x,0,other.y).sub(centre);
      return gap.dot(axis)>.20&&gap.lengthSq()<1.16*1.16;
    })){
      escape=-Math.sign(hand)*.45;
      check=s.live;
    }
  }
  if(lag>0||escape){
    const delta=axis.clone().multiplyScalar(-lag),feet=shoes(b,f);
    if(escape)delta.addScaledVector(v(axis.z,0,-axis.x),escape*step(0,.20,s.live-check));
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
    if(escape)shieldDrive(b,f,ball,axis,escape<0?1:-1,
      step(.025,.128,s.live-check)*step(3.091,3.846,dist),s.live-check);
  }
  const gap=(side:Side)=>world(f.pose[armJoint(side)+2].at,f,b).distanceToSquared(ball);
  const side:Side=gap(-1)>gap(1)?-1:1;
  const j=armJoint(side),root=f.pose[j].at;
  const guide={side,hand:f.pose[j+2].at.clone().sub(root),elbow:f.pose[j+1].at.clone().sub(root),
    rotation:f.pose[j+2].rotation.clone()};
  return {guide,slot:p.index,hip:world(f.pose[0].at,f,b),shoes:shoes(b,f),speed,axis,centre,escape,check};
}

export function isProtectedDrive(p:PlayerState){
  return p.ultName==='Between the Legs Dunk'||p.ultName==='Under Both Legs'||p.ultName==='Dunk of Death';
}

export function plant(start:Stride,s:MatchState,p:PlayerState,b:Body){
  const {axis,hip,shoes:feet}=start;
  const lateral=v(axis.z,0,-axis.x),yaw=Math.atan2(axis.x,axis.z);
  const duration=s.playDuration??p.actionSpan;
  const size=b.height/2;
  // Manual drives retain momentum into a short braking interval. A drive
  // against pressure may already be at rest at the gather. Use only the
  // velocity still present at the change of action.
  const rolling=Math.max(0,p.vx*axis.x+p.vy*axis.z);
  // The tell precedes the named clip. Reserve a running plant for the
  // direct finish and self-toss, leaving the authored pivot and relay alone.
  const launch=duration>=.14&&duration<.81?runningFinish(p):undefined;
  const protectedDrive=isProtectedDrive(p);
  const remaining=Math.min(Math.max(0,duration-(s.playElapsed??0)),.38);
  // Estimate the shoe plant from Core's cubic blend into launch speed.
  const rim=(p.team?-1:1)*(s.courtLen/2-s.rimInset);
  const launchSpeed=.55*Math.hypot(rim-p.x,p.y)/(1+.55*remaining);
  const mark=v(p.x,0,p.y).addScaledVector(axis,remaining*(protectedDrive?
    (rolling+3*launchSpeed)/4:.5*rolling));
  if(launch&&launch!=='lob')mark.addScaledVector(axis,.30*step(.35,1.68,start.speed)*(1-step(0,3,rolling)));
  // When contact stops the ball carrier in the lane, step around the
  // nearest body. Teammates can be running into this lane too. Decide
  // the shoulder once, while the gather still has room to change sides.
  let cover=0;
  if(launch){
    const set=1-step(.4,2.7,rolling);
    for(const peer of s.players){
      if(peer.index===p.index||peer.down)continue;
      const gap=v(peer.x-p.x,0,peer.y-p.y);
      const depth=gap.dot(axis),width=gap.dot(lateral);
      if(depth<.12||depth>2.3)continue;
      const shift=v(peer.vx,0,peer.vy).multiplyScalar(Math.min(duration,.23));
      const into=gap.clone().add(shift).sub(mark).add(v(p.x,0,p.y));
      const block=set*(1-step(.32,.56,Math.abs(width)))*(1-step(.8,1.17,depth));
      const traffic=(1-set)*step(.84,1.6,Math.hypot(peer.vx,peer.vy))*
        (1-step(.17,.32,Math.abs(into.dot(lateral))))*(1-step(.24,.49,Math.abs(into.dot(axis)-.5)));
      const weight=Math.max(block,traffic);
      // A cutter crossing the line is already leaving the near shoulder
      // as the knee climbs. Keep the jump on the side they are vacating.
      const exit=traffic>block?width+(peer.vx*lateral.x+peer.vy*lateral.z)*(duration+.11):width;
      if(weight>Math.abs(cover))cover=(exit<0?1:-1)*weight;
    }
    mark.addScaledVector(lateral,.346*cover*size);
  }
  const distance=clamp(mark.clone().sub(hip).dot(axis),.04,2.35);
  const along=(i:number)=>feet[i].at.clone().sub(hip).dot(axis);
  const lead=along(0)-feet[0].lift>along(1)-feet[1].lift?0:1;
  const other=1-lead,driving=distance>1.02*size;
  const land=feet[lead].lift<.008?0:clamp(.052+feet[lead].lift*.22,.052,.112);
  const front=along(lead)+(land?clamp(.16*start.speed*land*2,.07,.22):0);
  const first=feet[lead].at.clone().addScaledVector(axis,front-along(lead));
  const follow=driving&&launch?Math.min(distance-.32*size,front+1.08*size):driving?Math.max(distance-.42*size,Math.min(distance-.18*size,front+.89*size)):
    (front>distance-.18*size?distance-.22*size:distance+.085*size);
  const toe=distance+(launch?-.04:.075)*size;
  const wide=(side:Side)=>side*(b.hip*b.unit+.054*size);
  const point=(side:Side,along:number)=>mark.clone().addScaledVector(axis,along-distance).addScaledVector(lateral,wide(side));
  const second=point(sides[other],follow);
  const last=point(sides[lead],driving?toe:distance-.19*size);
  // A short tell fits one full stride. The incoming lead shoe bears
  // the runner while the opposite foot takes a single long plant.
  const special=p.ultName==='Tornado'||p.ultName==='Shooting Star';
  const quick=(!!launch||special)&&duration<.39;
  const collect=!quick&&(driving||distance-front>(launch?.54:.40)*size);
  const post=collect?lead:other;
  if(launch&&!driving){
    second.copy(point(sides[other],distance-(collect?.38:.02)*size));
    if(collect)last.copy(point(sides[lead],toe));
  }
  if(quick){
    second.copy(point(sides[other],distance+(special?.146:-.105)*size));
    last.copy(point(sides[lead],distance-.212*size));
  }
  const bend=clamp(start.speed*duration/distance*0.88,1.4,6.2);
  function advance(u:number){
    if(launch){
      const pace=clamp((distance>.05?(launch==='power'?.49:launch==='run'?.84:.54)/distance:1),.34,1.45);
      const enter=quick?-.205:.64;
      return u+u*(1-u)*(enter-(enter+pace-1)*u);
    }
    if(special)return u+u*(1-u)*(.084+.24*u);
    const progress=(1-Math.exp(-bend*u))/(1-Math.exp(-bend));
    return mix(progress,u,driving ? .2 : .46);
  }
  let receive=quick?clamp(.595+front*.17,.56,.70):driving&&launch?clamp((front+.60*size)/distance*.78,.258,.42):driving?clamp((follow-.43*size)/distance*.6,.31,.46):.43;
  // A two-step running fake needs the hips to approach the second
  // plant before the crossing shoe comes down. Roll off the first
  // toe through that transfer rather than pulling the torso to it.
  const rollThrough=special&&!quick&&driving;
  if(rollThrough)receive=clamp((follow-.41*size)/distance*.86,.40,.51);
  const liftOff=rollThrough?clamp((front+.61*size)/distance*.90,.23,receive-.04):
    driving&&launch?receive-.014:driving?receive-.055:receive+.025;
  const stepIn=launch?clamp(receive+.41,.69,.78):clamp(receive+.31,.62,.84);
  const ticks=Math.ceil(duration*60-.0001);
  const fraction=(age:number)=>age>=duration-.0001?1:clamp((age*60+1)/(ticks+1));
  return {start,duration,quick,special,rollThrough,mark,post,launch,cover,protectedDrive,previous:v(p.x,0,p.y),axis,lateral,yaw,size,lead,other,land,first,second,last,collect,advance,receive,liftOff,stepIn,fraction};
}
export type Gather=ReturnType<typeof plant>;

export function gatherShoe(plan:Gather,i:number,t:number,b:Body,air:number,live:Shoe):Shoe{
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
    const wait=start.speed<1.5&&old.lift<.015?land/plan.duration:0;
    const u=clamp((t-wait)/Math.max(.04,receive-wait)),arc=Math.sin(Math.PI*u);
    at.lerp(second,smooth(u));
    turn+=wrap(endYaw-turn)*smooth(u);
    lift=lift*(1-smooth(u))+.15*size*arc;
    pitch=mix(old.pitch,0,smooth(u))+arc*(.62-.7*u);
  }
  // Rock over the forefoot as the hips rise. Keep the planted toe under
  // the knee rather than translating a flat sole across the floor.
  if(plan.rollThrough&&i===lead){
    const roll=.48*step(liftOff-.16,liftOff-.025,t)*(1-step(liftOff,liftOff+.147,t));
    pitch+=roll;
    at.addScaledVector(plan.axis,.12*size*roll);
  }
  const free=(plan.launch||plan.special&&plan.quick)&&i!==plan.post;
  const drive=free?step(plan.quick?plan.receive-.225:plan.stepIn-.01,1.07,t):0;
  if(plan.quick&&free){
    at.lerp(last,drive);
    turn+=wrap(endYaw-turn)*drive;
  }
  if(free){
    lift+=drive*(plan.launch==='run'?.23:.13)*size;
    at.addScaledVector(plan.axis,size*(plan.launch==='run'?.32:.11)*drive);
  }
  const push=plan.launch?.47*step(free?.72:.85,1.015,t):
    step(.86,1,t)*(i===lead ? .18 : .34)*clamp((plan.duration-.24)/.3);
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

// Resolve the running signatures while the live tell still has no clip id.
// The flight itself must observe the matching move and real possession.
export function runningFinish(p:PlayerState){
  switch(p.ultName){
    case 'Ankle Tax':return 'run';
    case 'Seismic Slam':
    case 'Redline':return 'power';
    case 'Return to Sender':
    case 'Skyline':return 'lob';
  }
}
