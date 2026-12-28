import { Concrete } from './coastConcrete';
import { spall } from './streetWear';
import { chainLink } from './chainLink';
import { CanvasTexture, SRGBColorSpace, Mesh, PlaneGeometry, type Object3D } from 'three';
import { Paint, type Point } from './platformMesh';
import { addFan, fanBank, type Artwork } from './arenaFans';
const iron=0x303441,rust=0x985d42,cement=0xb6a698;

export function undertow(root:Object3D,art:Artwork,cast:CanvasTexture){
  const map=plaster(art), stains=new Paint();
  const bank=fanBank(root,'z',-10), p=new Paint(), murals=new Paint();
  const slab=new Concrete(cast),concrete=new Paint(), stone=new Paint();
  const at=(x:number,y:number,d:number):Point=>[x,y,-17.4-.008*x*x-.21*x+d];
  for(let x=-64;x<64;x+=2){
    for(const d of [-4.5,-2.25,0,2.25,4.5]){
      const a=at(x,8.5,d), b=at(x+2,8.5,d);
      slab.quad(a,b,at(x+2,9.42,d),at(x,9.42,d),0x675a53);
      slab.quad(a,b,at(x+2,8.5,d+.46),at(x,8.5,d+.46),0x393337);
      p.rod(at(x,8.6,d+.57),at(x+2,8.6,d+.57),.065,0x49434a);
    }
    for(const y of [9.4,9.97])slab.quad(at(x,y,-5),at(x+2,y,-5),at(x+2,y,5),at(x,y,5),y<9.5?0x514845:0x686570);
    for(const s of [-5,5]){
      slab.quad(at(x,9.38,s),at(x+2,9.38,s),at(x+2,10.26,s),at(x,10.26,s),cement);
      p.rod(at(x,9.5,s),at(x+2,9.5,s),.062,0x655859);
      p.rod(at(x,10.22,s),at(x,11,s),.045,iron);
      for(const y of [10.55,10.98])p.rod(at(x,y,s),at(x+2,y,s),.04,iron);
      if(x%16===0){
        p.rod(at(x,10,s),at(x,14,s),.083,iron,.045);
        p.rod(at(x,14,s),at(x,14.25,s*.67),.045,iron);
        p.box(...at(x,14.24,s*.67),.35,.14,.82,0x616575);
      }
    }
  }
  for(let i=-4;i<=4;i++){
    const x=i*14+3,z=at(x,0,0)[2];
    footing(concrete,stone,x,z,i);
    p.box(x,.392,z,3.94,.024,5.03,0x716659);
    slab.box(x,2.25,z,3.7,5.4,4.8,cement);
    for(const s of [-1,1]){
      const u0=i%2?.502:.752;
      stains.skin([x-1.85,4.94,z+s*2.4],[x+1.85,4.94,z+s*2.4],[x+2.65,8,z+s*4.6],[x-2.65,8,z+s*4.6],
        u0,.67,u0+.246,.997,.82);
      const face=x+s*1.859;
      murals.skin([face,-.42,z-2.4],[face,-.42,z+2.4],[face,4.95,z+2.4],[face,4.95,z-2.4],
        i%2?.44:.01,0,i%2?.99:.56,1,.69);
      // Narrow strips keep formwork lines straight across the flare.
      const cap=(t:number,v:number):Point=>[x+s*(1.85+.8*v),4.94+3.06*v,z+(2*t-1)*(2.4+2.2*v)];
      for(let j=0;j<12;j++){
        const a=j/12,b=(j+1)/12;
        concrete.skin(cap(a,0),cap(b,0),cap(b,1),cap(a,1),a,0,b,.62,.52);
      }
      const f=z+s*2.41,u=i===0?.295:i%2===0?.58:0;
      murals.skin([x-1.85,-.42,f],[x+1.85,-.42,f],[x+1.85,4.95,f],[x-1.85,4.95,f],u,0,u+.42,1);
      slab.box(x,8.24,z+s*2.3,5.4,.54,4.61,0x776961);
      p.post(x-1.96,z+s*1.91,-.4,5.2,.11,rust);
      for(let j=0;j<5;j++)p.post(x-1.96,z+s*1.91,j,j+.08,.14,iron);
    }
  }
  for(let x=-20;x<20;x+=8){
    concrete.skin([x,-1.7,-14.01],[x+8,-1.7,-14.01],[x+8,-.021,-14.01],[x,-.021,-14.01],0,0,1,1,.68);
  }
  concrete.mount(bank,'Undertow · weathered marine concrete',marineConcrete());
  stone.mount(bank,'Undertow · riprap');
  stains.mount(bank,'Salt and runoff on the pier caps',map);
  slab.mount(bank,'Undertow concrete deck and beams');
  p.mount(bank,'Undertow · curved motorway, girders and drainpipes');
  murals.mount(bank,'Undertow · painted piers',art.get('undertow-mural')!);
  for(const across of [true,false])for(const s of [-1,1]){
    const depth=s*(across?16.2:10.8),end=across?10.8:16.2;
    const group=fanBank(root,across?'x':'z',depth);
    const barriers=new Concrete(cast),steel=new Paint(), paint=new Paint();
    const point=(u:number,y:number,d=0):Point=>across?[depth+d,y,u]:[u,y,depth+d];
    const n=across?8:12;
    const mesh=new Mesh(new PlaneGeometry(end*2,2.7),chainLink());
    mesh.position.set(...point(0,1.79));
    if(across)mesh.rotation.y=Math.PI/2;
    mesh.renderOrder=3;
    group.add(mesh);
    for(let i=0;i<n;i++){
      const a=-end+i*2.7,b=a+2.7;
      steel.rod(point(a,0),point(a,3.24),.051,iron);
      steel.rod(point(a,.4),point(a,.54),.077,rust);
      for(const y of [1,2,3])steel.rod(point(a,y),point(a,y+.05),.064,0x787676);
      for(const h of [.46,3.14])steel.rod(point(a,h),point(b,h),.043,iron);
      barriers.box(...point((a+b)/2,.21),across?.34:2.69,.46,across?2.69:.34,cement);
      const start=(i*7%11)*.044;
      if((i+1)%4===0 || i===0 || i===5){
        barriers.box(...point((a+b)/2,.74),across?.33:2.69,.62,across?2.69:.33,cement);
        paint.skin(point(a,.41,-s*.18),point(b,.41,-s*.18),point(b,1.05,-s*.18),point(a,1.05,-s*.18),start,.756,start+.55,.91);
      }
      paint.skin(point(a,0,-s*.175),point(b,0,-s*.175),point(b,.42,-s*.175),point(a,.42,-s*.175),start,.91,start+.55,.995);
      if(i%3===0)steel.rod(point(a,.48),point(b,3.12),.024,iron);
      if(i%3!==1||Math.abs(a)<2)continue;
      for(let j=0;j<3;j++){
        const [x,y,z]=point(a+.46+j*.84,-.01,-s*(.57+j%2*.2));
        steel.post(x,z,-.015,-.011,.32,0x756458,0);
        addFan(group,j===1?'park-crowd':'block-crowd',(i*3+j+3+s)%10,x,y,z,Math.atan2(-x,-z),1.71+j*.06,.88,j===2);
      }
    }
    paint.mount(group,'Tagged kick plates',art.get('coast-walls')!);
    barriers.mount(group,'Undertow concrete barriers');
    steel.mount(group,'Galvanised gate frames');
  }
  port(root,cast);
  boatyard(root,map,cast);
}

