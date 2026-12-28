import { AdditiveBlending, CanvasTexture, Sprite, SpriteMaterial, type Object3D } from 'three';
import { scenicMap } from './scenicMap';
import { Paint, type Point } from './platformMesh';
import { fanBank, type Artwork } from './arenaFans';

const iron=0x17182d, slate=0x464369, stone=0x696589, gold=0xffc059;

function lantern(p:Paint,x:number,z:number,y:number){
  p.post(x,z,y,y+.1,.19,iron);
  p.post(x,z,y+.1,y+.51,.12,0xffd77a,.18);
  for(const u of [-1,1])for(const v of [-1,1]){
    p.rod([x+.083*u,y+.1,z+.083*v],[x+.13*u,y+.53,z+.13*v],.014,iron);
  }
  p.post(x,z,y+.51,y+.56,.24,iron);
  p.post(x,z,y+.56,y+.74,.24,slate,.036);
  p.post(x,z,y+.74,y+.84,.039,gold,.012);
}

function stair(p:Paint,x:number,d:number){
  for(let j=0;j<9;j++){
    const z=-d-.24-.37*j, y=(j+1)*.158;
    p.box(x,y/2,z,4.1,y,.4,slate);
    p.box(x,y,z,4.12,.046,.42,stone);
    p.box(x,y-.038,z+.21,4.1,.021,.032,iron);
    for(const s of [-1,1])p.box(x+s*2.11,y*.5+.21,z,.37,y+.42,.38,slate);
  }
  for(const s of [-1,1]){
    const u=x+s*2.11;
    p.rod([u,.58,-d],[u,1.97,-d-3.28],.155,stone);
    for(const j of [0,1]){
      const z=-d-.28-3.04*j,y=1.38*j;
      p.box(u,y+.52,z,.51,1.04,.55,slate);
      for(const h of [.13,.87,1.02])p.box(u,y+h,z,.62,.09,.64,stone);
      lantern(p,u,z,y+1.07);
    }
  }
}

