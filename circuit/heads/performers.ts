import { reflect } from '../../toon/heads/mane';
import { add, dot, scale, sub, tau, unit, type Knot, type Point } from '../../toon/heads/mesh';
import { dye, gold, line, loft, pointOn, smooth, type Sculpt } from '../../toon/heads/sculpt';
import { coal, lock, hoops, metal, roots, type Hair, type Cut } from './styles';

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

export const kahuna:Cut=({head,loose,form})=>{
  roots(head,coal,c=>-1.594+(c>0?3.961:3.051)*c,.599);
  const fall=loose('drape');
  // Outward curling waves continue below the tied section. Only the tips
  // around his shoulders are carried by the loose-length skeleton.
  for(let i=-6;i<=6;i++){
    const x=i/6,t=x*1.374,z=-Math.cos(t),j=Math.sin(4.317*i),k=Math.abs(x);
    const y=-21.936+8.632*k+1.731*j,wave=1.941*Math.cos(i*2.183);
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
  const warm:Hair={...coal,base:'#362729',light:'#493937',glint:'#8C726C'};
  for(let i=-4;i<=4;i++){
    const a=i/4,x=Math.sin(a*1.41),s=i<0?-1:1,j=Math.sin(2.132*i);
    const y=-18.272+6.721*Math.abs(a)+1.813*j;
    const z=-11.773+.984*x*x+1.342*j;
    const h=x*10.923;
    const path:Knot[]=[
      [1.374*x,4.196,-4.224,.133],[3.918*x,2.163,-5.711,.981,.663],
      [5.739*x,-1.734,-8.384+.421*j,1.166,.933],
      [h*.761+2.279*j,-5.183+j,-9.718,1.067,.861],
      [h-2.148*j,(y-2)*.53,z-.317,1.134,.913],
      [h-1.796*j,y+2.073,z-1.873,.921,.669],
      [h+.581*j,y+.516,z-.917,.736,.477],
      [h+s*2.549,y+.843,z+.713,.433,.277],
      [h+s*2.941,y+2.042,z+1.072,.186,.115],
      [h+s*2.481,y+2.951,z+.694,.008],
    ];
    lock(fall,path,i%2?warm:coal,{axis:[.269*x,.214,-1],thin:true,
      light:[.341,.133,.067],twist:.426*j});
    if(i%2)lock(fall,path.map(([x,y,z,w]):Knot=>[x-s*.728,y-.615,z+.344,w*.319]),coal,
      {axis:[x,.087,-1],thin:true});
  }
  const knot:Point=[0,5.53,-4.923];
  elastic(head,gold,knot,3.146);
  head.oval([0,7.136,-7.231],[3.479,2.913,3.05],coal.return,[.143,0,.161]);
  for(let i=0;i<8;i++){
    const a=i*tau/8,x=Math.sin(a),h=Math.cos(a);
    const path:Knot[]=Array.from({length:7},(_,j)=>{
      const t=j/6,angle=t*3.1415,r=(3.421+.257*Math.sin(3*a))*Math.sin(angle);
      const u=a+.917*(t-.5);
      return [r*Math.sin(u),7.211+2.216*Math.cos(angle)+r*.614*Math.cos(u),
        -7.334-2.451*Math.cos(angle)+r*.77*Math.cos(u),.227+1.378*Math.sin(angle),.122+.654*Math.sin(angle)];
    });
    lock(head,path,coal,{axis:[x,h*.677,h*.738],light:[.314,.091]});
  }
  // Let short coils escape the topknot on the sides and at the nape.
  for(const s of [-1,1]){
    const salt=s<0?1.037:-.533;
    lock(head,reflect([[.812,6.158,-6.991,.104],[1.143,8.265,-6.281,.943,.759],
      [2.327,9.426+salt,-6.894,.859,.677],[4.118,9.184+salt,-7.621,.647,.52],
      [5.338,8.177+salt,-8.648,.451,.34],[5.512,6.93+salt,-8.962,.286,.197],
      [4.908,6.131+salt,-8.436,.044]],s),coal,{axis:[s*.46,.433,.592],light:[.339,.093]});
    lock(head,reflect([[1.607,6.784,-6.21,.387],[3.746,6.274,-5.783,.954,.723],
      [4.601,4.934,-6.081,.894,.564],[5.484,4.136,-6.773,.554,.398],
      [6.186,4.466+.394*salt,-7.359,.378,.189],[6.708,5.561+.749*salt,-8.436,.193],
      [6.219,6.318+.846*salt,-8.742,.011]],s),coal,{light:[.397,.114],thin:true});
    for(const [i,dy] of [-.372,.743].entries()){
      lock(head,reflect([[.563,6.792,-6.776,.053],[2.493,8.852+dy,-7.116-.93*i,.354],
        [4.16,8.937+dy,-7.371,.236],[5.618,7.713+dy,-7.946,.136],
        [5.416,6.476+dy,-8.891,.011]],s),coal,{thin:true});
    }
  }
  // Fine shadow hairs continue along his angular jaw. The chin lock is
  // separated from the broad smile at rest and during the open call.
  for(const s of [-1,1]){
    for(let i=0;i<16;i++){
      const t=i/16,x=s*(.961+2.816*t),y=-6.741+1.489*t+.09*Math.sin(i*5.16+s);
      head.stroke([[x,y+.149,.004],[x+.05*s,y,.022],[x+.016*s,y-.071,.008]],
        form.at(.069),i%2?warm.base:'#6A312A');
    }
    lock(head,reflect([[.167,-6.251,5.387,.053],[.614,-6.776,5.631,.294,.271],
      [1.023,-7.391,5.612,.431,.342],[1.268,-7.925,5.374,.277,.152],
      [1.123,-8.559,4.954,.011]],s),warm,{axis:[s*.264,.1,1],thin:true});
    lock(head,reflect([[3.113,.478,3.513,.024],[3.641,1.774,4.182,.411,.313],
      [4.132,2.512,3.741,.621,.343],[4.987,3.116,1.558,.598,.334],
      [5.176,3.755,-.631,.337,.186],[4.934,5.043,-2.673,.007]],s),warm,
      {axis:[s*.691,.351,.77],thin:true});
  }
  for(let i=-2;i<=2;i++){
    const x=i/2,q=Math.abs(x);
    lock(head,[[.44*x,-6.069-q*.156,5.173,.053],
      [.71*x,-6.914,5.415-q*.251,.511,.51],[.741*x,-7.702,5.243-q*.294,.684,.49],
      [.52*x,-8.739+q*.371,4.906-q*.363,.348,.313],
      [.21*x,-9.521+q*.616,4.386-q*.352,.011]],coal,{axis:[x*.536,-.164,1],thin:true});
  }
};

function cornrows(head:Sculpt){
  // Latitude and longitude on the skull. At the temples the part turns
  // sideways, then climbs behind the upper ear to meet the high tie.
  const rows=[
    [0,.342,0,.961,0,1.436,.233],
    [.272,.331,.412,.873,.838,1.32,.859],
    [.546,.297,.782,.752,1.424,1.097,1.302],
    [.803,.229,1.179,.652,1.812,.955,1.642],
    [.898,.089,1.368,.379,1.948,.727,1.991],
    [.931,-.058,1.439,.125,2.082,.506,2.247],
    [1.016,-.184,1.647,-.054,2.183,.271,2.514],
    [1.388,-.417,1.954,-.213,2.344,.12,2.83],
    [1.786,-.631,2.213,-.343,2.513,.064,3.163],
    [2.166,-.67,2.464,-.382,2.709,.013,3.538],
    [2.591,-.72,2.728,-.421,2.894,-.017,3.97],
    [2.912,-.751,3.001,-.447,3.077,-.04,4.317],
  ];
  const point=(a:number,b:number,side:number):Point=>[
    side*5.079*Math.sin(a)*Math.cos(b),6.914*Math.sin(b),-.391+6.147*Math.cos(a)*Math.cos(b)
  ];
  const front=unit([-.03,.639,.767]);
  for(const side of [-1,1])for(const [i,[a,b,c,d,e,f,g]] of rows.entries()){
    if(side<0&&i===0)continue;
    const guide=point(a,b,side);
    const r=2.17,u=.606*g-.143;
    const outer:Point=add([side*r*Math.sin(u),0,0],scale(front,r*Math.cos(u)));
    const start=point(a,b,side);
    const path:Knot[]=[
      [...start,.041,.074],
      [...point(.857*a+.143*c,.877*b+.123*d,side),.401,.316],
      [...point(.563*a+.437*c,.601*b+.399*d,side),.559,.461],
      [...point(c,d,side),.639,.497],
      [...point(.57*c+.43*e,.591*d+.409*f,side),.619,.488],
      [...point(e,f,side),.627,.504],
      [...add(add(tie,scale(axis,-2.743)),scale(outer,1.37)),.656,.483],
      [...add(add(tie,scale(axis,-1.384)),scale(outer,1.221)),.572,.492],
      [...add(tie,outer),.426,.351],
    ];
    rope(head,path,-1,false,unit(guide));
  }
  // Tucked baby hairs between the turns, stopping ahead of the ear.
  for(const s of [-1,1]){
    for(const [i,y] of [.858,-.269,-1.072].entries()){
      const x=3.644+.159*i;
      lock(head,reflect([[x,y+.456,3.716-.216*i,.016],[x+.417,y+.083,3.302-.231*i,.163],
        [x+.749,y-.197,2.631-.247*i,.142],[x+.904,y+.033,2.086-.271*i,.006]],s),
        loc,{thin:true,axis:[s,.041,.323]});
    }
  }
  head.oval(tie,[2.389,2.197,2.418],loc.base,[.232,0,.124]);
  elastic(head,glow,tie,2.847);
}

function gathered(head:Sculpt){
  const sections=12,tint=berry;
  roots(head,tint,c=>-1.536+(c>0?4.873:3.486)*c,.481);
  for(let i=0;i<sections;i++){
    const a=i*tau/sections,c=Math.cos(a),s=Math.sin(a);
    const h=(-1.317+4.745*c+.169*Math.cos(5*a))/7.181;
    const r=Math.sqrt(1-h*h),start:Point=[s*r,h,c*r];
    const alignment=dot(axis,start),radial=unit(sub(start,scale(axis,alignment)));
    const path:Knot[]=Array.from({length:12},(_,j)=>{
      const t=j/11,angle=(1-t)*Math.acos(alignment);
      const [x,y,z]=add(scale(axis,Math.cos(angle)),scale(radial,Math.sin(angle)));
      const rise=1.57*smooth(.56,1,t)-.371*smooth(.211,0,t);
      const w=1.332;
      return [x*(4.998+rise),y*(6.963+rise),z*(6.009+rise)-.42,
        w*smooth(-.019,.21,t),w*.64*smooth(-.016,.114,t)];
    });
    lock(head,path,i%2?pink:berry,{axis:start,light:[.31,.07,.033],thin:true});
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
  const k=Math.floor((rows-7)*band),length=ivory?4:2.47;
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
  cornrows(head);
  hoops(head,.716,1.153);
  const pony=loose('pony');
  // Each braid leaves the elastic on a different arc. Catch the high
  // ones in mid-air and let only a handful reach the lowest shoulder.
  const fan=[
    [-5.46,8.76,-17.31, -8.66,-2.78,-.97,-1],
    [-3.92,10.64,-17.94, -6.67,-9.56,-.87,.64],
    [-3.32,7.27,-11.62, -6.72,-12.76,.89,.414],
    [-2.27,6.72,-14.62, -4.11,-15.22,1.53,.774],
    [-1.71,9.84,-20.67, -2.86,-16.26,-1.67,-1],
    [-2.27,6.48,-13.19, -1.19,-12.46,-.63,.23],
    [-1.31,10.711,-18.91, -2.23,-6.84,-1.43,-1],
    [ .36,8.57,-17.61,  1.64,-17.71,1.78,.726],
    [-.82,9.97,-20.89,  1.16,-9.42,1.31,.541],
    [1.27,7.92,-13.83,  3.96,-14.29,-.91,-1],
    [2.18,6.79,-12.79,  5.61,-9.37,-1.22,.663],
    [3.49,8.04,-15.12,  6.71,-4.46,.59,-1],
  ];
  for(const [i,[x,height,z,side,end,turn,band]] of fan.entries()){
    const offset=.895*Math.sin(i*2.837),w=.736+.113*Math.cos(i*3.88);
    rope(pony,[
      [.551+x*.357,6.495+offset,-5.437+offset,.467],
      [.503+x*.489,7.19+(height-7)*.463,-7.637,w],
      [x,height+.237,z*.608,w*1.073],
      [x*.484+side*.556,height-1.647,z*.843,w*1.061],
      [side*.936+turn*.581,height*.572+end*.239,z-.119*turn,w*1.071],
      [side*1.087+turn*.626,height*.276+end*.594,z+.781*turn,w*1.062],
      [side-turn*.164,end+(end< -7?2.14:1.427),z+.339*turn,w*1.031],
      [side-turn*.438,end+.434,z-.076*turn,w*.924],
      [side-turn*.461,end-.158,z-.226*turn,w*.639],
      [side-turn*.337,end-.393,z-.337*turn,.027],
    ],band,i===2,unit([x*.4,1,-.26]));
  }
  for(const side of [-1,1]){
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
      head.oval(add(seat,[height*s,0,0]),[d,r,r*.969],c,c===glow?[.799,0,.347]:metal,22,14);
    }
    // The circular cup sits behind a cyan inset, a brushed ring, the
    // swivel bracket and two fasteners. All of it stays on the cranium.
    const rim=(radius:number,y:number,depth:number,start:number,end:number,width:number,c:string)=>{
      const sections=Math.ceil((end-start)*5);
      const edge:Knot[]=Array.from({length:sections+1},(_,i)=>{
        const angle=start+(end-start)*i/sections;
        return [s*(5.166+depth),y+radius*Math.cos(angle),.014+radius*Math.sin(angle),width];
      });
      head.tube(edge,c,c===glow?[.815,0,.243]:metal,[s,0,0],1,7);
    };
    rim(1.688,-1.921,1.733,0,tau,.083,'#10101C');
    rim(1.667,-1.921,1.781,-1.331,.536,.057,'#898496');
    rim(1.454,-1.921,1.82,1.941,4.438,.05,'#706185');
    rim(.786,-1.921,2.293,-2.478,1.356,.051,glow);
    rim(.392,-1.921,2.419,-.151,2.81,.033,'#9B94A8');
    for(const a of [-.372,1.652,3.261,4.633]){
      head.oval(add(seat,[s*1.923,1.536*Math.cos(a),1.536*Math.sin(a)]),
        [.073,.087,.087],'#DEE0EA',metal,10,6);
    }
    const bracket:Knot[]=[[s*5.766,1.976,-1.376,.329],[s*5.994,.863,-1.22,.379],
      [s*6.416,-.033,-1.062,.307],[s*6.653,-.442,-.978,.211]];
    head.tube(bracket,dark,metal,[s,0,0],3,9);
    head.tube(bracket.map(([x,y,z])=>[x+s*.287,y,z+.147,.049]),glow,line,[s,0,0],2,8);
    head.oval([s*6.768,-.391,-.977],[.134,.143,.154],slate,metal,10,7);
  }
  head.tube([[6.418,-2.065,1.161,.209],[5.939,-2.866,2.921,.196],
    [4.821,-3.952,4.396,.161],[3.484,-4.865,5.747,.161],[2.672,-5.294,6.463,.163]],dark,metal);
  head.oval([2.551,-5.356,6.416],[.729,.567,.534],dark,metal);
  head.oval([2.527,-5.134,6.777],[.441,.256,.226],slate,metal,14,8);
  head.oval([2.346,-5.056,6.962],[.119,.074,.068],'#F4FEFF',line,8,6);
  head.tube([[6.418,-1.981,1.218,.043],[5.942,-2.744,3.126,.04],
    [4.883,-3.821,4.518,.041],[3.429,-4.735,5.897,.021]],'#8A809B',metal);
  head.oval([2.986,-5.196,6.207],[.36,.436,.421],glow,[.893,0,.29],16,10);
  for(let i=-1;i<=1;i++){
    head.oval([2.527+i*.153,-5.479,6.931],[.045,.118,.05],slate,metal,8,5);
  }
}

export const streamer:Cut=({head,loose})=>{
  gathered(head);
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

  // Unequal helical locks flow out over the big S waves. Each turns
  // back on itself in depth, with a different number of visible bends.
  for(const s of [-1,1]){
    for(const [k,[w,h,drop,spiral,phase]] of [
      [7.473,7.259,-10.917,1.444,.341],
      [6.146,2.342,-17.716,1.697,1.831],
      [3.647,6.113,-21.719,2.736,1.147],
      [1.232,5.218,-23.169,2.291,3.217],
    ].entries()){
      const curls:Knot[]=Array.from({length:18},(_,j)=>{
        const t=j/17,angle=t*tau*spiral+phase+s*.691;
        const width=1.697+.466*Math.cos(4.775*angle/spiral);
        const x=w+Math.sin(angle)*(width+.184)+.858*Math.sin(t*7.13+phase);
        const end=drop+Math.sin(k+s*2.716)*2.127;
        const y=h+t*(end-h)-.722*Math.cos(angle)+.491*Math.sin(angle);
        const z=(k===0?-13.361:k===1?-16.061:-18.147)-width*Math.cos(angle);
        const r=.017+(.749-.257*t)*Math.sin(Math.PI*t)**.519;
        return [s*x,y,z,r,.751*r];
      });
      curls.unshift([s*w*.546,h-.324,-12.311,.098]);
      lock(pony,curls,k%2?pink:berry,{thin:true,axis:[s*.719,.077,-.831],
        light:[.27,.121,.014],twist:1.371*s});
      if(k<2)lock(pony,curls.map(([x,y,z,w],i):Knot=>[
        x+s*.227,y-.821,z+.492*Math.sin(i*.613),w*.386]),pink,{thin:true});
    }
    lock(pony,reflect([[2.316,7.829,-7.441,.143],[3.823,10.96,-8.121,1.218,.873],
      [5.844,11.928,-9.597,.933,.659],[7.336,10.956,-11.419,.624,.499],
      [8.031,8.414,-11.583,.489,.337],[7.577,6.441,-10.981,.246,.176],
      [6.856,5.789,-9.169,.012]],s),pink,{light:[.284,.143],axis:[s*.79,.25,.66]});
    lock(pony,reflect([[3.237,5.933,-8.791,.142],[5.282,8.174,-10.388,1.12,.891],
      [7.194,7.226,-11.849,1.163,.933],[7.721,5.271,-14.132,.877,.664],
      [8.714,4.597,-15.416,.777,.49],[9.472,4.629,-16.51,.478,.291],
      [10.452,5.892,-17.07,.297,.163],[10.138,7.131,-16.749,.009]],s),pink,
      {light:[.309,.132],axis:[s*.63,.21,-.55],thin:true});
  }
  lock(fringe,[[-.331,4.83,4.499,.018],[-1.759,5.087,5.083,.414,.293],
    [-3.002,4.141,4.947,.647,.469],[-4.077,2.143,4.193,.454,.352],
    [-5.108,1.531,3.186,.242,.163],[-5.684,1.874,2.787,.008]],pink,{light:[.374,.152],thin:true});
  lock(fringe,[[.594,5.231,4.845,.092],[1.882,6.087,6.537,.578,.447],
    [3.363,4.967,6.836,.672,.586],[4.292,2.586,6.529,.479,.318],
    [5.267,1.723,6.021,.364,.21],[6.194,1.908,5.702,.173,.125],
    [6.819,2.672,5.224,.011]],pink,{light:[.258,.126],twist:.435});
  lock(fringe,[[.619,4.887,5.068,.078],[1.56,4.168,6.636,.593,.423],
    [1.814,2.151,6.53,.641,.541],[2.673,.963,6.329,.451,.331],
    [4.037,1.156,5.612,.422,.324],[4.838,.121,5.501,.285],
    [4.283,-.737,5.253,.009]],pink,{light:[.369,.131],thin:true});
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