// One continuous pour texture. The dry upper portion doubles as the soffit
// and coping, while faces exposed to the tide use the full salt gradient.
function marineConcrete(){
  const sheet=document.createElement('canvas');
  sheet.width=1024;sheet.height=512;
  const c=sheet.getContext('2d')!;
  let seed=317;
  const roll=()=> (seed=seed*16807%2147483647)/2147483647;
  c.fillStyle='#afa699';c.fillRect(0,0,1024,512);
  spall(c,1024,512,827);
  for(let j=0;j<8;j++){
    const x=j*128;
    c.fillStyle=j%3?'#473f3610':'#f3ebdc15';c.fillRect(x,0,128,512);
    c.fillStyle='#4a423b86';c.fillRect(x,0,2,512);
    c.fillStyle='#ffeec984';c.fillRect(x+2,0,1,512);
    for(const u of [x+17,x+111])for(const y of [46,224]){
      c.fillStyle='#eadfc8';c.fillRect(u,y+2,5,6);
      c.fillStyle='#50473f';c.fillRect(u,y,5,6);
    }
  }
  for(let i=0;i<125;i++){
    const x=roll()*1024,h=30+roll()**2*440,w=3+roll()*35;
    const drip=c.createLinearGradient(0,0,0,h);
    drip.addColorStop(0,i%4?'#3b343047':'#91492458');drip.addColorStop(1,'#47342900');
    c.fillStyle=drip;
    for(let j=0;j<10;j++)c.fillRect(x+roll()*w,0,1+roll()*w*.23,h);
  }
  const tide=c.createLinearGradient(0,0,0,512);
  tide.addColorStop(0,'#33292355');tide.addColorStop(.14,'#524a4100');
  tide.addColorStop(.46,'#59453920');tide.addColorStop(.68,'#424535be');tide.addColorStop(.9,'#222d2ef0');
  c.fillStyle=tide;c.fillRect(0,0,1024,512);
  for(let i=0;i<18000;i++){
    c.fillStyle=i%3?'#302b2545':'#fff7db65';
    c.fillRect(roll()*1024,roll()*512,1+roll()*3,1+roll()*5);
  }
  const map=new CanvasTexture(sheet);
  map.colorSpace=SRGBColorSpace;map.anisotropy=4;
  return map;
}

