import {reach as solveLeg} from '../../toon/rig';
import {soleHeight} from '../../toon/shoes';
import type { Vector3 } from 'three';
import { EWebAction as A, type MatchState, type PlayerState } from '../../../../src/sim/types';
import type { Pose } from '../../../../src/render/toon/rig';
import { ankleY, clamp, Joint, mix, smooth, v } from '../../../../src/render/toon/mesh';
import type { Body, Side } from '../../../../src/render/toon/roster';

export type PressureFoot={pin:Vector3;rise:number;planted:boolean};
// When a guard rushes the carrying shoulder, drive the live bounce out
// ahead of that knee. Tuck it across the belt as the defender passes.
// Keep this separate from the actual change of hand.
export function createShieldLoad(b:Body){
  const u=b.unit;
  let mark=-1,last=-Infinity,load=0;
  return (s:MatchState,p:PlayerState,pose:Pose,hand:Side,ball:Vector3,free:number,brace:boolean,init:boolean)=>{
    const dt=s.live-last;
    last=s.live;
    if(init||!(dt>0&&dt<=.05)||!free)mark=-1;
    if(init||!(dt>0)||!free||mark<0&&!brace)return;
    const side=pose[Joint.LThigh].at.clone().sub(pose[Joint.RThigh].at).setY(0).normalize();
    const ahead=side.clone().set(-side.z,0,side.x);
    let weight=0,turn=0,guard=-1;
    for(const q of s.players){
      if(q.team===p.team||q.down||q.air)continue;
      const x=q.x-p.x,z=q.y-p.y;
      const flank=hand*(x*side.x+z*side.z),front=x*ahead.x+z*ahead.z;
      if(q.index!==mark&&(!brace||-(q.vx*x+q.vy*z)<2.4*Math.hypot(x,z)))continue;
      const w=smooth((flank-.29)/.23)*smooth((1.02-flank)/.22)*
        smooth((front+.59)/.34)*smooth((.82-front)/.24);
      if(w>weight){
        weight=w;
        turn=smooth((front-.035)/.38);
        guard=q.index;
      }
    }
    if(mark<0)load=0;
    mark=guard;
    if(guard<0)return;
    load=Math.min(1,load+(dt>.05?1/60:dt)*16);
    const tuck=turn*smooth((ball.y*u-.62)/.26);
    const width=.15-.097*smooth(tuck/.69)+.038*tuck;
    const point=pose[Joint.Hip].at.clone().addScaledVector(side,width*hand/u)
      .addScaledVector(ahead,(.595-.319*tuck)/u);
    const blend=weight*free*load;
    ball.x+=(point.x-ball.x)*blend;
    ball.z+=(point.z-ball.z)*blend;
  };
}

