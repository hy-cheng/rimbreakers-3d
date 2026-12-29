import { Quaternion, type Vector3 } from 'three';
import { EWebAction as A, PlayPhase as P, WebActionFlags as F, type MatchState, type PlayerState } from '../../../src/sim/types';
import { inMotion } from '../../../src/render/2d/anticipation';
import { armJoint, armLength, clamp, digitIndex, fingerPath, foreLength, Joint, legJoint, smooth, v } from '../../../src/render/toon/mesh';
import { reach, type Pose } from '../../../src/render/toon/rig';
import { sides, type Body, type Side } from '../../../src/render/toon/roster';
import { fingerPads } from '../../../src/render/toon/grip';
import { createCounterCatch } from './actions/counterCatch';
import { gameBallRadius } from './size';

type Frame={ball:Vector3; pose:Pose; origin:Vector3; contact:boolean};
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
  const wrist=v(),tip=v(),pole=v(),strike=v(),reachAxis=v(),peelAxis=v(),ball=v(),lateral=v();
  const neutral=new Quaternion(),incline=new Quaternion(),away=v(),crown=v();
  // Keep the blocker's head off the approaching leather. On a close
  // carom the body keeps yielding while the simulation holds the jump.
  const dodge=new Quaternion(),atStrike=new Quaternion();
  function giveRoom(pose:Pose,radius:number){
    const hip=pose[Joint.Hip].at;
    const neck=axis.subVectors(pose[Joint.Head].at,hip);
    const path=toward.subVectors(visible,hip);
    const room=radius+9.4;
    turn.identity();
    if(neck.distanceToSquared(path)<room*room){
      const reach=neck.length(),distance=path.length();
      const angle=Math.acos(clamp((reach*reach+distance*distance-room*room)/
        Math.max(.001,2*reach*distance),-1,1));
      const change=clamp(angle-neck.angleTo(path),0,.21);
      if(old.crossVectors(path,neck).lengthSq()>.001)turn.setFromAxisAngle(old.normalize(),change);
    }
    if(turn.w===1){
      // The upper arm is wider than a hand, especially under a padded
      // sleeve. Yield from the hip before opening the elbow into the tip.
      for(const side of sides){
        const upper=axis.subVectors(pose[armJoint(side)].at,hip);
        const clear=radius+4.9;
        if(upper.distanceToSquared(path)>=clear*clear)continue;
        const c=(upper.lengthSq()+path.lengthSq()-clear*clear)/(2*upper.length()*path.length());
        const bend=clamp(Math.acos(clamp(c,-1,1))-upper.angleTo(path),0,.13);
        if(path.cross(upper).lengthSq()>.001)turn.setFromAxisAngle(path.normalize(),bend);
        break;
      }
    }
    dodge.rotateTowards(turn,.116);
    if(dodge.w!==1)turnTrunk(pose,dodge);
  }
  const prev=v(),raw=v(),velocity=v(),advance=v(),delta=v();
  let lastTime=-Infinity,wasFlying=false;
  let last=-1,entry=false,lead:Side=1,wind=false,serial=-1,partner=-1,air=0;
  let held:Pose|undefined,raised=0,highReach=0;
  return (s:MatchState,p:PlayerState,frame:Frame,world:Vector3,b:Body,other:Actor,init:boolean,after:number)=>{
    const a=p.actionId,prior=init||p.actionPartner!==partner?-1:last;
    last=a;
    if(init||a!==A.Block||p.actionPartner!==partner){
      serial=-1;wind=entry=false;highReach=0;dodge.identity();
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
    // The shooter starts to fall while the sim clock is still paused.
    // Continue the open swatting hand past the ball on that same clock.
    function peel(){
      const weight=smooth(after/.229)*(1-smooth((age-.122)/.172));
      if(weight<=0)return;
      old.copy(pose[armJoint(lead)].at);
      turn.setFromAxisAngle(peelAxis,.48*weight);
      turnArm(pose,lead,turn,old,old,true);
      clear(pose,lead,visible,radius+5.5*weight);
    }
    if(hit&&held&&after>0&&serial===p.actionSerial&&!age&&air===p.air){
      copyPose(pose,held);
      if(atStrike.w!==1)turnTrunk(pose,turn.copy(atStrike).invert());
      giveRoom(pose,radius);
      peel();
      return;
    }
    const rising=!s.blocked&&!s.freeze&&!s.paused&&p.air>0&&p.z>0&&
      (s.phase===P.Dunk||s.phase===P.Shot||s.phase===P.Carry);
    const dunk=s.phase===P.Dunk;
    const ahead=rising?cue?.swatIn:undefined;
    // Without a future sample a live challenge can cover a rising dunk
    // but stops short. Only an observed hit can finish the extension.
    const source=s.players[s.owner].actionId;
    const gather=s.phase===P.Carry&&source>=A.ShotGather&&source<=A.Putback;
    const flight=rising&&(s.phase===P.Shot||gather);
    const shotCover=flight?smooth((p.air-.006)/.136)*smooth((99-visible.distanceTo(pose[Joint.Chest].at))/35):0;
    const cover=rising&&!cue?(dunk?smooth(p.air/.097)*(1-smooth((p.air-.12)/.14)):shotCover):0;
    // Leave both feet on the floor through the plant.
    if(!p.air||!p.z)highReach=0;
    if(rising&&(flight||dunk)&&!cue){
      const handLine=Math.max(pose[armJoint(1)].at.y,pose[armJoint(-1)].at.y);
      const lift=smooth((p.air-.035)/.124)*(1-smooth((p.air-.314)/.154));
      const gap=Math.hypot(visible.x-pose[Joint.Chest].at.x,visible.z-pose[Joint.Chest].at.z);
      const context=dunk?smooth((p.air-.064)/.083):1;
      const height=visible.y-handLine;
      const short=height-30+Math.max(0,gap-25)*.36;
      const want=lift*context*smooth((82-gap)/34)*clamp(short/18)*.36/b.unit;
      highReach+=clamp(want-highReach,-.028/b.unit,.045/b.unit);
    }else if(!hit||age)highReach=Math.max(0,highReach-.028/b.unit);
    if(highReach){
      for(const joint of pose)joint.at.y+=highReach;
    }
    if(!hit&&!cover&&!(ahead!==undefined&&ahead>0&&ahead<.12)){
      if(ahead!==undefined&&ahead>=.12||rising&&s.phase===P.Carry)
        for(const side of sides)clear(pose,side,visible,radius+.85);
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
        if(!cover)ball.copy(raw).add(velocity);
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
    giveRoom(pose,radius);

    // An early strike leaves the other arm raised. Let it fold while
    // the blocker is still rising, then return to the actual landing.
    if(age>0&&held){
      const side=lead>0?-1:1;
      const k=armJoint(side),arm=pose[k].at;
      const sway=(1-smooth((age-.188)/.145))*(1-smooth((air-.12)/.10));
      const fold=smooth(age/.135);
      const release=smooth((p.air-.36)/.123);
      const continuity=(1-smooth(age/.131))*smooth(p.z/.42);
      if(sway>0&&release<1||continuity){
        axis.subVectors(pose[k+2].at,arm).normalize();
        pole.set(.72*side,-.35,.59).normalize().applyQuaternion(pose[Joint.Chest].rotation);
        toward.subVectors(held[k+2].at,held[k].at).normalize().lerp(pole,fold).normalize();
        const showing=1-fold*(1-smooth((axis.y+.55)/.50));
        if(showing){
          turn.setFromUnitVectors(axis,toward).slerp(neutral,1-Math.max(continuity,sway*(1-release)*showing));
          old.copy(arm);
          turnArm(pose,side,turn,old,old,true);
        }
      }
    }
    const clearOnExit=()=>{
      // The original jump can still be climbing when time resumes. Keep
      // the open palm clear of its own carom all the way past the apex.
      const margin=4.5*smooth(age/.074)*(1-smooth((age-.205)/.102));
      for(const side of sides)clear(pose,side,visible,radius+margin);
    };
    if(!amount){peel();clearOnExit();return;}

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
      // A high defender can reach *through* the ball carrier’s head
      // from behind. Lead with a higher wrist, then take the brush
      // across the pads, preserving the line of the hand on the ball.
      if(other?.frame&&(dunk||hit)){
        crown.addVectors(other.frame.pose[Joint.Head].at,other.frame.origin)
          .multiplyScalar(other.b.unit/b.unit).sub(origin);
        const space=delta.copy(ball).addScaledVector(reachAxis,-palm).distanceTo(crown)*b.unit;
        const high=smooth((ball.y-crown.y)*b.unit/.25);
        const ease=high*smooth((.32-space)/.135);
        reachAxis.y-=.285*ease;
        reachAxis.normalize();
      }
      strike.copy(axis).multiplyScalar(d).addScaledVector(reachAxis,-palm);
      if(hit&&strike.lengthSq()>maxArm*maxArm){
        // The credited reach includes extra space outside some smaller rigs.
        // Meet the pad without stretching either arm bone.
        strike.setLength(maxArm);
        ball.copy(root).add(strike).addScaledVector(reachAxis,palm);
        visible.copy(ball);
        world.copy(ball).add(origin).multiplyScalar(b.unit);
      }else strike.clampLength(0,maxArm);
    }
    const pull=clamp(strike.length()-12,0,7.5)*clamp(age/.055);
    wrist.copy(strike).addScaledVector(reachAxis,-pull).add(root).lerp(old,1-amount);
    // Rise past the outside of a dunker's shorts before reaching in for
    // the ball. Fold the elbow around the same side as the leading palm.
    let tuck=0;
    if(!hit&&dunk&&other?.frame){
      const rival=other.frame;
      old.addVectors(rival.pose[Joint.Hip].at,rival.origin).multiplyScalar(other.b.unit/b.unit).sub(origin);
      const height=(wrist.y-old.y)*b.unit;
      const gap=toward.subVectors(wrist,old).setY(0).length()*b.unit;
      tuck=smooth((height+.61)/.44)*(1-smooth((height-.086)/.22))*smooth((.50-gap)/.14);
      away.subVectors(root,old).setY(0).normalize();
      wrist.addScaledVector(away,tuck*clamp(.452-gap,0,.13)/b.unit);
      old.copy(pose[j+2].at);
    }
    if(!hit&&dunk&&other?.frame){
      const retreat=smooth((.36-wrist.distanceTo(crown)*b.unit)/.20);
      if(retreat){
        away.subVectors(root,crown).setY(0).normalize();
        wrist.addScaledVector(away,.102*retreat/b.unit);
        wrist.y+=.064*retreat/b.unit;
      }
    }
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
    if(tuck)pole.lerp(away,tuck*.58);
    lateral.set(1,0,.16*lead).applyQuaternion(pose[Joint.Chest].rotation);
    const at=reach(pose,j,root,wrist,pole,armLength,foreLength,lateral);
    turn.setFromUnitVectors(tip.normalize(),reachAxis).slerp(neutral,1-amount);
    turnArm(pose,lead,turn,old,at,false);
    if(age>0)clear(pose,lead,pose[Joint.Head].at,9);
    for(const side of sides)if(!hit||age||side!==lead)clear(pose,side,visible,radius);
    if(hit&&!age){
      serial=p.actionSerial;air=p.air;atStrike.copy(dodge);
      lateral.set(lead,-.55,.12).applyQuaternion(pose[Joint.Chest].rotation);
      peelAxis.crossVectors(strike,lateral).normalize();
      held??=pose.map(()=>({at:v(),rotation:new Quaternion()}));
      copyPose(held,pose);
    }else if(hit&&age>0){
      peel();
      clearOnExit();
    }
  };
}

