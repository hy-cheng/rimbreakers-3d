import {
  AdditiveBlending, BackSide, CanvasTexture, Color, CylinderGeometry, Group, Mesh, MeshBasicMaterial,
  type Object3D, SRGBColorSpace, Sprite, SpriteMaterial,
} from 'three';
import { Facades } from './facades';

// A continuous twilight panorama behind the real seating and lighting rigs.
// Keep the two skyline layers on one atlas to avoid thousands of window draws.
function twilight(root:Object3D) {
  const canvas=document.createElement('canvas');
  const w=canvas.width=4096, h=canvas.height=1024;
  const c=canvas.getContext('2d')!;
  let seed=98173;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  const sky=c.createLinearGradient(0,0,0,h);
  ['#080d32','#142673','#3b54b5','#a17ac6','#ff9eb0','#563f83','#2e2b58','#14182f']
    .forEach((color,i)=>sky.addColorStop([0,.24,.4,.49,.54,.6,.7,1][i],color));
  c.fillStyle=sky;
  c.fillRect(0,0,w,h);
  for(let i=0;i<155;i++){
    const x=rand()*w,y=312+rand()*240;
    c.fillStyle=y>480?'#ffc5c531':'#50498c44';
    for(let j=0;j<14;j++){
      c.beginPath();
      c.ellipse(x+rand()*138,y+rand()*9,9+rand()*46,1+rand()*5,-.045,0,Math.PI*2);
      c.fill();
    }
  }
  for(const far of [true,false]){
    for(let x=-8;x<w;){
      const span=22+Math.floor(rand()*43), y=Math.floor((far?527:558)-rand()**2*(far?84:94));
      c.fillStyle=far?'#565184':rand()<.5?'#212643':'#303453';
      c.fillRect(x,y,span,h-y);
      c.fillRect(x+5,y-5,span*.44,6);
      c.fillRect(x+9,y-14,1,12);
      c.fillStyle='#191e3d77';
      c.fillRect(x,y,span*.24,h-y);
      const warm=rand()<.46;
      for(let row=y+4;row<690;row+=6){
        const busy=rand()*.65;
        for(let u=x+2;u<x+span-3;u+=4){
          c.fillStyle=rand()<busy ? warm?'#ffe4ba':'#afd9ff' : '#111838';
          c.globalAlpha=far ? .34 : .45+.54*rand();
          c.fillRect(u,row,3,3);
        }
      }
      c.globalAlpha=1;
      c.fillStyle='#ff657e';
      c.fillRect(x+9,y-15,1.5,1.5);
      x+=span+Math.floor(rand()*9);
    }
  }
  const map=new CanvasTexture(canvas);
  map.colorSpace=SRGBColorSpace;
  const city=new Mesh(new CylinderGeometry(84,84,128,128,1,true),
    new MeshBasicMaterial({map,side:BackSide,toneMapped:false}));
  city.name='Floodlight Park skyline';
  city.position.y=7;
  root.add(city);
}

export function parkTunnel(root:Object3D,width:number,height:number,z:number) {
  const arch=new Facades();
  for(const s of [-1,1]){
    const x=s*(width/2+.13);
    arch.block(x,height/2,z+.04,.26,height,.18,0x363350);
    arch.block(x,height/2,z+.14,.052,height,.03,0xb0d6ff);
    for(let i=0;i<4;i++) arch.block(x,.23+i*.19,z+.16,.17,.078,.04,0xffc376);
  }
  arch.block(0,height+.16,z+.05,width+.53,.34,.24,0x292041);
  arch.block(0,height+.28,z+.19,width+.47,.048,.05,0xe1caff);
  arch.mount(root,'Park tunnel illuminated reveal');
}

export function parkShell(root:Object3D,accent?:Color) {
  twilight(root);
  const frame=new Facades();
  const lens=document.createElement('canvas');
  lens.width=lens.height=128;
  const c=lens.getContext('2d')!;
  const halo=c.createRadialGradient(64,64,0,64,64,64);
  halo.addColorStop(0,'#ffffffdd');
  halo.addColorStop(.22,'#d6dcff80');
  halo.addColorStop(.53,'#a2b9ff2b');
  halo.addColorStop(1,'#acbbff00');
  c.fillStyle=halo;
  c.fillRect(0,0,128,128);
  const glow=new SpriteMaterial({map:new CanvasTexture(lens),blending:AdditiveBlending,transparent:true,depthWrite:false,toneMapped:false});
  for(const sx of [-1,1])for(const sz of [-1,1]){
    const rig=new Group();
    rig.name='Corner floodlight';
    rig.position.set(21.7*sx,-4.9,13.2*sz);
    rig.rotation.y=Math.atan2(-20.7*sx,-15.8*sz);
    root.add(rig);
    const tower=new Facades();
    for(const s of [-1,1]){
      tower.block(.36*s,7,0,.13,14,.16,0x747592);
      for(let i=0;i<13;i++) tower.block(0,i+.55,0,.8,.046,.1,0x9895a9);
    }
    tower.block(0,12.63,0,4.2,.16,1.16,0x777992);
    tower.block(0,13.8,0,4,2.1,.22,0x303551);
    for(let i=-3;i<=3;i++)for(let j=-1;j<=1;j++){
      tower.block(i*.54,13.8+j*.61,.19,.49,.55,.26,0x9faacc);
      tower.block(i*.54,13.8+j*.61,.34,.39,.45,.06,0xffffff,2.6);
    }
    tower.mount(rig,'Seven by three lamp bank');
    const flare=new Sprite(glow);
    flare.position.set(0,13.8,.55);
    flare.scale.set(11,8,1);
    rig.add(flare);
  }
  const trim=accent?.getHex()??0x8358c9;
  for(const s of [-1,1]){
    frame.block(0,2,s*25,34,4,.32,0x1e1931);
    frame.block(0,4,s*24.8,34,.16,.2,trim);
  }
  frame.mount(root,'Outer concourse');
}
