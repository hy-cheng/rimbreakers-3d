import {
  Color, DoubleSide, Float32BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry,
  Mesh, ShaderMaterial, Vector2, Vector3, Vector4, type Scene, type BufferGeometry,
} from 'three';
import {PlayPhase,type MatchState} from '../../sim/types';
import {gameBallRadius} from '../play/height';
import {Joint} from '../toon/mesh';
import type {GearActor,GearCue} from './gearTypes';

import { createShotPlume } from './gearFire';

// One position history drives the smoke, the burning ball and the pass trails.
// The pass geometry is separate so air trails never inherit the shot shader.
const samples=32,most=9,sparks=10,fadeTicks=6;
const across=8,along=14;

type Tier={life:number;held:number;flight:number;width:number;alpha:number};
type AirTier=Tier&{count:number;sparks:number};
type PassLook='vapor'|'condensation'|'slipstream';
type BallLook='shot'|PassLook;
type AirRecipe={
  mode:number;colors:[edge:string,body:string,core:string,ember:string];
  drag:number;lift:[number,number];sway:number;grow:number;
  tiers:[AirTier,AirTier,AirTier];
};
// Limits are metres. Width of the shot volume is in ball radii.
export const shotTiers:Tier[]=[
  {life:11,held:.08,flight:.68,width:1.42,alpha:.68},
  {life:13,held:.11,flight:.93,width:1.54,alpha:.65},
  {life:16,held:.14,flight:1.40,width:1.79,alpha:.94},
];
export const recipes:Record<PassLook,AirRecipe>={
  // Ghost Pass leaves broad coils that hang, widen and thin out.
  vapor:{mode:1,colors:['#7D8DB4','#C6D3EC','#F5F8FF','#DCE6FA'],drag:.8,lift:[.06,.35],sway:.18,grow:1.25,tiers:[
    {count:4,sparks:0,life:18,held:.20,flight:1.15,width:.34,alpha:.34},
    {count:6,sparks:0,life:23,held:.24,flight:1.70,width:.40,alpha:.40},
    {count:8,sparks:0,life:28,held:.28,flight:2.30,width:.46,alpha:.46},
  ]},
  // Air Mail condenses into paired white trails and a collar of cloud.
  condensation:{mode:2,colors:['#A9C6DA','#E8F4FA','#FFFFFF','#F4FCFF'],drag:.5,lift:[-.05,-.5],sway:.035,grow:.55,tiers:[
    {count:2,sparks:3,life:16,held:.12,flight:1.20,width:.19,alpha:.50},
    {count:2,sparks:6,life:21,held:.14,flight:1.85,width:.25,alpha:.58},
    {count:4,sparks:10,life:26,held:.16,flight:2.60,width:.27,alpha:.64},
  ]},
  // Pick and Roll God is brief, tight and straight.
  slipstream:{mode:3,colors:['#78A9BD','#CDEBF0','#FFFFFF','#FFFFFF'],drag:1.4,lift:[0,0],sway:.012,grow:-.35,tiers:[
    {count:4,sparks:0,life:7,held:.06,flight:.62,width:.13,alpha:.50},
    {count:6,sparks:0,life:9,held:.07,flight:.95,width:.15,alpha:.58},
    {count:9,sparks:0,life:11,held:.08,flight:1.35,width:.17,alpha:.66},
  ]},
};

export function ballLook(cue:Pick<GearCue,'id'|'phase'>):BallLook|undefined{
  if(cue.phase==='shot')return 'shot';
  if(cue.phase!=='pass')return undefined;
  const id=cue.id.toLowerCase().replace(/[^a-z]/g,'');
  return id.includes('ghostpass')?'vapor':id.includes('airmail')?'condensation':'slipstream';
}

const noise=/* glsl */`
  float hash(vec2 p){
    vec3 q=fract(vec3(p.xyx)*.1031);
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  float noise(vec2 p){
    vec2 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
      mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
  }`;

