import { CanvasTexture, SRGBColorSpace, type Object3D } from 'three';
import { Paint, type Point, type Rand } from './platformMesh';
import { fanBank, addFan, addSilhouette, type Artwork } from './arenaFans';
import { Concrete, dryConcrete } from './coastConcrete';
import { foliage, summerLeaves } from './summerLeaves';

const ink=0x252638, bronze=0x997362, ivory=0xffe4ac, gold=0xffaa19;

// Reflections span adjacent panes but blinds and strip lighting belong to individual offices.
function glass(rand:Rand){
  const el=document.createElement('canvas');
  el.width=2048;el.height=1536;
  const c=el.getContext('2d')!;
  for(let side=0;side<2;side++){
    const x=1024*side;
    const sky=c.createLinearGradient(x,1300,x+550,80);
    sky.addColorStop(0,side?'#292835':'#56465c');
    sky.addColorStop(.42,side?'#404462':'#a46c52');
    sky.addColorStop(.53,side?'#4f6889':'#ffc36b');
    sky.addColorStop(.7,side?'#354768':'#7396c4');
    sky.addColorStop(1,'#253152');
    c.fillStyle=sky;c.fillRect(x,0,1024,1536);
    for(let j=0;j<8;j++){
      const y=350+rand()*950;
      c.fillStyle=j%2?'#121b3499':'#212a46ae';c.fillRect(x+j*128,y,129,1536);
      for(let k=0;k<12;k++){c.fillStyle='#ccd5f233';c.fillRect(x+j*128,y+22*k,128,6);}
    }
    for(let i=0;i<16;i++)for(let j=0;j<16;j++){
      const u=x+i*64,v=j*96;
      c.fillStyle=rand()<.24?'#05122b66':'#c2e4ff12';c.fillRect(u,v,64,96);
      if(rand()<.17){
        const g=c.createLinearGradient(u,v,u,v+73);
        g.addColorStop(0,'#754235');g.addColorStop(.4,'#ffcc73');g.addColorStop(1,'#633c34');
        c.fillStyle=g;c.fillRect(u,v,64,82);
        c.fillStyle='#fff2ae';c.fillRect(u+9,v+18,44,4);
        c.fillStyle='#302338';c.fillRect(u+18,v+55,27,19);
      }
      const h=rand()<.4?rand()*13:0;
      for(let b=0;b<h;b++){c.fillStyle='#faeac44a';c.fillRect(u,v+b*4,64,2);}
      c.fillStyle='#162137';c.fillRect(u,v,5,96);c.fillRect(u,v+73,64,23);
      c.fillStyle='#af9e965e';c.fillRect(u+5,v,2,74);c.fillRect(u,v+79,64,3);
    }
  }
  const tex=new CanvasTexture(el);tex.colorSpace=SRGBColorSpace;tex.anisotropy=4;return tex;
}

function tower(p:Paint,g:Paint,x:number,z:number,w:number,y:number,h:number,tone:number){
  const a=x-w/2,b=x+w/2;
  for(let j=0;j<4;j++){
    const u=[a,b,b,a,a],v=[z,z,z-w,z-w,z];
    const l=((j+tone)%2)*.5;
    g.skin([u[j],y,v[j]],[u[j+1],y,v[j+1]],[u[j+1],y+h,v[j+1]],[u[j],y+h,v[j]],
      l,0,l+.5,1,j===0?.86:.58);
    p.box(u[j],y+h/2,v[j],.31,h,.31,tone?0x68728c:0x37394b);
  }
  p.box(x,y+h,z-w/2,w+.25,.39,w+.25,ink);
  p.box(x,y+h+1,z-w/2,w*.62,2,w*.5,0x6b6471);
  if(y>0){
    for(let j=1;j<8;j++)p.box(a+w*j/8,y+h/2,z,.12,h,.27,tone?0x3b4356:bronze);
    for(let j=0;j<16;j++)p.box(x,y+h*j/16,z,w,.17,.22,ink);
  }
}

