import { lock, reflect } from '../../toon/heads/mane';
import { add, dot, scale, sub, tau, unit, type Knot, type Point } from '../../toon/heads/mesh';
import { dye, gold, line, loft, pointOn, smooth, type Sculpt } from '../../toon/heads/sculpt';
import { coal, hoops, metal, roots, type Hair, type Cut } from './styles';

const pink:Hair={
  base:'#F65091',light:'#FF82B0',return:'#A81D55',edge:'#611537',
  glint:'#FFF0FE',tip:'#FF659E',gloss:.23,
};
const berry:Hair={...pink,base:'#C82E69',light:'#F45D98',return:'#7E1743'};
const loc:Hair={...coal,base:'#211C25',light:'#37323D',glint:'#83707C'};
const glow='#00E3FE';
const tie:Point=[.56,6.33,-5.49];
const axis:Point=unit([.07,.76,-.64]);

function elastic(head:Sculpt,colour:string,center=tie,radius=2.5){
  const across=unit([1,-axis[0]/axis[1],0]),front=unit([-.03,.639,.767]);
  head.grid(56,20,(u,v)=>{
    const a=u*tau,edge=Math.min(v,1-v),r=radius+.157*Math.sin(Math.PI*v)-.47*smooth(.17,0,edge);
    const p=add(center,add(scale(axis,1.397*v-.851),
      add(scale(across,r*Math.sin(a)),scale(front,r*Math.cos(a)))));
    const c=dye(dye('#261B28',colour,smooth(.053,.196,edge)),'#FFFCF5',
      .61*smooth(.042,0,Math.abs(v-.685))+.56*smooth(.978,1,Math.cos(a+.937)));
    return {p,c,art:[.627,0,.572]};
  },true);
}