const vertexShader=/* glsl */`
  attribute vec4 seed; // direction on the leather, random
  attribute vec2 part; // kind, rank
  uniform vec3 path[${samples}];
  uniform vec3 wake,side;
  uniform vec2 lift;
  uniform float clock,age,life,pull,drag,radius,width,sway,grow,count,embers,mode,flare;
  varying vec3 world;
  varying vec2 sheet; // across -1..1, along 0..1
  varying vec3 kind;  // kind, parcel, random
  varying float facing,band;
  ${noise}

  vec3 history(float ticks){
    float t=clamp(ticks,0.,${samples-1}.);
    int i=int(min(floor(t),${samples-2}.));
    return mix(path[i],path[i+1],t-float(i));
  }
  // Shed gas first keeps pace with the ball, then the air takes it.
  vec3 stream(float ticks){
    float t=ticks/60.;
    vec3 p=history(pull*(ticks-drag*(1.-exp(-ticks/drag))));
    p.y+=lift.x*t+lift.y*t*t;
    return p;
  }
  vec3 spine(float ticks,float u,float parcel){
    float turn=.62+6.28318*(mode>1.5&&mode<2.5?part.y/count:part.y*.61803);
    // Each shed puff keeps its own angle, leaving the coil behind in space.
    if(mode<1.5)turn+=parcel*.36;
    vec3 n=side*cos(turn)+cross(side,wake)*sin(turn);
    float out_=mode<1.5?mix(.55,1.15,u):mode<2.5?mix(.96,1.12,u):mix(.94,.24,u*u);
    vec3 eddy=vec3(noise(vec2(parcel*.19,seed.w*71.)),noise(vec2(parcel*.17,seed.w*53.+9.)),
      noise(vec2(parcel*.19,seed.w*37.+19.)))-.5;
    return stream(ticks)+n*radius*out_+eddy*vec3(1.,.45,1.)*sway*2.*u;
  }

  void main(){
    kind=vec3(part.x,0.,seed.w);
    sheet=vec2(0.);facing=band=1.;
    world=path[0];
    float limit=part.x>2.5?embers:part.x<.5?1.:count;
    if(part.y>=limit){gl_Position=vec4(2.,2.,2.,1.);return;}
    float u=position.y,a=position.x*3.14159265;
    sheet=vec2(-cos(a),u);

    if(part.x<.5){
      // A thin cloud near the leather joins the air trails.
      vec3 centre=path[0],view=normalize(cameraPosition-centre);
      vec3 x=normalize(cross(vec3(0.,1.,0.),view)),y=cross(view,x);
      float ring=u*3.14159265;
      vec3 n=y*cos(ring)+(x*-cos(a)+view*sin(a))*sin(ring);
      float crest=noise(vec2(dot(n,x)*3.1+seed.w*9.,dot(n,y)*3.-clock*.13));
      float tail=max(0.,dot(n,wake));
      float size=mode<1.5?1.18+.16*crest+.24*tail+flare*.34*crest*crest:1.13+.05*crest+.12*tail;
      world=centre+n*radius*size;
      facing=max(0.,dot(n,view));
      float lean=dot(n,wake);
      band=mode<1.5?.85:mode<2.5?exp(-9.*(lean-.12)*(lean-.12)):.75*smoothstep(-.05,-.8,lean);
      sheet=vec2(crest*2.-1.,.5-.5*lean);
    }else if(part.x>2.5){
      // Droplets leave the ball once and coast on their own path.
      float span=life*(1.15+.5*fract(seed.w*7.3));
      float turn=clock/span+seed.w*13.;
      float ticks=fract(turn)*span,t=ticks/60.;
      float id=floor(turn);
      vec3 toss=vec3(hash(vec2(id,seed.w*91.)),hash(vec2(id,seed.w*47.)),hash(vec2(id,seed.w*29.)))-.5;
      vec3 n=normalize(seed.xyz+toss);
      float lag=min(ticks,${samples-1}.);
      vec3 centre=history(pull*(lag-drag*(1.-exp(-lag/drag))));
      centre.y+=-.25*t-2.4*t*t;
      centre+=n*radius*.9+toss*vec3(1.5,.8,1.5)*t;
      float fresh=step(ticks,age+2.);
      float mote=fresh*radius*(.075+.05*hash(vec2(seed.w*17.,id)))*(1.-ticks/span);
      vec3 view=normalize(cameraPosition-centre);
      vec3 x=normalize(cross(vec3(0.,1.,0.),view)),y=cross(view,x);
      vec2 disk=vec2(sheet.x*sin(u*3.14159265),cos(u*3.14159265));
      world=centre+(x*disk.x+y*disk.y*1.35)*mote;
      facing=sqrt(max(0.,1.-dot(disk,disk)));
      kind.y=ticks/span;
    }else{
      bool inner=part.x>1.5;
      float reach=(.64+.42*seed.w)*(inner?.70:1.);
      float ticks=u*life*reach,parcel=clock-ticks+seed.w*211.;
      kind.y=parcel;
      vec3 centre=spine(ticks,u,parcel);
      float gap=.045*life*reach;
      vec3 tangent=spine(ticks+gap,min(1.,u+.045),parcel-gap)-spine(max(0.,ticks-gap),max(0.,u-.045),parcel+min(gap,ticks));
      tangent=normalize(tangent+wake*.0001);
      vec3 view=normalize(cameraPosition-centre);
      vec3 x=cross(tangent,view);
      // A trail pointing at the lens still needs a stable edge.
      x=normalize(x+normalize(cross(vec3(0.,1.,0.),view))*.0005);
      vec3 y=normalize(cross(x,tangent));
      y*=dot(y,view)<0.?-1.:1.;
      float bulge=noise(vec2(parcel*.16,seed.w*83.));
      float taper=max(.03,1.+grow*u)*sqrt(max(0.,1.-u))*(.50+.50*smoothstep(0.,.14,u));
      taper*=mode<1.5?.66+.68*bulge:.88+.24*bulge;
      taper*=sqrt(clamp(1.-ticks/(age+1.5),0.,1.));
      float thick=radius*width*taper*(inner?.42:1.)*(1.+.22*flare);
      vec3 n=x*-cos(a)+y*sin(a);
      world=centre+n*thick;
      facing=sin(a);
      band=step(.0008,thick);
    }
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
  }`;

