import { Bone, Matrix4, Quaternion, Skeleton, SkinnedMesh, Vector3, type BufferGeometry, type Group } from 'three';
import type { Pose } from './rig';
import type { Air, Impulse } from './heads/strands';
import type { Body } from './roster';
import { equipment } from './wardrobe';
import { shoulderFit,shoulderSweep } from './shoulder';
import { shoulderY, bell, clamp, Joint, legJoint, smooth, v } from './mesh';

type Motion='deltoid'|'flare'|'strap'|'tie'|'zip'|'puff'|'blouse'|'hood'|'cord'|'trouser';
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
  // The hood is sewn to the shoulders. Only its hanging bag and the
  // drawcords below the front eyelets have leverage on a change of pace.
  if(panel==='hood'&&z<-3.95&&y<79.5)return {kind:'hood',side:1,
    pivot:v(0,79.5,-3.91),strength:smooth((79.5-y)/5.76)*smooth((-z-3.95)/2.45)};
  if(panel==='hood'&&z>2.9&&y<77.03)return {kind:'cord',side,
    pivot:v(2.56*side,77.03,5.94),strength:smooth((77.03-y)/2.95)};
  // Keep the ankle gathering, kneecap and thigh seam on their original
  // bones. The back fold carries more slack than the inner seam.
  if(panel==='tights'&&y>17.75&&y<29.93)return {kind:'trouser',side,
    pivot:v(b.hip*side,29.93,-.25),strength:smooth((y-17.75)/4.99)*smooth((29.93-y)/4.7)*
      (.39+.61*smooth((Math.abs(x)-b.hip+1.85-.52*z)/3.33))};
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
const motionLabel={deltoid:'Shoulder sweep',tie:'Lace tip',puff:'Sleeve',zip:'Zip pull',strap:'Belt tail',blouse:'Shirt fold',
  flare:'Shorts hem',hood:'Hood fold',cord:'Hood lace',trouser:'Trouser fold'};
const closeFitting=new Set<string>(['sami','nico','yori','paloma','imani']);

export function tailorMotion(b:Body,root:Group,base:Skeleton,clothes:Map<string,SkinnedMesh>) {
  const bones=base.bones.slice();
  const pins:Pin[]=[];
  const active=new Map<string,number>();
  function pin(parent:number,control:Omit<Hinge,'strength'>) {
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
  const gear=b.outfit??equipment(b.id);
  const fitted=closeFitting.has(b.id);
  for(const [name,part] of clothes) {
    const panel=name.split(' / ')[1];
    if(['arm','flex','vest','jacket','shorts','inset','zip','strap','drawstring','hood'].includes(panel)||
      (panel==='tights'&&gear?.trousers&&!fitted))weight(part.geometry,panel);
  }
  // Some uniforms are cut directly into the moving arm surface. The
  // final tailor establishes the printed sleeve after building the kit,
  // so register its hinges now and transfer weights once that cut exists.
  const opening=b.shortSleeve&&!fitted?gear?.sleeveBase:undefined;
  if(opening!==undefined&&opening<68.6){
    for(const [i,{name}] of base.bones.entries()){
      if(!/^(upperarm|lowerarm)/.test(name))continue;
      const side=name.endsWith('.R')?-1:1;
      pin(i,{kind:'puff',side,pivot:v(b.shoulder*side,68.9,0)});
    }
  }
  root.updateMatrixWorld(true);
  const skeleton=new Skeleton(bones);
  root.traverse(node=>{
    if(node instanceof SkinnedMesh&&node.skeleton===base)node.bind(skeleton,new Matrix4());
  });
  const fold=v(),axis=v(),inv=new Quaternion(),shoulders=shoulderFit(b,clothes);
  const direction=(pose:Pose,s:-1|1)=>fold.set(0,-1,0).applyQuaternion(pose[legJoint(s)].rotation).applyQuaternion(inv).z;
  function apply(pose:Pose,air?:Air){
    shoulders.apply(pose);
    const [sx,sy,sz,spin]=air?.near??still;
    const [x,y,z,yaw]=air?.far??still;
    inv.copy(pose[Joint.Hip].rotation).invert();
    const right=direction(pose,-1),left=direction(pose,1);
    const r=smooth((right-.25)/.69),l=smooth((left-.25)/.69),high=Math.max(r,l);
    // Read the actual stride in hip space. The folds ride up on the
    // advancing thigh even at constant speed. They settle together at
    // a two-foot plant while the slower spring finishes its rebound.
    const stride=clamp(.77*(left-right),-1,1);
    const cross=.41*sx+.59*x,heave=.48*sy+.52*y;
    const brake=.46*sz+.54*z,twist=.37*spin+.63*yaw;
    for(const {bone,rest,side,kind} of pins){
      bone.position.copy(rest);
      const bent=side<0?r:l,step=side*stride;
      switch(kind){
        case 'deltoid':{
          bone.position.add(shoulders.offset(side));
          break;
        }
        case 'strap':{
          // Keep the buckle pinned. Lift the lower length away from the
          // contracting thigh before adding lateral inertia.
          const out=.037*bent+.146*Math.max(0,z);
          bone.position.z+=out;
          bone.position.x-=.096*bent;
          bone.rotation.set(.014*bent-.041*Math.max(0,z)-.016*y,.064*yaw,.072*x+.035*yaw,'YXZ');
          break;
        }
        case 'tie':
          bone.position.z+=1.37*high;
          bone.rotation.set(-.14*high-.18*Math.max(0,z)-.058*y,.097*yaw,
            .237*x+.106*side*sy+.082*yaw,'YXZ');
          break;
        case 'zip':
          bone.position.add(axis.set(.105*sx,.062*sy,.078*Math.max(0,sz)));
          bone.rotation.set(-.242*Math.max(0,z)-.111*sy,.127*spin,.266*x+.168*yaw,'YXZ');
          break;
        case 'puff':
          bone.position.add(axis.set(.151*sx+.04*side*sy,.289*sy+.103*y,.154*sz+.068*step));
          bone.rotation.set(-.046*brake-.014*step,.079*twist,.046*cross+.011*side*heave,'YXZ');
          break;
        case 'blouse':
          bone.position.add(axis.set(.085*sx,.139*sy+.067*side*spin+.047*y,.132*sz));
          bone.rotation.set(-.02*brake,.045*spin+.014*yaw,.023*cross+.009*stride,'YXZ');
          break;
        case 'flare':
          bone.position.add(axis.set(.143*sx,.144*sy+.103*y+.162*Math.max(0,step),.156*sz-.098*step));
          bone.rotation.set(-.058*brake-.044*Math.max(0,heave)+.014*step,.069*twist,
            .053*cross+side*(.03*heave+.021*Math.max(0,step)),'YXZ');
          break;
        case 'trouser':
          bone.position.add(axis.set(.16*cross,.218*heave+.157*Math.abs(step),.139*brake));
          bone.rotation.set(.026*step-.035*brake,.047*twist,.028*cross+.015*side*heave,'YXZ');
          break;
        case 'hood':
          bone.position.add(axis.set(.164*cross,.248*heave,-.149*Math.max(0,-brake)));
          bone.rotation.set(.053*heave+.076*Math.max(0,-brake),.094*twist,.063*cross,'YXZ');
          break;
        case 'cord':
          bone.rotation.set(-.187*Math.max(0,z)-.051*y,.082*yaw,.206*x+.073*side*sy+.066*yaw,'YXZ');
          break;
      }
    }
  }
  return {skeleton,bones,pins,apply,dispose:()=>skeleton.dispose()};
}
