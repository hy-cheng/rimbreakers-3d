import { Quaternion, type Vector3 } from 'three';
import { EWebAction as A, PlayPhase as P, type MatchState, type PlayerState } from '../../../../src/sim/types';
import { ankleY, armJoint, armLength, clamp, foreLength, hipY, Joint, kneeY, legJoint, mix, smooth, v, wrap } from '../../../../src/render/toon/mesh';
import { place, reach, yawPitch, type Pose } from '../../../../src/render/toon/rig';
import { sides, type Body, type Side } from '../../../../src/render/toon/roster';
import { soleHeight } from '../../../../src/render/toon/shoes';

// TempoPull, columns 1-3. A running two-count should load the leading
// shoe first, let the rear heel through, then lift from the pair. The
// standing catch in the shot track already has its own landing.
export function createPullStep(b:Body,carryPalm:(pose:Pose,side:Side,to:Vector3,turn:Quaternion)=>void){
  const hands=sides.map(()=>({at:v(),bend:v(),rim:v(),turn:new Quaternion()}));
  let handle=0;
  const shoes=sides.map(()=>({last:v(),pace:v(),take:v(),step:v(),target:v(),carry:v(),
    yaw:0,pitch:0,sole:0,send:0,roll:0,height:0,land:0,wait:0}));
  const axis=v(),along=v(),across=v(),anchor=v(),focus=v(),aim=v(),shift=v(),at=v();
  const unit=b.unit;
  let checking=false,entering=false,active=false,seconds=0,speed=0,first=0,heading=0;
  function position(pose:Pose,origin:Vector3){
    for(const side of sides){
      const f=shoes[side>0?1:0],shoe=pose[legJoint(side)+2];
      at.copy(shoe.at).add(origin);
      f.pace.subVectors(at,f.last);
      f.last.copy(at);
      axis.set(0,0,1).applyQuaternion(shoe.rotation);
      f.yaw=Math.atan2(axis.x,axis.z);
      f.pitch=-Math.asin(clamp(axis.y,-1,1));
      f.sole=Math.max(0,shoe.at.y-soleHeight(f.pitch));
    }
  }
  return (s:MatchState,p:PlayerState,pose:Pose,origin:Vector3,ball:Vector3,contact:boolean,dt:number,init:boolean,
          feet:{pin:Vector3;at:Vector3;pitch:number;angle:number;rise:number;planted:boolean}[])=>{
    const a=p.actionId;
    if(init||dt<=0||dt>.05||s.stop||s.freeze||s.paused||s.ultimate||s.oop||s.blocked||
        p.stun||p.down||s.owner!==p.index||s.phase!==P.Carry){
      entering=active=false;return;
    }
    const hip=pose[Joint.Hip].at;
    if(a===A.Dribble){

      along.set(p.vx,0,p.vy);
      speed=along.length();
      along.normalize();
      if(speed<=2.55||p.air){entering=active=false;return;}
      position(pose,origin);
      let closest=Infinity;
      for(const side of sides){
        const j=armJoint(side),f=hands[side>0?1:0],w=pose[j+2];
        f.at.copy(w.at);f.turn.copy(w.rotation);
        f.bend.subVectors(pose[j+1].at,pose[j].at);
        f.rim.copy(w.at).add(origin).sub(ball);
        if(f.rim.lengthSq()<closest){closest=f.rim.lengthSq();handle=side;}
      }
      entering=true;
      anchor.copy(origin);
      focus.copy(hip);
      active=false;
      return;
    }
    const load=a===A.ShotGather&&p.shotCue===1&&!p.lay&&p.actionSpan>.35;
    if(entering&&load&&contact){
      seconds=0;active=true;checking=false;
      // The motor is slowing over 150 ms. Use current momentum, never
      // the release frame or the predicted result of the shot.
      aim.copy(anchor).addScaledVector(along,.075*speed/unit);
      heading=Math.atan2(p.faceX,p.faceY);
      across.set(Math.cos(heading),0,-Math.sin(heading));
      const front=shoes.map(f=>at.copy(f.last).sub(anchor).dot(along)+
        clamp(f.pace.dot(along),0,.17/unit)*1.6);
      first=front[0]>front[1]?0:1;
      // A running plant already on the floor supports the incoming
      // stride. Its mate may still be behind on the button edge.
      const loaded=shoes[first],swing=shoes[1-first];
      if(loaded.sole*unit<.014&&swing.sole*unit>.048&&
          swing.pace.dot(along)*unit>.035)first=1-first;
      for(const side of sides){
        const index=side>0?1:0,lead=index===first,f=shoes[index];
        f.take.copy(f.last);f.send=f.yaw;f.roll=f.pitch;f.height=f.sole;
        f.target.copy(aim).addScaledVector(across,side*10.4)
          .addScaledVector(axis.set(-across.z,0,across.x),side>0?-2.3:-.7);
        const stride=at.subVectors(f.target,f.take).setY(0).length()*unit;
        f.wait=lead||f.height*unit>.04?0:clamp(.117-stride*.117,.014,.105);
        f.land=lead?clamp(.022+stride*.112,.028,.103):clamp(Math.max(f.wait+.089,.09+stride*.084),.12,.211);
        f.carry.copy(f.pace).setY(0).multiplyScalar(1/dt);
        if(f.carry.dot(at)<=0||f.wait)f.carry.set(0,0,0);
        else f.carry.clampLength(0,2.2*stride/((f.land-f.wait)*unit));
      }
    }
    entering=false;
    if(!active)return;
    if(!load&&a!==A.PumpFake){active=false;return;}
    seconds+=dt;
    if(!load&&!checking){
      // Releasing at once kills the remaining motor glide. Stop the
      // trail foot under the new center and finish the fake on that base.
      checking=true;
      for(const side of sides){
        const f=shoes[side>0?1:0];
        f.target.copy(origin).addScaledVector(across,side*9)
          .addScaledVector(axis.set(-across.z,0,across.x),side*4);
        const foot=feet[side>0?1:0];
        // Transfer this plant to the motor too or it will return to
        // the heel that was down when the button went up.
        foot.pin.copy(f.target);
        foot.at.copy(f.target).sub(origin).y=soleHeight(0);
        foot.planted=true;foot.angle=heading+side*.13;foot.rise=foot.pitch=0;
        if((side>0?1:0)===first){
          f.take.copy(f.step);f.send=f.yaw;f.roll=f.pitch;f.height=f.sole;
          f.wait=seconds-dt;f.land=f.wait+(f.sole*unit<.1?.068:.085);
          f.carry.set(0,0,0);
        }else if(f.height*unit<=.02){
          if(f.sole*unit<.012&&seconds<=f.wait+.023)f.wait=Math.max(f.wait,.064,seconds+.026);
          f.land=Math.max(f.land,f.wait+.097);
        }
        f.carry.clampLength(0,1.8*at.subVectors(f.target,f.take).setY(0).length()/(f.land-f.wait));
      }
    }
    const duration=load?.337:.36;
    if(seconds>=duration){active=false;return;}
    const weight=load?1-smooth((seconds-.16)/.177):1-smooth((seconds-.257)/.103);
    // Carry the belt into the stop instead of playing the high catch's
    // preliminary hop. Preserve the hand-to-pocket path and let the
    // authored upward drive take over before the shooting stroke.
    const seat=smooth(seconds/.326);
    shift.copy(focus).lerp(hip,seat);
    shift.y=mix(focus.y,39.96,seat)-.7*Math.sin(Math.PI*seat);
    shift.addScaledVector(along,1.2*Math.sin(seat*Math.PI));
    shift.sub(hip).multiplyScalar(load?weight:1-smooth(seconds/.188));
    for(const joint of pose)joint.at.add(shift);
    if(contact)ball.add(shift);
    // The free hand is still running forward on the button edge. Turn
    // it into the guide, instead of throwing it behind the shoulder.
    if(seconds<.123)for(const side of sides){
      const j=armJoint(side),arm=hands[side>0?1:0],on=handle===side;
      const shoulder=pose[j].at,w=pose[j+2];
      const t=clamp(seconds/(on?.073:.123)),q=smooth(t);
      if(q>=1||on&&arm.rim.length()*unit>=.305)continue;
      if(on){
        axis.copy(w.at).add(origin).sub(ball);
        const radius=mix(arm.rim.length(),axis.length(),q);
        at.copy(arm.rim).lerp(axis,q).setLength(radius).add(ball).sub(origin);
      }else{
        at.copy(arm.at).lerp(w.at,q);
        at.addScaledVector(axis.copy(ball).sub(origin).sub(w.at),1.15*t*(1-q));
      }
      const pole=arm.bend.clone().lerp(axis.subVectors(pose[j+1].at,shoulder),q);
      axis.set(1,0,0).applyQuaternion(pose[Joint.Chest].rotation);
      const wrist=reach(pose,j,shoulder,at,pole,armLength,foreLength,axis);
      const delta=arm.turn.clone().slerp(w.rotation,q).multiply(w.rotation.clone().invert());
      carryPalm(pose,side,wrist,delta);
    }
    for(const side of sides){
      const index=side>0?1:0,f=shoes[index],j=legJoint(side),shoe=pose[j+2],lead=index===first;
      // If the shot is cancelled, collect on the actual (shorter)
      // stance under the pump. Its pressure-adjusted pin may sit behind
      // the ideal stance. Carry the trailing foot to it before loading.
      if(checking&&seconds<=f.land&&seconds>.045){
        at.copy(shoe.at).add(origin).sub(f.target).setY(0);
        f.target.add(at.clampLength(0,.135/unit));
      }
      const span=f.land-f.wait,t=clamp((seconds-f.wait)/span),u=smooth(t);
      const arch=Math.sin(Math.PI*t);
      at.copy(f.take).lerp(f.target,u).addScaledVector(f.carry,t*(1-t)*(1-t)*span).sub(origin);
      const landing=heading+side*.075;
      const yaw=f.send+wrap(landing-f.send)*u;
      const pitch=f.roll*(1-u)+(lead?-.057:.24)*arch;
      at.y=soleHeight(pitch)+f.height*(1-u)+(lead?.82:3.2)*arch*arch;
      axis.set(0,0,1).applyQuaternion(shoe.rotation);
      const end=Math.atan2(axis.x,axis.z),roll=-Math.asin(clamp(axis.y,-1,1));
      const face=end+wrap(yaw-end)*weight;
      const tilt=mix(roll,pitch,weight);
      const live=Math.max(0,shoe.at.y-shift.y-soleHeight(roll));
      const low=at.y-soleHeight(pitch);
      at.lerp(shoe.at,1-weight);
      at.y=soleHeight(tilt)+mix(live,low,weight);
      const q=yawPitch(face);
      const ankle=reach(pose,j,pose[j].at,at,v(0,0,1).applyQuaternion(q),
        hipY-kneeY,kneeY-ankleY,v(1).applyQuaternion(q));
      place(pose,j+2,ankle,yawPitch(face,tilt));
      f.step.copy(ankle).add(origin);f.yaw=face;f.pitch=tilt;f.sole=ankle.y-soleHeight(tilt);
    }
  };
}
