import { CanvasTexture, DoubleSide, Mesh, MeshBasicMaterial, type Object3D,
  PlaneGeometry, RepeatWrapping, SRGBColorSpace, Vector3 } from 'three';
import { Facades } from './facades';
import { courtsideSection } from './courtside';
import { addFan } from './arenaFans';

type Point = [number, number, number];
type Roll = () => number;
const iron = 0x192038, white = 0xffffff, gold = 0xfdd102, tau = Math.PI * 2;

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
      c.beginPath();
      c.ellipse(x+dx,y+roll()*13-dx*.12,3+roll()*64,.4+roll()*3,-.11,0,tau);
      c.fill();
    }
  }
  const horizon=new Facades();
  const edge=(i:number,y:number):Point=>[154*Math.cos(tau*i/48),y,154*Math.sin(tau*i/48)];
  for(let i=0;i<48;i++){
    horizon.quad(edge(i,-9),edge(i+1,-9),edge(i+1,56),edge(i,56),white,1,
      [i%16/16,0,(i%16+1)/16,1]);
  }
  horizon.mount(root,'Waterfront · mauve cirrus',texture(c));
}

// Window bays are drawn at several scales. Cool reflections run vertically
// across several storeys while each occupied room lights independently.
function glazing(roll:Roll) {
  const c=paper(1024,1024);
  for(let k=0;k<4;k++){
    const left=k*256;
    c.fillStyle=['#203460','#403b64','#355a90','#302b4d'][k];
    c.fillRect(left,0,256,1024);
    for(let i=0;i<16;i++){
      const x=left+16*i;
      c.fillStyle=roll()<.4?'#8acfff37':'#0b133b40';
      c.fillRect(x,0,16,1024);
      for(let j=0;j<48;j++){
        const y=j*1024/48;
        c.fillStyle='#121c41';
        c.fillRect(x,y,16,k===3?20:18);
        c.fillStyle=roll()<.31?['#fff4ce','#ffb480','#97cfff','#fff9ea'][Math.floor(4*roll())]:
          ['#344971','#516698','#252c51','#304575'][Math.floor(4*roll())];
        c.fillRect(x+2,y+3,12,12);
        c.fillStyle='#12143466';
        c.fillRect(x+2,y+9,12,6);
        if(k===3) c.fillRect(x+7,y+3,2,13);
      }
    }
  }
  return texture(c);
}

function skyline(root:Object3D,roll:Roll) {
  const walls=new Facades(),trim=new District();
  function tower(x:number,z:number,w:number,d:number,h:number,k:number,spire=false){
    const taper=spire?.58:1;
    const corners=(s:number,y:number):Point[]=>[
      [x-w*s/2,y,z-d*s/2],[x+w*s/2,y,z-d*s/2],
      [x+w*s/2,y,z+d*s/2],[x-w*s/2,y,z+d*s/2]];
    const bottom=corners(1,-1.5),top=corners(taper,h);
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      walls.quad(bottom[i],bottom[j],top[j],top[i],white,[.74,.88,1.24,.93][i],
        [k/4,0,k/4+Math.min(.25,(i%2?d:w)*.12),Math.min(1,(h+1.5)*.113)]);
      trim.pipe(bottom[i],top[i],spire?.023:.012,spire?0x87ccff:0x21284b);
      if(spire) trim.pipe(bottom[j],top[i],.014,0x87cfff);
    }
    trim.block(x,h,z,w*taper+.04,.09,d*taper+.04,0x28274b);
    trim.block(x,h+.09,z,w*taper*.85,.13,d*taper*.85,0x606186);
    trim.block(x,h+.19,z,w*taper*.63,.08,d*taper*.67,0x232747);
    if(spire || roll()<.27){
      const y=h+(spire?1.13:.46);
      trim.pipe([x,h,z],[x,y,z],.028,0x4b5683,.012);
      trim.block(x,y,z,.055,.066,.055,0xff7985);
    }
  }
  for(const s of [-1,1]){
    let z=-36;
    while(z<13){
      const w=1+roll()*3;
      tower(s*(41+roll()*6),z,w,w,1.1+roll()*(z>7?2.3:6),1);
      z+=w+.28;
    }
    for(const [u,v,w,h,k] of [[32,-18,4,9,0],[29,-13,3.6,6.4,2],[33,-9,2.7,4.7,1],
      [34,-5,3.7,7.3,0],[30,-1.9,1.5,3.6,1],[34,1.7,1.76,4.45,2],
      [36,5.3,2.1,3.95,0],[30,7.1,1.4,2.95,1],[35,9.6,1.28,2.58,2]])
      tower(s*u,v,w,w,h,k,s===1&&v===1.7);
  }
  for(let x=-35;x<35;x+=3.6) tower(x,-30-roll()*6,3.35,3,4+roll()*9,Math.floor(roll()*3));
  walls.mount(root,'Waterfront · financial district',glazing(roll));
  trim.mount(root,'Waterfront · setbacks, seams and beacons');
}

