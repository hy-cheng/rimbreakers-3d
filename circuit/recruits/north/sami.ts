import type {Style} from '../style';
import { reflect } from '../../../toon/heads/mane';
import { clamp, mix, tau, type Knot, type Point } from '../../../toon/heads/mesh';
import { dye, line, loft, pointOn, section, smooth, type Brush, type Sculpt } from '../../../toon/heads/sculpt';
import { ribbon, satin, type Silk } from './silk';

const ink='#180C21',plum='#4E114C',berry='#95137C',orchid='#CE43B3';
const lacquer:Point=[.27,0,.428];
const ocean:Silk={base:'#10B7BF',dark:'#075265',edge:'#082934',light:'#79FBF4'};
const bell=(x:number)=>Math.exp(-x*x);

// The hood closes under the chin and runs continuously around the back of
// the ears. The turned cheek of the mask meets this black fabric in profile.
const hoodCuts=[
  [-7.98,.031,4.29,4.24],[-7.81,1.59,5.13,2.413],[-7.37,2.49,5.61,-.22],
  [-6.61,3.51,5.94,-2.29],[-5.68,4.13,6.01,-3.63],[-4.1,5.16,6.12,-5.21],
  [-2.82,5.684,5.84,-6.18],[-1.66,5.621,5.69,-6.537],[.28,5.497,5.7,-6.82],
  [2.31,5.35,5.55,-6.541],[4.14,4.69,4.61,-5.61],[5.33,3.829,3.47,-4.66],
  [6.37,2.502,2.17,-3.261],[7.04,1.014,.427,-1.37],[7.273,.018,-.34,-.41],
];

function hood(head:Sculpt){
  head.grid(92,63,(u,v)=>{
    const y=mix(-7.98,7.273,v),[,w,f,b]=section(hoodCuts,y);
    const a=(u-.5)*tau,s=Math.sin(a),c=Math.cos(a);
    const seam=bell(s*19),pinch=smooth(.56,.99,v)*(.103*seam+.053*Math.cos(8*a));
    const fold=.132*bell((y+4.96-c*.66)/.34)+.076*bell((y+5.7-c*.47)/.27);
    const gain=1+pinch*.12+fold*.274*smooth(.064,-.34,c);
    // The cheek fold belongs behind the hard shell. Subtract the depth of
    // the turned rim from the lining so the cloth cannot cut across it.
    const recess=1.316*smooth(-.86,-3.21,y)*smooth(.075,.563,c);
    const p:Point=[s*w*gain,y,mix(b,f,.5)+.5*(f-b)*(c>0?c**.806:c)*gain-recess];
    const crest=dye('#170F20','#39263F',.33+.53*smooth(.37,.86,v)+fold*.8+.14*Math.cos(a*9));
    return {p,c:dye(crest,'#0E0A14',.58*seam+.41*bell((y+5.43-c*.6)/.26)),art:[.18,0,.056]};
  },true);
}

// An elliptical cross section returns into the hood at each side. Relief
// on the central ridge, sockets, cheekbones and split chin is in the shell.
const profile=[
  [-8.143,.009,5.012,4.98],[-8.04,1.19,5.64,4.47],[-7.52,2.04,6.07,3.69],
  [-6.69,2.827,6.36,3.017],[-5.41,3.687,6.588,2.614],[-3.69,4.469,6.689,2.336],
  [-2.031,4.949,6.603,2.153],[-.283,5.113,6.514,2.037],[1.47,5.062,6.18,2.001],
  [2.81,4.79,5.86,1.972],[3.969,4.349,5.308,1.823],
];
function relief(x:number,y:number){
  const [,w,f,b]=section(profile,y),u=Math.abs(x);
  const round=Math.max(0,1-(x/w)**2)**.425;
  const cheek=.197*bell((u-3.3)/1.17)*bell((y+2.343)/.92);
  const eye=.198*bell((u-2.087)/1.41)*bell((y+.816-.32*u)/.93);
  const chin=.181*bell((u-.921)/.64)*bell((y+7.341)/.59);
  return mix(b,f,round)+cheek+chin-eye;
}
const onto=(d:number)=>(x:number,y:number):Point=>[x,y,relief(x,y)+d];

