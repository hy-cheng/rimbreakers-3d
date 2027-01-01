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
  let handle=0,split=false;
  const shoes=sides.map(()=>({last:v(),pace:v(),take:v(),step:v(),target:v(),carry:v(),
    yaw:0,pitch:0,sole:0,hop:0,send:0,roll:0,height:0,land:0,wait:0}));
  const axis=v(),along=v(),across=v(),anchor=v(),focus=v(),aim=v(),shift=v(),at=v();
  const unit=b.unit;
  const pocket=v(),follow=v();
  let fade=0,receiving=false;
  let checking=false,entering=false,active=false,seconds=0,speed=0,first=0,heading=0,brake=0;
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
  const apply=(s:MatchState,p:PlayerState,pose:Pose,origin:Vector3,ball:Vector3,contact:boolean,dt:number,init:boolean,
          feet:{pin:Vector3;at:Vector3;pitch:number;angle:number;rise:number;planted:boolean}[])=>{
    const a=p.actionId;
    if(init||dt<=0||dt>.05||s.stop||s.freeze||s.paused||s.ultimate||s.oop||s.blocked||
        p.stun||p.down||s.owner!==p.index||s.phase!==P.Carry){
      entering=active=false;return;
    }
    const hip=pose[Joint.Hip].at;
    if(a===A.Dribble||a===A.CatchBall&&contact){
      along.set(p.vx,0,p.vy);
      speed=along.length();
      along.normalize();
      if(speed<=2.55||p.air){entering=active=false;return;}
      receiving=a===A.CatchBall;
      if(receiving)position(pose,origin);
      if(receiving&&(Math.min(...shoes.map(f=>f.sole))*unit>.025||
         Math.max(...shoes.map(f=>f.sole))*unit<.06)){entering=active=false;return;}
      let closest=Infinity;
      for(const side of sides){
        const j=armJoint(side),f=hands[side>0?1:0],w=pose[j+2];
        f.at.copy(w.at);f.turn.copy(w.rotation);
        f.bend.subVectors(pose[j+1].at,pose[j].at);
        f.rim.copy(w.at).add(origin).sub(ball);
        if(f.rim.lengthSq()<closest){closest=f.rim.lengthSq();handle=side;}
      }
      split=!receiving&&(p.pose==='Carry_Split'||p.pose==='Carry_BackSplit')&&
        (ball.y-origin.y)*unit<.37;
      entering=true;
      anchor.copy(origin);
      focus.copy(hip);
      active=false;
      return;
    }
    const load=a===A.ShotGather&&p.shotCue===1&&!p.lay&&p.actionSpan>.35;
    if(entering&&load&&contact){
      seconds=0;active=true;checking=false;fade=0;
      // A forward pull decelerates over 150 ms. Work from the current velocity.
      // A sideways pull-up can check the drive on the button edge.
      // Only reach ahead by the distance the still-moving body can cover.
      const projected=at.subVectors(origin,anchor).dot(along)*unit+
        Math.max(0,.15-dt)*.5*(p.vx*along.x+p.vy*along.z);
      const expected=.075*speed;
      brake=clamp((expected-projected-.014)/expected);
      aim.copy(anchor).addScaledVector(along,(expected*(1-brake)+.030*brake)/unit);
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
      if(receiving)first=shoes[0].sole>shoes[1].sole?0:1;
      for(const side of sides){
        const index=side>0?1:0,lead=index===first,f=shoes[index];
        f.take.copy(f.last);f.send=f.yaw;f.roll=f.pitch;f.height=f.sole;
        f.target.copy(aim).addScaledVector(across,side*10.4)
          .addScaledVector(axis.set(-across.z,0,across.x),side>0?-2.3:-.7);
        if(receiving&&lead){
          // Close the high foot around the planted leg before squaring.
          const meet=f.yaw+.60*wrap(heading-f.yaw);
          axis.set(Math.cos(meet),0,-Math.sin(meet));
          f.target.copy(aim).addScaledVector(axis,side*10.4);
        }
        const stride=at.subVectors(f.target,f.take).setY(0).length()*unit;
        f.wait=lead||f.height*unit>.04?0:clamp(.117-stride*.117,.014,.105);
        f.land=lead?clamp(.022+stride*.112,.028,.103):clamp(Math.max(f.wait+.089,.09+stride*.084),.12,.211);
        if(brake>0){
          const wait=lead||f.height*unit>.04?0:clamp(.085-stride*.055,.035,.082);
          f.wait=mix(f.wait,wait,brake);
          const landing=lead?clamp(.031+stride*.10,.032,.093):clamp(.081+stride*.088,wait+.054,.158);
          f.land=mix(f.land,landing,brake);
        }
        if(receiving){
          f.wait=lead?0:.083;
          f.land=lead?.087:.212;
        }
        f.hop=1-.95*brake*(1-smooth((stride-.06)/.24));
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
      fade=brake>0&&seconds>.07?.072:0;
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
    const duration=load?(receiving?.347:.337):.36;
    if(seconds>=duration){active=false;return;}
    const weight=load
      ?receiving?1-smooth((seconds-.204)/.143):1-smooth((seconds-.14)/.15)
      :1-smooth((seconds-.257)/.103);
    // Carry the belt into the stop instead of playing the high catch's
    // preliminary hop. Preserve the hand-to-pocket path and let the
    // authored upward drive take over before the shooting stroke.
    const seat=smooth(seconds/.326);
    shift.copy(focus).lerp(hip,seat);
    shift.y=mix(focus.y,39.96,seat)-.7*Math.sin(Math.PI*seat);
    shift.addScaledVector(along,1.2*Math.sin(seat*Math.PI));
    if(brake>0){
      const push=.117*(1-Math.exp(-speed*seconds/.15))*(1-smooth((seconds-.05)/.185));
      shift.addScaledVector(along,brake*push/unit);
    }
    shift.sub(hip).multiplyScalar(load?weight:1-smooth((seconds-fade*.53)/.188));
    for(const joint of pose)joint.at.add(shift);
    if(contact)ball.add(shift);
    // When a late fake interrupts the stride, let both hands lift
    // the ball into the sell from the last pocket.
    if(load&&contact)pocket.copy(ball);
    if(checking&&fade>0&&contact){
      if(fade>=.072)follow.subVectors(pocket,ball).clampLength(0,.245/unit);
      fade=Math.max(0,fade-dt);
      at.copy(follow).multiplyScalar(.69*smooth(fade/.072));
      ball.add(at);
      for(const side of sides){
        const j=armJoint(side),w=pose[j+2].at,q=pose[Joint.Chest].rotation;
        const target=w.clone().add(at),pole=pose[j+1].at.clone().sub(pose[j].at);
        const wrist=reach(pose,j,pose[j].at,target,pole,armLength,foreLength,v(1).applyQuaternion(q));
        carryPalm(pose,side,wrist,new Quaternion());
      }
    }
    // The free hand is still running forward on the button edge. Turn
    // it into the guide, instead of throwing it behind the shoulder.
    if(!receiving&&seconds<.123)for(const side of sides){
      const j=armJoint(side),arm=hands[side>0?1:0],on=handle===side;
      const shoulder=pose[j].at,w=pose[j+2];
      const t=clamp(seconds/(on?.073:.123)),q=on?smooth(t):t*(1.15+t*(.7-.85*t));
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
      const delta=arm.turn.clone().slerp(w.rotation,q).multiply(prior.copy(w.rotation).invert());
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
      // If the brake stops short of the projected landing and a
      // shoe already has a stationary takeoff mark, step onto it.
      // Sliding there under load would erase the plant.
      if(load&&!receiving&&shoes[0].height*unit>.045&&shoes[1].height*unit>.045&&seconds<f.land-.009){
        at.copy(shoe.at).sub(shift).add(origin).setY(0);
        const pace=axis.subVectors(at,f.last).setY(0).length()*unit/dt;
        f.last.copy(at);
        at.sub(f.target).setY(0);
        if(seconds>dt&&pace<(lead?2.5:2.85)&&at.dot(along)*unit<-.105&&at.length()*unit<.31){
          const blend=lead?.56:1;
          f.target.add(at.multiplyScalar(blend).clampLength(0,dt*4.1/unit));
        }
      }
      const span=f.land-f.wait,t=clamp((seconds-f.wait)/span),u=smooth(t);
      const arch=Math.sin(Math.PI*t);
      at.copy(f.take).lerp(f.target,u).addScaledVector(f.carry,t*(1-t)*(1-t)*span).sub(origin);
      const landing=(receiving&&lead?f.send+.49*wrap(heading-f.send):heading)+side*.075;
      const yaw=f.send+wrap(landing-f.send)*u;
      const pitch=f.roll*(1-u)+(lead?-.057:.24)*arch;
      at.y=soleHeight(pitch)+f.height*(1-u)+(lead?.82:3.2)*f.hop*arch*arch;
      axis.set(0,0,1).applyQuaternion(shoe.rotation);
      const end=Math.atan2(axis.x,axis.z),roll=-Math.asin(clamp(axis.y,-1,1));
      const face=end+wrap(yaw-end)*weight;
      const tilt=mix(roll,pitch,weight);
      const live=Math.max(0,shoe.at.y-shift.y-soleHeight(roll));
      const low=at.y-soleHeight(pitch);
      at.lerp(shoe.at,1-weight);
      at.y=soleHeight(tilt)+mix(live,low,weight);
      let pole=face;
      if(receiving&&load){
        // During the pivot the planted shoe lags the belt. Lead the
        // bend from the thigh, then let the toe follow the new heading.
        const hips=axis.subVectors(pose[Joint.LThigh].at,pose[Joint.RThigh].at);
        const out=Math.atan2(-hips.z,hips.x)+side*.127;
        pole+=wrap(out-face)*smooth(seconds/.05)*(1-smooth((seconds-.14)/.18));
      }
      const q=yawPitch(face);
      const ankle=reach(pose,j,pose[j].at,at,v(0,0,1).applyQuaternion(pole===face?q:yawPitch(pole)),
        hipY-kneeY,kneeY-ankleY,v(1).applyQuaternion(q));
      place(pose,j+2,ankle,yawPitch(face,tilt));
      f.step.copy(ankle).add(origin);f.yaw=face;f.pitch=tilt;f.sole=ankle.y-soleHeight(tilt);
    }
    // A shot can interrupt the last part of a split at the floor.
    // Keep the return between the bending knees until the guide joins.
    if(split&&load&&contact&&seconds<.10){
      const right=pose[Joint.RShin].at,left=pose[Joint.LShin].at;
      const side=axis.subVectors(pose[Joint.RThigh].at,pose[Joint.LThigh].at).setY(0).normalize();
      const across=at.copy(right).lerp(left,.5).add(origin).sub(ball).dot(side);
      const low=1-smooth(((ball.y-origin.y)*unit-.48)/.52);
      ball.addScaledVector(side,clamp(across,-.22/unit,.22/unit)*low);
    }
    return load;
  };
  // A last dribble may have a lifted heel or a corrected plant after
  // the running pass. Carry the shoe the player saw into the gather.
  const drop=v(),toss=v(),lateral=v(),delta=new Quaternion(),prior=new Quaternion();
  const waiting=sides.map(()=>({at:v(),pole:v(),turn:new Quaternion()}));
  let down=0,air=-1,fall=0,up=0,dribbling=false;
  function finish(p:PlayerState,pose:Pose,origin:Vector3,ball:Vector3,dt:number,live:boolean,radius:number){
    if(p.actionId===A.Dribble&&entering&&!receiving)position(pose,origin);
    // The command can land between a free downward push and impact.
    // Finish that last bounce and let it come up to the open hands.
    // A ball still under the palm can go straight into the pocket.
    if(!live||dt<=0||dt>.05){dribbling=false;down=0;air=-1;return;}
    if(p.actionId===A.Dribble){
      air=-1;
      const speed=dribbling?(drop.y-ball.y)*unit/dt:0;
      dribbling=true;
      down=0;
      if(speed>1&&ball.y*unit<.78&&ball.y*unit>radius+.025){
        let gap=Infinity;
        for(const side of sides){
          const arm=armJoint(side),w=pose[arm+2],f=waiting[side>0?1:0];
          f.at.copy(w.at);
          f.turn.copy(w.rotation);
          f.pole.subVectors(pose[arm+1].at,pose[arm].at);
          gap=Math.min(gap,axis.copy(w.at).add(origin).distanceTo(ball)*unit);
        }
        if(gap>.35){
          toss.subVectors(ball,drop).setY(0).multiplyScalar(1/dt).clampLength(0,7/unit);
          down=speed;
        }
      }
      drop.copy(ball);
      return;
    }
    const pick=p.actionId===A.ShotGather&&p.shotCue===1&&!p.lay&&p.actionSpan>.35;
    if(dribbling&&down&&pick){
      const travel=(drop.y*unit-radius)/Math.max(4.1,down);
      fall=dt*Math.max(1,Math.round(Math.min(.104,travel)/dt));
      air=0;
      // Even a quick release needs the last return back in the pocket.
      up=clamp((pose[Joint.Hip].at.y*unit+.34)/9.7,.121,.136);
    }
    dribbling=false;
    if(air<0)return;
    air+=dt;
    if(!pick&&p.actionId!==A.PumpFake||air>=fall+up){air=-1;return;}
    const u=clamp((air-fall)/up),q=clamp(air/fall);
    const rise=u*(1.19+u*(.62-.81*u));
    at.copy(drop).addScaledVector(toss,fall*q);
    at.y=mix(drop.y,radius/unit,q);
    const height=mix(at.y,ball.y,rise);
    ball.lerp(at,1-smooth(.23*q+.77*u));
    ball.y=height;
    const take=smooth((u-.02)/.86);
    if(take===1)return;
    for(const side of sides){
      const j=armJoint(side),w=pose[j+2],f=waiting[side>0?1:0];
      at.copy(f.at).lerp(w.at,take);
      axis.subVectors(pose[j+1].at,pose[j].at).lerp(f.pole,1-take);
      lateral.set(1,0,0).applyQuaternion(pose[Joint.Chest].rotation);
      const wrist=reach(pose,j,pose[j].at,at,axis,armLength,foreLength,lateral);
      delta.copy(f.turn).slerp(w.rotation,take).multiply(prior.copy(w.rotation).invert());
      carryPalm(pose,side,wrist,delta);
    }
  }
  return {apply,finish};
}
