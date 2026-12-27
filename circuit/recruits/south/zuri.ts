import { add, cross, dot, scale, tau, unit, type Knot, type Point } from '../../../toon/heads/mesh';
import { dye, loft, pointOn, smooth, type Sculpt } from '../../../toon/heads/sculpt';
import { hoops, lock, roots, type Hair } from '../../heads/styles';
import type { Style } from '../style';
import { headband } from './band';

const plum:Hair={
  base:'#38202B',light:'#533039',return:'#24151D',edge:'#170F18',
  tip:'#A71A39',glint:'#F08190',gloss:.136
};
const berry:Hair={...plum,base:'#671732',light:'#A62041',tip:'#E62950',glint:'#FF8597'};
const cherry:Hair={...berry,light:'#BF1F42',tip:'#F23861'};

export const zuri:Style=({head,loose})=>{
  roots(head,plum,c=>-.89+(c>0?3.612:3.124)*c,.538);
  headband(head,(c,x)=>-.211+3.027*c+.119*x,1.962,.174,'#8D7D86','#FFF9F3');
  hoops(head,.741,1.082,-4.04);
  const outer=loose('crest');
  // A dense, scalloped foundation under the large rolled ends. The front
  // half rises well clear of the band while the rear curls under the nape.
  const crown=(a:number,b:number,r:number):Point=>{
    const ring=Math.cos(b),x=Math.sin(a)*ring,z=Math.cos(a)*ring,y=Math.sin(b);
    const front=smooth(.084,.846,Math.cos(a));
    const shelf=front*smooth(.407,-.587,y);
    const side=smooth(.523,.942,Math.abs(Math.sin(a)));
    const low=side*smooth(.313,-.45,y);
    return [(8.816+.991*low+r)*x,4.349+(6.711+r)*y+shelf*3.844-.821*low,
      -2.739+(7.468+r)*z-shelf*1.091];
  };
  head.grid(96,48,(u,v)=>{
    const a=tau*u,b=(v-.5)*3.141;
    const [x,y,z]=crown(a,b,0);
    const curls=Math.sin(x*2.146+.656*y)*Math.cos(y*1.77+z*.94)*Math.sin(z*1.783+x);
    const ink=dye(plum.return,plum.base,.576+.379*curls);
    return {p:crown(a,b,.394*curls),c:dye(ink,berry.base,.651*v),art:[.32,0,.114]};
  },true);
  for(const [j,[elevation,count]] of [[-1.067,12],[-.743,16],[-.343,17],[.064,19],
    [.495,16],[.867,13],[1.224,8],[1.511,2]].entries()){
    for(let i=0;i<count;i++){
      const seed=i*3.914+j*5.127+.583,tilt=Math.sin(seed),d=Math.cos(2.418*seed);
      const a=tau*(i+(j%2)*.547+.167*tilt)/count;
      const b=elevation+.116*d+.089*Math.sin(3.91*a+.971*j);
      const x=Math.sin(a),z=Math.cos(a),face=smooth(.119,.778,z);
      if(j<2&&z>.301)continue;
      if(j===2&&z>.854)continue;
      const p=crown(a,b,-.439+.284*Math.sin(3.47*a+2.01*j));
      const n=unit([x*Math.cos(b),Math.sin(b)+face*.25,z*Math.cos(b)]);
      const across:Point=[z,0,-x],up=unit(cross(n,across));
      const side=d>-.16?1:-1;
      const r=(j<2?1.023:1.167)+.143*tilt;
      const turn=.771*Math.sin(1.741*seed)+.387*Math.sin(a+j*1.864);
      const right=add(scale(across,Math.cos(turn)),scale(up,Math.sin(turn)));
      const lift=cross(n,right);
      const point=(dx:number,dy:number,dz:number,w:number,h:number):Knot=>{
        const q=add(scale(right,r*(side*dx+.17*tilt*dy)),scale(lift,r*(dy+.143*d*dx)));
        return [...add(p,add(q,scale(n,r*dz))),r*w,r*h];
      };
      const sweep:Knot[]=[point(-.549,-.723,-.677,.158,.121),
        point(-.737,-.222,.116,1.117,.912),point(-.448,.389,.821,1.336,1.173),
        point(.081,.938,1.323,1.18,1.127),point(.816,1.127,1.817,.979,.897),
        point(1.462,.763,2.017,.644,.593),point(1.739,.193,1.969,.316,.286),
        point(1.557,-.317,1.848,.011,.011)];
      const dark=j===0||j===1&&d<.41||j<=3&&face>.586;
      const hair=dark?plum:(i+j)%3?berry:cherry;
      roll(j<2?head:outer,sweep,n,lift,hair,seed,dark);
    }
  }
  // The one loose curl at the hairline rolls down over the white band.
  const front=loose('fringe');
  for(const s of [-1,1]){
    lock(front,[[.839*s,5.219,3.113,.079],[1.651*s,5.467,4.427,1.091,.896],
      [2.74*s,5.033,4.71,1.262,.914],[3.765*s,4.303,4.096,1.097,.724],
      [4.684*s,3.997,3.303,.761,.49],[5.376*s,4.297,2.881,.362,.247],
      [5.567*s,5.057,2.431,.011]],plum,{axis:[s*.418,.139,1],fire:.691,light:[.459,.143]});
  }
  lock(front,[[-.996,6.721,2.863,.119],[-.468,6.019,4.534,1.31,.919],
    [.43,5.708,5.49,1.34,.93],[1.036,4.857,5.676,1.151,.721],
    [1.141,3.756,5.927,.74,.512],[.764,3.024,6.073,.417,.31],
    [.129,2.817,6.136,.224,.169],[-.354,3.086,6.011,.008]],plum,
  {light:[.383,.144,-.033],gleam:[.363],twist:.341});
};

function roll(part:Sculpt,sweep:Knot[],axis:Point,up:Point,hair:Hair,seed:number,dark:boolean) {
  // The pink dye follows the whole curve, including its underside. The
  // dark rolled return and the broken fleck cross on opposite diagonals.
  const frames=loft(sweep,add(axis,scale(up,.437)),28),phase=Math.sin(seed);
  part.grid(12,28,(u,t,_i,j)=>{
    const f=frames[j],a=u*tau;
    const normal=add(scale(f.w,Math.sin(a)),scale(f.n,Math.cos(a)));
    const facing=dot(normal,axis),lift=dot(normal,up);
    const leaf=smooth(.273+.124*phase,.661+.096*phase,t+.174*lift-.097*Math.cos(a));
    const key=.17+.826*smooth(-.614,.871,.674*normal[1]+.438*facing+.136*lift);
    const stem=dye(plum.return,plum.light,key*.777);
    const red=dye(hair.base,hair.tip,key);
    const c=dye(stem,red,leaf*(dark?.611:1));
    const cut=smooth(-.321,-.862,facing)*.667;
    const flash=smooth(.809,.98,lift)*smooth(.138,.561,t)*smooth(.817,.581,t)*.247;
    return {p:pointOn(f,a),c:dye(dye(c,hair.edge,cut),hair.glint,flash),art:[.251,0,.16]};
  },true);
}
