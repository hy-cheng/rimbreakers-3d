import type {Vector3} from 'three';
import {fingerPads} from '../../../src/render/toon/grip';
import {armJoint,clamp,digitIndex,fingerPath,tau,v} from '../../../src/render/toon/mesh';
import {sides} from '../../../src/render/toon/roster';
import type {Frame} from './performance';
import {gameBallRadius} from './size';

type Player={b:{unit:number};frame?:Frame};
const hands=sides.map(side=>({
  wrist:armJoint(side)+2,
  fingers:fingerPads.map((pads,i)=>{
    const path=fingerPath(side,i),last=path.length-1;
    return {slot:digitIndex(side,i),pads,tip:path[last].sub(path[last-1])};
  })
}));

// Possession lasts through a dribble. Only stop the seams when a palm
// or two distinct fingers actually support the displayed ball.
export function createBallSpin(){
  const centre=v(),line=v(),delta=v(),end=v();
  let previous=NaN,angle=0;

  function touches(a:Vector3,b:Vector3,r:number){
    line.subVectors(b,a);
    delta.subVectors(centre,a);
    const along=clamp(delta.dot(line)/Math.max(1e-9,line.lengthSq()));
    return delta.addScaledVector(line,-along).lengthSq()<=r*r;
  }
  function held(actors:readonly Player[],ball:Vector3){
    for(const {frame,b} of actors){
      if(!frame?.contact||frame.guided)continue;
      const {pose,origin}=frame;
      centre.copy(ball).multiplyScalar(1/b.unit).sub(origin);
      const reach=(gameBallRadius+.018)/b.unit;
      for(const {wrist,fingers} of hands){
        const palm=pose[wrist].at;
        // A receiver can brush an incoming pass with fully extended tips.
        // Wait until the wrist is within a hand's length of the leather.
        if(palm.distanceToSquared(centre)>((gameBallRadius+.15)/b.unit)**2)continue;
        if(touches(palm,pose[wrist+1].at,reach+1.06))return true;
        let padsInReach=0;
        for(const {slot,pads,tip} of fingers){
          for(let i=0;i<pads.length;i++){
            const joint=pose[slot+i];
            const to=i+1===pads.length?
              end.copy(tip).applyQuaternion(joint.rotation).add(joint.at):pose[slot+i+1].at;
            if(!touches(joint.at,to,reach+Math.min(.53,pads[i])))continue;
            if(++padsInReach===2)return true;
            break;
          }
        }
      }
    }
    return false;
  }
  function sample(time:number,actors:readonly Player[],ball:Vector3){
    if(time<previous)angle=0;
    if(time>previous&&!held(actors,ball))angle=(angle+8.76*(time-previous))%tau;
    previous=time;
    return angle;
  }
  function reset(){previous=NaN;angle=0;}
  return {sample,reset};
}
