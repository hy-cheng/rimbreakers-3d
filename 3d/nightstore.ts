import {
  BufferGeometry, CanvasTexture, Color, DoubleSide, Float32BufferAttribute, FrontSide, Mesh,
  MeshBasicMaterial, Object3D, PlaneGeometry, SRGBColorSpace, type Texture, Vector3,
} from 'three';
import { gold } from '../2d/ink';
import { courtsideSection } from './courtside';
import { addFan, type Artwork } from './arenaFans';

type P = [number,number,number];
type Rand = () => number;
type Paper = CanvasRenderingContext2D;
const ink = 0x151427, steel = 0x595670, cream = 0xffebca;
const yellow = parseInt(gold.slice(1),16), tau = 2*Math.PI;
const sides = [-1,1];

function paper(w:number,h:number) {
  const c=document.createElement('canvas');
  c.width=w; c.height=h;
  return c.getContext('2d')!;
}

function texture(c:Paper) {
  const map=new CanvasTexture(c.canvas);
  map.colorSpace=SRGBColorSpace;
  map.anisotropy=4;
  return map;
}

function wash(c:Paper,x:number,y:number,w:number,h:number,color:string) {
  c.save(); c.translate(x,y); c.scale(w,h);
  const g=c.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,color); g.addColorStop(1,color.slice(0,7)+'00');
  c.fillStyle=g; c.fillRect(-1,-1,2,2); c.restore();
}

// Combine static paint by camera cutaway plane. The highlights are baked
// into the facets to keep the cool street and warm windows independent.
class Lot {
  xyz:number[]=[];
  rgb:number[]=[];
  uv:number[]=[];
  indices:number[]=[];
  tint=new Color();

  face(a:P,b:P,c:P,d:P,color:number,value=1,u=0,v=1) {
    const k=this.xyz.length/3;
    this.xyz.push(...a,...b,...c,...d);
    this.indices.push(k,k+1,k+2,k,k+2,k+3);
    this.uv.push(u,0,v,0,v,1,u,1);
    this.tint.setHex(color).multiplyScalar(value);
    for(let i=0;i<4;i++) this.tint.toArray(this.rgb,this.rgb.length);
  }

  box(x:number,y:number,z:number,w:number,h:number,d:number,color:number) {
    const a=x-w/2,b=x+w/2,l=y-h/2,t=y+h/2,f=z+d/2,r=z-d/2;
    this.face([a,l,f],[b,l,f],[b,t,f],[a,t,f],color);
    this.face([a,l,r],[b,l,r],[b,t,r],[a,t,r],color,.58);
    this.face([a,l,r],[a,l,f],[a,t,f],[a,t,r],color,.78);
    this.face([b,l,r],[b,l,f],[b,t,f],[b,t,r],color,.46);
    this.face([a,t,r],[b,t,r],[b,t,f],[a,t,f],color,1.38);
    this.face([a,l,r],[b,l,r],[b,l,f],[a,l,f],color,.32);
  }

  pipe(a:P,b:P,r:number,color:number,end=r,n=7) {
    const axis=new Vector3(...b).sub(new Vector3(...a)).normalize();
    const u=(Math.abs(axis.y)>.95?new Vector3(1,0,0):new Vector3(0,1,0)).cross(axis).normalize();
    const v=new Vector3().crossVectors(axis,u);
    const p=(o:P,s:number,i:number):P=>{
      const h=s*Math.cos(i*tau/n),k=s*Math.sin(i*tau/n);
      return [o[0]+h*u.x+k*v.x,o[1]+h*u.y+k*v.y,o[2]+h*u.z+k*v.z];
    };
    for(let i=0;i<n;i++){
      this.face(p(a,r,i),p(a,r,i+1),p(b,end,i+1),p(b,end,i),color,
        [.48,.35,.65,1,1.6,1,.7][Math.floor(7*i/n)]);
      this.face(b,p(b,end,i),p(b,end,i+1),b,color,1.26);
    }
  }

  mount(root:Object3D,name:string,map?:Texture,blend=false) {
    const g=new BufferGeometry();
    g.setAttribute('position',new Float32BufferAttribute(this.xyz,3));
    g.setAttribute('color',new Float32BufferAttribute(this.rgb,3));
    if(map) g.setAttribute('uv',new Float32BufferAttribute(this.uv,2));
    g.setIndex(this.indices);
    const mesh=new Mesh(g,new MeshBasicMaterial({vertexColors:true,side:DoubleSide,map:map??null,
      transparent:blend,depthWrite:!blend,alphaTest:map && !blend ? .4 : 0}));
    mesh.material.forceSinglePass=true;
    mesh.name='Night Store / '+name;
    root.add(mesh);
    return mesh;
  }
}

