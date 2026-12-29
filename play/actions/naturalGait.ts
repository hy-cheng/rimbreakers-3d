import { EWebAction as A } from '../../../../src/sim/types';
import type { Vector3 } from 'three';
import { armJoint, armLength, foreLength, ankleY, clamp, hipY, Joint, kneeY, legJoint, mix, smooth, tau, v, wrap } from '../../../../src/render/toon/mesh';
import { rest, place, reach, yawPitch, type Pose } from '../../../../src/render/toon/rig';
import { sides, type Body } from '../../../../src/render/toon/roster';
import { soleHeight } from '../../../../src/render/toon/shoes';

type Step = {cycle:number; legCycle?:number; duty:number; weight:number; post:(i:number,at:Vector3)=>boolean};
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
    releasing:false,follow:0,closeTo:0,beat:0,strike:v(),exit:v(),pinned:false,arriving:false,offset:v(),tipAngle:0,arc:0,swing:0,last:v(),velocity:v(),anchor:v(),start:v(),post:v(),pitch:0,yaw:0,low:0,
    tail:1,lastToe:0,take:v(),catchAt:v(),free:0,rollAge:1,turnAge:1,loaded:false,entryPitch:0,stance:v(),supportYaw:0,stepping:1,land:v(),settle:1,ready:false,
  }));
  const brake=[0,0],swings=[0,0];
  const free=[0,0],goal=v(),axis=v(),pad=v(),lead=v(),at=v();
  let prior=false,age=0,push=1,first=0,old=0;

  const previous=v(),pushLine=v(),sole=v(),landing=v(),drive=v();
  let impulse=0,carryStart=Infinity,joining=false;
  let onRoute=false,acceleration=0;
  let lastCycle=0,lastPhase=0,lastBeat=0,hasCycle=false,opening=5;
  function post(side:number,origin:Vector3,dribble:boolean,offBall:boolean){
    const i=side===1?1:0,f=shoes[i];
    if(!prior)return;
    if(dribble&&push<=.148&&i!==first)return sole.copy(f.stance).sub(origin);
    if(offBall&&f.tail<.21)return sole.copy(f.last).sub(origin);
  }
  function sample(pose:Pose,origin:Vector3,phase:number,duty:number,speed:number,bearing:number,
                  dt:number,init:boolean,moving:boolean,guard:boolean,step:Step|undefined,base:Sole[],dribbling:boolean,sprinting:boolean,cutting:boolean,pressureCut=0,pursue=false,quickened=false){
    for(const f of shoes){f.arc=0;f.swing=-1;}
    if(!moving||init||dt<=0||dt>.05){
      joining=!init&&dt>0&&dt<=.05&&speed>1.2;
      previous.copy(origin);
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
    // Broadcast holds velocity between simulation ticks. Filter the
    // gain in m/s² before shaping the lift, so a half tick with no new
    // velocity doesn't cut the runner's drive in half.
    const gain=clamp((speed-old)/dt,0,32);
    acceleration=prior&&!guard&&!dribbling?mix(acceleration,gain,1-Math.exp(-dt*19)):0;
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
    if(age>.15)joining=false;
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

    // Keep the same foot in flight if a defender takes away space for the
    // open dribble. The arm clock can switch owners mid-step.
    const clock=(step?.cycle??phase/tau)+extra;
    const continued=prior&&shoes.some(f=>f.releasing);
    // A cut can end during the pass of the heels. Carry its recovery
    // timing until both legs have handed back to the regular stride.
    onRoute=quickened||onRoute&&continued;
    const delta=hasCycle&&step?clock-lastCycle:(phase-lastPhase)/tau;
    if(!continued)opening=pursue&&!quickened&&speed<3.5?0:5;
    const quick=1+.22*(1-smooth((opening-1)/3.4));
    const advance=clamp((delta-Math.round(delta))*quick,0,dt*5);
    opening=Math.min(5,opening+2*advance);
    const legCycle=continued?lastBeat+advance:clock;
    lastCycle=clock;lastBeat=legCycle;lastPhase=phase;hasCycle=!!step;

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
        const beat=((step.legCycle??step.cycle)+offset+1)%1;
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

      if((!guard||pursue)&&speed>1.65&&(aligned||pursue)&&prior){
        const swing=step?clamp((((step.legCycle??step.cycle)+offset+1)%1-step.duty)/(1-step.duty)):
          mix(t,swings[i],free[i]);
        const open=dribbling?carry:cutting?free[i]:1;
        // The reference is already driving at a jog. Reach the full
        // shape by 3 m/s and let the distance clock accelerate it.
        const effort=smooth((speed-1.65)/1.35);
        f.swing=swing;
        f.beat=2*((legCycle+offset+1.08)%1);
        f.arc=guard?0:enter*open*aligned*effort*smooth(swing/.16)*(1-smooth((swing-.47)/.39));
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
          const seated=!sprinting&&speed<2.45&&push>=.178&&impulse>0;
          if((seated||push+dt>=.47)&&step&&step.weight>.98&&lift<.22&&f.low<.22&&
             goal.distanceToSquared(at)*b.unit**2>.0036&&step.post(i,goal))impulse=0;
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
  // Load the pelvis with the chest. The ordinary run bob can otherwise
  // lift the head through the entire first push, especially on a tall body.
  // The first push and the rising belt follow the same contact. The
  // ball cycle spans two steps, so it receives half the offset.
  function openingDelay(){return .31*(1-smooth((push-.23)/.75));}
  // CMU 127_08 F84-124 and 35_17 F79-124. The waist sinks just
  // after touchdown and crests during flight. The arm and ball can be
  // half a cycle away, so take the beat from the running shoes.
  let belt=0,priorHeight=0,riseTime=0;
  function compress(pose:Pose,weight:number,carry:boolean,drive:number,dt:number,change=false,grounded=false,riseLimit=0){
    const height=pose[Joint.Hip].at.y;
    const follow=prior&&shoes[0].swing>=0&&dt>0&&dt<=.05?smooth((drive-.36)/.55):0;
    belt=follow&&belt?mix(belt,height,1-Math.exp(-7*dt)):height;
    const beat=shoes[0].beat-openingDelay();
    const load=clamp(height-belt+1.25*Math.cos(tau*(beat-.215)),-2.4,2.4);
    let drop=weight*clamp((height-40)*.40,0,4.4)+follow*load;
    // Enter a new drive, throw or guard stance at the height reached by
    // the last push. A fresh action can start on an upright key.
    if(!grounded||dt<=0||dt>.05)riseTime=0;
    else if(change&&priorHeight){
      const rise=(height-drop-priorHeight)*b.unit;
      if(rise>.046)riseTime=clamp(rise/1.44,.15,.20);
    }
    // Don't bounce up out of the loaded turn as the first running
    // pose arrives. Stay over the driving leg until it pushes through.
    if(grounded&&riseLimit&&priorHeight&&height-drop>priorHeight&&dt>0&&dt<=.05){
      drop=Math.max(drop,height-priorHeight-dt*riseLimit/b.unit);
      riseTime=Math.max(riseTime,.12);
    }
    if(riseTime>0){
      drop=Math.max(drop,height-priorHeight-dt*1.44/b.unit);
      riseTime=Math.max(0,riseTime-dt);
    }
    priorHeight=height-drop;
    if(!drop)return 0;
    for(let j=0;j<pose.length;j++){
      if(j>=Joint.RThigh&&j<=Joint.RFoot||j>=Joint.LThigh&&j<=Joint.LFoot)continue;
      if(!carry||j<=Joint.Head)pose[j].at.y-=drop;
    }
    for(const side of sides){
      const j=legJoint(side),hip=pose[j].at,foot=pose[j+2];
      axis.set(0,0,1).applyQuaternion(foot.rotation).setY(0).normalize();
      pad.subVectors(pose[j+1].at,hip);
      hip.y-=drop;
      reach(pose,j,hip,foot.at,pad,hipY-kneeY,kneeY-ankleY,v(axis.z,0,-axis.x));
    }
    return drop;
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
  // A rip or catch can finish in mid-stride. Enter the alternating cycle
  // at the closest pair of shoes, then advance it by distance as usual.
  const lane=v();
  function matchStep(pose:Pose,origin:Vector3,frontLoad?:number){
    let best=Infinity,shift=0;
    // A single low shoe is a support, even if the opposite heel has
    // barely started rising. Do not lift and land that same foot again.
    for(const side of sides){
      const i=side>0?1:0,f=shoes[i];
      if(frontLoad!==undefined){
        if(f.exit.dot(lane)<shoes[1-i].exit.dot(lane))continue;
      }else if(f.exit.y-origin.y>soleHeight(.19)||shoes[1-i].exit.y-f.exit.y<3)continue;
      const distance=pad.subVectors(f.exit,origin).sub(pose[legJoint(side)].at).dot(lane);
      const strike=frontLoad??clamp((4-distance)*.28/23,0,.28);
      shift=strike-f.beat;
      f.strike.copy(f.exit);
      f.pinned=true;f.arriving=false;
      best=0;
      break;
    }
    // Otherwise fit both airborne shoes together, independent of frame rate.
    for(let k=-16;k<16&&best>0;k++){
      const change=k/16;
      let score=12*change*change;
      for(const side of sides){
        const f=shoes[side>0?1:0],hip=pose[legJoint(side)].at;
        const beat=(f.beat+2+change)%2;
        const distance=pad.subVectors(f.exit,origin).sub(hip).dot(lane);
        const height=f.exit.y-origin.y-soleHeight(arc(beat,3));
        score+=(distance-arc(beat,1))**2+2*(height-arc(beat,2))**2;
      }
      if(score<best){best=score;shift=change;}
    }
    lastBeat+=(shift-2*Math.round(shift/2))*.5;
    for(const f of shoes)f.beat=(f.beat+2+shift)%2;
  }
  function driveStep(pose:Pose,origin:Vector3,weight:number,settle:boolean,dt:number,rip=false,defending=false,sprint=0){
    // At pace the knee has settled even if sprint is still held.
    const accelDrive=smooth((acceleration-1.1)/5.2);
    // A boundary or contact can deflect the root in a single tick.
    // Keep the swing travelling down its lane until the leg can redirect.
    const continuing=shoes.some(f=>f.releasing);
    if(!weight||!prior||!continuing)lane.copy(pushLine);
    else lane.lerp(pushLine,1-Math.exp(-20*dt)).normalize();
    // A rip loads the far shoe before the ball leaves the hand. On a
    // defensive turn that shoe is only just arriving. Let the same leg
    // bear weight while the other one opens up behind it.
    const turning=defending&&!continuing&&weight>0&&old<2.5&&
      shoes.every(f=>(f.exit.y-origin.y-soleHeight(.20))*b.unit<.102);
    if((joining||turning)&&prior&&shoes[0].swing>=0&&pushLine.lengthSq()>.5){
      if(!continuing&&(rip||turning||weight>.04)&&push>=.47)
        matchStep(pose,origin,turning?.04:rip?.14:undefined);
      joining=false;
    }
    for(const side of sides){
      const f=shoes[side>0?1:0],j=legJoint(side),shoe=pose[j+2],hip=pose[j].at;
      // Give the rear foot time to clear after the special first
      // carry plant. Rejoin the arm clock progressively over three steps.
      const leadLeg=(side>0?1:0)===first;
      const delay=openingDelay();
      const beat=(f.beat+2-delay)%2;
      const firstDrive=!leadLeg&&push<.5?smooth((push-.16)/.1)*(1-smooth((push-.26)/.18)):0;
      const t=beat+.085*firstDrive*smooth((2-beat)/.35);
      // Finish one heel recovery when the runner checks. The open
      // walk or carry can still be starting the same leg's swing.
      const ready=prior&&f.swing>=0&&pushLine.lengthSq()>.5;
      const plainRun=!hasCycle&&!onRoute&&opening>=4.9;
      if(!ready||!settle||dt<=0||dt>.05||t<.44||t>1.9||old<2||plainRun)f.follow=0;
      else if(t>.70&&t<1.43&&weight>.32)f.follow=Math.max(f.follow,Math.min(1,weight*2));
      // A cut or closeout can become a jog in mid-step. Continue the
      // loaded leg through toe-off and the opposite leg through landing.
      // A route has a longer return to the ordinary stride than defense.
      if(!ready||!settle||old<2||dt<=0||dt>.05)f.closeTo=0;
      else if((defending||onRoute)&&old>2.65&&weight>.47&&t%1>.13&&t%1<.56){
        if(t<1)f.closeTo=onRoute?1.6:1.04;
        else f.closeTo=onRoute?2.65:2.27;
      }
      const through=f.closeTo>2&&t<.66?t+2:t;
      if(through>=f.closeTo||through<f.closeTo-1.6)f.closeTo=0;
      const chase=smooth((f.closeTo-through)/.41);
      const carry=Math.max(chase,f.follow*(1-smooth(onRoute?(t-1.54)/.36:(t-1.06)/.70)));
      const open=ready&&(weight>0||carry>0);
      if(!open)f.pinned=false;
      const exiting=!open&&settle&&dt>0&&dt<=.05&&f.releasing;
      if(!open&&!exiting){f.exit.copy(shoe.at).add(origin);f.releasing=false;continue;}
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
        const blend=Math.max(carry,Math.min(1,weight*2))*entry;
        if(!blend){f.pinned=false;f.releasing=false;continue;}
        heading=yaw+wrap(Math.atan2(lane.x,lane.z)+side*.06-yaw)*blend;
        // The heel falls before the thigh peaks. At steady speed the
        // ankle is already dropping underneath the knee as it passes.
        // Both corrections vanish before the landing pin takes ownership.
        const fold=sprint*smooth((t-.70)/.30)*(1-smooth((t-1)/.47));
        const sweep=sprint*smooth((t-.96)/.64)*(1-smooth((t-1.60)/.32));
        goal.copy(hip).addScaledVector(lane,arc(t,1)+(2+3*accelDrive)*sweep);
        tip=mix(pitch,arc(t,3)+.08*fold-.09*sweep,blend);
        // A short approach to a cut can place the landing before the
        // normal running arc is fully weighted. Carry that mark through
        // support instead of slowly dragging it back to the run cycle.
        const arriving=t>1.91&&opening<.20&&weight>.035&&old<2.6&&f.exit.y-origin.y<soleHeight(.22)+2.5;
        if(t<.7||t>1.965||arriving||f.pinned&&f.arriving&&t>1.91){
          if(!f.pinned){
            f.arriving=arriving;
            f.strike.copy(goal).add(origin);
            if(arriving)f.strike.copy(f.exit);
            // Sub-frame arrival: avoid stepping back across the strike.
            if(t<.15)f.strike.addScaledVector(lane,Math.max(0,4-arc(t,1))*.68);
            if(leadLeg&&push<.32)f.strike.copy(shoe.at).add(origin);
            f.pinned=true;
          }
          pad.subVectors(f.strike,origin);
          const behind=lead.subVectors(hip,pad).dot(lane);
          pad.addScaledVector(lane,Math.max(0,behind-33));
          // Roll over the forefoot before the ankle leaves the floor.
          if(t<.7)pad.addScaledVector(lane,smooth((t-.21)/.18)*(7.14*(1-Math.cos(tip))+ankleY*Math.sin(tip)));
          goal.lerp(pad,t>1.91?1:1-smooth((t-.395)/.32));
        }else f.pinned=false;
        // At the jog the toe stays down longer before heel recovery.
        // Shorten the time aloft as the runner slows into a plant.
        const slower=1-smooth((old-3.35)/2.05);
        const drop=onRoute?1-smooth((t-1.74)/.14)*(1-smooth((weight-.26)/.27)):1;
        const lift=drop*arc(t,2)*mix(smooth((t-.30)/.34),smooth((t-.375)/.32)*(1-smooth((t-1.59)/.34)),slower);
        goal.y=soleHeight(tip)+lift+3*fold+(4*accelDrive-3)*sweep+
          (leadLeg?3*smooth((push-.265)/.06)*(1-smooth((push-.35)/.12)):0);
        if(f.arriving&&f.pinned)goal.y=mix(shoe.at.y,goal.y,blend);
        else goal.lerp(shoe.at,1-blend);
        // Blend out into the original stop without snapping a trailing
        // foot across the body in the last frames of the handoff.
        if(f.releasing&&dt>0&&dt<=.05){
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
    if(!prior)return false;
    const firstStrike=push>=.178&&push<.26&&shoes[first].low<.6;
    const loaded=push>=.47&&old>.9&&shoes.some(f=>f.low<.65&&f.pitch<.58);
    return firstStrike||loaded||shoes.some(f=>f.pinned&&f.beat<.16);
  }
  function carryBeat(){
    if(prior&&push>.41&&shoes.every(f=>f.releasing&&f.swing>=0))
      return lastBeat+.08-.5*openingDelay();
  }
  return {free,swings,sample,brake,post,roll,toe,compress,finishSwing,driveStep,planted,carryBeat};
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
  let live=false,measured=false,before=-1,lastSpeed=0,released=0;
  return (pose:Pose,origin:Vector3,dt:number,enabled:boolean,action:number,guard:boolean,speed:number,bearing:number,shared=true,rebound=false,pressure=false,freezeStep=false)=>{
    if(!enabled||dt<=0||dt>.05){live=false;return;}
    released=!live?0:before===A.PassChest||before===A.PassBounce ? .35 : Math.max(0,released-dt);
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
      // After a pass, a planted shoe can already be at the limit
      // of the leg while the opposite tread is down. Release into
      // the new line before the waist turns through that leg.
      if(released>.23&&!guard&&live&&f.mode===plant&&!f.t&&action===A.Idle&&speed<.41&&other.low<.53&&f.load<0&&
         Math.hypot(f.base.x-origin.x-hip.x,f.base.z-origin.z-hip.z)>leg*.37){
        f.t=.125;
        other.mode=anchor;other.pushOff=false;other.t=0;other.load=-1;other.rush=0;
        other.base.copy(other.point);other.fromLift=0;other.fromPitch=other.p;other.fromYaw=other.a;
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
      const chase=(guard||!released||f.t>.258)&&speed>1.24&&speed-lastSpeed>0.064&&shift>0.175&&other.low<.42&&f.t>.04;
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
      // A peripheral walker can be rolling off the old post when
      // the block holds the court. Lower the heel under that weight.
      if(freezeStep&&live&&adjust&&f.low<=other.low&&f.low*b.unit<.03&&low*b.unit<.059){
        low=0;rock=true;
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
  let bearingToe=false;
  const history=[v(),v()],tangent=v();
  let sampleDt=0,hasVelocity=false;
  const motion=[v(),v()],poleFrom=v(),kneeGoal=v(),shinAxis=v();
  const entry=v(),start=v(),aim=v(),receipt=v(),acrossAxis=v();
  let incomingStep=false,begin=0,startPitch=0,clearance=0,land=0,landingYaw=0;
  const incoming=v(),line=v(),mark=v(),last=v(),target=v(),axis=v();
  let prior=0,age=1,leg=0,turn=0,stopDistance=0,checking=false;
  function load(speed:number,travel:number,dt:number,enabled:boolean,space=2){
    checking=false;
    // Space can close in the middle of a loaded step. Finish that
    // plant and the accompanying weight transfer on the same clock.
    if(!enabled||dt<=0||dt>.05||space<=1.12&&age>=.62){prior=0;age=1;return 0;}
    age+=dt;
    const deceleration=(prior-speed)/dt;
    checking=age>.62&&speed>=3.55&&deceleration>9;
    // A top-speed reversal can take more than a full step to stop.
    // Save the long plant for the last airborne shoe before the stop.
    if(age>.62&&prior>2.6&&speed<3.55&&deceleration>9){
      age=0;line.copy(incoming);leg=0;turn=0;
      stopDistance=clamp(speed*speed/(2*deceleration*b.unit),5,23);
    }
    incoming.set(Math.sin(travel),0,Math.cos(travel));
    // Cancel an unweighted braking step when a brief check gives way
    // to a renewed push down the same lane.
    if(age>0&&age<.064&&speed>3.35&&speed>prior+dt*2.5&&incoming.dot(line)>.76){
      age=1;leg=0;turn=0;
    }
    prior=speed;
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
  function remember(pose:Pose,origin:Vector3,dt:number,waiting:boolean){
    hasVelocity=sampleDt>0&&waiting&&dt>0&&dt<=.05;
    sampleDt=waiting&&dt>0&&dt<=.05?dt:0;
    if(hasVelocity)for(let i=0;i<2;i++)
      motion[i].copy(pose[(i?Joint.LThigh:Joint.RThigh)+2].at).add(origin).sub(history[i]).multiplyScalar(1/dt);
    if(sampleDt)for(let i=0;i<2;i++)history[i].copy(pose[(i?Joint.LThigh:Joint.RThigh)+2].at).add(origin);
  }
  function plant(pose:Pose,origin:Vector3,facing?:number,waiting=false){
    if(age>=.405||leg<0){incomingStep=false;return;}
    if(!leg||!waiting)incomingStep=false;
    if(!leg&&age===0)entry.copy(origin);
    if(!leg){
      const left=pose[Joint.LFoot],right=pose[Joint.RFoot];
      const clear=(shoe:typeof left)=>{
        axis.set(0,0,1).applyQuaternion(shoe.rotation);
        return shoe.at.y-soleHeight(-Math.asin(clamp(axis.y,-1,1)))>.85;
      };
      // A side stop needs the outside leg. The reaching foot must
      // never cross the loaded one to reach the incoming lane.
      const across=facing===undefined?axis.subVectors(pose[Joint.LThigh].at,pose[Joint.RThigh].at).setY(0).normalize().dot(line):
        line.x*Math.cos(facing)-line.z*Math.sin(facing);
      const stepLeft=across>-.72&&clear(left),stepRight=across<.72&&clear(right);
      if(!stepLeft&&!stepRight){
        if(age>.07)leg=-1;
        return;
      }
      leg=stepLeft&&(!stepRight||left.at.dot(line)>right.at.dot(line))?Joint.LThigh:Joint.RThigh;
      const shoe=pose[leg+2];
      mark.copy(shoe.at);
      mark.addScaledVector(line,clamp(26+stopDistance-mark.dot(line),0,68)).add(origin);
      if(waiting&&facing!==undefined){
        const side=leg===Joint.RThigh?-1:1;
        acrossAxis.set(Math.cos(facing),0,-Math.sin(facing));
        const stop=aim.copy(entry).addScaledVector(line,stopDistance);
        const spread=side*acrossAxis.dot(target.subVectors(mark,stop));
        if(spread < -b.hip && side*across<0){
          // A long running mark crosses beyond the opposite hip. Stay on the
          // receiving side at the predicted stop, leading in facing space. Keep the
          // ordinary mark intact for cancellation.
          start.copy(shoe.at).add(origin);
          axis.set(0,0,1).applyQuaternion(shoe.rotation);
          landingYaw=Math.atan2(axis.x,axis.z);startPitch=-Math.asin(clamp(axis.y,-1,1));
          clearance=shoe.at.y-soleHeight(startPitch);
          receipt.copy(stop).addScaledVector(acrossAxis,side*b.hip).addScaledVector(axis.set(Math.sin(facing),0,Math.cos(facing)),ankleY);
          tangent.setScalar(0);
          if(hasVelocity)tangent.copy(motion[side===1?1:0]).setY(0);
          // Preserve the actual bend plane at acquisition, including an off-axis stride.
          shinAxis.subVectors(shoe.at,pose[leg].at).normalize();
          poleFrom.subVectors(pose[leg+1].at,pose[leg].at);
          poleFrom.addScaledVector(shinAxis,-poleFrom.dot(shinAxis)).normalize();
          begin=age;incomingStep=true;
          const rear=pose[(leg===Joint.RThigh?Joint.LThigh:Joint.RThigh)+2];
          axis.set(0,0,1).applyQuaternion(rear.rotation);
          bearingToe=rear.at.y-soleHeight(-Math.asin(clamp(axis.y,-1,1)))<=.001;
          // Bound stopping time by full brake load and the start of heel roll.
          land=Math.max(.111,Math.min(.165-.07/2,begin+2*stopDistance*b.unit/Math.max(prior,Number.EPSILON)));
        }
      }
    }
    const shoe=pose[leg+2],hip=pose[leg].at;
    axis.set(0,0,1).applyQuaternion(shoe.rotation);
    let yaw=Math.atan2(axis.x,axis.z);
    const release=smooth((age-.236)/.169),reachOut=smooth(age/.165);
    const weight=reachOut*(1-release);
    let pitch=mix(-Math.asin(clamp(axis.y,-1,1)),-.14*(1-smooth((age-.085)/.07)),weight);
    target.subVectors(incomingStep?receipt:mark,origin);
    target.y=soleHeight(pitch);
    target.lerp(shoe.at,1-weight);
    target.y+=3.4*Math.sin(Math.PI*release)+2.1*Math.sin(Math.PI*reachOut);
    if(incomingStep&&waiting&&age>=.236){
      const settled=.5*(soleHeight(-.14)+soleHeight(0))*.14;
      target.addScaledVector(axis.set(Math.sin(landingYaw),0,Math.cos(landingYaw)),settled*weight);
      yaw=landingYaw+wrap(yaw-landingYaw)*release;
    }
    if(incomingStep&&waiting&&age<.236){
      yaw=landingYaw;
      const t=clamp((age-begin)/(land-begin)),w=smooth(t);
      // Where a real loaded rear shoe begins to lift before heel strike,
      // spend that rise rolling over its forefoot. Release as the lead flattens.
      if(bearingToe){
        const j=leg===Joint.RThigh?Joint.LThigh:Joint.RThigh;
        const rear=pose[j+2],root=pose[j].at;
        axis.set(0,0,1).applyQuaternion(rear.rotation);
        const old=-Math.asin(clamp(axis.y,-1,1)),heading=Math.atan2(axis.x,axis.z);
        const gap=rear.at.y-soleHeight(old);
        if(age>=land&&gap<=.001)bearingToe=false;
        if(gap>.001&&old>=0&&age<land+.07){
          const share=1-smooth((age-land)/.07);
          const tip=old+Math.atan2(gap,7.36)*share;
          const sweep=.5*(soleHeight(old)+soleHeight(tip))*(tip-old);
          const rot=yawPitch(heading);
          const at=last.copy(rear.at).addScaledVector(axis.set(0,0,1).applyQuaternion(rot),sweep);
          at.y=soleHeight(tip)+gap*(1-share);
          shinAxis.subVectors(rear.at,root).normalize();
          kneeGoal.subVectors(pose[j+1].at,root);
          kneeGoal.addScaledVector(shinAxis,-kneeGoal.dot(shinAxis)).normalize();
          const joint=reach(pose,j,root,at,kneeGoal,hipY-kneeY,kneeY-ankleY,v(1).applyQuaternion(rot));
          place(pose,j+2,joint,yawPitch(heading,tip));
        }
      }
      const heel=-.14*smooth(t)*(1-smooth((age-land)/.07));
      pitch=startPitch*(1-w)+heel;
      // Accelerate from the incoming tread, carry the middle of the stride
      // at cruise and brake into heel contact. Integrate the two velocity ramps.
      const ramp=.25,travel=t;
      const up=Math.min(travel,ramp),down=Math.max(0,travel-(1-ramp));
      const run=up*up/(2*ramp)+travel-up-down*down/(2*ramp);
      const advance=run/(1-ramp);
      target.lerpVectors(start,receipt,advance).sub(origin);
      target.addScaledVector(tangent,(land-begin)*(up-up*up/(2*ramp)-advance*ramp/2));
      if(t>=1){
        const roll=.5*(soleHeight(-.14)+soleHeight(pitch))*(pitch+.14);
        target.addScaledVector(axis.set(Math.sin(yaw),0,Math.cos(yaw)),roll);
      }
      target.y=soleHeight(pitch)+clearance*(1-w);
    }
    // Limit the split without forcing the planted shoe above the floor.
    last.subVectors(target,hip).setY(0);
    const room=Math.sqrt(Math.max(0,(hipY-ankleY-.04)**2-(hip.y-target.y)**2));
    if(last.length()>room)target.addScaledVector(last,room/last.length()-1);
    const rot=yawPitch(yaw);
    axis.set(0,0,1).applyQuaternion(rot);
    if(incomingStep){
      // Share inward toe yaw with the pelvis as the high knee passes
      // the trunk. Settle back over the instep as the heel rolls flat.
      const inward=axis.dot(acrossAxis);
      const share=.25*(1-smooth((age-land)/.07));
      if(inward*(leg===Joint.RThigh?-1:1)<0)axis.addScaledVector(acrossAxis,-share*inward).normalize();
      axis.lerpVectors(poleFrom,axis,smooth((age-begin)/(land-begin))).normalize();
    }
    const foot=reach(pose,leg,hip,target,axis,
      hipY-kneeY,kneeY-ankleY,v(1).applyQuaternion(rot));
    place(pose,leg+2,foot,yawPitch(yaw,pitch));
  }
  // Only the cross-body receipt owns a leg, through heel roll and up to
  // the start of release. A cancelled pickup returns control immediately.
  return {load,body,plant,remember,checking:()=>checking||age===0,
    receivingLeg:()=>incomingStep&&age<.236?leg:0};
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
  let previous:number|undefined,load=0,start=0,press=0;
  const result={thrust:0,surge:0};
  return (speed:number,alignment:number,dt:number,active:boolean,sprinting:boolean,phase:number,planted:boolean,entry=0,catching=false)=>{
    const acceleration=previous===undefined?0:(speed-previous)/Math.max(.001,dt);
    previous=speed;
    if(!active||dt<=0||dt>.05){
      start=phase;
      result.thrust=result.surge=load=press=0;
      return result;
    }
    const launch=smooth((acceleration-2)/6)*smooth((speed-.1)/.95);
    const stride=smooth((speed-3.1)/1.75);
    const forward=smooth((alignment-.42)/.42)*smooth((acceleration+6)/5);
    const building=sprinting?1:.72*smooth((speed-1.52)/1.52);
    const target=catching?Math.min(load,stride):Math.max(building*launch,stride)*forward;
    if(!load){
      // A crossover or a rip has already loaded a leg. Carry that dip
      // across the change of action instead of standing up to dip again.
      press=target>0&&entry>.42&&planted?.76:0;
      start=phase;
    }
    load+=clamp(target-load,-dt*7,dt*3.25);
    if(load<.001)load=0;
    // One half-cycle per footfall. Rise with the distance clock so a
    // longer stride does not run out of the launch at the smaller cadence.
    // Keep leg timing independent of the longer shoulder transfer.
    if(!press)start=phase;
    if(load&&(press||planted))press=clamp(press+dt*3.05);
    const steps=Math.max(0,(phase-start)/Math.PI);
    // Preserve the loaded first push and blend into a four-step rise.
    // The knees, stride and dribble keep their existing clocks.
    const rise=clamp(mix(steps/5,steps/4,smooth((steps-1.5)/1.5)));
    result.thrust=smooth(load);
    // Start from the ready stance. A negative correction cancels
    // the underlying run pose while the lead leg is still in the air.
    // A short impulse as the loaded knee passes the shoe, followed
    // by the longer shoulder transfer. Never anticipate the plant.
    // MaxPreps F78–102. Drop into the first push, then rise as the
    // short opening steps lengthen. Let the eyes come up ahead of the belt.
    const impulse=.09*smooth(press/.23)*(1-smooth((press-.23)/.42));
    result.surge=load?mix(-.35,.79*(1-rise),smooth(press))+impulse:0;
    return result;
  };
}

// A defender directly in the driving lane makes a ball handler come
// up through the last step. Resolve in the lane, so a defender alongside
// the dribble or behind the shoulder doesn't interrupt a blow-by.
export function drivePressure(forward:number,lateral:number){
  return smooth((1.62-forward)/.79)*smooth((.585-Math.abs(lateral))/.39)*smooth(forward/.4);
}

// TempoChase C2-4. Drive the chest over the pushing foot, following the
// actual run even while the head is still turning to look up the court.
// Keep the stance, support and defender's shuffle in their own solvers.
export function createRunLean(){
  let angle=0,previous=0,traffic=0;
  const axis=v(),turn=yawPitch(0),gaze=yawPitch(0),offset=v();
  return (pose:Pose,speed:number,bearing:number,dt:number,open:boolean,turbo:boolean,room:number,drive:number,surge:number,recover=false,pressure=0,sprint=0,inherited=0)=>{
    const change=(speed-previous)/Math.max(dt,.001);
    previous=speed;
    // A runner can become the closing defender at full speed. Ease the
    // existing lean out without starting a fresh push in the closeout.
    if((!open&&(!recover||!angle))||dt<=0||dt>.05){angle=traffic=0;return;}
    // A collision can turn the velocity sideways in a single tick.
    // Carry the check over that plant as the lane opens again.
    traffic=Math.max(pressure,traffic-5.5*dt);
    if(!angle&&!drive&&(!turbo||change<2.5))return;
    const hip=pose[Joint.Hip].at,head=pose[Joint.Head].at;
    const x=Math.sin(bearing),z=Math.cos(bearing);
    offset.subVectors(head,hip);
    const pitch=Math.atan2(x*offset.x+z*offset.z,offset.y);
    const face=axis.set(0,0,1).applyQuaternion(pose[Joint.Chest].rotation);
    const reach=smooth((x*face.x+z*face.z+.53)/.97);
    const effort=open&&turbo&&!drive?smooth((change-1.4)/8)*smooth((speed-.62)/1.68)*smooth((room-1.1)/.55):0;
    const blend=mix(drive,Math.min(1,drive*5),smooth(-surge/.32));
    const upright=.115*sprint*(1-smooth(surge/.42));
    const free=drive?reach*clamp(.42-upright+.58*surge-pitch,-.45,.77)*blend:effort*reach*clamp(.565-pitch,0,.297);
    // Keep the chest moving over the support while the stride drive
    // blends in. At low speed the sustained run can still be upright.
    const push=open&&turbo?smooth((change-5)/7)*smooth((speed-.24)/1.55)*
      (1-smooth((speed-3.4)/1.4))*smooth((x*face.x+z*face.z-.68)/.24):0;
    const lean=mix(free,Math.max(free,.49-pitch),push);
    const goal=lean>0?lean*(1-traffic):lean;
    angle=mix(angle,goal,1-Math.exp(-(drive?42:goal>angle?25:15)*dt));
    if(Math.abs(angle)<.001){angle=0;return;}
    axis.set(z,0,-x);
    // A grounded check can already contain the last running lean.
    // Decay the full running state but apply only the share still missing.
    const tilt=angle*(1-inherited);
    turn.setFromAxisAngle(axis,tilt);
    gaze.setFromAxisAngle(axis,.18*tilt);
    for(let j=Joint.Spine;j<pose.length;++j){
      if(j>=Joint.RThigh&&j<=Joint.RFoot||j>=Joint.LThigh&&j<=Joint.LFoot)continue;
      const joint=pose[j];
      joint.at.sub(hip).applyQuaternion(turn).add(hip);
      joint.rotation.premultiply(j===Joint.Head?gaze:turn);
    }
  };
}

// As an action takes over, start from the visible shoe. A flat tread
// cannot change marks in one frame. Roll off it and carry the ankle over
// the floor until the incoming pose is within one step of the same foot.
type StrideMotion={
  walkOut?:boolean;
  backdown?:boolean;
  postMark?:Vector3;
  postLanding?:number;
  receivingLeg?:number;
  running:boolean;
  heading:number;
  driving:boolean;
  speed?:number;
  braking?:boolean;
  stepping?:boolean;
  settling?:boolean;
  shuffling?:boolean;
  receiving?:'plant'|'follow'|'rip';
  pivoting?:boolean;
  recovering?:boolean;
  hopping?:boolean;
  setting?:boolean;
  runningFinish?:boolean;
  floater?:boolean;
  crossSupport?:number;
  opening?:boolean;
  catching?:boolean;
  dribbling?:boolean;
  pickup?:boolean;
  throwing?:boolean;
  freeRun?:boolean;
  passFollow?:boolean;
  afterPass?:boolean;
};

export function createStrideTransfer(b:Body){
  const feet=sides.map(()=>({point:v(),pivot:v(),pushing:false,velocity:v(),low:0,yaw:0,pitch:0,ready:false,roll:0,release:0,tuck:0,contact:0,land:0,fall:0,collect:false,quick:false,apart:false,braced:false,lastStep:false}));
  const axis=v(),goal=v(),delta=v(),along=v(),pole=v(),change=v(),width=v();
  // Durations are seconds. Rates here use metres, except for joint angles.
  let gatherTime=0,leadSide=0,alternate=0;
  const flight=.116,clearance=.096,swingSpeed=12.6,swingAccel=325,turnRate=16;
  let remaining=0,pace=0,catchTime=0,front=0,releaseAt=0,hopping=false,landingLate=false;
  let backFoot=-1;
  let passing=false,receivingRun=0,settle=0,post=-1,bearing=0;
  const sends=sides.map(()=>({active:false,stop:false,second:false,delay:0,age:0,span:0,release:0,low:0,pitch:0,yaw:0,from:v(),mark:v(),travel:v()}));
  const headingIn=v(),lastRoot=v();
  const brakeLine=v(),steps=sides.map(()=>({reach:0,posted:false}));
  let stopTime=0;
  function track(f:typeof feet[number],foot:Pose[number],origin:Vector3,dt:number,yaw:number,pitch:number,floor:number){
    if(f.ready)f.velocity.copy(foot.at).add(origin).sub(f.point).multiplyScalar(1/dt);
    else f.velocity.setScalar(0);
    f.fall=f.ready?(f.low-(foot.at.y-floor))*b.unit/dt:0;
    f.ready=true;f.yaw=yaw;f.pitch=pitch;f.low=foot.at.y-floor;f.point.copy(foot.at).add(origin);
  }
  return (pose:Pose,origin:Vector3,dt:number,valid:boolean,motion:StrideMotion)=>{
    const {running,heading,driving,braking=false,speed=0,receiving,stepping=false}=motion;
    if(!valid||dt<=0||dt>.05||!motion.dribbling){
      stopTime=0;
      for(const step of steps){step.reach=0;step.posted=false;}
    }else if(!stopTime&&pace>4.8&&speed>4&&pace-speed>dt*9){
      brakeLine.set(Math.sin(heading),0,Math.cos(heading));
      stopTime=.55;
    }else stopTime=Math.max(0,stopTime-dt);
    // A bump can move the body even as the dribbler slows to a stop.
    // Get the free foot down before that movement pulls the post away.
    const shifted=valid&&dt>0&&dt<=.05&&motion.settling&&speed<.85&&feet.every(f=>f.ready)&&
      Math.hypot(origin.x-lastRoot.x,origin.z-lastRoot.z)*b.unit>dt*2.85;
    lastRoot.copy(origin);
    // On a short feed the game may go straight from the release
    // to idle. Let the airborne shoe finish that step.
    if(!valid||dt<=0||dt>.05||!motion.catching&&!motion.dribbling)receivingRun=0;
    else receivingRun=Math.max(0,receivingRun-dt);
    if(!valid||dt<=0||dt>.05)settle=0;
    else settle=motion.catching&&!motion.opening?.42:motion.dribbling?Math.max(0,settle-dt):0;
    const planting=speed<1.24&&(settle>0||!!motion.dribbling&&feet.some(f=>f.collect&&f.release>0));
    if(!motion.throwing&&!motion.passFollow&&!receivingRun||!valid||dt<=0||dt>.05){
      passing=false;
      for(const send of sends)send.active=send.stop=false;
    }
    // A one-foot floater takes the next step. If the authored
    // takeoff leg has just planted, carry the other knee past it.
    if(!motion.floater||dt<=0||dt>.05)alternate=0;
    else if(motion.runningFinish&&speed>5&&feet.every(f=>f.ready)){
      along.set(Math.sin(heading),0,Math.cos(heading));
      const gap=delta.subVectors(pose[Joint.LFoot].at,pose[Joint.RFoot].at).dot(along)*b.unit;
      const drive=gap>0?1:0;
      if(Math.abs(gap)>.26&&feet[drive].low*b.unit<.011&&feet[1-drive].low*b.unit>.16){
        alternate=.132;
        feet[drive].land=.047;
      }
    }
    if(alternate){
      const w=smooth(alternate/.132);
      along.set(Math.sin(heading),0,Math.cos(heading));
      // Exchange only the fore-and-aft stride and heel roll.
      const r=pose[Joint.RFoot],l=pose[Joint.LFoot];
      change.subVectors(l.at,r.at);
      const ahead=change.dot(along);
      change.set(ahead*along.x,change.y,ahead*along.z).multiplyScalar(w);
      const pitch=(j:typeof r)=>Math.asin(clamp(axis.set(0,0,1).applyQuaternion(j.rotation).y,-1,1));
      const roll=(pitch(l)-pitch(r))*w;
      for(const side of sides){
        const j=legJoint(side),hip=pose[j].at,foot=pose[j+2];
        goal.copy(foot.at).addScaledVector(change,-side);
        axis.set(1,0,0).applyQuaternion(foot.rotation);
        foot.rotation.premultiply(yawPitch(0).setFromAxisAngle(axis,side*roll));
        pole.subVectors(pose[j+1].at,hip);
        pole.normalize().lerp(along,w);
        foot.at.copy(reach(pose,j,hip,goal,pole,hipY-kneeY,kneeY-ankleY,v(along.z,0,-along.x)));
      }
      if(!valid)alternate=Math.max(0,alternate-dt);
    }
    if(!valid||dt<=0||dt>.05){
      backFoot=-1;
      // During the little two-foot hop into a shot, the release key
      // can move the outside shoe straight to the takeoff mark. Carry
      // the last tread there while the simulation supplies the height.
      hopping=!!motion.hopping&&dt>0&&dt<=.05&&(hopping||feet.every(f=>f.ready));
      if(hopping){
        for(const side of sides){
          const f=feet[side>0?1:0],j=legJoint(side),hip=pose[j].at,foot=pose[j+2];
          delta.copy(foot.at).add(origin).sub(f.point).setY(0);
          // A pull-up may already be carrying the rear foot to its
          // landing. Keep the tighter limit on the supporting shoe.
          const tip=axis.set(0,0,1).applyQuaternion(foot.rotation);
          const sole=soleHeight(-Math.asin(clamp(tip.y,-1,1)));
          const air=smooth((f.low*b.unit-.006)/.038);
          const gap=delta.length(),step=dt*mix(2.55,10.1,air)/b.unit;
          // The folded heel is already falling into the hop. Share
          // its speed between closing the gap and landing.
          const plane=Math.min(gap,step);
          const fall=Math.sqrt((dt*swingSpeed/b.unit)**2-plane*plane);
          const bottom=f.point.y-origin.y-fall;
          if(gap>step||foot.at.y<bottom){
            goal.copy(foot.at);
            if(gap>step)goal.addScaledVector(delta,step/gap-1);
            goal.y=Math.max(goal.y,bottom);
            axis.set(0,0,1).applyQuaternion(foot.rotation).setY(0).normalize();
            pole.subVectors(pose[j+1].at,hip);
            foot.at.copy(reach(pose,j,hip,goal,pole,hipY-kneeY,kneeY-ankleY,v(axis.z,0,-axis.x)));
          }
          f.low=foot.at.y-sole;
          f.point.copy(foot.at).add(origin);
        }
      }
      remaining=pace=catchTime=gatherTime=0;
      landingLate=false;
      for(const side of sides){
        const f=feet[side>0?1:0];
        // Keep the final ankle angle into the air. Accelerate from
        // the push-off instead of snapping straight to the flight key.
        f.roll=motion.floater&&dt>0&&dt<=.05?Math.max(0,f.roll-5.1*dt):0;
        if(f.roll){
          const j=legJoint(side),foot=pose[j+2],hip=pose[j].at;
          axis.set(0,0,1).applyQuaternion(foot.rotation);
          const floor=soleHeight(-Math.asin(clamp(axis.y,-1,1))+f.roll);
          axis.setY(0).normalize();
          delta.set(axis.z,0,-axis.x);
          foot.rotation.premultiply(yawPitch(0).setFromAxisAngle(delta,f.roll));
          const rate=Math.min(9.2,Math.hypot(f.velocity.x,f.velocity.z)*b.unit+dt*236);
          goal.copy(foot.at).add(origin).sub(f.point).setY(0).clampLength(0,dt*rate/b.unit);
          f.velocity.copy(goal).multiplyScalar(1/dt);
          goal.add(f.point).sub(origin);
          goal.y=Math.max(floor,foot.at.y,goal.y+dt*2.27*smooth(f.roll/.4)/b.unit);
          pole.subVectors(pose[j+1].at,hip);
          foot.at.copy(reach(pose,j,hip,goal,pole,hipY-kneeY,kneeY-ankleY,delta));
          f.point.copy(foot.at).add(origin);
        }
        f.ready=f.apart=f.braced=f.collect=f.quick=f.lastStep=false;f.land=f.fall=f.contact=f.release=f.tuck=0;
      }
      return;
    }
    hopping=false;
    // A collision can stop the root before the incoming shoe lands.
    // Finish its descent and take the load, even if the next move
    // immediately starts with the other leg on the ground.
    if(remaining&&speed<.72&&(pace>3.5||pace>2.8&&feet.some(f=>f.land>0))){
      const f=feet[0].low<feet[1].low?feet[0]:feet[1];
      if(f.low*b.unit<.026&&Math.max(feet[0].low,feet[1].low)*b.unit>.19){
        f.contact=.141;
        f.release=f.tuck=0;
      }else if(f.low*b.unit>=.026&&f.low*b.unit<.17&&f.velocity.y*b.unit<-1.1){
        f.contact=.235;
        f.release=f.tuck=0;
      }
    }
    const rightLow=feet[0].low*b.unit,leftLow=feet[1].low*b.unit;
    const highest=Math.max(rightLow,leftLow);
    const settled=highest<.012,raised=highest>.05;
    const entrySpeed=pace;
    const slowing=speed<pace-dt*1.5;
    // A defender can close the space for a long braking stride.
    // The short stop still needs support through the handoff.
    const shortStop=!braking&&!driving&&entrySpeed-speed>dt*9;
    const brakeCarry=!!motion.dribbling&&slowing&&(braking||shortStop);
    pace=speed;
    // Keep support through the last few centimetres of a landing.
    // A checked dribble or stationary help step can outlast the run.
    const stoppingDribble=motion.dribbling&&slowing&&speed<.8&&highest<.02;
    const helpStep=stepping&&!motion.dribbling&&!motion.shuffling&&speed<.1&&highest<.045;
    const finishStep=landingLate&&settled&&!running;
    landingLate=!running&&remaining>0&&remaining<=dt&&!!motion.settling&&(stoppingDribble||helpStep)&&
      Math.min(rightLow,leftLow)<.012&&feet.some(f=>f.fall>0&&f.low*b.unit>.012);
    // Let the closing heel replant while the other leg still owns its
    // mark. Dropping the stride clock first snaps both ankles to idle.
    const handoff=!running&&remaining>0&&remaining<=flight&&motion.settling&&!motion.dribbling&&speed<.1;
    remaining=running ? .20 : landingLate||finishStep ? dt : Math.max(0,remaining-dt);
    // Keep the last support through a stop. The new idle stance can
    // be a whole shoe length away while the other leg is still aloft.
    if(remaining&&motion.freeRun&&speed<.8&&slowing)remaining=Math.max(remaining,flight);
    // A closing shuffle can outlast its running cue. Keep the loaded
    // shoe until the other one lands, then step into the new stance.
    if(motion.shuffling&&feet.some(f=>f.release>0))remaining=Math.max(remaining,flight);
    along.set(Math.sin(heading),0,Math.cos(heading));

    // A running pass can switch directly to the static passing stance
    // with the next heel already coming forward. Finish that stride on
    // the same side and let the opposite shoe release under the throw.
    const stopped=speed<.32&&entrySpeed>1.8;
    if(motion.throwing&&!passing&&slowing&&(stopped||remaining&&highest>.075)&&feet.every(f=>f.ready)){
      const jog=stopped&&entrySpeed<=3.4;
      const stop=stopped&&highest>(jog?.025:.134);
      // With no root velocity, use the incoming direction. A low
      // reaching foot is a braking step. Let it arrive ahead of the
      // hip before the rear foot closes the stance.
      const frontFoot=feet[0].point.dot(headingIn)>feet[1].point.dot(headingIn)?0:1;
      const lead=feet[frontFoot];
      const stamp=jog&&lead.low*b.unit<.095&&
        delta.copy(lead.point).sub(origin).sub(pose[Joint.Hip].at).dot(headingIn)*b.unit>.145;
      const ahead=stop&&(stamp||Math.min(leftLow,rightLow)>.022);
      const first=ahead?frontFoot:rightLow<leftLow?0:1;
      const axis=stop?headingIn:along;
      for(const side of sides){
        const i=side>0?1:0,f=feet[i],send=sends[i],j=legJoint(side);
        if(!stop&&(speed<=3||i===first||feet[first].low*b.unit>=.05||f.velocity.dot(along)*b.unit<=speed||
          delta.copy(pose[j+2].at).add(origin).sub(f.point).dot(along)>=0))continue;
        send.active=true;send.age=0;send.stop=stop;send.second=stop&&i!==first;
        send.delay=stamp&&i!==first&&f.low*b.unit<.035?.032:0;
        send.span=stop?(i===first?clamp(f.low*b.unit*.316,.025,.078):.137-send.delay):clamp(.082+highest*.149,.089,.14);
        send.release=stop?(i===first?.139:.274):.223;
        send.yaw=f.yaw;send.pitch=f.pitch;send.low=f.low;send.from.copy(f.point);
        send.mark.copy(pose[j].at).add(origin);
        const run=delta.subVectors(f.point,send.mark).dot(axis)*b.unit;
        const step=stop?(i===first?Math.max(.163,run+.075):run<-.41?.035:.168):.236+speed*.078;
        send.mark.addScaledVector(axis,step/b.unit);
        send.mark.addScaledVector(v(axis.z,0,-axis.x),side*.077/b.unit);
        if(stop&&i===first&&f.low*b.unit<.022)send.mark.copy(f.point);
        else if(stamp&&i===first)send.mark.copy(f.point).addScaledVector(axis,.017/b.unit);
        send.travel.copy(f.velocity).multiplyScalar(send.span);
        if(stop&&i===first&&f.low*b.unit<.022)send.travel.setScalar(0);
        else if(stop&&i===first)send.travel.multiplyScalar(stamp?.25:.71);
        f.roll=f.release=f.land=f.tuck=f.contact=0;
        f.apart=f.braced=false;
      }
    }
    // A hard check on receipt can reverse the ordinary catch stance
    // before the lead shoe lands. Project its mark from the current
    // velocity and let the trailing leg close after that contact.
    if(!receivingRun&&motion.catching&&speed>2.4&&speed<4.85&&entrySpeed-speed>dt*9&&feet.every(f=>f.ready)){
      const i=feet[0].point.dot(along)>feet[1].point.dot(along)?0:1;
      const f=feet[i],j=legJoint(i?1:-1),send=sends[i];
      const behind=delta.copy(pose[j].at).add(origin).sub(feet[1-i].point).dot(along)*b.unit;
      if(behind>.46&&f.low*b.unit>.05&&f.low*b.unit<.425&&f.velocity.dot(along)*b.unit>2){
        const start=delta.copy(f.point).sub(origin).sub(pose[j].at).dot(along)*b.unit;
        const time=clamp(.04+.28*f.low*b.unit,.071,.135);
        const target=Math.max(start+.135, .23+time*(speed-time*5));
        send.active=send.stop=true;send.age=send.delay=0;send.second=false;
        send.span=time;send.release=time+.139;
        send.yaw=f.yaw;send.pitch=f.pitch;send.low=f.low;send.from.copy(f.point);
        send.mark.copy(pose[j].at).add(origin).addScaledVector(along,target/b.unit);
        send.mark.addScaledVector(v(along.z,0,-along.x),(i?1:-1)*.083/b.unit);
        send.travel.copy(f.velocity).multiplyScalar(time*.78);
        f.roll=f.release=f.land=f.tuck=f.contact=0;
        f.apart=f.braced=false;
        receivingRun=.42;
      }
    }
    headingIn.copy(along);
    passing=!!motion.throwing;
    // The finish key can still show the previous push-off. On a full
    // sprint both feet may already be in flight. Continue the descending
    // shoe toward its mark and keep the rising heel off the floor.
    if(motion.runningFinish&&speed>5&&feet.every(f=>f.ready&&f.low*b.unit>.075)){
      leadSide=feet[1].point.dot(along)>feet[0].point.dot(along)?1:-1;
      const lead=feet[leadSide>0?1:0],rear=feet[leadSide>0?0:1];
      if(lead.fall>1&&rear.fall<-.6)gatherTime=.15;
    }
    if(running||speed<3.5||gatherTime<dt*1.01)gatherTime=0;
    else gatherTime=Math.max(0,gatherTime-dt);
    width.subVectors(pose[Joint.LThigh].at,pose[Joint.RThigh].at).setY(0).normalize();
    const centre=delta.copy(pose[Joint.Hip].at).add(origin).dot(width);
    const lastRight=centre-feet[0].point.dot(width),lastLeft=feet[1].point.dot(width)-centre;
    // Stay on the outside shoe when a catch or rip opens into a
    // dribble. The rip carries the hips further beyond the plant.
    catchTime=receiving?Math.max(0,catchTime-dt):0;
    if(receiving==='rip'&&feet.every(f=>f.ready&&f.low*b.unit<.078)||
       receiving==='plant'&&speed<2.6&&feet.every(f=>f.ready)&&
       (highest<.056||speed>.6&&Math.min(leftLow,rightLow)<.012&&highest<.113)&&
       feet[0].point.distanceTo(feet[1].point)*b.unit>.65){
      front=delta.subVectors(feet[0].point,feet[1].point).dot(along)>0?0:1;
      catchTime=receiving==='rip'?.147:.35;
      releaseAt=receiving==='rip'?.28:.047;
      feet[front].release=feet[front].tuck=0;
    }
    const changing=stepping&&speed>.8;
    // Turn over one receiving foot while the other heel travels to the new stance.
    let anchor=-1;
    bearing=planting?Math.max(0,bearing-dt):0;
    // A release may outlive the running cue. Keep the other shoe
    // on the court until the airborne heel has actually settled.
    const stopping=motion.dribbling&&!driving&&speed<2.2&&highest>.18;
    const shuffle=motion.shuffling&&!driving&&speed<2.16&&highest>.021;
    const restart=motion.settling&&(speed<1.52||stopping||shuffle)&&(remaining>0||feet.some(f=>f.release>0));
    if((planting||restart)&&feet.every(f=>f.ready)&&Math.min(rightLow,leftLow)<.019){
      const offset=(i:number)=>delta.copy(pose[i?Joint.LFoot:Joint.RFoot].at).add(origin).distanceToSquared(feet[i].point);
      if(feet[0].release||rightLow>.019)anchor=1;
      else if(feet[1].release||leftLow>.019)anchor=0;
      else{
        const right=offset(0),left=offset(1);
        if(bearing&&offset(post)*b.unit**2<.27**2)anchor=post;
        else if(Math.max(right,left)*b.unit**2>(dt*1.6)**2){
          anchor=right>left?1:0;
          if(planting&&motion.catching&&speed<.82){
            post=anchor;
            bearing=.18;
          }
        }
      }
    }
    // The ordinary stride clock can ask both feet to recover at once.
    // Keep the loaded post until the opposite tread actually arrives.
    if(!motion.backdown)backFoot=-1;
    if(motion.backdown){
      let best=Infinity;
      for(const side of sides){
        const i=side===1?1:0,f=feet[i],j=legJoint(side);
        if(!f.ready||f.low*b.unit>.012||f.fall<-.2)continue;
        if(delta.copy(f.point).sub(origin).distanceTo(pose[j].at)>hipY-ankleY-.28)continue;
        const distance=f.fall>.6&&backFoot>=0&&backFoot!==i?-1:
          backFoot===i?0:delta.distanceTo(pose[j+2].at);
        if(distance<best){best=distance;anchor=i;}
      }
      backFoot=anchor;
    }
    for(const side of sides){
      const f=feet[side>0?1:0],j=legJoint(side),foot=pose[j+2];
      axis.set(0,0,1).applyQuaternion(foot.rotation);
      let pitch=-Math.asin(clamp(axis.y,-1,1)),floor=soleHeight(pitch);
      const otherLow=side>0?rightLow:leftLow;
      let yaw=Math.atan2(axis.x,axis.z);
      if(j===motion.receivingLeg){
        // The brake has already solved this swing and its bend plane. Track
        // the actual world tread for handback without sending a second step.
        sends[side>0?1:0].active=false;
        f.apart=f.braced=f.collect=f.quick=f.lastStep=f.pushing=false;
        f.land=f.contact=f.release=f.tuck=f.roll=0;
        f.pivot.setScalar(0);
        track(f,foot,origin,dt,yaw,pitch,floor);
        continue;
      }
      // Keep the supporting toe down as the outside hip
      // moves beyond the ankle. The free heel still swings through.
      // On a one-foot finish the hip goes past the last plant as
      // the free knee comes up. Roll over the toe before leg extension
      // can lift the entire foot off the ground and put it back.
      const spring=motion.floater&&!alternate&&speed>3&&f.low*b.unit<.011&&otherLow>.04&&!f.release;
      const lean=shifted&&anchor===(side>0?1:0);
      if(f.ready&&(lean||spring||motion.pivoting||f.braced||f.roll>0)){
        const rise=foot.at.y-floor;
        const loaded=motion.pivoting&&f.low*b.unit<.023&&otherLow>.01&&speed<3&&pitch<.26;
        const trail=f.braced?delta.copy(pose[j].at).add(origin).sub(f.point).setY(0).length()*b.unit:0;
        const travel=spring?delta.copy(pose[j].at).add(origin).sub(f.point).dot(along)*b.unit:0;
        const span=hipY-ankleY;
        const reachRatio=lean?delta.copy(pose[j].at).add(origin).sub(f.point).length()/span:0;
        const tip=lean?Math.min(.62,f.roll+Math.max(0,(reachRatio-.932)*4.2)):
          spring?Math.max(0,.81*smooth((travel-.092)/.385)-pitch):
          loaded?clamp(.139*rise,0,.64):f.braced?Math.max(0,.64*smooth((trail-.34)/.52)-pitch):0;
        const rate=lean?13.2:spring?10.3:6.2;
        f.roll+=clamp(tip-f.roll,-dt*rate,dt*rate);
        if(f.roll>0){
          pitch+=f.roll;
          floor=soleHeight(pitch);
          foot.rotation.premultiply(yawPitch(0).setFromAxisAngle(delta.set(Math.cos(yaw),0,-Math.sin(yaw)),f.roll));
          axis.set(0,0,1).applyQuaternion(foot.rotation);
        }
      }
      const low=foot.at.y-floor;
      goal.copy(foot.at).add(origin);
      if(f.roll)goal.y=Math.max(goal.y,origin.y+floor);
      // The first defensive step can change the authored stance before
      // the leading shoe has cleared the floor. Ease away from its mark.
      const starting=stepping&&!motion.dribbling&&!running&&speed>entrySpeed&&speed<1.65&&
        otherLow<.012&&low>f.low&&low*b.unit<.03&&pitch<.2;
      const brace=catchTime>0&&f===feet[front];
      if(brace&&delta.subVectors(pose[j].at,feet[front].point).add(origin).dot(along)*b.unit>releaseAt)catchTime=0;
      let pushing=false;
      const send=sends[side>0?1:0];
      if(send.active){
        // Wait for the trailing sole on a running catch. Once the
        // first shoe has left its mark, never rewind that step if
        // the other heel rocks back up during the turn.
        const waiting=receivingRun&&speed<2.45&&otherLow>.014&&send.age<=send.release;
        send.age=waiting?Math.min(send.release,send.age+dt):send.age+dt;
        if(receivingRun&&send.age>send.release)
          receivingRun=Math.max(receivingRun,send.release+.13+dt-send.age);
        // A second lift waits for the first shoe to bear weight again.
        if(send.second&&send.age>send.release){
          send.active=false;
          f.land=.217;
          f.tuck=.001;
        }else if(send.age>send.release+(send.stop?.13:.096))send.active=false;
      }
      if(send.active){
        const t=clamp((send.age-send.delay)/send.span),arrive=smooth(t);
        const release=clamp((send.age-send.release)/(send.stop?.13:.096)),turn=smooth(release);
        const swing=t*(1-t)*(1-t);
        const arch=send.delay?Math.sin(t*Math.PI):0;
        const rise=arch*3.5+Math.max(send.low*(1-arrive)+send.travel.y*swing,send.low*(1-t)*.88);
        const lift=mix(Math.max(0,rise),low,turn)+2.6*Math.sin(Math.PI*release);
        yaw=send.yaw+wrap(yaw-send.yaw)*turn;
        pitch=mix(send.pitch*(1-arrive)+.21*arch,pitch,turn)+.11*Math.sin(Math.PI*release);
        floor=soleHeight(pitch);
        goal.copy(send.from).lerp(send.mark,arrive).addScaledVector(send.travel,swing).sub(origin);
        if(turn)goal.lerp(send.stop?foot.at:change.copy(pose[j].at).lerp(foot.at,smooth((turn-.33)/.67)),turn);
        goal.y=floor+lift;
        pole.set(Math.sin(yaw),0,Math.cos(yaw));
        foot.at.copy(reach(pose,j,pose[j].at,goal,pole,hipY-kneeY,kneeY-ankleY,v(pole.z,0,-pole.x)));
        foot.rotation.copy(yawPitch(yaw,pitch));
      }else if(f.ready&&(starting||anchor>=0||remaining||f.tuck||f.release||f.roll||f.land||f.contact||brace||f.apart||changing||motion.afterPass)){
        // Aim the incoming shoe beside the mark, keeping the raised heel
        // free until lateral travel has been spent.
        if(motion.postMark&&f.low*b.unit>.012){
          const toward=motion.postMark.clone().normalize();
          const distance=delta.copy(goal).sub(origin).setY(0).multiplyScalar(b.unit).distanceTo(motion.postMark);
          const incoming=delta.copy(f.point).sub(origin).setY(0).multiplyScalar(b.unit).distanceTo(motion.postMark);
          const open=smooth((.7-Math.min(distance,incoming))/.23);
          const mark=v(toward.z,0,-toward.x).multiplyScalar(side*14).add(origin).setY(goal.y);
          goal.lerp(mark,open);
          const transit=delta.subVectors(mark,f.point).setY(0).length()*b.unit;
          goal.y=Math.max(goal.y,origin.y+floor+open*smooth((transit-.06)/.23)*.105/b.unit);
        }
        // The planted foot turns with the knee. A new action can supply
        // the opposite facing before the previous foot has even lifted.
        const turn=wrap(yaw-f.yaw);
        const landingTurn=stepping&&f.low*b.unit<.053&&low*b.unit<.081&&otherLow>.055;
        const yawLimit=dt*(landingTurn?7.2:turnRate);
        const ease=clamp(turn,-yawLimit,yawLimit)-turn;
        if(ease){
          yaw+=ease;
          foot.rotation.premultiply(yawPitch(ease));
          axis.set(0,0,1).applyQuaternion(foot.rotation);
        }
        // Follow the lifting toe through a change of stride. A new
        // running key can have the heel fully folded on its first tick.
        const angle=gatherTime&&side===leadSide?Math.min(pitch,f.pitch):pitch;
        const bend=f.pitch-angle,limit=dt*turnRate;
        const unwind=bend-clamp(bend,-limit,limit)+angle-pitch;
        if(unwind){
          foot.rotation.premultiply(yawPitch(0).setFromAxisAngle(delta.set(Math.cos(yaw),0,-Math.sin(yaw)),unwind));
          pitch+=unwind;
          floor=soleHeight(pitch);
          goal.y=Math.max(f.low,low)*b.unit>.03?Math.max(goal.y,floor+origin.y):origin.y+floor+Math.max(0,low);
        }
        if(gatherTime){
          const keep=smooth(gatherTime/.12);
          const keyY=goal.y;
          goal.lerp(delta.copy(f.point).addScaledVector(f.velocity,dt),keep);
          if(side===leadSide){
            goal.y=floor+origin.y+Math.max(.025/b.unit,Math.min(low,f.low-dt*1.16/b.unit));
          }else{
            goal.y=Math.max(keyY,f.point.y-dt*.37/b.unit);
          }
        }
        // The knee leads a forward swing. Let a genuine brake, split or
        // lateral plant reach out, and never drag a loaded shoe backward.
        const ahead=delta.subVectors(foot.at,pose[j+1].at).dot(along);
        // Hold the corrected strike. Releasing the offset during stance
        // slides the loaded tread back to its old mark.
        const pull=delta.subVectors(goal,f.point).dot(along);
        // Push across from one support to the other. The catch foot
        // stays down as the trailing leg closes the gap into the shot.
        const stepIn=motion.crossSupport===side&&f.low*b.unit<.014&&low*b.unit<.09&&f.pitch<.23;
        const singleStance=changing&&slowing&&!driving&&speed>1.55&&speed<4.05&&otherLow>.105&&
          f.low*b.unit<.018&&low*b.unit<.095&&f.pitch<.32&&
          (f.point.dot(along)-pose[j].at.dot(along)-origin.dot(along))*b.unit>-.30;
        const pivot=changing&&speed<4.6&&otherLow>.026&&axis.dot(along)<.45&&
          f.low*b.unit<.029&&low*b.unit<.029;
        // Roll off the last support of a hard stop. The first run
        // key can already be aiming for the next mark behind the hip.
        const reverse=braking&&otherLow>.018&&speed<3.35&&f.low*b.unit<.024&&
          pitch>=f.pitch&&low*b.unit<.085;
        const rolling=stepping&&raised&&speed>1.5&&speed<4.1&&f.pitch>.085&&pitch>f.pitch;
        const walking=changing&&speed<1.68&&Math.abs(pitch)<.12&&Math.abs(f.pitch)<.15;
        const planted=driving&&pull*b.unit<-.018&&pitch<.25&&f.pitch<.24;
        const singlePost=motion.recovering&&speed<.86&&otherLow>.025;
        const single=raised&&speed>1.2&&(speed<2.6||pull*b.unit<-.015&&speed<4.7);
        const loaded=singlePost||planted||rolling||walking||single||braking&&speed<2.2;
        // Once the back heel has rolled and the next key starts
        // carrying it forward, the former strike is no longer a pin.
        const toeOff=driving&&f.pitch>.46&&pitch<f.pitch&&f.low*b.unit<.023&&
          low*b.unit<.020&&pull*b.unit>dt*4.8;
        const turningToe=(f.tuck>0||motion.pivoting)&&speed<1.32&&otherLow<.012&&f.low*b.unit<.015&&low*b.unit<.028;
        const set=motion.setting&&f.low*b.unit<.008&&low*b.unit<.008;
        // Do not restart the loaded shoe when the cadence slows
        // before the back foot has cleared the opposite knee.
        const rollThrough=f.braced&&speed<4.8&&otherLow>(speed<2.8?.16:.026)&&axis.dot(along)>.28;
        const setDown=running&&speed>2.85&&speed<4.8&&(otherLow>.235||driving&&f.fall>1.38&&otherLow>.072)&&
          axis.dot(along)>.78&&pull*b.unit>dt*1.12&&(f.fall>.26||slowing);
        // On a sprint reversal the lead shoe can touch before the
        // turning stride takes over. Carry that weight through the turn
        // instead of lifting for a second strike with the same foot.
        const brakePost=brakeCarry&&otherLow>(shortStop?.012:.1)&&
          f.low*b.unit<.011&&low*b.unit<.065&&f.pitch<.46&&speed>1.5&&
          (f.point.dot(along)-pose[j].at.dot(along)-origin.dot(along))*b.unit>-.5;
        const braceStep=brakePost||(rollThrough||setDown)&&
          f.low*b.unit<.011&&low*b.unit<.012&&pitch<.72&&f.pitch<.72;
        const passPost=motion.afterPass&&speed<1.7&&otherLow>.008&&f.low*b.unit<.012&&low*b.unit<.015;
        const fixed=spring&&f.roll>.001||set||braceStep||passPost||stepIn||singleStance||pivot||reverse;
        const range=brakePost||reverse||rollThrough||spring?.68:pivot?.39:stepIn?.53:braceStep||loaded?.46:.31;
        // Once the other foot can take the weight, step to the new
        // stance instead of dragging a second pin across the floor.
        const closingStep=(motion.freeRun||finishStep||handoff)&&restart&&settled&&anchor===(side>0?0:1)&&
          speed<.9&&goal.distanceTo(f.point)*b.unit>(handoff?.07:.17);
        if(closingStep&&!f.release)f.release=flight;
        const support=!toeOff&&!f.release&&(fixed||(f.tuck>0||loaded)&&(remaining>0||changing)&&
          f.low*b.unit<.012&&low*b.unit<(rolling?.025:.012))&&goal.distanceTo(f.point)*b.unit<range;
        // A cut can take away a landing while the other knee is up.
        // Complete the descent, take weight, then roll off the toes.
        const brakeLanding=stepping&&slowing&&!driving&&otherLow>.105&&speed>1.8&&speed<5.1&&f.low*b.unit<.069&&
          f.fall>.6&&low*b.unit<.06&&pitch<.28&&axis.dot(along)>.6&&
          (foot.at.dot(along)-pose[j].at.dot(along))*b.unit>.135;
        // A last-moment change of mark can pull the arriving foot back
        // under the hip. Let it touch first, then roll onto the new line.
        const meet=changing&&otherLow>.09&&low*b.unit<.014&&f.low*b.unit<.062&&
          f.fall>.35&&(pull*b.unit<-dt*6.2||
            delta.dot(f.velocity)<0&&Math.hypot(delta.x,delta.z)*b.unit>dt*7.2||
            slowing&&pitch<.23&&axis.dot(along)>.75&&otherLow>.17);
        if(running&&f.low*b.unit>.004&&!f.release&&speed<5.3&&(meet||brakeLanding||
          f.fall>.28&&otherLow>.035&&f.low*b.unit<.049&&low>f.low+1e-5))f.land=.081;
        // A cutter planting to set a screen can be assigned the
        // opposite support at the instant the drive ends.
        if(!running&&remaining>0&&speed>2&&speed<4&&slowing&&f.fall>1.55&&
           f.low*b.unit>.085&&f.low*b.unit<.22&&low>f.low+1e-5&&otherLow>.085)f.land=.085;
        // The first braking step can arrive at sprint speed. A slower
        // cycle starting with the same heel raised is still the same
        // step. Finish it while the other leg is recovering behind.
        if(running&&slowing&&speed>5&&f.fall>.95&&f.low*b.unit<.135&&low>f.low&&
           otherLow>.092&&axis.dot(along)>.62&&!f.release&&
           (f.point.dot(along)-pose[j].at.dot(along)-origin.dot(along))*b.unit>-.056)f.land=.105;
        // As the hips open to run the old support has to circle
        // around the outside. Put the descending foot down first.
        const pivotStep=changing&&speed<1.8&&axis.dot(along)<.12&&f.fall>.4&&
          (side>0?lastRight:lastLeft)*b.unit<.09&&f.low*b.unit<.070&&otherLow<.012&&low*b.unit<.065;
        if(pivotStep)f.land=.083;
        if(alternate&&f.land&&f.land<=dt*1.01)f.release=flight;
        const takingWeight=motion.throwing&&send.stop&&f.low*b.unit<.014;
        if(takingWeight&&otherLow>.014&&goal.distanceTo(f.point)*b.unit<.49){
          f.land=.075;
          f.release=0;
        }
        if(takingWeight&&f.land&&otherLow<=.014&&speed<.25&&goal.distanceTo(f.point)*b.unit>.05)f.release=flight;
        // An opening drive can reverse the recovering shoe just above
        // the floor. Let that low, descending heel accept the push.
        const pushOff=!!motion.freeRun&&driving&&!slowing&&!f.release&&speed<4.5&&
          otherLow<.012&&low*b.unit<.035&&pitch<.36;
        if(pushOff&&f.fall>.22&&f.low*b.unit<.038&&low<f.low&&
          low*b.unit>.012&&low*b.unit<.027&&goal.distanceTo(f.point)*b.unit<dt*2.1)f.land=.047;
        // A long rear plant may reach its limit before the forward
        // braking key finishes. Accept the weight on the incoming heel.
        const catchBrake=brakeCarry&&speed<3.1&&speed>1.3&&
          !f.release&&f.low*b.unit<.08&&low*b.unit<.08&&
          (goal.dot(along)-origin.dot(along)-pose[j].at.dot(along))*b.unit>(shortStop?0:.24)&&
          (origin.dot(along)+pose[Joint.Hip].at.dot(along)-feet[side>0?0:1].point.dot(along))*b.unit>.58;
        if(catchBrake)f.land=.08;
        const arriving=f.land>0&&(otherLow>(takingWeight?.014:.019)||pivotStep||pushOff||catchBrake);
        pushing=arriving&&pushOff;
        f.land=arriving?Math.max(0,f.land-dt):0;
        // The first bounce may arrive a tick before the leading shoe.
        // Finish its descent onto the split, then drive off that foot.
        const transfer=catchTime>0&&receiving!=='rip'&&!brace&&otherLow>.012&&speed<2.7&&f.low*b.unit<.015;
        // On a slow turn let the new support take weight before the
        // distance clock can ask that same shoe for another short arc.
        const postTurn=stepping&&!motion.shuffling&&!motion.dribbling&&f.low*b.unit<.012&&
          !f.release&&speed<3.4&&(otherLow>.045||slowing&&axis.dot(along)<.5)&&
          delta.copy(f.point).sub(origin).sub(pose[j].at).length()<hipY-ankleY-.35;
        const base=transfer||postTurn||anchor===(side>0?1:0);
        if(base)f.release=0;
        const checking=base||brace||arriving||f.contact>0&&speed<1.5&&!(settled&&f.contact<.16);
        f.contact=checking?Math.max(0,f.contact-dt):0;
        // If full extension has pulled the heel up, continue the
        // takeoff instead of reaching down to the old flat mark.
        if(f.braced&&!support&&!checking&&running&&f.pitch>.33&&
            (f.low>0||pitch<f.pitch)&&pull*b.unit>dt*3.25)f.release=flight;
        f.braced=support&&braceStep&&!checking;
        if(checking){
          // Let an airborne shoe coast. Drop its horizontal momentum
          // as the tread takes weight, especially on a checking step.
          const touch=brace&&receiving!=='rip'&&speed>.6&&f.low*b.unit>.012;
          const coast=base||brace&&!touch?0:dt*Math.exp(-dt*(touch?24:37))*smooth((f.low*b.unit-.002)/.039);
          goal.copy(f.point).addScaledVector(f.velocity,coast);
          goal.y=origin.y+floor+Math.max(0,f.low-dt*2.55/b.unit);
          // A grounded backdown turns on the ball of the foot. Account for
          // ankle travel around the forefoot while the free leg changes sides.
          const rollingOut=base&&!motion.dribbling&&slowing&&speed<1.52&&
            f.low*b.unit<.01&&pitch>f.pitch&&pitch>.09&&Math.abs(turn)<.12;
          if(rollingOut){
            const advance=.5*(soleHeight(f.pitch)+floor)*(pitch-f.pitch);
            goal.x+=advance*Math.sin(yaw);
            goal.z+=advance*Math.cos(yaw);
          }else if(motion.backdown&&base){
            const swivel=clamp(wrap(yaw-f.yaw),-dt*7,dt*7);
            yaw=f.yaw+swivel;
            pitch=mix(f.pitch,.12*smooth(Math.abs(swivel)/(dt*6)),1-Math.exp(-dt*25));
            floor=soleHeight(pitch);
            const toe=(a:number)=>7.36*Math.cos(a)-ankleY*Math.sin(a);
            goal.x+=toe(f.pitch)*Math.sin(f.yaw)-toe(pitch)*Math.sin(yaw);
            goal.z+=toe(f.pitch)*Math.cos(f.yaw)-toe(pitch)*Math.cos(yaw);
            goal.y=origin.y+floor;
            foot.rotation.copy(yawPitch(yaw,pitch));
            axis.set(0,0,1).applyQuaternion(foot.rotation);
          }
          // When the hips turn away from the loaded side, keep enough
          // bend to reach the floor until the other foot can land.
          if(base&&restart&&!planting&&speed<.85){
            const socket=pose[j].at;
            const height=socket.y+origin.y-goal.y;
            const radius=Math.sqrt(Math.max(0,(hipY-ankleY-.28)**2-height*height));
            const adjustment=pole.copy(goal).sub(origin).sub(socket).setY(0);
            const need=adjustment.length()-radius;
            if(need>0)goal.addScaledVector(adjustment.normalize(),-Math.min(need,dt*2.65/b.unit));
          }
        }else if(support){
          f.tuck=f.tuck>.001?Math.max(.001,pull):.001;
          if(fixed)goal.y=origin.y+floor;
          const roll=pitch>f.pitch?7.14*(Math.cos(f.pitch)-Math.cos(pitch))+ankleY*(Math.sin(pitch)-Math.sin(f.pitch)):0;
          goal.x=f.point.x+roll*axis.x;goal.z=f.point.z+roll*axis.z;
        }else{
          const reaching=low*b.unit>.004&&goal.distanceTo(f.point)*b.unit>dt*1.5;
          const lifting=low*b.unit>.013||f.low*b.unit>.018||f.tuck>0&&ahead>0||reaching;
          const tuck=driving&&axis.dot(along)>.6&&lifting?clamp(1.65*(ahead+2),0,9):0;
          f.tuck+=clamp(tuck-f.tuck,-dt*90,dt*180);
          goal.addScaledVector(along,-f.tuck);
        }
        // In a braking turn the trailing heel can swivel under the shin.
        // Use the back of the tread until the stride calls for clearance.
        const heelTurn=motion.walkOut&&!f.release&&f.low*b.unit<.004&&
          (checking||low*b.unit<.004&&(support||otherLow>.012))&&Math.abs(pitch)<.09&&
          goal.distanceTo(f.point)<7.36&&
          (f.pitch<0||Math.abs(turn)>dt*3);
        if(heelTurn){
          const lift=.073*smooth(Math.abs(turn)/(dt*3));
          const next=f.pitch+clamp(-lift-f.pitch,-dt*2.6,dt*2.6);
          const before=-3.25*Math.cos(f.pitch)-ankleY*Math.sin(f.pitch);
          const after=-3.25*Math.cos(next)-ankleY*Math.sin(next);
          goal.x=f.point.x+before*Math.sin(f.yaw)-after*Math.sin(yaw);
          goal.z=f.point.z+before*Math.cos(f.yaw)-after*Math.cos(yaw);
          pitch=next;
          floor=soleHeight(pitch);
          goal.y=origin.y+floor;
          foot.rotation.copy(yawPitch(yaw,pitch));
        }
        // On a pivot the free heel has to pass around the planted
        // leg. Measure against the pelvis actually on screen.
        const outer=side*(goal.dot(width)-centre);
        const margin=side>0?lastRight:lastLeft;
        const lane=clamp(8.85-margin,4.2,20);
        const lifting=low*b.unit>.003||f.low*b.unit>.008||f.release>0;
        const shift=!checking&&changing&&outer<2.8&&margin>0&&
          otherLow<.057&&!lifting&&!f.apart;
        if(shift)f.release=flight;
        const stay=(stepping||running)&&f.apart&&f.low*b.unit<.018&&!lifting&&goal.distanceTo(f.point)*b.unit<.35;
        if(stay){goal.x=f.point.x;goal.z=f.point.z;}
        // The hips may already be turning toward the new lane while
        // the last braking step is coming down. Open the landing in
        // the air so the shoe does not dart sideways on contact.
        const split=braking&&speed>1.35&&speed<3.1&&otherLow<.055&&f.fall>.5;
        // The crossing shoe owns the correction. Do not drag a
        // loaded foot sideways just because the free heel passed it.
        const holdMark=support&&(brakePost||outer>=2.8&&margin<=3.5);
        f.apart=!checking&&!holdMark&&(stay||shift||(stepping||split)&&lifting&&outer<lane);
        if(f.apart&&!stay){
          // As the hips settle the loaded leg can end up across the
          // old travel line. Leave the free leg its own landing room.
          const open=braking?smooth(speed/1.36):1;
          goal.addScaledVector(width,side*(lane-outer)*open);
        }
        delta.subVectors(goal,f.point);
        // At a running catch the face-up key can pull the raised
        // knee back behind both hips. Open sideways into the split
        // while the same ankle finishes its forward swing.
        const back=motion.opening&&speed>1.8&&f.low*b.unit>.012?Math.min(0,delta.dot(along)):0;
        if(back)delta.addScaledVector(along,-back);
        // A moving catch replaces the run key while the heel is still
        // high. Keep the knee folded until the leg really starts to land.
        const fold=motion.catching&&speed>1.8?smooth((f.low*b.unit-.04)/.095)*smooth((low*b.unit-.04)/.065):0;
        // A shoe travelling quickly through the last third of a step
        // is still airborne. Let it descend as its court speed falls.
        let extra=0;
        if(remaining&&!support&&!checking&&!gatherTime&&!f.release&&low>0&&low*b.unit<.057&&(axis.dot(along)>.55||speed<.2)){
          const travel=Math.hypot(delta.x,delta.z)*b.unit/dt;
          const height=.052*smooth((travel-2.1)/3.3)*smooth(low*b.unit/(speed<.2?.008:.014));
          extra=Math.max(0,height/b.unit-low);
          delta.y+=extra;
        }
        // When the sprint gives way to the dribble rhythm a rear
        // heel already coming forward can be sent back to toe-off.
        // Carry its horizontal velocity and let it fall once.
        const floating=braking&&motion.dribbling&&slowing&&!driving&&!support&&!checking&&
          speed>1.85&&speed<4.65&&f.pitch>.38&&f.low*b.unit>.045&&otherLow<.21&&
          (goal.dot(along)-pose[j].at.dot(along)-origin.dot(along))*b.unit<-.23;
        if(floating){
          const rate=clamp(f.velocity.dot(along)*b.unit,0,speed+3.76);
          delta.addScaledVector(along,Math.max(0,dt*rate/b.unit-delta.dot(along)));
          delta.y=Math.max(delta.y,origin.y+floor+f.low-dt*.87/b.unit-f.point.y);
        }
        const length=delta.length()*b.unit;
        // A descending jog heel is completing a step. Only launch a new
        // arc from support or a fast skim through the changing stance.
        // A generic gather can start this foot already well above the
        // floor. Ease into that step after the first shoe has arrived.
        // A rolled toe is still pushing off when a dribble brakes with
        // the opposite shoe in flight. Ease that heel off the floor too.
        const resetHeel=f.low*b.unit<.01&&low*b.unit>dt*4.8&&
          (!running&&otherLow<.024||motion.dribbling&&slowing&&!driving&&f.pitch>.38&&otherLow>.12);
        const push=f.low*b.unit<.008&&length>dt*4.45&&low*b.unit<.025||resetHeel;
        const sweep=f.low*b.unit<.044&&length>dt*8.6&&(low*b.unit<.085||length>dt*swingSpeed);
        const turning=stepping&&axis.dot(along)<.68;
        const skim=f.low*b.unit<.034&&low*b.unit<.036&&length>dt*(turning?4.4:6.1)&&low>=f.low-.1;
        // The sole can rise a little as a descending ankle goes flat.
        // Finish that same forward step through the change of pitch.
        const descending=(braking||speed<2.6&&low*b.unit<.006&&f.low*b.unit>.015)&&f.velocity.y*b.unit<-.85&&delta.y<=0&&f.velocity.dot(delta)>0;
        // A shoe pulled up at full extension is leaving support. The
        // next flat key cannot turn that release into a new landing.
        const leaving=changing&&speed<2.6&&f.fall<-.45&&f.low*b.unit<.045;
        // Clearance is ankle height minus pitched sole height in rig units.
        // Allow two scaled epsilons for roundoff comparing successive skims.
        const noise=motion.dribbling&&turning&&skim?2*Number.EPSILON*Math.max(1,foot.at.y,floor):0;
        const landing=!leaving&&f.low*b.unit>(changing?.012:.007)&&(f.low-low>noise&&(length<dt*9.5||otherLow>.04&&low*b.unit<.01)||descending);
        // Keep a turn at walking pace on its slower swing clock until
        // the shoe lands, including the first dribble after a catch.
        if(!f.release)f.collect=settle>0&&planting;
        // A short step under the hips has to land before the opposite
        // knee comes back down. A full swing here skips the push-off.
        if(!f.release)f.quick=!!shifted||!!motion.freeRun&&driving&&!slowing&&speed>3&&
          otherLow>.09&&f.low*b.unit>.012&&f.low*b.unit<.036&&low*b.unit<.03&&length>dt*8.6;
        const openingStep=(f.collect||shifted)&&anchor>=0&&speed<.83&&f.low*b.unit<.012&&
          Math.hypot(delta.x,delta.z)*b.unit>(shifted?dt*2.1:Math.max(.049,dt*2.1));
        // A rolled rear foot can be replaced by a flat run key while
        // still moving forward. Keep recovering instead of striking twice.
        if(!checking&&!gatherTime&&f.release<dt*.5&&(openingStep||toeOff||(remaining||turning)&&!landing&&(push||sweep||skim)))f.release=flight;
        // A lifted leg must slow down before reversing, even if a screen
        // collision interrupts the roll in mid-stride.
        const airborne=!checking&&f.low*b.unit>.03&&(low*b.unit>.028||f.release>0);
        if(airborne)change.copy(delta).multiplyScalar(1/dt).clampLength(0,swingSpeed/b.unit).sub(f.velocity);
        if(!f.release)f.lastStep=false;
        else if(landingLate||finishStep||handoff&&closingStep)f.lastStep=true;
        const firstStep=receiving==='follow'&&f.release>0&&speed<4;
        const settleStep=(planting||receivingRun&&speed<3.3||motion.opening&&restart||firstStep||restart&&f.release&&speed<1.3)&&!checking;
        const steppingOut=motion.backdown&&anchor>=0&&!checking;
        const speedLimit=steppingOut?Math.min(8.6,f.velocity.length()*b.unit+dt*215):
          motion.postLanding?mix(swingSpeed,8.6,motion.postLanding):
          settleStep?(motion.opening||firstStep||!planting?9.6:7.45):swingSpeed;
        const abrupt=airborne&&change.length()*b.unit>dt*swingAccel;
        // Do not spend the entire descent of a high heel on the first
        // frame of a running shot gather. The other foot is still free.
        const descent=motion.pickup&&speed>2&&otherLow>.045&&f.low*b.unit>.025&&delta.y*b.unit < -dt*6.9;
        const plant=sends[side>0?0:1];
        const returning=receivingRun&&plant.active&&(f.low*b.unit>.016||low*b.unit>.021)&&
          plant.age<plant.release-.01;
        const brakingPost=motion.postLanding&&f.fall>0&&f.low*b.unit>.012;
        if(starting){
          const lift=delta.y;
          delta.setY(0).clampLength(0,dt*mix(.7,4.2,smooth(low*b.unit/.03))/b.unit).y=lift;
        }
        if(starting||heelTurn||brakingPost||floating||returning||descent||fold||back||gatherTime||turningToe||checking||f.apart||ease||f.release||f.roll||f.tuck||abrupt||length>dt*speedLimit||unwind||extra){
          const u=1-f.release/flight;
          const limit=dt*(turningToe?2.6:mix(1.7,motion.backdown?speedLimit:swingSpeed,smooth(u*2)))/b.unit;
          if(abrupt){
            const distance=delta.length();
            const advance=delta.dot(along);
            delta.copy(f.velocity).add(change.clampLength(0,dt*swingAccel/b.unit)).multiplyScalar(dt);
            // During a short replant the new mark may be closer
            // than one tick of residual swing momentum.
            if(f.release>0&&u>.42&&speed<2.75&&low*b.unit<.015)delta.clampLength(0,distance);
            // Do not let swing momentum carry the lifted ankle past
            // its knee while the leg slows into the landing.
            if(driving&&f.tuck>0&&advance>0&&axis.dot(along)>.6)
              delta.addScaledVector(along,Math.min(0,advance-delta.dot(along)));
          }
          if(brakingPost&&delta.y<0){
            const sink=delta.y;
            const approach=smooth((f.low*b.unit-.01)/.16);
            delta.setY(0).clampLength(0,dt*mix(1.5,speedLimit,approach)/b.unit).y=sink;
          }
          if(settleStep){
            // An airborne heel can be above its mark when horizontal
            // travel ends. Its height is not extra forward reach.
            const y=delta.y;
            const distance=Math.hypot(goal.x-f.point.x,goal.z-f.point.z);
            // Use the remaining arc of a short replant. Hitting the new
            // mark at the apex leaves the ankle hanging as it comes down.
            const travel=f.lastStep ? distance*(1-smooth((f.release-dt)/flight)/smooth(f.release/flight)) : distance;
            delta.setY(0).clampLength(0,Math.min(travel,dt*speedLimit/b.unit));
            if(delta.x*(goal.x-f.point.x)+delta.z*(goal.z-f.point.z)<0)delta.setScalar(0);
            delta.y=y;
          }
          goal.copy(f.point).add(delta.clampLength(0,limit)).sub(origin);
          const quickStep=(restart||motion.freeRun&&driving)&&f.quick&&f.release>0;
          if(restart&&(quickStep||shifted)&&u>.42&&!checking){
            goal.y=floor+Math.max(0,f.low-dt*2.67/b.unit);
          }
          const stepHeight=quickStep?.052:restart&&!planting&&speed<1.1?.058:clearance;
          // Include the start of a very short recovery even when the
          // frame spans much of the lift at a low display rate.
          const quickSpan=flight/(restart?2.35:1.6);
          const arch=quickStep?Math.max(u,.28*dt/quickSpan):u;
          goal.y=Math.max(goal.y,floor+stepHeight*Math.sin(Math.PI*arch)/b.unit);
          if(returning){
            const up=smooth((plant.release-.01-plant.age)/.095);
            const next=f.low*b.unit+dt*2.3;
            goal.y=Math.max(goal.y,floor+Math.min(.126*up,next)/b.unit);
          }
          if(descent)goal.y=Math.max(goal.y,f.point.y-origin.y-dt*6.9/b.unit);
          if(fold){
            const at=pose[j].at;
            goal.sub(at).clampLength(0,(hipY-ankleY)*(1-.057*fold)).add(at);
          }
          if(quickStep&&u<.5&&f.roll>0){
            // As the heel leaves the old support, keep the knee bent
            // while the sole unrolls into the recovery.
            const socket=pose[j].at;
            goal.sub(socket).clampLength(0,(hipY-ankleY)*.969).add(socket);
          }
          const elapsed=quickStep?dt*flight/quickSpan:planting&&f.collect?dt*flight/.173:dt;
          f.release=f.release>elapsed*1.01?f.release-elapsed:0;
          axis.setY(0).normalize();
          // A split can point the knee across the shoe. Keep that bend
          // plane when carrying a step into a low crossover.
          const hip=pose[j].at;
          delta.subVectors(foot.at,hip).normalize();
          pole.subVectors(pose[j+1].at,hip);
          pole.addScaledVector(delta,-pole.dot(delta));
          if(alternate||pole.lengthSq()<.01)pole.copy(axis);
          else if(ease)pole.applyQuaternion(yawPitch(ease));
          const at=reach(pose,j,hip,goal,pole,hipY-kneeY,kneeY-ankleY,v(axis.z,0,-axis.x));
          foot.at.copy(at);
        }
      }
      if(planting){
        const hip=pose[j].at,shoe=foot.at;
        const span=hipY-ankleY;
        const fold=smooth((shoe.distanceTo(hip)/span-.943)/.057);
        if(fold){
          axis.set(0,0,1).applyQuaternion(foot.rotation).setY(0).normalize();
          pitch+=.175*fold;
          const next=soleHeight(pitch);
          delta.copy(shoe).addScaledVector(axis,.5*(floor+next)*.175*fold);
          delta.y+=next-floor;
          if(delta.distanceToSquared(hip)<shoe.distanceToSquared(hip)){
            pole.set(axis.z,0,-axis.x);
            shoe.copy(reach(pose,j,hip,delta,axis,hipY-kneeY,kneeY-ankleY,pole));
            foot.rotation.copy(yawPitch(yaw,pitch));
            floor=next;
          }else pitch-=.175*fold;
        }
      }
      // In a tight turn both kneecaps still track their own instep.
      // Let the bend open around the hip-to-ankle axis as the feet pass.
      if((stepping||receiving)&&speed>.6){
        const hip=pose[j].at,knee=pose[j+1].at;
        const depth=side*delta.subVectors(knee,pose[Joint.Hip].at).dot(width);
        if(depth<4.2){
          axis.subVectors(foot.at,hip).normalize();
          pole.subVectors(knee,hip);
          pole.addScaledVector(axis,-pole.dot(axis));
          pole.addScaledVector(width,side*Math.min(8,(4.2-depth)*1.21));
          reach(pose,j,hip,foot.at,pole,hipY-kneeY,kneeY-ankleY,width);
        }
      }
      // Pivot around the loaded forefoot as the heel turns out. Keep
      // this offset out of the swing velocity and shed it on toe-off.
      const contact=Math.max(f.low,foot.at.y-floor)*b.unit;
      if(!f.ready||!motion.freeRun)f.pivot.setScalar(0);
      else if(f.pushing&&!pushing&&contact>.012){
        // Ease out of a short push without delaying the next footfall.
        delta.subVectors(f.point,origin).sub(foot.at).setY(0);
        const step=delta.length()*b.unit;
        if(step>dt*2.25)f.pivot.addScaledVector(delta,1-dt*2.25/step).clampLength(0,.09/b.unit);
      }else if(changing&&pitch>.04&&f.pitch>.04&&contact<.012){
        const turn=smooth((Math.abs(wrap(yaw-f.yaw))/dt-4)/7);
        const toe=7.36+2.48*smooth(f.pitch/.74);
        const before=toe*Math.cos(f.pitch)-ankleY*Math.sin(f.pitch);
        const after=toe*Math.cos(pitch)-ankleY*Math.sin(pitch);
        delta.subVectors(f.point,origin).sub(foot.at).setY(0);
        delta.x+=before*Math.sin(f.yaw)-after*Math.sin(yaw);
        delta.z+=before*Math.cos(f.yaw)-after*Math.cos(yaw);
        const w=turn*smooth((f.pitch-.04)/.13)*(1-smooth((contact-.004)/.008));
        f.pivot.addScaledVector(delta,w*.80).clampLength(0,.10/b.unit);
      }else f.pivot.multiplyScalar(Math.exp(-dt*26));
      f.pushing=pushing;
      if(f.pivot.lengthSq()<.0001)f.pivot.setScalar(0);
      track(f,foot,origin,dt,yaw,pitch,floor);
      // Carry a descending shoe ahead of the belt before impact.
      // Preserve that offset in court space until the shoe unloads.
      // The second swing can reach farther as the root slows down.
      const step=steps[side>0?1:0];
      const gap=f.low*b.unit;
      if(stopTime&&slowing&&!step.posted&&f.fall>.12&&contact>.012){
        const ahead=(foot.at.dot(brakeLine)-pose[Joint.Hip].at.dot(brakeLine))*b.unit;
        const receiving=steps[side>0?0:1].posted;
        const distance=receiving?Math.min(.21,speed*speed*dt/(2*(entrySpeed-speed))):0;
        const target=clamp(.18+distance-ahead,0,receiving?.61:.145);
        const rate=Math.min(receiving?4.4:2.25,Math.max(0,swingSpeed-f.velocity.dot(brakeLine)*b.unit));
        step.reach+=clamp(target-step.reach,0,dt*rate);
        if(gap<.012)step.posted=true;
      }else if(step.reach){
        if(gap<.012)step.posted=true;
        if(!stopTime||gap>.012&&(step.posted||!slowing||f.fall<0))
          step.reach=Math.max(0,step.reach-dt*2.4);
        if(!step.reach)step.posted=false;
      }
      if(f.pivot.lengthSq()||step.reach){
        const hip=pose[j].at;
        goal.copy(foot.at).add(f.pivot).addScaledVector(brakeLine,step.reach/b.unit);
        delta.subVectors(foot.at,hip).normalize();
        pole.subVectors(pose[j+1].at,hip);
        pole.addScaledVector(delta,-pole.dot(delta));
        axis.set(Math.cos(yaw),0,-Math.sin(yaw));
        foot.at.copy(reach(pose,j,hip,goal,pole,hipY-kneeY,kneeY-ankleY,axis));
      }
    }
  };
}

// The ankle can come within millimetres of full reach at toe-off.
// Keep some flex through the push so crossing that limit cannot lock
// the knee and pop it forward on recovery. On the floor, roll around
// the outsole. In flight, let the heel come up towards the hip.
export function softPush(pose:Pose,b:Body,heading:number,speed:number){
  const forward=v(Math.sin(heading),0,Math.cos(heading));
  const span=hipY-ankleY;
  for(const side of sides){
    const j=legJoint(side),hip=pose[j].at,shoe=pose[j+2];
    const trail=(hip.dot(forward)-shoe.at.dot(forward))*b.unit;
    if(trail<=.07)continue;
    const flex=smooth((speed-.62)/.81)*smooth((shoe.at.distanceTo(hip)/span-.919)/.081)*
      smooth((trail-.07)/.18);
    if(!flex)continue;
    const ray=shoe.at.clone().sub(hip).normalize();
    const pole=pose[j+1].at.clone().sub(hip);
    pole.addScaledVector(ray,-pole.dot(ray));
    const axis=v(0,0,1).applyQuaternion(shoe.rotation);
    const pitch=Math.asin(clamp(-axis.y,-1,1)),floor=soleHeight(pitch);
    axis.setY(0).normalize();
    const across=v(axis.z,0,-axis.x);
    const free=smooth(((shoe.at.y-floor)*b.unit-.006)/.062);
    const roll=(1-free)*Math.min((.104+.062*(1-smooth(pitch/.61)))*flex,Math.max(0,1.17-pitch));
    const goal=shoe.at.clone().addScaledVector(ray,-span*.024*flex*free);
    if(roll){
      const lift=soleHeight(pitch+roll);
      // At ground contact the rolling radius is the ankle height.
      goal.addScaledVector(axis,(floor+lift)*.5*roll);
      goal.y+=lift-floor;
    }
    if(goal.distanceToSquared(hip)>=shoe.at.distanceToSquared(hip))continue;
    if(roll)shoe.rotation.premultiply(yawPitch(0).setFromAxisAngle(across,roll));
    shoe.at.copy(reach(pose,j,hip,goal,pole,hipY-kneeY,kneeY-ankleY,across));
  }
}

// Move the belt over the support without moving the ball or the guard hand.
function shiftTorso(pose:Pose,offset:Vector3,width:Vector3,pole:Vector3){
  for(let j=Joint.Hip;j<=Joint.Head;j++)pose[j].at.addScaledVector(offset,j===Joint.Hip?1:j===Joint.Spine?.87:.73);
  for(const side of sides){
    const arm=armJoint(side),root=pose[arm].at;
    pole.subVectors(pose[arm+1].at,root);
    root.addScaledVector(offset,.73);
    const palm=pose[arm+2].at;
    root.sub(palm).clampLength(0,armLength+foreLength-.01).add(palm);
    reach(pose,arm,root,palm,pole,armLength,foreLength,width);
  }
}

// Start at the first acceleration, including the few ticks still labelled Idle.
// The existing stride owns the feet. Only fill the missing part of its load.
export function createStartLoad(b:Body){
  const pose=rest(b),offset=v(),width=v(),pole=v(),toe=v();
  let still=0,age=1,height=0,lastSpeed=0,wasRoute=false,shift=0,rise=0;
  function clearance(shoe:Pose[number]){
    toe.set(0,0,1).applyQuaternion(shoe.rotation);
    return (shoe.at.y-soleHeight(Math.asin(clamp(-toe.y,-1,1))))*b.unit;
  }
  return (source:Pose,dt:number,grounded:boolean,eligible:boolean,speed:number,face:number,route:boolean)=>{
    const hip=source[Joint.Hip].at;
    const burst=smooth(((speed-lastSpeed)/Math.max(dt,.001)-10)/5);
    const accelerating=speed>lastSpeed+dt*2;
    const entry=route&&!wasRoute&&speed>.65&&speed<3.6;
    wasRoute=route;
    lastSpeed=speed;
    if(!grounded||dt<=0||dt>.05){
      still=0;age=1;
      return source;
    }
    const start=still>=.075&&speed>.08;
    still=speed<=.08?still+dt:0;
    if(!eligible){
      age=1;
      return source;
    }
    if(age>.24&&accelerating&&(start||entry)){
      age=0;
      height=rise=hip.y;
      shift=0;
    }
    age+=dt;
    if(age>=.24)return source;

    const right=source[Joint.RFoot],left=source[Joint.LFoot];
    const r=clearance(right),l=clearance(left);
    // Do not manufacture a second plant when both shoes are in flight.
    if(Math.min(r,l)>.012){age=1;return source;}
    // As the gait bends the knee, let it absorb this early drop.
    // Limit the rise into a taller walking stance while both feet are down.
    const press=smooth(age/.073)*(1-smooth((age-.085)/.095));
    const depth=Math.max(0,Math.min(2.55*press,hip.y-height+2.55));
    rise=Math.min(hip.y-depth,rise+dt*60);
    // Let a hard first step unload before the rear toe lifts.
    const drop=Math.min(3,hip.y-rise)*(1-smooth((age-.18)/.06))*
      (1-burst*smooth((age-.042)/.063));
    if(drop<=0){age=1;return source;}
    // When both feet share weight, start centrally. Follow the shoe that
    // stays down as the other lifts, independent of handedness.
    const bias=clamp((r-l)/.024,-1,1);
    shift+=clamp(bias-shift,-dt*25,dt*25);
    width.set(Math.cos(face),0,-Math.sin(face));
    offset.subVectors(left.at,right.at).setY(0).normalize().multiplyScalar(shift*drop*.52);
    offset.y=-drop;
    for(let j=0;j<source.length;j++)place(pose,j,source[j].at,source[j].rotation);
    shiftTorso(pose,offset,width,pole);
    for(const side of sides){
      const j=legJoint(side),socket=pose[j].at;
      pole.subVectors(pose[j+1].at,socket);
      socket.add(offset);
      reach(pose,j,socket,pose[j+2].at,pole,hipY-kneeY,kneeY-ankleY,width);
    }
    return pose;
  };
}


// X09 F2–15, X10 F11–29. The shoe opposite travel loads first.
// Distance sets the next catch. The bounce and the hand switch have
// their own clocks and cannot swap the supporting leg.
export function createSidePush(b:Body){
  const pose=rest(b),pins=sides.map(()=>({
    at:v(),beat:-1,last:v(),turn:yawPitch(),velocity:v(),bend:v(),low:0,lift:0,fall:0
  }));
  const axis=v(),width=v(),forward=v(),offset=v(),goal=v(),pole=v();
  // A running side push displays a different leg from the ordinary stride.
  // Carry the displayed tread and bend plane into a two-foot post stop.
  const ray=v();
  let landing=0,postSupport=false;
  function floorAt(turn:Pose[number]['rotation']){
    const toe=ray.set(0,0,1).applyQuaternion(turn);
    return soleHeight(-Math.asin(clamp(toe.y,-1,1)));
  }
  function receive(origin:Vector3,dt:number){
    landing+=dt;
    let carrying=false;
    for(const side of sides){
      const f=pins[side>0?1:0],j=legJoint(side);
      const hip=pose[j].at,shoe=pose[j+2],knee=pose[j+1].at;
      const low=Math.max(0,shoe.at.y-floorAt(shoe.rotation));
      const lead=f.low*b.unit<.025;
      // Accept the near tread under its incoming momentum. Hold that
      // mark while loaded, then hand it back during the next lift.
      if(lead&&(f.lift||landing>.06&&low*b.unit>.01))f.lift+=dt;
      const take=smooth(f.lift/.04);
      // Brake the receiving shoe to rest over its remaining descent.
      // The other ankle keeps its incoming tangent on the way to the stance.
      const duration=lead?clamp(f.low/Math.max(1,f.fall),.024,.033):.09;
      const t=clamp(landing/duration);
      const blend=lead?take:smooth(t);
      // Let the incoming swing take the load as soon as its tread lands.
      // The lead shoe can still be rolling out of its own blend.
      if(!lead&&blend>=1&&low*b.unit<=.001)postSupport=true;
      if(blend>=1)continue;
      carrying=true;
      goal.copy(f.last).sub(origin);
      if(lead&&f.low*b.unit>.001)goal.addScaledVector(f.velocity,duration*t*(1-.5*t));
      goal.lerp(shoe.at,blend);
      if(!lead)goal.addScaledVector(f.velocity,landing*(1-t)**2);
      axis.subVectors(shoe.at,hip).normalize();
      pole.subVectors(knee,hip).projectOnPlane(axis).normalize();
      pole.lerp(f.bend,1-smooth(landing/.085));
      shoe.rotation.slerp(f.turn,1-blend);
      const floor=floorAt(shoe.rotation);
      goal.y=floor+(lead?mix(f.low,low,smooth(t)):f.low*(1-t)**2+low*t**3);
      // The push used the runner's lateral axis, not the turned shoe.
      // Carry it into the plant so the shin does not twist on handoff.
      ray.set(1,0,0).applyQuaternion(shoe.rotation).lerp(width,1-smooth(landing/.09));
      shoe.at.copy(reach(pose,j,hip,goal,pole,hipY-kneeY,kneeY-ankleY,ray));
    }
    if(!carrying)landing=0;
  }
  // Model-space distance per weight transfer. Larger bodies travel
  // farther on the same step. Stance is the supported fraction.
  const step=33,stance=.58;
  let pace=0,stopping=false,receiver=0,returnWeight=1;
  let phase=0,weight=0,age=0,sign=0,release=0;
  const sample=(source:Pose,origin:Vector3,dt:number,grounded:boolean,active:boolean,speed:number,travel:number,face:number,receivingLeg=0,post=false)=>{
    if(!post||!grounded||dt<=0||dt>.05){landing=0;postSupport=false;}
    if(!grounded||dt<=0||dt>.05){
      landing=weight=release=pace=receiver=0;stopping=false;returnWeight=1;
      return source;
    }
    // Rejoin at the same rate as an ordinary push fades, even on cancellation.
    if(!active||!weight){receiver=0;returnWeight=1;}
    else if(receivingLeg){receiver=receivingLeg;returnWeight=0;}
    else if(receiver){
      returnWeight=Math.min(1,returnWeight+dt*9);
      if(returnWeight===1)receiver=0;
    }
    // Hand the feet back to the existing brake while there is still
    // room to step. Waiting for zero speed drags both shoes into idle.
    if(!active||speed<.12||speed>pace+dt*2)stopping=false;
    // The facing passes through sideways during a braking reversal.
    // Keep the existing plant until the player drives into the new lane.
    else if((weight>.9||!weight)&&speed<pace-dt*5)stopping=true;
    pace=speed;
    const direction=Math.sin(face-travel);
    const strength=active&&!stopping?smooth((Math.abs(direction)-.81)/.15)*smooth((speed-.09)/.65):0;
    if(!strength&&!weight&&!release&&!landing)return source;
    if(!weight&&strength){
      phase=age=0;
      sign=Math.sign(direction);
      axis.set(Math.sin(travel),0,Math.cos(travel));
      for(const f of pins)f.beat=-1;
    }
    const priorWeight=weight;
    const aim=sign*direction>0&&axis.x*Math.sin(travel)+axis.z*Math.cos(travel)>.85?strength:0;
    weight+=clamp(aim-weight,-dt*(stopping?5.5:9),dt*13);
    if(!active)weight=0;
    if(!weight&&!release&&!landing)return source;
    // Keep the action pose intact for the next handle, gather or spin.
    for(let j=0;j<source.length;j++)place(pose,j,source[j].at,source[j].rotation);
    if(!weight){
      const arriving=post&&priorWeight>0&&age>dt&&!receivingLeg&&
        pins.every(f=>f.bend.lengthSq()>.5)&&pins.some(f=>f.low*b.unit<.025&&f.fall>=0)&&
        pins.some(f=>f.low*b.unit>.04&&f.fall>0);
      if(landing||arriving){
        release=0;
        receive(origin,dt);
        return pose;
      }
      // Ease only the remaining ankle travel into the next grounded action.
      let moving=false;
      for(const side of sides){
        const j=legJoint(side),f=pins[side>0?1:0],shoe=pose[j+2];
        const target=f.last.clone().sub(origin);
        if(j!==receivingLeg&&target.distanceTo(shoe.at)*b.unit>dt*8.8){
          goal.subVectors(shoe.at,target).clampLength(0,dt*8.8/b.unit).add(target);
          shoe.rotation.slerp(f.turn,release);
          const toe=v(0,0,1).applyQuaternion(shoe.rotation);
          goal.y=Math.max(goal.y,soleHeight(Math.asin(clamp(-toe.y,-1,1))));
          pole.subVectors(pose[j+1].at,pose[j].at);
          shoe.at.copy(reach(pose,j,pose[j].at,goal,pole,hipY-kneeY,kneeY-ankleY,v(toe.z,0,-toe.x)));
          moving=true;
        }
        f.last.copy(shoe.at).add(origin);f.turn.copy(shoe.rotation);
      }
      release=moving?Math.max(0,release-dt*10):0;
      return pose;
    }
    age+=dt;
    phase+=dt*speed/(step*b.unit);
    const w=smooth(weight),beat=Math.floor(phase),u=phase-beat;
    const load=1-smooth((u-.20)/.49);
    const press=load*(beat?smooth(u/.29):smooth(age/.105));
    const trailing=beat%2===0;
    // Sink into the receiving knee, then move the belt away from the
    // post. Keep both palms in their existing world-space sockets.
    offset.copy(axis).multiplyScalar((trailing?-2.25:.68)*press*w);
    offset.y=-w*(.45+(trailing?1.48:.93)*press);
    if(!beat){
      // Drive out of the deeper starting stance before the first catch.
      const extend=smooth((u-.36)/.42)*(1-smooth((u-.78)/.22));
      offset.addScaledVector(axis,1.1*w*extend);
      offset.y+=1.05*w*extend;
    }
    forward.set(Math.sin(face),0,Math.cos(face));
    width.set(forward.z,0,-forward.x);
    // The brake owns belt loading while its receiving leg is still
    // supporting. Keep the other tread and lateral beat live for handback.
    if(receivingLeg)offset.setScalar(0);
    else{
      if(receiver)offset.multiplyScalar(smooth(returnWeight));
      shiftTorso(pose,offset,width,pole);
    }
    for(const side of sides){
      const j=legJoint(side),socket=pose[j].at,shoe=pose[j+2];
      const rear=side===sign;
      const f=pins[side>0?1:0];
      if(j===receivingLeg){
        f.bend.setScalar(0);
        f.at.copy(shoe.at).add(origin);f.beat=beat;
        f.last.copy(f.at);f.turn.copy(shoe.rotation);
        continue;
      }
      const launching=rear&&phase<2;
      const plant=launching?.765:rear?stance:.45;
      const contact=rear===trailing&&u<plant;
      const t=(phase+(rear?0:1))%2;
      const swing=clamp((t-plant)/(2-plant));
      const arc=Math.sin(Math.PI*swing);
      const pitch=(rear?.29:.15)*smooth((t-plant+.26)/.46)*(1-smooth((t-plant-.28)/.7));
      const yaw=face+side*(rear?.21:.40);
      // Set the leading catch under the body, with more travel left
      // in the loaded trailing leg before the foot rolls off its toe.
      const advance=(rear?-10.5:3.9+stance*step)-step*t+2*step*smooth(swing);
      goal.copy(axis).multiplyScalar(advance).addScaledVector(forward,rear?-3.4:3.4);
      if(!beat){
        // Start from the live stagger, including a launch off either hand.
        if(f.beat<0){f.at.copy(shoe.at).add(origin);f.beat=0;}
        if(!rear)goal.lerp(f.at.clone().sub(origin),1-smooth(phase));
      }
      if(contact){
        if(f.beat!==beat){f.at.copy(goal).add(origin);f.beat=beat;}
        goal.subVectors(f.at,origin);
      }else if(launching){
        const from=f.at.clone().sub(origin);
        from.addScaledVector(axis,2*step*smooth(swing));
        goal.lerp(from,1-smooth(swing));
      }
      if(!contact){
        // Leave a shoe between the feet on recovery. Begin folding
        // the free leg before both legs are at full width.
        const away=rear?-1:1;
        const distance=away*goal.dot(axis);
        const edge=launching?37-6*smooth(swing/.45):rear?31:26;
        goal.addScaledVector(axis,away*(clamp(distance,5.85,edge)-distance));
      }
      const lift=!beat&&!rear?3.2*Math.sin(Math.PI*phase):3.7*arc**2.9;
      goal.y=soleHeight(pitch)+lift;
      goal.addScaledVector(forward,soleHeight(pitch)*pitch);
      let share=stopping?smooth(rear?weight/.72:(weight-.44)/.56):w;
      const drive=j===receiver?w*smooth(returnWeight):w;
      if(j===receiver)share*=smooth(returnWeight);
      if(stopping){
        const gap=goal.distanceTo(shoe.at)*b.unit;
        const replant=smooth((gap-.08)/.20)*3.8*Math.sin(share*Math.PI);
        goal.y=Math.max(goal.y,soleHeight(pitch)+replant);
      }
      shoe.rotation.slerp(yawPitch(yaw,pitch),share);
      goal.lerp(shoe.at,1-share);
      // A change of heading can replace the original swing in one tick.
      // Ease the change of mark through the moving ankle.
      if(priorWeight>.15&&!contact){
        const from=f.last.clone().sub(origin);
        const height=goal.y;
        goal.sub(from).setY(0).clampLength(0,dt*9/b.unit).add(from);
        goal.y=height;
      }
      pole.subVectors(pose[j+1].at,socket).normalize();
      pole.lerp(forward.clone().addScaledVector(width,side*(rear?.31:.54)),drive);
      socket.add(offset);
      // Leave room to flex the knee even at the widest part of the catch.
      const span=(hipY-ankleY)*.955;
      const flat=goal.clone().sub(socket).setY(0);
      const limit=Math.sqrt(Math.max(0,span*span-(socket.y-goal.y)**2));
      if(limit>0&&flat.length()>limit)goal.addScaledVector(flat,drive*(limit/flat.length()-1));
      shoe.at.copy(reach(pose,j,socket,goal,pole,hipY-kneeY,kneeY-ankleY,width));
      f.lift=0;
      f.velocity.copy(shoe.at).add(origin).sub(f.last).multiplyScalar(1/dt).setY(0);
      const low=Math.max(0,shoe.at.y-floorAt(shoe.rotation));
      f.fall=(f.low-low)/dt;
      f.low=low;
      ray.subVectors(shoe.at,socket).normalize();
      f.bend.subVectors(pose[j+1].at,socket).projectOnPlane(ray).normalize();
      f.last.copy(shoe.at).add(origin);f.turn.copy(shoe.rotation);
    }
    release=w;
    return pose;
  };
  return Object.assign(sample,{postSupport:()=>postSupport});
}