function footing(c:Paint,stone:Paint,x:number,z:number,index:number){
  const top=.38;
  for(const s of [-1,1]){
    const a=x+s*2.65,b=z+s*3.5;
    const u=.04*((index+5+s)%5);
    c.skin([a,-1.9,z-3.5],[a,-1.9,z+3.5],[a,top,z+3.5],[a,top,z-3.5],u,0,u+.83,1,s<0?.87:.62);
    c.skin([x-2.65,-1.9,b],[x+2.65,-1.9,b],[x+2.65,top,b],[x-2.65,top,b],u,0,u+.65,1,s<0?.69:.91);
  }
  c.skin([x-2.65,top,z-3.5],[x+2.65,top,z-3.5],[x+2.65,top,z+3.5],[x-2.65,top,z+3.5],0,.31,1,.52,1.32);

  // Stagger courses of split stone around the rectangular pile cap.
  // Larger, darker blocks at the toe break the harbour surface.
  let seed=9157+index*313;
  const r=()=> (seed=seed*16807%2147483647)/2147483647;
  const near=Math.abs(index)<=2,rows=near?7:4;
  const rim=(angle:number,t:number,y:number):Point=>{
    const round=(v:number)=>Math.sign(v)*Math.abs(v)**.64;
    return [x+round(Math.cos(angle))*(2.73+t*2.42),y,z+round(Math.sin(angle))*(3.58+t*2.42)];
  };
  // Dark compacted bedding shows in the gaps between loose stones.
  for(let i=0;i<32;i++){
    const a=i*Math.PI/16,b=(i+1)*Math.PI/16;
    stone.quad(rim(a,-.15,-.48),rim(b,-.15,-.48),rim(b,1.04,-1.89),rim(a,1.04,-1.89),0x484441);
  }
  for(let j=0;j<rows;j++){
    const t=j/(rows-1),n=Math.round((near?68:32)+t*15);
    for(let k=0;k<n;k++){
      const angle=(k+r()*.55+j*.5)*Math.PI*2/n;
      const center=rim(angle,t+r()*.11,-.41-1.29*t+r()*.15);
      splitStone(stone,r,center,(near?.29:.52)*(.83+r()*.47+t*.26),1-.61*t**3);
    }
  }
}