function shell(head:Sculpt){
  head.grid(92,64,(u,v)=>{
    const angle=(u-.5)*Math.PI*.9999,t=Math.sin(angle),y=mix(-8.143,1.219+1.688*Math.cos(angle),v);
    const x=section(profile,y)[1]*t;
    const ridge=bell(x/.88),jaw=.31*bell((y+7.217)/.546);
    const high=dye('#80106C','#BB2C99',.476+ridge*.31+.144*Math.sin(y*1.1)+jaw);
    const low=dye(high,plum,.59*smooth(.663,.997,Math.abs(t))+.371*bell((y+6.673)/.274));
    return {p:onto(0)(x,y),c:dye(low,ink,smooth(.926,.996,Math.abs(t))),art:lacquer};
  });
  head.grid(44,9,(u,v)=>{
    const x=(u-.5)*4.18,y=-8.143+.119*x*x;
    const [,w]=section(profile,y);
    return {p:[x*(1-.23*v),y+.83*v,relief(clamp(x,-w,w),y)-1.916*v],c:plum,art:lacquer};
  },false,true);
  const binding=[
    [.93,-.077,'#671353'],[.941,.026,'#52104B'],[.966,.143,'#3A113C'],
    [.99,.216,'#2B0E31'],[1.012,.103,'#26102D'],[1.019,-.198,'#210D2B'],
    [1.01,-.521,'#23112D'],[.968,-1.341,'#170D21'],[.877,-2.136,ink],
  ] as const;
  for(const s of [-1,1]){
    // A continuous dark plum ferrule rolls over the edge and back into
    // the hood. Its front lip follows the same cheek section as the enamel.
    head.grid(binding.length-1,82,(u,v,i)=>{
      const y=mix(-8.131,1.504,v),[,w]=section(profile,y);
      const [span,inset,c]=binding[i];
      const z=relief(.936*w,y)+inset-.998*u;
      return {p:[s*w*span,y,z],c,art:lacquer};
    },false,s<0);
    // Both cyan bars turn out of sight around the cheekbone.
    for(const k of [0,1]){
      head.grid(35,4,(u,v)=>{
        const y=-3.02-.938*k+(.686-.11*k)*u+1.037*u*u+(.43+.125*u)*v;
        const w=section(profile,y)[1],x=mix(2.51+.584*k+.107*v,w*.945,u);
        return {p:onto(.054)(s*x,y),c:dye('#12A9BB','#57ECE5',v*(1-.51*u)),art:satin};
      },false,s<0);
    }
  }
}

function eyes(head:Sculpt){
  for(const s of [-1,1]){
    const mark=(path:Brush[],color:string,d:number)=>
      head.stroke(path.map(([x,y,w])=>[s*x,y,w]),onto(d),color,line);
    // A black recess under each angry orbital shelf, edged at the bottom
    // by a raised secondary lid. No eye of the underlying actor shows.
    const socket=(u:number)=>{
      const x=mix(.518,4.301,u);
      const top=-.82+1.892*u**1.437;
      return [x,top,top-1.236*Math.sin(Math.PI*u)**.655];
    };
    head.grid(42,7,(u,v)=>{
      const [x,top,bottom]=socket(u),y=mix(bottom,top,v);
      return {p:onto(.063)(x*s,y),c:dye('#070410','#230827',.49*(1-v)),art:line};
    },false,s<0);
    const lineAt=(drop:number,r:number):Brush[]=>Array.from({length:13},(_,i)=>{
      const u=i/12,[x,,y]=socket(u);
      return [x,y-drop*Math.sin(u*Math.PI),.002+r*Math.sin(u*Math.PI)];
    });
    mark(lineAt(.084,.117),'#380937',.081);
    mark(lineAt(.259,.093),'#C332A4',.091);
    mark(lineAt(.46,.041),'#5A124E',.077);

    // Curved brow wedge with a broad lit plane and dark rolled underside.
    head.grid(46,14,(u,v)=>{
      const x=.184+4.318*u+.221*Math.cos(v*Math.PI)*Math.sin(Math.PI*u);
      const y0=-.714+.206*bell(u/.092)+1.792*u**1.71;
      const h=.261+2.377*Math.sin(Math.PI*u)**.51;
      const y=y0+v*h;
      const d=.1+(.912-.369*u)*smooth(0,.143,u)*smooth(1,.711,u)
        *(.347+.653*Math.sin(v*Math.PI)**.473)*(1-.76*v);
      const c=dye('#490B3E','#BD279E',smooth(.032,.31,v));
      const light=dye(c,'#FB68CE',.56*bell((v-.284-.084*u)/.122)*smooth(.861,.391,u));
      return {p:onto(d)(s*x,y),c:dye(light,berry,smooth(.578,1,v)),art:lacquer};
    },false,s<0);
    mark([[.307,-.114,.037],[.293,.436,.083],[.684,.996,.071],[1.269,1.598,.049],
      [1.854,2.942,.008]],'#51104A',.196);
    mark([[.214,-.177,.031],[.332,-.643,.086],[.951,-.79,.096],
      [2.23,-.413,.072],[3.99,.797,.007]],ink,.279);
  }
}

