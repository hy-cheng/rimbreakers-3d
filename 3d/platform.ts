import {
  BufferGeometry, CanvasTexture, Color, DoubleSide, Float32BufferAttribute, Mesh,
  MeshBasicMaterial, Object3D, PlaneGeometry, ShaderMaterial, SRGBColorSpace, Vector3,
} from 'three';
import { courtsideSection } from './courtside';
import { addFan } from './arenaFans';

const end = 14.6, side = 9, rail = 2.86;
const gold = 0xfdd102;
const iron = 0x25283a;
const tau = Math.PI * 2;
type Point = [number, number, number];
type Rand = () => number;
type Paper = CanvasRenderingContext2D;

// The park is lit in broad bands. Bake the light and dark planes into a single
// draw per section, so even the collars on the uprights survive at 1x scale.
class Paint {
  private xyz: number[] = [];
  private rgb: number[] = [];
  private uv: number[] = [];
  private indices: number[] = [];
  private tint = new Color();

  quad(a: Point, b: Point, c: Point, d: Point, color: number, light = 1) {
    const k = this.xyz.length / 3;
    this.xyz.push(...a, ...b, ...c, ...d);
    this.indices.push(k,k+1,k+2,k,k+2,k+3);
    this.tint.setHex(color).multiplyScalar(light);
    for (let i=0; i<4; i++) this.tint.toArray(this.rgb, this.rgb.length);
  }

  box(x: number, y: number, z: number, w: number, h: number, d: number, color: number) {
    const u = x-w/2, v = x+w/2, s = z-d/2, t = z+d/2, lo = y-h/2, hi = y+h/2;
    this.quad([u,hi,s],[u,hi,t],[v,hi,t],[v,hi,s],color,1.25);
    this.quad([u,lo,s],[u,hi,s],[u,hi,t],[u,lo,t],color);
    this.quad([v,lo,s],[v,hi,s],[v,hi,t],[v,lo,t],color,.68);
    this.quad([u,lo,s],[v,lo,s],[v,hi,s],[u,hi,s],color,.63);
    this.quad([u,lo,t],[v,lo,t],[v,hi,t],[u,hi,t],color,.83);
    this.quad([u,lo,s],[u,lo,t],[v,lo,t],[v,lo,s],color,.4);
  }

  // A small change of section catches the light along the rolled pipe.
  rod(from: Point, to: Point, radius: number, color: number, tip = radius, faces = 7) {
    const axis = new Vector3(...to).sub(new Vector3(...from)).normalize();
    const dx = (Math.abs(axis.y)>.98 ? new Vector3(1,0,0) : new Vector3(0,1,0))
      .cross(axis).normalize();
    const dz = new Vector3().crossVectors(axis,dx);
    const step = (i: number) => dx.clone().multiplyScalar(Math.cos(tau*i/faces))
      .addScaledVector(dz,Math.sin(tau*i/faces));
    const offset = (p: Point, n: Vector3, s: number): Point =>
      [p[0]+n.x*s, p[1]+n.y*s, p[2]+n.z*s];
    let v = step(0);
    for (let i=1; i<=faces; i++) {
      const u = v;
      v = step(i);
      const value = (-.51*(u.x+v.x)+.76*(u.y+v.y)+.37*(u.z+v.z))*.5;
      const shine = color===iron && (value>.78 || Math.abs(axis.y)>.98 && value>.51);
      const light = value<-.16 ? .36 : value<.42 ? .73 : 1.27;
      this.quad(offset(from,u,radius),offset(from,v,radius),offset(to,v,tip),offset(to,u,tip),
        shine ? 0x62738a : color, light);
    }
  }

  post(x: number, z: number, lo: number, hi: number, r: number, color = iron, top = r) {
    this.rod([x,lo,z],[x,hi,z],r,color,top,10);
  }


  trunk(knots: [number,number,number,number][]) {
    // Unwrap the full bend as one piece. Each ring follows the centreline
    // through the fork, with a flared base and a taper at the crown.
    // Round the inside and outside of a bend together, including its taper.
    const path=[knots[0]];
    for(let i=1;i<knots.length-1;i++){
      const [x,y,z,r]=knots[i];
      for(const j of [i-1,i+1]){
        const [u,v,w,s]=knots[j];
        path.push([.73*x+.27*u,.73*y+.27*v,.73*z+.27*w,.73*r+.27*s]);
      }
    }
    path.push(knots[knots.length-1]);
    const sides=12;
    const rings=path.map(([x,y,z,r],k)=>{
      const a=path[Math.max(0,k-1)], b=path[Math.min(path.length-1,k+1)];
      const axis=new Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize();
      const u=new Vector3(0,0,1).cross(axis).normalize();
      const v=axis.clone().cross(u);
      const ring:Point[]=[];
      for (let j=0;j<sides;j++){
        const theta=tau*j/sides;
        const point=u.clone().multiplyScalar(r*Math.cos(theta)).addScaledVector(v,r*Math.sin(theta));
        ring.push([x+point.x,y+point.y,z+point.z]);
      }
      return ring;
    });
    for(let k=1;k<path.length;k++){
      const bottom=(k-1)/(path.length-1),top=k/(path.length-1);
      for(let j=0;j<sides;j++){
        const next=(j+1)%sides, theta=tau*(j+.5)/sides;
        const t=.56*Math.cos(theta)+.44*Math.sin(theta);
        const lum=t>.52 ? 1.14 : t>.14 ? .86 : t>-.2 ? .58 : .31;
        this.quad(rings[k-1][j],rings[k-1][next],rings[k][next],rings[k][j],0xffffff,lum);
        this.uv.push(j/sides,bottom,(j+1)/sides,bottom,(j+1)/sides,top,j/sides,top);
      }
    }
  }