// At a braking split the next tread can still be descending when the
// outside leg runs out of reach. Accept the load before its first roll,
// then swing the released shoe once to the new side of the pelvis.
function pressureSupport(u:number){
  const priorFoot=v(),pin=v(),toe=v(),landing=v();
  let oldSpan=0,lastSide=0,oldGap=0,support=0,weight=0,swing=0,returning=0;
  const reset=()=>{lastSide=support=weight=swing=returning=0;};
  function sole(f:Pose[number]){
    return soleHeight(-Math.asin(clamp(v(0,0,1).applyQuaternion(f.rotation).y,-1,1)));
  }
  function place(pose:Pose,k:number,target:Vector3,turn:number){
    const shoe=pose[k],hip=pose[k-2].at,knee=pose[k-1].at;
    const a=hip.distanceTo(knee),b=knee.distanceTo(shoe.at);
    const pole=knee.clone().sub(hip).normalize().lerp(v(0,0,1).applyQuaternion(shoe.rotation),turn);
    shoe.at.copy(solveLeg(pose,k-2,hip,target,pole,a,b,v(1).applyQuaternion(shoe.rotation)));
  }
  function apply(pose:Pose,origin:Vector3,across:Vector3,speed:number,dt:number){
    const side=support||(pose[Joint.RFoot].at.y<pose[Joint.LFoot].at.y?-1:1);
    const stance=side<0?Joint.RFoot:Joint.LFoot,other=side<0?Joint.LFoot:Joint.RFoot;
    const shoe=pose[other],base=pose[stance];
    const h=sole(shoe),gap=(shoe.at.y-h)*u;
    const heel=(base.at.y-sole(base))*u;
    const hip=pose[stance-2].at,knee=pose[stance-1].at;
    const length=hip.distanceTo(knee)+knee.distanceTo(base.at);
    const span=base.at.distanceTo(hip)/length;
    const extended=span>.85&&span>oldSpan;
    oldSpan=span;
    if(!support&&lastSide===side&&speed>1&&speed<3.5&&extended&&
       gap>.10&&oldGap>gap&&heel<.003){
      support=side;
      pin.copy(shoe.at).add(origin);
      const approach=pin.clone().sub(priorFoot).setY(0);
      pin.add(approach.clampLength(0,speed*dt/u));
      // Land outside the knee line by half a tread on a crowded cut.
      const outside=v(-side,0,0).applyQuaternion(shoe.rotation).setY(0).normalize();
      pin.addScaledVector(outside,3);
    }
    priorFoot.copy(shoe.at).add(origin);lastSide=side;oldGap=gap;
    if(!support)return;
    // Do not carry an old support across a stopped cut or beyond
    // reach if the anticipated transfer does not develop.
    const stranded=!swing&&pin.clone().sub(origin).setY(h).distanceTo(pose[other-2].at)>length;
    if(!swing&&(returning||speed<1||stranded))returning+=Math.max(speed,1)*dt;
    if(!swing&&!returning){
      if(heel>.005){
        landing.copy(pose[Joint.Hip].at).add(origin).addScaledVector(across,side*.28/u);
      }else toe.copy(base.at).add(origin);
    }
    if(swing||(!returning&&heel>.005)){
      const stride=Math.max(.25,Math.hypot(toe.x-landing.x,toe.z-landing.z)*u);
      if(swing<1)swing=Math.min(1,swing+dt*(speed+2.5)/stride);
      else if(returning||(heel>.005&&gap<.003)||speed<1||
              landing.clone().sub(origin).setY(hip.y).distanceTo(hip)>.6*length)
        returning+=Math.max(speed,1)*dt;
      const goal=toe.clone().lerp(landing,smooth(swing)).sub(origin);
      goal.y=sole(base)+Math.sin(Math.PI*swing)*.098/u;
      goal.lerp(base.at,smooth(returning/.042));
      const turn=smooth(swing)*(1-smooth(returning/.042));
      if(returning<.042)place(pose,stance,goal,turn);
    }
    weight=clamp(weight+(swing>=1||returning?-1:1)*dt*24);
    if(weight){
      const target=shoe.at.clone().lerp(pin.clone().sub(origin),smooth(weight));
      target.y=mix(shoe.at.y,h,smooth(weight));
      place(pose,other,target,0);
    }
    if(!weight&&returning>=.042)reset();
  }
  return {apply,reset};
}

