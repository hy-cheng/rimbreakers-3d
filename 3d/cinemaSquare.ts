import { Group, CanvasTexture, SRGBColorSpace, type Object3D } from 'three';
import { Paint, type Point, type Rand, type Paper } from './platformMesh';
import { addFan, fanBank, type Artwork } from './arenaFans';
import { foliage, summerLeaves } from './summerLeaves';
import { Concrete, dryConcrete } from './coastConcrete';

export function scenicMap(w:number,h:number,draw:(ctx:Paper)=>void){
  const sheet=document.createElement('canvas');
  sheet.width=w; sheet.height=h;
  draw(sheet.getContext('2d')!);
  const tex=new CanvasTexture(sheet);
  tex.colorSpace=SRGBColorSpace; tex.anisotropy=4;
  return tex;
}

// The two headlands face different stretches of the same bay at different hours.
export function bay(root:Object3D,day:boolean,roll:Rand){
  const mural=scenicMap(4096,768,c=>{
    const sky=c.createLinearGradient(0,0,0,768);
    const colors=day?['#618bca','#ebc6ad','#ffdfa2','#d5c4b5','#7186a6']:['#172548','#435f9c','#b18099','#435481','#1a2e53'];
    [0,.55,.735,.74,1].forEach((n,i)=>sky.addColorStop(n,colors[i]));
    c.fillStyle=sky;c.fillRect(0,0,4096,768);
    for(let i=0;i<200;i++){
      const x=roll()*4096,y=roll()*465+30;
      for(let j=0;j<30;j++){
        c.fillStyle=day?'#fff2d637':'#1a315826';
        c.beginPath();c.ellipse(x+roll()*140,y+roll()*18,roll()*41,roll()*11,0,0,6.29);c.fill();
      }
    }
    for(let x=0;x<4096;x++){
      const h=(.5+.5*Math.cos(x*Math.PI/512))*(81+26*Math.cos(.009*x)+9*Math.cos(.057*x)+roll()*9);
      c.fillStyle=day?'#968693':'#414664'; c.fillRect(x,568-h,1,h);
      for(let i=0;i<3;i++){
        const y=565-roll()*h*.85;
        c.fillStyle=day?'#e8b894':'#696888';c.fillRect(x,y,7,6);
        c.fillStyle=day?'#a86852':'#373852';c.fillRect(x,y,7,2);
        if(!day&&roll()<.35){c.fillStyle='#ffca75';c.fillRect(x,y+3,2,2);}
      }
    }
  });
  const p=new Paint(),water=new Paint();
  const rim=(i:number,y:number):Point=>[98*Math.sin(i*Math.PI/64),y,-98*Math.cos(i*Math.PI/64)];
  for(let j=0;j<128;j++)p.skin(rim(j,-29),rim(j+1,-29),rim(j+1,76),rim(j,76),j/128,0,(j+1)/128,1);
  p.mount(root,'Westhaven bay skyline',mural);
  const sea=scenicMap(1024,1024,c=>{
    c.fillStyle=day?'#7093a8':'#273c64';c.fillRect(0,0,1024,1024);
    for(let i=0;i<19000;i++){
      const x=roll()*1024,y=roll()*1024;
      c.fillStyle=i%2?'#c1dcf32b':'#19214639';c.fillRect(x,y,1+roll()*19,.5+roll()*1.5);
    }
    for(let i=0;i<36;i++){
      const x=roll()*1024;
      for(let j=0;j<110;j++){
        c.fillStyle='#ffd09063';c.fillRect(x+roll()*10,roll()*1024,roll()*9,roll()*4);
      }
    }
  });
  const y=day?-2:-1.1;
  water.skin([-99,y,99],[99,y,99],[99,y,-99],[-99,y,-99],0,0,1,1);
  water.mount(root,'Wind on the bay',sea);
}

