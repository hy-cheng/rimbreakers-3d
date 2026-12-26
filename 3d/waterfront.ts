import { CanvasTexture, DoubleSide, Mesh, MeshBasicMaterial, type Object3D,
  PlaneGeometry, RepeatWrapping, SRGBColorSpace, Vector3 } from 'three';
import { Facades } from './facades';
import { courtsideSection } from './courtside';
import { addFan, type Artwork } from './arenaFans';

type Point = [number, number, number];
type Roll = () => number;
const iron = 0x192038, white = 0xffffff, tau = Math.PI * 2;

function paper(w:number,h:number) {
  const canvas = document.createElement('canvas');
  canvas.width=w;
  canvas.height=h;
  return canvas.getContext('2d')!;
}

function texture(c:CanvasRenderingContext2D) {
  const map = new CanvasTexture(c.canvas);
  map.colorSpace=SRGBColorSpace;
  map.anisotropy=4;
  return map;
}

class District extends Facades {
  pipe(a:Point,b:Point,r:number,color=iron,tip=r) {
    const axis=new Vector3(...b).sub(new Vector3(...a)).normalize();
    const u=new Vector3(0,0,1);
    if(Math.abs(axis.z)>.9) u.set(1,0,0);
    u.cross(axis).normalize();
    const v=axis.clone().cross(u);
    const edge=(p:Point,k:number,size:number):Point=>{
      const t=k*tau/6;
      return new Vector3(...p).addScaledVector(u,Math.cos(t)*size)
        .addScaledVector(v,Math.sin(t)*size).toArray();
    };
    for(let i=0;i<6;i++) this.quad(edge(a,i,r),edge(b,i,tip),edge(b,i+1,tip),
      edge(a,i+1,r),color,[.65,.42,.79,1,1.95,1.16][i]);
  }
}

function sky(root:Object3D,roll:Roll) {
  const c=paper(2048,512), gradient=c.createLinearGradient(0,0,0,512);
  for(const [i,color] of ['#243780','#4968c8','#927cdc','#ea91cc','#ffb6b3','#ae83ca'].entries())
    gradient.addColorStop([0,.45,.64,.78,.88,1][i],color);
  c.fillStyle=gradient;
  c.fillRect(0,0,2048,512);
  for(let n=0;n<96;n++){
    const x=roll()*2048,y=215+roll()*263;
    for(let j=0;j<35;j++){
      const dx=roll()*170;
      c.fillStyle=j%3?'#ffc8dc20':'#574ba627';
      // Continue each brushstroke across the horizontal texture wrap.
      const u=(x+dx)%c.canvas.width,v=y+roll()*13-dx*.12;
      const radius=3+roll()*64,height=.4+roll()*3;
      for(const cx of [u,u-c.canvas.width,u+c.canvas.width]){
        if(cx+radius<0 || cx-radius>c.canvas.width) continue;
        c.beginPath();
        c.ellipse(cx,v,radius,height,-.11,0,tau);
        c.fill();
      }
    }
  }
  const horizon=new Facades();
  const edge=(i:number,y:number):Point=>[154*Math.cos(tau*i/48),y,154*Math.sin(tau*i/48)];
  for(let i=0;i<48;i++){
    horizon.quad(edge(i,-9),edge(i+1,-9),edge(i+1,56),edge(i,56),white,1,
      [i%16/16,0,(i%16+1)/16,1]);
    // Close the sky above the wide lens using the texture's zenith colour.
    horizon.quad(edge(i,56),edge(i+1,56),[0,112,0],[0,112,0],white,1,[0,0,0,0]);
  }
  const clouds=texture(c);
  clouds.wrapS=RepeatWrapping;
  horizon.mount(root,'Waterfront · mauve cirrus',clouds);
  return c.canvas;
}