// Three repeats put the villa and blue porch at opposite ends. Feather the
// overlap through the clouds and the split tree before building mipmaps.
function skyline(root:Object3D,art:Artwork) {
  const image=art.get('nightstore-backdrop')!.image as HTMLImageElement;
  const overlap=Math.round(image.width*.039), w=image.width-overlap, h=image.height;
  const c=paper(w,h);
  c.drawImage(image,0,0);
  const edge=paper(overlap,h);
  edge.drawImage(image,-w,0);
  const blend=edge.createLinearGradient(0,0,overlap,0);
  blend.addColorStop(0,'#fff'); blend.addColorStop(1,'#ffffff00');
  edge.globalCompositeOperation='destination-in';
  edge.fillStyle=blend; edge.fillRect(0,0,overlap,h);
  c.drawImage(edge.canvas,0,0);
  const sky=new Lot(), cap=new Lot();
  // Keep the house fronts on one straight block parallel to the lot fence.
  // Turn between houses beyond the lot corners, then meet the existing sky.
  const arc=(i:number,y:number):P=>[31*Math.sin((i/96-.5)*tau),y,-31*Math.cos((i/96-.5)*tau)];
  const pos=(i:number,y:number):P=>{
    if(i<=56 || i>=88) return arc(i,y);
    if(i>=60 && i<=85) return [26.5,y,(i-72)*2];
    const [corner,end]=i<60?[60,56]:[85,88];
    const [x,,z]=arc(end,y), t=(i-corner)/(end-corner);
    return [26.5*(1-t)+x*t,y,(corner-72)*2*(1-t)+z*t];
  };
  // Keep the distant hillside and clouds level across all four corners.
  for(let i=0;i<96;i++){
    const u=(i%32)/32;
    sky.face(pos(i,-15),pos(i+1,-15),pos(i+1,20.7),pos(i,20.7),0xffffff,.8,u,u+1/32);
    cap.face(pos(i,20.7),pos(i+1,20.7),[0,42,0],[0,42,0],0x10052c);
  }
  sky.mount(root,'illuminated hillside',texture(c)).material.side=FrontSide;
  // Keep the villa and porches confined to the end fence. Fade into the
  // hills above the roofs and beyond the last trees.
  const homes=paper(Math.round(w*25/32),h);
  homes.drawImage(c.canvas,-w*28/32,0);
  homes.drawImage(c.canvas,w*4/32,0);
  homes.globalCompositeOperation='destination-in';
  const width=homes.canvas.width;
  const ends=homes.createLinearGradient(0,0,width,0);
  ends.addColorStop(0,'#fff0'); ends.addColorStop(.07,'#fff');
  ends.addColorStop(.93,'#fff'); ends.addColorStop(1,'#fff0');
  const roofs=homes.createLinearGradient(0,h*.32,0,h*.56);
  roofs.addColorStop(0,'#fff0'); roofs.addColorStop(1,'#fff');
  for(const mask of [ends,roofs]){
    homes.fillStyle=mask;
    homes.fillRect(0,0,width,h);
  }
  const villas=new Lot();
  villas.face([26.4,-.48,-24],[26.4,-.48,26],[26.4,20.7,26],[26.4,20.7,-24],0xffffff,.8);
  villas.mount(root,'residential end',texture(homes),true).material.side=FrontSide;
  cap.mount(root,'midnight zenith').material.side=FrontSide;
  const moon=paper(128,128);
  wash(moon,64,64,64,64,'#d39cff8f');
  moon.fillStyle='#fffaff'; moon.beginPath(); moon.arc(64,64,24,0,tau); moon.fill();
  moon.globalCompositeOperation='destination-out';
  moon.beginPath(); moon.arc(56,58,22,0,tau); moon.fill();
  const crescent=new Lot();
  crescent.face([1,10,-30],[4,10,-30],[4,13,-30],[1,13,-30],0xffffff);
  crescent.mount(root,'crescent',texture(moon),true);
}

const barrier=[-14.1,-8.45,-3.2,2.93,8.02,13.41];

// The continuous concrete is supplied by cityFloor. Keep paint and parked
// car contact on a transparent decal, clear of the basketball markings.
function parking(root:Object3D) {
  const c=paper(2048,1536);
  c.translate(1024,768); c.scale(32,32);
  for(let i=-6;i<=6;i++){
    const z=i*2.85;
    c.fillStyle='#cdc6bd91'; c.fillRect(16,z-1.47,5.7,.095);
    if(i===6)c.fillRect(16,z+1.38,5.7,.095);
    if(occupied(i)){
      wash(c,19,z,4,1.89,'#0a0718fa');
      wash(c,19,z,3.15,1.68,'#080518ff');
      c.fillStyle='#0c081abb'; c.fillRect(16.96,z-.985,4.08,1.97);
    }
  }
  for(const z of barrier){
    wash(c,-16.16,z,1.64,3.42,'#090515ff');
    c.fillStyle='#0a081acb'; c.fillRect(-17.13,z-2.03,1.94,4.06);
  }
  for(let i=-5;i<=5;i++){
    c.fillStyle='#c3bfc084'; c.fillRect(i*2.85-1.43,12,.095,5.6);
    if(i%3!==0){
      wash(c,i*2.85,15,1.83,4,'#0a0718fa');
      c.fillStyle='#0c081acb'; c.fillRect(i*2.85-1,12.84,2,4.32);
    }
  }
  for(const s of sides){
    for(const x of [9.48,12.82]){
      c.save(); c.translate(x*s,-14.22); c.rotate(-s*.28);
      c.fillStyle='#cdc6bd91'; c.fillRect(-1.46,-2.78,.091,5.56);
      c.fillRect(1.37,-2.78,.091,5.56);
      wash(c,0,0,1.71,3.87,'#080519ff');
      c.fillStyle='#0c081aba'; c.fillRect(-1,-2.12,2,4.24);
      c.restore();
    }
  }
  const mesh=new Mesh(new PlaneGeometry(64,48).rotateX(-Math.PI/2),
    new MeshBasicMaterial({map:texture(c),transparent:true,depthWrite:false}));
  mesh.name='Night Store / parking bay paint';
  mesh.position.y=-.004;
  mesh.renderOrder=-1;
  root.add(mesh);
}

function occupied(i:number) {
  return i!==3 && i!==-5 && i!==1;
}

