import { type Object3D, Vector3 } from 'three';
import { courtsideSection, type Artwork } from './courtside';
import { Facades } from './facades';

type P = [number,number,number];
type Crop = [number,number,number,number];
type Street = { stone:Facades; glass:Facades; lamps:Vector3[]; roll:()=>number };
const ink=0x21132a, dark=0x392136, wood=0x6e3c35, clay=0xaa4e46, pink=0xc48680;
const bone=0xe5b492, ivory=0xf2c9b2, ochre=0xe89147, foliage=0x152437;
const sides=[-1,1], tau=2*Math.PI;

// Tight crops inside the glazing, in the original 2172 × 724 painting.
// The wall openings, frames, panes, curtains' shadows and porches have
// separate depths. Nothing else in the street uses the backdrop texture.
const curtains:Crop[]=[
  [83,593,114,628],[348,591,365,628],[589,494,601,529],
  [755,589,791,633],[1015,593,1044,629],[505,595,521,627],
];
function pane(s:Street,x:number,y:number,z:number,w:number,h:number,index:number){
  const [a,b,c,d]=curtains[index%curtains.length], l=x-w/2,r=x+w/2;
  s.glass.quad([l,y,z],[r,y,z],[r,y+h,z],[l,y+h,z],0xfff1d1,.96,
    [a/2172,b/724,c/2172,d/724]);
}

function beam(p:Facades,a:P,b:P,w:number,d:number,color:number){
  const shift=(t:P,k:number):P=>[t[0],t[1]+w*k,t[2]];
  const back=(t:P):P=>[t[0],t[1],t[2]-d];
  const c=shift(a,1),f=shift(b,1);
  p.quad(a,b,f,c,color);
  p.quad(c,f,back(f),back(c),color,1.35);
  p.quad(a,b,back(b),back(a),color,.4);
  p.quad(a,c,back(c),back(a),color,.66);
  p.quad(b,f,back(f),back(b),color,.55);
}

function lamp(s:Street,x:number,y:number,z:number,pendant=false){
  const p=s.stone;
  s.lamps.push(new Vector3(x,y,z));
  if(pendant)p.block(x,y+.529,z,.039,.804,.039,ink);
  else{
    p.block(x,y,z-.185,.16,.31,.082,dark);
    p.block(x,y+.157,z-.108,.042,.042,.26,ink);
  }
  p.block(x,y,z,.178,.276,.152,0xffe78e);
  p.block(x,y+.155,z,.277,.067,.249,wood);
  p.block(x,y+.209,z,.164,.053,.166,ink);
  p.block(x,y-.162,z,.205,.059,.195,dark);
  for(const a of sides)p.block(x+.087*a,y,z+.079,.023,.29,.03,wood);
}

// Arch soffits run all the way to the backing wall. Arcades are open
// below the spring line, with the ironwork and door behind them.
function arch(p:Facades,x:number,y:number,z:number,r:number,top:number,depth:number,c:number){
  const point=(i:number,rad:number,d:number):P=>{
    const a=Math.PI*i/14;
    return [x-Math.cos(a)*rad,y+rad*Math.sin(a),z+d];
  };
  for(let i=0;i<14;i++){
    const a=point(i,r,0),b=point(i+1,r,0);
    p.quad(a,b,[b[0],top,z],[a[0],top,z],c);
    p.quad(a,b,point(i+1,r,-depth),point(i,r,-depth),wood,.74);
    p.quad(point(i,r,.021),point(i+1,r,.021),point(i+1,r+.059,.021),point(i,r+.059,.021),bone);
    p.quad(point(i,r,.032),point(i+1,r,.032),point(i+1,r+.018,.032),point(i,r+.018,.032),dark);
  }
}

type Bay = { x:number; w:number; y:number; h:number; door?:boolean; arc?:boolean; crop:number; lights:number };

