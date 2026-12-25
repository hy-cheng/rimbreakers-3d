import {
  BufferGeometry, CanvasTexture, Color, DoubleSide, Float32BufferAttribute, Mesh,
  MeshBasicMaterial, Object3D, PlaneGeometry, ShaderMaterial, SRGBColorSpace, Vector3,
} from 'three';
import { courtsideSection } from './courtside';
import { addFan } from './arenaFans';

const end = 14.6, side = 9, rail = 2.64;
const roadX=26, cabX=roadX+1.16, cabZ=5.23;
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
  steel.mount(parent,'Cage · rolled steel');
  const mesh = new Mesh(new PlaneGeometry(half*2,rail-.055),wire);
  mesh.position.set(...point(0,(rail+.055)/2));
  if (across) mesh.rotation.y = Math.PI/2;
  mesh.name = 'Cage · chain link';
  mesh.renderOrder = 3;
  parent.add(mesh);
}

// A feathered contact zone under each row, cut away with the crowd on
// camera turns. Keep the sunlit pavement clear when the stands are hidden.
function crowdShade() {
  const shade=canvas(896,72);
  shade.setTransform(32,0,0,32,448,-288);
  for(const [count,z] of [[39,9.49],[34,10.25]]){
    for(let i=0;i<count;i++){
      const x=(i/(count-1)-.5)*26.3;
      softShadow(shade,x,z,.86,.55,'#18233f6b');
      softShadow(shade,x-.09,z-.04,.46,.19,'#1b203d99');
      softShadow(shade,x+.17,z+.05,.35,.21,'#16182a8f');
    }
  }
  return shadeMaterial(shade);
}

function shadeMaterial(shade:Paper) {
  return new MeshBasicMaterial({
    map:texture(shade),transparent:true,depthWrite:false,side:DoubleSide,toneMapped:false,
  });
}