const ink=0x191c31, bronze=0xa77348, light=0xffdc94, red=0xaf1431;
function plaza(root:Object3D,r:Rand){
  const paving=scenicMap(1536,1152,c=>{
    c.fillStyle='#292c40';c.fillRect(0,0,1536,1152);
    for(let i=0;i<32;i++)for(let j=0;j<24;j++){
      c.fillStyle=['#525567','#545667','#464e63','#495168'][Math.floor(4*r())];
      c.fillRect(i*48,j*48,47,47);
    }
    for(const x of [107,226,350,527,866,1020,1150,1260,1390]){
      for(const y of [124,1024]){
        const g=c.createRadialGradient(x,y,0,x,y,142);
        g.addColorStop(0,'#ffb45f82');g.addColorStop(1,'#ff993000');
        c.fillStyle=g;c.fillRect(x-142,y-142,284,284);
        for(let i=0;i<200;i++){
          c.fillStyle='#ffc77032';c.fillRect(x+r()*43-26,y+(r()-.5)*275,r()*20,1+r()*5);
        }
      }
    }
    for(let i=0;i<35000;i++){
      c.fillStyle=i%2?'#c6daff19':'#1c1b302a';c.fillRect(1536*r(),1152*r(),r()*12,1);
    }
  });
  const p=new Paint();
  const foundation=new Paint();
  foundation.box(0,-.64,0,40,1.22,30,0x3e3d4c);
  for(const s of [-1,1]){
    for(let i=-10;i<=10;i++){
      foundation.post(i*2,14.94*s,0,.98,.047,ink);
      if(Math.abs(i)<8)foundation.post(s*19.94,i*2,0,.98,.047,ink);
    }
    for(const h of [.33,.65,.98]){
      const col=h>.9?0xb08c67:ink;
      foundation.box(0,h,s*14.94,40,.05,.05,col);
      foundation.box(s*19.94,h,0,.05,.05,30,col);
    }
  }
  foundation.mount(root,'Quayside base');
  p.skin([-20,-.023,15],[20,-.023,15],[20,-.023,-15],[-20,-.023,-15],0,0,1,1);
  p.mount(root,'Rain on slate paving',paving);
}

function posters(){
  return scenicMap(1152,576,c=>{
    for(let j=0;j<3;j++){
      c.save();c.translate(384*j,0);
      c.beginPath();c.rect(0,0,384,576);c.clip();
      const cols=[['#411d39','#bc543d','#f89d5c','#ffeeae'],['#12305b','#305795','#7fc5ea','#fce7b1'],['#3a2547','#9b5568','#f29286','#ffcda1']][j];
      c.fillStyle=cols[0];c.fillRect(0,0,384,576);
      for(let k=1;k<4;k++){
        c.fillStyle=cols[k];c.beginPath();
        c.moveTo(-80+k*44,580);c.bezierCurveTo(35,326,352,343-k*75,321+k*18,-32);
        c.bezierCurveTo(423,257,216,269,296-k*50,580);c.fill();
      }
      c.fillStyle='#fff1cb';c.beginPath();c.arc(119,129,56,0,6.29);c.fill();
      c.fillStyle='#131527';c.fillRect(0,463,384,113);
      c.font='bold 42px Georgia';c.textAlign='center';c.fillStyle='#ffeaba';
      c.fillText(['EMBER','HIGH TIDE','ENCORE'][j],192,531);
      c.restore();
    }
  });
}

function palm(p:Paint,x:number,z:number,h:number){
  p.rod([x,0,z],[x+.43,h,z],.23,0x523737,.11);
  for(let i=0;i<13;i++){
    const a=2.4*i, d=1.9+.55*Math.sin(i*4);
    const at=(t:number,w:number):Point=>[x+.43+d*t*Math.cos(a)-w*Math.sin(a),h+2.6*t-(2.5+i%3*.57)*t*t,z+d*t*Math.sin(a)+w*Math.cos(a)];
    for(let j=0;j<9;j++)for(const s of [-1,1]){
      const t=j/10,w=s*(.1+.28*Math.sin(t*3.14));
      p.quad(at(t,0),at(t+.11,0),at(t+.18,w*.77),at(t+.075,w),s>0?0x21413a:0x142b35);
    }
  }
}

