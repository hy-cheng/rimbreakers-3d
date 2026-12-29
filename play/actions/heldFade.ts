import {ankleY,hipY,Joint,kneeY,smooth,v} from '../../toon/mesh';
import {place,reach,type Pose} from '../../toon/rig';
import {EWebAction as A,type PlayerState} from '../../../sim/types';

// Carry the last loaded leg vectors through the native rise before
// folding into the fade. Never redirect a planted shoe or move the grip.
export function createHeldFade(){
  const legs=[Joint.RThigh,Joint.LThigh];
  const offsets=[v(),v()],axis=v(),pole=v(),goal=v();
  let prior=-1,serial=-1,air=0;
  return (p:PlayerState,pose:Pose,dt:number,enabled:boolean)=>{
    const prev=prior;
    prior=enabled&&dt>0&&dt<=.05?p.actionId:-1;
    if(prior!==A.Fadeaway){
      serial=-1;return;
    }
    if(prev===A.Dribble&&p.shotCue===1&&!p.lay&&p.z===0)serial=p.actionSerial;
    if(serial<0||serial!==p.actionSerial){serial=-1;air=0;return;}
    if(p.z===0){
      air=0;
      for(let i=0;i<2;i++)offsets[i].subVectors(pose[legs[i]+2].at,pose[legs[i]].at);
      return;
    }
    // Leave a shallow preparatory skip on its own keys.
    if(!air&&p.z/dt<2)air=-1;
    if(air<0)return;
    air+=dt;
    const w=smooth(air/.16);
    if(w>=1)return;
    for(let i=0;i<2;i++){
      const j=legs[i],root=pose[j].at,shoe=pose[j+2];
      goal.copy(root).add(offsets[i]);
      goal.lerp(shoe.at,w);
      pole.subVectors(pose[j+1].at,root);
      axis.set(1,0,0).applyQuaternion(shoe.rotation);
      const tip=reach(pose,j,root,goal,pole,hipY-kneeY,kneeY-ankleY,axis);
      place(pose,j+2,tip,shoe.rotation);
    }
  };
}
