import { AdditiveBlending, Sprite, SpriteMaterial, Group, type CanvasTexture, type Object3D } from 'three';
import { Paint, type Point, type Rand } from './platformMesh';
import { addFan, fanBank, type Artwork } from './arenaFans';
import { foliage, summerLeaves } from './summerLeaves';
import { Concrete, dryConcrete } from './coastConcrete';

import { scenicMap } from './scenicMap';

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
  foundation.mount(root,'Downtown plaza curb');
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

function limousine(p:Paint){
  const body=0x272d42;
  p.box(0,-.009,0,4.97,.016,2.03,0x1e2034);
  p.box(0,.16,0,3.84,.22,1.6,ink);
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
  const fascia=scenicMap(1536,144,c=>{
    c.fillStyle='#32172b';c.fillRect(0,0,1536,144);
    c.fillStyle='#ffeabb';c.font='bold 96px Georgia';c.textAlign='center';
    c.fillText('\u2726   C I N E M A    S Q U A R E   \u2726',768,105,1420);
    for(let j=0;j<71;j++)for(const y of [9,135])c.fillRect(8+j*21.5,y-3,7,7);
  });
  const board=new Paint();
  board.skin([-5.4,2.61,3.15],[5.4,2.61,3.15],[5.4,3.51,3.15],[-5.4,3.51,3.15],0,0,1,1);
  board.mount(root,'Cinema Square marquee',fascia);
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
  // From the doors to the painted sideline, clear of the playing surface.
  const velvet=scenicMap(384,768,c=>{
    const g=c.createLinearGradient(0,0,384,0);
    ['#620b21','#bc1534','#e52744','#ad152a','#640e26'].forEach((a,i)=>g.addColorStop(i/4,a));
    c.fillStyle=g;c.fillRect(0,0,384,768);
    for(let j=0;j<7000;j++){
      c.fillStyle=j%2?'#ffdac917':'#3811281e';
      c.fillRect(j*173%384,(j*139)%769,3+6*Math.sin(j),1);
    }
    for(const x of [14,20,364,370]){
      c.fillStyle='#ffb663';c.fillRect(x,0,1.5,768);
    }
    for(let j=0;j<5;j++)for(const x of [8,376]){
      const y=768-(.5+j*1.18)*110;
      const shade=c.createRadialGradient(x,y,0,x,y,43);
      shade.addColorStop(0,'#1e081de7');shade.addColorStop(1,'#270b1c00');
      c.fillStyle=shade;c.fillRect(x-43,y-43,86,86);
    }
  });
  const runner=new Paint();
  runner.skin([-1.89,.023,6.98],[1.89,.023,6.98],[1.89,.023,0],[-1.89,.023,0],0,0,1,1);
  runner.mount(root,'Velvet arrival carpet',velvet);
  for(const x of [-1.82,1.82]){
    p.box(x,.025,3.49,.038,.004,6.98,0xffb355);
    for(let i=0;i<5;i++){
      const z=.5+1.18*i;
      p.post(x,z,0,.96,.04,bronze);
      p.post(x,z,0,.08,.18,ink,.09);
      p.post(x,z,.92,1.03,.077,light);
      if(i<4)for(let j=0;j<6;j++){
        const at=(a:number):Point=>[x,.93-.24*Math.sin(Math.PI*a),z+1.18*a];
        p.rod(at(j/6),at((j+1)/6),.034,red);
      }
    }
  }
  for(let i=0;i<7;i++){
    const x=-7.5+i*.89;
    addFan(root,'block-crowd',i,x,0,1.62,.1,1.8,.54,false,0xafb7cf);
    const y=1.39+.12*(i%2);
    p.box(x,y,1.86,.27,.19,.17,ink);
    p.box(x,y+.16,1.88,.13,.11,.09,0xc5c2bb);
    p.rod([x,y,1.91],[x,y,2.16],.083,ink,.11);
    p.rod([x,y,2.16],[x,y,2.17],.086,0x59718b,0);
    if(i%2)for(const u of [-.24,.24])p.rod([x,y-.06,1.88],[x+u,0,1.91],.016,ink);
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
  p.mount(root,'Cafe on the square');
}

export function buildVenue(root:Object3D,_art:Artwork){
  let seed=331;
  const r=()=> (seed=seed*16807%2147483647)/2147483647;
  plaza(root,r);
  const haze=new SpriteMaterial({map:scenicMap(128,128,c=>{
    const gradient=c.createRadialGradient(64,64,0,64,64,64);
    for(const [t,a] of [[0,1],[.08,.9],[.21,.37],[.48,.1],[1,0]])
      gradient.addColorStop(t,'rgba(255,255,255,'+a+')');
    c.fillStyle=gradient;c.fillRect(0,0,128,128);
  }),blending:AdditiveBlending,depthWrite:false,color:0xffb44c});
  const flash=haze.clone();flash.color.setHex(0xb1dcff);
  const glow=(parent:Object3D,x:number,y:number,z:number,w:number,cool=false)=>{
    const spark=new Sprite(cool?flash:haze);
    spark.scale.setScalar(w);spark.position.set(x,y,z);parent.add(spark);
  };
  const front=new Paint();
  // Near-side press barrier stays below the line of sight to the playing surface.
  for(const s of [-1,1]){
    for(let j=0;j<4;j++){
      const x=s*(5.8+j*1.93), z=10.14;
      front.post(x,z,-.02,.97,.043,bronze);
      front.post(x,z,.88,1.02,.086,light,.018);
      if(j<3)for(let k=0;k<10;k++){
        const at=(t:number):Point=>[x+s*t*1.93,.9-.32*Math.sin(Math.PI*t),z];
        front.rod(at(k/10),at((k+1)/10),.048,red);
      }
    }
  }
  front.mount(root,'Near velvet rope');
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
    downtown(g,end?9:14,r,s);
    if(!end&&s<0){
      const entry=layer(6.35,-5.38);
      theater(entry,poster,finish);
      for(const x of [-7.5,-4.83,-2.16])glow(entry,x,1.64,2.22,1.67,true);
      for(let j=-5;j<=5;j++)glow(entry,j,2.73,3.12,1.26);
      for(const x of [-1.82,1.82])glow(entry,x,1.03,5.22,.62);
      cafe(layer(-13.16,-5.29));
      const car=layer(-3.03,-3.57),body=new Paint();
      car.rotation.y=.41;limousine(body);body.mount(car,'Arrival');
    }else if(end&&s>0){
      // Freestanding poster cases frame the street at the end line.
      const cases=new Paint();
      for(const x of [-5.8,5.8]){
        const stall=layer(x,-3.6);
        stall.rotation.y=x<0?.32:-.32;
        kiosk(stall,poster);
        glow(stall,0,2.07,.94,1.83);
      }
      for(let j=0;j<3;j++){
        if(j===1)continue;
        const x=(j-1)*2.92;
        glow(g,x,2.78,-3,1.21);
        p.box(x,.13,-3.3,1.8,.26,.78,ink);
        p.box(x,1.54,-3.3,1.68,2.72,.32,bronze);
        p.box(x,1.54,-3.12,1.61,2.61,.05,ink);
        p.box(x,2.82,-3.04,1.52,.05,.14,light);
        cases.skin([x-.75,.44,-3.08],[x+.75,.44,-3.08],[x+.75,2.7,-3.08],[x-.75,2.7,-3.08],
          (j+.004)/3,0,(j+.996)/3,1);
      }
      cases.mount(g,'Sidewalk movie posters',poster);
    }else{
      cafe(layer(end?1:6,-5.67));
      if(!end){
        const car=layer(-5,-3.1),body=new Paint();limousine(body);body.mount(car,'Town car');
      }
    }
    const span=end?9:14;
    for(let i=-span;i<=span;i++){
      const x=i+.17;
      if(!(!end&&s<0&&Math.abs(x-6.35)<2.35)&&Math.abs(i)>1&&r()<.37){
        p.post(x,-.48,-.02,-.014,.32,0x2c283f,0);
        addFan(g,i%2?'block-crowd':'park-crowd',(i+20)%10,x,-.018,-.48,r()-.5,1.66+r()*.24,.72);
      }
    }
    for(const sign of [-1,1]){
      const x=sign*(span-1.1);
      glow(g,x,3.67,-1.63,3.7);
      for(const u of [-1,1]){
        const a=x+u*.62;
        p.box(a,.28,-1.91,1.12,.61,1.13,0x373044);
        p.box(a,.58,-1.91,1.17,.072,1.17,bronze);
        for(let n=0;n<12;n++)foliage(leaves,a+(r()-.5)*.94,.75+r()*.25,-2+r()*.72,.44,.43,r);
      }
      p.post(x,-1.9,0,3.55,.054,ink);p.post(x,-1.9,0,.51,.149,ink,.09);
      p.post(x,-1.9,3.47,3.98,.14,light,.24);p.post(x,-1.9,3.98,4.19,.28,ink,.025);
      {
        p.post(x,-3.6,0,4.2,.19,0x3f313a,.1);
        for(let j=0;j<10;j++)foliage(leaves,x+r()*2.8-1.4,4+r()*2,-4.1+r()*1.6,1.65,.36,r);
      }
    }
    p.mount(g,'Rainy square');
    leaves.mount(g,'Evening plane trees',canopy);
  }
}

