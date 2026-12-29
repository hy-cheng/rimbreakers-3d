import { reflect } from '../../../toon/heads/mane';
import { mix, tau, type Point } from '../../../toon/heads/mesh';
import { dye, type Sculpt } from '../../../toon/heads/sculpt';
import { lock, metal, roots, type Hair } from '../../heads/styles';
import type {Style} from '../style';
import { braid as weave } from '../south/braid';
import { shear } from './blunt';
import { silverHoops } from './hardware';
import { back, sides } from './trims';

const copper:Hair={
  base:'#DF632C',light:'#FA8A43',return:'#982E18',edge:'#571B1A',
  tip:'#FFAB62',glint:'#FFD39B',gloss:.22,
};
const russet:Hair={...copper,base:'#B7451F',light:'#EE7437',return:'#6E241C'};

function braid(fall:Sculpt){
  // Bow the upper crossings behind the gi before letting the braid
  // drift to her right. Keep the binding and fan on the last crossing.
  weave(fall,[[-.43,-2.26,-5.46,1.01],[-.61,-4.71,-6.62,1.91],
    [-.73,-8.4,-8.64,1.94],[-.88,-12.31,-10.84,1.89],
    [-1.09,-17.04,-12.43,1.83],[-1.43,-22.03,-13.19,1.77],
    [-1.98,-26.98,-13.42,1.71],[-2.72,-31.88,-13.4,1.62],
    [-3.32,-36.47,-13.29,1.51],[-3.54,-40.77,-13.12,1.39],
    [-3.36,-44.51,-12.84,1.16],[-3.31,-46.84,-12.64,.84]],
    back,[copper,russet,copper],21,1,true);
  const clasp=(a:number,b:number,r:number)=>{
    fall.grid(28,8,(u,v)=>{
      const angle=u*tau,y=mix(a,b,v);
      const k=r+.061*Math.sin(Math.PI*v);
      const c=dye('#786474','#F8F2F2',.56+.31*Math.cos(4*angle+.19*v)+.19*v);
      return {p:[-3.31+k*Math.sin(angle),y,-12.64+k*Math.cos(angle)],c,art:metal};
    },true);
  };
  clasp(-48.09,-46.08,1.12);
  clasp(-46.36,-45.94,1.21);
  clasp(-48.28,-47.89,1.19);
  for(let i=-3;i<=3;i++){
    const t=i/3,x=Math.sin(t*1.34),z=-Math.cos(t*1.34),j=Math.sin(i*1.82);
    const y=-55.83+j*1.39;
    const axis:Point=[x,.07,z];
    lock(fall,[[-3.31+.42*x,-47.57,-12.61+.48*z,.41,.32],
      [-3.37+.74*x,-48.56,-12.68+.83*z,.63,.48],[-3.26+1.32*x,-50.63,-12.5+1.26*z,.93,.71],
      [-3.47+1.91*x,-52.81+.43*j,-12.9+1.71*z,1.06,.78],
      [-4.41+2.57*x,y+1.01,-13.37+2.04*z,.74,.56],[-5.58+2.71*x,y+.71,-13.57+2.36*z,.41,.26],
      [-6.69+3.24*x,y+1.29+j*.36,-13.27+2.47*z,.006]],i%2?copper:russet,
      {axis,light:[.453+.039*j,.11],twist:.27*x});
  }
  lock(fall,[[-3.31,-47.87,-12.59,.42],[-3.33,-49.32,-12.12,.91,.69],
    [-3.21,-51.81,-11.63,1.23,.86],[-3.82,-54.16,-11.38,1.13,.69],
    [-5.23,-55.57,-11.37,.77,.58],[-7.04,-55.86,-11.74,.44,.27],[-8.16,-55.24,-12.23,.01]],
    copper,{axis:[.06,.11,1],light:[.46,.19]});
}

