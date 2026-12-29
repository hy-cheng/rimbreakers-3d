import { Quaternion, type Vector3 } from 'three';
import { EWebAction as A, PlayPhase as P, WebActionFlags as F, type MatchState, type PlayerState } from '../../../../src/sim/types';
import { Joint, armJoint, armLength, clamp, foreLength, mix, smooth, v } from '../../../../src/render/toon/mesh';
import { boneAxis, grip, reach, type Pose } from '../../../../src/render/toon/rig';
import type { Body, Side } from '../../../../src/render/toon/roster';

// Between simulation ticks the position is interpolated, so several
// render samples can report the same new speed. Average the handoff
// over one 60 Hz tick to avoid releasing the whole arm on the first one.
function createStrideWeight(){
  const history=Array.from({length:8},()=>({span:0,value:0}));
  let next=0;
  return (speed:number,dt:number,continuous:boolean)=>{
    const value=smooth((speed-1.85)/.8);
    const span=continuous&&dt<.0166?dt*60:1;
    let weight=value,remaining=1-span;
    for(let i=1;i<=history.length&&remaining>0;i++){
      const prior=history[(next+history.length-i)%history.length];
      const take=Math.min(remaining,prior.span);
      weight+=take*(prior.value-value);
      remaining-=take;
    }
    history[next].span=span;
    history[next].value=value;
    next=(next+1)%history.length;
    return clamp(weight);
  };
}

