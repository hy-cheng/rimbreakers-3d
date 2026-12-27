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
    head.grid(fine?8:12,rows,(u,v,_i,j)=>{
      const {p,w,n,width,depth}=frames[j];
      const a=phase+tau*(v*turns+k/3),b=tau*u;
      const h=Math.sin(a),d=Math.sin(2*a),c=Math.cos(b);
      const across=.57*h+.518*Math.sin(b);
      const out=.39*d+.62*c;
      const centre=add(p,add(scale(w,across*width),scale(n,out*depth)));
      const side=Math.abs(c);
      const gloss=smooth(.32,.91,side)*(.52+.37*Math.cos(2*a-.82));
      const fibre=.26+.59*Math.sin(b*3+.45*h);
      const lit=dye(hair.base,hair.light,.27+.19*d+.27*fibre);
      const dark=dye(hair.return,hair.edge,.69*smooth(.59,.05,Math.abs(c)));
      const tint=dye(dark,lit,smooth(-.08,.74,side)*(c>0?1:.72));
      return {p:centre,c:dye(tint,hair.glint,gloss*(c>0?.33:.19)),art:[.26,0,hair.gloss]};
    },true);
    if(!fine&&Math.abs(turns)>2){
      for(const side of [-1,1]){
        head.grid(1,rows,(u,v,_i,j)=>{
          const {p,w,n,width,depth}=frames[j],a=phase+tau*(v*turns+k/3);
          const h=Math.sin(a),b=.39+.16*Math.sin(3*a)+.076*(u-.5);
          const across=.57*h+.518*Math.sin(b);
          const out=.39*Math.sin(2*a)+side*(.62*Math.cos(b)+.018);
          const pos=add(p,add(scale(w,width*across),scale(n,depth*out)));
          const c=dye(hair.light,hair.glint,.23+.15*Math.cos(2*a-.31));
          return {p:pos,c,art:[.53,0,.16]};
        },false,side<0);
      }
    }
  }
}
