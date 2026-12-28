import { onlookers } from './coastFans';
import { Concrete } from './coastConcrete';
import { spall, washing } from './streetWear';
import { CanvasTexture, Object3D, SRGBColorSpace } from 'three';
import { addFan, type Artwork } from './arenaFans';
import { courtsideSection } from './courtside';
import { Paint, type Rand } from './platformMesh';

const navy=0x263c53, chalk=0xe8caa6, limestone=0xd0b49e;
function paper(w:number,h:number) {
  const a=document.createElement('canvas');
  a.width=w;a.height=h;
  return a.getContext('2d')!;
}
function finish(c:CanvasRenderingContext2D,rand:Rand) {
  const {width:w,height:h}=c.canvas;
  for(let i=0;i<w*h/46;i++){
    c.fillStyle=i%2?'#ffefcd51':'#4c26342e';
    c.fillRect(rand()*w,rand()*h,1+rand()*6,rand()*3);
  }
  for(let i=0;i<w/3;i++){
    const x=rand()*w,y=rand()*h;
    c.fillStyle='#672a171b';
    for(let j=0;j<6;j++)c.fillRect(x+j,y,1,rand()*75);
  }
  const map=new CanvasTexture(c.canvas);
  map.colorSpace=SRGBColorSpace;map.anisotropy=4;
  return map;
}

// The port, the hilltop chapel and the wind personified, cut as a three-ink stencil.
function mistral(rand:Rand) {
  const c=paper(2048,256), blue='#253e60',foam='#f5dab8';
  c.fillStyle='#ceae93';c.fillRect(0,0,2048,256);
  for(let i=0;i<2048;i+=160){
    c.fillStyle='#73482655';c.fillRect(i,0,2,256);
    c.fillStyle='#fff1be26';c.fillRect(i+2,0,80,256);
  }
  function fill(color:string,path:string) { c.fillStyle=color;c.fill(new Path2D(path)); }
  c.fillStyle='#efa92e';c.beginPath();c.arc(1060,128,124,0,7);c.fill();
  fill(blue,'M0 230 Q140 150 280 191 C450 225 500 98 660 90 Q705 88 758 43 C860 -34 974 6 990 62 L981 73 L1012 99 L993 107 L995 123 L982 129 L986 137 L974 154 Q977 175 949 174 L909 165 Q859 217 883 256 H0 Z');
  fill(foam,'M676 256 Q820 182 835 118 Q813 94 837 83 Q850 79 857 96 Q869 44 922 24 Q966 31 980 62 L968 77 L1002 99 L974 103 L989 115 L950 112 L983 124 L961 131 L978 137 L966 151 Q952 167 883 138 L865 126 L895 162 L822 232 L801 256 Z');
  fill(blue,'M900 74 Q950 28 970 64 Q934 48 900 74 M914 75 Q950 58 965 74 L940 72 L947 85 Z M846 102 Q837 84 830 99 L838 112 Z');
  fill(foam,'M249 240 C485 202 560 90 756 93 C595 138 550 229 249 240 M478 256 Q630 227 767 130 Q651 245 478 256 M440 150 Q534 67 682 71 Q527 11 440 150');
  fill(blue,'M952 256 Q1050 173 1150 153 Q1300 48 1450 168 L1670 168 L1990 236 L2048 183 V256 Z');
  c.fillRect(1250,68,62,27);c.fillRect(1294,31,12,60);c.fillRect(1299,15,3,28);
  for(let i=0;i<46;i++){
    const x=1050+rand()*505,y=175-rand()*33-36*Math.sin((x-1050)/170);
    c.fillStyle=foam;c.fillRect(x,y,30,34);
    c.fillStyle=blue;
    for(let j=0;j<6;j++)c.fillRect(x+5+j%3*8,y+6+Math.floor(j/3)*13,4,8);
  }
  for(const x of [1490,1590,1620]){
    c.fillRect(x,108,7,79);
    fill(blue,'M'+x+' 139 l-42 -76 6 -4 38 58 14 -24 7 23 Z');
  }
  fill(foam,'M899 256 Q1140 128 1510 232 Q1160 164 1069 256 M1190 256 Q1460 190 1680 254 Q1433 226 1330 256');
  spall(c,2048,256,7923);
  return finish(c,rand);
}

