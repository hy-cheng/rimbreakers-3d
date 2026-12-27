import { reflect } from '../../../toon/heads/mane';
import { type Knot } from '../../../toon/heads/mesh';
import { lock, roots, type Hair } from '../../heads/styles';
import type { Style } from '../style';
import { rescueHelmet } from './helmet';

const smoke:Hair={
  base:'#8B8588',light:'#C1BABC',return:'#544F55',edge:'#342D34',
  tip:'#ECE1D6',glint:'#FFFAF2',gloss:.143
};
const ash:Hair={...smoke,base:'#555058',light:'#88848B',return:'#37313A',glint:'#D1C8C6'};

export const chief:Style=({head,loose})=>{
  roots(head,ash,c=>-1.36+(c>0?4.3:3.36)*c,.456);
  const mop=loose('bob');
  // Slate at the roots, silver at the tips. Each layer sweeps out from
  // under the helmet before hooking up beside the collar.
  for(let i=-4;i<=4;i++){
    const a=i*.32+.048,x=Math.sin(a),z=-Math.cos(a);
    const wind=Math.cos(2.38*i+.52),drop=Math.sin(3.79*i+.31);
    const y=-5.842+.713*drop+.62*x*x;
    lock(mop,[
      [x*4.31,2.44,z*5.76-.48,.41],
      [x*5.14,.213,z*6.02-.901,1.37,.684],
      [x*5.238-.23*wind,-2.247,z*6.04-1,1.618,.936],
      [x*4.996+.36*wind,y+1.18,z*5.69-1.579,1.332,.731],
      [x*5.53+.484*wind,y,z*6.16-1.834,.764,.511],
      [x*6.21+.624*wind,y+.279+.316*wind,z*6.94-2.241,.012]
    ],i%2?ash:smoke,{axis:[x,.04,z],twist:wind*.333,light:[.603,.087,-.029],gleam:[.587]});
    if(i%2===0)lock(mop,[
      [x*4.154,-2.67,z*5.25-.88,.219],[x*4.91,-4.103,z*5.303-1.328,.944,.624],
      [x*4.761,y-.412,z*5.359-1.91,.706,.491],
      [x*5.362+.428*wind,y-1.337,z*5.671-2.3,.344,.246],
      [x*5.82+.67*wind,y-1.58,z*6.136-2.44,.008]
    ],ash,{axis:[x,.19,z],thin:true});
  }
  for(const s of [-1,1]){
    const temple=(path:Knot[],hair=smoke,thin=false)=>
      lock(head,reflect(path,s),hair,{axis:[s,.141,.483],thin,light:[.483,.072,.037],gleam:[.454]});
    temple([[2.741,3.17,3.914,.1],[3.191,1.89,4.162,.768,.351],
      [4.356,.614,3.026,.974,.572],[4.944,-.629,1.435,.616,.48],[4.964,-1.801,-.331,.008]],ash);
    temple([[3.146,2.195,3.722,.081],[4.128,1.121,3.469,.788,.464],
      [4.786,-.173,2.153,.836,.473],[4.553,-1.637,1.417,.643,.299],
      [4.296,-2.763,1.646,.389,.296],[4.201,-3.371,1.811,.009]]);
    temple([[3.46,1.386,3.641,.129],[4.178,.324,3.142,.373,.262],
      [4.342,-1.27,2.459,.391,.241],[4.245,-2.548,2.073,.021]],smoke,true);
    for(let j=0;j<3;j++){
      const y=-.825-1.334*j+.146*s;
      lock(mop,reflect([
        [4.684,y+1.59,.91,.169],[5.108,y+.468,-.728,.891,.511],
        [5.214,y-.86,-2.083,1.12,.716],[5.521,y-1.464,-3.571,.824,.504],
        [5.94+.183*j,y-1.584,-5.14,.49,.287],
        [6.07+.287*j,y-.98-.287*s,-6.137,.009]
      ],s),j===0?ash:smoke,{axis:[s,.13,.31],twist:s*.241,light:[.589,.103,.02]});
    }
    lock(mop,reflect([[4.836,-2.378,-.932,.142],[5.069,-3.87,-1.539,.873,.471],
      [4.878,-5.01,-1.512,.712,.553],[4.501,-6.189,-1.306,.382,.227],
      [4.461,-6.659,-.718,.011]],s),smoke,{axis:[s,0,.6],thin:true,light:[.437,.113]});
  }
  rescueHelmet(head,true);
};
