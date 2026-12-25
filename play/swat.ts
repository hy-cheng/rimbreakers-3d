import { Quaternion, type Vector3 } from 'three';
import { EWebAction as A, PlayPhase as P, WebActionFlags as F, type MatchState, type PlayerState } from '../../../src/sim/types';
import { inMotion } from '../../../src/render/2d/anticipation';
import { armJoint, armLength, clamp, digitIndex, fingerPath, foreLength, Joint, smooth, v } from '../../../src/render/toon/mesh';
import { reach, type Pose } from '../../../src/render/toon/rig';
import { sides, type Body, type Side } from '../../../src/render/toon/roster';
import { fingerPads } from '../../../src/render/toon/grip';
import { gameBallRadius } from './size';

type Frame={pose:Pose; origin:Vector3; contact:boolean};
type Actor={b:Body; frame?:Frame};

const paired=(s:MatchState,p:PlayerState)=>p.actionPartner===s.owner&&
  !!s.players[s.owner]&&s.players[s.owner].team!==p.team&&
  !p.down&&!p.stun&&!s.stop&&!s.ultimate&&!s.oop&&!s.rimHit&&!s.dunkPoster&&
  !(p.actionFlags&(F.Poster|F.Ultimate|F.Signature));

// The contact flag is already set on many missed jumps. Only the credited
// blocker has a strike. A second jump can retain both the block flag and
// serial. Only the original flight began before the loose-ball clock.
export function deflecting(s:MatchState,p:PlayerState){
  return s.phase===P.Loose&&s.blocked&&s.actor===p.index&&p.actionId===A.Block&&
    p.air>(s.playElapsed??p.actionAge)&&p.z>0&&!!(p.actionFlags&F.ContactActive)&&paired(s,p);
}

const ends=sides.map(side=>fingerPads.map((pads,f)=>{
  const path=fingerPath(side,f);
  return path[pads.length].sub(path[pads.length-1]);
}));
// Rigid, 100-unit bind space. Leave a little flex at full extension.
const maxArm=armLength+foreLength-.2;

// Rotate the open hand as a unit. The distal pads keep their original
// spacing and curl. No grip, catch, clock or ball correction is introduced.
function turnArm(pose:Pose,side:Side,q:Quaternion,from:Vector3,to:Vector3,whole:boolean){
  const arm=armJoint(side),first=digitIndex(side,0);
  function rotate(k:number){
    const node=pose[k];
    node.at.sub(from).applyQuaternion(q).add(to);
    node.rotation.premultiply(q);
  }
  if(whole){rotate(arm);rotate(arm+1);}
  rotate(arm+2);rotate(arm+3);
  for(let k=first;k<first+19;k++)rotate(k);
}

function turnTrunk(pose:Pose,turn:Quaternion){
  const hip=pose[Joint.Hip].at;
  for(let k=Joint.Spine;k<=Joint.Head;k++){
    const node=pose[k];
    node.at.sub(hip).applyQuaternion(turn).add(hip);
    node.rotation.premultiply(turn);
  }
  for(const side of sides)turnArm(pose,side,turn,hip,hip,true);
}

function copyPose(dst:Pose,src:Pose){
  for(let k=0;k<src.length;k++){
    dst[k].at.copy(src[k].at);
    dst[k].rotation.copy(src[k].rotation);
  }
}

