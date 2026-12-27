import type { Object3D } from 'three';
import { gold } from '../2d/ink';
import type { Artwork } from './arenaFans';
import { Lot, paper, texture, wash, type P } from './nightMesh';
import { courtsideSection } from './courtside';
import { cornerHouse } from './nightFlats';
import { nightShops } from './nightShops';

const ink=0x151427, steel=0x595670, cream=0xffebca;
const sides=[-1,1];

// The two approaches bend behind the next blocks, well beyond the lot.
// Use the same curve for asphalt, curb, spans, lights and building lines.
function along(x:number,y:number,z:number):P {
  const d=Math.max(0,Math.abs(z)-36);
  return [x-.0054*d*d,y+.00117*d*d,z];
}

export function boulevard(root:Object3D,art:Artwork) {
  const road=new Lot(),trim=new Lot();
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
  for(const dir of sides)for(let i=0;i<34;i++){
    const a=dir*(24+3*i),b=a+dir*3;
    // Repeat a plain stretch between the two crosswalks, retaining every
    // lane stripe through the curves without duplicating the crosswalk.
    const end=dir===1?1:0;
    const u=end-dir*(i%2)/16,v=end-dir*((i+1)%2)/16;
    road.face(along(-17.5,0,a),along(-17.5,0,b),along(-25.5,.48,b),along(-25.5,.48,a),
      0xffffff,1-.018*i,u,v);
    for(let k=road.rgb.length-9;k<road.rgb.length-3;k++)road.rgb[k]-=.018;
  }
  road.mount(root,'two lane street and crosswalks',texture(c));
  sidewalks(trim);
  const glow=new Lot();
  nightShops(root,art,trim,glow);
  for(const dir of sides){
    const blocks=new Lot();
    approach(blocks,dir);
    neighborhood(blocks,dir);
    blocks.mount(courtsideSection(root,'z',dir*23.8),'corner apartments and receding street');
  }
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
  trim.mount(root,'store masonry, neon, awnings and street furniture');
  lighting(root,glow);
}

function sidewalks(m:Lot) {
  // Keep an unbroken curb even at the outside edges of the curved slabs.
  for(let i=-84;i<84;i++){
    const a=i*1.5,b=a+1.5,z=a+.75;
    const slab=(left:number,right:number,top:number,side:number,color:number)=>{
      const l=along(left,top,a),r=along(right,top,a),u=along(right,top,b),v=along(left,top,b);
      m.face(l,r,u,v,color);
      m.face(l,v,along(left,side,b),along(left,side,a),color,.52);
      m.face(r,u,along(right,side,b),along(right,side,a),color,.67);
    };
    const cross=Math.abs(z)>7&&Math.abs(z)<12;
    slab(-29.3,-25.49,.594,-.29,i%2?0x71637e:0x695a72);
    slab(-25.63,-25.445,.632,.36,cross?0xb74251:0xa19aaa);
    slab(-17.54,-17.287,.085,-.23,0x88798a);
    if(Math.abs(z)>18)slab(-17.311,-12.59,.076,-.32,i%2?0x544c62:0x514863);
    if(Math.abs(z)<36){
      m.box(-26.57,.594,z-.733,1.84,.006,.023,0x3a3147);
      if(i%6===3||i%6===-2){
        m.box(-25.26,.48,z,.32,.034,.64,ink);
        for(let j=-2;j<=2;j++)m.box(-25.26,.501,z+j*.129,.31,.023,.034,steel);
      }
    }
  }
  // Slotted street bins, hydrants and bollards between storefronts.
  for(const dir of sides){
    for(const t of [11.5,23,29]){
      const z=dir*t;
      m.pipe([-26.08,.59,z],[-26.08,1.46,z],.253,0x173849,.313,10);
      m.pipe([-26.08,1.46,z],[-26.08,1.55,z],.338,steel,.314,10);
      m.pipe([-26.08,1.55,z],[-26.08,1.556,z],.207,ink,.224,10);
      for(const d of [-1,1])m.box(-25.886,1.04,z+d*.188,.038,.709,.042,0x306272);
    }
    const z=dir*14.76;
    m.pipe([-25.974,.59,z],[-25.974,1.363,z],.159,0xb0263b,.132,8);
    m.pipe([-25.974,1.35,z],[-25.974,1.49,z],.201,0xe44556,.065,8);
    m.pipe([-25.974,1.162,z-.257],[-25.974,1.162,z+.257],.085,0x852039);
    for(let j=0;j<4;j++){
      const f=dir*(7.104+j*.853);
      m.pipe([-25.887,.589,f],[-25.887,1.209,f],.081,ink);
      m.pipe([-25.887,1.138,f],[-25.887,1.184,f],.085,cream);
    }
  }
}

