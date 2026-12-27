import { reflect } from '../../../toon/heads/mane';
import { type Knot, type Point } from '../../../toon/heads/mesh';
import { smooth, type Sculpt } from '../../../toon/heads/sculpt';
import { hoops, lock, roots, type Hair } from '../../heads/styles';
import type {Style} from '../style';
import { lengths, napeSweep } from './lengths';
import { sides } from './trims';

const iris:Hair={
  base:'#A2B3EE',light:'#D4DFFF',return:'#6977B2',edge:'#39416A',
  glint:'#FDFDFF',tip:'#E4EAFF',gloss:.23,
};
const glaze:Hair={...iris,base:'#BBC9FF',light:'#E0EAFF',return:'#8596D1'};
const blue:Hair={...iris,base:'#8494CF',light:'#B5C3F7',return:'#515E91'};
const indigo:Hair={...blue,base:'#56649C',light:'#8797CE',return:'#36426C',edge:'#272F53'};

function curtain(part:Sculpt){
  // Keep the back straight and the edge close to the shoulder before
  // bending the ends in. The longest ends sit just below her waistband.
  const at=lengths(part,blue,[
    [0,3.14,-3.41,3.18,1.34,.49],[0,-.26,-4.77,5.06,2.13,1.87],
    [.11,-4.86,-5.83,6.02,2.49,2.16],[.21,-10.76,-8.01,6.89,2.63,1.81],
    [.11,-16.99,-10.42,8.16,2.63,1.76],[.04,-23.43,-12.31,9.21,2.49,2.08],
    [.02,-28.93,-13.84,10.26,2.32,2.19],[-.06,-32.29,-14.47,10.17,2.33,2.38],
    [-.01,-34.21,-14.21,9.46,2.11,2.31],[.01,-35.13,-13.94,6.93,1.17,1.41],
    [0,-35.48,-13.48,.03,.03,.01],
  ]);
  // Long narrow outer locks, each with a slight roll. The darker lining
  // shows at the bottom and at the temples as the outer locks lift.
  for(let i=-7;i<=7;i++){
    const t=i/7,a=t*1.46,v=Math.cos(2.83*i+.37),j=Math.sin(i*2.47+.21);
    const x=Math.sin(a),z=-Math.cos(a),width=1.66+.49*v;
    const sweep=(k:number,r:number,w:number,d:number,b:number,y=0):Knot=>{
      const p=at(a+b,k,r);
      return [p[0],p[1]+y,p[2],w,d];
    };
    const h=.067*j;
    const path=[
      sweep(.018,-.14,.14,.11,.13*t),sweep(.112+.031*v,-.14+.13*j,.84,.56,.02*t+h),
      sweep(.207+.047*v,.13+.34*j,1.16+.25*v,.69,h),sweep(.321+.061*v,.39,1.27+.31*v,.84,-h),
      sweep(.45,.46,1.43+.4*v,.83,-.024*t-h),sweep(.581,.39,width,.87,-.04*t),
      sweep(.73,.43,width+.11,.93,-.027*t+h),sweep(.829,.41,width,.81,h,.29*v),
      sweep(.898,.29,1.19,.58,.04*t+h,.33*v),sweep(.923,-.21,.76,.48,.064*t,.27*v),
      sweep(.943,-.91,.009,.009,.082*t,.36+.24*v),
    ];
    lock(part,path,i%4===0?glaze:i%3===1?blue:iris,{axis:[x,.09,z],
      twist:.19*v,light:[.39+.019*v,.066,.021],edge:.76,thin:i%2===0,
      gleam:[.53],fire:t=>.41*smooth(.31,.07,t)});
  }
  napeSweep(part,at,glaze,-1.13,-.13,.63,.19,.23);
  napeSweep(part,at,iris,-.71,-.22,1.06,.11,-.38);
  napeSweep(part,at,iris,-.27,-.09,.56,.25,.42);
  napeSweep(part,at,glaze,.13,.17,1.24,.18,-.14);
  napeSweep(part,at,iris,.64,.11,.72,.08,.48);
  napeSweep(part,at,iris,1.02,.15,.93,.27,-.31);
  for(const s of sides){
    for(const [i,a] of [1.68,1.94,2.21,2.56,2.93].entries()){
      const x=s*Math.sin(a),z=-Math.cos(a),j=Math.sin(i*2.79);
      const wave=(t:number,h:number,r:number,w:number,d:number,y=0):Knot=>{
        const p=at(s*(a+h),t,r);
        return [p[0],p[1]+y,p[2],w,d];
      };
      lock(part,[wave(.031,.06,-.21,.13,.11),wave(.128,.03,.04,1.09,.64),
        wave(.219,-.039,.19,1.28,.87),wave(.344,-.021,.22,1.48,.94),
        wave(.481,-.019,.26,1.62,.87),wave(.622,.013,.31,1.73,.81),
        wave(.769,.041,.39,1.78,.91),wave(.851,.073,.31,1.36,.82,.19*j),
        wave(.911,.12,.19,.74,.39,.31*j),wave(.939,.17,-.71,.011,.009,.23+.31*j)],
        i===0?iris:i>2?indigo:blue,
        {axis:[x,.09,z],light:[.48+.017*j,.069,.019],edge:.63,thin:i>1,gleam:[.51]});
    }
    lock(part,reflect([[4.81,1.96,-.21,.13],[5.67,-1.77,-1.76,.77,.59],
      [6.53,-5.66,-3.61,1.01,.73],[7.49,-10.53,-5.57,1.18,.74],
      [8.37,-15.36,-7.99,1.16,.67],[9.46,-20.91,-9.37,1.08,.69],
      [10.57,-26.12,-10.31,1.13,.71],[11.09,-30.07,-10.94,1.01,.61],
      [10.66,-33.36,-11.34,.74,.46],[9.48,-34.48,-11.47,.51,.31],
      [7.41,-35.11,-11.77,.009]],s),glaze,
      {axis:[.81*s,.23,.73],twist:.23*s,light:[.31,.069],gleam:[.81]});
    lock(part,reflect([[5.54,-1.54,-1.36,.011],[6.29,-4.06,-2.52,.23,.18],
      [7.31,-8.04,-4.13,.29,.19],[8.56,-12.86,-5.69,.23,.14],
      [9.59,-17.29,-7.69,.19,.13],[10.33,-21.67,-8.59,.113,.07],
      [10.84,-26.34,-9.98,.008]],s),iris,
      {axis:[.73*s,.13,.71],light:[.41,.077],thin:true});
  }
}

