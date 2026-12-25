import { Quaternion, type Vector3 } from 'three';
import { EWebAction as A, PlayPhase as P, type MatchState } from '../../../src/sim/types';
import { Joint, ankleY, clamp, hipY, kneeY, smooth, v } from '../../../src/render/toon/mesh';
import { reach, type Pose } from '../../../src/render/toon/rig';
import type { Body } from '../../../src/render/toon/roster';
import { soleHeight } from '../../../src/render/toon/shoes';
import { deflecting } from './swat';

type Frame={pose:Pose;origin:Vector3;contact:boolean};
type Actor={b:Body;frame?:Frame};
const legs=[Joint.RThigh,Joint.LThigh];
const upper=hipY-kneeY,lower=kneeY-ankleY;

// Project the bent legs and both ends of each shoe into the landing lane.
// Each player has a separate rig scale. All pair distances are in metres.
function stance(){
  const points=legs.flatMap(()=>Array.from({length:5},()=>({at:v(),r:0})));
  const hip=v(),toe=v(),up=v();
  return {hip,points,read({pose,origin}:Frame,b:Body){
    hip.addVectors(pose[Joint.Hip].at,origin).multiplyScalar(b.unit);
    let floor=Infinity;
    for(let k=0;k<2;k++){
      const j=legs[k],ankle=pose[j+2],base=k*5;
      const thigh=points[base],knee=points[base+1],calf=points[base+2],heel=points[base+3],tip=points[base+4];
      knee.at.addVectors(pose[j+1].at,origin).multiplyScalar(b.unit);
      thigh.at.addVectors(pose[j].at,origin).multiplyScalar(b.unit).lerp(knee.at,.53);
      calf.at.addVectors(ankle.at,origin).multiplyScalar(b.unit).lerp(knee.at,.5);
      heel.at.set(0,-1.6,-1.7).applyQuaternion(ankle.rotation).add(ankle.at).add(origin).multiplyScalar(b.unit);
      tip.at.set(0,-2.3,7.1).applyQuaternion(ankle.rotation).add(ankle.at).add(origin).multiplyScalar(b.unit);
      thigh.r=5.2*b.unit*b.muscle;knee.r=4.55*b.unit*b.muscle;calf.r=3.65*b.unit*b.muscle;
      heel.r=tip.r=3.7*b.unit;
      toe.set(0,0,1).applyQuaternion(ankle.rotation);
      up.set(0,1,0).applyQuaternion(ankle.rotation);
      const height=soleHeight(Math.atan2(-toe.y,up.y))*Math.hypot(toe.y,up.y);
      floor=Math.min(floor,(ankle.at.y+origin.y-height)*b.unit);
    }
    return floor;
  }};
}