// Unroll the two ends and the seaward side onto one opaque panorama.
// Along the strip, u=24 and u=136 are the basket axes. Both painted
// waterlines meet the same rose horizon, below the promenade coping.
function skyline(root:Object3D,art:Artwork,clouds:HTMLCanvasElement) {
  const c=paper(4096,512);
  c.scale(25.6,25.6);
  const city=art.get('waterfront-backdrop')!.image as HTMLImageElement;
  const station=art.get('waterfront-terminal')!.image as HTMLImageElement;
  c.drawImage(clouds,0,0,2048,450,0,0,160,16);
  const sea=c.createLinearGradient(0,16,0,17.07);
  sea.addColorStop(0,'#946ec3');
  sea.addColorStop(.2,'#5668b8');
  sea.addColorStop(1,'#3654a1');
  c.fillStyle=sea;
  c.fillRect(0,16,160,4);
  // Keep distant ripples independent of the promenade's planting seed.
  let seed=485;
  const ripple=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  for(let i=0;i<3600;i++){
    c.fillStyle=i%2?'#ef96d941':'#abdfff41';
    c.fillRect(ripple()*160,16+ripple()*1.07,.04+ripple()*.39,.02+ripple()*.024);
  }

  // Blend the sky on the source canvas, keeping the quay and glass
  // opaque. Only the upper clouds dissolve into the surrounding sky.
  function paint(img:HTMLImageElement,u:number,w:number,h:number,line:number,reverse:boolean) {
    const layer=paper(1280,384);
    layer.drawImage(img,0,0,1280,384);
    layer.globalCompositeOperation='destination-in';
    const side=layer.createLinearGradient(reverse?0:1280,0,reverse?1280:0,0);
    side.addColorStop(0,'transparent');
    side.addColorStop(reverse?.046:.155,'black');
    layer.fillStyle=side;
    layer.fillRect(0,0,1280,384);
    const top=layer.createLinearGradient(0,0,0,reverse?31:12);
    top.addColorStop(0,'transparent');
    top.addColorStop(1,'black');
    layer.fillStyle=top;
    layer.fillRect(0,0,1280,384);
    // Hand off the painted reflections to the bay before the surface
    // reaches the strip. Preserve the full height of the ferry quay.
    if(!reverse){
      const reflection=layer.createLinearGradient(0,line*384,0,(line+1/h)*384);
      reflection.addColorStop(0,'black');
      reflection.addColorStop(1,'transparent');
      layer.fillStyle=reflection;
      layer.fillRect(0,0,1280,384);
    }
    c.drawImage(layer.canvas,u,16-line*h,w,h);
  }
  paint(city,0,48,13,.844,false);
  paint(station,121,39,9.25,.777,true);
  freightPier(c);
  c.globalCompositeOperation='destination-in';
  const upper=c.createLinearGradient(0,3,0,10);
  upper.addColorStop(0,'transparent');
  upper.addColorStop(1,'black');
  c.fillStyle=upper;
  c.fillRect(0,0,160,20);
  const strip=new Facades();
  function span(a:number,b:number,x:number,z:number,endX:number,endZ:number) {
    strip.quad([x,-4.25,z],[endX,-4.25,endZ],[endX,15.75,endZ],[x,15.75,z],
      white,1,[a/160,0,b/160,1]);
  }
  // Round the distant headland beyond the quay. A right-angled return
  // makes the horizon climb to a sharp point on angled views of the port.
  span(0,42,24,-24,24,18);
  let x=24,z=18;
  for(let i=1;i<=28;i++){
    const t=i*Math.PI/56;
    const xx=10+14*Math.cos(t),zz=18+14*Math.sin(t);
    span(41+i,42+i,x,z,xx,zz);
    x=xx;
    z=zz;
  }
  span(70,104,10,32,-24,32);
  span(104,160,-24,32,-24,-24);
  const horizon=strip.mount(root,'Waterfront · continuous ferry, bay and glass spire panorama',texture(c));
  horizon.material.transparent=true;
  horizon.material.forceSinglePass=true;
  horizon.renderOrder=-1;
}