// Each perimeter bank cuts away with its own sidewalk and the block behind it.
function downtown(g:Object3D,span:number,r:Rand,side:number){
  const p=new Paint(),signs=new Paint();
  const signsMap=scenicMap(1024,512,c=>{
    c.textAlign='center';
    c.font='bold 66px sans-serif';
    ['GRAND HOTEL','BRASSERIE','RECORDS','LATE SHOW'].forEach((name,j)=>{
      c.fillStyle=['#7d213a','#235055','#273454','#8b3429'][j];
      c.fillRect(0,j*128,1024,128);
      c.fillStyle='#ffebb1';
      c.fillRect(3,j*128+7,1018,3);
      c.fillRect(3,j*128+118,1018,3);
      c.fillText(name.split('').join(' '),512,j*128+88);
    });
  });
  p.box(0,-.26,-9.2,span*2+12,.19,8,0x292a40);
  p.box(0,-.14,-14,span*2+14,.24,3.1,0x626072);
  for(let j=-span-5;j<span+5;j+=2.9)p.box(j,-.154,-9.05,1.36,.01,.074,0xd6ad6e);
  for(const s of [-1,1]){
    for(let j=0;j<10;j++)p.box(s*(span+2),-.153,-5.99-j*.67,2.48,.01,.36,0xbab1ab);
    for(let j=0;j<8;j++){
      const x=s*(span+.7+j*.59);
      p.post(x,-5.31,-.13,.65,.065,ink);
      p.post(x,-5.31,.54,.59,.066,light);
    }
  }
  if(span===9&&side>0){
    for(const s of [-1,1]){
      const car=new Group(),coach=new Paint();
      car.position.set(s*6.65,-.18,s>0?-7.3:-10.7);
      car.rotation.y=s>0?0:Math.PI;
      g.add(car);
      limousine(coach);
      coach.mount(car,'Evening traffic');
    }
    for(const x of [-7.45,7.45]){
      p.post(x,-5.34,-.07,3.44,.07,ink);
      p.box(x,2.66,-5.28,.47,1.2,.33,ink);
      for(let j=0;j<3;j++){
        const y=3.04-j*.38;
        p.rod([x,y,-5.12],[x,y,-5.09],.139,j===0?0xff3e32:0x343445,0,14);
      }
    }
  }
  for(let j=-3;j<=3;j++){
    const x=j*8.4, z=-14.8-r()*1.4, floors=5+Math.floor(r()*8);
    const color=[0x624752,0x48475d,0x514d67,0x795957][(j+3)%4];
    p.box(x,floors*1.53,z-4.5,8.42,floors*3.1,9,color);
    for(let k=1;k<floors;k++){
      const y=3.1*k;
      p.box(x,y+.14,z+.09,8.4,.18,.38,0x35334c);
      for(let h=-2;h<=2;h++){
        const u=x+h*1.51;
        p.box(u,y+1.53,z+.05,1.17,2,.15,ink);
        p.box(u,y+1.55,z+.14,1.016,1.76,.067,r()<.37?0xf5b173:0x394462);
        p.box(u,y+1.96,z+.19,1.1,.072,.04,ink);
        p.box(u,y+1.56,z+.19,.048,1.82,.05,ink);
        p.box(u,y+.56,z+.18,1.29,.112,.32,0x8c7380);
      }
    }
    const shop=(j+5+side+(span===9?1:0))%4;
    for(let h=-3;h<=3;h++){
      const u=x+h*1.08;
      p.box(u,1.28,z+.07,1.06,2.56,.22,ink);
      p.box(u,1.34,z+.21,.96,2.17,.1,shop%2?0xc58554:0x596489);
      for(let k=0;k<4;k++){
        p.box(u,1.82-k*.36,z+.28,.96,.045,.06,bronze);
        for(let b=-1;b<=1;b++)p.box(u+b*.24,.84+k*.35,z+.3,.17,.08+r()*.26,.06,
          [0x71444b,0x423e4d,0xdeaa86,0x415160][Math.floor(r()*4)]);
      }
    }
    const front=z+.6;
    p.box(x,2.95,z+.31,8.1,.94,.56,ink);
    signs.skin([x-3.94,2.53,front],[x+3.94,2.53,front],[x+3.94,3.37,front],[x-3.94,3.37,front],0,shop*.25,1,(shop+1)*.25);
    for(const u of [x-3.96,x+3.96])p.box(u,1.32,z+.24,.2,2.68,.43,0xaca09b);
  }
  p.mount(g,'Theater district and evening traffic');
  signs.mount(g,'Illuminated shop fronts',signsMap);
}

