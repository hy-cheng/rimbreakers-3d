import {Quaternion,type Vector3} from 'three';
import {EWebAction as A,PlayPhase as P,type MatchState} from '../../../../src/sim/types';
import {Joint,ankleY,armJoint,armLength,clamp,foreLength,hipY,kneeY,legJoint,mix,smooth,v} from '../../../../src/render/toon/mesh';
import {chain,grip,reach,rest,torso,yawPitch,type Pose} from '../../../../src/render/toon/rig';
import {sides,type Body,type Side} from '../../../../src/render/toon/roster';
import {soleHeight} from '../../../../src/render/toon/shoes';

type Frame={pose:Pose;origin:Vector3;contact:boolean;guided:boolean};
type Actor<T extends Frame>={b:Body;frame?:T};

function tread(q:Quaternion){
  const toe=v(0,0,1).applyQuaternion(q).y,up=v(0,1).applyQuaternion(q).y;
  return soleHeight(Math.atan2(-toe,up))*Math.hypot(toe,up);
}

function turn(a:Vector3,b:Vector3,t:number){
  const q=new Quaternion().setFromUnitVectors(a.normalize(),b.normalize());
  return a.applyQuaternion(new Quaternion().slerp(q,t));
}

// A denied lob clears the attacker's entire rise at the block. The last
// displayed shoes can still be a metre up. Remember the fitted figure, then
// let only that empty-handed drawing land while the loose-ball clock stops.
export function createBlockedLanding(){
  let slot=-1,last=-Infinity,held=-Infinity,first=0,land=0;
  let from:Pose|undefined,shown:Pose|undefined;
  const origin=v(),peelAway=v();
  let carrying:Side=-1,travel=0;
  const shoes=sides.map(side=>({side,j:legJoint(side),air:0,mark:v(),yaw:0}));
  function reset(){
    slot=-1;last=held=-Infinity;shown=undefined;
  }
  function apply<T extends Frame>(s:MatchState,actors:readonly Actor<T>[],ball:Vector3){
    const dt=s.live-last;
    if(dt<0||dt>.06)reset();
    last=s.live;
    const p=s.players[s.owner],actor=actors[s.owner],f=actor?.frame;
    if(!p||!f||p.down||p.stun||s.stop||s.rimHit||s.ultimate||s.oop)return reset();
    const u=actor.b.unit;
    if(s.phase===P.Dunk&&p.actionId===A.Dunk_AlleyOop&&!s.blocked&&p.z>.2&&f.contact){
      if(!dt&&slot===p.index)return;
      from??=rest(actor.b);
      for(let i=0;i<from.length;i++){
        from[i].at.copy(f.pose[i].at);
        from[i].rotation.copy(f.pose[i].rotation);
      }
      origin.copy(f.origin);
      slot=p.index;held=s.live;shown=undefined;
      return;
    }
    if(!from||slot!==p.index||s.phase!==P.Loose||!s.blocked||s.actor===slot||
       p.air||p.z||p.actionId>A.Sprint||f.contact||f.guided)return reset();
    if(!dt){
      if(shown)actor.frame={...f,pose:shown};
      return;
    }
    const beat=60*(s.live-held),raw=f.pose;
    if(!shown){
      if(beat>3.61)return reset();
      const face=Math.atan2(p.faceX,p.faceY);
      const release=ball.clone().multiplyScalar(1/u).sub(origin);
      carrying=from[Joint.RPalm].at.distanceToSquared(release)<from[Joint.LPalm].at.distanceToSquared(release)?-1:1;
      peelAway.subVectors(from[armJoint(carrying)+2].at,release).setY(0).normalize();
      const across=p.vx*p.faceY-p.vy*p.faceX;
      const running=smooth((Math.abs(across)-1.5)/3);
      travel=Math.sign(across)*running;
      // Let the landing base lead a lateral pursuit. Root travel has stopped
      // during hit stop. Never integrate the reported speed on every tick.
      const lead=v(p.vx,0,p.vy).multiplyScalar((.06+.042*running)/u);
      for(const shoe of shoes){
        const foot=from[shoe.j+2];
        shoe.air=foot.at.y+origin.y-tread(foot.rotation);
        shoe.yaw=face+shoe.side*.13;
        shoe.mark.set(shoe.side*(9.4+2.6*running),0,shoe.side*2.2)
          .applyQuaternion(yawPitch(face)).add(f.origin).add(lead);
      }
      const low=Math.min(shoes[0].air,shoes[1].air)*u;
      if(low<.2||(from[Joint.Hip].at.y+origin.y-raw[Joint.Hip].at.y-f.origin.y)*u<.2)return reset();
      first=shoes[0].air<shoes[1].air?-1:1;
      // With nearly level shoes the trailing pad takes the first weight,
      // leaving the leading leg a beat to flex instead of locking straight.
      if(Math.abs(travel)>.6&&Math.abs(shoes[0].air-shoes[1].air)*u<.04)first=-Math.sign(travel);
      land=clamp(14*Math.sqrt(low/1.06),8,18);
    }
    if(beat>=land+17)return reset();
    const pose=rest(actor.b),old=origin.clone().sub(f.origin);
    const air=clamp(beat/land),settle=clamp((beat-land)/6);
    const gather=smooth(air),rise=smooth((beat-land-5)/6),step=smooth((beat-land-11)/6);
    const hip=from[Joint.Hip].at.clone().add(old).lerp(raw[Joint.Hip].at,gather);
    // Carry the fall into about six samples of yielding knee flexion.
    const height=mix(from[Joint.Hip].at.y+old.y,50,air*(.20+.80*air));
    hip.y=mix(height-(.132/u)*settle*(2-settle),raw[Joint.Hip].at.y+2*(1-step),rise);
    const orient=(j:number)=>from![j].rotation.clone().slerp(raw[j].rotation,gather);
    const belt=orient(Joint.Hip),chest=orient(Joint.Chest);
    chest.multiply(yawPitch(0,.10*settle*(1-rise)));
    for(const shoe of shoes){
      const {side,j}=shoe,foot=pose[j+2],start=from[j+2];
      const touch=land+(side===first?0:1),t=clamp(beat/touch);
      const heel=.18*(1-smooth((beat-touch)/5))+.19*rise;
      const mark=shoe.mark.clone().sub(f.origin);
      const axis=yawPitch(shoe.yaw),q=yawPitch(shoe.yaw,heel);
      mark.add(v(0,-ankleY,7.3).applyQuaternion(axis)).sub(v(0,-ankleY,7.3).applyQuaternion(q));
      foot.rotation.copy(start.rotation).slerp(q,smooth(t)).slerp(raw[j+2].rotation,step);
      foot.at.copy(start.at).add(old).lerp(mark,smooth(t));
      foot.at.y=tread(foot.rotation)+shoe.air*(1-t)*(.8*t+1)-f.origin.y;
      // Once the body really travels across the lane, keep the leading
      // tread fixed and let the other heel come through under the pelvis.
      const moved=(old.z*p.faceX-old.x*p.faceY)*u*travel;
      const stride=Math.max(0,-side*travel)*smooth((beat-land-3)/5)*smooth((moved-.02)/.13);
      if(stride){
        const chase=v(side*11,0,side*1.3).applyQuaternion(belt);
        chase.y=foot.at.y+.111/u;
        foot.at.lerp(chase,stride);
      }
      foot.at.lerp(raw[j+2].at,step);
      const root=v(side*actor.b.hip,0,0).applyQuaternion(belt);
      const dx=hip.x+root.x-foot.at.x,dz=hip.z+root.z-foot.at.z;
      hip.y=Math.min(hip.y,foot.at.y-root.y+Math.sqrt(Math.max(0,(hipY-ankleY-.05)**2-dx*dx-dz*dz)));
    }
    torso(pose,hip,belt,chest,orient(Joint.Head));
    for(const {side,j} of shoes){
      const foot=pose[j+2],pole=v(0,0,1).applyQuaternion(foot.rotation).setY(0).normalize();
      const root=v(side*actor.b.hip,0,0).applyQuaternion(belt).add(hip);
      foot.at.copy(reach(pose,j,root,foot.at,pole,hipY-kneeY,kneeY-ankleY,v(pole.z,0,-pole.x)));
    }
    // Unwind the two links separately. A linear wrist blend can fold the
    // elbow back across the face as the hand leaves the resting sphere.
    for(const side of sides){
      const arm=armJoint(side),palm=arm+2;
      const reaching=side===carrying;
      const peel=1-(1-clamp(beat/(reaching?13:15)))**1.5;
      const recover=smooth((beat-land+1)/10);
      const shoulder=from[arm].at.clone().sub(from[Joint.Hip].at)
        .lerp(raw[arm].at.clone().sub(raw[Joint.Hip].at),gather).add(hip);
      const link=(k:number,goal:Vector3)=>{
        const start=from![k+1].at.clone().sub(from![k].at);
        const end=raw[k+1].at.clone().sub(raw[k].at);
        return turn(turn(start,goal.applyQuaternion(chest),peel),end,recover);
      };
      const elbow=link(arm,v(side*.52,-.83,-.23)).multiplyScalar(armLength).add(shoulder);
      let wrist=link(arm+1,v(side*.18,-.89,.42)).multiplyScalar(foreLength).add(elbow);
      const across=v(1,0,.16*side).applyQuaternion(chest);
      // At a late swat the leather drops into the opening. Fold back on
      // the incoming side until even the fingertips are clear of the lip.
      const space=reaching?1-smooth((beat-1)/3):0;
      if(space){
        const gap=wrist.clone().add(f.origin).multiplyScalar(u).sub(ball).dot(peelAway);
        const rim=Math.abs(ball.x)-(s.courtLen/2-s.rimInset);
        const room=.20+.14*smooth(1-Math.hypot(rim,ball.z)/.41);
        wrist.addScaledVector(peelAway,space*Math.max(0,room-gap)/u);
        wrist=reach(pose,arm,shoulder,wrist,elbow.sub(shoulder),armLength,foreLength,across);
      }else chain(pose,arm,shoulder,elbow,wrist,across);
      // Choose the wrist arc in the launch frame. Comparing it to a
      // turning chest each tick can reverse that arc near half a turn.
      const start=from[Joint.Chest].rotation;
      const hand=from[palm].rotation.clone().slerp(start.clone().multiply(yawPitch(-side*1.32)),peel)
        .premultiply(chest.clone().multiply(start.clone().invert())).slerp(raw[palm].rotation,recover);
      grip(pose,arm,wrist,v(0,-1).applyQuaternion(hand),v(0,0,1).applyQuaternion(hand),.16+.31*recover,.54);
    }
    // Keep the driver's cache pristine for the next input and same-tick draw.
    shown=pose;
    actor.frame={...f,pose};
  }
  return {apply,reset};
}