// A recessed shell with a broken front wall. Side-facing reveals and
// the interior wall are visible through either end of the lot.
function rooms(s:Street,x:number,z:number,width:number,depth:number,bottom:number,top:number,c:number,bays:Bay[]){
  const p=s.stone;
  p.block(x,(bottom+top)/2,z-(depth+.24)/2,width,top-bottom,depth-.24,c);
  function infill(a:number,b:number,l:number,h:number){
    if(b-a>.001&&h-l>.001)p.block((a+b)/2,(l+h)/2,z-.119,b-a,h-l,.242,c);
  }
  let left=x-width/2;
  for(const b of bays.sort((a,b)=>a.x-b.x)){
    const lo=b.x-b.w/2,hi=lo+b.w,cap=b.y+b.h;
    infill(left,lo,bottom,top);
    infill(lo,hi,bottom,b.y);
    infill(lo,hi,cap,top);
    left=hi;
    p.block(b.x,b.y+b.h/2,z-.207,b.w,b.h,.064,ink);
    if(b.door){
      p.block(b.x,b.y+b.h/2,z-.158,b.w-.099,b.h-.072,.058,0x673436);
      for(const a of sides){
        p.block(b.x+a*b.w*.21,b.y+.516,z-.106,.323,.782,.083,dark);
        p.block(b.x+a*b.w*.21,b.y+.53,z-.059,.25,.664,.03,0x774236);
      }
      pane(s,b.x,b.y+1.056,z-.115,b.w-.269,b.h-1.26,b.crop);
      p.block(b.x,b.y+1.425,z-.078,.055,.82,.055,wood);
      p.block(b.x+b.w*.33,b.y+.921,z-.029,.07,.107,.121,ochre);
    }else{
      const pitch=b.w/b.lights;
      for(let j=0;j<b.lights;j++){
        const u=lo+(j+.5)*pitch;
        pane(s,u,b.y+.047,z-.167,pitch-.048,b.h-.094,b.crop+j);
        if(j)p.block(u-pitch/2,b.y+b.h/2,z-.07,.059,b.h,.18,dark);
        if(b.arc)arch(p,u,cap-pitch/2-.06,z+.02,pitch/2,cap,.205,c);
        else p.block(u,cap-.158,z-.068,.034,.236,.112,wood);
      }
      p.block(b.x,cap-(b.arc?.454:.283),z-.061,b.w,.057,.156,dark);
      p.block(b.x,b.y-.055,z+.023,b.w+.26,.109,.319,ivory);
      p.block(b.x,b.y-.15,z+.018,b.w+.157,.092,.144,wood);
    }
    for(const a of sides)p.block(b.x+a*b.w/2,b.y+b.h/2,z-.041,.097,b.h,.254,dark);
    p.block(b.x,cap+.027,z+.014,b.w+.182,.108,.175,b.arc?c:wood);
  }
  infill(left,x+width/2,bottom,top);
}

// Clay roofs use rows of curved caps with rolled leading edges. The
// bungalow roofs have shingled courses and a projecting timber bargeboard.
function slope(s:Street,start:P,along:P,down:P,c:number,barrel:boolean){
  const p=s.stone;
  const n=Math.ceil(Math.hypot(...along)/(barrel?.255:.52));
  const rows=Math.ceil(Math.hypot(...down)/.414);
  const pos=(u:number,v:number,lift:number):P=>[
    start[0]+u*along[0]+v*down[0],start[1]+u*along[1]+v*down[1]+lift,
    start[2]+u*along[2]+v*down[2]];
  p.quad(pos(0,0,0),pos(1,0,0),pos(1,1,0),pos(0,1,0),dark);
  for(let i=0;i<n;i++){
    const light=.71+s.roll()*.45;
    const slices=barrel?3:1;
    for(let j=0;j<slices;j++){
      const a=(i+j/slices)/n,b=(i+(j+1)/slices)/n;
      const low=j===0?.011:.082, high=j===slices-1?.011:.082;
      p.quad(pos(a,0,low),pos(b,0,high),pos(b,1,high),pos(a,1,low),c,
        light*(barrel?[.57,1.3,.8][j]:1));
      p.quad(pos(a,1,low),pos(b,1,high),pos(b,1,-.026),pos(a,1,-.026),c,.62);
    }
  }
  for(let i=1;i<rows;i++){
    const v=i/rows,h=barrel?.085:.015;
    p.quad(pos(0,v,h),pos(1,v,h),pos(1,v+.022,h-.009),pos(0,v+.022,h-.009),ink,.75);
  }
  p.quad(pos(0,1,.012),pos(1,1,.012),pos(1,1,-.158),pos(0,1,-.158),dark);
}