// The credited reach can finish over a descending shooter. Check the
// closing motion along the incoming side, before either sole takes weight.
export function createDescent(){
  const block=stance(),shot=stance(),normal=v(),delta=v(),shift=v();
  const pin=[v(),v()],goal=[v(),v()],pole=v(),lateral=v(),land=v();
  let last=-Infinity,slot=-1,partner=-1,depth=0,height=0,otherFloor=0,ground=-1,first=0;
  const turn=new Quaternion(),bend=[0,0];
  let rising=false,serial=-1;

  // If the other jumper is already above us, let their descending
  // shoe and bent knee pass the rising thigh. Pitch only at the hip.
  // The shin carries the same knee offset and keeps the shoe heading.
  function clearSecondLift(pose:Pose,u:number,floor:number,dt:number){
    for(let k=0;k<2;k++){
      const j=legs[k],thigh=pose[j],shin=pose[j+1],foot=pose[j+2];
      const knee=block.points[5*k+1];
      pole.set(0,0,1).applyQuaternion(foot.rotation).setY(0).normalize();
      lateral.set(pole.z,0,-pole.x);
      let room=0;
      for(const part of shot.points){
        delta.subVectors(part.at,knee.at);
        // Use the bent knee's profile (about 3.5 bind units) here,
        // inside the wider lane swept out by a planting stride.
        const side=delta.dot(lateral),fwd=delta.dot(pole),width=.77*(knee.r+part.r);
        if(Math.abs(side)>=width||fwd<-width)continue;
        const y=delta.y/(upper*u);
        const through=smooth((1.18-y)/.83)*smooth((.83+y)/.67);
        room=Math.max(room,through*(Math.sqrt(width*width-side*side)-fwd));
      }
      delta.subVectors(shin.at,thigh.at);
      const forward=delta.dot(pole),down=-delta.y;
      const pitch=Math.atan2(forward,down);
      shift.subVectors(foot.at,shin.at);
      const calf=Math.atan2(shift.dot(pole),-shift.y);
      const limit=clamp(pitch-Math.max(0,calf+.10),0,.43);
      const span=Math.max(.001,Math.hypot(forward,down));
      const target=room?clamp(pitch-Math.asin(clamp((forward-room/u)/span,-1,1)),0,limit):0;
      bend[k]+=clamp(target-bend[k],-dt*2.9,dt*4.6);
      const angle=Math.min(bend[k],limit)*smooth((floor-.006)/.15);
      if(!angle)continue;
      turn.setFromAxisAngle(lateral,angle);
      thigh.rotation.premultiply(turn);
      shift.copy(delta).applyQuaternion(turn).sub(delta);
      shin.at.add(shift);
      foot.at.add(shift);
    }
  }
  function reset(){
    last=-Infinity;slot=partner=serial=-1;depth=height=otherFloor=0;ground=-1;
    rising=false;bend.fill(0);
  }
  function pressure(){
    let distance=0;
    for(const a of block.points)for(const b of shot.points){
      delta.subVectors(a.at,b.at);
      const width=a.r+b.r+.028;
      const side=delta.x*normal.z-delta.z*normal.x;
      if(Math.abs(side)>=width)continue;
      const away=delta.dot(normal);
      const reach=Math.sqrt(width*width-side*side);
      distance=Math.max(distance,reach-away);
    }
    return clamp(distance,0,.56);
  }
  function apply(s:MatchState,actors:readonly Actor[]){
    const dt=s.live-last;
    if(dt===0)return;
    if(dt<0||dt>.07)reset();
    last=s.live;
    const p=s.players[s.actor],q=s.players[s.owner];
    if(!p||!q||!s.blocked||s.phase!==P.Loose||s.stop||s.ultimate||s.oop||p.down||p.stun||
       p.actionId!==A.Block||p.actionPartner!==q.index||p.team===q.team){
      slot=-1;return;
    }
    const {b,frame}=actors[p.index],other=actors[q.index];
    if(!frame||!other.frame||frame.contact||other.frame.contact){slot=-1;return;}
    const {pose,origin}=frame,u=b.unit;
    const air=deflecting(s,p),age=s.playElapsed??p.actionAge;
    if(!age&&air){
      // Keep the incoming side of the first strike through hit stop.
      if(slot===p.index&&partner===q.index&&serial===p.actionSerial)return;
      slot=p.index;partner=q.index;serial=p.actionSerial;ground=-1;depth=0;
      rising=false;bend.fill(0);
      height=block.read(frame,b);
      otherFloor=shot.read(other.frame,other.b);
      normal.subVectors(block.hip,shot.hip).setY(0).normalize();
      return;
    }
    if(slot!==p.index||partner!==q.index||serial!==p.actionSerial||s.freeze||s.paused)return;
    if(!age||rising&&p.z<=0){slot=-1;return;}
    const floor=block.read(frame,b),rival=shot.read(other.frame,other.b);
    if(p.z>0&&!air){
      if(ground<0||q.actionId!==A.Block||q.air<=p.air||q.z<=0||rival<=.006){slot=-1;return;}
      rising=true;
      clearSecondLift(pose,u,floor,dt);
      return;
    }
    if(ground<0){
      const falling=floor<height&&rival<=otherFloor+.002;
      height=floor;otherFloor=rival;
      if(!depth&&(!falling||!air||rival<.01||q.z>0))return;
      const needed=pressure();
      depth+=clamp(needed-depth,-dt*.45,dt*3.65);
      if(depth<.001)return;
      shift.copy(normal).multiplyScalar(depth/u);
      if(floor>.006){
        for(const node of pose)node.at.add(shift);
        return;
      }
      ground=s.live;
      land.addVectors(pose[Joint.Hip].at,origin).add(shift);
      for(let k=0;k<2;k++)pin[k].addVectors(pose[legs[k]+2].at,origin).add(shift);
      // Choose the free leg by the two real landing patches. A rotated
      // stance can put the nominal outside ankle directly on the rival.
      const centre=delta.addVectors(shot.points[3].at,shot.points[8].at).multiplyScalar(.5);
      const room=(k:number)=>goal[k].subVectors(block.points[k*5+3].at,centre).setY(0).lengthSq();
      first=room(0)>room(1)?0:1;
    }
    // Keep each landing patch still through compression. Move back into
    // the live stance one foot at a time, lifting the travelling tread.
    const t=s.live-ground;
    if(t>=.30){if(q.z<=0)slot=-1;return;}
    const load=smooth(t/.098)*(1-smooth((t-.138)/.16));
    const recover=smooth((t-.159)/.139);
    // A second leap by the shooter sends a shoe back through shin
    // height. Let the inside foot trail in the air as that shoe rises.
    const knee=pose[legs[1-first]+1].at.y*u;
    const guard=q.z>0?smooth(rival/knee)*smooth(depth/(8*u)):0;
    shift.subVectors(land,origin).sub(pose[Joint.Hip].at).setY(0).multiplyScalar(1-recover);
    shift.addScaledVector(normal,guard*16*recover*(1-recover));
    shift.y=-Math.min(.081,depth*.36)*load/u;
    for(let k=0;k<2;k++){
      const j=legs[k],ankle=pose[j+2].at;
      const step=k===first?smooth((t-.079)/.116):smooth((t-.195)/.104);
      const target=goal[k].subVectors(pin[k],origin).setY(ankle.y);
      const lift=Math.min(.066,target.distanceTo(ankle)*u*.36);
      target.lerp(ankle,step);
      if(k!==first)target.addScaledVector(normal,guard*18*step*(1-step));
      target.y+=lift*Math.sin(Math.PI*step)/u;
      const hip=pose[j].at;
      const dx=hip.x+shift.x-target.x,dz=hip.z+shift.z-target.z;
      shift.y=Math.min(shift.y,target.y-hip.y+Math.sqrt(Math.max(0,(upper+lower-.56)**2-dx*dx-dz*dz)));
    }
    for(const node of pose)node.at.add(shift);
    for(let k=0;k<2;k++){
      const j=legs[k],foot=pose[j+2];
      pole.set(0,0,1).applyQuaternion(foot.rotation).setY(0).normalize();
      lateral.set(1,0,0).applyQuaternion(foot.rotation);
      foot.at.copy(reach(pose,j,pose[j].at,goal[k],pole,upper,lower,lateral));
    }
  }
  return {apply,reset};
}
