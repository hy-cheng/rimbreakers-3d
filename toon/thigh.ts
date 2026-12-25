import type { BufferGeometry } from 'three';
import { legJoint } from './mesh';
import { wears, type Body, type Side } from './roster';

// Shape the fabric and skin in the same rest frame, before copying the
// edges to the lining. The quadriceps taper into the original knee and hem.
export function fitThigh(b:Body,side:Side,cut:number,drive:readonly number[],
                         body:BufferGeometry,gear:BufferGeometry|undefined){
  if(b.mens)return;
  const joint=legJoint(side),low=wears(b.pad,side)?37.75:33.95;
  const peak=Math.min(40.85,cut-4.1),high=cut-.04;
  function shape(g:BufferGeometry){
    const p=g.getAttribute('position'),n=g.getAttribute('normal');
    const id=g.getAttribute('skinIndex'),weight=g.getAttribute('skinWeight');
    for(let i=0;i<p.count;i++){
      const y=p.getY(i);
      if(y<=low||y>=high)continue;
      // A hanging hand can share the same coordinates as the thigh.
      let leg=false;
      for(let k=0;k<4;k++){
        if(weight.getComponent(i,k)>0&&drive[id.getComponent(i,k)]===joint){leg=true;break;}
      }
      if(!leg)continue;
      const span=y<peak?peak-low:peak-high;
      const t=1+(y-peak)/span,amount=t*t*(3-2*t),slope=6*t*(1-t)/span;
      const x=p.getX(i),z=p.getZ(i),dx=x-side*b.hip,dz=z-.2;
      // More fullness on the outer sweep, less along the inner seam.
      const fullness=.125,width=fullness+.009*side*dx,depth=.101;
      p.setXYZ(i,x+amount*width*dx,y,z+amount*depth*dz);
      // Inverse transpose of the local deformation preserves the painted
      // shading and the contour, including vertices shared across UV cuts.
      const nx=n.getX(i)/(1+amount*(2*width-fullness)),nz=n.getZ(i)/(1+amount*depth);
      const ny=n.getY(i)-slope*(nx*dx*width+nz*dz*depth);
      const length=Math.hypot(nx,ny,nz);
      if(length)n.setXYZ(i,nx/length,ny/length,nz/length);
    }
  }
  if(!wears(b.tight,side))shape(body);
  // A stocking replaces the skin. Val's separate thigh strap and buckle
  // follow the underlying leg through the same cross sections.
  if(gear&&(wears(b.tight,side)||b.jacket&&!wears(b.pad,side)))shape(gear);
}