function gable(s:Street,x:number,z:number,width:number,depth:number,base:number,rise:number,c:number,tile:boolean){
  const p=s.stone, half=width/2, top=base+rise;
  for(const d of [0,-depth]){
    const a:P=[x-half,base,z+d],b:P=[x+half,base,z+d],t:P=[x,top,z+d];
    p.quad(a,b,t,t,c,d?.54:1);
  }
  p.block(x,base-.083,z-.016,width+.22,.181,.32,tile?c:wood);
  for(const k of sides){
    const edge=x+(half+.28)*k;
    slope(s,[x,top+.081,z+.24],[0,0,-depth-.52],[edge-x,-rise-.124,0],
      tile?clay:0x443354,tile);
    beam(p,[x,top-.041,z+.264],[edge,base-.174,z+.264],.214,.261,tile?0x853e3c:0xb38578);
    beam(p,[x,top+.129,z+.272],[edge,base-.01,z+.272],.04,.101,tile?0xe58262:bone);
    p.block(edge-.08*k,base-.146,z-depth/2,.19,.222,depth+.47,ink);
  }
  p.block(x,top+.155,z-depth/2,.202,.159,depth+.527,tile?0xbb554b:wood);
}

function steps(p:Facades,x:number,z:number,width:number){
  for(let i=0;i<7;i++){
    const h=1.37-.182*i;
    p.block(x,.5*h,z+.155+i*.296,width,h,.314,0x715063);
    p.block(x,h,z+.16+i*.296,width+.061,.07,.349,0xb78174);
  }
}

function column(p:Facades,x:number,z:number,top:number,c:number){
  p.block(x,1.85,z,.53,1.132,.54,ink);
  const rock=[0x875e69,0x725064,0xb6867e,0x634358,0x9b706b];
  for(let i=0;i<5;i++){
    const split=i%2?.191:.331,y=1.415+.214*i;
    p.block(x-.265+split/2,y,z+.257,split-.018,.19,.16,rock[i]);
    p.block(x+split/2,y,z+.257,.516-split,.19,.16,rock[(i+3)%5]);
    for(const k of sides)p.block(x+.25*k,y,z,.12,.196,.471,rock[(i+1)%5]);
  }
  p.block(x,2.425,z,.682,.155,.712,bone);
  p.block(x,(top+2.5)/2,z,.302,top-2.5,.314,c);
  p.block(x,top-.129,z,.447,.185,.416,c);
  p.block(x,top-.044,z,.551,.092,.461,bone);
}

function rail(p:Facades,x:number,z:number,w:number){
  p.block(x,2.202,z,w,.086,.124,wood);
  p.block(x,1.545,z,w,.07,.089,dark);
  const n=Math.ceil(w/.205);
  for(let j=0;j<n;j++)p.block(x+w*((j+.5)/n-.5),1.868,z,.053,.669,.077,ink);
}

function chimney(p:Facades,x:number,z:number,base:number,top:number,c:number){
  p.block(x,(base+top)/2,z,.573,top-base,.669,c);
  p.block(x,top-.098,z,.637,.12,.733,wood);
  p.block(x,top+.063,z,.698,.188,.759,clay);
  p.block(x,top+.166,z,.582,.023,.557,ink);
}

