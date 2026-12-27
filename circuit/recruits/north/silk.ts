import { add, mix, scale, tau, type Knot, type Point } from '../../../toon/heads/mesh';
import { dye, loft, smooth, type Sculpt } from '../../../toon/heads/sculpt';

export type Silk={base:string;light:string;dark:string;edge:string};
export const satin:Point=[.32,0,.224];

// A folded ribbon with a curved, clipped end. The flash, crease and piping
// stay in the transported section, including when the strip turns over.
export function ribbon(shape:Sculpt,path:Knot[],silk:Silk,twist:number,notch=.43,normal:Point=[0,0,1]){
  const rows=(path.length-1)*6,frames=loft(path,normal,rows);
  shape.grid(26,rows,(u,t,_i,j)=>{
    const {p,w,n,width,depth}=frames[j];
    const a=tau*u,b=Math.sin(a),f=Math.cos(a);
    const s=twist*Math.sin(t*5.81-.47)-.44*t;
    const hem=Math.sin(Math.PI*t);
    const d=depth*f+width*(.146*b*b+.061*Math.sin(3.1*b+5*t))*hem;
    const dx=width*b*Math.cos(s)-d*Math.sin(s),dz=d*Math.cos(s)+width*b*Math.sin(s);
    const end=notch*smooth(.791,1,t)*(1-1.037*b*b+.491*b);
    const point=add(p,add(scale(w,dx),scale(n,dz)));
    const tip=frames[rows].p,prev=frames[rows-1].p;
    const k=end/Math.max(.01,Math.hypot(tip[0]-prev[0],tip[1]-prev[1],tip[2]-prev[2]));
    const pos:Point=[point[0]-k*(tip[0]-prev[0]),point[1]-k*(tip[1]-prev[1]),point[2]-k*(tip[2]-prev[2])];
    const fold=.5+.5*Math.sin(10.8*t+1.32*b-.76);
    const shine=.539*smooth(.47,.97,fold)+.37*smooth(.093,0,Math.abs(b+.62+.17*Math.sin(t*6)));
    const c=dye(silk.dark,silk.base,mix(.37,1,smooth(-.14,.63,f))*(.683+.317*fold));
    const lit=dye(c,silk.light,shine*smooth(.03,.68,f));
    const edge=Math.max(smooth(.921,.997,Math.abs(b)),.8*smooth(.982,1,t));
    return {p:pos,c:dye(lit,silk.edge,edge),art:satin};
  },true);
}
