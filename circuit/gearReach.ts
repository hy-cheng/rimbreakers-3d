import {
  BufferGeometry,DynamicDrawUsage,Float32BufferAttribute,GreaterDepth,Mesh,Quaternion,ShaderMaterial,Vector3,Vector4,
  type BufferAttribute,type Camera,type Scene,
} from 'three';
import {EWebAction as A,type MatchState} from '../../sim/types';
import {armature,surface} from '../toon/femaleBase';
import {gameBallRadius} from '../play/height';
import {armJoint,Joint,bindPoints,clamp,elbowY,foreLength,mix,smooth,v,wristY} from '../toon/mesh';
import {grip,rest} from '../toon/rig';
import type {Body,Side} from '../toon/roster';
import source from '../toon/female.json';
import type {GearActor,GearCue} from './gearTypes';

// Pickpocket. A spectral hand leaves the swiping hand, snatches past it and
// sinks back. It is its own translucent surface in the scene. The athlete's
// pose, skinning, ball and timing are only ever read.
// Distance from the real wrist to the spectral wrist, in metres, by tier.
export const reachMetres=[.36,.50,.64] as const;
// The court camera leaves an ordinary hand a few pixels wide.
const handScale=[1.9,2.15,2.4] as const;
const flesh=.17; // Fuller fingers keep their gaps and survive the distance.
const rise=6,shortest=10,hold=3,fall=10,caught=5,letGo=6; // Ticks.
const bend=.6; // Most the forearm may turn off its own line, in radians.
const depthLean=.42; // Most of the reach that may point into or out of the picture.

// Settled extension and opacity at a tick of the swipe. end is its last tick.
export function reachLevel(t:number,end:number,out:number,reduced:boolean){
  if(t<0)return {reach:0,alpha:0,snatch:0};
  const back=smooth((t-end)/out);
  // One small overshoot sells the snap, then the arm is still.
  const snap=smooth((t+1)/rise)+.1*Math.sin(Math.PI*clamp((t-3)/6))**2;
  return reduced?{reach:.9,alpha:smooth((t+1)/9)*(1-back),snatch:.35}:
    {reach:snap*(1-.72*back),alpha:smooth((t+1)/3.5)*(1-back),snatch:smooth((t-4)/6)};
}

const vertexShader=/* glsl */`
  attribute vec4 mist;
  varying vec3 facing;
  varying vec3 toEye;
  varying vec3 skyward;
  varying vec4 veil;
  void main(){
    vec4 eye=viewMatrix*vec4(position,1.);
    facing=mat3(viewMatrix)*normal;
    skyward=viewMatrix[1].xyz;
    toEye=-eye.xyz;
    veil=mist;
    gl_Position=projectionMatrix*eye;
  }`;
// Alpha is shared by both passes, so hidden fingers never print through.
const cover=/* glsl */`
  varying vec3 facing;
  varying vec3 toEye;
  varying vec3 skyward;
  varying vec4 veil;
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
  // Solid through the hand, then thinning into smoke toward the elbow.
  float density(){
    float smoke=noise(veil.zw)*.65+noise(veil.zw*2.3+7.)*.35;
    float drift=.3*(smoke-.5)*(1.-smoothstep(.62,.98,veil.x));
    // The sleeve keeps a floor, so the hand always leads back to its owner.
    float arm=.62*smoothstep(.1,.36,veil.x+drift*.4)+.38*smoothstep(.4,.94,veil.x+drift);
    return veil.y*arm;
  }`;
const depthShader=cover+/* glsl */`
  void main(){
    if(density()<.06)discard;
    gl_FragColor=vec4(0.);
  }`;
// Pale across each finger and deep at its turning edge. One of the two
// separates from any court or jersey, and each finger from the next.
const tone=/* glsl */`
  vec3 spirit(float front,float top){
    vec3 deep=vec3(.035,.02,.34),pale=mix(vec3(.10,.58,.95),vec3(.62,.97,1.),smoothstep(.25,.85,top));
    return mix(deep,pale,smoothstep(.24,.78,front));
  }
  // At court scale each finger is only a few pixels wide. Keep a band
  // of indigo on the sides so the white-blue knuckles stay distinct
  // against pale uniforms, even in the pass through an opponent.
  float handEdge(float front){
    return smoothstep(.87,1.,veil.x)*(1.-smoothstep(.46,.85,front));
  }
  void surfaceLight(out float front,out float top){
    vec3 n=normalize(facing);
    front=clamp(abs(dot(n,normalize(toEye))),0.,1.);
    top=.5+.5*dot(n,normalize(skyward));
  }`;
