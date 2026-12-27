import { reflect } from '../../../toon/heads/mane';
import type { Knot } from '../../../toon/heads/mesh';
import { lock, roots, type Hair } from '../../heads/styles';
import type { Style } from '../style';
import { rescueHelmet } from './helmet';

const ink:Hair={
  base:'#28242B',light:'#443C43',return:'#17141D',edge:'#100D14',
  glint:'#A8999C',tip:'#4C454C',gloss:.167
};
const pepper:Hair={...ink,base:'#383037',light:'#524950',glint:'#D0B3A6'};

export const cruz:Style=({head,loose})=>{
  roots(head,ink,c=>-1.244+(c>0?4.312:3.81)*c,.566);
  const front=loose('fringe'),back=loose('bob');
  // The black quiff is visible inside the snap opening, just below the rib.
  for(let i=-2;i<=2;i++){
    const x=i*.811;
    lock(head,[[x+.561,2.088,4.586,.29],[x+.173,3.176,5.354,.714,.531],
      [x-.581,4.434,4.98,.694,.474],[x-.744,5.566,4.033,.682,.446],
      [x-.29,6.343,2.888,.476,.297],[x+.188,6.621,1.809,.024]],
    i%2?ink:pepper,{thin:true,light:[.489,.093,-.039],gleam:[.523]});
  }
  for(let i=-4;i<=4;i++){
    const a=.33*i,x=Math.sin(a),z=-Math.cos(a),swing=Math.sin(i*3.864+.63);
    const drop=-5.453+.762*Math.cos(i*1.881+.607);
    lock(back,[
      [x*4.32,1.028,z*4.741-.491,.241],[x*5.084,-1.438,z*6.013-.648,1.384,.846],
      [x*5.237,-3.429,z*6.28-1.109,1.693,1.022],
      [x*4.946+swing*.271,drop,z*6.135-1.537,1.298,.773],
      [x*5.337+swing*.756,drop-.889,z*6.206-1.682,.833,.478],
      [x*5.778+swing*.929,drop-1.147,z*6.442-1.992,.439,.313],
      [x*5.991+swing,drop-.743,z*7.014-2.044,.009]
    ],ink,{axis:[x,.044,z],twist:.392*swing,light:[.563,.093],gleam:[.487]});
  }
  for(const s of [-1,1]){
    const rise=s>0?.61:-.14;
    // Upturned outer waves flank the brim. The shorter tips turn inward
    // over the ear and stay outside the painted lower lids.
    const curl=(p:Knot[],tint=ink,fine=false)=>{
      lock(front,reflect(p,s),tint,{axis:[.626*s,.182,1],thin:fine,twist:.372*s,
        light:[.584,.095,.05],gleam:[.647]});
    };
    curl([[.246,3.832,4.364,.224],[1.864,2.47,5.034,.971,.664],
      [3.581,1.064+rise,4.467,1.139,.714],[5.07,.131+rise,3.683,.937,.614],
      [6.367,.069+rise,2.724,.608,.391],[7.079,.536+rise,2.023,.311,.211],
      [7.373,1.322+rise,1.576,.011]],pepper);
    curl([[2.357,2.707,3.445,.191],[3.249,1.758,4.317,.898,.589],
      [4.345,.261,3.838,.956,.767],[4.551,-1.042,3.483,.781,.466],
      [4.89,-1.814,3.139,.417,.279],[5.833,-1.884,2.498,.019]]);
    curl([[3.596,2.389,2.284,.293],[4.628,.767,2.717,.891,.679],
      [4.621,-.847,2.646,.848,.547],[4.386,-1.919,2.553,.571,.369],
      [4.359,-2.562,2.768,.321,.198],[4.831,-2.817,3.017,.011]],ink,true);
    curl([[3.791,1.472,2.849,.058],[4.866,.554,3.238,.429,.311],
      [6.361,-.376+rise,2.743,.461,.319],[7.239,-.424+rise,2.132,.241,.143],
      [7.779,.172+rise,1.828,.008]],ink,true);
    for(let j=0;j<3;j++){
      const y=-.161-1.702*j+.25*s;
      const tuck=j===0?.581:1.247;
      lock(back,reflect([[4.108,y+1.789,.037-tuck,.083],[4.781,y+.57,-.626-tuck,.944,.688],
        [5.422,y-.767,-1.241-tuck,1.033,.661],[5.854,y-1.277,-2.789-.47*tuck,.834,.567],
        [6.53-.31*j,y-1.33,-3.978,.547,.324],[6.826-.388*j,y-.792,-4.827,.01]],s),
      j===1?pepper:ink,{axis:[s,.117,.633],light:[.552,.115],twist:s*.312,gleam:[.47]});
    }
    lock(back,reflect([[4.244,-2.977,-1.871,.131],[4.611,-4.164,-1.76,.813,.58],
      [4.476,-5.239,-.941,.717,.478],[4.92,-5.988,.729,.447,.298],
      [5.51,-6.096,1.487,.216,.105],[5.943,-5.674,1.62,.012]],s),
    ink,{axis:[s,0,.376],thin:true});
  }
  lock(front,[[.484,3.366,4.697,.116],[1.176,2.261,5.469,.637,.443],
    [1.097,1.384,5.539,.532,.396],[.649,.692,5.61,.316,.19],
    [.627,.091,5.569,.011]],ink,{light:[.397,.12]});
  rescueHelmet(head,false);
};
