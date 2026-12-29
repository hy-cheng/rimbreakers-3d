import type {Vector3} from 'three';
import {reach, type Pose, yawPitch} from '../../toon/rig';
import {ankleY,clamp,hipY,kneeY,Joint,smooth,v} from '../../toon/mesh';
import {soleHeight} from '../../toon/shoes';

const thigh=hipY-kneeY, shin=kneeY-ankleY;
const pitchOf=(q:Pose[number]['rotation'])=>-Math.asin(clamp(v(0,0,1).applyQuaternion(q).y,-1,1));
const floor=(q:Pose[number]['rotation'])=>soleHeight(pitchOf(q));
const feet=[Joint.RFoot,Joint.LFoot] as const;
function shoe(){
  return {at:v(),q:yawPitch(),loaded:false,bend:v()};
}

// World-space contacts outlive the shot, but never carry its authored pose.
// The receiving action supplies its own ankle goals and upper body throughout.
export function createLandingTransfer(){
  const pads=[shoe(),shoe()];
  let age=-1,first=-1,swing=-1,time=0,steps=0,touch=0,speed=0;
  const start=v(),turn=yawPitch(),aim=v(),last=v();
  let release=0,duration=0;
  let output:Pose=[];
  function reset(){age=-1;}
  function begin(level:number,descent:number){
    release=0;touch=level;speed=descent;age=0;time=0;first=swing=-1;steps=0;
    for(const pad of pads){pad.loaded=false;pad.bend.setScalar(0);}
  }
  function fit(pose:Pose,origin:Vector3,dt:number){
    if(age<0)return pose;
    if(dt<=0||dt>.05){reset();return pose;}
    const raw=feet.map(j=>pose[j].at.clone().add(origin));
    const gaps=raw.map((a,i)=>a.y-floor(pose[feet[i]].rotation));
    for(let i=0;i<2;i++){
      const pad=pads[i];
      if(!pad.loaded&&gaps[i]<.05&&swing!==i){
        pad.loaded=true;
        pad.bend.setScalar(0);
        pad.at.copy(raw[i]);pad.q.copy(pose[feet[i]].rotation);
        if(first<0)first=i;
      }
    }
    if(age===0){age+=dt;return pose;}
    if(age<.38&&steps<2&&swing<0&&pads.every(p=>p.loaded)){
      // Follow the leg that actually unloaded. If both lift together,
      // leave the more recently seated shoe bearing weight.
      const rising=gaps.map((gap,i)=>gap>.1||raw[i].distanceTo(pads[i].at)>1.5);
      const i=steps?1-first:rising[0]===rising[1]?first:rising[0]?0:1;
      if(rising[i]){
        if(!steps)first=i;
        swing=i;time=0;
        start.copy(pads[i].at);turn.copy(pads[i].q);aim.copy(start);last.copy(start);
        duration=steps?clamp(.066+.005*start.distanceTo(raw[i]),.10,.16):.15;
      }
    }
    if(output.length!==pose.length)output=pose.map(j=>({at:j.at.clone(),rotation:j.rotation.clone()}));
    output.forEach((j,k)=>{j.at.copy(pose[k].at);j.rotation.copy(pose[k].rotation);});
    const targets=raw.map(a=>a.clone());
    // A newly seated foot takes the load. Only blend it back to the
    // next stride after the partner has landed and this shoe unloads.
    if(steps===2){
      if(gaps[first]>.1||release>0||age>.5)release+=dt;
      if(release>=.096){reset();return pose;}
    }
    const phase=swing<0?0:clamp((time+dt)/duration);
    const settle=steps<2&&swing<0?smooth((age-.38)/.14):0;
    if(settle===1){reset();return pose;}
    const handoff=Math.max(settle,smooth(release/.096));
    for(let i=0;i<2;i++){
      const pad=pads[i],q=output[feet[i]].rotation,at=targets[i];
      if(i===swing){
        // Roll about the metatarsal before the foot departs. Keep the
        // departure heading until unloaded; meet the moving target in flight.
        const roll=.16*smooth(phase/.24)*(1-smooth((phase-.24)/.46));
        const travel=smooth((phase-.10)/.90);
        // Estimate the receiving step from its latest motion while airborne.
        const lead=raw[i].clone().sub(last).multiplyScalar(1.6*(1-smooth(phase/.68)));
        last.copy(raw[i]);
        aim.lerp(lead.add(raw[i]),.63+.37*smooth((phase-.55)/.45));
        const pivot=v(0,-ankleY,7.36);
        q.copy(turn).multiply(yawPitch(0,roll)).slerp(pose[feet[i]].rotation,travel);
        at.copy(start).add(pivot.clone().applyQuaternion(turn))
          .sub(pivot.applyQuaternion(q)).lerp(aim,travel);
        const arc=Math.sin(Math.PI*clamp((phase-.16)/.84))**2;
        at.y=floor(q)+arc*2.65+Math.max(0,gaps[i])*travel;
      }else if(pad.loaded){
        if(steps===2&&i!==first)continue;
        // Settle from the initial tread contact without translating its
        // anchor. Reduce the pitch as the heel accepts the player's weight.
        const angle=pitchOf(pad.q);
        if(Math.abs(angle)>1e-6&&release===0){
          const pivot=v(0,-ankleY,angle>0?7.36:-2.91);
          pad.at.add(pivot.clone().applyQuaternion(pad.q));
          pad.q.multiply(yawPitch(0,-clamp(angle,-1.8*dt,1.8*dt)));
          pad.at.sub(pivot.applyQuaternion(pad.q));
          pad.at.y=floor(pad.q);
        }
        const pass=handoff;
        const push=steps?clamp(gaps[i]/4)*(steps===2?1:smooth(phase)):0;
        const roll=.42*push*(1-pass);
        const fulcrum=v(0,-ankleY,7.36);
        q.copy(pad.q).multiply(yawPitch(0,roll));
        at.copy(pad.at).add(fulcrum.clone().applyQuaternion(pad.q))
          .sub(fulcrum.applyQuaternion(q)).lerp(raw[i],pass);
        q.slerp(pose[feet[i]].rotation,pass);
        at.y=floor(q)+pass*Math.max(0,gaps[i]);
      }
    }
    // Brake the incoming vertical velocity to rest before pushing back up.
    // A faster approach needs longer to absorb the vertical impulse.
    // Scale the stopping time with descent in leg lengths per second.
    const brake=.10+.035*smooth(speed/(thigh+shin)),x=clamp(age/brake);
    // After a shallow toe-first arrival keep accepting weight as the
    // heel settles. Larger incoming impulses already supply the bend.
    const yieldLoad=.019*(thigh+shin)*(1-smooth(speed/(thigh+shin)))*smooth(x);
    const low=touch-speed*brake*x*(1-.5*x)-yieldLoad;
    let shift=Math.min(0,low-origin.y-pose[0].at.y)*(1-smooth((age-brake)/.21));
    for(let i=0;i<2;i++){
      const root=pose[feet[i]-2].at.clone().add(origin),to=targets[i];
      const reserve=.46*smooth(age/.05)*(1-handoff);
      const span=thigh**2+shin**2+2*thigh*shin*Math.cos(reserve);
      const height=Math.sqrt(Math.max(0,span-(root.x-to.x)**2-(root.z-to.z)**2));
      shift=Math.min(shift,to.y+height-root.y);
    }
    for(const joint of output)joint.at.y+=shift;
    for(const j of feet){
      const at=targets[j===Joint.RFoot?0:1].sub(origin);
      const root=output[j-2].at.clone(),axis=pose[j].at.clone().sub(pose[j-2].at).normalize();
      const pole=pose[j-1].at.clone().sub(pose[j-2].at);
      pole.addScaledVector(axis,-pole.dot(axis)).normalize();
      const pad=pads[j===Joint.RFoot?0:1];
      if(pad.bend.lengthSq()>.5){
        const follow=steps===2&&(j===Joint.RFoot?0:1)!==first?1:handoff;
        pole.lerp(pad.bend,.56*(1-follow)).normalize();
      }
      pad.bend.copy(pole);
      const lat=v(1).applyQuaternion(pose[j-2].rotation);
      output[j].at.copy(reach(output,j-2,root,at,pole,thigh,shin,lat));
    }
    age+=dt;
    if(swing>=0){
      time+=dt;
      if(phase>=1){
        const pad=pads[swing];
        pad.at.copy(raw[swing]);pad.q.copy(pose[feet[swing]].rotation);
        pad.loaded=gaps[swing]<.1;
        steps++;swing=-1;
        if(!pad.loaded)reset();
      }
    }
    return output;
  }
  return {begin,fit,reset};
}
