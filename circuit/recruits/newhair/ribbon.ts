import { type Knot,type Point,add,scale,tau } from '../../../toon/heads/mesh';
import { greenhouse } from '../../../greenhouse/active';
import { dye,loft,smooth,type Sculpt } from '../../../toon/heads/sculpt';
import type { Hair } from '../../heads/styles';
import {sin,cos} from './brush';

// A swept lock can roll through half a turn on the way to its tip.
// Paint both faces, with a narrow return shadow only on the actual edge.
// The shared halo in the shader supplies the highlight.
export function ribbon(head:Sculpt,hair:Hair,path:Knot[],axis:Point=[0,0,1],roll=0,_light=.4,_power=.46) {
  const fine=Math.max(...path.map(k=>k[3]))<.67;
  const rows=(path.length-1)*(fine?3:5),frames=loft(path,axis,rows);
  const seed=path[1][0]*2.14+path[1][1]*.74+path[0][2];
  for(let i=0;i<=rows;i++){
    const f=frames[i],{w,n}=f,r=roll*i/rows;
    f.w=add(scale(w,cos(r)),scale(n,sin(r)));
    f.n=add(scale(n,cos(r)),scale(w,-sin(r)));
  }
  const surface=(i:number,h:number,d:number,push=0)=>{
    const f=frames[i],lean=.041*sin(h*5.2+seed+i/rows);
    return add(f.p,add(scale(f.w,h*f.width),scale(f.n,d*(f.depth*(1-.32*h*h+lean)+push))));
  };
  if(greenhouse)head.ribbon(fine?10:16,rows,seed);
  head.grid(fine?10:16,rows,(u,t,_i,i)=>{
    const a=u*tau,h=sin(a),d=cos(a),b=h+.27*sin(t*3.79+seed);
    const dim=.29+.43*smooth(.12,.22,b)+.22*smooth(.75,.93,t);
    const lit=dye(hair.base,hair.light,.24+.62*smooth(-.72,-.49,b)*smooth(.24,.11,b));
    const plane=dye(lit,hair.return,dim*.69+.14*cos(t*6.28));
    const spring=dye(plane,hair.tip,.51*smooth(.71,.95,t));
    return {p:surface(i,h,d),c:dye(hair.edge,spring,smooth(.04,.51,Math.abs(d))),art:[.15,0,.073]};
  },true);
}
