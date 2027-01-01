import type { SkinnedMesh } from 'three';
import { greenhouse } from '../../greenhouse/active';
import type { athleteKit } from '../../toon/kit';
import type { Body } from '../../toon/roster';
import { bell, smooth } from '../../toon/mesh';
import { profiles, type Recruit } from './profiles';

type Section = {dx:number,dz:number,width:number,depth:number};
const slope=(x:number)=>x>0&&x<1?6*x*(1-x):0;

// Fit the volume under each panel and its rigid trim in the weighted
// rest pose. Cross sections for the trunk and the arms are independent.
export function sculptBuild(id:Recruit,b:Body,k:ReturnType<typeof athleteKit>) {
  const {waist,abdomen,ribs,thigh}=profiles[id];
  const powerFit=greenhouse&&id==='della';
  // Dynamic sleeves include the name of the limb they follow. A shoulder
  // sweep must never pick up the extra volume of a barrel chest.
  const arm=k.joints.map(j=>/upperarm|lowerarm|finger|metacarpal|wrist|^shoulder sweep/i.test(j.name));
  const seen=new Set<SkinnedMesh['geometry']>();
  const stocky=abdomen>1;
  const girth=waist-1, barrel=ribs-1, leg=thigh-1;
  const highWaist=id==='goro'?63.26:stocky?62.35:64.7;
  const palm=.315*smooth((b.muscle-1.05)/.55);
  const calfFullness=leg*.76+(stocky?.11:0);
  const roundCalf=b.mens&&!b.tight?smooth((b.build-1.07)/.22):0;
  const lowRise=id==='goro'?8.46:stocky?10.16:6.42;
  const drop=stocky?abdomen*.35:0;
  const a:Section={dx:0,dz:0,width:1,depth:1}, c={...a};

  function section(x:number,y:number,z:number,body:number,out:Section){
    const side=x<0?-1:1;
    let dx=0,dz=0,width=1,depth=1;
    if(body>.001&&y<57){
      // Carry the mass of the thigh above the patella but keep the
      // inseam open. Taper the calf back into the unmodified sock.
      const quad=leg*bell(y-43.1,7.7)*smooth((57-y)/6);
      const lower=id==='bram'?.16*bell(y-39.12,3.37):0;
      const calf=calfFullness*bell(y-23.4,6.65)*smooth((y-14)/7.4);
      const breadth=(quad+lower+calf)*body;
      const outer=x-side*b.hip,u=Math.abs(x)/b.hip;
      dx+=outer*breadth*smooth(u);
      dz+=breadth*(z+.24)+body*(.41*quad-.67*calf);
      width+=breadth*(smooth(u)+(u-1)*slope(u));
      depth+=breadth;
      // The bare leg has few rows over the back of the calf. Ease the
      // peak into the soleus before the widening turns it into a point.
      if(roundCalf&&z<0&&y>17&&y<27){
        const curve=roundCalf*(.44*bell(y-22.06,1.78)-.13*bell(y-19.45,1.32))
          *smooth((y-17)/1.54)*smooth((27-y)/2);
        const rear=-z/4.8;
        dz+=curve*smooth(rear);
        depth-=curve*slope(rear)/4.8;
      }
    }
    if(y>45&&body>.001){
      const tuck=body*(stocky?smooth((y-45)/11):smooth((y-49)/8.8))*smooth((83.8-y)/6.6);
      const mid=tuck*bell(y-highWaist,lowRise);
      const chest=tuck*bell(y-74.52,5.59);
      const hip=id==='della'?(powerFit?.088*bell(y-55.35,3.4):.067*bell(y-55.44,3.57))*body:0;
      const breadth=mid*girth+chest*barrel*.47+hip;
      const front=(z+4.45)/8.65;
      dx+=x*breadth;
      dz+=mid*(abdomen*(.08+.92*smooth(front))+.22*girth*z);
      dz+=chest*barrel*(z+.61);
      width+=breadth;
      depth+=mid*(abdomen*.92*slope(front)/8.65+.22*girth)+chest*barrel;
      // Only the neck column grows. Blend the trapezius into the collar
      // and tuck the upper ring inside the existing jaw.
      if(powerFit&&y>80&&y<88&&Math.abs(x)<6){
        const lift=.275*body*smooth((y-80)/3.9)*smooth((88-y)/1.8);
        const centre=(6-Math.abs(x))/2.7;
        const gain=lift*smooth(centre);
        dx+=gain*x;
        dz+=gain*(z+.42);
        width+=gain-lift*Math.abs(x)*slope(centre)/2.7;
        depth+=gain;
      }
    }
    if(body<.999&&y<48.4){
      // Widen the palm over the knuckles. Keep the wrist loop free for
      // the rig's pronation pass and taper back to the finger pads.
      const grip=(1-body)*palm*smooth((48.4-y)/1.68)*smooth((y-40.4)/2.5);
      dx+=grip*(x-side*b.shoulder);
      dz+=grip*z;
      width+=grip;
      depth+=grip;
    }
    out.dx=dx;out.dz=dz;out.width=width;out.depth=depth;
  }

  for(const piece of [k.skin,...k.garments.values()]){
    const g=piece.geometry;
    if(seen.has(g)||piece.name.endsWith(' / shoe'))continue;
    if(id==='tank'&&piece.name.endsWith(' / torso')){
      // The low stringer exposes the upper chest. Trace the collarbones
      // and the shallow separation of the pecs on the skin itself.
      const {position:p,color}=g.attributes;
      for(let i=0;i<p.count;i++){
        const x=Math.abs(p.getX(i))/b.build,y=p.getY(i),z=p.getZ(i);
        if(z<=0||y<=72||y>=83)continue;
        const key=smooth(z/3.5)*smooth((7-x)/2.5);
        const collar=bell(y-78.6-.38*x,.51)*smooth(x/1.7);
        const pull=bell(x,.68)*bell(y-75.36,2.32);
        const d=key*(.24*collar+.26*pull+.24*bell(y-79.83,1.53)*bell(x,2.4));
        color.setXYZ(i,color.getX(i)*(1-.41*d),color.getY(i)*(1-d),color.getZ(i)*(1-.85*d));
      }
    }
    seen.add(g);
    const {position:p,normal:n,skinWeight:w,skinIndex:index}=g.attributes;
    for(let j=0;j<p.count;j++){
      const y=p.getY(j);
      if(y<14||y>(powerFit?88:83.8))continue;
      let body=1;
      if(y>39)for(let i=0;i<4;i++)if(arm[index.getComponent(j,i)])body-=w.getComponent(j,i);
      if(body<.001&&(y>=48.4||!palm))continue;
      const x=p.getX(j),z=p.getZ(j);
      section(x,y,z,body,a);
      // Transform the original normal instead of resampling triangles.
      // Split UV seams, sleeve openings and recessed edges must retain
      // their shared shading. The horizontal derivatives are diagonal.
      section(x,y+.01,z,body,c);
      const nx=n.getX(j)/a.width;
      let nz=n.getZ(j)/a.depth;
      let ny=n.getY(j)-100*((c.dx-a.dx)*nx+(c.dz-a.dz)*nz);
      // Drop the belt around a full stomach. Continue the same curve
      // across the shirt, buckles and waistband.
      const front=(z+a.dz+.35)/7.8;
      const hang=drop?drop*body*bell(y-58.9,7.2):0;
      const dip=hang*smooth(front);
      ny/=1+2*(y-58.9)*dip/(7.2*7.2);
      nz+=ny*hang*slope(front)/7.8;
      p.setXYZ(j,x+a.dx,y-dip,z+a.dz);
      const s=1/(Math.sqrt(nx*nx+ny*ny+nz*nz)||1);
      n.setXYZ(j,nx*s,ny*s,nz*s);
    }
  }
}
