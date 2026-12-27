import type { Object3D } from 'three';
import type { Artwork } from './arenaFans';
import { apartmentEnd } from './nightFlats';
import { Lot, type P } from './nightMesh';

const iron=0x20192d, lamp=0xffdfb7, rose=0xff658a, aqua=0x7af4ff;
type Shop = {
  // Fractions of one shop, measured from its top left. The glass and
  // interior have their own depth, separate from the wall and jambs.
  opening:[number,number,number,number];
  mullions?:number[];
  transom?:number;
  fabric?:[number,number];
  shutter?:boolean;
  wall:number;
  trim:number;
  light:number;
  lamps?:number[];
  doors?:[number,number];
};

const fronts:Shop[]=[
  // Laundry, garage, brick lockup and the late-night diner.
  {opening:[.052,.97,.37,.99],transom:.5,mullions:[.241,.71,.89],doors:[.357,.712],
    wall:0x483953,trim:0x144052,light:aqua,lamps:[.158,.85]},
  {opening:[.182,.953,.326,.992],shutter:true,wall:0x573b52,trim:iron,light:0x987ba2,lamps:[.2,.52,.82]},
  {opening:[.243,.772,.39,.989],shutter:true,wall:0x552538,trim:0x522139,light:0xd36b67},
  {opening:[.058,.969,.437,.992],doors:[.062,.29],mullions:[.514,.723],transom:.853,
    wall:0x8a4552,trim:0x672131,light:rose,fabric:[0xa8243c,0xffddb8],lamps:[.20,.505,.826]},
  // Barber, paint shop, records, bakery, service bay, florist, TV repair and noodles.
  {opening:[.152,.971,.357,.983],mullions:[.308,.831],doors:[.445,.691],transom:.451,
    wall:0x383452,trim:0x23304c,light:0x79ccff,lamps:[.26,.519,.785]},
  {opening:[.112,.92,.327,.991],shutter:true,wall:0x59355d,trim:0x432440,light:0xe676b2,lamps:[.252,.758]},
  {opening:[.053,.949,.375,.984],doors:[.379,.625],transom:.821,
    wall:0x314051,trim:0x103947,light:aqua,lamps:[.209,.791]},
  {opening:[.067,.929,.436,.986],doors:[.07,.294],mullions:[.648],transom:.81,
    wall:0x884453,trim:0x65332f,light:0xffaf79,fabric:[0x28463b,0x5f7542],lamps:[.23,.5,.775]},
  {opening:[.159,.929,.31,.985],shutter:true,wall:0x603246,trim:0x432435,light:0xd37355,lamps:[.335,.743]},
  {opening:[.077,.923,.193,.99],doors:[.354,.662],transom:.32,
    wall:0x303344,trim:0x16302d,light:0xffae90,lamps:[.209,.5,.772]},
  {opening:[.072,.921,.378,.99],doors:[.731,.916],transom:.79,mullions:[.222],
    wall:0x493451,trim:0x2e245a,light:aqua,lamps:[.213,.51,.801]},
  {opening:[.088,.941,.313,.991],doors:[.084,.327],transom:.514,mullions:[.693],
    wall:0x592936,trim:0x652735,light:rose},
];

// Four irregular central bays and two more runs beyond the crossings.
// Keep the original locations of the diner, garage, shutter and laundry.
export function nightShops(row:Object3D,art:Artwork,m:Lot,glow:Lot) {
  const central=new Lot(),block=new Lot(),cuts=[0,.253,.518,.757,1];
  for(let i=0;i<4;i++){
    const a=cuts[i],b=cuts[i+1];
    shop(m,glow,central,i,-27.58-(i%2)*.24,22*a-11,22*b-11,[6.11,5.62,5.87,6.19][i],[a,0,b,1]);
  }
  for(const dir of [-1,1]){
    let along=11;
    for(const id of dir===1?[6,7,8,10]:[4,9,5,11]){
      const width=[5.34,6.1,5.87,6,5.71,5.6,6.31,5.35][id-4];
      const x=-27.6-[.32,0,.092,.496,.09,.15,.24,.1][id-4];
      const h=[6.39,5.33,5.84,6.45,5.63,5.82,6.47,6.2][id-4];
      const s=(id%4)/4,t=id<8?0:.5;
      shop(m,glow,block,id,x,dir*along,dir*(along+width),h,[s,t,s+.25,t+.5]);
      along+=width;
    }
  }
  central.mount(row,'laundry, roller doors and diner insets',art.get('nightstore-street')!);
  block.mount(row,'side street shop insets',art.get('nightstore-block')!);
}