export const odette:Style=({head,loose})=>{
  roots(head,russet,c=>-1.39+(c>0?3.98:3.79)*c,.66);
  silverHoops(head);
  braid(loose('backBraid'));
  for(let i=-6;i<=6;i++){
    const a=.261*i,x=Math.sin(a),z=-Math.cos(a),j=Math.sin(i*3.77);
    const axis:Point=[x,.52,z];
    lock(head,[[.36*x,7.72,.87,.31,.19],[1.47*x,7.43-.21*x*x,1.98*z+.53,.73,.52],
      [3.07*x,6.83-.47*x*x,4.14*z+.19,1.14,.77],
      [4.78*x,4.86-.34*x*x,5.97*z-.31,1.58,.79],[5.71*x,1.73,6.91*z-1.13,1.58,.81],
      [5.59*x,-1.27,6.22*z-2.08,1.47,.91],[4.43*x-.19,-3.54,4.26*z-3.61,1.27,.77],
      [2.29*x-.33,-5.31,2.19*z-5.72,1.09,.59],[-.59+x,-6.51,-6.74,.14]],
      i%3?copper:russet,{axis,light:[.311+.04*j,.126,.049],twist:.17*x,gleam:[.51]});
  }
  // Narrow folds pass over the combed sections, converging just above
  // the first crossing. Each catches a different sliver of the key.
  for(const [i,a] of [-1.13,-.72,-.34,.12,.63,1.08].entries()){
    const x=Math.sin(a),z=-Math.cos(a),j=Math.sin(2.36*i+.4);
    const w=.61+.19*j;
    lock(head,[[2.14*x,7.16,2.67*z+.38,.05,.04],
      [4.09*x-.16,6.02-.5*x*x,5.33*z-.21,.42,.25],
      [5.74*x-.21,3.64,7.12*z-.78,w,.37],
      [6.46*x-.09,1.19,7.79*z-1.29,w+.09,.41],
      [6.18*x+.18,-1.28,7.09*z-2.07,w-.06,.38],
      [4.97*x+.11,-3.47,5.07*z-3.59,.41,.26],
      [2.72*x-.49,-5.28,2.67*z-5.76,.19,.13],
      [1.03*x-.67,-5.84,-7.34,.009]],i%3===1?russet:copper,
      {axis:[x,.92,z],light:[.34+.033*j,.069,.024],twist:.31*x,gleam:[.68]});
  }
  for(const s of sides){
    lock(head,reflect([[.32,7.61,.85,.19],[1.46,7.19,1.81,.96,.52],[2.76,6.31,2.73,1.39,.71],
      [4.21,4.38,2.68,1.63,.91],[5.34,1.94,1.6,1.32,.75],
      [5.38,.04,-.41,1.19,.74],[4.98,-1.99,-2.31,1.14,.68],
      [3.72,-4.09,-3.57,.89,.52],[1.39,-5.71,-6.11,.01]],s),copper,
      {axis:[s*.87,.38,.64],light:[.37,.116],gleam:[.64]});
    lock(head,reflect([[1.91,5.29,2.81,.29],[3.49,4.21,3.29,1.01,.64],
      [4.59,2.61,2.93,.89,.62],[4.96,1.29,1.81,.81,.51],
      [4.83,-.58,1.03,.61,.38],[4.43,-1.98,1.09,.011]],s),russet,
      {axis:[s*.76,.34,.82],light:[.317,.08]});
  }
  const fringe=loose('fringe');
  // A short curved fringe opens slightly at the outer corners.
  fringe.grid(60,12,(u,v)=>{
    const a=(u-.5)*2.34,k=1-.163*v*v;
    return {p:[5.19*Math.sin(a)*k,.78-.31*a*a+3.79*v,6.01*Math.cos(a)*k],
      c:dye(russet.return,russet.base,v),art:[.31,0,.08]};
  });
  for(let i=-3;i<=3;i++){
    const t=i/3,x=Math.sin(.96*t),z=Math.cos(.96*t),lift=.47-.31*t*t+.09*Math.sin(5*i);
    shear(fringe,[[.12+.43*x,7.73,.74,.27,.21],[.09+1.24*x,7.41-.19*t*t,1.24*z+1.13,.73,.46],
      [.09+2.41*x,6.84-.53*t*t,2.36*z+1.36,.98,.69],
      [3.86*x,5.43-.42*t*t,4.51*z+.67,1.07,.81],[4.88*x,3.31,5.38*z+.69,1.18,.74],
      [5.34*x,1.66,5.91*z+.37,1.13,.56],[5.19*x,lift+.34,6.08*z+.18,.94,.43],
      [5.07*x,lift,5.83*z+.22,.91,.16]],[x,.61,z],copper,-.074*t,.576+.014*t,.66);
  }
  lock(fringe,[[-2.66,5.54,3.19,.13],[-3.78,4.31,3.82,.67,.52],[-4.39,2.36,3.86,.63,.42],
    [-4.58,.47,3.23,.47,.28],[-4.41,-1.52,2.91,.33,.19],[-3.89,-3.18,3.16,.19,.11],
    [-3.43,-3.96,3.49,.01]],copper,{axis:[-.48,.15,1],light:[.34,.09]});
  lock(fringe,[[3.56,3.77,3.31,.14],[4.78,1.49,3.06,.44,.33],[4.97,-.67,2.58,.37,.26],
    [5.32,-2.94,1.73,.34,.19],[5.91,-5.01,1.14,.26,.19],[5.73,-6.46,.89,.19,.11],
    [4.86,-7.19,1.05,.01]],copper,{axis:[.33,.21,1],light:[.46,.087],thin:true});
};