  // Crossed, irregular-edged sprays give the canopy depth from either
  // baseline and through the full camera orbit.
  spray(x:number,y:number,z:number,w:number,h:number,angle:number,tilt:number,light:number) {
    const s = Math.sin(angle), c = Math.cos(angle);
    const p = (a:number,b:number):Point =>
      [x+w*c*a-tilt*s*b,y+h*b,z+w*s*a+tilt*c*b];
    this.quad(p(-1,-1),p(1,-1),p(1,1),p(-1,1),0xffffff,light);
    this.uv.push(0,0,1,0,1,1,0,1);
  }

  front(a:Point,b:Point,c:Point,d:Point) {
    this.quad(a,b,c,d,0xffffff);
    this.uv.push(0,0,1,0,1,1,0,1);
  }

  mount(root: Object3D, name: string, map?: CanvasTexture) {
    if (!this.xyz.length) return;
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(this.xyz,3));
    g.setAttribute('color', new Float32BufferAttribute(this.rgb,3));
    if (map) g.setAttribute('uv', new Float32BufferAttribute(this.uv,2));
    g.setIndex(this.indices);
    const mat = new MeshBasicMaterial({
      vertexColors:true, side:DoubleSide, toneMapped:false, map:map ?? null,
      alphaTest: map ? .27 : 0, alphaToCoverage: !!map,
    });
    const mesh = new Mesh(g,mat);
    mesh.name = name;
    root.add(mesh);
  }
}

// Diamond counts are in metres and respect the true pitch in perspective.
// Integrate the two wire directions separately. Let diamonds disappear once
// their projected pitch drops below two pixels, without masking the faces.
function chainLink() {
  const wire = new ShaderMaterial({
    transparent:true, side:DoubleSide, depthWrite:false, toneMapped:false, clipping:true,
    vertexShader: `
      #include <clipping_planes_pars_vertex>
      varying vec2 field;
      void main(){
        field = position.xy;
        vec4 mvPosition = modelViewMatrix * vec4(position,1.);
        gl_Position = projectionMatrix * mvPosition;
        #include <clipping_planes_vertex>
      }`,
    fragmentShader: `
      #include <clipping_planes_pars_fragment>
      varying vec2 field;
      void main(){
        #include <clipping_planes_fragment>
        vec2 cell = field / vec2(.17,.219);
        vec2 run = vec2(cell.x+cell.y,cell.x-cell.y);
        vec2 pixel = max(fwidth(run),vec2(.001));
        vec2 dist = abs(fract(run+.5)-.5);
        vec2 stroke = clamp(pixel*.17,.038,.073);
        vec2 fill = clamp(.5+(stroke-dist)/pixel,vec2(0.),min(vec2(1.),2.*stroke/pixel));
        fill *= 1.-smoothstep(.23,.55,pixel);
        gl_FragColor = vec4(.062,.076,.118,.84*max(fill.x,.92*fill.y));
      }`,
  });
  wire.forceSinglePass = true;
  return wire;
}

function fence(parent:Object3D, wire:ShaderMaterial, across:boolean, sign:number) {
  const half = across ? side : end, offset = sign*(across ? end : side);
  const bays = across ? 5 : 10;
  const point = (u:number,y:number):Point => across ? [offset,y,u] : [u,y,offset];
  const steel = new Paint();
  for (let i=0; i<=bays; i++) {
    // Each corner belongs to just one fence.
    if (across && (i===0 || i===bays)) continue;
    const [x,,z] = point(half*(2*i/bays-1),0);
    steel.post(x,z,0,rail+.04,.054);
    steel.post(x,z,.014,.12,.083);
    for (const y of [1,rail-.045]) steel.post(x,z,y-.018,y+.019,.066,0x454c59);
    steel.post(x,z,rail+.04,rail+.083,.077);
    steel.post(x,z,rail+.083,rail+.15,.071,iron,.023);
    steel.post(x,z,rail+.15,rail+.154,.024,0xaba592,0);
  }
  steel.rod(point(-half,rail),point(half,rail),.044,iron);
  steel.rod(point(-half,.055),point(half,.055),.032,iron);
  if (!across) steel.rod(point(-half,1),point(half,1),.023,iron);
  steel.mount(parent,'Platform · rolled steel');
  const mesh = new Mesh(new PlaneGeometry(half*2,rail-.055),wire);
  mesh.position.set(...point(0,(rail+.055)/2));
  if (across) mesh.rotation.y = Math.PI/2;
  mesh.name = 'Platform · chain link';
  mesh.renderOrder = 3;
  parent.add(mesh);
}

function softShadow(ctx:Paper,x:number,z:number,w:number,h:number,color:string) {
  ctx.save();
  ctx.translate(x,z);
  ctx.scale(w,h);
  const tint=ctx.createRadialGradient(0,0,0,0,0,1);
  tint.addColorStop(0,color);
  tint.addColorStop(1,color.slice(0,7)+'00');
  ctx.fillStyle=tint;
  ctx.fillRect(-1,-1,2,2);
  ctx.restore();
}

