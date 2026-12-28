import { pedestrians } from './streetWalkers';
import { AdditiveBlending, Sprite, SpriteMaterial, Group, type CanvasTexture, type Object3D } from 'three';
import { Paint, type Point, type Rand } from './platformMesh';
import { addSilhouette, addFan, fanBank, type Artwork } from './arenaFans';
import { foliage, summerLeaves } from './summerLeaves';
import { Concrete, dryConcrete } from './coastConcrete';

import { scenicMap } from './scenicMap';

const ink=0x191c31, bronze=0xa77348, light=0xffdc94, red=0xaf1431;
function plaza(root:Object3D,r:Rand){
  const paving=scenicMap(1536,1152,c=>{
    c.fillStyle='#292c40';c.fillRect(0,0,1536,1152);
    for(let i=0;i<32;i++)for(let j=0;j<24;j++){
      c.fillStyle=['#353443','#393944','#353846','#373442'][Math.floor(4*r())];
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
    // Inlaid stone bands continue around all four edges of the event plaza.
    for(let j=0;j<5;j++){
      c.strokeStyle=j%2?'#ca9969':'#201927';c.lineWidth=j%2?2:6;
      c.strokeRect(138+j*7,129+j*7,1260-j*14,894-j*14);
    }
    for(const x of [94,1442,477,1059])for(const y of [109,1043]){
      const g=c.createRadialGradient(x,y,0,x,y,121);
      g.addColorStop(0,'#ffdd998a');g.addColorStop(1,'#ffb28200');
      c.fillStyle=g;c.fillRect(x-121,y-121,242,242);
      for(const radius of [62,70,87]){
        c.strokeStyle='#ebbd81';c.lineWidth=2;c.beginPath();c.arc(x,y,radius,0,6.29);c.stroke();
      }
    }
    for(let i=0;i<35000;i++){
      c.fillStyle=i%2?'#c6daff19':'#1c1b302a';c.fillRect(1536*r(),1152*r(),r()*12,1);
    }
  });
  const p=new Paint();
  const foundation=new Paint();
  foundation.box(0,-.64,0,136,1.22,136,0x131523);
  foundation.mount(root,'Downtown plaza curb');
  p.skin([-20,-.023,15],[20,-.023,15],[20,-.023,-15],[-20,-.023,-15],0,0,1,1);
  for(const s of [-1,1]){
    p.skin([20*s,-.024,34],[58*s,-.024,34],[58*s,-.024,-34],[20*s,-.024,-34],0,0,1,1,.31);
    p.skin([-20,-.024,15*s],[20,-.024,15*s],[20,-.024,49*s],[-20,-.024,49*s],0,0,1,1,.33);
  }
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

// The crosswise runner meets the two long carpets just outside the white lines.
const sideline=7.56, crowdOrigin=7.46, entryDepth=9.38;
const runnerLength=entryDepth+crowdOrigin-sideline;

function sidelineCarpets(root:Object3D){
  const carpet=new Paint();
  const cloth=scenicMap(2048,384,c=>{
    const wash=c.createLinearGradient(0,0,0,384);
    ['#62091e','#951128','#ad1229','#e62640','#ab0f24'].forEach((shade,i)=>wash.addColorStop(i/4,shade));
    c.fillStyle=wash;c.fillRect(0,0,2048,384);
    for(const x of [124,508,980,1370,1880]){
      const pool=c.createRadialGradient(x,292,0,x,292,225);
      pool.addColorStop(0,'#ffbf8e92');pool.addColorStop(1,'#fa544100');
      c.fillStyle=pool;c.fillRect(x-225,0,450,384);
    }
    for(let i=0;i<23000;i++){
      c.fillStyle=i%2?'#49042020':'#ffe2b617';
      c.fillRect(i*131%2048,i*173%383,3+Math.sin(i)*3,1);
    }
    c.fillStyle='#ffbe78';
    for(const y of [5,10,374,379])c.fillRect(0,y,2048,1.6);
  });
  for(const side of [-1,1]){
    const a=side*sideline,b=side*12.36;
    const x=side*12.06,u=side*16.86;
    // Mitred corners keep the gold piping continuous around both baselines.
    carpet.skin([x,.014,-sideline],[x,.014,sideline],[u,.014,12.36],[u,.014,-12.36],0,0,1,1);
    carpet.skin([-12.06,.014,a],[12.06,.014,a],[16.86,.014,b],[-16.86,.014,b],0,0,1,1);
  }
  carpet.mount(root,'Sideline premiere carpets',cloth);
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
    for(const y of [172,447,701]){
      const spill=c.createRadialGradient(110,y,0,110,y,206);
      spill.addColorStop(0,'#ffedbdad');spill.addColorStop(1,'#ff702000');
      c.fillStyle=spill;c.fillRect(0,y-210,384,420);
    }
    for(const x of [14,20,364,370]){
      c.fillStyle='#ffb663';c.fillRect(x,0,1.5,768);
    }
    for(let j=0;j<5;j++)for(const x of [8,376]){
      const y=768-(.5+j*1.74)*768/runnerLength;
      const shade=c.createRadialGradient(x,y,0,x,y,43);
      shade.addColorStop(0,'#1e081de7');shade.addColorStop(1,'#270b1c00');
      c.fillStyle=shade;c.fillRect(x-43,y-43,86,86);
    }
  });
  const runner=new Paint();
  runner.skin([-1.89,.023,runnerLength],[1.89,.023,runnerLength],[1.89,.023,0],[-1.89,.023,0],0,0,1,1);
  runner.mount(root,'Velvet arrival carpet',velvet);
  for(const x of [-1.82,1.82]){
    p.box(x,.025,runnerLength/2,.038,.004,runnerLength,0xffb355);
    for(let i=0;i<5;i++){
      const z=.5+1.74*i;
      p.post(x,z,0,.96,.04,bronze);
      p.post(x,z,0,.08,.18,ink,.09);
      p.post(x,z,.92,1.03,.077,light);
      if(i<4)for(let j=0;j<6;j++){
        const at=(a:number):Point=>[x,.93-.24*Math.sin(Math.PI*a),z+1.74*a];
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

export function buildVenue(root:Object3D,_art:Artwork){
  let seed=331;
  const r=()=> (seed=seed*16807%2147483647)/2147483647;
  plaza(root,r);
  sidelineCarpets(root);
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
      const x=s*(5.8+j*1.93), z=9.03;
      front.post(x,z,-.02,.97,.043,bronze);
      front.post(x,z,.88,1.02,.086,light,.018);
      if(j<3)for(let k=0;k<10;k++){
        const at=(t:number):Point=>[x+s*t*1.93,.9-.32*Math.sin(Math.PI*t),z];
        front.rod(at(k/10),at((k+1)/10),.048,red);
      }
    }
  }
  for(const x of [-9.3,-6.5,6.7,8.1]){
    const z=9.86,y=1.36+.11*Math.sin(x);
    for(const a of [0,2.1,4.2])front.rod([x+.47*Math.sin(a),0,z+.46*Math.cos(a)],[x,y,z],.033,ink);
    front.box(x,y,z,.34,.32,.64,0x151522);
    front.rod([x,y,z-.3],[x,y,z-.67],.128,ink,.162);
    front.box(x+.27,y+.12,z+.14,.27,.18,.12,ink);
    front.box(x+.27,y+.12,z+.21,.21,.124,.018,0x70899a);
    front.box(x,y+.205,z,.12,.08,.2,light);
  }
  const observers=new Group();
  root.add(observers);
  for(const s of [-1,1])for(let j=0;j<10;j++){
    const x=s*(2.72+.85*j);
    addSilhouette(observers,j%2?'park-crowd':'block-crowd',j,x,0,10.47+.19*Math.cos(j*5+s),
      Math.PI,1.73+.11*Math.sin(j*4+s),.42,j%2===0);
  }
  front.mount(root,'Near velvet rope and press cameras');
  const finish=dryConcrete(),poster=posters(),canopy=summerLeaves(r);
  // Glass towers surround the paved square beyond the festival perimeter.
  const windows=scenicMap(1536,1536,c=>{
    c.fillStyle='#070914';c.fillRect(0,0,1536,1536);
    for(let row=0;row<40;row++){
      const y=row*38.4,occupied=r();
      c.fillStyle='#1b2030';c.fillRect(0,y,1536,2);
      for(let j=0;j<48;j++){
        const x=32*j;
        const on=r()<occupied*.77;
        c.fillStyle=on?['#93988d','#b9baa2','#e3c594','#8898ac'][j%4]:r()<.4?'#151b26':'#0c101c';
        c.fillRect(x+2,y+4,29,25);
        if(on){
          c.fillStyle='#fffee6';c.fillRect(x+4,y+6,22,3);
          c.fillStyle='#14192abd';c.fillRect(x+2,y+12+r()*8,29,12);
          c.fillRect(x+12,y+3,2,26);
        }
      }
    }
  });
  const skyline=new Paint();
  for(let j=0;j<28;j++){
    const a=j*Math.PI/14,d=48+r()*15,w=6+r()*6,h=18+r()*54;
    const point=(offset:number,y:number,depth:number):Point=>[
      Math.sin(a)*depth+Math.cos(a)*offset,y,-Math.cos(a)*depth+Math.sin(a)*offset];
    const top=1-h/78;
    skyline.skin(point(-w,-1,d),point(w,-1,d),point(w,h,d),point(-w,h,d),0,top,w/15,1,1.12);
    for(const s of [-1,1]){
      skyline.skin(point(s*w,-1,d),point(s*w,-1,d+13),point(s*w,h,d+13),point(s*w,h,d),.55,top,.84,1,.39);
    }
  }
  skyline.mount(root,'Offices beyond the festival plaza',windows);
  const festival=scenicMap(1024,512,c=>{
    c.fillStyle='#eee6dd';c.fillRect(0,0,1024,256);
    c.fillStyle='#bf2037';c.textAlign='center';c.font='bold 97px sans-serif';
    c.fillText('WESTHAVEN',512,119);
    c.fillStyle='#2b1c30';c.font='bold 53px sans-serif';
    c.fillText('F I L M   F E S T I V A L',512,202);
    c.fillStyle='#b21830';c.fillRect(0,256,1024,256);
    c.fillStyle='#fff2dc';c.font='italic bold 108px Georgia';
    c.fillText('Premiere',512,424);
  });
  const screen=scenicMap(1280,512,c=>{
    const g=c.createLinearGradient(0,0,1160,512);
    ['#2b1232','#ac153c','#f95735','#ffd485'].forEach((color,i)=>g.addColorStop(i/3,color));
    c.fillStyle=g;c.fillRect(0,0,1280,512);
    for(let i=0;i<80;i++){
      c.strokeStyle='#ffeaa481';c.lineWidth=3;c.beginPath();
      c.moveTo(0,244+i*6);c.bezierCurveTo(720,560,740,i*7,1280,480-i*9);c.stroke();
    }
    c.fillStyle='#fff6da';c.font='bold 128px Georgia';c.fillText('WESTHAVEN',64,177);
    c.font='bold 58px sans-serif';c.fillText('INTERNATIONAL FILM FESTIVAL',72,252);
    c.font='italic 83px Georgia';c.fillText('Opening Night',74,393);
    for(let i=0;i<512;i+=4){c.fillStyle='#180e191c';c.fillRect(0,i,1280,1);}
  });
  for(const end of [false,true])for(const s of [-1,1]){
    const d=end?14.75:crowdOrigin,span=end?9:14;
    const g=fanBank(root,end?'x':'z',s*d);
    g.rotation.y=end?-s*Math.PI/2:s>0?Math.PI:0;
    g.position.set(end?s*d:0,0,end?0:s*d);
    const p=new Paint(),leaves=new Paint(),banners=new Paint();
    const premiere=!end&&s<0;
    if(end||premiere){
      const led=new Paint();
      const screenX=end?-5.8:-7.95,screenZ=end?-7.9:-4.75;
      p.box(screenX,2.31,screenZ,8.35,3.51,.42,ink);
      p.box(screenX,.29,screenZ,8.62,.56,1.02,0x252331);
      led.skin([screenX-4,.68,screenZ+.23],[screenX+4,.68,screenZ+.23],
        [screenX+4,3.91,screenZ+.23],[screenX-4,3.91,screenZ+.23],0,0,1,1,1.4);
      led.mount(g,'Opening night LED wall',screen);
    }
    if(!end&&!premiere){
      for(const side of [-1,1]){
        const u=side*3.1;
        p.box(u,.29,-3.27,4.68,.64,1.9,0x716472);
        p.box(u,.59,-3.27,4.79,.12,2.03,0xd1b49b);
        p.box(u,.46,-2.28,4.67,.053,.075,light);
        for(let k=0;k<26;k++){
          foliage(leaves,u+r()*4-2,.75+r()*.48,-3.91+r()*1.07,.67,.42,r);
        }
        p.post(u,-3.36,.62,4,.138,0x47383d);
        for(let k=0;k<15;k++)foliage(leaves,u+r()*3-1.5,3+r()*1.77,-3.9+r(),1.16,.39,r);
        for(let k=0;k<4;k++){
          const a=u+(k-1.5)*.97;
          addFan(g,k%2?'block-crowd':'park-crowd',k+(side===1?3:5),a,0,-1.09-r()*.27,0,1.64+r()*.18,.82);
        }
      }
    }
    if(!end&&!premiere){
      for(const side of [-1,1])for(let j=0;j<3;j++){
        const guest=j===1?addSilhouette:addFan;
        guest(g,j%2?'block-crowd':'park-crowd',j+side+2,side*(.42+j*.84),0,-1.14-.12*j,0,1.74,.85);
      }
    }
    if(premiere){
      const entry=new Group();
      entry.position.set(4.8,0,-entryDepth);g.add(entry);
      theater(entry,poster,finish);
      for(const x of [-7.5,-4.83,-2.16])glow(entry,x,1.64,2.22,1.67,true);
      for(let j=-5;j<=5;j++)glow(entry,j,2.73,3.12,1.26);
      for(const side of [-1,1]){
        // The lit front row hugs the carpet. Stagger the darker tiers so
        // heads remain visible from the low baseline and the high sideline.
        for(let row=0;row<5;row++){
          const x=4.8+side*(2.41+row*.79),y=Math.max(0,row-1)*.27;
          if(y)p.box(x,y*.5,-4.02,.81,y,5.62,0x241e2c);
          for(let j=0;j<8;j++){
            const z=-6.57+j*.724+(row%2)*.28+r()*.13;
            if((row>2&&side>0&&z>-2.16)||z>-1.57)continue;
            const near=row===0||((row===1||row===2)&&j%3===1);
            const fan=near?addFan:addSilhouette;
            fan(g,(j+row)%2?'park-crowd':'block-crowd',(j*3+row*7+side+2)%10,
              x+(r()-.5)*.16,y,z,-side*1.21,1.62+r()*.29,
              near?.99:.75-row*.095,r()<.5,near?0xffefdc:0xbebbd3);
          }
        }
      }
      // Keep the front of the risers behind the press rail.
      for(const side of [-1,1]){
        const u=4.8+side*3.82;
        p.box(u,.45,-.78,3.48,.87,.088,0xb11f38);
        for(let k=-2;k<=2;k++){
          const x=u+k*.67;
          addFan(g,k%2?'block-crowd':'park-crowd',k+3+side,x,0,-1.05,0,1.68+.13*r(),.87,k>0);
          p.post(x,-.77,.02,.94,.018,light);
        }
        p.box(u,.91,-.78,3.54,.037,.1,light);
      }
      // Fill the far corner between the press line and the baseline stand.
      for(let row=0;row<4;row++){
        const z=-1.64-.81*row,y=row*.27;
        if(row)p.box(11.94,y*.5,z,3.93,y,.82,ink);
        for(let k=0;k<5;k++){
          const x=10.31+.8*k+.16*(row%2);
          if(row>=2&&Math.abs(x-12.2)<.48)continue;
          const guest=row===0||(row===1&&k%2)?addFan:addSilhouette;
          guest(g,(k+row)%2?'park-crowd':'block-crowd',(2*k+row)%10,
            x,y,z,-.77,1.65+.16*Math.sin(x+row),.94-row*.16,k%2===1);
        }
      }
      // Wrap the crowd around the corner beyond the last festival banner.
      for(let row=0;row<4;row++){
        for(let k=0;k<4;k++){
          const x=14.13+.76*k+.18*(row%2);
          const z=-1.24-row*.82+.16*k;
          const fan=row===0||(row===1&&k%2)?addFan:addSilhouette;
          fan(g,k%2?'park-crowd':'block-crowd',(k+row*3+5)%10,x,0,z,
            -.82,1.63+.08*row+.08*Math.cos(x),.89-row*.14,k%2===1);
        }
      }
      // Connect the press pen to the spectators below the festival screen.
      for(let row=0;row<4;row++){
        const y=.29*row,z=-1.19-.83*row;
        if(row)p.box(-3.79,y*.5,z,4.31,y,.84,0x231d2c);
        for(let j=0;j<6;j++){
          const fan=row===0||(row===1&&j%2)?addFan:addSilhouette;
          fan(g,j%2?'block-crowd':'park-crowd',(j+3*row)%10,-5.56+j*.72+row%2*.22,
            y,z-r()*.11,.36,1.64+r()*.23,.88-row*.155,j%2===0);
        }
      }
    }
    // Light towers, perimeter rail and press pen leave the central promenade open.
    for(const side of [-1,1]){
      const x=side*(span-1.8),z=-3.7;
      for(const offset of [-.21,.21])p.post(x+offset,z,0,4.14,.042,0xb6b1b1);
      for(let j=0;j<9;j++){
        const u=j%2?.21:-.21;
        p.rod([x+u,.45*j,z],[x-u,.45*(j+1),z],.027,0x847e86);
      }
      p.box(x,.22,z,.88,.44,.83,ink);
      p.box(x,4.13,z,3.4,.13,.16,ink);
      for(let j=-3;j<=3;j++){
        const u=x+j*.46;
        p.box(u,3.89,z,.39,.39,.44,ink);
        p.box(u,3.89,z+.24,.32,.31,.025,0xfff9da);
        glow(g,u,3.87,z+.31,1.45,j%2===0);
      }
      for(let j=0;j<3;j++){
        const u=side*(span-1.8-j*2.48);
        if(premiere&&side>0&&u<11)continue;
        p.box(u,.51,-.89,2.46,.94,.083,0xc7bcb9);
        banners.skin([u-1.17,.14,-.834],[u+1.17,.14,-.834],[u+1.17,.91,-.834],[u-1.17,.91,-.834],0,j%2*.5,1,j%2*.5+.5);
        for(let k=0;k<3;k++){
          if(premiere&&side>0)break;
          const person=k===1?addSilhouette:addFan;
          person(g,k===2?'block-crowd':'park-crowd',(j*3+k+side+1)%10,u+(k-1)*.78,0,-1.55-r()*.33,
            -.53*side,1.65+r()*.24,.76,k===1);
        }
      }
      if(!premiere||side<0){
        const cx=side*(end?4.91:9.67);
        for(let row=0;row<(end?4:2);row++){
          const y=.37+row*.42;
          p.box(cx,y*.5,-2.49-row*.89,5.69,y,.92,0x2f2935);
          p.box(cx,y,-2.04-row*.89,5.7,.061,.04,0xffce82);
          for(let seat=0;seat<7;seat++){
            if(r()<.13)continue;
            const audience=row>=2||(seat+row)%2?addSilhouette:addFan;
            audience(g,row?'park-crowd':'block-crowd',(seat+row*5+2+side)%10,
              cx+(seat-3)*.74,y,-2.54-row*.89,-side*.36,1.62+.24*r(),.76-row*.14,seat%2===0);
          }
        }
        if(side>0){
          for(const bay of [0,1]){
            const u=2.92+bay*5.36,z=end?-7.35:-6.3;
            p.box(u,1.28,z-1.94,5.26,2.56,.08,0xffeace);
            p.box(u,.53,z+.75,4.36,1.06,1,0xc6ad8f);
            p.box(u,1.09,z+.75,4.52,.1,1.15,light);
            for(const t of [-1,1]){
              p.post(u+2.63*t,z+1.86,0,2.76,.05,0xf7e2cb);
              p.quad([u-2.68,2.73,z+t*2],[u+2.68,2.73,z+t*2],[u,4.27,z],[u,4.27,z],t>0?0xfff3da:0xbcb2ae);
              p.quad([u+t*2.68,2.73,z-2],[u+t*2.68,2.73,z+2],[u,4.27,z],[u,4.27,z],0xcab8ba);
            }
            p.box(u,2.58,z+2,5.37,.31,.12,0xffefdc);
            for(let k=-3;k<=3;k++){
              p.post(u+k*.66,z+1.89,2.3,2.45,.092,0xfff5be);
              glow(g,u+k*.66,2.36,z+2.06,.93);
              if(k%2)addFan(g,'park-crowd',k+4+bay, u+k*.58,0,z-.26,0,1.73,.77);
            }
          }
        }
        for(const t of [-1,1]){
          const u=side*(end?10.52:14.48)+t*1.31,v=-5.39;
          for(let j=0;j<3;j++)p.box(u,.15+j*.27,v,2.62,.29,3.6-j*.55,0x72636a);
          p.box(u,.8,v+1.24,2.59,.046,.075,light);
          for(let j=0;j<12;j++)foliage(leaves,u+r()*2-1,.94+r()*.42,v+r()-.5,.81,.42,r);
          p.post(u,v,0,4.1,.15,0x392c31);
          for(let j=0;j<16;j++)foliage(leaves,u+r()*3-1.5,3.3+1.72*r(),v+r()*2-1,1.38,.27,r);
        }
        const mast=side*(end?8.63:13.5);
        for(let k=0;k<12;k++)p.box(mast,k*.41+.2,-2.1,.41,.411,.44,
          [0xf8e6d7,0x95253b,0xf9ead2,0xdb8a23,0x234643,0xede7d1][k%6]);
        pedestrians(p,side*1.17,-.02,-11.4,3,side,4+side);
        pedestrians(p,side*8.27,-.02,-13.4,2,-side,7+side);
        for(let j=0;j<5;j++){
          const u=side*(j*4.1+2),v=-17-r()*6;
          p.post(u,v,0,4,.16,0x151323);
          for(let k=0;k<12;k++)foliage(leaves,u+r()*3.6-1.8,3.9+r()*2.1,v+r()*2,1.7,.14,r);
        }
        for(let j=0;j<4;j++){
          const u=side*(2+j*4.6);
          p.post(u,-14.5,0,2.78,.042,ink);
          p.post(u,-14.5,2.69,3.01,.17,0xfffadb,.14);
          glow(g,u,2.86,-14.24,1.99,true);
        }
      }
    }
    p.mount(g,'Festival perimeter and floodlight rigs');
    banners.mount(g,'Film festival press rails',festival);
    leaves.mount(g,'Plane trees along the far promenade',canopy);
  }
}