// Draw an ordinary loose-ball tip. Scores, special catches and subsequent
// rebound jumps continue to use their own simulation contacts.
export function createSwat(){
  const follow=followThrough();
  const counter=createCounterCatch();
  const reads=Array.from({length:6},challenge);
  const previousBall=v(),velocity=v(),bias=v(),out=v(),step=v(),center=v();
  let previous=-Infinity,when=-Infinity,blocker=-1,owner=-1,jump=-1;
  function apply(s:MatchState,actors:readonly Actor[],world:Vector3){
    const dt=s.live-previous;
    if(!dt){world.copy(previousBall);return;}
    const init=dt<0||dt>.07;
    previous=s.live;
    if(init){blocker=-1;velocity.setScalar(0);}
    const p=s.players[s.actor];
    const live=p&&deflecting(s,p)&&!!actors[p.index]?.frame;
    const age=s.playElapsed??0;
    const first=live&&!age&&(blocker!==p.index||owner!==s.owner||jump!==p.actionSerial);
    if(s.phase!==P.Loose||!s.blocked||s.owner!==owner||s.stop)blocker=-1;
    if(first){
      when=s.live;blocker=p.index;owner=s.owner;jump=p.actionSerial;
      center.copy(world);
      // Continue the visible release tangent into the contact plane.
      if(!init){
        step.subVectors(world,previousBall);
        if(step.length()>.105){
          step.clampLength(0,.145).lerp(velocity,.57);
          // Reserve a little of the impact allowance for the final reach.
          step.add(previousBall).sub(world).clampLength(0,.275);
          world.add(step);
        }
      }
      // Launch records the loose target before the rebound chase updates.
      // Latch it once. The game clock pauses while live time runs.
      out.set(s.reboundX-s.ballX,0,s.reboundY-s.ballY).multiplyScalar(1/Math.max(s.playDuration??.5,.03)).clampLength(0,4);
    }
    const after=blocker>=0?s.live-when:0;
    if(after>0){
      // Play a short, slowed portion of the outgoing parabola in hit
      // stop. Match position and derivative when normal play resumes.
      const hold=Math.max(0,after-age),merge=.31;
      const ahead=(.28*hold+.022*(1-Math.exp(-18*hold)))*(1-clamp(age/merge))**2.4;
      world.addScaledVector(bias,1-smooth(age/merge)).addScaledVector(out,ahead);
      world.y+=ahead*(Math.sqrt(2*9.8*.7)-4.9*(2*age+ahead));
    }
    for(const q of s.players){
      const {b,frame}=actors[q.index];
      if(frame)reads[q.index](s,q,frame,world,b,actors[s.owner],init,q.index===blocker?after:0);
    }
    follow(s,actors,first,init,dt,world);
    if(first)bias.subVectors(world,center);
    counter.apply(s,actors,world,previousBall,velocity,init);
    if(!init)velocity.subVectors(world,previousBall).clampLength(0,.148);
    previousBall.copy(world);
  }
  const letGo=handClearance(),point=v();
  function release(s:MatchState,actors:readonly Actor[],world:Vector3){
    const p=s.players[s.owner],actor=actors[s.owner],f=actor?.frame;
    if(!p||!f||s.stop||s.ultimate||s.oop)return;
    const inHand=s.phase===P.Dunk&&p.actionId===A.Dunk_Tomahawk&&f.contact;
    if(!inHand&&!(blocker>=0&&s.live-when<.065&&!f.contact))return;
    point.copy(world).multiplyScalar(1/actor.b.unit).sub(f.origin);
    // During a gather the shooter still needs a firm pad against the
    // leather. At a credited tip the departing fingers can open.
    const radius=gameBallRadius/actor.b.unit;
    for(const side of sides)letGo(f.pose,side,point,inHand?radius-.45:radius);
  }
  return {apply,release,reset(){counter.reset();previous=-Infinity;blocker=-1;}};
}

