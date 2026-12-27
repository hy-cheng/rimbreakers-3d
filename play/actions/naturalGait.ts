import { EWebAction as A } from '../../../../src/sim/types';
import type { Vector3 } from 'three';
import { ankleY, clamp, hipY, Joint, kneeY, legJoint, mix, smooth, tau, v, wrap } from '../../../../src/render/toon/mesh';
import { place, reach, yawPitch, type Pose } from '../../../../src/render/toon/rig';
import { sides, type Body } from '../../../../src/render/toon/roster';
import { soleHeight } from '../../../../src/render/toon/shoes';

type Step = {cycle:number; duty:number; weight:number; post:(i:number,at:Vector3)=>void};
type Sole = {rise:number; pitch:number};

// tt-7481334120346373394, F74–114 and the side view F146–249.
// Fraction of the free swing, ankle behind/ahead of its own hip, drop
// below that hip and toe pitch. Open the thigh BEFORE folding the heel.
// Sampling by distance phase keeps the long stride of taller players.
const recovery=[
  [0,-23,43,.38],
  [.14,-33,36,.77],
  [.26,-36,27,1.08],
  [.37,-30,17,1.22],
  [.47,-22,11,1.13],
  [.59,-9,16,.91],
  [.73,6,30,.55],
  [.91,14,38,.17],
  [1,16,43,0],
];

function recover(u:number,weight:number,direction:Vector3,ankle:Vector3,hip:Vector3,
                 pitch:number,drive:number){
  let i=1;
  while(i<recovery.length-1&&recovery[i][0]<u)i++;
  const a=recovery[i-1],b=recovery[i];
  const t=(u-a[0])/(b[0]-a[0]);
  const prev=recovery[Math.max(0,i-2)],next=recovery[Math.min(i+1,recovery.length-1)];
  function value(k:number){
    const left=(b[k]-prev[k])/(b[0]-prev[0]);
    const right=(next[k]-a[k])/(next[0]-a[0]);
    return mix(a[k],b[k],smooth(t))+(b[0]-a[0])*t*(1-t)*((1-t)*left-t*right);
  }
  const depth=ankle.dot(direction)-hip.dot(direction);
  // Finish pushing through the toe before folding the heel. Keep the
  // ordinary passing position and strike even on a hard second step.
  const push=drive*(1-smooth((u-.22)/.24));
  ankle.addScaledVector(direction,(mix(value(1),-33-10*u,push)-depth)*weight);
  ankle.y=mix(ankle.y,hip.y-mix(value(2),37-10*u,push),weight);
  return mix(pitch,mix(value(3),.63+u,push),weight);
}