function shop(m:Lot,glow:Lot,art:Lot,id:number,x:number,a:number,b:number,h:number,
  [u0,v0,u1,v1]:[number,number,number,number]) {
  const s=fronts[id],w=Math.abs(b-a),mid=(a+b)/2;
  const z=(t:number)=>mid+(.5-t)*w,y=(t:number)=>h-(h-.59)*t;
  const [l,t,r,f]=s.opening, sill=y(f), head=y(t), shade=s.shutter?.152:.45;
  const u=(q:number)=>u0+(u1-u0)*(.005+q*.99);
  const v=(q:number)=>v0+(v1-v0)*(.006+q*.988);
  function pane(left:number,top:number,right:number,base:number,depth:number) {
    if(right<=left||base<=top)return;
    const d=x-depth;
    art.face([d,y(base),z(left)],[d,y(base),z(right)],[d,y(top),z(right)],[d,y(top),z(left)],
      0xffffff,depth>0?.91:.76,u(left),u(right),v(top),v(base));
  }
  // Deep shop shell with a continuous rear wall, returns and rolled cornice.
  m.box(x-4.32,h*.5,mid,7.5,h-.08,w-.018,s.wall);
  for(const q of [0,1]){
    const p=z(q)+(q?.052:-.052);
    m.box(x-.263,h*.5,p,.664,h-.12,.103,s.trim);
    m.box(x-.206,h-.35,p,.694,.369,.18,s.wall);
  }
  m.box(x-.087,h-.13,mid,.966,.188,w+.04,s.trim);
  m.box(x-.05,h-.029,mid,.888,.059,w+.07,0x94657d);
  m.box(x-.151,.3,mid,.985,.611,w-.01,iron);
  m.box(x-.116,.616,mid,.783,.069,w-.1,0x897186);
  pane(0,0,1,t,0);
  pane(0,t,l,1,0); pane(r,t,1,1,0);
  pane(l,f,r,1,0);
  pane(l,t,r,f,shade);
  // Shadowed door reveals and separate transom, sill and window rails.
  for(const q of [l,r]){
    m.box(x-shade*.5,(sill+head)/2,z(q),shade+.202,head-sill,.126,s.trim);
    m.box(x+.074,(sill+head)/2,z(q),.048,head-sill,.028,s.wall);
  }
  m.box(x-.19,head,mid+(.5-(l+r)/2)*w,.699,.142,(r-l)*w+.17,s.trim);
  if(s.shutter){
    m.box(x+.117,head+.127,z((r+l)*.5),.299,.221,(r-l)*w+.28,s.wall);
    m.box(x-.06,sill+.043,z((r+l)*.5),.158,.086,(r-l)*w,iron);
  } else {
    for(const q of s.mullions??[])m.box(x-.193,(head+sill)*.5,z(q),.128,head-sill,.061,s.trim);
    if(s.transom)m.box(x-.19,y(s.transom),z((r+l)*.5),.117,.063,(r-l)*w,s.trim);
    if(s.doors){
      const [door,post]=s.doors;
      for(const q of s.doors)m.box(x-.067,(sill+head)/2,z(q),.172,head-sill,.094,s.trim);
      m.box(x-.026,.684,z((door+post)/2),.854,.103,(post-door)*w+.093,0x886677);
      m.box(x-.25,1.78,z(post-.028),.081,.41,.046,lamp);
      if(door>l+.06)m.box(x-.057,y(.83),z((door+l)/2),.249,.112,(door-l)*w,s.trim);
      if(post<r-.06)m.box(x-.057,y(.83),z((post+r)/2),.249,.112,(r-post)*w,s.trim);
    }
  }

  fascia(m,glow,id,x,h,mid,w);
  if(s.fabric){
    // Tensioned awning with independent front scallops and end gussets.
    const top=y(id===3?.318:.29), lip=top-.558;
    const ridge=(q:number):P=>[x+.07,top,z(q)],edge=(q:number,drop=0):P=>[x+1.034,lip-drop,z(q)];
    for(const q of [.018,.982]){
      m.face(ridge(q),edge(q),[x+.07,lip,z(q)],ridge(q),s.fabric[0],.68);
      m.pipe([x+.068,lip-.31,z(q)],edge(q),.027,iron);
    }
    for(let i=0;i<13;i++){
      const u=.018+.964*i/13,v=u+.964/13,col=s.fabric[i%2];
      m.face(ridge(u),ridge(v),edge(v),edge(u),col,1.16);
      for(let j=0;j<3;j++){
        const p=u+j*(v-u)/3,q=p+(v-u)/3;
        m.face(edge(p),edge(q),edge(q,j===2?.119:.196),edge(p,j===0?.119:.196),col,.72);
      }
    }
  }
  for(const d of s.lamps??[]){
    const pos=z(d),base=y(id===9?.131:id===4?.261:id===8?.232:id===10?.217:.242);
    m.pipe([x+.045,base+.319,pos],[x+.312,base+.319,pos],.035,iron);
    m.pipe([x+.31,base+.328,pos],[x+.31,base,pos],.048,iron,.206,12);
    m.pipe([x+.31,base+.051,pos],[x+.31,base-.015,pos],.198,s.trim,.217,12);
    m.pipe([x+.31,base,pos],[x+.31,base-.048,pos],.173,lamp,.109,9);
  }
  // Each neon run follows the trim of its particular unit.
  if([0,3,6,10].includes(id)){
    const bar=id===6?.27:id===10?.134:.176;
    for(const d of [0,.086])m.box(x+.163,y(bar)+d,mid,.058,.043,.948*w,s.light);
  }
  if(id===6){
    const c=y(.256);
    m.pipe([x+.12,c,mid],[x+.37,c,mid],.749,iron,.749,32);
    for(const radius of [.64,.241]){
      const ring=(j:number):P=>[x+.398,c+radius*Math.sin(j*Math.PI/12),mid+radius*Math.cos(j*Math.PI/12)];
      for(let j=0;j<24;j++)m.pipe(ring(j),ring(j+1),.031,rose,.031,4);
    }
    m.pipe([x+.367,c,mid],[x+.422,c,mid],.106,rose,.106,10);
  } else if(id===4){
    const pole=z(.082),c=y(.47);
    m.box(x+.171,c,pole,.401,1.015,.104,iron);
    m.pipe([x+.365,c-.61,pole],[x+.365,c+.61,pole],.17,0xffded6,.17,12);
    for(const side of [-1,1]){
      m.pipe([x+.365,c+side*.582,pole],[x+.365,c+side*.776,pole],.238,iron,.105,12);
      for(let j=0;j<45;j++){
        const p=(k:number):P=>[x+.365+.173*Math.cos(k*.35),c-.502+k*.0219,pole+.173*Math.sin(k*.35)];
        const d=(k:number):P=>{const v=p(k);v[1]+=.115*side;return v};
        m.face(p(j),p(j+1),d(j+1),d(j),side===1?0xd03055:0x294995);
      }
    }
  } else if(id===11){
    for(const f of [.214,.503,.793]){
      const x0=x+.54,center=z(f),h=y(.194);
      m.pipe([x,h+.43,center],[x0,h+.43,center],.055,iron);
      for(const dir of [-1,1]){
        m.pipe([x0,h,center],[x0,h+dir*.301,center],.265,0xff773f,.147,12);
        m.pipe([x0,h+dir*.299,center],[x0,h+dir*.418,center],.133,iron,.11,10);
      }
      m.pipe([x0,h-.089,center],[x0,h+.089,center],.269,0xffa465,.269,12);
      for(const d of [-.212,-.119,0,.119,.212]){
        const r=.271-.383*Math.abs(d);
        m.pipe([x0,h+d-.012,center],[x0,h+d+.012,center],r,0xa33828,r,12);
      }
    }
  }
  rooftops(m,id,x,h,mid,w,s);
}

