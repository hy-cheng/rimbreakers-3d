import { Bone, type Mesh, Quaternion, Vector3 } from 'three';
import { clamp, Joint } from '../../toon/mesh';
import type { Pose } from '../../toon/rig';
import { dressHair, type Motion, type Impulse } from '../../toon/heads/strands';

// The long back braid hangs from the nape. When the head turns across the
// body, steer the lower weave behind the jacket using the actual pelvis
// plane. Work in the head's frame so the attachment and length stay fixed.
export function clearJacket(joints:Bone[],pose:Pose){
  const head=pose[Joint.Head],hip=pose[Joint.Hip];
  // Sample relative to the fourth joint at the back of the jacket.
  // The two free lengths below it must not steer the collar.
  const tail=new Vector3(-3.4,-15.73,-1.02);
  for(let i=3;i>=0;i--){
    tail.applyQuaternion(joints[i].quaternion).add(joints[i].position);
  }
  const inverse=head.rotation.clone().invert();
  const localHip=hip.at.clone().sub(head.at).applyQuaternion(inverse);
  const relative=inverse.multiply(hip.rotation);
  const depth=tail.sub(localHip).dot(new Vector3(0,0,1).applyQuaternion(relative));
  const angle=clamp((depth+10.5)/37,0,.43);
  if(angle)joints[0].rotateOnWorldAxis(new Vector3(1,0,0).applyQuaternion(relative),angle);
}

const reflect=([x,y,z,spin]:Impulse):Impulse=>[-x,y,z,-spin];

// The existing plait solver works in left-shoulder space. A right braid
// has its own signed rest geometry. Reflect the skeleton and its bind
// inverses together, then feed it the right arm in solver coordinates.
// Neither the actor's actual pose nor the normals change handedness.
export function plait(mesh:Mesh,pivot:Bone,side:number) {
  if(side>=0)return dressHair(mesh,pivot,false,'plait',side);
  // Reflect the mounting point as well as the rotation axes. Keeping the
  // solver on its positive side avoids reflecting its local target twice.
  const inner=new Bone();
  pivot.scale.x=-1;
  pivot.add(inner);
  const chain=dressHair(mesh,inner,false,'plait',side);
  pivot.updateMatrixWorld(true);
  chain.skin.skeleton.calculateInverses();
  const reflected:Pose=[];
  const pairs=[
    [Joint.Head,Joint.Head], [Joint.Chest,Joint.Chest],
    [Joint.LArm,Joint.RArm], [Joint.LFore,Joint.RFore],
  ];
  for(const [to] of pairs)reflected[to]={at:new Vector3(),rotation:new Quaternion()};
  function pose({pose:source,air,headYaw,yaw,...motion}:Motion) {
    if(source)for(const [to,from] of pairs){
      const {at,rotation:q}=source[from];
      reflected[to].at.set(-at.x,at.y,at.z);
      reflected[to].rotation.set(q.x,-q.y,-q.z,q.w);
    }
    // hairMotion resets the outer pivot. Start the mirrored solver from
    // the same rest orientation even after a rewind or camera switch.
    inner.quaternion.identity();
    chain.pose({...motion,headYaw:-headYaw,yaw:-yaw,pose:source?reflected:undefined,
      air:air&&{near:reflect(air.near),far:reflect(air.far),plait:air.plait}});
  }
  return {...chain,pose};
}