const fragmentShader=cover+tone+/* glsl */`
  uniform vec4 keep[7];
  void main(){
    float body=density(),front,top;
    if(body<.01)discard;
    // Leather stays readable through a hand that closes in front of it.
    vec3 ball=(viewMatrix*vec4(keep[0].xyz,1.)).xyz,ray=-normalize(toEye);
    body*=mix(.45,1.,smoothstep(.9,1.15,length(ball-ray*dot(ball,ray))/keep[0].w));
    surfaceLight(front,top);
    float side=handEdge(front);
    vec3 color=mix(spirit(front,top),vec3(.016,.013,.19),side);
    gl_FragColor=vec4(color,body*mix(mix(.94,.70,smoothstep(.2,.95,front)),.97,side));
    #include <colorspace_fragment>
  }`;
// Where a body stands in the way the arm phases through it, from just past
// the real wrist to the fingertips. The ball and every face stay clean in front.
const phaseShader=cover+tone+/* glsl */`
  uniform vec4 keep[7];
  void main(){
    float body=density()*smoothstep(.2,.42,veil.x),front,top;
    vec3 ray=-normalize(toEye);
    for(int i=0;i<7;i++){
      if(keep[i].w<=0.)continue;
      vec3 at=(viewMatrix*vec4(keep[i].xyz,1.)).xyz;
      float along=dot(at,ray);
      if(along<length(toEye))body*=smoothstep(.94,1.12,length(at-ray*along)/keep[i].w);
    }
    if(body<.01)discard;
    surfaceLight(front,top);
    // A fuller blue than the open hand, so pale jerseys hold a shape and
    // not just its edges.
    vec3 color=mix(vec3(.05,.04,.42),mix(vec3(.10,.17,.84),vec3(.27,.42,1.),top),smoothstep(.2,.8,front));
    // Lit knuckles and upper edges draw the fingers over dark shorts.
    float lit=smoothstep(.68,.92,top)*smoothstep(.3,.6,front);
    color=mix(color,vec3(.50,.86,1.),lit*.65*smoothstep(.8,1.,veil.x));
    float side=handEdge(front);
    color=mix(color,vec3(.02,.016,.23),side);
    gl_FragColor=vec4(color,body*mix(mix(.92,.74,front),.96,side));
    #include <colorspace_fragment>
  }`;

type Form={
  slots:Int16Array;weights:Float32Array;bind:Float32Array;face:Float32Array;
  geo:BufferGeometry;meshes:Mesh[];side:Side;guide:Vector3[];pose:ReturnType<typeof rest>;
};
// Forearm and hand from the same anatomical surface the athlete is cut from.
function createForm(b:Body,side:Side,materials:ShaderMaterial[]):Form {
  const skin=surface(b),{drive,skeleton}=armature(b),arm=armJoint(side);
  skeleton.dispose();
  const ids=new Map<number,number>(),list:number[]=[],index:number[]=[];
  skin.triangles.forEach((tri,i)=>{
    if(skin.zones[i]!=='arm'&&skin.zones[i]!=='hand'||
       tri.some(j=>skin.p[j].x*side<=0||skin.p[j].y>elbowY))return;
    for(const j of tri){
      let id=ids.get(j);
      if(id===undefined){ids.set(j,id=list.length);list.push(j);}
      index.push(id);
    }
  });
  const n=list.length,geo=new BufferGeometry().setIndex(index);
  const bind=new Float32Array(n*3);
  list.forEach((j,i)=>skin.p[j].toArray(bind,i*3));
  geo.setAttribute('position',new Float32BufferAttribute(bind,3));
  geo.computeVertexNormals();
  const face=Float32Array.from(geo.getAttribute('normal').array);
  const slots=new Int16Array(n*4),weights=new Float32Array(n*4);
  list.forEach((j,i)=>{
    for(let k=0;k<4;k++){
      const slot=drive[source.joints[j*4+k]];
      // Everything above the wrist rides the drawn-out forearm.
      slots[i*4+k]=slot>=arm+2?slot:-1;
      weights[i*4+k]=source.weights[j*4+k]/65535;
    }
  });
  geo.setAttribute('mist',new Float32BufferAttribute(new Float32Array(n*4),4));
  for(const a of Object.values(geo.attributes))(a as BufferAttribute).setUsage(DynamicDrawUsage);
  const meshes=materials.map((material,i)=>{
    const mesh=new Mesh(geo,material);
    mesh.name=['Gear reach / phase','Gear reach / depth','Gear reach'][i];
    mesh.renderOrder=2.3+i*.1;mesh.frustumCulled=false;mesh.visible=false;
    return mesh;
  });
  return {slots,weights,bind,face,geo,meshes,side,guide:bindPoints(b),pose:rest(b)};
}