// Preserve the distance clock, the contact pins used by actions and the ball
// solve. Blend only the part of each step left to the ordinary stride.
export function createNaturalGait(b:Body){
  const shoes=sides.map(()=>({
    releasing:false,beat:0,strike:v(),exit:v(),pinned:false,offset:v(),tipAngle:0,arc:0,swing:0,last:v(),velocity:v(),anchor:v(),start:v(),post:v(),pitch:0,yaw:0,low:0,
    tail:1,lastToe:0,take:v(),catchAt:v(),free:0,rollAge:1,turnAge:1,loaded:false,entryPitch:0,stance:v(),supportYaw:0,stepping:1,land:v(),settle:1,ready:false,
  }));
  const brake=[0,0],swings=[0,0];
  const free=[0,0],goal=v(),axis=v(),pad=v(),lead=v(),at=v();
  let prior=false,age=0,push=1,first=0,old=0;

  const previous=v(),pushLine=v(),sole=v(),landing=v(),drive=v();
  let impulse=0,carryStart=Infinity;
  function post(side:number,origin:Vector3,dribble:boolean,offBall:boolean){
    const i=side===1?1:0,f=shoes[i];
    if(!prior)return;
    if(dribble&&push<=.148&&i!==first)return sole.copy(f.stance).sub(origin);
    if(offBall&&f.tail<.21)return sole.copy(f.last).sub(origin);
  }
  function sample(pose:Pose,origin:Vector3,phase:number,duty:number,speed:number,bearing:number,
                  dt:number,init:boolean,moving:boolean,guard:boolean,step:Step|undefined,base:Sole[],dribbling:boolean,sprinting:boolean,cutting:boolean,pressureCut=0){
    for(const f of shoes){f.arc=0;f.swing=-1;}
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
      // From two low shoes the lead foot must actually gain ground.
      // Read the first impulse while the rear post can still carry it.
      drive.subVectors(origin,previous).setY(0).normalize();
      impulse=smooth(((speed-old)/dt-4.5)/4)*(sprinting?1:.87);
      landing.copy(shoes[first].last);
      for(const f of shoes){f.stance.copy(f.last);f.supportYaw=f.yaw;}
    }
    old=speed;
    push+=dt;
    if(impulse>0&&push<=.086){
      // Project less than one shoe ahead of the hip at the next strike.
      const space=clamp(.245+.195*speed,.26,sprinting?.295:.64)/b.unit;
      const f=shoes[first].stance;
      const lead=space-((f.x-origin.x)*drive.x+(f.z-origin.z)*drive.z);
      landing.copy(f).addScaledVector(drive,Math.max(0,lead));
    }
    age=prior?age+dt:dt;
    pushLine.subVectors(origin,previous).setY(0).normalize();
    previous.copy(origin);
    const run=smooth((speed-1.3)/2.22),fast=smooth((speed-3.35)/2.78);
    const aligned=smooth((Math.cos(bearing)-.29)/.61);
    const enter=smooth(age/.095)*smooth((speed-.25)/.65);
    const carry=step?.weight??0;
    // The first few dribble steps cover less ground. Advance only
    // the legs so the hand and bounce keep their original timing.
    if(!step||!prior||(!sprinting&&speed<3))carryStart=Infinity;
    if(step&&sprinting&&carryStart===Infinity)carryStart=step.cycle;
    const extra=step ? .33*smooth((step.cycle-carryStart-.17)/1.65) : 0;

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
      // Leave the short transfer step clear of the running heel pass.
      const weight=enter*(1-Math.max(carry,free[i],.84*pressureCut));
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

      if(!guard&&speed>1.65&&aligned&&prior){
        const swing=step?clamp(((step.cycle+offset+1)%1-step.duty)/(1-step.duty)):
          mix(t,swings[i],free[i]);
        const open=dribbling?carry:cutting?free[i]:1;
        // The reference is already driving at a jog. Reach the full
        // shape by 3 m/s and let the distance clock accelerate it.
        const effort=smooth((speed-1.65)/1.35);
        f.swing=swing;
        f.beat=2*(((step?.cycle??phase/tau)+extra+offset+1.08)%1);
        f.arc=enter*open*aligned*effort*smooth(swing/.16)*(1-smooth((swing-.47)/.39));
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
        // A cutting receiver can already be extended over the rear
        // toe when the lob is called. Continue that roll before the
        // advancing hip pulls the knee straight for a second time.
        f.rollAge=0;
        if(cutting&&f.free>.75){
          const extension=pad.copy(origin).add(socket).sub(f.last).dot(pushLine)*b.unit;
          f.rollAge=.036*smooth((extension-.36)/.29);
        }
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
        // The stride can unlock its pin late in a toe roll. Spread the
        // remaining travel over the swing, preserving the active heel.
        if(prior&&!dribbling&&!guard&&speed>2){
          pad.subVectors(goal,f.last).setY(0);
          const step=dt*(7.4+speed)/b.unit;
          if(pad.lengthSq()>step*step)goal.addScaledVector(pad,step/pad.length()-1);
        }
      }

      if(push<.47&&Math.cos(bearing)>.5){
        if(i===first){
          const t=clamp(push/.178),arch=Math.sin(Math.PI*t);
          const plant=(1-smooth((push-.26)/.20));
          pad.copy(f.stance).lerp(landing,smooth(t));
          const advance=pad.sub(goal).dot(drive);
          if(advance>0||sprinting){
            const release=smooth((lift-.05)/3)*smooth((push-.205)/.11);
            goal.addScaledVector(drive,advance*impulse*mix(1,plant,release));
          }
          pitch+=.15*arch;lift+=(2.8+1.9*impulse)*arch;
          // The long walking stance may outlast the launch. Let the
          // dribble cycle roll off the actual landing in that case.
          if(push+dt>=.47&&step&&step.weight>.98&&lift<.22&&f.low<.22&&
             goal.distanceToSquared(at)*b.unit**2>.0036)step.post(i,goal);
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
  // Solve the airborne arc after all support and interruption checks. Never
  // feed the lifted ankle back into next tick's contact or braking decisions.
  function finishSwing(pose:Pose,dt:number,reset:boolean,drive=0){
    for(const side of sides){
      const i=side>0?1:0,f=shoes[i],j=legJoint(side);
      const shoe=pose[j+2],hip=pose[j].at;
      if(!f.arc&&!f.offset.lengthSq())continue;
      axis.set(0,0,1).applyQuaternion(shoe.rotation);
      const pitch=-Math.asin(clamp(axis.y,-1,1)),yaw=Math.atan2(axis.x,axis.z);
      const clearance=shoe.at.y-soleHeight(pitch);
      if(reset||dt<=0||dt>.05||clearance<.65){
        f.offset.setScalar(0);f.tipAngle=0;continue;
      }
      goal.copy(shoe.at);
      const blend=f.arc*smooth((clearance-.65)/3.8);
      const tip=recover(f.swing,blend,pushLine,goal,hip,pitch,drive);
      // A partial stride can change owners mid-flight. Limit added motion,
      // tapering to zero ahead of the strike even on a shortened step.
      const limit=dt*(4.1+2.8*smooth((clearance-3)/6))/b.unit;
      goal.sub(shoe.at).sub(f.offset).clampLength(0,limit);
      f.offset.add(goal).clampLength(0,(clearance-.65)*3.55);
      f.tipAngle+=clamp(tip-pitch-f.tipAngle,-dt*10,dt*10);
      f.tipAngle=clamp(f.tipAngle,-clearance*.13,clearance*.13);
      if(f.offset.lengthSq()<1e-8){f.offset.setScalar(0);f.tipAngle=0;continue;}
      goal.copy(shoe.at).add(f.offset);
      goal.y=Math.max(goal.y,soleHeight(pitch+f.tipAngle)+.65);
      // Keep some bend through full extension. Near a straight leg a
      // millimetre at the ankle otherwise whips the knee back and forward.
      const room=Math.max(hipY-ankleY-1.4,shoe.at.distanceTo(hip));
      goal.sub(hip).clampLength(0,room).add(hip);
      const rot=yawPitch(yaw);
      const foot=reach(pose,j,hip,goal,axis.set(0,0,1).applyQuaternion(rot),
        hipY-kneeY,kneeY-ankleY,v(1).applyQuaternion(rot));
      place(pose,j+2,foot,yawPitch(yaw,pitch+f.tipAngle));
    }
  }
  // CMU 127_08 F39-114 and 35_17 F34-119. One continuous path from
  // support through toe-off, heel recovery, knee lift and the next strike.
  // Time is in steps from contact, distances in the player's rig units.
  const path=[
    [0,4,0,.12],[.28,-19,.32,.28],[.46,-30,3,.71],
    [.70,-34,9,1.03],[.94,-30,15,1.13],[1.14,-21,18,1.04],
    [1.36,-9,16,.85],[1.57,1,11,.61],[1.76,5,5,.32],
    [1.89,6,2.7,.18],[2,4,0,.12],
  ];
  function arc(t:number,k:number){
    let i=1;
    while(i<path.length-1&&path[i][0]<t)i++;
    const a=path[i-1],b=path[i],prev=path[Math.max(0,i-2)],next=path[Math.min(i+1,path.length-1)];
    const span=b[0]-a[0],u=clamp((t-a[0])/span);
    const left=(b[k]-prev[k])/(b[0]-prev[0]),right=(next[k]-a[k])/(next[0]-a[0]);
    return mix(a[k],b[k],smooth(u))+span*u*(1-u)*((1-u)*left-u*right);
  }
  const lane=v();
  function driveStep(pose:Pose,origin:Vector3,weight:number,settle:boolean,dt:number){
    // A boundary or contact can deflect the root in a single tick.
    // Keep the swing travelling down its lane until the leg can redirect.
    if(!weight||!prior)lane.copy(pushLine);
    else lane.lerp(pushLine,1-Math.exp(-20*dt)).normalize();
    for(const side of sides){
      const f=shoes[side>0?1:0],j=legJoint(side),shoe=pose[j+2],hip=pose[j].at;
      // Give the rear foot time to clear after the special first
      // carry plant. Rejoin the arm clock progressively over three steps.
      const leadLeg=(side>0?1:0)===first;
      const delay=.31*(1-smooth((push-.23)/.75));
      const beat=(f.beat+2-delay)%2;
      const firstDrive=!leadLeg&&push<.5?smooth((push-.16)/.1)*(1-smooth((push-.26)/.18)):0;
      const t=beat+.085*firstDrive*smooth((2-beat)/.35);
      const open=prior&&weight>0&&f.swing>=0&&pushLine.lengthSq()>.5;
      if(!open)f.pinned=false;
      const exiting=!open&&prior&&settle&&dt>0&&dt<=.05&&f.releasing;
      if(!open&&!exiting){f.releasing=false;continue;}
      axis.set(0,0,1).applyQuaternion(shoe.rotation);
      const yaw=Math.atan2(axis.x,axis.z),pitch=-Math.asin(clamp(axis.y,-1,1));
      let tip=pitch,heading=yaw;
      if(exiting){
        // A stop can take over in flight. Follow the actual shoe into
        // the new stance instead of discarding its last swing position.
        pad.copy(f.exit).sub(origin);
        goal.subVectors(shoe.at,pad).clampLength(0,dt*11/b.unit).add(pad);
        goal.y=Math.max(goal.y,soleHeight(pitch));
        f.releasing=goal.distanceToSquared(shoe.at)>.0001;
      }else{
        const entry=leadLeg?smooth((push-.25)/.16):smooth((push-.115)/.14);
        const blend=Math.min(1,weight*2)*entry;
        if(!blend){f.pinned=false;f.releasing=false;continue;}
        heading=yaw+wrap(Math.atan2(lane.x,lane.z)+side*.06-yaw)*blend;
        goal.copy(hip).addScaledVector(lane,arc(t,1));
        tip=mix(pitch,arc(t,3),blend);
        if(t<.7||t>1.965){
          if(!f.pinned){
            f.strike.copy(goal).add(origin);
            // Sub-frame arrival: avoid stepping back across the strike.
            if(t<.15)f.strike.addScaledVector(lane,Math.max(0,4-arc(t,1))*.68);
            if(leadLeg&&push<.32)f.strike.copy(shoe.at).add(origin);
            f.pinned=true;
          }
          pad.subVectors(f.strike,origin);
          const behind=lead.subVectors(hip,pad).dot(lane);
          pad.addScaledVector(lane,Math.max(0,behind-33));
          goal.lerp(pad,t>1.965?1:1-smooth((t-.32)/.38));
        }else f.pinned=false;
        goal.y=soleHeight(tip)+arc(t,2)+(leadLeg?3*smooth((push-.265)/.06)*(1-smooth((push-.35)/.12)):0);
        goal.lerp(shoe.at,1-blend);
        // Blend out into the original stop without snapping a trailing
        // foot across the body in the last frames of the handoff.
        if(f.releasing&&weight<1&&dt>0&&dt<=.05){
          pad.copy(f.exit).sub(origin);
          goal.sub(pad).clampLength(0,dt*13/b.unit).add(pad);
        }
        f.releasing=true;
        goal.y=Math.max(goal.y,soleHeight(tip));
      }
      const aim=yawPitch(heading);
      const foot=reach(pose,j,hip,goal,axis.set(0,0,1).applyQuaternion(aim),
        hipY-kneeY,kneeY-ankleY,v(1).applyQuaternion(aim));
      f.exit.copy(foot).add(origin);
      place(pose,j+2,foot,yawPitch(heading,tip));
    }
  }
  // The opening carry has its own transfer before the alternating cycle.
  // A free runner starts loading at the first actual strike.
  function planted(){
    return prior&&((push>=.178&&push<.26&&shoes[first].low<.6)||shoes.some(f=>f.pinned&&f.beat<.16));
  }
  return {free,swings,sample,brake,post,roll,toe,finishSwing,driveStep,planted};
}

// The pass owns its clock on the first input. Let the incoming dribbling
// shoe land before the planted foot steps to the thrower's new stance.
export function createSendSupport(b:Body){
  const feet=sides.map(()=>({from:v(),land:v(),heading:0,pitch:0,lift:0,latched:false}));
  const axis=v(),point=v();
  let ready=false,age=1,post=0,back=false,braking=false;
  return (pose:Pose,origin:Vector3,dt:number,walking:boolean,passing:boolean,slowing:boolean)=>{
    if(!passing){
      age=1;
      // A hard check can finish its last dribble below the running band.
      // Keep the loaded shoe if the throwing stance would skip a step.
      ready=walking||slowing;
      braking=slowing&&!walking;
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
      const move=sides.some((side,i)=>point.copy(pose[legJoint(side)+2].at).add(origin).distanceTo(feet[i].from)*b.unit>(braking?.25:.12));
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
  const leg=hipY-ankleY;
  const feet=sides.map(()=>({point:v(),delta:v(),base:v(),travel:v(),p:0,a:0,low:0,fromYaw:0,fromPitch:0,fromLift:0,mode:rest,pushOff:false,drive:false,boardPush:false,rush:0,span:.137,rollTime:.109,count:0,load:-1,t:1}));
  const axis=v(),at=v(),dest=v();
  // A hard shoulder can carry a defender backwards while the intended
  // velocity is close to zero. Alternate short braking steps on measured
  // floor travel. A planted guard without displacement keeps the normal pins.
  const previous=v(),motion=v(),widthAxis=v(),takeoff=v();
  let free=-1,time=0,landing=false,finish=false,pickup=0,heading=0;
  let live=false,measured=false,before=-1,lastSpeed=0;
  return (pose:Pose,origin:Vector3,dt:number,enabled:boolean,action:number,guard:boolean,speed:number,bearing:number,shared=true,rebound=false,pressure=false)=>{
    if(!enabled||dt<=0||dt>.05){live=false;return;}
    motion.subVectors(origin,previous).setY(0).multiplyScalar(1/dt);
    previous.copy(origin);
    const displaced=motion.length()*b.unit;
    const defending=guard&&(action===A.DenyStance||action===A.GuardStance||action===A.Closeout||
      action===A.Idle||action===A.Walk);
    const pushed=action===A.Idle&&pressure&&!guard;
    if(!live||!defending&&!pushed)free=-1;
    if(free<0&&live&&pushed&&before===A.Idle&&feet.some(f=>f.count>1)&&displaced>1.95&&displaced<9&&
        (displaced>3.5||feet.every(f=>f.t>=1&&dest.subVectors(origin,f.point).dot(motion)*b.unit*b.unit>.235*displaced))){
      free=dest.subVectors(feet[0].point,feet[1].point).dot(motion)<0?0:1;
      landing=finish=false;time=0;
    }
    if(free<0&&live&&defending&&speed<2&&displaced>4.45&&displaced<9){
      widthAxis.subVectors(pose[Joint.LThigh].at,pose[Joint.RThigh].at).setY(0).normalize();
      const retreat=motion.x*widthAxis.z-motion.z*widthAxis.x;
      if(retreat*b.unit>3.1){
        free=dest.subVectors(feet[0].point,feet[1].point).dot(motion)<0?0:1;
        landing=finish=false;time=0;
      }
    }
    if(free>=0){
      if(time===0){
        const foot=feet[free];
        takeoff.copy(foot.point);pickup=foot.low;heading=foot.a;
      }
      time+=dt;
      if(displaced<2.21)landing=true;
      const stride=pushed?.083:.099;
      const u=clamp(time/(finish?.137:stride)),arc=Math.sin(Math.PI*u);
      widthAxis.subVectors(pose[Joint.LThigh].at,pose[Joint.RThigh].at).setY(0).normalize();
      for(const [i,side] of sides.entries()){
        const foot=feet[i],j=legJoint(side),hip=pose[j].at,shoe=pose[j+2];
        axis.set(0,0,1).applyQuaternion(shoe.rotation);
        const yaw=Math.atan2(axis.x,axis.z);
        let low=0,pitch=0,turn=foot.a;
        at.copy(foot.point);
        if(free===i){
          const reachTime=(1-u)*stride+(pushed?.018:.039);
          const settle=finish?1:pushed?1-smooth((displaced-1.90)/.55):1-smooth((displaced-1.17)/2.52);
          at.copy(hip).add(origin).addScaledVector(widthAxis,side*.114/b.unit)
            .addScaledVector(motion,reachTime);
          dest.copy(shoe.at).add(origin);
          at.lerp(dest,settle).lerp(takeoff,1-smooth(u));
          pitch=.34*arc;
          low=pickup*(1-u)+4.45*arc*arc;
          turn=heading+wrap(yaw-heading)*smooth(u);
        }else if(finish&&!pushed){
          dest.copy(shoe.at).add(origin);
          at.lerp(dest,smooth(u));
          turn+=wrap(yaw-turn)*.35;
        }
        if(pushed&&free!==i&&!finish){
          const open=smooth((u-.72)/.28)*smooth((displaced-3.2)/2.4);
          at.addScaledVector(motion,open*.008);
          pitch+=open*.26;
        }
        at.sub(origin).y=soleHeight(pitch)+low;
        const rot=yawPitch(turn);
        const ankle=reach(pose,j,hip,at,axis.set(0,0,1).applyQuaternion(rot),
          hipY-kneeY,kneeY-ankleY,v(1).applyQuaternion(rot));
        place(pose,j+2,ankle,yawPitch(turn,pitch));
        at.copy(ankle).add(origin);
        foot.delta.subVectors(at,foot.point);
        foot.point.copy(at);foot.low=low;foot.p=pitch;foot.a=turn;
        foot.count=pushed&&low<.28&&foot.delta.length()*b.unit<.025?foot.count+1:0;foot.mode=rest;foot.t=1;
      }
      if(u>=1){
        free=finish?-1:1-free;
        finish=landing;time=0;
      }
      before=action;lastSpeed=speed;
      return;
    }
    const changed=live&&before!==action;
    const offBalance=action===A.DefenderBite||action===A.StealWhiff;
    const receive=changed&&before===A.CatchBall&&action===A.Dribble;
    // A running catch with two loaded soles already has a toe-off in
    // createDrivePost. Keeping a second plant here pins both legs behind it.
    if(receive&&speed>4&&speed-lastSpeed>2.4&&feet.every(f=>f.low*b.unit<.012))live=false;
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
      // Let the first ordinary stride establish its velocity before
      // treating a moving heel as a sudden loss of support.
      // The rear toe of a running cut already follows an eased roll.
      // Pinning it again locks the knee as the player accelerates.
      const departing=action===A.UltimateTell&&grounded&&speed>3.8&&low>f.low&&
        shift<.245&&dest.subVectors(f.point,origin).dot(motion)*b.unit*b.unit<-.36*displaced;
      const pop=!departing&&(measured||changed||action<A.Jog||action>A.Sprint||shift>.30)&&
        (action!==A.Dribble||receive)&&action!==A.PassChest&&action!==A.PassBounce&&shift>.145&&
        (changed||action===A.CatchBall&&speed<1.25&&grounded||action!==A.CatchBall&&(speed<.4||grounded&&!guard||shift>(guard&&!grounded&&speed<4.5?.2:.30)&&shift>1.45*f.delta.length()*b.unit));
      // Roll off a trailing catch as the receiving long step slows.
      const catchRoll=action===A.CatchBall&&grounded&&f.count>=6&&other.low>4&&
        speed>3.2&&speed<5.1&&lastSpeed-speed>.07&&f.point.distanceToSquared(dest.copy(hip).add(origin))>(leg*0.956)**2;
      const carry=action===A.Dribble&&speed>1.26&&speed<2.55&&f.low<.23&&low<.56&&shift>.019&&(other.low>.55||low<.36&&shift>.053);
      const start=action===A.Dribble&&f.count>2&&speed<2.45&&grounded&&other.low<.50&&shift>.079;
      // A flat, loaded shoe can begin the drive before reaching a jog.
      // Keep its heel roll continuous as the player gains speed.
      const accelerating=guard&&speed>1.04&&speed<2.65&&speed-lastSpeed>.09&&f.count>=6&&low<.22;
      const driving=accelerating||speed>1.9&&speed<(f.mode===anchor?3.72:2.68)&&speed-lastSpeed>.061&&f.count>2;
      const roll=f.count>=2&&guard&&speed>1&&speed<4.6&&grounded&&low<.42&&shift>(driving?.023:.034)&&other.low>.67;
      const slowing=lastSpeed-speed>.05&&speed>.72&&speed<3.1;
      // Brake over the grounded forefoot as the hips travel past.
      const slowingRoll=speed<4.2&&lastSpeed-speed>.081&&shift>.034&&low<=.26;
      const tipping=(slowing&&low>.26||slowingRoll)&&grounded&&f.p>.21&&other.low>.38&&action!==A.Dribble;
      const lifting=grounded&&f.count>=2&&low>.45&&shift>.056;
      const tap=lifting&&!guard&&action===A.Walk&&speed<1.28&&other.low>.65&&
        f.point.distanceToSquared(dest.copy(hip).add(origin))<(leg*1.005)**2||
        guard&&speed<3.95&&grounded&&(f.count>=2||slowing&&other.low>.36)&&f.p<.12&&shift>.047&&shift<.147&&low>.55&&low<1.1&&(other.low>1.36||slowing&&other.low>.36);
      // Give the other shoe its full recovery. The first heel can arrive
      // while a toe-off, a short pivot or the old support is still rolling.
      const opening=other.mode===anchor&&other.t>=.216&&other.t<1;
      const unseat=turn||tap||f.count>=2&&shift>.056||low>.28||f.mode===anchor&&f.t<1;
      const needsPost=f.p<.45&&(other.mode===pivotStep&&other.t<.19||speed<.96&&unseat&&(other.low>.39||opening));
      const pin=(guard||action===A.Swipe&&lifting)&&grounded&&(f.mode!==anchor||f.t>.218)&&(speed<1.28&&needsPost||
        speed<2.82&&speed>1.5&&f.count>=1&&low>.34&&f.p<.11&&other.t<1&&other.pushOff&&other.low>.38);
      const post=shared&&!guard&&speed<1.2&&action===A.Walk&&grounded&&low>.33&&shift<.037&&other.low>.35;
      // A missed reach or wrong-foot reaction inherits the outgoing
      // support. Carry just that handoff into the authored reaction.
      const transfer=changed&&(shift>.09||Math.abs(wrap(yaw-f.a))>.39)||action===A.StealWhiff&&f.t>=1&&
        grounded&&f.count>=2&&other.low>.6&&low>.38&&shift>.06;
      const catchFoot=grounded&&other.low>.6;
      const rockTime=lastSpeed-speed>.12||speed>3.8?.063:.109;
      if(live&&(offBalance?transfer:pin||(f.t>=1||f.mode===flight)&&(tipping||tap)||receive&&pop||f.t>=1&&(turn||pop||roll||post||carry||start||catchRoll))){
        f.mode=offBalance?(catchFoot?toeOff:flight):pin?anchor:catchRoll?redirect:tipping||tap?toeOff:start?flight:carry?redirect:turn?pivotStep:post?settle:pop?grounded&&(speed<1.25||changed&&speed<3.05||other.low<.48)?plant:flight:toeOff;
        f.rollTime=catchRoll?0.129:rockTime;
        f.drive=accelerating&&roll;
        f.pushOff=catchRoll||tipping||tap||offBalance&&f.mode===toeOff;f.rush=0;
        f.load=catchRoll?dt:-1;
        if(catchRoll)f.span=0.18;
        f.t=0;f.base.copy(f.point);f.travel.copy(f.delta);f.fromYaw=f.a;f.fromPitch=f.p;f.fromLift=pin||tipping||tap?0:f.low;
      }
      // A defender tracking a live shot can turn from a shuffle into a
      // chase. Push off before the moving pelvis passes the loaded foot.
      if(!rebound||f.mode!==toeOff||f.t>=.081||f.load<0)f.boardPush=false;
      if(rebound&&grounded&&speed>1.78&&shift>.072&&other.low*b.unit<.049&&
          f.t<1&&(f.mode===anchor||f.mode===toeOff&&f.load<0)){
        axis.subVectors(pose[Joint.LThigh].at,pose[Joint.RThigh].at).setY(0).normalize();
        const width=side*dest.subVectors(f.point,origin).sub(pose[Joint.Hip].at).dot(axis)*b.unit;
        if(width<.155-.175*smooth((shift-.26)/.22)&&side*dest.subVectors(at,f.point).dot(axis)>0){
          f.mode=toeOff;f.pushOff=true;f.load=dt;f.t=0;f.boardPush=true;
          f.fromPitch=f.p;f.fromYaw=f.a;f.fromLift=f.low;
          f.base.copy(f.point);f.rollTime=.088;f.span=.126+.102*smooth((shift-.28)/.31);
        }
      }
      // As the other heel rolls, receive the weight on the closing shoe.
      // A low shuffle would otherwise keep gliding under both hips.
      if(rebound&&other.mode===toeOff&&other.t>0&&other.t<.081&&other.boardPush&&
          f.t>=1&&speed>1.78&&low>0&&low*b.unit<.037&&(f.low-low)*b.unit>.002&&
          other.low*b.unit>.012&&shift>.035&&shift<.103){
        f.mode=plant;f.pushOff=false;f.load=-1;f.t=0;
        f.fromPitch=pitch;f.fromYaw=yaw;f.fromLift=0;f.base.copy(at);
      }
      // A loaded shuffle can become a chase while the opposite sole
      // is still high. Roll from the actual post before the knee locks.
      const far=(f.mode===anchor||f.mode===toeOff)&&f.point.distanceToSquared(dest.copy(hip).add(origin))>(leg*.95)**2;
      const chase=speed>1.24&&speed-lastSpeed>0.064&&shift>0.175&&other.low<.42&&f.t>.04;
      if(f.mode===anchor&&f.t<1&&grounded&&(chase||guard&&speed>.7&&(speed<2.4&&low<.52&&other.low>.34||far&&speed<3.75)&&
         Math.hypot(f.base.x-origin.x-hip.x,f.base.z-origin.z-hip.z)>leg*.54)){
        f.rollTime=rockTime;
        f.mode=toeOff;f.pushOff=true;f.load=-1;f.t=0;
        f.fromPitch=f.p;f.fromYaw=f.a;f.fromLift=f.low;
        f.base.copy(f.point);
      }
      // Turn-and-go. A slow pivot needs the full arc. A chase must put
      // the first shoe down in time to drive through it. Speed up only
      // the remaining swing, keeping the prior angle and support.
      if(f.mode===pivotStep&&f.t<.205&&speed-lastSpeed>.075&&speed>1.05&&
        action>=A.Walk&&action<=A.Sprint)f.t=Math.min(.215,f.t+dt*.56*smooth((speed-1.05)/.98));
      // Catch a shoulder check on the arriving shoe. The trailing
      // foot is already rolling and cannot carry the full lateral shift.
      if(live&&guard&&action===A.Contest&&displaced>5.1&&speed<2.6&&
          other.mode===toeOff&&other.t<.145&&other.pushOff&&
          f.t>=1&&f.low*b.unit<.05&&shift>.116){
        f.mode=plant;f.t=0;f.load=-1;
        f.base.copy(f.point).addScaledVector(motion,.017);
        f.fromPitch=f.p;f.fromYaw=f.a;f.fromLift=0;
      }
      const postYaw=yaw;
      const adjust=f.t<1;
      if(adjust){
        f.t+=dt;
        const onBall=f.mode===redirect,rolling=f.mode===toeOff||onBall,stopped=f.mode===pivotStep,stepping=f.mode===plant;
        const elapsed=f.t,turnOut=rolling&&(onBall||!f.pushOff&&!f.drive&&speed<2.65);
        const extension=Math.hypot(f.base.x-origin.x-hip.x,f.base.z-origin.z-hip.z)/(hipY-ankleY);
        if(rolling&&f.load<0){
          const slowGuard=!onBall&&guard&&speed<2.65;
          // Pick the recovery time at release and keep it through the swing.
          f.span=offBalance?.126:f.pushOff&&guard&&speed<3.45?.18:guard&&speed>3.45?.113:.137;
          const planted=other.low<.34;
          // A lateral collision carries the hips past the trailing toe
          // faster than the intended running speed. Release with the shove.
          if(guard&&action===A.Contest&&f.pushOff&&shift>.45&&extension>.52&&displaced>3.3){
            f.load=elapsed;
            f.span=.176;
          }else if(f.pushOff){
            const screening=slowGuard&&(action===A.ScreenOver||action===A.ScreenUnder);
            const chase=guard&&speed>1.95&&elapsed>.026&&far&&(shift>.32&&extension>.55||speed>4);
            if(offBalance&&elapsed>0.09||chase||(planted&&elapsed>(speed>3.8?.014:.042))||extension>(slowGuard?.90:.75)||elapsed>(screening?.325:.225))f.load=elapsed;
          }else if(extension>(onBall?.56:guard&&!slowGuard?.554:.684)||elapsed>(slowGuard?.36:.235)||
            (slowGuard?low>1.3&&planted:low>(onBall?.52:.30)))f.load=elapsed;
        }
        // Extend a loaded post only before it releases. Slowing down in
        // mid-swing must never pull the shoe back to a previous plant.
        if(f.mode===anchor&&elapsed-dt<=Math.max(.242,f.load)+.0001&&(guard||speed<1.28)&&
           speed<1.92&&other.low>.35&&extension<.68&&elapsed<.465)f.load=elapsed;
        // Keep the loaded post through the screen. The moment the player
        // accelerates away, let the other shoe land before its next push.
        if(f.mode===anchor&&guard&&speed>1.7&&speed-lastSpeed>.064)f.rush=Math.min(1,f.rush+2*dt);
        const hold=f.mode===anchor?mix(Math.max(.242,f.load),.137,f.rush):f.mode===settle?.123:stepping?Math.max(.145,f.load):rolling?f.load<0?elapsed:f.load-dt:0;
        const span=f.mode===collect?.256:stopped?.236:f.mode===anchor?mix(.216,.114,f.rush):rolling?f.span:stepping?f.load>0?.205:.149:.115;
        const age=clamp((elapsed-hold)/span),travel=smooth(age),arc=Math.sin(Math.PI*age);
        // A defender can turn past half a circle while the heel rolls.
        // Follow the last toe heading so the knee keeps turning with it.
        let turn=wrap(yaw-f.fromYaw);
        if(guard&&f.mode===toeOff)turn+=tau*Math.round((f.a-f.fromYaw-turn)/tau);
        const aim=f.fromYaw+turn*(rolling?mix(travel,smooth(elapsed/.185),.63):travel);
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
          const progress=rolling?smooth(elapsed/(f.pushOff?f.rollTime:.156)):0;
          const catchStep=onBall&&f.pushOff&&action===A.CatchBall;
          const a=mix(f.fromPitch,catchStep?0.67:turnOut?.32:.965,progress);
          dest.copy(f.base);
          if(rolling){
            dest.addScaledVector(axis.set(Math.sin(f.fromYaw),0,Math.cos(f.fromYaw)),
              7.14*(Math.cos(f.fromPitch)-Math.cos(a))+ankleY*(Math.sin(a)-Math.sin(f.fromPitch)));
          }else if(!stepping&&f.mode!==settle&&f.mode!==anchor)dest.addScaledVector(f.travel,(1-Math.exp(-elapsed*22))/(dt*22));
          at.lerp(dest,1-travel);
          pitch=mix(a,pitch,catchStep?smooth((age-.44)/.56):travel);
          // On a wrong-foot reaction, the grounded foot rolls while
          // the opposite one is still up. Respect the next actual lift.
          const planted=action===A.DefenderBite&&other.low>.5&&(f.fromLift<.38&&low<1.1||f.fromLift<2.8&&low<.38);
          low=planted?0:mix(f.fromLift,low,catchStep?smooth((age-.60)/.39):travel)+(stepping||f.mode===settle||f.mode===anchor?2.35:onBall?0:rolling?1.64:.45)*arc;
          // An interrupted drive collects the leading foot over the
          // stationary shoe. Give the instep room to come back under us.
          if(f.mode===flight&&action===A.Dribble&&f.fromLift<.5&&speed<1.75&&other.low<.5){
            const tuck=smooth((f.base.distanceTo(at)*b.unit/Math.max(.08,travel)-.115)/.205);
            low=Math.max(low,(.44+2.54*tuck)*arc);
            pitch+=.16*tuck*arc;
          }
          if(catchStep)low=Math.max(low,.85*smooth((age-.29)/.15)*(1-smooth((age-.76)/.19)));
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
      // Carry a loaded swivel through a change of support. If an active
      // plant becomes an anchor, use the actual ankle heading as the start.
      if(guard&&adjust&&(f.mode===plant||f.mode===anchor)&&grounded&&low<.52){
        yaw=f.a+clamp(wrap(postYaw-f.a),-dt*7.7,dt*7.7);
        if(f.mode===plant)f.fromYaw=yaw;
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
      // As the heel comes up, gather the rear foot toward the hip
      // before the remaining reach runs out and snaps the knee straight.
      if(adjust&&(f.mode===toeOff||f.mode===redirect&&action===A.CatchBall)&&f.pushOff){
        const rise=hip.y-soleHeight(pitch)-low;
        const radius=Math.sqrt(Math.max(0,(leg*.99)**2-rise*rise));
        const dx=at.x-hip.x-origin.x,dz=at.z-hip.z-origin.z,distance=Math.hypot(dx,dz);
        if(distance>radius){
          const give=Math.min((distance-radius)/distance,.15);
          at.x-=dx*give;at.z-=dz*give;
        }
      }
      // When the heel trails a forward push, roll from the actual toe
      // before the leg straightens. Ease into the normal airborne curve.
      const drive=live&&action===A.Dribble&&(!adjust||f.mode===redirect)&&Math.cos(bearing)>.82&&speed>1.42;
      const rollingCatch=live&&action===A.CatchBall&&f.mode===flight&&f.fromPitch>.2&&f.t<.145&&speed>3;
      let rock=false;
      if(drive||rollingCatch){
        axis.set(Math.sin(yaw),0,Math.cos(yaw));
        const back=dest.copy(hip).add(origin).sub(at).dot(axis)/leg;
        const angle=rollingCatch?smooth((f.t-.018)/.112)*smooth((back-.14)/.24):
          smooth((back-.42)/.235)*smooth((speed-1.42)/1.33)*smooth((dest.length()/leg-.86)/.116);
        const tilt=angle*Math.max(0,(rollingCatch?.57:.62)-pitch);
        if(tilt){
          const next=pitch+tilt;
          at.addScaledVector(axis,7.14*(Math.cos(pitch)-Math.cos(next))+ankleY*(Math.sin(next)-Math.sin(pitch)));
          if(drive){
            const release=angle*smooth(low/4.5);
            at.addScaledVector(axis,4.2*release);
            // Fold through the airborne pass, easing out of the high
            // trailing position as the heel comes underneath the hip.
            low*=1-.42*release;
            low+=.76*release*Math.max(0,f.low-low);
          }
          pitch=next;
          rock=true;
        }
      }
      // Stay low as the rear shoe slides into place under the stopped
      // hip. A late change of stance should not start another hop.
      if(guard&&action===A.Contest&&displaced<.08&&f.mode===toeOff&&
          other.mode===plant&&other.t<.15&&f.low*b.unit<.02&&shift>.075){
        at.lerp(f.point,.35);
        low=Math.min(low,.016/b.unit);rock=true;
      }
      if(adjust||pivot||skim||fold||rock){
        at.sub(origin).y=soleHeight(pitch)+low;
        const rotation=yawPitch(yaw);
        const ankle=reach(pose,j,hip,at,axis.set(0,0,1).applyQuaternion(rotation),
          hipY-kneeY,kneeY-ankleY,v(1).applyQuaternion(rotation));
        place(pose,j+2,ankle,yawPitch(yaw,pitch));at.copy(ankle).add(origin);
      }
      f.count=low<.28&&shift<.025?f.count+1:0;
      // Resume with a fresh foot position after an untracked action.
      // Only consecutive samples can supply the next swing velocity.
      if(live)f.delta.subVectors(at,f.point);
      else f.delta.setScalar(0);
      f.point.copy(at);f.low=low;f.p=pitch;f.a=yaw;
    }
    measured=live;live=true;before=action;lastSpeed=speed;
  }
}

// A hard brake is visible before velocity changes sign. Reach with the
// airborne foot, keep that spot in court space and turn over it on exit.
// Use the incoming direction even when the player is facing the basket.
export function createBrakeStep(b:Body){
  const incoming=v(),line=v(),mark=v(),last=v(),target=v(),axis=v();
  let prior=0,age=1,leg=0,turn=0,stopDistance=0;
  function load(speed:number,travel:number,dt:number,enabled:boolean){
    if(!enabled||dt<=0||dt>.05){prior=0;age=1;return 0;}
    age+=dt;
    const deceleration=(prior-speed)/dt;
    // A top-speed reversal can take more than a full step to stop.
    // Save the long plant for the last airborne shoe before the stop.
    if(age>.62&&prior>2.6&&speed<3.55&&deceleration>9){
      age=0;line.copy(incoming);leg=0;turn=0;
      stopDistance=clamp(speed*speed/(2*deceleration*b.unit),5,23);
    }
    prior=speed;
    incoming.set(Math.sin(travel),0,Math.cos(travel));
    if(age>=.62)return 0;
    turn=Math.max(turn,smooth((-incoming.dot(line)-.2)/.65)*smooth(speed/.85));
    return smooth(age/.111)*(1-smooth((age-.19)/.23));
  }
  function body(hip:Vector3,chest:Pose[number]['rotation'],weight:number){
    if(!weight&&(!turn||age>=.61))return;
    hip.addScaledVector(line,-3.25*weight);
    axis.set(line.z,0,-line.x);
    const exit=turn*(1-smooth((age-.40)/.21));
    chest.premultiply(yawPitch(0).setFromAxisAngle(axis,-.21*weight-.54*exit));
  }
  function plant(pose:Pose,origin:Vector3){
    if(age>=.405)return;
    if(!leg){
      const left=pose[Joint.LFoot],right=pose[Joint.RFoot];
      const clear=(shoe:typeof left)=>{
        axis.set(0,0,1).applyQuaternion(shoe.rotation);
        return shoe.at.y-soleHeight(-Math.asin(clamp(axis.y,-1,1)))>.85;
      };
      if(!clear(left)&&!clear(right)){
        if(age>.07)age=1;
        return;
      }
      leg=clear(left)&&(!clear(right)||left.at.dot(line)>right.at.dot(line))?Joint.LThigh:Joint.RThigh;
      const shoe=pose[leg+2];
      mark.copy(shoe.at);
      mark.addScaledVector(line,clamp(26+stopDistance-mark.dot(line),0,68)).add(origin);
    }
    const shoe=pose[leg+2],hip=pose[leg].at;
    axis.set(0,0,1).applyQuaternion(shoe.rotation);
    const yaw=Math.atan2(axis.x,axis.z);
    const release=smooth((age-.236)/.169),reachOut=smooth(age/.165);
    const weight=reachOut*(1-release);
    const pitch=mix(-Math.asin(clamp(axis.y,-1,1)),-.14*(1-smooth((age-.085)/.07)),weight);
    target.subVectors(mark,origin);
    target.y=soleHeight(pitch);
    target.lerp(shoe.at,1-weight);
    target.y+=3.4*Math.sin(Math.PI*release)+2.1*Math.sin(Math.PI*reachOut);
    // Limit the split without forcing the planted shoe above the floor.
    last.subVectors(target,hip).setY(0);
    const room=Math.sqrt(Math.max(0,(hipY-ankleY-.04)**2-(hip.y-target.y)**2));
    if(last.length()>room)target.addScaledVector(last,room/last.length()-1);
    const rot=yawPitch(yaw);
    const foot=reach(pose,leg,hip,target,axis.set(0,0,1).applyQuaternion(rot),
      hipY-kneeY,kneeY-ankleY,v(1).applyQuaternion(rot));
    place(pose,leg+2,foot,yawPitch(yaw,pitch));
  }
  return {load,body,plant};
}

// The first drive can replace a catch or a planted turn before the ordinary
// stride sees it. Push over the last visible toe, then recover into the
// incoming step without resetting the stride clock or the receiving arm.
export function createDrivePost(b:Body){
  const feet=sides.map(()=>({point:v(),start:v(),delta:v(),low:0,yaw:0,pitch:0,from:0,angle:0,swing:false,burst:false,release:0,age:1}));
  const axis=v(),at=v(),tmp=v(),previous=v(),travelAxis=v();
  const toe=(angle:number)=>7.14*Math.cos(angle)-ankleY*Math.sin(angle);
  let last=-1,prior=0,open=false;
  return (pose:Pose,origin:Vector3,dt:number,eligible:boolean,a:number,speed:number,travel:boolean)=>{
    if(!eligible||dt<=0||dt>.05){last=-1;return;}
    const launch=a===A.Dribble&&last===A.CatchBall&&speed>4&&speed>prior+2.4;
    const push=launch&&feet.every(f=>f.low*b.unit<.012);
    if(push)travelAxis.subVectors(origin,previous).setY(0).normalize();
    const leadFoot=push&&tmp.subVectors(feet[0].point,feet[1].point).dot(travelAxis)>0?0:1;
    previous.copy(origin);
    const resume=a===A.Dribble&&last===a&&travel&&!open&&speed>3.5;
    const lob=a===A.Dunk_AlleyOop&&last>=A.Jog&&last<=A.Sprint&&speed>3;
    for(let i=0;i<2;i++){
      const f=feet[i],j=legJoint(sides[i]),ankle=pose[j+2];
      at.copy(ankle.at).add(origin);
      axis.set(0,0,1).applyQuaternion(ankle.rotation);
      const yaw=Math.atan2(axis.x,axis.z),pitch=-Math.asin(clamp(axis.y,-1,1));
      const low=ankle.at.y-soleHeight(pitch);
      if(last!==a)f.age=1;
      if(push){
        f.release=i===leadFoot?1:-1;
        f.age=0;f.from=f.pitch;f.angle=f.yaw;f.start.copy(f.point);
      }else if(launch||resume||lob){
        axis.set(Math.sin(f.yaw),0,Math.cos(f.yaw));
        const shift=tmp.subVectors(at,f.point).setY(0);
        const planted=f.low*b.unit<.012&&low*b.unit<.035;
        // A receiver may be drawing in one leg while the drive starts.
        // Keep that leg moving independently of the loaded toe.
        const swing=launch&&!planted&&f.low*b.unit>.018&&shift.length()*b.unit>.25;
        if(swing||planted&&(launch||lob&&shift.length()*b.unit>.082||resume&&shift.dot(axis)*b.unit<-.064)){
          f.release=0;
          f.age=0;f.from=f.pitch;f.angle=f.yaw;f.swing=swing;f.burst=launch&&!swing;
          if(swing)f.start.copy(f.point).add(f.delta).sub(at).setY(0);
          else f.start.copy(f.point).addScaledVector(axis,toe(f.pitch));
        }
      }
      f.age+=dt;
      if(f.release&&f.age<.16){
        const lead=f.release>0;
        const up=lead?smooth((f.age-.032)/.116):smooth(f.age/.112);
        const spin=lead?smooth((f.age-.022)/.124):smooth(f.age/.113);
        const y=f.angle+wrap(yaw-f.angle)*spin;
        const roll=smooth(f.age/(lead?.092:.065))*(1-up);
        const p=mix(f.from,pitch,up)+(lead?.47:.77)*roll;
        const from=tmp.copy(f.start).addScaledVector(axis.set(Math.sin(f.angle),0,Math.cos(f.angle)),toe(f.from)-toe(p));
        at.lerp(from,1-up);
        const lift=lead?low*up+3.25*Math.sin(Math.PI*up):low*smooth(f.age/.070);
        at.sub(origin).y=soleHeight(p)+lift;
        const rot=yawPitch(y);
        const foot=reach(pose,j,pose[j].at,at,axis.set(0,0,1).applyQuaternion(rot),
          hipY-kneeY,kneeY-ankleY,v(1).applyQuaternion(rot));
        place(pose,j+2,foot,yawPitch(y,p));
        at.copy(foot).add(origin);
      }else if(f.age<.16){
        const rise=f.age,relay=a===A.Dunk_AlleyOop;
        const roll=f.burst?smooth(rise/.063):smooth((rise-.01)/.078);
        const release=f.swing?.015:relay?.049:.062;
        const weight=1-smooth((rise-release)/(.16-release));
        const y=yaw+weight*wrap(f.angle-yaw);
        const p=mix(pitch,f.swing?mix(f.from,pitch,roll):mix(f.from,Math.max(f.from,.63),roll),weight);
        if(f.swing)at.addScaledVector(f.start,weight);
        else {
          tmp.copy(f.start).addScaledVector(axis.set(Math.sin(y),0,Math.cos(y)),-toe(p)).sub(at).setY(0);
          // A sprinting receiver has less ground time before the next
          // stride. Let the raised heel follow once the hip moves past.
          if(f.burst)tmp.clampLength(0,.24/b.unit);
          at.addScaledVector(tmp,weight);
        }
        const lift=f.swing?low+3.5*Math.sin(Math.PI*weight):
          f.burst?low+4.6*smooth((rise-.031)/.044)*weight:low*(1-weight);
        at.sub(origin).y=soleHeight(p)+lift;
        const rot=yawPitch(y);
        const foot=reach(pose,j,pose[j].at,at,axis.set(0,0,1).applyQuaternion(rot),
          hipY-kneeY,kneeY-ankleY,v(1).applyQuaternion(rot));
        place(pose,j+2,foot,yawPitch(y,p));
        at.copy(foot).add(origin);
      }
      if(last<0)f.delta.set(0,0,0);
      else f.delta.subVectors(at,f.point).clampLength(0,.11/b.unit);
      f.point.copy(at);f.low=low;f.pitch=pitch;f.yaw=yaw;
    }
    last=a;prior=speed;open=travel;
  };
}

// Load on the acceleration beat, then sustain the line at cruising speed.
// Heading is relative to travel so a retreat never inherits a forward dive.
export function createForwardDrive(){
  let previous=0,load=0,start=0,press=0;
  const result={thrust:0,surge:0};
  return (speed:number,alignment:number,dt:number,active:boolean,sprinting:boolean,phase:number,planted:boolean)=>{
    const acceleration=(speed-previous)/Math.max(.001,dt);
    previous=speed;
    if(!active||dt<=0||dt>.05){
      start=phase;
      result.thrust=result.surge=load=press=0;
      return result;
    }
    const launch=smooth((acceleration-2)/6)*smooth((speed-.1)/.95);
    const stride=smooth((speed-3.1)/1.75);
    const forward=smooth((alignment-.42)/.42)*smooth((acceleration+6)/5);
    const target=Math.max(sprinting?launch:0,stride)*forward;
    if(!load)press=0;
    load+=clamp(target-load,-dt*7,dt*3.25);
    if(load<.001)load=0;
    // One half-cycle per footfall. Rise with the distance clock so a
    // longer stride does not run out of the launch at the smaller cadence.
    // Keep leg timing independent of the longer shoulder transfer.
    if(!press)start=phase;
    if(load&&(press||planted))press=clamp(press+dt*1.625);
    const steps=clamp((phase-start)/Math.PI/5);
    result.thrust=smooth(load);
    // Start from the ready stance. A negative correction cancels
    // the underlying run pose while the lead leg is still in the air.
    // A short impulse as the loaded knee passes the shoe, followed
    // by the longer shoulder transfer. Never anticipate the plant.
    const impulse=.16*smooth(press/.14)*(1-smooth((press-.14)/.30));
    result.surge=load?mix(-.35,1-steps,smooth(press))+impulse:0;
    return result;
  };
}

// TempoChase C2-4. Drive the chest over the pushing foot, following the
// actual run even while the head is still turning to look up the court.
// Keep the stance, support and defender's shuffle in their own solvers.
export function createRunLean(){
  let angle=0,previous=0;
  const axis=v(),turn=yawPitch(0),gaze=yawPitch(0),offset=v();
  return (pose:Pose,speed:number,bearing:number,dt:number,open:boolean,turbo:boolean,room:number,drive:number,surge:number,recover=false)=>{
    const change=(speed-previous)/Math.max(dt,.001);
    previous=speed;
    // A runner can become the closing defender at full speed. Ease the
    // existing lean out without starting a fresh push in the closeout.
    if((!open&&(!recover||!angle))||dt<=0||dt>.05){angle=0;return;}
    if(!angle&&!drive&&(!turbo||change<2.5))return;
    const hip=pose[Joint.Hip].at,head=pose[Joint.Head].at;
    const x=Math.sin(bearing),z=Math.cos(bearing);
    offset.subVectors(head,hip);
    const pitch=Math.atan2(x*offset.x+z*offset.z,offset.y);
    const face=axis.set(0,0,1).applyQuaternion(pose[Joint.Chest].rotation);
    const reach=smooth((x*face.x+z*face.z+.53)/.97);
    const effort=open&&turbo&&!drive?smooth((change-1.4)/8)*smooth((speed-.62)/1.68)*smooth((room-1.1)/.55):0;
    const goal=drive?reach*clamp(.42+.58*surge-pitch,-.45,.77)*
      (surge<0?Math.min(1,drive*5):drive):effort*reach*clamp(.565-pitch,0,.297);
    angle=mix(angle,goal,1-Math.exp(-(drive?42:goal>angle?25:15)*dt));
    if(Math.abs(angle)<.001){angle=0;return;}
    axis.set(z,0,-x);
    turn.setFromAxisAngle(axis,angle);
    gaze.setFromAxisAngle(axis,.18*angle);
    for(let j=Joint.Spine;j<pose.length;++j){
      if(j>=Joint.RThigh&&j<=Joint.RFoot||j>=Joint.LThigh&&j<=Joint.LFoot)continue;
      const joint=pose[j];
      joint.at.sub(hip).applyQuaternion(turn).add(hip);
      joint.rotation.premultiply(j===Joint.Head?gaze:turn);
    }
  };
}