function limousine(p:Paint){
  const body=0x272d42;
  p.box(0,.56,0,4.81,.64,1.87,body);
  p.box(0,.98,0,2.87,.59,1.64,0x354661);
  p.box(-.1,1.31,0,2.73,.12,1.69,body);
  for(const s of [-1,1]){
    const a=s*1.4,b=s*1.92;
    p.quad([a,1.32,-.81],[a,1.32,.81],[b,.86,.87],[b,.86,-.87],0x3d4b64);
    p.box(s*2.411,.54,0,.04,.17,.52,0xbdac99);
    p.box(s*2.416,.32,0,.043,.036,1.8,0x958782);
    p.box(.99,1.01,s*.96,.18,.12,.24,body);
    for(const x of [-1.15,.14])p.box(x,.803,s*.944,.18,.037,.038,0xc5b7ae);
    p.box(0,.87,s*.94,4.51,.045,.04,0x9a98a1);
    p.box(-.13,1.07,s*.833,.094,.46,.05,body);
    for(const x of [-1.52,1.52]){
      p.rod([x,.38,s*.73],[x,.38,s*.986],.39,0x141325,.39,14);
      p.rod([x,.38,s*.99],[x,.38,s*1.01],.237,0xa4a7b1,.21,12);
      p.rod([x,.38,s*1.013],[x,.38,s*1.02],.164,ink);
    }
    for(const x of [-1,1])p.box(x*2.41,.69,s*.59,.06,.15,.58,x<0?0xff3237:light);
  }
}

function theater(root:Object3D,poster:CanvasTexture,finish:CanvasTexture){
  const p=new Paint(),wall=new Concrete(finish),sign=new Paint();
  wall.box(0,5,-4,15,10.2,8,0x585774);
  for(let i=-3;i<=3;i++)wall.box(i*2.32,5,.09,.12,10,.21,0x40425d);
  for(let j=0;j<3;j++){
    const x=(j-1)*3.14;
    p.box(x,5.19,.23,2.68,3.91,.22,ink);
    sign.skin([x-1.24,3.37,.35],[x+1.24,3.37,.35],[x+1.24,7.02,.35],[x-1.24,7.02,.35],(j+.004)/3,0,(j+.996)/3,1);
    p.box(x,7.21,.37,.84,.08,.49,bronze);
    p.box(x,7.18,.48,.67,.07,.32,light);
  }
  p.box(0,3.08,1.43,12.33,.41,3.3,ink);
  p.box(0,3.06,1.44,12.38,.25,3.34,0x54526a);
  for(let i=-9;i<=9;i++)for(const z of [1,2.8])p.post(i*.6,z,2.8,2.9,.077,light);
  for(let i=-3;i<=3;i++){
    const x=i*.98;
    p.box(x,1.39,.26,.95,2.78,.19,bronze);
    p.box(x,1.29,.38,.82,2.33,.06,i%2?0xb36a36:0xe79b47);
    p.box(x,2.61,.38,.79,.25,.06,light);
    p.box(x,.58,.42,.81,1,.04,0x643437);
    p.box(x+.28,1.11,.47,.043,.55,.06,light);
  }
  p.box(0,.001,2,4,.022,4,red);
  p.box(-4,.001,3,8,.025,2,red);
  for(const z of [2.05,3.94])for(let i=0;i<7;i++){
    const x=-8+1.33*i;
    p.post(x,z,0,.96,.04,bronze);
    p.post(x,z,0,.08,.18,ink,.09);p.post(x,z,.92,1.03,.077,light);
    if(i<6)for(let j=0;j<6;j++){
      const at=(a:number):Point=>[x+a*1.33,.93-.24*Math.sin(Math.PI*a),z];
      p.rod(at(j/6),at((j+1)/6),.034,red);
    }
  }
  for(let i=0;i<7;i++){
    const x=-7.5+i*.89;
    addFan(root,'block-crowd',i,x,0,1.62,.1,1.8,.54,false,0xafb7cf);
    if(i%2===0){
      p.post(x,1.62,1.53,2.17,.022,ink);
      p.rod([x,2.04,1.62],[x,2.32,1.62],.74,i%4?ink:0x303955,.052,8);
    }
  }
  for(const x of [2.11,2.97,5.24])addFan(root,'park-crowd',Math.floor(x*3)%10,x,.02,1.78,-.32,1.84,.6);
  for(const x of [-5.4,4.4,6.6]){
    p.post(x,.64,0,.65,.31,0x644c52,.48);
    for(let j=0;j<19;j++)p.post(x+.36*Math.cos(j*2.4),.64+.35*Math.sin(j*2.4),.55,.91+(j%5)*.071,.122,[0x736391,0xffcdba,0x72814b][j%3],.074);
  }
  wall.mount(root,'Deco granite');
  sign.mount(root,'First run posters',poster);
  p.mount(root,'Premiere entrance');
}