const limestone=[0xa59888,0x888687,0xc1b7a5,0x928b81,0xb5aca0,0x797777];
function splitStone(p:Paint,r:()=>number,[x,y,z]:Point,size:number,light:number){
  const color=limestone[Math.floor(r()*limestone.length)];
  const turn=r()*Math.PI,base:Point[]=[],face:Point[]=[];
  for(let i=0;i<4;i++){
    const a=turn+i*Math.PI/2+r()*.46,dx=Math.cos(a)*size,dz=Math.sin(a)*size;
    const cut=.38+r()*.64;
    base.push([x+dx*1.32,y-size*1.18,z+dz*1.32]);
    face.push([x+dx*cut,y+Math.min(size*.78,.24)*r(),z+dz*cut]);
  }
  p.quad(face[0],face[1],face[2],face[3],color,light*(.86+r()*.55));
  for(let i=0;i<4;i++){
    const b=(i+1)%4;
    p.quad(base[i],base[b],face[b],face[i],color,light*(.22+r()*.59));
  }
}

function port(root:Object3D,cast:CanvasTexture){
  const p=new Paint();
  let seed=421;
  const r=()=> (seed=seed*16807%2147483647)/2147483647;
  for(let i=-60;i<=60;i++){
    const x=i*.88,z=-29+Math.sin(i*.38)*.54;
    splitStone(p,r,[x,-.48+r()*.61,z],1.08+r()*.48,1);
    splitStone(p,r,[x,-1+r()*.31,z+1.12],.85+r()*.45,.74);
  }
  const dock=new Concrete(cast);
  dock.box(-41,-.98,-44,44,2,23,0x706562);
  dock.mount(root,'Cargo quay concrete');
  for(const x of [-47,-30]){
    const blue=0x35698a;
    for(const s of [-1,1]){
      for(const d of [-1,1])p.rod([x+3*s,0,-42+2*d],[x+s,11,-42+d],.29,blue);
      p.rod([x,10,-42+s],[x+9,16,-42+s],.21,blue);
      p.rod([x-4,10,-42+s],[x+9,16,-42+s],.12,blue);
      p.rod([x+9,16,-42+s],[x+9,5,-42+s],.03,iron);
    }
    p.box(x,10,-42,9,.77,3,blue);
    p.box(x-3,11,-42,2,1.28,2.6,0xffcc67);
    p.box(x+9,5,-42,1,.51,2.4,rust);
  }
  p.mount(root,'Breakwater and cargo cranes');
}

