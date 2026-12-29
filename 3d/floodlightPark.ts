import {
  AdditiveBlending, BackSide, CanvasTexture, Color, CylinderGeometry, Group, Mesh, MeshBasicMaterial,
  type Object3D, Sprite, SpriteMaterial,
} from 'three';
import { Facades } from './facades';
import type { Artwork } from './arenaFans';
import { Paint } from './platformMesh';
import { foliage, summerLeaves } from './summerLeaves';
import { scenicMap } from './scenicMap';

// Each end looks over a different district. Fold the two panoramas back
// along the upper decks so a possession turn never exposes a hard edge.
function twilight(root:Object3D,art:Artwork) {
  for(const [i,name] of (['floodlight-east','floodlight-west'] as const).entries()){
    const map=art.get(name)!;
    const material=new MeshBasicMaterial({map,side:BackSide,toneMapped:false});
    for(const side of [-1,0,1]){
      const span=side===0?Math.PI/2:Math.PI/4;
      const center=Math.PI*(.5+i+side*.375);
      const surface=new CylinderGeometry(120,120,33,64,1,true,center-span/2,span);
      const uv=surface.getAttribute('uv');
      for(let j=0;j<uv.count;j++){
        const u=uv.getX(j);
        uv.setX(j,side===0?1-u:side<0 ? .5+u*.5 : u*.5);
      }
      const city=new Mesh(surface,material);
      city.name='Floodlight Park skyline';
      // Hide the elevated foreground of the distant paintings behind the street.
      city.position.y=i===0?13.2:15.7;
      root.add(city);
    }
  }

  // Rooftops between the bleachers and downtown move independently of
  // the horizon. One atlas carries four different elevations and their returns.
  let seed=72613;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  const skins=scenicMap(2048,1024,c=>{
    for(let style=0;style<4;style++){
      const x=style*512;
      const sky=c.createLinearGradient(0,0,0,1024);
      sky.addColorStop(0,['#535787','#56394a','#855566','#455784'][style]);
      sky.addColorStop(.38,['#1d2847','#30243a','#33243b','#20253e'][style]);
      sky.addColorStop(1,'#14162c');
      c.fillStyle=sky;c.fillRect(x,0,512,1024);
      for(let row=0;row<20;row++){
        const y=row*51, occupancy=.16+rand()*.48;
        c.fillStyle='#11162b';c.fillRect(x,y,512,5);
        for(let j=0;j<16;j++){
          const a=x+j*32, inset=[2,7,5,1][style];
          const on=rand()<occupancy;
          c.fillStyle=on?['#ffba74','#fff2cc','#bed6ff','#e99764'][Math.floor(rand()*4)]:'#121934';
          c.fillRect(a+inset,y+8,32-2*inset,33);
          c.fillStyle=on?'#492b4588':'#abaedd28';
          c.fillRect(a+inset,y+9,32-2*inset,rand()*24);
          c.fillStyle='#171932';c.fillRect(a+16,y+8,2,34);
          if(on) c.fillRect(a+4,y+35-rand()*6,13,7);
          if(style===1 || style===2){
            c.fillStyle='#9990a3';c.fillRect(a+inset-2,y+41,36-2*inset,2);
            c.fillStyle='#252237';c.fillRect(a+inset,y+20,32-2*inset,2);
          }
        }
      }
    }
  });
  const glass=new Facades(), trim=new Facades();
  function block(x:number,z:number,w:number,d:number,top:number,style:number){
    const a=x-w/2,b=x+w/2,f=z-d/2,g=z+d/2,low=top-w*2;
    // Larger bays on the nearer blocks keep their windows at street scale.
    const span=Math.min(1,w/11);
    const uv:[number,number,number,number]=[(style+.002)/4,0,(style+span-.002)/4,span];
    glass.quad([a,low,f],[a,low,g],[a,top,g],[a,top,f],0xffe4ee,1,uv);
    glass.quad([b,low,g],[b,low,f],[b,top,f],[b,top,g],0xc9d9ff,1,uv);
    glass.quad([a,low,g],[b,low,g],[b,top,g],[a,top,g],0xa590cb,.66,uv);
    glass.quad([b,low,f],[a,low,f],[a,top,f],[b,top,f],0x9796c8,.72,uv);
    trim.block(x,top,z,w+.16,.19,d+.16,0x373651);
    trim.block(x,top+.14,z,w+.07,.095,d+.07,0x9890a4);
    trim.block(x,top+.53,z-d*.16,w*.55,.84,d*.36,0x272943);
    for(let i=0;i<3;i++){
      trim.block(x,top+.29+i*.28,z-d*.16,w*.57,.057,d*.39,0x67617a);
      trim.block(x+w*.23,top+.35,z+i*.6,.72,.62,.44,0x454560);
    }
    if(style===2 && Math.abs(x)>30){
      const face=x-Math.sign(x)*(w/2+.23);
      for(let i=1;i<5;i++){
        const y=top-i*1.1;
        trim.block(face,y,z,d*.07,.09,d*.52,0x655372);
        trim.block(face-Math.sign(x)*.24,y+.4,z,.04,.05,d*.52,0x988199);
        for(let j=-3;j<=3;j++) trim.block(face-Math.sign(x)*.24,y+.2,z+d*j*.084,.03,.4,.029,0x272037);
      }
    }
    if(style===1 || style===3){
      trim.block(x,top+1.66,z,.052,2.3,.052,0x393853);
      trim.block(x,top+2.83,z,.115,.13,.115,0xff595b,2);
    }
  }
  // The park sits between two street walls. Keep the nearby eaves above
  // the Action eye (6.35 m), with a sightline up the avenue at each end.
  block(53,-23,10,8,14,0);
  block(42,-12,8,7,9.2,1);
  block(68,19,11,8,11.5,2);
  block(48,25,10,8,15,3);
  block(-45,-19,10,7,11.8,2);
  block(-63,-32,12,8,15,1);
  block(-58,13,10,7,10.6,0);
  block(-43,22,8,6,13,3);
  for(const s of [-1,1])for(let j=-3;j<=3;j++){
    block(j*11,s*(45+rand()*15),7+rand()*4,7,12+rand()*9,(j+4)%4);
  }
  for(const s of [-1,1]){
    for(let i=-5;i<=5;i++){
      if(i!==0) block(s*(33+rand()*3),i*7.5,5.5,7.1,6.6+rand()*2.2,(i+5+(s>0?2:0))%4);
      if(Math.abs(i)<4) block(i*8,s*34,7.9,7,8+rand()*3,(i+4)%4);
    }
    trim.block(s*34,-5,0,16,.16,88,0x1c1b31);
    trim.block(0,-5,s*34,58,.16,16,0x1c1b31);
  }
  const trees=new Paint();
  for(const s of [-1,1]){
    for(const z of s>0 ? [-18,-13,-6,4,13,16] : [-19,-11,-8,5,8,18]){
      const x=s*(27+rand()*2), y=3.95+rand()*1.7;
      trim.block(x,y/2,z,.26,y,.23,0x291e31);
      for(let i=0;i<7;i++){
        const a=i*2.4;
        foliage(trees,x+Math.cos(a),y+rand()*1.5,z+Math.sin(a)*1.36,.88+rand()*.7,.14,rand);
      }
    }
  }
  const leaves=summerLeaves(rand);
  trees.mount(root,'Floodlight Park street trees',leaves);
  glass.mount(root,'Park district apartments and offices',skins);
  trim.mount(root,'Park rooftop plant, parapets and warning beacons');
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

export function parkShell(root:Object3D,accent?:Color,art?:Artwork) {
  if(art) twilight(root,art);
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
