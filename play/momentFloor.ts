import {
  AddEquation,CustomBlending,DoubleSide,DstColorFactor,DynamicDrawUsage,Float32BufferAttribute,
  InstancedBufferAttribute,InstancedBufferGeometry,Mesh,OneFactor,OneMinusSrcAlphaFactor,ShaderMaterial,
  ZeroFactor,
} from 'three';
import type {MatchState} from '../../sim/types';
import {clamp} from '../2d/ink';
import type {Moment} from './moment';

// Rubber left by the shoes in a big play: soft, shoe-sized smears lying on the
// court. The shader only scales the light already on the floor, so shadows,
// paint and venue lighting stay underneath. World metres, 60 Hz match ticks.
const cap=16;
const height=.008; // The painted lines reach 6 mm.
const down=.045,up=.09; // sole height hysteresis
const width=.085;
const strideLimit=.35; // a sole moving further in one draw was re-posed
const late=12; // Older beats were missed. Never place them after the fact.

// Outdoor acrylic, asphalt and concrete. Everything else is polished boards.
const pavement=new Set(['cage','projects','rooftop','streetcourt','underground','undertow',
  'quartier','blocs','palmcove','platform','nightstore','dockyard','waterfront','financialdistrict',
  'firehouse','musclebeach','moonveilmanor','highschooltrack',
  'mallatrium','cinemasquare','weightroom']);

interface Mark {
  ax:number;az:number;bx:number;bz:number; // direction of the slip, start to stop
  born:number;life:number;alpha:number;seed:number;
}
interface Foot {
  x:number;y:number;z:number;
  known:boolean;planted:boolean;landed:boolean;braked:boolean;
  peak:number;
  px:number;pz:number;at:number; // latest support
  slide?:{mark:Mark;x:number;z:number;bx:number;bz:number;until:number};
}
interface Track {
  id:number;age:number;
  launched:boolean;landed:boolean;pivoted:boolean;
  dx:number;dz:number;speed:number;
  rx:number;rz:number;retreat:number; // hop away from the basket, and its tick
  feet:[Foot,Foot];
  marks:Mark[];
  pivot?:{foot:number;x:number;z:number;last:number;total:number;low:number;high:number};
}

const finite=(p:{x:number;z:number}|undefined)=>!!p&&Number.isFinite(p.x)&&Number.isFinite(p.z);

const vertexShader=/* glsl */`
  attribute vec4 slip, wear; // start and stop, then born, life, opacity, seed
  uniform float now;
  varying vec2 along;
  varying vec3 toEye;
  varying float reach, amount, grain;
  void main() {
    vec2 run=slip.zw-slip.xy;
    reach=max(.001,length(run));
    vec2 d=run/reach;
    float margin=${(width*.5+.025).toFixed(4)};
    along=vec2(mix(-margin,reach+margin,position.x),mix(-margin,margin,position.y));
    vec2 at=slip.xy+d*along.x+vec2(-d.y,d.x)*along.y;
    float age=max(0.,now-wear.x)/wear.y;
    amount=wear.z*(1.-smoothstep(.3,1.,age));
    grain=wear.w;
    toEye=cameraPosition-vec3(at.x,${height},at.y);
    gl_Position=projectionMatrix*viewMatrix*vec4(at.x,${height},at.y,1.);
  }
`;
const fragmentShader=/* glsl */`
  uniform float dry;
  varying vec2 along;
  varying vec3 toEye;
  varying float reach, amount, grain;
  float hash(vec2 p) {
    vec3 q=fract(vec3(p.xyx)*.1031);
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  float noise(vec2 p) {
    vec2 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
      mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);
  }
  void main() {
    float pixel=max(fwidth(along.x),fwidth(along.y));
    float broad=noise(along*24.+grain);
    // Rubber drags in fine lanes on boards and catches as grit on pavement.
    // Both settle to their average before they get smaller than a pixel.
    vec2 scale=mix(vec2(9.,115.),vec2(85.),dry);
    float fine=mix(noise(along*scale+grain*1.7),.5,smoothstep(.25,.8,pixel*scale.y));
    float half_=${(width*.5).toFixed(4)}*mix(.62,1.,clamp(along.x/reach,0.,1.));
    float away=length(vec2(along.x-clamp(along.x,0.,reach),along.y))+(broad-.5)*.018;
    float body=1.-smoothstep(half_*.3,half_+.012,away);
    float a=amount*body*(.72+.56*(broad-.5))*mix(.5+fine,.25+1.5*fine,dry);
    a=clamp(a,0.,.6)*mix(1.,.8,dry);
    // Polished boards give a little of the room back at a shallow angle.
    float shallow=pow(1.-clamp(normalize(toEye).y,0.,1.),3.);
    vec3 left=mix(vec3(.36,.35,.35)+.45*shallow,vec3(.55,.54,.53),dry);
    gl_FragColor=vec4(left*a,a);
  }
`;

