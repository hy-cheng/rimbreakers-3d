import type { Quaternion, Vector3 } from 'three';
import { ankleY, clamp, hipY, Joint, kneeY, legJoint, mix, smooth, v, wrap } from '../../toon/mesh';
import { place, reach, yawPitch, type Pose } from '../../toon/rig';
import { soleHeight } from '../../toon/shoes';
import type { Side } from '../../toon/roster';

// Integrate the curved outsole as its contact moves toward the toe.
function rollDistance(a:number,b:number){
  return (b-a)*(soleHeight(a)+4*soleHeight((a+b)/2)+soleHeight(b))/6;
}

function pitch(q:Quaternion){
  return -Math.asin(clamp(v(0,0,1).applyQuaternion(q).y,-1,1));
}

// Start from the displayed stride rather than the latent gait targets.
// The dribble may be arriving on either leg, independent of shooting hand.
export function hookStride(pose:Pose,origin:Vector3,side:Side,serial:number,phaseStep=0,absorb=0){
  const clearance=(leg:Side,frame=pose)=>{
    const shoe=frame[legJoint(leg)+2];
    return shoe.at.y-soleHeight(pitch(shoe.rotation));
  };
  const leg:Side=clearance(-1)<clearance(1)?-1:1;
  const j=legJoint(leg),shoe=pose[j+2],low=Math.max(0,clearance(leg));
  const start=shoe.rotation.clone(),angle=pitch(start),tread=v(0,-ankleY,7.36);
  const mark=tread.clone().applyQuaternion(start).add(shoe.at).add(origin);
  const hip=pose[Joint.Hip].at.y,post=leg!==side;
  // Only a high trailing shoe has room to shorten its incoming stride.
  const incoming=clearance(side),from=origin.clone();
  const trailing=pose[Joint.Hip].at.clone().sub(pose[legJoint(side)+2].at);
  let swing=post?smooth((incoming-6)/7):0;
  let path:Vector3|undefined,landed=false;
  function setFoot(out:Pose,goal:Vector3,orient:Quaternion,index=j){
    const forward=v(0,0,1).applyQuaternion(orient);
    const aim=yawPitch(Math.atan2(forward.x,forward.z));
    const at=reach(out,index,out[index].at,goal,v(0,0,1).applyQuaternion(aim),
      hipY-kneeY,kneeY-ankleY,v(1).applyQuaternion(aim));
    place(out,index+2,at,orient);
  }
  // When the low foot already trails outside the next support polygon,
  // receive the braking load on the passing leg before the knee drive.
  const passing:Side=leg===1?-1:1,k=legJoint(passing);
  const shoeIn=pose[k+2].at.clone(),turnIn=pose[k+2].rotation.clone();
  const rear=shoe.at.clone(),height=Math.max(0,clearance(passing));
  const heelOffset=rear.clone().sub(pose[j].at);
  let plant:Vector3|undefined,strike:Vector3|undefined,heading:Quaternion|undefined,planned=false;
  function brake(out:Pose,root:Vector3,t:number){
    const free=out[k+2];
    if(!planned&&phaseStep>0){
      planned=true;
      const delta=root.clone().sub(from).setY(0),rate=delta.length()/phaseStep;
      const travel=delta.normalize();
      const retreat=free.at.clone().add(root).sub(from).sub(shoeIn).dot(travel);
      const extended=rate>120&&rear.dot(travel)<-18&&height>6;
      if(extended&&post){
        // Estimate the returning support from approach travel. Its
        // actual pin becomes available as the passing foot lands.
        plant=from.clone().addScaledVector(travel,Math.min(20,rate*.08))
          .addScaledVector(v(travel.z,0,-travel.x),leg*7);
      }
      if(extended&&(!post||retreat<0)){
        // Approximate the integrated approach over the deceleration ramp.
        // Aim the transfer step short of the hip and the launch step ahead.
        const advance=Math.min(22,rate*.089)+(post?-10:10);
        strike=from.clone().addScaledVector(travel,advance)
          .addScaledVector(v(travel.z,0,-travel.x),passing*12);
        heading=yawPitch(Math.atan2(travel.x,travel.z)+passing*.12);
      }
    }
    if(!strike||!heading)return;
    const off=post?.20:.37;
    if(t>=off+.105)return;
    // The weight transfer can finish before this shoe leaves the
    // court. Only blend the moving swing target into a free foot.
    const blend=smooth((t-off)/.105)*(post?smooth(clearance(passing,out)/.7):1);
    // Keep the passing foot moving at entry and ease to rest on the heel.
    const u=clamp((t+phaseStep)/(post?.076:.09));
    const arrive=1-(1-u)*(1-u)*(1+u);
    const q=turnIn.clone().slerp(heading,arrive);
    // Keep the short braking step. Roll the final support as the hip starts rising.
    const tip=-.10*(1-smooth((t-.06)/.04))+.34*smooth((t-off+(post?.055:.12))/(post?.075:.14));
    q.multiply(yawPitch(0,tip*arrive));
    const goal=shoeIn.clone().add(from).lerp(strike,arrive).sub(root);
    // Roll over the loaded sole, then blend clearance rather than ankle
    // height so the rotating toe does not dip through the floor.
    const offset=rollDistance(0,tip);
    goal.addScaledVector(v(0,0,1).applyQuaternion(heading),arrive*offset);
    goal.lerp(free.at,blend);
    if(blend>0){
      const aim=v(0,0,1).applyQuaternion(free.rotation);
      const base=v(0,0,1).applyQuaternion(heading);
      const yaw=Math.atan2(base.x,base.z);
      q.copy(yawPitch(yaw+blend*wrap(Math.atan2(aim.x,aim.z)-yaw),
        mix(tip,pitch(free.rotation),blend)));
    }
    goal.y=soleHeight(pitch(q))+height*(1-arrive)+(t>off?clearance(passing,out):0);
    setFoot(out,goal,q,k);
  }
  let push:{offset:Vector3,phase:number,axis:Vector3}|undefined;
  let compression:number|undefined;
  return {
    side,serial,
    load(height:number,t:number){
      compression??=Math.max(0,height-hip);
      return compression*(1-smooth(t/.13));
    },
    // On the opposite entry, briefly take weight on the shooting leg
    // while the original support shoe recycles for its final plant.
    collect(foot:Side,goal:Vector3,forward:Vector3,t:number){
      if(!post)return;
      // Bring both steps under the moving hip. The free knee drives
      // through first, the post keeps its shorter footprint until lift.
      const short=foot===side?8*(1-smooth((t-.12)/.10)):10*(1-smooth((t-.375)/.14));
      goal.addScaledVector(forward,-short);
    },
    transfer(foot:Side){return post&&foot===side;},
    finish(out:Pose,root:Vector3,t:number){
      // Transfer weight onto the opposite hip during final support.
      // Release the pelvic tilt as the loaded leg extends.
      const load=smooth((t-.13)/.085)-smooth((t-.215)/.155);
      if(load>0){
        const hip=out[Joint.Hip];
        const transfer=plant ? .045*smooth((t-.14)/.08)*(1-smooth((t-.22)/.15)) : 0;
        // Keep the loaded hip low through the roll on shorter strides.
        const settle=absorb*.065*(smooth((t-.16)/.07)-smooth((t-.26)/.11));
        const tilt=yawPitch(0,0,side*(.08*load+transfer+settle));
        const turn=hip.rotation.clone().multiply(tilt).multiply(hip.rotation.clone().invert());
        hip.rotation.multiply(tilt);
        for(const index of [j,legJoint(passing)]){
          const foot=out[index+2];
          out[index].at.sub(hip.at).applyQuaternion(turn).add(hip.at);
          setFoot(out,foot.at,foot.rotation,index);
        }
      }
      if(swing>0&&!path){
        path=root.clone().sub(from).setY(0).normalize();
        // Keep a foot already reaching the floor on its existing step.
        swing*=smooth(trailing.dot(path)/incoming)*smooth(clearance(side,out)/6);
      }
      if(path&&swing>0&&t<.48){
        const k=legJoint(side),free=out[k+2],rise=Math.max(0,clearance(side,out));
        // Retract along the incoming run as the knee opens. Keep the
        // shorter footprint through contact, then blend into knee drive.
        if(rise<1e-6)landed=true;
        const u=landed?1:clamp(1-rise/incoming);
        const w=swing*(1-smooth((t-.24)/.24));
        const goal=free.at.clone().addScaledVector(path,-incoming*.45*u**3*w);
        if(!landed)goal.y-=rise*.65*smooth(u)*smooth(u/.5)*w;
        setFoot(out,goal,free.rotation,k);
      }
      brake(out,root,t);
      const dest=out[j+2];
      // A natural passing step also needs the ankle roll. The
      // planned braking step already includes it in brake().
      if((post||!strike)&&t>.225&&t<.51){
        // The planted ankle travels over the rolling outsole. Fade the
        // offset in flight as the shoe returns to its free trajectory.
        const support=post?j:legJoint(passing),foot=out[support+2];
        const tip=pitch(foot.rotation);
        const roll=rollDistance(0,tip)*(1-smooth((t-.38)/.13));
        const axis=v(0,0,1).applyQuaternion(foot.rotation).setY(0).normalize();
        const goal=foot.at.clone().addScaledVector(axis,roll);
        setFoot(out,goal,foot.rotation,support);
      }
      // When both treads touch, record the trailing ankle in hip space.
      // Blend the long return stride through the shoe's actual clearance.
      if(post&&plant&&t>=.20&&t<.425){
        const index=legJoint(passing),hip=out[index].at,foot=out[index+2],rise=clearance(passing,out);
        if(rise<.01&&clearance(leg,out)<.01){
          push={offset:foot.at.clone().sub(hip),phase:t,
            axis:root.clone().sub(from).setY(0).normalize()};
        }else if(push&&rise>.01){
          const {axis,phase,offset}=push;
          const u=clamp((t-phase)/(.425-phase));
          const aim=axis.clone().multiplyScalar(13)
            .addScaledVector(v(axis.z,0,-axis.x),-side*5);
          const goal=offset.clone().lerp(aim,u*(.55+u*(1.3-.85*u))).add(hip);
          // Leave room for the support knee before moving back inside.
          goal.addScaledVector(v(axis.z,0,-axis.x),side*2*Math.sin(Math.PI*u)**2);
          goal.lerp(foot.at,smooth((u-.66)/.34)).setY(foot.at.y);
          setFoot(out,goal,foot.rotation,index);
        }
      }
      if(post&&t>=.20)return;
      if(post&&plant){
        // Finish the push over the outgoing toe. Fold the heel while
        // the other foot receives the load, then reach for the post.
        const roll=smooth((t+phaseStep)/.078);
        const turn=start.clone().multiply(yawPitch(0,(1.24-angle)*roll));
        const u=clamp((t-.025)/.175),pass=smooth(u);
        const orient=turn.clone().slerp(dest.rotation,pass);
        const goal=mark.clone().sub(root).sub(tread.clone().applyQuaternion(turn));
        const aim=plant.clone().sub(root);
        aim.lerp(dest.at,smooth((t-.125)/.075));
        goal.lerp(aim,pass);
        goal.y=soleHeight(pitch(orient))+low*(1-smooth((t+.02)/.05))+3.3*Math.sin(Math.PI*u);
        setFoot(out,goal,orient);
        return;
      }
      // A heel already rising behind the hip cannot keep pushing on
      // the old toe mark. Carry its offset in the moving hip frame.
      if(strike&&heading&&!post&&low>3){
        if(t>=.36)return;
        const u=clamp((t+phaseStep)/.43);
        const progress=smooth(u);
        const travel=v(0,0,1).applyQuaternion(heading);
        const handoff=smooth((t-.23)/.13);
        const orient=start.clone().slerp(dest.rotation,smooth((t+.01)/.31));
        const goal=out[j].at.clone().addScaledVector(heelOffset,1-progress)
          .addScaledVector(travel,12*progress);
        // Turn the initial lag into heel lift as the pelvis brakes.
        // Return to the authored drive before the support toe leaves.
        const lag=from.distanceTo(root)*(1-u)**4;
        goal.addScaledVector(travel,-.54*lag);
        const lift=low+.58*lag-2.4*smooth((t-.08)/.18);
        goal.lerp(dest.at,handoff);
        goal.y=soleHeight(pitch(orient))+mix(lift,clearance(leg,out),handoff);
        setFoot(out,goal,orient);
        return;
      }
      // Recycle only as the other sole receives the load.
      const leave=post?.075+.045*smooth(clearance(side,out)):.12;
      const k=smooth((t-leave)/(post?.20-leave:.20));
      if(k===1)return;
      const tip=mix(angle,post?.93:1.04,smooth((t+.016)/.13));
      const orient=start.clone().multiply(yawPitch(0,tip-angle));
      // Integrate the sole radius over pitch rather than rotating
      // about a fixed point behind the curved tip.
      const axis=v(0,0,1).applyQuaternion(start).setY(0).normalize();
      const goal=rear.clone().add(from).sub(root)
        .addScaledVector(axis,rollDistance(angle,tip));
      goal.lerp(dest.at,k);
      orient.slerp(dest.rotation,k);
      const rise=dest.at.y-soleHeight(pitch(dest.rotation));
      // Skim the floor on the short return, without stacking the old
      // gait lift on top of the new swing.
      const lift=k*rise*(post?smooth((t-.16)/.04):1);
      goal.y=soleHeight(pitch(orient))+low*(1-smooth((t+.02)/.05))+lift+(post?5:24)*k*(1-k);
      setFoot(out,goal,orient);
    },
  };
}

// The second shoe descends as the pelvis unwinds. Aim at the ordinary
// standing footprint in the facing frame before the ankle gets pinned.
export function hookReturn(goal:Vector3,leg:Side,yaw:number,t:number){
  if(t>.66)goal.lerp(v(leg*9,0,leg*4).applyQuaternion(yawPitch(yaw)),smooth((t-.66)/.22));
}

// Unwind toward the facing direction while the landing foot is free.
// Waiting until the post unlocks turns the tread against the floor.
export function hookLandingYaw(heading:number,facing:number,t:number,dt:number){
  const rate=28*smooth((t-.66)/.12);
  return heading+wrap(facing-heading)*(1-Math.exp(-rate*dt));
}
