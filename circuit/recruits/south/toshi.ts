import { reflect } from '../../../toon/heads/mane';
import { add, lerp, mix, scale, tau, type Knot, type Point } from '../../../toon/heads/mesh';
import { dye, loft, smooth, type Sculpt } from '../../../toon/heads/sculpt';
import { lock, metal, roots, type Hair } from '../../heads/styles';
import type { Style } from '../style';
import { headband } from './band';
import { receding } from './scalp';

const sable:Hair={
  base:'#292630',light:'#4A4146',return:'#18151D',edge:'#100F17',
  glint:'#998688',tip:'#5A5052',gloss:.144
};
const claret='#812F3F',silk='#AE5257',shade='#471326',welt='#2A1420',ivory='#FADDD1';

export const toshi:Style=({head,loose,form})=>{
  receding(head,form,sable,.986,4.312);
  roots(head,sable,(c,a)=>-1.39+(c>0?7.214*c**.824:2.891*c)+.143*Math.sin(3*a),.319);
  const comb=loose('crest'),ends=loose('bob');
  for(let i=-4;i<=4;i++){
    const a=i*.367,x=Math.sin(a),z=-Math.cos(a),d=Math.cos(i*4.336+.137);
    lock(head,[[x*2.733-.83,5.318,z*3.861-.264,.273],
      [x*4.126,3.483,z*5.427-.571,1.128,.529],
      [x*4.763,.914,z*6.058-.584,1.296,.591],
      [x*4.947,-1.671,z*6.002-.731,1.489,.721],
      [x*4.327,-3.632,z*5.514-.734,1.058,.522],
      [x*3.731+.397*d,-4.873+.361*d,z*4.783-.943,.426,.216],
      [x*4.033+.459*d,-5.551+.517*d,z*4.249-1.719,.017]],sable,
    {axis:[x,.151,z],thin:true,twist:.47*d,light:[.25,.127],gleam:[.543]});
  }
  // A few wiry comb-over lengths span the crown. Keep the receding
  // forehead visible between them and the knotted office tie.
  for(let i=0;i<5;i++){
    const u=i/4,w=.097+.584*Math.sin(u*Math.PI),z=3.149-4.016*u;
    lock(head,[[-4.303,2.379,z*.541,.074],[-3.552,4.24,z*.816,w*.85,w*.437],
      [-1.626,5.287+1.131*u,z,w,w*.589],[.347,5.927+1.099*u,z-.416,w,w*.637],
      [2.527,5.313+.746*u,z-.511,w*.941,w*.54],
      [4.036,3.844,z-.941,w*.774,w*.482],[4.774,1.317,z-1.241,.024]],
    sable,{axis:[.041,.9,1],light:[.387,.074,.038],thin:i%2===0,gleam:[.533]});
  }
  for(let i=0;i<2;i++){
    const lift=i*.561;
    lock(comb,[[-2.917,4.087,2.897,.016],[-2.471,5.181,2.862,.097,.075],
      [-1.493,6.321+lift,2.549,.115,.071],[.431,6.768+lift,1.917,.081,.06],
      [2.382,6.131+.52*lift,1.353,.046],[3.79,4.446,1.188,.008]],sable,
    {axis:[0,.867,1],thin:true,light:i===1?[.527,.116]:undefined});
  }
  lock(comb,[[-3.542,3.836,2.717,.013],[-3.426,4.931,2.641,.071],
    [-3.94,5.416,2.486,.064],[-4.131,6.08,2.083,.047],[-3.918,6.691,1.821,.006]],sable,{thin:true});
  for(const s of [-1,1]){
    lock(head,reflect([[3.048,4.219,2.856,.17],[4.277,2.644,2.689,.723,.421],
      [4.634,.413,2.117,.782,.469],[4.548,-1.274,1.748,.712,.387],
      [4.378,-2.657,1.521,.418,.241],[3.98,-3.56,1.847,.017]],s),
    sable,{axis:[s,.196,.484],thin:true});
    lock(comb,reflect([[2.862,4.723,2.976,.082],[4.446,3.566,2.335,.281,.173],
      [5.112,2.314,1.746,.206,.128],[5.301,1.428,1.069,.119],
      [5.241,.283,.394,.079],[5.053,-.109,.103,.007]],s),sable,{thin:true});
  }
  readers(head);
  const band=headband(head,(c,x)=>.696+1.593*c-.104*x,1.961,c=>.221+.557*smooth(.81,-.127,c),shade,claret);
  for(let i=0;i<14;i++){
    head.grid(3,12,(u,v)=>{
      const a=tau*(i+.62)/14+.361*(v-.5)+.025*(2*u-1);
      return {p:band(a,mix(.044,.956,v),.034),c:dye('#B38383',ivory,v),art:[.48,0,.091]};
    });
  }
  // The broad diamond point hangs on his left. A short second blade
  // folds behind it and swings away from the ear.
  tieTail(ends,[[5.211,.741,1.126,.294,.169],[6.121,.272,.826,.641,.221],
    [6.849,-1.542,.596,.917,.263],[7.079,-4.146,.619,1.176,.231],
    [7.326,-6.567,.394,1.387,.209],[7.497,-9.966,-.604,1.568,.244],
    [7.628,-12.171,-1.683,1.516,.228],[7.584,-13.984,-2.353,.026,.043]],5);
  tieTail(ends,[[5.247,.677,.828,.21,.134],[6.914,1.238,.498,.862,.249],
    [8.469,.836,-.383,1.037,.346],[9.873,-.387,-1.668,1.107,.278],
    [10.676,-2.051,-3.126,1.041,.243],[10.926,-3.991,-4.882,.011,.028]],3);
  head.oval([5.619,.904,1.024],[.891,1.271,.891],shade,[.24,0,.12],22,14);
  head.tube([[5.126,1.892,.783,.382],[5.707,1.371,1.513,.517,.449],
    [5.914,.712,1.711,.396,.319],[5.691,-.104,1.466,.266],
    [5.303,-.269,1.128,.072]],claret,[.26,0,.126]);
  head.tube([[5.289,1.865,1.233,.017],[5.741,1.514,1.903,.091],
    [6.028,.839,1.928,.049],[5.934,.36,1.849,.009]],silk,[.49,0,.169]);
};