// In panorama coordinates the promenade ends at u=36.5. Carry the city
// quay beyond that point, narrowing to the waterline as the pier recedes.
function freightPier(c:CanvasRenderingContext2D) {
  c.save();
  c.translate(34,16);
  const line=(color:string,w:number,...pts:number[])=>{
    c.strokeStyle=color;
    c.lineWidth=w;
    c.beginPath();
    c.moveTo(pts[0],pts[1]);
    for(let i=2;i<pts.length;i+=2) c.lineTo(pts[i],pts[i+1]);
    c.stroke();
  };
  const rect=(color:string,x:number,y:number,w:number,h:number)=>{
    c.fillStyle=color;
    c.fillRect(x,y,w,h);
  };
  function gantry(x:number,y:number,k:number,steel:string,light:string){
    c.save();
    c.translate(x,y);
    c.scale(k,k);
    // Two splayed portal legs, cantilevered boom and cable stays.
    for(const a of [-.41,.41]){
      line(steel,.115,a*1.7,0,a,-1.51,a,-2.46);
      line(light,.036,a*1.7+.05,0,a+.05,-1.5,a+.05,-2.46);
      line(steel,.047,a*1.7,0,-a,-1.26);
    }
    line(steel,.09,-.41,-2.44,0,-3.13,.41,-2.44);
    for(const i of [-1.16,1.26,2.4]) line(steel,.037,0,-3.12,i,-1.58);
    rect(steel,-1.2,-1.65,3.65,.18);
    rect(light,-1.2,-1.68,3.65,.05);
    rect(steel,-1.12,-1.86,.55,.27);
    rect(steel,.84,-1.48,.27,.2);
    rect('#ffe4c5',.92,-1.45,.15,.07);
    rect('#ff847f',-.05,-3.23,.1,.1);
    for(const i of [1.71,1.98]) line(steel,.035,i,-1.47,i,-.81);
    rect(steel,1.64,-.86,.42,.09);
    c.restore();
  }
  const colors=['#995873','#564b7c','#385583','#b8676a','#53629b'];
  // Steps in the apron keep the land physically connected to the quay.
  for(let i=4;i>=0;i--){
    const u=i*3.68,y=.36-i*.093,k=1-i*.124;
    const steel=['#362f57','#433964','#514574','#695386','#875c8f'][i];
    rect(steel,u,y-.18,3.77,.21+.15*k);
    rect('#efa59a',u,y-.19,3.77,.04);
    for(let j=0;j<9;j++){
      const x=u+j*.425;
      rect('#26294c',x,y-.13,.07,.22*k);
      if(j%3===1) rect('#ffe0bb',x,y-.09,.095,.054);
      const rows=1+(i*7+j*5+j*j)%3;
      for(let row=0;row<rows;row++){
        const top=y-.18-(row+1)*.156*k;
        rect(colors[(j+row+i)%5],x,top,.416,.155*k);
        rect(steel,x,top,.095,.155*k);
        rect('#f2b39c',x,top,.407,.022*k);
      }
    }
    if(i!==1) gantry(u+1.21,y-.18,k,steel,'#e29094');
    if(i===2) gantry(u+3.05,y-.18,.68,steel,'#df929c');
    const mast=u+2.44;
    line(steel,.043,mast,y-.18,mast,y-.18-1.09*k);
    rect('#ffdeba',mast-.12,y-.18-1.09*k,.24,.064);
  }
  c.restore();
}

function harbour(root:Object3D,roll:Roll) {
  const water=new Facades();
  const c=paper(2048,1024);
  const gradient=c.createLinearGradient(0,0,0,1024);
  gradient.addColorStop(0,'#3654a1');
  gradient.addColorStop(.55,'#5265b5');
  gradient.addColorStop(.78,'#4264ae');
  gradient.addColorStop(.91,'#2e69ae');
  gradient.addColorStop(1,'#173b75');
  c.fillStyle=gradient;
  c.fillRect(0,0,2048,1024);
  // Scatter the change in wave direction across the bay. Sampling the
  // stroke index leaves the shared random sequence for the trees intact.
  const broadside=(x:number,i:number)=>Math.abs(x-1024)>290+410*(i*.618034%1);
  for(let n=0;n<38000;n++){
    const x=roll()*2048,y=roll()*1024;
    c.fillStyle=['#abdfff60','#13295769','#ef96d961','#39509d88'][n%4];
    // The view downcourt sees waves broadside along Z. Turn the
    // highlights at either headland to keep the crests level.
    const length=.6+roll()*19,width=.7+roll()*2.4;
    if(broadside(x,n)) c.fillRect(x,y,width,length);
    else c.fillRect(x,y,length,width);
  }
  for(let j=0;j<3100;j++){
    const x=roll()*2048,y=788+roll()*220;
    const sheen=Math.sin(x*.026+y*.035);
    if(sheen<.18) continue;
    c.fillStyle=j%3?'#fe94cd73':'#ffd0ac8a';
    const length=roll()*19;
    if(broadside(x,j)) c.fillRect(x,(y-788)*4.5,sheen*1.27,length);
    else c.fillRect(x,(y-788)*4.5,length,sheen*1.27);
  }
  const haze=c.createLinearGradient(0,0,0,320);
  haze.addColorStop(0,'#3654a1');
  haze.addColorStop(1,'#3654a100');
  c.fillStyle=haze;
  c.fillRect(0,0,2048,320);
  for(const s of [-1,1]){
    const edge=1024+s*1024;
    const mist=c.createLinearGradient(edge,0,edge-s*260,0);
    mist.addColorStop(0,'#3654a1');
    mist.addColorStop(1,'#3654a100');
    c.fillStyle=mist;
    c.fillRect(edge,0,-s*260,1024);
  }
  // Preserve the original planting and paving stream after removing the
  // two hull reflections (1,050 strokes with four random samples each).
  for(let i=0;i<8400;i++) roll();
  water.quad([-24,-1.32,12.5],[24,-1.32,12.5],[24,-1.32,32],[-24,-1.32,32],white,1,[0,0,1,1]);
  water.mount(root,'Waterfront · harbour',texture(c));
}