// Transport each segment from its current attachment using only the
// rotation difference. Preserve current lengths, wrist curl and roots.
function carriedChain(j:number){
  const prior=[new Quaternion(),new Quaternion(),new Quaternion()];
  const turn=new Quaternion(),offset=v(),end=v();
  const from=v(),to=v(),swing=new Quaternion(),twist=new Quaternion();
  return {
    read(p:Pose){
      prior.forEach((q,i)=>q.copy(p[j+i].rotation));
    },
    // Latch the difference once. Recomputing shortest arcs every step
    // can reverse the elbow when the live solve passes a half turn.
    catchUp(p:Pose){
      const gap=prior[0].angleTo(p[j].rotation);
      prior.forEach((q,i)=>q.multiply(turn.copy(p[j+i].rotation).invert()));
      return gap>.5;
    },
    blend(p:Pose,w:number,side?:Side){
      const root=p[j].at,hinge=p[j+1].at,tip=p[j+2].at;
      end.copy(tip);
      offset.subVectors(tip,hinge);
      const delta=(i:number)=>{
        if(side){
          if(i===2)return turn.identity().slerp(prior[i],w);
          // Sweep the limb on the short arc. Apply axial twist separately
          // so an elbow cannot wind through a descending ball.
          from.set(0,-1,0).applyQuaternion(p[j+i].rotation);
          to.copy(from).applyQuaternion(prior[i]);
          swing.setFromUnitVectors(from,to);
          twist.copy(swing).invert().multiply(prior[i]);
          return turn.identity().slerp(swing,w).multiply(twist.slerp(new Quaternion(),1-w));
        }
        const current=p[j+i].rotation;
        return turn.copy(current).slerp(prior[i],w).multiply(current.clone().invert());
      };
      hinge.sub(root).applyQuaternion(delta(0)).add(root);
      p[j].rotation.premultiply(turn);
      offset.applyQuaternion(delta(1)).add(hinge);
      p[j+1].rotation.premultiply(turn);
      if(side)turnArm(p,side,delta(2),end,offset,false);
      else {tip.copy(offset);p[j+2].rotation.slerp(prior[2],w);}
    }
  };
}

