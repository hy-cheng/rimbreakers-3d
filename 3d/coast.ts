import { Concrete, dryConcrete } from './coastConcrete';
import { lowerTown } from './lowerTown';
import { harbourWater } from './coastWater';
import { horizonFog } from './venueFog';
import { district } from './coastDistrict';
import { CanvasTexture, SRGBColorSpace, type MeshBasicMaterial, type Object3D } from 'three';
import type { Artwork } from './arenaFans';
import { Paint, type Point } from './platformMesh';
import { quartier } from './quartier';
import { blocs } from './blocs';
import { palmCove } from './palmCove';
import { undertow } from './undertow';

const districts = { quartier, blocs, palmcove: palmCove, undertow };

// Model the inner harbour so the boats, wake and sea wall separate as the
// camera tracks. Only the opposite shore is painted on the distant cylinder.
export function buildCoast(root:Object3D, art:Artwork, id:keyof typeof districts) {
  const y = id === 'undertow' ? -1.65 : id === 'blocs' ? -6 : -12;
  const finish=dryConcrete();
  const horizon = new Paint(), coast = new Paint(), quay = new Concrete(finish);
  const offset = {quartier:.055, blocs:.004, palmcove:.148, undertow:.05}[id];
  const rim = (i:number,h:number):Point => {
    const a = Math.PI*i/64+offset;
    return [125*Math.sin(a),y+h,-125*Math.cos(a)];
  };
  // Only the harbour-facing arc contains downtown. Keep the lower ridge
  // on the other three arcs so the tower cluster never repeats on a turn.
  const ridge=new Paint();
  for(let i=-64;i<64;++i) {
    const u = (n:number) => 1-Math.abs((n+80)%64-32)/32;
    const arc=i>=-16 && i<16?horizon:ridge;
    // Extend the clear upper sky beyond the top of a low sideline view.
    arc.skin(rim(i,50),rim(i+1,50),rim(i+1,129),rim(i,129),u(i),0,u(i+1),.012);
    arc.skin(rim(i,-1),rim(i+1,-1),rim(i+1,50),rim(i,50),u(i),.012,u(i+1),.786);
  }
  const shore=(mat:MeshBasicMaterial)=>{
    if(id==='undertow') mat.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <fog_fragment>',horizonFog(.213,.44));
    };
  };
  ridge.mount(root,'Outer bay hills',art.get('coast-ridge')!,false,shore);
  horizon.mount(root,'Mediterranean skyline',art.get('coast-bay')!,false,shore);
  let seed=737;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  harbourWater(root,y);
  district(root,id,y,art.get('coast-walls')!,finish);
  const inland=id!=='undertow';
  if(inland)lowerTown(root,id,y,art.get('lower-town')!,finish);
  const channel=(z:number)=>inland?z*.46-64:z;
  for(const [x,z,s] of [[-9,-63,1],[32,-81,.68],[-54,-78,.61],[62,-52,.48]]){
    const boat=new Paint();
    boat.box(0,.48,0,10,1,2.7,0x254f82);
    boat.box(0,1,0,10.2,.37,2.8,0xfff6dd);
    for(let j=0;j<2;j++){
      boat.box(-.4,1.5+j*.8,0,8-j*2,.8,2.25,0xfffdf2);
      for(let k=-4+j;k<=3-j;k++)boat.box(k*.89,1.56+j*.8,0,.74,.46,2.28,0x396593);
      boat.box(-.4,1.9+j*.8,0,8.4-j*2,.1,2.55,0xe6e7de);
    }
    boat.box(-2,3,0,1,.87,1,0xe45734);
    boat.post(1,0,2.7,4,.06,0xf3e9dc);
    boat.box(1,3.74,0,.92,.14,.15,0xf3e9dc);
    for(const sign of [-1,1]){
      boat.quad([5,.07,sign*1.36],[6.7,1.2,0],[5,1.2,sign*1.36],[5,.07,sign*1.36],0xe7eff8);
      boat.rod([-4,.06,sign],[-15,.06,sign*3],.27,0x91d8dc,.05);
    }
    boat.mount(root,'Coastal shuttle');
    const mesh=root.children.at(-1)!;
    mesh.scale.setScalar(s);
    mesh.position.set(x,y,channel(z));
    mesh.rotation.y=x*.029;
  }
  // Small sail craft break up the scale between the quay and the ferry lane.
  for(const [x,position,h] of [[4,-76,5],[-23,-57,3.3],[49,-62,4.8],[38,-54,3.5],[-58,-49,5.5],[1,-93,5]]){
    const z=channel(position);
    coast.box(x,y+.22,z,h*.77,.37,h*.22,0xece0c3);
    coast.post(x,z,y+.4,y+h,.038,0x485464);
    for(const s of [-1,1]){
      const tip=x+h*s*.29;
      coast.quad([x,y+.64,z],[tip,y+.75,z],[x,y+h*(s>0?.98:.81),z],[x,y+.64,z],
        s>0?0xfff9ef:0xa3cfe3);
    }
    for(let k=0;k<15;k++)coast.box(x+rand()*2-1,y+.05,z+rand()*4,.66,.016,.08,0x79b5d5);
  }
  coast.mount(root,'Sails in the channel');
  quay.box(0,y/2-.02,0,40,-y,28,0x94847b);
  quay.mount(root,'Quay foundation');
  const canvas=document.createElement('canvas');
  canvas.width=2048;canvas.height=1434;
  const c=canvas.getContext('2d')!;
  c.scale(51.2,1434/28);
  c.translate(20,14);
  c.fillStyle='#82786d';
  c.fillRect(-20,-14,40,28);
  for(let j=-14;j<14;j++)for(let i=-11;i<10;i++){
    const x=i*2+(j&1);
    c.fillStyle=['#b5a693','#ac9c89','#ad9e8d','#b8a695'][Math.floor(rand()*4)];
    c.fillRect(x,j,1.985,.984);
    c.fillStyle='#fffdda55';c.fillRect(x,j,1.98,.018);
    for(let k=0;k<96;k++){
      c.fillStyle=k%2?'#f7eada40':'#4d433738';
      c.fillRect(x+rand()*2,j+rand(),rand()*.068,.02);
    }
  }
  for(const sign of [-1,1]){
    for(const side of [true,false]){
      c.save();
      if(!side)c.rotate(Math.PI/2);
      c.scale(1,sign);
      const line=side?9:14.6;
      const shade=c.createLinearGradient(0,line,0,line+4.4);
      shade.addColorStop(0,'#28304a00');shade.addColorStop(.38,'#27203660');shade.addColorStop(1,'#18203a9c');
      c.fillStyle=shade;c.fillRect(-20,line,40,6);
      c.fillStyle='#42364365';c.fillRect(-20,line,40,.09);
      c.restore();
    }
  }
  c.save();
  c.globalCompositeOperation='multiply';
  c.globalAlpha=.78;
  for(let x=-20;x<20;x+=8)for(let z=-14;z<14;z+=4)c.drawImage(finish.image,x,z,8,4);
  c.restore();
  // A border along the pavement stays in frame when the near wall
  // is cut away for broadcast. Use materials from each neighbourhood.
  const tile = {
    quartier:['#aa6e53','#e6b683','#765346','#d59867'],
    palmcove:['#408583','#f1cd9a','#4a6c84','#f8dfae'],
    blocs:['#b79e89','#ab8f79','#846957','#dac7a8'],
    undertow:['#d7a54c','#534e49','#514f4b','#55514d'],
  }[id];
  for(const s of [-1,1]){
    c.save();
    c.scale(1,s);
    for(let i=-36;i<36;i++){
      const x=i*.4;
      c.fillStyle=tile[id==='undertow'?(i%4===0?0:1):Math.floor(rand()*4)];
      c.fillRect(x,9.58,.385,.28);
      if(id==='palmcove'||id==='quartier'){
        c.fillStyle='#f9e6c9aa';
        c.beginPath();c.moveTo(x+.03,9.72);c.lineTo(x+.19,9.61);
        c.lineTo(x+.35,9.72);c.lineTo(x+.19,9.83);c.fill();
      }
      c.fillStyle='#332f3940';
      c.fillRect(x,9.87,.4,.049);
    }
    // Sun and shade from the structures outside each sideline.
    c.fillStyle='#17233b30';
    if(id==='undertow'){
      for(let i=-16;i<=16;i+=3)c.fillRect(i,9,.07,2.1);
      c.fillRect(-16,10.33,32,.082);
    }else{
      for(let k=0;k<8;k++){
        const x=rand()*30-15;
        c.beginPath();c.moveTo(x,11);c.lineTo(x+1,9.12);
        c.lineTo(x+2.86,9.12);c.lineTo(x+2.3,11);c.fill();
      }
    }
    c.restore();
  }
  // Joints, drainage grates, patched concrete and windblown leaves.
  for(const sign of [-1,1]){
    for(let i=-3;i<=3;i++){
      c.fillStyle='#5c554d';c.fillRect(i*4- .44,sign*9.26-.16,.88,.32);
      c.fillStyle='#27283a';
      for(let k=0;k<14;k++)c.fillRect(i*4-.4+k*.06,sign*9.26-.11,.037,.22);
    }
    for(let i=0;i<340;i++){
      const x=rand()*33-16.5,z=sign*(9.12+rand()**2*4);
      c.fillStyle=['#584636','#745e43','#b59253','#716a43'][i%4];
      c.beginPath();c.ellipse(x,z,.024+rand()*.07,.025,rand()*3,0,Math.PI*2);c.fill();
    }
  }
  const map=new CanvasTexture(canvas);map.colorSpace=SRGBColorSpace;
  const pavement=new Paint();
  pavement.skin([-20,-.017,14],[20,-.017,14],[20,-.017,-14],[-20,-.017,-14],0,0,1,1);
  pavement.mount(root,'Salt-stained paving',map);
  districts[id](root,art,finish);
}