export const kahuna:Cut=({head,loose})=>{
  roots(head,coal,c=>-1.594+(c>0?3.961:3.051)*c,.599);
  const fall=loose('drape');
  // Outward curling waves continue below the tied section. Only the tips
  // around his shoulders are carried by the loose-length skeleton.
  for(let i=-6;i<=6;i++){
    const x=i/6,t=x*1.374,z=-Math.cos(t),j=Math.sin(4.317*i),k=Math.abs(x);
    const y=-22.64+8.32*k+.93*j,wave=1.639*Math.cos(i*2.183);
    const out=i<0?-1:1;
    lock(fall,[[x*2.01,4.461,-3.151,.737],[x*4.863,1.437,z*4.212-2.744,1.886,1.374],
      [x*5.721,-3.31,z*3.936-4.122,1.841,1.444],
      [x*8.551+wave,-7.561,z*3.691-5.135,1.824,1.141],
      [x*10.76+wave*.42,-10.236+j,z*3.318-7.581,1.67,1.429],
      [x*10.798-wave*.51,y+3.749+j,z*3.243-8.827,1.432,1.267],
      [x*11.457+out*.61,y+.641,z*3.271-8.832,.958,.654],
      [x*11.777+out*2.639,y+.171,z*3.079-9.391,.308,.254],
      [x*11.221+out*4.137,y+1.852,z*3.014-10.014,.009]],coal,
      {axis:[x,.18,z],light:[.349,.082,.042],gleam:[.774],twist:.25*x,thin:i%2!==0});
  }

  for(const s of [-1,1]){
    for(let i=0;i<4;i++){
      const t=i/3,lean=.29*Math.sin(i*1.163+s);
      lock(head,reflect([[3.946*t,2.231-2.216*t,4.541-2.438*t,.087],
        [3.825*t+.271,2.51-1.971*t+lean,4.716-1.638*t,.779,.414],
        [3.774*t+.911,3.34-2.411*t+lean,4.698-2.966*t,1.224,.567],
        [3.672*t+1.447,5.11-3.297*t,2.961-2.746*t,1.373,.726],
        [2.974*t+1.945,6.071-2.961*t,-.581,1.427,.614],
        [1.974*t+1.474,6.061-1.956*t,-3.124,.976,.522],
        [.434,5.361,-4.709,.211]],s),coal,
        {axis:[s*t,.174,1-t],light:[.41+lean*.183,.071],gleam:[.713],twist:-.173*s});
    }
    lock(head,reflect([[4.198,.857,2.674,.319],[4.469,-.276,1.941,.498,.387],
      [4.291,-1.679,1.486,.391,.278],[4.252,-2.531,1.388,.009]],s),coal,{thin:true});
    lock(fall,reflect([[3.811,.217,-2.26,.389],[5.344,-2.832,-3.627,1.12,.819],
      [7.615,-5.88,-4.908,1.113,.874],[11.316,-6.779+s*.652,-6.038,.769,.514],
      [12.802,-5.667+s*.637,-6.916,.463,.376],[12.173,-4.099+s*.593,-7.621,.011]],s),
      coal,{axis:[s*.637,.027,.867],light:[.54,.059]});
  }
  lock(loose('fringe'),[[2.417,3.657,3.465,.124],[4.566,2.826,3.364,.511,.381],
    [6.258,1.633,2.94,.373,.311],[6.437,.273,2.737,.228,.212],[5.769,-.25,2.648,.008]],coal,
    {axis:[.248,.132,1],thin:true});
  const knot:Point=[0,5.53,-4.923];
  elastic(head,gold,knot,3.146);
  head.oval([0,7.136,-7.231],[3.479,2.913,3.05],coal.return,[.143,0,.161]);
  for(let i=0;i<8;i++){
    const a=i*tau/8,x=Math.sin(a),h=Math.cos(a);
    const path:Knot[]=Array.from({length:7},(_,j)=>{
      const t=j/6,angle=t*3.1415,r=3.417*Math.sin(angle);
      const u=a+.421*(t-.5);
      return [r*Math.sin(u),7.211+2.216*Math.cos(angle)+r*.614*Math.cos(u),
        -7.334-2.451*Math.cos(angle)+r*.77*Math.cos(u),.227+1.378*Math.sin(angle),.122+.654*Math.sin(angle)];
    });
    lock(head,path,coal,{axis:[x,h*.677,h*.738],light:[.314,.091]});
  }
  for(let i=-2;i<=2;i++){
    const x=i/2,q=Math.abs(x);
    lock(head,[[.44*x,-6.069-q*.156,5.173,.053],
      [.71*x,-6.914,5.415-q*.251,.511,.51],[.741*x,-7.702,5.243-q*.294,.684,.49],
      [.52*x,-8.739+q*.371,4.906-q*.363,.348,.313],
      [.21*x,-9.521+q*.616,4.386-q*.352,.011]],coal,{axis:[x*.536,-.164,1],thin:true});
  }
};

// Follow the skull to the high tie. The narrow cornrows expose strips of
// skin from the temples, while the larger pink sections overlap.
function gathered(head:Sculpt,braided:boolean){
  const sections=braided?22:12;
  const tint=braided?loc:berry;
  if(!braided)roots(head,tint,c=>-1.536+(c>0?4.873:3.486)*c,.481);
  for(let i=0;i<sections;i++){
    const a=i*tau/sections,c=Math.cos(a),s=Math.sin(a);
    const h=(braided?-2.171+3.119*c+.207*Math.cos(5*a):-1.317+4.745*c+.169*Math.cos(5*a))/7.181;
    const r=Math.sqrt(1-h*h),start:Point=[s*r,h,c*r];
    const alignment=dot(axis,start),radial=unit(sub(start,scale(axis,alignment)));
    const path:Knot[]=Array.from({length:12},(_,j)=>{
      const t=j/11,angle=(1-t)*Math.acos(alignment);
      const [x,y,z]=add(scale(axis,Math.cos(angle)),scale(radial,Math.sin(angle)));
      const rise=1.57*smooth(.56,1,t)-(braided?.041:.371)*smooth(.211,0,t);
      const w=braided?.543+.136*Math.sin(Math.PI*t):1.332;
      return [x*(4.998+rise),y*(6.963+rise),z*(6.009+rise)-.42,
        w*smooth(braided?-.046:-.019,braided?.054:.21,t),w*(braided?.776:.64)*smooth(-.016,.114,t)];
    });
    if(!braided){
      lock(head,path,i%2?pink:berry,{axis:start,light:[.31,.07,.033],thin:true});
      continue;
    }
    rope(head,path,-1,false,start);
  }
  head.oval(tie,[2.376,2.188,2.432],tint.base,[.23,0,.12]);
  elastic(head,glow);
}