function canvas(width:number,height:number) {
  const surface=document.createElement('canvas');
  surface.width=width;
  surface.height=height;
  return surface.getContext('2d')!;
}

function texture(ctx:Paper) {
  const map=new CanvasTexture(ctx.canvas);
  map.colorSpace=SRGBColorSpace;
  return map;
}

function mountGround(root:Object3D, ctx:Paper) {
  const map=texture(ctx);
  map.anisotropy=4;
  const lawn = new Mesh(new PlaneGeometry(84,84), new MeshBasicMaterial({ map, toneMapped:false }));
  lawn.rotation.x=-Math.PI/2;
  lawn.position.y=-.024;
  lawn.name='Platform · west walk and lawns';
  root.add(lawn);
}

// Cast-iron park furniture with painted slat edges and curved armrests.
function bench(p:Paint,s:number,z:number,x=s*16.3) {
  for (let i=0;i<5;i++){
    const y=.58+i*.104, u=x+s*(.15+i*.018);
    p.box(u,y,z,.061,.088,2.39,0x1a5644);
    p.box(u-s*.029,y+.031,z,.017,.019,2.38,0x58906b);
    p.box(x-s*(i*.09-.08),.453,z,.083,.046,2.39,0x25684e);
  }
  for (const v of [-.9,.9]){
    const leg=z+v;
    p.rod([x-s*.31,0,leg],[x-s*.23,.432,leg],.047,iron,.061);
    p.rod([x+s*.24,0,leg],[x+s*.109,.432,leg],.047,iron,.061);
    p.box(x,.393,leg,.53,.081,.08,iron);
    p.rod([x+s*.103,.414,leg],[x+s*.286,1.032,leg],.044,iron);
    p.rod([x-s*.235,.4,leg],[x-s*.27,.635,leg],.033,iron);
    p.rod([x-s*.27,.635,leg],[x-s*.18,.723,leg],.034,iron);
    p.rod([x-s*.18,.723,leg],[x+s*.184,.704,leg],.033,iron);
    for (let i=0;i<5;i++) p.box(x+s*(.115+i*.018),.58+i*.104,leg,.04,.024,.024,0x111c2c);
  }
}

function lamp(p:Paint,x:number,z:number,height:number) {
  p.post(x,z,0,.085,.23);
  p.post(x,z,.075,.5,.148,iron,.131);
  p.post(x,z,.5,.67,.13,iron,.056);
  p.post(x,z,.66,height,.059,iron,.04);
  for (const y of [.15,.47,height-.21]) p.post(x,z,y,y+.052,y<1 ? .153 : .087,0x484356);
  p.post(x,z,height-.17,height,.071,iron,.172);
  p.post(x,z,height,height+.102,.176,0xf6d6ae,.256);
  p.post(x,z,height+.102,height+.246,.256,0xffefc4,.258);
  p.post(x,z,height+.246,height+.37,.258,0xfffbe6,.13);
  p.post(x,z,height+.37,height+.4,.133,iron,.031);
  p.post(x,z,height+.398,height+.461,.028,iron,0);
}
function planeBark(rand:Rand) {
  const c=canvas(256,512);
  c.fillStyle='#99704b';
  c.fillRect(0,0,256,512);
  for (const [tint,count] of [['#584439',94],['#745435',102],['#c4965d',91],
    ['#d1b27d',67],['#fff3d0',22]] as const) {
    c.fillStyle=tint;
    for(let j=0;j<count;j++){
      const x=rand()*256, y=rand()*512, r=(3+rand()*14)*(y>410 ? .61 : 1);
      const phase=rand()*tau;
      c.beginPath();
      for(let i=0;i<16;i++){
        const angle=tau*i/16, h=r*(.43+.69*rand());
        const v=h*2.52*Math.sin(angle);
        c.lineTo(x+h*Math.cos(angle)+v*Math.cos(phase)*.39,y+v);
      }
      c.fill();
    }
  }
  return texture(c);
}

// One sunlit plane-tree spray. The compact ink shapes occupy the interior,
// with an irregular edge of lobed leaves and gaps to the sky.
function summerLeaves(rand:Rand) {
  const c=canvas(384,384);
  const blade=new Path2D('M-9 0 L-5 -5 L-5 -3 L1 -7 L1 -3 L12 -2 L4 3 L4 5 L-3 4 L-5 6 Z');
  const leaf=(x:number,y:number,size:number,color:string)=>{
    c.save();
    c.translate(x,y);
    c.rotate((rand()-.5)*2.85);
    c.scale(size,size);
    c.fillStyle=color;
    c.fill(blade);
    c.restore();
  };
  for(let i=0;i<53;i++){
    const a=tau*i*.382;
    const d=124*Math.sqrt(rand());
    const x=192+Math.cos(a)*d, y=196+Math.sin(a)*d;
    c.fillStyle=y>190?'#183f39':'#405b22';
    c.beginPath();
    c.ellipse(x,y,32+rand()*14,22+rand()*13,a,0,tau);
    c.fill();
  }
  const colors=['#173731','#215034','#3d6722','#678728','#93b52b','#bad74a','#def17b'];
  for(let i=0;i<92;i++){
    const a=tau*i*.382;
    const d=145*Math.sqrt(rand());
    const x=192+d*Math.cos(a), y=192+d*Math.sin(a);
    const gap=rand()*2-1;
    for(let j=0;j<22;j++){
      const u=x+61*rand()-30, v=y+51*rand()-26;
      const light=3+(170-v)/69+(u-192)/208+rand()*1.64-1.08+gap;
      leaf(u,v,.55+rand()*.89,colors[Math.min(6,Math.max(0,Math.round(light)))]);
    }
  }
  return texture(c);
}