function promenade(root:Object3D,roll:Roll) {
  const c=paper(3072,1536);
  c.fillStyle='#474562';
  c.fillRect(0,0,3072,1536);
  for(let j=0;j<96;j++) for(let i=-1;i<81;i++){
    const x=i*38+(j%2)*19,y=j*16;
    c.fillStyle=['#806f83','#756b83','#7d748c','#86778a'][Math.floor(roll()*4)];
    c.fillRect(x,y,37,15);
    c.fillStyle='#ffe4d92e';
    c.fillRect(x,y,37,1);
  }
  for(let i=0;i<36000;i++){
    c.fillStyle=i%2?'#fff3d622':'#18133330';
    c.fillRect(roll()*3072,roll()*1536,roll()*4,roll()*2);
  }
  c.translate(1536,1002.6667);
  c.scale(3072/68,1536/36);
  function pool(x:number,z:number,w:number,d:number,color:string){
    c.save();
    c.translate(x,z);
    c.scale(w,d);
    const g=c.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,color);
    g.addColorStop(1,'transparent');
    c.fillStyle=g;
    c.fillRect(-1,-1,2,2);
    c.restore();
  }
  for(const s of [-1,1]){
    for(let x=-21;x<=21;x+=1) pool(x,s*9.65,1.48,.94,'#1517339c');
    for(let z=-12;z<=12;z++) pool(s*15.32,z,1.48,1.25,'#15193594');
    for(const x of [-9,9]) pool(x,s*9.75,3,2,'#ffcca4ac');
  }
  for(let x=-20;x<=20;x+=4) pool(x,11.86,1.25,1.56,'#ffcb8df5');
  for(let x=-29;x<=29;x++){
    pool(x,-17.96,2.1,2.8,'#201a388c');
    pool(x,-11.9,1.32,1.35,'#15173398');
    if(x%2===0) pool(x,-16.37,1.89,2.79,'#ffae768c');
  }
  for(const x of [-18,-11,-5,2,9,16]){
    pool(x,-13.63,3.37,2.07,'#171733de');
    pool(x+1.15,-12.98,1.65,1.78,'#ffd294cd');
  }
  for(let x=-21;x<=21;x+=5.3) pool(x,-15.04,1.64,.83,'#151336c9');
  for(const s of [-1,1]){
    for(let z=-11;z<=11;z++) pool(s*18.44,z,2.38,1.95,'#161832ab');
    for(const z of [-8,-4,4,8]) pool(s*17.21,z,1.49,1.62,'#ffca90e3');
  }
  const ground=new Facades();
  ground.quad([-34,-.026,12.5],[34,-.026,12.5],[34,-.026,-23.5],[-34,-.026,-23.5],white,1,[0,0,1,1]);
  ground.mount(root,'Waterfront · pavers and pools of lamplight',texture(c));
  const pier=new District();
  pier.block(0,-.73,-12.5,48,1.4,50,0x39364d);
  pier.block(0,-.22,12.36,46,.41,.31,0xa698aa);
  pier.mount(root,'Waterfront · granite seawall');
}

function leaves(roll:Roll) {
  const c=paper(512,512);
  for(let i=0;i<3400;i++){
    const a=roll()*tau,r=Math.sqrt(roll())*224;
    const x=256+r*Math.cos(a),y=256+r*Math.sin(a);
    c.save();
    c.translate(x,y);
    c.rotate(a+roll()*2-1);
    c.scale(.4+roll()*.7,.4+roll()*.7);
    c.beginPath();
    c.moveTo(-19,0);
    c.quadraticCurveTo(1,-17,23,0);
    c.quadraticCurveTo(-1,19,-19,0);
    c.fillStyle=['#172337','#1d3845','#236052','#497a4d','#84a74b','#bece68'][
      Math.max(0,Math.min(5,Math.floor((512-y)/132+roll()*3-1.6)))];
    c.fill();
    c.fillStyle='#111d3663';
    c.fillRect(-18,0,33,2);
    c.restore();
  }
  return texture(c);
}