// Paint several individual footprints into a single map. The shaded plaster,
// ghost lettering and salt line sit behind the dimensional workshop fittings.
function plaster(art:Artwork){
  const sheet=document.createElement('canvas');
  sheet.width=2048;sheet.height=1152;
  const c=sheet.getContext('2d')!;
  let seed=991;
  const roll=()=> (seed=seed*16807%2147483647)/2147483647;
  const labels=['FILETS','M\u00c9CANIQUE','QUAI 13','LES DARSES','HANGAR 5','LA CRI\u00c9E','GLACE','NAVAL','P\u00caCHE','ATELIER 9'];
  for(let k=0;k<12;k++){
    c.save();
    c.translate(512*(k%4),384*Math.floor(k/4));
    c.beginPath();c.rect(0,0,512,384);c.clip();
    c.fillStyle=['#e3b688','#fde6bf','#d6b68b','#c9b195','#bf7056','#e6bf90','#e9e0c7','#adb7b6','#ffebbe','#e9af76','#ac9984','#a8917e'][k];
    c.fillRect(0,0,512,384);
    spall(c,512,384,739+k*93);
    const wall=art.get('coast-walls')!.image as HTMLImageElement;
    c.drawImage(wall,wall.width*((k%4)*.158),wall.height*.753,wall.width*.52,wall.height*.241,0,207,512,177);
    const grad=c.createLinearGradient(0,0,0,384);
    grad.addColorStop(0,'#1a152699');grad.addColorStop(.23,'#24233303');
    grad.addColorStop(.65,'#44364109');grad.addColorStop(1,'#2b223577');
    c.fillStyle=grad;c.fillRect(0,0,512,384);
    for(let i=0;i<53;i++){
      c.fillStyle=i%3?'#4a2d2517':'#ffefd21b';
      c.fillRect(roll()*512,0,1+roll()*9,45+roll()*255);
    }
    if(k<10){
      c.fillStyle=k%2?'#21506b':'#632f29';
      c.textAlign='center';c.font='900 39px sans-serif';
      c.fillText(labels[k],256,78,389);
      c.fillRect(82,87,348,4);
      c.fillStyle=k%3?'#3e5157':'#894734';
      c.fillRect(0,316,512,68);
      c.fillRect(0,302,512,7);
      c.font='bold 44px sans-serif';c.fillText(String(k+11),462,240);
    } else {
      for(let i=0;i<=4;i++){
        c.fillStyle='#604d3e66';
        c.fillRect(i*128,0,2,384);
        c.fillRect(0,i*96,512,2);
        for(let j=0;j<4;j++){
          c.fillRect(i*128+14,j*96+8,4,5);
          c.fillRect(i*128-15,j*96+8,4,5);
        }
      }
    }
    for(let i=0;i<520;i++){
      const x=roll()*512,y=i%2?384-roll()**2*215:roll()*384;
      c.fillStyle=i%3?'#3925252b':'#ffe9c477';
      for(let j=0;j<9;j++)c.fillRect(x+roll()*15,y+roll()*8,roll()*4,roll()*6);
    }
    c.restore();
  }
  const map=new CanvasTexture(sheet);
  map.colorSpace=SRGBColorSpace;map.anisotropy=4;
  return map;
}

function workshop(p:Paint,slab:Concrete,wall:Paint,x:number,k:number){
  const h=[5.2,6.6,4.85,5.7,6.3,5,6,5.3,4.9,6.4][k];
  const shell=[0xcc997b,0xf5dfbe,0xcab592,0xb4977a][k%4];
  const trim=[0x1f536f,0x9f4330,0xc18a38,0x465464,0x798a96][k%5];
  const u=k%4/4,v=Math.floor(k/4)/3;
  slab.box(x,h/2,-4,7.57,h,8,shell);
  wall.skin([x-3.79,0,.01],[x+3.79,0,.01],[x+3.79,h,.01],[x-3.79,h,.01],
    u+.002,v+.003,u+.248,v+.33);
  p.box(x,h,-4,7.63,.22,9,k%3?rust:iron);
  p.box(x,h-.16,.04,7.5,.19,.11,0x7e6353);
  p.post(x-3.45,.18,0,h,.086,iron);
  for(const y of [.2,2,4])p.post(x-3.45,.18,y,y+.11,.116,0x72685e);
  if(k%2){
    // Pole, VHF aerial and a header tank above the stepped roofs.
    p.post(x+2,-2,h,h+2.3,.059,iron);
    for(let j=0;j<4;j++)p.box(x+2,h+1.5+j*.24,-2,1.41-.23*j,.04,.06,iron);
    p.post(x-1,-2,h,h+1.23,.64,0x8e8a80);
    p.post(x-1,-2,h+1.23,h+1.43,.68,0x6e6965,.01);
  }
  if(h>=5.65){
    for(let j=-2;j<=2;j++){
      p.box(x+j*1.12,h*.64,.09,1.03,.77,.13,0xeddebe);
      for(const s of [-1,1])p.box(x+j*1.12+s*.23,h*.64,.18,.43,.64,.06,
        (k+j+s)%3?0x35495a:0x6c8897);
    }
  }
  p.box(x,1.61,.075,4.95,3.22,.12,0x262730);
  if(k===1||k===5||k===8){
    // Open-fronted repair shop with timber racks, paint tins and work lamp.
    for(const y of [.46,1.27,2.16]){
      p.box(x,y,.39,4.3,.094,.39,0x916343);
      for(let i=0;i<9;i++){
        const a=x-1.87+i*.46;
        const b=y+.22+.12*Math.sin(5*i+y);
        p.post(a,.39,y+.05,b,.15,[0xc6ac68,0x596477,0x974c36][i%3]);
        p.post(a,.39,b,b+.04,.16,0xcecebc);
      }
    }
    p.box(x,.5,1.07,4.91,.96,.74,trim);
    p.box(x,1.04,1.07,5.11,.1,.84,0xd6ae81);
    p.box(x,2.93,.61,2.4,.074,.17,0xffedba);
    for(let i=0;i<12;i++){
      const a=x-2.88+i*.48;
      p.quad([a,3.28,.17],[a+.48,3.28,.17],[a+.48,2.8,1.86],[a,2.8,1.86],i%2?trim:0xeee5cc);
      p.box(a+.24,2.71,1.86,.48,.19,.05,i%2?trim:0xeee5cc);
    }
  }else if(k%2===0){
    for(let j=0;j<24;j++)p.box(x,.07+j*.133,.23,4.79,.119,.082,trim);
    for(let j=0;j<2;j++)p.box(x,1.1+j*.23,.287,4.77,.118,.03,0xdbc294);
  }else{
    for(const s of [-1,1]){
      for(let j=0;j<11;j++)p.box(x+s*(.14+j*.216),1.61,.17,.202,3.13,.12,trim);
      p.rod([x+s*.12,.16,.26],[x+s*2.34,3.1,.26],.095,0x614934);
      for(const y of [.19,2.98])p.box(x+s*1.2,y,.25,2.28,.16,.11,0x775043);
    }
  }
  for(const s of [-1,1])p.box(x+s*2.5,1.64,.16,.12,3.3,.22,iron);
  p.box(x,3.26,.24,5.18,.155,.41,iron);
}