export function buildVenue(root:Object3D,art:Artwork){
  let seed=2251;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=64;
  const pen=canvas.getContext('2d')!;
  const glow=pen.createRadialGradient(32,32,0,32,32,32);
  glow.addColorStop(0,'#fff2ad');
  glow.addColorStop(.23,'#ffb64d83');
  glow.addColorStop(1,'#ff751000');
  pen.fillStyle=glow;
  pen.fillRect(0,0,64,64);
  const material=new SpriteMaterial({map:new CanvasTexture(canvas),blending:AdditiveBlending,depthWrite:false});
  const flowers=scenicMap(512,256,c=>{
    for(let j=0;j<560;j++){
      const x=rand()*512,y=256-rand()*160;
      c.fillStyle=['#0d172a','#1c3b40','#192e42','#2f5860'][j%4];
      c.beginPath();c.ellipse(x,y,6+rand()*11,19+rand()*15,rand()*3,0,6.29);c.fill();
    }
    for(let k=0;k<14;k++){
      const x=36+rand()*440,y=56+rand()*137,size=25+rand()*32;
      for(let j=0;j<83;j++){
        const a=rand()*6.28,d=Math.sqrt(rand())*size;
        const u=x+Math.cos(a)*d,v=y+Math.sin(a)*d*.8;
        c.fillStyle=v>y+10?'#3a3270':k%3?'#705ec7':'#544fb6';
        c.beginPath();c.arc(u,v,5+rand()*6,0,6.29);c.fill();
        c.fillStyle=v<y?'#ada1ff':'#7863d1';
        c.beginPath();c.arc(u+2,v-4,3.4,0,6.29);c.fill();
      }
    }
  });
  const border=new Paint();
  for(const s of [-1,1]){
    for(let j=0;j<5;j++)border.spray(s*(6+j*1.65),.46,9.98+.16*Math.cos(j),1.26,.58,.12*j,.18,.65);

  }

  const base=new Paint();
  for(const side of [-1,1]){
    for(let j=0;j<9;j++){
      const x=side*(5.32+j);
      base.box(x,.19,10.04,.99,.43,1.1,slate);
      base.box(x,.39,10.04,.99,.08,1.18,stone);
      border.spray(x,.68,10.36,.87,.53,-side*.18,.2,.87);
    }
    const x=side*4.7;
    base.box(x,.35,10.05,.71,.7,.77,slate);
    base.box(x,.71,10.05,.8,.09,.85,stone);
    lantern(base,x,10.05,.76);
    const lamp=new Sprite(material);
    lamp.position.set(x,1.08,10.25);lamp.scale.setScalar(1.93);root.add(lamp);
  }
  base.box(0,-.13,0,86,.21,86,0x171930);
  border.mount(root,'Near garden border',flowers);
  base.mount(root,'Slate drive');
  for(let i=0;i<4;i++){
    const end=i%2===1,d=end?14.8:9.28,width=end?11:15;
    const bank=fanBank(root,end?'x':'z',i<2?-d:d);
    bank.rotation.y=i*Math.PI/2;
    const p=new Paint(), mural=new Paint(), garden=new Paint();
    // Step the oriel out from the veranda and keep the view below the eaves open.
    if(i===0){
      const xs=[.137,.221,.249,.294,.319,.36,.484,.544,.68,.826];
      const depths=[16,15.8,14.25,14.25,15.8,14.6,14.6,15.9,16.3,18];
      for(let j=1;j<xs.length;j++){
        const a=xs[j-1],b=xs[j],u=(a-.46)*52,v=(b-.46)*52;
        const z=-depths[j-1],w=-depths[j];
        mural.skin([u,-.15,z],[v,-.15,w],[v,12.1,w],[u,12.1,z],a,0,b,.604);
      }
      stair(p,-2,d);
      const cellar=new Paint();
      for(const side of [-1,1])for(let j=0;j<4;j++){
        const x=-2+side*(3.54+j*2.27),z=-12.48;
        cellar.skin([x-1,0,z],[x+1,0,z],[x+1,1.36,z],[x-1,1.36,z],.25,.343,.307,.488,.84);
        p.box(x,1.36,z,2.28,.14,.37,stone);
        p.box(x,.12,z,2.28,.18,.38,slate);
        for(const u of [-1,1]){
          p.box(x+u*1.08,.74,z,.19,1.46,.27,stone);
          p.rod([x+u*1.08,2.77,z],[x+u*.32,3.52,z],.061,stone);
        }
      }
      cellar.mount(bank,'Leaded glass below the porch',art.get('moonveilmanor-backdrop'));
      p.box(-2,.68,-14,21,1.36,2.75,0x39365b);
      for(let j=-5;j<=4;j++){
        if(j===0)continue;
        const x=-2+j*2.27;
        p.post(x,-12.77,1.36,5.92,.115,stone,.081);
        for(const y of [1.42,1.68,4.85,5.02,5.59])p.box(x,y,-12.77,.33,.13,.32,slate);
        if(j===-1)continue;
        for(const y of [1.51,2.19])p.box(x+1.13,y,-12.76,2.27,.089,.1,stone);
        for(let k=1;k<11;k++)p.post(x+k*.21,-12.76,1.49,2.17,.033,slate);
      }
    }

    if(end){
      // The two gate lodges share the bay windows of the main house.
      for(const s of [-1,1]){
        const x=s*6.3,z=-d-4;
        mural.skin([x-3.4,0,z],[x+3.4,0,z],[x+3.4,9,z],[x-3.4,9,z],.205,.014,.357,.593);
        for(const side of [-1,1]){
          const u=x+side*2.78;
          p.box(u,2.56,z+.09,.16,5.1,.23,slate);
          for(const y of [.5,2.9,4.98])p.box(u,y,z+.09,.26,.12,.33,stone);
        }
      }
    }
    // A separate wooded horizon sits behind the ironwork on the end lines.
    for(let j=-2;j<2;j++){
      const x=j*14, z=-d-10;
      mural.skin([x,-.15,z],[x+14,-.15,z],[x+14,17,z],[x,17,z],
        j%2?.828:.695,.004,j%2?.695:.828,.59,.8);
    }
    for(let x=-width;x<width;x+=1){
      if(!i && Math.abs(x+1.5)<=2.5)continue;
      p.box(x+.5,.12,-d-.72,.99,.26,1.46,slate);
      p.box(x+.5,.27,-d-.72,.99,.09,1.49,stone);
      if(i){
        if(x%2===0){
          const u=x+.5;
          for(const s of [-1,1]){
            const at=(a:number):Point=>[u+s*.49*(1-a*a),1.41+a*.94,-d-1.21];
            for(let j=0;j<9;j++)p.rod(at(j/9),at((j+1)/9),.032,stone);
          }
          p.post(u,-d-1.21,2.26,2.51,.062,gold,0);
        }
        for(const y of [.66,1.87,2.04])p.box(x+.5,y,-d-1.35,1,.06,.065,slate);
        for(let k=0;k<5;k++){
          const u=x+.2*k;
          p.post(u,-d-1.35,.22,2.21,.025,iron);
          p.post(u,-d-1.35,2.21,2.38,.057,stone,0);
        }
      }
      if(x%2===0){
        garden.spray(x+.46,.76,-d-.32,1.26,.51+rand()*.24,rand()*.24-.12,.13,.88);
        garden.spray(x+.87,1.07,-d-1.08,1.28,.82,-.15,.27,.57);
      }
      if(x%5===2||x%5===-3){
        p.box(x,.61,-d-.32,.41,1.22,.42,slate);
        p.box(x,1.24,-d-.32,.53,.09,.51,stone);
        lantern(p,x,-d-.32,1.29);
        const flare=new Sprite(material);
        flare.position.set(x,1.68,-d-.12);
        flare.scale.setScalar(2.15);
        bank.add(flare);
      }
      for(let k=0;k<8;k++){
        const u=x+rand(),v=-d-.34-rand(),y=.5+rand()*.45;
        p.post(u,v,.28,y,.38,0x15293a,.13);
        p.post(u,v,y,y+.13,.18,0x264345,.012);
        if(rand()<.45)continue;
        const col=[0x6462c1,0x6651ae,0x8b80e8,0x463e93][k%4];
        for(let m=0;m<11;m++){
          const a=m*2.4,r=.18*Math.sqrt(m/10);
          const h=y+.22-.11*m/10;
          p.post(u+r*Math.cos(a),v+r*Math.sin(a),h-.115,h,.089,col,.046);
        }
      }
    }

    for(let j=-2;j<=2;j++){
      if((!i && Math.abs(j)<2) || (end && Math.abs(j)===1))continue;
      const x=j*6+rand()*2,z=-d-3-rand()*3;
      const fork:Point=[x+.65,3.19,z-.35];
      p.rod([x,0,z],fork,.67,0x1c1a32,.42);
      for(let k=0;k<7;k++){
        const tip:Point=[x+rand()*8-4,5.4+rand()*3,z+rand()*4-2];
        const crook:Point=[(tip[0]+x)/2,4+rand(),tip[2]];
        p.rod(fork,crook,.32,0x191832,.17);
        p.rod(crook,tip,.17,0x272641,.037);
        for(let m=0;m<18;m++){
          const u=tip[0]+rand()*3-1.5,v=tip[2]+rand()*3-1.5,h=tip[1]+rand()*1.3;
          p.post(u,v,h-.84,h,.15,0x142039,.98);
          p.post(u,v,h,h+.72,.98,0x1c3549,.12);
        }
      }
    }
    for(let k=0;k<80;k++){
      const x=rand()*30-15,y=rand()*3+.51,z=-d-rand()*4;
      p.box(x,y,z,.025,.032,.025,k%2?gold:0xffffc9);
    }
    garden.mount(bank,'Moonlit banks of hydrangeas',flowers);
    mural.mount(bank,'Moonlit veranda and distant woods',art.get('moonveilmanor-backdrop'));
    p.mount(bank,'Iron finials, hydrangeas and carriage lanterns');
  }
}
