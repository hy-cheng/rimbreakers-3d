import {Quaternion,type Vector3} from 'three'
import {armLength,foreLength,smooth} from '../../toon/mesh'
import type {Side} from '../../toon/roster'

// At hip height the fingers follow the reaching arm around the outside of
// the ball. As the elbow comes under it, turn the palm toward the rim.
// Rotate the socket as a unit and yield to the authored release at extension.
export function betweenSeat(ball:Vector3,shoulder:Vector3,side:Side,forward:Vector3,
  across:Vector3,digit:Vector3,palm:Vector3){
  const high=(ball.y-shoulder.y)/(armLength+foreLength)
  const effort=1-smooth((high-.61)/.41)
  if(!effort)return
  const load=smooth((high+.70)/1.22)
  const turn=1.27*load
  const inward=across.clone().multiplyScalar(-side)
  const along=forward.clone().addScaledVector(inward,-.16).normalize().setY(-.58+.92*load)
  const pad=inward.multiplyScalar(Math.cos(turn)).setY(Math.sin(turn))
  pad.addScaledVector(forward,.18+.28*load).normalize()
  along.addScaledVector(pad,-along.dot(pad)).normalize()
  const roll=along.clone().cross(pad).normalize()
  along.applyAxisAngle(roll,.63*smooth((high+.12)/.55))
  const from=digit.clone().normalize()
  const align=new Quaternion().setFromUnitVectors(from,along)
  const axis=from.cross(palm).normalize().applyQuaternion(align)
  const twist=Math.atan2(along.dot(axis.clone().cross(roll)),axis.dot(roll))
  return new Quaternion().slerp(align.premultiply(new Quaternion().setFromAxisAngle(along,twist)),effort)
}