// Weathered paint for the trawler on trestles at the open end of the yard.
function hullPaint(){
  const sheet=document.createElement('canvas');
  sheet.width=1024;sheet.height=256;
  const c=sheet.getContext('2d')!;
  let seed=793;
  const r=()=> (seed=seed*16807%2147483647)/2147483647;
  const paint=c.createLinearGradient(0,0,0,256);
  paint.addColorStop(0,'#799099');paint.addColorStop(.68,'#3b6370');paint.addColorStop(1,'#243d46');
  c.fillStyle=paint;c.fillRect(0,0,1024,256);
  c.fillStyle='#d6c6a7';c.fillRect(0,16,1024,36);
  c.fillStyle='#985443';c.fillRect(0,182,1024,74);
  c.fillStyle='#393a38';c.fillRect(0,0,1024,16);
  spall(c,1024,256,617);
  for(let y=16;y<256;y+=21){
    c.fillStyle='#271b1688';c.fillRect(0,y,1024,2);
    c.fillStyle='#ffedcd55';c.fillRect(0,y+2,1024,1);
    for(let x=24;x<1024;x+=97){
      c.fillStyle='#472f24a3';c.fillRect(x,y+7,3,4);
      c.fillStyle='#7b371d52';c.fillRect(x,y+10,2,r()*29);
    }
  }
  // Flaking along the plank edges exposes primer and bare timber.
  for(let i=0;i<240;i++){
    const x=r()*1024,y=i%3?16+21*Math.floor(r()*11):r()*256,w=3+r()**3*52;
    for(let j=0;j<24;j++){
      c.fillStyle=j<12?'#e4cda9ac':j<19?'#77503ecc':'#493428bd';
      c.fillRect(x+r()*w,y+(r()-.5)*(j<12?16:9),1+r()*8,1+r()*4);
    }
  }
  const map=new CanvasTexture(sheet);
  map.colorSpace=SRGBColorSpace;map.anisotropy=4;
  return map;
}

