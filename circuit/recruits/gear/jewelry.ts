import { gold } from '../../../2d/ink';
import { mix, tau, v } from '../../../toon/mesh';
import { sides } from '../../../toon/roster';
import { band } from './cuts';
import { Detail, frame, iron, leather, linen, metal, round, steel, steps, tilted, type Frame } from './detail';
import { shift, type Pin } from './surface';

const bronze='#834321',shadow='#4A3B51';

function chain(g:Detail,drop:number,r:number,silver=false){
  const at=(a:number,d:number)=>{
    const front=Math.max(0,Math.cos(a));
    return g.cloth.wrap(a,82.28-drop*front**2.31+.12*Math.sin(a*2),d);
  };
  const wire=steps(56,t=>at(t*tau,r+.074));
  g.line(wire,r+.052,silver?shadow:bronze,leather);
  g.line(steps(56,t=>at(t*tau,r+.154)),r,silver?steel:gold,metal,7);
  g.line(steps(11,t=>at(-1.17+.97*t,2*r+.148)),.034,linen);
}

export function necklace(g:Detail,id:string){
  g.panel('necklace');
  if(id==='della')chain(g,3.52,.213);
  else if(id==='vivi')chain(g,3.87,.188);
  else{
    chain(g,2.87,.124);
    chain(g,4.16,.127);
    if(id==='luz'){
      const at=g.mount(-.11,77.83,.39);
      g.oval(at,.262,.383,.116,bronze);
      g.oval((x,y,z=0)=>at(x,y,z+.104),.202,.31,.155,gold);
    }
  }
  g.panel('fixed');
}

function star(g:Detail,at:Frame,r:number,dye:string){
  const edges=round(10,(a,i)=>{
    const size=i%2?r*.456:r;
    return [Math.sin(a)*size,Math.cos(a)*size];
  });
  g.plate(at,edges,.119,[iron,shadow,linen,dye]);
  if(r>.7){
    // Five folded points catch alternating planes of light.
    const rings=[.91,.48,.02].map(k=>edges.map(([x,y])=>at(x*k,y*k,.438-.31*k)).reverse());
    g.grid(rings,a=>Math.floor(a*10/tau)%2?linen:'#BEA9BF',metal,true);
  }
}

function links(g:Detail,path:Pin[]){
  for(let i=0;i<path.length-1;i++){
    const p=path[i],q=path[i+1],dir=q.clone().sub(p);
    const w=dir.length()*.577;
    const up=v(0,1,0).applyAxisAngle(dir.clone().normalize(),i%2?.86:-.46);
    const at=frame(shift(p).lerp(q,.5),dir,up);
    const loop=steps(10,t=>at(w*Math.cos(t*tau),.226*Math.sin(t*tau)));
    g.line(loop,.095,i%2?'#D9C9D5':linen,metal,5);
  }
}

export function popChains(g:Detail){
  band(g,83.11,.891,[iron,'#332943','#514362',iron],.13);
  g.panel('necklace');
  chain(g,3.776,.081,true);
  star(g,g.mount(.04,78.07,.352),.396,steel);
  const upper=steps(24,t=>g.cloth.wrap(mix(-1.97,1.73,t),61.82-1.21*Math.sin(Math.PI*t),.39));
  const lower=steps(14,t=>g.cloth.wrap(mix(-1.66,.082,t),60.85-3.42*Math.sin(Math.PI*t),.438));
  g.panel('charms');
  links(g,upper);links(g,lower);
  for(const [p,r] of [[lower[8],1.53],[lower[4],.57],[upper[18],.603]] as const){
    const y=p.y-r-.69,x=p.x;
    const at=g.mount(x,y,.537);
    g.line([p,at(0,r+.31,.12),at(0,r*.74,.13)],.102,linen,metal);
    star(g,tilted(at,-.16),r,r<1?gold:steel);
  }
  const clasp=lower.at(-1)!;
  g.line(steps(14,t=>shift(clasp,.358*Math.sin(t*tau),.534*Math.cos(t*tau),.126)),.119,steel,metal);
  g.panel('fixed');
}