// X05 F0–11 and CelFirst F54/84. Carry the bent forearm ahead of the
// waist. The X48 walk still owns the shoulders, feet and dribbling hand.
export function createProtectDribble(b:Body){
  let pressure=0,flank=0,guide:Side|0=0,lastTurn=-Infinity;
  const strideWeight=createStrideWeight();
  let previous:Side|0=0;
  const trail=v(),trailPole=v();
  const guardAt=v(),bend=v(),palmAtSend=new Quaternion();
  const shieldArm=new Quaternion(),shieldFore=new Quaternion();
  let opening:Side|0=0,openAge=0,followAge=0;
  let cover=0,recovery=1,lastMove=-Infinity;
  return (s:MatchState,p:PlayerState,pose:Pose,hand:Side,forward:Vector3,dt:number,
          init:boolean,speed:number,travelAngle:number,open:boolean,line:number)=>{
    const continuous=previous===hand;
    previous=0;
    if(init)lastTurn=lastMove=-Infinity;
    if(!open){cover=0;recovery=1;}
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
      guide=0;followAge=cover=0;recovery=1;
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
      pressure=flank=cover=0;recovery=1;
      return;
    }
    // Let the existing turn finish, then ease into the guard on the
    // first ordinary steps. A sprint can take over during this blend.
    const lane=(s.ballX-p.x)*p.faceY-(s.ballY-p.y)*p.faceX;
    const reentry=smooth((s.live-lastTurn-.018)/.10);
    const stride=strideWeight(speed,dt,continuous);
    previous=hand;
    const walk=line*(1-stride)*reentry;
    // X12 into X11. A sideways dribble or retreat needs a bent guard
    // even above walking speed. Let the running arm through on a drive.
    // Don't raise it in the short gaps between linked pressure moves.
    if(p.pose!=='None'){
      cover=0;
      lastMove=s.live;
    }else if(s.live-lastMove>.10){
      // Turbo turns the chest into the run even when moving across court
      // or back toward our own basket. Only release into a forward drive.
      const pace=Math.hypot(p.vx,p.vy);
      const advance=pace>.9?(p.team?-p.vx:p.vx)/pace:1;
      const lateral=smooth((.67-Math.min(Math.cos(travelAngle),advance))/.37)*smooth((speed-.9)/.96);
      cover+=clamp(lateral-cover,-dt*8,dt*7);
    }
    const shelter=smooth(cover);
    const side:Side=hand>0?-1:1,j=armJoint(side);
    // After a hard brake the running wrist can still be beside the hip.
    // Give it time to come forward. A leading hand is already in place.
    if(cover||p.pose!=='None'||!line)recovery=1;
    else if(stride===1)recovery=0;
    else if(recovery<1){
      // Follow the backswing to its end before the idle arm takes over.
      const offset=pose[j+2].at.clone().sub(pose[Joint.Hip].at);
      const lead=offset.dot(forward);
      if(!recovery||lead<trail.dot(forward)){
        trail.copy(offset);
        trailPole.subVectors(pose[j+1].at,pose[j].at).normalize();
        if(!recovery)recovery=smooth((lead/foreLength-.65)/.35);
      }
      recovery=Math.min(1,recovery+dt*7);
    }
    // During an automatic switch the ball leaves its .36 m pocket and
    // line resets on the new hand. Keep the empty palm open through
    // that interval instead of exposing the clenched running swing.
    const exchange=shelter*smooth((.36-Math.abs(lane))/.035)*smooth((hand*lane+.16)/.08);
    const guard=Math.max(mix(walk,line*reentry,shelter),exchange*reentry);
    if(!guard)return;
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
    const claim=Math.max(smooth((hand*lane-.16)/.195),exchange);
    const weight=Math.min(guard,smooth(recovery))*claim;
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
    const target=pose[Joint.Hip].at.clone().lerp(shoulder,.24+.095*shelter)
      .addScaledVector(across,side*(.76*b.shoulder+4.55)+2.3*flank)
      .addScaledVector(forward,15.8+1.8*pressure);
    target.y+=1.1+2.2*pressure;
    // Let the fingers hang just below the forearm. Shorten the reach
    // toward the ribs as the defender closes.
    if(shelter){
      target.addScaledVector(across,-side*(1.7+1.6*pressure)*shelter)
        .addScaledVector(forward,(1.6-3.6*pressure)*shelter);
      target.y-=(1.8-2.2*pressure)*shelter;
      // Meet the low bounce with a soft elbow, then ease the departing
      // hand back up as the ball reaches the opposite pocket.
      target.y-=3.5*exchange*smooth((.31-hand*lane)/.30);
    }
    const pole=across.clone().multiplyScalar(side*(.39+.19*shelter)).addScaledVector(forward,-.86).setY(-1);
    // The palm can roll through half a turn on a change of lane. Blend
    // the wrist path and elbow direction before solving the two links.
    const lag=guard*claim-weight;
    if((shelter||lag)&&weight<1){
      const hinge=elbow.at.clone().sub(shoulder).normalize();
      target.lerp(wrist.at,1-weight);
      pole.normalize().lerp(hinge,1-weight);
      // Carry the unfinished part of the reach from the last backswing.
      if(lag){
        target.addScaledVector(trail.clone().add(pose[Joint.Hip].at).sub(wrist.at),lag);
        pole.addScaledVector(hinge.sub(trailPole),-lag);
      }
    }
    const blendWalk=!shelter&&!lag&&weight<1;
    const upper=blendWalk&&pose[j].rotation.clone(),lower=blendWalk&&elbow.rotation.clone();
    const end=reach(pose,j,shoulder,target,pole,armLength,foreLength,across);
    // ProtectWalk, sideline row. Present an open hand to the check with
    // a soft extension at the wrist, away from the bouncing ball.
    const tip=end.clone().sub(elbow.at).normalize().lerp(forward,.24).addScaledVector(across,-side*.075);
    tip.y+=.46+.06*pressure-(.59-.12*pressure)*shelter;
    const axis=across.clone().multiplyScalar(-side*.46).setY(-.84).addScaledVector(forward,.38).cross(tip);
    const palm=wrist.rotation.clone().slerp(boneAxis(v(),tip,axis),weight);
    // Blend rotations so the arm retains both link lengths as the player
    // starts running or reaches into a transfer.
    if(upper&&lower){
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
