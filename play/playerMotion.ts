import {
  Light, Matrix4, Mesh, PerspectiveCamera, PlaneGeometry, ShaderMaterial,
  Vector2, Vector4, WebGLRenderTarget, type Object3D, type Scene, type Vector3, type WebGLRenderer,
} from 'three';
import {mobileBudget} from '../mobileBudget';
import {Joint as J, smooth, v} from '../toon/mesh';
import type {Frame} from './performance';
import type {Moment} from './moment';
import {greenhouse,makeImpacts} from '../greenhouse/active';
import {PlayPhase as P,type MatchState} from '../../sim/types';

type Actor={b:{unit:number};frame?:Frame;model:{group:Object3D}};
const joints=[J.Hip,J.Chest,J.Head,J.RPalm,J.LPalm,J.RFoot,J.LFoot];

// Keep tap spacing constant as the shutter opens farther for a defensive stop.
const plain={samples:5,reach:.55,taps:10,gain:1,still:.10,ramp:.22};
const offense={samples:7,reach:.825,taps:15,gain:1.05,still:.15,ramp:.33};
const defense={samples:11,reach:1.375,taps:25,gain:1.75,still:.15,ramp:.33};
// A Blow-By keeps a softer, shorter shutter for .4 seconds after its cue.
// A cut almost straight towards the camera projects less travel than a
// drive across the lane. Let that shorter trail still carry jersey colour.
const burst={samples:5,reach:.55,taps:10,gain:1,still:.055,ramp:.15};
const burstLife=24,burstStrength=.6;
const capacity=defense.samples;
const exposure=(m:Moment)=>m.kind==='dunk'||m.kind==='layup'?plain:m.defense?defense:offense;
// A buff has no separate flight. Give the first moving stride a short
// exposure after the meter spend. Stationary activations still draw nothing.
const boost=(m:Moment)=>m.kind==='ultimate'&&(m.name==='Overdrive'||m.name==='Second Wind');
function remaining(m:Moment){
  if(boost(m))return 1-smooth((m.age-14)/10);
  const over=Math.max(m.hitAge,m.landAge);
  if(exposure(m)===plain)return over>=0||m.power<m.strength?0:1;
  return Math.min(1-smooth(over/6),m.hitAge>=0?1:m.power/m.strength);
}
const ultimate=(m:Moment|undefined)=>!!m&&!m.reduced&&exposure(m)!==plain&&remaining(m)>0;
const history=()=>({count:0,head:-1,at:Array.from({length:capacity},()=>joints.map(()=>v()))});
type History=ReturnType<typeof history>;
// Returns false when the athlete jumped too far for one continuous stride.
function record(h:History,actor:Actor,samples:number){
  const f=actor.frame!,prior=h.at[(h.head+capacity)%capacity][0];
  h.head=(h.head+1)%capacity;
  const here=h.at[h.head];
  for(let i=0;i<joints.length;i++)here[i].copy(f.pose[joints[i]].at).add(f.origin).multiplyScalar(actor.b.unit);
  const joined=!h.count||here[0].distanceToSquared(prior)<=.4**2;
  if(!joined)h.count=0;
  h.count=Math.min(samples,h.count+1);
  return joined;
}
// The share of a joint's screen travel that fits inside the exposure, in metres.
const exposed=(q:Vector4,sx:number,sy:number,reach:number)=>
  Math.min(.92,reach/Math.max(.001,Math.hypot(q.z/sx,q.w/sy)));