// Sculpt the body in longitudinal sections. Rotate the completed paint,
// including the wheel spokes and mirrors, together into the parking bay.
function car(m:Lot,x:number,z:number,yaw:number,color:number,wagon:boolean) {
  const start=m.xyz.length;
  const style=Math.abs(Math.round(x*3+z*7))%3;
  const roof=wagon?1.67:[1.32,1.49,1.39][style], rear=wagon?1.76:[.73,1.46,1.03][style];
  const brow=wagon?-.61:[-.21,-.48,-.38][style];
  const shine=new Color(color).lerp(new Color(0xcbd6ff),.37).getHex();
  const section=(a:number,b:number,y:number,h:number,w:number,d:number,tint:number)=>{
    for(const s of sides){
      const p=(x:number,h:number,w:number):P=>[x,h,s*w];
      m.face(p(a,y,w-.103),p(b,h,d-.103),p(b,h-.068,d),p(a,y-.068,w),tint,1.3);
      m.face(p(a,y-.068,w),p(b,h-.068,d),p(b,.486,d),p(a,.486,w),tint,s===1?.69:.45);
      m.face(p(a,.486,w),p(b,.486,d),p(b,.24,d-.081),p(a,.24,w-.081),tint,.25);
      m.face(p(a,y-.067,w+.002),p(b,h-.067,d+.002),p(b,h-.092,d+.002),p(a,y-.092,w+.002),shine);
      m.face(p(a,y,-.001),p(b,h,-.001),p(b,h,d-.103),p(a,y,w-.103),tint,s>0?.83:1.01);
    }
  };
  section(-2.26,-2.08,.67,.81,.78,.9,color);
  section(-2.08,-1.05,.81,.91,.9,.94,color);
  section(-1.05,1.53,.91,.94,.94,.94,color);
  section(1.53,2.19,.94,.84,.94,.85,color);
  m.box(-2.25,.49,0,.05,.38,1.56,color);
  m.box(2.18,.56,0,.06,.56,1.7,color);
  m.box(-2.294,.54,0,.042,.245,1.16,ink);
  for(let i=0;i<3;i++)m.box(-2.32,.465+.067*i,0,.01,.017,1.05,steel);
  m.box(-2.327,.43,0,.025,.126,.39,0xd3bcc5);
  m.box(-2.27,.31,0,.14,.089,1.64,ink);
  m.box(-2.327,.366,0,.04,.033,1.64,0xb7a5ac);
  // Reflect the shop and street lamps across the sloped glass. The cowl
  // and wipers stay dark under a broad band of sky reflected at the top.
  for(const front of [true,false]){
    const low=front?-1.08:1.94, high=front?brow:rear;
    const glass=(t:number,w:number,lift=0):P=>[low+(high-low)*t+(front?-lift:lift),.9+(roof-.9)*t,w*(.87-t*.17)];
    m.face(glass(0,-1),glass(0,1),glass(1,1),glass(1,-1),0x16152b);
    m.face(glass(.39,-1,.006),glass(.65,1,.006),glass(.98,1,.006),glass(.98,-1,.006),0x434369);
    for(const [w,d] of [[-.84,.28],[-.51,.053],[.67,.09]])
      m.face(glass(.08,w,.014),glass(.08,w+d,.014),glass(.98,w+d+.23,.014),glass(.98,w+.23,.014),0x787699);
    m.pipe(glass(.09,-1,.023),glass(.09,1,.023),.024,ink);
  }
  m.box((rear+brow)/2,roof,0,rear-brow,.042,1.28,color);
  m.box(2.228,.522,0,.04,.183,.46,0xdac2ba);
  m.box(2.231,.35,0,.05,.071,1.63,steel);
  for(const s of sides){
    const side=(a:number,t:number,lift=0):P=>[a,.9+t*(roof-.9),s*(.88-.17*t+lift)];
    m.face(side(-1.08,0),side(brow,1),side(rear,1),side(1.94,0),0x171931);
    m.face(side(-.62,.21,.01),side(brow+.07,.95,.01),side(rear,.95,.01),side(1.18,.7,.01),0x4d4967);
    for(const a of [-.17,.56,.79])m.face(side(a,0,.014),side(a+.22,.95,.014),side(a+.3,.95,.014),side(a+.078,0,.014),0x767291);
    m.face(side(brow,1),side(rear,1),[rear,roof+.021,s*.634],[brow,roof+.021,s*.634],shine);
    if(wagon)m.pipe([-.38,roof+.081,s*.52],[1.65,roof+.081,s*.52],.045,steel);
    for(const [a,b] of [[-1.09,brow],[.27,.34],[1.94,rear]])
      m.pipe(side(a,0),side(b,1),.052,a===.27?ink:color);
    m.pipe(side(brow,1),side(rear,1),.024,shine);
    m.pipe([-2.071,.816,s*.68],[-1.081,.92,s*.57],.018,shine);
    m.box(-2.095,.418,s*.881,.291,.072,.041,0xff8457);
    m.pipe([-1.08,.91,s*.93],[1.91,.91,s*.9],.025,0xae9db1);
    for(const a of [-.91,.27,1.01])m.box(a,.663,s*.945,.017,.402,.013,ink);
    m.box(.06,.532,s*.946,2.006,.036,.016,shine);
    for(const a of [.21,1.18])m.box(a,.805,s*.95,.185,.036,.03,0xc4aeaf);
    m.box(-.738,.985,s*.97,.19,.117,.23,color);
    m.box(-2.293,.641,s*.62,.065,.158,.34,0xd4b5a8);
    m.box(-2.331,.65,s*.59,.023,.098,.197,cream);
    m.box(-2.313,.745,s*.612,.029,.026,.393,shine);
    m.box(-2.326,.65,s*.773,.033,.115,.063,0xff743a);
    m.box(2.225,.697,s*.61,.053,.18,.395,0xd72a5d);
    m.box(0,.333,s*.93,3.83,.065,.05,ink);
    for(const a of [-1.44,1.41]){
      m.pipe([a,.325,s*.77],[a,.325,s*.969],.345,0x100e1c,.345,14);
      m.pipe([a,.325,s*.97],[a,.325,s*.986],.223,0x888399,.21,12);
      m.pipe([a,.325,s*.987],[a,.325,s*.993],.175,ink,.175,10);
      for(let j=0;j<5;j++){
        const t=j*tau/5;
        m.pipe([a,.325,s*.997],[a+.19*Math.sin(t),.325+.19*Math.cos(t),s*.997],.041,0xc0b1ba,.022,4);
      }
    }
  }
  const c=Math.cos(yaw),s=Math.sin(yaw);
  for(let i=start;i<m.xyz.length;i+=3){
    const a=m.xyz[i],b=m.xyz[i+2];
    const length=wagon?1.06:[.97,.88,1.01][style];
    m.xyz[i]=x+c*a*length-s*b; m.xyz[i+2]=z+s*a*length+c*b;
    const light=(.76-.25*a/2.3)*(z<0?1:.74);
    m.rgb[i]*=light; m.rgb[i+1]*=light; m.rgb[i+2]*=light*1.17;
  }
}

