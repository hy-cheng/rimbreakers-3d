import { mix, tau, type Knot, type Point } from '../../../toon/heads/mesh';
import { curve, dye, gold, line, smooth, type Sculpt } from '../../../toon/heads/sculpt';
import { metal } from '../../heads/styles';
import { star } from './hardware';
import { ribbon, sides } from './trims';

const ink='#191328',velvet:Point=[.35,0,.09];
const mint={face:'#97DECA',shade:'#428075',gleam:'#E3FFF2',lining:'#1B3E43',trim:gold};

// A crescent with a through-cut. The two arcs share their tips but have
// different centres so the lower horn rolls out from the thicker belly.
function moon(head:Sculpt,x:number,y:number,z:number){
  const ring=(cx:number,cy:number,w:number,h:number,turn:number)=>{
    head.tube(Array.from({length:21},(_,i):Knot=>{
      const a=tau*i/20;
      return [cx+w*Math.sin(a)*Math.cos(turn),cy+h*Math.cos(a),z+w*Math.sin(a)*Math.sin(turn),.087];
    }),gold,metal,undefined,1,8);
  };
  ring(x,y,.41,.48,.36);
  ring(x+.02,y-.72,.33,.42,1.02);
  head.oval([x,y+.4,z],[.32,.28,.3],ink,velvet,14,8);
  head.oval([x,y-1.15,z],[.223,.23,.21],gold,metal,12,8);
  const point=(u:number,v:number,d:number):Point=>{
    const a=(u-.5)*4.38,b=(u-.5)*3.72;
    const dx=mix(-1.3*Math.cos(a),.435-.996*Math.cos(b),v);
    const dy=mix(1.3*Math.sin(a),1.104*Math.sin(b),v);
    return [x+.04+dx+.087*dy,y-2.31+dy-.087*dx,z+d+.021*dx];
  };
  for(const s of sides){
    head.grid(40,6,(u,v)=>{
      const h=Math.sin(v*Math.PI);
      const c=dye(gold,'#FFF8DB',.69*h*smooth(.22,.93,u));
      return {p:point(u,v,s*(.114+.088*h)),c,art:metal};
    },false,s>0);
    head.grid(40,2,(u,v)=>({p:point(u,(s+1)/2,.228*(v-.5)),c:'#B05D0C',art:metal}),false,s<0);
  }
  head.tube([[...point(.65,.21,.19),.008],[...point(.77,.23,.19),.067],
    [...point(.95,.28,.19),.003]],'#FFFBE9',line,undefined,4,6);
}

// Shape each cross-section across the fold. The band and embroidery
// follow these coordinates, including the lean toward the right shoulder.
// Centre, horizontal and vertical components of the lateral radius,
// front radius and rise at the front of each ring.
const crown=[
  [-.69,4.18,-1.09,6.21,1.86,6.82,1.46],
  [-1.58,6.62,-1.21,5.55,2.06,5.99,1.19],
  [-2.91,9.41,-1.41,4.78,2.41,4.74,.83],
  [-5.79,11.67,-1.46,2.95,2.99,3.63,.45],
  [-8.81,13.53,-1.37,1.28,2.88,2.85,.24],
  [-11.52,14.27,-1.29,-.45,2.21,2.09,.12],
  [-13.3,13.13,-1.14,-1.37,1.15,1.61,.11],
  [-14.76,11.04,-.88,-.84,1.02,1.18,.07],
  [-17.41,10.13,-.69,-.48,.89,.94,.05],
  [-18.35,8.53,-.25,-.61,.31,.49,.03],
  [-19.26,6.51,.07,-.26,.09,.239,.01],
];
function cone(a:number,t:number,d=0):Point{
  const [x,y,z,w,h,r,rise]=curve(crown,t/10);
  const s=Math.sin(a),c=Math.cos(a);
  const fold=.041*Math.sin(5*a+.57*t)+.034*Math.cos(8*a-.27*t);
  const k=1+fold*smooth(.1,4.5,t)+d/Math.max(.23,r);
  return [x+s*w*k,y+(s*h+c*rise)*k,z+c*r*k];
}

