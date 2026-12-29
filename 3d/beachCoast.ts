import { BackSide, BoxGeometry, Mesh, PlaneGeometry, ShaderMaterial, type Object3D } from 'three';
import type { BeachPeople } from './beachPeople';
import { Paint, type Point } from './platformMesh';
import { beachRandom, Contact } from './beachDetail';
import { scenicMap } from './scenicMap';
import { Ground } from './beachSun';

const chrome=0xe0e2db;

const noiseGLSL=/* glsl */`
  float hash(vec2 p) {
    vec3 v=fract(p.xyx*vec3(.1031,.1030,.0973));
    v+=dot(v,v.yzx+33.33);
    return fract((v.x+v.y)*v.z);
  }
  float noise(vec2 p) {
    vec2 i=floor(p), f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
               mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
  }
`;

// Only orientation affects the cloud layer. The seaward horizon continues
// beyond the water mesh without a wall crossing the court during a turnover.
function pacificSky(root:Object3D) {
  const sky=new Mesh(new BoxGeometry(),new ShaderMaterial({
    side:BackSide,depthWrite:false,toneMapped:false,
    vertexShader:`
      varying vec3 direction;
      void main() {
        direction=position;
        vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position=clip.xyww;
      }`,
    fragmentShader:`${noiseGLSL}
      varying vec3 direction;
      void main() {
        vec3 ray=normalize(direction);
        float h=ray.y;
        vec3 haze=vec3(.796,.878,.91);
        vec3 sky=mix(haze,vec3(.27,.70,.96),smoothstep(-.03,.16,h));
        sky=mix(sky,vec3(.065,.40,.82),smoothstep(.09,.48,h));
        vec2 p=ray.xz/(max(h,.0)+.145)*vec2(2.3,3.7);
        float cloud=.53*noise(p)+.29*noise(p*2.2)+.12*noise(p*5.1)+.06*noise(p*13.);
        float cover=smoothstep(.54,.71,cloud)*smoothstep(.003,.072,h);
        sky=mix(sky,vec3(.99,.977,.94),cover*.88);
        gl_FragColor=vec4(sky,1.);
      }`,
  }));
  sky.name='Pacific sky at infinity';
  sky.frustumCulled=false;
  sky.renderOrder=4;
  root.add(sky);
}