// Stagger upstairs flats, iron balconies and mechanicals along the roof.
function rooftops(m:Lot,id:number,x:number,y:number,z:number,w:number,s:Shop) {
  const floors=[1,0,0,0,2,0,1,0,2,1,0,1][id];
  const edge=x-.96,top=y+floors*2.97;
  if(floors){
    m.box(edge-3.37,(top+y)*.5-.062,z,6.74,top-y+.124,w-.083,s.wall);
    m.box(edge-3.28,top,z,7.182,.228,w+.149,s.trim);
    m.box(edge+.323,top-.089,z,.047,.031,w+.178,0xc08187);
    for(const dir of [-1,1]){
      const wall=z+dir*(w-.083)/2;
      m.box(edge-.083,(y+top)/2,wall+dir*.051,.19,top-y,.191,0x714958);
      m.box(edge-3.37,top-.213,wall+dir*.057,6.71,.12,.219,s.trim);
      for(let k=1;k<=3;k++)for(let f=0;f<floors;f++){
        const room=id+k+f*3;
        apartmentEnd(m,edge-k*1.85,y+1.437+f*2.97,wall,dir,room%3===0?0xef9767:0,room);
      }
    }
    for(let floor=0;floor<floors;floor++){
      const h=y+1.446+floor*2.97;
      for(const d of [-1,0,1]){
        const b=z+d*w*.302;
        m.box(edge+.066,h,b,.194,1.846,1.362,iron);
        m.box(edge+.174,h,b,.035,1.601,1.143,((d+id*3+floor+7)%4)<2?0x252647:0xffb672);
        m.box(edge+.219,h,b,.081,1.61,.074,s.trim);
        m.box(edge+.208,h+.341,b,.079,.077,1.211,s.trim);
        m.box(edge+.092,h+.886,b,.399,.131,1.453,0x976e80);
        m.box(edge+.144,h-.912,b,.438,.121,1.438,s.trim);
      }
      if((id+floor)%2===0){
        m.box(edge+.511,h-1.227,z,1.23,.154,w*.89,iron);
        for(let j=-8;j<=8;j++)m.box(edge+1.089,h-.735,z+j*w*.053,.051,1.03,.044,iron);
        for(const d of [-.287,-.573])m.box(edge+1.089,h+d,z,.062,.072,w*.87,iron);
      }
    }
  }
  if(id%3!==0){
    m.box(x-2.93,top+.401,z+.714,1.53,.804,1.767,0x393050);
    m.box(x-2.93,top+.802,z+.714,1.67,.087,1.871,0x71556f);
    for(let i=0;i<4;i++)m.box(x-2.12,top+.21+i*.129,z+.714,.087,.05,1.383,iron);
  }
  if(id%4===1){
    m.pipe([x-3,top-.1,z-1.22],[x-3,top+2.9,z-1.22],.051,iron,.028);
    for(const h of [2.03,2.418,2.764])m.box(x-3,top+h,z-1.22,.039,.032,1.113,iron);
  }
}

