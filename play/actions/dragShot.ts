import {ankleY,clamp,hipY,Joint,kneeY,mix,smooth,v} from '../../toon/mesh';
import {place,reach,type Pose} from '../../toon/rig';
import {soleHeight} from '../../toon/shoes';

import {Quaternion,type Vector3} from 'three';
import {EWebAction as A,type PlayerState} from '../../../../src/sim/types';
import type {Side} from '../../toon/roster';

type Direction=(x:number,y:number,z:number)=>Vector3;

// tt-7554579476571524370. F17-23 sell, F26-29 floor, F32-38 drive,
// F41-47 brake and collect. The regular shot owns F50 onward.
// Court +Y is model -X when looking toward the +X hoop.
export function dragShot(p:PlayerState,enabled:boolean){
  if(!enabled||!p.crossShotSide||(p.actionId!==A.Crossover_L&&p.actionId!==A.Crossover_R))return;
  const to:Side=p.crossShotSide>0?-1:1;
  const t=p.actionPhase,enter=smooth(t/.2),push=smooth((t-.18)/.41);
  const gather=smooth((t-.67)/.33),sink=enter*(1-.64*gather);
  const hand:Side=t<.5?to===1?-1:1:to;
  return {
    hand,both:t>=.83,
    drop:6.4*sink,shift:to*enter*mix(-3.6,3.8,push)*(1-gather),
    turn:to*(push-.5)*.52*enter*(1-gather),pitch:.27*sink,roll:-to*.12*enter*(1-gather),
    step(side:Side,goal:Vector3,lift:number,dir:Direction){
      const leading=side===to;
      const step=leading?smooth((t-.13)/.41):smooth((t-.50)/.39);
      const wide=leading?mix(13,19,step):mix(18,10,step);
      goal.lerp(dir(side*mix(wide,10,gather),0,leading?mix(-3,6,step):mix(3,-4,step)),enter);
      return mix(lift,5.2*Math.sin(Math.PI*step)**2,enter);
    },
    pocket(local:Vector3,previous:Vector3,dir:Direction,r:number){
      // One bounce with a sharp reversal on the floor. Keep the ball
      // beyond the leading knee until the second hand joins the gather.
      const floor=.5;
      const arc=t<floor?1-(t/floor)**2:1-(1-Math.min(1,(t-floor)/.31))**2;
      const height=mix(r,41,arc)+13*gather;
      const path=dir(to*mix(mix(-25,24,smooth((t-.22)/.56)),6,gather),height,22+7*Math.sin(Math.PI*t));
      // An incoming dribble can be in the opposite hand. Carry it
      // across the body through the sell before driving it to the floor.
      if(t<.29){
        local.copy(previous).lerp(path,.112+t*2.14);
        local.y=mix(previous.y,path.y,Math.min(1,.24+t*3.8));
      }
      else local.copy(path);
    }
  };
}

// The incoming run can have a heel above the other knee. Carry the
// displayed stride into the drag instead of restarting the swing clock.
export function createDragEntry(){
  const feet=[Joint.RThigh,Joint.LThigh].map(leg=>({leg,last:v(),velocity:v(),start:v(),lead:v()}));
  const target=v(),axis=v(),toe=v();
  let active=false;
  return (pose:Pose,origin:Vector3,phase:number,dt:number,init:boolean)=>{
    if(init||phase<0)active=false;
    const entering=!active&&!init&&phase>=0&&phase<.1;
    for(const f of feet){
      const shoe=pose[f.leg+2],hip=pose[f.leg].at;
      if(entering){
        f.start.copy(f.last);
        f.lead.copy(f.velocity).clampLength(0,610);
      }
      if((entering||active)&&phase<.28){
        const blend=smooth(phase/.28);
        toe.set(0,0,1).applyQuaternion(shoe.rotation);
        const floor=soleHeight(-Math.asin(clamp(toe.y,-1,1)));
        target.subVectors(f.start,origin).addScaledVector(f.lead,.036*(1-Math.exp(-phase*12)));
        target.lerp(shoe.at,blend);
        target.y=Math.max(floor,target.y);
        axis.subVectors(target,hip).setY(0);
        const room=Math.sqrt(Math.max(0,(hipY-ankleY-.04)**2-(hip.y-target.y)**2));
        if(axis.length()>room)target.addScaledVector(axis,room/axis.length()-1);
        const tip=reach(pose,f.leg,hip,target,toe,hipY-kneeY,kneeY-ankleY,
          axis.set(1,0,0).applyQuaternion(shoe.rotation));
        place(pose,f.leg+2,tip,shoe.rotation);
      }
      f.velocity.copy(shoe.at).add(origin).sub(f.last).multiplyScalar(init||dt<=0?0:1/dt);
      f.last.copy(shoe.at).add(origin);
    }
    active=entering||active;
  };
}

