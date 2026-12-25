import { EWebAction as A } from '../../../../src/sim/types';
import type { Vector3 } from 'three';
import { ankleY, clamp, hipY, Joint, kneeY, legJoint, mix, smooth, tau, v, wrap } from '../../../../src/render/toon/mesh';
import { place, reach, yawPitch, type Pose } from '../../../../src/render/toon/rig';
import { sides, type Body } from '../../../../src/render/toon/roster';
import { soleHeight } from '../../../../src/render/toon/shoes';

type Step = {cycle:number; duty:number; weight:number};
type Sole = {rise:number; pitch:number};

// Preserve the distance clock, the contact pins used by actions and the ball
// solve. Blend only the part of each step left to the ordinary stride.
export function createNaturalGait(b:Body){
  const shoes=sides.map(()=>({
    last:v(),velocity:v(),anchor:v(),start:v(),post:v(),pitch:0,yaw:0,low:0,
    tail:1,lastToe:0,take:v(),catchAt:v(),free:0,rollAge:1,turnAge:1,loaded:false,entryPitch:0,stance:v(),supportYaw:0,stepping:1,land:v(),settle:1,ready:false,
  }));
  const brake=[0,0];
  const free=[0,0],goal=v(),axis=v(),pad=v(),lead=v(),at=v();
  let prior=false,age=0,push=1,first=0,old=0;

  const previous=v(),pushLine=v(),sole=v();
  function post(side:number,origin:Vector3,dribble:boolean,offBall:boolean){
    const i=side===1?1:0,f=shoes[i];
    if(!prior)return;
    if(dribble&&push<=.148&&i!==first)return sole.copy(f.stance).sub(origin);
    if(offBall&&f.tail<.21)return sole.copy(f.last).sub(origin);
  }
  function sample(pose:Pose,origin:Vector3,phase:number,duty:number,speed:number,bearing:number,
                  dt:number,init:boolean,moving:boolean,guard:boolean,step:Step|undefined,base:Sole[],dribbling:boolean){
    if(!moving||init||dt<=0||dt>.05){
      prior=false;
      return;
    }
    // First live step from two low shoes. Keep the opposing tread on its
    // mark and let the opening leg collect the new stance in the air.
    if(!prior)push=1;
    if(dribbling&&prior&&old<.4&&speed>=.4&&speed<.85&&shoes.every(f=>f.low<.35)&&Math.cos(bearing)>.7){
      first=((phase/tau+1.25)%1)>.5?0:1;
      push=0;
      for(const f of shoes){f.stance.copy(f.last);f.supportYaw=f.yaw;}
    }
    old=speed;
    push+=dt;
    age=prior?age+dt:dt;
    pushLine.subVectors(origin,previous).setY(0).normalize();
    previous.copy(origin);
    const run=smooth((speed-1.3)/2.22),fast=smooth((speed-3.35)/2.78);
    const aligned=smooth((Math.cos(bearing)-.29)/.61);
    const enter=smooth(age/.095)*smooth((speed-.25)/.65);
    const carry=step?.weight??0;

    // X48 F55–87 and CMU 06_04. Let the waist rise in an open walk.
    // The existing pressure weight brings it back down in a crowd. Keep
    // both feet within reach and leave the chest and hand sockets alone.
    let waist=2*(1-run)*carry*enter*aligned;
    // The live fake can shift the pelvis a full shoulder width over the
    // opening support. Fold the belt into the push without pulling the ball.
    if(push<.20){
      const post=shoes[1-first],hip=pose[legJoint(first? -1:1)].at;
      const dx=post.stance.x-origin.x-hip.x,dz=post.stance.z-origin.z-hip.z;
      const room=Math.sqrt(Math.max(0,((hipY-ankleY)*.965)**2-dx*dx-dz*dz));
      const weight=1-smooth((push-.145)/.053);
      waist=mix(waist,Math.max(-3.8,Math.min(0,room+post.stance.y-origin.y-hip.y)),weight);
    }
    if(waist){
      for(const side of sides){
        const j=legJoint(side),hip=pose[j].at,foot=pose[j+2].at;
        const room=(hipY-ankleY-.06)**2-(hip.x-foot.x)**2-(hip.z-foot.z)**2;
        waist=Math.min(waist,Math.max(0,Math.sqrt(Math.max(0,room))-hip.y+foot.y));
      }
      pose[Joint.Hip].at.y+=waist;
      pose[Joint.Spine].at.y+=waist*.5;
      for(const side of sides)pose[legJoint(side)].at.y+=waist;
    }
    for(const side of sides){
      const i=side>0?1:0,j=legJoint(side),socket=pose[j].at,shoe=pose[j+2],f=shoes[i];
      axis.set(0,0,1).applyQuaternion(shoe.rotation);
      const original=-Math.asin(clamp(axis.y,-1,1));
      let angle=Math.atan2(axis.x,axis.z),pitch=original;
      axis.set(Math.sin(angle),0,Math.cos(angle));
      at.copy(shoe.at).add(origin);
      goal.copy(at);
      const weight=enter*(1-Math.max(carry,free[i]));
      const offset=side>0?0:.5;
      const u=(phase/tau+offset+1)%1;
      const t=clamp((u-duty)/(1-duty));
      let lift=shoe.at.y-soleHeight(pitch);

      // The carrier has a separate cycle after the push-off. Keep the heel
      // crest and let the sole return nearer the floor as the thigh passes.
      if(step&&lift>.02){
        const beat=(step.cycle+offset+1)%1;
        const swing=clamp((beat-step.duty)/(1-step.duty));
        const pass=smooth((swing-.28)/.39)*(1-smooth((swing-.73)/.26));
        goal.addScaledVector(axis,-(3.2+.7*run+1.4*fast)*carry*pass);
        const roll=carry*smooth((swing-.29)/.30);
        pitch*=1-roll*(.46+.28*run);
        lift-=Math.max(0,lift-.72)*roll*(.42+.25*run);
      }
      // 35_17 F34–124 and 127_08 F46–124. A runner folds the heel
      // back early. The side step in LateralCarry skims underneath the
      // hips. Subtract only the ordinary lift, keeping any authored plant.
      if(weight>0&&lift>.04){
        const apex=mix(.35,.27,run);
        const trail=smooth(t/apex)*(1-smooth((t-apex)/(.95-apex)));
        const pass=smooth((t-.045)/.315)*(1-smooth((t-.36)/.60));
        const peak=mix(1.8+1.65*run,3.5+4.15*run+2.9*fast,aligned);
        const tilt=mix(.14+.115*run,.37+.265*run+.15*fast,aligned);
        const arch=mix(pass,trail,aligned);
        const draw=mix(.8+1.68*run,2.1+5.8*run+1.8*fast,aligned)*pass;
        const blend=weight*smooth((lift-.04)/.88);
        goal.addScaledVector(axis,-draw*blend);
        pitch+=(arch*tilt-base[i].pitch)*blend;
        lift=Math.max(.85*smooth(lift/.95),lift+(arch*peak-base[i].rise)*blend);
      }

      if(!prior||guard||dribbling)f.tail=1;
      if(prior&&!guard&&!dribbling&&brake[i]>0&&brake[i]<=1.1*dt&&f.free>.75&&f.low<.55&&speed>2.20){
        f.tail=0;f.take.copy(f.last);f.lastToe=f.pitch;
        const length=Math.min(26,speed*.142/b.unit+3.35);
        f.catchAt.copy(origin).addScaledVector(pushLine,length);
        f.catchAt.x+=pushLine.z*side*6.55;
        f.catchAt.z-=pushLine.x*side*6.55;
      }
      if(f.tail<.24){
        f.tail+=dt;
        const stop=clamp(f.tail/.239),arc=Math.sin(Math.PI*stop);
        const across=smooth(stop),pick=smooth((stop-.39)/.58);
        goal.lerp(f.catchAt,1-pick).lerp(f.take,1-across);
        pitch=mix(f.lastToe,pitch,across)+.32*arc;
        lift=3.75*arc+lift*pick;
      }
      // A turn can change which leg solver owns an airborne shoe. Finish
      // the departing motion before the redirected swing takes it over.
      const interrupted=prior&&!guard&&speed<3.6&&f.free>.12&&free[i]<.01&&
        Math.hypot(at.x-f.last.x,at.z-f.last.z)*b.unit>.117;
      if(!prior)f.stepping=1;
      if(interrupted){
        f.stepping=0;f.land.copy(f.last);
        f.start.copy(f.velocity);f.entryPitch=f.pitch;
      }
      if(f.stepping<.12){
        f.stepping+=dt;
        const follow=smooth(f.stepping/.110);
        const arc=Math.sin(Math.PI*clamp(f.stepping/.110));
        const delta=pad.copy(f.land).addScaledVector(f.start,(1-Math.exp(-f.stepping*22))/(dt*22));
        goal.lerp(delta,1-follow);
        pitch=mix(f.entryPitch,pitch,follow);
        lift=Math.max(mix(f.low,lift,follow),1.23*arc);
      }
      const other=brake[1-i];
      // Put weight through the arriving heel while the back shoe rolls.
      if(!guard&&prior&&other>0&&speed<3.6&&f.low<4.7&&lift<5.3&&free[i]<.45&&!f.ready&&f.settle>=1){
        f.settle=0;
      }
      if(f.settle<.364&&!guard&&prior){
        f.settle+=dt;
        const t=clamp((f.settle-.229)/.127),settle=smooth(f.settle/.057)*(1-smooth(t));
        if(!f.ready){f.ready=f.settle>=.05;f.post.copy(goal);}
        goal.lerp(f.post,settle);
        lift=lift*(1-settle)+Math.sin(Math.PI*t)*.95;
        pitch*=1-.86*settle;
      }else if(!other||!prior){f.ready=false;f.settle=1;}
      // A sprint can become a denial while the outgoing runner still
      // stands on a different support from the raw stance. Take the guard
      // immediately, rolling that actual shoe and finishing the flying leg.
      if(guard&&prior&&f.free>.45&&free[i]<.05){
        f.turnAge=0;
        f.anchor.copy(f.last);
        f.start.copy(f.velocity);
        f.entryPitch=f.pitch;
        f.loaded=f.low<.45;
      }
      if(prior&&f.turnAge<.22&&guard){
        f.turnAge+=dt;
        const w=smooth((f.turnAge-.01)/.185);
        angle=f.yaw+wrap(angle-f.yaw)*w;
        pad.copy(f.anchor);
        if(f.loaded){
          const roll=mix(f.entryPitch,.75,smooth(f.turnAge/.11));
          pitch=mix(roll,pitch,w);
          pad.addScaledVector(axis,7.14*(1-Math.cos(roll))+ankleY*Math.sin(roll));
          const release=smooth((f.turnAge-.01)/.174);
          lift=mix(3.45*smooth((f.turnAge-.02)/.10),lift,release);
          goal.lerp(pad,1-release);
          const reserve=1-smooth((f.turnAge-.145)/.068);
          if(f.turnAge>dt*1.5)goal.lerp(lead.copy(f.last).add(f.velocity),.58*reserve);
        }else{
          pitch=mix(f.entryPitch,pitch,smooth(f.turnAge/.115));
          pad.addScaledVector(f.start,(1-Math.exp(-f.turnAge*12))/(dt*12));
          goal.lerp(pad,1-smooth(f.turnAge/.115));
          lift=mix(f.low,lift,smooth(f.turnAge/.10));
        }
      }else f.turnAge=1;

      // A lateral plant can run out of room just before toe-off. Roll
      // out from the last tread instead of replanting for a single tick.
      if(prior&&weight>.32&&t<.20&&base[i].rise>.12&&f.low<.28&&f.rollAge>.11&&f.turnAge>=1&&speed>1.65&&
        Math.hypot(goal.x-f.last.x,goal.z-f.last.z)*b.unit>.074){
        f.rollAge=0;
        f.post.copy(f.last);
      }
      if(!prior)f.rollAge=1;
      if(f.rollAge<.113){
        f.rollAge+=dt;
        const release=smooth(f.rollAge/.088);
        const rock=Math.sin(Math.PI*f.rollAge/.16);
        lift=Math.max(lift*release,1.17*rock);
        pitch=Math.max(pitch,.232*rock);
        goal.lerp(f.post,1-release);
      }

      if(push<.32&&Math.cos(bearing)>.5){
        if(i===first){
          const t=clamp(push/.178),arch=Math.sin(Math.PI*t);
          pitch+=.15*arch;lift+=2.8*arch;
          angle=f.supportYaw+wrap(angle-f.supportYaw)*smooth(t);
        }else{
          const t=clamp((push-.164)/.154),w=smooth(t);
          angle=f.supportYaw+wrap(angle-f.supportYaw)*w;
          pitch=pitch*w+.18*Math.sin(Math.PI*t);
          lift=lift*w+1.55*Math.sin(Math.PI*t);
          goal.lerp(f.stance,1-w);
        }
      }
      goal.y=soleHeight(pitch)+lift+origin.y;
      if(waist||goal.distanceToSquared(at)>.0001||Math.abs(pitch-original)>.0001){
        const aim=yawPitch(angle);
        const foot=reach(pose,j,socket,goal.sub(origin),v(0,0,1).applyQuaternion(aim),
          hipY-kneeY,kneeY-ankleY,v(1).applyQuaternion(aim));
        place(pose,j+2,foot,yawPitch(angle,pitch));
        at.copy(foot).add(origin);
      }
      f.free=free[i];
      if(prior)f.velocity.subVectors(at,f.last);
      else f.velocity.setScalar(0);
      f.last.copy(at);f.pitch=pitch;f.yaw=angle;f.low=shoe.at.y-soleHeight(pitch);
    }
    prior=true;
  }
  // Roll off the rear tread as the guard turns into a jog, before using
  // that support point to establish the height of the trunk.
  const toe=[0,0],rock=[0,0];
  function roll(i:number,at:Vector3,socket:Vector3,angle:number,heading:number,
                top:number,speed:number,dt:number,active:boolean){
    const x=Math.sin(heading),z=Math.cos(heading),dx=socket.x-at.x,dz=socket.z-at.z;
    const behind=(x*dx+z*dz)/(hipY-ankleY);
    const length=Math.hypot(dx,dz,top-socket.y-at.y)/(hipY-ankleY);
    const load=smooth((behind-.166)/.258)*smooth((length-.915)/.079)*smooth((speed-.8)/1.1)*smooth((5.0-speed)/.85);
    const release=clamp((at.y-soleHeight(angle)-.28)/2.8);
    rock[i]=active?clamp(.56*load*(1-release),Math.max(0,rock[i]-dt*3),rock[i]+dt*8):0;
    const target=toe[i]=rock[i]>0?Math.max(angle,rock[i]):angle;
    if(target<=angle)return;
    const advance=7.14*(Math.cos(angle)-Math.cos(target))+ankleY*(Math.sin(target)-Math.sin(angle));
    at.x+=advance*x;at.z+=advance*z;
    at.y=soleHeight(target)+(at.y-soleHeight(angle))*(1-smooth((target-.19)/.24));
  }
  return {free,sample,brake,post,roll,toe};
}

