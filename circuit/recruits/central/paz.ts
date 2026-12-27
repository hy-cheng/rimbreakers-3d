import { reflect } from '../../../toon/heads/mane';
import { tau, type Knot, type Point } from '../../../toon/heads/mesh';
import { dye, gold, line, smooth, type Sculpt } from '../../../toon/heads/sculpt';
import { hoops, lock, metal, roots, type Hair } from '../../heads/styles';
import type {Style} from '../style';
import { shear } from './blunt';
import { sides } from './trims';

const liquorice:Hair={
  base:'#242029',light:'#463844',return:'#151119',edge:'#0F0A14',
  tip:'#302534',glint:'#AD9198',gloss:.14,
};
const ivory:Hair={
  base:'#FFF4EF',light:'#FFFDFA',return:'#CCB7B1',edge:'#847272',
  tip:'#FFEAE4',glint:'#FFFFFF',gloss:.19,
};

function sunglasses(head:Sculpt){
  const power=(v:number)=>Math.sign(v)*Math.abs(v)**.63;
  for(const s of sides){
    const glass=(u:number,v:number,d:number):Point=>{
      const x=2.23+1.96*u*(1+.116*v);
      return [s*x,7.56+1.134*v+.21*u+d*.57,5.02-.075*x*x-.693*v+d];
    };
    const rim=(a:number,d=0):Point=>glass(power(Math.sin(a)),power(Math.cos(a)),d);
    head.grid(48,9,(u,v)=>{
      const h=power(Math.sin(tau*u))*v,k=power(Math.cos(tau*u))*v;
      const band=smooth(.4,.37,Math.abs(h-.36*k+.26));
      const c=dye('#16131D','#43323C',.33+.34*band+.21*k);
      return {p:glass(h,k,.059*(1-v)),c,art:[.67,0,.18]};
    },true,s<0);
    head.grid(48,2,(u,v)=>({
      p:glass(power(Math.sin(tau*u))*v,power(Math.cos(tau*u))*v,-.06),c:'#19131D',art:metal,
    }),true,s>0);
    const border=(offset:number,r:number,c:string)=>{
      const path:Knot[]=Array.from({length:41},(_,i)=>[...rim(i*tau/40,offset),r]);
      head.tube(path,c,metal,undefined,1,10);
    };
    border(0,.242,'#975317');
    border(.064,.207,gold);
    for(const a of [-.73,.66,2.81]){
      head.tube([[...rim(a,.24),.007],[...rim(a+.192,.24),.069],
        [...rim(a+.611,.24),.012]],'#FFFAD7',line,undefined,3,7);
    }
    const gleam=(x:number,y:number)=>glass(x,y,.106);
    head.stroke([[-.79,.27,.004],[-.56,.47,.119],[-.29,.59,.012]],
      (x,y)=>gleam(s*x,y),'#FFFCF8');
    head.oval(gleam(-s*.19,.62),[.1,.046,.068],'#FAEFF1',line,10,6);
    const arm:Knot[]=[[...rim(1.19),.18],[4.87*s,6.43,2.68,.234],
      [5.35*s,4.29,.84,.24],[5.49*s,2.16,-.28,.193],[5.22*s,.37,-1.11,.095]];
    head.tube(arm,'#6A2F1B',metal,undefined,4,8);
    head.tube(arm.map(([x,y,z,w])=>[x+.041*s,y,z+.046,w*.9]),gold,metal,undefined,4,8);
  }
  head.tube([[-.37,7.71,4.85,.18],[-.24,7.88,4.93,.239],[0,7.91,4.95,.261],
    [.24,7.88,4.93,.239],[.37,7.71,4.85,.18]],gold,metal,undefined,4,9);
}