function traffic(root:Object3D,r:Rand) {
  const colors=[0x92203d,0x88798b,0x30457d,0x553c62,0xae775d,0x302d42,0x56617a,0xbeb5bc];
  for(const s of sides){
    const m=new Lot();
    car(m,9.48*s,-14.22,-Math.PI/2-s*.28,s===1?0xbf2549:0xa57560,false);
    car(m,12.82*s,-14.22,-Math.PI/2-s*.28,s===1?0x554c72:0xabacbb,true);
    if(s<0){
      for(const [j,z] of barrier.entries()){
        car(m,-16.16,z,Math.PI/2+(j%3===1?Math.PI:0)+.034*Math.sin(j),
          [0x453a74,0x345a86,0xb0a6bf,0xb4244e,0x544883,0x97654b][j],j===1||j===4);
      }
    } else for(let i=-6;i<=6;i++){
      const z=i*2.85;
      m.box(16*s,.05,z,.19,.15,1.65,0x918290);
      if(occupied(i))car(m,(18.72+r()*.55)*s,z+r()*.24-.12,
        (s>0?0:Math.PI)+(i%4===2?Math.PI:0)+r()*.11-.055,
        colors[(i+9+s*2)%8],(i+s)%3===0);
    }
    m.mount(courtsideSection(root,'x',s*15.7),'parked sedans and wagons');
  }
  const back=new Lot();
  for(let i=-5;i<=5;i++)if(i%3!==0)car(back,i*2.85,15,Math.PI/2,colors[(i+5)%8],i%2===0);
  back.mount(courtsideSection(root,'z',11.9),'reverse row');
}


// At the west end the parallel cars guard the lot. The road climbs
// slightly to the opposite sidewalk, keeping its lane paint in sight.
function boulevard(root:Object3D,art:Artwork) {
  const row=courtsideSection(root,'x',-17.5);
  const road=new Lot(), shops=new Lot(), trim=new Lot();
  const c=paper(2048,512);
  c.fillStyle='#211f35'; c.fillRect(0,0,2048,512);
  for(const s of sides){
    wash(c,1024+s*397,102,495,320,s===1?'#fc846452':'#5be8ff4b');
    wash(c,1024+s*690,261,343,318,'#e0d7fe4d');
  }
  for(const y of [37,470]){
    c.fillStyle='#cfc9d8'; c.fillRect(0,y,2048,6);
  }
  c.fillStyle=gold;
  for(const y of [248,260])c.fillRect(0,y,2048,5);
  for(const x of [498,1440]){
    c.fillStyle='#29273e'; c.fillRect(x-18,0,148,512);
    c.fillStyle='#eee0d9';
    for(let i=0;i<10;i++)c.fillRect(x,i*49+19,113,27);
    c.fillRect(x-44,9,12,231); c.fillRect(x+146,272,12,231);
  }
  for(let i=0;i<37000;i++){
    c.fillStyle=i%2?'#958cb02d':'#100c2051';
    c.fillRect((i*197.13)%2048,(i*i*13.23)%512,2,1.7);
  }
  road.face([-17.5,0,-24],[-17.5,0,24],[-25.5,.48,24],[-25.5,.48,-24],0xffffff);
  road.mount(row,'two lane street and crosswalks',texture(c));
  for(let i=-14;i<14;i++){
    const z=i*1.5+.75;
    trim.box(-26.61,.29,z,2.21,.614,1.492,i%2?0x756980:0x70647c);
    trim.box(-25.54,.53,z,.19,.19,1.485,Math.abs(z)>7&&Math.abs(z)<12?0xb74251:0xa19aaa);
    trim.box(-17.39,.034,z,.211,.105,1.487,0x8b7f90);
  }
  const cuts=[0,.253,.518,.757,1];
  for(let i=0;i<4;i++){
    const a=cuts[i],b=cuts[i+1],lo=22*a-11,hi=22*b-11;
    const x=-27.58-(i%2)*.24,h=[6.11,5.62,5.87,6.19][i];
    shops.face([x,.59,lo],[x,.59,hi],[x,h,hi],[x,h,lo],0xffffff,.77,a,b);
    trim.box(x-.94,h/2,(lo+hi)/2,1.84,h-.18,hi-lo,0x302339);
    trim.box(x-.17,h,(lo+hi)/2,.52,.1,hi-lo,0x634058);
    trim.box(x+.031,.63,(lo+hi)/2,.09,.13,hi-lo,ink);
    trim.box(x+.02,h/2,lo,.133,h,.092,ink);
  }
  shops.mount(row,'laundromat, garages and late diner',art.get('nightstore-street')!);
  for(const s of sides){
    const z=s*8.14;
    trim.pipe([-25.91,.6,z],[-25.91,5.53,z],.098,steel,.058);
    trim.pipe([-25.91,5.35,z],[-24.56,5.92,z],.055,steel);
    trim.box(-24.31,5.91,z,.72,.139,.36,ink);
    trim.box(-24.31,5.821,z,.62,.055,.31,cream);
    trim.box(-25.81,3.38,z,.271,.967,.424,ink);
    for(let j=0;j<3;j++){
      const y=3.68-j*.295;
      trim.pipe([-25.68,y,z],[-25.617,y,z],.127,j===0?0xff3954:0x3f3643,.12,10);
      trim.box(-25.615,y+.124,z,.206,.033,.29,ink);
    }
    trim.box(-25.88,4.39,z+.61,.092,.367,1.48,0x125155);
    trim.box(-25.82,4.39,z+.61,.034,.06,.97,0xb2dcd3);
  }
  trim.mount(row,'sidewalk, signals and storefront reveals');
}