function rope(head:Sculpt,path:Knot[],band:number,ivory=false,guide:Point=[0,1,0]){
  const rows=(path.length-1)*7,frames=loft(path,guide,rows);
  head.grid(12,rows,(u,v,_i,j)=>{
    const spin=Math.sin(u*tau*3+v*131.62+.264*Math.sin(v*28.3));
    const f=frames[j],tooth=(.054*spin+.067*Math.sin(103.7*v))*f.width;
    const h=.5+.5*Math.cos(tau*u),n=.083+.363*h+.197*spin;
    const c=dye(loc.return,loc.light,n);
    return {p:pointOn(f,u*tau,tooth),c,art:[.232,0,.111]};
  },true);
  if(band<=0)return;
  const k=Math.floor(rows*band),length=ivory?6:3;
  head.grid(18,12,(u,v)=>{
    const edge=Math.min(v,1-v);
    const at=k+v*length,i=Math.floor(at),t=at-i;
    const point=(j:number)=>pointOn(frames[j],u*tau,.114+.056*smooth(.012,.147,edge));
    const p=add(scale(point(i),1-t),scale(point(i+1),t));
    const light=.704*smooth(.857,1,Math.cos(u*tau+.417));
    const base=dye(ivory?'#D7C4AF':glow,'#FFFFFF',light);
    const c=dye(ivory?'#46302C':'#0E647B',base,smooth(.074,.214,edge));
    return {p,c,art:ivory?metal:[.871,0,.323]};
  },true);
}

export const blackout:Cut=({head,loose})=>{
  gathered(head,true);
  hoops(head,.716,1.153);
  const pony=loose('pony');
  // Each braid leaves the elastic on a different arc. Catch the high
  // ones in mid-air and let only a handful reach the lowest shoulder.
  const fan=[
    [-4.6,10.6,-19.31, -8.62,-3.42, 1.03,-1],
    [-3.4,12.4,-16.12, -5.71,-9.09,-1.32,.62],
    [-2.9,8.42,-12.44, -7.42,-13.11,1.54,.438],
    [-2.4,8.05,-15.78, -4.21,-17.3,1.83,.751],
    [-1.2,9.82,-19.62, -1.34,-15.54,-1.65,-1],
    [.262,6.48,-12.79, 1.01,-12.48,.94,.293],
    [1.21,11.1,-18.87, 1.92,-10.72,-1.83,-1],
    [1.71,9.19,-16.94, 4.51,-18.34,1.15,.756],
    [2.7,10.31,-20.22, 6.41,-7.28,1.74,.524],
    [3.48,8.64,-12.36, 6.31,-14.61,-1.91,-1],
    [4.16,7.27,-14.48, 9.12,-8.41,-1.43,.699],
    [4.77,11.47,-14.97, 8.74,-1.12,-1.21,-1],
  ];
  for(const [i,[x,height,z,side,end,turn,band]] of fan.entries()){
    const offset=.895*Math.sin(i*2.837),w=.736+.113*Math.cos(i*3.88);
    rope(pony,[
      [.551+x*.357,6.495+offset,-5.437+offset,.467],
      [.611+x*.684,7.421+(height-7)*.512,-7.918,w],
      [x,height,z*.625,w*1.053],
      [side*.821,height-1.977,z*.827,w],
      [side*.969+turn*.422,height*.47+end*.127,z-.885*turn,w*1.046],
      [side+turn*.87,height*.23+end*.528,z+.931*turn,w],
      [side-turn*.37,end+2.14,z-.206*turn,w*.97],
      [side-turn*.632,end+.484,z+.321*turn,w*.899],
      [side-turn*.45,end,z+.522*turn,.026],
    ],band,i===2,unit([x*.4,1,-.26]));
  }
  for(const side of [-1,1]){
    rope(head,reflect([[3.512,.264,3.193,.091],[4.497,.121,2.626,.293],
      [5.091,-.293,1.306,.329],[5.177,-.196,-.711,.367],
      [4.724,1.417,-2.938,.504],[3.721,3.274,-4.148,.482],
      [1.521,5.613,-4.994,.229]],side),-1,false,[side,.113,.086]);
    lock(head,reflect([[4.027,.142,2.936,.064],[4.507,-.484,2.073,.259,.192],
      [4.146,-1.795,1.733,.312,.183],[4.038,-2.412,1.491,.008]],side),loc,{thin:true});
  }
};

