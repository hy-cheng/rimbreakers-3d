import {Quaternion,type Vector3} from 'three'
import type {Pose} from '../../toon/rig'
import {fingerPath,smooth,v} from '../../toon/mesh'
import type {Side} from '../../toon/roster'

// Work in the posed hand's binding units. The middle pad leads a closed
// catch. An open catch already clear of the leather needs no adjustment.
export function catchDepth(pose:Pose,side:Side,center:Vector3,radius:number){
  const start=side<0?19:38
  const axis=pose[side<0?10:17].at.clone().sub(center).normalize()
  function clearance(point:Vector3,pad:number){
    const ray=point.clone().sub(center),along=ray.dot(axis)
    const disc=(radius+pad)**2-ray.lengthSq()+along*along
    return disc>0&&along>0?Math.sqrt(disc)-along:0
  }
  const mid=pose[start+10],tip=pose[start+11]
  return Math.max(clearance(tip.at,.15),clearance(mid.at,.26))
}

// Roll only the free guide. The forearm and its fitted socket stay put.
export function guideRoll(pose:Pose,arm:number,amount:number){
  const palm=pose[arm+2],fore=palm.at.clone().sub(pose[arm+1].at).normalize()
  const fingers=v(0,-1,0).applyQuaternion(palm.rotation)
  const angle=fore.angleTo(fingers)
  if(angle<=.9||!amount)return
  const turn=Math.min(.70,angle-.9)*smooth((angle-.9)/.6)*amount
  const delta=new Quaternion().slerp(new Quaternion().setFromUnitVectors(fingers,fore),turn/angle)
  palm.rotation.premultiply(delta)
  const start=arm===8?19:38
  for(let i=start;i<start+19;i++){
    const j=pose[i]
    j.at.sub(palm.at).applyQuaternion(delta).add(palm.at)
    j.rotation.premultiply(delta)
  }
}

// Cup each metacarpal without changing phalanx lengths. Limit the
// arc by both the distal joint and the fingertip on the opposing sphere.
export function closePads(pose:Pose,side:Side,center:Vector3,radius:number,amount:number){
  const start=side<0?19:38
  for(const finger of [0,1,2,3,4]){
    const path=fingerPath(side,finger)
    const first=start+4*finger,last=first+path.length-2
    const root=pose[first].at.clone()
    const hinge=pose[last],end=path[path.length-1].clone().sub(path[path.length-2]).applyQuaternion(hinge.rotation).add(hinge.at)
    const toward=center.clone().sub(root)
    const axis=end.clone().sub(root).cross(toward).normalize()
    if(axis.lengthSq()<.99)continue
    function arc(point:Vector3){
      const segment=point.clone().sub(root)
      const height=segment.dot(axis)
      segment.addScaledVector(axis,-height)
      const denom=2*toward.length()*segment.length()
      if(denom<1e-6)return 0
      const cos=(toward.lengthSq()+segment.lengthSq()+height*height-radius**2)/denom
      return segment.angleTo(toward)-Math.acos(Math.min(1,Math.max(-1,cos)))
    }
    // A distal pad rolls from the near edge to the tip, then back to
    // its flexor face. Sample the fitted pad in its last link frame.
    let angle=.46
    if(finger===4){
      // The opposing thumb can meet the leather on either edge.
      for(const [x,y,z] of [[.04,-.56,.67],[-.06,-.45,.64],[.08,-.76,.55]]){
        const tip=v(x*side,y,z).applyQuaternion(hinge.rotation).add(hinge.at)
        angle=Math.min(angle,arc(tip))
      }
    }
    if(finger!==4){
      const length=path[path.length-1].clone().sub(path[path.length-2]).length()
      for(const [u,z] of [[.07,-.15],[.85,.01],[.96,.10],[.89,.30],[.60,.46],[.24,.48]]){
        const pad=v(0,-u*length,z).applyQuaternion(hinge.rotation).add(hinge.at)
        angle=Math.min(angle,arc(pad))
      }
    }
    angle=Math.max(-.6,angle)
    const delta=new Quaternion().setFromAxisAngle(axis,angle*amount)
    for(let i=first;i<=last;i++){
      pose[i].at.sub(root).applyQuaternion(delta).add(root)
      pose[i].rotation.premultiply(delta)
    }
  }
}
