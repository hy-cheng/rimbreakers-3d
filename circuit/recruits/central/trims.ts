import { add, mix, scale, type Knot, type Point } from '../../../toon/heads/mesh';
import { dye, line, loft, smooth, type Sculpt } from '../../../toon/heads/sculpt';

export const sides=[-1,1] as const;
export const back:Point=[0,0,-1];
const cloth:Point=[.43,0,.08];
export type Satin={face:string; shade:string; gleam:string; lining:string; trim?:string};

// A strip has a pressed central fold, independently shaded reverse and
// two sewn edges. Turn the end of the same solid to expose its lining.
export function ribbon(part:Sculpt,path:Knot[],silk:Satin,roll:number,notch=0,axis:Point=[0,0,1]){
  const rows=(path.length-1)*6;
  const frames=loft(path,axis,rows);
  const cut=(h:number,v:number,j:number,d:number):Point=>{
    const f=frames[j],angle=v*roll+.19*Math.sin(5*v);
    const x=f.width*h,y=.065*d+f.width*(.14-.21*h*h+.051*Math.sin(5*h+v*4));
    const a=x*Math.cos(angle)-y*Math.sin(angle),b=x*Math.sin(angle)+y*Math.cos(angle);
    const p=add(f.p,add(scale(f.w,a),scale(f.n,b)));
    const end=frames[rows].p,prev=frames[rows-1].p;
    const inset=notch*(1-Math.abs(h))*smooth(.79,1,v)/Math.max(.001,Math.hypot(end[0]-prev[0],end[1]-prev[1],end[2]-prev[2]));
    return [p[0]+(prev[0]-end[0])*inset,p[1]+(prev[1]-end[1])*inset,p[2]+(prev[2]-end[2])*inset];
  };
  for(const d of sides){
    part.grid(12,rows,(u,v,_i,j)=>{
      const h=u*2-1;
      const crease=smooth(-.87,.41,h)*(.37+.26*Math.cos(5*v-.91*h));
      const under=dye(silk.shade,silk.face,.36+.29*Math.sin(4*v+2*h));
      const face=dye(dye(silk.shade,silk.face,.4+.63*v+crease),silk.gleam,crease);
      const tint=d>0?face:under;
      const c=dye(tint,silk.lining,.65*smooth(.83,1,Math.abs(h)));
      return {p:cut(h,v,j,d),c,art:cloth};
    },false,d<0);
    // Thickness stays visible when a streamer crosses into profile.
    part.grid(1,rows,(u,v,_i,j)=>({
      p:cut(d,v,j,2*u-1),c:silk.trim??silk.lining,art:cloth,
    }),false,d>0);
    if(silk.trim){
      const trim=silk.trim;
      part.grid(12,1,(u,v)=>({p:cut(2*u-1,1-v/rows,rows-v,d*1.21),c:trim,art:line}),false,d>0);
    }
  }
  part.grid(12,1,(u,v)=>({p:cut(2*u-1,1,rows,2*v-1),c:silk.trim??silk.lining,art:cloth}),false,true);
}

// Ring lofts follow the fabric through to the back, including the lower
// edge. The fabric sits on the scalp, under overlapping bangs and ties.
export function band(head:Sculpt,shape:(angle:number,height:number,push:number)=>Point,silk:Satin){
  const at=(u:number,v:number,d:number)=>shape(Math.PI*(u*2-1),v,d);
  head.grid(96,12,(u,v)=>{
    const fold=Math.sin(v*8+1.4*Math.cos(12*u))*.13;
    const shade=smooth(0,.34,v)*(.66+fold+.18*Math.cos(8*u+2*v));
    const tint=dye(silk.shade,silk.face,shade);
    const c=dye(tint,silk.gleam,.35*smooth(.81,.94,v));
    return {p:at(u,v,.051*Math.sin(v*Math.PI)),c,art:cloth};
  },true);
  for(const edge of [0,1]){
    head.grid(96,2,(u,v)=>({p:at(u,edge,-.42*v),c:silk.lining,art:cloth}),true,edge===0);
    head.grid(96,2,(u,v)=>{
      const h=mix(edge,.5,.12*v);
      return {p:at(u,h,.03+.051*Math.sin(h*Math.PI)),c:silk.trim??silk.shade,art:cloth};
    },true,edge===1);
  }
}