function felt(head:Sculpt){
  const brim=(a:number,t:number,d:number):Point=>{
    const s=Math.sin(a),c=Math.cos(a);
    const x=(4.87+12.74*t)*s-.65-1.39*t;
    const z=-1.09+(5.19+8.41*t)*c;
    const ripple=.66*Math.sin(2*a)+.52*Math.cos(3*a+.69)+.55*s;
    const rise=1.21*t*t*Math.max(0,s)**2-.81*smooth(0,-1,s)*t;
    return [x,4.69+.279*x+.224*z+t*ripple+rise+d,z];
  };
  for(const side of sides){
    head.grid(112,16,(u,v)=>{
      const a=tau*u,s=Math.sin(a),t=v+.056*Math.cos(a*4);
      const top=dye('#222049','#454783',.23+.56*t+.091*Math.sin(5*a));
      const returnInk=dye('#35204D','#8745A7',.19+.66*smooth(.2,.92,t)+.096*s);
      return {p:brim(a,v,side*.144),c:side>0?top:returnInk,art:velvet};
    },true,side>0);
  }
  head.grid(112,6,(u,v)=>{
    const c=v<.07||v>.94?ink:dye(gold,'#FFFAD7',.42*smooth(.31,.79,v));
    return {p:brim(tau*u,1+.006*Math.sin(v*Math.PI),.329*(v-.5)),c,art:metal};
  },true);
  head.grid(112,2,(u,v)=>({p:brim(tau*u,0,.287*(v-.5)),c:ink,art:velvet}),true,true);
  head.grid(112,2,(u,v)=>({p:brim(tau*u,.979+.021*v,.161),c:gold,art:metal}),true,true);
  head.grid(68,88,(u,v)=>{
    const a=tau*u,t=10*v;
    const valley=Math.cos(6*a+.77*t);
    const lip=smooth(.23,.74,Math.sin(t*4.5+a*.59))*smooth(2.7,4.4,t);
    const cloth=dye('#232049','#494C89',.49+.23*valley+.22*Math.cos(a)*Math.sin(t));
    const c=dye(cloth,'#100F31',lip*.49+.57*smooth(.02,.99,-Math.sin(a)));
    return {p:cone(a,t),c,art:velvet};
  },true);
  // Two separate folds of mint satin ride above a turned-under seam.
  const wrap=(a:number,h:number,off=0):Point=>{
    const t=.146+.84*h+.16*Math.sin(a-.46)+.063*Math.sin(2*a+h);
    return cone(a,t,off+.116+.216*Math.sin(h*Math.PI));
  };
  head.grid(80,14,(u,v)=>{
    const a=u*tau;
    const k=.54+.31*Math.sin(3.87*v+.61*Math.cos(a*3))+.094*Math.cos(2*a);
    const c=dye(dye(mint.shade,mint.face,k),mint.gleam,.22*smooth(.35,.7,v));
    return {p:wrap(a,v),c,art:velvet};
  },true);
  for(const h of [0,1]){
    head.grid(80,2,(u,v)=>({p:wrap(tau*u,h,-.246*v),c:mint.lining,art:velvet}),true,h===0);
  }
  head.grid(80,4,(u,v)=>{
    const a=tau*u,fold=.312+.12*Math.sin(2*a)+.075*Math.cos(a);
    return {p:wrap(a,fold+v*.071,.048),c:mint.shade,art:velvet};
  },true);

  // The eight-point star and fine curls are shallow relief on the cone.
  const badge=(a:number,t:number)=>(x:number,y:number,d:number)=>
    cone(a+x*.18+y*.085,t+y*.282-x*.117,.055+d*.82);
  star(head,badge(-.08,2.26),8,2.59,.17);
  star(head,badge(-.69,2.97),4,.87,.13);
  star(head,badge(.66,2.44),4,.94,.17);
  star(head,badge(-.31,3.58),8,1.05,-.12);
  star(head,badge(-.94,3.69),4,.48,-.18);
  star(head,badge(.23,3.12),4,.439,.11);
  for(const s of sides){
    const em=badge(.81*s,1.66);
    const gild=(x:number,y:number)=>em(x,y,.074);
    head.stroke([[-1.87,-.71,.01],[-1.14,-.39,.093],[-.33,-.32,.078],
      [.42,.29,.091],[.31,.71,.102],[-.12,.65,.063],[-.21,.18,.013]],gild,gold,metal);
    head.stroke([[-.46,.46,.01],[.03,-.08,.075],[.83,-.21,.066],[1.32,.23,.011]],gild,gold,metal);
    star(head,em,4,.59,.13);
    star(head,badge(s*1.31,2.53),8,1.47,.15);
    star(head,badge(s*2.32,2.07),4,1.06,.31);
  }
  star(head,badge(Math.PI,2.84),8,1.35,-.21);
  moon(head,-19.26,6.14,.07);
}

