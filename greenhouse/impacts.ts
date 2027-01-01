import { normalizeParticleEffect, ParticleEffectRunner, PARTICLE_INSTANCE_STRIDE, sampleParticleMotion } from 'nixie-fx';
import {
  Color, DoubleSide, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedBufferGeometry,
  Mesh, PlaneGeometry, ShaderMaterial, Vector3, type Scene,
} from 'three';
import { EWebAction as A, PlayPhase as Phase, type MatchState } from '../../sim/types';
import type { Moment } from '../play/moment';
import { installImpacts } from './active';
import { specials } from './specials';

// Original basketball effects. Use Nixie's seeded simulation and one batched
// ink brush, rather than loading a film atlas or running a second scene.
// Spawn, contact and follow-through use the game's 60 Hz pose clock.
const capacity=24, ticks=26;
const zero:[number,number,number]=[0,0,0];
const random=(min:number,max:number)=>({mode:'random',min,max});
function spray(count:number){
  return normalizeParticleEffect({
    app:'vfx-editor',kind:'particle-effect',version:1,id:'rb-impact',name:'Rim impact',
    targetProfile:'three-world-3d',timeline:{duration:ticks/60,frameRate:60},
    emitters:[{
      id:'ink',name:'Cut paper',duration:ticks/60,loop:false,maxParticles:capacity,
      spawn:{rate:0,shape:'sphere',radius:.31,radiusThickness:0,bursts:[{time:0,count}]},
      initializeParticle:{lifetime:random(.19,.41),velocity:{mode:'shapeDirection',speed:random(1.55,4.8)}},
      forces:{gravity:0},
    }],
  });
}
const palettes={
  rim:['#ff6136','#FDD102'], lift:['#4286ff','#81f7ff'], stop:['#e94461','#ffba82'],
  shot:['#ffd353','#fff2ae'], clean:['#34c79f','#D8FF3E'], cut:['#688ed2','#d2edff'],
} as const;
type Beat=keyof typeof palettes;
type Point=Pick<Vector3,'x'|'y'|'z'>;

// Deliberate negative space at the centre: the hand, leather and rim must
// be legible throughout. The leading edge breaks into three tapered arcs.
const arc=`
  varying vec2 local;
  uniform vec3 dye,tip;
  uniform float age,weight;
  void main(){
    vec2 q=local;
    float r=length(q);
    float aa=max(.002,fwidth(r)*.65);
    float ease=1.-pow(1.-age,3.);
    float a=atan(q.y,q.x);
    float split=.5+.5*sin(3.*a-4.*ease+.65*sin(2.*a));
    float ridge=.31+.6*ease;
    float width=(.016+.044*split)*(1.-age);
    float delta=abs(r-ridge);
    float core=1.-smoothstep(width-aa,width+aa,delta);
    float halo=1.-smoothstep(.01,.106,delta);
    float cut=smoothstep(.08,.5,split+(.38-age)*.63);
    float echo=(1.-smoothstep(.006,.012+aa,abs(r-ridge+.092)))*(1.-split)*smoothstep(.31,.5,r);
    float alpha=(core*cut+.12*halo*cut+.52*echo)*weight*(1.-smoothstep(.16,.89,age));
    if(alpha<.005)discard;
    vec3 pigment=mix(dye,tip,smoothstep(-.038,.015,r-ridge));
    gl_FragColor=vec4(mix(pigment,vec3(1.),.43*core*split),min(.92,alpha));
    #include <colorspace_fragment>
  }`;