// A projecting barrel and split mouthpiece separate the whistle from
// the gold zipper behind it. The cord ends in a silver jump ring.
export function whistle(g:Detail){
  g.panel('whistle');
  const anchor=tilted(g.mount(.092,70.24,.765),.134);
  const at:Frame=(x,y,z=0)=>anchor(x*1.372,y*1.207,z*1.247);
  for(const s of sides){
    const rope=steps(22,t=>g.cloth.front(s*(.15+3.48*t),71.96+8.41*t,.44+.15*(1-t)));
    g.line(rope,.213,'#6E391F',leather);
    g.line(rope.map(p=>shift(p,0,0,.121)),.164,gold,metal);
  }
  g.line(steps(18,t=>at(.293*Math.sin(t*tau),1.124+.497*Math.cos(t*tau),.2)),.115,steel,metal);
  g.oval((x,y,z=0)=>at(x-.38,y+.402,z+.17),.809,.784,.489,bronze);
  g.oval((x,y,z=0)=>at(x-.38,y+.402,z+.28),.694,.706,.509,gold);
  g.line(steps(9,t=>at(-.613-.32*Math.sin(t*2.62),.479+.38*Math.cos(t*2.62),.602)),.064,linen,metal);
  g.block((x,y,z=0)=>at(x+.207,y-.173,z+.29),.636,1.111,.604,[bronze,bronze,linen,gold],metal);
  g.block((x,y,z=0)=>at(x+.207,y+.253,z+.897),.32,.213,.075,[bronze,bronze,bronze,iron]);
  g.line([at(-.341,-1.02,.938),at(.731,-1.02,.938)],.072,bronze,metal);
  g.line([at(-.192,-1.19,.904),at(.621,-1.19,.904)],.071,iron,metal);
  g.panel('fixed');
}

export function sideKnot(g:Detail){
  const dye=g.team?.primary??'#884C8B';
  const anchor=g.mount(4.86,65.94,.69);
  g.oval(anchor,1.44,1.28,1.13,dye,leather);
  g.panel('sideBow');
  for(const s of sides){
    const fold=steps(13,t=>steps(7,u=>{
      const v=2*u-1,w=1.38-.74*t;
      const x=4.86+s*(.23+1.36*t)+w*v;
      return g.cloth.front(x,65.91-(3.31+s*.49)*t,.85+.77*Math.sin(Math.PI*t)+.43*(1-v*v));
    }));
    g.grid(fold,dye);g.line(fold.map(row=>row[3]),.104,g.team?.shine??'#BB80BC');
  }
  g.panel('fixed');
}

export function waistBow(g:Detail,id:string){
  const thread=id==='mako'||id==='ro'?linen:id==='jace'?iron:id==='nae'?'#DF1F2B':id==='bly'?'#AA6990':id==='kat'?'#A02723':id==='paz'?'#29202D':'#D476C9';
  const end=id==='rhea'?steel:id==='kat'?linen:'#171720';
  const knot=g.mount(0,61.01,.428);
  g.panel('bow');
  for(const s of sides){
    const loop=steps(25,t=>{
      const f=Math.sin(t*Math.PI);
      const x=s*(.19+1.52*f+.56*Math.sin(t*tau)),y=61.02-2.81*f;
      return g.cloth.front(x,y,.345+.23*t+.169*f);
    });
    g.line(loop,.204,iron,leather);
    g.line(loop.map(p=>shift(p,0,0,.092)),.156,thread);
    const cord=steps(14,t=>g.cloth.front(s*(.234+.544*t+.088*Math.sin(5*t)),
      61.07-(id==='rhea'||id==='nae'?6.83+s*.694:5.21+s*.39)*t,.41+.499*t));
    g.line(cord,.162,thread,leather);
    const p=cord.at(-1)!;
    g.line([p,shift(p,.068*s,-.89,.074)],.175,end,metal);
  }
  g.panel('fixed');
  g.oval(knot,.476,.394,.428,thread,leather);
}