export const seoyun:Style=({head,loose})=>{
  roots(head,indigo,(c,a)=>-1.61+(c>0?5.46*c**.81:3.19*c)-.31*Math.exp(-47*a*a),.61);
  hoops(head,.61,1.18);
  curtain(loose('drape'));
  // Match the cool finish across both mounts. The crown tips slide
  // between narrower moving locks at different heights along the nape.
  for(const [i,a] of [-1.51,-1.27,-.91,-.68,-.39,-.17,.18,.41,.73,1.04,1.24,1.51].entries()){
    const x=Math.sin(a),z=-Math.cos(a),j=Math.sin(i*2.61+.39),k=Math.cos(i*1.81-.31);
    const w=1.55+.32*k;
    const axis:Point=[x,.81,z];
    lock(head,[[.19*x,7.26,1.41,.13],[2.26*x,7.38-.38*x*x,2.57*z+.56,.81,.52],
      [4.18*x,6.19-.63*x*x,5.13*z-.13,1.21,.87],
      [5.37*x,3.81-.39*x*x,6.71*z-.31,w,.94],
      [5.72*x,.72,6.74*z-1.46,w,.82],[6.01*x+.19*j,-2.33+.19*j,5.79*z-2.76,w-.09,.71],
      [6.33*x+.39*j,-5.16+1.26*j,4.89*z-4.64+.29*j,w*.79,.57],
      [6.67*x+.54*j,-8.24+1.87*j,4.39*z-6.08+.53*j,w*.53,.39],
      [6.91*x+.47*j,-11.45+2.68*j,3.87*z-7.83+.76*j,.013]],i%4===1?glaze:iris,
      {axis,light:[.34+.023*j,.079,.024],twist:.16*x,edge:.73,thin:i%3===1,
        fire:t=>.61*smooth(.354,.883,t)});
  }
  const fringe=loose('fringe');
  for(const s of sides){
    const sheet=(path:Knot[],axis:Point,tone:Hair,light:number,twist=0)=>
      lock(fringe,reflect(path,s),tone,{axis,light:[light,.113,.026],twist:s*twist,edge:.79});
    // The dark inset under each lip makes the centre part visible from
    // both sides. A short blue triangle points to the upper cheek.
    lock(head,reflect([[.021,3.41,4.36,.01],[.61,4.21,4.51,.61,.41],
      [1.61,4.29,4.36,1.01,.63],[2.79,3.53,3.91,.93,.57],
      [3.43,2.46,3.39,.63,.46],[4.29,.44,2.67,.08]],s),indigo,
      {axis:[.21*s,.29,1],edge:.51,thin:true});
    lock(head,reflect([[3.68,1.97,2.89,.21],[4.59,1.07,2.63,.84,.47],
      [4.64,-.39,2.31,.87,.58],[4.24,-1.91,2.49,.53,.37],
      [3.89,-2.67,2.93,.27,.19],[3.44,-3.03,3.23,.009]],s),blue,
      {axis:[.58*s,.24,1],light:[.41,.09],thin:true});
    sheet([[.046,7.26,1.43,.14],[1.56,7.24,1.97,.98,.61],
      [3.46,6.13,1.77,1.46,.84],[4.93,4.09,1.19,1.47,.91],
      [5.67,1.14,.44,1.31,.84],[5.77,-1.69,-.97,1.17,.71],
      [6.13,-4.47,-2.89,.89,.57],[6.81,-7.73,-4.86,.51,.31],
      [7.69,-12.19,-6.13,.007]],[.28*s,.93,.51],iris,.389,.27);
    sheet([[.074,6.61,2.91,.17],[1.61,6.96,3.34,.89,.61],
      [3.11,5.77,3.26,1.19,.87],[4.39,3.41,2.97,1.32,.81],
      [5.21,1.11,2.37,1.19,.74],[5.86,-.91,1.04,1.01,.67],
      [6.19,-2.67,-.87,.82,.51],[6.41,-4.81,-2.64,.54,.37],
      [7.01,-7.91,-4.39,.013]],[.33*s,.41,1],iris,.349,.31);
    sheet([[.02,4.07,4.29,.061],[.59,5.71,4.37,.58,.49],
      [1.63,6.01,4.21,.91,.64],[2.71,4.67,4.27,.98,.69],
      [3.49,2.43,4.21,.84,.59],[4.26,.24,3.76,.77,.58],
      [5.33,-1.28,2.56,.63,.43],[6.07,-2.66,.81,.46,.29],
      [6.41,-4.73,-1.43,.27,.19],[6.89,-7.33,-3.91,.012]],
      [.21*s,.09,1],glaze,.427,.23);
    sheet([[.01,3.49,4.71,.014],[.57,4.93,4.92,.34,.26],
      [1.38,5.38,4.89,.43,.34],[2.24,4.56,4.74,.41,.31],
      [3.04,2.79,4.63,.37,.29],[3.73,.78,4.07,.29,.21],
      [4.37,-.47,3.64,.19,.13],[5.33,-1.54,2.56,.007]],
      [.11*s,.14,1],iris,.46,-.21);
    if(s===1)lock(fringe,[[1.19,5.86,3.61,.076],[2.49,5.36,4.21,.27,.19],
      [4.29,3.47,3.81,.24,.18],[5.67,1.19,3.21,.17,.12],[6.19,-.92,2.64,.14,.093],
      [6.14,-2.97,2.11,.1,.073],[5.51,-4.43,1.86,.047,.031],
      [4.86,-5.11,2.04,.006]],blue,{axis:[.34,.21,1],thin:true,light:[.37,.061]});
  }
};
