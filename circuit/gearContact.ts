import {
  DynamicDrawUsage,Float32BufferAttribute,InstancedBufferAttribute,InstancedBufferGeometry,
  Mesh,ShaderMaterial,Vector3,Vector4,type Scene,
} from 'three';
import {EWebAction as A,type MatchState} from '../../sim/types';
import {clamp,Joint,mix,smooth,tau} from '../toon/mesh';
import {soleHeight} from '../toon/shoes';
import {mobileBudget} from '../mobileBudget';
import type {GearActor,GearCue} from './gearTypes';

// Another owner draws these activations.
const elsewhere=new Set(['overdrive','afterburner','diesel','headStart','frequentFlyer','runway',
  'oneWay','highRise','ghostPass','airMail','captainHook','glassArtist']);
// Every recipe is authored on a 36 tick clock and finishes inside it.
const span=36,memory=48,stride=12;
const dust=0,vapor=1,mist=2;
const feet=[2,3];

// Joint paths in world metres, one entry per tick since the activation.
// Right hand, left hand, right shoe, left shoe. Shoes are at the tread.
type Trace={
  serial:number;last:number;path:Float32Array;
  face:Vector3;heading:Vector3;yaw:number;turn:number;
  hand:number;plant:number;contact:Vector3;normal:Vector3;
  // Main takeoff: tick, last shoe down and travel. The gather hop is not one.
  lift:number;launch:number;push:number;away:Vector3;
};
type Recipe=(r:Trace,t:number,a:GearActor,s:MatchState,cue:GearCue)=>void;

const vertexShader=/* glsl */`
  attribute vec4 puff;
  attribute vec4 look;
  attribute vec4 flow;
  uniform vec4 heads[6];
  varying vec2 sheet;
  varying vec3 tint;
  varying float lift;
  void main(){
    vec4 eye=viewMatrix*vec4(puff.xyz,1.);
    // Streaks follow their own travel and foreshorten with the camera.
    vec2 along=(viewMatrix*vec4(flow.xyz,0.)).xy;
    float run=length(along);
    vec2 right=run>.05?along/run:vec2(1.,0.);
    vec2 offset=right*position.x*puff.w*(1.+flow.w*run)+vec2(-right.y,right.x)*position.y*puff.w;
    // Clear a whole puff before it can cross in front of a face.
    float clear=1.;
    vec3 ray=normalize(eye.xyz);
    for(int i=0;i<6;i++){
      if(heads[i].w<=0.)continue;
      vec3 head=(viewMatrix*vec4(heads[i].xyz,1.)).xyz;
      float near=step(dot(head,ray)-heads[i].w,length(eye.xyz));
      float gap=length(head-ray*dot(head,ray))-heads[i].w-puff.w*.55;
      clear*=max(near,smoothstep(0.,.10,gap));
    }
    eye.xy+=offset;
    lift=puff.y+dot(viewMatrix[1].xy,offset);
    sheet=position.xy;
    tint=vec3(look.x,look.y*clear,look.z);
    gl_Position=projectionMatrix*eye;
  }`;
const fragmentShader=/* glsl */`
  varying vec2 sheet;
  varying vec3 tint;
  varying float lift;
  float hash(vec2 p){
    vec3 q=fract(vec3(p.xyx)*.1031);
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  float noise(vec2 p){
    vec2 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
  }
  void main(){
    float r=dot(sheet,sheet);
    if(r>=1.||lift<=0.||tint.y<.004)discard;
    float curl=noise(sheet*2.1+tint.x*53.);
    float grain=noise(sheet*5.3+curl*1.7+tint.x*91.);
    float body=1.-smoothstep(.12,1.,r+.62*(curl-.5));
    float a=tint.y*body*(.56+.38*curl+.28*grain)*smoothstep(0.,.035,lift);
    if(a<.004)discard;
    // Lit tops and denser undersides keep the volume visible on pale wood.
    float top=clamp(.5+.38*sheet.y+.5*(curl-.5),0.,1.);
    vec3 powder=mix(vec3(.37,.30,.23),vec3(.95,.89,.78),top);
    vec3 air=mix(vec3(.44,.52,.60),vec3(.96,.98,1.),top);
    vec3 cool=mix(vec3(.20,.47,.58),vec3(.80,.97,1.),top);
    vec3 color=tint.z<1.?mix(powder,air,tint.z):mix(air,cool,tint.z-1.);
    gl_FragColor=vec4(color,min(.72,a));
    #include <colorspace_fragment>
  }`;