function facade(rand:Rand) {
  const c=paper(1024,1536);
  for(let i=0;i<4;i++)for(let j=0;j<8;j++){
    c.save();c.translate(i*256,j*192);
    c.fillStyle=['#c8a48b','#938078','#d7b796'][Math.floor(rand()*3)];c.fillRect(0,0,256,192);
    spall(c,256,192,39+i*71+j*127);
    for(const x of [26,93,160]){
      c.fillStyle='#e8d6bc';c.fillRect(x,29,67,161);
      c.fillStyle=rand()<.4?'#192236':'#3f505e';c.fillRect(x+3,32,61,156);
      if(rand()<.7){
        const h=rand()*102+16;
        c.fillStyle=rand()<.6?'#6d8387':'#efe1c7';c.fillRect(x+3,32,61,h);
        for(let k=34;k<32+h;k+=4){c.fillStyle='#17162946';c.fillRect(x+3,k,61,1);}
        if(h>70)continue;
        c.fillStyle='#f8f1e486';c.fill(new Path2D('M'+(x+3)+' 188 v-130 l27 0 -18 78 9 52Z'));
      }
    }
    c.fillStyle='#231d3761';c.fill(new Path2D('M0 0 H256 V42 L0 96Z'));
    c.restore();
  }
  return finish(c,rand);
}

function apartments(root:Object3D,x:number,z:number,yaw:number,rand:Rand,map:CanvasTexture,cast:CanvasTexture) {
  const group=new Object3D();
  group.position.set(x,0,z);group.rotation.y=yaw;root.add(group);
  const slab=new Concrete(cast),p=new Paint(),walls=new Paint();
  slab.box(0,9.5,-4.04,16,29,8,chalk);
  walls.skin([-8,0,0],[8,0,0],[8,24,0],[-8,24,0],x<0?1:0,0,x<0?0:1,1);
  for(const s of [-1,1]){
    walls.skin([8.01*s,0,-8],[8.01*s,0,0],[8.01*s,24,0],[8.01*s,24,-8],0,0,.5,1,.86);
    p.post(7.75*s,1.74,0,24,.071,0x896855);
    slab.box(s*5.3,24.67,-3,2,1.34,2,limestone);
    p.post(s*6,-4,24,26,.048);
    for(let j=0;j<4;j++)p.box(s*6,25.45+j*.14,-4,1.12,.03,.03,navy);
  }
  for(let k=0;k<=8;k++)slab.box(0,k*3, .73,16.2,.22,1.85,chalk);
  for(let i=0;i<5;i++)slab.box(i*4-8,12,.72,.23,24,1.63,chalk);
  for(let j=0;j<8;j++)for(let i=0;i<4;i++){
    const u=i*4-6,y=j*3+.11;
    const color=rand()<.5?chalk:limestone;
    slab.box(u,y+.3,1.43,3.8,.6,.17,color);
    for(let k=0;k<8;k++)p.box(u+rand()*3.6-1.8,y+.3,1.52,rand()*.08,rand()*.59,.009,0xc3a58e);
    p.box(u,y+1.03,1.47,3.88,.052,.052,navy);
    for(let k=-7;k<=7;k++)p.box(u+.24*k,y+.81,1.45,.022,.43,.028,navy);
    // Lower loggias are at eye level behind each goal. Break up the
    // repeated openings with shade cloth, blind housings and air units.
    const kind=Math.floor(rand()*7);
    if(kind<2){
      const cloth=[0xac5042,0xd69a43,0x44658b,0x528285][(j+i+Math.abs(Math.floor(x)))%4];
      for(let stripe=0;stripe<11;stripe++){
        const a=u-1.76+stripe*.32;
        const tone=stripe%2?0xfce6c4:cloth;
        p.quad([a,y+2.66,.19],[a+.32,y+2.66,.19],[a+.32,y+2.15,1.91],[a,y+2.15,1.91],tone);
        p.box(a+.16,y+2.05,1.91,.32,.21,.039,tone);
      }
    }else if(kind===2){
      p.box(u+.87,y+1.94,.36,1.07,.66,.62,0xccc5b6);
      for(let k=0;k<7;k++)p.box(u+.87,y+1.7+k*.076,.68,.89,.034,.02,0x696969);
      p.rod([u+1.51,y+1.95,.3],[u+1.51,y,.3],.036,0xe6daba);
    }
    if(j===0 && (i===0 || i===3)){
      washing(p,u,y+1.96,1.23,1,i+(x>0?2:0),4);
    }else if(rand()<.38){
      for(let k=0;k<4;k++){
        const a=u-1.62+k*.84,b=y+1.06,h=.48+rand()*.65;
        const fabric=[0xab3935,0xfff4d6,0x4273a4,0xf3ce61,0xd98187,0xf9f4ea][Math.floor(rand()*6)];
        p.quad([a,b,1.53],[a+.7,b,1.53],[a+.61,b-h,1.72],[a-.09,b-h,1.72],fabric);
        for(let t=1;t<=3;t++){
          const v=a+t*.18;
          p.quad([v,b,1.54],[v+.063,b,1.54],[v-.03,b-h,1.73],[v-.09,b-h,1.73],fabric,.68);
        }
      }
    }else if(rand()<.55){
      p.box(u-.7,y+.84,1.56,1.18,.29,.31,0xa05239);
      for(let k=0;k<10;k++)p.box(u-1.27+rand()*1.1,y+1.04,1.68,.18,rand()*.34+.16,.21,k%2?0x678335:0x40552a);
    }else{
      p.post(u+1,1.56,y+.58,y+1.59,.032);
      p.rod([u+1,y+1.55,1.57],[u+.89,y+1.64,1.74],.11,0xf7f3ea,.39,12);
      p.rod([u+.89,y+1.45,1.74],[u+.69,y+1.57,2.05],.021,navy);
    }
  }
  slab.mount(group,'Blocs concrete balconies');
  walls.mount(group,'Blocs · shutters and curtains',map);
  p.mount(group,'Blocs · inhabited loggias');
}