function foliage(leaves:Paint,x:number,y:number,z:number,r:number,light:number,rand:Rand) {
  const a=rand()*tau;
  for(let i=0;i<3;i++){
    leaves.spray(x,y,z,r*(1+rand()*.15),r*(.53+rand()*.39),
      a+2.09*i,r*(rand()*.7-.35),light*(.77+rand()*.34));
  }
  leaves.spray(x,y+r*.27,z,r,r*.31,a+1,r,light*1.2);
}

function flowers(p:Paint,leaves:Paint,x:number,z:number,rand:Rand) {
  for(let i=0;i<14;i++) {
    const u=x+(rand()-.5)*1.38, v=z+(rand()-.5)*1.68;
    const y=.22+rand()*.246;
    foliage(leaves,u,y,v,.48,.65+rand()*.53,rand);
    for (let j=0;j<6;j++) {
      const a=rand()*tau;
      const px=u+.19*Math.sin(a), pz=v+.23*Math.cos(a);
      const py=y+.313+.072*rand();
      p.quad([px-.084,py,pz],[px,py+.095,pz-.062],[px+.072,py,pz],[px,py-.042,pz+.048],
        rand()<.16 ? 0xffabd1 : (x>0 ? 0xfffeed : 0xa6bcff));
      p.quad([px,py,pz-.085],[px+.037,py+.066,pz],[px,py,pz+.061],[px-.052,py-.033,pz],0xfff4d1);
    }
  }
}

function tree(p:Paint,bark:Paint,leaves:Paint,x:number,z:number,r:number,rand:Rand) {
  const h=r*(.94+.11*rand());
  const wood=0x785742;
  const sign=x>0?1:-1;
  const u=sign*(.55+rand()*.58), v=Math.sign(z)*(.33+rand()*.61);
  const ax=x+u*.44, az=z-v*.66;
  const fork:Point=[ax,h*.78,az];
  bark.trunk([
    [x,-.14,z,.75], [x+u*.11,h*.11,z+v*.12,.54],
    [x+u*.19,h*.32,z+v*.17,.425], [x+u*.38,h*.54,z-v*.23,.386],
    [...fork,.361], [x+u,h,z-v,.322],
    [x+u*2,h*1.25,z-v*.83,.24], [x+u*2.35,h*1.48,z-v*1.16,.17]
  ]);
  bark.trunk([
    [...fork,.258],[ax-u*.61,h*.96,az-v*.43,.219],
    [ax-u*1.7,h*1.18,az-v*1.32,.157], [ax-u*2.45,h*1.27,az-v*2.2,.083]
  ]);

  for(let i=0;i<5;i++){
    const a=tau*i/5, size=.6+rand()*.49;
    p.rod([x+u*.09,.36,z+v*.12],[x+Math.cos(a)*size,-.10,z+Math.sin(a)*size],.247,wood,.108);
  }
  for(let j=0;j<7;j++){
    const a=j*2.4+rand()*.55;
    // Prune the overhang on the court side. Keep the whole crown beyond
    // the fence cutaway so a camera turn never sweeps through the leaves.
    const dx=Math.cos(a)*r, out=Math.sin(a);
    const dz=out*r*(out*z<0 ? .31 : 1);
    const k=.44+rand()*.56;
    const knee:Point=[x+dx*.28,h+r*(.08+rand()*.47),z+dz*.32];
    const tip:Point=[x+dx*k,knee[1]+r*.27,z+dz*k];
    p.rod(fork,knee,.185,wood,.139);
    p.rod(knee,tip,.145,wood,.057);
    const sun:Point=[knee[0]-.057,knee[1]+.107,knee[2]+.043];
    p.rod(sun,[tip[0]-.027,tip[1]+.032,tip[2]+.035],.052,0xc6a474,.016);
    for(let i=0;i<5;i++){
      const b=tau*(i+rand()*.4)/5;
      const u=tip[0]+Math.cos(b)*r*.31, v=tip[2]+Math.sin(b)*r*.21;
      const y=tip[1]+r*(rand()*.45-.21);
      p.rod(tip,[u,y,v],.042,wood,.01,5);
      foliage(leaves,u,y,v,r*(.22+rand()*.21),.62+rand()*.68,rand);
    }
  }
  foliage(leaves,x,h+r*.57,z,r*.76,.72,rand);
}

function planting(p:Paint,leaves:Paint,x:number,z:number,size:number,rand:Rand) {
  for(let i=0;i<11;i++){
    const theta=i*2.4;
    const u=x+Math.cos(theta)*size*rand(), v=z+Math.sin(theta)*size*rand();
    const r=.38+rand()*.45;
    foliage(leaves,u,r*.47,v,r,.72+rand()*.33,rand);
    for(let j=0;j<5;j++){
      const b=v+rand()*.4, y=r*(1+rand()*.14);
      p.quad([u-.065,y,b],[u-.011,y+.046,b-.045],[u+.076,y,b],[u,y-.045,b+.028],
        j===0 ? 0xf4e8bd : 0xb6ce3a);
    }
  }
}

function randomSequence(seed:number) {
  return ()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
}


const green=0x18534a, deck=1.33;

