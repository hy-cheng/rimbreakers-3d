import {BufferGeometry,DynamicDrawUsage,Float32BufferAttribute,Mesh,ShaderMaterial,type Scene} from 'three';
import {PlayPhase as P,EWebAction as A,type MatchState} from '../../sim/types';
import {clamp,Joint,smooth,v} from '../toon/mesh';
import {soleHeight} from '../toon/shoes';
import {mobileBudget} from '../mobileBudget';
import type {Frame} from './performance';

type Actor={b:{unit:number};frame?:Frame};
const span=4,life=23;
const slots=[Joint.RFoot,Joint.LFoot];
const memory=()=>({last:-Infinity,plant:-Infinity,foot:v(),count:0,head:0,
  speed:Array.from({length:span},()=>({x:0,z:0})),pos:v()});

// A few wisps slide away from a real push. Movement is in world metres.
// The emitter stays at the contact after the foot starts swinging.
export function createFootDust(scene:Scene,reduced=!!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches){
  const wisps=mobileBudget()?4:7;
  const geo=new BufferGeometry(),size=6*wisps*4;
  const positions=new Float32BufferAttribute(new Float32Array(size*3),3).setUsage(DynamicDrawUsage);
  const info=new Float32BufferAttribute(new Float32Array(size*4),4).setUsage(DynamicDrawUsage);
  const uv=[],index=[];
  for(let i=0;i<size;i+=4){
    uv.push(-1,0,1,0,1,1,-1,1);
    index.push(i,i+1,i+2,i,i+2,i+3);
  }
  geo.setIndex(index);geo.setAttribute('position',positions);geo.setAttribute('uv',new Float32BufferAttribute(uv,2));
  geo.setAttribute('impulse',info);
  const tick={value:0};
  const mesh=new Mesh(geo,new ShaderMaterial({
    uniforms:{tick},transparent:true,depthWrite:false,depthTest:true,toneMapped:false,
    vertexShader:`
      attribute vec4 impulse;
      uniform float tick;
      varying vec3 local;
      varying float density;
      void main(){
        float seed=position.y;
        float t=clamp((tick-impulse.z)/(15.+seed*8.),0.,1.);
        float drag=1.-exp(-3.8*t);
        vec2 velocity=impulse.xy;
        vec2 side=vec2(-velocity.y,velocity.x);
        float eddy=sin(seed*75.4);
        vec2 xz=position.xz+.04*velocity+drag*((.095+.55*seed)*velocity+(.06+.15*t)*eddy*side);
        float height=(.076+.126*seed+.12*t)*impulse.w;
        vec3 foot=vec3(xz.x,.012+uv.y*height+.055*sin(t*3.14)*seed,xz.y);
        vec4 eye=viewMatrix*vec4(foot,1.);
        eye.x+=uv.x*(.067+.13*seed+.18*t);
        gl_Position=projectionMatrix*eye;
        local=vec3(uv.x,uv.y*2.-.76,seed*36.+t*2.);
        density=impulse.w*smoothstep(0.,.11,t)*(1.-smoothstep(.16,1.,t));
      }`,
    fragmentShader:`
      varying vec3 local;
      varying float density;
      void main(){
        vec2 p=local.xy;
        p.y+=.13*sin(5.*p.x+local.z)+.055*sin(11.*p.x-local.z);
        float haze=1.-smoothstep(.0,1.1,dot(p,p));
        float wisp=.73+.21*sin(9.*p.x+5.*p.y+local.z)+.06*cos(15.*p.y-local.z);
        float a=.31*density*haze*wisp;
        if(a<.002)discard;
        gl_FragColor=vec4(mix(vec3(.39,.32,.25),vec3(.94,.88,.74),.62+.36*p.y),a);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.name='Shoe dust';mesh.frustumCulled=false;mesh.renderOrder=2;mesh.visible=false;
  scene.add(mesh);
  const history=Array.from({length:6},memory),axis=v(),ankle=v();
  let live=-Infinity,until=-Infinity;
  function reset(){
    mesh.visible=false;live=until=-Infinity;
    for(const h of history){h.count=h.head=0;h.plant=h.last=-Infinity;}
    info.array.fill(0);info.needsUpdate=true;
  }
  function sample(s:MatchState,actors:readonly Actor[]){
    if(reduced||s.paused||s.live===live)return;
    if(s.live<live||s.live-live>.12&&Number.isFinite(live)||s.phase===P.Final||s.phase===P.Inbound){
      if(Number.isFinite(live))reset();
      if(s.phase===P.Final||s.phase===P.Inbound)return;
    }
    const now=Math.round(s.live*60),skip=(s.live-live)*60>1.5;
    live=s.live;tick.value=now;
    for(const p of s.players){
      const h=history[p.index],actor=actors[p.index],f=actor?.frame;
      if(!h||!f)continue;
      const u=actor.b.unit;
      const grounded=p.actionId<=A.Closeout&&!p.air&&!p.stun&&!p.down&&p.z<=.025;
      if(!grounded||skip||Math.hypot(p.x-h.pos.x,p.y-h.pos.z)>.31){
        h.count=0;h.plant=-Infinity;
      }
      h.pos.set(p.x,0,p.y);
      if(!grounded)continue;
      let lowest=.043;
      for(const j of slots){
        const q=f.pose[j],pitch=-Math.asin(clamp(axis.set(0,0,1).applyQuaternion(q.rotation).y,-1,1));
        ankle.copy(q.at).add(f.origin).multiplyScalar(u);
        const gap=ankle.y-soleHeight(pitch)*u;
        if(gap<lowest&&gap>-.07){
          lowest=gap;h.plant=now;
          h.foot.copy(ankle).addScaledVector(axis,.067);
        }
      }
      const was=h.speed[h.head],speed=Math.hypot(p.vx,p.vy),prior=Math.hypot(was.x,was.z);
      const dx=p.vx-was.x,dz=p.vy-was.z,gain=speed-prior;
      was.x=p.vx;was.z=p.vy;h.head=(h.head+1)%span;h.count=Math.min(span+1,h.count+1);
      // Compare speed gained over four actual ticks. A hard launch or
      // re-acceleration qualifies. Coasting, turning at speed and braking do not.
      if(h.count<=span||now-h.plant>3||now-h.last<37||speed<2.1||gain<1.06||gain>2.95)continue;
      const mag=Math.hypot(dx,dz),power=.65+.35*smooth((gain-1.06)/.54);
      h.last=now;until=now+life;
      for(let i=0;i<wisps;i++){
        const seed=((i+.35)/wisps+.17*p.index)%1;
        const start=4*(p.index*wisps+i);
        for(let n=start;n<start+4;n++){
          positions.setXYZ(n,h.foot.x,seed,h.foot.z);
          info.setXYZW(n,-dx/mag,-dz/mag,now,power);
        }
      }
      positions.needsUpdate=info.needsUpdate=true;
    }
    mesh.visible=now<until;
  }
  function dispose(){mesh.removeFromParent();mesh.geometry.dispose();mesh.material.dispose();}
  return {sample,reset,dispose};
}