// Brass ticket booths with backlit listings, counter grilles and scalloped crowns.
function kiosk(root:Object3D,poster:CanvasTexture){
  const p=new Paint(),art=new Paint();
  const wine=0x682133;
  p.box(0,.13,0,2.68,.27,1.56,ink);
  p.box(0,.65,0,2.5,.98,1.37,wine);
  p.box(0,1.49,-.45,2.48,1.54,.51,0xc57635);
  for(let j=-7;j<=7;j++)p.box(j*.16,.63,.7,.018,.8,.038,bronze);
  for(const x of [-1.2,-.67,.67,1.2]){
    p.post(x,.68,.24,2.32,.064,bronze);
    for(const y of [.32,1.13,1.98,2.18])p.post(x,.68,y,y+.073,.094,light);
  }
  for(const s of [-1,1]){
    const x=s*.93;
    art.skin([x-.21,1.22,.68],[x+.21,1.22,.68],[x+.21,1.99,.68],[x-.21,1.99,.68],
      s<0?0:.667,0,s<0?.333:1,1);
  }
  for(let i=-7;i<=7;i++)p.post(i*.08,.61,1.13,2.13,.011,bronze);
  for(const y of [1.12,2.15])p.box(0,y,0,2.76,.095,1.79,bronze);
  p.box(0,2.36,0,2.9,.39,1.86,wine);
  for(const y of [2.22,2.51])for(let i=-11;i<=11;i++)p.box(i*.12,y,.95,.066,.068,.068,light);
  const name=scenicMap(512,80,c=>{
    c.fillStyle='#681c30';c.fillRect(0,0,512,80);
    c.font='bold 64px Georgia';c.textAlign='center';c.fillStyle='#ffecb3';
    c.fillText('B O X   O F F I C E',256,62,490);
  });
  const sign=new Paint();
  sign.skin([-1.14,2.25,.96],[1.14,2.25,.96],[1.14,2.48,.96],[-1.14,2.48,.96],0,0,1,1);
  sign.mount(root,'Box office lettering',name);
  art.mount(root,'Ticket booth programs',poster);
  p.mount(root,'Brass ticket window');
}