export const paz:Style=({head,loose})=>{
  const bob=loose('bob'),front=loose('fringe');
  roots(head,liquorice,c=>-1.22+(c>0?3.41:3.22)*c,.58);
  hoops(head,.72,1.14);
  // The bell widens towards its cut end. Shorter front corners expose
  // both hoops while the tightly packed lower sections cover the nape.
  for(let i=-8;i<=8;i++){
    const a=i*.198,x=Math.sin(a),z=-Math.cos(a),f=Math.abs(x);
    const lean=Math.cos(i*2.34),flare=.24*Math.sin(i*2.39);
    const end=-9.57+1.35*f+flare;
    const axis:Point=[x,.16,z];
    // Only the raised folds catch the broken reflection across the back.
    const gleam=i===-4?.58:i===0?.67:i===3?.51:.18;
    const rise=gleam>.2?.19:0;
    shear(bob,[[.23*x,7.16,1.18+.61*z,.37,.24],[2.98*x,6.34,4.26*z-.44,1.31,.67],
      [(4.83+rise)*x,3.71,(6.13+rise)*z-.56,1.49,.83],
      [(5.92+.41*rise)*x,.62,(6.98+.41*rise)*z-1.36,1.58,.96],
      [6.94*x,-2.91,7.02*z-2.26,1.68,.79],[7.61*x+flare,-6.19,7.32*z-2.73,1.61,.68],
      [7.26*x+flare*.64,end+.57,7.03*z-2.48,1.34,.55],
      [7.16*x+flare*.27,end,6.96*z-2.29,1.13,.33]],axis,liquorice,.09*lean,.266+.045*lean,gleam);
  }
  for(const s of sides){
    shear(bob,reflect([[.16,6.96,1.23,.27,.2],[3.14,6.31,1.74,1.3,.56],
      [4.94,3.68,1.51,1.65,.91],[5.74,1.09,.88,1.32,.86],[5.91,-1.09,-.44,1.13,.91],
      [6.14,-4.13,-1.22,1.14,.84],[6.33,-7.16,-1.36,1.09,.63],
      [5.81,-8.13,-1.38,.91,.49]],s),[s,.16,.19],liquorice,.09*s,.28,.33);
    lock(bob,reflect([[3.34,5.86,1.04,.041],[5.19,3.73,.77,.26,.18],
      [6.37,-.17,-.47,.38,.22],[7.58,-3.31,-1.13,.33,.19],
      [7.84,-6.29,-1.36,.18,.12],[7.19,-7.97,-1.61,.009]],s),
      liquorice,{axis:[s,.12,.18],thin:true,light:[.26,.078]});
    lock(head,reflect([[1.41,5.41,2.91,.37],[3.76,4.36,3.01,1.47,.69],
      [4.79,2.16,2.41,1.22,.66],[5.01,.031,1.14,.97,.67],
      [4.53,-1.76,.54,.008]],s),liquorice,{axis:[s*.61,.21,.78],light:[.36,.13],gleam:[.26]});
  }
  // The underside of the fringe connects the blunt ends through a turn.
  front.grid(56,12,(u,v)=>{
    const a=(u-.5)*2.51,k=1-.14*v*v;
    const y=.76-.37*a*a+3.72*v+.041*Math.sin(15*a);
    return {p:[5.23*Math.sin(a)*k,y,6.01*Math.cos(a)*k],
      c:dye(liquorice.edge,liquorice.base,v),art:[.27,0,.09]};
  });
  for(let i=-3;i<=3;i++){
    const t=i/3,x=Math.sin(1.1*t),z=Math.cos(1.1*t),w=1.06+.055*Math.cos(i*3.1);
    shear(front,[[.18*x,6.97,1.31,.44,.36],[2.29*x,6.78,3.16*z+1.01,1.1,.61],
      [3.99*x,5.28,4.41*z+.88,1.23,.69],[4.81*x,3.37,5.58*z+.34,1.2,.65],
      [5.36*x,1.98,6.23*z+.08,1.07,.54],[5.41*x,.93-.41*t*t,6.29*z+.07,w,.33],
      [5.34*x,.59-.55*t*t+.084*Math.cos(4*i),6.21*z+.09,w*.96,.16]],
      [x,.12,z],liquorice,.077*t,.47+.026*Math.cos(i),.21);
  }
  // The pale section is on her own right. Its lower edge is a separate
  // chisel cut, long enough to frame the jaw below the black fringe.
  shear(front,[[-1.38,6.54,2.28,.26,.19],[-2.69,6.09,3.96,.82,.48],
    [-3.8,4.36,4.63,1.13,.61],[-4.48,2.45,4.42,1.18,.61],
    [-4.61,-.39,3.86,1.11,.59],[-4.58,-3.01,3.61,1.09,.53],
    [-4.23,-5.67,3.49,1.03,.46],[-3.63,-7.76,3.28,.98,.35]],
    [-.58,.15,1],ivory,-.26,.34,.82);
  lock(front,[[-3.01,5.29,4.19,.02],[-4.19,3.26,4.93,.19,.11],
    [-4.92,.98,4.38,.19,.12],[-5.13,-2.04,4,.18,.09],
    [-4.81,-4.93,3.69,.11],[-4.01,-7.92,3.39,.01]],ivory,
    {axis:[-.41,.07,1],thin:true,light:[.24,.164]});
  sunglasses(head);
};