// Live pressure cuts. The last free shoe opens diagonally while the
// incoming post supports the dip. Use the live bounce phase so one
// stroke can flow into either a stop or an accelerating cut.
export function createPressureCut(b:Body){
  const u=b.unit;
  let shift=0,sink=0,turn=0,first=0,leave=0,lane=0,clearance=0,reach=0,high=.14,space=0;
  let on=false,from=1,post=-1,age=0,release=1,stroke=false,prior=0;
  const support=pressureSupport(u);
  let sell=0;
  let back=false,shield=false,returning=false,loading=false;
  return (s:MatchState,p:PlayerState,hand:Side,dt:number,init:boolean,live:boolean,
          across:Vector3,forward:Vector3,feet:readonly PressureFoot[])=>{
    const draw=p.pose==='Carry_Retreat'||p.pose==='Carry_BackSplit';
    const active=draw||p.pose==='Carry_Split';
    const check=live&&!init&&dt>0&&dt<=.05&&p.pose==='Carry_Split'&&p.actionId===A.Dribble&&!p.air&&!p.down&&!s.stop;
    if(!check)support.reset();
    if(init||!live||dt<=0||dt>.05){
      on=stroke=loading=returning=false;
      release=1;
      if(!live)return;
      // A replay can seek directly into a live exchange. A negative
      // clock jump is not elapsed time for the weight shift.
      dt=0;
    }
    const phase=p.actionPhase;
    // Steering can straighten briefly while the incoming dribble is in
    // flight. Finish the weight shift once, through the same return.
    const waiting=p.pose==='Carry_Load'||loading&&!active&&(phase<.36||phase>.64);
    loading=waiting;
    const starting=active&&(!stroke||returning&&prior>=.36);
    if(waiting||active){
      if(!on){shift=sink=turn=leave=age=0;}
      else if(release)age=.115*(1-clamp(release/.16));
      if(!on||starting){
        // A body check can swap the pose hand a tick early. On a mirrored
        // court the ball lane and the paired shoe pins remain authoritative.
        const palm=(s.ballX-p.x)*p.faceY-(s.ballY-p.y)*p.faceX;
        from=Math.abs(palm)>.05?Math.sign(palm):hand;
        const right=feet[0],left=feet[1];
        const lead=left.pin.clone().sub(right.pin).dot(forward);
        post=left.planted!==right.planted?(left.planted?1:-1):
          Math.abs(left.rise-right.rise)>1?Math.sign(right.rise-left.rise):
          Math.abs(lead)>3?Math.sign(lead):-from;
        lane=0;high=.14;
        space=0;
        first=0;
      }
      if(active){back=draw;shield=p.pose==='Carry_Retreat';}
      else back=shield=false;
      release=0;
      age+=dt;
      first+=dt;
      on=true;
    }else{
      if(!on)return;
      release+=dt;
      if(release>=.16){on=stroke=false;return;}
    }
    if(starting)returning=false;
    if(active&&phase<.36)returning=true;
    prior=phase;
    stroke=active;
    const away=1-smooth(release/.16);
    const open=smooth(age/.115)*away;
    // Signed fraction of a dribble cycle. Floor at zero, rise above zero.
    const t=active?(returning?phase:phase-1):.42;
    const through=active?smooth((t+.44)/.40)*(1-smooth((t-.055)/.36)):0;
    const outside=active?smooth((t+.15)/.42):waiting?0:1;
    const sign=shield?from:from*(1-2*outside);
    const lean=post*.45*(1-outside)+sign*.55;
    const drive=waiting?0:smooth((t+.10)/.35);
    const side=open*lean*.11;
    shift+=clamp(side-shift,-dt*1.86,dt*1.86);
    turn+=clamp(open*sign-turn,-dt*16,dt*16);
    const depth=open*((back?-.065:.018)-.041*through);
    leave+=clamp(depth-leave,-dt*.96,dt*.96);
    const bend=open*(.085+.098*through-.035*drive);
    sink+=clamp(bend-sink,-dt*1.64,dt*1.64);
    if(active){
      let target=0;
      for(const q of s.players)if(q.team!==s.team&&!q.down){
        const x=q.x-p.x,z=q.y-p.y;
        const lat=(shield?from:-from)*(x*across.x+z*across.z);
        const f=x*forward.x+z*forward.z;
        const guard=shield?smooth((lat-.25)/.32):smooth((lat+.05)/.33);
        target=Math.max(target,guard*smooth((1.24-lat)/.37)*smooth((f+.20)/.40)*smooth((1-f)/.41));
      }
      space+=clamp(target-space,-dt*5,dt*7);
    }
    // If a defender bites directly ahead, carry the high return outside
    // the shoulder, then turn the wrist up court for the next push. The
    // floor and the passage through the stance keep their normal path.
    if(starting||waiting||init||phase>=.86)sell=0;
    if(active&&returning&&!back&&phase<.08){
      const drive=smooth((Math.hypot(p.vx,p.vy)-1)/.6);
      for(const q of s.players){
        if(q.team===p.team||q.actionId!==A.DefenderBite||q.actionPartner!==p.index)continue;
        const x=q.x-p.x,z=q.y-p.y;
        const close=smooth((.95-Math.hypot(x,z))/.16);
        const square=smooth((.43-Math.abs(x*p.faceY-z*p.faceX))/.21);
        sell=Math.max(sell,drive*close*square);
      }
    }
    const carry=sell*smooth((phase-.174)/.166)*(1-smooth((phase-.70)/.16));
    // The pocket sets arm targets. When the feet have settled, origin
    // supplies the world offset for a second pass between the shins.
    // Work in metres along the hip axes, keeping the live vertical beat.
    const thread=(pose:Pose,ball:Vector3,weight:number,origin?:Vector3)=>{
      const hip=pose[Joint.Hip].at;
      const side=pose[Joint.LThigh].at.clone().sub(pose[Joint.RThigh].at).setY(0).normalize();
      const ahead=side.clone().set(-side.z,0,side.x);
      let nearSide=lane>0;
      if(!lane){
        const forwardAt=(key:Joint)=>pose[key].at.clone().sub(hip).dot(ahead)*u;
        const near=forwardAt(from===1?Joint.LShin:Joint.RShin);
        const back=forwardAt(from===1?Joint.LFoot:Joint.RFoot);
        const far=forwardAt(from===1?Joint.RShin:Joint.LShin);
        const front=forwardAt(from===1?Joint.RFoot:Joint.LFoot);
        const lead=.4*(far-near)+.6*(front-back);
        // If the receiving leg leads, enter in front of the sending
        // knee. A retreat with both feet back also leaves that lane open.
        // On a running exchange with both shoes trailing and the new
        // knee already driving up, the rising ball must beat that knee.
        const passing=Math.hypot(p.vx,p.vy)>3&&back<-.285&&front<-.08&&far>.20;
        const open=!passing&&((lead>-.010&&back<.155&&(far>.215||front<-.268||lead>.09))
          ||(near<.25&&back<-.235&&front<-.34));
        // Before the push a rocking stance can trade lead twice.
        // Approach the new pocket from the current shoulder.
        if(!origin){
          const trail=smooth((lead+.153)/.266)*smooth((far-.161)/.126);
          const opening=smooth((.29-near)/.11)*smooth((-.286-front)/.096);
          const aim=.041+.269*Math.max(trail,opening);
          high+=clamp(aim-high,-dt*4,dt*4);
        }
        if(open){
          clearance=smooth((near-.275)/.107);
          reach=smooth((.26-far)/.17);
        }else{
          clearance=.156-.090*smooth((back+.043)/.26);
          reach=.167-.145*smooth((front+.25)/.36)*smooth((near-.32)/.085);
        }
        // Commit on the descent so swapping feet cannot reverse the ball.
        if(origin&&t>=-.191)lane=open?1:-1;
        nearSide=open;
      }
      const rise=Math.sin(.5*Math.PI*clamp(t/.23));
      let x=t<0?-.50*Math.sin(.5*Math.PI*clamp(-t/.235)):
        (.522-.037*space)*rise*(.72+.28*smooth((t-.04)/.155));
      let z:number;
      if(nearSide){
        // The far knee can close during a hard brake. Tuck behind it
        // through the low, then bring the ball up beside the lead leg.
        if(origin&&t<.054){
          const knee=pose[from===1?Joint.RShin:Joint.LShin].at;
          const far=knee.clone().sub(hip).dot(ahead)*u;
          reach=Math.max(reach,smooth((.297-far)/.141));
          const shin=pose[from===1?Joint.LShin:Joint.RShin].at;
          if(t<-.045)clearance=Math.max(clearance,smooth((shin.clone().sub(hip).dot(ahead)*u-.276)/.108));
        }
        x+=.091*smooth((t+.214)/.119)*(1-smooth((t+.078)/.153))
          -.08*reach*smooth((t+.09)/.14)*(1-smooth((t-.038)/.16));
        z=.29+.136*smooth((t+.237)/.115)-.484*smooth((t+.116)/.202)+.246*smooth((t-.055)/.179)
          +.018*smooth((t+.147)/.066)*(1-smooth((t+.060)/.052))
          +.122*clearance*smooth((t+.221)/.096)*(1-smooth((t+.094)/.13))
          -.143*reach*smooth((t+.097)/.14)*(1-smooth((t-.07)/.122));
      }else{
        x+=reach*smooth((t+.179)/.143)*(1-smooth((t+.043)/.159));
        z=-clearance+(.49+clearance)*smooth((t+.094)/.205)
          -(.069+.145*space)*smooth((t-.109)/.148);
      }
      // Keep an early change of the leading foot out of the high carry.
      if(t<-.107)z=mix(high,z,smooth((t+.218)/(nearSide?.081:.111)));
      const spot=hip.clone().addScaledVector(side,-from*x/u).addScaledVector(ahead,z/u);
      if(origin)spot.add(origin);
      ball.x+=weight*(spot.x-ball.x);
      ball.z+=weight*(spot.z-ball.z);
    };
    return {
      automatic:true,
      redirect:true,
      settle(pose:Pose,origin:Vector3,ball:Vector3){
        if(!active||shield)return;
        if(check)support.apply(pose,origin,across,Math.hypot(p.vx,p.vy),dt);
        const low=smooth((t+.24)/.067)*(1-smooth((t-.12)/.093));
        if(!low)return;
        thread(pose,ball,low,origin);
        if(back)return;
        // A raised receiving toe can travel with the split at the floor.
        // Leave room inside that shoe, then unwind toward the new palm.
        const foot=pose[from>0?Joint.RFoot:Joint.LFoot];
        // Keep a low rolling heel and an extended stride on their own
        // thread. Only a tucked, fully lifted shoe closes this lane.
        const height=foot.at.y+origin.y;
        const middle=pose[Joint.Hip].at.clone().add(origin).setY(ball.y);
        const ankle=foot.at.clone().add(origin).setY(ball.y);
        const distance=ankle.distanceTo(middle)*u;
        const free=smooth((.41-ball.y*u)/.14)*smooth((height-2*ankleY)/.8)
          *(1-smooth((distance-.36)/.04));
        if(!free)return;
        const tip=v(0,-2,7).applyQuaternion(foot.rotation).add(foot.at).add(origin);
        const close=smooth((.34-tip.distanceTo(ball)*u)/.16);
        if(close){
          const inward=pose[Joint.LThigh].at.clone().sub(pose[Joint.RThigh].at).setY(0).normalize().multiplyScalar(from);
          const ahead=inward.clone().set(-inward.z*from,0,inward.x*from);
          const turn=smooth((t+.025)/.085);
          ball.addScaledVector(inward,low*free*close*(3.7+4.3*turn))
            .addScaledVector(ahead,low*free*close*(1.2-2.2*turn));
          // When the receiving foot crosses under the hip, send the low
          // through the open channel instead of chasing the moving toe.
          const cross=1-smooth((distance-.275)/.10);
          const lane=middle.addScaledVector(inward,2*(1-turn));
          const open=smooth((lane.distanceTo(tip)*u-.215)/.06);
          const y=ball.y;
          ball.lerp(lane,free*low*cross*open*smooth(close/.5));
          ball.y=y;
        }
      },
      pitch:open*(.10+.14*through-(back?.09:0)),
      roll:-shift+open*.045*from*through,
      yaw:.17*turn+open*(back?.11*post:0),
      pressure:open,waiting,
      elbow:sell*smooth((phase-.16)/.21)*(1-smooth((phase-.665)/.172)),
      load(hip:Vector3){
        hip.addScaledVector(across,shift/u).addScaledVector(forward,leave/u);
        return -sink/u;
      },
      step(leg:Side,goal:Vector3,lift:number){
        const anchor=leg===post;
        const plant=waiting?0:smooth((t+.17)/.15);
        const step=anchor?plant:1;
        const width=shield?.307:.353;
        const depth=anchor?.153:back?-.251:-.185;
        const w=open*(waiting?.52:1)*step;
        goal.addScaledVector(across,w*(leg*width/u-goal.dot(across)))
          .addScaledVector(forward,w*(depth/u-goal.dot(forward)));
        const stride=smooth(first/.068)*(1-smooth((first-.068)/.11));
        const roll=active?plant*(1-smooth((t-.03)/.16)):0;
        const push=anchor?roll:stride;
        const running=smooth((Math.hypot(p.vx,p.vy)-2.45)/2.35);
        const enter=1-smooth((t-.04)/.27);
        return Math.max(lift*(1-open*(anchor?1-plant:1)*(1-running*(1-enter))),.088/u*push*away);
      },
      pocket(ball:Vector3,pose:Pose){
        if(waiting){
          // A check may finish in the air on either side of the low.
          // Retain the actual floor and rise through the change of action.
          const beat=phase>.5?phase-1:phase;
          const low=1-smooth((Math.abs(beat)-.023)/.044);
          const air=1-smooth((Math.abs(beat)-.18)/.17);
          const lane=(s.ballX-p.x)*p.faceY-(s.ballY-p.y)*p.faceX;
          const fit=smooth((.36-Math.abs(lane))/.23);
          const lead=smooth(age/.054)*air;
          const x=mix(ball.dot(across)*u,lane*1.18,fit);
          ball.addScaledVector(across,lead*(x/u-ball.dot(across)))
            .addScaledVector(forward,lead*fit*((.28-.17*fit)/u-ball.dot(forward)));
          ball.y+=(Math.max(.149,s.ballZ-.04*low)/u-ball.y)*air;
          return;
        }
        const w=active?smooth((t+.43)/.195)*(1-smooth((t-.215)/.148)):0;
        if(w){
          if(shield){
            ball.addScaledVector(across,w*(from*(.485-.026*space)/u-ball.dot(across)))
              .addScaledVector(forward,w*((.09-.315*space)/u-ball.dot(forward)));
          }else thread(pose,ball,w);
          const low=1-smooth((Math.abs(t)-.021)/.042);
          ball.y+=(Math.max(.149,s.ballZ-.05*low-.078*(1-low))/u-ball.y)*w;
        }
        if(carry){
          const side=pose[Joint.LThigh].at.clone().sub(pose[Joint.RThigh].at).setY(0).normalize();
          const front=side.clone().set(-side.z,0,side.x);
          const width=.55-.59*smooth((phase-.454)/.275);
          const depth=.374-.31*smooth((phase-.24)/.202)+.497*smooth((phase-.45)/.4);
          const spot=pose[Joint.Hip].at.clone().addScaledVector(side,-from*width/u)
            .addScaledVector(front,depth/u);
          spot.y=(s.ballZ+.028*smooth((phase-.41)/.14)*(1-smooth((phase-.602)/.13)))/u;
          ball.lerp(spot,carry);
        }
      }
    };
  };
}