type Trace={last:number;start:number;end:number;out:number;side:Side;aim:Vector3;span:number;palm:Vector3;flat:Vector3;priorFlat:Vector3;won:number};
const key=(c:GearCue)=>c.slot+':'+c.serial;

export function createGearReach(scene:Scene,pickpockets:readonly number[]=[]){
  let ready=pickpockets.length===0;
  const common={vertexShader,transparent:true,depthTest:true,toneMapped:false};
  const keep=Array.from({length:7},()=>new Vector4());
  // The phase comes first. Once the surface has written its own depth, its
  // far fingers would count as hidden too.
  const materials=[
    new ShaderMaterial({...common,fragmentShader:phaseShader,depthWrite:false,depthFunc:GreaterDepth,uniforms:{keep:{value:keep}}}),
    new ShaderMaterial({...common,fragmentShader:depthShader,depthWrite:true,colorWrite:false}),
    new ShaderMaterial({...common,fragmentShader,depthWrite:false,uniforms:{keep:{value:keep}}}),
  ];
  const forms=new Map<GearActor['model'],Map<Side,Form>>(),traces=new Map<string,Trace>();
  const shown=new Set<Form>(),active=new Set<string>();
  const elbow=v(),wrist=v(),tip=v(),line=v(),to=v(),tangent=v(),centre=v();
  const p=v(),q=v(),n=v(),m=v(),sum=v(),lit=v(),up=v(0,1,0);
  const sight=v(),across=v(),reachLine=v();
  const roll=new Quaternion(),align=new Quaternion();

  function hide(){
    for(const f of shown)for(const mesh of f.meshes)mesh.visible=false;
    shown.clear();
  }
  function formOf(a:GearActor,side:Side){
    let pair=forms.get(a.model);
    if(!pair)forms.set(a.model,pair=new Map());
    let form=pair.get(side);
    if(!form){
      pair.set(side,form=createForm(a.b,side,materials));
      scene.add(...form.meshes);
    }
    return form;
  }
  // actionSide names the court side of the hand. The pose calls it -side.
  function handOf(a:GearActor):Side {
    if(a.floor.actionSide)return a.floor.actionSide>0?-1:1;
    const {pose}=a.frame!,ahead=(s:Side)=>{
      const at=pose[armJoint(s)+2].at;
      return at.x*a.floor.faceX+at.z*a.floor.faceY;
    };
    return ahead(1)>=ahead(-1)?1:-1;
  }
  // Continue the forearm and lean toward the ball without a broken wrist.
  function aimAt(a:GearActor,side:Side,ball:Vector3,out:Vector3){
    const {pose,origin}=a.frame!,j=armJoint(side);
    wrist.copy(pose[j+2].at);
    line.copy(wrist).sub(pose[j+1].at).normalize();
    to.copy(ball).divideScalar(a.b.unit).sub(origin).sub(wrist);
    const gap=to.length()*a.b.unit;
    out.copy(line);
    if(gap>.05){
      to.normalize();
      const angle=line.angleTo(to);
      if(angle>.001){
        p.crossVectors(line,to);
        if(p.lengthSq()>1e-6)
          out.applyAxisAngle(p.normalize(),Math.min(angle,bend)*(1-smooth((angle-2.2)/.8)));
      }
    }
    return gap;
  }

  // The back of the hand faces the viewer, so all five fingers show. Without
  // a camera it turns down and toward the body.
  function palmFor(r:Trace,camera:Camera|undefined){
    if(camera){r.palm.copy(sight);r.palm.y-=.25;}
    else{r.palm.crossVectors(up,r.aim).multiplyScalar(-r.side*.9);r.palm.y-=1;}
    r.palm.normalize();
  }
  // A reach straight down the lens shrinks to a stub. Keep its heading in the
  // picture and give up depth. Only the spectral hand turns.
  function faceLens(a:GearActor,r:Trace,camera:Camera|undefined){
    reachLine.copy(r.aim);
    if(!camera)return;
    sight.copy(a.frame!.pose[armJoint(r.side)+2].at).add(a.frame!.origin).multiplyScalar(a.b.unit)
      .sub(p.setFromMatrixPosition(camera.matrixWorld)).normalize();
    const depth=r.aim.dot(sight);
    across.copy(r.aim).addScaledVector(sight,-depth);
    // Nearly end on, the heading is noise. Lean on the last clear one.
    if(r.priorFlat.lengthSq())across.addScaledVector(r.priorFlat,.35*(1-smooth(across.length()/.5)));
    across.addScaledVector(sight,-across.dot(sight));
    if(across.lengthSq()<1e-4)across.crossVectors(sight,up).multiplyScalar(r.side);
    across.normalize();r.flat.copy(across);
    const lean=depthLean*Math.tanh(depth/depthLean);
    reachLine.copy(across).multiplyScalar(Math.sqrt(1-lean*lean)).addScaledVector(sight,lean);
  }

  function draw(a:GearActor,r:Trace,cue:GearCue,reduced:boolean,level:ReturnType<typeof reachLevel>){
    const form=formOf(a,r.side),{b}=a,{pose,origin}=a.frame!,{side,guide}=form,j=armJoint(side);
    const tier=clamp(Math.round(cue.tier),1,3)-1,u=b.unit;
    elbow.copy(pose[j+1].at);wrist.copy(pose[j+2].at);
    const size=mix(1,handScale[tier],clamp(level.reach));
    // Settle on a close ball, but always clear the solid fingers.
    const full=reachMetres[tier],far=clamp(r.span-.08,full*.85,full)*level.reach/u;
    tip.copy(wrist).addScaledVector(reachLine,far);
    // Level off above the floor and spend the same reach sideways.
    const low=Math.min(wrist.y,.30/u-origin.y);
    line.copy(tip).sub(wrist);
    if(tip.y<low){
      const drop=low-wrist.y,flat=Math.hypot(line.x,line.z);
      if(flat>1e-4){
        const k=Math.sqrt(Math.max(0,far*far-drop*drop))/flat;
        line.x*=k;line.z*=k;
      }
      line.y=drop;tip.copy(wrist).add(line);
    }
    if(line.lengthSq()<1e-6)line.copy(reachLine);
    line.normalize();
    grip(form.pose,j,tip,line,r.palm,.06+.08*level.snatch,4.2);
    const palm=form.pose[j+2].rotation,start=pose[j+1].rotation;
    const position=form.geo.getAttribute('position'),normals=form.geo.getAttribute('normal'),mist=form.geo.getAttribute('mist');
    const fore=elbow.distanceTo(wrist),turn=fore/Math.max(.001,fore+far),soft=Math.min(.16,turn*.5,(1-turn)*.5);
    const axis=side*b.shoulder,flow=reduced?0:cue.age*.13;

    for(let i=0;i<position.count;i++){
      p.fromArray(form.bind,i*3);n.fromArray(form.face,i*3);
      const along=p.y;
      p.addScaledVector(n,flesh*smooth((wristY+1.5-along)/3));
      sum.set(0,0,0);lit.set(0,0,0);
      const t=clamp((elbowY-along)/foreLength);
      let sleeve=0;
      for(let k=0;k<4;k++){
        const w=form.weights[i*4+k],slot=form.slots[i*4+k];
        if(!w)continue;
        if(slot<0){sleeve+=w;continue;}
        const bone=form.pose[slot];
        q.copy(p).sub(guide[slot]).applyQuaternion(bone.rotation).add(bone.at).sub(tip).multiplyScalar(size).add(tip);
        sum.addScaledVector(q,w);
        lit.addScaledVector(m.copy(n).applyQuaternion(bone.rotation),w);
      }
      if(sleeve){
        // Sheathe the real forearm, pass through the real wrist and run on to
        // the spectral one. A short blend rounds the turn between the two.
        const k=clamp((t-turn+soft)/(2*Math.max(.001,soft)));
        const first=t<turn-soft?t:turn-soft+2*soft*(k-k*k/2),second=t>turn+soft?t-turn:soft*k*k;
        centre.copy(elbow).addScaledVector(q.copy(wrist).sub(elbow),Math.min(1,first/turn))
          .addScaledVector(line,second/(1-turn)*far);
        tangent.copy(elbow).sub(wrist).divideScalar(Math.max(.001,fore)).multiplyScalar(1-k).addScaledVector(line,-k);
        if(tangent.lengthSq()<1e-8)tangent.copy(line).negate();
        tangent.normalize();
        roll.copy(start).slerp(palm,smooth(t));
        align.setFromUnitVectors(q.copy(up).applyQuaternion(roll),tangent);
        roll.premultiply(align);
        // Past the crease the wrist keeps its own depth along the hand.
        q.set(p.x-axis,Math.min(0,p.y-wristY),p.z).multiplyScalar(mix(1.1,size*.86,smooth((t-turn*.7)/(1-turn*.7))))
          .applyQuaternion(roll).add(centre);
        sum.addScaledVector(q,sleeve);
        lit.addScaledVector(m.copy(n).applyQuaternion(roll),sleeve);
      }
      sum.add(origin).multiplyScalar(u);
      position.setXYZ(i,sum.x,sum.y,sum.z);
      lit.normalize();normals.setXYZ(i,lit.x,lit.y,lit.z);
      mist.setXYZW(i,t,level.alpha,(p.x-axis)*.42+p.z*.27+cue.serial%17,p.y*.34+flow);
    }
    position.needsUpdate=normals.needsUpdate=mist.needsUpdate=true;
    for(const mesh of form.meshes)mesh.visible=true;
    shown.add(form);
  }

  function sample(state:MatchState,actors:readonly GearActor[],ball:Vector3,cues:readonly GearCue[],reduced:boolean,camera?:Camera){
    // Extract both hands at tip-off. Building the skin from scratch on
    // the swipe itself can cost a full frame on a slower machine.
    if(!ready){
      ready=true;
      for(const slot of pickpockets){
        const a=actors[slot];
        if(!a?.model){ready=false;continue;}
        formOf(a,-1);formOf(a,1);
      }
    }
    hide();active.clear();
    for(const cue of cues){
      if(cue.id!=='pickpocket'||cue.phase!=='trigger'||cue.tier<=0||cue.age<0||cue.age>=cue.duration)continue;
      const a=actors[cue.slot];
      if(!a?.frame)continue;
      const id=key(cue),swiping=a.floor.actionId===A.Swipe;
      let r=traces.get(id);
      // A rewind rebuilds from the live swipe. Time never runs backwards here.
      if(r&&cue.age<r.last){traces.delete(id);r=undefined;}
      if(!r){
        if(!swiping||state.owner===cue.slot)continue;
        const since=Math.max(0,Math.round(a.floor.actionAge*60));
        r={last:-1,start:Math.max(0,cue.age-since),end:Infinity,out:fall,side:handOf(a),aim:v(),span:0,palm:v(),flat:v(),priorFlat:v(),won:Infinity};
        r.span=aimAt(a,r.side,ball,r.aim);
        traces.set(id,r);
      }
      active.add(id);
      if(cue.age>r.last){
        // Anchor the projection to the previous simulation tick. Repainting
        // this tick (paused or at high refresh) must not advance the filter.
        r.priorFlat.copy(r.flat);
        const steps=r.last<0?0:cue.age-r.last,t=cue.age-r.start;
        // A clean catch stays open long enough to read, then eases away. A
        // stun or fall lets go at once, even during that hold.
        if(a.floor.down>0||a.floor.stun>0){
          if(r.end>t){r.end=t;r.out=letGo;}
        }else if(state.owner===cue.slot){
          if(r.won===Infinity){
            r.won=t;
            if(t<=r.end){r.end=t+caught;r.out=letGo;}
          }
        }
        if(!swiping&&r.end===Infinity)r.end=Math.max(t,shortest)+hold;
        // Follow the live dribble gently, then hold the line of the snatch.
        if(steps&&t<=r.end&&t<r.won){
          const k=1-.78**steps;
          r.span=mix(r.span,aimAt(a,r.side,ball,q),k);
          r.aim.lerp(q,k).normalize();
        }
        r.last=cue.age;
      }
      const level=reachLevel(cue.age-r.start,r.end,r.out,reduced);
      // The open hand draws back with the ball it has just won.
      if(!reduced)level.reach*=1-.4*smooth((cue.age-r.start-r.won)/caught);
      level.alpha*=smooth((cue.duration-cue.age)/6);
      if(level.alpha<=.01)continue;
      faceLens(a,r,camera);palmFor(r,camera);
      draw(a,r,cue,reduced,level);
    }
    if(shown.size){
      keep[0].set(ball.x,ball.y,ball.z,gameBallRadius);
      for(let i=0;i<6;i++){
        const a=actors[i];
        if(!a?.frame){keep[i+1].w=0;continue;}
        const head=a.frame.pose[Joint.Head];
        p.set(0,3.2,1).applyQuaternion(head.rotation).add(head.at).add(a.frame.origin).multiplyScalar(a.b.unit);
        keep[i+1].set(p.x,p.y,p.z,7.4*a.b.unit);
      }
    }
    for(const id of traces.keys())if(!active.has(id))traces.delete(id);
  }
  function reset(){hide();traces.clear();active.clear();}
  function dispose(){
    reset();
    for(const pair of forms.values())for(const form of pair.values()){
      for(const mesh of form.meshes)mesh.removeFromParent();
      form.geo.dispose();
    }
    forms.clear();
    for(const material of materials)material.dispose();
  }
  return {sample,reset,dispose};
}