// The station faces down -X. Positive local u runs along the track, towards +Z.
function panel(parent:Object3D,c:Paper,x:number,y:number,z:number,w:number,h:number,name:string) {
  const map=texture(c);
  map.anisotropy=4;
  const mesh=new Mesh(new PlaneGeometry(w,h),new MeshBasicMaterial({map,toneMapped:false,alphaTest:.3}));
  mesh.rotation.y=-Math.PI/2;
  mesh.position.set(x,y,z);
  mesh.name='Platform · '+name;
  parent.add(mesh);
}

function carriage(c:Paper,rand:Rand) {
  const rect=(x:number,y:number,w:number,h:number,r:number,color:string)=>{
    c.fillStyle=color;
    c.beginPath();
    c.roundRect(x,y,w,h,r);
    c.fill();
  };
  const body=c.createLinearGradient(0,0,0,320);
  for(const [y,tint] of [[0,'#81869d'],[.15,'#faffff'],[.6,'#b5c0cc'],[.85,'#f2e9df'],[1,'#788497']] as const)
    body.addColorStop(y,tint);
  c.fillStyle=body;
  c.fillRect(0,0,2048,320);
  rect(0,28,2048,10,0,'#e46334');
  rect(0,41,2048,6,0,'#4f3895');
  rect(0,222,2048,29,0,'#ff8d22');
  rect(0,258,2048,39,0,'#613998');
  rect(0,303,2048,9,0,'#384057');
  const glass=(x:number,y:number,w:number,h:number)=>{
    rect(x-4,y-4,w+8,h+8,15,'#fff6e9');
    rect(x,y,w,h,12,'#132533');
    rect(x+6,y+7,w-12,h-14,8,'#35525b');
    rect(x+6,y+11,w-12,7,2,'#aca975');
    rect(x+6,y+21,w-12,6,0,'#162d35');
    for(let u=x+27;u<x+w-12;u+=39){
      if(rand()<.24) continue;
      const v=y+h-47-rand()*21;
      rect(u-11,v,22,28,10,'#192534');
      rect(u-6,v+10,15,17,6,rand()<.45?'#a16e56':'#cf9571');
      rect(u-16,v+26,32,y+h-v-32,8,rand()<.4?'#253a47':'#1b2c39');
    }
    c.fillStyle='#bce8fa38';
    c.beginPath();
    c.moveTo(x+8,y+h-9);c.lineTo(x+w*.57,y+6);c.lineTo(x+w*.86,y+6);c.lineTo(x+w*.36,y+h-9);c.fill();
  };
  for(let i=0;i<4;i++){
    const x=i*488+10;
    for(let j=0;j<3;j++) glass(x+14+100*j,68,94,133);
    rect(x+320,45,161,270,11,'#222034');
    for(let j=0;j<2;j++){
      const u=x+325+76*j;
      rect(u,51,73,258,7,'#fc8b22');
      glass(u+7,66,59,146);
      rect(u+7,239,59,5,1,'#b04d1a');
    }
  }
  rect(1960,47,88,245,17,'#ff8a1c');
  glass(1968,60,77,146);
  rect(1991,247,36,31,14,'#fffce1');
}

function train(parent:Object3D,p:Paint) {
  const rand=randomSequence(735);
  for(const z of [-16.38,1.8]){
    const c=canvas(2048,320);
    carriage(c,rand);
    panel(parent,c,21.48,deck+1.46,z,17.98,2.82,'express · brushed aluminium and glass');
    p.box(23,deck+1.46,z,3,2.82,18,0xb1becd);
    p.box(23,deck-.19,z,2.61,.47,17.7,iron);
    p.box(23,deck+2.91,z,2.91,.15,17.92,0xe3e9f9);
    p.box(23,deck+3.02,z,2.57,.12,17.7,0x96a3b6);
    for(let i=-2;i<=2;i++){
      p.box(23,deck+3.15,z+i*3.3,1.95,.21,2.66,0x677187);
      for(let j=-3;j<=3;j++)p.box(22,deck+3.16,z+i*3.3+j*.27,.06,.18,.14,iron);
    }
    for(const s of [-1,1]){
      p.box(23,deck+1.65,z+s*9.01,2.84,2.25,.06,0xf08021);
      p.box(23,deck+1.95,z+s*9.06,2.68,1.44,.09,iron);
      for(const k of [-1,1]){
        p.box(23+k*.66,deck+1.96,z+s*9.12,1.18,1.23,.05,0x355565);
        p.box(23+k*.99,deck+.88,z+s*9.1,.33,.19,.07,0xfff6cf);
      }
    }
  }
}

function clock(parent:Object3D,p:Paint) {
  const c=canvas(384,384);
  c.translate(192,192);
  for(const [r,color] of [[191,'#102734'],[173,'#b48a5c'],[165,'#fff3c5']] as const){
    c.fillStyle=color;c.beginPath();c.arc(0,0,r,0,tau);c.fill();
  }
  c.fillStyle='#1b2930';
  for(let i=0;i<60;i++){
    c.fillRect(i%5?-2:-6,-153,i%5?4:12,i%5?10:31);
    c.rotate(tau/60);
  }
  c.rotate(-.96);c.fillRect(-9,-99,18,115);
  c.rotate(1.85);c.fillRect(-6,-133,12,155);
  c.beginPath();c.arc(0,0,16,0,tau);c.fill();
  p.rod([16.06,4.09,-1.34],[16.36,4.09,-1.34],.5,iron,.5,36);
  p.post(16.2,-1.34,4.51,5.12,.053);
  panel(parent,c,16.05,4.09,-1.34,1.02,1.02,'enamel clock');
}

