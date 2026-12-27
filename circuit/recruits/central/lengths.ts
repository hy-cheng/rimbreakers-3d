import { tau, type Knot, type Point } from '../../../toon/heads/mesh';
import { curve, dye, smooth, type Sculpt } from '../../../toon/heads/sculpt';
import { lock, type Hair } from '../../heads/styles';

type Section=[x:number,y:number,z:number,radius:number,depth:number,bow:number];

// The inner mass curves round the shoulders. Front, edge and rear locks
// can share a section while lifting away from it by different amounts.
export function lengths(part:Sculpt,hair:Hair,cuts:Section[]){
  const sections=Array.from({length:(cuts.length-1)*5+1},(_,j)=>curve(cuts,j/((cuts.length-1)*5)));
  const place=([x,y,z,r,d,bow]:number[],a:number,push:number):Point=>{
    const h=Math.sin(a),c=Math.cos(a);
    return [x+h*(r+push),y,z+bow*h*h-c*(d+push)];
  };
  part.grid(80,sections.length-1,(u,v,_i,j)=>{
    const a=tau*u,k=Math.cos(a);
    const wave=.19*Math.sin(29*a+v*6.87)+.11*Math.cos(15*a-3.61*v);
    const mid=dye(hair.return,hair.base,.49+.29*k+wave);
    const c=dye(mid,hair.light,.16+.12*Math.sin(5*a-v*9.46));
    return {p:place(sections[j],a,.32*wave*Math.sin(v*Math.PI)),c,art:[.19,0,hair.gloss]};
  },true);
  return (a:number,t:number,push=0)=>place(curve(cuts,t),a,push);
}

// Start beneath the fixed crown, crest over the nape and taper into a
// moving fold. The entire reflection travels on the same drape as the tip.
export function napeSweep(part:Sculpt,at:ReturnType<typeof lengths>,hair:Hair,
  angle:number,bend:number,width:number,reach:number,lift:number){
  const arc=(a:number,r:number,y:number,d:number,z:number,w:number,h:number):Knot=>
    [r*Math.sin(a),y,z-d*Math.cos(a),width*w,h];
  const fold=(a:number,t:number,r:number,w:number,d:number):Knot=>
    [...at(a,t,r),width*w,d];
  const a=angle,b=bend;
  const path=[
    arc(a-b,3.06,4.51,3.84,-1.57,.09,.04),
    arc(a-.81*b,5.69+.48*lift,2.45+1.9*lift,7.05,-.95-.32*lift,.48,.32),
    arc(a-.43*b,6.39+.73*lift,.37+2.4*lift,7.57,-1.35-.6*lift,.84,.42),
    arc(a,6.68+.43*lift,-2.32+2.15*lift,6.82,-2.85-.31*lift,1,.49),
    arc(a+.29*b,6.94,-4.87,5.84,-4.51,.92,.44),
    fold(a+.46*b,.302,1.39,.84,.4),
    fold(a+.62*b,.406,1.51,.71,.35),
    fold(a+.34*b,.437+.31*reach,1.43,.47,.24),
    fold(a-.13*b,.491+.64*reach,1.33,.24,.16),
    fold(a-.61*b,.55+reach,1.04,.008,.008),
  ];
  lock(part,path,hair,{axis:[Math.sin(a),.28,-Math.cos(a)],twist:-.49*b,edge:.59,
    light:[.25-.064*lift,.052,.017],gleam:[.58],fire:t=>.61*smooth(.335,.055,t)});
}