function scooter(p:Paint,x:number,z:number,color:number) {
  const tyre=0x23222c,chrome=0xbcbec5;
  for(const s of [-1,1]){
    const u=x+s*.62;
    for(const [r,w,c] of [[.244,.095,tyre],[.156,.102,chrome],[.098,.114,navy]]){
      p.rod([u,.228,z-w],[u,.228,z+w],r,c,r,16);
    }
    p.rod([x+.49,.85,z],[x+.61,1.24,z+.32*s],.015,chrome);
    p.rod([x+.61,1.24,z+.32*s],[x+.65,1.27,z+.32*s],.067,tyre);
  }
  p.rod([x-.72,.48,z],[x-.08,.48,z],.23,color,.182,10);
  p.rod([x-.73,.68,z],[x-.07,.68,z],.107,tyre);
  p.box(x,.29,z,.95,.093,.33,color);
  p.rod([x+.63,.23,z],[x+.39,.89,z],.04,chrome);
  p.rod([x+.26,.29,z],[x+.44,.89,z],.13,color,.158);
  p.rod([x+.42,.91,z-.32],[x+.42,.91,z+.32],.027,tyre);
  p.rod([x+.46,.91,z],[x+.6,.91,z],.112,0xffebbe);
  p.rod([x-.68,.43,z+.14],[x-.44,.07,z+.28],.024,tyre);
}

function oleander(p:Paint,x:number,y:number,z:number,r:Rand) {
  p.post(x,z,y,y+.56,.28,0xaa5438,.37);
  p.post(x,z,y+.49,y+.61,.406,0xd1663e);
  for(let i=0;i<18;i++){
    const a=i*2.4,h=.8+r()*.81,u=x+.51*Math.sin(a),v=z+.51*Math.cos(a);
    p.rod([x,y+.55,z],[u,y+h,v],.023,0x586129,.011,4);
    for(let j=0;j<12;j++){
      const b=a+j*2.4,dx=Math.cos(b),dz=Math.sin(b);
      const t=y+h-.044*j;
      p.quad([u,t,v],[u+dx*.17+dz*.043,t+.074,v+dz*.17-dx*.043],
        [u+.31*dx,t+.13,v+.31*dz],[u+dx*.17-dz*.043,t+.074,v+dz*.17+dx*.043],
        [0x264731,0x576623,0x798b38][j%3]);
    }
    for(let j=0;j<6;j++){
      const b=a+j;
      p.rod([u,y+h,v],[u+.105*Math.cos(b),y+h+r()*.11,v+.105*Math.sin(b)],.027,j%3?0xff5c85:0xffb0bc,.055,4);
    }
  }
}