function slipway(p:Paint,paint:Paint){
  for(const x of [-3,2]){
    for(const s of [-1,1])p.rod([x,0,-2+s*1.79],[x,1.4,-2+s*.86],.12,iron);
    p.box(x,.62,-2,.39,.22,3.04,0xa47c56);
  }
  const hull=(i:number,s:number,t:number):Point=>{
    const u=i/12,d=1-u**4;
    return [-5+10*u+t*u**4,.59+t*1.65+.53*u**5,-2+s*d*(.66+.94*t)];
  };
  for(const s of [-1,1])for(let i=0;i<12;i++){
    // Divide the flared bow so the painted stripes follow the planks.
    for(let j=0;j<6;j++){
      const a=j/6,b=(j+1)/6;
      paint.skin(hull(i,s,a),hull(i+1,s,a),hull(i+1,s,b),hull(i,s,b),i/12,1-b,(i+1)/12,1-a,.74+.26*a);
    }
    p.quad(hull(i,s,1),hull(i+1,s,1),hull(i+1,0,1),hull(i,0,1),0xb4865e);
  }
  paint.skin(hull(0,-1,0),hull(0,1,0),hull(0,1,1),hull(0,-1,1),.3,0,.56,1,.76);
  p.box(.42,3.2,-2,2.8,2,2.16,0xc7b89d);
  for(const x of [-.45,.43,1.31])p.box(x,3.61,-2,.78,.81,2.23,0x314654);
  p.box(.42,4.24,-2,3.24,.16,2.54,0x874d40);
  p.post(-1.32,-2,2.1,6.97,.091,iron,.054);
  p.box(-1.32,6.44,-2,2.58,.084,.11,0xddd3b8);
  p.rod([-4.97,2.24,-2],[-1.32,6.57,-2],.031,iron);
  p.rod([5.81,2.7,-2],[-1.32,6.57,-2],.031,iron);
  for(let j=0;j<16;j++){
    const point=(a:number):Point=>[.38+.38*Math.cos(a),2.73+.38*Math.sin(a),-.84];
    p.rod(point(j*Math.PI/8),point((j+1)*Math.PI/8),.091,j%4?0xea542c:0xf2f2df);
  }
}

function boatyard(root:Object3D, map:CanvasTexture,cast:CanvasTexture) {
  for(const side of [-1,0,1]){
    const group=fanBank(root,side?'x':'z',side?side*16:11);
    group.position.set(side*19,0,side?0:14);
    group.rotation.y=side?-side*Math.PI/2:Math.PI;
    const slab=new Concrete(cast),p=new Paint(),wall=new Paint();
    slab.box(0,-.9,-5,41,1.76,12,0x8d8275);
    if(side===1){
      const boat=new Paint(),hull=new Paint();
      slipway(boat,hull);
      boat.mount(group,'Trawler on trestles');
      group.children.at(-1)!.position.x=-3.4;
      hull.mount(group,'Trawler · peeling hull paint',hullPaint());
      group.children.at(-1)!.position.x=-3.4;
    }
    for(let i=-1;i<=2;i++){
      if(side===1&&i<1)continue;
      const x=i*7.6,k=4*(side+1)+i+(side===1?-1:1);
      workshop(p,slab,wall,x,k);
      if(k%2===0)for(let j=0;j<4;j++){
        const a=x+2.8-(j%2)*.96,b=Math.floor(j/2)*.63;
        p.box(a,b+.31,1.3,.91,.61,1.12,0x855232);
        for(let t=0;t<4;t++)p.box(a,b+.08+t*.15,1.88,.91,.123,.04,0xc28b52);
        for(const d of [-.38,.38])p.box(a+d,b+.31,1.92,.06,.63,.05,iron);
      }
      if(k%3!==1){
        p.post(x-2.82,1.29,0,1,.31,0x9f4334);
        for(const y of [.23,.69,.96])p.post(x-2.82,1.29,y,y+.052,.33,iron);
        p.post(x-2.82,1.29,1,1.01,.31,0x785345,0);
      }
    }
    slab.mount(group,'Undertow concrete boatyard');
    wall.mount(group,'Weathered marine trades',map);
    p.mount(group,'Port repair shops and lobster crates');
  }
}
