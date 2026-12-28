import { CanvasTexture, SRGBColorSpace, type Mesh, type Object3D, type MeshBasicMaterial } from 'three';
import { addFan, fanBank, type Artwork } from './arenaFans';
import { Paint, type Point } from './platformMesh';

const cream=0xf1d4bf, steel=0x677785, charcoal=0x293345, gold=0xc88b43, lamp=0xfff1c4;
const stores=['PARADE','LUMINA','S T R I D E','NOVA','PETAL','MINT','RALLY','SOLA'];
const accents=['#187980','#804451','#c73664','#524c88','#bb6c34','#396858','#544366','#28628c'];

// Backlit shop panels and the directory share one atlas.
function gallery(){
  const sheet=document.createElement('canvas');
  sheet.width=2048; sheet.height=2048;
  const c=sheet.getContext('2d')!;
  let seed=453;
  const r=()=> (seed=seed*16807%2147483647)/2147483647;
  for(let k=0;k<8;k++){
    c.save(); c.translate(k%2*1024,Math.floor(k/2)*448);
    const bg=c.createLinearGradient(0,0,0,448);
    bg.addColorStop(0,'#221f30');bg.addColorStop(.54,k%2?'#ff955a':'#ffc078');bg.addColorStop(1,'#5d3744');
    c.fillStyle=bg;c.fillRect(0,0,1024,448);
    for(let j=0;j<14;j++){
      const x=16+j*72;
      c.fillStyle='#423747';c.fillRect(x,124,65,303);
      for(let i=0;i<5;i++){
        c.fillStyle='#feb869';c.fillRect(x,124+i*61,65,4);
        for(let n=0;n<4;n++){
          c.fillStyle=[accents[k],'#f3d299','#f69b76','#baa4bf','#f7d7cd'][Math.floor(r()*5)];
          c.fillRect(x+3+n*15,137+i*61+r()*12,11,33);
        }
      }
    }
    // Interrupt the rails of stock with backlit campaign panels.
    if(k%3!==0){
      c.save();
      const offset=k%2?52:584;
      c.translate(offset,92);
      c.beginPath();c.rect(0,0,388,350);c.clip();
      c.fillStyle=accents[k];c.fillRect(0,0,388,350);
      c.fillStyle='#f8bd81';c.beginPath();c.arc(92,311,191,0,Math.PI*2);c.fill();
      c.fillStyle='#1e2039';c.beginPath();c.arc(360,10,133,0,Math.PI*2);c.fill();
      c.fillStyle='#fff5d7';c.font='900 111px Arial';c.textAlign='center';
      c.fillText(k%2?'NEW':'SALE',194,170,342);
      c.font='bold 34px Arial';c.fillText(k%2?'S E A S O N':'U P   T O   5 0 %',194,218);
      c.fillStyle='#fff7dc';c.fillRect(97,247,194,4);
      c.restore();
    }
    for(let i=0;i<27;i++){
      const x=r()*1024;
      c.fillStyle='#fffbd626';c.fillRect(x,92,3+r()*53,350);
      c.fillStyle='#fff6cd';c.fillRect(x,92+r()*21,9,5);
    }
    c.fillStyle=accents[k]; c.fillRect(0,0,1024,86);
    c.fillStyle='#fff6dc'; c.textAlign='center'; c.font='bold 65px Arial';
    c.fillText(stores[k],512,66);
    c.restore();
  }
  c.translate(0,1792);c.fillStyle='#f9e8c3';c.fillRect(0,0,180,256);
  c.fillStyle='#255966';c.fillRect(0,0,180,35);c.fillStyle='#fff7d7';c.font='bold 16px Arial';
  c.fillText('DIRECTORY',38,23);
  for(let i=0;i<16;i++){
    c.fillStyle=accents[i%8];c.fillRect(12+i%4*41,46+Math.floor(i/4)*26,37,22);
    c.fillStyle='#635661';c.fillRect(14+i%2*82,163+Math.floor(i/2)*10,52+i%3*8,3);
  }
  const map=new CanvasTexture(sheet);map.colorSpace=SRGBColorSpace;map.anisotropy=4;
  return map;
}

