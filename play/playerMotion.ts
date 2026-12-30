import {
  BackSide, BoxGeometry, Light, Matrix4, Mesh, PerspectiveCamera, PlaneGeometry, ShaderMaterial,
  Vector2, Vector4, WebGLRenderTarget, type Object3D, type Scene, type WebGLRenderer,
} from 'three';
import {mobileBudget} from '../mobileBudget';
import {Joint as J, smooth, v} from '../toon/mesh';
import type {Frame} from './performance';
import type {Moment} from './moment';

type Actor={b:{unit:number};frame?:Frame;model:{group:Object3D}};
const joints=[J.Hip,J.Chest,J.Head,J.RPalm,J.LPalm,J.RFoot,J.LFoot];
const samples=5;

// A little hot gas shed from the back of the jersey as an Ultimate starts.
// Integrate density through a shoulder-sized volume. The strands stay rooted
// to the torso when the view changes, and fade before the jump.
function ignition(scene:Scene){
  const heat={value:0},time={value:0};
  const plume=new Mesh(new BoxGeometry(),new ShaderMaterial({
    side:BackSide,transparent:true,depthWrite:false,depthTest:true,toneMapped:false,
    uniforms:{heat,time},
    vertexShader:`
      varying vec3 surface,eye;
      void main(){
        surface=position;
        eye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 surface,eye;
      uniform float heat,time;
      void main(){
        vec3 ray=normalize(surface-eye);
        vec3 span=(.5+sign(ray)*surface)/max(abs(ray),vec3(.0001));
        float ds=min(min(span.x,span.y),span.z)/8.;
        float fuel=0.;
        for(int i=0;i<8;i++){
          vec3 p=surface-ray*(float(i)+.5)*ds;
          float y=p.y+.5;
          float flicker=9.*p.x-11.*p.z+6.*y-8.*time;
          float x=abs(p.x+.045*y*sin(flicker))-.265-.093*y;
          float z=p.z+.12-.33*y+.065*y*sin(1.43*flicker);
          float band=1.-smoothstep(.02,.20-.089*y,abs(x));
          float fade=smoothstep(.0,.23,y)*(1.-smoothstep(.29,.91+.09*sin(flicker),y));
          float w=sin(17.*p.x+2.*sin(flicker)+10.*z-8.*time+7.*y);
          fuel+=band*fade*(1.-smoothstep(.035,.29,abs(z)))*(.79+.21*w)*ds;
        }
        float a=heat*min(.37,fuel*1.36);
        if(a<.002)discard;
        gl_FragColor=vec4(mix(vec3(1.,.16,.025),vec3(1.,.69,.23),smoothstep(.04,.45,fuel)),a);
        #include <colorspace_fragment>
      }`,
  }));
  plume.name='Activation heat';
  plume.visible=false;
  plume.renderOrder=3;
  scene.add(plume);
  const across=v(),back=v(),up=v(0,1,0);
  function update(m:Moment,a:Actor){
    plume.visible=false;
    if(!m.activated||m.age<=0||m.age>=12||m.launchAge>=0||m.reduced||!a.frame)return;
    const {pose,origin}=a.frame,{unit}=a.b;
    across.subVectors(pose[J.LArm].at,pose[J.RArm].at).setY(0);
    const width=across.length()*unit;
    if(width<.1)return;
    back.crossVectors(across.normalize(),up);
    // The chest's +Z is the front of the jersey.
    if(back.dot(upAxis.set(0,0,1).applyQuaternion(pose[J.Chest].rotation))>0)back.negate();
    plume.position.copy(pose[J.Chest].at).lerp(pose[J.Hip].at,.19).add(origin).multiplyScalar(unit);
    plume.position.addScaledVector(back,.15+.11*m.age/12);
    plume.position.y+=.09+.19*m.age/12;
    plume.rotation.y=Math.atan2(back.x,back.z);
    plume.scale.set(Math.min(1.08,width*2.28),.64,.43);
    time.value=m.age/12;
    heat.value=smooth(m.age/3)*(1-smooth((m.age-3)/9));
    plume.visible=true;
  }
  const upAxis=v();
  return {plume,update};
}

