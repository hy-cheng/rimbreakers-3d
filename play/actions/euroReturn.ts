import type {Vector3} from 'three';
import {EWebAction as A, PlayPhase as P, WebActionFlags as F, type MatchState, type PlayerState} from '../../../sim/types';
import {fingerPads} from '../../toon/grip';
import {Joint,hipY,kneeY,ankleY,digitIndex,fingerPath,armLength,foreLength,smooth,v} from '../../toon/mesh';
import {grip,reach,yawPitch,type Pose} from '../../toon/rig';
import {soleHeight} from '../../toon/shoes';

type Frame={pose:Pose;origin:Vector3;ball:Vector3;contact:boolean;guided:boolean};

function sole(pose:Pose,j:number){
  const q=pose[j].rotation;
  return pose[j].at.y-soleHeight(Math.asin(2*(q.x*q.w-q.y*q.z)));
}

// Use the same fitted terminal links as the rig's grip solver. A wrist
// passing within a ball diameter does not by itself establish a catch.
const tips=([-1,1] as const).flatMap(side=>fingerPads.map((pads,index)=>{
  const path=fingerPath(side,index),end=pads.length;
  return {joint:digitIndex(side,index)+end-1,link:path[end].sub(path[end-1]),pad:pads[end-1]};
}));

// Once a rising return has actually met a pad, fold the arms into the
// outside hip. The free stroke and the acquisition pose belong to finish.
// Keep each fitted hand (including every finger link) rigid to the ball.
function carryPocket(pose:Pose,ball:Vector3,origin:Vector3,r:number,side:number,
                     load:number,draw:number,attached:boolean){
  const hip=pose[Joint.Hip].at;
  const shoulder=pose[Joint.LArm].at.clone().sub(pose[Joint.RArm].at).setY(0).normalize();
  const outside=shoulder.multiplyScalar(-side);
  const local=ball.clone().sub(origin);
  const roll=yawPitch().setFromAxisAngle(v(0,1).cross(outside),.12*load);
  // Keep the chest behind the pelvis turn as the eyes follow the sell.
  const sell=yawPitch(side*.18*load).multiply(roll);
  const shift=outside.clone().multiplyScalar(1.06*r*load);
  const over=Math.max(0,local.y-hip.y-.35*r);
  shift.y=-draw*1.15*r*Math.tanh(over/(1.15*r));

  if(attached){
    // Fold a seated ball back toward the belt as the incoming reach
    // extends. Allow the guide to meet it without locking the elbow.
    const inward=hip.clone().sub(local).setY(0);
    shift.addScaledVector(inward.normalize(),-shift.y);
  }

  transport(pose,ball,shift,sell,side*.24*load);
}

function shiftArm(pose:Pose,j:number,shift:Vector3,nextRoot:Vector3){
    const root=pose[j].at,elbow=pose[j+1].at,wrist=pose[j+2].at;
    const oldUpper=elbow.clone().sub(root),oldFore=wrist.clone().sub(elbow);
    const from=wrist.clone().sub(root).normalize();
    const target=wrist.clone().add(shift);
    root.copy(nextRoot);
    const axis=target.clone().sub(root),d=axis.length();
    axis.normalize();
    const along=(armLength**2-foreLength**2+d*d)/(2*d);
    const pole=oldUpper.clone().addScaledVector(from,-oldUpper.dot(from)).normalize()
      .applyQuaternion(yawPitch().setFromUnitVectors(from,axis));
    elbow.copy(root).addScaledVector(axis,along)
      .addScaledVector(pole,Math.sqrt(Math.max(0,armLength**2-along**2)));
    wrist.copy(target);
    pose[j].rotation.premultiply(yawPitch().setFromUnitVectors(oldUpper.normalize(),elbow.clone().sub(root).normalize()));
    pose[j+1].rotation.premultiply(yawPitch().setFromUnitVectors(oldFore.normalize(),wrist.clone().sub(elbow).normalize()));
    pose[j+3].at.add(shift);
}

// Follow only the already seated single hand through the initial rise.
// Translate the whole fitted grip from the closest pad. Leave the
// free hand, sphere and original contact test in charge of acquisition.
function followPad(pose:Pose,side:-1|1,ball:Vector3,r:number){
  const j=side<0?Joint.RArm:Joint.LArm;
  let gap=Infinity,distance=0;
  const normal=v();
  for(const {joint,link,pad} of tips.slice(side<0?0:5,side<0?5:10)){
    const bone=pose[joint];
    const delta=link.clone().applyQuaternion(bone.rotation).add(bone.at).sub(ball);
    const space=delta.length()-r-pad;
    if(space<gap){gap=space;distance=delta.length();normal.copy(delta).normalize();}
  }
  if(gap>r*.23||gap<-.36*r||Math.abs(gap)<.045*r)return pose;
  // When the rising ball has run under the thumb, roll the hand over
  // the top of the sphere instead of recoiling straight back at the ribs.
  const radial=distance-gap-.032*r;
  const lift=smooth((-gap/r-.12)/.22)*smooth(normal.y/.45);
  const shift=normal.clone().addScaledVector(v(0,1),.28*lift)
    .normalize().multiplyScalar(radial).addScaledVector(normal,-distance);
  const root=pose[j].at;
  const span=pose[j+2].at.clone().add(shift).distanceTo(root);
  if(span>armLength+foreLength-1||span<Math.abs(armLength-foreLength)+1)return pose;
  const out=pose.map(b=>({at:b.at.clone(),rotation:b.rotation.clone()}));
  shiftArm(out,j,shift,root);
  const start=digitIndex(side,0);
  for(let k=start;k<start+19;k++)out[k].at.add(shift);
  return out;
}