function station(parent:Object3D) {
  const p=new Paint();
  train(parent,p);
  p.box(21,.4,0,5.4,.8,48,0x253443);
  p.box(19.1,deck-.27,0,4.48,.52,48,0x9e968b);
  p.box(19.1,deck-.04,0,4.54,.08,48,0xe1cdb1);
  p.box(17.07,deck+.013,0,.5,.048,48,gold);
  p.box(21,deck+.013,0,.45,.048,48,gold);
  p.box(16.84,deck-.08,0,.08,.13,48,gold);
  for(let i=-60;i<=60;i++){
    const z=i*.39;
    p.box(17.08,deck+.04,z,.46,.012,.028,0x9d6631);
    if(i%3===0)p.box(19.12,deck+.004,z,3.61,.01,.019,0x75665f);
    if(i%8!==0)continue;
    p.box(17.49,.48,z,1.08,.98,.7,0x91897f);
    p.box(17.49,.73,z,1.28,.45,1.15,0x706d6c);
    p.box(16.93,.46,z,.04,.9,.39,0x726c6e);
  }
  for(let i=-3;i<=3;i++){
    const z=i*5.6;
    p.box(18.57,5.17,z,4.75,.2,5.6,0x573f35);
    p.box(18.57,5.32,z,4.9,.14,5.6,0xffe2b7);
    p.box(18.57,5.46,z,4.86,.18,5.6,0x91a0bb);
    p.box(16.12,5.42,z,.08,.09,5.6,iron);
    for(let j=-3;j<=3;j++)p.box(18.57,5.57,z+j*.8,4.86,.055,.046,0x405067);
    for(const x of [16.98,20.35]){
      p.box(x,5.03,z,.17,.23,5.6,green);
      p.box(x,4.87,z,.28,.07,5.6,iron);
    }
    if(i===0)continue;
    p.box(16.59,4.91,z,.49,.13,1.74,0x553929);
    p.box(16.59,4.81,z,.39,.08,1.55,0xfff7d5);
    p.post(16.45,z,4.23,5.07,.028);
    p.post(16.45,z,4.05,4.24,.22,0xfff5cd,.25);
    p.post(16.45,z,4.24,4.38,.28,green,.092);
    p.post(16.45,z,3.93,4.06,.05,0xfff5cd,.22);
  }
  for(let i=-3;i<=4;i++){
    const z=i*5.6-2.8;
    p.post(16.98,z,deck,5.08,.151,green,.12);
    for(const y of [deck,deck+.22,3.82,4.84])p.post(16.98,z,y,y+.13,.207,green);
    p.box(18.86,4.95,z,4.76,.23,.18,green);
    for(const s of [-1,1]){
      let prev:Point=[16.98,3.93,z];
      for(let j=1;j<=8;j++){
        const a=j*Math.PI/16;
        const next:Point=[16.98,3.93+Math.sin(a),z+s*1.36*(1-Math.cos(a))];
        p.rod(prev,next,.069,green);
        prev=next;
      }
      p.rod([16.98,3.93,z],[16.98,4.9,z+s*.86],.049,green);
    }
  }
  clock(parent,p);
  p.box(16.2,5.08,-1.34,.37,.18,.18,green);
  // Stair landing and railings at the outbound end.
  for(let i=0;i<17;i++){
    const z=11.3+i*.31,y=deck+i*.176;
    p.box(19,y,z,2,.17,.32,0xb1a996);
    for(const x of [18,20])p.post(x,z,y,y+1,.035,green);
  }
  for(const x of [18,20])for(const y of [deck-.16,deck+1])
    p.rod([x,y,11.3],[x,y+2.82,16.26],y<deck?.15:.069,green);
  for(const [i,z] of [-13,-11.6,-10.7,-9.35,-7.51,-6.6,-5.8,-4.37,-3.61,-1.94,-1.15,1.32,2.01,3.7,4.58,5.52,6.78,7.5,9.21,10.36,11.2].entries()){
    const x=18.23+(i*7%5)*.39;
    addFan(parent,i%2?'park-crowd':'block-crowd',(i*3+1)%10,x,deck,z,-Math.PI/2,1.69+i%4*.054,.93,i%3===0);
    p.box(x+.25,deck+.016,z,.93,.012,.38,0x92887b);
  }
  p.mount(parent,'Platform · riveted arcade, elevated line and express');
}


