import {Quaternion,type Vector3} from 'three';
import {EWebAction as A,type PlayerState} from '../../../sim/types';
import {ankleY,hipY,smooth,v} from '../../toon/mesh';
import type {Pose} from '../../toon/rig';
import {soleHeight} from '../../toon/shoes';

// Follow an actual small skip into the second support of a held fade.
// Observe the ascent and descent on the same uninterrupted possession.
export function createHeldPush(unit:number){
  const waiting=-1,finished=-2;
  let serial=-1,peak=0,down=false,receive=waiting,post=0;
  const touchdown=v();
  const leg=hipY-ankleY;
  const pitch=(q:Quaternion)=>Math.atan2(-v(0,0,1).applyQuaternion(q).y,v(0,1,0).applyQuaternion(q).y);
  return (p:PlayerState,pose:Pose,origin:Vector3,dt:number,enabled:boolean)=>{
    if(!enabled||dt<=0||dt>.05||p.lay||('scoreStyle' in p&&p.scoreStyle)||
      p.actionId!==A.Fadeaway||p.shotCue!==1||!(p.actionSpan>0)){
      serial=-1;return;
    }
    if(serial!==p.actionSerial){
      serial=p.actionSerial;peak=0;down=false;receive=waiting;post=0;
      if(p.z>0||p.actionAge>dt)receive=finished;
    }
    if(receive===finished)return;
    // In the observed held-fade profile the second flight starts one third
    // through the action. Its actual z always takes precedence over the estimate.
    const rise=p.actionSpan/3;
    if(receive<0){
      if(p.z>0){
        if(p.z>leg*unit*.1){receive=finished;return;}
        down ||= p.z<peak;
        peak=Math.max(peak,p.z);return;
      }
      if(!down)return;
      if(rise-p.actionAge<6*dt||[7,14].every(j=>
        (pose[j].at.y+origin.y-soleHeight(pitch(pose[j].rotation)))*unit>.001)){
        receive=finished;return;
      }
      touchdown.copy(pose[0].at).add(origin);
      receive=p.actionAge;
    }
    const phase=(p.actionAge-receive)/(rise-receive);
    if(phase>=1.4){receive=finished;return;}
    if(!(phase>0))return;
    // Leave the first quarter of receipt to the grip exchange. Sink through
    // the middle of stance, then extend on a leg-length gravity timescale.
    const extension=.205*Math.sqrt(leg*unit/9.81)/(rise-receive);
    const load=smooth((phase-.25)/.36)*(1-smooth((phase-.61)/extension));
    const depth=Math.min(leg*.065,2*peak/unit);
    const dip=touchdown.y-pose[0].at.y-origin.y;
    const drop=p.z?0:Math.max(0,depth*load-dip*smooth(load*4));
    // Root travel identifies the receiving side even if native velocity is zero.
    if(!post&&phase>=.5&&phase<.75&&!p.z){
      const travel=pose[0].at.clone().add(origin).sub(touchdown).setY(0);
      const across=pose[7].at.clone().sub(pose[14].at).setY(0);
      const lead=travel.dot(across);
      if(Math.abs(lead)>1e-6)post=lead>0?5:12;
      const shoe=pose[post+2];
      if(post&&(shoe.at.y+origin.y-soleHeight(pitch(shoe.rotation)))*unit>.001)post=0;
    }
    const turn=post ? .18*smooth((phase-.5)/.4)*(1-smooth((phase-.9)/.5)):0;
    if(!turn&&!drop)return;
    const move=v(0,-drop,0);
    if(post&&drop){
      const toward=pose[post+2].at.clone().sub(pose[0].at).setY(0);
      move.addScaledVector(toward,.05*load*smooth((phase-.62)/.27));
    }
    // Roll about the fitted outsole, carrying the original clearance into flight.
    const shoe=post?pose[post+2]:undefined,goal=shoe?shoe.at.clone():v();
    if(turn&&shoe){
      const angle=pitch(shoe.rotation);
      goal.addScaledVector(v(0,0,1).applyQuaternion(shoe.rotation).setY(0).normalize(),
        turn*soleHeight(angle+turn*.5));
      goal.y+=soleHeight(angle+turn)-soleHeight(angle);
    }
    // Transport each bend plane to the new axis and preserve both segment
    // lengths. Commit only when every hinge is possible with the original grip.
    const limbs=(drop?[5,12,8,15]:[post]).map(j=>{
      const root=pose[j].at,joint=pose[j+1].at,end=pose[j+2].at;
      const a=joint.clone().sub(root),b=end.clone().sub(joint);
      const line=end.clone().sub(root);
      const original=line.clone().normalize(),pole=a.clone().projectOnPlane(original);
      line.copy(j===post?goal:end).sub(root).sub(move);
      pole.applyQuaternion(new Quaternion().setFromUnitVectors(original,line.clone().normalize()));
      const d=line.length();
      if(d<1e-6)return;
      const along=(a.lengthSq()-b.lengthSq()+d*d)/(2*d);
      const bend=a.lengthSq()-along*along;
      if(bend<=0||pole.projectOnPlane(line.clone().normalize()).lengthSq()<1e-7)return;
      const target=root.clone().add(move).addScaledVector(line,along/d)
        .addScaledVector(pole.normalize(),Math.sqrt(bend));
      return {j,target,a,b};
    });
    if(limbs.some(x=>!x))return;
    if(turn&&shoe){
      shoe.at.copy(goal);
      shoe.rotation.multiply(new Quaternion().setFromAxisAngle(v(1,0,0),turn));
    }
    for(const i of [0,1,2,3,4,5,8,12,15])pose[i].at.add(move);
    for(const limb of limbs){
      const {j,target,a,b}=limb!;
      pose[j+1].at.copy(target);
      pose[j].rotation.premultiply(new Quaternion().setFromUnitVectors(a.normalize(),target.clone().sub(pose[j].at).normalize()));
      pose[j+1].rotation.premultiply(new Quaternion().setFromUnitVectors(b.normalize(),pose[j+2].at.clone().sub(target).normalize()));
    }
  };
}
