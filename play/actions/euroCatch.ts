import type {Vector3} from 'three';
import {smooth} from '../../toon/mesh';

// Only after bilateral pad contact. Let both elbows absorb the rising
// return over the last part of the reach before the belt sweep.
export function euroCatchTravel(target:Vector3,previous:Vector3,radius:number,step:number){
  const rise=target.y-previous.y;
  const band=2.5*radius;
  if(rise<=radius*.02)return step;
  const distance=target.distanceTo(previous);
  const braking=step-Math.max(0,distance-band);
  if(braking<=0)return step;
  // Constant deceleration from the incoming speed to rest across the band.
  // Integrate the remaining distance, including a partial first interval.
  const left=Math.max(0,Math.sqrt(Math.min(band,distance))-braking/(2*Math.sqrt(band)));
  const direct=Math.min(distance,step);
  return direct+(distance-left*left-direct)*smooth((rise/radius-.02)/.18);
}