function surf(root:Object3D) {
  // No water geometry behind either basket or inland. The first few metres
  // overlap the sloping wet sand, leaving a broken, view-independent tide line.
  const sea=new Mesh(new PlaneGeometry(480,186).rotateX(-Math.PI/2),new ShaderMaterial({
    toneMapped:false,
    vertexShader:`
      varying vec3 world;
      void main() {
        world=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:`${noiseGLSL}
      varying vec3 world;
      void main() {
        vec2 q=world.xz;
        float bank=noise(q*.14);
        float dist=q.y-58.+bank*2.;
        float swell=noise(vec2(q.x*.37,q.y*3.3+2.*bank));
        float glints=noise(q*vec2(1.26,18.)+swell);
        vec3 col=mix(vec3(.19,.75,.74),vec3(.065,.42,.68),smoothstep(.0,38.,dist));
        col+=(swell-.43)*.18+smoothstep(.77,.91,glints)*.24;
        float breaker=abs(fract(.158*dist+.09*swell)-.5);
        float foam=max(1.-smoothstep(1.,4.,dist),1.-smoothstep(.04,.18,breaker));
        col=mix(col,vec3(.96,.98,.98),foam*(1.-smoothstep(6.,21.,dist))*(.65+.35*glints));
        col=mix(col,vec3(.796,.878,.91),smoothstep(31.,71.,-(mat3(viewMatrix)*world).z));
        gl_FragColor=vec4(col,1.);
      }`,
  }));
  sea.name='Pacific surf';
  sea.position.set(0,-1.28,147);
  root.add(sea);
}

// The boardwalk ends in a low sea cliff in one direction. The ridge is
// interrupted inland, with lower, paler rock behind the first line of houses.
function headland(root:Object3D) {
  const p=new Paint(),roll=beachRandom(387);
  for(let j=0;j<3;j++){
    const r=181-j*17;
    let a:Point=[0,0,0],b:Point=[0,0,0];
    for(let i=0;i<=196;i++){
      const t=i/196,angle=-.32+t*3.83;
      const u=r*Math.cos(angle),v=-r*Math.sin(angle);
      const peak=6.8+2.2*Math.sin(21*t)+2.8*Math.sin(34*t+j)
        +9*Math.exp(-(((t-.877)*14)**2))+roll()*1.9;
      const top:Point=[u,Math.min(1,12*t,10*(1-t))*peak*(1-j*.18)-1,v],base:Point=[u,-3,v];
      if(i)p.quad(b,base,top,a,[0xbaccd9,0xa4bbce,0x90adbf][j],1-.035*roll());
      a=top;b=base;
    }
  }
  p.mount(root,'Coastal foothills');
}

function pier(root:Object3D) {
  const p=new Paint(),grey=0x6e879a;
  // A real post-and-beam pier on the sea side only. The deck joins the dry
  // sand at its landward end and vanishes through the pier legs at a low angle.
  p.box(-64,1.6,82,9,.72,92,grey);
  p.box(-64,.72,34,9,1.94,7,0xc8b392);
  p.box(-45,1.62,121,40,.78,14,0x87a5b4);
  function bents(x:number,z:number) {
    p.post(x,z,-1.55,1.39,.24,0x516d83);
    p.post(x,z,1.88,2.92,.083,0xe0d3ad);
  }
  for(let i=0;i<18;i++)for(const s of [-1,1])bents(-64+s*4,39+5*i);
  for(let i=0;i<10;i++)for(const s of [-1,1])bents(-62+4*i,121+6*s);
  for(const s of [-1,1]){
    p.box(-64+4*s,2.87,82,.11,.13,92,0xdacba8);
    p.box(-45,2.87,121+6*s,40,.13,.11,0xdacba8);
  }
  const cabins=[0xe6c59e,0xdd916b,0xd7c075,0x83c0c7,0xb7826e];
  for(let i=0;i<5;i++){
    const x=-61+7.1*i;
    p.box(x,3.44,121,6.3,2.9,6.8,cabins[i]);
    p.box(x,4.96,121,6.85,.43,7.3,grey);
    for(let j=-1;j<=1;j++)p.box(x+j*1.72,3.57,117.53,1.12,1.26,.16,0x6f8494);
  }
  const wheel=(k:number,z:number):Point=>[-45+9.8*Math.cos(k*Math.PI/18),12.4+9.8*Math.sin(k*Math.PI/18),z];
  for(const z of [120,122]){
    for(const s of [-1,1])p.rod([-45+s*4.6,2,z],[-45,12.4,z],.22,grey);
    for(let k=0;k<36;k++){
      p.rod(wheel(k,z),wheel(k+1,z),.162,0xe2d9c6,.162,5);
      if(k%2)continue;
      p.rod([-45,12.4,z],wheel(k,z),.054,0xf2dbc7,.054,4);
      if(z===120){
        const [x,y]=wheel(k,z);
        p.box(x,y-.53,121,1.24,1.14,1.91,cabins[k%5]);
      }
    }
  }
  p.mount(root,'Pleasure pier and wheel');
}

function lookout(p:Paint,x:number,z:number){
  const white=0xf7edd1,aqua=0x5da5b4,glass=0x284964;
  for(const s of [-1,1]){
    for(const t of [-1,1])p.box(x+s*1.18,.81,z+t*.74,.17,1.82,.17,white);
    p.rod([x+s*1.18,0,z+.74],[x-s*1.18,1.53,z+.74],.064,white);
    p.box(x+s*1.28,2.72,z,.12,2.09,1.63,aqua);
    p.box(x+s*1.36,3.05,z,.065,.88,1.42,glass);
  }
  p.box(x,1.61,z+.17,3.57,.2,2.61,white);
  p.box(x,2.12,z,2.6,1.06,1.63,aqua);
  for(let j=0;j<6;j++)p.box(x,1.82+j*.136,z+.83,2.62,.034,.058,0x498395);
  p.box(x,3.06,z,2.59,1,1.61,glass);
  for(let j=-2;j<=2;j++){
    p.box(x+j*.63,3.06,z+.83,.056,1.11,.083,white);
    p.box(x+j*.84,2.12,z+1.39,.06,.95,.061,white);
  }
  for(const h of [2.11,2.56])p.box(x,h,z+1.39,3.45,.071,.064,white);
  for(const h of [2.55,3.57])p.box(x,h,z+.84,2.7,.087,.098,white);
  p.box(x,3.72,z,3.44,.18,2.28,0x306581);
  p.box(x,3.82,z,3.49,.08,2.33,white);
  p.post(x+.99,z,3.85,5.3,.034,white);
  p.quad([x+.99,5.3,z],[x+1.93,5.13,z+.18],[x+1.94,4.72,z+.18],[x+.99,4.82,z],0xed4932);
  for(let j=0;j<9;j++)p.box(x+1.78+j*.24,1.52-j*.18,z+.42,.26,.115,1,white);
  p.rod([x+1.68,2.51,z+.93],[x+3.84,.89,z+.93],.048,aqua);
  for(let j=0;j<4;j++)p.post(x+1.7+.71*j,z+.93,1.5-.53*j,2.51-.53*j,.041,aqua);
  for(let i=0;i<16;i++){
    const point=(j:number):Point=>[x+.81+.34*Math.cos(j*Math.PI/8),2.16+.34*Math.sin(j*Math.PI/8),z+1.46];
    p.rod(point(i),point(i+1),.088,i%4===0?white:0xf36331);
  }
}


function parasol(p:Paint,x:number,z:number,color:number){
  p.post(x,z,-.09,2.53,.039,chrome);
  const edge=(i:number,r:number,y:number):Point=>[x+r*Math.cos(i*Math.PI/6),y,z+r*Math.sin(i*Math.PI/6)];
  for(let i=0;i<12;i++){
    const tint=i%2?0xfff2cb:color;
    p.quad(edge(i,0,2.48),edge(i+1,0,2.48),edge(i+1,1.4,1.92),edge(i,1.4,1.92),tint,1-.19*Math.sin(i*.52));
    p.quad(edge(i,1.4,1.92),edge(i+1,1.4,1.92),edge(i+1,1.4,1.76),edge(i,1.4,1.76),tint,.8);
  }
  for(const s of [-1,1]){
    const u=x+1.18+s*.33;
    p.rod([u,-.07,z-.48],[u,.42,z+.29],.035,chrome);
    p.rod([u,-.07,z+.37],[u,1,z-.54],.035,chrome);
  }
  for(let i=0;i<6;i++){
    const a=x+.85+.11*i;
    p.quad([a,1,z-.54],[a+.11,1,z-.54],[a+.11,.31,z+.07],[a,.31,z+.07],i%2?color:chrome);
  }
}

function beach(root:Object3D,people:BeachPeople) {
  const sand=new Ground(),r=beachRandom(94);
  for(const [a,b] of [[-231,-99],[-99,33],[33,165],[165,297]]){
    sand.skin([a,-.055,36],[b,-.055,36],[b,-.055,19],[a,-.055,19],0,0,1,.42);
    sand.skin([a,-1.5,60],[b,-1.5,60],[b,-.055,36],[a,-.055,36],0,.42,1,1);
  }
  sand.mount(root,'Dry beach and wet sand',scenicMap(2048,640,c=>{
    const g=c.createLinearGradient(0,0,0,640);
    g.addColorStop(0,'#e3bc85');g.addColorStop(.09,'#f6d299');
    g.addColorStop(.67,'#ffe2ab');g.addColorStop(.84,'#e5c68b');g.addColorStop(1,'#ac996e');
    c.fillStyle=g;c.fillRect(0,0,2048,640);
    for(let j=0;j<41000;j++){
      c.fillStyle=j%3?'#83513920':'#fff6db9c';
      c.fillRect(2048*r(),640*r(),(r()**6)*25+1,r()*2.3);
    }
    for(let j=0;j<44;j++){
      const x=r()*2048,s=r()*10-5;
      c.fillStyle='#86614652';
      for(let i=0;i<45;i++)c.fillRect(x+Math.sin(i*.13)*16+i*s+i%2*3.6,i*9,2,4.8);
    }
    for(let x=0;x<2048;x+=6){
      const y=315+9*Math.sin(x*.019);
      for(const w of [0,25]){
        c.fillStyle='#89694657';c.fillRect(x,y+w,6,3);
        c.fillStyle='#fff2c3bc';c.fillRect(x,y+w+3,6,2);
      }
    }
  }));
  const p=new Paint(),shade=new Contact();
  for(const [x,z] of [[-30,29],[35,32]]){
    lookout(p,x,z);
    shade.spot(x,z,4.4,2.6);
  }
  for(const [i,x] of [-94,-73,-51,-42,-24,-19,-12,1,7,13,23,27,43,53,66,74].entries()){
    const z=21.7+11*r();
    parasol(p,x,z,[0x3288a4,0xd9603b,0xf2ad3a,0x40a78c][i%4]);
    shade.spot(x+1,z-.6,2.52,1.72);
    p.box(x-1.74,-.037,z+.56,1.1,.02,1.75,i%2?0xe99062:0x93cec3);
  }
  for(let j=0;j<6;j++){
    const x=-56+21*j;
    for(const s of [-1,1])p.post(x+s*4.8,34,-.14,2.72,.064,0x47617b);
    for(let i=0;i<8;i++)p.box(x,1.49+i*.137,34,9.64,i===7?.106:.028,.035,i===7?0xffefc4:0x796964);
    for(let i=0;i<36;i++)p.box(x-4.76+i*.27,1.94,34,.023,.92,.03,0x796964);
  }
  for(let i=0;i<37;i++){
    const x=r()*124-62,z=20+r()*14;
    if(Math.abs(Math.abs(x)-32)<3)continue;
    people.add(root,[1,2,3,5][i%4],x,z,1.57+.28*r(),i%3===1,-.052,1);
    shade.spot(x+.23,z,.62,.36);
  }
  for(const x of [-93,-17,27,58,83,118]){
    const z=78+r()*79;
    p.box(x,-.96,z,4.2,.67,1.52,0xf5e7cd);
    p.post(x,z,-.84,4.78,.061,0x788ea0);
    p.quad([x+.1,-.38,z],[x+2.57,-.38,z],[x+.12,4.72,z],[x+.12,4.72,z],0xfff3dc);
  }
  p.mount(root,'Lifeguards, volleyball and umbrellas');
  shade.finish(root);
}

export function coastline(root:Object3D,people:BeachPeople) {
  pacificSky(root);
  headland(root);
  surf(root);
  beach(root,people);
  pier(root);
}