function garden(p:District,b:Facades,x:number,z:number,r:number,roll:Roll) {
  const trunk:Point=[x,1.9*r,z];
  p.pipe([x,0,z],trunk,.17*r,0x483548,.106*r);
  for(let i=0;i<7;i++){
    const angle=i*2.4,dx=Math.cos(angle)*r,dz=Math.sin(angle)*r;
    const y=(2.52+roll()*.86)*r;
    const fork:Point=[x+dx*.62,y*.81,z+dz*.62];
    p.pipe([x,(1.18+.1*i)*r,z],fork,.092*r,0x443043,.056*r);
    p.pipe(fork,[x+dx,y,z+dz],.06*r,0x674958,.019*r);
    for(let j=0;j<6;j++){
      const a=roll()*tau,w=(.54+roll()*.58)*r,u=Math.sin(a)*w,v=Math.cos(a)*w;
      const xx=x+dx+(roll()-.5)*r,zz=z+dz+(roll()-.5)*r,h=y+(roll()-.5)*r;
      b.quad([xx-u,h-w*.65,zz-v],[xx+u,h-w*.65,zz+v],
        [xx+u,h+w*.72,zz+v],[xx-u,h+w*.72,zz-v],white,.58+roll()*.88,[0,0,1,1]);
    }
  }
}

function meshWire(){
  const c=paper(256,256);
  c.strokeStyle='#0e162b';
  c.lineWidth=7;
  for(let i=-1;i<=1;i++) for(const s of [-1,1]){
    c.beginPath();
    c.moveTo(i*256,0);
    c.lineTo((i+s)*256,256);
    c.stroke();
  }
  const map=texture(c);
  map.wrapS=map.wrapT=RepeatWrapping;
  return new MeshBasicMaterial({map,transparent:true,opacity:.76,depthWrite:false,
    side:DoubleSide,toneMapped:false,forceSinglePass:true});
}

function enclosure(group:Object3D,p:District,across:boolean,s:number,wire:MeshBasicMaterial) {
  const half=across?9.07:14.63,offset=s*(across?14.63:9.07),bays=across?6:10;
  const at=(u:number,y:number):Point=>across?[offset,y,u]:[u,y,offset];
  const h=2.56;
  const plane=new PlaneGeometry(half*2,h);
  const uv=plane.getAttribute('uv');
  for(let i=0;i<uv.count;i++) uv.setXY(i,uv.getX(i)*half*11,uv.getY(i)*11);
  const chain=new Mesh(plane,wire);
  chain.name='Waterfront · black chain link';
  chain.position.set(...at(0,h/2));
  if(across) chain.rotation.y=Math.PI/2;
  group.add(chain);
  for(let i=across?1:0;i<=bays-(across?1:0);i++){
    const u=half*(i*2/bays-1);
    p.pipe(at(u,0),at(u,h+.065),.052);
    p.pipe(at(u,0),at(u,.134),.083);
    p.pipe(at(u,h+.065),at(u,h+.139),.078,0x31364a,.028);
    for(const y of [.12,1.08,h-.05]) p.pipe(at(u,y),at(u,y+.037),.068,0x505062);
  }
  for(const y of [.06,h]) p.pipe(at(-half,y),at(half,y),.037);
}

// Keep all the contact shadows in the same cutaway section as their fans.
function footfall() {
  const c=paper(128,128);
  const g=c.createRadialGradient(64,64,0,64,64,64);
  g.addColorStop(0,'#10132aeb');
  g.addColorStop(.38,'#111631a6');
  g.addColorStop(1,'#16182a00');
  c.fillStyle=g;
  c.fillRect(0,0,128,128);
  return texture(c);
}

