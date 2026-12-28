import { reflect } from '../../../toon/heads/mane';
import { mix, tau, type Knot, type Point } from '../../../toon/heads/mesh';
import { line, smooth, type Sculpt } from '../../../toon/heads/sculpt';
import { lock, metal, roots, type Hair } from '../../heads/styles';
import { earring, type Style } from '../style';
import { tie } from './band';

const aubergine:Hair={
  base:'#331E36',light:'#543051',return:'#21162A',edge:'#180E21',
  tip:'#49254C',glint:'#BB7CBC',gloss:.211
};
const iris:Hair={...aubergine,base:'#4B254B',light:'#743971',return:'#311934',glint:'#E28ED1'};
const dusk:Hair={...aubergine,base:'#28192D',light:'#412744',return:'#1D1222',glint:'#955EA0'};

export const rhea:Style=({head,loose})=>{
  roots(head,dusk,c=>-1.194+(c>0?5.111:3.382)*c,.741);
  const front=loose('fringe'),tail=loose('drape');
  for(const s of [-1,1]){
    earring(head,[s*4.647,-3.983,.462],()=>ring(head,s));
    // One gathered side folds over the temple and wraps around the knot.
    for(let j=0;j<3;j++){
      const y=4.297-1.019*j;
      lock(head,reflect([
        [1.613,y+1.61,3.895,.241],[3.244,y+.731,3.911,1.012,.749],
        [4.774,y-.628,2.956,1.176,.832],[5.44,y-1.335,1.063,1.123,.651],
        [5.329,y-.731,-1.341,1.292,.793],[4.271,y+.817,-3.446,1.424,.926],
        [2.692,6.301,-4.837,1.121,.691],[-.547*s,7.118,-4.324,.119]
      ],s),j===1?iris:aubergine,{axis:[s*.613,.231,1],twist:s*.587,
        light:[.299+.074*j,.134,.079*s],gleam:[.669]});
    }
    const shift=.217*s;
    lock(front,reflect([[-.06,3.945,4.419,.106],[.748,5.756,4.184,1.018,.712],
      [1.891,6.432+shift,4.114,1.211,.816],[3.069,5.437+shift,4.629,1.137,.827],
      [3.904,3.187,4.545,.938,.669],[4.884,1.536,3.346,.746,.512],
      [5.877,.917,1.898,.533,.364],[6.476,1.378,.593,.284,.151],
      [6.389,2.553,.04,.009]],s),iris,
    {axis:[.334*s,.163,1],twist:-s*.327,light:[.391,.172,-.039*s]});
    lock(front,reflect([[1.017,5.337,4.071,.134],[2.713,4.541,4.801,.653,.483],
      [3.937,2.177,4.019,.689,.502],[4.244,.522,3.277,.512,.321],
      [4.133,-.898,2.977,.412,.269],[4.769,-2.054,2.637,.293,.203],
      [5.043,-3.269,2.757,.21,.148],[4.384,-4.417,2.791,.089],
      [4.371,-4.91,2.632,.007]],s),aubergine,
    {axis:[.466*s,.218,1],light:[.319,.114],thin:true});
    if(s===1)lock(front,[[2.638,4.749,4.179,.032],[4.896,3.913,3.864,.413,.237],
      [6.138,2.614,2.957,.314,.242],[6.829,.816,2.436,.216,.144],
      [6.381,-.746,2.097,.174,.119],[6.229,-1.871,2.171,.118],
      [6.782,-3.019,2.166,.047],[6.353,-4.292,2.31,.011]],iris,
    {thin:true,light:[.224,.113]});
  }
  bun(head,loose('crest'));
  // A dark continuous core carries staggered S-curves. The shorter waves
  // open near the shoulders, the longest turn back at the waistband.
  tail.tube([[0,3.581,-4.717,3.341,1.508],[0,-.773,-5.611,5.512,2.461],
    [-.498,-6.837,-7.191,6.538,3.186],[-1.051,-14.617,-10.39,7.238,3.028],
    [-.168,-21.604,-12.774,6.781,2.631],[.063,-24.463,-14.04,4.13,1.668],
    [-1.385,-26.371,-14.326,2.127,.724],[-2.051,-27.742,-14.416,.019]],
  dusk.return,[.221,0,.056],[0,.161,-1],5,24);
  for(let j=0;j<17;j++){
    const a=tau*(j+.191)/17,x=Math.sin(a),z=-Math.cos(a);
    const f=Math.sin(j*3.816+.33),wind=Math.cos(2.15*j+.663),d=Math.cos(3.622*j);
    const y=-31.161+3.492*wind+.793*z;
    const roll=Math.sin(j*2.637+.839),reach=Math.cos(j*2.637+.839);
    // Keep neighbouring waves in order through the shoulder. They fan
    // apart and pick up their own twist as they pass the shoulder blades.
    const back=smooth(-.163,-.663,z);
    const phase=1.813*x+.733,drift=Math.sin(phase),rise=Math.cos(phase);
    const flow=(h:number,sweep:number)=>mix(h,sweep,back);
    const path:Knot[]=[
      [-.476+x*1.086,6.736,z*1.14-4.453,.211],
      [x*4.117,4.266,z*2.517-4.987,1.787,1.461],
      [x*5.721+flow(f,.482*drift),.213,z*3.124-5.436+flow(-.81*reach,-.331*rise),2.241,1.517],
      [x*5.537+flow(1.471*wind,1.113*rise+.46*x),-4.413+.827*f,
        z*3.026-6.863+flow(.836*reach,-.345-.389*rise),2.342,1.517],
      [x*6.89+flow(-1.431*wind,-.946*drift),-9.417+.688*f,
        z*3.181-8.713+flow(-1.273*reach,-.416-.346*drift),2.449,1.677],
      [x*7.714-1.283+flow(f,-.927*rise-.12*drift),-14.37,
        z*3.492-10.294+flow(.781*roll,-.363-.461*drift),2.367,1.619],
      [x*7.014-.315+flow(-1.473*f,.726*drift-.738*f),-18.667+.748*d,
        z*3.447-11.587+flow(-1.673*roll,-.727-.24*roll-.176*rise),2.447,1.476],
      [x*7.774+.46+flow(1.479*wind,.67*wind-.68*rise+.431*drift),-22.447+.594*f,
        z*3.328-13.044+flow(1.739*roll,-1.1+.23*roll-.24*drift),2.196,1.417],
      [x*6.731-.747*wind,-11.266+.491*y,z*3.406-14.883+.743*reach,1.883,1.227],
      [x*5.739-2.371*f,y+1.529,z*3.241-15.149-2.314*reach,1.339,.996],
      [x*5.42-1.094*f,y-.517,z*3.337-15.827-2.227*reach,.842,.656],
      [x*5.466+.819*f,y-1.571,z*3.519-16.016-.486*reach,.592,.449],
      [x*5.391+1.776*f,y-1.117,z*3.333-15.832+1.21*reach,.304,.246],
      [x*5.591+1.639*f,y+.299,z*3.271-15.328+1.983*reach,.013]
    ];
    lock(tail,path,j%4===0?iris:j%2?aubergine:dusk,{axis:[x,.224,z],twist:flow(.641*d,.417*rise),
      light:[.246+.067*f,.071,.053*wind],gleam:[.712],thin:back<.9&&(back>0||j%3===1)});
  }
  // Trace the three exposed ringlets back up their parent waves. Each
  // picks up a plum reflection on a different bend below the shoulder.
  const waves:Knot[][]=[
    [[-3.79,-1.28,-9.26,.062],[-3.32,-5.54,-11.73,.653,.423],
      [-5.23,-9.37,-13.72,.917,.518],[-7.14,-14.031,-15.136,.882,.498],
      [-6.429,-17.113,-15.75,.725,.529],[-5.2,-19.7,-16.88,.849,.567]],
    [[-1.6,-5.091,-12.14,.053],[-2.006,-9.521,-14.133,.48,.262],
      [-3.48,-13.89,-15.97,.766,.47],[-3.235,-16.251,-16.63,.634,.44]],
    [[3.47,-1.914,-9.753,.071],[2.85,-6.1,-12.401,.543,.364],
      [1.64,-10.113,-14.3,.773,.398],[2.362,-14.11,-15.9,.901,.546]]
  ];
  for(const [i,[x,y,z,sign]] of [[-5.927,-23.837,-16.443,-1],[-2.166,-21.047,-16.067,-1],
    [3.542,-18.966,-15.218,-1],[5.473,-24.739,-14.206,1],[-4.533,-22.517,-11.703,1]].entries()){
    const q=Math.sin(2.376*i+.459),s=x<0?-1:1;
    const lead=waves[i]??[[x*.768,y+3.981,z-.713*sign,.189]];
    lock(tail,[...lead,[x,y+1.839,z+1.174*sign,1.089,.744],
      [x+1.436*s,y-.031,z+2.513*sign,1.196,.833],
      [x+2.279*s,y-2.321,z+3.241*sign,1.079,.699],
      [x+1.626*s,y-4.174,z+2.177*sign,.831,.577],
      [x+.769*s,y-6.313,z+.991*sign,.67,.493],
      [x+.418*s,y-8.622+q,z+1.614*sign,.536,.357],
      [x-.841*s,y-9.62+q,z+3.476*sign,.338,.211],
      [x-1.241*s,y-9.125+q,z+4.661*sign,.153,.121],
      [x-.983*s,y-7.922+q,z+4.958*sign,.011]],i%2?aubergine:iris,
    sign<0?{axis:[s*.18,.04,-1],twist:s*.24,light:[.532-.059*i,.08,-.045*s],gleam:[.816]}:
      {axis:[s*.417,.096,sign],twist:s*.753,light:[.431,.126],gleam:[.561]});
  }
  // A slimmer turn rides the centre wave into the gap between the curls.
  lock(tail,[[.368,-6.17,-12.279,.037],[-.488,-10.12,-14.488,.426,.263],
    [-1.197,-14.06,-15.947,.642,.388],[.567,-18.068,-17.459,.753,.427],
    [1.084,-21.229,-18.74,.861,.533],[.439,-24.087,-19.311,.725,.427],
    [-.614,-26.96,-20.719,.532,.37],[-.382,-29.371,-21.302,.286,.172],
    [.567,-30.462,-20.844,.014]],aubergine,
  {axis:[.097,.031,-1],twist:-.268,light:[.562,.103,.058],gleam:[.814]});
  for(const s of [-1,1]){
    for(let j=0;j<3;j++){
      const y=-3.214-8.716*j+.462*s;
      const z=-4.033-j*3.841,x=5.068+j*.761;
      lock(tail,reflect([[x-2.472,y+4.559,z-1.362,.277],[x+.32,y+1.129,z,1.161,.758],
        [x+2.621,y-1.138,z-.763,1.253,.738],[x+3.869,y-3.496,z-1.344,.984,.647],
        [x+3.221,y-6.174,z-2.681,.748,.483],[x+1.607,y-8.182,z-3.887,.526,.338],
        [x+1.726,y-9.716,z-4.694,.303,.217],[x+2.521,y-10.246,z-5.176,.011]],s),
      iris,{axis:[s*.536,.109,1],twist:s*.297,light:[.416,.137],gleam:[.596]});
    }
  }
};

