import {yieldIntoPush} from './yieldIntoPush';
import type {Vector3} from 'three';
import {EWebAction as A,type PlayerState} from '../../../sim/types';
import {ankleY,clamp,hipY,kneeY,legJoint,mix,smooth,v,wrap} from '../../toon/mesh';
import {reach,yawPitch,type Pose} from '../../toon/rig';
import {sides,type Body} from '../../toon/roster';
import {soleHeight} from '../../toon/shoes';

// Read the displayed shoes after the existing stride and lateral push writers.
function step(pose:Pose,origin:Vector3){
  return sides.map(side=>{
    const j=legJoint(side),shoe=pose[j+2];
    const axis=v(0,0,1).applyQuaternion(shoe.rotation);
    const pitch=-Math.asin(clamp(axis.y,-1,1)),yaw=Math.atan2(axis.x,axis.z);
    const at=shoe.at.clone().add(origin);
    const pole=pose[j+1].at.clone().sub(pose[j].at).projectOnPlane(shoe.at.clone().sub(pose[j].at).normalize());
    const bend=pole.length();
    return {at,pole:pole.normalize(),bend,yaw,pitch,low:at.y-soleHeight(pitch),velocity:v()};
  });
}
type Feet=ReturnType<typeof step>;

// Roll through successive tread contacts. The ankle travels by the
// integral of the supporting radius as the heel comes up.
function roll(from:Pick<Feet[number],'at'|'yaw'|'pitch'>,pitch:number){
  const at=from.at.clone(),delta=(pitch-from.pitch)/6;
  for(let k=0;k<6;k++)at.addScaledVector(v(Math.sin(from.yaw),0,Math.cos(from.yaw)),
    delta*soleHeight(from.pitch+(k+.5)*delta));
  at.y=soleHeight(pitch);
  return at;
}