function standing(group:Object3D,across:boolean,s:number,shade:CanvasTexture) {
  // Independent seeds keep crowd changes from reshuffling the trees.
  let seed=31973+(across?1937:0)+s*9323;
  const roll=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  const shadows=new Facades(),recent:number[]=[];
  const yaw=across?-s*Math.PI/2:s>0?Math.PI:0;
  function place(u:number,back:boolean) {
    const v=s*((across?14.63:9.07)+(back?.99+roll()*.42:.29+roll()*.17));
    const x=across?v:u,z=across?u:v;
    let id:number;
    do { id=Math.floor(20*roll()); } while(recent.includes(id));
    recent.push(id);
    if(recent.length>14) recent.shift();
    const high=id>=10 && [0,4,6,8].includes(id%10);
    const height=(high?1.9:1.61)+roll()*.23;
    addFan(group,id<10?'park-crowd':'block-crowd',id%10,x,-.025,z,
      yaw+(roll()-.5)*.38,height,back?.78:.94,roll()<.5,back?0xd1dcff:0xffefee);
    const dx=across?.36:.51,dz=across?.51:.36,y=-.019;
    shadows.quad([x-dx,y,z+dz],[x+dx,y,z+dz],[x+dx,y,z-dz],[x-dx,y,z-dz],
      white,1,[0,0,1,1]);
  }
  // Leave a passage behind the hoop support and gaps around the four lights.
  const spans=across?[[-8.46,-1.42],[1.42,8.46]]:[[-14.04,-9.53],[-8.42,8.42],[9.53,14.04]];
  for(const [lo,hi] of spans){
    let u=lo+roll()*.21;
    while(u<=hi){
      const n=2+Math.floor(roll()*5);
      for(let j=0;j<n && u<=hi;j++){
        place(u,false);
        if(roll()<.37 && u+.42<hi) place(u+.32+roll()*.1,true);
        u+=.71+roll()*.14;
      }
      u+=.18+roll()*.36;
    }
  }
  const mesh=shadows.mount(group,'Waterfront ? crowd contact shadows',shade);
  mesh.material.transparent=true;
  mesh.material.depthWrite=false;
  mesh.material.forceSinglePass=true;
}

function lantern(p:District,x:number,s:number) {
  const z=s*9.38;
  p.pipe([x,0,z],[x,.29,z],.133);
  p.pipe([x,.29,z],[x,4.46,z],.079,iron,.048);
  let a:Point=[x,4.46,z];
  for(let i=1;i<=6;i++){
    const angle=i*tau/24;
    const b:Point=[x,4.46+.48*Math.sin(angle),z-.48*s*(1-Math.cos(angle))];
    p.pipe(a,b,.05);
    a=b;
  }
  p.pipe(a,[x,4.94,z-.86*s],.05);
  p.block(x,4.94,z-1.09*s,.39,.13,.73,iron);
  p.block(x,4.86,z-1.09*s,.32,.044,.63,0xfff6de);
}

export function buildVenue(root:Object3D,art:Artwork):void {
  let seed=40695;
  const roll=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  skyline(root,art,sky(root,roll));
  harbour(root,roll);
  promenade(root,roll);
  const wire=meshWire(),map=leaves(roll),shade=footfall();
  for(const s of [-1,1]){
    for(const across of [true,false]){
      const group=courtsideSection(root,across?'x':'z',s*(across?14.63:9.07));
      const p=new District(),b=new Facades();
      enclosure(group,p,across,s,wire);
      standing(group,across,s,shade);
      if(across){
        endGarden(p,b,s,roll);
      } else {
        for(const x of [-9,9]) lantern(p,x,s);
        if(s>0){
          for(const y of [.34,.71,1.06]) p.pipe([-23,y,12.22],[23,y,12.22],.033);
          for(let x=-22;x<=22;x+=2){
            p.pipe([x,0,12.22],[x,1.1,12.22],.052);
            if(x%4) continue;
            p.block(x,.35,11.86,.27,.72,.27,iron);
            p.block(x,.46,11.86,.283,.39,.283,0xffe0ac);
            p.block(x,.74,11.86,.34,.075,.34,iron);
            for(const dx of [-.13,.13]) for(const dz of [-.13,.13])
              p.block(x+dx,.47,11.86+dz,.033,.44,.033,iron);
          }
        } else {
          esplanade(group,p,art);
          terrace(p,b,roll);
          for(const x of [-18,-11,-5,2,9,16]) garden(p,b,x,-13.6,1.39+roll()*.52,roll);
          for(let x=-20;x<=20;x+=2){
            for(const dx of [-.78,-.24,.31,.8]) hedge(b,x+dx,-11.79,.61+roll()*.22,roll);
            blossoms(p,x,-11.47,roll);
            garden(p,b,x,-11.89,.29+roll()*.15,roll);
            p.block(x,.17,-11.93,2,.37,1.05,0x8e7b8c);
          }
        }
      }
      p.mount(group,'Waterfront · promenade fittings');
      if(across||s<0){
        const foliage=b.mount(group,'Waterfront · honey locust and hedge',map);
        foliage.material.alphaTest=.34;
        foliage.material.alphaToCoverage=true;
      }
    }
  }
}