function cafe(root:Object3D){
  const p=new Paint();
  p.box(0,3,-3,11,6,6,0x82615d);
  for(let j=-5;j<=5;j++){
    const x=.92*j;
    p.box(x,1.48,.08,.87,2.89,.16,0x9c5132);
    p.box(x,1.7,.18,.79,1.93,.04,j%3?0xd48742:0xffb65c);
    p.box(x,1.69,.23,.049,2,.05,ink);
    p.box(x,4.45,.08,.67,1.84,.16,ink);
    p.box(x,4.45,.18,.56,1.69,.08,0x454363);
  }
  for(let i=-14;i<=14;i++){
    const x=i*.38,c=i%2?0x754755:0xe5bb91;
    p.quad([x-.19,3,.18],[x+.19,3,.18],[x+.19,2.44,2],[x-.19,2.44,2],c);
    p.box(x,2.34,2,.38,.22,.06,c);
  }
  for(let i=-2;i<=2;i++){
    const x=2.17*i,z=2.92+.38*Math.sin(i);
    p.post(x,z,.01,.8,.068,ink);p.post(x,z,.79,.86,.51,0xbf8050);
    for(const s of [-1,1]){
      const u=x+s*.73;
      p.box(u,.46,z,.43,.08,.48,bronze);
      for(const d of [-1,1])p.post(u+s*.2,z+d*.2,0,1,.026,ink);
      p.box(u+s*.2,.84,z,.07,.26,.44,bronze);
    }
  }
  p.mount(root,'Cafe on the promenade');
}

export function buildVenue(root:Object3D,_art:Artwork){
  let seed=331;
  const r=()=> (seed=seed*16807%2147483647)/2147483647;
  bay(root,false,r);plaza(root,r);
  const finish=dryConcrete(),poster=posters(),canopy=summerLeaves(r);
  for(const end of [false,true])for(const s of [-1,1]){
    const d=end?14.75:9.25;
    const g=fanBank(root,end?'x':'z',s*d);
    g.rotation.y=end?-s*Math.PI/2:s>0?Math.PI:0;
    g.position.set(end?s*d:0,0,end?0:s*d);
    const p=new Paint(),leaves=new Paint();
    const layer=(x:number,z:number)=>{
      const child=new Group();
      child.position.set(x,0,z);g.add(child);return child;
    };
    if(!end&&s<0){
      theater(layer(8.35,-5.38),poster,finish);
      cafe(layer(-13.16,-5.29));
      const car=layer(-3.03,-3.57),body=new Paint();
      car.rotation.y=.41;limousine(body);body.mount(car,'Arrival');
    }else if(end&&s>0){
      theater(layer(0,-5.17),poster,finish);
    }else{
      cafe(layer(end?1:6,-5.67));
      if(!end){
        const car=layer(-5,-3.1),body=new Paint();limousine(body);body.mount(car,'Town car');
      }
    }
    const span=end?9:14;
    for(let i=-span;i<=span;i++){
      const x=i+.17;
      if(Math.abs(i)>1&&r()<.37){
        p.post(x,-.48,-.02,-.014,.32,0x2c283f,0);
        addFan(g,i%2?'block-crowd':'park-crowd',(i+20)%10,x,-.018,-.48,r()-.5,1.66+r()*.24,.72);
      }
    }
    for(const sign of [-1,1]){
      const x=sign*(span-1.1);
      p.post(x,-1.9,0,3.55,.054,ink);p.post(x,-1.9,0,.51,.149,ink,.09);
      p.post(x,-1.9,3.47,3.98,.14,light,.24);p.post(x,-1.9,3.98,4.19,.28,ink,.025);
      if(sign===s)palm(p,x-1.1,-3.51,5.2);
      else{
        p.post(x,-3.6,0,4.2,.19,0x3f313a,.1);
        for(let j=0;j<10;j++)foliage(leaves,x+r()*2.8-1.4,4+r()*2,-4.1+r()*1.6,1.65,.36,r);
      }
    }
    p.mount(g,'Rainy promenade');
    leaves.mount(g,'Evening plane trees',canopy);
  }
}
