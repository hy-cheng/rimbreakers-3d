import type {Style} from '../style';
import { metal } from '../../heads/styles';
import { mix, tau, type Knot, type Point } from '../../../toon/heads/mesh';
import { dye, gold, line, smooth, type Sculpt, type Tint } from '../../../toon/heads/sculpt';
import { clip } from './scalp';
import { aviators } from './aviators';

const twill:Point=[.264,0,.084],patent:Point=[.449,0,.738];
const navy='#222044',piping='#100F20',slate='#3B3964',white='#FFF9F1';
const brass=dye(gold,'#55211B',.874);
const rise=(a:number)=>.536+1.842*Math.cos(a);
const circle=(a:number,lift:number,push:number):Point=>[
  (5.236+push)*Math.sin(a),rise(a)+lift,-.512+(6.447+push)*Math.cos(a),
];

function crown(head:Sculpt){
  // Widen the upper cap into a peak. The planes beside the badge turn
  // sharply inwards to make the two folds along the structured band.
  const rows:[number,number,number,number,Tint][]=[
    [1.583,4.93,5.812,1.763,piping],[1.716,5.273,6.379,1.881,navy],
    [1.982,5.519,6.576,2.307,'#1E1B37'],[2.276,5.983,6.799,2.677,navy],
    [2.862,6.478,7.043,3.142,navy],[3.791,6.991,7.267,3.431,'#29264A'],
    [4.797,7.218,7.377,3.542,'#2F2D50'],[5.736,7.22,7.41,3.394,'#323158'],
    [6.293,7.09,7.266,3.284,'#36345E'],[6.647,6.899,7.017,3.183,'#403F69'],
    [6.771,6.831,6.936,3.142,'#555984'],[6.842,6.766,6.883,3.104,piping],
    [6.965,6.664,6.761,3.041,slate],[7.512,5.677,5.804,2.427,'#393964'],
    [7.912,4.102,4.317,1.761,'#363660'],[8.173,2.13,2.266,.783,'#37365E'],
    [8.21,.003,.003,0,slate],
  ];
  head.grid(144,rows.length-1,(u,v,_i,j)=>{
    const [height,rx,rz,tilt,tone]=rows[j],a=tau*(u-.5),c=Math.cos(a),s=Math.sin(a);
    const crease=(.5+.5*Math.cos(6*a+.047*Math.sin(a*3)))**71;
    const tuck=Math.exp(-(((Math.abs(a)-.981-.237*v)/.109)**2))*smooth(.626,.128,v);
    const turn=.587*smooth(.723,.11,v)*smooth(.104,.34,Math.abs(s));
    const fold=.241*tuck+.071*crease+.103*turn;
    const r=v>.953?0:fold;
    const p:Point=[s*(rx-r),height+tilt*c-.142*fold,-.534+c*(rz-r)];
    const shade=.369*crease+.673*tuck+turn;
    return {p,c:dye(tone,piping,shade),art:twill};
  },true);
  const band:[number,number,Tint][]=[
    [.117,-.72,piping],[-.04,-.034,piping],[-.023,.169,piping],[.064,.227,navy],
    [.191,.263,'#313152'],[.59,.283,navy],[1.29,.273,navy],[1.701,.221,slate],
    [1.779,.181,piping],[1.843,.074,piping],[1.792,-.417,piping],
  ];
  head.grid(128,band.length-1,(u,_v,_i,j)=>{
    const a=tau*u,[h,r,c]=band[j];
    return {p:circle(a,h,r),c,art:twill};
  },true);
}

function peak(head:Sculpt){
  // A double-thickness curved brim with a rounded patent leather lip.
  const at=(u:number,v:number,d:number):Point=>{
    const a=u*1.352,b=Math.cos(u*Math.PI*.5),x=(5.106+.489*v)*Math.sin(a);
    const z=-.497+6.628*Math.cos(a)+(2.749+.497*b)*b**.61*v;
    const y=rise(a)+.186-.779*v*b+.216*Math.sin(v*Math.PI)-.143*u*u;
    return [x,y+d,z];
  };
  for(const outer of [true,false]){
    head.grid(94,15,(u,v)=>{
      const x=2*u-1,p=at(x,v,outer?.016:-.279);
      const shine=smooth(.098,.057,Math.abs(x-.184+.058*v));
      const sky=.227*smooth(.273,.048,Math.abs(x+.49-.264*v));
      const c=dye('#110F16','#686070',sky+.141*Math.sin(x*22+v*4));
      return {p,c:outer?dye(c,white,shine*.926):piping,art:patent};
    },false,outer);
  }
  head.grid(94,8,(u,v)=>{
    const x=2*u-1,p=at(x,1,mix(-.279,.016,v));
    p[2]+=.103*Math.sin(Math.PI*v);
    return {p,c:dye('#0F0C13','#564B55',smooth(.566,.931,v)),art:patent};
  });
  head.grid(94,2,(u,v)=>({
    p:at(2*u-1,.828+.027*v,.042),c:'#120E19',art:line,
  }),false,true);
}

