import type { Vector3 } from 'three';
import { EWebAction as A, PlayPhase as P, WebActionFlags as F, type MatchState, type PlayerState } from '../../../src/sim/types';
import type { Approach } from '../../../src/render/2d/anticipation';
import { Joint, armJoint, armLength, clamp, foreLength, mix, smooth, v } from '../../../src/render/toon/mesh';
import { chain, grip, reach, type Pose } from '../../../src/render/toon/rig';
import { sides, type Body } from '../../../src/render/toon/roster';
import { clearWrist, elbowControl } from './elbow';

const span=armLength+foreLength-.12;

// Keep the wrist path outside the actual sphere while the hands open.
// The ball is still free here. Do not close any digit around it.
function offerRoom(goal:Vector3,ball:Vector3,fingers:Vector3,r:number){
  const near=goal.clone().sub(ball);
  near.addScaledVector(fingers,clamp(-near.dot(fingers),0,7.9));
  const d=near.length();
  if(d<r+3.08&&d>.001)goal.addScaledVector(near,(r+3.08-d)/d);
}

// A shoulder or elbow limit can stop the wrist short of the intended
// socket. A fingertip meets a long rebound before the palm can wrap it.
function wrapReach(ball:Vector3,wrist:Vector3,fingers:Vector3,normal:Vector3,r:number,peel:number){
  const axis=ball.clone().sub(wrist),distance=axis.length();
  const wrap=(1-smooth((distance-r-7.7)/4.9))*(1-smooth(peel/.53));
  if(distance<.001||!wrap)return;
  axis.divideScalar(distance);
  const tangent=fingers.clone().addScaledVector(axis,-axis.dot(fingers));
  if(tangent.lengthSq()<.001)return;
  tangent.normalize();
  const cuff=Math.hypot(r+1.15,3.74);
  const angle=clamp(Math.atan2(r+1.15,3.74)-.121*(distance-cuff)-.13*Math.max(0,distance-r-7.1),.14,1.54);
  const sin=Math.sin(angle),cos=Math.cos(angle);
  fingers.lerp(axis.clone().multiplyScalar(cos).addScaledVector(tangent,sin),wrap).normalize();
  normal.lerp(axis.multiplyScalar(sin).addScaledVector(tangent,-cos),wrap).normalize();
}

// Rotate a link to the tangent of the head, keeping its true length.
// A far forearm may cross above the brow once the whole segment clears.
function aroundHead(root:Vector3,end:Vector3,head:Vector3){
  const radius=8.47,axis=head.clone().sub(root),d=axis.length();
  const limb=end.clone().sub(root),length=limb.length();
  if(d<=radius||d>=length+radius||length<.001)return false;
  axis.divideScalar(d);
  const along=limb.dot(axis);
  const toTangent=Math.sqrt(d*d-radius*radius);
  const limit=length<toTangent?(d*d+length*length-radius*radius)/(2*d):length*toTangent/d;
  if(along<=limit)return false;
  limb.addScaledVector(axis,-along);
  if(limb.lengthSq()<.0001)return false;
  end.copy(root).addScaledVector(axis,limit).add(limb.setLength(Math.sqrt(length*length-limit*limit)));
  return true;
}

