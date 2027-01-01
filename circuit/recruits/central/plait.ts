import { add, scale, tau, type Knot, type Point } from '../../../toon/heads/mesh';
import { dye, loft, smooth, type Sculpt } from '../../../toon/heads/sculpt';
import type { Hair } from '../../heads/styles';

// Three unbroken strands exchange places in a flattened figure eight.
// The depth oscillates twice per crossing so the outer strand always
// comes back over its neighbour. A knot's radii control the whole braid.
export function plait(head:Sculpt,path:Knot[],axis:Point,hair:Hair,turns:number,phase=0,fine=false){
  const rows=Math.max((path.length-1)*5,Math.ceil(Math.abs(turns)*(fine?14:22)));
  const frames=loft(path,axis,rows);
  for(let k=0;k<3;k++){
    head.ribbon(fine?8:12,rows,phase,hair.base);
    head.grid(fine?8:12,rows,(u,v,_i,j)=>{
      const {p,w,n,width,depth}=frames[j];
      const a=phase+tau*(v*turns+k/3),b=tau*u;
      const h=Math.sin(a),d=Math.sin(2*a),c=Math.cos(b);
      const across=.57*h+.518*Math.sin(b);
      const out=.39*d+.62*c;
      const centre=add(p,add(scale(w,across*width),scale(n,out*depth)));
      const side=Math.abs(c);
      const fibre=.26+.59*Math.sin(b*3+.45*h);
      const lit=dye(hair.base,hair.light,.27+.19*d+.27*fibre);
      const dark=dye(hair.return,hair.edge,.69*smooth(.59,.05,Math.abs(c)));
      const tint=dye(dark,lit,smooth(-.08,.74,side)*(c>0?1:.72));
      // Negative ink selects this braid's own dye at court distance.
      return {p:centre,c:tint,art:[-.26,0,hair.gloss]};
    },true);
  }
}
