import { onlookers } from './coastFans';
import { Concrete } from './coastConcrete';
import { fadedCloth as cloth, spall, washing } from './streetWear';
import { CanvasTexture, SRGBColorSpace, type Object3D } from 'three';
import { Paint, type Rand } from './platformMesh';
import { addFan, fanBank, type Artwork } from './arenaFans';

const iron=0x293137, stone=0xf2ce9e;
const stucco=[0xe6ac70,0xe69a78,0xf1c499,0xc78056];

// Four whole facades on one sheet with the hand-painted shop fascias.
function plaster(r:Rand,art:Artwork) {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=2048;
  const c=canvas.getContext('2d')!;
  for(let i=0;i<4;i++){
    c.save();
    c.translate((i%2)*1024,(i>>1)*896);
    c.beginPath(); c.rect(0,0,1024,896); c.clip();
    c.fillStyle='#'+stucco[i].toString(16); c.fillRect(0,0,1024,896);
    for(let j=0;j<740;j++){
      const x=r()*1024,y=r()*896;
      c.fillStyle=j%3?'#813b2011':'#fff7ce24';
      for(let n=0;n<8;n++)c.fillRect(x+r()*36,y+r()*31,2+r()*23,2+r()*13);
      if(j%4===0)c.fillRect(x,y,r()*6,r()*154);
    }
    for(let j=0;j<18000;j++){
      c.fillStyle=j%2?'#66432c55':'#ffffda44';
      c.fillRect(r()*1024,r()*896,r()*4,r()*4);
    }
    for(let j=0;j<75;j++){
      let x=r()*1024,y=r()*896;
      c.beginPath(); c.moveTo(x,y);
      for(let k=0;k<9;k++)c.lineTo(x+=r()*10-5,y+=r()*12);
      c.strokeStyle='#65332455'; c.stroke();
    }
    spall(c,1024,896,197+i*3561);
    const wall=art.get('coast-walls')!.image as HTMLImageElement;
    c.globalAlpha=.91;
    c.drawImage(wall,wall.width*(i%2?.48:.005),wall.height*.012,wall.width*.51,wall.height*.228,0,695,1024,201);
    c.globalAlpha=1;
    const grad=c.createLinearGradient(0,742,0,896);
    grad.addColorStop(0,'#43232700'); grad.addColorStop(1,'#4323278a');
    c.fillStyle=grad; c.fillRect(0,742,1024,154);
    c.font='italic bold 41px cursive'; c.strokeStyle='#43314692'; c.lineWidth=3;
    for(let x=0;x<1024;x+=151)c.strokeText(['13','SUD','★','MER'][Math.floor(r()*4)],x,819+r()*38);
    c.restore();
  }
  c.textAlign='center'; c.textBaseline='middle'; c.font='bold 54px Georgia';
  ['★  KEBAB DU PORT  ★','CAFÉ  DES  AMIS','TABAC   •   PRESSE','LA   MARÉE'].forEach((s,i)=>{
    const y=1792+i*64;
    c.fillStyle=['#ffe9ab','#a5332a','#264f4b','#23456c'][i]; c.fillRect(0,y,2048,64);
    c.fillStyle=i?'#fff1d2':'#b53925'; c.fillText(s,512,y+33);
  });
  // The right half of the sign strip is a separate shopfront on each end street.
  c.font='bold 50px Georgia';
  ['FOUR À BOIS','LES HALLES','CYCLES DU SUD','FLEURISTE'].forEach((name,i)=>{
    const y=1792+i*64;
    c.fillStyle=['#662e2a','#e2aa41','#224372','#733357'][i];
    c.fillRect(1024,y,1024,64);
    c.fillStyle=i===1?'#36291e':'#fff5da';
    c.fillText(name,1536,y+34);
    for(const x of [1136,1936]){
      c.fillRect(x-56,y+27,112,3);
      c.fillRect(x-38,y+35,76,2);
    }
  });
  const map=new CanvasTexture(canvas);
  map.colorSpace=SRGBColorSpace; map.anisotropy=4;
  return map;
}