function approach(m:Lot,dir:number) {
  // Frontages on both sides of the bend, with occasional gaps to the next
  // street. Use a constant floor level per house so windows stay plumb.
  for(const hand of sides){
    const face=hand<0?-27.92:-15.13;
    let at=hand<0?34.8:23.91;
    for(let i=0;i<11;i++){
      const n=i+13*dir+3*hand+22, width=6.84+(n%3)*1.41;
      const z=dir*(at+width*.5),x=face+hand*((n%7)*.171);
      const h=i===0&&hand===1&&dir===1?10.891:5.17+((n*3)%5)*1.97;
      const wall=[0x57364e,0x49334e,0x232a4b,0x332846,0x5d3540][n%5];
      const light=[0xff845c,0x79b4ca,0xd777ab,0xdb9878][n%4];
      const start=m.xyz.length;
      m.box(x+hand*3.91,h*.5-.82,z,7.82,h+1.64,width,wall);
      m.box(x+hand*3.86,h,z,8.29,.28,width+.236,ink);
      m.box(x-hand*.286,3.323,z,1.239,.368,width-.31,ink);
      m.box(x-hand*.903,3.377,z,.048,.077,width-.58,light);
      for(let j=-1;j<=1;j++){
        const p=z+j*width*.276;
        m.box(x-hand*.066,1.731,p,.151,2.627,width*.268,ink);
        m.box(x-hand*.162,1.852,p,.079,1.883,width*.224,j===0||n%4?light:0x2a1e47);
        m.box(x-hand*.217,1.852,p,.047,1.94,.128,ink);
        if(i<5){
          m.box(x-hand*.211,2.306,p,.094,.087,width*.247,ink);
          m.box(x-hand*.214,.903,p,.107,.117,width*.237,ink);
          for(let k=-1;k<=1;k+=2)m.box(x-hand*.22,2.557,p+k*width*.069,.064,.049,width*.086,0xffdfa8);
          m.box(x-hand*.379,.653,p,.833,.082,width*.243,steel);
        }
        for(let f=4.652;f<h-.76;f+=2.36){
          const lit=(n+j+Math.round(f))%4===0;
          m.box(x-hand*.051,f,p,.158,1.452,1.254,lit?0xffb780:0x231d35);
          m.box(x-hand*.184,f-.714,p,.295,.094,1.422,steel);
          if(i<4){
            m.box(x-hand*.146,f+.074,p,.071,1.346,.069,ink);
            m.box(x-hand*.146,f+.29,p,.068,.064,1.268,ink);
            m.box(x-hand*.133,f+.735,p,.273,.138,1.373,steel);
          }
        }
      }
      // Corners get a second bank of glazing facing the parking lot.
      if(i<3)cornerHouse(m,x+hand*3.91,dir*at,-dir,7.82,h,n);
      if(i<3)for(let j=1;j<=3;j++){
        const sx=x+hand*j*1.792,near=dir*(at-.016);
        m.box(sx,1.85,near,1.446,2.08,.078,ink);
        m.box(sx,1.93,near-dir*.046,1.24,1.67,.071,j===1?0x98578a:0xe39172);
        m.box(sx,1.91,near-dir*.121,.088,1.69,.061,ink);
        m.box(sx,2.322,near-dir*.106,1.26,.086,.087,ink);
        m.box(sx,2.997,near-dir*.283,1.661,.238,.723,wall);
        m.box(sx,2.874,near-dir*.56,1.58,.056,.124,light);
      }
      const floor=along(x,hand<0?.38:0,z)[1],fade=Math.max(.135,.75-i*.072);
      for(let k=start;k<m.xyz.length;k+=3){
        m.xyz[k]=along(m.xyz[k],0,m.xyz[k+2])[0];
        m.xyz[k+1]+=floor;
        m.rgb[k]*=fade; m.rgb[k+1]*=fade; m.rgb[k+2]*=fade*1.21;
      }
      at+=width+(i%4===2?1.05:0);
    }
  }
  for(let i=0;i<7;i++){
    const z=dir*(18.3+i*13.5);
    m.pipe(along(-26.08,.55,z),along(-26.08,6.48,z),.107,steel,.074);
    m.pipe(along(-26.08,5.65,z),along(-25.29,6.335,z),.054,steel);
    m.pipe(along(-26.08,6.1,z),along(-24.19,6.65,z),.068,steel);
    m.box(...along(-24.08,6.65,z),.896,.139,.419,ink);
    m.box(...along(-24.08,6.558,z),.756,.063,.348,i%2?0xffaf98:cream);
    if(i>0){
      const wire=(t:number)=>along(-26.08,6.38-t*(1-t)*2.89,z-dir*t*13.5);
      for(let j=0;j<8;j++)m.pipe(wire(j/8),wire((j+1)/8),.021,ink,.021,4);
    }
  }
}