function burst(scene:Scene,count:number){
  const cloud=new ParticleEffectRunner(spray(count));
  const group=new Group();
  group.name='Greenhouse • court accent';
  const age={value:0},weight={value:1},dye={value:new Color()},tip={value:new Color()};
  const stroke={value:1},clearance={value:0};
  const common={transparent:true,depthWrite:false,depthTest:true,toneMapped:false,side:DoubleSide,forceSinglePass:true};
  const ring=new Mesh(new PlaneGeometry(2,2),new ShaderMaterial({...common,
    uniforms:{age,weight,dye,tip},fragmentShader:arc,
    vertexShader:`
      varying vec2 local;
      void main(){
        local=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
  }));
  ring.rotation.x=-Math.PI/2;
  const points=new InstancedBufferGeometry();
  const quad=new PlaneGeometry(2,2);
  points.index=quad.index;
  points.setAttribute('position',quad.getAttribute('position'));
  const offset=new InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(DynamicDrawUsage);
  points.setAttribute('anchor',offset);
  const shards=new Mesh(points,new ShaderMaterial({...common,uniforms:{weight,dye,tip,stroke,clearance},
    vertexShader:`
      attribute vec4 anchor;
      uniform float stroke,clearance;
      varying vec2 local;
      varying float life;
      void main(){
        local=position.xy;
        life=anchor.w;
        vec3 dir=mat3(modelViewMatrix)*anchor.xyz;
        vec4 p=modelViewMatrix[3]+vec4(dir,0.);
        vec2 forward=dir.xy/max(.001,length(dir.xy));
        vec2 normal=vec2(-forward.y,forward.x);
        float size=length(modelViewMatrix[0].xyz);
        float k=size*stroke*(1.-.62*life);
        // Keep a cutout the size of the actual leather in either camera,
        // including particles travelling almost directly toward the eye.
        p.xy+=forward*max(0.,clearance*(1.+.76*k)-length(dir.xy));
        p.xy+=k*(forward*(.157*local.x)+normal*(.039*local.y));
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec2 local;
      varying float life;
      uniform vec3 dye,tip;
      uniform float weight;
      void main(){
        float shape=abs(local.y)+abs(local.x-.28)*mix(.78,1.39,step(.28,local.x));
        float aa=clamp(.69*fwidth(shape),.04,.85);
        float ink=1.-smoothstep(1.-aa,1.+aa,shape);
        float alpha=ink*weight*(1.-smoothstep(.31,1.,life));
        if(alpha<.005)discard;
        vec3 c=mix(dye,tip,smoothstep(-.92,.25,local.x));
        gl_FragColor=vec4(mix(c,vec3(1.),.77*(1.-smoothstep(.06,.62,shape))),alpha);
        #include <colorspace_fragment>
      }`,
  }));
  shards.frustumCulled=false;
  ring.renderOrder=2;shards.renderOrder=3;
  group.visible=false;group.add(ring,shards);scene.add(group);
  let at=-1, ground=false, rim=false;
  const motion={position:[0,0,0],velocity:[0,0,0]} as Parameters<typeof sampleParticleMotion>[6];
  function start(kind:Beat,anchor:Point,size:number,alpha:number,seed:number){
    ground=kind==='lift'||kind==='cut';
    rim=kind==='rim';
    group.position.set(anchor.x,ground?.026:anchor.y,anchor.z);
    clearance.value=ground?0:.205;
    stroke.value=rim?1.34:1;
    group.scale.setScalar(size);
    group.rotation.y=(seed%19)*.33;
    ring.visible=ground||rim;
    group.name='Greenhouse • '+kind;
    weight.value=alpha;
    dye.value.set(palettes[kind][0]);tip.value.set(palettes[kind][1]);
    cloud.rewind(zero,0,seed);
    at=0;
  }
  function reset(){at=-1;group.visible=false;}
  function step(){
    if(at<0)return;
    if(at>=ticks){reset();return;}
    age.value=at/ticks;
    cloud.update(1/60,++at/60);
    const state=cloud.states[0],data=state.instanceData;
    let visible=0;
    for(let i=0;i<state.activeCount;i++){
      // NixieFX 0.1.28 stores time and lifespan after position and velocity.
      const k=i*PARTICLE_INSTANCE_STRIDE;
      const seconds=data[k+3],life=seconds/data[k+7];
      const {position:p}=sampleParticleMotion(cloud.definition.emitters[0],state,i,seconds,life,zero,motion);
      const y=ground?Math.abs(p[1])*.33*(1.-life):p[1]*(rim?.53:.74)-.28*life*life;
      if(p[0]*p[0]+p[2]*p[2]+y*y<.095||group.position.y+group.scale.y*y<0)continue;
      const spread=rim?1.23:1;
      offset.setXYZW(visible++,spread*p[0],y,spread*p[2],life);
    }
    offset.needsUpdate=true;
    points.instanceCount=visible;
    shards.visible=visible>0;
    group.visible=ring.visible||visible>0;
  }
  function dispose(){
    group.removeFromParent();
    ring.geometry.dispose();ring.material.dispose();
    points.dispose();shards.material.dispose();
  }
  return {start,step,reset,dispose};
}

export function impacts(scene:Scene){
  const floor=burst(scene,12),hit=burst(scene,capacity);
  const show=scene.userData.greenhouse?specials(scene,scene.userData.greenhouse):undefined;
  const point=new Vector3();
  let last:MatchState|undefined,previous=-1,beat=-1;
  function reset(){
    last=undefined;previous=beat=-1;floor.reset();hit.reset();show?.reset();
  }
  function sample(m:Moment|undefined,s:MatchState,leather?:Vector3){
    if(s.paused||s===last)return;
    if(m?.reduced){reset();return;}
    const tick=Math.round(60*s.live);
    const dt=previous<0?1:tick-previous;
    if(dt<0||dt>7)reset();
    if(dt===0&&(m?.age??-1)===beat)return;
    const prev=last;
    last=s;previous=tick;beat=m?.age??-1;
    if(scene.userData.greenhouse?.preview?.waveOnly){
      show?.sample(m,s,leather??point.set(s.ballX,s.ballZ,s.ballY));
      return;
    }
    for(let i=1;i<dt&&i<7&&prev;i++){floor.step();hit.step();}
    const seed=1+((tick*31+17*s.owner)>>>0)%65535;
    const owner=s.players[s.owner];
    if(m&&m.launchAge===0&&!m.defense&&m.kind!=='layup'&&m.kind!=='dunk'){
      floor.start('lift',m.launch,1.02,.86,seed);
    }else if(owner&&s.phase===Phase.Carry&&(owner.actionId===A.Crossover_L||owner.actionId===A.Crossover_R)
        &&owner.actionPhase>=.46&&prev?.players[s.owner]?.actionSerial===owner.actionSerial
        &&prev.players[s.owner].actionPhase<.46){
      floor.start('cut',point.set(owner.x,0,owner.y),.52,.52,seed);
    }
    if(m&&m.hitAge===0){
      if(m.dunk&&!m.defense)hit.start('rim',m.rim,m.poster?1.23:m.kind==='dunk'?1.03:1.11,m.poster?1:.94,seed);
      else if(m.defense)hit.start('stop',m.focus,.87,.91,seed);
      else if(m.kind!=='layup'&&m.kind!=='dunk')hit.start('shot',m.focus,.71,.78,seed);
    }else if(prev&&s.blocked&&!prev.blocked){
      hit.start('stop',leather??point.set(s.ballX,s.ballZ,s.ballY),.78,.87,seed);
    }else if(prev&&s.phase===Phase.Shot&&owner?.shotGradeTag==='PERFECT!'&&owner.shotGradeAge>=0
        &&owner.shotGradeAge<.034&&(prev.players[s.owner].shotGradeAge<0||prev.players[s.owner].shotGradeAge>owner.shotGradeAge)){
      hit.start('clean',leather??point.set(s.ballX,s.ballZ,s.ballY),.63,.82,seed);
    }
    show?.sample(m,s,leather??point.set(s.ballX,s.ballZ,s.ballY));
    floor.step();hit.step();
  }
  return {sample,reset,dispose(){floor.dispose();hit.dispose();show?.dispose();}};
}

installImpacts(impacts);