// The pass owns its clock on the first input. Let the incoming dribbling
// shoe land before the planted foot steps to the thrower's new stance.
export function createSendSupport(b:Body){
  const feet=sides.map(()=>({from:v(),land:v(),heading:0,pitch:0,lift:0,latched:false}));
  const axis=v(),point=v();
  let ready=false,age=1,post=0,back=false;
  return (pose:Pose,origin:Vector3,dt:number,walking:boolean,passing:boolean)=>{
    if(!passing){
      age=1;
      ready=walking;
      if(ready){
        for(const side of sides){
          const foot=pose[legJoint(side)+2],f=feet[side===1?1:0];
          f.from.copy(foot.at).add(origin);
          axis.set(0,0,1).applyQuaternion(foot.rotation);
          f.heading=Math.atan2(axis.x,axis.z);
          f.pitch=-Math.asin(clamp(axis.y,-1,1));
          f.lift=foot.at.y-soleHeight(f.pitch);
          f.latched=false;
        }
      }
      return;
    }
    if(ready){
      ready=false;
      post=feet[0].lift<=feet[1].lift?0:1;
      const f=feet[post],other=feet[1-post];
      axis.set(Math.sin(f.heading),0,Math.cos(f.heading));
      back=other.from.clone().sub(f.from).dot(axis)>0;
      const move=sides.some((side,i)=>point.copy(pose[legJoint(side)+2].at).add(origin).distanceTo(feet[i].from)*b.unit>.12);
      if(f.lift<.55&&move)age=0;
    }
    if(age>.381||dt<=0||dt>.05){age=1;return;}
    age+=dt;
    for(const side of sides){
      const i=side===1?1:0,j=legJoint(side),hip=pose[j].at,shoe=pose[j+2],f=feet[i];
      axis.set(0,0,1).applyQuaternion(shoe.rotation);
      const next=Math.atan2(axis.x,axis.z),toe=-Math.asin(clamp(axis.y,-1,1));
      const rise=Math.max(0,shoe.at.y-soleHeight(toe));
      point.copy(shoe.at).add(origin);
      let pitch=toe,lift=rise,angle=next;
      if(i===post){
        const t=clamp((age-(back?.18:.111))/(back?.135:.155));
        if(t>=1)continue;
        const release=smooth(t),arch=Math.sin(Math.PI*t);
        angle=f.heading+wrap(next-f.heading)*release;
        pitch=mix(f.pitch,toe,release)+.22*arch;
        lift=mix(f.lift,rise,release)+2.2*arch;
        point.lerp(f.from,1-release);
      }else{
        const t=clamp(age/.117),plant=smooth(t);
        const arch=Math.sin(Math.PI*t);
        if(!f.latched){
          f.land.copy(point);
          f.latched=t>=1;
        }
        const returnAt=back?.300:.25;
        const settle=clamp((age-returnAt)/(.38-returnAt)),travel=smooth(settle);
        const stride=Math.sin(Math.PI*settle)*smooth((point.distanceTo(f.land)*b.unit-.03)/.11);
        point.lerp(f.land,1-travel).lerp(f.from,1-plant);
        pitch=mix(f.pitch,toe*travel,plant)+.14*arch+.11*stride;
        lift=f.lift*(1-plant)+rise*travel+2.55*arch+1.37*stride;
        angle=f.heading+wrap(next-f.heading)*plant;
      }
      point.sub(origin).y=soleHeight(pitch)+lift;
      const aim=yawPitch(angle);
      const ankle=reach(pose,j,hip,point,v(0,0,1).applyQuaternion(aim),hipY-kneeY,kneeY-ankleY,v(1).applyQuaternion(aim));
      place(pose,j+2,ankle,yawPitch(angle,pitch));
    }
  };
}

