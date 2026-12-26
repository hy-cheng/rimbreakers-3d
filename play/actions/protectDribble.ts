import { Quaternion, type Vector3 } from 'three';
import { EWebAction as A, PlayPhase as P, WebActionFlags as F, type MatchState, type PlayerState } from '../../../../src/sim/types';
import { Joint, armJoint, armLength, clamp, foreLength, mix, smooth, v } from '../../../../src/render/toon/mesh';
import { boneAxis, grip, reach, type Pose } from '../../../../src/render/toon/rig';
import type { Body, Side } from '../../../../src/render/toon/roster';

// X05 F0–11 and CelFirst F54/84. Carry the bent forearm ahead of the
// waist. The X48 walk still owns the shoulders, feet and dribbling hand.
export function createProtectDribble(b:Body){
  let pressure=0,flank=0,guide:Side|0=0,lastTurn=-Infinity;
  const guardAt=v(),bend=v(),palmAtSend=new Quaternion();
  const shieldArm=new Quaternion(),shieldFore=new Quaternion();
  let opening:Side|0=0,openAge=0,followAge=0;
  return (s:MatchState,p:PlayerState,pose:Pose,hand:Side,forward:Vector3,dt:number,
          init:boolean,speed:number,open:boolean,line:number)=>{
    if(init)lastTurn=-Infinity;
    // A crossover starts under the existing shield. Open the empty arm
    // from its real bend while the working hand keeps the capture clock.
    const a=p.actionId;
    const cut=a===A.SignatureMove&&p.crossAge>0||
      a===A.Crossover_L||a===A.Crossover_R||a===A.Hesitation;
    if(!init&&dt>0&&dt<=.05&&!s.stop&&!s.freeze&&!s.paused&&s.phase===P.Carry&&
       p.index===s.owner&&!p.stun&&!p.air&&!p.down&&!s.ultimate&&cut){
      if(guide&&guide!==hand){
        opening=guide;openAge=0;followAge=0;
        guide=0;
      }
      if(opening&&opening!==hand&&(openAge+=dt)<.11){
        const j=armJoint(opening),upper=pose[j],lower=pose[j+1],wrist=pose[j+2];
        const keep=1-smooth(openAge/.11);
        upper.rotation.slerp(shieldArm,keep);
        lower.rotation.slerp(shieldFore,keep);
        lower.at.set(0,-armLength,0).applyQuaternion(upper.rotation).add(upper.at);
        const tip=v(0,-foreLength).applyQuaternion(lower.rotation).add(lower.at);
        const palm=wrist.rotation.clone().slerp(palmAtSend,keep);
        grip(pose,j,tip,v(0,-1).applyQuaternion(palm),v(0,0,1).applyQuaternion(palm),
          mix(.807,.23,keep),mix(.16,.66,keep));
        pressure=flank=0;
        return;
      }
    }
    opening=0;
    if(p.actionId===A.Spin_CW||p.actionId===A.Spin_CCW)lastTurn=s.live;
    if(init||dt<=0||dt>.06||p.stun||s.freeze||s.paused||
       p.actionFlags&(F.Airborne|F.Signature|F.Ultimate)){
      guide=0;followAge=0;
      pressure=flank=0;
      return;
    }
    // A live send can start in flight. Follow the last physical guard
    // until the open arm has reached the existing release pose.
    const age=s.playElapsed??1;
    if(guide&&s.phase===P.Pass&&s.owner===p.index&&p.actionId===A.PassChest&&
       (p.actionFlags&F.ReleasePassed)&&!(p.actionFlags&F.ContactActive)&&
       age<.15&&Math.abs(p.actionAge-age)<.012){
      const j=armJoint(guide),shoulder=pose[j],elbow=pose[j+1],wrist=pose[j+2];
      // A live interception holds the shot clock of the outgoing pass
      // while the play continues. Let the free hand finish its swing.
      if(s.stop?.kind==='dive')followAge+=dt;
      const keep=1-smooth((age+followAge)/.15);
      const target=wrist.at.clone().lerp(guardAt,keep);
      const chest=pose[Joint.Chest],axis=v(1).applyQuaternion(chest.rotation);
      // Tuck the guide toward the ribs as the throwing shoulder turns.
      // A wide arm also receives the low swing in delivery.releaseGuide.
      if(p.pose==='OB_Pass_Baseball'){
        const width=guide*target.clone().sub(chest.at).dot(axis)*b.unit;
        target.addScaledVector(axis,-guide*clamp(width-.282,0,.074)*keep/b.unit);
      }
      const pole=elbow.at.clone().sub(shoulder.at).lerp(bend,keep);
      const end=reach(pose,j,shoulder.at,target,pole,armLength,foreLength,axis);
      const palm=wrist.rotation.clone().slerp(palmAtSend,keep);
      grip(pose,j,end,v(0,-1).applyQuaternion(palm),v(0,0,1).applyQuaternion(palm),.23,.66);
      pressure=flank=0;
      return;
    }
    guide=0;
    followAge=0;
    if(!open||p.actionFlags&(F.ReleasePassed|F.TwoHanded)){
      pressure=flank=0;
      return;
    }
    // Let the existing turn finish, then ease into the guard on the
    // first ordinary steps. A sprint can take over during this blend.
    const lane=(s.ballX-p.x)*p.faceY-(s.ballY-p.y)*p.faceX;
    const reentry=smooth((s.live-lastTurn-.018)/.10);
    const walk=line*(1-smooth((speed-1.85)/.8))*reentry;
    if(!walk)return;
    const side:Side=hand>0?-1:1,j=armJoint(side);
    const across=v(forward.z,0,-forward.x);
    // The low bounce has crossed centre but the receiving hand is still
    // free. Lower it toward the rising ball until the driver switches
    // hands at four rig units. Leave both the floor and grip untouched.
    const take=!(p.actionFlags&F.ContactActive)&&p.actionPhase<.12?
      walk*clamp((side*lane/b.unit-1)/3)*(1-smooth((s.ballZ-p.z-.31)/.15)):0;
    if(take){
      const shoulder=pose[j].at,elbow=pose[j+1],wrist=pose[j+2];
      const pole=elbow.at.clone().sub(shoulder);
      const target=wrist.at.clone().addScaledVector(across,side*1.65*take).addScaledVector(forward,-3.1*take);
      target.y-=4.2*take;
      const end=reach(pose,j,shoulder,target,pole,armLength,foreLength,across);
      grip(pose,j,end,v(0,-1).applyQuaternion(wrist.rotation),v(0,0,1).applyQuaternion(wrist.rotation),.807,.16);
      return;
    }
    const weight=walk*smooth((hand*lane-.16)/.195);
    if(!weight)return;
    let close=0,bearing=0;
    for(const q of s.players){
      if(q.team===p.team||q.down)continue;
      const dx=q.x-p.x,dz=q.y-p.y,d=Math.max(.01,Math.hypot(dx,dz));
      const closing=clamp(((p.vx-q.vx)*dx+(p.vy-q.vy)*dz)/d,0,4);
      const ahead=(dx*forward.x+dz*forward.z)/d;
      const read=smooth((2.5+.14*closing-d)/1.42)*smooth((ahead+.48)/.76);
      if(read>close){close=read;bearing=read*(dx*across.x+dz*across.z)/d;}
    }
    const follow=1-Math.exp(-dt*12);
    pressure=mix(pressure,close,follow);
    flank=mix(flank,bearing,follow);

    const shoulder=pose[j].at,elbow=pose[j+1],wrist=pose[j+2];
    // Take a little motion from the scapula, without following the
    // downstroke or the counter-swing of the opposite foot.
    const target=pose[Joint.Hip].at.clone().lerp(shoulder,.24)
      .addScaledVector(across,side*(.76*b.shoulder+4.55)+2.3*flank)
      .addScaledVector(forward,15.8+1.8*pressure);
    target.y+=1.1+2.2*pressure;
    const pole=across.clone().multiplyScalar(side*.39).addScaledVector(forward,-.86).setY(-1);
    const upper=pose[j].rotation.clone(),lower=elbow.rotation.clone();
    const end=reach(pose,j,shoulder,target,pole,armLength,foreLength,across);
    // ProtectWalk, sideline row. Present an open hand to the check with
    // a soft extension at the wrist, away from the bouncing ball.
    const tip=end.clone().sub(elbow.at).normalize().lerp(forward,.24).addScaledVector(across,-side*.075);
    tip.y+=.46+.06*pressure;
    const axis=across.clone().multiplyScalar(-side*.46).setY(-.84).addScaledVector(forward,.38).cross(tip);
    const palm=wrist.rotation.clone().slerp(boneAxis(v(),tip,axis),weight);
    // Blend rotations so the arm retains both link lengths as the player
    // starts running or reaches into a transfer.
    if(weight<1){
      pose[j].rotation.slerp(upper,1-weight);
      elbow.rotation.slerp(lower,1-weight);
      elbow.at.set(0,-armLength,0).applyQuaternion(pose[j].rotation).add(shoulder);
      end.set(0,-foreLength,0).applyQuaternion(elbow.rotation).add(elbow.at);
    }
    grip(pose,j,end,v(0,-1).applyQuaternion(palm),v(0,0,1).applyQuaternion(palm),
      mix(.807,.23,weight),mix(.16,.66,weight));
    guide=side;
    shieldArm.copy(pose[j].rotation);
    shieldFore.copy(elbow.rotation);
    guardAt.copy(wrist.at);
    bend.copy(elbow.at).sub(shoulder);
    palmAtSend.copy(wrist.rotation);
  };
}