// A second layer of walk-ups beyond the trees keeps the park enclosed on turns.
function neighbourhood(root:Object3D,rand:Rand) {
  const fronts=[0,1,2,3].map(index=>({paint:new Paint(),map:shopWindows(index)}));
  for(let i=0;i<4;i++){
    const block=new Object3D();
    block.rotation.y=i*Math.PI/2;
    root.add(block);
    const p=new Paint();
    for(let j=-3;j<=3;j++){
      const x=31+rand()*7,z=j*11.5,h=9+Math.floor(rand()*4)*2.7;
      p.box(x+4,h/2,z,8,h,11,[0xd28c6b,0xc37b5c,0xe3ab7c,0xc68871][(i+j+4)%4]);
      p.box(x+4,h-.18,z,8.36,.35,11.24,0x744f4c);
      p.box(x+4,h+.04,z,8.51,.14,11.38,0xffd7aa);
      p.box(x+3,h+.69,z+2,2,1.34,2,0x876661);
      p.box(x+3,h+1.37,z+2,2.16,.12,2.2,0x4e5159);
      const index=(i+j+4)%4;
      shopfront(p,x,z,index);
      // Batch repeated shop windows across all four streets.
      const a=(y:number,u:number):Point=>new Vector3(x-.05,y,z+u)
        .applyEuler(block.rotation).toArray();
      fronts[index].paint.front(a(0,-5.45),a(0,5.45),a(3.62,5.45),a(3.62,-5.45));
      for(let y=h-1.77;y>4.2;y-=2.7)for(let k=-2;k<=2;k++){
        const u=z+k*2.16;
        const pane=(d:number,v:number,w:number,r:number,tint:number)=>p.quad(
          [x-d,v-r,u-w],[x-d,v+r,u-w],[x-d,v+r,u+w],[x-d,v-r,u+w],tint);
        pane(.05,y,.58,.82,0x58454b);
        pane(.13,y,.475,.715,rand()<.32?0x7991a0:0x42546a);
        pane(.18,y+.23,.5,.039,0xd2ae95);
        pane(.17,y-.84,.68,.07,0xf2caab);
      }
    }
    p.mount(block,'Platform · walk-ups');
  }
  for(const {paint,map} of fronts)paint.mount(root,'Platform · shop windows',map);
}

export function buildVenue(root:Object3D):void {
  const rand=randomSequence(9328), map=summerLeaves(rand), barkMap=planeBark(rand);
  const wire=chainLink();
  const ground=canvas(2016,2016);
  ground.setTransform(24,0,0,24,1008,1008);
  parkPaths(ground,randomSequence(174));

  ground.fillStyle='#897667';
  ground.fillRect(-18,-12,36,24);
  for(let i=-18;i<18;i++)for(let j=-12;j<12;j++){
    if(Math.abs(i+.5)<14 && Math.abs(j+.5)<9)continue;
    ground.fillStyle=['#d5baa0','#e1c5a7','#e4ccb3','#ceb49d'][Math.floor(rand()*4)];
    ground.fillRect(i,j,.978,.975);
  }
  for(let i=0;i<29000;i++){
    ground.fillStyle=i%2?'#392c3930':'#fffbed46';
    ground.fillRect(rand()*60-30,rand()*48-24,.028+rand()*.09,.046);
  }
  const grove=randomSequence(814);
  for(const s of [-1,1]){
    const baseline=courtsideSection(root,'x',s*end);
    fence(baseline,wire,true,s);
    const beyond=courtsideSection(root,'x',s*16.4);
    const back=new Paint(), bed=new Paint(), trunks=new Paint();
    if(s===1)station(beyond);
    for(let i=-7;i<=7;i++){
      const x=s===1?15.88:-18.45;
      planting(back,bed,x,i*1.46,1,rand);
      softShadow(ground,x,i*1.46,1.65,1.74,'#10283bbc');
    }
    if(s===-1){
      for(const z of [-8.8,-3.5,3.3,8.9]){
        tree(back,trunks,bed,-20-rand()*2,z,4.15+rand()*1.46,rand);
        lamp(back,-16.7,z,3.24);
      }
      for(const z of [-6,0,6]){
        bench(back,s,z);
        softShadow(ground,-16.3,z,1,1.98,'#19253bbf');
        for(let i=0;i<3;i++)addFan(beyond,'stoop-seats',(i+z+10)%10,-16.16,0,z+(i-1)*.73,Math.PI/2,1.39,.96);
      }
    } else {
      for(let i=-5;i<=5;i++) tree(back,trunks,bed,27+rand(),i*4.6,4+rand()*2,rand);
    }
    if(s===-1)for(let j=-12;j<=12;j++){
      const z=j*1.78;
      if(j===0)continue;
      foliage(bed,-23.6,.94,z,2.11,.83+grove()*.48,grove);
      foliage(bed,-25,2.28+grove(),z,2.46,.73+grove()*.42,grove);
      softShadow(ground,-22,z,4.7,2.83,'#142136a6');
    }
    back.mount(beyond,'Platform · park entrance');
    trunks.mount(beyond,'Platform · end grove',barkMap);
    bed.mount(beyond,'Platform · trackside planting',map);
    const border=courtsideSection(root,'z',s*side);
    fence(border,wire,false,s);
    const p=new Paint(), foliagePaint=new Paint(), bark=new Paint();
    for(const x of [-11.7,-4.5,4.5,11.7]){
      const benchGroup=new Object3D();
      benchGroup.position.set(x,0,s*10.09);
      benchGroup.rotation.y=-s*Math.PI/2;
      border.add(benchGroup);
      const seat=new Paint();
      bench(seat,1,0,0);
      seat.mount(benchGroup,'Platform · slatted seat');

      softShadow(ground,x,s*10.13,2.15,1.05,'#14223acf');
      lamp(p,x+1.65,s*10.36,2.89);
      const u=x-1.58,v=s*10.28;
      p.post(u,v,0,.73,.21,iron,.238);
      for(let j=0;j<12;j++){
        const a=tau*j/12;
        p.post(u+.231*Math.cos(a),v+.231*Math.sin(a),.05,.71,.024,green);
      }
      p.post(u,v,.7,.78,.256,green);
      p.post(u,v,.754,.76,.233,iron,0);
      if(x*s<0)for(let i=0;i<2;i++)addFan(border,'stoop-seats',(Math.round(Math.abs(x))+i+4)%10,
        x-.44+i*.83,0,s*9.93,s>0?Math.PI:0,1.41,.97,i===1);
    }
    for(const x of [-8,0,8])flowers(p,foliagePaint,x,s*10.67,rand);
    for(let j=-9;j<=9;j++){
      planting(p,foliagePaint,j*1.87,s*12.42,1.18,rand);
      softShadow(ground,j*1.87,s*12.42,2.53,1.68,'#193642c0');
    }
    for(const x of [-15,-8,-1,7,14]){
      tree(p,bark,foliagePaint,x+rand(),s*(12.68+rand()),4.42+rand(),rand);
      tree(p,bark,foliagePaint,x+2,s*(18.86+rand()),3.7+rand()*1.89,rand);
      for(let i=0;i<24;i++){
        const u=x+rand()*6-3,v=s*(9+rand()*6);
        softShadow(ground,u,v,1.43,1.19,'#25344e61');
      }
    }
    for(let j=-12;j<=12;j++){
      if(j===0)continue;
      const x=j*1.76;
      foliage(foliagePaint,x,.77,s*17,1.29+grove()*.83,.8+grove()*.39,grove);
      foliage(foliagePaint,x,1.52+grove(),s*20.51,2.54,.7+grove()*.61,grove);
      softShadow(ground,x,s*16,2.9,3.84,'#1528398f');
    }
    p.mount(border,'Platform · park lamps and bins');
    bark.mount(border,'Platform · sycamores',barkMap);
    foliagePaint.mount(border,'Platform · hydrangeas and summer canopy',map);
  }
  mountGround(root,ground);
  neighbourhood(root,rand);
}

