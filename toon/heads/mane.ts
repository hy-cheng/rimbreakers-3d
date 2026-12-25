import { add, clamp, front, lerp, mix, scale, tau, type Knot, type Point } from './mesh';
import { Sculpt, dye, loft, smooth, type Frame, type Tint } from './sculpt';
import type { Mount } from './strands';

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
// The flanks meet in a blade, and each face carries its own narrow cuts and
// broken highlights. These follow the lock through a side or back view.
export function lock(head:Sculpt,path:Knot[],colour:Dye,finish:Finish={}) {
  const {axis=front,fire=1.5,light,edge=1,thin=false,part=.19,twist=0}=finish;
  const rows=(path.length-1)*(thin?4:6),cols=thin?12:20;
  const f=loft(path,axis,rows);
  if(twist)for(let j=0;j<=rows;j++){
    const frame=f[j],a=twist*j/rows,c=Math.cos(a),s=Math.sin(a),{n,w}=frame;
    frame.w=add(scale(w,c),scale(n,s));
    frame.n=add(scale(n,c),scale(w,-s));
  }
  const top:Point=[.2,0,colour.gloss];
  const edgeArt:Point=[.59,0,.05];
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
  head.grid(cols,rows,(u,t,_i,j)=>{
    const a=tau*u,h=Math.sin(a),d=Math.cos(a);
    const hotTone=dye(colour.base,colour.light,.4+.4*Math.sin(t*5.7+.84*h));
    const base=dye(hotTone,colour.tip,hot(t,h));
    const tint=dye(colour.return,base,smooth(-.12,.53,d));
    const shade=clamp(edge*(1-smooth(.065,.41,Math.abs(d))));
    // Follow the loft coordinates so the painted light does not swim
    // across the bangs as the head turns. A dark return plane under the
    // raised lip of each lock separates overlapping tufts at game size.
    const flow=h+.18*Math.sin(4.45*t+part*8.1);
    const flank=smooth(.01,.841,flow);
    const rim=smooth(.51,.765,-flow)*smooth(1.115,.794,-flow);
    const flute=Math.max(0,1-Math.abs(flow+.16+.37*(t-.42))*2.04);
    const dome=Math.sin(t*Math.PI);
    const ink=.9*smooth(.295,0,t)+.63*flank+.23*smooth(.715,.979,t);
    const flaring=finish.satin?.087:0;
    const ruby=dye(colour.light,colour.glint,flaring);
    const ridge=dye(tint,ruby,(.51*flute+.972*rim)*dome*smooth(0,.85,d));
    // Deepen the troughs below the larger light planes.
    const trough=finish.satin?.21*smooth(.19,.72,flow)+.15*smooth(.43,.91,-flow):0;
    const dark=dye(colour.return,colour.edge,finish.satin?.39:0);
    const painted=dye(ridge,dark,(ink+trough)*(1-.86*hot(t,h)));
    return {p:facing(f[j],h,d,t),c:dye(painted,colour.edge,shade),
      art:Math.abs(d)<.16?edgeArt:top};
  },true);
  if(thin && !light)return;
  const skin=(h:number,t:number,offset:number)=>{
    const at=clamp(t)*rows,k=Math.min(rows-1,Math.floor(at)),v=at-k;
    const d=Math.sqrt(Math.max(0,1-h*h));
    return lerp(facing(f[k],h,d,t,offset),facing(f[k+1],h,d,t,offset),v);
  };
  if(!thin) {
    const cut=(h:number,width:number,start:number,end:number,c:Tint)=>{
      const count=Math.max(3,Math.ceil((end-start)*rows));
      head.grid(1,count,(u,v)=>{
        const t=mix(start,end,v),w=Math.sin(v*Math.PI);
        const a=h+.11*Math.sin(t*4+part)+(2*u-1)*width*w;
        return {p:skin(a,t,.021),c,art:[.58,0,.16]};
      });
    };
    cut(-.68,.043,.083,.79,colour.return);
    cut(.67,.037,.23,.928,dye(colour.light,colour.glint,finish.satin?.142:.143));
  }
  if(light && finish.gleam?.[0]!==0) {
    const [power=1,start=-.79,end=.83,style=0]=finish.gleam??[];
    const [t,w,lean=0]=light;
    const phase=path[1][0]*1.673+path[2][1]*2.39;
    const reversed=Math.sin(phase)<0;
    if(finish.satin){
      // A shared curved shine along each lock, with one offset taper.
      // Both edges follow the loft. A hand cut notch interrupts the gleam.
      const band=(h:number)=>{
        if(path[0][1]<5.5||thin)return t;
        // Align the painted glint on adjacent layers to one arc around the crown.
        let prev=0;
        for(let i=0;i<=rows;i++){
          const [x,y]=skin(h,i/rows,0);
          const height=y-3.02+.014*x*x;
          if(i>0&&height<0&&prev>0)return mix(t,(i-1+prev/(prev-height))/rows,.78);
          prev=height;
        }
        return t;
      };
      // Each lock receives only a fragment of the crown reflection. Follow
      // the surface in both directions, varying where the paint breaks.
      const blade=[
        [[0,.08,.08],[.12,.019,.18],[.27,-.17,.24],[.31,-.81,.22],[.43,-.18,.17],[.63,-.13,.24],[.78,-.06,.47],[.836,-.075,.21],[.93,-.017,.04],[1,-.2,-.2]],
        [[0,-.47,-.47],[.13,-.24,.13],[.21,-.26,.17],[.306,-.13,.23],[.386,-.14,.71],[.493,-.155,.28],[.68,-.29,.16],[.73,-.58,.19],[.8,-.13,.16],[.96,.02,.07],[1,.21,.21]],
        [[0,.28,.28],[.1,.16,.23],[.37,-.128,.13],[.56,-.15,.073],[.74,-.215,.07],[.9,-.394,-.054],[1,-.78,-.78]],
        [[0,-.31,-.31],[.19,-.13,.12],[.29,-.16,.43],[.36,-.1,.25],[.68,-.023,.16],[.77,-.064,.085],[.938,-.61,-.08],[1,-.24,-.24]]
      ];
      const pattern=style||Math.floor(2+1.99*Math.cos(4.724*phase))+1;
      const marks=blade[pattern-1];
      const seed=Math.cos(phase),flip=Math.sin(2*phase)>0;
      const sweep=.58*seed+.34*Math.sin(2.71*phase);
      const centers=Array.from({length:41},(_,i)=>band(mix(start,end,i/40)));
      head.grid(40,4,(u,v,i)=>{
        const h=mix(start,end,u),x=flip?1-u:u;
        const k=Math.max(1,marks.findIndex(p=>p[0]>=x));
        const [x0,y0,z0]=marks[k-1],[x1,y1,z1]=marks[k];
        const lift=mix(mix(y0,z0,v),mix(y1,z1,v),(x-x0)/(x1-x0));
        const along=centers[i]+w*(lift*1.52+sweep*h)+lean*h*.74+.008*Math.cos(3*phase+u*3.8)+.026*Math.sin(2.13*phase);
        // A second, broken rose stroke sits inside each red edge.
        // Vary that stroke across a lock, away from its long direction.
        const span=Math.sin(Math.PI*u)**.37;
        const tip=.27+.073*seed,cut=Math.abs(x-tip-.17*(v-.5));
        const breakUp=.63+.31*smooth(.03,.124,cut)+.12*Math.cos(phase+.57);
        // Break the reflection along the short edge to avoid a row
        // of identical pale spines when the locks turn into the light.
        const bridge=.19+.15*Math.cos(phase),tap=.665+.076*Math.sin(phase);
        const flare=(p:number,w:number)=>smooth(w,.018,Math.abs(x-p-.1*(v-.5)));
        const flash=flare(bridge,.127)+flare(tap,.158);
        const liftInk=.076+.648*smooth(.003,.148,v)*(1-smooth(.842,1,v))+.376*flash;
        const tint=dye(colour.base,colour.light,.63);
        const c=dye(tint,'#FFA8A8',span*liftInk*breakUp*power*1.01);
        return {p:skin(h,along,.039),c,art:[.78,0,.112]};
      });
      return;
    }
    const facet=[0,.076,.16,.31,.32,.09,.29,.49,.48,.31,.24,.17,.03,.18,.11,.07,0];
    const stripe=(bright:boolean)=>{
      head.grid(facet.length-1,3,(u,v,i)=>{
        const h=finish.gleam?mix(start,end,u):(u*2-1)*.962;
        const width=facet[reversed?facet.length-1-i:i];
        const lift=(bright?.53:.91)*w*width*mix(-.72,1,v);
        const k=t+lift+h*lean-.027*Math.sin(u*3.81+.41*Math.cos(phase));
        const c=dye(colour.light,colour.glint,power*(bright?.81:.35)*Math.sin(u*Math.PI)**.4);
        return {p:skin(h,k,bright?.045:.029),c,art:[bright?.81:.61,0,.1]};
      });
    };
    stripe(false);
    stripe(true);
  }
}

export function cap(head:Sculpt,dani:boolean,tint:Tint) {
  const ry=dani?7.13:7.01,rx=dani?5.52:5.29;
  head.grid(76,36,(u,v)=>{
    const a=u*tau,c=Math.cos(a);
    const y0=c>0?-1.47+4.92*c**.65:-1.47+3.1*c;
    const start=Math.asin(y0/ry),b=mix(start,1.5698,v);
    const w=Math.cos(b);
    const p:Point=[rx*w*Math.sin(a),ry*Math.sin(b),-.44+(c>0?6.21:6.07)*w*c];
    const c0=dye(tint,'#190F1B',.18*(1-v));
    return {p,c:c0,art:[.12,0,.13]};
  },true);
}