function flowers(p:Paint,x:number,y:number,z:number,r:Rand){
  p.box(x,y+.11,z,.75,.22,.26,0xac4c2d);
  p.box(x,y+.2,z,.81,.06,.29,0xdb764f);
  for(let j=0;j<12;j++){
    const u=x+r()*.76-.38,h=y+.21+r()*.24;
    p.box(u,h,z+r()*.15,.18,.17,.19,j%2?0x52652f:0x7c8236);
    if(j%2)p.box(u,h+.1,z+.16,.12,.09,.13,j%3?0xd62753:0xff84aa);
  }
}

function vine(p:Paint,x:number,r:Rand){
  p.post(x,.63,0,.62,.32,0xb16541,.43);
  p.post(x,.63,.55,.69,.46,0xdc8354);
  for(const s of [-1,1]){
    let u=x;
    for(let k=0;k<10;k++){
      const y=.64+k*.44,v=u+s*r()*.34;
      p.rod([u,y,.63],[v,y+.45,.63],.046,0x684834);
      for(let j=0;j<10;j++){
        const a=v+r()*.78-.39,b=y+r()*.58,z=.55+r()*.39;
        const color=j%2?0x40582b:0x698139;
        p.quad([a-.19,b,z],[a,b+.15,z-.12],[a+.21,b+.06,z],[a+.07,b-.17,z+.1],color);
        if(j%3===0)p.box(a,b+.09,z+.1,.117,.12,.13,j%2?0xe23361:0xfa89a0);
      }
      u=v;
    }
  }
}

function balcony(p:Paint,slab:Concrete,x:number,y:number,w:number,r:Rand){
  slab.box(x,y-.08,.48,w,.16,1,stone);
  p.box(x,y-.18,.38,w-.12,.08,.76,0xb18562);
  for(const s of [-1,1]){
    const u=x+s*(w/2-.12);
    p.rod([u,y-.63,0],[u,y-.18,.75],.045,iron);
    p.box(u,y+.92,.48,.05,.05,.94,iron);
    p.box(u,y+.46,.92,.075,.92,.075,iron);
  }
  for(const h of [.1,.72,.92])p.box(x,y+h,.92,w-.19,.05,.05,iron);
  for(let u=x-w/2+.21;u<x+w/2-.11;u+=.15)p.box(u,y+.5,.92,.023,.82,.024,iron);
  flowers(p,x-w*.31,y+.84,1.02,r);
  if(w>4)for(let j=0;j<4;j++){
    const u=x-.62+j*.59,h=.64+r()*.55,color=cloth[Math.floor(r()*cloth.length)];
    for(let n=0;n<5;n++){
      const a=u+n*.11,b=a+.11,d=n%2*.055;
      p.quad([a,y+.95,.97+d],[b,y+.95,1.025-d],[b,y+.95-h,1.12-d],[a,y+.95-h,1.065+d],color,n%2?.71:1);
    }
    p.box(u+.22,y+.97,.99,.025,.12,.048,stone);
  }
}