const fragmentShader=/* glsl */`
  uniform vec3 edge,body,core,ember;
  uniform vec3 path[${samples}];
  uniform vec4 guard[3];
  uniform float clock,radius,alpha,mode,flare;
  varying vec3 world;
  varying vec2 sheet;
  varying vec3 kind;
  varying float facing,band;
  ${noise}
  // Distance from this pixel's sight line to a point, and how far behind it lies.
  vec2 sight(vec3 p){
    vec3 ray=world-cameraPosition;
    float depth=length(ray);ray/=depth;
    vec3 to=p-cameraPosition;
    float reach=dot(to,ray);
    return vec2(length(to-ray*reach),reach-depth);
  }
  void main(){
    float u=sheet.y,a;
    vec3 color;
    if(kind.x>2.5){
      a=alpha*smoothstep(.0,.55,facing)*(1.-smoothstep(.55,1.,kind.y));
      color=mix(ember,core,facing);
    }else if(kind.x<.5){
      a=alpha*band*smoothstep(.02,.62,facing)*.74;
      color=mix(edge,body,smoothstep(.1,.7,facing));
    }else{
      // Filaments run down the tube and move with the gas that carries them.
      float grain=noise(vec2(sheet.x*2.1+kind.z*61.,kind.y*.34));
      float depth=clamp(facing+.34*(grain-.5),0.,1.);
      float tip=1.-smoothstep(.38,1.,u);
      float soft=mode<1.5?smoothstep(0.,1.,depth):smoothstep(.02,.72,depth);
      a=alpha*tip*soft*(mode<1.5?.52+.70*grain:.78+.34*grain)*smoothstep(0.,.07,u);
      color=mix(edge,mix(body,core,depth*depth),smoothstep(.06,.78,depth+.15*(1.-u)));
      a*=band;
    }
    // Leave the leather, both hands and the shooter's face clear.
    vec2 ball=sight(path[0]);
    float over=(1.-smoothstep(radius*.80,radius*1.07,ball.x))*smoothstep(-radius*1.1,-radius*.2,ball.y);
    a*=1.-over*.90;
    for(int i=0;i<3;i++){
      vec2 g=sight(guard[i].xyz);
      float inside=1.-smoothstep(guard[i].w*.55,guard[i].w,g.x);
      a*=1.-.84*inside*step(.001,guard[i].w)*smoothstep(-.02,.06,g.y);
    }
    if(a<.004)discard;
    gl_FragColor=vec4(color,min(a,.97));
    #include <colorspace_fragment>
  }`;