// Meet the descending carom in court space, after the player's turn. The
// possession clock can precede the wrist's reach by several samples.
export function createBoardTouch(b:Body){
  const arrival=v(),offer=v(),hinges=[elbowControl(),elbowControl()];
  let last=-Infinity,initialPressure=0,elevation=0,absorb=0;
  let caught=-Infinity,serial=-1,high=false,opening=0;
  return function boardTouch(s:MatchState,p:PlayerState,pose:Pose,local:Vector3,hand:number,
    contact:boolean,init:boolean,r:number,cue?:Approach){
    const grab=p.actionId===A.ReboundGrab,put=p.actionId===A.Putback;
    const held=contact&&s.phase===P.Carry&&s.owner===p.index&&!s.stop&&
      !(p.actionFlags&F.ReleasePassed)&&(put||grab&&!!(p.actionFlags&F.ContactActive));
    if(init||!held||p.actionSerial!==serial)caught=-Infinity;
    const pending=cue?.next===A.Putback||cue?.next===A.ReboundGrab;
    const open=!contact&&!s.stop&&(s.phase===P.Loose||s.phase===P.Shot)&&
      (grab||pending&&s.phase===P.Loose&&p.actionId<=A.Closeout);
    if(init||!open)opening=0;
    if(!held&&!open)return;
    const t=p.actionPhase;
    if(held&&put&&t>=.265)return;
    const chest=pose[Joint.Chest],q=chest.rotation,inv=q.clone().invert();
    const raw=v(s.ballX-p.x,s.ballZ,s.ballY-p.y).divideScalar(b.unit);
    const incoming=raw.clone().sub(chest.at).applyQuaternion(inv);
    const original=local.clone();
    const first=init||s.live<=last||s.live-last>.05,dt=first?1/60:s.live-last;
    let weight=1,exit=0,handoff=0,cushion=0,across=0;
    if(open){
      const approach=pending?smooth((.175-(cue?.until??.175))/.141):0;
      const close=smooth((81-incoming.length())/32);
      const lead=approach*smooth((115-incoming.length())/36);
      weight=Math.max(lead,grab?Math.max(close,opening-.085):0);
      if(!grab&&cue?.next===A.ReboundGrab)weight*=smooth((115-incoming.y)/34);
      opening=weight;
      if(!weight)return;
    }else{
      if(caught===-Infinity){
        // A seek into a loaded shot already has its own pocket.
        if(put?t>.0001||p.lock>0&&!p.air:t>.317)return;
        caught=s.live;serial=p.actionSerial;
        high=p.air>0||p.z>.02;
        initialPressure=absorb=0;elevation=p.z;
        arrival.copy(incoming);
        const back=high?smooth((11-arrival.z)/26):0;
        offer.set(clamp(arrival.x*.53,-9,9)*(1-.68*back),high?mix(24,34,back):-5,high?mix(21,10,back):19);
      }
      const age=s.live-caught;
      const settle=clamp(arrival.distanceTo(offer)/362,high?.074:.095,.174);
      const progress=clamp(age/settle);
      const catchUp=mix(progress,smooth(progress),.57);
      let fold=smooth((age-(high?Math.max(.062,.62*settle):.042))/(high?.276:.148));
      const target=arrival.clone().lerp(offer,catchUp);
      if(high&&arrival.z<0){
        const arc=smooth(-arrival.z/21);
        target.x=mix(target.x,mix(arrival.x,offer.x,smooth(progress*1.23)),arc);
      }
      const pocket=v(hand*4.1*smooth((age-.07)/.105),-.72,15.2+.42*r);
      if(grab){
        // Carry a low pickup around the body during the turn. The proxy
        // can run through the player's back before the outlet is ready.
        const outlet=local.clone().sub(chest.at).applyQuaternion(inv);
        const carry=outlet.clone();
        carry.x=hand*Math.max(13,carry.x*hand);
        carry.z=Math.max(carry.z,14-19*smooth((Math.abs(carry.x)-13)/12));
        const offset=v(hand*b.shoulder,5.3,0);
        carry.sub(offset).clampLength(0,span+5.4).add(offset);
        pocket.lerp(carry,smooth((age-.179)/.267));
        exit=smooth((age-.286)/.168);
        // Return to the driver's actual carrying wrist before the next
        // step, once it has come around the hip and back into reach.
        handoff=smooth((t-.737)/.188);
        if(handoff===1)return;
        pocket.lerp(outlet,handoff);
      }else{
        exit=smooth((t-.13)/.134);
        const aim=local.clone().sub(chest.at).applyQuaternion(inv);
        pocket.lerp(aim,smooth((t-.06)/.16));
        // Protect the loaded pocket beside the rim defender. Avoid
        // retracting both palms through the jersey as the bodies close.
        let pressure=0;
        for(const other of s.players){
          if(other.index===p.index)continue;
          const x=other.x-p.x,z=other.y-p.y,d=Math.hypot(x,z);
          if(d>=.94)continue;
          const lane=v(x,0,z).applyQuaternion(inv);
          const crowded=smooth((.94-d)/.20)*smooth((lane.z-.16)/.33);
          const reach=crowded*(1-smooth((Math.abs(lane.x)-.23)/.19))*
            (1-smooth((other.z-p.z-.15)/.41));
          if(reach>pressure){pressure=reach;across=clamp(lane.x/.36,-.5,.5);}
        }
        if(age===0)initialPressure=pressure;
        if(high&&pressure){
          const seat=initialPressure*pressure*smooth((age-.071)/.139);
          fold=Math.max(fold,seat);
          pocket.lerp(aim,seat);
          const crowd=pressure*smooth((age-.219)/.054)*(1-smooth((t-.213)/.052));
          const height=crowd*Math.max(0,r+8.3-pocket.z);
          pocket.z+=height;
          // Leave a little room for the existing peer correction.
          cushion=pressure*smooth((age-.219)/.054)*(1-smooth((t-.239)/.026))*
            smooth((r+14.2-aim.z)/3.6)*.95;
        }
      }
      target.lerp(pocket,fold);
      // Cushion the final descending step through the arms. The floor
      // and launch stay on the existing leg and release clocks.
      if(high){
        absorb*=Math.exp(-dt*43);
        if(p.z<elevation&&(!put||t<.0001)){
          const land=clamp(1-p.z/.55);
          absorb=(1-initialPressure)*.114*land**1.7/b.unit;
        }
        elevation=p.z;
        target.y+=absorb;
      }
      // Let an overhead board come around the forehead before lowering
      // it. The first touch and open ball always use the real centre.
      if(high&&age>0&&fold<1){
        const head=pose[Joint.Head].at.clone().sub(chest.at).applyQuaternion(inv);
        const d=target.clone().sub(head),room=(r+8.1)**2-d.x*d.x;
        if(room>d.y*d.y+d.z*d.z){
          const angle=Math.atan2(d.z,d.y);
          target.y=head.y+Math.cos(angle)*Math.sqrt(room);
          target.z=head.z+Math.sin(angle)*Math.sqrt(room);
        }
      }
      local.copy(age===0?raw:target.applyQuaternion(q).add(chest.at));
    }
    const ball=held?cushion?local.clone().add(v(-across*cushion,0,-cushion).applyQuaternion(q)):local:raw;
    last=s.live;
    for(const side of sides){
      const arm=armJoint(side),root=pose[arm].at,elbow=pose[arm+1].at,palm=pose[arm+2];
      const toward=ball.clone().sub(root),d=toward.length();
      if(d<.01)continue;
      toward.divideScalar(d);
      // Roll each palm towards the incoming pole of the sphere as its
      // elbow extends. Far and near arms run out of reach independently.
      const out=v(side,0,0).applyQuaternion(q);
      out.addScaledVector(toward,-out.dot(toward));
      if(out.lengthSq()<.001)out.set(0,0,-1).applyQuaternion(q);
      out.normalize();
      const skin=r+(held?1.15:2.35),cuff=3.74;
      const max=Math.hypot(skin,cuff);
      const angle=.37+.49*smooth((d-span+1)/(max+1)),sin=Math.sin(angle),cos=Math.cos(angle);
      const normal=toward.clone().multiplyScalar(sin).addScaledVector(out,-cos);
      const fingers=toward.clone().multiplyScalar(cos).addScaledVector(out,sin);
      const goal=ball.clone().addScaledVector(normal,-skin).addScaledVector(fingers,-cuff);
      // On a long reach the fingers extend first. The palm rotates in
      // as the centre becomes reachable, independently for either arm.
      const point=smooth((d-span-max-2)/5.5);
      fingers.lerp(toward,point*.9).normalize();
      normal.addScaledVector(fingers,-normal.dot(fingers)).normalize();
      const pole=v(side*.69,-1,-.52).applyQuaternion(q);
      const peel=put||side!==hand?exit:handoff;
      const amount=weight*(1-peel);
      if(amount<.006)continue;
      goal.sub(root).clampLength(0,span).add(root);
      if(amount<1){
        if(held&&(put||side===hand)){
          const base=palm.at.clone().sub(original);
          const radius=mix(base.length(),max,amount);
          goal.sub(ball).lerp(base,1-amount).setLength(radius).add(ball);
        }else goal.lerp(palm.at,1-amount);
        fingers.lerp(v(0,-1,0).applyQuaternion(palm.rotation),1-amount).normalize();
        normal.lerp(v(0,0,1).applyQuaternion(palm.rotation),1-amount).normalize();
        const bend=elbow.clone().sub(root),axis=palm.at.clone().sub(root).normalize();
        pole.normalize().lerp(bend.addScaledVector(axis,-axis.dot(bend)).normalize(),1-amount);
      }
      // Pass above or beside the head before reaching across the shirt.
      const relative=goal.clone().sub(chest.at).applyQuaternion(inv);
      const crown=smooth((relative.y-6)/8)*(1-smooth((relative.y-21)/10))*
        (1-smooth((Math.abs(relative.z)-2)/11));
      relative.x+=side*crown*Math.max(0,9.8-side*relative.x);
      goal.copy(relative.applyQuaternion(q).add(chest.at));
      clearWrist(goal,chest.at,q,side);
      if(!held)offerRoom(goal,ball,fingers,r);
      const bend=hinges[side>0?1:0](goal.sub(root),pole,root,chest.at,q,side,first,dt);
      goal.add(root);
      if(!held)offerRoom(goal,ball,fingers,r);
      const lateral=v(1,0,side*.16).applyQuaternion(q);
      const wrist=reach(pose,arm,root,goal,bend,armLength,foreLength,lateral);
      const head=pose[Joint.Head].at;
      if(goal.y>=head.y-16){
        const prior=elbow.clone(),changed=aroundHead(root,elbow,head);
        if(changed)wrist.add(elbow).sub(prior);
        if(aroundHead(elbow,wrist,head)||changed)chain(pose,arm,root,elbow,wrist,lateral);
      }
      if(held)wrapReach(ball,wrist,fingers,normal,r,grab?peel:0);
      const knuckles=wrist.clone().addScaledVector(fingers,4.12);
      if(aroundHead(wrist,knuckles,head))fingers.copy(knuckles).sub(wrist).normalize();
      grip(pose,arm,wrist,fingers,normal,held?.22:.12,.76,held?{center:ball,radius:r}:undefined);
    }
  };
}