// The lead shoe has already accepted the lateral bound. Carry that
// contact through the shot gather while the other leg closes. Only
// release the court pin when the native hop leaves the floor.
export function createDragSupport(unit:number){
  const pin=v(),target=v(),pole=v(),axis=v(),bend=v(),turn=new Quaternion();
  let leg=0,serial=-1,elapsed=0;
  let trip:number|undefined,actor=-1,post=0,launched=false;
  const thigh=v(),shin=v(),rotation=new Quaternion();
  return (p:PlayerState,pose:Pose,origin:Vector3,dt:number,init:boolean,drag:boolean,carrying:boolean,flight?:number)=>{
    const gathering=carrying&&p.actionId===A.ShotGather&&p.actionSerial===serial+1&&p.shotCue===1;
    const released=!carrying&&launched&&p.actionId===A.Jumper&&p.actionSerial===serial+2;
    if(init||drag||!Number.isFinite(dt)||dt<=0||dt>.05||flight!==trip||p.index!==actor||
      !Number.isFinite(p.z)||p.z<0||p.lay||('scoreStyle' in p&&p.scoreStyle)||
      !(gathering||released)||(launched&&!p.z)){
      trip=undefined;launched=false;
    }
    if(trip!==undefined){
      // The short gather skip stays with the original stance solver.
      if(gathering&&p.z>.15)launched=true;
      if(launched){
        const u=clamp((p.z-.15)/1.13);
        const weight=u*u*u*(10+u*(6*u-15));
        for(let j=Joint.RThigh;j<=Joint.LThigh;j+=7){
          const hip=pose[j],knee=pose[j+1],shoe=pose[j+2];
          thigh.subVectors(knee.at,hip.at);
          shin.subVectors(shoe.at,knee.at);
          axis.crossVectors(thigh,shin);
          if(!weight||axis.lengthSq()<1e-6)continue;
          axis.normalize();
          rotation.setFromAxisAngle(axis,-weight*(j===post?-.095:.08));
          knee.at.copy(thigh.applyQuaternion(rotation)).add(hip.at);
          hip.rotation.premultiply(rotation);
          rotation.setFromAxisAngle(axis,weight*(j===post?.09:.025));
          shoe.at.copy(shin.applyQuaternion(rotation)).add(knee.at);
          knee.rotation.premultiply(rotation);
        }
      }
    }
    if(init||dt<=0||dt>.05||!carrying){leg=0;return;}
    if(drag){
      leg=0;
      if(!p.crossShotSide||p.actionPhase<.67)return;
      const j=p.crossShotSide>0?Joint.RThigh:Joint.LThigh;
      const foot=pose[j+2];
      const pitch=-Math.asin(clamp(axis.set(0,0,1).applyQuaternion(foot.rotation).y,-1,1));
      if(Math.abs(foot.at.y+origin.y-soleHeight(pitch))*unit>.001)return;
      trip=flight;actor=p.index;post=j;
      leg=j;pin.copy(foot.at).add(origin);serial=p.actionSerial;elapsed=0;
      turn.copy(foot.rotation);
      bend.subVectors(pose[j+1].at,pose[j].at);
      return;
    }
    if(!leg)return;
    if(p.actionId!==A.ShotGather||p.actionSerial!==serial+1||p.shotCue!==1||p.lay){
      leg=0;return;
    }
    if(elapsed&&p.z<=0){leg=0;return;}
    if(p.z>0)elapsed+=dt;
    const transfer=smooth(elapsed/.10);
    if(transfer>=1){leg=0;return;}
    const foot=pose[leg+2],hip=pose[leg].at;
    target.subVectors(pin,origin);
    target.y+=p.z/unit;
    if(target.distanceTo(hip)>hipY-ankleY-.009){leg=0;return;}
    foot.rotation.slerp(turn,1-transfer);
    target.lerp(foot.at,transfer);
    pole.subVectors(pose[leg+1].at,hip).lerp(bend,1-transfer);
    const tip=reach(pose,leg,hip,target,pole,hipY-kneeY,kneeY-ankleY,
      axis.set(1,0,0).applyQuaternion(foot.rotation));
    place(pose,leg+2,tip,foot.rotation);
  };
}