function harbour(root:Object3D,roll:Roll) {
  const boats=new District(), water=new Facades();
  const c=paper(2048,1024);
  const gradient=c.createLinearGradient(0,0,0,1024);
  gradient.addColorStop(0,'#c590ce');
  gradient.addColorStop(.55,'#5265b5');
  gradient.addColorStop(.91,'#2e69ae');
  gradient.addColorStop(1,'#173b75');
  c.fillStyle=gradient;
  c.fillRect(0,0,2048,1024);
  for(let n=0;n<38000;n++){
    const x=roll()*2048,y=roll()*1024;
    c.fillStyle=['#abdfff60','#13295769','#ef96d961','#39509d88'][n%4];
    c.fillRect(x,y,.6+roll()*22,.32+roll()*1.1);
  }
  for(const s of [-1,1]){
    const x=s*46,z=26;
    boats.block(x,-.74,z,5.2,.75,1.27,0x24274a);
    boats.block(x,-.87,z,5.25,.17,1.32,0xb34858);
    boats.block(x,-.365,z,5.24,.068,1.34,0x99b4e7);
    for(const k of [-1,1]){
      const a=x+k*2.57;
      boats.quad([a,-1,z-.63],[a+k*.68,-.27,z-.63],[a,-.27,z-.63],[a,-1,z-.63],iron);
      boats.block(x+k*1.87,.045,z,.7,.79,1.1,0x9892b4);
      boats.block(x+k*1.87,.34,z,.89,.17,1.19,0xffefdf);
      boats.pipe([x+k*1.87,.43,z],[x+k*1.87,1.08,z],.037,iron);
      boats.block(x+k*1.87,1.08,z,.09,.08,.09,0xffafa4);
    }
    for(let i=-2;i<=2;i++){
      boats.block(x+i*.54,-.175,z,.5,.42,1.14,i%2?0x544571:0x72465c);
      boats.block(x+i*.54,-.03,z-.6,.135,.075,.05,i%2?gold:0xfff6ee);
    }
    // Broken bands converge at the hull and spread toward the viewer.
    for(let j=0;j<1050;j++){
      const t=roll(),u=x*(1-.51*t)+(roll()-.5)*(3+t*4);
      c.fillStyle=['#ffcc977a','#fff5e5ad','#ff95bb8e'][j%3];
      c.fillRect((u+160)*6.4,(160-z+13*t)*1024/148,roll()*10,.4+roll()*.7);
    }
  }
  water.quad([-160,-.98,12],[160,-.98,12],[160,-.98,160],[-160,-.98,160],white,1,[0,0,1,1]);
  water.mount(root,'Waterfront · harbour and reflected running lights',texture(c));
  boats.mount(root,'Waterfront · coastal freighters');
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
    for(const x of [-12,-6,0,6,12]) pool(x,s*10.35,1.95,.67,'#1d1a32e8');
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
    for(const z of [-6,6]) pool(s*16.88,z,.78,1.95,'#16132fcc');
  }
  const ground=new Facades();
  ground.quad([-34,-.026,12.5],[34,-.026,12.5],[34,-.026,-23.5],[-34,-.026,-23.5],white,1,[0,0,1,1]);
  ground.mount(root,'Waterfront · pavers and pools of lamplight',texture(c));
  const pier=new District();
  pier.block(0,-.68,-12.5,110,1.3,50,0x39364d);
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

