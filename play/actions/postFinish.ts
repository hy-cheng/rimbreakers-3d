import { Matrix4, Quaternion, type Vector3 } from 'three';
import { armLength, clamp, foreLength, smooth, v } from '../../toon/mesh';
import type { Side } from '../../toon/roster';

// Near extension a small radial step can spend most of the elbow bend.
// Limit opening in angle space, allowing less than half a rig unit of
// lag so a short release still gets the full reach on time.
export function openingReach(previous:number,requested:number,dt:number){
  if(requested<=previous)return requested;
  const squares=armLength**2+foreLength**2,product=2*armLength*foreLength;
  const bend=Math.acos(clamp((previous**2-squares)/product,-1,1));
  const next=Math.max(0,bend-14.5*dt);
  return clamp(Math.sqrt(squares+product*Math.cos(next)),requested-.45,requested);
}

// The seat solve owns the wrist point. Only orient the shooting hand,
// after reach supplies the real elbow and before fitting the digits.
export function createPostFinish(){
  let curl=.22;
  const palm=new Quaternion(),goal=new Quaternion(),basis=new Matrix4();
  const x=v(),y=v(),z=v(),normal=v(),fingers=v();
  return (side:Side,seat:Quaternion,elbow:Vector3,wrist:Vector3,ball:Vector3,
          across:Vector3,gather:number,free:number|undefined,dt:number)=>{
    if(free===undefined){
      curl=.22;
      // Turn around the contact radius: preserve both the web distance
      // and the angle of the palm to the ball while cocking the hand.
      // Continue the turn under the high set, then ease back onto
      // the original release line before the last held reach.
      const angle=side*(3.45*smooth((gather-.08)/.63)-.5*smooth((gather-.72)/.26));
      z.subVectors(ball,wrist).normalize();
      if(z.lengthSq()>1e-6)palm.setFromAxisAngle(z,angle).multiply(seat);
      else palm.copy(seat);
    }else{
      // Let the distal links close behind the departing ball. The first
      // free grip otherwise spends the entire curl change in one sample.
      curl=Math.min(.47,curl+5.5*dt);
      // Carry the rim-facing plane with the extending forearm. Flex
      // toward the basket, then let the hand lengthen as the arm drops.
      y.subVectors(elbow,wrist).normalize();
      z.crossVectors(y,across);
      // A replaced release span can run out before the arm descends.
      // Hand back only when the underlying fingers agree with the reach.
      const alignment=fingers.set(0,1,0).applyQuaternion(seat).dot(y);
      const recover=smooth((free-.54)/.25)*smooth((alignment-.05)/.65);
      if(z.lengthSq()>1e-6&&recover<1){
        z.normalize();
        x.crossVectors(y,z);
        const flex=(.18+1.04*smooth(free/.19))*(1-smooth((free-.22)/.38));
        y.applyAxisAngle(x,-flex);
        z.crossVectors(x,y);
        goal.setFromRotationMatrix(basis.makeBasis(x,y,z));
        goal.slerp(seat,recover);
      }else goal.copy(seat);
      palm.rotateTowards(goal,dt*(9+6*smooth(free/.08)));
    }
    normal.set(0,0,1).applyQuaternion(palm);
    fingers.set(0,-1,0).applyQuaternion(palm);
    return {normal,fingers,curl};
  };
}
