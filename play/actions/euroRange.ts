import type { Vector3 } from 'three';
import { EWebAction as A, PlayPhase as P, WebActionFlags as F, type MatchState, type PlayerState } from '../../../../src/sim/types';
import { euroNormal } from './euroHands';
import { reach, yawPitch, type Pose } from '../../../../src/render/toon/rig';
import { Joint, hipY, kneeY, ankleY, mix, smooth, v } from '../../../../src/render/toon/mesh';
import type { Side } from '../../../../src/render/toon/roster';
import { soleHeight } from '../../../../src/render/toon/shoes';

interface Foot {
  at:Vector3; pin:Vector3; angle?:number; pitch:number; rise:number; planted:boolean;
}

// 7484687154820418823, rear F16-43 and profile F77, F155-217, F265.
// Use the action clock so the long approach and the airborne slowdown
// don't stretch either contact. Pins live in court space per actor.
export function createEuroRange(){
  // The first toe is still peeling when the other heel lands.
  const leg=()=>({pin:v(),exit:v(),angle:0,active:false});
  const right=leg(),left=leg(),ribFront=v();
  let serial=-1,lastPhase=-1,lastHand=0,carrying=false;
  function reset(){
    carrying=false;
    right.active=left.active=false;
  }
  return (s:MatchState,p:PlayerState,hand:Side,across:Vector3,forward:Vector3,
          origin:Vector3,jump:number,init:boolean,braking=0)=>{
    const t=p.actionPhase;
    if(init||serial!==p.actionSerial||hand!==lastHand||t<lastPhase)reset();
    serial=p.actionSerial;
    lastPhase=t;
    lastHand=hand;
    if(p.actionId!==A.EuroStep||!p.actionSide||p.actionFlags&F.Ultimate||
       p.down||p.stun||s.owner!==p.index||s.stop||s.oop||s.ultimate||s.blocked||
       (s.phase!==P.Carry&&s.phase!==P.Shot)||t<=0||t>=.98){
      reset();
      return;
    }
    const ramp=(a:number,b:number)=>smooth((t-a)/(b-a));
    const weight=ramp(.12,.195)*(1-ramp(.89,.98));
    const first=1-ramp(.31,.45),second=ramp(.34,.47)*(1-ramp(.50,.615));
    // Under a close screen the pressure solve already owns the
    // crossing. Blend the deeper draw as the far elbow has room.
    let room=1;
    if(t>.13&&t<.55)for(const q of s.players??[]){
      if(q.index===p.index)continue;
      const dx=q.x-p.x,dz=q.y-p.y;
      const ahead=dx*forward.x+dz*forward.z;
      const pressure=smooth((1.82-Math.hypot(dx,dz))/.62)*smooth((ahead+.72)/.65);
      room=Math.min(room,1-pressure);
    }
    const drive=ramp(.495,.725),fall=ramp(.739,.918);
    const speed=(p.vx??0)*forward.x+(p.vy??0)*forward.z;
    const run=smooth(speed/1.8);
    // On a shorter approach the selling shoe can meet the court
    // before the pelvis has finished travelling over it.
    const early=t<.195?run*(1-smooth((speed-3.4)/1.8)):0;
    const strike=.195-.035*early;
    const arrival=early?ramp(.12-.04*early,strike):weight;
    let lane=1;
    if(t>.12&&t<.39)for(const q of s.players??[]){
      if(q.index===p.index)continue;
      const dx=q.x-p.x,dz=q.y-p.y;
      const along=Math.min(Math.max(0,dx*forward.x+dz*forward.z),Math.max(0,speed)*.16);
      const gap=Math.hypot(dx-along*forward.x,dz-along*forward.z);
      lane=Math.min(lane,smooth((gap-1.20)/.62));
    }
    const planted=t>=strike&&t<.36?hand:t>=.395&&t<.56?-hand:0;

    return {
      // The general plant pass leads a landing across the lane. These
      // two deliberate strides already include that lateral displacement.
      stepping:t>.13&&t<.66,
      square:weight*(1-ramp(.53,.66)),
      // Keep the sell while the first foot takes weight. Through the brake
      // let the ribs find the lane, then lead slightly with the shield.
      // The head keeps its own aim and the hips keep their planted frame.
      draw(chest:ReturnType<typeof yawPitch>){
        const turn=ramp(.27,.39)*(1-ramp(.46,.565));
        const rise=ramp(.285,.395)*(1-ramp(.47,.575));
        const receive=room*ramp(.133,.214)*(1-ramp(.269,.379));
        if(!turn&&!rise&&!receive)return;
        const front=ribFront.set(0,0,1).applyQuaternion(chest);
        const delta=Math.atan2(-front.dot(across),Math.max(.35,front.dot(forward)));
        chest.premultiply(yawPitch(turn*(delta+hand*.17)-hand*.70*receive*Math.max(0,-hand*delta-.20)));
        // Open a bent trunk without tipping an upright runner backward.
        chest.multiply(yawPitch(0,-.22*rise*smooth((-front.y-.18)/.16)));
      },
      // Load the belt ahead of the ribs. The ribs resist the initial
      // reversal, then recover before the opposite shoe takes weight.
      bank(pelvis:ReturnType<typeof yawPitch>,chest:ReturnType<typeof yawPitch>){
        if(t<=.14||t>=.385||!lane)return;
        const lean=hand*ribFront.set(0,1,0).applyQuaternion(chest).dot(across);
        const load=smooth((lane-.25)/.75)*run*smooth(lean/.14);
        if(!load)return;
        const rot=yawPitch();
        const belt=ramp(.14,.218)*(1-ramp(.24,.333));
        const ribs=ramp(.14,.265)*(1-ramp(.274,.385));
        pelvis.premultiply(rot.setFromAxisAngle(forward,-hand*.029*load*belt));
        chest.premultiply(rot.setFromAxisAngle(forward,-hand*.095*load*ribs));
      },
      load(hip:Vector3){
        // A free braking stride can absorb the lateral load over a longer
        // arc. Leave the established close-screen stance to pressure IK.
        const settle=lane*(1-ramp(.21,.31));
        const transfer=braking*(1-ramp(.20,.325));
        const accept=mix(mix(weight,ramp(.12,.215),settle),ramp(.114,.226),transfer);
        // Carry the pelvis across both supports in one sweep. Keep the
        // selling hip over the shoe until the receiving knee comes through.
        // The pelvis must not outrun a pinned trailing ankle. Start the
        // main crossing after the load and carry through the new plant.
        const cross=ramp(.302,.481);
        const bank=10+.65*ramp(.185,.24)*(1-ramp(.24,.31));
        const travel=mix(bank,-9.3,cross)*(1-ramp(.50,.615));
        hip.addScaledVector(across,hand*accept*(travel+3*drive));
        // Start unloading over the receiving foot before the lateral return.
        const push=ramp(.445,.565)*(1-ramp(.565,.70));
        // Yield over the loaded leg, then recover before the next push.
        const yieldDown=1.05*ramp(.20,.27)*(1-ramp(.27,.35))+
          1.45*ramp(.39,.47)*(1-ramp(.47,.54));
        // Recover elastic height as the trailing shoe unloads. Keep
        // enough flex at the stride apex to accept the opposite foot.
        const rebound=2.25*ramp(.21,.305)*(1-ramp(.305,.414))+
          2.75*ramp(.369,.46)*(1-ramp(.46,.552))+
          .45*ramp(.30,.38)*(1-ramp(.38,.46));
        return -accept*(yieldDown-rebound+(10-1.4*settle-1.25*transfer)*first+10*second-(3.8+2.6*run)*push+6*ramp(.8,.88));
      },
      sole(side:Side,f:Foot){
        if(!weight&&(!arrival||side!==hand))return;
        const shooter=side===hand;
        const locked=shooter&&t<.195&&(side===-1?right:left).active;
        const footWeight=locked?1:shooter?arrival:weight;
        const stride=shooter?ramp(.36,.51):ramp(.22,.395);
        const sweep=Math.sin(Math.PI*stride);
        // Bring the free heel under the pelvis. A shorter approach
        // needs less forward swing to keep the knee under the ball.
        const recover=ramp(.393,.565)*(1-ramp(.58,.71));
        const width=shooter?mix(18,9,stride)-3*sweep-(5+2*run)*recover:
          mix(10,16,stride)-3*sweep+2*ramp(.56,.66)-12*drive;
        const depth=shooter?mix(16+1.6*speed*early,-13,stride)+27*drive+(4+6*run)*recover-10*fall:
          mix(-15,10.5,stride)+2.5*ramp(.56,.66)-28*ramp(.49,.66)+10*fall;
        // Peel the free sole once, then fold the heel under the rising knee.
        // Blend back into the flight pose without a second dip at handoff.
        const rise=shooter?5*ramp(.368,.429)+(3.5+4*run)*recover+9*drive-14*fall:
          5*(1-stride)+4*sweep+4*drive*(1-fall);
        const target=v().addScaledVector(across,side*width).addScaledVector(forward,depth);
        const legState=side===-1?right:left;
        const toe=shooter?ramp(.36,.48):ramp(.56,.66);
        // Present the heel on approach. Roll off the decoy before
        // the other sole takes weight, with no change to Core lift.
        const crest=strike-.035;
        const heel=locked?0:.14*ramp(crest-.036,crest)*(1-ramp(crest,strike));
        const peel=.10*ramp(.54,.59)*(1-ramp(.59,.66));
        const pitch=(shooter?.68*toe+.52*toe*(1-toe)-.43*drive-heel:.55*(1-stride)+.62*toe+peel)*(1-fall);
        if(planted===side){
          if(!legState.active){
            legState.pin.copy(target).add(origin);
            legState.angle=f.angle??0;
          }
          if(f.angle!==undefined)f.angle=legState.angle;
          legState.active=true;
        }
        if(legState.active){
          legState.exit.copy(legState.pin).sub(origin);
          // Roll about the loaded forefoot before the shoe swings free.
          const roll=7.36*(1-Math.cos(pitch))+ankleY*Math.sin(pitch);
          legState.exit.x+=roll*Math.sin(legState.angle);
          legState.exit.z+=roll*Math.cos(legState.angle);
          // Keep the original forefoot roll until the receiving step.
          // Then let the thigh carry the swing instead of accelerating
          // the free heel through a second ease on the toe rotation.
          const rollOut=smooth(toe);
          const swing=shooter?mix(rollOut,ramp(.36,.478),ramp(.364,.392)):rollOut;
          target.lerp(legState.exit,1-swing);
          if(f.angle!==undefined){
            const delta=legState.angle-f.angle;
            f.angle+=Math.atan2(Math.sin(delta),Math.cos(delta))*(1-toe);
          }
          if(swing===1)legState.active=false;
        }
        f.pitch=mix(f.pitch,pitch,footWeight);
        f.rise=mix(f.rise,shooter?rise:rise-4*drive*(1-toe),footWeight);
        f.at.lerp(target,footWeight);
        f.at.y=soleHeight(f.pitch)+jump+f.rise;
        f.pin.copy(f.at).setY(0).add(origin);
        f.planted=jump<.1&&f.rise<.25;
      },
      // EUR F50-58. Roll under the ball before extending the elbow.
      palm(normal:Vector3,fingers:Vector3,follow=false){
        euroNormal(normal,across,forward,hand,ramp(.48,.748));
        fingers.copy(forward).addScaledVector(normal,-forward.dot(normal)).normalize();
        if(follow){
          const turn=1.15*ramp(.798,.91);
          normal.applyAxisAngle(across,turn);
          fingers.applyAxisAngle(across,turn);
        }
      },
      tuck(local:Vector3,seated=false){
        if(t<.12)carrying=seated;
        // EUR F27-45 shield, F50-56 take the ball past the raised knee.
        // Gather above the approaching knee, then let the wrists
        // settle to waist height as the ball crosses the jersey.
        const sweep=ramp(.036,.102)*(1-ramp(.51,.635));
        local.addScaledVector(forward,(4.9+1.6*ramp(.205,.345))*sweep);
        local.y-=braking*1.55*ramp(.13,.169)*(1-ramp(.183,.27));
        // Absorb the incoming stroke across the bend of both elbows.
        // Start before the outside shoulder turns and finish as the
        // receiving palm comes around, keeping the same height limits.
        // A late return still rising into the hands has its own catch.
        const bend=carrying?ramp(.185,.264):ramp(.20,.24);
        local.y+=(6.25-3.75*bend-1.5*ramp(.34,.49))*sweep;
        const sell=ramp(.12,.30)*(1-ramp(.33,.56));
        const shield=ramp(.29,.435)*(1-ramp(.51,.625));
        const outside=ramp(.592,.695),extend=ramp(.676,.806);
        // The slower approach has less travel to carry the ball
        // past the knee. Draw it closer before opening the elbow.
        const compact=1-run;
        // Sell away from a screen on the carrying side before fitting the palms.
        const carry=ramp(.115,.2)*(1-ramp(.25,.40));
        let shade=0;
        if(carry)for(const q of s.players??[]){
          if(q.index===p.index)continue;
          const dx=q.x-p.x,dz=q.y-p.y;
          const side=hand*(dx*across.x+dz*across.z);
          const ahead=dx*forward.x+dz*forward.z;
          shade=Math.max(shade,smooth(side/.36)*smooth(ahead/.45)*smooth((1.65-Math.hypot(dx,dz))/.7));
        }
        // Carry the short step below the shoulder until the lift opens.
        const round=smooth(speed/.6)*(1-smooth(speed/1.6))*ramp(.44,.565)*(1-ramp(.605,.695));
        local.addScaledVector(forward,3.4*round)
          .addScaledVector(across,hand*(-17*carry*shade+2.5*round));
        local.y-=7*round;
        // Carry the ball just outside the shoulder as the guide peels.
        // Ease back into the reach as the wrist rolls under.
        const arc=ramp(.58,.63)*(1-ramp(.63,.69));
        local.addScaledVector(across,hand*1.35*arc).addScaledVector(forward,.45*arc);
        // Round the knee on the way across, then tuck at the opposite hip.
        const fold=ramp(.31,.412)*(1-ramp(.445,.54));
        const around=ramp(.295,.36)*(1-ramp(.38,.43));
        local.addScaledVector(across,-hand*3.1*fold)
          .addScaledVector(forward,1.65*fold+2.5*around);
        // Fold both arms around the receiving thigh instead of reaching
        // toward the rim. Lead with the elbow as the belt turns, then
        // bring the ball back against the ribs before the knee rises.
        const pocket=ramp(.267,.394)*(1-ramp(.375,.480));
        const space=room*smooth((local.y-kneeY-7.05)/7.85);
        const gather=ramp(.269,.375)*(1-ramp(.373,.476));
        local.addScaledVector(across,-hand*space*(3.22*pocket+2.36*gather))
          .addScaledVector(forward,-space*(4.06*pocket+1.2*gather));

        const wrap=compact*ramp(.515,.686)*(1-ramp(.708,.79));
        // Lift beside the shoulder instead of sweeping back across
        // the face to the shared forward socket at last touch.
        local.addScaledVector(across,hand*(4*sell-11*shield+19*outside-12*extend))
          .addScaledVector(forward,-2*sell+shield-6*outside-12*extend-10*wrap);
        local.y-=3*sell+4*outside*(1-extend)+.9*ramp(.71,.765)*(1-ramp(.765,.799));
      },
    };
  };
}

