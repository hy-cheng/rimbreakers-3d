import { add, scale, tau, type Knot, type Point } from '../../../toon/heads/mesh';
import { dye, loft, smooth, type Sculpt } from '../../../toon/heads/sculpt';
import type { Hair } from '../../heads/styles';

// A sheared lock ends on a flat plane instead of a point. Carry the
// dark inner face around the small bevel and close the bottom surface.
export function shear(part:Sculpt,path:Knot[],axis:Point,hair:Hair,tilt:number,_flash:number,_gloss=.5){
  const rows=(path.length-1)*5,frames=loft(path,axis,rows);
  const point=(j:number,h:number,d:number,offset=0):Point=>{
    const f=frames[j],edge=smooth(.82,1,j/rows);
    const q=(1-.26*Math.abs(h)**1.76)*d+.029*Math.sin(h*8.1+j*.067);
    const p=add(f.p,add(scale(f.w,h*f.width),scale(f.n,f.depth*q+offset)));
    p[1]+=edge*(h*tilt+.16*h*h);
    return p;
  };
  const phase=path[2][0]*.51+path[3][1]*.73;
  part.grid(20,rows,(u,v,_i,j)=>{
    const a=u*tau,h=Math.sin(a),d=Math.cos(a);
    const ridge=.49+.23*Math.cos(5*h+.41*Math.sin(v*6+phase))+.14*Math.sin(14*h);
    const front=dye(hair.base,hair.light,ridge*(.35+.57*Math.sin(v*3.13)));
    const c=dye(hair.return,front,smooth(-.35,.51,d));
    const edge=.84*smooth(.43,.04,Math.abs(d))+.53*smooth(.93,1,v);
    return {p:point(j,h,d),c:dye(c,hair.edge,edge),art:[.16,0,hair.gloss]};
  },true);
  part.grid(20,2,(u,v)=>({
    p:point(rows,Math.sin(u*tau)*v,Math.cos(u*tau)*v),c:hair.edge,art:[.32,0,.12],
  }),true,true);
}