// A projecting fitting needs an unbroken surface behind it. Otherwise the
// original painted bulb shows beside the 3D lamp from up the street.
function fascia(m:Lot,glow:Lot,id:number,x:number,h:number,mid:number,w:number) {
  const s=fronts[id];
  if(!s.lamps&&id!==11)return;
  const [start,end]=[[.192,.331],[.114,.286],[0,0],[.192,.347],
    [.159,.318],[.117,.311],[.094,.357],[.14,.331],[.151,.302],[.059,.184],
    [.15,.259],[.111,.306]][id];
  const y=(t:number)=>h-(h-.59)*t,z=(q:number)=>mid+(.5-q)*w;
  const from=y(end),to=y(start),c=(from+to)*.5;
  m.box(x+.014,c,mid,.074,to-from,w*.923,s.wall);
  m.box(x+.058,to,mid,.182,.072,w*.958,s.trim);
  m.box(x+.079,from,mid,.162,.064,w*.942,s.trim);
  const slats=id===11?34:6;
  for(let i=1;i<slats;i++){
    const a=mid+w*.921*(i/slats-.5);
    m.box(x+.059,c,a,.043,to-from,id===11?.064:.018,s.trim);
  }
  for(const q of s.lamps??[.214,.503,.793]){
    const a=z(q), d=x+.093;
    glow.face([d,from,a-.75],[d,from,a+.75],[d,to,a+.75],[d,to,a-.75],
      id===11?0xff713e:0xffb36c,id===11?1.05:.96);
  }
  if(s.fabric){
    const underside=y(id===3?.455:.44);
    m.box(x+.043,(from+underside)/2,mid,.127,from-underside,w*.958,iron);
  }
  if(id===4)m.box(x+.034,y(.452),z(.085),.125,(h-.59)*.311,.563,s.trim);
}