function shop(root:Object3D,r:Rand,halo:Lot,art:Artwork) {
  const m=new Lot(), stock=new Lot(), walls=new Lot();
  const stucco=paper(384,480);
  stucco.fillStyle='#996966'; stucco.fillRect(0,0,384,480);
  for(let i=0;i<6700;i++){
    stucco.fillStyle=i%2?'#31172c20':'#ffbb7733';
    stucco.fillRect(r()*384,r()*480,r()*4,r()*6);
  }
  for(let i=0;i<5;i++)wash(stucco,192,122+i*48,43+i*42,98,'#ffab534d');
  wash(stucco,192,137,89,95,'#fff3b2ee');
  const front=-12;
  m.box(1,1.77,-17.2,13,3.54,.3,0xe5894c);
  m.box(1,.135,-14.5,13,.09,5,0xffbb76);
  m.box(1,3.08,-14.5,13,.125,5,0xffcb8e);
  for(let i=0;i<3;i++)m.box(1,2.98,-12.6-i*1.68,7.3,.066,.18,0xfff9d6);
  stock.face([-4,.18,-16.92],[6,.18,-16.92],[6,2.95,-16.92],[-4,2.95,-16.92],0xffffff);
  for(const s of sides){
    const x=1+s*5.16;
    m.box(x,1.57,-14.54,2.68,3.14,5,0x855865);
    walls.face([x-1.34,0,front],[x+1.34,0,front],[x+1.34,3.14,front],[x-1.34,3.14,front],0xffffff);
    m.box(x,.28,-11.97,2.68,.23,.08,0x573b49);
    m.box(x,2.58,-11.91,.21,.19,.24,ink);
    m.box(x,2.495,-11.84,.35,.075,.33,ink);
    m.box(x,2.449,-11.84,.295,.041,.28,cream);
    halo.face([x-.75,1.72,-11.66],[x+.75,1.72,-11.66],[x+.75,3.17,-11.66],[x-.75,3.17,-11.66],0xffb25f);
    const aisle=1+s*2.55;
    m.box(aisle,.91,-14.31,2.38,1.46,.72,0x924433);
    stock.face([aisle-1.19,.18,-13.94],[aisle+1.19,.18,-13.94],[aisle+1.19,1.66,-13.94],[aisle-1.19,1.66,-13.94],0xffffff,1,s<0?0:.58,s<0?.42:1);
    m.box(aisle,.398,-12,2.65,.51,.17,0x9f6650);
    m.box(aisle,.674,-11.96,2.68,.083,.22,ink);
    for(let i=0;i<3;i++)m.box(1+s*(1.144+i*1.324),1.44,-11.989,.086,2.63,.124,ink);
    m.box(1+s*.54,.407,-11.98,1.025,.38,.075,0xad724e);
    m.box(1+s*.59,1.46,-12.05,1.06,.154,.094,0x744249);
    m.box(1+s*.172,1.36,-11.878,.097,.673,.107,ink);
    m.box(1+s*.18,1.36,-11.817,.045,.557,.037,0xcdb596);
    m.box(1+s*.592,.681,-11.967,1.064,.061,.051,0x512e35);
    m.box(1+s*.592,2.388,-11.967,1.064,.064,.051,0x512e35);
    m.face([1+s*.21,.72,-12.07],[1+s*.41,.72,-12.07],[1+s*.98,2.33,-12.07],[1+s*.781,2.33,-12.07],0xffdfa9);
    m.box(1+s*3.21,1.923,-11.963,.68,.53,.036,0xff7343);
    for(let i=0;i<3;i++)m.box(1+s*3.21,2.09-i*.124,-11.931,.54-i*.099,.061,.021,cream);
  }
  // A real till, card reader and impulse display in front of the aisle.
  m.box(1,.202,-11.92,2.378,.114,.414,0x453440);
  m.box(1,.158,-11.31,2.19,.025,.752,0x583341);
  for(let j=0;j<5;j++)m.box(1,.173,-11.59+j*.135,2.106,.014,.034,0x986057);
  m.box(2.85,.632,-12.936,2.81,.962,.692,0x963e32);
  m.box(2.85,1.13,-12.936,2.93,.096,.765,0xffddac);
  m.box(2.42,1.26,-12.9,.115,.32,.1,ink);
  m.box(2.42,1.454,-12.9,.47,.325,.082,ink);
  m.box(2.42,1.455,-12.85,.389,.259,.02,0x80d3c4);
  m.box(2.8,1.209,-12.68,.16,.091,.19,steel);
  for(let i=0;i<7;i++)m.box(3.1+i*.14,1.315,-12.7,.105,.28,.14,[0xe84433,cream,0x3ba097][i%3]);
  m.box(1,1.455,-11.99,.088,2.66,.121,ink);
  m.box(1,2.535,-11.982,7.72,.132,.14,ink);
  m.box(1,3.191,-14.48,13.28,.596,5.35,0x513952);
  for(let i=0;i<108;i++)m.box(-5.53+i*.122,3.168,-11.792,.044,.53,.058,0x805071);
  for(const [y,tint] of [[2.943,0xff258d],[3.437,0x64eaff]]){
    m.box(1,y,-11.728,13.22,.076,.103,tint);
    m.box(1,y,-11.669,13.21,.023,.019,0xffe9ff);
    for(let i=0;i<17;i++){
      const a=-5.4+i*.8;
      halo.face([a-.88,y-.52,-11.61],[a+.88,y-.52,-11.61],[a+.88,y+.52,-11.61],[a-.88,y+.52,-11.61],tint,.58);
    }
  }
  for(let i=0;i<21;i++){
    const a=-3.2+.4*i,tint=i%2?0x97253b:0xe55655;
    m.face([a,2.533,-11.272],[a+.393,2.533,-11.272],[a+.393,2.907,-11.836],[a,2.907,-11.836],tint);
    m.box(a+.2,2.47,-11.278,.397,.133,.053,tint);
    m.box(a+.2,2.401,-11.274,.399,.024,.061,ink);
  }
  for(const x of [-3.52,.17,4.93]){
    m.box(x,3.732,-14.25,1.38,.53,1.17,0x524960);
    for(let i=0;i<6;i++)m.box(x,3.56+i*.064,-13.65,1.15,.03,.044,ink);
    m.box(x,4.019,-14.25,1.426,.063,1.217,0x897790);
  }
  m.mount(root,'awning, lightbox and checkout');
  walls.mount(root,'sconce light',texture(stucco));
  stock.mount(root,'stocked aisles',art.get('nightstore-stock')!);
}

