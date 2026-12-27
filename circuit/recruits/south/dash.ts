import { reflect } from '../../../toon/heads/mane';
import { add, cross, scale, tau, unit, type Knot, type Point } from '../../../toon/heads/mesh';
import { dye, gold, line, smooth, type Sculpt, type Tint } from '../../../toon/heads/sculpt';
import { lock, metal, roots, type Hair } from '../../heads/styles';
import type { Style } from '../style';

const black:Hair={
  base:'#252530',light:'#413F48',return:'#171620',edge:'#100E16',
  glint:'#96929E',tip:'#37353E',gloss:.177
};
const flint:Hair={...black,base:'#343440',light:'#555162',glint:'#BAB6BB'};
const hide='#241F26',iron='#494047',brass='#AF6931',silver='#EBE0D1';

export const dash:Style=({head,loose})=>{
  roots(head,black,c=>-1.403+(c>0?3.873:3.074)*c,.713);
  const crest=loose('crest'),front=loose('fringe'),rear=loose('bob');
  for(let j=-4;j<=4;j++){
    const a=.361*j,x=Math.sin(a),z=-Math.cos(a),d=Math.cos(j*3.713+.261);
    const hook=Math.sin(j*1.784+.74),y=-4.612+1.113*d+.694*x*x;
    lock(rear,[[x*1.987,5.112,z*3.833-.773,.267],
      [x*4.414+.318,3.311,z*5.721-.758,1.446,.781],
      [x*5.316+.431*hook,.391,z*6.236-1.035,1.713,1.097],
      [x*5.531-.542*hook,-1.437,z*6.048-1.612,1.511,.945],
      [x*5.131-1.28*hook,y+1.274,z*5.278-1.974,1.134,.687],
      [x*4.98-.633*hook,y-.21,z*5.027-1.839,.671,.414],
      [x*5.513+.63*hook,y-.998,z*5.217-1.978,.323,.171],
      [x*6.193+1.276*hook,y-.79,z*6.071-2.219,.009]],black,
    {axis:[x,.083,z],twist:.478*d,light:[.427,.108,-.044],gleam:[.517],thin:true});
    // The crown and lower hooks overlap. Their lengths alternate around
    // the nape, leaving a fan of points instead of a level edge in back.
    const height=3.817+1.287*hook;
    lock(rear,[[-.793+.691*x,6.284,1.326,.136],
      [2.017*x-.393,6.954+.226*hook,2.672*z+.131,1.339,.759],
      [4.317*x+.357*d,5.376+.421*hook,5.089*z-.796,1.802,.998],
      [5.331*x+.793*d,height+.059,6.168*z-1.291,1.461,.823],
      [6.119*x+.491*d,height-.832,6.776*z-1.683,1.128,.666],
      [6.77*x-.603*hook,height-.596,7.316*z-1.976,.613,.354],
      [7.073*x-1.24*hook,height+.146+.623*d,7.763*z-2.244,.012]],
    j%3?black:flint,{axis:[x,.551,z],twist:.531*d,light:[.458+.093*hook,.097]});
    if(j%2===0)lock(rear,[[3.712*x,4.836,4.046*z-1.006,.117],
      [4.861*x+.473*hook,3.092,5.667*z-1.713,1.23,.879],
      [5.861*x-.71,1.077,6.432*z-1.935,1.344,.717],
      [6.557*x-.111,-.82+1.079*d,7.357*z-2.214,.783,.446],
      [7.047*x+.874,-1.767+1.145*d,7.363*z-2.387,.417,.231],
      [7.891*x+1.238,-1.037+.97*d,7.129*z-2.897,.011]],black,
    {axis:[x,.217,z],thin:true,light:[.493,.079]});
  }
  // Broad cowlicks fan out above the goggles. Their inner roots roll
  // toward the bridge, continuing as the pointed centre bang below it.
  const fan=(path:Knot[],tint=black,thin=false)=>{
    lock(crest,path,tint,{axis:[-.167,.273,1],light:[.421,.121,-.044],twist:-.189,thin});
  };
  fan([[.109,4.679,3.43,.106],[-.283,6.26,3.096,1.544,1.121],
    [-2.11,7.311,2.733,1.401,.877],[-4.344,7.27,2.138,1.066,.752],
    [-5.584,7.848,1.911,.677,.444],[-5.996,8.839,1.446,.314,.196],
    [-5.687,9.674,.948,.01]]);
  fan([[.619,4.714,2.735,.32],[.557,6.765,2.188,1.269,.956],
    [-.043,8.435,1.691,1.018,.731],[-1.328,9.213,1.358,.699,.435],
    [-2.863,9.486,1.276,.348,.266],[-3.889,9.231,1.038,.011]],flint);
  fan([[.281,4.882,2.548,.251],[1.763,6.588,2.047,1.218,.881],
    [2.418,7.987,1.416,.94,.587],[2.309,9.014,1.086,.467,.343],
    [1.491,9.972,.63,.013]]);
  fan([[1.011,5.102,2.367,.233],[3.153,6.231,1.739,1.268,.863],
    [4.697,6.372,1.316,.879,.681],[5.826,6.786,1.021,.552,.411],
    [6.512,7.754,.745,.018]],black,true);
  for(const s of [-1,1]){
    for(let i=0;i<3;i++){
      const y=4.71-i*2.297+s*.291,sign=i===1?1:-1;
      const far=7.226+.331*i-.068*s;
      lock(rear,reflect([[2.861,y+.141,1.919,.152],
        [4.241,y+.161,.879,1.231,.894],[5.388,y-.517,.379,1.342,.962],
        [6.646,y-.977,-.68,.969,.728],[far,y-.923+.37*sign,-2.19,.568,.37],
        [far+.857,y-1.096+1.431*sign,-3.368,.007]],s),i%2?flint:black,
      {axis:[s*.513,.263,1],light:[.542,.079],twist:s*.341});
    }
    lock(front,reflect([[1.933,4.07,3.538,.218],[3.633,2.771,3.779,1.16,.764],
      [4.583,1.102,3.633,1.178,.791],[4.631,-.511,2.907,.894,.669],
      [4.96,-1.744,2.621,.63,.512],[5.876,-2.563,1.769,.008]],s),
    black,{axis:[s*.442,.162,1],light:[.457,.107]});
    lock(front,reflect([[3.373,2.69,3.318,.166],[4.172,.94,3.271,.777,.582],
      [4.193,-.689,2.979,.784,.447],[4.137,-1.996,2.385,.569,.292],
      [4.526,-2.856,2.412,.325,.161],[5.092,-3.167,2.271,.009]],s),
    black,{axis:[s*.684,.073,1],thin:true});
  }
  lock(front,[[-1.636,4.399,4.271,.214],[-.688,3.316,5.342,1.224,.912],
    [.288,2.366,5.876,1.172,.774],[.647,.954,5.924,.834,.623],
    [.416,-.263,5.804,.441,.316],[-.153,-1.212,5.611,.01]],black,
  {light:[.549,.133,-.048],twist:.27});
  goggles(head);
};