function transport(pose:Pose,ball:Vector3,shift:Vector3,sell:ReturnType<typeof yawPitch>,look:number){
  const hip=pose[Joint.Hip].at;
  // Use the existing elbow plane, transported to the new reach direction.
  // Never lengthen either link or move the feet to make a socket fit.
  const roots=[Joint.RArm,Joint.LArm];
  const moved=(point:Vector3)=>point.clone().sub(hip).applyQuaternion(sell).add(hip);
  let room=1;
  for(const j of roots){
    const span=pose[j+2].at.clone().add(shift).distanceTo(moved(pose[j].at));
    room=Math.min(room,smooth((armLength+foreLength-span-1)/3),
      smooth((span-Math.abs(armLength-foreLength)-1)/3));
  }
  if(!room)return 0;
  sell.slerp(yawPitch(),1-room);
  shift.multiplyScalar(room);
  for(const j of [Joint.Spine,Joint.Chest,Joint.Neck,Joint.Head]){
    const bone=pose[j];
    bone.at.copy(moved(bone.at));
    bone.rotation.premultiply(sell);
    if(j===Joint.Head)bone.rotation.premultiply(yawPitch(-look*room));
  }
  for(const j of roots){
    shiftArm(pose,j,shift,moved(pose[j].at));
  }
  for(let j=19;j<pose.length;j++)pose[j].at.add(shift);
  ball.add(shift);
  return room;
}