function street(root:Object3D,r:Rand,art:Artwork) {
  const m=new Lot(), halo=new Lot(), beams=new Lot();
  const shade=new Lot(), streaks=new Lot(), poleShade=new Lot();
  function shadow(x:number,y:number,z:number,w:number,d:number,layer=shade) {
    layer.face([x-w,y,z-d],[x+w,y,z-d],[x+w,y,z+d],[x-w,y,z+d],0x0a0617);
  }
  const curb=courtsideSection(root,'z',-9.1);
  shop(curb,r,halo,art);
  for(let i=0;i<22;i++){
    const x=-8.45+i*.9;
    for(let j=0;j<3;j++)m.box(x,.042,-9.54-j*.95,.891,.191,.941,
      [0x937679,0xb49384,0xb4948d,0x997c80][Math.floor(r()*4)]);
    m.box(x,.058,-9.189,.889,.225,.197,0xc3a59a);
  }
  // Keep the street-side base inboard of the parallel blue wagon.
  for(const x of [-14.65,-6,6,16]){
    shadow(x,Math.abs(x)<10?.183:.001,-9.3,.56,.54,poleShade);
    m.box(x,.21,-9.3,.344,.483,.344,ink);
    m.pipe([x,.35,-9.3],[x,7.38,-9.3],.107,0x3f394e,.067,9);
    m.box(x-.068,3.84,-9.248,.021,6.87,.027,0xb19cb0);
    m.box(x,7.28,-9.26,1.898,.878,.168,ink);
    for(let i=0;i<4;i++)for(let j=0;j<2;j++){
      const a=x+(i-1.5)*.457,y=7.06+.43*j;
      m.box(a,y,-9.13,.419,.394,.251,0x807487);
      m.box(a,y,-8.986,.349,.322,.063,0xfff5df);
      halo.face([a-.799,y-.799,-8.948],[a+.799,y-.799,-8.948],[a+.799,y+.799,-8.948],[a-.799,y+.799,-8.948],0xffe5cc,.42);
    }
    for(const s of sides){
      const target=x*.803+s*1.66;
      beams.face([target-2.92,.035,-4.62],[target+2.92,.035,-4.62],
        [x+s*.415+.43,7.25,-8.97],[x+s*.415-.43,7.25,-8.97],0xf8e5ff);
    }
  }
  const light=paper(128,128);
  wash(light,64,64,64,64,'#ffffff97');
  halo.mount(curb,'neon bloom',texture(light),true);
  const mist=paper(128,128);
  for(let i=0;i<128;i++)for(let j=0;j<128;j++){
    const t=1-j/128, a=Math.pow(Math.sin(i*Math.PI/128),1.7)*t*t;
    mist.fillStyle='rgba(255,255,255,'+a*.28+')'; mist.fillRect(i,j,1,1);
  }
  beams.mount(curb,'light shafts',texture(mist),true);
  m.mount(curb,'four floodlight banks');
  const posts=new Lot();
  const occlusion=paper(128,128);
  wash(occlusion,64,64,64,64,'#ffffffcc');
  const falloff=texture(occlusion);
  // The posts guard only the shop, leaving the entrance aisle open.
  for(const x of [-5.06,-3.36,-1.66,3.32,5.04,6.78]){
      const z=-8.69;
      shadow(x,.003,z,.235,.22);
      streaks.face([x-.14,.001,z-.29],[x+.14,.001,z-.29],[x+.22-x*.042,.001,z+1.16],[x-.22-x*.042,.001,z+1.16],0x100c21);
      posts.pipe([x,-.02,z],[x,.061,z],.139,ink);
      const first=posts.rgb.length;
      posts.pipe([x,.061,z],[x,.816,z],.089,yellow,.089,10);
      posts.pipe([x,.641,z],[x,.718,z],.091,cream);
      posts.pipe([x,.816,z],[x,.862,z],.089,yellow,.052,10);
      for(let k=first;k<posts.rgb.length;k++){
        const y=posts.xyz[k-k%3+1];
        posts.rgb[k]*=.66*(.36+.94*y);
      }
  }

  // Leave an open walk from the double doors to the sideline and a
  // generous gap on either side of each stanchion for the inbound.
  const placed:{x:number,z:number,pick:number}[]=[];
  function group(axis:'x'|'z',offset:number,back:boolean,positions:number[]){
    const row=courtsideSection(root,axis,offset);
    const contact=new Lot();
    for(const along of positions){
      const depth=offset+(r()-.5)*(back?.44:.27);
      const x=axis==='x'?depth:along, z=axis==='z'?depth:along;
      const y=axis==='z'&&back?(z<0?.14:-.006):-.006;
      // Do not repeat a portrait in adjacent groups or across a corner.
      let pick=Math.floor(r()*20);
      while(placed.some(p=>p.pick===pick&&Math.hypot(x-p.x,z-p.z)<4.65))
        pick=(pick+1)%20;
      placed.push({x,z,pick});
      const cheering=pick>=10&&[0,4,6,8].includes(pick%10);
      const height=(cheering?1.97:1.68)+.185*r();
      const yaw=(axis==='x'?-Math.sign(x)*Math.PI/2:z>0?Math.PI:0)+(r()-.5)*.32;
      addFan(row,pick<10?'park-crowd':'block-crowd',pick%10,x,y,z,yaw,height,
        (back?.71:.86)+.12*r(),r()>.5);
      shadow(x,y+.006,z,axis==='x'?.31:.49,axis==='x'?.49:.31,contact);
    }
    contact.mount(row,'standing crowd shadows',falloff,true);
  }
  group('z',-7.88,false,[-11.15,-10.34,-9.51,-8.1,-7.25,-6.44,-5.63,-4.82,-3.24,-2.47,-1.58,
    2.96,3.79,4.61,5.51,7.08,7.86,8.74,9.52,10.84,11.65]);
  group('z',-9.94,true,[-7.86,-7.02,-4.76,-3.87,3.74,4.63,7.29,8.17]);
  group('z',7.91,false,[-11.46,-10.61,-9.79,-8.93,-7.38,-6.54,-4.98,-4.2,-3.31,-2.49,-1.65,
    1.46,2.28,3.11,4.6,5.51,6.29,7.13,8.64,9.51,10.38,11.24]);
  group('z',9.63,true,[-8.71,-7.82,-3.65,-2.74,2.68,5.07,6.03,9.42]);
  group('x',-12.93,false,[-6.48,-5.59,-4.78,-3.29,-2.44,-1.62,1.86,2.71,3.55,4.4,5.76,6.59]);
  group('x',-14.14,true,[-5.21,-4.36,2.35,5.68]);
  group('x',12.94,false,[-6.21,-5.42,-4.61,-3.82,-2.31,-1.48,1.66,2.57,3.86,4.72,5.53,6.45]);
  group('x',14.12,true,[-5.87,-3.26,3.23,4.09,5.09]);
  posts.mount(root,'reflective bollards');
  shade.mount(root,'contact shadows',falloff,true);
  poleShade.mount(curb,'light bank shadows',falloff,true);
  streaks.mount(root,'post shadows',falloff,true);
}

