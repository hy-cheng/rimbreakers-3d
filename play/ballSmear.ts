import {Color,Mesh,PlaneGeometry,ShaderMaterial,Vector2,Vector3,type Scene} from 'three';
import {EWebAction as A,PlayPhase as P,type MatchState} from '../../sim/types';
import type {CourtCamera} from '../court';
import {Joint,smooth} from '../toon/mesh';
import type {Frame} from './performance';
import {gameBallRadius as radius} from './height';

// One exposure between two displayed centres, behind the solid leather.
// Integrate the length of the shutter covered by a disk at each pixel, with
// more weight near the present. No copies of the ball, no scene texture.
export function createBallSmear(scene:Scene,reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')){
  const center=new Vector3(),unit=new Vector2(),axis=new Vector2();
  const uniforms={
    center:{value:center},unit:{value:unit},axis:{value:axis},
    span:{value:0},depth:{value:0},gain:{value:0},leather:{value:new Color('#d8531d')}
  };
  const quad=new Mesh(new PlaneGeometry(2,2),new ShaderMaterial({
    uniforms,transparent:true,depthTest:true,depthWrite:false,toneMapped:false,
    vertexShader:`
      uniform vec3 center;
      uniform vec2 unit,axis;
      uniform float span,depth;
      varying vec2 q;
      void main(){
        float t=.5*(position.x+1.);
        q=1.2*position.xy+vec2(t*span,0.);
        vec2 offset=axis*q.x+vec2(-axis.y,axis.x)*q.y;
        gl_Position=vec4(center.xy+unit*offset,center.z+t*depth,1.);
      }`,
    fragmentShader:`
      uniform vec3 leather;
      uniform float span,gain;
      varying vec2 q;
      float weight(float t){return t*(1.-.25*t/span);}
      float swept(float r){
        float c=sqrt(max(0.,r*r-q.y*q.y));
        float lo=clamp(q.x-c,0.,span),hi=clamp(q.x+c,0.,span);
        return (weight(hi)-weight(lo))/weight(span);
      }
      void main(){
        float core=swept(1.);
        float edge=.86*max(0.,swept(1.18)-core);
        float a=core+edge;
        gl_FragColor=vec4(mix(leather,vec3(1.),edge/max(a,.001)),min(1.,1.18*gain*a));
        #include <colorspace_fragment>
      }`
  }));
  quad.name='Ball exposure';quad.frustumCulled=false;quad.visible=false;quad.renderOrder=-1;
  scene.add(quad);
  const last=new Vector3(),tail=new Vector3(),end=new Vector3(),palm=new Vector3();
  let time=-Infinity,owner=-1,x=0,z=0,mode='',strength=0,split=false,stick=false;
  function reset(){
    time=-Infinity;owner=-1;strength=0;split=stick=false;quad.visible=false;
  }
  function sample(cam:CourtCamera,s:MatchState,ball:Vector3,frame:Frame|undefined,scale:number){
    const p=s.players[s.owner];
    const action=p?.actionId;
    const handle=action===A.Dribble||action===A.Crossover_L||action===A.Crossover_R||
      action===A.Hesitation||action===A.Spin_CW||action===A.Spin_CCW;
    if(!handle||!frame||!p||reduced?.matches||s.phase!==P.Carry||s.stop||s.paused||s.freeze||
       s.oop||s.ultimate||s.blocked||s.rimHit||p.down||p.stun||p.air){
      reset();return;
    }
    const dt=(s.live-time)*60,view=cam.getCameraMode();
    if(!dt&&owner===s.owner&&mode===view&&last.equals(ball))return;
    strength=0;split=!!frame.throughLegs;
    stick=p.pose==='OB_DoubleCross_L'||p.pose==='OB_DoubleCross_R';
    if(owner===s.owner&&mode===view&&dt>0&&dt<=1.6){
      // Work relative to the runner. Both points use the current lens in
      // prepare(), so a tracking shot cannot turn a held ball into a streak.
      tail.copy(last);
      tail.x+=p.x-x;tail.z+=p.y-z;
      const gap=(j:number)=>palm.copy(frame.pose[j].at).add(frame.origin).multiplyScalar(scale).distanceTo(ball)-radius;
      const free=smooth((Math.min(gap(Joint.RPalm),gap(Joint.LPalm))-.03)/.09);
      if(free&&tail.distanceToSquared(ball)<(.55*dt)**2){
        // Fingertip control can outlast palm contact on a high dribble.
        let room=Infinity;
        palm.copy(ball).multiplyScalar(1/scale).sub(frame.origin);
        for(let i=Joint.LFingers+1;i<frame.pose.length;i++)
          room=Math.min(room,palm.distanceToSquared(frame.pose[i].at));
        tail.lerp(ball,1-1/Math.max(1,dt));
        strength=free*smooth((Math.sqrt(room)*scale-radius-.013)/.055);
      }
    }
    last.copy(ball);x=p.x;z=p.y;time=s.live;owner=s.owner;mode=view;
  }
  function prepare(cam:CourtCamera,opacity:number,shutter?:Vector2){
    shutter?.set(0,0);
    quad.visible=false;
    if(!strength||!opacity||reduced?.matches||mode!==cam.getCameraMode())return opacity;
    const {projectionMatrix:projection,matrixWorldInverse:view}=cam.lens;
    center.copy(last).applyMatrix4(view);
    end.copy(tail).applyMatrix4(view);
    if(center.z>=0||end.z>=0)return opacity;
    unit.set(projection.elements[0],projection.elements[5]).multiplyScalar(-radius/center.z);
    center.applyMatrix4(projection);end.applyMatrix4(projection);
    axis.set(end.x-center.x,end.y-center.y).divide(unit);
    const distance=axis.length(),gap=.5*distance;
    // The leg hides part of a split, and the low stick cut only travels
    // about a third of a diameter per tick. Keep those short strokes legible.
    const speed=split?smooth((gap-.14)/.24):stick?smooth((gap-.20)/.34):smooth((gap-.42)/.36);
    const amount=strength*speed*(1-smooth((gap-1.25)/.35));
    if(amount<=.01)return opacity;
    axis.multiplyScalar(1/distance);
    // Never extend the rising stroke backwards below the floor.
    const floor=last.y>tail.y?Math.max(1,(last.y-radius)/(last.y-tail.y)):Infinity;
    const reach=split?1.32:stick?1.18:1;
    uniforms.span.value=Math.min(split?2.2:1.95,Math.min(floor,reach)*distance);
    shutter?.copy(axis).multiplyScalar(.30*amount*uniforms.span.value);
    uniforms.depth.value=(end.z-center.z)*uniforms.span.value/distance;
    uniforms.gain.value=(split?.91:.78)*amount*opacity;
    quad.visible=true;
    // The sharp white outline is the most visible source of strobing.
    return opacity*(1-(split?.61:.5)*amount);
  }
  function dispose(){
    reset();quad.removeFromParent();quad.geometry.dispose();quad.material.dispose();
  }
  return {sample,prepare,reset,dispose};
}