function facade(p:Paint,slab:Concrete,skin:Paint,x:number,w:number,floors:number,id:number,r:Rand){
  const h=3.65+floors*3.04,l=id%2*.5,t=(id>>1)*.4375;
  slab.box(x,h/2-2,-3.51,w,h+4,7,stucco[id]);
  skin.skin([x-w/2,0,0],[x+w/2,0,0],[x+w/2,h,0],[x-w/2,h,0],l+.002,t+.002,l+.498,t+.435);
  p.box(x,h,-3.42,w+.13,.26,7.45,0x99492f);
  slab.box(x,h-.19,.08,w,.16,.24,stone);
  slab.box(x,h+.52,-2,.54,1,.63,stone);
  p.box(x,h+1,-2,.65,.14,.73,0xb95130);
  slab.box(x,.25,.024,w,.5,.08,0xa1806b);
  slab.box(x,3.42,.07,w,.16,.19,stone);
  p.post(x-w/2+.19,.15,0,h-.1,.073,0x6e6458);
  for(let i=0;i<h;i+=1.8)p.post(x-w/2+.19,.15,i,i+.085,.091,iron);
  const count=Math.max(2,Math.floor(w/2.5)), shutter=[0x47665a,0x815240,0x547998,0xa14837][id];
  for(let f=0;f<floors;f++){
    const y=3.81+f*3.04;
    for(let j=0;j<count;j++){
      const u=x+w*((j+.5)/count-.5);
      p.box(u,y+1,.035,1.34,2.21,.07,stone);
      p.box(u,y+1,.082,1.14,2.02,.06,0x40332a);
      p.box(u,y+.98,.12,.98,1.88,.025,r()>.5?0x3d535b:0x202931);
      p.box(u,y+1,.14,.048,2,.04,0xb09176);
      p.box(u,y+1.55,.142,1,.055,.04,0xb09176);
      slab.box(u,y-.04,.14,1.52,.12,.37,stone);
      const style=(j+id+f*2)%5;
      if(style===1 || style===3){
        const blind=style===1?.56:1.14;
        p.box(u,y+2.055,.174,1.23,.18,.22,0xb39073);
        p.box(u,y+2-blind/2,.17,1.1,blind,.06,style===1?0xffedc8:0xb6a792);
        for(let k=.08;k<blind;k+=.095)p.box(u,y+2-k,.211,1.08,.014,.02,0x826d58);
        p.box(u,y+2-blind,.18,1.13,.052,.13,iron);
        continue;
      }
      for(const s of [-1,1]){
        const a=u+s*(style===4&&s===1?.281:.916);
        p.box(a,y+1,.175,.54,2.03,.07,shutter);
        for(let n=0;n<12;n++)p.box(a,y+.08+n*.16,.218,.46,.028,.025,iron);
        for(const d of [.24,1.76])p.box(a,y+d,.24,.55,.048,.025,iron);
      }
    }
    if((f===0 && id!==2) || r()>.55){
      const narrow=(f+id)%2;
      const u=narrow?x+w/2-w/(count*2):x,d=narrow?2.15:w-.64;
      balcony(p,slab,u,y,d,r);
      p.quad([u-d*.5,y-.17,.009],[u+d*.5,y-.17,.009],
        [u+d*.53,y-.63,.009],[u-d*.45,y-.63,.009],stucco[id],.52);
    }
  }
}

function scooter(p:Paint,x:number,z:number,color:number){
  for(const u of [x-.59,x+.59]){
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6,b=a+Math.PI/6;
      p.rod([u+.21*Math.cos(a),.25+.21*Math.sin(a),z],
        [u+.21*Math.cos(b),.25+.21*Math.sin(b),z],.067,iron,.067,5);
    }
    p.rod([u,.25,z-.09],[u,.25,z+.09],.15,0xb2ada4);
    p.rod([u,.25,z+.096],[u,.25,z+.1],.15,0x695f57,0,10);
  }
  p.box(x,.31,z,1,.08,.41,iron);
  p.rod([x-.78,.52,z],[x-.05,.54,z],.25,color,.18,10);
  p.box(x-.43,.76,z,.8,.12,.44,iron);
  p.box(x-.82,.63,z,.09,.14,.35,0xce3025);
  p.rod([x+.6,.27,z],[x+.39,1.09,z],.05,0xb9bcc1);
  p.rod([x+.23,.31,z],[x+.51,.95,z],.15,color,.21);
  p.box(x+.45,1.05,z,.23,.21,.72,color);
  p.box(x+.58,1.05,z,.06,.15,.22,0xffedba);
  for(const s of [-1,1]){
    p.rod([x+.42,1.1,z+s*.28],[x+.36,1.35,z+s*.36],.016,iron);
    p.box(x+.36,1.35,z+s*.36,.14,.1,.05,iron);
  }
}

