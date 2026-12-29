import {BufferAttribute,DynamicDrawUsage,type BufferGeometry} from 'three';
import type {Air,Impulse} from '../heads/strands';
import type {athleteKit} from '../kit';
import {Joint,legJoint,smooth} from '../mesh';
import {equipment} from '../wardrobe';

type Kit=ReturnType<typeof athleteKit>;

// Some cuts are sewn after the base kit. Transfer part of the dominant
// influence to its own fold, preserving all other parent weights.
// Four-way joins and non-fabric parts of a shared mesh stay untouched.
function dressEdges(kit:Kit){
  const {garments,slots,joints,profile}=kit;
  const pleats=garments.get('Pleated skirt'),tank=garments.get('Bound tank hem');
  const skirt=pleats??tank??garments.get('Jacket tails');
  const opening=profile.shortSleeve?(profile.outfit??equipment(profile.id))?.sleeveBase:undefined;
  if(!skirt&&opening===undefined)return;
  const sleeve=new Map<number,number>(),right=new Map<number,number>(),left=new Map<number,number>();
  for(const {kind,side,bone} of kit.attachments){
    if(kind!=='flare'&&kind!=='puff')continue;
    const parent=joints.findIndex(j=>j===bone.parent),index=joints.indexOf(bone);
    if(kind==='puff')sleeve.set(parent,index);
    else if(parent===slots[Joint.Hip]||parent===slots[legJoint(side<0?-1:1)]){
      (side<0?right:left).set(parent,index);
    }
  }
  function sew(g:BufferGeometry,top:number,span:number,cuff?:number){
    const {position:p,skinIndex:ids,skinWeight:w,tailoring:mask}=g.attributes;
    for(let i=0;i<p.count;i++){
      const y=p.getY(i);
      if(y>=top||w.getW(i)!==0)continue;
      const x=p.getX(i);
      let amount=smooth((top-y)/span);
      if(cuff!==undefined){
        if(mask.getX(i)>.4||y<=cuff+1.53)continue;
        amount*=smooth((y-cuff-1.53)/3.17);
      }else{
        // Ease across the centre where signed thigh controls diverge.
        amount*=smooth(Math.abs(x)/2.72);
      }
      if(amount<.001)continue;
      const controls=cuff!==undefined?sleeve:x<0?right:left;
      let source=0,peak=0,destination=-1;
      for(let k=0;k<3;k++){
        const weight=w.getComponent(i,k);
        if(weight<=peak)continue;
        const control=controls.get(ids.getComponent(i,k));
        if(control===undefined)continue;
        source=k;peak=weight;destination=control;
      }
      if(destination<0)continue;
      const transfer=peak*amount;
      ids.setW(i,destination);
      w.setComponent(i,source,peak-transfer);
      w.setW(i,transfer);
    }
  }
  if(skirt)sew(skirt.geometry,tank?61.8:59.43,pleats?11:tank?5.48:6.81);
  if(opening!==undefined&&sleeve.size){
    // The printed sleeve and the final forearm weights are available
    // now. End the fold before both the shoulder seam and the cuff.
    const span=Math.min(3.43,(69.1-opening)*.46);
    if(!profile.mens)sew(kit.skin.geometry,69.1,span,opening);
    for(const [name,part] of garments)if(name.endsWith(' / arm')||name.endsWith(' sleeve return')){
      sew(part.geometry,69.1,span,opening);
    }
  }
}

// The panel begins at the last fixed stitch. Length controls the response
// time, and travel is the lateral throw of the loose end in model units.
const cuts={
  keys:[54,7.5,1.55], towel:[76,10,1.63], belt:[60,16,1.89],
  ribbon:[60,14,2.33], bow:[60.45,5.3,1.16], sideBow:[65,3,.73],
  tie:[75,16,1.86], cord:[78.3,9,1.39], whistle:[79,10,1.14],
  necklace:[81.6,3.6,.32], charms:[60.7,5.5,.68]
} as const;
export type GearPanel=keyof typeof cuts|'fixed';
const still=(_air?:Air)=>{};
const quiet:Impulse=[0,0,0,0];