function lobby(p:Paint,c:Concrete,x:number,z:number,w:number){
  c.box(x,2.91,z-3.8,w,5.82,5,0x58423c);
  p.box(x,5.7,z-2,w+.8,.46,6,ink);
  p.box(x,5.51,z+.94,w+.8,.067,.09,0xefbb79);
  for(let i=-6;i<=6;i++){
    const a=x+w*i/14;
    p.box(a,2.64,z-1.25,w/14-.08,5.1,.14,Math.abs(i)<3?0x934f29:0x343441);
    for(let j=0;j<4;j++)p.box(a,4.81-j*.54,z-1.14,w/14-.28,.08,.09,ivory);
    p.box(a,1.67,z-1.08,.89,3.26,.035,Math.abs(i)<3?0xcc803f:0x455568);
    p.box(a,1.58,z-1.04,.068,3.19,.055,ink);
    p.box(a,1.24,z-.99,.04,.81,.065,ivory);
    p.box(a+w/28,2.75,z-.93,.088,5.5,.19,ink);
    if(i%3===0){
      c.box(a,2.74,z,.55,5.51,.98,0x8a7780);
      p.box(a,2.74,z+.5,.11,5.48,.06,bronze);
    }
    p.box(a,5.44,z+.22,.47,.08,.43,ivory);
  }
  c.box(x,.11,z,w,.22,2.51,0x968993);
  c.box(x,.054,z+1.46,w,.108,.47,0xbda594);
}

function cab(p:Paint,x:number,z:number,paint=gold){
  p.box(x,.024,z,2.23,.03,4.99,0x3e3541);
  p.box(x,.59,z,1.92,.61,4.5,paint);
  p.box(x,.88,z+.28,1.88,.15,3.9,paint===gold?0xffc632:paint);
  p.box(x,1.48,z-.27,1.53,.094,2.18,paint);
  if(paint===gold){
    p.box(x,1.61,z-.27,.59,.21,.29,ivory);
    p.box(x,1.61,z-.11,.45,.1,.03,ink);
  }
  p.box(x,.35,z+2.26,1.9,.1,.08,0x616879);
  p.box(x,.43,z+2.28,1.92,.055,.05,0xd4d6d1);
  for(const s of [-1,1]){
    const a:Point=[x-.93,.91,z+s*1.59-.27],b:Point=[x-.73,1.46,z+s*1.06-.27];
    p.quad(a,b,[x+.73,b[1],b[2]],[x+.93,a[1],a[2]],0x384968);
    p.quad([x+s*.93,.91,z-1.86],[x+s*.73,1.46,z-1.33],[x+s*.73,1.46,z+.79],[x+s*.93,.91,z+1.32],0x29344a);
    p.rod([x+s*.94,.91,z-.38],[x+s*.74,1.47,z-.38],.047,ink);
    p.box(x+s*.967,.36,z,.032,.077,4.41,ink);
    p.box(x+s*.967,.879,z-.23,.033,.034,3.54,0xb3b6c3);
    p.box(x+s*.967,.61,z-.38,.03,.55,.016,0x363442);
    for(const k of [-1,1]){
      p.box(x+s*.98,.805,z-.87+k*.63,.04,.043,.19,0xd6d5cc);
      p.rod([x+s*.93,.91,z+k*1.59-.27],[x+s*.73,1.46,z+k*1.06-.27],.045,paint);
      p.rod([x+s*.77,.38,z+k*1.48],[x+s*1.02,.38,z+k*1.48],.37,ink,.37,12);
      p.rod([x+s*1.02,.38,z+k*1.48],[x+s*1.04,.38,z+k*1.48],.21,0xa1a8b7);
      p.rod([x+s*1.02,.38,z+k*1.48],[x+s*1.021,.38,z+k*1.48],.37,ink,0,16);
      p.rod([x+s*1.04,.38,z+k*1.48],[x+s*1.05,.38,z+k*1.48],.21,0xbcc2cb,0,12);
      p.rod([x+s*1.05,.38,z+k*1.48],[x+s*1.06,.38,z+k*1.48],.095,ink,0,8);
    }
    if(paint===gold)for(let j=0;j<14;j++)p.box(x+s*.979,.565+.075*(j%2),-.79+z+.115*j,.02,.075,.115,ink);
    p.box(x+s*.68,.71,z+2.26,.46,.144,.046,0xffffb8);
    p.box(x+s*.99,.93,z+.95,.21,.13,.17,paint);
  }
  p.box(x,.6,z+2.26,.81,.32,.046,ink);
  for(let j=0;j<3;j++)p.box(x,.5+j*.08,z+2.29,.73,.024,.018,0x9296a3);
  p.box(x,.36,z+2.27,.37,.16,.062,ivory);
}

