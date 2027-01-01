import { add, clamp, front, lerp, mix, scale, tau, type Knot, type Point } from './mesh';
import { Sculpt, dye, loft, smooth, type Frame, type Tint } from './sculpt';
import type { Mount } from './strands';
import { greenhouse } from '../../greenhouse/active';

type Dye = {
  base:string; light:string; return:string; edge:string;
  tip:string; glint:string; gloss:number;
};
export const crimson:Dye={
  base:'#DB3541',light:'#EF4851',return:'#871830',edge:'#411325',
  tip:'#FF6D25',glint:'#FFB8B4',gloss:.25
};
export const carmine:Dye={
  base:'#B92438',light:'#DA3547',return:'#651229',edge:'#381124',
  tip:'#F85C24',glint:'#FF9A99',gloss:.21
};
export const chestnut:Dye={
  base:'#753D30',light:'#994B32',return:'#492023',edge:'#2C131B',
  tip:'#EE5819',glint:'#FFBD90',gloss:.38
};
export const coffee:Dye={
  base:'#5D3329',light:'#864334',return:'#391C1B',edge:'#1F111B',
  tip:'#D5521B',glint:'#E89669',gloss:.33
};
export interface Finish {
  axis?:Point;
  // The study uses the authored light positions as a second, tilted ridge.
  light?:[at:number,length:number,lean?:number];
  fire?:number|((t:number,h:number)=>number);
  edge?:number;
  part?:number;
  thin?:boolean;
  twist?:number;
  satin?:boolean;
  gleam?:[strength:number, start?:number, end?:number, style?:number];
}
export type Fasten=(center:Point,movement:number,side:number,mount:Mount)=>Sculpt;
export const reflect=(path:Knot[],side:number):Knot[]=>path.map(([x,y,z,w,d])=>[side*x,y,z,w,d]);

// A solid tapered sweep, with a shallow curved face and dark return planes.
// The flanks meet in a blade, and each face carries its own narrow cuts.
// These follow the lock through a side or back view.
export function lock(head:Sculpt,path:Knot[],colour:Dye,finish:Finish={}) {
  const {axis=front,fire=1.5,edge=1,thin=false,part=.19,twist=0}=finish;
  const rows=(path.length-1)*(thin?4:6),cols=thin?12:20;
  const f=loft(path,axis,rows);
  if(twist)for(let j=0;j<=rows;j++){
    const frame=f[j],a=twist*j/rows,c=Math.cos(a),s=Math.sin(a),{n,w}=frame;
    frame.w=add(scale(w,c),scale(n,s));
    frame.n=add(scale(n,c),scale(w,-s));
  }
  const top:Point=[.2,0,colour.gloss],body=dye(colour.base,colour.light,.45);
  const edgeArt:Point=[.59,0,.12];
  const facing=(frame:Frame,h:number,d:number,t:number,offset=0)=>{
    const w=frame.width*h;
    const bevel=(1-.32*Math.abs(h)**1.8)*d;
    const tooth=.044*Math.sin(Math.PI*t)*Math.sin((h+part+t*.25)*Math.PI*1.7);
    const z=(bevel+tooth)*frame.depth;
    return add(frame.p,add(scale(frame.w,w),scale(frame.n,z+offset)));
  };
  const hot=(t:number,h:number)=>{
    if(typeof fire==='function')return fire(t,h);
    const mark=fire-.11*h+.064*Math.cos((h+.19)*6);
    return smooth(mark-.021,mark+.041,t);
  };
  if(greenhouse)head.ribbon(cols,rows,path[path.length-1][0]+path[path.length>>1][1]*2.3+part,undefined,finish.light);
  head.grid(cols,rows,(u,t,_i,j)=>{
    const a=tau*u,h=Math.sin(a),d=Math.cos(a);
    // Flat pigment only. The shader lights the haircut as one volume, so a
    // lock never carries its own gradient or shine. A narrow return plane on
    // one flank and the drawn edge are all that separate overlapping tufts.
    const flow=h+.18*Math.sin(4.45*t+part*8.1);
    const pigment=dye(body,colour.tip,hot(t,h));
    const fold=Math.max(smooth(.06,-.06,d),thin?0:.5*smooth(.66,.72,flow));
    const painted=dye(pigment,colour.return,fold);
    const shade=clamp(edge*(1-smooth(.065,.3,Math.abs(d))));
    return {p:facing(f[j],h,d,t),c:dye(painted,colour.edge,shade),
      art:Math.abs(d)<.16?edgeArt:top};
  },true);
  if(thin)return;
  const skin=(h:number,t:number,offset:number)=>{
    const at=clamp(t)*rows,k=Math.min(rows-1,Math.floor(at)),v=at-k;
    const d=Math.sqrt(Math.max(0,1-h*h));
    return lerp(facing(f[k],h,d,t,offset),facing(f[k+1],h,d,t,offset),v);
  };
  const cut=(h:number,width:number,start:number,end:number,c:Tint)=>{
    const count=Math.max(3,Math.ceil((end-start)*rows));
    head.grid(1,count,(u,v)=>{
      const t=mix(start,end,v),w=Math.sin(v*Math.PI);
      const a=h+.11*Math.sin(t*4+part)+(2*u-1)*width*w;
      return {p:skin(a,t,.021),c,art:[.58,0,.16]};
    });
  };
  cut(-.68,.043,.083,.79,colour.return);
  cut(.67,.03,.23,.928,colour.return);
}

export function cap(head:Sculpt,dani:boolean,tint:Tint) {
  const ry=dani?7.13:7.01,rx=dani?5.52:5.29;
  head.grid(76,36,(u,v)=>{
    const a=u*tau,c=Math.cos(a);
    const y0=c>0?-1.47+4.92*c**.65:-1.47+3.1*c;
    const start=Math.asin(y0/ry),b=mix(start,1.5698,v);
    const w=Math.cos(b);
    const p:Point=[rx*w*Math.sin(a),ry*Math.sin(b),-.44+(c>0?6.21:6.07)*w*c];
    return {p,c:tint,art:[.12,0,.13]};
  },true);
}