// Follow the jambs and fabric folds in the painted row. The same pixels
// travel over each projecting awning, its valance and the recessed shop.
function esplanade(group:Object3D,p:District,art:Artwork) {
  const row=new Facades();
  const jambs=[0,340,657,923,1291,1640,1911,2172];
  const fabrics=[[5,252],[370,636],[661,917],[934,1170],[1298,1549],[1651,1840],[1925,2166]];
  for(let i=0;i<7;i++){
    const l=jambs[i],r=jambs[i+1],z=[-17.1,-17.6,-16.92,-17.34,-17.76,-16.97,-17.32][i];
    const h=[10.6,11.2,10.7,11.8,11.1,10.6,11.22][i];
    const x=(u:number)=>u*48/2172-24;
    const y=(v:number)=>(724-v)*h/724;
    const [a,b]=fabrics[i];
    function front(u:number,v:number,left:number,right:number,top=z,base=z){
      row.quad([x(left),y(v),base],[x(right),y(v),base],
        [x(right),y(u),top],[x(left),y(u),top],white,.85,[left/2172,u/724,right/2172,v/724]);
    }
    const mid=(x(l)+x(r))/2,w=x(r)-x(l);
    p.block(mid,h/2,z-2.53,w,h,5,0x594563);
    p.block(mid,h,z-2.46,w+.07,.16,5.14,iron);
    p.block(mid,h+.48,z-2.46,w*.47,.9,2.04,0x454063);
    front(0,724,l,a);
    front(0,724,b,r);
    front(0,491,a,b);
    front(491,538,a,b,z,z+.93);
    front(538,553,a,b,z+.93,z+.93);
    front(553,724,a,b);
    for(const u of [a,b]){
      p.quad([x(u),y(491),z],[x(u),y(538),z+.93],
        [x(u),y(553),z+.93],[x(u),y(553),z],iron);
    }
    p.block((x(a)+x(b))/2,y(553),z+.46,x(b)-x(a),.028,.92,0x604251);
  }
  row.mount(group,'Waterfront · painted cafe awnings, doors and lofts',art.get('waterfront-shops')!);
}

function blossoms(p:District,x:number,z:number,roll:Roll) {
  for(let i=0;i<19;i++){
    const u=x+(roll()-.5)*1.97,v=z+roll()*.4,y=.72+roll()*.46;
    const color=[0xc69ae2,0xeee3ff,0x717dd7,0x9bb9ff][i%4];
    p.pipe([u,.27,v],[u,y,v],.012,0x325444);
    for(let j=0;j<6;j++){
      const dx=.067*Math.cos(j),dz=.057*Math.sin(j);
      p.quad([u+dx-.046,y,v+dz],[u+dx,y-.055,v+dz-.04],
        [u+dx+.046,y+.018,v+dz],[u+dx,y+.058,v+dz+.04],color,.64+.13*j);
    }
  }
}

function hedge(b:Facades,x:number,z:number,r:number,roll:Roll) {
  for(let i=0;i<7;i++){
    const angle=i*tau/7,w=r*(.7+roll()*.38);
    const dx=w*Math.sin(angle),dz=w*Math.cos(angle),h=.33+r*(.84+roll()*.43);
    b.quad([x-dx,.2,z-dz],[x+dx,.2,z+dz],[x+dx,h,z+dz],[x-dx,h,z-dz],
      white,1+roll()*.73,[0,0,1,1]);
  }
}

function pathLight(p:District,x:number,z:number,h:number) {
  p.block(x,.09,z,.29,.21,.29,iron);
  p.pipe([x,0,z],[x,h,z],.088,iron,.053);
  p.block(x,h,z,.31,.095,.31,iron);
  p.block(x,h+.21,z,.22,.37,.22,0xffecd3);
  for(const dx of [-.11,.11]) for(const dz of [-.11,.11])
    p.block(x+dx,h+.21,z+dz,.024,.38,.024,iron);
  p.block(x,h+.44,z,.33,.08,.33,iron);
  p.pipe([x,h+.48,z],[x,h+.62,z],.208,0x424459,.032);
}