// Leave air around the backboard and stagger the standing groups around the
// benches. The fence turns through the last few fans into the sideline rows.
function endFans(entrance:Object3D,s:number) {
  const shade=canvas(112,704);
  shade.setTransform(32,0,0,32,-13.35*32,11*32);
  const roll=randomSequence(9103+s);
  let n=0;
  function place(depth:number,z:number,seated:boolean,back:boolean) {
    const x=s*depth;
    const sheet=seated ? 'stoop-seats' : roll()<.56 ? 'park-crowd' : 'block-crowd';
    const index=(n++*7+(s>0?3:8))%10;
    const up=sheet==='block-crowd' && [0,4,6,8].includes(index);
    const height=seated ? 1.32+.09*roll() : (up ? 1.96 : 1.67)+.21*roll();
    // Use illustrated regulars alongside the reacting silhouettes. The bench
    // row and corner groups stay quieter so both clocks remain legible.
    addFan(entrance,sheet,index,x,0,z,Math.atan2(-x,-z),
      height,(back ? .68 : .84)+.15*roll(),roll()>.5,back?0xd6e4ff:0xfff8ef);
    softShadow(shade,depth,z,.54,.47,'#18233f75');
    softShadow(shade,depth-.03,z,.21,.34,'#171c33aa');
  }
  for (const k of [-1,1]) {
    // The bench is visible through gaps in the front rank.
    const near=k===s ? [1.09,1.91,2.63,3.58,4.78,5.55,6.38,7.61,8.42]
                    : [1.28,2.16,2.89,3.79,4.55,5.82,6.56,7.41,8.27];
    for (const u of near) place(15.1+(roll()-.5)*.2,k*(u+.09*(roll()-.5)),false,false);
    for (const u of [1.6,2.58,3.47,4.13,4.82,6.09,7.3,8.74]) {
      if (u===2.58 && k!==s || u===7.3 && k===s) continue;
      const seated=u>3 && u<5;
      place(seated ? 15.98 : 15.83+.15*roll(),k*(u+.08*(roll()-.5)),seated,true);
    }
    for (const [depth,u] of [[13.84,9.51],[14.51,9.5],[15.07,9.12],
                              [13.97,10.28],[14.81,10.24],[15.54,9.81]]) {
      place(depth,k*u,false,u>9.7);
    }
  }
  const contact=new Mesh(new PlaneGeometry(3.5,22),shadeMaterial(shade));
  contact.name='Cage · bench crowd shadows';
  contact.position.set(s*15.1,-.012,0);
  contact.scale.x=s;
  contact.rotation.x=-Math.PI/2;
  entrance.add(contact);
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

// One world-space ground plate outside the apron. Cast dappled shadows
// with the same irregular silhouettes that shape the overhead canopy.
function parkGround(ctx:Paper, leaves:CanvasTexture, rand:Rand) {
  const rect = (x:number,z:number,w:number,h:number,color:string) => {
    ctx.fillStyle=color;
    ctx.fillRect(x,z,w,h);
  };
  rect(-30,-24,60,48,'#92b83d');
  const patch=(x:number,z:number,w:number,h:number,color:string)=>
    softShadow(ctx,x,z,w,h,color);
  const canopy=canvas(256,256);
  canopy.drawImage(leaves.image,0,0,256,256);
  canopy.globalCompositeOperation='source-in';
  canopy.fillStyle='#1f2944';
  canopy.fillRect(0,0,256,256);
  for (let i=0;i<1150;i++) {
    const x=rand()*60-30, z=rand()*48-24;
    if (Math.abs(x)<14 && Math.abs(z)<9) continue;
    const w=.35+1.6*rand(), h=.08+.39*rand();
    ctx.fillStyle=i%2 ? '#c9dc6138' : '#49782829';
    ctx.beginPath();
    ctx.moveTo(x-w,z);
    ctx.lineTo(x-w*.53,z-h*.29);
    ctx.lineTo(x-w*.37,z-h*.55);
    ctx.lineTo(x+w,z-h*.89);
    ctx.lineTo(x+w*.58,z-h*.47);
    ctx.lineTo(x+w*.87,z-h*.22);
    ctx.lineTo(x-w*.42,z+h*.17);
    ctx.fill();
  }
  for(const color of ['#3562304d','#d7ea696a','#eefb925d']){
    ctx.fillStyle=color;
    ctx.beginPath();
    for (let i=0;i<2300;i++){
      const x=rand()*60-30, z=rand()*48-24;
      if(Math.abs(x)<17 && Math.abs(z)<12)continue;
      ctx.moveTo(x,z);
      ctx.lineTo(x+.07,z-.08);
      ctx.lineTo(x+.15,z+.02);
      ctx.lineTo(x+.35,z-.08);
      ctx.lineTo(x+.14,z+.09);
      ctx.closePath();
    }
    ctx.fill();
  }
  // Walkways from each entrance join the loop a few metres past the benches.
  rect(-17.5,-12.1,35,24.2,'#a89181');
  rect(-17.34,-11.96,34.68,23.92,'#e7ceb0');
  for (let i=-16;i<=16;i++) rect(i,-11.96,.032,23.92,'#938e8166');
  for (let i=-11;i<=11;i++) rect(-17.34,i,34.68,.03,'#938e8166');
  for(const s of [-1,1]){
    const road=s*roadX;
    rect(road-2.9,-24,5.8,48,'#e7cfb0');
    rect(road-2.38,-24,4.76,48,'#707780');
    for(let j=-7;j<=7;j++) rect(road-.04,j*3,.08,1.3,'#fff8deaa');
    rect(road-2.57,-24,.09,48,'#a49686');
    rect(road+2.53,-24,.09,48,'#a49686');
    for (const z of [-11,11]) for (let i=-3;i<=3;i++) {
      rect(road+.62*i-.18,z-.86,.36,1.72,'#fffde3dd');
    }
    ctx.beginPath();
    ctx.moveTo(15*s,0);
    ctx.bezierCurveTo(20*s,0,19.8*s,3.2*s,23.45*s,3.2*s);
    ctx.moveTo(-24,17*s);
    ctx.bezierCurveTo(-10,17*s,8,14*s,24,17*s);
    ctx.lineWidth=2.24;
    ctx.strokeStyle='#9d815d';
    ctx.stroke();
    ctx.lineWidth=2.05;
    ctx.strokeStyle='#edd2af';
    ctx.stroke();
    for (const z of [-1,1]) {
      patch(s*16.2,z*4.13,1.1,1.42,'#48394b48');
      patch(s*16.2,z*4.13,.47,1.2,'#3928406e');
      patch(s*15.72,z*6.84,1.4,1.9,'#493d4073');
    }
    patch(s*cabX,s*cabZ,1.17,2.48,'#28273680');
    for (const k of [-1,1]) {
      patch(s*16.91,k*6.29,.31,.24,'#30253c80');
      patch(k*10.45,s*11.35,.31,.24,'#30253c80');
      patch(k*3.85,s*11.55,.31,.24,'#30253c80');
    }
  }
  function treeShadow(x:number,z:number,r:number,noise:Rand) {
    patch(x,z,.92,.68,'#1d2b3f86');
    patch(x+1.2,z-.7,r*1.05,r*.8,'#31435e49');
    for(let j=0;j<145;j++){
      const a=noise()*tau, d=r*Math.sqrt(noise());
      const size=j<13 ? r*.39 : .18;
      const u=size*(.48+noise()), v=size*(.36+noise()*.71);
      ctx.save();
      ctx.translate(x+1.2+d*Math.cos(a),z-.7+.85*d*Math.sin(a));
      ctx.rotate(a*.18-.44);
      ctx.globalAlpha=j<13 ? .16 : .135;
      ctx.drawImage(canopy.canvas,-u,-v,2*u,2*v);
      ctx.restore();
    }
  }
  return {patch,treeShadow};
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
  const lawn = new Mesh(new PlaneGeometry(60,48), new MeshBasicMaterial({ map, toneMapped:false }));
  lawn.rotation.x=-Math.PI/2;
  lawn.position.y=-.024;
  lawn.name='Cage · west walk and lawns';
  root.add(lawn);
}

// Cast-iron park furniture with painted slat edges and curved armrests.
function bench(p:Paint,s:number,z:number) {
  const x=s*16.3;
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

// Manhattan cab at the crossing. Keep its dark glass, tapered canopy and
// small roof lamp legible at the 90-pixel width in the attacking camera.
function taxi(p:Paint,s:number) {
  const cab=s>0, paint=cab ? gold : 0x627b95;
  const x=cabX*s,z=cabZ*s;
  const R=(u:number,y:number,v:number):Point=>[x+s*u,y,z+s*v];
  p.box(x,.281,z,1.72,.245,4.34,0x252a39);
  p.box(x,.579,z,1.82,.432,4.56,paint);
  p.box(x,.838,z,1.74,.14,4.32,paint);
  p.box(x,.36,z,1.84,.107,4.63,0x24273b);
  p.box(x,1.416,z+s*.19,1.32,.084,1.92,paint);
  if (cab) p.box(x,1.536,z+s*.18,.19,.194,.56,0x282937);
  if (cab) p.box(x,1.562,z+s*.18,.197,.124,.511,0xffffec);
  for (const k of [-1,1]){
    p.quad(R(k*.865,.89,-1.57),R(k*.865,.89,1.754),R(k*.644,1.386,1.146),R(k*.644,1.386,-.76),0x203047);
    p.rod(R(k*.842,.881,-1.59),R(k*.628,1.395,-.73),.047,paint);
    p.rod(R(k*.842,.881,1.79),R(k*.628,1.395,1.133),.063,paint);
    p.rod(R(k*.855,.891,.192),R(k*.651,1.401,.179),.041,0x172638);
    if (cab) for(let i=-3;i<=3;i++) p.box(x+.918*k,.576+(i%2===0 ? .076 : 0),z+i*.115,.022,.082,.114,0x292c46);
    p.box(x+.687*k,.655,z-2.281*s,.33,.127,.025,0xffffe6);
    p.box(x+.682*k,.63,z+2.281*s,.299,.14,.027,0xcb4a36);
    for (const v of [-1.49,1.49]){
      p.rod(R(k*.77,.328,v),R(k*.96,.328,v),.334,0x171929,.335,14);
      p.rod(R(k*.963,.328,v),R(k*.964,.328,v),.334,0x171929,0,14);
      p.rod(R(k*.97,.328,v),R(k*.98,.328,v),.181,0xc8e2ef,0,10);
    }
  }
  for(const [a,b] of [[-1.57,-.76],[1.754,1.146]]){
    p.quad(R(-.865,.89,a),R(.865,.89,a),R(.644,1.386,b),R(-.644,1.386,b),0x477193);
  }
}


// Torn patches of pale bark against the darker, ridged trunk.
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
        rand()<.16 ? 0xffd9d3 : 0xfffeed);
      p.quad([px,py,pz-.085],[px+.037,py+.066,pz],[px,py,pz+.061],[px-.052,py-.033,pz],0xfff4d1);
    }
  }
}