export function buildVenue(root:Object3D,_art:Artwork){
  let seed=7394;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  const concrete=dryConcrete(),facade=glass(rand),leaf=summerLeaves(rand);
  const road=concrete.image.getContext('2d')!;
  road.fillStyle='#eae9e7be';road.fillRect(0,0,1024,512);
  for(let j=0;j<43000;j++){
    road.fillStyle=j%4?'#30293839':'#fffcec74';
    road.fillRect(rand()*1024,rand()*512,1+rand()*3,1+rand()*3);
  }
  const base=new Concrete(concrete);
  base.box(0,-.33,0,170,.62,170,0x585462);
  base.mount(root,'Financial District street');
  for(const end of [false,true])for(const s of [-1,1]){
    const distance=end?15:9.4;
    const group=fanBank(root,end?'x':'z',s*distance);
    group.position.set(end?s*distance:0,0,end?0:s*distance);
    group.rotation.y=end?-s*Math.PI/2:s>0?Math.PI:0;
    const p=new Paint(),g=new Paint(),trees=new Paint(),c=new Concrete(concrete);
    const length=end?9.3:15;
    for(let j=-2;j<=2;j++){
      const x=j*19+rand()*5;
      tower(p,g,x,-32-rand()*12,11+rand()*7,0,12+rand()*39,j%2===0?1:0);
    }
    if(!end)for(const d of [-1,1])tower(p,g,22*d,-10,13,0,34+rand()*17,d>0?1:0);
    tower(p,g,0,-11,19,5.82,48,s>0?1:0);
    lobby(p,c,0,-11,19);
    if(end)for(const d of [-1,1]){
      tower(p,g,d*14.8,-24,10,0,38,d>0?1:0);
      c.box(d*13.1,.12,-18,6,.24,12,0x8d8480);
      for(let i=0;i<7;i++)c.box(d*(10.4+i),.01,-9.82,.47,.025,2.58,0xb7ada1);
    }
    for(let i=-length+1;i<length;i+=1.41){
      c.box(i,-.001,-1.25,.68,.015,2.49,0xdbc9ba);
      c.box(i,-.001,-6.01,.095,.013,1.53,0xdcc4a5);
    }
    c.box(0,.051,-9.7,2*length,.14,2.5,0xbcac9f);
    for(const d of [-1,1]){
      cab(p,d*(end?3.21:5.04),-5.68,d===s?0x425069:gold);
      if(!end)cab(p,d*8.49,-5.95,d===s?gold:0xa49c99);
      const u=d*(length-1.39);
      p.post(u,-3.28,0,5.34,.098,ink);
      p.rod([u,5.12,-3.28],[u-d*5.3,5.12,-3.28],.074,ink);
      const a=u-d*4.97;
      p.box(a,4.51,-3.28,.54,1.23,.36,ink);
      for(let k=0;k<3;k++)p.rod([a,4.91-.39*k,-3.1],[a,4.91-.39*k,-2.99],.154,k===0?0xff5a25:0x473441);
      for(let j=0;j<2;j++){
        const x=u-d*.43,z=-1.42-j*8.4;
        c.box(x,.32,z,2.1,.63,1.6,0xb0a59d);
        p.post(x,z,.63,4.5,.17,0x5b3f3a,.066);
        for(let i=0;i<11;i++){
          const b=x+1.32*Math.cos(i*2.4),h=3.8+rand()*2.42,v=z+Math.sin(i*2.4)*1.25;
          p.rod([x,2.6,z],[b,h,v],.073,0x483934,.025);
          foliage(trees,b,h,v,1.52,h>5?1.47:.76,rand);
        }
      }
    }
    for(let j=-1;j<=1;j++){
      const x=j*4.48;
      c.box(x,.36,-1.75,3.62,.72,.47,0xafa8a2);
      p.box(x,.47,-1.51,3.42,.38,.03,ink);
      for(let k=-4;k<=4;k++){
        const u=x+k*.35;
        p.quad([u-.17,.29,-1.48],[u,.29,-1.48],[u+.18,.65,-1.48],[u+.01,.65,-1.48],gold);
      }
    }
    for(let i=0;i<2*length-2;i++){
      const x=i-length+1.5;
      if(Math.abs(x)<1.85||i%6===1||(!end&&Math.abs(x)<8))continue;
      const z=-.21-rand()*.32;
      const guest=i%3===0?addFan:addSilhouette;
      guest(group,i%2?'park-crowd':'block-crowd',i%10,x,.008,z,Math.atan2(-x,distance),1.65+rand()*.24,.73,false,0xecd6ae);
      p.post(x,z,.009,.014,.29,0x554959,0);
    }
    c.mount(group,'Financial District crossings and barriers');
    g.mount(group,'Financial District office glass',facade);
    p.mount(group,'Financial District brass lobbies, taxis and traffic lights');
    trees.mount(group,'Financial District trees',leaf);
  }
}