// On a guard turn the same flat tread may switch from a running pin
// to a lateral one. Keep the loaded post, roll over the forefoot and
// return along the outgoing velocity while the stance takes over.
export function createSupportExit(b:Body){
  const rest=0, pivotStep=1, plant=2, flight=3, toeOff=4, settle=5, redirect=6, anchor=7, collect=8;
  const feet=sides.map(()=>({point:v(),delta:v(),base:v(),travel:v(),p:0,a:0,low:0,fromYaw:0,fromPitch:0,fromLift:0,mode:rest,pushOff:false,rush:0,count:0,load:-1,t:1}));
  const axis=v(),at=v(),dest=v();
  let live=false,before=-1,lastSpeed=0;
  return (pose:Pose,origin:Vector3,dt:number,enabled:boolean,action:number,guard:boolean,speed:number,bearing:number,shared=true)=>{
    if(!enabled||dt<=0||dt>.05){live=false;return;}
    const changed=live&&before!==action;
    const receive=changed&&before===A.CatchBall&&action===A.Dribble;
    // Start a backward push from the nearer post. The reaching shoe
    // gathers before the other one leaves its real contact.
    if(live&&!changed&&action===A.Dribble&&Math.cos(bearing)<-.72&&speed>.86&&speed<1.85&&
        feet.every(f=>f.count>3&&f.t>=1)){
      for(const [i,f] of feet.entries()){
        axis.set(Math.sin(f.a),0,Math.cos(f.a));
        const depth=dest.subVectors(f.point,origin).dot(axis),back=feet[1-i];
        if(depth*b.unit<.38||dest.subVectors(back.point,origin).dot(axis)*b.unit>.12)continue;
        for(const shoe of feet){
          shoe.mode=shoe===f?collect:plant;shoe.load=.245;shoe.t=0;
          shoe.base.copy(shoe.point);shoe.pushOff=false;
          shoe.fromYaw=shoe.a;shoe.fromPitch=shoe.p;shoe.fromLift=shoe.low;
        }
        const travel=f.a+bearing;
        const draw=depth+(speed*.21+.08)/b.unit;
        f.travel.copy(f.base).addScaledVector(axis,-draw*.3)
          .addScaledVector(dest.set(Math.sin(travel),0,Math.cos(travel)),.7*draw/Math.abs(Math.cos(bearing)));
        break;
      }
    }
    for(const side of sides){
      const i=side===1?1:0,j=legJoint(side),sole=pose[j+2],hip=pose[j].at,f=feet[i];
      at.copy(sole.at).add(origin);
      axis.set(0,0,1).applyQuaternion(sole.rotation);
      let pitch=-Math.asin(clamp(axis.y,-1,1)),yaw=Math.atan2(axis.x,axis.z);
      let low=sole.at.y-soleHeight(pitch);
      const shift=at.distanceTo(f.point)*b.unit;
      if(!live||action===A.PassChest||action===A.PassBounce){f.t=1;f.mode=rest;f.count=0;}
      const other=feet[1-i];
      const grounded=f.low<.38;
      const turn=guard&&(speed<.72||speed<1.28&&other.low<.42&&shift>.078)&&grounded&&low>.35&&low<1.7&&shift>.053;
      const pop=(action!==A.Dribble||receive)&&action!==A.PassChest&&action!==A.PassBounce&&shift>.145&&
        (changed||action===A.CatchBall&&speed<1.25&&grounded||action!==A.CatchBall&&(speed<.4||grounded&&!guard||shift>(guard&&!grounded&&speed<4.5?.2:.30)&&shift>1.45*f.delta.length()*b.unit));
      const carry=action===A.Dribble&&speed>1.26&&speed<2.55&&f.low<.23&&low<.56&&shift>.019&&(other.low>.55||low<.36&&shift>.053);
      const start=action===A.Dribble&&f.count>2&&speed<2.45&&grounded&&other.low<.50&&shift>.079;
      // When accelerating off a low shuffle, start the roll before the
      // planted foot has slid far enough to lose the support count.
      const driving=speed>1.9&&speed<(f.mode===anchor?3.72:2.68)&&speed-lastSpeed>.061&&f.count>2;
      const roll=f.count>=2&&guard&&speed>1&&speed<4.6&&grounded&&low<.42&&shift>(driving?.023:.034)&&other.low>.67;
      const slowing=lastSpeed-speed>.05&&speed>.72&&speed<3.1;
      const tipping=slowing&&grounded&&f.p>.21&&low>.26&&other.low>.38&&action!==A.Dribble;
      const tap=guard&&grounded&&(f.count>=2||slowing&&other.low>.36)&&f.p<.12&&shift>.047&&shift<.147&&low>.55&&low<1.1&&(other.low>1.36||slowing&&other.low>.36);
      // Give the other shoe its full recovery. The first heel can arrive
      // while a toe-off, a short pivot or the old support is still rolling.
      const opening=other.mode===anchor&&other.t>=.216&&other.t<1;
      const unseat=turn||tap||low>.28||f.mode===anchor&&f.t<1;
      const needsPost=f.p<.45&&(other.mode===pivotStep&&other.t<.19||speed<.96&&unseat&&(other.low>.39||opening));
      const pin=guard&&speed<1.28&&grounded&&needsPost&&(f.mode!==anchor||f.t>.218);
      const post=shared&&!guard&&speed<1.2&&action===A.Walk&&grounded&&low>.33&&shift<.037&&other.low>.35;
      if(live&&(pin||(f.t>=1||f.mode===flight)&&(tipping||tap)||receive&&pop||f.t>=1&&(turn||pop||roll||post||carry||start))){
        f.mode=pin?anchor:tipping||tap?toeOff:start?flight:carry?redirect:turn?pivotStep:post?settle:pop?grounded&&(speed<1.25||changed&&speed<3.05||other.low<.48)?plant:flight:toeOff;
        f.pushOff=tipping||tap;f.rush=0;
        f.load=-1;
        f.t=0;f.base.copy(f.point);f.travel.copy(f.delta);f.fromYaw=f.a;f.fromPitch=f.p;f.fromLift=pin?0:f.low;
      }
      // A loaded shuffle can become a chase while the opposite sole
      // is still high. Roll from the actual post before the knee locks.
      if(f.mode===anchor&&f.t<1&&guard&&grounded&&low<.52&&other.low>.34&&speed>.7&&speed<2.4&&
         Math.hypot(f.base.x-origin.x-hip.x,f.base.z-origin.z-hip.z)>(hipY-ankleY)*.54){
        f.mode=toeOff;f.pushOff=true;f.load=-1;f.t=0;
        f.fromPitch=f.p;f.fromYaw=f.a;f.fromLift=f.low;
        f.base.copy(f.point);
      }
      const adjust=f.t<1;
      if(adjust){
        f.t+=dt;
        const onBall=f.mode===redirect,rolling=f.mode===toeOff||onBall,stopped=f.mode===pivotStep,stepping=f.mode===plant;
        const elapsed=f.t,turnOut=rolling&&(onBall||!f.pushOff&&speed<2.65);
        const extension=Math.hypot(f.base.x-origin.x-hip.x,f.base.z-origin.z-hip.z)/(hipY-ankleY);
        if(rolling&&f.load<0){
          const slowGuard=!onBall&&guard&&speed<2.65;
          const planted=other.low<.34;
          if(f.pushOff){
            const screening=slowGuard&&(action===A.ScreenOver||action===A.ScreenUnder);
            if((planted&&elapsed>.042)||extension>(slowGuard?.90:.75)||elapsed>(screening?.325:.225))f.load=elapsed;
          }else if(extension>(onBall?.56:guard&&!slowGuard?.58:.684)||elapsed>(slowGuard?.36:.235)||
            (slowGuard?low>1.3&&planted:low>(onBall?.52:.30)))f.load=elapsed;
        }
        if(f.mode===anchor&&guard&&speed<1.92&&other.low>.35&&extension<.68&&elapsed<.465)f.load=elapsed;
        // Keep the loaded post through the screen. The moment the player
        // accelerates away, let the other shoe land before its next push.
        if(f.mode===anchor&&guard&&speed>1.7&&speed-lastSpeed>.064)f.rush=Math.min(1,f.rush+2*dt);
        const hold=f.mode===anchor?mix(Math.max(.242,f.load),.137,f.rush):f.mode===settle?.123:stepping?Math.max(.145,f.load):rolling?f.load<0?elapsed:f.load-dt:0;
        const span=f.mode===collect?.256:stopped?.236:f.mode===anchor?mix(.216,.114,f.rush):rolling?(guard&&speed>2.65?.113:.137):stepping?f.load>0?.205:.149:.115;
        const age=clamp((elapsed-hold)/span),travel=smooth(age),arc=Math.sin(Math.PI*age);
        const aim=f.fromYaw+wrap(yaw-f.fromYaw)*(rolling?mix(travel,smooth(elapsed/.185),.63):travel);
        if(f.mode===collect){
          const close=smooth((age-.72)/.274)*smooth((.28-at.distanceTo(f.travel)*b.unit)/.16);
          at.lerp(f.travel,1-close).lerp(f.base,1-travel);
          pitch=pitch*travel+.19*arc;low=3.1*arc+low*smooth((age-.978)/.021);yaw=aim;
        }else if(stopped){
          const resolved=clamp(dt*24+smooth((age-.68)/.306));
          at.lerp(f.point,1-resolved);
          yaw=f.a+wrap(yaw-f.a)*resolved;
          pitch=mix(f.p,pitch,resolved);
          low=2.1*arc+low*smooth((age-.82)/.17);
        }else{
          const progress=rolling?smooth(elapsed/(f.pushOff?.109:.156)):0;
          const a=mix(f.fromPitch,turnOut?.32:.965,progress);
          dest.copy(f.base);
          if(rolling){
            dest.addScaledVector(axis.set(Math.sin(f.fromYaw),0,Math.cos(f.fromYaw)),
              7.14*(Math.cos(f.fromPitch)-Math.cos(a))+ankleY*(Math.sin(a)-Math.sin(f.fromPitch)));
          }else if(!stepping&&f.mode!==settle&&f.mode!==anchor)dest.addScaledVector(f.travel,(1-Math.exp(-elapsed*22))/(dt*22));
          at.lerp(dest,1-travel);
          pitch=mix(a,pitch,travel);
          low=mix(f.fromLift,low,travel)+(stepping||f.mode===settle||f.mode===anchor?2.35:onBall?0:rolling?1.64:.45)*arc;
          if(f.mode!==anchor)yaw=aim;
        }
        // A new stance can move the intended landing sideways before
        // the foot gets there. Continue the swing to that landing.
        const maxStep=dt*(7.4+speed)/b.unit;
        if(f.mode===anchor&&travel>.5&&at.distanceToSquared(f.point)>maxStep*maxStep){
          at.sub(f.point).setLength(maxStep).add(f.point);
          low=Math.max(low,.82);
        }else if(age>=1)f.t=1;
      }
      // Once the trailing heel starts to unwind the foot keeps the old
      // heading for part of the recovery. The arriving shoe must finish
      // translating before it can take the weight (06_04, 35_17).
      const jogging=live&&!guard&&(action===A.Jog||action===A.Run);
      const planted=jogging&&(f.low<2.6||low<2.6||f.p>.25&&pitch>.25);
      const skim=jogging&&speed>2.32&&!adjust&&f.low>.55&&low<1.65&&shift>.058;
      if(skim)low=Math.max(low,.92*smooth((shift-.058)/.022));
      const pivot=planted&&Math.abs(wrap(yaw-f.a))>dt*11;
      if(pivot)yaw=f.a+clamp(wrap(yaw-f.a),-dt*11,dt*11);
      // On the first fast step out of a denial lift the heel while
      // the forefoot is still carrying weight, before the knee folds.
      const fold=live&&guard&&!adjust&&speed>3&&pitch>.10&&low<2.8?
        .18*smooth((speed-3)/.79)*smooth((pitch-.10)/.15)*smooth((2.8-low)/1.49)*
        smooth((at.distanceTo(dest.copy(hip).add(origin))-(hipY-ankleY-1.3))/1.2):0;
      if(fold){
        const next=pitch+fold;
        at.addScaledVector(axis.set(Math.sin(yaw),0,Math.cos(yaw)),
          7.14*(Math.cos(pitch)-Math.cos(next))+ankleY*(Math.sin(next)-Math.sin(pitch)));
        pitch=next;
      }
      if(adjust||pivot||skim||fold){
        at.sub(origin).y=soleHeight(pitch)+low;
        const rotation=yawPitch(yaw);
        const ankle=reach(pose,j,hip,at,axis.set(0,0,1).applyQuaternion(rotation),
          hipY-kneeY,kneeY-ankleY,v(1).applyQuaternion(rotation));
        place(pose,j+2,ankle,yawPitch(yaw,pitch));at.copy(ankle).add(origin);
      }
      f.count=low<.28&&shift<.025?f.count+1:0;
      f.delta.subVectors(at,f.point);
      f.point.copy(at);f.low=low;f.p=pitch;f.a=yaw;
    }
    live=true;before=action;lastSpeed=speed;
  }
}