const door=(x:number):Bay=>({x,y:1.395,w:1.009,h:2.103,crop:5,lights:1,door:true});
const windowBay=(x:number,w:number,crop:number):Bay=>({x,y:2.117,w,h:1.492,crop,lights:3});

// The three timber bungalows have different porch bays. One has a
// lower entrance gable, one an exposed king post, the blue house a vent.
function bungalow(s:Street,x:number,z:number,w:number,style:'oak'|'pine'|'blue'){
  const p=s.stone,blue=style==='blue',porch=style==='oak',left=style==='pine'?-1:1;
  const c=blue?0x4e5479:porch?0x93685b:0x655552,trim=blue?0xcab2cc:bone;
  const eave=blue?4.21:4.11,front=z+(porch?1.31:1.62),entry=x+w*.32*left;
  rooms(s,x,z,w,7.46,.07,eave,c,[door(entry),windowBay(x-w*.162*left,Math.min(2.49,w*.432),blue?4:0)]);
  p.block(x,.683,z+.38,w+.115,1.417,1.881,0x634155);
  p.block(x,1.341,front-.822,w+.12,.148,1.87,0xb87d76);
  steps(p,entry,front,1.57);
  const peak=style==='pine'?1.384:1.59;
  const plane=porch?z+.524:front;
  gable(s,x,plane,w,7.46+plane-z,eave,peak,c,false);
  for(let i=1;i<7;i++){
    const b=w*(1-i/7);
    p.block(x,eave+peak*i/7,plane+.014,b,.038,.044,ink);
  }
  if(blue){
    p.block(x,4.638,plane+.052,.763,.544,.128,trim);
    for(let i=0;i<4;i++)p.block(x,4.449+i*.121,plane+.117,.584,.078,.094,ink);
    rail(p,x-1.092,front,2.581);
  }else{
    p.block(x,eave+.498*peak,plane+.055,.121,peak,.131,trim);
    for(const t of sides)beam(p,[x,eave,plane+.103],[x+t*.947,eave+peak*.581,plane+.103],.121,.114,trim);
    if(!porch)rail(p,x+1.06,front,2.33);
  }
  if(porch){
    gable(s,entry,front+.208,2.338,1.691,3.785,.626,c,false);
    column(p,entry-1.004,front,3.806,trim);
  }
  for(const t of sides)column(p,x+t*(w/2-.238),porch&&t<0?plane:front,porch&&t>0?3.8:eave,trim);
  p.block(x,eave-.174,plane-.267,w+.147,.129,.804,trim);
  lamp(s,entry-.756*left,3.08,z+.258);
}

function casita(s:Street,x:number,z:number,w:number,mirror:number){
  const p=s.stone,entry=x+w*.31*mirror,c=mirror>0?0xc18a7a:0xa57784;
  const doorFront=z+1.201, wall=doorFront-.051;
  rooms(s,x,z,w,7.14,.06,4.046,c,[door(entry),windowBay(x-w*.149*mirror,w*.399,mirror>0?3:1)]);
  gable(s,x-.21*mirror,z+.164,w-.394,7.44,4.046,1.469,c,true);
  for(let i=-1;i<=1;i++)p.block(x-.21*mirror+i*.173,4.706,z+.189,.075,i===0?.426:.277,.072,dark);
  p.block(x,.666,z+.336,w,1.393,1.211,0x774c55);
  p.block(entry,.701,z+.682,2.064,1.417,1.34,0x926463);
  steps(p,entry,doorFront,1.439);
  gable(s,entry,doorFront,2.27,1.932,3.856,.594,c,true);
  arch(p,entry,2.986,wall,.779,3.856,.247,c);
  for(const k of sides){
    p.block(entry+.918*k,2.195,wall-.154,.278,1.589,.331,c);
    p.block(entry+.92*k,3,wall-.088,.352,.119,.384,bone);
    p.block(entry+1.022*k,2.44,wall-.686,.133,2.898,1.058,c);
  }
  lamp(s,entry-mirror*.934,3.218,doorFront+.209);
  chimney(p,x-1.83*mirror,z-2.68,3.97,5.269,c);
}