// Display-only Euro follow-through. Keep the driver's gait history and
// released ball independent of this last support.
export function createEuroLanding(){
  let out:Pose|undefined,armed=false,serial=-1,stance=0;
  let contact=0,level=0,exchange=-1,bridge=-1;
  const compression=.086;
  const lastRight=v(),lastLeft=v();
  let observed=false,carry=0;
  const pin=v(),flat=yawPitch(),pivot=yawPitch(),swing=yawPitch();
  function gap(pose:Pose,j:number){
    const q=pose[j].rotation;
    return pose[j].at.y-soleHeight(Math.asin(2*(q.x*q.w-q.y*q.z)));
  }
  return (s:MatchState,p:PlayerState,pose:Pose,origin:Vector3,dt:number,init:boolean,busy:boolean)=>{
    const euro=p.actionId===A.EuroStep&&p.actionSide&&p.actionPhase>.84&&
      (p.actionFlags&F.ReleasePassed)&&!(p.actionFlags&F.Ultimate)&&s.phase===P.Shot&&s.owner===p.index;
    const exit=p.actionId===A.CelebrateScore||p.actionId===A.Idle;
    if(init||dt<0||dt>.05||(euro&&serial!==p.actionSerial)){
      stance=0;
      armed=observed=false;
    }
    if(busy||s.blocked||p.down||p.stun||s.stop||s.ultimate||s.paused||s.freeze||
       (!euro&&(!exit||!stance||p.air||p.z))){
      armed=observed=false;
      stance=0;
      return pose;
    }
    if(euro)serial=p.actionSerial;
    // A seek into an already grounded pose must not start a new impact.
    if(!stance){
      if(p.air||p.z>.01)armed=true;
      if(!armed)return pose;
    }
    const right=gap(pose,Joint.RFoot),left=gap(pose,Joint.LFoot);
    const hip=pose[Joint.Hip].at.y;
    // Keep the legs longer on descent so flexion can follow shoe contact.
    let dy=4.6*smooth((p.actionPhase-.84)/.06)*(1-smooth((p.actionPhase-.90)/.05));
    // Sample the actual incoming stride before pinning the first shoe.
    if(!stance&&(p.air||p.z>0)&&Math.min(left,right)>.01){
      lastRight.copy(pose[Joint.RFoot].at).add(origin);
      lastLeft.copy(pose[Joint.LFoot].at).add(origin);
      observed=true;
    }
    if(!stance&&!p.air&&p.z<=.01&&Math.min(left,right)<.01){
      stance=left<right?Joint.LFoot:Joint.RFoot;
      armed=false;
      const free=stance===Joint.RFoot?Joint.LFoot:Joint.RFoot;
      const prior=free===Joint.RFoot?lastRight:lastLeft;
      const travel=pin.copy(pose[free].at).add(origin).sub(prior).setY(0).length();
      const room=gap(pose,free);
      // Only a low passing shoe needs help. Scale the arc by the distance
      // it would carry through compression, relative to ankle height.
      carry=observed&&dt>0?smooth(room/.29)*(1-smooth((room-.45)/.55))*
        ankleY*Math.atan(travel*compression/(dt*ankleY))*.28:0;
      observed=false;
      contact=s.live;
      level=hip+dy;
      pin.copy(pose[stance].at).add(origin);
      flat.copy(pose[stance].rotation);
      exchange=bridge=-1;
    }
    let hold=0;
    if(stance){
      const age=s.live-contact;
      if(age<0||age>.46||p.air||p.z>.01){stance=0;return pose;}
      // Rig units scale with the fitted body. The incoming pelvis still
      // has downward speed at contact and stops at the bottom of the bend.
      const u=Math.min(1,age/compression);
      const bend=u*(1.32+u*(.36-.68*u));
      dy=(level-4.35*bend-hip)*(1-smooth((age-compression)/.22));
      // A ground gait may release the old foot before the new foot arrives.
      // Keep the old forefoot through the gap, then swing into the new stride.
      if(exchange<0&&(stance===Joint.RFoot?left:right)<.01)exchange=s.live;
      // A shallow crossing of two rolling soles is already a normal exchange.
      if(exchange<0&&bridge<0&&Math.min(left,right)>.5)bridge=s.live;
      const step=bridge<0 ? .083 : .166;
      hold=exchange<0?1:1-smooth((s.live-exchange)/step);
      hold*=1-smooth((age-.35)/.11);
    }
    if(!dy&&!hold)return pose;
    const result=out??=pose.map(()=>({at:v(),rotation:yawPitch()}));
    for(let i=0;i<pose.length;i++){
      result[i].at.copy(pose[i].at);
      result[i].rotation.copy(pose[i].rotation);
    }
    // The outgoing flight key can flatten the passing shoe just above
    // the floor. Fold its heel as the support knee yields, then let the
    // ankle descend onto the original incoming footprint.
    if(stance&&carry&&exchange<0&&euro){
      const j=stance===Joint.RFoot?Joint.LFoot:Joint.RFoot;
      const shoe=result[j],clear=gap(pose,j);
      const load=(s.live-contact)/compression;
      const arc=carry*smooth(clear/.29)*smooth((load+.44)/1.14)*(1-smooth((load-.72)/1.04));
      if(arc>0){
        shoe.rotation.multiply(yawPitch(0,arc/(ankleY+7.36)));
        shoe.at.y+=clear+arc-gap(result,j);
      }
    }
    if(hold){
      const shoe=result[stance];
      const gapNow=gap(pose,stance);
      // Let the heel turn around the metatarsals as the trunk turns.
      // Once unloaded, the ankle travels freely from that takeoff point.
      const offset=v();
      if(bridge>=0){
        const turn=smooth((s.live-bridge)/.13);
        const roll=.22*smooth((s.live-bridge)/.09);
        swing.copy(flat).slerp(shoe.rotation,turn).multiply(yawPitch(0,roll));
        if(exchange<0||exchange===s.live)pivot.copy(swing);
        const toe=v(0,-ankleY,7.36);
        offset.copy(toe).applyQuaternion(flat).sub(toe.applyQuaternion(pivot));
        shoe.rotation.slerp(swing,hold);
      }else shoe.rotation.slerp(flat,hold);
      shoe.at.lerp(offset.add(pin).sub(origin),hold);
      const clearance=(1-hold)*(bridge<0?gapNow:Math.hypot(gapNow,8*hold));
      shoe.at.y+=clearance-gap(result,stance);
    }
    // Both chains must reach their actual shoes, even during a long stride.
    for(const j of [Joint.RThigh,Joint.LThigh]){
      const foot=result[j+2].at,root=pose[j].at;
      const horizontal=(root.x-foot.x)**2+(root.z-foot.z)**2;
      dy=Math.min(dy,foot.y-root.y+Math.sqrt(Math.max(0,(hipY-ankleY-.05)**2-horizontal)));
    }
    for(let i=0;i<result.length;i++)if(i!==Joint.RFoot&&i!==Joint.LFoot)result[i].at.y+=dy;
    for(const j of [Joint.RThigh,Joint.LThigh]){
      const pole=pose[j+1].at.clone().sub(pose[j].at);
      const lat=v(1).applyQuaternion(pose[j].rotation);
      reach(result,j,result[j].at,result[j+2].at,pole,hipY-kneeY,kneeY-ankleY,lat);
      // Preserve axial twist from each authored bone as its direction changes.
      for(const k of [j,j+1]){
        const from=pose[k+1].at.clone().sub(pose[k].at).normalize();
        const to=result[k+1].at.clone().sub(result[k].at).normalize();
        result[k].rotation.copy(pose[k].rotation).premultiply(swing.setFromUnitVectors(from,to));
      }
    }
    return result;
  };
}