function shop(p:Paint,skin:Paint,x:number,id:number){
  const color=[0xce4a2c,0xb23526,0x27584f,0x2c5b7a][id];
  p.box(x,1.56,.12,4.86,3.12,.22,color);
  p.box(x,1.41,.245,4.56,2.81,.06,0x31232a);
  for(let i=0;i<4;i++){
    const u=x+(i-1.5)*1.09;
    p.box(u,1.32,.284,1.02,2.58,.05,i%2?0x584135:0x372f33);
    p.post(u,.51,2.17,2.6,.018,iron);
    p.post(u,.51,2.08,2.25,.16,0xffb75c,.05);
    p.box(u,2.065,.51,.16,.06,.16,0xffffbe);
    for(let n=0;n<2;n++){
      p.box(u,.95+n*.48,.39,1.02,.06,.18,0x946444);
      for(let j=0;j<6;j++){
        const a=u-.4+j*.15,b=1+n*.48;
        const glass=[0x838a49,0xbe6d2a,0xe4d6aa,0x42766c][(j+i*n)%4];
        p.box(a,b+.09,.39,.09,.18,.09,glass);
        p.box(a,b+.2,.39,.046,.08,.046,glass);
      }
    }
  }
  const y=(1792+id*64)/2048;
  skin.skin([x-2.36,2.72,.39],[x+2.36,2.72,.39],[x+2.36,3.1,.39],[x-2.36,3.1,.39],
    .001,y+.001,.499,y+.030);
  if(id!==0)for(let i=0;i<17;i++){
    const a=x-2.55+i*.3,b=a+.3,j=i%2?0xffe8bc:color;
    p.quad([a,2.69,.31],[b,2.69,.31],[b,2.17,2],[a,2.17,2],j);
    p.box(a+.15,2.08,2,.3,.19,.043,j);
  }
  if(id!==0)for(const s of [-1,1])p.rod([x+s*2.41,1.7,.18],[x+s*2.41,2.18,1.98],.033,iron);
  if(id===0){
    p.box(x,2.66,.7,4.96,.125,1.18,0xd0c8ac);
    p.box(x,.5,.84,4.25,1,.66,0x91412c);
    p.box(x,1,.85,4.34,.1,.81,0xdbcbab);
    p.post(x-1.45,.83,1,2.25,.022,iron);
    for(let j=0;j<21;j++)p.post(x-1.45,.83,1.1+j*.047,1.15+j*.047,.13+j*.005,j%3?0xb85c26:0xf6af63);
    for(let j=-1;j<=1;j++){
      p.post(x+j,1.64,0,.64,.052,iron);
      p.post(x+j,1.64,.63,.71,.207,0xd0492a);
      p.post(x+j,1.64,.71,.72,.207,0xe16944,0);
    }
  } else {
    for(const a of [x-1.12,x+1.12]){
      p.post(a,1.57,0,.71,.062,iron);
      p.post(a,1.57,.71,.76,.43,0x976432);
      p.post(a,1.57,.76,.765,.43,0xebba79,0);
      p.post(a,1.57,.77,.93,.05,stone);
      for(const s of [-1,1]){
        const u=a+s*.63;
        for(const d of [-1,1]){
          p.rod([u-.18,0,1.57+d*.179],[u+.18,.5,1.57+d*.179],.021,iron);
          p.rod([u+.18,0,1.57+d*.179],[u-.18,.5,1.57+d*.179],.021,iron);
        }
        p.box(u,.46,1.57,.38,.05,.42,0xe7ae67);
        p.box(u+s*.19,.68,1.57,.05,.43,.42,0xd18d47);
      }
    }
  }
}

function entry(p:Paint,x:number,id:number){
  const paint=[0x224a53,0x8e4431,0x506693,0x764027,0x565244,0x993e2e][id];
  p.box(x,1.42,.11,1.62,2.85,.21,stone);
  p.box(x,1.35,.24,1.32,2.7,.12,0x302a2a);
  p.box(x,.052,.43,1.61,.14,.61,0xab9182);
  for(const d of [-1,1]){
    const u=x+d*.303;
    p.box(u,1.18,.318,.586,2.18,.075,paint);
    for(const h of [.63,1.68]){
      p.box(u,h,.36,.476,.91,.05,iron);
      p.box(u,h,.4,.405,.85,.04,h>1&&id%2?0x384056:paint);
    }
    p.box(u-d*.19,1.14,.45,.08,.18,.08,0xf1ce80);
  }
  p.box(x,2.43,.31,1.18,.26,.03,0x59727d);
  for(let k=-2;k<=2;k++)p.box(x+k*.2,2.43,.34,.026,.28,.05,iron);
  p.box(x,2.88,.25,1.86,.14,.45,stone);
  p.box(x+.92,1.45,.15,.17,.34,.14,iron);
  for(let k=0;k<3;k++)p.box(x+.92,1.37+k*.08,.23,.11,.045,.03,stone);
}

