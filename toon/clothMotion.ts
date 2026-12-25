import { Bone, Matrix4, Skeleton, SkinnedMesh, Vector3, type BufferGeometry, type Group } from 'three';
import type { Pose } from './rig';
import type { Air, Impulse } from './heads/strands';
import type { Body } from './roster';
import { shoulderFit,shoulderSweep } from './shoulder';
import { shoulderY, bell, clamp, Joint, legJoint, smooth, v } from './mesh';

type Motion='deltoid'|'flare'|'strap'|'tie'|'zip'|'puff'|'blouse';
type Hinge={kind:Motion;side:number;pivot:Vector3;strength:number};
type Pin=Omit<Hinge,'strength'> & {bone:Bone;rest:Vector3};

// A dynamic edge is a second influence on the existing joint. No second
// body, free cloth solver, duplicated garment, or change to any pose slot.
// Cut side by side with the garment, with zero influence at a fixed seam.
function hinge(b:Body,panel:string,x:number,y:number,z:number):Hinge|undefined {
  const side=x<0?-1:1,val=!!b.jacket;
  if((panel==='arm'||panel==='flex')&&y>71.12)return {kind:'deltoid',side,
    pivot:v(b.shoulder*side,shoulderY,0),strength:shoulderSweep(y)};
  if(panel==='strap'&&y<58.56)return {kind:'strap',side:-1,
    pivot:v(-3.95,58.36,5.16),strength:smooth((54.56-y)/5.63)};
  if(panel==='drawstring'&&y<57.6)return {kind:'tie',side,
    pivot:v(.13*side,57.81,5.38),strength:smooth((57.6-y)/2.48)};
  if(panel==='zip'&&y<65.33)return {kind:'zip',side,
    pivot:v(5.04*side,65.33,2.06),strength:smooth((65.33-y)/.36)};
  if(panel==='jacket'&&y>61.42&&y<71.62)return {kind:'puff',side,
    pivot:v(b.shoulder*side,69.17,.11),strength:bell(y-64.79,2.77)*smooth((y-61.42)/1.24)*smooth((71.62-y)/1.8)};
  if(panel==='vest'){
    const hem=val?65.14:61.91;
    const strength=val?smooth((68.91-y)/3.16):
      smooth((y-62.75)/1.46)*smooth((67.11-y)/3.2);
    if(strength>.001)return {kind:'blouse',side,pivot:v(0,hem+5,0),strength};
  }
  const end=val?47.56:50.04;
  if((panel==='shorts'||panel==='inset')&&y<end+5.1){
    const reach=smooth((end+5.11-y)/4.26);
    const outside=smooth((Math.abs(x)-.81)/4.93);
    return {kind:'flare',side,pivot:v(b.hip*side,end+5.6,-.25),
      strength:reach*(.14+.86*outside)*(.68+.32*clamp(Math.abs(z)/5.86))};
  }
}

const still:Impulse=[0,0,0,0];
const motionLabel={deltoid:'Shoulder sweep',tie:'Lace tip',puff:'Sleeve',zip:'Zip pull',strap:'Belt tail',blouse:'Shirt fold',flare:'Shorts hem'};