const fract=(x:number)=>x-Math.floor(x);
const ease=(t:number)=>1-(1-t)**3;
const fade=(t:number)=>smooth(t/.13)*(1-smooth((t-.34)/.66));

// One fixed pool and one draw for every slot. Each puff is a function of the
// activation tick and the recorded contact, so a held frame holds the air.
export function createGearContact(scene:Scene){
  const light=mobileBudget(),capacity=light?108:180,share=light?.6:1;
  const geo=new InstancedBufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));
  geo.setIndex([0,1,2,0,2,3]);
  const buffers=['puff','look','flow'].map(name=>{
    const b=new InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(DynamicDrawUsage);
    geo.setAttribute(name,b);return b;
  });
  geo.instanceCount=0;
  const [puff,look,flow]=buffers.map(b=>b.array);
  const heads=Array.from({length:6},()=>new Vector4());
  const mesh=new Mesh(geo,new ShaderMaterial({
    vertexShader,fragmentShader,uniforms:{heads:{value:heads}},
    transparent:true,depthTest:true,depthWrite:false,toneMapped:false,
  }));
  mesh.name='Gear contact';mesh.frustumCulled=false;mesh.renderOrder=2;mesh.visible=false;
  scene.add(mesh);

  const traces=new Map<string,Trace>(),active=new Set<string>();
  const now=Array.from({length:4},()=>new Vector3());
  const p=new Vector3(),q=new Vector3(),d=new Vector3(),axis=new Vector3();
  let count=0,strength=1,warp=1,guard:Vector3|undefined,orb:Vector3|undefined;

  const amount=(n:number)=>Math.max(4,Math.round(n*share));
  const roll=(r:Trace,i:number,k=0)=>fract((i+1)*.75487767+(k+1)*.56984029*(i+3)+r.serial*.61803399);
  function emit(at:Vector3,size:number,alpha:number,seed:number,tone:number,dir?:Vector3,stretch=0){
    if(guard)alpha*=smooth((at.distanceTo(guard)-.16-size*.6)/.14);
    if(count>=capacity||alpha<.004)return;
    const n=4*count++;
    puff[n]=at.x;puff[n+1]=at.y;puff[n+2]=at.z;puff[n+3]=size*(.94+.06*strength);
    look[n]=seed;look[n+1]=alpha*(.85+.15*strength);look[n+2]=tone;look[n+3]=0;
    flow[n]=dir?.x??0;flow[n+1]=dir?.y??0;flow[n+2]=dir?.z??0;flow[n+3]=stretch;
  }
  // Recipes speak in authored ticks. Traces are stored on the game clock.
  function trail(r:Trace,joint:number,tick:number,out:Vector3){
    const age=clamp(tick*warp,0,Math.min(r.last,memory-1)),i=Math.floor(age),j=Math.min(i+1,Math.min(r.last,memory-1));
    const a=i*stride+joint*3,b=j*stride+joint*3,k=age-i;
    return out.set(mix(r.path[a],r.path[b],k),mix(r.path[a+1],r.path[b+1],k),mix(r.path[a+2],r.path[b+2],k));
  }
  const bearing=(v:Vector3,angle:number,out:Vector3)=>{
    const c=Math.cos(angle),s=Math.sin(angle);
    return out.set(v.x*c+v.z*s,0,v.z*c-v.x*s);
  };
  function joint(a:GearActor,j:Joint,out:Vector3){
    return out.copy(a.frame!.pose[j].at).add(a.frame!.origin).multiplyScalar(a.b.unit);
  }
  function read(a:GearActor){
    joint(a,Joint.RFingers,now[0]);joint(a,Joint.LFingers,now[1]);
    for(const i of feet){
      const j=i===2?Joint.RFoot:Joint.LFoot;
      axis.set(0,0,1).applyQuaternion(a.frame!.pose[j].rotation);
      const sole=soleHeight(-Math.asin(clamp(axis.y,-1,1)))*a.b.unit;
      joint(a,j,now[i]).addScaledVector(axis,.067);
      now[i].y=Math.max(0,now[i].y-sole);
    }
    axis.set(0,0,1).applyQuaternion(a.frame!.pose[Joint.Hip].rotation);
    return Math.atan2(axis.x,axis.z);
  }
  function nearest(s:MatchState,a:GearActor,limit:number){
    let found:GearActor['floor']|undefined,best=limit;
    for(const o of s.players){
      const gap=Math.hypot(o.x-a.floor.x,o.y-a.floor.y);
      if(o.team!==a.floor.team&&gap<best){best=gap;found=o;}
    }
    return found;
  }
  // The gear can belong to the caller. The setter is the body that gets hit.
  function setter(s:MatchState,actors:readonly GearActor[],a:GearActor){
    for(const o of s.players){
      if(o.actionId!==A.ScreenHit||o.team===a.floor.team)continue;
      const b=actors[o.actionPartner];
      if(b?.frame&&b.floor.team===a.floor.team)return b;
    }
    return a;
  }
  function begin(s:MatchState,a:GearActor,cue:GearCue,ball:Vector3):Trace{
    const f=a.floor,face=new Vector3(f.faceX,0,f.faceY);
    if(face.lengthSq()<.01)face.set(0,0,1);
    face.normalize();
    const yaw=read(a),near=now[0].distanceToSquared(ball)<=now[1].distanceToSquared(ball)?0:1;
    const high=now[0].y>=now[1].y?0:1,reach=now[near].distanceTo(ball)<1.2;
    const back=cue.id==='personalSpace'||cue.id==='fadeOnly'||cue.id==='bigPost'||cue.id==='tooSmall';
    const heading=face.clone().multiplyScalar(back?-1:1);
    const contact=new Vector3(f.x,.98*a.b.height/1.9,f.y),normal=face.clone();
    const rival=nearest(s,a,1.7);
    if(rival){
      normal.set(rival.x-f.x,0,rival.y-f.y);
      if(normal.lengthSq()>.001)normal.normalize();else normal.copy(face);
      contact.addScaledVector(normal,Math.min(.38,.5*Math.hypot(rival.x-f.x,rival.y-f.y)));
      if(cue.id==='bigPost'||cue.id==='tooSmall')heading.copy(normal);
    }else contact.addScaledVector(normal,.26);
    return {serial:cue.serial,last:-1,path:new Float32Array(memory*stride),face,heading,yaw,
      turn:f.actionId===A.Spin_CCW?1:-1,plant:now[2].y<=now[3].y?2:3,contact,normal,
      hand:cue.id==='butterfingers'?1-near:cue.id==='noFly'&&!reach?high:near,
      lift:f.z,launch:-1,push:2,away:heading.clone()};
  }
  function record(r:Trace,a:GearActor,cue:GearCue){
    const yaw=read(a),age=Math.max(0,Math.floor(cue.age)),end=Math.min(age,memory-1);
    // A skipped tick joins the two known poses. A cold seek holds its first.
    const from=r.last,prior=Math.min(from,memory-1)*stride;
    for(let tick=from<0?0:from+1;tick<=end;tick++){
      const k=from<0?1:(tick-from)/Math.max(1,age-from);
      for(let j=0;j<4;j++)for(let c=0;c<3;c++){
        const value=now[j].getComponent(c),n=j*3+c;
        r.path[tick*stride+n]=from<0?value:mix(r.path[prior+n],value,k);
      }
    }
    // The press can precede its push by a few ticks. Settle on the real
    // direction while the first puffs are still opening, then leave it alone.
    if(age<=4){
      const {vx,vy}=a.floor,speed=Math.hypot(vx,vy);
      if(speed>.6&&cue.id!=='bigPost'&&cue.id!=='tooSmall')r.heading.set(vx/speed,0,vy/speed);
    }
    if(age<=6&&age>from&&from>=0){
      const swing=Math.atan2(Math.sin(yaw-r.yaw),Math.cos(yaw-r.yaw));
      if(Math.abs(swing)>.12)r.turn=Math.sign(swing);
    }
    if(from>=0&&age>from){
      // The fade's short hop climbs under 2 cm a tick. The jump starts near 7.
      const {z,vx,vy}=a.floor,speed=Math.hypot(vx,vy);
      if(r.launch<0&&z>r.lift&&((z-r.lift)/(age-from)>.045||z>.12)){
        r.launch=from+1;
        r.push=now[2].y<=now[3].y?2:3;
        if(speed>.6)r.away.set(vx/speed,0,vy/speed);else r.away.copy(r.heading);
      }
      r.lift=z;
    }
    r.last=Math.max(r.last,age);
  }
  // The tick a raised hand runs out of climb, in game ticks. A hand that never
  // climbs opens where it is once the limit passes.
  function crest(r:Trace,limit:number){
    const end=Math.min(r.last,memory-1),y=(i:number)=>r.path[i*stride+r.hand*3+1];
    let best=0,low=y(0);
    for(let i=1;i<=end;i++){
      const rise=y(i)-y(i-1);
      best=Math.max(best,rise);low=Math.min(low,y(i));
      if(y(i)-low>.3&&rise<.3*best||i>=limit)return i;
    }
    return -1;
  }

  // Fine air torn off moving fingers. Lanes open up behind the hand.
  function wake(r:Trace,t:number,n:number,life:number,lanes:number,size:number,alpha:number,spread:number,fall:number){
    for(let i=0;i<n;i++){
      const start=i/n*13,k=(t-start)/life;
      if(k<0||k>=1)continue;
      trail(r,r.hand,start-1,q);trail(r,r.hand,start+1,d).sub(q);
      const speed=d.length()/(2*warp)*60;
      if(speed>.05)d.normalize();else d.copy(r.face);
      const lane=(i%lanes)-(lanes-1)/2;
      axis.set(-d.z,0,d.x);if(axis.lengthSq()<.02)axis.copy(r.face);axis.normalize();
      trail(r,r.hand,start,p).addScaledVector(axis,lane*(.05+spread*ease(k))+(roll(r,i,2)-.5)*(.03+.09*k))
        .addScaledVector(d,.10*ease(k));
      p.y+=.03*lane+(roll(r,i)-.5)*(.05+.10*k)-fall*k*k;
      emit(p,size*(.5+.5*roll(r,i,3)+.8*k),alpha*fade(k)*(.55+.45*roll(r,i,4))*(.6+.4*smooth(speed/2.2)),roll(r,i,1),vapor,d,(.6+1.1*smooth(speed/5))*(1-.5*k));
    }
  }
  // Loose powder thrown across the court from one shoe.
  function spray(r:Trace,t:number,at:Vector3,dir:Vector3,n:number,start:number,life:number,
    arc:number,reach:number,rise:number,size:number,alpha:number,stretch:number,salt=0){
    for(let i=0;i<n;i++){
      const a=roll(r,i,salt),b=roll(r,i,salt+1),k=(t-start-b*2.5)/(life*(.78+.22*a));
      if(k<0||k>=1)continue;
      bearing(dir,((i+.5)/n*2-1)*arc+(a-.5)*.16,d);
      p.copy(at).addScaledVector(d,.05+reach*(.35+.65*b)*ease(k));
      p.y=.035+rise*(.35+.65*a)*Math.sin(Math.PI*k**.72);
      emit(p,size*(.62+.38*a)*(.65+.85*k),alpha*fade(k),b,dust,d,stretch*(1-k));
    }
  }

  const noFly:Recipe=(r,t)=>{
    const open=crest(r,15*warp),end=Math.min(r.last,memory-1);
    const y=(i:number)=>r.path[i*stride+r.hand*3+1];
    let top=open;
    while(top>=0&&top<end&&y(top+1)>y(top))top++;
    // All of this air lets go within four game ticks of the hand's peak, so
    // none of it is left hanging above the falling hand.
    const left=open<0?1:1-smooth((t*warp-top)/4);
    if(left<=0)return;
    wake(r,t,amount(13),14,2,.115,.62*left,.09,0);
    // A short wing opens off the wrist as the reach tops out and stays on it.
    if(open<0)return;
    const start=open/warp,k=(t-start)/Math.min(20,span-.5-start);
    if(k<0||k>=1)return;
    trail(r,r.hand,0,q);trail(r,r.hand,start,d).sub(q).setY(0);
    if(d.lengthSq()<.002)d.copy(r.face);
    d.normalize();axis.set(d.z,0,-d.x);
    const n=amount(12),held=guard;
    // The crest meets the shot, so this air parts around any ball.
    guard=orb;
    for(let i=0;i<n;i++){
      const u=(i+.5)/n*2-1,wing=Math.abs(u);
      trail(r,r.hand,t,p).addScaledVector(axis,u*(.10+.56*ease(k)))
        .addScaledVector(d,(.20-.30*wing*wing)*ease(k));
      p.y+=-.05-.17*wing*wing*ease(k)+.03*(roll(r,i)-.5);
      q.copy(axis).multiplyScalar(Math.sign(u));q.y=-.35*wing;
      emit(p,(.125-.045*wing)*(.75+.6*k),.60*left*fade(clamp(k+.05))*(1-.35*wing),roll(r,i,1),vapor,q,1.2);
    }
    guard=held;
  };
  const pickpocket:Recipe=(r,t)=>wake(r,t,amount(16),11,2,.068,.60,.05,0);
  const butterfingers:Recipe=(r,t)=>wake(r,t,amount(20),18,3,.078,.52,.17,.24);

  const mobileWall:Recipe=(r,t)=>{
    // Each sole drives its own broad bank outward. The lane in front and
    // behind stays open, so the two banks never close into a ring.
    const n=amount(28);
    for(let i=0;i<n;i++){
      const wing=i%2?1:-1,side=feet[i%2],a=roll(r,i),b=roll(r,i,1),k=(t-b*1.6)/(22+10*a);
      if(k<0||k>=1)continue;
      trail(r,2,0,p);trail(r,3,0,q).sub(p);
      axis.set(r.normal.z,0,-r.normal.x);
      const outward=(q.dot(axis)<0?-1:1)*wing,lean=(i+.5)/n*2-1;
      bearing(r.normal,outward*(Math.PI/2+.72*lean),d);
      trail(r,side,0,p).addScaledVector(d,.06+(.30+.62*b)*(1-.3*Math.abs(lean))*ease(k));
      p.y=.045+(.06+.16*a)*Math.sin(Math.PI*k**.7);
      emit(p,(.14+.07*b)*(.62+.72*k),.64*fade(k),a,dust,d,.55*(1-k));
    }
  };
  const bigPost:Recipe=(r,t)=>{
    // The drive goes one way. The loaded shoes throw powder the other way.
    q.copy(r.heading).negate();axis.copy(q);
    for(let i=0;i<2;i++){
      trail(r,feet[i],0,q);
      spray(r,t,q,axis,amount(11),i*3,28,.52,.78,.25,.17,.66,.9,i*2);
    }
  };
  const tooSmall:Recipe=(r,t)=>{
    // Two compact stomps bounce straight up, then settle.
    const n=amount(16);
    for(let i=0;i<n;i++){
      const a=roll(r,i),b=roll(r,i,1),k=(t-(i%2)*4)/(20+7*a);
      if(k<0||k>=1)continue;
      trail(r,feet[i%2],0,p);bearing(r.face,i*2.39996,d);
      p.addScaledVector(d,(.07+.17*a)*ease(k));
      p.y=.04+(.16+.30*b)*Math.sin(Math.PI*k**.62);
      d.set(0,1,0);
      emit(p,(.09+.055*a)*(.7+.65*k),.62*fade(k),b,dust,d,.8*(1-k));
    }
  };
  const happyFeet:Recipe=(r,t)=>{
    // Quick taps alternate under the shoes that are there on each beat.
    for(let beat=0;beat<5;beat++){
      const start=beat*4;
      if(t<start)break;
      trail(r,feet[beat%2],start,q);
      if(q.y>.2)continue;
      q.y=0;bearing(r.face,beat%2?-1.3:1.3,axis);
      spray(r,t,q,axis,amount(5),start,13,.85,.23,.13,.11,.62,.2,beat);
    }
  };
  const personalSpace:Recipe=(r,t)=>{
    // Two long parallel scuffs remain on the line of the retreat.
    const n=amount(22);
    axis.copy(r.heading).negate();
    for(let i=0;i<n;i++){
      const start=i/n*15,a=roll(r,i),k=(t-start)/(15+5*a);
      if(k<0||k>=1)continue;
      trail(r,feet[i%2],start,p);
      if(p.y>.16)continue;
      bearing(axis,(a-.5)*.5,d);
      p.addScaledVector(d,.04+.34*ease(k));p.y=.035+.10*a*Math.sin(Math.PI*k);
      emit(p,(.085+.05*a)*(.7+.85*k),.64*fade(k),a,dust,d,1.5*(1-k));
    }
  };
  const spinCycle:Recipe=(r,t)=>{
    // The pivot pulls one rising coil around the shoes.
    const n=amount(26);
    trail(r,r.plant,0,q);
    for(let i=0;i<n;i++){
      const u=i/n,start=u*13,a=roll(r,i),k=(t-start)/(17+4*a);
      if(k<0||k>=1)continue;
      const angle=r.turn*(u*tau*.66+.55*ease(k));
      bearing(r.face,angle,d);
      p.copy(q).addScaledVector(d,.12+.36*u+.14*ease(k));
      p.y=.04+.30*u*smooth(k*2)+.10*ease(k);
      bearing(r.face,angle+r.turn*Math.PI/2,d);
      emit(p,(.085+.035*a)*(.75+.6*k),.64*fade(k),a,mix(dust,vapor,.3*u),d,1.35*(1-.6*k));
    }
  };
  const sideStepper:Recipe=(r,t)=>{
    // A low blade leaves the pushing shoe, opposite the step.
    axis.copy(r.heading).negate();
    const side=trail(r,2,0,p).dot(axis)>=trail(r,3,0,q).dot(axis)?2:3;
    trail(r,side,0,q).setY(0);
    spray(r,t,q,axis,amount(22),0,27,.30,.98,.16,.14,.67,1.7);
  };
  const fadeOnly:Recipe=(r,t,_a,_s,cue)=>{
    // The gather only scuffs the floor.
    axis.copy(r.heading).negate();
    trail(r,r.plant,0,q).setY(0);
    spray(r,t,q,axis,amount(7),0,18,.45,.34,.12,.105,.36,.5,4);
    if(r.launch<0)return;
    // The last shoe down kicks a taller split plume out in front as it leaves.
    // It settles inside the cue, however late the jump comes.
    const start=r.launch/warp-1,life=Math.min(31,cue.duration/warp-start-3);
    if(life<4)return;
    axis.copy(r.away).negate();
    for(let i=0;i<2;i++){
      bearing(axis,i?.46:-.46,now[0]);
      trail(r,r.push,(r.launch-1)/warp,q).setY(0);
      spray(r,t,q,now[0],amount(11),start,life,.20,.60,.50,.155,.68,.75,i*2);
    }
  };
  const cloudWalker:Recipe=(r,t)=>{
    // A soft cushion builds under the shoe and is left behind on the climb.
    const n=amount(20);
    for(let i=0;i<n;i++){
      const start=(i/n)**1.3*13,a=roll(r,i),b=roll(r,i,1),k=(t-start)/(18+4*a);
      if(k<0||k>=1)continue;
      trail(r,r.plant,start,p);bearing(r.face,i*2.39996,d);
      p.addScaledVector(d,(.04+.17*b)*(.55+.45*ease(k)));
      p.y=Math.max(.06,p.y-.03)+.15*ease(k)*(.5+.5*a);
      emit(p,(.115+.055*a)*(.72+.5*k),.60*fade(k),b,vapor);
    }
  };
  // Recovery can stay active. Finished wisps recycle until the cue's release.
  function cycle(t:number,start:number,life:number,cue:GearCue){
    const scale=Math.min(1,warp),age=t*warp-start*scale,length=life*scale,turn=Math.floor(age/length);
    return age<0||start*scale+(turn+1)*length>cue.duration?-1:age/length-turn;
  }
  function silhouette(a:GearActor,side:number,k:number,out:Vector3){
    const left=side===1;
    const foot=left?Joint.LFoot:Joint.RFoot,knee=left?Joint.LShin:Joint.RShin;
    const thigh=left?Joint.LThigh:Joint.RThigh,arm=left?Joint.LArm:Joint.RArm;
    const path=k<.3?[foot,knee]:k<.58?[knee,thigh]:[thigh,arm];
    const u=k<.3?k/.3:k<.58?(k-.3)/.28:(k-.58)/.42*.86;
    joint(a,path[0],out).lerp(joint(a,path[1],q),u);
    joint(a,Joint.LArm,d).sub(joint(a,Joint.RArm,q)).setY(0);
    if(d.lengthSq()<.0001)d.set(1,0,0);
    d.normalize().multiplyScalar(left?1:-1);
    return out.addScaledVector(d,.10+.03*Math.sin(k*9+side));
  }
  const frontcourt:Recipe=(r,t,a,_s,cue)=>{
    const n=amount(20);
    for(let i=0;i<n;i++){
      const k=cycle(t,i/n*14,21,cue);
      if(k<0)continue;
      silhouette(a,i%2,k,p);p.y=Math.max(.05,p.y);
      d.set(0,1,0);
      emit(p,(.085+.035*roll(r,i))*(.8+.35*k),.54*smooth(k/.16)*(1-smooth((k-.62)/.38)),roll(r,i,1),mist,d,.9);
    }
  };
  const pitStop:Recipe=(r,t,a,_s,cue)=>{
    // Still air gathers in from the floor before it climbs the legs.
    const n=amount(20);
    now[3].copy(now[2]).lerp(now[3],.5);
    for(let i=0;i<n;i++){
      const k=cycle(t,i/n*13,22,cue);
      if(k<0)continue;
      const inward=ease(clamp(k/.65)),angle=i*2.39996+1.5*inward;
      bearing(r.face,angle,d);
      p.copy(now[3]).addScaledVector(d,mix(.66,.20,inward));
      p.y=.05+.92*a.b.height/1.9*smooth((k-.28)/.72);
      bearing(r.face,angle+Math.PI/2,d);d.y=1.6*smooth((k-.28)/.4);d.normalize();
      emit(p,.085+.04*roll(r,i),.54*smooth(k/.18)*(1-smooth((k-.66)/.34)),roll(r,i,1),mist,d,.8);
    }
  };
  const secondServing:Recipe=(r,t)=>{
    // Air is pulled down past both wrists as the board is torn away.
    const n=amount(18);
    for(let i=0;i<n;i++){
      const hand=i%2,start=i/n*7,a=roll(r,i),k=(t-start)/(17+4*a);
      if(k<0||k>=1)continue;
      trail(r,hand,start,p);trail(r,1-hand,start,q);
      d.subVectors(p,q).setY(0);
      if(d.lengthSq()<.0001)bearing(r.face,hand?1.57:-1.57,d);
      d.normalize();
      p.addScaledVector(d,.13+.15*ease(k)).addScaledVector(r.face,(a-.5)*.10);
      p.y+=.10-.50*ease(k)*(.55+.45*a);
      d.multiplyScalar(.3).setY(-1).normalize();
      emit(p,(.072+.035*a)*(.75+.55*k),.60*fade(k),a,vapor,d,1.9*(1-.5*k));
    }
  };
  const rollGod:Recipe=(r,t)=>{
    // Bodies squeeze the air out along the face of the screen.
    const n=amount(20);
    axis.set(r.normal.z,0,-r.normal.x);
    for(let i=0;i<n;i++){
      const a=roll(r,i),b=roll(r,i,1),side=i%2?1:-1,k=(t-b*2)/(19+6*a);
      if(k<0||k>=1)continue;
      const slope=((i>>1)+.5)/Math.ceil(n/2)*2-1;
      d.copy(axis).multiplyScalar(side).setY(slope*.55).normalize();
      p.copy(r.contact).addScaledVector(d,.13+(.28+.24*a)*ease(k));
      p.addScaledVector(r.normal,(b-.5)*.10);p.y+=slope*.14;
      emit(p,(.085+.045*b)*(.7+.65*k),.58*fade(k),a,.72,d,1.35*(1-k));
    }
  };
  const boost:Recipe=(r,t,a)=>{
    // A short updraft lifts from both shoes and rolls over the forearms.
    const n=amount(12);
    for(let i=0;i<n;i++){
      const u=roll(r,i),k=(t-i/n*7)/(20+5*u);
      if(k<0||k>=1)continue;
      p.copy(now[feet[i%2]]);bearing(r.face,i*2.39996,d);
      p.addScaledVector(d,.10+.06*ease(k));p.y+=.05+.48*ease(k)*(.55+.45*u);
      d.set(0,1,0);
      emit(p,(.08+.04*u)*(.75+.5*k),.52*fade(k),u,.8,d,.9);
    }
    const m=amount(8);
    for(let i=0;i<m;i++){
      const left=i%2===1,k=(t-8-i/m*7)/18;
      if(k<0||k>=1)continue;
      joint(a,left?Joint.LFore:Joint.RFore,p);joint(a,left?Joint.LPalm:Joint.RPalm,q);
      d.subVectors(q,p);if(d.lengthSq()<.0001)d.copy(r.face);
      p.lerp(q,.05+.80*k);d.normalize();
      p.y+=.055+.035*Math.sin(Math.PI*k);
      emit(p,.064+.03*k,.48*fade(k),roll(r,i,3),vapor,d,1.1);
    }
  };
  const recipes:Readonly<Record<string,Recipe>>={noFly,pickpocket,butterfingers,mobileWall,bigPost,tooSmall,
    happyFeet,personalSpace,spinCycle,sideStepper,fadeOnly,cloudWalker,frontcourt,pitStop,secondServing,rollGod};

  function reset(){traces.clear();active.clear();count=0;geo.instanceCount=0;mesh.visible=false;}
  function sample(state:MatchState,actors:readonly GearActor[],ball:Vector3,cues:readonly GearCue[],reduced:boolean){
    if(reduced){if(traces.size||mesh.visible)reset();return;}
    count=0;active.clear();
    for(const cue of cues){
      if(cue.phase!=='trigger'||elsewhere.has(cue.id)||cue.age<0)continue;
      const duration=cue.duration>0?cue.duration:span;
      if(cue.age>=duration)continue;
      const owner=actors[cue.slot];
      if(!owner?.frame)continue;
      const key=cue.slot+':'+cue.id+':'+cue.serial;
      active.add(key);
      let r=traces.get(key);
      if(r&&cue.age<r.last){traces.delete(key);r=undefined;}
      const screen=cue.id==='mobileWall'||cue.id==='rollGod';
      // Resolve the setter once at impact. Later ticks never move the burst.
      const a=screen&&!r?setter(state,actors,owner):owner;
      if(!r){r=begin(state,a,cue,ball);traces.set(key,r);record(r,a,cue);}
      else if(screen)r.last=Math.max(r.last,Math.floor(cue.age));
      else record(r,a,cue);
      warp=Math.min(1.35,duration/span);
      strength=clamp(cue.tier,1,3);
      orb=ball;guard=state.owner===cue.slot?ball:undefined;
      (Object.hasOwn(recipes,cue.id)?recipes[cue.id]:boost)(r,cue.age/warp,a,state,{...cue,duration});
    }
    for(const key of traces.keys())if(!active.has(key))traces.delete(key);
    geo.instanceCount=count;mesh.visible=count>0;
    if(!count)return;
    for(let i=0;i<heads.length;i++){
      const a=actors[i];
      if(!a?.frame){heads[i].w=0;continue;}
      const u=a.b.unit;
      axis.set(0,8,2).applyQuaternion(a.frame.pose[Joint.Head].rotation).multiplyScalar(u);
      joint(a,Joint.Head,p).add(axis);heads[i].set(p.x,p.y,p.z,10.5*u);
    }
    for(const b of buffers){b.clearUpdateRanges();b.addUpdateRange(0,count*4);b.needsUpdate=true;}
  }
  function dispose(){reset();mesh.removeFromParent();geo.dispose();mesh.material.dispose();}
  return {sample,reset,dispose};
}
