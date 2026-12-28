import { CanvasTexture, SRGBColorSpace, type Object3D } from 'three';
import { Paint, type Rand } from './platformMesh';
import { addFan, fanBank, type Artwork } from './arenaFans';

const iron=0x293137, stone=0xf2ce9e, cloth=[0xfff5dd,0x79a5cd,0xffc8ac,0x545e7c,0xc25839];
const stucco=[0xe6ac70,0xe69a78,0xf1c499,0xc78056];

// Four whole facades on one sheet with the hand-painted shop fascias.
function plaster(r:Rand) {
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

function balcony(p:Paint,x:number,y:number,w:number,r:Rand){
  p.box(x,y-.08,.48,w,.16,1,stone);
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
    const u=x-.62+j*.59,h=.64+r()*.55,color=cloth[Math.floor(r()*5)];
    for(let n=0;n<5;n++){
      const a=u+n*.11,b=a+.11,d=n%2*.055;
      p.quad([a,y+.95,.97+d],[b,y+.95,1.025-d],[b,y+.95-h,1.12-d],[a,y+.95-h,1.065+d],color,n%2?.71:1);
    }
    p.box(u+.22,y+.97,.99,.025,.12,.048,stone);
  }
}

function facade(p:Paint,skin:Paint,x:number,w:number,floors:number,id:number,r:Rand){
  const h=3.65+floors*3.04,l=id%2*.5,t=(id>>1)*.4375;
  p.box(x,h/2-2,-3.51,w,h+4,7,stucco[id]);
  skin.skin([x-w/2,0,0],[x+w/2,0,0],[x+w/2,h,0],[x-w/2,h,0],l+.002,t+.002,l+.498,t+.435);
  p.box(x,h,-3.42,w+.13,.26,7.45,0x99492f);
  p.box(x,h-.19,.08,w,.16,.24,stone);
  p.box(x,h+.52,-2,.54,1,.63,stone);
  p.box(x,h+1,-2,.65,.14,.73,0xb95130);
  p.box(x,.25,.024,w,.5,.08,0xa1806b);
  p.box(x,3.42,.07,w,.16,.19,stone);
  p.post(x-w/2+.19,.15,0,h-.1,.073,0x6e6458);
  for(let i=0;i<h;i+=1.8)p.post(x-w/2+.19,.15,i,i+.085,.091,iron);
  const count=Math.max(2,Math.floor(w/2.5)), shutter=[0x436754,0x577469,0x55727b,0x354e48][id];
  for(let f=0;f<floors;f++){
    const y=3.81+f*3.04;
    for(let j=0;j<count;j++){
      const u=x+w*((j+.5)/count-.5);
      p.box(u,y+1,.035,1.34,2.21,.07,stone);
      p.box(u,y+1,.082,1.14,2.02,.06,0x40332a);
      p.box(u,y+.98,.12,.98,1.88,.025,r()>.5?0x3d535b:0x202931);
      p.box(u,y+1,.14,.048,2,.04,0xb09176);
      p.box(u,y+1.55,.142,1,.055,.04,0xb09176);
      p.box(u,y-.04,.14,1.52,.12,.37,stone);
      for(const s of [-1,1]){
        const a=u+s*(r()>.24?.916:.281);
        p.box(a,y+1,.175,.54,2.03,.07,shutter);
        for(let n=0;n<12;n++)p.box(a,y+.08+n*.16,.218,.46,.028,.025,0x263e39);
        for(const d of [.24,1.76])p.box(a,y+d,.24,.55,.048,.025,iron);
      }
    }
    if(f===0 || r()>.48){
      const u=f%2?x+w/2-w/(count*2):x,d=f%2?2.15:w-.64;
      balcony(p,u,y,d,r);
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
  for(let i=0;i<17;i++){
    const a=x-2.55+i*.3,b=a+.3,j=i%2?0xffe8bc:color;
    p.quad([a,2.69,.31],[b,2.69,.31],[b,2.17,2],[a,2.17,2],j);
    p.box(a+.15,2.08,2,.3,.19,.043,j);
  }
  for(const s of [-1,1])p.rod([x+s*2.41,1.7,.18],[x+s*2.41,2.18,1.98],.033,iron);
  if(id===0){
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

export function quartier(root:Object3D,_art:Artwork){
  let seed=6783;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  const map=plaster(rand);
  for(let i=0;i<4;i++){
    const across=i>=2,s=i%2?1:-1;
    const group=fanBank(root,across?'x':'z',s*(across?16.6:11.1));
    group.rotation.y=across?-s*Math.PI/2:i===1?Math.PI:0;
    group.position.set(across?s*18.4:0,0,across?0:s*13.45);
    const p=new Paint(),skin=new Paint();
    if(!across){
      for(const side of [-1,1]){
        const x=side*6.57;
        facade(p,skin,x,8.72,side===1?3:4,(i*2+(side+1)/2),rand);
        facade(p,skin,14.66*side,7.46,side===1?4:3,side===1?2:3,rand);
        shop(p,skin,x,i*2+(side+1)/2);
        scooter(p,10.44*side,1.41,side===1?0x29597e:0xe2dccd);
        for(const u of [3.16,13.54,16.2]){
          p.box(side*u,1.42,.11,1.53,2.85,.21,stone);
          p.box(side*u,1.35,.24,1.32,2.7,.12,0x304949);
          for(const d of [-1,1])for(const h of [.63,1.88])p.box(side*u+d*.29,h,.32,.49,1.1,.08,0x46605a);
          p.box(side*u,.052,.43,1.61,.14,.61,0xab9182);
        }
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
      // The rue des Pêcheurs descends from the plaza to the quayside.
      for(let k=0;k<40;k++){
        const z=-.74-k*.42;
        p.box(0,-.21-k*.19,z,4.6,.42,.423,k%2?0xc1a690:0xc8b3a0);
        for(const sign of [-1,1])p.box(sign*2.08,-.045-k*.19,z,.26,.63,.42,stone);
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
      p.box(0,-7.75,-19,38,.69,3.9,0x766e6a);
      p.box(0,-7.18,-20.8,38,.48,.14,0xb5a48f);
      for(const x of [-11,-3,5,14]){
        p.box(x,-7,-19,2.9,.72,1.33,x>0?0xb23929:0xb9bdbb);
        p.box(x,-6.46,-19,1.86,.47,1.24,0x354250);
      }
    }else{
      for(let n=-1;n<=1;n++){
        const x=n*8.96;
        facade(p,skin,x,8.96,n===1?3:2,(n+i)%4,rand);
        p.box(x,1.38,.08,4.39,2.76,.14,iron);
        for(let k=0;k<23;k++)p.box(x,1.35+k*.116-1.25,.17,4.25,.104,.09,0x597572);
        scooter(p,x+1,1.24,0xb54b37);
        vine(p,x-2.8,rand);
      }
    }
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
    shade.mount(fans,'Quartier · spectator shadows');
  }
}