export function createMomentFloor(){
  const slip=new InstancedBufferAttribute(new Float32Array(cap*4),4).setUsage(DynamicDrawUsage);
  const wear=new InstancedBufferAttribute(new Float32Array(cap*4),4).setUsage(DynamicDrawUsage);
  const geometry=new InstancedBufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute([0,0,0,1,0,0,1,1,0,0,1,0],3));
  geometry.setIndex([0,1,2,0,2,3]);
  geometry.setAttribute('slip',slip);
  geometry.setAttribute('wear',wear);
  geometry.instanceCount=0;
  const uniforms={now:{value:0},dry:{value:0}};
  const mesh=new Mesh(geometry,new ShaderMaterial({
    uniforms,vertexShader,fragmentShader,side:DoubleSide,
    transparent:true,depthTest:true,depthWrite:false,toneMapped:false,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2,
    // Court × (1 - a + left × a). The canvas alpha stays as it was.
    blending:CustomBlending,blendEquation:AddEquation,
    blendSrc:DstColorFactor,blendDst:OneMinusSrcAlphaFactor,
    blendSrcAlpha:ZeroFactor,blendDstAlpha:OneFactor,
  }));
  mesh.name='Shoe marks';
  mesh.visible=false;
  mesh.frustumCulled=false; // Marks are already in world space.
  mesh.matrixAutoUpdate=false;
  mesh.renderOrder=-1; // Under glass, fences and the takeoff refraction.

  let marks:Mark[]=[],track:Track|undefined;
  let now=-1,fresh=true,dirty=false,halfX=13,halfZ=8;

  function clear(){
    marks=[];track=undefined;dirty=true;
  }
  function reset(){
    clear();
    now=-1;fresh=false;
    upload();
  }
  function upload(){
    if(dirty){
      marks.forEach((m,i)=>{
        slip.setXYZW(i,m.ax,m.az,m.bx,m.bz);
        wear.setXYZW(i,m.born,m.life,m.alpha,m.seed);
      });
      slip.needsUpdate=wear.needsUpdate=true;
      geometry.instanceCount=marks.length;
      dirty=false;
    }
    mesh.visible=marks.length>0;
  }

  // A mark ends under the shoe. trail is how much of it lies behind.
  function add(t:Track,x:number,z:number,dx:number,dz:number,length:number,trail:number,alpha:number,age:number){
    if(!Number.isFinite(x+z)||Math.abs(x)>halfX||Math.abs(z)>halfZ)return;
    // Landing on the takeoff spot does not double the mark.
    if(t.marks.some(m=>Math.hypot((m.ax+m.bx)/2-x,(m.az+m.bz)/2-z)<.13))return;
    const mark:Mark={ax:x-dx*length*trail,az:z-dz*length*trail,bx:x+dx*length*(1-trail),bz:z+dz*length*(1-trail),
      born:now-age,life:540,alpha,seed:(t.id*7+t.marks.length*13)%61};
    if(marks.length>=cap)marks.shift();
    marks.push(mark);t.marks.push(mark);
    dirty=true;
    return mark;
  }

  function begin(m:Moment,skip:boolean):Track{
    const foot=():Foot=>({x:0,y:0,z:0,known:false,planted:false,landed:false,braked:false,
      peak:0,px:0,pz:0,at:-Infinity});
    return {id:m.id,age:m.age,launched:m.launchAge>(skip?-1:late),landed:m.landAge>(skip?-1:late),
      pivoted:false,dx:1,dz:0,speed:0,rx:0,rz:0,retreat:-Infinity,feet:[foot(),foot()],marks:[]};
  }

  function heading(s:MatchState,m:Moment,t:Track){
    const p=s.players?.[m.owner],speed=p?Math.hypot(p.vx,p.vy):0;
    const l=Math.hypot(m.direction.x,m.direction.z);
    if(p&&speed>1.8&&l>.001&&p.vx*m.direction.x+p.vy*m.direction.z<-.5*speed*l){
      t.rx=p.vx/speed;t.rz=p.vy/speed;t.retreat=now;
    }
    if(m.launchAge>0&&t.launched)return;
    t.speed=Number.isFinite(speed)?speed:0;
    if(p&&speed>.6){t.dx=p.vx/speed;t.dz=p.vy/speed;}
    else if(l>.001){t.dx=m.direction.x/l;t.dz=m.direction.z/l;}
  }

  // A shoe that comes down hard can keep moving. Follow it to its stop.
  function follow(f:Foot,x:number,y:number,z:number){
    const s=f.slide;
    if(!s)return;
    if(now>s.until||y>.02||!marks.includes(s.mark)){f.slide=undefined;return;}
    const mx=x-s.x,mz=z-s.z,l=Math.hypot(mx,mz);
    if(l<.025)return;
    const k=Math.min(1,.25/l);
    const bx=s.bx+mx*k,bz=s.bz+mz*k;
    if(bx===s.mark.bx&&bz===s.mark.bz)return;
    s.mark.bx=bx;s.mark.bz=bz;dirty=true;
  }

  function feet(m:Moment,t:Track,alpha:number){
    for(let i=0;i<2;i++){
      const p=m.feet[i],f=t.feet[i];
      if(!finite(p)||!Number.isFinite(p.y)){f.known=f.planted=false;f.slide=undefined;continue;}
      const planted=p.y<(f.planted?up:down);
      const touched=f.known&&planted&&!f.planted&&Math.hypot(p.x-f.x,p.z-f.z)<strideLimit;
      if(m.launchAge>=0)f.peak=Math.max(f.peak,p.y);
      if(touched&&m.launchAge>12&&m.landAge<=20&&f.peak>.09&&!f.landed){
        f.landed=true;
        land(m,t,p.x,p.z,alpha,0,f);
      }
      // Both shoes of the hop stop it. Ordinary steps in the dribble do not.
      if(touched&&m.kind==='stepback'&&m.launchAge<0&&!f.braked&&now-t.retreat<=8){
        f.braked=true;
        add(t,p.x,p.z,t.rx,t.rz,.24,.75,alpha,0);
      }
      follow(f,p.x,p.y,p.z);
      f.x=p.x;f.y=p.y;f.z=p.z;f.known=true;f.planted=planted;
      if(p.y<down){f.px=p.x;f.pz=p.z;f.at=now;}
    }
  }

  function land(m:Moment,t:Track,x:number,z:number,alpha:number,age:number,f?:Foot){
    // A miss still has weight, but it leaves less behind.
    const mark=add(t,x,z,t.dx,t.dz,.08,.5,alpha*(m.dunk&&m.hitAge<0?.55:.85),age);
    if(mark&&f)f.slide={mark,x,z,bx:mark.bx,bz:mark.bz,until:now+12};
  }

  function launch(m:Moment,t:Track,alpha:number){
    const length=.09+Math.min(.15,t.speed*.035),{x,z}=m.launch,left=now-m.launchAge;
    // The push slips back from the toe.
    add(t,x,z,t.dx,t.dz,length,.6,alpha,m.launchAge);
    for(const f of t.feet)if(Math.abs(left-f.at)<=5&&Math.hypot(f.px-x,f.pz-z)>.18)
      add(t,f.px,f.pz,t.dx,t.dz,length,.6,alpha*.85,m.launchAge);
  }

  // One rubbed spot under the shoe that holds while the other steps around it.
  function pivot(t:Track,alpha:number){
    if(t.pivoted)return;
    let p=t.pivot;
    if(p){
      const f=t.feet[p.foot];
      if(!f.known||!f.planted||Math.hypot(f.x-p.x,f.z-p.z)>.2)p=t.pivot=undefined;
    }
    const [a,b]=t.feet;
    if(!p){
      if(!a.known||!b.known||a.planted===b.planted)return;
      const foot=a.planted?0:1,f=t.feet[foot],free=t.feet[1-foot];
      t.pivot={foot,x:f.x,z:f.z,last:Math.atan2(free.z-f.z,free.x-f.x),total:0,low:0,high:0};
      return;
    }
    const free=t.feet[1-p.foot];
    if(!free.known||Math.hypot(free.x-p.x,free.z-p.z)<.15)return;
    const angle=Math.atan2(free.z-p.z,free.x-p.x);
    p.total+=Math.atan2(Math.sin(angle-p.last),Math.cos(angle-p.last));
    p.last=angle;
    p.low=Math.min(p.low,p.total);p.high=Math.max(p.high,p.total);
    if(p.high-p.low<.6)return;
    t.pivoted=true;
    add(t,p.x,p.z,-Math.sin(angle),Math.cos(angle),.07,.5,alpha,0);
  }

  function update(s:MatchState|undefined,m:Moment|undefined){
    const at=s?s.live*60:NaN;
    if(!s||!Number.isFinite(at)){if(now>=0||marks.length)reset();return;}
    // Small corrections to the finish clock are normal. A seek is not, and
    // the observed moment can still belong to the time before it.
    if(now>=0&&(at<now-4||at>now+60)){clear();now=at;fresh=false;}
    now=Math.max(now,at);
    uniforms.now.value=now;
    halfX=s.courtLen/2+1;halfZ=s.courtWid/2+1;
    if(marks.some(p=>now-p.born>=p.life)){marks=marks.filter(p=>now-p.born<p.life);dirty=true;}
    if(!m)track=undefined;
    // Layups are too light to mark the floor.
    else if(m.kind!=='layup'){
      if(track?.id!==m.id||m.age<track.age)track=begin(m,!fresh);
      const t=track;
      t.age=m.age;
      const alpha=(.34+.2*clamp(m.strength))*(m.dunk||m.kind==='stepback'?1:.75);
      heading(s,m,t);
      feet(m,t,alpha);
      if(m.kind==='shake'&&m.launchAge<0)pivot(t,alpha*.8);
      if(m.launchAge>=0&&!t.launched){
        t.launched=true;
        if(finite(m.launch))launch(m,t,alpha);
      }
      if(m.landAge>=0&&!t.landed){
        t.landed=true;
        // Skipped ticks can hide the touch. The clock still has the spot.
        if(!t.feet.some(f=>f.landed)&&finite(m.landing))land(m,t,m.landing.x,m.landing.z,alpha,m.landAge);
      }
    }
    fresh=true;
    upload();
  }

  // Optional. Call with the arena id after a load. Boards are the default.
  function surface(venue:string){uniforms.dry.value=pavement.has(venue)?1:0;}

  return {mesh,update,reset,surface};
}