export function blocs(parent:Object3D,art:Artwork,cast:CanvasTexture) {
  const pieces=art.get('blocs-pieces')!, tags=art.get('blocs-tags')!;
  let seed=3085;
  const rand=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
  const map=facade(rand),mural=mistral(rand);
  let id=0;
  function guest(g:Object3D,x:number,y:number,z:number,seated=false){
    id+=7;
    addFan(g,seated?(id%2?'stoop-seats':'curbside'):(id%2?'block-crowd':'park-crowd'),
      id%10,x,y,z,Math.atan2(-x,-z),(seated?1.34:1.69)+rand()*.16,.91,rand()>.5);
  }
  for(const s of [-1,1]){
    const end=courtsideSection(parent,'x',s*14.9);
    const flank=new Paint(),walk=new Concrete(cast);
    apartments(end,s*21.5,0,-s*Math.PI/2,rand,map,cast);
    walk.box(s*22.6,-2,0,14.6,5.02,23,limestone);
    for(let k=-5;k<=5;k++)walk.box(s*15.63,.55,k*2,.72,.12,1.98,chalk);
    for(let i=-9;i<=9;i++){
      flank.box(16*s,1.05,i,.035,1.12,.035,navy);
      if(Math.abs(i)>=3&&rand()<.78)guest(end,s*16.56,.51,i);
    }
    for(const y of [.78,1.6])flank.box(16*s,y,0,.047,.047,18.1,navy);
    for(const z of [-8.7,8.7])oleander(flank,s*15.65,.61,z,rand);
    for(const side of [-1,1]){
      const z=side*8.4;
      walk.box(s*18.1,1.27,z,2.4,1.55,1.44,limestone);
      for(let j=-1;j<=1;j++)oleander(flank,s*(18+j*.67),2.05,z,rand);
    }
    const railCrowd=onlookers(end,flank,true,s);
    railCrowd(15.62,.61,[-7.6,-6.79,-4.26,-3.48,2.77,3.67,5.83,6.66,7.45],.025);
    railCrowd(17.54,.51,[-6.12,-5.29,-2.56,3.26,4.18,6.83],.17,.73);
    const rail=new Paint();
    for(const [index,start] of [-9,-2,5].entries()){
      const a=start,b=a+4,x=s*15.94;
      walk.box(16*s,.94,a+2,.105,.84,4,limestone);
      // Alternate three different hands behind each hoop.
      const row=(s<0?[0,1,4]:[2,3,0])[index];
      const left=s<0?.006:.506;
      rail.skin([x,.52,a],[x,.52,b],[x,1.36,b],[x,1.36,a],left,row/6+.006,left+.488,(row+1)/6-.006);
    }
    rail.mount(end,'Blocs · tagged end parapets',tags);
    walk.mount(end,'Blocs concrete promenade');
    flank.mount(end,'Blocs · promenade');
    const edge=courtsideSection(parent,'z',s*9.4);
    const slab=new Concrete(cast),p=new Paint(),skin=new Paint();
    // The upper landing joins both stair heads and carries the estate above the quay.
    slab.box(0,-.91,s*18.08,48,8.2,7.6,limestone);
    for(let i=-15;i<=15;i++)slab.box(i*1.5,3.2,s*14.58,1.48,.03,.58,chalk);
    for(const sign of [-1,1]){
      apartments(edge,sign*15.6,s*17.7,(s===1?Math.PI:0)+s*sign*.26,rand,map,cast);
      for(let i=0;i<16;i++){
        const h=(i+1)*.2;
        slab.box(sign*13,h/2,s*(9.32+i*.32),2.84,h,.32,limestone);
        slab.box(sign*13,h,s*(9.32+i*.32),2.87,.035,.33,chalk);
      }
      for(const x of [11.61,14.39]){
        p.rod([x*sign,1.17,s*9.32],[x*sign,4.17,s*14.12],.046,navy);
        for(let i=0;i<16;i+=3)p.post(x*sign,s*(9.32+i*.32),.2*i,1.17+.2*i,.029);
      }
      for(let i=0;i<3;i++){
        const h=.43*(i+1);
        slab.box(sign*6.64,h/2,s*(10.02+i*.62),4.46,h,.62,limestone);
        slab.box(sign*6.64,h,s*(10.02+i*.62),4.53,.05,.65,chalk);
      }
      for(const x of [4.94,5.9,7.32,8.25])guest(edge,sign*x,0,s*9.67,true);
      for(const x of [5.42,7.97])guest(edge,sign*x,.87,s*10.94,true);
      oleander(p,sign*10.94,3.2,s*13.3,rand);
      guest(edge,sign*9.5,3.2,s*12.92);
    }
    slab.box(0,1.57,s*13.37,23.2,3.26,3.12,limestone);
    skin.skin([s*11.6,0,s*11.8],[-s*11.6,0,s*11.8],[-s*11.6,3.2,s*11.8],[s*11.6,3.2,s*11.8],0,s<0?0:.84,1,s<0?1:.994);
    for(let k=-7;k<=7;k++)p.post(k*1.61,s*12.07,3.2,4.36,.041,navy);
    for(let i=-70;i<=70;i++)p.box(i*.161,3.74,s*12.07,.017,1.07,.017,navy);
    for(const y of [3.26,4.29])p.box(0,y,s*12.07,22.55,.051,.05,navy);
    scooter(p,-10.24,s*10.8,0x244778);
    scooter(p,-9.9,s*9.88,0xe9e3d5);
    for(const x of [9.52,10.46,11.21])guest(edge,x,0,s*10.5);
    const terrace=onlookers(edge,p,false,s);
    terrace(12.67,3.2,[-8.64,-7.8,-6.92,-3.84,-3.07,1.93,2.76,3.62,6.4,7.34],.19,.77);
    terrace(9.28,-.016,[-3.82,-3.03,-2.16,2.36,3.22],.11);
    for(const sign of [-1,1]){
      // Leave the inner half of each flight clear for people passing.
      for(const step of [2,5,9,12])terrace(9.32+step*.32,(step+1)*.2+.018,[sign*(13.68+.12*Math.sin(step))],0);
    }
    // The coast road follows the contour behind the estate landing.
    slab.box(0,.4,s*24,48,5.1,5,0x948379);
    slab.box(0,2.99,s*24,48,.09,5,0x6c6b74);
    for(let k=-11;k<=11;k++){
      p.post(k*2,s*22,3,3.8,.045,navy);
      p.box(k*2,3.05,s*24,1.1,.02,.09,chalk);
    }
    p.box(0,3.67,s*22,48,.17,.08,0x9caaa9);
    for(const x of [-11,-4,4,15]){
      const z=s*(x<0?23:25);
      p.box(x,3.52,z,3.8,.76,1.69,x===4?0x476881:chalk);
      p.box(x,4.11,z,2.27,.57,1.48,0x394a5b);
      p.box(x,4.41,z,2.34,.1,1.51,chalk);
    }
    const panels=new Paint(),risers=new Paint();
    for(const sign of [-1,1]){
      const z=s*11.785,a=sign*7.8,b=sign*11.6;
      const u=sign<0?.006:.506,t=s<0?.006:.506;
      panels.skin([a,0,z],[b,0,z],[b,3.17,z],[a,3.17,z],u,t,u+.488,t+.488);
      // Each stack of three risers reveals one continuous piece.
      const row=s<0?(sign<0?2:4):(sign<0?3:1);
      const l=sign<0?.006:.506;
      for(let step=0;step<3;step++){
        const y=step*.43,v=s*(9.69+step*.62);
        const top=row/6+.006+(2-step)*.051;
        risers.skin([sign*4.42,y,v],[sign*8.86,y,v],[sign*8.86,y+.41,v],[sign*4.42,y+.41,v],
          l,top,l+.488,top+.051);
      }
    }
    risers.mount(edge,'Blocs painted steps',tags);
    panels.mount(edge,'Blocs · graffiti on terraces',pieces);
    slab.mount(edge,'Blocs concrete stairs and terraces');
    p.mount(edge,'Blocs · tribunes and scooters');
    if(s>0)skin.mount(edge,'Blocs violet and gold',tags);
    else skin.mount(edge,'Blocs · Le Mistral',mural);
  }
}