function muzzle(head:Sculpt){
  // The lower bridge and two nostrils project in front of the cheek shell.
  head.tube([[0,-.237,6.344,.081],[0,-1.251,6.501,.394,.571],
    [0,-2.33,6.913,.56,.718],[0,-3.167,7.003,.687,.807],
    [0,-3.631,6.898,.422,.547],[0,-3.82,6.591,.057]],'#AD208D',lacquer);
  head.tube([[-.11,-.948,6.977,.011],[-.021,-1.829,7.443,.087],
    [-.08,-2.728,7.761,.133],[-.051,-3.286,7.815,.052]],'#E859C1',satin);
  for(const s of [-1,1]){
    head.oval([.831*s,-3.011,6.661],[.576,.576,.674],'#AE218E',lacquer,22,13);
    head.tube(reflect([[.341,-3.571,7.24,.054],[.7,-3.332,7.369,.154],
      [.981,-3.113,7.371,.133],[1.327,-3.248,7.083,.049]],s),ink,line,undefined,4,9);
    head.tube(reflect([[.721,-2.562,7.069,.011],[1.089,-2.681,7.171,.093],
      [1.329,-2.941,7.031,.008]],s),'#ED6AC4',satin,undefined,4,8);
    head.stroke([[s*1.239,-2.99,.014],[s*1.596,-3.498,.087],
      [s*2.418,-3.508,.15],[s*2.959,-4.015,.096],[s*3.012,-4.848,.011]],onto(.124),plum);
  }

  const gums=(x:number)=>{
    const u=Math.abs(x)/2.73,open=Math.sqrt(Math.max(0,1-u**8));
    const mid=-5.126-.119*u;
    return [mid+open*(.607+.877*u*u),mid-open*(.748+.688*u*u)];
  };
  head.grid(52,9,(u,v)=>{
    const x=(u-.5)*5.46,[t,b]=gums(x);
    return {p:onto(.097)(x,mix(b,t,v)),c:dye('#1D091D','#070411',v),art:line};
  });
  for(const row of [0,1]){
    const rim:Knot[]=Array.from({length:37},(_,i)=>{
      const x=2.721*(i/18-1),y=gums(x)[row];
      return [...onto(.193)(x,y),.131+.054*Math.cos(x*2.4),.21];
    });
    head.tube(rim,plum,lacquer,undefined,2,9);
    head.tube(rim.map(([x,y,z],i)=>[x,y+(row?-.13:.117),z+.047,
      .011+.112*Math.sin(i/36*Math.PI)]),row?orchid:berry,lacquer,undefined,2,8);
    for(let i=0;i<7;i++){
      const center=(i-3)*.471;
      head.grid(6,5,(u,v)=>{
        const x=center+(u-.5)*(.449-.043*Math.abs(v-.51));
        const dy=(row?1:-1)*(.091+v*(.306+.068*Math.cos(i*2.137))-.07*(u-.5)**2);
        const y=gums(x)[row]+dy,d=.163+.115*Math.sin(u*Math.PI)+.09*Math.sin(v*Math.PI);
        const c=dye('#A96D51','#FFF3D5',.388+.596*v+.173*Math.sin(Math.PI*u));
        return {p:onto(d)(x,y),c,art:[.53,0,.188]};
      },false,!row);
    }
  }
  // Upturned ivory fangs stand proud of the lip on both sides.
  for(const s of [-1,1]){
    const tusk=reflect([[1.79,-6.376,6.373,.063],[1.942,-6.011,6.651,.393,.373],
      [2.077,-5.391,6.96,.371,.303],[2.177,-4.719,7.019,.242,.211],
      [2.123,-4.031,6.899,.067],[2.082,-3.839,6.87,.017]],s);
    const frames=loft(tusk,[0,0,1],24);
    head.grid(18,24,(u,v,_i,j)=>{
      const f=Math.cos(tau*u),c=dye('#814634','#FFE6B9',smooth(-.42,.72,f)*smooth(-.03,.24,v));
      return {p:pointOn(frames[j],tau*u),c:dye(c,'#FFFFF2',.66*smooth(.72,.99,f)),art:ivory};
    },true);
  }
}
const ivory:Point=[.32,0,.436];