function garden(p:Paint,x:number,y:number,z:number,h:number){
  p.post(x,z,y,y+.61,.42,gold,.49);
  p.post(x,z,y+.56,y+.63,.52,0xffcc71);
  p.post(x,z,y+.62,y+.65,.47,0x543b32);
  p.post(x,z,y+.64,y+h,.13,0x795341,.082);
  for(let i=0;i<15;i++){
    const a=i*2.4,span=(h>1?.83:.53)+.28*Math.sin(i*1.38);
    const point=(t:number,s:number):Point=>[x+span*Math.cos(a)*t+s*Math.sin(a),
      y+h+.64*Math.sin(t*2.7)-t*t*(i%4)*.32-Math.abs(s),z+span*Math.sin(a)*t-s*Math.cos(a)];
    for(let j=0;j<5;j++){
      const t=j/5,u=(j+1)/5;
      for(const side of [-1,1]){
        const w=.19*side*Math.sin((t+.1)*2.9);
        p.quad(point(t,0),point(u,0),point(u,w*.66),point(t,w),[0x3a7745,0x669435,0x236043,0x497b32][i%4],side>0?1.22:.7);
      }
    }
  }
}

function escalator(p:Paint,glass:Paint,x:number,z:number){
  const pt=(s:number,t:number,y:number):Point=>[x+s,4.2*t+y,z-6*t];
  for(let i=0;i<24;i++){
    const t=(i+1)/24;
    p.box(x,4.2*t-.103,z-6*t+.125,1.76,.207,.26,charcoal);
    p.box(x,4.2*t,z-6*t+.238,1.73,.021,.034,steel);
    for(const s of [-1,1])p.box(x+s*.8,4.2*t+.006,z-6*t+.12,.037,.022,.22,gold);
  }
  for(const s of [-1,1]){
    const edge=s*.93;
    p.quad(pt(edge,0,-.88),pt(edge,1,-.88),pt(edge,1,.13),pt(edge,0,.13),cream);
    glass.quad(pt(edge,0,0),pt(edge,1,0),pt(edge,1,.96),pt(edge,0,.96),0x70dbe7);
    for(const [h,r,c] of [[.04,.11,steel],[.2,.045,lamp],[.94,.08,charcoal],[1,.018,gold]])
      p.rod(pt(edge,0,h),pt(edge,1,h),r,c);
    for(let j=0;j<=6;j++)p.rod(pt(edge,j/6,.06),pt(edge,j/6,.95),.025,steel);
    for(const t of [0,1]){
      const end=pt(edge,t,.94);end[2]+=t?-.57:.57;
      p.rod(pt(edge,t,.94),end,.08,charcoal);
      p.rod(end,[end[0],end[1]-.93,end[2]],.08,charcoal);
    }
  }
  p.box(x,.036,z+.28,2.14,.073,.58,steel);
}