function lighting(root:Object3D,glow:Lot) {
  const c=paper(128,128);
  wash(c,64,64,64,64,'#ffffff8e');
  for(const dir of sides){
    for(const along of [8.14,18.3,31.8]){
      const z=along*dir;
      const x=along===8.14?-24.31:-24.08,y=along===8.14?5.82:6.53;
      glow.face([x+.15,y-.885,z-1.01],[x+.15,y-.885,z+1.01],
        [x+.15,y+.885,z+1.01],[x+.15,y+.885,z-1.01],0xffd7be,.52);
      glow.face([-25.42,.484,z-5],[-25.42,.484,z+5],[-17.59,.014,z+5],[-17.59,.014,z-5],0xe2bdd8,.29);
    }
  }
  for(const [z,color] of [[-30.66,0xff774e],[-19,0xfd9079],[-13.6,0x70aeff],[-8.21,0x86e2ff],
    [8.41,0xff5d6c],[13.6,0x73fcff],[20,0xff9760],[31.99,0x7890ff]]){
    glow.face([-28.31,.606,z-3.42],[-28.31,.606,z+3.42],[-25.61,.606,z+3.42],[-25.61,.606,z-3.42],color,.78);
  }
  glow.mount(root,'pavement light pools',texture(c),true);
}

function neighborhood(m:Lot,dir:number) {
  // Garden courts and stairwells behind the two markets fill the side
  // streets between the corner shops and the mission villas.
  for(let i=0;i<6;i++){
    const n=i+(dir===1?8:1);
    const x=-3.35+7.49*i,z=dir*(30.87+(n%3)*1.156+(i>=4?6:0));
    const h=[5.63,8.25,4.56,6.55,8.76][n%5];
    const wall=[0x543352,0x5a3443,0x513952,0x3f314e][n%4];
    const deck=[0x353350,0x30253e,0x352442][n%3];
    m.box(x,h*.5-.16,z+dir*3.67,7.401,h+.41,7.365,wall);
    m.box(x,h,z+dir*3.58,7.88,.29,7.97,ink);
    m.box(x,h+.173,z+dir*3.61,7.792,.117,7.918,0x865979);
    m.box(x-1.78,h+.435,z+dir*2.3,1.511,.801,1.17,deck);
    if(n%3===0){
      const post=x+.89;
      m.pipe([post,h,z],[post,h+2.736,z],.056,ink,.026);
      for(let k=0;k<3;k++)m.box(post,h+1.945+k*.313,z,1.27,.044,.045,ink);
    }
    for(let j=-1;j<=1;j++){
      const b=x+j*2.12;
      for(let y=1.968;y<h-.457;y+=2.819){
        const light=(j+n+Math.round(y*2))%3!==0;
        m.box(b,y,z-dir*.092,1.42,1.982,.208,ink);
        m.box(b,y,z-dir*.193,1.216,1.683,.049,light?(n%2?0xec946b:0xdb8283):0x242343);
        m.box(b,y,z-dir*.244,.075,1.74,.068,deck);
        m.box(b,y+.296,z-dir*.246,1.319,.069,.072,deck);
        m.box(b,y-.939,z-dir*.19,1.558,.105,.371,0x694d6c);
      }
    }
    if(n%2===0){
      m.box(x,3.419,z-dir*.759,7.196,.189,1.792,deck);
      for(const k of [-1,1])m.box(x+3.349*k,1.644,z-dir*1.427,.193,3.419,.186,wall);
      for(let k=-9;k<=9;k++)m.box(x+k*.367,4.011,z-dir*1.551,.045,1.021,.048,ink);
      m.box(x,4.481,z-dir*1.55,7.2,.077,.089,ink);
    }
  }
}