function readers(head:Sculpt) {
  // Shallow rectangular rims roll back towards the hinges. A flat lens
  // would project well past the far eye in the signed three-quarter view.
  const acetate='#402B2B',bronze='#967668';
  const round=(n:number)=>Math.sign(n)*Math.abs(n)**.529;
  const depth=(x:number)=>5.682-.046*x*x-.362*Math.max(0,x-2.15)**2;
  for(const s of [-1,1]){
    const lens=(a:number,d=0):Point=>{
      const x=2.146+1.726*round(Math.sin(a));
      return [s*x,-2.041+1.033*round(Math.cos(a))+.063*(x-2.146),depth(x)+d];
    };
    head.tube(Array.from({length:45},(_,i)=>[...lens(i*tau/44),.093]),acetate,metal,undefined,2,8);
    for(const a of [-1.063,.355,2.68]){
      head.tube([[...lens(a,.097),.005],[...lens(a+.197,.097),.034],
        [...lens(a+.517,.098),.004]],bronze,metal,undefined,3,6);
    }
    head.tube([[...lens(1.163),.123],[s*4.147,-1.338,3.656,.136],
      [s*4.527,-1.219,2.684,.147],[s*4.918,-1.233,1.017,.119],
      [s*5.043,-1.671,-.176,.084],[s*4.841,-2.171,-.529,.031]],acetate,metal);
    head.oval([s*3.916,-1.372,3.979],[.121,.144,.137],bronze,metal,12,7);
    head.oval([s*.443,-2.191,5.538],[.108,.183,.167],bronze,metal,12,7);
  }
  head.tube([[-.468,-1.819,5.687,.114],[-.257,-1.659,5.721,.116],
    [0,-1.636,5.747,.107],[.257,-1.659,5.721,.116],[.468,-1.819,5.687,.114]],acetate,metal);
}

function tieTail(part:Sculpt,path:Knot[],count:number) {
  const rows=8*(path.length-1),frames=loft(path,[0,0,1],rows);
  const on=(u:number,t:number,side:number,d=0)=>{
    const k=Math.min(rows-1,Math.floor(rows*t));
    const p=(j:number)=>{
      const f=frames[j],h=2*u-1;
      const fold=.074*Math.sin(7*u+.94*t)+.121*(1-t)*Math.sin(16*u-2*t);
      const y=fold+side*(f.depth*(1-.717*h*h)+d);
      return add(f.p,add(scale(f.w,f.width*h),scale(f.n,y)));
    };
    return lerp(p(k),p(k+1),rows*t-k);
  };
  for(const s of [-1,1]){
    part.grid(16,rows,(u,v)=>{
      const face=dye(shade,claret,.642+.31*Math.sin(7.4*u+.5*v)+.251*v);
      const c=dye(welt,face,smooth(.004,.098,Math.min(u,1-u)));
      return {p:on(u,v,s),c,art:[.306,0,.118]};
    },false,s===-1);
    for(let k=0;k<count;k++){
      part.grid(14,2,(u,v)=>{
        const t=(k+.5+.79*(u-.5)+.067*(v-.5))/count;
        return {p:on(u,t,s,.039),c:dye('#B1787E',ivory,.32+.611*Math.sin(u*3.08)),art:[.448,0,.073]};
      },false,s===-1);
    }
  }
  for(const h of [0,1])part.grid(2,rows,(u,t)=>({p:on(h,t,2*u-1),c:welt,art:[.44,0,.055]}),false,h===1);
}