// A long, low bough beyond each baseline. Let the skyline show through
// between its small sprays of leaves and the heavier crown behind it.
function overhang(p:Paint,bark:Paint,leaves:Paint,base:Point) {
  const [x,y,z]=base, dx=Math.sign(x), dz=-Math.sign(z);
  const light=randomSequence(Math.round(1883+x*17+z*102));
  const tip=(u:number,h:number,d:number):Point=>[x+dx*u,y+h,z+dz*d];
  const long=x*z<0;
  const reach=(long ? 5.11 : 4.05)+light()*.49;
  const h=(long ? 2.47 : 2.06)+light()*.48;
  const a=tip(.48,.72,.91), b=tip(.67,1.44,1.63);
  const c=tip(.57,2.02,2.97), d=tip(.93,2.05,3.92), e=tip(.73,h,reach);
  bark.trunk([
    [...base,.24],[...a,.236],[...b,.196],[...c,.138],[...d,.099],[...e,.042],
  ]);
  const spur=tip(-.12,h+.45,3.53);
  bark.trunk([[...b,.12],[...tip(.68,2.47,2.05),.084],[...spur,.034]]);
  const high=tip(.27,3.38,1.76);
  bark.trunk([[...a,.154],[...tip(.82,2.27,1.18),.09],[...high,.036]]);
  foliage(leaves,...high,1.57,1.26,light);
  foliage(leaves,...tip(1.32,3.89,3.3),1.45,1.27,light);
  foliage(leaves,...tip(.39,2.35,.96),.96,.87,light);
  for(const [joint,up,inward] of [[c,1.03,.16],[d,.42,.52],[e,.38,.71],[spur,.48,.63]] as const){
    for(let j=0;j<5;j++){
      const u=light()-.5, v=light()-.5;
      const point:Point=[joint[0]+u*2.35,joint[1]+up+v*.96,joint[2]+dz*(inward+light()*.65)];
      p.rod(joint,point,.048,0x5b4032,.018,5);
      const size=.38+.64*light();
      foliage(leaves,...point,size,1.02+.45*light(),light);
    }
  }
}

