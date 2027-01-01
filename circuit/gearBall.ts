import {
  Color, DoubleSide, Float32BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry,
  Mesh, ShaderMaterial, Vector2, Vector3, Vector4, type Scene,
} from 'three';
import {PlayPhase,type MatchState} from '../../sim/types';
import {gameBallRadius} from '../play/height';
import {Joint} from '../toon/mesh';
import type {GearActor,GearCue} from './gearTypes';

// Every tongue is a tapered 3D tube whose spine is a streakline: gas shed from
// the leather at each past tick, slowed by the air and lifted by its own heat.
// A held ball burns upward. A moving ball pulls the same fire out behind it.
// A few crown licks always climb, so a shot straight down the lens still burns.
const samples=32,most=24,crowns=5,sparks=12,fadeTicks=6;
const across=8,along=14;

export type BallLook='fire'|'vapor'|'condensation'|'slipstream';
type Tier={count:number;sparks:number;life:number;held:number;flight:number;width:number;alpha:number;
  crown?:[count:number,height:number]}; // Height above the leather in ball radii.
type Recipe={
  mode:number;colors:[edge:string,body:string,core:string,ember:string];
  drag:number;     // Ticks that shed gas keeps some of the ball's speed.
  lift:[number,number]; // Rise in m/s and m/s². Negative sinks.
  sway:number;grow:number;tiers:[Tier,Tier,Tier];
};
// held and flight cap the trailing length in metres.
export const recipes:Record<BallLook,Recipe>={
  fire:{mode:0,colors:['#E8480A','#FF9416','#FFF0A6','#FFB43A'],drag:2.6,lift:[1.35,5.2],sway:.17,grow:0,tiers:[
    {count:10,sparks:0,life:10,held:.08,flight:.46,width:.44,alpha:.84,crown:[3,1.9]},
    {count:16,sparks:5,life:13,held:.11,flight:.88,width:.50,alpha:.90,crown:[4,2.6]},
    {count:24,sparks:12,life:16,held:.14,flight:1.42,width:.56,alpha:.95,crown:[5,3.3]},
  ]},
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
  if(cue.phase==='shot')return 'fire';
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
  uniform vec2 lift,crown;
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
    vec3 n;
    float out_=.80;
    if(mode<.5){
      n=seed.xyz;
      // Roots gather into one body, then the tips separate.
      out_=mix(.80,.30,smoothstep(0.,.75,u));
    }else{
      // Attach the air trails around the ball, square to its travel.
      float turn=.62+6.28318*(mode>1.5&&mode<2.5?part.y/count:part.y*.61803);
      // Each shed puff keeps its own angle, leaving the coil behind in space.
      if(mode<1.5)turn+=parcel*.36;
      n=side*cos(turn)+cross(side,wake)*sin(turn);
      out_=mode<1.5?mix(.55,1.15,u):mode<2.5?mix(.96,1.12,u):mix(.94,.24,u*u);
    }
    vec3 eddy=vec3(noise(vec2(parcel*.19,seed.w*71.)),noise(vec2(parcel*.17,seed.w*53.+9.)),
      noise(vec2(parcel*.19,seed.w*37.+19.)))-.5;
    return stream(ticks)+n*radius*out_+eddy*vec3(1.,.45,1.)*sway*2.*u;
  }

  // Crown licks ride with the ball and rise in world space. Travel only leans them.
  vec3 lick(float u){
    float tall=crown.y*radius*(part.y<.5?1.:.56+.30*seed.w);
    tall*=.84+.32*noise(vec2(clock*.16,seed.w*67.));
    vec3 view=normalize(cameraPosition-path[0]);
    // Seen from overhead, tip the flame toward the top of the picture.
    vec3 top=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
    vec3 up=normalize(mix(vec3(0.,1.,0.),top,smoothstep(.6,.95,abs(view.y))));
    float turn=part.y*2.39996+.7;
    vec3 root=vec3(cos(turn),0.,sin(turn))*(part.y<.5?.10:.62);
    vec3 lean=stream(u*life*.8)-path[0];
    lean.y=0.;
    lean*=min(1.,tall*.65*u/max(.0001,length(lean)));
    // Curls climb the lick faster than the ball turns.
    vec3 curl=vec3(noise(vec2(u*2.6-clock*.21,seed.w*41.)),0.,noise(vec2(u*2.6-clock*.21,seed.w*59.+7.)))-.5;
    return path[0]+root*radius*(1.-.45*u)+up*(radius*.55+(radius*.45+tall)*u)
      +lean+curl*radius*1.5*u;
  }

  void main(){
    kind=vec3(part.x,0.,seed.w);
    sheet=vec2(0.);facing=band=1.;
    world=path[0];
    bool climbs=part.x>2.1&&part.x<2.5;
    float limit=climbs?crown.x:part.x>2.5?embers:part.x<.5?1.:count;
    if(part.y>=limit){gl_Position=vec4(2.,2.,2.,1.);return;}
    float u=position.y,a=position.x*3.14159265;
    sheet=vec2(-cos(a),u);

    if(part.x<.5){
      // A thin burning skin hides the white halo and joins every root.
      vec3 centre=path[0],view=normalize(cameraPosition-centre);
      vec3 x=normalize(cross(vec3(0.,1.,0.),view)),y=cross(view,x);
      float ring=u*3.14159265;
      vec3 n=y*cos(ring)+(x*-cos(a)+view*sin(a))*sin(ring);
      float crest=noise(vec2(dot(n,x)*3.1+seed.w*9.,dot(n,y)*3.-clock*.13));
      float tail=max(0.,dot(n,wake));
      float size=mode<.5?1.05+.20*crest+(.10+.34*crest)*tail*tail
        :mode<1.5?1.18+.16*crest+.24*tail+flare*.34*crest*crest:1.13+.05*crest+.12*tail;
      world=centre+n*radius*size;
      facing=max(0.,dot(n,view));
      float lean=dot(n,wake);
      band=mode<.5?1.:mode<1.5?.85:mode<2.5?exp(-9.*(lean-.12)*(lean-.12)):.75*smoothstep(-.05,-.8,lean);
      sheet=vec2(crest*2.-1.,.5-.5*lean);
    }else if(part.x>2.5){
      // Sparks and droplets leave the ball once and coast on their own path.
      float span=life*(1.15+.5*fract(seed.w*7.3));
      float turn=clock/span+seed.w*13.;
      float ticks=fract(turn)*span,t=ticks/60.;
      float id=floor(turn);
      vec3 toss=vec3(hash(vec2(id,seed.w*91.)),hash(vec2(id,seed.w*47.)),hash(vec2(id,seed.w*29.)))-.5;
      vec3 n=normalize(seed.xyz+toss);
      float lag=min(ticks,${samples-1}.);
      vec3 centre=history(pull*(lag-drag*(1.-exp(-lag/drag))));
      centre.y+=mode<.5?1.5*t+1.1*t*t:-.25*t-2.4*t*t;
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
      bool inner=part.x>1.5&&!climbs;
      float reach=(.64+.42*seed.w)*(inner?.70:1.);
      float ticks=u*life*reach,parcel=clock-ticks+seed.w*211.;
      kind.y=parcel;
      vec3 centre=climbs?lick(u):spine(ticks,u,parcel);
      float gap=.045*life*reach;
      vec3 tangent=climbs?lick(min(1.,u+.045))-lick(max(0.,u-.045)):spine(ticks+gap,min(1.,u+.045),parcel-gap)-spine(max(0.,ticks-gap),max(0.,u-.045),parcel+min(gap,ticks));
      tangent=normalize(tangent+wake*.0001);
      vec3 view=normalize(cameraPosition-centre);
      vec3 x=cross(tangent,view);
      // A tongue pointing at the lens still needs a stable edge.
      x=normalize(x+normalize(cross(vec3(0.,1.,0.),view))*.0005);
      vec3 y=normalize(cross(x,tangent));
      y*=dot(y,view)<0.?-1.:1.;
      float bulge=noise(vec2(parcel*.16,seed.w*83.));
      float taper;
      if(climbs){
        // A full belly over the seam, then a long point that never pinches off.
        taper=pow(max(0.,1.-u),.85)*(.74+.26*smoothstep(0.,.28,u));
        taper*=(.86+.38*noise(vec2(u*3.-clock*.23,seed.w*83.)))*(part.y<.5?1.5:1.1);
      }else if(mode<.5){
        taper=pow(max(0.,1.-u),.72)*(.60+.40*smoothstep(0.,.20,u))*(.72+.56*bulge);
        // Each pinch travels with its gas, so the tip tears into a loose lick.
        taper*=mix(1.,smoothstep(.20,.48,bulge),smoothstep(.34,.92,u));
        // Fire only trails or climbs. Starve roots on the windward side.
        taper*=.32+.68*smoothstep(-.55,.30,dot(seed.xyz,wake));
      }else{
        taper=max(.03,1.+grow*u)*sqrt(max(0.,1.-u))*(.50+.50*smoothstep(0.,.14,u));
        taper*=mode<1.5?.66+.68*bulge:.88+.24*bulge;
        // Draw the far end to a point until a full trail has been shed.
        taper*=sqrt(clamp(1.-ticks/(age+1.5),0.,1.));
      }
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
    bool fire=mode<.5;
    if(kind.x>2.5){
      a=alpha*smoothstep(.0,.55,facing)*(1.-smoothstep(.55,1.,kind.y));
      color=mix(ember,core,fire?(1.-kind.y)*facing:facing);
    }else if(kind.x<.5){
      float heat=facing*.62+.38*(sheet.x*.5+.5);
      a=alpha*band*smoothstep(.02,fire?.46:.62,facing)*(fire?.55+.40*sheet.x*sheet.x:.74);
      color=fire?mix(mix(edge,body,smoothstep(.22,.66,heat)),core,.34*smoothstep(.62,.95,heat))
        :mix(edge,body,smoothstep(.1,.7,facing));
    }else{
      // Filaments run down the tube and move with the gas that carries them.
      float grain=noise(vec2(sheet.x*2.1+kind.z*61.,kind.y*.34));
      float depth=clamp(facing+.34*(grain-.5),0.,1.);
      float tip=1.-smoothstep(kind.x>2.1?.88:fire?.72:.38,1.,u);
      if(fire){
        bool climbs=kind.x>2.1,inner=kind.x>1.5&&!climbs;
        a=alpha*tip*smoothstep(.06,inner?.66:.46,depth);
        float heat=depth*.62+(1.-u)*.52+.30*(grain-.5);
        color=inner?mix(body,core,smoothstep(.52,1.08,heat))
          :mix(edge,body,smoothstep(.44,1.02,heat));
        // One crown tube carries its own pale heart.
        if(climbs)color=mix(mix(edge,body,smoothstep(.34,.80,heat)),core,.85*smoothstep(.86,1.24,heat));
        if(inner)a*=.94;
      }else{
        float soft=mode<1.5?smoothstep(0.,1.,depth):smoothstep(.02,.72,depth);
        a=alpha*tip*soft*(mode<1.5?.52+.70*grain:.78+.34*grain)*smoothstep(0.,.07,u);
        color=mix(edge,mix(body,core,depth*depth),smoothstep(.06,.78,depth+.15*(1.-u)));
      }
      a*=band;
    }
    // Leave the leather, both hands and the shooter's face clear.
    vec2 ball=sight(path[0]);
    float over=(1.-smoothstep(radius*.80,radius*1.07,ball.x))*smoothstep(-radius*1.1,-radius*.2,ball.y);
    a*=1.-over*(fire?.96:.90);
    for(int i=0;i<3;i++){
      vec2 g=sight(guard[i].xyz);
      float inside=1.-smoothstep(guard[i].w*.55,guard[i].w,g.x);
      a*=1.-.84*inside*step(.001,guard[i].w)*smoothstep(-.02,.06,g.y);
    }
    if(a<.004)discard;
    color=mix(color,core,fire?.03*flare:0.);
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
  add(0,1);add(1,most);add(2,most);add(2.2,crowns);add(3,sparks);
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
    lift:{value:new Vector2()},crown:{value:new Vector2()},
    clock:{value:0},age:{value:0},life:{value:1},pull:{value:1},drag:{value:1},
    radius:{value:gameBallRadius},width:{value:0},sway:{value:0},grow:{value:0},
    count:{value:0},embers:{value:0},mode:{value:0},flare:{value:0},alpha:{value:0},
    edge:{value:new Color()},body:{value:new Color()},core:{value:new Color()},ember:{value:new Color()},
  };
  const geometry=shape();
  const material=new ShaderMaterial({uniforms,vertexShader,fragmentShader,
    transparent:true,depthWrite:false,depthTest:true,side:DoubleSide,toneMapped:false});
  const mesh=new Mesh(geometry,material);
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

    const recipe=recipes[next],tier=recipe.tiers[Math.max(1,Math.min(3,Math.round(cue.tier)))-1];
    if(next!==look){
      look=next;
      uniforms.edge.value.set(recipe.colors[0]);uniforms.body.value.set(recipe.colors[1]);
      uniforms.core.value.set(recipe.colors[2]);uniforms.ember.value.set(recipe.colors[3]);
      uniforms.mode.value=recipe.mode;
      uniforms.drag.value=recipe.drag;uniforms.sway.value=recipe.sway;uniforms.grow.value=recipe.grow;
      uniforms.lift.value.set(recipe.lift[0],recipe.lift[1]);
    }
    const age=tick-ignited,fade=clamp((cue.duration-cue.age)/fadeTicks);
    // Full-size roots show on the first tick. Their tips take six more to grow.
    const grown=.74+.26*clamp(age/6),life=tier.life*grown;
    // Keep the tail compact in the hands and let it stretch after release.
    const flying=state.phase===PlayPhase.Shot||state.phase===PlayPhase.Pass||state.phase===PlayPhase.Dunk;
    const target=flying?1:0;
    const ease=Math.max(0,step)/8;
    reach=fresh||jump?target:reach+Math.max(-ease,Math.min(ease,target-reach));
    const limit=tier.held+(tier.flight-tier.held)*reach;
    const lag=Math.min(samples-1,life-recipe.drag*(1-Math.exp(-life/recipe.drag)));
    let length=0,end=lag;
    for(let i=1;i<samples&&i-1<lag;i++){
      const part=path[i].distanceTo(path[i-1]);
      if(length+part>limit){end=Math.min(lag,i-1+(limit-length)/part);break;}
      length+=part;
    }
    const pull=lag>0?end/lag:1,half=Math.min(samples-1,end*.5),i=Math.min(samples-2,Math.floor(half));
    drift.copy(path[i]).lerp(path[i+1],half-i).sub(path[0]);
    const t=life/120;
    drift.y+=recipe.lift[0]*t+recipe.lift[1]*t*t;
    const wake=uniforms.wake.value,side=uniforms.side.value;
    if(drift.lengthSq()>1e-7)wake.copy(drift).normalize();else wake.set(0,1,0);
    // Horizontal and square to travel. Reuse the last side through a vertical toss.
    if(wake.x*wake.x+wake.z*wake.z>.0025)side.set(-wake.z,0,wake.x).normalize();
    uniforms.clock.value=tick%36000;uniforms.age.value=age;
    uniforms.life.value=life;uniforms.pull.value=pull;
    // A short Ghost Pass is mostly its first few ticks. Shed thicker vapour there.
    const puff=next==='vapor'?clamp((16-age)/10):0;
    uniforms.width.value=tier.width*(.55+.45*fade)*(1+.28*puff);
    uniforms.count.value=tier.count;uniforms.embers.value=tier.sparks;
    uniforms.crown.value.set(tier.crown?.[0]??0,(tier.crown?.[1]??0)*grown*(.55+.45*fade));
    uniforms.alpha.value=tier.alpha*fade*(1+.62*puff);
    uniforms.flare.value=(1-clamp(age/8))**2;
    protect(actors[cue.slot]);
    mesh.visible=fade>0;
  }
  function dispose(){reset();mesh.removeFromParent();geometry.dispose();material.dispose();}
  return {sample,reset,dispose};
}