function seating(p:District,x:number,s:number) {
  const z=s*10.38;
  for(const k of [-1,1]){
    const u=x+k*.91;
    p.pipe([u,0,z-.24*s],[u,.46,z-.17*s],.045);
    p.pipe([u,0,z+.2*s],[u,1.02,z+.32*s],.04);
    p.pipe([u,.42,z-.24*s],[u,.42,z+.24*s],.052);
    p.pipe([u,.42,z-.17*s],[u,.7,z-.15*s],.024);
    p.pipe([u,.7,z-.15*s],[u,.7,z+.28*s],.028);
  }
  for(let i=0;i<4;i++) {
    p.block(x,.485,z+(.132*i-.19)*s,2.41,.055,.116,i%2?0xb96a46:0xd58952);
    p.block(x,.603+i*.119,z+(.24+i*.019)*s,2.41,.105,.05,i%2?0xcd7649:0xaa5e45);
  }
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

export function buildVenue(root:Object3D):void {
  let seed=40695;
  const roll=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  sky(root,roll);
  skyline(root,roll);
  harbour(root,roll);
  promenade(root,roll);
  const wire=meshWire(),map=leaves(roll);
  for(const s of [-1,1]){
    for(const across of [true,false]){
      const group=courtsideSection(root,across?'x':'z',s*(across?14.63:9.07));
      const p=new District(),b=new Facades();
      enclosure(group,p,across,s,wire);
      if(across){
        endGarden(p,b,s,roll);
        for(let i=0;i<16;i++){
          const z=(i-7.5)*.98;
          if(Math.abs(z)<1.55) continue;
          addFan(group,i%3?'park-crowd':'block-crowd',(i*7)%10,s*(15.3+roll()*.3),0,z,
            -s*Math.PI/2,1.67+.21*roll(),.85,i%2===0,0xe1e3ff);
        }
      } else {
        for(const x of [-9,9]) lantern(p,x,s);
        let n=0;
        for(const x of [-12,-6,0,6,12]){
          seating(p,x,s);
          for(const dx of [-.74,0,.74]){
            if(roll()<.24) continue;
            addFan(group,'stoop-seats',(n++*7)%10,x+dx,.02,s*10.29,s>0?Math.PI:0,
              1.34+roll()*.08,.91,roll()<.5,0xffedeb);
          }
          for(const dx of [-2.19,-1.46,1.55,2.27]){
            if(roll()<.17) continue;
            addFan(group,n%2?'park-crowd':'block-crowd',(n++*3)%10,x+dx,0,s*(9.55+roll()*.32),
              s>0?Math.PI:0,1.65+roll()*.24,.87,roll()<.5,0xebeaff);
          }
        }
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
          esplanade(group,p,roll);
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

// Stepped masonry waterfront apartments with projecting bay windows,
// recessed shopfronts, canvas awnings and railings on the roof terraces.
function esplanade(group:Object3D,p:District,roll:Roll) {
  const glazing=new Facades();
  const c=paper(256,256);
  const g=c.createLinearGradient(0,0,0,256);
  g.addColorStop(0,'#fff7ea');
  g.addColorStop(.48,'#ffb66e');
  g.addColorStop(1,'#935071');
  c.fillStyle=g;
  c.fillRect(0,0,256,256);
  for(let i=0;i<26;i++){
    c.fillStyle=i%2?'#4626513b':'#fffad447';
    c.fillRect(roll()*256,0,roll()*26,256);
    c.fillStyle='#301f3f99';
    c.fillRect(roll()*256,200+roll()*44,roll()*52,56);
  }
  for(let j=-3;j<=3;j++){
    const x=j*7.2,z=-16.8-roll()*2,h=5.6+Math.floor(roll()*3)*2.57;
    const stone=[0x5b5367,0x675165,0x414361][(j+3)%3];
    p.block(x,h/2,z-3,7.17,h,6,stone);
    p.block(x,h,z-3,7.33,.24,6.44,iron);
    p.block(x,h+.13,z-3,7.32,.061,6.45,0xa88591);
    p.block(x-.81,h+.48,z-2,2.7,.79,2.1,0x3d3858);
    for(let i=-5;i<=5;i++) p.block(x+i*.66,h+.48,z,.037,.86,.049,iron);
    p.block(x,h+.88,z,6.66,.054,.062,iron);
    for(const i of [-1,0,1]){
      const u=x+i*2.25;
      const v=z+(i===0?.38:.11);
      p.block(u,h/2,v-.26,2.17,h-.24,.58,stone);
      for(let y=.28;y<h-1.67;y+=2.57){
        p.block(u,y+.92,v+.06,1.96,2.05,.14,iron);
        if(y<1||roll()<.58)
          glazing.quad([u-.86,y,v+.14],[u+.86,y,v+.14],[u+.86,y+1.8,v+.14],
            [u-.86,y+1.8,v+.14],white,.58+roll()*.65,[0,0,1,1]);
        else p.block(u,y+.91,v+.14,1.74,1.81,.025,0x404e78);
        for(const dx of [-.46,.46]) p.block(u+dx,y+.9,v+.17,.048,1.88,.055,iron);
        p.block(u,y+1.32,v+.17,1.86,.082,.05,iron);
        p.block(u,y-.04,v+.15,2.05,.12,.32,0x948093);
      }
    }
    for(let i=0;i<16;i++){
      const u=x-3.36+i*.42;
      const cloth=(i%2?[0x5483a2,0xc06c64,0x347a7c]:[0x334975,0xffdfc8,0x266066])[(j+3)%3];
      if(j===-1||j===2){
        if(i===0){
          p.block(x,2.63,z+.8,6.88,.19,1.24,iron);
          p.block(x,2.53,z+1.31,6.53,.056,.08,0xffcfaa);
        }
        continue;
      }
      p.quad([u,2.29,z+1.48],[u+.42,2.29,z+1.48],
        [u+.42,2.78,z+.45],[u,2.78,z+.45],cloth);
      p.block(u+.21,2.19,z+1.48,.419,.2,.03,cloth);
    }
  }
  glazing.mount(group,'Waterfront · lit apartments and cafe windows',texture(c));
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
    // Sidewalk tables, pedestal bases, paired bent steel chairs.
    const z=-15.04;
    p.pipe([x,0,z],[x,.1,z],.28);
    p.pipe([x,0,z],[x,.73,z],.054);
    p.pipe([x,.7,z],[x,.77,z],.48,0x975547);
    p.pipe([x,.77,z],[x,.79,z],.48,0xf4baa0,0);
    p.block(x,.88,z,.14,.2,.14,0xffefd3);
    for(const s of [-1,1]){
      const u=x+.75*s;
      for(const d of [-.21,.21]){
        p.pipe([u+.17*s,0,z+d],[u+.22*s,.93,z+d],.025);
        p.pipe([u-.19*s,0,z+d],[u-.18*s,.47,z+d],.025);
      }
      p.block(u,.45,z,.45,.074,.48,0xbe7252);
      p.block(u+.21*s,.81,z,.048,.156,.47,0xc47d56);
    }
  }
}

function endGarden(p:District,b:Facades,s:number,roll:Roll) {
  p.block(s*18.44,.16,0,1.6,.36,21.4,0x695768);
  for(const x of [17.64,19.24]) p.block(s*x,.37,0,.16,.18,21.4,0xb299a0);
  for(let z=-10.2;z<10.6;z+=.46){
    hedge(b,s*(18.21+.45*roll()),z,.83+roll()*.52,roll);
    if(s<0) hedge(b,s*18.92,z,1.03,roll);
  }
  for(const z of s>0?[-9,-6.6,-3.8,1.4,6.1,8.7]:[-9.6,-5.1,-1.2,3.8,9.4]){
    garden(p,b,18.5*s,z,(s>0?.73:.92)+roll()*.33,roll);
  }
  for(const z of [-8,-4,4,8]) pathLight(p,s*17.21,z,s>0?.54:1.58);
  for(const z of [-6,6]){
    for(let i=0;i<4;i++) p.block(s*(16.64+i*.13),.49,z,.115,.065,2.5,0xd08959);
    for(const dz of [-.88,.88]) p.block(s*16.86,.22,z+dz,.45,.47,.12,iron);
  }
  for(let i=0;i<11;i++) {
    const z=i*2-10;
    p.block(s*20.71,.19,z,.22,.48,1.98,0x9b8394);
    p.pipe([s*20.71,.41,z],[s*20.71,1.27,z],.046);
  }
  for(const y of [.84,1.26]) p.pipe([s*20.71,y,-10],[s*20.71,y,10],.037);
}