// Keep a live return off the last dribble when the push shoe is still
// grounded at entry and the other knee is in its high swing.
export function createEuroReturn(unit:number){
  const last=v(),down=v(),launch=v(),velocity=v(),display=v(),swing=yawPitch();
  const incoming=()=>({reach:v(),motion:v(),pole:v(),upper:yawPitch(),fore:yawPitch(),palm:yawPitch()});
  const rightArm=incoming(),leftArm=incoming();
  let descent=-1,bounced=false,rise=0;
  let secured=false,serial=-1,active=false,side=0,started=0,plant=-1,phase=0;
  let dribble=false,seatTime=-1,highSeat=0;
  let possession:MatchState['possessionId'];
  let oldContact=false,oldGuided=false;
  let seated=0,attached=false;
  let shown:Pose|undefined,source:Pose|undefined,original:Vector3|undefined;
  function restore(frame:Frame){
    if(source&&original){
      frame.pose=source;
      frame.ball=original;
      frame.contact=oldContact;
      frame.guided=oldGuided;
      source=original=undefined;
    }
  }
  function finish(s:MatchState,p:PlayerState,f:Frame,r:number,dt:number,init:boolean){
    const ok=!init&&dt>0&&dt<=.025&&s.phase===P.Carry&&s.owner===p.index&&
      !s.stop&&!s.freeze&&!s.paused&&!s.blocked&&!s.ultimate&&!s.oop&&!p.stun&&!p.down&&
      !(p.actionFlags&(F.ReleasePassed|F.Ultimate));
    if(!ok||possession!==s.possessionId){
      active=dribble=attached=false;seated=0;
      descent=-1;bounced=false;
    }
    possession=s.possessionId;
    if(!ok)return;
    if(!dribble&&!active&&p.actionId!==A.Dribble)return;
    if(p.actionId===A.Dribble){
      active=false;
      // Measure travel through the low part of the downstroke. The
      // dribble's horizontal easing right at the floor is not a launch.
      if(!dribble||f.ball.y>3*r){
        descent=-1;bounced=false;
      }else if(f.ball.y<last.y){
        if(descent<0){down.copy(f.ball);descent=s.live;}
        if(f.ball.y<=r*1.1&&s.live>descent){
          velocity.subVectors(f.ball,down).divideScalar(s.live-descent);
          bounced=true;
        }
      }
      rise=(f.ball.y-last.y)/dt;
      dribble=true;
      serial=p.actionSerial;
      last.copy(f.ball);
      const left=p.actionSide<0;
      const loose=bounced&&rise>0&&[Joint.RPalm,Joint.LPalm].every(j=>
        f.pose[j].at.clone().add(f.origin).distanceTo(last)>r+4);
      side=loose&&f.contact&&!f.guided&&sole(f.pose,left?Joint.LFoot:Joint.RFoot)<.1&&
        sole(f.pose,left?Joint.RFoot:Joint.LFoot)>r?p.actionSide:0;
      // A low seated dribble on the opposite support can go directly
      // into the pocket. Require the actual terminal pad and a free leg.
      attached=false;
      seated=0;
      if(!side&&f.contact&&!f.guided&&f.origin&&p.actionSide&&
         Math.abs(last.y-f.origin.y-f.pose[Joint.Hip].at.y)<r&&
         sole(f.pose,left?Joint.RFoot:Joint.LFoot)<.01&&
         sole(f.pose,left?Joint.LFoot:Joint.RFoot)>r){
        const local=last.clone().sub(f.origin);
        if(tips.some(({joint,link,pad},i)=>{
          if((i>=fingerPads.length)!==left)return false;
          const bone=f.pose[joint];
          return link.clone().applyQuaternion(bone.rotation).add(bone.at).distanceTo(local)<=r+pad+.05;
        }))seated=p.actionSide;
      }
      if(!bounced)return;
      // A shoulder-relative tangent carries the last live dribble through
      // the cut without inheriting the change in running speed.
      for(const j of [Joint.RArm,Joint.LArm]){
        const start=j===Joint.RArm?rightArm:leftArm,arm=f.pose[j];
        start.motion.copy(start.reach);
        start.reach.subVectors(f.pose[j+2].at,arm.at);
        start.motion.subVectors(start.reach,start.motion).divideScalar(dt);
        if(!side)continue;
        start.pole.subVectors(f.pose[j+1].at,arm.at);
        start.upper.copy(arm.rotation);
        start.fore.copy(f.pose[j+1].rotation);
        start.palm.copy(f.pose[j+2].rotation);
      }
      return;
    }
    const entering=dribble;
    dribble=false;
    if(entering&&seated)side=seated;
    if(p.actionId!==A.EuroStep||!p.actionSide||p.actionSide!==side||
       (!entering&&(p.actionSerial!==serial||p.actionPhase<phase||p.actionPhase-phase>.03))){
      active=false;
      return;
    }
    phase=p.actionPhase;
    if(entering&&p.actionSerial===serial+1&&phase<.02&&seated){
      attached=active=true;
      serial=p.actionSerial;
      started=seatTime=s.live;
      // Keep the first authored press intact. Begin the fold only
      // after the dribble has cleared the incoming reach.
      highSeat=1;
      shown??=f.pose.map(()=>({at:v(),rotation:yawPitch()}));
    }else if(entering&&p.actionSerial===serial+1&&phase<.02&&bounced){
      // A low return still out of either hand, travelling with the run.
      const speed=Math.hypot(p.vx,p.vy);
      const slip=Math.hypot(velocity.x*unit-p.vx,velocity.z*unit-p.vy);
      if(rise*unit>2&&last.y<3*r&&slip<speed*.35){
        active=true;
        serial=p.actionSerial;
        launch.copy(last);
        velocity.y=rise;
        started=s.live-dt;
        secured=false;plant=-1;seatTime=-1;highSeat=0;
      }
    }
    if(!active)return;
    const elapsed=s.live-started;
    display.copy(launch).addScaledVector(velocity,elapsed);
    display.y-=4.905*elapsed*elapsed/unit;
    // Start closing over the receiving shoe. On a shorter return the
    // arms must also receive a ball that reaches shoulder height first.
    const pose=f.pose;
    const receiving=sole(pose,side<0?Joint.RFoot:Joint.LFoot)<.01;
    if(plant<0&&(receiving||display.y>=pose[Joint.Neck].at.y||velocity.y*unit<=9.81*elapsed))plant=s.live;
    const after=plant<0?0:s.live-plant;
    // The fingertips arrive first. Allow the ball to keep rising as
    // both palms absorb its velocity into the authored waist sweep.
    const take=attached?1:smooth((after-.016)/.16);
    // A high return must not be steered before contact. Absorb the
    // remaining upward speed over an arm-length-scaled catch interval.
    const age=seatTime<0?0:s.live-seatTime;
    const absorb=Math.min(1,age/Math.sqrt(armLength*unit/9.81));
    const settle=1-smooth((phase-.17)/.15);
    let room=1;
    for(const other of s.players??[]){
      if(other.index!==p.index)
        room=Math.min(room,smooth((Math.hypot(other.x-p.x,other.y-p.y)-1.2)/.62));
    }
    const weight=highSeat*settle*(attached?1-(1-room)**3:room);
    function carry(out:Pose){
      if(weight>0&&age>0)carryPocket(out,display,f.origin,r,side,
        weight*(attached?smooth((age-.11)/.24):smooth(age/.19)),
        weight*(attached?1.15*smooth(age/.115):absorb*(2-absorb)),attached);
    }
    // Continue on a copy until the authored first load takes over.
    if(take===1){
      if(!weight||!f.contact||!shown||p.air||p.z){active=false;return;}
      for(let k=0;k<pose.length;k++){
        shown[k].at.copy(pose[k].at);
        shown[k].rotation.copy(pose[k].rotation);
      }
      display.copy(f.ball);
      carry(shown);
      oldContact=f.contact;oldGuided=f.guided;
      source=pose;original=f.ball;
      f.pose=shown;f.ball=display;
      return;
    }
    const tuck=Math.max(0,Math.min(1,(after-.016)/.16));
    const cushion=secured?tuck*tuck*(1-tuck)**3:0;
    const height=display.y;
    display.lerp(f.ball,take);
    display.y-=4*cushion*Math.max(0,height-f.ball.y);
    const outside=v(p.vy,0,-p.vx).normalize();
    display.addScaledVector(outside,-side*r*7*cushion);
    // Solve both arms on a separate display pose. The unmodified frame
    // goes back to the driver before its next history sample.
    const local=display.clone().sub(f.origin);
    // Follow the rising ball with open fingers. As the shoulder moves
    // into range, aim along the palm tangent and close on the near pads.
    const out=shown??=pose.map(()=>({at:v(),rotation:yawPitch()}));
    for(let k=0;k<pose.length;k++){
      out[k].at.copy(pose[k].at);
      out[k].rotation.copy(pose[k].rotation);
    }
    for(const j of [Joint.RArm,Joint.LArm]){
      const root=pose[j].at,wrist=pose[j+2],normal=v(0,0,1).applyQuaternion(wrist.rotation);
      const follow=smooth((elapsed-.04)/.095)*(1-take);
      const guide=(j===Joint.RArm)===(side<0);
      const forward=v(p.vx,0,p.vy).normalize();
      const lateral=v(forward.z,0,-forward.x).multiplyScalar(j===Joint.RArm?1:-1);
      normal.lerp(lateral,(guide ? .94 : .36)*follow).normalize();
      const open=(1-smooth((elapsed-.11)/.15))*4.9;
      const clear=(open+2.1)*(1-smooth(after/(guide ? .044 : .039)));
      const pole=pose[j+1].at.clone().sub(root);
      const axis=v(1).applyQuaternion(pose[j].rotation);
      const aim=v(0,-1,0).applyQuaternion(wrist.rotation);
      const goal=v(),base=aim.clone();
      for(let pass=0;pass<3;pass++){
        aim.addScaledVector(normal,-aim.dot(normal)).normalize();
        goal.copy(local).addScaledVector(normal,-r-1.15-clear).addScaledVector(aim,-3.74);
        goal.lerp(wrist.at,1-smooth((elapsed-.025)/.1));
        // Let the guide wait above the driving knee instead of reaching
        // down through it. The shooting hand leads the rising return.
        if(guide){
          const knee=pose[j===Joint.RArm?Joint.RShin:Joint.LShin].at;
          const lead=knee.y+11-goal.y;
          goal.y+=.5*(lead+Math.hypot(lead,4))*smooth(elapsed/.06)*smooth((lead+14)/10)*(1-take);
        }
        const edge=goal.clone().sub(root);
        const length=edge.length();
        const excess=length-(armLength+foreLength-3);
        if(excess>0)goal.addScaledVector(edge,-follow*excess*excess/(3+excess)/length);
        const tip=reach(out,j,root,goal,pole,armLength,foreLength,axis);
        if(pass<2){
          const fore=tip.clone().sub(out[j+1].at).normalize().addScaledVector(forward,.65);
          fore.addScaledVector(normal,-fore.dot(normal)).normalize();
          aim.copy(base).lerp(fore,follow).normalize();
        }else grip(out,j,tip,aim,normal,.22,.76,{center:local,radius:r});
      }
      const start=j===Joint.RArm?rightArm:leftArm;
      // Open over the driving knee. Let the taking hand roll from the
      // downstroke, then join the fitted socket before the catch.
      const high=display.y-f.origin.y-pose[Joint.Hip].at.y;
      // Let the guide elbow travel as the return rises past the hip.
      // Open over a longer arc without advancing the final pad closure.
      const receive=guide?smooth((high+1.05*r)/(r*4.05)):smooth((high+.8*r)/(r*3.65));
      const approach=guide?smooth((elapsed-.096)/.129):smooth((elapsed-.115)/.11);
      const join=Math.max(approach*receive,smooth(after/.025));
      if(join<1){
        const openArm=smooth(elapsed/.18);
        const spread=armLength+foreLength;
        const ready=forward.clone().multiplyScalar(guide ? .62 : .26).addScaledVector(lateral,guide ? .12 : -.87);
        ready.y=guide ? -.46 : -.435;
        const waiting=ready.multiplyScalar(spread);
        goal.copy(start.reach).lerp(waiting,openArm)
          .addScaledVector(start.motion,elapsed*Math.exp(-elapsed/.028)).add(root).lerp(out[j+2].at,join);
        const bend=forward.clone().multiplyScalar(guide ? .63 : 0).addScaledVector(lateral,guide ? .04 : -.77);
        bend.y=guide ? -.78 : -.64;
        pole.copy(start.pole).lerp(bend.multiplyScalar(armLength),openArm)
          .lerp(out[j+1].at.clone().sub(root),join);
        const tip=reach(out,j,root,goal,pole,armLength,foreLength,axis);
        const target=out[j+2].rotation;
        // Set the palm normal first and turn the fingers along the lane.
        const openPalm=yawPitch().setFromUnitVectors(v(0,0,1),lateral);
        aim.copy(forward).setY(-.28).normalize();
        swing.setFromUnitVectors(v(0,-1,0).applyQuaternion(openPalm),aim);
        openPalm.premultiply(swing);
        openPalm.multiply(yawPitch((guide ? .62 : -.34)*side));
        swing.slerpQuaternions(start.palm,openPalm,openArm).slerp(target,join);
        if(!guide){
          const down=v(0,-1,0).applyQuaternion(swing);
          const fore=tip.clone().sub(out[j+1].at).normalize();
          const relax=elapsed/.055;
          down.lerp(fore,(.19*relax*relax*Math.exp(2-2*relax)+.28*openArm)*(1-join)).normalize();
          swing.premultiply(yawPitch().setFromUnitVectors(v(0,-1,0).applyQuaternion(swing),down));
        }
        aim.set(0,-1,0).applyQuaternion(swing);
        normal.set(0,0,1).applyQuaternion(swing);
        grip(out,j,tip,aim,normal,.22,.76,{center:local,radius:r});
      }
      // Preserve the arm's incoming twist while the pole turns, and
      // keep each bone aligned with its solved shaft.
      for(const k of [j,j+1]){
        const rotation=out[k].rotation.copy(pose[k].rotation);
        const from=pose[k+1].at.clone().sub(pose[k].at).normalize();
        if(join<1){
          rotation.slerpQuaternions(k===j?start.upper:start.fore,pose[k].rotation,join);
          from.set(0,-1,0).applyQuaternion(rotation);
        }
        const to=out[k+1].at.clone().sub(out[k].at).normalize();
        rotation.premultiply(swing.setFromUnitVectors(from,to));
      }
    }
    const touching=tips.some(({joint,link,pad})=>{
      const bone=out[joint];
      return link.clone().applyQuaternion(bone.rotation).add(bone.at).distanceTo(local)<=r+pad+.05;
    });
    oldContact=f.contact;oldGuided=f.guided;
    source=pose;original=f.ball;
    if(touching&&seatTime<0){
      seatTime=s.live;
      highSeat=smooth((local.y-pose[Joint.Hip].at.y-r)/(2*r));
    }
    if(touching)carry(out);
    secured=touching;
    f.pose=out;f.ball=display;f.contact=touching;f.guided=!f.contact;
  }
  return {restore,finish};
}

