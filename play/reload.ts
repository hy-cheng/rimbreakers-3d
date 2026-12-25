import { Quaternion, type Vector3 } from 'three';
import { EWebAction as A, PlayPhase as P, type MatchState } from '../../../src/sim/types';
import { inMotion } from '../../../src/render/2d/anticipation';
import { Joint, ankleY, armLength, clamp, foreLength, hipY, kneeY, smooth, v } from '../../../src/render/toon/mesh';
import { reach, type Pose } from '../../../src/render/toon/rig';
import { soleHeight } from '../../../src/render/toon/shoes';

type Actor={b:{unit:number};frame?:{pose:Pose;origin:Vector3;contact:boolean}};
const legs=[Joint.RThigh,Joint.LThigh];
const arms=[Joint.RArm,Joint.LArm];
const upper=hipY-kneeY,lower=kneeY-ankleY;

// A stopped jumper can report zero elevation while still visibly falling.
// Only compress a settled pair of soles between that fall and a witnessed
// second launch. The incoming player and the new flight keep their poses.
export function createReload(){
  const forward=v(),lateral=v(),pivot=v(),axis=v(1),turn=new Quaternion();
  function floorHeight(pose:Pose,j:number){
    const q=pose[j].rotation;
    const toe=forward.set(0,0,1).applyQuaternion(q).y;
    const up=lateral.set(0,1,0).applyQuaternion(q).y;
    return soleHeight(Math.atan2(-toe,up))*Math.hypot(toe,up);
  }
  // Let the rib cage fold and lead the recovery. Keep the gaze, palms
  // and every finger on their original paths relative to the rising hip.
  function fold(pose:Pose,angle:number){
    if(angle<.0001)return;
    const root=pose[Joint.Spine].at,chest=pose[Joint.Chest];
    lateral.set(1,0,0).applyQuaternion(chest.rotation).setY(0).normalize();
    turn.setFromAxisAngle(lateral,angle);
    const rotate=(point:Vector3)=>point.sub(root).applyQuaternion(turn).add(root);
    for(const j of arms){
      const span=rotate(pivot.copy(pose[j].at)).distanceTo(pose[j+2].at);
      if(span>armLength+foreLength-.01||span<Math.abs(armLength-foreLength)+.01)return;
    }
    for(let j=Joint.Spine;j<=Joint.Head;j++){
      if(j!==Joint.Spine)rotate(pose[j].at);
      if(j!==Joint.Head)pose[j].rotation.premultiply(turn);
    }
    for(const j of arms){
      const shoulder=pose[j].at;
      forward.subVectors(pose[j+1].at,shoulder);
      lateral.set(1,0,j===Joint.RArm?-.16:.16).applyQuaternion(chest.rotation);
      reach(pose,j,rotate(shoulder),pose[j+2].at,forward,armLength,foreLength,lateral);
    }
  }
  let last=-Infinity,slot=-1,serial=-1,touch=-1,launch=-1,aloft=false;
  function reset(){
    last=-Infinity;slot=serial=-1;touch=launch=-1;aloft=false;
  }
  function apply(s:MatchState,actors:readonly Actor[]){
    const dt=s.live-last;
    if(!dt)return;
    if(dt<0||dt>.04)reset();
    last=s.live;
    const p=s.players[s.owner];
    if(!p||!s.blocked||s.phase!==P.Loose||s.freeze||s.paused||s.stop||s.ultimate||s.oop||
       p.down||p.stun||p.air||p.z||p.actionId!==A.Idle){reset();return;}
    const cue=inMotion(s,p.index),a=actors[p.index],f=a.frame;
    if(!f||cue?.next!==A.Block||!cue.until||!cue.takeoffZ||actors.some(x=>x.frame?.contact)){reset();return;}
    const {pose,origin}=f,u=a.b.unit;
    if(slot!==p.index||serial!==p.actionSerial){
      slot=p.index;serial=p.actionSerial;touch=-1;aloft=false;
    }
    let low=Infinity,high=-Infinity,room=Infinity;
    for(const j of legs){
      const foot=pose[j+2],hip=pose[j].at;
      const floor=(foot.at.y+origin.y-floorHeight(pose,j+2))*u;
      low=Math.min(low,floor);high=Math.max(high,floor);
      const dx=hip.x-foot.at.x,dz=hip.z-foot.at.z;
      const top=Math.sqrt(Math.max(0,(upper+lower-1.5)**2-dx*dx-dz*dz));
      room=Math.min(room,top-(hip.y-foot.at.y));
    }
    if(low>.01&&touch<0){aloft=true;return;}
    if(!aloft||high>.005||low<-.005){reset();return;}
    if(touch<0){
      if(cue.until<.075||cue.until>.145){reset();return;}
      touch=s.live;launch=touch+cue.until;
      return; // Keep the first tread contact exact.
    }
    if(Math.abs(launch-s.live-cue.until)>.002){reset();return;}
    // Carry the landing speed into one compression and rise. Leave enough
    // extension for the push. The heel follows the pelvis up late.
    const t=clamp((s.live-touch)/(launch-touch-dt));
    const sink=Math.min(4,.50*cue.takeoffZ/u);
    const push=Math.max(0,Math.min(room,1.15));
    const dy=-4*sink*t*(1-t)+push*t*t*t;
    for(let k=0;k<pose.length;k++)if(k!==Joint.RFoot&&k!==Joint.LFoot)pose[k].at.y+=dy;
    fold(pose,.12*smooth(t/.52)*(1-smooth((t-.44)/.56)));
    const peel=.245*clamp((t-.60)/.40)**1.45;
    for(const j of legs){
      const foot=pose[j+2];
      if(peel>.0001){
        // Roll around the front of the flat tread, then seat the curved
        // edge with the same ground profile used to build the shoe.
        pivot.set(0,-ankleY,7.3).applyQuaternion(foot.rotation).add(foot.at);
        foot.rotation.multiply(turn.setFromAxisAngle(axis,peel));
        foot.at.subVectors(pivot,forward.set(0,-ankleY,7.3).applyQuaternion(foot.rotation));
        foot.at.y=floorHeight(pose,j+2)-origin.y;
      }
      forward.set(0,0,1).applyQuaternion(foot.rotation).setY(0).normalize();
      lateral.set(1,0,0).applyQuaternion(foot.rotation);
      reach(pose,j,pose[j].at,foot.at,forward,upper,lower,lateral);
    }
  }
  return {apply,reset};
}
