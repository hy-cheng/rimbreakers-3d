import {
  CanvasTexture, type Texture, DoubleSide, Mesh, MeshBasicMaterial,
  Object3D, PlaneGeometry, ShaderMaterial, SRGBColorSpace,
} from 'three';
import { courtsideSection } from './courtside';
import { addFan, type Artwork } from './arenaFans';
import { Paint, type Paper, type Point, type Rand } from './platformMesh';
import { bandstand, basin, bench, flowerBed, lawns, terrace } from './platformPark';
import { train, terminal, ticketHall } from './platformRail';
import { parkDistrict } from './platformDistrict';

const end = 14.6, side = 9, rail = 2.86;
const gold = 0xfdd102;
const iron = 0x25283a;
const tau = Math.PI * 2;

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

function fence(parent:Object3D, across:boolean, sign:number, railHeight=rail) {
  const rail=railHeight;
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
  const mesh = new Mesh(new PlaneGeometry(half*2,rail-.055),chainLink());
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

function lamp(p:Paint,x:number,z:number,height:number) {
  p.post(x,z,-.026,.085,.23);
  p.post(x,z,-.022,-.021,.332,0x907a64,0);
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
  leaves.spray(x,y+r*.21,z,r*.82,r*.57,a+1,r*.23,light*1.05);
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
  const crown=randomSequence(217+Math.round(r*1024));
  foliage(leaves,x+u*2.35,h*1.48,z-v*1.16,r*.47,.83,crown);
  foliage(leaves,ax-u*2.45,h*1.27,az-v*2.2,r*.34,.86,crown);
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
  p.rod([16.06,3.65,-4.54],[16.36,3.65,-4.54],.5,iron,.5,36);
  p.post(16.2,-4.54,4.11,5.12,.053);
  panel(parent,c,16.05,3.65,-4.54,1.02,1.02,'enamel clock');
}

// In the line's local frame X crosses the tracks and Z runs towards the hall.
// The far landing turns over the express to meet the ticket hall at roof level.
function concourse(p:Paint) {
  const cream=0xffe2b7, shade=0x103a39, steel=0x407972;
  p.box(28.1,deck-.7,0,9.4,1.4,52,0x756966);
  p.box(28.1,deck-.04,0,9.4,.08,52,0xcdb798);
  p.box(23.71,deck+.01,0,.43,.03,52,gold);

  // Set the second canopy back from the stairs. Expose the bracketed
  // underside and clerestory between its eaves and the roof of the train.
  for(let i=-5;i<=5;i++){
    const z=i*4.6;
    p.box(29.6,6.58,z,4.95,.23,4.6,shade);
    p.box(29.6,6.75,z,5.07,.11,4.6,cream);
    p.box(29.6,6.91,z,5.18,.21,4.6,steel);
    for(let j=0;j<5;j++)p.box(29.6,7.04,z-2.3+j*.92,5.18,.06,.064,shade);
    p.box(27.56,6.33,z,.22,.27,4.6,green);
    p.post(27.56,z,deck,6.43,.15,green);
    p.post(27.56,z,5.12,5.29,.21,steel);
    p.box(29.6,6.35,z,4.88,.26,.21,green);
    for(const s of [-1,1]){
      p.rod([27.56,5.22,z],[27.56,6.27,z+s*1.37],.097,green);
      p.rod([27.56,5.65,z],[27.56,6.27,z+s*.62],.052,steel);
    }
  }

  const landing=7.7, start=9, width=2.2;
  p.box(25.3,landing-.27,14,width,.54,10,green);
  p.box(25.3,landing-.06,14,width+.08,.13,10,cream);
  p.box(21.28,landing-.27,20.1,10.24,.54,width,green);
  p.box(21.28,landing-.06,20.1,10.24,.13,width+.08,cream);
  for(const z of [9.3,14.5,19.9]){
    for(const x of [24.48,26.12]){
      p.box(x,4.26,z,.28,5.88,.31,green);
      p.box(x,6.38,z,.37,.14,.4,steel);
      for(const s of [-1,1])p.rod([x,6.38,z],[x,7.23,z+s*.85],.092,green);
    }
  }
  const steps=36, rise=(landing-deck)/steps, run=.3;
  for(let j=1;j<=steps;j++){
    const z=start-(j-.5)*run, y=landing-(j-1)*rise;
    p.box(25.3,y-.2,z,width,.4,run,shade);
    p.box(25.3,y-.04,z,width,.08,run,cream);
  }
  for(const x of [24.2,26.4]){
    const endZ=start-steps*run;
    p.rod([x,landing-.27,start],[x,deck-.27,endZ],.22,green,.22,4);
    const stop=x===24.2?19:21.2;
    for(const h of [.53,1.08]){
      p.rod([x,landing+h,start],[x,deck+h,endZ],.053,green);
      p.rod([x,landing+h,start],[x,landing+h,stop],.053,green);
    }
    for(let j=0;j<=steps;j+=2){
      const y=landing-j*rise;
      p.post(x,start-j*run,y-.26,y+1.08,.043,green);
    }
    for(let j=1;j<=16;j++)p.post(x,start+(stop-start)*j/16,landing-.14,landing+1.09,.05,green);
  }
  for(const z of [19,21.2]){
    const x=z===19?24.2:26.4;
    for(const h of [.53,1.08])p.rod([16.16,landing+h,z],[x,landing+h,z],.053,green);
    for(let j=0;j<15;j++)p.post(16.16+(x-16.16)*j/15,z,landing,landing+1.08,.05,green);
  }

  // Hooded signal heads on the far platform, clear of the carriage roof.
  for(const z of [-15,-7]){
    p.post(23.74,z,deck,7.49,.092,iron);
    p.box(23.74,7.32,z,.46,1.53,.64,iron);
    for(let j=0;j<3;j++){
      const y=7.78-j*.46;
      p.box(23.43,y+.19,z,.35,.055,.49,iron);
      p.rod([23.51,y,z],[23.45,y,z],.158,j===0?0xff4739:0x10192a,0,12);
    }
  }
}

function station(parent:Object3D,art:Artwork) {
  const p=new Paint();
  concourse(p);
  terminal(parent,p,art.get('platform-concourse')!);
  const cars=new Object3D(),body=new Paint();
  cars.position.x=-1.42;
  parent.add(cars);
  train(cars,body,art.get('platform-express')!);
  body.mount(cars,'Platform · carriages');
  // Solid plinth on the court side, with capped masonry wings wrapping
  // back across the ends of the public platform to the railway boundary.
  p.box(21.5,.69,0,3.24,1.36,82,0x253443);
  p.box(23.26,1.89,0,.25,2.94,82,0x546465);
  p.box(18.39,deck-.39,0,3.06,.76,35.2,0x9e968b);
  p.box(18.39,deck-.04,0,3.12,.08,35.2,0xe1cdb1);
  p.box(17.07,deck+.013,0,.5,.048,35.2,gold);
  p.box(19.6,deck+.013,0,.45,.048,35.2,gold);
  p.box(16.84,deck-.08,0,.08,.13,35.2,gold);
  for(const s of [-1,1]){
    const z=s*17.48;
    p.box(18.38,1.73,z,3.16,2.26,.27,0x506663);
    p.box(18.38,2.89,z,3.28,.15,.38,0xd3bd99);
    p.box(19.78,1.73,s*29.22,.32,2.26,23.56,0x506663);
    p.box(19.78,2.89,s*29.22,.42,.15,23.56,0xd3bd99);
    for(let j=0;j<5;j++){
      const u=s*(17.52+j*2.26);
      p.box(19.59,1.78,u,.28,2.47,.33,green);
      p.box(19.59,3.06,u,.43,.12,.48,0xe5cca4);
      if(j<4)p.box(19.6,1.96,u+s*1.13,.06,1.29,1.86,0x324945);
    }
    for(let j=0;j<3;j++)p.box(17.35+j,2.1,z-s*.15,.83,1.08,.05,0x344a47);
  }
  for(let i=-45;i<=45;i++){
    const z=i*.39;
    p.box(17.08,deck+.04,z,.46,.012,.028,0x9d6631);
    if(i%3===0)p.box(18.4,deck+.004,z,2.11,.01,.019,0x75665f);
    if(i%8!==0)continue;
    p.box(17.49,.48,z,1.08,.98,.7,0x91897f);
    p.box(17.49,.73,z,1.28,.45,1.15,0x706d6c);
    p.box(16.93,.46,z,.04,.9,.39,0x726c6e);
  }
  for(let i=-3;i<=3;i++){
    const z=i*5.6;
    p.box(17.37,5.17,z,2.35,.2,5.6,0x573f35);
    p.box(17.37,5.32,z,2.5,.14,5.6,0xffe2b7);
    p.box(17.37,5.46,z,2.46,.18,5.6,0x91a0bb);
    p.box(16.12,5.42,z,.08,.09,5.6,iron);
    for(let j=-3;j<=3;j++)p.box(17.37,5.57,z+j*.8,2.46,.055,.046,0x405067);
    for(const x of [16.98,18.42]){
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
    p.box(17.37,4.95,z,2.42,.23,.18,green);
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
  p.box(16.2,5.08,-4.54,.37,.18,.18,green);
  // Covered walk into the short-end hall.
  p.box(18.34,deck-.14,15.87,3.2,.27,8.4,0xd6bc94);
  for(const z of [13.1,14.22,15.13,16.7]){
    p.post(18.84,z,deck,5.01,.094,green);
    p.box(18.84,5,z,2.38,.18,.17,green);
  }
  // Stagger pairs and families between the columns. Each portrait occurs once.
  const passengers=[
    [-12.26,18.08,2],[-10.23,17.56,1],[-6.57,18.72,15],
    [-3.48,17.7,18],[1.88,18.8,13],[5.44,18.06,0],
    [7.37,18.93,12],[10.81,18.34,16],
  ];
  for(const [z,x,id] of passengers){
    addFan(parent,id>=10?'park-crowd':'block-crowd',id%10,x,deck,z,-Math.PI/2,1.69+id%4*.054,.93,id%3===0);
    p.post(x+.09,z,deck+.008,deck+.014,.34,0x92887b,0);
  }
  p.mount(parent,'Platform · riveted arcade, elevated line and express');
}


// Keep the closest fence and bleachers on their original cutaway. Everything
// beyond the first path is world geometry, including its markings and shade.
function commons(root:Object3D,c:Paper,map:Texture,barkMap:Texture) {
  const p=new Paint(),bark=new Paint(),leaves=new Paint(),rand=randomSequence(730917);
  const shade=(x:number,z:number,w:number,d:number,col='#18263bad')=>softShadow(c,x,z,w,d,col);
  function canopy(x:number,z:number,r:number){
    tree(p,bark,leaves,x,z,r,rand);
    shade(x,z,1.36,1.15,'#132733eb');
    c.save();
    c.lineWidth=.44;c.lineCap='round';c.strokeStyle='#12324369';
    c.beginPath();c.moveTo(x,z);c.lineTo(x+2,z-1.1);c.stroke();c.restore();
    // Individual gaps between clusters let the path catch the sun.
    for(let t=0;t<28;t++){
      const a=rand()*tau,s=rand()*r*.92;
      shade(x+2+s*Math.cos(a),z-1.1+s*Math.sin(a),.68+r*rand()*.35,.62+r*rand()*.3,'#142e4c71');
    }
  }
  for(const [x,z,r] of [
    [-29.2,-10.12,5.27],[-35,-8.96,6.11],[-34,-.7,4.51],[-36.52,8.02,5.68],
    [-30,13.35,4.72],[-22.55,12.65,4.68],[-35.6,16.59,5.39],
    [-18.21,21.43,5.38],[-12.11,29.84,5.63],[-6.12,30.06,4.96],[6.29,29.8,5.34],
    [13.96,28.63,5.51],[19.38,17.51,4.72],[23.78,11.97,5.85],
    [32.33,12.52,5.37],[32,-4.23,4.65],[30.22,2.34,5.8],
  ])canopy(x,z,r);
  for(const [x,z,rx,rz,h] of [
    [-21.88,-3.69,1.34,1.76,3],[-22.72,4.16,1.23,1.69,0],
    [-25.22,8.94,1.83,1.26,2],[-27.84,.2,1.72,.73,1],
    [-22.85,10.23,1.09,2.16,4],[-30,-8.14,2.55,1.38,0],[-31.21,1.3,1.21,.81,3],
    [-16.59,16.1,1.86,1.28,4],[-4.31,16.17,1.95,1.26,0],[4.6,16,2,1.34,3],
    [9.42,23.75,2.21,1.85,2],[19.3,13.49,2.48,1.25,5],[28,7.67,2.83,1.86,0],
  ]){
    flowerBed(p,x,z,rx,rz,Math.ceil(17*rx*rz),rand,h);
    shade(x+.18,z-.23,rx*1.55,rz*1.59,'#11232eee');
    for(let k=0;k<9;k++)foliage(leaves,x+Math.cos(k*2.4)*rx*.63,.32,z+Math.sin(k*2.4)*rz*.58,.48+rand()*.27,.8,rand);
  }

  bandstand(p,-29,5.55);
  for(const [x,z,r] of [[-29,5.55,3.99],[-27,4.64,3.66],[-28.65,-3.6,3.16]])shade(x,z,r,r,'#182342e2');
  basin(p,-28.65,-3.6);
  terrace(p,2,22);
  for(const [x,z] of [[-1.22,22.23],[2.09,20.61],[4.95,22.98]]){
    shade(x,z,.95,.86);shade(x+1.26,z-.7,2.05,1.95);
  }
  for(const [x,z,across,front] of [
    [-25.48,-.52,1,1],[-24.45,7.55,1,-1],[-32.55,-2.92,1,1],
    [-26.61,-9.73,0,1],[-34.5,6.8,1,1],[-14.43,18.76,1,1],
    [-2.02,17.01,1,1],[2.4,16.57,1,-1],[12,19.81,0,1],[19,23.09,0,-1],
    [15.89,8.96,1,1],
  ]){
    bench(p,x,z,!!across,front);
    shade(x+.18,z-.11,across?.81:1.83,across?1.77:.74);
    c.save();c.translate(x,z);
    if(across)c.rotate(Math.PI/2);
    c.fillStyle='#17243a53';
    c.fillRect(-1.16,-.34,2.32,.73);
    for(const s of [-.91,.91])for(const k of [-.31,.31])shade(s,k,.23,.16,'#12262be9');
    c.restore();
  }
  for(const [x,z] of [[-21.66,1.74],[-23.49,-7.56],[-32.65,1.01],[-24,8.01],[-27.92,10.69],[-34,10.98],
    [-14.36,20.39],[.74,17.57],[7.38,21.4],[13.5,19.79],[18.98,10.22],[24.76,8.63]]){
    lamp(p,x,z,3.34);shade(x,z,.64,.57);shade(x+.97,z-.6,.5,.35);
  }
  // Broken hedgerows, staggered below the frame of the far apartments.
  for(let i=0;i<70;i++){
    const x=i<27?-37.46+3.57*rand():-32+(i-27)*1.54;
    const z=i<27?-10.33+i*1.75:33+rand()*3.38;
    const r=1.22+1.46*rand();
    for(let j=0;j<3;j++)foliage(leaves,x+.48*j,.54+j*.55,z+.35*j,r,.45+.16*j,rand);
    shade(x,z,3,3);
  }
  p.mount(root,'Platform · bandstand, fountain and cafe garden');
  bark.mount(root,'Platform · spreading plane trees',barkMap);
  leaves.mount(root,'Platform · layered canopy',map);
}

// The broadcast end pan looks down the length of the ticket hall. Carry
// the platform ironwork over a standing-seam roof and three glazed bays.
function hallRoof(p:Paint) {
  const x=21.4;
  p.box(x,6.62,.37,6.86,.27,19.98,green);
  p.box(x,6.81,.37,6.92,.12,19.99,0xdad5b7);
  p.box(x,6.89,.37,6.76,.061,19.86,0x456767);
  for(let j=-12;j<=12;j++){
    const z=.37+j*.819;
    p.box(x,6.932,z,6.66,.046,.061,0x324f54);
    p.box(x,6.961,z-.024,6.66,.019,.024,0x83a09a);
  }
  for(const s of [-1,1]) p.box(x+s*3.26,6.945,.37,.12,.065,19.81,0x264744);
  for(const mid of [-5.71,.37,6.45]) {
    p.box(x+.12,6.984,mid+.11,4.18,.03,5.68,0x233b40);
    p.box(x,7.067,mid,3.96,.22,5.46,green);
    p.box(x,7.183,mid,4.04,.064,5.51,0x8baba2);
    for(const side of [-1,1]){
      const at=(u:number,z:number,lift=0):Point=>[x+side*1.94*u,7.93-.72*u+lift,z];
      const glass=side<0 ? [0x79b0ba,0x8bbdc4,0x72a6b3] : [0x4a7784,0x558697,0x527c89];
      for(let i=0;i<6;i++){
        const lo=mid-2.67+i*.89,hi=lo+.89;
        p.quad(at(0,lo),at(0,hi),at(1,hi),at(1,lo),glass[i%3]);
        // Broken ribbons of reflected sky across the panes.
        const a=.32+Math.sin(i*1.3+mid)*.13;
        p.quad(at(a,lo,.009),at(a+.16,hi,.009),at(a+.26,hi,.009),at(a+.09,lo,.009),0xbdd9d7,side<0?.96:.68);
      }
      for(let i=-3;i<=3;i++){
        const z=mid+i*.89;
        p.rod(at(0,z),at(1,z),.052,green);
      }
      const end=mid+side*2.67;
      p.quad([x-side*1.94,7.21,end],[x-side*.047,7.913,end],at(.024,end),at(1,end),0x245049);
      p.box(x+side*1.94,7.22,mid,.098,.11,5.43,green);
    }
    p.box(x,7.974,mid,.162,.12,5.48,green);
  }
}

function stationHouse(parent:Object3D,map:Texture) {
  const p=new Paint();
  ticketHall(parent,p,map);
  hallRoof(p);
  p.box(17.46,.04,.37,1.47,.13,19.63,0xc8bba8);
  p.box(16.25,.016,.37,1.08,.046,19.78,0xab9784);
  // Canopies project above the lettering so the game camera sees the entire name.
  for(const [z,w] of [[-5.56,6.9],[8.34,3.2]]){
    p.box(17.09,4.21,z,2.32,.18,w,green);
    p.box(15.92,4.19,z,.12,.08,w,0xffe6bc);
    for(let j=0;j<=12;j++)p.box(17.09,4.33,z+w*(j/12-.5),2.31,.09,.058,0x558277);
    for(const s of [-1,1]){
      const u=z+s*(w/2-.14);
      p.post(16.13,u,0,4.18,.087,green);
      p.post(16.13,u,0,.45,.148,green);
      p.rod([16.13,3.51,u],[17.05,4.18,u],.063,green);
    }
  }
  for(let j=0;j<3;j++){
    const z=.59+2.03*j;
    p.box(18.02,1.02,z,.49,.094,1.78,0xd9b794);
    p.box(17.75,1.02,z,.04,.07,1.78,green);
  }
  for(let j=0;j<5;j++){
    const x=18.64+j*1.28;
    p.box(x,3.27,10.17,1.17,6.5,.19,0xcd8158);
    p.box(x,3.15,10.29,.95,4.78,.13,green);
    p.box(x,3.15,10.38,.78,4.55,.08,0x497281);
    for(let k=0;k<6;k++)p.box(x,1.09+k*.81,10.46,.91,.08,.11,green);
  }
  p.mount(parent,'Platform · portico, returns and ticket counters');
}

// Keep each row and its contact marks in the same fence cutaway. Leave
// the centre of each baseline open for the hoop and the station entry clear.
function standingRow(group:Object3D,across:boolean,s:number) {
  const rand=randomSequence((across?2374:8413)+s*61);
  const front=across
    ? s>0?[-8,-7.12,-6.24,-3.65,-2.78,-1.95,1.78,2.55,3.53,4.31,6.37,7.27,8.11]
         :[-8.04,-7.26,-5.33,-4.52,-3.69,-2.82,-1.86,1.94,2.81,4.64,5.51,6.41,7.82]
    : s<0?[-13.15,-12.32,-11.5,-9.56,-8.73,-7.82,-6.96,-5.15,-4.3,-2.35,-1.49,-.65,.22,2.3,3.17,4.02,5.89,6.72,7.58,9.49,10.32,11.16,12.06,13.6]
         :[-13.44,-12.54,-11.63,-9.52,-8.67,-6.94,-6.08,-5.26,-4.33,-2.68,-1.82,1.56,2.45,3.31,4.16,6.06,6.97,8.73,9.58,10.44,12.46,13.35];
  const rear=across?(s>0?[-7.58,-3.16,2.08,4.63]:[-7.61,-4.04,-2.36,3.25,6.04])
    :s>0?[-12.06,-5.71,-2.21,1.97,4.65,9.13,12.98]:[];
  const order=Array.from({length:20},(_,i)=>i);
  for(let i=19;i>0;i--){
    const j=Math.floor(rand()*(i+1));
    [order[i],order[j]]=[order[j],order[i]];
  }
  const shade=canvas(64,64);
  softShadow(shade,32,32,32,32,'#162033df');
  const shadows=new Paint();
  for(const [i,u] of [...front,...rear].entries()){
    const back=i>=front.length;
    const offset=s*((across?end:side)+(back?1.12:.38)+rand()*.15);
    const [x,z]=across?[offset,u]:[u,offset];
    const id=order[i%20];
    addFan(group,id<10?'park-crowd':'block-crowd',id%10,x,-.018,z,
      Math.atan2(-x,-z),1.64+rand()*.25,back?.79:.96,rand()>.5);
    shadows.spray(x,-.015,z,.53,0,0,.33,1);
  }
  shadows.mount(group,'Platform · crowd contact',texture(shade),true);
}

export function buildVenue(root:Object3D,art:Artwork):void {
  const rand=randomSequence(9328), map=summerLeaves(rand), barkMap=planeBark(rand);
  const ground=canvas(2016,2016);
  ground.setTransform(24,0,0,24,1008,1008);
  lawns(ground,randomSequence(174));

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
    fence(baseline,true,s,s===1?2.24:rail);
    standingRow(baseline,true,s);
    const beyond=courtsideSection(root,'x',s*16.4);
    const back=new Paint(), bed=new Paint(), trunks=new Paint();
    if(s===1)stationHouse(beyond,art.get('platform-station')!);
    for(let i=-7;i<=7;i++){
      if(s===1 ? i<0 || i>4 : Math.abs(i)<=1)continue;
      const x=s===1?16.94:-18.45;
      planting(back,bed,x,i*1.46,1,rand);
      softShadow(ground,x,i*1.46,1.65,1.74,'#10283bbc');
    }
    if(s===-1){
      for(const z of [-6.47,5.33,9.82]){
        tree(back,trunks,bed,-20-rand()*2,z,4.15+rand()*1.46,rand);
        lamp(back,-16.7,z,3.24);
      }

    } else {
      tree(back,trunks,bed,17.21,11.96,4.61,rand);
      flowers(back,bed,16.78,6.25,rand);
    }
    back.mount(beyond,'Platform · park entrance');
    trunks.mount(beyond,'Platform · end grove',barkMap);
    bed.mount(beyond,'Platform · trackside planting',map);
    const border=courtsideSection(root,'z',s*side);
    fence(border,false,s,s===-1?1.68:rail);
    standingRow(border,false,s);
    if(s===-1){
      const line=courtsideSection(root,'z',-9.28);
      // Local +X points away from the platform edge. Run the full line
      // parallel to world X so the default Broadcast camera faces the cars.
      line.rotation.y=Math.PI/2;
      line.position.set(0,-.83,6.76);
      station(line,art);
      continue;
    }
    const p=new Paint(), foliagePaint=new Paint(), bark=new Paint();
    for(const x of [-11.7,-4.5,4.5,11.7]){
      lamp(p,x+1.65,s*10.36,2.89);
      const u=x-1.58,v=s*10.28;
      p.post(u,v,0,.73,.21,iron,.238);
      for(let j=0;j<12;j++){
        const a=tau*j/12;
        p.post(u+.231*Math.cos(a),v+.231*Math.sin(a),.05,.71,.024,green);
      }
      p.post(u,v,.7,.78,.256,green);
      p.post(u,v,.754,.76,.233,iron,0);

    }
    for(const x of [-8,0,8])flowers(p,foliagePaint,x,s*10.67,rand);
    for(let j=-9;j<=9;j++){
      if(Math.abs(j)<2)continue;
      planting(p,foliagePaint,j*1.87,s*12.42,1.18,rand);
      softShadow(ground,j*1.87,s*12.42,2.53,1.68,'#193642c0');
    }
    for(const x of [-15,-8,7,14]){
      tree(p,bark,foliagePaint,x+rand(),s*(12.68+rand()),4.42+rand(),rand);
      tree(p,bark,foliagePaint,x+2,s*(18.86+rand()),3.7+rand()*1.89,rand);
      for(let i=0;i<24;i++){
        const u=x+rand()*6-3,v=s*(9+rand()*6);
        softShadow(ground,u,v,1.43,1.19,'#25344e61');
      }
    }
    for(let j=-12;j<=12;j++){
      if(Math.abs(j)<5||j===-7||j===-8||j===-10||j===9)continue;
      const x=j*1.76;
      foliage(foliagePaint,x,.77,s*17,1.29+grove()*.83,.8+grove()*.39,grove);
      foliage(foliagePaint,x,1.52+grove(),s*20.51,2.54,.7+grove()*.61,grove);
      softShadow(ground,x,s*16,2.9,3.84,'#1528398f');
    }
    p.mount(border,'Platform · park lamps and bins');
    bark.mount(border,'Platform · sycamores',barkMap);
    foliagePaint.mount(border,'Platform · hydrangeas and summer canopy',map);
  }
  commons(root,ground,map,barkMap);
  mountGround(root,ground);
  parkDistrict(root,art.get('summer-park')!,art.get('platform-backdrop')!);
}