export function tailorMotion(b:Body,root:Group,base:Skeleton,clothes:Map<string,SkinnedMesh>) {
  const bones=base.bones.slice();
  const pins:Pin[]=[];
  const active=new Map<string,number>();
  function pin(parent:number,control:Hinge) {
    const {kind,side,pivot}=control;
    const label=kind+'-'+side+'-'+parent;
    let k=active.get(label);
    if(k!==undefined)return k;
    const bone=new Bone(),source=bones[parent],rest=pivot.clone().applyMatrix4(base.boneInverses[parent]);
    bone.name=motionLabel[kind]+(side<0?' R':' L')+' · '+source.name;
    bone.position.copy(rest);
    source.add(bone);
    k=bones.length;bones.push(bone);
    pins.push({bone,rest,side,pivot,kind});
    active.set(label,k);
    return k;
  }
  function weight(g:BufferGeometry,panel:string){
    const p=g.getAttribute('position'),ids=g.getAttribute('skinIndex'),w=g.getAttribute('skinWeight');
    for(let i=0;i<p.count;i++){
      const ctrl=hinge(b,panel,p.getX(i),p.getY(i),p.getZ(i));
      if(!ctrl||ctrl.strength<.0001)continue;
      if(w.getZ(i)||w.getW(i))throw Error('Too many influences in '+panel);
      for(let j=0;j<2;j++){
        const original=w.getComponent(i,j);
        if(original===0)continue;
        const bone=pin(ids.getComponent(i,j),ctrl);
        ids.setComponent(i,j+2,bone);
        w.setComponent(i,j+2,original*ctrl.strength);
        w.setComponent(i,j,original*(1-ctrl.strength));
      }
    }
  }
  for(const [name,part] of clothes) {
    const panel=name.split(' / ')[1];
    if(['arm','flex','vest','jacket','shorts','inset','zip','strap','drawstring'].includes(panel))weight(part.geometry,panel);
  }
  root.updateMatrixWorld(true);
  const skeleton=new Skeleton(bones);
  root.traverse(node=>{
    if(node instanceof SkinnedMesh&&node.skeleton===base)node.bind(skeleton,new Matrix4());
  });
  const fold=v(),axis=v(),shoulders=shoulderFit(b,clothes);
  function apply(pose:Pose,air?:Air){
    shoulders.apply(pose);
    const [sx,sy,sz,spin]=air?.near??still;
    const [x,y,z,yaw]=air?.far??still;
    const inv=pose[Joint.Hip].rotation.clone().invert();
    const flex=([-1,1] as const).map(s=>{
      fold.set(0,-1,0).applyQuaternion(pose[legJoint(s)].rotation).applyQuaternion(inv);
      return smooth((fold.z-.25)/.69);
    });
    for(const {bone,rest,side,kind} of pins){
      bone.position.copy(rest);
      const bent=flex[side<0?0:1];
      switch(kind){
        case 'deltoid':{
          bone.position.add(shoulders.offset(side));
          break;
        }
        case 'strap':{
          // Keep the buckle pinned. Lift the lower length away from the
          // contracting thigh before adding lateral inertia.
          const out=.037*bent+.104*Math.max(0,z);
          bone.position.z+=out;
          bone.position.x-=.096*bent;
          bone.rotation.set(.014*bent-.027*Math.max(0,z)-.011*y,.041*yaw,.051*x+.026*yaw,'YXZ');
          break;
        }
        case 'tie':
          bone.position.z+=1.37*Math.max(...flex);
          bone.rotation.set(-.14*Math.max(...flex)-.126*Math.max(0,z)-.042*y,.065*yaw,
            .177*x+.079*side*sy+.056*yaw,'YXZ');
          break;
        case 'zip':
          bone.position.add(axis.set(.083*sx,.051*sy,.061*Math.max(0,sz)));
          bone.rotation.set(-.193*Math.max(0,z)-.089*sy,.107*spin,.204*x+.139*yaw,'YXZ');
          break;
        case 'puff':
          bone.position.add(axis.set(.118*sx,.224*sy,.134*sz));
          bone.rotation.set(-.038*sz,.062*spin,.039*sx,'YXZ');
          break;
        case 'blouse':
          bone.position.add(axis.set(.057*sx,.096*sy+.058*side*spin,.093*sz));
          bone.rotation.set(-.012*sz,.034*spin,.016*sx,'YXZ');
          break;
        case 'flare':
          bone.position.add(axis.set(.108*sx,.11*sy+.054*y,.121*sz));
          bone.rotation.set(-.044*sz-.038*Math.max(0,sy),.045*spin,.042*sx+.021*side*sy,'YXZ');
          break;
      }
    }
  }
  return {skeleton,bones,pins,apply,dispose:()=>skeleton.dispose()};
}
