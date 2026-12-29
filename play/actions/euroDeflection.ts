import {Quaternion,type Vector3} from 'three';
import {armJoint,armLength,foreLength,smooth,v} from '../../toon/mesh';
import type {Side} from '../../toon/roster';
import type {Pose} from '../../toon/rig';

// The loose-ball action can replace the airborne follow-through in one
// sample. Continue the outgoing rotations briefly, then let the live
// defensive reach take over. Keep the wrist relative to its forearm.
export function createEuroDeflection(move:(p:Pose,s:Side,to:Vector3,q:Quaternion)=>void){
  const arms=([-1,1] as const).map(side=>({
    side,links:Array.from({length:3},()=>({start:new Quaternion(),step:new Quaternion()}))
  }));
  const local=new Quaternion(),q=new Quaternion(),delta=new Quaternion(),end=v(),lower=v();
  let display:Pose|undefined;
  let shooting:Side=1;
  let armed=false,age=-1,step=0;
  return (source:Pose,follow:Side|0,loss:boolean,dt:number,reset:boolean)=>{
    if(reset){armed=false;age=-1;}
    if(!loss)age=-1;
    else if(armed)age=0;
    const advance=armed;
    armed=!!follow;
    if(follow)shooting=follow;
    if(!follow&&age<0)return source;
    const duration=.26;
    if(age>=0){
      age+=dt;
      if(age>=duration){age=-1;return source;}
    }
    let pose=source;
    if(!follow){
      display??=source.map(()=>({at:v(),rotation:new Quaternion()}));
      pose=display;
      for(let i=0;i<pose.length;i++){
        pose[i].at.copy(source[i].at);
        pose[i].rotation.copy(source[i].rotation);
      }
    }
    for(const {side,links} of arms){
      const j=armJoint(side);
      local.copy(pose[j+1].rotation).invert().multiply(pose[j+2].rotation);
      for(let k=0;k<3;k++){
        const {start,step:turn}=links[k];
        const target=k===2?local:pose[j+k].rotation;
        if(follow){
          if(advance)turn.copy(start).invert().multiply(target);
          else turn.identity();
          start.copy(target);
          continue;
        }
        if(k<2&&side!==shooting)continue;
        q.identity().slerp(turn,age*Math.exp(-age/.065)/step);
        q.premultiply(start).slerp(target,smooth(age/duration));
        if(k<2){
          if(k===0){
            // Let the upper arm drop away from the head before opening
            // into the raised loose-ball reach.
            const drop=.60*smooth(age/.04)*(1-smooth((age-.13)/.13));
            const axis=end.set(0,-1,0).applyQuaternion(q);
            lower.set(axis.x,axis.y-drop,axis.z).normalize();
            q.premultiply(delta.setFromUnitVectors(axis,lower));
          }
          pose[j+k].rotation.copy(q);
          end.set(0,k?-foreLength:-armLength,0).applyQuaternion(q).add(pose[j+k].at);
          if(!k)pose[j+1].at.copy(end);
        }else{
          q.premultiply(pose[j+1].rotation);
          delta.copy(pose[j+2].rotation).invert().premultiply(q);
          // Keep the off-arm on the live avoidance path. Only the wrist
          // follows its outgoing bend relative to that moving forearm.
          if(side!==shooting)end.copy(pose[j+2].at);
          move(pose,side,end,delta);
        }
      }
    }
    if(follow)step=dt>0?dt:1;
    return pose;
  };
}