// Model the projecting awnings and cornice separately from the shaded glazing.
function shopWindows(index:number) {
  const c=canvas(768,256);
  const rect=(u:number,v:number,w:number,h:number,tint:string)=>{
    c.fillStyle=tint;
    c.fillRect(u,v,w,h);
  };
  const tint=['#216254','#984935','#2d526e','#763445'][index];
  rect(0,0,768,256,'#493d42');
  rect(0,4,768,66,tint);
  rect(0,1,768,4,'#e7c397');
  rect(0,58,768,3,'#ffd9ae');
  c.font='bold 44px Georgia';
  c.fillStyle='#fff4cf';
  c.textAlign='center';
  c.fillText(['PARK FLORIST','BAKERY','STATION BOOKS','CORNER DELI'][index],384,48);
  for(let j=0;j<7;j++){
    const u=12+j*107;
    rect(u,75,100,j===3?181:151,'#e2b18a');
    rect(u+5,80,90,j===3?176:142,'#172d38');
    rect(u+9,87,82,111,'#384854');
    rect(u+14,90,72,5,'#fff3bd');
    for(let k=0;k<5;k++){
      if(j===3)break;
      const h=16+((j*3+k*7)%9)*3;
      rect(u+10+k*16,198-h,14,h,['#938875','#bd694e','#66857b','#bf9c71'][(k+index)%4]);
    }
    c.fillStyle='#add5dd38';
    c.beginPath();c.moveTo(u+9,177);c.lineTo(u+62,86);c.lineTo(u+90,86);c.lineTo(u+22,199);c.fill();
    rect(u+5,117,90,5,'#192e39');
    if(j===3)rect(u+76,157,7,33,'#e3bf89');
  }
  return texture(c);
}

function shopfront(p:Paint,x:number,z:number,index:number) {
  p.box(x-.24,3.62,z,.67,.26,11.09,0xf3c494);
  p.box(x-.62,2.65,z,1.26,.13,10.52,0x483642);
  for(let j=0;j<22;j++){
    const u=z+(j-10.5)*.48;
    p.quad([x-.1,2.94,u-.24],[x-.1,2.94,u+.24],[x-1.3,2.63,u+.24],[x-1.3,2.63,u-.24],
      j%2?0xffe3bb:[green,0xb74930,0x354d6f,0x8d374e][index]);
  }
  for(const s of [-1,1])p.box(x-.12,1.8,z+s*5.31,.43,3.6,.32,0xce9e7b);
}

function parkPaths(c:Paper,rand:Rand) {
  c.fillStyle='#b8a88f';
  c.fillRect(-42,-42,84,84);
  c.fillStyle='#576872';
  c.fillRect(-31,-28,62,56);
  c.fillStyle='#dfc8a7';
  c.fillRect(-27,-24,54,48);
  c.fillStyle='#73913c';
  c.fillRect(-24,-21,48,42);
  for(let i=0;i<4;i++){
    c.save();
    c.rotate(i*Math.PI/2);
    c.fillStyle='#c9af91';
    if(i%2)c.translate(0,3);
    c.fillRect(-1.4,10,2.8,12);
    c.fillStyle='#f4e2c9';
    for(let j=-5;j<=5;j++)c.fillRect(j*.54,24.32,.27,3.4);
    for(let j=-25;j<26;j++){
      c.fillStyle='#52433b38';
      c.fillRect(j,21,.036,3);
      c.fillStyle='#26324448';
      c.fillRect(j,23.94,1,.08);
    }
    c.restore();
  }
  for(let i=0;i<510;i++){
    const x=rand()*48-24,z=rand()*42-21;
    softShadow(c,x,z,.6+rand()*3.2,.5+rand()*1.97,'#162b4258');
  }
}
