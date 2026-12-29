import {Quaternion} from 'three';
import {ankleY,hipY,Joint,kneeY,smooth,v} from '../../toon/mesh';
import {place,reach,type Pose} from '../../toon/rig';
import {EWebAction as A,type PlayerState} from '../../../sim/types';

// Carry the last loaded leg vectors through the native rise before
// folding into the fade. Never redirect a planted shoe or move the grip.
export function createHeldFade(){
  const legs=[Joint.RThigh,Joint.LThigh];
  const offsets=[v(),v()],axis=v(),pole=v(),goal=v();
  let prior=-1,serial=-1,air=0;
  let trip:number|undefined,actor=-1,bias=0;
  const thigh=v(),shin=v(),rotation=new Quaternion();
  return (p:PlayerState,pose:Pose,dt:number,enabled:boolean,flightTrip?:number)=>{
    const prev=prior;
    const valid=dt>0&&dt<=.05&&Number.isFinite(p.z)&&p.z>=0;
    const continuing=flightTrip!==undefined&&flightTrip===trip&&actor===p.index&&
      p.actionSerial===serial&&serial>=0&&air>0&&p.z>0;
    prior=(enabled||continuing)&&valid?p.actionId:-1;
    if(prior!==A.Fadeaway){
      serial=-1;trip=undefined;air=0;return;
    }
    if(prev===A.Dribble&&p.shotCue===1&&!p.lay&&p.z===0){
      serial=p.actionSerial;actor=p.index;trip=flightTrip;
    }
    if(actor!==p.index||trip!==flightTrip)trip=undefined;
    if(serial<0||serial!==p.actionSerial){serial=-1;air=0;return;}
    if(p.z===0){
      air=0;
      // Grounded ankle height difference relative to leg length. A shared
      // stance splits the work rather than inventing a dominant foot.
      bias=Math.max(-1,Math.min(1,(pose[7].at.y-pose[14].at.y)/(.055*(hipY-ankleY))));
      for(let i=0;i<2;i++)offsets[i].subVectors(pose[legs[i]+2].at,pose[legs[i]].at);
      return;
    }
    // Leave a shallow preparatory skip on its own keys.
    if(!air&&p.z/dt<2)air=-1;
    if(air<0)return;
    air+=dt;
    const w=smooth(air/.16);
    if(w<1)for(let i=0;i<2;i++){
      const j=legs[i],root=pose[j].at,shoe=pose[j+2];
      goal.copy(root).add(offsets[i]);
      goal.lerp(shoe.at,w);
      pole.subVectors(pose[j+1].at,root);
      axis.set(1,0,0).applyQuaternion(shoe.rotation);
      const tip=reach(pose,j,root,goal,pole,hipY-kneeY,kneeY-ankleY,axis);
      place(pose,j+2,tip,shoe.rotation);
    }
    if(trip===undefined)return;
    // Fold with measured elevation, then unfold on descent. Keep the
    // shoe attitude independent and leave the last reach to the stance.
    const u=Math.min(1,Math.max(0,(p.z-.25)/1.03));
    const weight=u*u*u*(10+u*(6*u-15))*smooth((air-.07)/.12);
    if(!weight)return;
    for(let i=0;i<2;i++){
      const j=legs[i],hip=pose[j],knee=pose[j+1],foot=pose[j+2];
      thigh.subVectors(knee.at,hip.at);
      shin.subVectors(foot.at,knee.at);
      axis.crossVectors(thigh,shin);
      if(axis.lengthSq()<1e-6)continue;
      axis.normalize();
      const free=.5*(1+(i===0?bias:-bias));
      rotation.setFromAxisAngle(axis,-weight*(.025+.16*free));
      knee.at.copy(thigh.applyQuaternion(rotation)).add(hip.at);
      hip.rotation.premultiply(rotation);
      rotation.setFromAxisAngle(axis,weight*(.015+.02*free));
      foot.at.copy(shin.applyQuaternion(rotation)).add(knee.at);
      knee.rotation.premultiply(rotation);
    }
  };
}
