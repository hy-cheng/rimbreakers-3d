import { RepeatWrapping, type Texture } from 'three';
import { scenicMap } from './scenicMap';
import type { Paper, Rand } from './platformMesh';

const tau = Math.PI*2;

function repeat(map:Texture) {
  map.wrapS=map.wrapT=RepeatWrapping;
  return map;
}

function oval(c:Paper,x:number,y:number,w:number,h:number,angle:number,fill:string){
  c.fillStyle=fill;
  c.beginPath(); c.ellipse(x,y,w,h,angle,0,tau); c.fill();
}

// The brightest leaves catch moonlight on the top and outside of each spray.
// The ragged perimeter is important when several crowns overlap in silhouette.
function canopy(c:Paper,rand:Rand) {
  const dark=['#091327','#0b172a','#0e1c35','#10253a'];
  const light=['#183449','#1a4050','#245064','#396979','#56868c'];
  const clusters=[];
  for(let i=0;i<105;i++){
    const a=rand()*tau, r=Math.sqrt(rand());
    const x=256+Math.cos(a)*181*r,y=256+Math.sin(a)*174*r,size=30+rand()*34;
    clusters.push({x,y,size});
    oval(c,x,y,size*.86,size*.73,a,dark[i%4]);
  }
  for(const {x,y,size} of clusters.sort((a,b)=>b.y-a.y)){
    const lit=rand();
    for(let i=0;i<88;i++){
      const a=rand()*tau, r=size*Math.sqrt(rand());
      const u=Math.cos(a)*r,v=Math.sin(a)*r;
      const exposure=-v/size*.52+(236-y)*.0016+lit*.37+rand()*.4;
      const color=exposure<.28?dark[i%4]:light[Math.min(4,Math.floor((exposure-.28)*4))];
      oval(c,x+u,y+v,3+rand()*3,5+rand()*7,(a+rand())*.86,color);
    }
  }
}

// Four plantings, each with its own leaf fans and groups of florets. Keep all
// stems inside the image so side-on petals never reveal a rectangular edge.
function hydrangeas(c:Paper,rand:Rand) {
  const colors=[['#34265c','#6542a5','#a177e7','#d4afff'],['#2f3268','#494aa6','#858af0','#bebfff'],
    ['#392963','#7646ae','#aa73e6','#e0c6ff'],['#232451','#584085','#7f67c5','#ba9ad9']];
  for(let tile=0;tile<4;tile++){
    c.save();
    c.translate(256*(tile%2),256*Math.floor(tile/2));
    for(let i=0;i<190;i++){
      const a=rand()*tau, r=Math.sqrt(rand());
      const x=128+91*r*Math.cos(a),y=153+59*r*Math.sin(a);
      const angle=(rand()-.5)*2.9,w=6+rand()*9,h=w*1.91;
      const tint=y>171?['#11223b','#0f283b','#192e41']:['#26565b','#38727a','#2f4d5d'];
      oval(c,x,y,w,h,angle,tint[i%3]);
      oval(c,x+1,y,.81,h*.89,angle,'#85bdb567');
    }
    for(let j=0;j<3+tile%2;j++){
      const x=[125,65,185,131][j]+rand()*12-6,y=[66,112,121,140][j]+rand()*27-14;
      const radius=30+rand()*18,tones=colors[(tile+(j===2?1:0))%4];
      oval(c,x,y,radius*.89,radius*.84,0,tones[0]);
      for(let k=0;k<75;k++){
        const a=rand()*tau,r=Math.sqrt(rand())*radius;
        const u=x+Math.cos(a)*r,v=y+Math.sin(a)*r*.86;
        const shade=v>y+radius*.23?0:v>y-radius*.34?1:2;
        const petal=2.5+rand()*3.2;
        for(let i=0;i<4;i++){
          const b=i*1.57+a;
          oval(c,u+Math.cos(b)*petal,v+Math.sin(b)*petal,petal*1.3,petal*.84,b,
            tones[shade+(Math.sin(b)<-.25?1:0)]);
        }
        oval(c,u,v,1.5,1.5,0,tones[3]);
      }
    }
    c.restore();
  }
}