function laundry(p:Paint,x:number,y:number,z:number,r:Rand){
  const height=(t:number)=>y+.078*t*t;
  for(let i=-6;i<6;i++)p.rod([x+i*.52,height(i*.52),z],[x+(i+1)*.52,height((i+1)*.52),z],.014,iron);
  for(const s of [-1,1])p.rod([x+s*3.12,height(3.12),0],[x+s*3.12,height(3.12),z],.028,iron);
  for(let j=-3;j<=3;j++){
    if(r()<.2)continue;
    const a=x+j*.78,h=height(j*.78),len=.55+r()*.67,col=cloth[Math.floor(r()*cloth.length)];
    for(let k=-3;k<3;k++){
      const u=a+k*.102,t=k%2*.025;
      p.quad([u,h,z],[u+.102,h+j*.012,z],[u+.12,h-len,z+.18-t],[u+.018,h-len,z+.18+t],col,k%2?.84:1);
    }
    for(const d of [-.26,.26])p.box(a+d,h,z+.022,.04,.12,.06,0xe8bf89);
  }
}

// Bread ovens, produce barrows, a cycle repair shop and a florist.
function market(p:Paint,skin:Paint,x:number,id:number,r:Rand){
  const color=[0x854135,0xd3a13d,0x315480,0x793f5c][id];
  p.box(x,1.54,.11,5.31,3.08,.21,color);
  p.box(x,1.38,.233,5.07,2.52,.058,0x342321);
  const t=(1792+64*id)/2048;
  skin.skin([x-2.62,2.67,.31],[x+2.62,2.67,.31],[x+2.62,3.11,.31],[x-2.62,3.11,.31],.501,t+.001,.999,t+.03);
  for(const h of [2.65,3.14])p.box(x,h,.31,5.4,.06,.18,stone);
  for(let j=-2;j<=2;j++){
    const u=x+j;
    p.box(u,1.48,.29,.94,2.23,.04,j===2?0x36444c:0x483029);
    p.box(u,2.43,.32,.88,.16,.04,0xf5b969);
    p.box(u,.25,.34,.98,.47,.11,color);
    if(j===2)continue;
    if(id===2){
      // Spoked wheels hang on the workshop wall.
      for(let k=0;k<16;k++){
        const a=k*Math.PI/8,b=a+Math.PI/8;
        p.rod([u+.43*Math.cos(a),1.71+.43*Math.sin(a),.47],[u+.43*Math.cos(b),1.71+.43*Math.sin(b),.47],.047,0x171e26);
        p.rod([u,1.71,.47],[u+.43*Math.cos(b),1.71+.43*Math.sin(b),.47],.009,0xc4b6a3);
      }
      p.box(u,.86,.55,.95,.64,.59,0x94372b);
      for(let k=0;k<3;k++)p.box(u,.72+k*.16,.86,.68,.037,.03,0xc5c2b9);
    }else for(let n=0;n<3;n++){
      const y=.62+n*.52;
      p.box(u,y,.52,.99,.086,.43,0xbc8046);
      if(id===3)flowers(p,u,y,.57,r);
      else for(let k=-2;k<=2;k++){
        const a=u+k*.174;
        if(id===0)p.rod([a,y+.06,.65],[a+.09,y+.41,.44],.074,k%2?0xd99142:0xf4c570,.066);
        else p.box(a,y+.2,.54,.13,.34,.18,k%2?0xc04c26:0xeabe6c);
      }
    }
  }
  if(id%2){
    for(let j=0;j<18;j++){
      const a=x-2.7+j*.3,col=j%4?color:0xffedca;
      p.quad([a,2.62,.35],[a+.3,2.62,.35],[a+.3,2.22,1.82],[a,2.22,1.82],col);
      p.box(a+.15,2.16,1.82,.3,.14,.05,col);
    }
    for(let j=-2;j<=1;j++){
      const a=x+j*.94,y=.57+r()*.21;
      p.box(a,y/2,1.26,.91,y,.84,0x794632);
      for(let k=0;k<4;k++)p.box(a,y-.05-k*.14,1.7,.89,.109,.05,0xc08349);
      if(id===3)flowers(p,a,y,1.32,r);
      else for(let k=0;k<26;k++)p.box(a+r()*.73-.36,y+r()*.14,1+r()*.54,.135,.147,.142,[0xf6b632,0xc6451b,0x94aa47,0xd96a21][j+2]);
    }
  }else scooter(p,x+1.28,1.53,id?0x306da2:0xa93725);
}