// Register after seam duplication. An accessory and its ink share this
// buffer. Only tagged panels move, and every sample starts in bind space.
export function gearMotion(kit:Kit){
  dressEdges(kit);
  const g=kit.garments.get('Accessories')?.geometry;
  const index=g?.index;
  if(!g||!index||!g.userData.panels)return still;
  const p=g.attributes.position,n=g.attributes.normal;
  if(!(p instanceof BufferAttribute&&n instanceof BufferAttribute))return still;
  const panels=g.userData.panels as GearPanel[];
  const updates:((near:Impulse,far:Impulse)=>boolean)[]=[];
  for(const group of g.groups){
    const panel=panels[group.materialIndex??0];
    if(!Object.hasOwn(cuts,panel)||panel==='fixed')continue;
    const [pin,length,travel]=cuts[panel];
    const set=new Set<number>();
    for(let i=group.start;i<group.start+group.count;i++){
      const j=index.getX(i);
      if(p.getY(j)<pin)set.add(j);
    }
    if(!set.size)continue;
    const ids=Uint32Array.from(set);
    const rest=new Float32Array(ids.length*8);
    let first=p.count,last=0;
    const slow=Math.min(.93,.14+length/19);
    const soft=panel==='ribbon'||panel==='tie'||panel==='belt'||panel==='cord'||panel==='towel';
    for(let i=0;i<ids.length;i++){
      const j=ids[i],k=i*8;
      first=Math.min(first,j);last=Math.max(last,j);
      rest[k]=p.getX(j);rest[k+1]=p.getY(j);rest[k+2]=p.getZ(j);
      rest[k+3]=n.getX(j);rest[k+4]=n.getY(j);rest[k+5]=n.getZ(j);
      const t=(pin-rest[k+1])/length;
      rest[k+6]=smooth(t*2);
      // Hardware swings as one. Fabric rolls from the first fold into the
      // later impulse at the end, still attached at the last fixed stitch.
      rest[k+7]=soft?slow*(.28+.85*smooth(t)):slow;
    }
    const start=first*3,count=(last-first+1)*3,scale=travel/length;
    let x0=0,z0=0,dx0=0,dz0=0;
    updates.push((near,far)=>{
      const side=(near[0]*.91+near[3]*.41)*scale;
      const lift=(near[2]*.84+near[1]*.46)*scale;
      const dx=(far[0]*.91+far[3]*.41)*scale-side;
      const dz=(far[2]*.84+far[1]*.46)*scale-lift;
      if(side===x0&&lift===z0&&dx===dx0&&dz===dz0)return false;
      x0=side;z0=lift;dx0=dx;dz0=dz;
      for(let i=0;i<ids.length;i++){
        const j=ids[i],k=i*8,x=rest[k],y=rest[k+1],z=rest[k+2];
        const strength=rest[k+6],lag=rest[k+7];
        const u=(side+dx*lag)*strength;
        const v=Math.max(0,lift+dz*lag)*strength;
        // Rotate the downward tangent. One reciprocal length normalises
        // all three components and smoothly limits hard collisions.
        const c=1/Math.sqrt(1+u*u+v*v),a=u*c,b=v*c,d=pin-y;
        p.setXYZ(j,x+a*d,y+(1-c)*d,z+b*d);
        const nx=rest[k+3],ny=rest[k+4],nz=rest[k+5];
        const dot=a*nx+b*nz,h=ny+dot/(1+c);
        n.setXYZ(j,nx-a*h,c*ny+dot,nz-b*h);
      }
      if(!p.updateRanges.some(r=>r.start===start&&r.count===count)){
        p.addUpdateRange(start,count);
        n.addUpdateRange(start,count);
      }
      return true;
    });
  }
  if(!updates.length)return still;
  p.setUsage(DynamicDrawUsage);
  n.setUsage(DynamicDrawUsage);
  return (air?:Air)=>{
    let changed=false;
    for(const update of updates)if(update(air?.near??quiet,air?.far??quiet))changed=true;
    if(changed)p.needsUpdate=n.needsUpdate=true;
  };
}