function headset(head:Sculpt){
  const dark='#1C1726',slate='#464052';
  const band:Knot[]=Array.from({length:17},(_,i)=>{
    const a=(i/16-.5)*Math.PI;
    return [5.909*Math.sin(a),-.973+8.687*Math.cos(a),-.779-1.183*Math.cos(a),.821,.378];
  });
  head.tube(band,dark,metal,[0,1,0],3,12);
  head.tube(band.map(([x,y,z])=>[x*1.035,y*1.031,z+.526,.137]),slate,metal,undefined,2,8);
  for(const s of [-1,1]){
    const seat:Point=[5.166*s,-1.921,.014];
    for(const [height,r,d,c] of [[0,2.527,.943,dark],[.579,2.319,.94,'#353343'],
      [1.017,2.083,.719,glow],[1.183,1.957,.761,'#211D29'],[1.503,1.779,.559,slate],
      [1.786,1.388,.491,dark],[1.96,1.183,.381,glow],[2.029,1.02,.384,'#343647']] as const){
      head.oval(add(seat,[height*s,0,0]),[d,r,r*.877],c,c===glow?[.799,0,.347]:metal,22,14);
    }
  }
  head.tube([[6.418,-2.065,1.161,.209],[5.939,-2.866,2.921,.196],
    [4.821,-3.952,4.396,.161],[3.484,-4.865,5.747,.161],[2.672,-5.294,6.463,.163]],dark,metal);
  head.oval([2.551,-5.356,6.416],[.729,.567,.534],dark,metal);
  head.oval([2.527,-5.134,6.777],[.441,.256,.226],slate,metal,14,8);
  head.oval([2.346,-5.056,6.962],[.119,.074,.068],'#F4FEFF',line,8,6);
}