export function quartier(root:Object3D,_art:Artwork,cast:CanvasTexture){
  let seed=6783;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  const map=plaster(rand,_art);
  for(let i=0;i<4;i++){
    const across=i>=2,s=i%2?1:-1;
    const group=fanBank(root,across?'x':'z',s*(across?16.6:11.1));
    group.rotation.y=across?-s*Math.PI/2:i===1?Math.PI:0;
    group.position.set(across?s*18.4:0,0,across?0:s*13.45);
    const slab=new Concrete(cast),p=new Paint(),skin=new Paint();
    if(!across){
      for(const side of [-1,1]){
        const x=side*6.57;
        facade(p,slab,skin,x,8.72,side===1?3:4,(i*2+(side+1)/2),rand);
        facade(p,slab,skin,14.66*side,7.46,side===1?4:3,side===1?2:3,rand);
        shop(p,skin,x,i*2+(side+1)/2);
        scooter(p,10.44*side,1.41,side===1?0x29597e:0xe2dccd);
        entry(p,side*3.16,i+(side>0?2:0));
        entry(p,side*13.54,i+(side>0?4:1));
        if(side>0)entry(p,side*16.2,3);
        else flowers(p,-16.2,0,.77,rand);
        if((side>0)!==!!i)laundry(p,x,6.18,1.42,rand);
        washing(p,side*11.75,3.76,.52,1,i+(side>0?1:4),5);
        p.post(side*2.3,1.35,0,3.04,.063,iron);
        p.post(side*2.3,1.35,0,.45,.13,iron,.084);
        p.post(side*2.3,1.35,3,3.39,.13,0xffe7ac,.22);
        p.post(side*2.3,1.35,3.39,3.61,.29,iron,.03);
        for(const u of [.65,1.63]){
          p.post(u*side,.17,0,.78,.069,iron);
          p.post(u*side,.17,.65,.7,.074,stone);
        }
        vine(p,side*14.9,rand);
      }
      const corners=new Paint();
      for(const s of [-1,1]){
        const x=s*2.19;
        const l=s===1?.005:.53;
        corners.skin([x,-1,-6.96],[x,-1,0],[x,2.66,0],[x,2.66,-6.96],l,.004,l+.46,.247);
        corners.skin([x,2.66,-6.96],[x,2.66,0],[x,8,0],[x,8,-6.96],.36,.004,.63,.073);
      }
      corners.mount(group,'Quartier · tagged alley returns',_art.get('coast-walls')!);
      // The rue des Pêcheurs descends from the plaza to the quayside.
      for(let k=0;k<40;k++){
        const z=-.74-k*.42;
        slab.box(0,-.21-k*.19,z,4.6,.42,.423,k%2?0xc1a690:0xc8b3a0);
        for(const sign of [-1,1])slab.box(sign*2.08,-.045-k*.19,z,.26,.63,.42,stone);
      }
      for(const sign of [-1,1]){
        p.rod([sign*1.98,.87,-.57],[sign*1.98,-6.65,-17.27],.038,iron);
        for(let n=0;n<10;n++)p.post(sign*1.98,-.57-n*1.68,-n*.76-.13,.87-n*.76,.031,iron);
        for(let n=0;n<4;n++){
          const x=sign*(5.4+.5*n),z=-8.6-3*n,y=6.4-n*2.37;
          p.box(x,y-6,z,6.1,12,3.1,stucco[(n+i)%4]);
          p.box(x,y,z,6.27,.22,3.24,0xb25e3b);
          for(let j=0;j<3;j++)for(const d of [-1,1])p.box(x-sign*3.08,y-1.5-j*2.67,z+d*.69,.12,1.35,.7,0x384a4c);
        }
      }
      slab.box(0,-7.75,-19,38,.69,3.9,0x766e6a);
      slab.box(0,-7.18,-20.8,38,.48,.14,0xb5a48f);
      for(const x of [-11,-3,5,14]){
        p.box(x,-7,-19,2.9,.72,1.33,x>0?0xb23929:0xb9bdbb);
        p.box(x,-6.46,-19,1.86,.47,1.24,0x354250);
      }
    }else{
      for(let n=-1;n<=1;n++){
        const x=n*8.96;
        const bay=n+1+3*(i-2);
        facade(p,slab,skin,x,8.96,[3,2,4,2,3,3][bay],[1,0,2,3,1,2][bay],rand);
        if(n===0){
          // Clear view of the basket against a single quieter residential lobby.
          entry(p,x+(i===2?-1.85:1.82),bay);
          const w=x+(i===2?1.56:-1.48);
          p.box(w,1.67,.18,2.73,1.78,.28,stone);
          for(let k=-1;k<=1;k++)p.box(w+.85*k,1.67,.33,.78,1.58,.08,0x334253);
          for(let k=-6;k<=6;k++)p.box(w+.205*k,1.67,.42,.026,1.64,.09,iron);
          p.box(w,.76,.28,2.94,.12,.49,0xad7150);
          for(const d of [-.77,.77])flowers(p,w+d,.82,.44,rand);
          washing(p,x,3.59,.46,1,bay,7);
          laundry(p,x,6.7,1.33,rand);
          vine(p,x+(i===2?3.42:-3.63),rand);
        }else{
          if(bay%2)washing(p,x-n*2.56,4.34,.29,1,bay,4);
          market(p,skin,x,2*(i-2)+(n+1)/2,rand);
          entry(p,x-n*3.51,(bay+2)%6);
          vine(p,x+n*3.46,rand);
        }
      }
    }
    slab.mount(group,'Quartier concrete stairs and balconies');
    p.mount(group,'Quartier · ironwork, laundry and market');
    skin.mount(group,'Quartier · lime plaster and painted fascias',map);
    const fans=fanBank(root,across?'x':'z',s*(across?15.1:9.55));
    const shade=new Paint();
    const offsets=across?[-7,-6.15,-4.1,-3.26,2.7,3.55,6.6,7.47]:[-13.5,-12.68,-11.86,-8.7,-7.9,-4.44,4.1,4.94,8.8,11.8,12.59,13.45];
    for(const a of offsets){
      const x=across?s*(15.5+rand()*.4):a,z=across?a:s*(9.76+rand()*.46);
      const j=Math.floor(rand()*20);
      addFan(fans,j<10?'park-crowd':'block-crowd',j%10,x,-.015,z,Math.atan2(-x,-z),1.59+rand()*.3,.94,rand()>.5);
      shade.post(x,z,-.013,-.012,.32,0x806d63,0);
    }
    const crowd=onlookers(fans,shade,across,s);
    if(across){
      crowd(16.65,-.016,[-7.53,-6.66,-5.83,-3.71,-2.86,2.26,3.17,4.03,5.96,6.86,7.74],.23,.76,'shade');
      crowd(15.48,-.016,[-5.13,4.72,5.54]);
    }else{
      crowd(11.08,-.016,[-13.12,-12.19,-9.16,-8.32,-7.47,-5.01,-4.12,-3.28,3.56,4.47,5.31,8.21,9.04,9.89,12.14,13.12],.21,.77,'back');
      crowd(9.64,-.016,[-10.82,-6.23,-5.37,-3.57,2.48,3.26,6.28,7.07,9.72,10.54],.13,.87,'front');
    }
    shade.mount(fans,'Quartier · spectator shadows');
  }
}