function shape(){
  const geo=new InstancedBufferGeometry();
  // Half a tube facing the lens, pole to pole for the skin and sparks.
  const points:number[]=[],index:number[]=[];
  for(let y=0;y<=along;y++)for(let x=0;x<=across;x++)points.push(x/across,y/along,0);
  for(let y=0;y<along;y++)for(let x=0;x<across;x++){
    const i=y*(across+1)+x,j=i+across+1;
    index.push(i,i+1,j, i+1,j+1,j);
  }
  geo.setAttribute('position',new Float32BufferAttribute(points,3));
  geo.setIndex(index);
  const seed:number[]=[],part:number[]=[];
  const add=(kind:number,n:number)=>{
    for(let i=0;i<n;i++){
      // Any leading subset covers the sphere, so lower tiers stay balanced.
      const y=1-2*((i*.754877666+.13)%1),r=Math.sqrt(1-y*y),turn=i*2.39996323;
      seed.push(r*Math.cos(turn),y,r*Math.sin(turn),(i*.569840291+.37)%1);
      part.push(kind,i);
    }
  };
  // Back to front by heat. Pale cores always glow through the amber.
  add(0,1);add(1,most);add(2,most);add(3,sparks);
  geo.setAttribute('seed',new InstancedBufferAttribute(new Float32Array(seed),4));
  geo.setAttribute('part',new InstancedBufferAttribute(new Float32Array(part),2));
  geo.instanceCount=part.length/2;
  return geo;
}

const clamp=(x:number)=>Math.max(0,Math.min(1,x));