export const streamer:Cut=({head,loose})=>{
  gathered(head,false);
  hoops(head,.916,1.314,-4.067);
  headset(head);
  const pony=loose('pony'),fringe=loose('fringe');
  // Alternating broad curves and narrow return curls. Each row sets a
  // separate crest and free end so the ponytail opens up behind the run.
  const curls=[
    [-5.33,10.56,-14.31,-7.61,-13.93, 1.86,1.434],
    [-4.53,12.62,-17.58,-5.14,-18.62,-2.11,1.701],
    [-3.91,9.12,-11.42,-5.24,-21.34,-1.98,1.643],
    [-2.97,8.54,-18.04,-2.47,-24.42, 2.27,1.559],
    [-1.21,7.88,-12.87,-1.45,-15.19, 2.21,2.124],
    [ .71,11.68,-16.72,1.69,-19.11,-2.13,1.952],
    [1.43,8.51,-11.93, 2.27,-22.46, 1.74,1.633],
    [2.52,9.73,-18.61, 3.84,-15.21,-1.87,1.581],
    [3.94,8.58,-13.31, 4.82,-18.14, 1.88,1.217],
    [4.32,11.15,-15.19, 5.14,-9.32,-1.53,1.445],
  ];
  for(const [i,[x,height,z,wing,end,turn,w]] of curls.entries()){
    const rise=.336*Math.cos(i*2.64),n=(end-2.71)*.218;
    const side=Math.sign(x);
    lock(pony,[
      [.41+.236*x,6.474+rise,-5.806+.361*rise,.66,.632],
      [.633+.517*x,7.023+.371*(height-7),-7.139+rise,w*.949,w*.811],
      [.183+x*.834,height,z*.581,w*1.297,w*.937],
      [x*1.293,height-1.378,z*.89,w*1.347,w*1.076],
      [wing-.434*turn,2.616+rise,z+.788*turn,w*1.268,w*1.092],
      [wing-turn*1.221,2.616+n,z+.298*turn,w*1.107,w*1.017],
      [wing+turn,2.616+2*n,z-1.213*turn,w*1.032,w*.895],
      [wing+.639*turn,2.616+2.67*n,z-.743*turn,w*.916,w*.791],
      [wing-.837*turn,2.616+3.47*n,z+.461*turn,w*.772,w*.631],
      [wing-.617*turn,end+1.133,z+.971*turn,w*.497,w*.427],
      [wing-.021*turn,end,z+1.153*turn,w*.293,w*.291],
      [wing+.811*turn,end+.061,z+.749*turn,w*.142,w*.125],
      [wing+.937*turn,end+1.311,z-.124*turn,.007],
    ],i%3?pink:berry,{axis:[.721*side,.887,z< -15?-.437:.652],light:[.229+.087*rise,.079,-.017],
      gleam:[.937],twist:.569*turn});
  }
  for(const s of [-1,1]){
    lock(pony,reflect([[3.171,6.548,-9.316,.216],[6.094,5.791,-11.157,1.114,.938],
      [7.458,3.675,-12.503,1.173,.878],[8.278,.461,-12.617,.866,.667],
      [9.726,-.131,-12.273,.495,.381],[10.648,.818,-11.919,.288,.242],
      [10.492,2.079,-11.639,.011]],s),pink,
      {axis:[.68*s,.024,.912],light:[.419,.109]});
    lock(pony,reflect([[3.617,-1.017,-15.918,.127],[6.832,-3.491,-17.546,.797,.643],
      [7.991,-6.622,-16.842,.689,.513],[8.112,-9.912,-14.868,.631,.471],
      [9.064,-11.02,-14.43,.469,.366],[10.717,-10.811,-14.943,.247,.201],
      [11.091,-9.183,-15.521,.008]],s),pink,
      {axis:[.841*s,.013,-.551],thin:true,light:[.242,.092]});
  }
  for(const s of [-1,1]){
    lock(pony,reflect([[.402,6.431,-5.952,.081],[3.562,9.767,-8.718,.582,.473],
      [6.415,10.897,-11.262,.61,.551],[8.438,8.147,-13.429,.364,.28],
      [8.224,4.243,-15.183,.122,.093],[6.784,3.147,-15.972,.008]],s),pink,{thin:true});
  }

  lock(fringe,[[-.361,3.537,4.246,.199],[.154,5.373,5.061,1.134,.862],
    [1.668,5.691,5.468,1.731,1.14],[2.938,4.185,5.906,1.917,1.216],
    [3.225,2.021,5.697,1.762,1.143],[4.619,.823,5.173,1.457,.969],
    [5.317,-.518,4.962,.821,.643],[5.152,-2.096,4.733,.462,.362],
    [4.073,-2.36,4.583,.008]],pink,{axis:[.073,.113,1],light:[.368,.126,.026],twist:-.118});
  lock(fringe,[[.133,4.735,3.19,.189],[1.269,6.158,3.786,1.29,1.066],
    [3.558,5.644,4.058,1.629,1.044],[5.126,3.448,3.972,1.672,1.113],
    [6.984,2.441,3.567,1.143,.887],[8.036,2.975,3.049,.494,.391],
    [7.816,4.154,2.669,.011]],pink,{light:[.442,.103],twist:.274});
  lock(fringe,[[3.073,3.103,3.336,.219],[4.679,1.736,4.251,1.387,.838],
    [6.271,1.31,3.794,1.129,.847],[7.153,.066,3.527,.713,.498],
    [6.773,-1.349,3.182,.007]],berry,{thin:true});
  lock(fringe,[[.367,4.641,3.743,.017],[1.934,6.894,3.865,.291,.257],
    [4.472,7.066,3.753,.301,.226],[5.844,5.894,3.571,.189,.14],
    [5.877,4.694,3.398,.011]],pink,{thin:true});
};
