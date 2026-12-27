import {Quaternion, type Vector3} from 'three';
import {EWebAction as Action, PlayPhase} from '../../../sim/types';
import type {CastAppearance} from '../../play/cast';
import type {Body} from '../../toon/roster';
import {armJoint, clamp, digitIndex, Joint, smooth, v} from '../../toon/mesh';
import type {Pose} from '../../toon/rig';
import {isRecruit} from './profiles';

type Figure={b:Body;pose:Pose;origin:Vector3;copied?:boolean};
// A pose can also be the driver's previous sample. Copy it only if an
// actual overlap changes the dressed drawing.
function writable(f:Figure){
  if(!f.copied){
    f.pose=f.pose.map(j=>({at:j.at.clone(),rotation:j.rotation.clone()}));
    f.copied=true;
  }
  return f.pose;
}
const world=(f:Figure,j:Joint)=>v().addVectors(f.pose[j].at,f.origin).multiplyScalar(f.b.unit);

function turn(pose:Pose,pivot:Vector3,rotation:Quaternion,first:number,limit:number){
  for(let i=first;i<limit;i++){
    const joint=pose[i];
    joint.at.sub(pivot).applyQuaternion(rotation).add(pivot);
    joint.rotation.premultiply(rotation);
  }
}

// A broad cut can use up the entire space between two standing players.
// Take the inward component out of the lean without shifting either foot.
function stand(f:Figure,out:Vector3,weight:number){
  if(!weight)return;
  const hip=f.pose[Joint.Hip].at;
  const spine=v().subVectors(f.pose[Joint.Chest].at,hip);
  const angle=weight*clamp(Math.atan2(-spine.dot(out)+.45,spine.y),0,.245);
  if(!angle)return;
  const pose=writable(f);
  const rotation=new Quaternion().setFromAxisAngle(v(out.z,0,-out.x),angle);
  turn(pose,hip,rotation,Joint.Spine,Joint.RThigh);
  turn(pose,hip,rotation,Joint.RArm,Joint.LThigh);
  turn(pose,hip,rotation,Joint.LArm,pose.length);
}

// Sweep the unoccupied hand around the other shirt. Rotate the connected
// arm about its socket, preserving elbow bend, cuff and all finger curls.
function sweep(f:Figure,other:Figure,out:Vector3,weight:number,broad:number){
  const waist=world(other,Joint.Hip),spine=world(other,Joint.Chest).lerp(world(other,Joint.Neck),.5).sub(waist);
  const radius=other.b.unit*other.b.build*8.3+f.b.unit*2.5;
  const across=v(-out.z,0,out.x);
  const gap=(point:Vector3)=>{
    const p=point.sub(waist);
    return p.addScaledVector(spine,-clamp(p.dot(spine)/spine.lengthSq())).length();
  };
  for(const side of [-1,1] as const){
    const j=armJoint(side),first=digitIndex(side,0);
    const shoulder=world(f,j),elbow=world(f,j+1),palm=world(f,j+2),tip=world(f,j+3);
    const d=Math.min(gap(elbow.clone()),gap(palm.clone()),gap(tip),gap(elbow.clone().lerp(palm,.5)));
    const near=smooth((radius+.142-d)/.356);
    if(!near)continue;
    // A high, folded arm can glance past the front of the jersey.
    // A hanging arm folds down instead of reversing sides at its centre.
    const u=f.b.unit;
    const raised=smooth(((palm.y-elbow.y)/u+2)/10);
    const upper=raised*clamp(shoulder.clone().sub(waist).dot(across)/(6*u),-1,1);
    const tuck=.265+.555*smooth(((palm.y-shoulder.y)/u+27)/16);
    const axis=across.clone().multiplyScalar(tuck*(1-raised)).setY(.4*upper);
    const angle=weight*near*axis.length();
    if(!angle)continue;
    const twist=new Quaternion().setFromAxisAngle(axis.normalize(),angle);
    // A low hand that clears the shirt can still catch the sleeve beside
    // it. Fan the arm outward from its own ribs while it passes the cuff.
    const fan=(1-broad)*(1-raised);
    if(fan){
      const reach=palm.sub(shoulder).applyQuaternion(twist);
      const hand=reach.clone().add(shoulder);
      let distance=Infinity;
      for(const start of [Joint.RArm,Joint.LArm]){
        const arm=world(other,start),upper=world(other,start+1).sub(arm);
        const along=hand.clone().sub(arm).dot(upper)/Math.max(1e-6,upper.lengthSq());
        distance=Math.min(distance,hand.distanceTo(arm.addScaledVector(upper,clamp(along))));
      }
      const outward=out.clone().cross(reach).dot(shoulder.sub(world(f,Joint.Chest)));
      const bend=.65*angle*fan*smooth((.27-distance)/.18)*clamp(outward/.045,-1,1);
      if(bend)twist.premultiply(new Quaternion().setFromAxisAngle(out,bend));
    }
    const pivot=f.pose[j].at.clone(),pose=writable(f);
    turn(pose,pivot,twist,j,j+4);
    turn(pose,pivot,twist,first,first+19);
  }
}

export const clearance:NonNullable<CastAppearance['clearance']>=(s,actors,ball)=>{
  if(s.stop||s.phase!==PlayPhase.Carry)return;
  for(let i=0;i<actors.length;i++){
    const p=s.players[i],a=actors[i];
    if(i===s.owner||p.actionId>Action.Sprint||p.air||p.stun||!a.frame||a.frame.contact||a.frame.guided)continue;
    for(let j=i+1;j<actors.length;j++){
      const q=s.players[j],b=actors[j];
      if(j===s.owner||p.team!==q.team||q.actionId>Action.Sprint||q.air||q.stun||!b.frame||b.frame.contact||b.frame.guided)continue;
      if(!isRecruit(a.b.id)&&!isRecruit(b.b.id))continue;
      const width=a.b.shoulder*a.b.unit+b.b.shoulder*b.b.unit;
      const left:Figure={b:a.b,pose:a.frame.pose,origin:a.frame.origin};
      const right:Figure={b:b.b,pose:b.frame.pose,origin:b.frame.origin};
      const ha=world(left,Joint.Hip),hb=world(right,Joint.Hip);
      const out=ha.clone().sub(hb).setY(0),d=out.length();
      const broad=smooth((width-.51)/.10);
      const weight=smooth((width+.62-d)/(.4+.1*broad))*
        smooth((Math.min(ha.distanceTo(ball),hb.distanceTo(ball))-1.24)/.53);
      if(!weight||d<.01)continue;
      const heads=world(left,Joint.Head).distanceTo(world(right,Joint.Head));
      const lean=broad*weight*smooth((width-heads)/.29);
      // At a walk, ordinary sleeves need no steering. Extra-wide builds
      // still overlap when both players have come to rest.
      const stride=smooth((Math.max(a.frame.speed,b.frame.speed)-.105)/.2);
      const swing=weight*(broad+(1-broad)*stride);
      if(!swing)continue;
      stand(left,out.normalize(),lean);
      stand(right,out.clone().negate(),lean);
      sweep(left,right,out,swing,broad);
      sweep(right,left,out.negate(),swing,broad);
      if(left.copied)a.frame={...a.frame,pose:left.pose};
      if(right.copied)b.frame={...b.frame,pose:right.pose};
    }
  }
};