// White mission villa between the timber gables, with a three-bay loggia
// underneath an asymmetrical second storey.
function mission(s:Street){
  const p=s.stone,front=1.615,center=1.62,pitch=1.986;
  const width=7.263,x=1.105,back=-.437,plaster=0xe0afa4;
  const windows=sides.map(sign=>({x:center+sign*pitch,w:.816,h:1.807,y:1.722,crop:5,lights:1}));
  rooms(s,x,back,width,7.715,.057,4.466,0xad7667,[door(center),...windows]);
  p.block(x,.67,.421,width+.164,1.383,2.626,0x704251);
  p.block(x,1.356,.565,width+.24,.158,2.53,pink);
  steps(p,center,front+.144,1.718);
  for(const sign of [-1,0,1]){
    const u=center+pitch*sign;
    arch(p,u,2.985,front,.76,4.231,.374,plaster);
    if(sign)rail(p,u,front-.083,1.546);
  }
  for(let i=0;i<=3;i++){
    const u=center+(i-1.5)*pitch;
    p.block(u,2.943,front-.185,pitch-1.52,2.576,.386,plaster);
    p.block(u,1.683,front-.187,.606,.51,.447,pink);
    p.block(u,2.982,front-.179,.59,.154,.536,bone);
    p.block(u,2.874,front-.182,.532,.064,.459,wood);
  }
  p.block(-2.044,2.79,front-1.097,.936,2.866,2.199,plaster);
  p.block(4.534,2.773,front-1.111,.364,2.851,2.207,plaster);
  p.block(x,4.206,.585,width,.125,2.073,wood);
  lamp(s,center,3.285,front-.768,true);
  slope(s,[-2.711,4.792,back-.281],[7.659,0,0],[0,-.517,2.51],clay,true);
  p.block(x,4.151,front+.109,7.628,.172,.172,wood);
  p.block(x,4.272,front+.158,7.717,.058,.076,0xce7660);

  // Upper wing and front gable sit at different setbacks. Its three
  // separate amber lights have a projecting shared stone sill.
  rooms(s,-1.31,-1.584,2.424,6.53,4.426,6.851,0xbc8782,
    [{x:-1.311,y:5.048,w:.819,h:1.381,crop:2,lights:1}]);
  slope(s,[-2.687,7.545,-4.173],[3.221,0,0],[0,-.688,2.837],0x94443e,true);
  slope(s,[-2.687,7.545,-4.173],[3.221,0,0],[0,-.688,-4.117],0x94443e,true);
  rooms(s,2.298,back-.055,4.831,7.635,4.399,6.891,plaster,
    [{x:2.284,y:5.043,w:2.304,h:1.481,crop:2,lights:3,arc:true}]);
  gable(s,2.298,-.222,4.877,7.942,6.845,1.127,plaster,true);
  for(const k of [-1,0,1])p.block(2.298+k*.142,7.198,-.199,.082,k===0?.325:.118,.078,wood);
  chimney(p,4.118,-2.664,6.422,8.121,plaster);
}