export function createFinishStep(b:Body){
  const unit=b.unit;
  const prior=v();
  let runningSpeed=0;
  let last:Feet|undefined;
  let plan:{start:Feet,serial:number,lead:number,age:number,air:number,
    flying?:boolean,receipt?:number,span:number,mark:Vector3,yaw:number,axis:Vector3}|undefined;
  function reset(){last=plan=undefined;}
  function apply(p:PlayerState,pose:Pose,origin:Vector3,dt:number,ground:boolean,eligible:boolean){
    if(!eligible||('scoreStyle' in p&&p.scoreStyle)||dt<=0||dt>.05){reset();return;}
    const a=p.actionId;
    if(a===A.Dribble&&ground){
      runningSpeed=Math.hypot(p.vx,p.vy);
      if(!(runningSpeed>2)){reset();return;}
      const feet=step(pose,origin);
      if(last)feet.forEach((f,i)=>f.velocity.subVectors(f.at,last![i].at).multiplyScalar(1/dt));
      prior.copy(pose[0].at).add(origin);
      last=feet;plan=undefined;
      return;
    }
    if(a!==A.Floater&&a!==A.Layup_L&&a!==A.Layup_R&&a!==A.ScoopLayup){reset();return;}
    if(last&&ground){
      const axis=v(p.vx,0,p.vy),speed=axis.length();
      axis.normalize();
      const lead=last[0].low>last[1].low?0:1;
      const swing=last[lead],support=last[1-lead];
      if(a!==A.ScoopLayup&&speed>3&&support.low*unit<.01&&swing.low*unit>.09&&swing.velocity.dot(axis)*unit>2){
        // Blend native travel with the turn already visible in the pelvis.
        const travel=pose[0].at.clone().add(origin).sub(prior);
        travel.y=0;
        if(travel.dot(axis)>0)axis.lerp(travel.normalize(),.65).normalize();
        // A straight leg has no reliable bend direction. Ease from the
        // displayed shoe bearing to the measured knee before the exchange.
        if(a===A.Floater)for(const foot of last){
          if(foot.bend<1){
            const forward=v(Math.sin(foot.yaw),0,Math.cos(foot.yaw));
            foot.pole.lerp(forward,1-smooth(foot.bend));
          }
        }
        const span=.081;
        const thigh=pose[legJoint(sides[lead])].at;
        const yaw=Math.atan2(axis.x,axis.z);
        const mark=thigh.clone().add(origin).addScaledVector(axis,(span-dt)*.62*speed/unit);
        // Reach past the approaching pelvis, leaving room for the trailing shin.
        if(a===A.Floater)mark.addScaledVector(axis,Math.min(.188,speed*.04)/unit);
        mark.addScaledVector(v(axis.z,0,-axis.x),sides[lead]*(a===A.Floater?3.3:2));
        // Forecast the toe roll before placing the free shoe. Measure
        // across the fitted hips, since travel can turn before the body.
        const outside=thigh.clone().sub(pose[legJoint(sides[1-lead])].at).setY(0).normalize();
        const offset=mark.clone().sub(roll(support,1.05));
        const width=offset.dot(outside);
        const risk=smooth((b.hip-width)/b.hip);
        mark.addScaledVector(outside,risk*(2*b.hip-width));
        plan={start:last,serial:p.actionSerial,lead,age:0,air:0,span,mark,yaw,axis};
      }else if(speed>3&&a!==A.Floater){
        // A running flight phase can leave both shoes clear on receipt.
        // Follow the descending shoe rather than swapping to the clip's stance.
        const cost=(f:Feet[number])=>f.low+.035*f.velocity.y;
        const receipt=cost(last[0])<cost(last[1])?0:1;
        const foot=last[receipt];
        if(foot.velocity.y>=0&&foot.low*unit>.01){reset();return;}
        const span=Math.max(dt,foot.low*unit/7);
        const mark=foot.at.clone().addScaledVector(foot.velocity,span*.55);
        plan={start:last,serial:p.actionSerial,lead,age:0,air:0,span,mark,yaw:foot.yaw,axis,receipt};
      }
    }
    // A late running receipt can skip the entire ground phase. Use
    // the last displayed stride, not the already braked shot velocity.
    if(last&&runningSpeed>3&&!ground&&p.z>0&&p.z<.14&&(a===A.Layup_L||a===A.Layup_R)){
      const axis=pose[0].at.clone().add(origin).sub(prior).setY(0);
      if(axis.lengthSq()>0&&last.some(f=>f.velocity.length()*unit>3)){
        axis.normalize();
        plan={start:last,serial:p.actionSerial,lead:0,age:0,air:0,span:.13,
          mark:prior,yaw:0,axis,flying:true};
      }
    }
    last=undefined;
    if(!plan||plan.serial!==p.actionSerial){reset();return;}
    const {start,lead,span,mark,yaw,axis}=plan;
    plan.age+=dt;
    const age=plan.age;
    if(!ground)plan.air+=dt;
    if(plan.air>.13||age>.32||ground&&plan.air){reset();return;}
    const speedNow=Math.hypot(p.vx,p.vy);
    const source=step(pose,origin);
    const lateral=v(axis.z,0,-axis.x);
    for(const side of sides){
      const k=side>0?1:0,j=legJoint(side),hip=pose[j].at;
      const from=start[k],shoe=pose[j+2];
      // The short layup drives the incoming swing knee straight up.
      // A floater has time to receive weight on that foot first.
      const incoming=k===lead;
      const u=clamp(age/span);
      let at:Vector3,pitch:number,heading:number;
      if(plan.flying){
        const coast=.033*(1-Math.exp(-age/.033));
        at=from.at.clone().addScaledVector(from.velocity.clone().setY(0).clampLength(0,2*runningSpeed/unit),coast);
        at.y=from.at.y;
        heading=from.yaw;
        pitch=from.pitch;
      }else if(plan.receipt!==undefined){
        const elapsed=age-plan.air;
        const down=clamp(elapsed/span);
        heading=from.yaw;
        pitch=from.pitch;
        if(k===plan.receipt){
          const flat=mix(from.pitch,.08,smooth(down));
          pitch=mix(flat,.95,smooth((elapsed-span)/.105));
          at=from.at.clone().lerp(mark,1-(1-down)**2);
          if(down>=1)at=roll({at:mark,yaw:heading,pitch:flat},pitch);
          else {
            // If lift cuts the descent short, carry the running foot through
            // the uncompleted step instead of braking on an absent plant.
            const coast=.035*(1-Math.exp(-plan.air/.035));
            at.addScaledVector(from.velocity,coast);
            at.y=soleHeight(pitch)+from.low*(1-down)*Math.exp(-plan.air/span);
          }
        }else{
          const drive=smooth(age/.17);
          const goal=hip.clone().add(origin).addScaledVector(axis,.10/unit);
          at=from.at.clone().addScaledVector(from.velocity,.04*(1-Math.exp(-age/.04))).lerp(goal,drive);
          at.y=soleHeight(pitch)+mix(from.low,.24/unit,drive);
          // Route the moving shin around the supporting side as the hips turn.
          const outside=hip.clone().sub(pose[legJoint(-side as typeof side)].at);
          outside.y=0;
          outside.normalize();
          const width=at.clone().sub(mark).dot(outside)*unit;
          at.addScaledVector(outside,Math.max(0,.34-width)*smooth(age/.07)/unit);
        }
      }else if(incoming&&a!==A.Floater){
        heading=from.yaw+wrap(yaw-from.yaw)*smooth(u);
        pitch=mix(from.pitch,.32,smooth(u));
        at=from.at.clone().lerp(mark,1-(1-u)**1.5);
        at.y=soleHeight(pitch)+mix(from.low,.105/unit,smooth(u));
      }else if(incoming){
        // Keep the incoming swing moving through mid-stride and brake into receipt.
        const t=u+.075*Math.sin(Math.PI*u)-.018*Math.sin(2*Math.PI*u);
        heading=from.yaw+wrap(yaw-from.yaw)*smooth(u);
        pitch=mix(from.pitch,.035,smooth(u));
        at=from.at.clone().lerp(mark,t);
        at.y=soleHeight(pitch)+from.low*(1-smooth(u));
        if(age>=span){
          const travel=hip.clone().add(origin).sub(mark).dot(axis);
          pitch+=.88*smooth((travel+4)/17);
          at=roll({at:mark,yaw,pitch:.035},pitch);
        }
      }else{
        pitch=mix(from.pitch,1.05,smooth(u));
        heading=from.yaw;
        at=roll(from,pitch);
      }
      const trail=!incoming&&a===A.Floater;
      if(trail&&age>span){
        // After the exchange the former support swings past the new
        // plant. Fade the forward drive before returning to the clip.
        const phase=clamp((age-span)/.17);
        const forward=hip.clone().add(origin).addScaledVector(axis,.135/unit);
        forward.addScaledVector(lateral,side*3);
        forward.y=soleHeight(.42)+.13/unit;
        at.lerp(forward,smooth(phase));
        // Move some swing travel ahead of lift while keeping the release
        // tangent at both ends. Carry the folded leg outside the plant.
        const bow=Math.sin(Math.PI*phase)**2/unit,turn=Math.cos(Math.PI*phase);
        at.y+=.035*bow;
        at.addScaledVector(lateral,side*.045*bow);
        at.addScaledVector(axis,(.21+.08*turn+.06*turn**4)*bow);
        pitch=mix(1.05,.42,smooth(phase));
      }
      // Native height initiates flight. Release the load into the authored
      // airborne pose without dropping the grounded correction in one tick.
      const blend=smooth(plan.air/.13);
      const target=source[k];
      if(!plan.flying&&!trail&&plan.receipt===undefined)at.addScaledVector(axis,.64*plan.air*speedNow/unit);
      const low=at.y-soleHeight(pitch);
      at.y+=p.z/unit;
      at.lerp(target.at,blend);
      heading+=wrap(target.yaw-heading)*blend;
      pitch=mix(pitch,target.pitch,blend);
      if(!trail)at.y=soleHeight(pitch)+mix(low+p.z/unit,target.low,blend);
      const pole=pose[j+1].at.clone().sub(hip);
      const normal=shoe.at.clone().sub(hip).normalize();
      pole.projectOnPlane(normal).normalize().lerp(axis,1-blend).lerp(from.pole,1-smooth(age/.12));
      shoe.rotation.copy(yawPitch(heading,pitch));
      shoe.at.copy(reach(pose,j,hip,at.sub(origin),pole,hipY-kneeY,kneeY-ankleY,lateral));
    }
    // If turn-in would fold the shins together, open the swing knee
    // around the hip-to-ankle axis. Keep the supporting tread fixed.
    const free=plan.receipt!==undefined?1-plan.receipt:a===A.Floater&&age>span?1-lead:lead;
    const j=legJoint(sides[free]),support=legJoint(sides[1-free]);
    const hip=pose[j].at,ankle=pose[j+2].at;
    const across=hip.clone().sub(pose[support].at).setY(0).normalize();
    // Guide only the returning airborne foot outside the launch shoe.
    const width=ankle.clone().sub(pose[support+2].at).dot(across);
    const spread=a===A.Floater&&age>span&&plan.air>0?Math.max(0,b.hip-width):0;
    const separation=pose[j+1].at.clone().sub(pose[support+1].at).dot(across);
    const crowd=smooth((.8*b.hip-separation)/b.hip);
    if(crowd||spread){
      const normal=ankle.clone().sub(hip).normalize();
      const pole=pose[j+1].at.clone().sub(hip).projectOnPlane(normal);
      const side=sides[free],front=v(-side*across.z,0,side*across.x);
      pole.normalize().lerp(front.addScaledVector(across,.24),.7*crowd);
      const target=ankle.clone().addScaledVector(across,spread);
      ankle.copy(reach(pose,j,hip,target,pole,hipY-kneeY,kneeY-ankleY,lateral));
    }
    if(a===A.Floater)yieldIntoPush(pose,age,span,axis);
  }
  return {apply};
}