export function buildVenue(root:Object3D,_art:Artwork){
  const map=gallery(),plaza=new Paint();
  for(let i=-22;i<22;i++)for(let j=-19;j<19;j++){
    if(Math.abs(i+.5)<14 && Math.abs(j+.5)<9)continue;
    const light=Math.sin(i*21+j*47)*.039+.89;
    plaza.quad([i,-.023,j],[i+.988,-.023,j],[i+.988,-.023,j+.988],[i,-.023,j+.988],
      Math.abs(j+.5)<11?0xcfaba0:0xb79487,light);
  }
  plaza.box(0,-.12,0,44,.18,38,0x90716e);
  plaza.mount(root,'Atrium polished stone');
  for(const end of [false,true])for(const s of [-1,1]){
    const d=end?15.6:9.65, span=end?18:22, w=span/3;
    const bank=fanBank(root,end?'x':'z',d*s);
    bank.rotation.y=end?-s*Math.PI/2:s>0?Math.PI:0;
    const p=new Paint(),glass=new Paint(),signs=new Paint();
    const back=end?-21.8:-18, entry=!end&&s<0;
    for(const y of [0,4.2]){
      for(let j=0;j<6;j++){
        const x=(j-2.5)*w,k=(j+(end?2:0)+(s>0?3:0)+(y?4:0))%8;
        const u=k%2*.5,v=Math.floor(k/2)*448/2048;
        signs.skin([x-w/2,y,back],[x+w/2,y,back],[x+w/2,y+3.7,back],[x-w/2,y+3.7,back],u+.002,v+.001,u+.498,v+.217);
        glass.quad([x-w*.48,y+.05,back+.5],[x+w*.48,y+.05,back+.5],
          [x+w*.48,y+2.96,back+.5],[x-w*.48,y+2.96,back+.5],k%2?0x4b5159:0x503344);
        for(let n=-2;n<=2;n++){
          const a=x+n*w/5;
          p.box(a,y+1.48,back+.46,.057,2.96,.085,charcoal);
          if(n===0 || (k%3!==0 && (k%2?n<0:n>0)))continue;
          p.box(a+.49,y+.25,back+.22,.73,.49,.39,cream);
          const c=[0xeabc73,0xd66557,0x75a69b,0x673e55][(n+k+2)%4];
          if(k%3===2){
            for(let b=0;b<4;b++){
              p.box(a+.49,y+.84+b*.48,back+.23,.83,.056,.38,lamp);
              p.box(a+.46,y+.94+b*.48,back+.23,.45,.13,.19,c);
              p.box(a+.59,y+1.04+b*.48,back+.23,.21,.09,.18,c);
            }
          }else{
            p.post(a+.49,back+.28,y+.49,y+1.22,.033,steel);
            p.box(a+.49,y+1.52,back+.25,.46,.72,.29,c);
            p.box(a+.49,y+1.73,back+.25,.7,.26,.27,c);
            p.post(a+.49,back+.27,y+1.9,y+2.19,.13,cream);
          }
        }
        p.box(x,y+3,back+.41,w,.092,.16,gold);
        p.box(x,y+.055,back+.5,w,.11,.08,charcoal);
        for(const s of [-1,1])p.box(x+s*.103,y+1.17,back+.58,.04,.71,.08,lamp);
        p.box(x,y+3.78,back+.38,w,.18,.88,cream);
        p.box(x-w/2,y+1.94,back+.4,.26,3.9,.75,cream);
      }
    }
    const edge=entry?-d-6:-d-2.5;
    p.box(0,3.93,(edge+back)*.5,span*2,.53,edge-back,cream);
    p.box(0,3.74,edge,span*2,.082,.07,gold);
    for(let i=-span;i<span;i++){
      if(entry&&Math.abs(i+.5)<4&&Math.abs(i+.5)>1)continue;
      glass.quad([i,4.2,edge],[i+1,4.2,edge],[i+1,5.24,edge],[i,5.24,edge],0x9cd7d8);
      p.box(i,4.74,edge,.049,1.08,.067,steel);
      p.box(i+.5,5.25,edge,1,.069,.079,gold);
      if(i%2===0)p.box(i,3.654,edge-1,.43,.035,.37,lamp);
      if(Math.abs(i)<(end?11:16) && (i*11+s)%5!==0)
        addFan(bank,i%2?'park-crowd':'block-crowd',(i+40+(s+1)*2)%10,i+.47,4.2,edge-.54,0,1.67+.12*Math.sin(i),.85,i%3===0);
    }
    for(const sign of [-1,1]){
      for(const a of [6.9,13.5]){
        const x=a*sign;
        p.box(x,4.24,edge-.81,.48,8.48,.53,cream);
        for(const h of [.16,3.56,4.39,8.18])p.box(x,h,edge-.81,.59,.16,.64,gold);
      }
      garden(p,sign*(end?6.7:10.5),0,-d-.63,3.23);
      garden(p,sign*5.7,4.2,edge-1.21,2.38);
      for(let i=0;i<(end?6:8);i++){
        const x=sign*(3.66+i*1.01),z=-d-1.5-.32*Math.cos(i*7);
        if(entry&&i<3)continue;
        addFan(bank,i%2?'block-crowd':'park-crowd',(i+4+sign*2)%10,x,0,z,0,1.7+.11*Math.cos(x),.92,i%2===1);
        p.post(x,z,-.022,-.019,.34,0x906c63,0);
      }
    }
    if(entry){
      for(const sign of [-1,1]){
        escalator(p,glass,sign*2.69,-d);
        p.box(sign*5.43,.21,-d-.8,3.08,.45,1.55,cream);
        for(let i=0;i<5;i++)garden(p,sign*(4.25+.53*i),.13,-d-.87+.25*Math.sin(i),.76);
      }
      p.box(0,1.24,-d-.32,1.71,2.48,.24,steel);
      signs.skin([-.78,.13,-d-.19],[.78,.13,-d-.19],[.78,2.39,-d-.19],[-.78,2.39,-d-.19],0,.875,.0878,1);
    }
    p.box(0,8.33,back,span*2,.48,1.3,cream);
    p.quad([-span,8.51,back],[span,8.51,back],[span,11,edge+4],[-span,11,edge+4],0x72cde7);
    for(let x=-span;x<=span;x+=2)p.rod([x,8.5,back],[x,11,edge+4],.083,cream);
    p.mount(bank,'Atrium shops and escalators');
    signs.mount(bank,'Atrium tenant fronts',map);
    glass.mount(bank,'Atrium balustrades',undefined,true);
    const rail=bank.children.at(-1)! as Mesh;
    (rail.material as MeshBasicMaterial).opacity=.26;
  }
}