// The first two-hand seat determines the incoming pocket. Measure on
// the horizontal rib axis, so banking the chest cannot fake a transfer.
export function createEuroWrap(){
  // The pressure solve already fitted the grip against the other bodies.
  // Fade out only the later pocket and trunk offsets as that fit takes over.
  let space=1;
  let serial=-1,seat=0,from=0,receive=0;
  function wrap<T extends Frame>(s:MatchState,p:PlayerState,f:T,r:number,
      reset:boolean,padGap:(pose:Pose,side:-1|1,c:Vector3,r:number)=>number):T{
    const t=p.actionPhase;
    if(reset||p.actionId!==A.EuroStep||s.owner!==p.index||s.phase!==P.Carry||
       s.stop||s.blocked||s.freeze||s.paused||s.oop||s.ultimate||p.down||p.stun||
       t>=.615||p.actionFlags&(F.ReleasePassed|F.Ultimate)){
      serial=-1;
      return f;
    }
    if(!f.contact)return f;
    const local=f.ball.clone().sub(f.origin),pose=f.pose;
    const right=padGap(pose,-1,local,r),left=padGap(pose,1,local,r);
    // A guided incoming ball remains visible but has no fitted contact.
    if(right&&left)return {...f,contact:false,guided:true};
    if(right||left)return f;
    const axis=pose[Joint.LArm].at.clone().sub(pose[Joint.RArm].at).setY(0).normalize();
    const center=pose[Joint.LArm].at.clone().lerp(pose[Joint.RArm].at,.5);
    const offset=local.clone().sub(center).dot(axis);
    if(serial!==p.actionSerial){
      serial=p.actionSerial;
      seat=s.live;
      from=Math.sign(offset);
      // Only cushion a high receive. A low pickup must finish rising.
      receive=smooth(((local.y-pose[Joint.Hip].at.y)/r-1)/.8);
    }
    // Keep the early pocket until the first support is loaded. The
    // second stride receives across the belt before the finish rises.
    // A pocket opposite the finishing hand needs the earlier sweep.
    const early=p.actionSide===from;
    // Maintain the receiving pocket until the push, then let the
    // high finish take over before the guide fingers withdraw.
    const push=early ? .50 : .53;
    const weight=space*smooth((s.live-seat)/.12)*(1-smooth((t-push)/(.615-push)));
    if(!weight||!from)return f;
    const transfer=smooth((t-(early ? .149 : .26))/(early ? .20 : .16));
    const pocket=from*r*((early ? 1.32 : 1.04)*(1-transfer)-transfer);
    // A long approach may still be clearing the swing knee. Keep a
    // wider incoming hold until that leg has passed under the ball.
    const close=early?1:smooth((t-.13)/.105);
    const error=(pocket-offset)*(from*offset>from*pocket?close:1);
    const hip=pose[Joint.Hip].at;
    const depth=local.clone().sub(hip).setY(0);
    const front=depth.dot(axis.clone().cross(v(0,1)));
    const turn=-.28*Math.tanh(error/(.5*Math.max(3*r,front)));
    const lateral=1.5*r*Math.tanh((error+turn*front)/(1.5*r));
    const shift=axis.multiplyScalar(lateral);
    // The far elbow needs room to close on the receiving side.
    // Fold at the ribs after the ball clears the driving thigh.
    if(early){
      const fold=smooth((t-.30)/.13);
      const room=smooth((depth.length()/r-2.5)/1.25);
      shift.addScaledVector(depth.normalize(),-r*room*(.84*fold));
    }else{
      // Keep the split moving in front of the body while the shoulders
      // rotate under the carry. Leave the incoming stroke untouched.
      const across=smooth((t-.20)/.065)*(1-smooth((t-.32)/.07));
      shift.addScaledVector(depth.normalize(),.15*r*across);
    }
    // Let the upward stroke decelerate before adding the low wrap.
    shift.y=-close*.42*r*Math.tanh(Math.max(0,local.y-hip.y-.94*r)/(.42*r));
    if(early)shift.y-=.095*r*4*transfer*(1-transfer);
    if(early)shift.y*=smooth((s.live-seat-.05)/.075);
    // On a high two-hand receive let the elbows absorb the rise into
    // the pocket. Leave the incoming stroke alone until both hands seat.
    const cushion=smooth((t-.042)/.078)*(1-smooth((t-.129)/.096));
    const high=smooth(((local.y-hip.y)/r-.72)/.68);
    shift.y-=.32*r*receive*high*cushion;
    if(!turn&&!shift.lengthSq())return f;
    const out=pose.map(b=>({at:b.at.clone(),rotation:b.rotation.clone()}));
    const ball=f.ball.clone();
    // Keep the original gaze while the shoulders turn underneath.
    transport(out,ball,shift.multiplyScalar(weight),yawPitch(turn*weight),turn*weight);
    // Look over the carry by straightening the neck as the shoulders
    // fold. Preserve neck length and world gaze independently of arm reach.
    const lift=smooth((t-.155)/.12)*(1-smooth((t-.30)/.115));
    if(lift){
      const neck=out[Joint.Neck],head=out[Joint.Head];
      const shaft=head.at.clone().sub(neck.at);
      const front=shaft.clone().setY(0);
      const lean=Math.atan2(front.length(),shaft.y);
      // The same ball occupies more of the available space beneath
      // the chin on a short frame. Leave a long neck at its natural lean.
      const clearance=smooth((r/shaft.length()-.65)/.07);
      const angle=Math.min(.185,.55*lean)*lift*weight*clearance;
      if(angle>0){
        const rise=yawPitch().setFromAxisAngle(v(0,1).cross(front.normalize()),-angle);
        neck.rotation.premultiply(rise);
        head.at.copy(neck.at).add(shaft.applyQuaternion(rise));
      }
    }
    return {...f,pose:out,ball};
  };
  let order=-1,load=0;
  const forward=v();
  let heldSide:-1|0|1=0,heldSerial=-1;
  function guard<T extends Frame>(s:MatchState,p:PlayerState,f:T,r:number,
      reset:boolean,padGap:(pose:Pose,side:-1|1,c:Vector3,r:number)=>number):T{
    if(reset||s.owner!==p.index||s.phase!==P.Carry||s.stop||s.blocked||s.freeze||
       s.paused||s.oop||s.ultimate||p.down||p.stun||!f.contact||f.guided||
       p.actionFlags&(F.ReleasePassed|F.Ultimate)){
      heldSide=0;
    }else if(p.actionId===A.EuroStep&&p.actionPhase<.075){
      const at=f.ball.clone().sub(f.origin);
      if(heldSerial!==p.actionSerial){
        heldSerial=p.actionSerial;
        const right=!padGap(f.pose,-1,at,r),left=!padGap(f.pose,1,at,r);
        heldSide=p.actionPhase<.015&&right!==left?(right?-1:1):0;
      }
      if(heldSide){
        if(!padGap(f.pose,heldSide===1?-1:1,at,r))heldSide=0;
        else{
          const pose=followPad(f.pose,heldSide,at,r);
          if(!padGap(pose,heldSide,at,r))f={...f,pose};
          else heldSide=0;
        }
      }
    }else heldSide=0;
    const frame=wrap(s,p,f,r,reset,padGap);
    const t=p.actionPhase;
    if(reset||p.actionId!==A.EuroStep||s.owner!==p.index||s.phase!==P.Carry||
       s.stop||s.blocked||s.freeze||s.paused||s.oop||s.ultimate||p.down||p.stun||
       t>=.74||p.actionFlags&(F.ReleasePassed|F.Ultimate)){
      order=-1;
      return frame;
    }
    if(order!==p.actionSerial){
      order=p.actionSerial;
      load=0;
    }
    if(!frame.contact||frame.guided||t<.46)return frame;
    const pose=frame.pose,head=pose[Joint.Head],hip=pose[Joint.Hip];
    // A short high gather can close the space under the chin as the
    // torso folds. Measure that compression while both hands are seated.
    const ball=frame.ball.clone().sub(frame.origin);
    const right=padGap(pose,-1,ball,r),left=padGap(pose,1,ball,r);
    if(right&&left)return frame;
    if(t<.54&&!right&&!left){
      const lean=head.at.clone().sub(hip.at).setY(0).length()/r;
      const height=(head.at.y-ball.y)/r;
      const need=smooth((lean-1.10)/.32)*smooth((4.02-height)/.30);
      if(need>load){
        load=need;
        forward.set(0,0,1).applyQuaternion(head.rotation).setY(0).normalize();
      }
    }
    const weight=space*load*smooth((t-.46)/.13)*(1-smooth((t-.63)/.11));
    if(!weight)return frame;
    // Open the ribs on the push. Keep the eyes up with a modest chin
    // tuck and lengthen the guard without breaking either fitted grip.
    const across=v(0,1).cross(forward);
    const rise=yawPitch().setFromAxisAngle(across,-.095*weight);
    const out=pose.map(b=>({at:b.at.clone(),rotation:b.rotation.clone()}));
    const sphere=frame.ball.clone();
    const room=transport(out,sphere,forward.clone().multiplyScalar(.46*r*weight),rise,0);
    out[Joint.Head].rotation.copy(head.rotation)
      .premultiply(yawPitch().setFromAxisAngle(across,.10*weight*room));
    return {...frame,pose:out,ball:sphere};
  }

  let approach=0;
  return function stride<T extends Frame>(s:MatchState,p:PlayerState,f:T,r:number,
      reset:boolean,padGap:(pose:Pose,side:-1|1,c:Vector3,r:number)=>number,pressure=0):T{
    space=1-pressure;
    const frame=guard(s,p,f,r,reset,padGap);
    const t=p.actionPhase;
    const attack=p.team?-1:1;
    // An approach already travelling into the decoy needs less help
    // than one carrying momentum across it. Sample before the plant.
    if(reset||p.actionId!==A.EuroStep)approach=0;
    else if(t<=.128)approach=.32+.68*smooth(-attack*p.actionSide*p.vy/2.25);
    if(reset||p.actionId!==A.EuroStep||!p.actionSide||s.owner!==p.index||s.phase!==P.Carry||
       !frame.contact||frame.guided||s.stop||s.blocked||s.freeze||s.paused||s.oop||
       s.ultimate||p.down||p.stun||t<=.128||t>=.735||p.actionFlags&(F.ReleasePassed|F.Ultimate))return frame;
    return supportRise(loadStride(frame,t,p.actionSide,attack,approach,space),t,p.actionSide,attack,space);
  };
}