// Fork the trunk over the spectators, with a lit side branch reaching toward
// the foreground. Small broken planes in its bark suggest the mottled patches
// on the big London plane trees in city parks.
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
  if(Math.abs(x)>20) overhang(p,bark,leaves,fork);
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

export function detailCage(root:Object3D) {
  const rand=randomSequence(117883);
  const beds=randomSequence(3645);
  const ctx=canvas(1920,1536);
  ctx.setTransform(32,0,0,32,960,768);
  const map=summerLeaves(randomSequence(3876)), barkMap=planeBark(randomSequence(5833));
  const {patch,treeShadow}=parkGround(ctx,map,randomSequence(7732));
  const mesh=chainLink();
  const shade=crowdShade();

  for (const s of [-1,1]) {
    fence(courtsideSection(root,'x',s*end),mesh,true,s);
    fence(courtsideSection(root,'z',s*side),mesh,false,s);

    const entrance=courtsideSection(root,'x',s*16);
    endFans(entrance,s);
    const furniture=new Paint(), shrubs=new Paint();
    for (const k of [-1,1]) {
      bench(furniture,s,4.13*k);
      flowers(furniture,shrubs,s*17.43,k*7.18,rand);
      lamp(furniture,s*16.91,k*6.29,3.18);
      for(const [x,z] of [[18.3,8.4],[21.9,6.51],[22.64,9.22],[28.6,8.36]]){
        planting(furniture,shrubs,x*s,k*z,1.23,beds);
        patch(x*s,k*z,1.47,.95,'#2532454d');
      }
      for (let i=0;i<7;i++){
        const a=28.96*s,u=k*(.8+i*2.7),b=u+2.7*k;
        furniture.post(a,u,0,.84,.042);
        furniture.rod([a,.72,u],[a,.72,b],.028,iron);
        furniture.rod([a,.34,u],[a,.34,b],.018,iron);
      }
    }
    taxi(furniture,s);
    furniture.mount(entrance,'Cage · bench slats, acorn lamps and cross-street');
    shrubs.mount(entrance,'Cage · hydrangeas',map);

    const border=courtsideSection(root,'z',s*side);
    const crowd=new Mesh(new PlaneGeometry(28,2.25),shade);
    crowd.name='Cage · crowd shadows';
    crowd.position.set(0,-.012,s*10.125);
    crowd.rotation.x=-Math.PI/2;
    crowd.scale.y=s;
    border.add(crowd);
    const wood=new Paint(), bark=new Paint(), leaves=new Paint();
    for (const k of [-1,1]){
      lamp(wood,k*10.45,s*11.35,3.49);
      lamp(wood,k*3.85,s*11.55,3.35);
      for (const x of [2.8,6,8.2,13.87,15.9]){
        planting(wood,leaves,k*x,s*13.4,1.37,beds);
        patch(k*x,s*13.4,1.56,.99,'#25324557');
      }
      for (let x=0;x<=17;x+=3) planting(wood,leaves,k*x,s*(18.6+beds()*1.26),2.14,beds);
      for(const [u,v,r] of [[6.6,13.85,4.34],[14.54,13.53,3.78],[21.25,14.37,3.22]]){
        const x=k*u+rand()*1.05,z=s*v;
        tree(wood,bark,leaves,x,z,r,rand);
        treeShadow(x,z,r,rand);
      }
    }
    tree(wood,bark,leaves,s*2.45,s*18.45,3.05,rand);
    treeShadow(s*2.45,s*18.45,3.05,rand);
    wood.mount(border,'Cage · plane trees and park lights');
    bark.mount(border,'Cage · London plane bark',barkMap);
    leaves.mount(border,'Cage · summer canopy',map);
  }
  mountGround(root,ctx);
}