function band(head:Sculpt,tails:Sculpt){
  const loop=(a:number,v:number,d:number):Point=>{
    const c=Math.cos(a),s=Math.sin(a);
    const y=.26+1.85*c+.527*c*c+.097*s+(v-.5)*(1.958-.501*s*s);
    const t=Math.sqrt(Math.max(.08,1-(y/7.89)**2));
    const r=d+.15*Math.sin(v*Math.PI)+.051*Math.sin(v*9+2*a);
    return [s*((5.609+.786*Math.max(c,0))*t+r),y,-.439+c*((c>0?7.866:6.907)*t+r)];
  };
  head.grid(96,15,(u,v)=>{
    const a=tau*u,f=.57+.191*Math.sin(a*5+v*3.4)+.191*Math.cos(a*7-2*v);
    const cyan=dye(ocean.base,ocean.light,f*(.23+.39*smooth(.3,.87,v)));
    const shadow=.393*bell((v-.227-.091*Math.sin(3*a))/.076)+.83*smooth(.405,.501,Math.abs(v-.5));
    return {p:loop(a,v,.02),c:dye(cyan,ocean.dark,clamp(shadow)),art:satin};
  },true);
  for(const v of [0,1]){
    head.grid(96,3,(u,t)=>({p:loop(u*tau,v,.044-t*1.474),c:ocean.dark,art:satin}),true,v===0);
    head.grid(96,2,(u,t)=>({p:loop(u*tau,v+(v?-.024:.024)*t,.058),
      c:v?'#52F8EE':ocean.edge,art:satin}),true,v===1);
  }
  for(const s of [-1,1]){
    const horn=reflect([[2.217,2.159,5.718,.134],[2.34,2.821,6.661,.796,.686],
      [2.987,3.652,6.997,.816,.711],[3.618,4.921,7.121,.647,.606],
      [3.753,6.272,7.221,.413,.377],[3.589,7.457,7.374,.154,.131],
      [3.403,8.031,7.438,.011]],s);
    const frames=loft(horn,[0,0,1],36);
    head.grid(24,36,(u,v,_i,j)=>{
      const h=Math.cos(u*tau-.26*s),t=smooth(.394,.673,v+.069*h);
      const base=dye('#721362','#14C6D1',t),light=dye('#DD44BB','#B4FFFF',t);
      const c=dye(base,light,(.22+.461*smooth(.576,1,h))*smooth(.044,.412,v));
      return {p:pointOn(frames[j],u*tau),c:dye(c,'#2B123C',.52*smooth(.419,-.66,h)),art:lacquer};
    },true);
  }
  head.oval([4.94,-.244,-3.192],[1.013,.795,.948],ocean.dark,satin);
  head.tube([[4.311,-.897,-3.632,.181],[5.156,-.757,-3.789,.45],
    [5.622,.167,-3.538,.426],[5.048,.431,-2.706,.251]],ocean.base,satin);
  ribbon(tails,[[4.657,.058,-2.872,.471,.138],[6.14,-.331,-4.097,.456,.11],
    [8.029,.04,-5.61,.81,.113],[10.51,1.239,-7.907,1.067,.112],
    [13.011,1.641,-9.391,1.302,.106],[15.691,.394,-10.616,1.557,.079]],ocean,-.674,.686);
  ribbon(tails,[[4.678,-.054,-2.876,.357,.127],[6.401,-1.507,-4.434,.728,.17],
    [8.023,-3.109,-5.961,1.118,.135],[10.748,-3.701,-8.016,1.274,.137],
    [13.416,-3.38,-10.32,1.343,.154],[15.948,-4.06,-12.29,1.36,.134],
    [17.183,-5.986,-13.536,1.57,.099]],ocean,.817,.967);
}

export const sami:Style=({head,loose})=>{
  hood(head);
  shell(head);
  eyes(head);
  muzzle(head);
  band(head,loose('bob',1));
};