// On a Euro the attack-side foot brakes first. Load that hip before
// the upper body finishes the sell, then yield over the opposite shoe.
function loadStride<T extends Frame>(frame:T,t:number,side:number,attack:number,approach:number,space:number):T{
  const pose=frame.pose;
  const pulse=(a:number,b:number,c:number)=>smooth((t-a)/(b-a))*(1-smooth((t-b)/(c-b)));
  const outside=side*attack;
  const brake=pulse(.141,.264,.456);
  const receive=pulse(.376,.485,.66);
  const travel=approach*(6.65*brake-2.35*pulse(.128,.19,.27))-3.1*receive;
  const shift=v(0,-.72*brake-.75*pulse(.385,.455,.55),outside*travel).multiplyScalar(space);
  const bank=space*approach*(.109*pulse(.244,.301,.46)-.095*pulse(.14,.225,.292));
  const swing=side>0?Joint.RThigh:Joint.LThigh;
  const drive=pulse(.425,.60,.735);
  const legs=[Joint.RThigh,Joint.LThigh];
  const out=pose.map(b=>({at:b.at.clone(),rotation:b.rotation.clone()}));
  // The free heel folds toward the seat as the knee rises. Never move
  // a loaded shoe or pull a foot free before its native toe-off.
  if(drive&&sole(pose,swing+2)>.5){
    out[swing+2].at.addScaledVector(v(attack*2.2,4.6,0),drive*smooth((sole(pose,swing+2)-.5)/3));
  }
  const upper=hipY-kneeY,lower=kneeY-ankleY;
  // Limit the excursion by the remaining length of both legs.
  let room=1;
  for(const j of legs){
    const axis=pose[j].at.clone().sub(out[j+2].at);
    const d=axis.clone().add(shift).length();
    if(d>upper+lower-.015){
      const a=shift.lengthSq(),b=axis.dot(shift);
      const c=axis.lengthSq()-(upper+lower-.015)**2;
      if(a>1e-9)room=Math.min(room,Math.max(0,(Math.sqrt(Math.max(0,b*b-a*c))-b)/a));
    }
  }
  shift.multiplyScalar(room);
  const hip=pose[Joint.Hip].at;
  // Bank through the lumbar link, with the upper chest counterbalancing
  // on top. Both arms and the held ball share the chest transform.
  const low=yawPitch().setFromAxisAngle(v(1,0,0),outside*bank*1.55);
  const ribs=yawPitch().setFromAxisAngle(v(1,0,0),outside*bank*.19);
  const pivot=pose[Joint.Spine].at;
  const next=pivot.clone().sub(hip).applyQuaternion(low).add(hip).add(shift);
  const move=(at:Vector3)=>at.sub(pivot).applyQuaternion(ribs).add(next);
  out[Joint.Hip].at.add(shift);
  for(let k=1;k<out.length;k++){
    if(legs.some(j=>k>=j&&k<=j+2))continue;
    move(out[k].at);
    out[k].rotation.premultiply(k===Joint.Spine?low:ribs);
  }
  for(const j of legs){
    const root=out[j].at.add(shift),end=out[j+2].at;
    const from=pose[j+2].at.clone().sub(pose[j].at).normalize();
    const to=end.clone().sub(root).normalize();
    const pole=pose[j+1].at.clone().sub(pose[j].at)
      .applyQuaternion(yawPitch().setFromUnitVectors(from,to));
    const solved=reach(out,j,root,end,pole,upper,lower,v(attack,0,0));
    if(solved.distanceToSquared(end)>1e-8)return frame;
    for(const k of [j,j+1]){
      const oldAxis=pose[k+1].at.clone().sub(pose[k].at).normalize();
      const newAxis=out[k+1].at.clone().sub(out[k].at).normalize();
      out[k].rotation.copy(pose[k].rotation).premultiply(yawPitch().setFromUnitVectors(oldAxis,newAxis));
    }
  }
  const ball=move(frame.ball.clone().sub(frame.origin)).add(frame.origin);
  return {...frame,pose:out,ball};
}