function bow(head:Sculpt,tails:Sculpt){
  // Pinch the centre of a broad folded loop. Its open outer edge shows
  // the dark lining from the wearer's right, just above the trailing ends.
  const fold=(a:number,t:number,d:number):Point=>{
    const s=Math.sin(a),c=Math.cos(a);
    const wide=.46+1.71*Math.sin(1.82*t)+d;
    const tuck=.44*Math.exp(-17*s*s)*Math.sin(3*t+.14);
    return [-6.29-4.24*t+.29*s+.62*s**4*t,
      5.14+.53*t+s*wide,2.76-.89*t+c*(.439+.79*t-tuck+d)];
  };
  for(const side of sides){
    head.grid(40,22,(u,t)=>{
      const a=tau*u,h=Math.sin(a),pinch=Math.exp(-14*h*h)*Math.sin(3*t+.31);
      const c=dye(mint.face,mint.gleam,.069+.38*smooth(.16,.83,h));
      return {p:fold(a,t,.073*side),c:side>0?dye(c,mint.shade,pinch):mint.shade,art:velvet};
    },true,side<0);
  }
  head.grid(40,2,(u,v)=>({p:fold(tau*u,1,.15*(v-.5)),c:mint.lining,art:velvet}),true,true);
  head.oval([-6.55,5.08,2.51],[.96,1.27,.94],mint.shade,velvet,18,12);
  head.oval([-6.47,5.17,2.81],[.89,1.23,.99],mint.face,velvet,18,12);
  head.tube([[-6.91,4.29,3.42,.019],[-6.97,5.05,3.67,.116],
    [-6.66,6.12,3.37,.034]],mint.gleam,line,undefined,4,8);
  // Fan over the right rim, fold under it, then trail behind the ear.
  // Even on the steep right profile the ends sit behind the glasses.
  const normal:Point=[-.27,1,-.22];
  ribbon(tails,[[-6.63,4.79,2.91,.54],[-9.41,3.85,1.21,1.08],[-12.94,2.54,-1.63,1.29],
    [-16.97,1.35,-3.49,1.32],[-19.61,-.38,-4.7,1.24],[-21.06,-1.93,-6.17,1.22],
    [-21.21,-4.03,-8.71,1.12]],mint,.87,.48,normal);
  ribbon(tails,[[-6.59,4.83,3.06,.57],[-9.36,4.23,3.56,1.26],[-12.72,3.38,3.61,1.55],
    [-15.93,2.44,2.57,1.49],[-18.86,.93,1.09,1.46],[-20.46,-.64,-.86,1.53],
    [-20.61,-2.48,-3.16,1.5],[-19.29,-4.37,-5.49,1.41],[-16.34,-5.97,-6.49,1.39]],mint,.77,1.13,normal);
  ribbon(tails,[[-6.71,4.68,2.77,.51],[-9.71,3.89,2.58,1.03],[-12.91,2.95,1.1,1.28],
    [-16.54,1.73,-1.26,1.49],[-19.17,.13,-2.86,1.39],[-20.41,-1.9,-4.87,1.26],
    [-20.11,-4.13,-7.89,1.26],[-18.52,-6.74,-10.69,1.34]],mint,-.14,1.11,normal);
}

export function witchHat(head:Sculpt,tails:Sculpt){
  felt(head);
  bow(head,tails);
}