// The trees and climbing vine are closed, lobed masses with individual
// leaf tips. The outer sprays break the silhouette on the orbit, too.
function crown(s:Street,x:number,y:number,z:number,r:number,h:number,color:number,bloom=false){
  const p=s.stone,turn=s.roll()*tau,n=7;
  const point=(a:number,d:number,f:number):P=>[x+r*d*Math.cos(a),y+h*f,z+r*d*Math.sin(a)];
  const ring=(f:number,d:number)=>{
    const row:P[]=[];
    for(let i=0;i<n;i++){
      const a=turn+(i+.22*f)*tau/n;
      row.push(point(a,d*(.86+.22*s.roll()),f+.19*(s.roll()-.5)));
    }
    return row;
  };
  const low=ring(-.63,.75),mid=ring(0,1),high=ring(.67,.76);
  const bottom:P=[x,y-h*.88,z],top:P=[x,y+h*.91,z];
  for(let i=0;i<n;i++){
    const j=(i+1)%n,lit=.92+.16*s.roll();
    p.quad(low[i],low[j],bottom,bottom,color,.38*lit);
    p.quad(low[i],low[j],mid[j],mid[i],color,.56*lit);
    p.quad(mid[i],mid[j],high[j],high[i],color,.84*lit);
    p.quad(high[i],high[j],top,top,color,lit);
  }
  // Sprays curl out of the shoulders of the crown. Paired leaves open
  // on different axes so an edge of the leaf never reads as a flat card.
  const tree=r>1,count=tree?27:18;
  for(let j=0;j<count;j++){
    const a=turn+j*2.4, v=-.53+1.5*s.roll(), side=Math.sqrt(1-v*v);
    const d=.98+.18*s.roll(),u=Math.cos(a),w=Math.sin(a);
    const base=point(a,side*.68,v*.68),tip=point(a,side*d,v*d);
    const width=r*(.051+s.roll()*.082);
    const midX=(base[0]+tip[0])*.5,midY=(base[1]+tip[1])*.5,midZ=(base[2]+tip[2])*.5;
    const left:P=[midX-width*w,midY+width,midZ+width*u];
    const right:P=[midX+width*w,midY-width*.77,midZ-width*u];
    const tint=bloom?(s.roll()>.45?0xea388c:0xb22376):tree?color:0x52623c;
    p.quad(base,left,tip,right,tint,.74+v*.27+.54*s.roll());
    const bud:P=[tip[0]-w*width*1.4,tip[1]-width*.55,tip[2]+u*width*1.4];
    p.quad(base,left,bud,[midX,midY-width*.24,midZ],tint,.48+.44*s.roll());
  }
}

function spray(s:Street,x:number,y:number,z:number,r:number,bloom=false){
  crown(s,x,y,z,r,r*.75,bloom?0x8b1453:0x233535,bloom);
  if(r<.564)return;
  for(let j=0;j<2;j++){
    const t=.449+j*2.17,d=.61+s.roll()*.214;
    const a=x+Math.cos(t)*r*d,b=y+Math.sin(t)*r*d*.68,w=z+r*(1.2-d);
    crown(s,a,b,w,r*.39,r*.45,bloom?0xb01a61:0x304b37,bloom);
  }
}

function hedge(s:Street,x:number,z:number,y:number){
  const p=s.stone,turn=s.roll()*tau;
  p.block(x,y*.435,z,.293,y*.89,.319,ink);
  for(let i=0;i<6;i++){
    const t=turn+i*tau/5,d=i===5?.279:1.198;
    const a=x+d*Math.cos(t),b=y*(i===5?.938:.602+.275*s.roll()),v=z+d*Math.sin(t);
    beam(p,[x,y*.45,z],[a,b,v],.179,.154,ink);
    crown(s,a,b,v,1.23+s.roll()*.512,1.171+s.roll()*.647,[0x16172b,foliage,0x24243e,0x1a2432][i%4]);
  }
}