function terrace(p:District,b:Facades,roll:Roll) {
  for(const z of [-12.54,-15.7]){
    p.block(0,.034,z,48,.089,.18,0xa297a4);
    p.block(0,.018,z+.12,48,.062,.061,0x40384d);
  }
  for(const x of [-18,-11,-5,2,9,16]){
    p.block(x,.095,-13.63,1.59,.2,1.42,0x575066);
    p.block(x,.207,-13.63,1.35,.041,1.19,0x302a3d);
    for(let k=0;k<7;k++)
      hedge(b,x+.51*Math.cos(k),-13.63+.46*Math.sin(k),.42,roll);
    pathLight(p,x+1.15,-12.98,1.92);
  }
  for(let x=-21;x<=21;x+=5.3){
    // Standing-height cafe tables beyond the tree line.
    const z=-15.04;
    p.pipe([x,0,z],[x,.1,z],.28);
    p.pipe([x,0,z],[x,1.04,z],.054);
    p.pipe([x,1.02,z],[x,1.09,z],.48,0x975547);
    p.pipe([x,1.09,z],[x,1.11,z],.48,0xf4baa0,0);
    p.block(x,1.21,z,.14,.2,.14,0xffefd3);
  }
}

// The granite garden wall shares the quay's stone, warmed along the coping
// by the last light over the bay. Keep the canopy low beside the water.
function downtownGarden(p:District,b:Facades,roll:Roll) {
  const stone=[0x958597,0x81788d,0x887d8d,0x998697,0x847d91];
  p.block(17.66,1.19,0,.4,2.42,21.6,0x443951);
  for(let row=0;row<7;row++){
    const y=.18+row*.32;
    for(let j=0;j<23;j++){
      const left=Math.max(-10.8,j-10.8-(row%2)*.5);
      const right=Math.min(10.8,j-9.8-(row%2)*.5);
      if(right-left<.1) continue;
      const x=17.437-roll()*.013;
      p.block(x,y,(left+right)*.5,.06,.302,right-left-.022,
        stone[Math.floor(roll()*stone.length)],.83+.045*row);
    }
  }
  p.block(17.64,.16,0,.58,.34,21.64,0x554c64);
  p.block(17.64,2.34,0,.58,.08,21.64,0x625061);
  p.block(17.64,2.45,0,.66,.14,21.66,0xe4bda8);
  for(const z of [-10.6,-7,-3.5,0,3.5,7,10.6]){
    p.block(17.65,1.31,z,.69,2.63,.52,0xb39999);
    p.block(17.65,2.52,z,.75,.14,.6,0x786176);
    p.block(17.65,2.66,z,.83,.15,.7,0xffd7b2);
  }
  for(const [x,z,r] of [[19.68,-9,1.38],[20,-6.4,1.04],[20.48,-4.2,.94],
    [20.14,-1.6,.86],[19.94,.89,1.05],[19.96,3.6,1.34],[19.42,6.28,1.21],
    [19.48,8.72,1.06],[18.87,10.05,.82]]) garden(p,b,x,z,r,roll);
}

function endGarden(p:District,b:Facades,s:number,roll:Roll) {
  p.block(s*18.44,.16,0,1.6,.36,21.4,0x695768);
  for(const x of [17.64,19.24]) p.block(s*x,.37,0,.16,.18,21.4,0xb299a0);
  for(let z=-10.2;z<10.6;z+=.46){
    hedge(b,s*(18.21+.45*roll()),z,.55+roll()*.34,roll);
    if(s<0) hedge(b,s*18.92,z,.61,roll);
  }
  if(s>0) downtownGarden(p,b,roll);
  else for(const z of [-10.5,2.7,9.4]) garden(p,b,-18.5,z,.49+roll()*.33,roll);
  for(const z of [-8,-4,4,8]) pathLight(p,s*17.21,z,s>0?.54:1.58);
  for(let i=0;i<11;i++) {
    const z=i*2-10;
    p.block(s*20.71,.19,z,.22,.48,1.98,0x9b8394);
    p.pipe([s*20.71,.41,z],[s*20.71,1.27,z],.046);
  }
  for(const y of [.84,1.26]) p.pipe([s*20.71,y,-10],[s*20.71,y,10],.037);
}