// A block at the end of a biased release is only allowed to touch the ball
// once. Rotate an open hand away from the *drawn* sphere while it passes.
function handClearance(){
  const toward=v(),tip=v(),point=v(),span=v(),radial=v(),axis=v(),root=v();
  const turn=new Quaternion();
  return (pose:Pose,side:Side,ball:Vector3,r:number)=>{
    const j=armJoint(side);
    if(pose[j+2].at.distanceToSquared(ball)>(r+10)**2)return;
    root.copy(pose[j].at);
    toward.subVectors(ball,root);
    let room=.41;
    for(let n=0;n<3;n++){
      let penetration=.001,pad=0;
      function check(a:Vector3,b:Vector3,skin:number){
        span.subVectors(b,a);
        point.subVectors(ball,a);
        const t=clamp(point.dot(span)/Math.max(1e-6,span.lengthSq()));
        point.copy(a).addScaledVector(span,t);
        const depth=r+skin+.45-point.distanceTo(ball);
        if(depth>penetration){penetration=depth;pad=r+skin+.48;radial.subVectors(point,root);}
      }
      check(pose[j+2].at,pose[j+3].at,1.06);
      for(let f=0;f<5;f++){
        const k=digitIndex(side,f),pads=fingerPads[f];
        for(let i=0;i<pads.length;i++){
          const node=pose[k+i];
          const end=i+1<pads.length?pose[k+i+1].at:
            tip.copy(ends[side>0?1:0][f]).applyQuaternion(node.rotation).add(node.at);
          check(node.at,end,Math.min(.53,pads[i]));
        }
      }
      if(!pad||room<.001)return;
      const angle=Math.acos(clamp((toward.lengthSq()+radial.lengthSq()-pad*pad)/
        Math.max(.001,2*toward.length()*radial.length()),-1,1));
      const move=clamp(angle-radial.angleTo(toward),0,room);
      axis.crossVectors(toward,radial);
      if(axis.lengthSq()<.0001)return;
      turn.setFromAxisAngle(axis.normalize(),move);
      turnArm(pose,side,turn,root,root,true);
      room-=move;
    }
  };
}

// A loose carom can bring a following arm or a rising thigh across the
// guard. Ease the chest back from an incoming hand and turn an empty
// arm out beyond the other limb. Keep the hips and the loaded leg still.
function reboundRoom(){
  const a=v(),span=v(),relative=v(),point=v(),tip=v(),up=v(),shoulder=v();
  const turn=new Quaternion();
  return ({pose,origin}:Frame,b:Body,other:Actor,ball:Vector3,airborne:boolean,jumping:boolean)=>{
    if(!other?.frame||other.frame.contact||jumping&&!airborne)return;
    const rival=other.frame,ratio=other.b.unit/b.unit;
    // Leave whole-body collisions to the landing solve. The arm can
    // swing clear only with an open hand's length past both shoulders.
    point.addVectors(rival.pose[Joint.Hip].at,rival.origin).multiplyScalar(ratio)
      .sub(origin).sub(pose[Joint.Hip].at).setY(0);
    const gap=point.length()-b.shoulder-other.b.shoulder*ratio;
    const room=smooth((gap-8.5)/3);
    if(!room)return;
    const chest=pose[Joint.Chest];
    if(jumping&&airborne&&ball.distanceToSquared(chest.at)>55**2){
      let brush=0;
      turn.copy(chest.rotation).invert();
      for(const side of sides){
        point.addVectors(rival.pose[digitIndex(side,2)+3].at,rival.origin)
          .multiplyScalar(ratio).sub(origin).sub(chest.at).applyQuaternion(turn);
        const x=smooth((12-Math.abs(point.x))/5),y=smooth((23-Math.abs(point.y-1))/15);
        brush=Math.max(brush,x*y*smooth((10-point.z)/6)*smooth((point.z+3)/4));
      }
      if(brush>0){
        up.set(1,0,0).applyQuaternion(chest.rotation);
        turn.setFromAxisAngle(up,-.26*brush*room);
        turnTrunk(pose,turn);
      }
    }
    up.set(0,1,0).applyQuaternion(pose[Joint.Chest].rotation);
    for(const side of sides){
      const j=armJoint(side),palm=pose[j+2].at;
      if(palm.distanceToSquared(ball)<24**2)continue;
      const end=pose[digitIndex(side,2)+3];
      tip.copy(ends[side>0?1:0][2]).applyQuaternion(end.rotation).add(end.at);
      let d=Infinity;
      const test=(q:Vector3)=>{
        relative.subVectors(q,a);
        const t=clamp(relative.dot(span)/Math.max(.001,span.lengthSq()));
        d=Math.min(d,relative.addScaledVector(span,-t).lengthSq());
      };
      const check=(k:number,m:number)=>{
        a.addVectors(rival.pose[k].at,rival.origin).multiplyScalar(ratio).sub(origin);
        span.subVectors(rival.pose[m].at,rival.pose[k].at).multiplyScalar(ratio);
        test(point.copy(palm).lerp(pose[j+1].at,.24));test(palm);test(pose[j+3].at);test(tip);
      };
      if(airborne)for(const k of [Joint.RThigh,Joint.LThigh])check(k,k+1);
      const leg=.38*smooth((10.8*ratio-Math.sqrt(d))/7.3);
      d=Infinity;
      for(const s of sides){
        const k=armJoint(s);
        check(k+1,k+2);
        check(k+2,digitIndex(s,2)+3);
      }
      // A planted guard yields to a passing hand in close quarters.
      // Two airborne reaches need more room to pass one another.
      const arm=jumping!==airborne?0:jumping
        ? .52*smooth((10.5-Math.sqrt(d))/7.5)
        : .29*smooth((5.3-Math.sqrt(d))/3.3);
      if(leg||arm){
        turn.setFromAxisAngle(up,side*room*Math.max(leg,arm));
        shoulder.copy(pose[j].at);
        turnArm(pose,side,turn,shoulder,shoulder,true);
      }
    }
  };
}