function gardens(s:Street){
  const p=s.stone;
  // A continuous raised lot, footpath and side returns reach beyond the
  // last houses, under the pair of mature trees beside the fence.
  p.block(0,-.387,-5.025,69,.813,19.944,0x272538);
  p.block(0,.074,4.31,61,.115,1.113,0x4a4059);
  p.block(0,.126,3.752,61,.131,.128,0x6b5972);
  for(let i=-13;i<14;i++)p.block(i*2.25,.135,4.31,.029,.017,1.09,ink);
  for(const k of sides){
    p.block(k*28.81,.873,-4,.32,1.711,16.22,0x453950);
    p.block(k*28.81,1.747,-4,.376,.126,16.37,0x776079);
    for(let j=0;j<4;j++)hedge(s,k*(28.32+j*.93),1.51-3.34*j,5.5+s.roll()*2.24);
  }
  // Keep the entire tree line behind the rear walls even at the height
  // of the lower roofs. The gaps between houses stay open to their eaves.
  for(let i=-5;i<=5;i++)hedge(s,i*5.27,-11.95,5.17+s.roll()*2.58);
  for(const x of [-24.15,-17.66,-13.61,-11.99,-9.04,-4.53,-3.29,-1.43,3.75,4.982,7.155,8.47,12.29,15.65,18.42,23.87]){
    p.block(x,.639,2.534,1.135,1.262,.863,0x563340);
    p.block(x,1.282,2.534,1.231,.189,.947,0x895356);
    spray(s,x,1.815,2.534,.848);
    for(const a of sides)spray(s,x+a*.427,2.08+s.roll()*.283,2.73,.396,x===-3.29||x===3.75||x===18.42);
  }
  // Bougainvillea climbs the left arcade pier and curls over the canopy.
  beam(p,[-2.592,1,1.74],[-2.041,4.295,1.91],.156,.214,wood);
  beam(p,[-2.041,4.27,1.916],[.236,4.83,1.544],.102,.116,wood);
  for(let i=0;i<18;i++){
    const t=i/17, x=-2.465+.38*t+2.396*Math.max(0,(t-.52)/.48);
    const y=1.777+Math.min(1,t*1.86)*2.889+.155*Math.sin(t*4);
    spray(s,x+s.roll()*.387-.194,y+s.roll()*.568-.183,1.865+s.roll()*.174,.338+s.roll()*.352,i%4!==1);
  }
}

// Local lantern spill on the facade batch only. Keeping the fixture
// positions in house space leaves the game lights and court unchanged.
function illuminate(s:Street,root:Object3D){
  const mesh=s.stone.mount(root,'Night Store / stucco villas and bungalow porches');
  mesh.material.onBeforeCompile=shader=>{
    shader.uniforms.porchLamps={value:s.lamps};
    shader.vertexShader='varying vec3 housePoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n housePoint=position;');
    shader.fragmentShader=`varying vec3 housePoint;
      uniform vec3 porchLamps[${s.lamps.length}];\n`+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float warm=0.;
      for(int i=0;i<${s.lamps.length};i++){
        vec3 q=housePoint-porchLamps[i];
        float d2=dot(q,q);
        warm+=(1.-smoothstep(.14,3.8,d2))/(1.+6.*d2);
      }
      vec3 chip=fract(floor(housePoint*31.)*vec3(.1031,.11369,.13787));
      chip+=dot(chip,chip.yzx+19.19);
      float grain=fract((chip.x+chip.y)*chip.z);
      diffuseColor.rgb*=.916+.149*grain;
      diffuseColor.rgb+=vec3(.91,.384,.063)*warm;
    `);
  };
}

export function nightVillas(root:Object3D,art:Artwork):void{
  const row=courtsideSection(root,'x',23);
  row.position.x=28;
  row.rotation.y=-Math.PI/2;
  let seed=8513;
  const roll=()=>(seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296;
  const s:Street={stone:new Facades(),glass:new Facades(),lamps:[],roll};
  bungalow(s,-25.54,-1.64,5.31,'pine');
  casita(s,-18.918,-.603,5.53,-1);
  bungalow(s,-11.94,-.139,6.182,'oak');
  bungalow(s,-5.366,-.154,5.072,'pine');
  mission(s);
  casita(s,8.933,.182,6.271,1);
  bungalow(s,16.092,-.44,5.438,'blue');
  casita(s,22.541,-1.143,5.497,-1);
  gardens(s);
  illuminate(s,row);
  s.glass.mount(row,'Night Store / recessed warm glass',art.get('nightstore-backdrop')!);
}
