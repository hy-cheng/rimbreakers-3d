import {type BufferGeometry, Quaternion, type SkinnedMesh} from 'three';
import {armJoint,clamp,Joint,shoulderY,smooth,v} from './mesh';
import type {Body,Side} from './roster';
import type {Pose} from './rig';

// Pull the same ring toward the clavicle on both sides of the court.
export const shoulderSweep=(y:number)=>smooth((y-71.12)/9.17);
function socket(b:Body,side:Side) {
  const start=v(),lift=v(),tip=v(),delta=v(),bend=v(),pole=v(),axis=v();
  const centre=v(),root=v(),reachToRoot=v(),armToRoot=v();
  let depthScale=0,extension=0;
  const relative=new Quaternion(),undo=new Quaternion();
  function poseAt(pose:Pose){
    const chest=pose[Joint.Chest],arm=pose[armJoint(side)];
    const inv=undo.copy(chest.rotation).invert();
    start.copy(arm.at).sub(chest.at).applyQuaternion(inv);
    relative.copy(inv).multiply(arm.rotation);
    undo.copy(relative).invert();
    axis.set(0,-1,0).applyQuaternion(relative);
    const raised=smooth((axis.y+.21)/.93);
    const shrug=smooth((start.y-5.46)/2.82);
    const reach=Math.max(raised,shrug);
    const bias=smooth((start.z-.15)/2.83);
    // A protracted shoulder moves up and forward. The attachment to the
    // chest stays below the joint, including on a cross-body follow-through.
    delta.set(-side*(1.68+.28*reach),.22-reach*.76,.48-.44*bias);
    delta.y-=.81*reach*clamp(start.y-5.3,0,4.24);
    delta.z-=.77*reach*clamp(start.z,-1.67,3.41);
    lift.copy(delta).applyQuaternion(undo);
    // Both panels sample the same bent centreline in the chest frame.
    pole.set(side*b.shoulder*.48,5.29+.32*reach,.07);
    tip.copy(start).addScaledVector(delta,.61);
    bend.copy(tip).sub(pole);
    // Form a continuous deltoid from the acromion to the mobile arm.
    // In chest space the shirt end stays put while the socket slides.
    centre.copy(start).addScaledVector(delta,shoulderSweep(shoulderY));
    root.set(side*b.shoulder*.753,5.117,.105);
    reachToRoot.subVectors(root,centre);
    const distance=reachToRoot.length();
    depthScale=1/Math.max(1e-5,distance*3*b.muscle);
    // As the humerus rises the deltoid already wraps over the shoulder.
    // Release the extra reach before the cap can spill across the bib.
    extension=smooth(distance/2.02)*(1-smooth((axis.y+.22)/.75));
    armToRoot.copy(reachToRoot).applyQuaternion(undo);
  }
  const p=v(),n=v(),from=v(),across=v(),along=v(),field=v();
  function shade(g:BufferGeometry,arm:boolean){
    const pos=g.getAttribute('position'),norm=g.getAttribute('normal'),mask=g.getAttribute('tailoring');
    const affected:{j:number;local:typeof p;w:number;source:typeof p;sweep:number}[]=[];
    for(let j=0;j<pos.count;j++){
      const x=pos.getX(j),y=pos.getY(j),z=pos.getZ(j);
      if(x*side<=0||mask.getX(j)<.5)continue;
      const w=arm?smooth((y-71.12)/4.95):smooth((y-71.2)/3.76)*smooth((82.8-y)/2.6)*
        smooth((x*side-b.shoulder*.5)/2.27);
      if(!arm&&w<.0001)continue;
      const source=v(norm.getX(j),norm.getY(j),norm.getZ(j));
      // Ease the drawn line into the opening before the two surfaces
      // meet. The outer edge of the biceps retains a tapered ink stroke.
      const edge=arm?.74+.26*smooth((y-71.12)/4.2):w;
      mask.setW(j,mask.getW(j)*(1-.978*edge));
      mask.setY(j,mask.getY(j)*(1-.91*w));
      const local=arm?v(x-b.shoulder*side,y-shoulderY,z):v(x,y-72,z);
      affected.push({j,local,w,source,sweep:arm?shoulderSweep(y):0});
    }
    return ()=>{
      const length=Math.max(1e-4,bend.lengthSq());
      for(const {j,local,w,source,sweep} of affected){
        p.copy(local);
        if(arm){
          p.applyQuaternion(relative).add(start).addScaledVector(delta,sweep);
          // Roll only the clavicle-facing side toward the jersey. Use the
          // rest sample each tick so reversing a reach or scrubbing is exact.
          const facing=from.subVectors(p,centre).dot(reachToRoot)*depthScale;
          const towards=w*smooth((facing+.565)/1.18)*extension;
          pos.setXYZ(j,local.x+side*b.shoulder+armToRoot.x*towards,
            local.y+shoulderY+armToRoot.y*towards,local.z+armToRoot.z*towards);
          p.addScaledVector(reachToRoot,towards);
        }
        from.copy(p).sub(pole);
        across.copy(from).addScaledVector(bend,-clamp(from.dot(bend)/length));
        along.copy(p).sub(tip);
        along.addScaledVector(axis,-clamp(along.dot(axis),0,8.1));
        const mix=smooth(.5+(across.lengthSq()-along.lengthSq())*.055);
        field.copy(across).lerp(along,mix);
        if(arm)field.applyQuaternion(undo);
        if(field.lengthSq()<.0001)field.copy(source);
        n.copy(source).lerp(field.normalize(),w).normalize();
        norm.setXYZ(j,n.x,n.y,n.z);
      }
      if(arm)pos.needsUpdate=true;
      norm.needsUpdate=true;
    };
  }
  return {poseAt,shade,lift};
}

export function shoulderFit(b:Body,clothes:Map<string,SkinnedMesh>) {
  const right=socket(b,-1),left=socket(b,1);
  const touch:(()=>void)[]=[];
  const shaping=([-1,1] as const).filter(s=>!b.shortSleeve&&!(b.jacket&&s>0));
  const joint=(side:number)=>side<0?right:left;
  for(const [name,mesh] of clothes){
    const panel=name.split(' / ')[1];
    if(name.endsWith('shoulder join')&&!b.shortSleeve){
      const p=mesh.geometry.getAttribute('position'),mask=mesh.geometry.getAttribute('tailoring');
      for(let i=0;i<p.count;i++)mask.setW(i,mask.getW(i)*(1-.74*smooth((p.getY(i)-69.38)/1.74)));
    }
    if(panel!=='arm'&&panel!=='torso')continue;
    for(const side of shaping){
      if(panel==='arm'&&name.startsWith('Right')!==(side<0))continue;
      touch.push(joint(side).shade(mesh.geometry,panel==='arm'));
    }
  }
  return {
    apply(pose:Pose){
      right.poseAt(pose);left.poseAt(pose);
      for(const apply of touch)apply();
    },
    offset:(side:number)=>joint(side).lift,
  };
}