function braid(head:Sculpt){
  const n=47,center=(t:number,h:number,d:number)=>circle(mix(-1.403,1.403,t),.81+.181*Math.cos((t-.5)*Math.PI)+h,.423+d);
  const back:Knot[]=Array.from({length:n},(_,i)=>[...center(i/(n-1),0,-.072),.379,.162]);
  head.tube(back,brass,metal,undefined,2,11);
  for(const s of [-1,1]){
    const wire:Knot[]=Array.from({length:151},(_,i)=>{
      const t=i/150,a=tau*t*13.571;
      return [...center(t,s*.163*Math.sin(a),.063+s*.117*Math.cos(a)),.179];
    });
    head.tube(wire,gold,metal,undefined,2,8);
    const p=circle(s*1.399,.851,.413);
    head.oval(p,[.289,.518,.443],brass,metal,20,10);
    head.oval([p[0]+.126*s,p[1]+.026,p[2]+.063],[.272,.444,.384],gold,metal,20,10);
    head.oval([p[0]+.327*s,p[1]+.218,p[2]+.194],[.071,.117,.124],white,line,11,7);
  }
  for(let i=1;i<26;i++){
    const t=i/27,sign=i%2?-1:1;
    head.tube([[...center(t-.016,.126*sign,.253),.007],[...center(t,.211*sign,.267),.049],
      [...center(t+.015,.193*sign,.232),.006]],'#FFF7C9',line,undefined,2,6);
  }
}

function shield(head:Sculpt){
  const at=(x:number,y:number,depth:number):Point=>[
    x,7.149+y,6.852+.097*y-.061*x*x+depth,
  ];
  const outline=[[0,1.946],[.564,1.587],[1.118,1.367],[1.627,1.249],[1.499,.254],
    [1.283,-.844],[.817,-1.481],[0,-2.023],[-.817,-1.481],[-1.283,-.844],
    [-1.499,.254],[-1.627,1.249],[-1.118,1.367],[-.564,1.587]];
  const edge:[number,number,Tint][]=[[1.046,-.447,piping],[1.058,.028,brass],
    [1,.169,gold],[.932,.239,white],[.874,.241,gold],[.81,.221,brass],
    [.779,.172,gold],[.001,.33,gold]];
  head.grid(outline.length,edge.length-1,(_u,_v,i,j)=>{
    const [x,y]=outline[i],[r,d,c]=edge[j];
    const tone=dye(c,brass,.289*smooth(-.147,1.287,x-y*.316));
    return {p:at(r*x,r*y,d),c:tone,art:metal};
  },true,true);
  const facets=Array.from({length:10},(_,i)=>{
    const a=tau*i/10,r=i%2?.396:.859;
    return [r*Math.sin(a),r*Math.cos(a)-.041];
  });
  head.grid(10,2,(_u,v,i)=>{
    const [x,y]=facets[i];
    return {p:at(x,y,.143+.279*v),c:dye(brass,gold,.743*v),art:metal};
  },true,true);
  head.grid(10,2,(_u,v,i)=>{
    const [x,y]=facets[i],r=1-v;
    return {p:at(x*r,y*r,.422+.134*v),c:i%2?brass:dye(gold,white,.567),art:metal};
  },true,true);
  head.oval(at(0,-.034,.524),[.172,.163,.099],gold,metal,14,8);
}

export const len:Style=({head,form})=>{
  clip(head,form,(a,c)=>c>0?-1.469+4.227*c-2.35*Math.exp(-(((Math.abs(a)-1.202)/.224)**2)):
    -1.469+3.203*c,'#BF7443','#914424','#6A3528',.136,5.166);
  crown(head);
  peak(head);
  braid(head);
  shield(head);
  aviators(head,'len');
};