function followThrough(){
  const legs=sides.map(k=>carriedChain(legJoint(k)));
  const guards=Array.from({length:6},()=>({
    serial:-1,start:-Infinity,arms:sides.map(k=>carriedChain(armJoint(k))),active:[false,false]
  }));
  let attack=-1,shooter=-1,recover=-Infinity;
  return (s:MatchState,actors:readonly Actor[],first:boolean,init:boolean,dt:number,world:Vector3)=>{
    if(init){attack=shooter=-1;recover=-Infinity;for(const g of guards)g.serial=-1;}
    const p=s.players[s.owner],shot=actors[s.owner]?.frame;
    const released=s.phase===P.Shot&&!s.blocked&&!!shot&&!shot.contact;
    const runningShot=p&&(p.actionId===A.Layup_L||p.actionId===A.Layup_R||p.actionId===A.Floater);
    if(released&&p&&shot){
      // The owner can be walking again before the shot scores.
      if(runningShot)attack=p.index;
      shooter=p.z>0&&runningShot?p.index:-1;
      if(shooter>=0)for(const leg of legs)leg.read(shot.pose);
      recover=-Infinity;
    }else{
      // Preserve the airborne tuck about the current hips on a rejected
      // release. Resolve it during hit stop, well before shoe contact.
      attack=-1;
      if(first)recover=s.live-dt;
      if(shooter===s.owner&&shot&&!shot.contact&&s.phase===P.Loose&&s.blocked&&
          p.z>0&&!p.down&&!p.stun){
        const w=(1-smooth((s.live-recover)/.135))*smooth(p.z/.32);
        if(w>0)for(const leg of legs)leg.blend(shot.pose,w);
      }else shooter=-1;
    }
    // The basket can retire multiple reach solves at once. Track each
    // airborne arm independently, including when the partner changes.
    for(const g of s.players){
      const h=guards[g.index],f=actors[g.index]?.frame;
      if(!f||f.contact||g.actionId!==A.Block||!g.z||g.stun||g.down||s.blocked){
        h.serial=-1;continue;
      }
      if(released&&attack===s.owner&&paired(s,g)){
        h.serial=g.actionSerial;h.start=-Infinity;
        for(const arm of h.arms)arm.read(f.pose);
      }else if(s.phase===P.Inbound&&h.serial>=0&&g.actionSerial===h.serial){
        if(h.start===-Infinity){
          h.start=s.live-dt;
          h.arms.forEach((arm,i)=>h.active[i]=arm.catchUp(f.pose));
        }
        const w=(1-smooth((s.live-h.start)/.20))*smooth(g.z/.5);
        if(w>0)h.arms.forEach((arm,i)=>{if(h.active[i]){
          const side=sides[i],j=armJoint(side),root=f.pose[j].at;
          arm.blend(f.pose,w,side);
          const ball=world.clone().multiplyScalar(1/actors[g.index].b.unit).sub(f.origin).sub(root);
          const dir=f.pose[j+1].at.clone().sub(root).normalize();
          const gap=actors[g.index].b.unit*ball.length();
          // When the carom passes directly above the shoulder, take
          // the low arc instead of raising the elbow through it.
          const near=smooth((gameBallRadius+.21-gap)/.14)*smooth(ball.y/5);
          const under=dir.clone().setY(Math.min(dir.y,-.34)).normalize();
          if(near>0){
            const q=new Quaternion().setFromUnitVectors(dir,under).slerp(new Quaternion(),1-near*smooth(w/.12));
            turnArm(f.pose,side,q,root.clone(),root.clone(),true);
          }
        }});
      }else h.serial=-1;
    }
  };
}