// Only the current athlete is rendered to this small transparent target.
// The reprojection uses one camera for past and present joints. A camera
// pan, a change of basket or the impact kick cannot generate a false trail.
export function createPlayerMotion(scene:Scene,reduced=!!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches){
  const impacts=reduced?undefined:makeImpacts?.(scene);
  const mobile=mobileBudget();
  const target=new WebGLRenderTarget(mobile?112:176,mobile?128:208);
  const lens=new PerspectiveCamera(),crop=new Matrix4();
  const trail=history(),dash=history();
  const xy=joints.map(()=>new Vector4());
  const rect=new Vector4(),gain={value:0},taps={value:plain.taps},texel=new Vector2(1/target.width,1/target.height);
  const quad=new Mesh(new PlaneGeometry(2,2),new ShaderMaterial({
    transparent:true,depthTest:true,depthWrite:false,toneMapped:false,
    uniforms:{figure:{value:target.texture},track:{value:xy},rect:{value:rect},gain,taps,texel:{value:texel}},
    vertexShader:`
      uniform vec4 rect;
      varying vec2 at;
      void main(){
        at=uv;
        // Put the blurred image behind every opaque athlete, ball, net and rim.
        gl_Position=vec4(rect.xy+position.xy*rect.zw,.99999,1.);
      }`,
    fragmentShader:`
      varying vec2 at;
      uniform sampler2D figure;
      uniform vec4 track[7];
      uniform vec2 texel;
      uniform float gain,taps;
      void main(){
        vec2 d=vec2(0.);
        float sum=0.;
        for(int i=0;i<7;i++){
          vec2 r=at-track[i].xy;
          float w=1./(.014+dot(r,r));
          d+=track[i].zw*w*w;
          sum+=w*w;
        }
        d/=sum;
        float speed=length(d);
        if(speed<.018)discard;
        vec2 normal=vec2(-d.y,d.x)/speed;
        // A longer shutter needs useful density toward the far end of
        // the trail. Keep the same leading edge and soften the tail.
        float longTrail=step(15.,taps);
        vec4 total=vec4(0.);
        for(int i=0;i<${defense.taps};i++){
          if(float(i)>=taps)break;
          float t=(float(i)+.5)/taps;
          vec2 offset=normal*(mod(float(i),3.)-1.)*texel*(1.5+2.7*t);
          vec2 point=at+t*d+offset;
          vec4 pixel=texture2D(figure,point);
          total+=pixel*mix(1.-t,sqrt(1.-t),longTrail);
        }
        float opacity=mix(2.,1.8,longTrail)/taps*total.a*gain*smoothstep(.018,.115,speed);
        opacity=min(opacity,max(.56,gain));
        if(opacity<.004)discard;
        gl_FragColor=vec4(total.rgb/max(.001,total.a),opacity);
        #include <colorspace_fragment>
      }`,
  }));
  quad.name='Player motion blur';quad.frustumCulled=false;quad.visible=false;quad.renderOrder=1;
  scene.add(quad);
  const hidden:Object3D[]=[],at=v(),before=v();
  let id=-1,last=-1;
  // The cued player, ticks since the cue and the last simulation tick seen.
  let runner=-1,age=0,steps=0,tick=-1;
  function resetMoment(){
    trail.count=0;trail.head=id=last=-1;
    quad.visible=false;
  }
  function endBlowBy(){
    if(runner<0)return;
    runner=-1;
    quad.visible=false;
  }
  function reset(){resetMoment();endBlowBy();tick=-1;impacts?.reset();}
  // Call once for each successful Blow-By. The trail starts with the next tick.
  function blowBy(player:number){
    if(reduced)return;
    runner=player;age=steps=dash.count=0;
  }
  function sampleMoment(m:Moment|undefined,actors:readonly Actor[]){
    if(!m||m.reduced||m.strength<.3||!actors[m.owner]?.frame){if(id>=0)resetMoment();return;}
    if(m.id!==id||m.age<last||m.age-last>3){resetMoment();id=m.id;}
    if(last===m.age)return;
    last=m.age;
    const look=exposure(m);
    // An Ultimate carries its trail from the approach through takeoff.
    // Contact can only fade a trail already drawn.
    if(look===plain&&m.launchAge<0&&m.dunk||remaining(m)<=0||
      trail.count<3&&!boost(m)&&Math.max(m.hitAge,m.landAge)>=0){
      trail.count=0;quad.visible=false;return;
    }
    record(trail,actors[m.owner],look.samples);
  }
  function sampleBlowBy(m:Moment|undefined,actors:readonly Actor[],s:MatchState){
    if(s.paused)return;
    const now=Math.round(s.live*60),dt=tick<0?1:now-tick;
    tick=now;
    if(runner<0)return;
    // The live clock stops at the final buzzer, so a trail cannot fade there.
    if(dt<0||dt>3||ultimate(m)||m?.reduced||s.phase===P.Final||s.phase===P.Inbound||!actors[runner]?.frame){
      endBlowBy();return;
    }
    if(!dt)return;
    age+=dt;steps++;
    if(age>=burstLife||!record(dash,actors[runner],burst.samples))endBlowBy();
  }
  // Pass the match state to time a Blow-By, including when no moment is active.
  function sample(m:Moment|undefined,actors:readonly Actor[],s?:MatchState,leather?:Vector3){
    sampleMoment(m,actors);
    if(s)impacts?.sample(m,s,leather);
    if(s)sampleBlowBy(m,actors,s);
  }
  function prepare(renderer:WebGLRenderer,camera:PerspectiveCamera,m:Moment|undefined,actors:readonly Actor[]){
    quad.visible=false;
    if(m&&m.id===id&&!m.reduced)
      expose(renderer,camera,actors[m.owner],trail,exposure(m),m.strength,remaining(m));
    if(runner<0)return;
    // Only one athlete can trail. A moment that draws ends the Blow-By.
    if(quad.visible||ultimate(m)){runner=-1;return;}
    expose(renderer,camera,actors[runner],dash,burst,burstStrength,
      smooth((steps-2)/4)*(1-smooth((age-14)/(burstLife-14))));
  }
  function expose(renderer:WebGLRenderer,camera:PerspectiveCamera,actor:Actor,track:History,look:typeof plain,strength:number,left:number){
    const {count,head}=track;
    if(count<3||left<=0)return;
    const now=track.at[head],past=track.at[(head+capacity-count+1)%capacity];
    let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
    for(let i=0;i<joints.length;i++){
      at.copy(now[i]).project(camera);
      if(at.z< -1||at.z>1)return;
      before.copy(past[i]).project(camera);
      xy[i].set(at.x,at.y,at.x-before.x,at.y-before.y);
      x0=Math.min(x0,at.x);x1=Math.max(x1,at.x);
      y0=Math.min(y0,at.y);y1=Math.max(y1,at.y);
    }
    const distance=now[0].distanceTo(camera.position);
    const ex=camera.projectionMatrix.elements;
    const sx=ex[0]/distance,sy=ex[5]/distance;
    let speed=0,reach=look.reach,pad=.85;
    const body=Math.hypot(xy[1].z/sx,xy[1].w/sy);
    if(look!==plain){
      // A whipping hand may lead the torso a little, never draw its own streak.
      reach=Math.min(reach,Math.max(plain.reach,body+.3));
      // Grow the crop toward the tail only. Even padding would waste its pixels.
      pad=.5;
      for(const q of xy){
        const k=exposed(q,sx,sy,reach);
        x0=Math.min(x0,q.x-q.z*k);x1=Math.max(x1,q.x-q.z*k);
        y0=Math.min(y0,q.y-q.w*k);y1=Math.max(y1,q.y-q.w*k);
      }
    }
    const w=.5*(x1-x0)+pad*sx,h=.5*(y1-y0)+pad*sy;
    const x=(x1+x0)/2,y=(y1+y0)/2;
    if(x+w< -1||x-w>1||y+h< -1||y-h>1||!(w>0&&h>0))return;
    for(const q of xy){
      const k=exposed(q,sx,sy,reach);
      speed=Math.max(speed,Math.hypot(q.z/sx,q.w/sy));
      const u=q.z*k/(2*w),v=q.w*k/(2*h);
      q.set(.5+(q.x-x)/(2*w)-.4*u,.5+(q.y-y)/(2*h)-.4*v,u,v);
    }
    // Dribbling hands alone cannot start a Blow-By trail.
    if(look===burst)speed=body;
    if(speed<look.still)return;
    taps.value=look.taps;
    const rise=look!==plain&&look!==burst?smooth((count-2)/4):1;
    gain.value=(.15+.25*strength)*look.gain*left*rise*smooth((speed-look.still)/look.ramp);
    rect.set(x,y,w,h);
    lens.copy(camera);
    crop.set(1/w,0,0,-x/w, 0,1/h,0,-y/h, 0,0,1,0, 0,0,0,1);
    lens.projectionMatrix.premultiply(crop);
    lens.projectionMatrixInverse.copy(lens.projectionMatrix).invert();
    const saved=renderer.getRenderTarget();
    try{
      for(const item of scene.children){
        if(!item.visible||item===actor.model.group||item instanceof Light)continue;
        hidden.push(item);item.visible=false;
      }
      // A postage-stamp trail needs the filled silhouette, not all the
      // interior contour shells. Restore only the meshes we hid here.
      if(greenhouse)actor.model.group.traverseVisible(mesh=>{
        if(mesh instanceof Mesh && mesh.material?.defines?.CONTOUR){
          hidden.push(mesh);mesh.visible=false;
        }
      });
      renderer.setRenderTarget(target);
      renderer.render(scene,lens);
    }finally{
      renderer.setRenderTarget(saved);
      for(const item of hidden)item.visible=true;
      hidden.length=0;
    }
    quad.visible=true;
  }
  function dispose(){
    impacts?.dispose();
    quad.removeFromParent();quad.geometry.dispose();quad.material.dispose();
    target.dispose();reset();
  }
  return {sample,prepare,blowBy,reset,dispose};
}