function bun(head:Sculpt,crest:Sculpt) {
  tie(head,[-.683,6.363,-3.228],[0,.926,-.378],2.517,.274,'#D7CDCF','#645666');
  head.oval([-.89,8.161,-3.937],[2.786,2.326,2.776],dusk.return,[.211,0,.13]);
  for(let i=0;i<9;i++){
    const a=tau*i/9;
    const path:Knot[]=Array.from({length:8},(_,j)=>{
      const t=j/7,theta=a+2.163*t+.643*Math.sin(a+.612),r=1.397+1.552*Math.sin(t*3.315);
      return [-.781+r*Math.sin(theta),6.121+4.327*t+.423*Math.sin(a*2.148),
        -3.857+r*Math.cos(theta),.41+.897*Math.sin(t*2.948),.261+.631*Math.sin(t*2.746)];
    });
    lock(head,path,i%2?aubergine:iris,{axis:[Math.sin(a),.452,Math.cos(a)],
      light:[.61,.173,-.033],twist:.294,thin:i%3===0});
  }
  lock(crest,[[-2.277,6.144,-3.416,.23],[-3.914,6.761,-2.128,.67,.443],
    [-4.273,8.571,-1.929,.683,.52],[-3.241,10.436,-2.471,.643,.427],
    [-1.031,11.321,-3.026,.464,.263],[.41,10.874,-3.667,.188],[-.053,9.874,-4.034,.011]],
  iris,{light:[.426,.137]});
  lock(crest,[[1.302,7.793,-3.248,.073],[.947,9.722,-2.524,.51,.373],
    [-.469,11.047,-2.08,.488,.338],[-2.168,11.799,-1.753,.316,.217],
    [-3.771,11.72,-2.388,.143],[-4.727,10.472,-2.949,.01]],aubergine,{thin:true,light:[.36,.143]});
}

function ring(head:Sculpt,s:number) {
  const arc=(a:number):Point=>[s*(4.647+.4*(1-Math.cos(a)))+.961*Math.sin(a),
    -3.983-1.447*(1-Math.cos(a)),.462-.51*s*Math.sin(a)];
  const path:Knot[]=Array.from({length:23},(_,j)=>[...arc(tau*j/22),.196]);
  head.oval(arc(0),[.249,.237,.226],'#E3D8DA',metal,12,8);
  head.tube(path,'#635661',metal,undefined,2,8);
  head.tube(path.map(([x,y,z])=>[x,y,z+.083,.162]),'#E8DFDD',metal,undefined,2,9);
  for(const t of [.436,2.828,4.426]){
    head.tube([0,.249,.55].map((q,j)=>{
      const [x,y,z]=arc(t+q);
      return [x,y,z+.247,j===1?.063:.006];
    }),'#FFFDFD',line,undefined,3,6);
  }
}