export function createGearBall(scene:Scene){
  const path=Array.from({length:samples},()=>new Vector3());
  const guard=Array.from({length:3},()=>new Vector4());
  const uniforms={
    path:{value:path},guard:{value:guard},
    wake:{value:new Vector3(0,1,0)},side:{value:new Vector3(1,0,0)},
    lift:{value:new Vector2()},
    clock:{value:0},age:{value:0},life:{value:1},pull:{value:1},drag:{value:1},
    radius:{value:gameBallRadius},width:{value:0},sway:{value:0},grow:{value:0},
    count:{value:0},embers:{value:0},mode:{value:0},flare:{value:0},alpha:{value:0},
    edge:{value:new Color()},body:{value:new Color()},core:{value:new Color()},ember:{value:new Color()},
  };
  const geometry=shape();
  const material=new ShaderMaterial({uniforms,vertexShader,fragmentShader,
    transparent:true,depthWrite:false,depthTest:true,side:DoubleSide,toneMapped:false});
  const plume=createShotPlume(uniforms,path);
  const mesh=new Mesh<BufferGeometry,ShaderMaterial>(geometry,material);
  let shroud=0;
  mesh.name='Gear ball';mesh.frustumCulled=false;mesh.renderOrder=3;mesh.visible=false;
  scene.add(mesh);

  // Ball centres on absolute ticks, newest at head. Display frames between
  // ticks resample this tape, so refresh rate never changes the fire.
  const size=samples+2;
  const times=new Float64Array(size),spots=new Float32Array(size*3);
  let head=0,now=-Infinity,ignited=0,reach=0;
  let active=false,cut=false,slot=-1,serial=-1,id='',phase='',look:BallLook|undefined;
  const last=new Vector3(),drift=new Vector3();

  function fill(ball:Vector3,tick:number){
    for(let i=0;i<size;i++){
      times[i]=tick-((head-i+size)%size);
      spots[i*3]=ball.x;spots[i*3+1]=ball.y;spots[i*3+2]=ball.z;
    }
    last.copy(ball);
  }
  function record(ball:Vector3,tick:number){
    // Slide the newest entry until it is a full tick past the one before.
    const before=(head+size-1)%size;
    if(times[head]-times[before]>=1-1e-4)head=(head+1)%size;
    times[head]=tick;
    spots[head*3]=ball.x;spots[head*3+1]=ball.y;spots[head*3+2]=ball.z;
    last.copy(ball);
  }
  function resample(tick:number){
    let newer=head,older=(head+size-1)%size,left=size-2;
    for(let i=0;i<samples;i++){
      const at=tick-i;
      while(left>0&&times[older]>at){newer=older;older=(older+size-1)%size;left--;}
      const span=times[newer]-times[older],t=span>0?clamp((at-times[older])/span):0;
      const a=older*3,b=newer*3;
      path[i].set(spots[a]+(spots[b]-spots[a])*t,spots[a+1]+(spots[b+1]-spots[a+1])*t,
        spots[a+2]+(spots[b+2]-spots[a+2])*t);
    }
  }
  function off(){mesh.visible=false;active=false;cut=false;slot=-1;look=undefined;}
  function reset(){off();now=-Infinity;reach=0;}
  const fading=(c:GearCue)=>c.duration-c.age<fadeTicks;
  function pick(cues:readonly GearCue[]){
    let best:GearCue|undefined;
    for(const c of cues){
      if(c.phase!=='shot'&&c.phase!=='pass'||!(c.age>=0&&c.age<c.duration)||!(c.tier>0))continue;
      if(best){
        // A live play replaces an old tail even when that tail had more gear.
        const d=Number(fading(best))-Number(fading(c))||c.tier-best.tier
          ||Number(c.phase==='shot')-Number(best.phase==='shot')||best.age-c.age;
        if(d<=0)continue;
      }
      best=c;
    }
    return best;
  }
  // A second bonus can take over on the same ball without restarting its fire.
  function shared(cues:readonly GearCue[]){
    for(const c of cues)if(c.slot===slot&&c.serial===serial&&c.id===id&&c.phase===phase
      &&c.age<c.duration&&!fading(c))return true;
    return false;
  }
  function protect(actor:GearActor|undefined){
    for(const g of guard)g.w=0;
    const f=actor?.frame;
    if(!actor||!f)return;
    const unit=actor.b.unit;
    for(let i=0;i<3;i++){
      const at=f.pose[i===0?Joint.Head:i===1?Joint.RPalm:Joint.LPalm]?.at;
      if(!at)continue;
      guard[i].set((at.x+f.origin.x)*unit,(at.y+f.origin.y+(i===0?4:-3))*unit,(at.z+f.origin.z)*unit,i===0?.25:.13);
    }
  }

  function sample(state:MatchState,actors:readonly GearActor[],ball:Vector3,cues:readonly GearCue[],reduced:boolean){
    if(reduced){if(now!==-Infinity)reset();return;}
    const tick=state.live*60,step=tick-now;
    const jump=step<-.001||step>7.2||ball.distanceTo(last)>.35+.5*Math.max(0,step);
    const cue=pick(cues),next=cue&&ballLook(cue);
    if(!cue||!next){
      if(active)off();
      // No tape is needed until the next ball catches.
      now=tick;last.copy(ball);
      return;
    }
    const fresh=!active||cue.slot!==slot||next!==look
      ||(cue.serial!==serial||cue.id!==id)&&!shared(cues);
    if(fresh||jump){
      // Never let a fading tail follow a new or relocated ball.
      cut=!fresh&&fading(cue);
      fill(ball,tick);ignited=tick;reach=0;
    }else if(step>0)record(ball,tick);
    now=tick;active=true;
    slot=cue.slot;serial=cue.serial;id=cue.id;phase=cue.phase;
    if(cut){mesh.visible=false;look=next;return;}
    resample(tick);

    const rank=Math.max(1,Math.min(3,Math.round(cue.tier)));
    const air=next==='shot'?undefined:recipes[next];
    const tier=air?air.tiers[rank-1]:shotTiers[rank-1];
    if(next!==look){
      mesh.material=air?material:plume.material;
      mesh.geometry=air?geometry:plume.geometry;
      look=next;
      uniforms.mode.value=air?.mode??0;
      if(air){
        uniforms.edge.value.set(air.colors[0]);uniforms.body.value.set(air.colors[1]);
        uniforms.core.value.set(air.colors[2]);uniforms.ember.value.set(air.colors[3]);
        uniforms.drag.value=air.drag;uniforms.sway.value=air.sway;uniforms.grow.value=air.grow;
        uniforms.lift.value.set(...air.lift);
      }
    }
    const age=tick-ignited,fade=clamp((cue.duration-cue.age)/fadeTicks);
    // A first wisp appears on the gather. Open the volume over four
    // ticks and let it collapse as the last gas leaves the net.
    const ramp=clamp((age+1)/4),ignite=ramp*ramp*(3-2*ramp);
    const grown=.74+.26*clamp(age/6),life=tier.life*grown;
    // Keep the tail compact in the hands and let it stretch after release.
    const flying=state.phase===PlayPhase.Shot||state.phase===PlayPhase.Pass||state.phase===PlayPhase.Dunk;
    const target=flying?1:0;
    const ease=Math.max(0,step)/8;
    reach=fresh||jump?target:reach+Math.max(-ease,Math.min(ease,target-reach));
    const limit=tier.held+(tier.flight-tier.held)*reach;
    const drag=air?.drag??2.6;
    const lag=Math.min(samples-1,life-drag*(1-Math.exp(-life/drag)));
    let length=0,end=lag;
    for(let i=1;i<samples&&i-1<lag;i++){
      const part=path[i].distanceTo(path[i-1]);
      if(length+part>limit){end=Math.min(lag,i-1+(limit-length)/part);break;}
      length+=part;
    }
    const pull=lag>0?end/lag:1,half=Math.min(samples-1,end*.5),i=Math.min(samples-2,Math.floor(half));
    drift.copy(path[i]).lerp(path[i+1],half-i).sub(path[0]);
    const t=life/120;
    if(air)drift.y+=air.lift[0]*t+air.lift[1]*t*t;
    const wake=uniforms.wake.value,side=uniforms.side.value;
    if(drift.lengthSq()>1e-7)wake.copy(drift).normalize();else wake.set(0,1,0);
    // Horizontal and square to travel. Reuse the last side through a vertical toss.
    if(wake.x*wake.x+wake.z*wake.z>.0025)side.set(-wake.z,0,wake.x).normalize();
    uniforms.clock.value=tick%36000;uniforms.age.value=age;
    uniforms.life.value=life;uniforms.pull.value=pull;
    // A short Ghost Pass is mostly its first few ticks. Shed thicker vapour there.
    const puff=next==='vapor'?clamp((16-age)/10):0;
    uniforms.width.value=tier.width*(.55+.45*fade)*(1+.28*puff);
    const trails=air?.tiers[rank-1];
    uniforms.count.value=trails?.count??0;
    uniforms.embers.value=trails?.sparks??0;
    shroud=air?0:ignite*fade;
    if(!air)plume.sample(rank,end*(.45+.55*fade),reach,grown*(.4+.6*ignite)*fade);
    uniforms.alpha.value=tier.alpha*fade*(air?1+.62*puff:ignite*fade);
    uniforms.flare.value=(1-clamp(age/8))**2;
    protect(actors[cue.slot]);
    mesh.visible=fade>0;
  }
  function dispose(){reset();mesh.removeFromParent();geometry.dispose();material.dispose();plume.dispose();}
  return {sample,reset,dispose,get shroud(){return mesh.visible?shroud:0;}};
}