function challenge(){
  const clear=handClearance(),yieldArm=reboundRoom(),visible=v();
  const start=[v(),v()],lean=new Quaternion(),turn=new Quaternion(),axis=v(),toward=v(),old=v();
  const wrist=v(),tip=v(),pole=v(),strike=v(),reachAxis=v(),heldBall=v(),ball=v(),lateral=v();
  const neutral=new Quaternion(),incline=new Quaternion();
  const prev=v(),raw=v(),velocity=v(),advance=v(),delta=v();
  let lastTime=-Infinity,wasFlying=false;
  let last=-1,entry=false,lead:Side=1,wind=false,serial=-1,partner=-1,air=0;
  let held:Pose|undefined,raised=0;
  return (s:MatchState,p:PlayerState,frame:Frame,world:Vector3,b:Body,other:Actor,init:boolean)=>{
    const a=p.actionId,prior=init||p.actionPartner!==partner?-1:last;
    last=a;
    if(init||a!==A.Block||p.actionPartner!==partner){
      serial=-1;wind=entry=false;
    }
    if(frame.contact||(a!==A.Block&&a!==A.Contest)||!paired(s,p)){
      last=-1;serial=-1;wind=entry=false;return;
    }
    partner=p.actionPartner;
    const {pose,origin}=frame,cue=inMotion(s,p.index),radius=gameBallRadius/b.unit;
    ball.copy(world).multiplyScalar(1/b.unit).sub(origin);
    visible.copy(ball);
    // Carry the raised guard's actual arm directions through push-off. A
    // planted contest with no upcoming jump keeps its own lift and recovery.
    if(a===A.Contest){
      // A late jump at a departing carom is still a miss. Use a body
      // length of approach room and do not carry a distant guard into it.
      const near=smooth((100-ball.distanceTo(pose[Joint.Chest].at))/18);
      const attack=s.phase===P.Dunk||s.phase===P.Shot&&(s.playElapsed??0)<.15||
        s.phase===P.Carry&&s.players[s.owner].actionId===A.Fadeaway;
      if(!attack||!near||s.blocked||s.freeze){last=-1;return;}
      const show=cue?.next===A.Block&&cue.until!==undefined?near*smooth((.137-cue.until)/.12):0;
      raised=s.phase===P.Dunk?0:-p.actionSide;
      for(const side of sides){
        const j=armJoint(side),root=pose[j].at;
        const arm=start[side>0?1:0].subVectors(pose[j+2].at,root).normalize();
        if(!show||arm.y>.51||raised&&side!==raised)continue;
        toward.copy(arm).setY(0).normalize().multiplyScalar(.86).setY(.51).normalize();
        toward.lerp(arm,1-show).normalize();
        turn.setFromUnitVectors(arm,toward);
        old.copy(root);
        turnArm(pose,side,turn,old,old,true);
        arm.copy(toward);
      }
      return;
    }
    if(prior===A.Contest)entry=true;
    if(!p.air||p.air>=.133)entry=false;
    if(entry){
      for(const side of sides){
        if(raised&&side!==raised)continue;
        const j=armJoint(side);
        old.copy(pose[j].at);
        axis.subVectors(pose[j+2].at,old).normalize();
        toward.copy(start[side>0?1:0]).lerp(axis,smooth(p.air/.133)).normalize();
        turn.setFromUnitVectors(axis,toward);
        turnArm(pose,side,turn,old,old,true);
      }
    }

    const hit=deflecting(s,p);
    const age=hit?(s.playElapsed??p.actionAge):0;
    if(!hit&&s.phase===P.Loose&&s.blocked&&s.actor===p.index&&!s.freeze&&!s.paused&&
        p.air<=(s.playElapsed??p.actionAge)){
      yieldArm(frame,b,other,visible,s.players[s.owner].air>0,p.air>0);
    }
    // The last repeated sample has zero freeze. Keep the *drawn* strike
    // still while the driver continues solving its real support and grabs.
    if(hit&&held&&serial===p.actionSerial&&!age&&air===p.air&&heldBall.equals(world)){
      copyPose(pose,held);return;
    }
    const rising=!s.blocked&&!s.freeze&&!s.paused&&p.air>0&&p.z>0&&
      (s.phase===P.Dunk||s.phase===P.Shot||s.phase===P.Carry);
    const dunk=s.phase===P.Dunk;
    const ahead=rising?cue?.swatIn:undefined;
    // Without a future sample a live challenge can cover a rising dunk
    // but stops short. Only an observed hit can finish the extension.
    const cover=rising&&!cue&&dunk?smooth(p.air/.097)*(1-smooth((p.air-.12)/.14)):0;
    if(!hit&&!cover&&!(ahead!==undefined&&ahead>0&&ahead<.12)){
      if(ahead!==undefined&&ahead>=.12)for(const side of sides)clear(pose,side,visible,radius);
      wind=false;serial=-1;return;
    }
    if(age>0&&serial!==p.actionSerial)return;
    const lane=(ball.x*p.faceY-ball.z*p.faceX)*b.unit;
    if(!hit){
      // A release replaces the carry socket. Ignore a sideways reset on
      // that sample. A steep lift can already lead the wrist upward.
      // Project a fast arc in the jumping defender's frame.
      const dt=wind?s.live-lastTime:Infinity;
      raw.set(s.ballX-p.x,s.ballZ-p.z,s.ballY-p.y).multiplyScalar(1/b.unit);
      const flying=s.phase===P.Shot;
      velocity.subVectors(raw,prev);
      const risingPath=velocity.y>Math.hypot(velocity.x,velocity.z)*1.25;
      const scale=flying&&(wasFlying||risingPath)&&dt>0&&dt<.034?clamp((ahead??0)/dt-.5,0,4):0;
      velocity.multiplyScalar(scale*smooth((Math.abs(velocity.y)-5.5)/3.5)).clampLength(0,32);
      prev.copy(raw);lastTime=s.live;wasFlying=flying;
      raw.y+=p.z/b.unit;
      if(!dunk){
        ball.copy(raw).add(velocity);
        ball.y=Math.max(ball.y,pose[Joint.Chest].at.y+9+12*smooth((ahead??0)/.065));
      }else{
        const low=smooth((pose[Joint.Chest].at.y+19-ball.y)/15);
        ball.lerp(raw,low*smooth(1-(ahead??0)/.105));
        ball.y=Math.max(ball.y,pose[Joint.Chest].at.y+6);
      }
    }
    if(!wind){
      const left=pose[Joint.LFingers].at,right=pose[Joint.RFingers].at;
      const bias=left.distanceToSquared(ball)<right.distanceToSquared(ball);
      // Keep a raised hand in a close central lane. Lock that choice
      // across a direction change in the serialized action at impact.
      const high=Math.abs(left.y-right.y)>16&&Math.min(left.distanceTo(ball),right.distanceTo(ball))<41;
      const reserve=dunk?.012:high?.23:.075;
      lead=Math.abs(lane)>reserve?(lane>0?1:-1):bias?1:-1;
      incline.identity();advance.set(0,0,0);
      wind=true;
    }
    const j=armJoint(lead),root=pose[j].at,hip=pose[Joint.Hip].at;
    const amount=hit?1-smooth(age/.177):cover||smooth(1-(ahead??0)/(dunk?.106:.13));
    if(!amount&&(!hit||age>.333))return;
    // A long diagonal needs the reaching shoulder ahead of the hips.
    // Leave extra room for the elbow when the shot passes over the head.
    // Solve the smallest trunk rotation on the hip-to-shoulder circle.
    if(!age){
      axis.subVectors(root,hip);
      const clearance=toward.subVectors(ball,root).normalize().angleTo(old.subVectors(pose[Joint.Head].at,root));
      toward.subVectors(ball,hip);
      const extension=maxArm+radius+7.45-12*smooth((.70-clearance)/.50);
      const angle=Math.acos(clamp((axis.lengthSq()+toward.lengthSq()-extension**2)/
        Math.max(.001,2*axis.length()*toward.length()),-1,1));
      const move=clamp(axis.angleTo(toward)-angle,0,.39);
      lean.setFromAxisAngle(axis.cross(toward).normalize(),move);
      // A close follow-through can brush the vest during the stop. If
      // there is reach to spare, draw the chest back before the strike.
      const room=smooth((maxArm+radius+6-root.distanceTo(ball))/8);
      if(room&&other?.frame&&(s.phase===P.Shot||hit)){
        const chest=pose[Joint.Chest],rival=other.frame;
        let pressure=0;
        turn.copy(chest.rotation).invert();
        for(const side of sides){
          toward.addVectors(rival.pose[digitIndex(side,2)+3].at,rival.origin)
            .multiplyScalar(other.b.unit/b.unit).sub(origin).sub(chest.at).applyQuaternion(turn);
          const x=smooth((10-Math.abs(toward.x))/3),y=smooth((10-Math.abs(toward.y-2))/5);
          pressure=Math.max(pressure,x*y*smooth((9-toward.z)/3)*smooth((toward.z+1)/3));
        }
        axis.set(1,0,0).applyQuaternion(chest.rotation);
        lean.premultiply(turn.setFromAxisAngle(axis,-.126*room*pressure));
      }
    }
    turn.identity().slerp(lean,amount);
    incline.rotateTowards(turn,.144);
    turn.copy(incline);
    turnTrunk(pose,turn);

    // An early strike leaves the other arm raised. Let it fold while
    // the blocker is still rising, then return to the actual landing.
    if(age>0&&held){
      const side=lead>0?-1:1;
      const k=armJoint(side),arm=pose[k].at;
      const sway=(1-smooth((age-.188)/.145))*(1-smooth((air-.12)/.10));
      const fold=smooth(age/.135);
      const release=smooth((p.air-.36)/.123);
      if(sway>0&&release<1){
        axis.subVectors(pose[k+2].at,arm).normalize();
        pole.set(.72*side,-.35,.59).normalize().applyQuaternion(pose[Joint.Chest].rotation);
        toward.subVectors(held[k+2].at,held[k].at).normalize().lerp(pole,fold).normalize();
        const showing=1-fold*(1-smooth((axis.y+.55)/.50));
        if(showing){
          turn.setFromUnitVectors(axis,toward).slerp(neutral,1-sway*(1-release)*showing);
          old.copy(arm);
          turnArm(pose,side,turn,old,old,true);
        }
      }
    }
    if(!amount)return;

    // Fit the distal middle pad to the incoming sphere using the measured
    // open hand. Keep daylight until the actual impact. Peel from the saved
    // strike along the same arm instead of following the loose ball.
    const end=pose[digitIndex(lead,2)+3];
    old.copy(pose[j+2].at);
    tip.copy(ends[lead>0?1:0][2]).applyQuaternion(end.rotation).add(end.at).sub(old);
    if(!age){
      axis.subVectors(ball,root);
      const d=axis.length();
      axis.normalize();
      const margin=hit?0:6.2*(1-amount)+(cover?2.2:.8);
      const palm=radius+tip.length()+fingerPads[2][3]+margin;
      const head=pole.subVectors(pose[Joint.Head].at,root);
      const guard=smooth((.70-axis.angleTo(head))/.50);
      const angle=Math.max(smooth((32-d)/20)*1.1,guard*.61);
      lateral.set(lead*.85,-.57*(1-guard),-.31+guard*1.32).applyQuaternion(pose[Joint.Chest].rotation);
      lateral.addScaledVector(axis,-lateral.dot(axis)).normalize();
      reachAxis.copy(axis).multiplyScalar(Math.cos(angle)).addScaledVector(lateral,-Math.sin(angle));
      strike.copy(axis).multiplyScalar(d).addScaledVector(reachAxis,-palm).clampLength(0,maxArm);
    }
    const pull=clamp(strike.length()-12,0,7.5)*clamp(age/.055);
    wrist.copy(strike).addScaledVector(reachAxis,-pull).add(root).lerp(old,1-amount);
    wrist.sub(root);
    // Cap the approach in shoulder space, independent of jump velocity.
    if(!hit&&advance.lengthSq()){
      delta.subVectors(wrist,advance);
      wrist.copy(advance).add(delta.clampLength(0,9.1));
    }
    wrist.clampLength(9.5,maxArm);
    advance.copy(wrist);
    wrist.add(root);
    const high=smooth((.75-axis.subVectors(wrist,root).angleTo(toward.subVectors(pose[Joint.Head].at,root)))/.55);
    pole.set(lead*.85,-.57,-.31+high*1.76).applyQuaternion(pose[Joint.Chest].rotation);
    axis.subVectors(pose[j+1].at,root);
    toward.subVectors(old,root).normalize();
    axis.addScaledVector(toward,-axis.dot(toward)).normalize();
    pole.lerp(axis,1-amount);
    lateral.set(1,0,.16*lead).applyQuaternion(pose[Joint.Chest].rotation);
    const at=reach(pose,j,root,wrist,pole,armLength,foreLength,lateral);
    turn.setFromUnitVectors(tip.normalize(),reachAxis).slerp(neutral,1-amount);
    turnArm(pose,lead,turn,old,at,false);
    if(age>0)clear(pose,lead,pose[Joint.Head].at,9);
    for(const side of sides)if(!hit||age||side!==lead)clear(pose,side,visible,radius);
    if(hit&&!age){
      serial=p.actionSerial;air=p.air;
      heldBall.copy(world);
      held??=pose.map(()=>({at:v(),rotation:new Quaternion()}));
      copyPose(held,pose);
    }
  };
}

// The flight layer hands us the rendered ball, including release bias.
// Keep all writes local to the unpossessed challenger's drawing.
export function createSwat(){
  const reads=Array.from({length:6},challenge);
  let previous=-Infinity;
  function apply(s:MatchState,actors:readonly Actor[],world:Vector3){
    const dt=s.live-previous;
    if(!dt)return;
    previous=s.live;
    for(const p of s.players){
      const {b,frame}=actors[p.index];
      if(frame)reads[p.index](s,p,frame,world,b,actors[s.owner],dt<0||dt>.07);
    }
  }
  return {apply,reset(){previous=-Infinity;}};
}