// Only the current athlete is rendered to this small transparent target.
// The reprojection uses one camera for past and present joints. A camera
// pan, a change of basket or the impact kick cannot generate a false trail.
export function createPlayerMotion(scene:Scene){
  const mobile=mobileBudget();
  const target=new WebGLRenderTarget(mobile?112:176,mobile?128:208);
  const lens=new PerspectiveCamera(),crop=new Matrix4();
  const fire=ignition(scene);
  const trail=Array.from({length:samples},()=>joints.map(()=>v()));
  const xy=joints.map(()=>new Vector4());
  const rect=new Vector4(),gain={value:0},texel=new Vector2(1/target.width,1/target.height);
  const quad=new Mesh(new PlaneGeometry(2,2),new ShaderMaterial({
    transparent:true,depthTest:true,depthWrite:false,toneMapped:false,
    uniforms:{figure:{value:target.texture},track:{value:xy},rect:{value:rect},gain,texel:{value:texel}},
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
      uniform float gain;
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
        vec4 total=vec4(0.);
        for(int i=0;i<10;i++){
          float t=(float(i)+.5)/10.;
          vec2 offset=normal*(mod(float(i),3.)-1.)*texel*(1.5+2.7*t);
          vec2 point=at+t*d+offset;
          vec4 pixel=texture2D(figure,point);
          total+=pixel*(1.-t);
        }
        float opacity=.2*total.a*gain*smoothstep(.018,.115,speed);
        if(opacity<.004)discard;
        gl_FragColor=vec4(total.rgb/max(.001,total.a),opacity);
        #include <colorspace_fragment>
      }`,
  }));
  quad.name='Player motion blur';quad.frustumCulled=false;quad.visible=false;quad.renderOrder=1;
  scene.add(quad);
  const hidden:Object3D[]=[],at=v(),before=v();
  let id=-1,last=-1,count=0,head=-1;
  function reset(){
    count=0;head=id=last=-1;
    quad.visible=fire.plume.visible=false;
  }
  function sample(m:Moment|undefined,actors:readonly Actor[]){
    if(!m||m.reduced||m.strength<.3||!actors[m.owner]?.frame){if(id>=0)reset();return;}
    if(m.id!==id||m.age<last||m.age-last>3){reset();id=m.id;}
    if(last===m.age)return;
    last=m.age;
    const actor=actors[m.owner],f=actor.frame!;
    fire.update(m,actor);
    if(m.launchAge<0&&m.dunk||m.hitAge>=0||m.landAge>=0||m.power<m.strength){
      count=0;quad.visible=false;return;
    }
    head=(head+1)%samples;
    const here=trail[head];
    for(let i=0;i<joints.length;i++)here[i].copy(f.pose[joints[i]].at).add(f.origin).multiplyScalar(actor.b.unit);
    if(count&&here[0].distanceToSquared(trail[(head+samples-1)%samples][0])>.4**2)count=0;
    count=Math.min(samples,count+1);
  }
  function prepare(renderer:WebGLRenderer,camera:PerspectiveCamera,m:Moment|undefined,actors:readonly Actor[]){
    quad.visible=false;
    if(!m||count<3||m.id!==id||m.hitAge>=0||m.reduced)return;
    const actor=actors[m.owner];
    const now=trail[head],past=trail[(head+samples-count+1)%samples];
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
    const w=.5*(x1-x0)+.85*sx,h=.5*(y1-y0)+.85*sy;
    const x=(x1+x0)/2,y=(y1+y0)/2;
    if(x+w< -1||x-w>1||y+h< -1||y-h>1||!(w>0&&h>0))return;
    let speed=0;
    for(const q of xy){
      // Limit the exposure to just over half a metre of travel.
      const d=Math.hypot(q.z/sx,q.w/sy);
      const k=Math.min(.92,.55/Math.max(.001,d));
      speed=Math.max(speed,d);
      const u=q.z*k/(2*w),v=q.w*k/(2*h);
      q.set(.5+(q.x-x)/(2*w)-.4*u,.5+(q.y-y)/(2*h)-.4*v,u,v);
    }
    if(speed<.10)return;
    gain.value=(.15+.25*m.strength)*smooth((speed-.10)/.22);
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
    for(const mesh of [quad,fire.plume]){
      mesh.removeFromParent();mesh.geometry.dispose();mesh.material.dispose();
    }
    target.dispose();reset();
  }
  return {sample,prepare,reset,dispose};
}