// The market faces back across the timber fence and cuts away with it.
function market(root:Object3D,art:Artwork) {
  const group=courtsideSection(root,'z',19);
  const trim=new Lot(), displays=new Lot(), fascia=new Lot();
  trim.box(0,2.85,24,27,5.7,4,0x513852);
  trim.box(0,5.76,24,27.38,.18,4.38,0x241b37);
  for(const x of [-8,0,8]){
    displays.face([x+3.82,.8,21.96],[x-3.82,.8,21.96],[x-3.82,3.93,21.96],[x+3.82,3.93,21.96],
      0xffffff,.68,x===0?.316:0,x===0?.777:1);
    for(let i=-2;i<=2;i++) trim.box(x+i*1.53,2.37,21.88,.083,3.18,.13,ink);
    trim.box(x,3.56,21.84,7.75,.09,.12,steel);
    trim.box(x,3.86,21.79,7.65,.07,.16,cream);
  }
  for(const x of [-12,-4,4,12]){
    trim.box(x,2.05,21.82,.43,4.1,.46,0xb58077);
    trim.box(x,3.85,21.64,.58,.18,.63,0xe4ae93);
  }
  trim.box(0,4.16,21.4,27.32,.35,1.62,0x125155);
  trim.box(0,4.23,20.56,27.36,.075,.09,0x77ffe0);
  trim.box(0,5.41,21.89,27.06,.07,.14,0x38cfbd);
  const sign=paper(1024,160);
  sign.fillStyle='#102e3a'; sign.fillRect(0,0,1024,160);
  sign.font='italic 900 118px Arial, sans-serif'; sign.textAlign='center';
  sign.shadowColor='#22f4be'; sign.shadowBlur=20; sign.fillStyle='#dbfff3';
  sign.fillText('FRESH MART',512,121);
  trim.box(0,5.23,21.45,12.35,2,.58,0x206769);
  fascia.face([6,4.31,21.14],[-6,4.31,21.14],[-6,6.15,21.14],[6,6.15,21.14],0xffffff);
  trim.mount(group,'market canopy and windows');
  displays.mount(group,'market shelves',art.get('nightstore-stock')!);
  fascia.mount(group,'market sign',texture(sign));
}