// Yield into the first plant, then rise over it before receiving weight.
// A tall transfer needs little assistance. Keep the chest, shield and
// ball together and reserve enough reach for both native shoe anchors.
export function supportRise<T extends Frame>(frame:T,t:number,side:number,attack:number,space=1):T{
  if(t<=.17||t>=.56)return frame;
  const pose=frame.pose,legs=[Joint.RThigh,Joint.LThigh];
  const upper=hipY-kneeY,lower=kneeY-ankleY,length=upper+lower;
  const arc=smooth((t-.17)/.19)*smooth((.465-t)/.105);
  const catchRise=smooth((t-.37)/.09)*smooth((.56-t)/.10);
  const depth=Math.max(0,.87*length-pose[Joint.Hip].at.y);
  const rise=space*depth*(.73*arc+.24*catchRise);
  if(!rise)return frame;
  const out=pose.map(b=>({at:b.at.clone(),rotation:b.rotation.clone()}));
  const free=(side>0?Joint.RThigh:Joint.LThigh)+2;
  // Fold only once the trailing outsole is actually off the court.
  const fold=smooth((sole(pose,free)-.5)/3)*smooth((t-.34)/.09)*smooth((.56-t)/.13);
  out[free].at.y+=1.6*fold;
  let height=rise;
  for(const j of legs){
    const delta=pose[j].at.clone().sub(out[j+2].at);
    const room=Math.sqrt(Math.max(0,(length-.02)**2-delta.x**2-delta.z**2))-delta.y;
    height=Math.min(height,Math.max(0,room));
  }
  const shift=v(0,height,0);
  for(let k=0;k<out.length;k++){
    if(!legs.some(j=>k>=j&&k<=j+2))out[k].at.add(shift);
  }
  for(const j of legs){
    const root=out[j].at.add(shift),end=out[j+2].at;
    const from=pose[j+2].at.clone().sub(pose[j].at).normalize();
    const to=end.clone().sub(root).normalize();
    const pole=pose[j+1].at.clone().sub(pose[j].at)
      .applyQuaternion(yawPitch().setFromUnitVectors(from,to));
    const solved=reach(out,j,root,end,pole,upper,lower,v(attack,0,0));
    if(solved.distanceToSquared(end)>1e-8)return frame;
    for(const k of [j,j+1]){
      const oldAxis=pose[k+1].at.clone().sub(pose[k].at).normalize();
      const newAxis=out[k+1].at.clone().sub(out[k].at).normalize();
      out[k].rotation.copy(pose[k].rotation).premultiply(yawPitch().setFromUnitVectors(oldAxis,newAxis));
    }
  }
  return {...frame,pose:out,ball:frame.ball.clone().add(shift)};
}