function goggles(head:Sculpt){
  // The strap tracks the skull under the spikes. The brass clasps attach
  // below the raised frames instead of dragging across either eye.
  for(const s of [-1,1]){
    const strap:Knot[]=reflect([[3.762,3.516,4.337,.71,.307],
      [4.869,2.306,3.242,.914,.387],[5.418,1.41,1.886,.818,.369],
      [5.721,.391,-.231,.844,.324],[5.212,.233,-3.617,.73,.218],
      [3.34,.721,-5.919,.784,.191],[0,.93,-6.956,.796,.207]],s);
    head.tube(strap,hide,[.295,0,.14],[s,.066,.352]);
    head.tube(reflect([[4.531,2.948,3.728,.649,.41],[4.996,2.527,3.348,.731,.473],
      [5.343,2.013,2.952,.648,.388]],s),brass,metal,[s,.121,.471]);
    head.oval([s*5.259,2.474,3.671],[.133,.184,.124],silver,metal,12,7);
    glass(head,s);
  }
  head.tube([[-1.119,4.427,5.716,.393],[-.642,4.638,5.886,.432],
    [0,4.798,5.953,.361],[.642,4.638,5.886,.432],[1.119,4.427,5.716,.393]],hide,metal);
  head.tube([[-1.179,4.519,6.043,.21],[-.629,4.776,6.136,.293],
    [0,4.918,6.239,.24],[.629,4.776,6.136,.293],[1.179,4.519,6.043,.21]],brass,metal);
  head.tube([[-.711,4.911,6.284,.023],[0,5.079,6.448,.091],[.873,4.819,6.264,.013]],silver,line);
}

function glass(head:Sculpt,s:number) {
  const center:Point=[2.736*s,3.843,5.192];
  const n=unit([.496*s,.519,.827]),horizontal=unit([.827,0,-.496*s]);
  const up=cross(n,horizontal),w=unit(add(horizontal,scale(up,-.314*s))),h=cross(n,w);
  const point=(x:number,y:number,z:number)=>add(center,add(scale(w,2.522*x),add(scale(h,1.857*y),scale(n,z))));
  const layers:[number,number,Tint][]=[
    [.03,-1.038,hide],[.921,-.982,hide],[1.071,-.632,'#33303A'],[1.084,-.346,hide],
    [1.087,-.22,iron],[1.065,.121,hide],[1.052,.213,'#9E866B'],[1.024,.319,brass],
    [.932,.415,silver],[.863,.387,'#F2B777'],[.819,.312,hide],[.79,.149,hide]
  ];
  head.grid(42,layers.length-1,(u,_v,_i,j)=>{
    const a=tau*u,[r,z,color]=layers[j];
    const highlight=smooth(.821,.999,Math.cos(3*a+.341))*.67;
    const c=j<6?color:dye(color,silver,highlight);
    return {p:point(r*Math.sin(a),r*Math.cos(a),z),c,art:metal};
  },true,true);
  const lens=(x:number,y:number,d=0)=>point(x,y,.756-.786*(x*x+y*y)+d);
  head.grid(40,13,(u,v)=>{
    const x=.821*v*Math.sin(tau*u),y=.821*v*Math.cos(tau*u);
    const c=dye('#A34A09',gold,.128+.719*smooth(-.378,.576,y-.484*x));
    return {p:lens(x,y),c:dye(c,'#74351C',.474*smooth(.863,1,v)),art:[.45,0,.536]};
  },true);
  head.stroke([[-.498,-.394,.012],[-.441,.043,.132],[-.173,.471,.108],[.103,.571,.014]],
    (x,y)=>lens(x,y,.034),'#FFF7DB',[.851,0,.134]);
  head.disc(-.17,.346,.081,.096,(x,y)=>lens(x,y,.064),'#FFFDF8');
  head.stroke([[.21,-.576,.006],[.453,-.383,.044],[.577,-.074,.009]],(x,y)=>lens(x,y,.034),'#FFDAB3',line);
}