function district(root:Object3D,r:Rand) {
  for(let edge=0;edge<3;edge++){
    const m=new Lot(), distance=edge%2?23:19;
    const span=edge%2?19:23;
    for(let i=(edge===0?-17:-span)*4;i<(edge===2?17:span)*4;i++){
      const x=i*.25;
      m.box(x,.893,distance,.244,1.86+r()*.09,.11,[0x45354e,0x51405a,0x3a344b][Math.floor(r()*3)]);
      if(i%10===0)m.box(x,.92,distance-.09,.14,2.02,.18,ink);
    }
    m.box(edge%2?0:edge===0?3:-3,1.918,distance,edge%2?38:40,.081,.176,0x67536a);
    for(let i=-2;i<=2;i++){
      const x=i*12+5.5,z=distance+1;
      if(edge===0&&x< -17||edge===2&&x>17)continue;
      m.pipe([x,0,z],[x,7.22,z],.137,ink,.074);
      m.box(x,6.76,z,2.26,.097,.11,ink);
      for(const s of sides){
        m.box(x+s*.89,6.89,z,.111,.229,.111,steel);
        const wire=(t:number):P=>[x+t*12,6.95-3.2*t*(1-t),z+s*.89];
        for(let j=0;j<10;j++)m.pipe(wire(j*.1),wire((j+1)*.1),.021,ink,.021,4);
      }
    }
    m.mount(courtsideSection(root,edge%2?'x':'z',distance*(edge<2?1:-1)),'timber fence and overhead lines').rotation.y=edge*Math.PI/2;
  }
}

export function buildVenue(root:Object3D,art:Artwork):void {
  // Independent of the number of strokes on the street and lot.
  let seed=696216562;
  const r=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  skyline(root,art);
  parking(root);
  boulevard(root,art);
  traffic(root,r);
  street(root,r,art);
  district(root,r);
  market(root,art);
  gardens(root,r);
}

function gardens(root:Object3D,r:Rand) {
  // Scatter little sprays of leaves on a cutout card, then cluster the
  // cards on intersecting planes so the crowns hold up on the orbit.
  const c=paper(256,256);
  for(let i=0;i<220;i++){
    const t=r()*tau,d=Math.sqrt(r())*106,x=128+Math.cos(t)*d,y=128+Math.sin(t)*d*.91;
    const v=Math.floor(62+r()*96+(220-y)*.39);
    c.fillStyle='rgb('+v+','+v+','+v+')';
    for(let j=0;j<9;j++){
      c.beginPath(); c.ellipse(x+r()*24-12,y+r()*24-12,3+r()*6,2+r()*3,t+j,0,tau); c.fill();
    }
  }
  const leaves=texture(c);
  for(let edge=0;edge<3;edge++){
    const m=new Lot(),b=new Lot(),distance=edge%2?22:18;
    const group=courtsideSection(root,edge%2?'x':'z',distance*(edge<2?1:-1));
    function tuft(x:number,y:number,z:number,w:number,color:number) {
      for(let j=0;j<3;j++){
        const a=j*tau/3+r()*.4,u=w*Math.cos(a),v=w*Math.sin(a);
        b.face([x-u,y-w,z-v],[x+u,y-w,z+v],[x+u,y+w,z+v],[x-u,y+w,z-v],color);
      }
    }
    // Screen both ends of the residential row beyond the lot corners.
    // Fixed offsets preserve the existing garden and palm layout.
    if(edge===1) for(const side of sides){
      const x=side<0?-23.3:21.5;
      for(const offset of [-1.2,1.2]){
        const z=25.1+offset*.36;
        m.pipe([x+offset,0,z],[x+offset,5.6,z],.22,0x20172e,.12);
        for(let j=0;j<6;j++){
          const a=side*2.3+j*2.4+offset;
          tuft(x+offset+Math.cos(a)*.79,2.3+j*.88,z+Math.sin(a)*.6,
            1.98+.21*Math.cos(a),[0x222440,0x182338,0x29324b][j%3]);
        }
      }
    }
    for(let i=-3;i<=3;i++){
      const x=i*5.87+r()*2,z=distance+.67;
      if(Math.abs(i)<2)continue;
      if(i%3===0){
        const h=7+r()*3;
        m.pipe([x,0,z],[x+.64,h,z],.209,0x211830,.095);
        for(let j=0;j<17;j++){
          const a=tau*j/17,w=1.22+r()*1.57,dy=r()*1.65;
          const frond=(t:number,k:number):P=>[x+.64+w*t*Math.cos(a)-k*Math.sin(a),h+dy*t-2.44*t*t,z+w*t*Math.sin(a)+k*Math.cos(a)];
          for(let l=0;l<9;l++){
            const p=l/9,q=(l+1)/9,d=.23*Math.sin(q*Math.PI);
            m.face(frond(p,-d),frond(p,d),frond(q,d*.78),frond(q,-d*.78),0x151128);
            for(const s of sides){
              const tip=frond(q,s*(d+.122)); tip[1]-=.271;
              m.face(frond(p,0),frond(q,0),tip,tip,0x151128);
            }
          }
        }
      } else {
        const h=3.2+r()*2.6;
        m.pipe([x,0,z],[x,h,z],.265,0x271b36,.095);
        for(let j=0;j<8;j++){
          const a=x+r()*3.7-1.85,y=h+r()*2-1,v=z+r()*2-1;
          m.pipe([x,h*.45,z],[a,y,v],.13,0x251932,.034,5);
          tuft(a,y,v,1.23+r()*.95,[0x27314a,0x333353,0x20223b,0x424056][j%4]);
        }
      }
    }
    for(const s of sides){
      const x=s*(edge%2?7.4:10.62),z=edge%2?15.39:10.57;
      m.box(x,.229,z,1.89,.486,1.228,0x794748);
      m.box(x,.473,z,1.962,.124,1.304,0xba7358);
      m.box(x,.552,z,1.753,.036,1.119,ink);
      for(let j=0;j<13;j++){
        const a=x+r()*1.69-.84,y=1.02+r()*.87,v=z+r()*.88-.44;
        m.pipe([x,.535,z],[a,y,v],.039,0x453040,.025,4);
        tuft(a,y,v,.57,j<6?0x364440:0xef4594);
      }
    }
    m.mount(group,'palm fronds and planter boxes').rotation.y=edge*Math.PI/2;
    b.mount(group,'night foliage and bougainvillea',leaves).rotation.y=edge*Math.PI/2;
  }
}