function bark(c:Paper,rand:Rand) {
  c.fillStyle='#211e34'; c.fillRect(0,0,256,512);
  for(let i=0;i<215;i++){
    const x=rand()*256,y=rand()*720-240;
    c.beginPath(); c.moveTo(x,y);
    for(let j=1;j<=10;j++){
      const t=y+j*28;
      c.lineTo(x+8*Math.sin(t*.029)+3*Math.sin(t*.047+x*.05)+rand()*2,t);
    }
    c.strokeStyle=['#100f21','#2e2c43','#18172b','#43405a','#574760'][i%5];
    c.lineWidth=1+rand()*6; c.stroke();
  }
  for(let i=0;i<2100;i++){
    oval(c,rand()*256,rand()*512,rand()*2,2+rand()*5,.25,i%5?'#12172a5a':'#5781846b');
  }
}

function flags(c:Paper,rand:Rand) {
  c.fillStyle='#181b30';c.fillRect(0,0,512,512);
  for(let row=0;row<12;row++){
    const y=row*512/12,h=512/12-2;
    for(let col=-1;col<6;col++){
      const x=(col+(row%2)*.5)*512/6,w=512/6-2;
      const shade=['#403d58','#494762','#383851','#464663','#56546a'][Math.floor(rand()*5)];
      const k=1+rand()*3;
      c.beginPath(); c.moveTo(x+k,y);c.lineTo(x+w-k,y);c.lineTo(x+w,y+k);
      c.lineTo(x+w,y+h-k);c.lineTo(x+w-k,y+h);c.lineTo(x+2,y+h);
      c.lineTo(x,y+h-3);c.lineTo(x,y+2);c.closePath();
      c.fillStyle=shade;c.fill();
      c.fillStyle='#aca7c96b';c.fillRect(x+k,y,w-2*k,1.4);
      c.fillStyle='#221d357d';c.fillRect(x+1,y+h-3,w-2,3);
    }
  }
  for(let i=0;i<18500;i++){
    c.fillStyle=i%3?'#17143019':'#efe5ff25';
    c.fillRect(rand()*512,rand()*512,rand()*7,rand()*2);
  }
}

function moss(c:Paper,rand:Rand) {
  c.fillStyle='#151b30';c.fillRect(0,0,512,512);
  for(let i=0;i<5800;i++) {
    const x=rand()*512,y=rand()*512,r=rand()**3;
    oval(c,x,y,1+13*r,1+22*r,rand()*tau,['#1b344266','#35575c55','#0914276b','#14192e8f'][i%4]);
  }
  for(let i=0;i<2300;i++){
    oval(c,rand()*512,rand()*512,1+rand()*2,2+rand()*4,rand()*tau,i%7?'#38506370':'#89716574');
  }
}

export function manorMaterials(rand:Rand) {
  return {
    leaves:scenicMap(512,512,c=>canopy(c,rand)),
    flowers:scenicMap(512,512,c=>hydrangeas(c,rand)),
    bark:repeat(scenicMap(256,512,c=>bark(c,rand))),
    paving:repeat(scenicMap(512,512,c=>flags(c,rand))),
    moss:repeat(scenicMap(512,512,c=>moss(c,rand))),
    glow:scenicMap(128,128,c=>{
      const g=c.createRadialGradient(64,64,0,64,64,64);
      g.addColorStop(0,'#fff8ad');g.addColorStop(.11,'#ffcb77b0');g.addColorStop(.36,'#ff943f42');
      g.addColorStop(.65,'#ff802712');g.addColorStop(1,'#ff801900');
      c.fillStyle=g;c.fillRect(0,0,128,128);
    }),
    shadow:scenicMap(64,64,c=>{
      const g=c.createRadialGradient(32,32,0,32,32,32);
      g.addColorStop(0,'#040519e6');g.addColorStop(.52,'#04051991');g.addColorStop(1,'#04051900');
      c.fillStyle=g;c.fillRect(0,0,64,64);
    }),
  };
}

export type ManorMaterials = ReturnType<typeof manorMaterials>;
