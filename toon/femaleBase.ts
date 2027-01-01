// Source and fitted topology are recorded in Art/Motion/FlowReview/ToonLive/BaseResearch.
// Shared weighted female base. All positions use the parent 100-unit bind.
// The actor can be instantiated at any of the existing adult women's profiles.
import { Bone, BufferGeometry, Color, Float32BufferAttribute, Group, Matrix4, Quaternion,
  Skeleton, SkinnedMesh, Uint16BufferAttribute, Vector3, type Material } from 'three';
import { Joint, bindPoints, digitIndex, armJoint, legJoint, bell, smooth, v } from './mesh';
import { isPro, type Body, type Side } from './roster';
import type { Pose } from './rig';
import source from './female.json';
import { greenhouse } from '../greenhouse/active';

type Zone='torso'|'leg'|'arm'|'hand'|'skull';
const zones:Zone[]=['torso','leg','arm','hand','skull'];
export type Coverage={zone:Zone,side?:Side,from?:number,to?:number};
export type Piece='athlete'|'trainingTop'|'trainingShorts'|'leftSock'|'rightSock'|'rightBand'|'leftBand';
export type BaseOptions={
  // Every region in this list is removed from the body index. Selected
  // kit surfaces fill the opening. Segments may overlap or be asymmetric.
  cover?:Coverage[];
  keepHead?:boolean;
  // Each band shares the wrist's actual edge loops and four bone weights.
  wristbands?:boolean|Side;
  // Move the four trim stations in the bind frame. Individual pieces still
  // share positions and weights at an arbitrary cut.
  sleeve?:number;
  shorts?:number;
  socks?:number;
  waist?:number;
  trim?:string|false;
  colors?:Partial<Record<Piece,string>>;
  // Fitted training layers are the default where clothing is not supplied.
  // A caller can choose a per-region material without changing body topology.
  material?:Partial<Record<Piece,Material>>;
};
const names=source.names;
type PoseBone={at:Vector3,rotation:Quaternion};
const q=()=>new Quaternion();

function regionOf(name:string):Zone {
  if(/^(finger|metacarpal|wrist)/.test(name))return 'hand';
  if(/^(lowerarm|upperarm)/.test(name))return 'arm';
  if(/^(upperleg|lowerleg|foot|toe)/.test(name))return 'leg';
  return /^(clavicle|shoulder|spine|pelvis|root|breast|neck)/.test(name)?'torso':'skull';
}
function point(b:Body,o:Vector3,region:Zone){
  const side=o.x>0?1:-1;
  if(region==='arm'||region==='hand'){
    const k=region==='hand'?1:1+(b.muscle-1)*smooth((o.y-49.4)/5.5);
    o.x=b.shoulder*side+(o.x-8.25*side)*k;
    o.z*=k;
  }else if(region==='leg'){
    const k=1+(b.build-1)*.53*smooth((o.y-5)/11);
    o.x=b.hip*side+(o.x-4.84*side)*k;
    o.z*=k;
  }else if(region==='torso'){
    const weight=.53+.47*smooth((o.y-54)/16);
    const neck=1-smooth((o.y-77.3)/6.8);
    o.x*=1+(b.build-1)*weight*neck;
    o.z*=1+(b.build-1)*.69*neck;
  }
  return o;
}
function sourcePose(b:Body){
  return names.map((n,i)=>point(b,v().fromArray(source.pivots,i*3),regionOf(n)));
}

function driveFor(name:string,p:Vector3){
  const side:Side=name.endsWith('.R')?-1:1;
  const arm=armJoint(side),leg=legJoint(side);
  if(name.startsWith('upperarm'))return arm;
  if(name.startsWith('lowerarm'))return arm+1;
  if(name.startsWith('wrist'))return arm+2;
  if(name.startsWith('finger')){
    const f=5-Number(name[6]);
    return digitIndex(side,f)+Number(name[8])-(f===4?1:0);
  }
  if(name.startsWith('metacarpal'))return digitIndex(side,4-Number(name[10]));
  if(name.startsWith('upperleg'))return leg;
  if(name.startsWith('lowerleg'))return leg+1;
  if(/^(foot|toe)/.test(name))return leg+2;
  if(/^(root|pelvis)/.test(name))return Joint.Hip;
  if(name.startsWith('neck'))return Joint.Neck;
  if(name.startsWith('spine'))return p.y<59.4?Joint.Hip:p.y<67?Joint.Spine:Joint.Chest;
  if(/^(clavicle|shoulder|breast)/.test(name))return Joint.Chest;
  return Joint.Head;
}
// The palm turns inward on each side. Choose the forearm's anatomical
// winding at the half turn so crossing 180 degrees cannot flip the mesh.
const twist=q();
function pronation(a:Quaternion,b:Quaternion,side:Side){
  twist.copy(a).invert().multiply(b);
  if(twist.y*twist.y+twist.w*twist.w<1e-6)return 0;
  const theta=Math.atan2(2*twist.y*twist.w,twist.w*twist.w-twist.y*twist.y);
  return theta*side>1.16?theta-side*2*Math.PI:theta;
}
function axial(a:Quaternion,b:Quaternion,side:Side,out:Quaternion){
  const turn=pronation(a,b,side)*.25;
  out.set(0,Math.sin(turn),0,Math.cos(turn)).premultiply(a);
}

// Restore the radius lost when linear skinning blends two axial rotations.
// A unit circle subjected to (1-t)I+tR projects to radius
// sqrt(1-2t(1-t)(1-cos(angle))). Undo that shrink in the bind plane.
// Only the forearm vertices are touched. The palm and elbow stay fixed.
function preserveForearms(g:BufferGeometry,b:Body){
  const pos=g.getAttribute('position') as Float32BufferAttribute;
  const bone=g.getAttribute('skinIndex'),skin=g.getAttribute('skinWeight');
  const strips=([-1,1] as const).map(side=>{
    const suffix=side===1?'.L':'.R',center=b.shoulder*side;
    const start=names.indexOf('lowerarm01'+suffix),end=names.indexOf('lowerarm02'+suffix);
    const palm=names.indexOf('wrist'+suffix);
    const entries:{i:number,x:number,z:number,mix:number}[]=[];
    let last=NaN;
    for(let i=0;i<pos.count;i++){
      const y=pos.getY(i);
      if(y<48.4||y>62.4||pos.getX(i)*side<4.2)continue;
      let u=0,t=0,p=0;
      for(let k=0;k<4;k++){
        const index=bone.getComponent(i,k),w=skin.getComponent(i,k);
        if(index===start)u+=w;
        if(index===end)t+=w;
        if(index===palm)p+=w;
      }
      if(u+t<.01)continue;
      const f=smooth((y-51.68)/9.61);
      const lower=u+t;
      u=lower*f;t=lower-u;
      // The wrist crease shares its edge with the hand, while the upper
      // half gradually gives the full rotation back to the forearm.
      const other:{index:number,weight:number}[]=[];
      for(let k=0;k<4;k++){
        const index=bone.getComponent(i,k),w=skin.getComponent(i,k);
        if(w>0&&index!==start&&index!==end)other.push({index,weight:w});
      }
      if(u>0)other.push({index:start,weight:u});
      if(t>0)other.push({index:end,weight:t});
      if(other.length>4)continue;
      for(let k=0;k<4;k++){
        bone.setComponent(i,k,other[k]?.index??0);
        skin.setComponent(i,k,other[k]?.weight??0);
      }
      const mix=2*t*(u+p);
      if(mix>.001)entries.push({i,x:pos.getX(i)-center,z:pos.getZ(i),mix});
    }
    return (pose:Pose)=>{
      if(!entries.length)return false;
      const j=armJoint(side);
      const offset=1-Math.cos(.5*pronation(pose[j+1].rotation,pose[j+2].rotation,side));
      if(Math.abs(last-offset)<1e-7)return false;
      last=offset;
      for(const {i,x,z,mix} of entries){
        const inv=1/Math.sqrt(Math.max(.249,1-mix*offset));
        pos.setX(i,center+x*inv);pos.setZ(i,z*inv);
      }
      return true;
    };
  });
  return (pose:Pose)=>{
    const a=strips[0](pose),c=strips[1](pose);
    if(a||c)pos.needsUpdate=true;
  };
}

export function armature(b:Body) {
  const bind=sourcePose(b),guide=bindPoints(b),n=names.length;
  const joints=bind.map((p,i)=>{
    const joint=new Bone();
    joint.name=names[i];
    joint.position.copy(p);
    const parent=source.parents[i];
    if(parent>=0)joint.position.sub(bind[parent]);
    return joint;
  });
  const root=new Group();
  root.name='Athlete · '+b.id;
  joints.forEach((j,i)=>(joints[source.parents[i]]??root).add(j));
  root.updateMatrixWorld(true);
  const skeleton=new Skeleton(joints);
  const drive=names.map((name,i)=>driveFor(name,bind[i]));
  const absolute:PoseBone[]=bind.map(p=>({at:p.clone(),rotation:q()}));
  const deltas=bind.map((p,i)=>p.clone().sub(guide[drive[i]]));
  const invert=q(),scratch=v();
  function apply(pose:Pose){
    for(let i=0;i<n;i++){
      const dst=absolute[i],slot=drive[i],src=pose[slot],label=names[i];
      dst.at.copy(deltas[i]).applyQuaternion(src.rotation).add(src.at);
      dst.rotation.copy(src.rotation);
      if(label.startsWith('lowerarm02')){
        // Transfer only pronation here, leaving flexion to the wrist.
        axial(src.rotation,pose[slot+1].rotation,label.endsWith('R')?-1:1,dst.rotation);
      }else if(label.startsWith('spine')||label.startsWith('neck')){
        const y=bind[i].y;
        const low=y<63.45?0:y<72?1:y<81?2:3;
        const k=(y-guide[low].y)/(guide[low+1].y-guide[low].y);
        dst.rotation.copy(pose[low].rotation).slerp(pose[low+1].rotation,k);
        dst.at.copy(bind[i]).sub(scratch.copy(guide[low]).lerp(guide[low+1],k))
          .applyQuaternion(dst.rotation).add(scratch.copy(pose[low].at).lerp(pose[low+1].at,k));
      }else if(label.startsWith('shoulder01')){
        const index=armJoint(label.endsWith('R')?-1:1);
        dst.rotation.slerp(pose[index].rotation,.19);
      }
    }
    for(let i=0;i<n;i++){
      const dst=joints[i],base=absolute[i],parent=absolute[source.parents[i]];
      dst.position.copy(base.at);
      dst.quaternion.copy(base.rotation);
      if(parent){
        invert.copy(parent.rotation).invert();
        dst.position.sub(parent.at).applyQuaternion(invert);
        dst.quaternion.premultiply(invert);
      }
    }
  }
  return {root,skeleton,apply,joints,bind,drive,absolute};
}

type Triangle=[number,number,number];
type Surface={p:Vector3[], triangles:Triangle[], zones:Zone[]};
const faceClass=(ids:number[])=>{
  const counts=[0,0,0,0,0];
  for(const j of ids)counts[source.zones[j]]++;
  return zones[counts.indexOf(Math.max(...counts))];
};
export function surface(b:Body):Surface {
  const p=source.zones.map((zone,j)=>point(b,
    v().fromArray(source.positions,j*3).multiplyScalar(1/256),zones[zone]));
  const triangles:Triangle[]=[],labels:Zone[]=[];
  for(let j=0;j<source.quads.length;j+=4){
    const [a,b,c,d]=source.quads.slice(j,j+4);
    const zone=faceClass([a,b,c,d]);
    triangles.push([a,b,c],[a,c,d]);labels.push(zone,zone);
  }
  return {p,triangles,zones:labels};
}


type Span={zone:Zone,side:Side};
type Station={sleeve:number,shorts:number,socks:number,waist:number,collar:number};
const order:Piece[]=['athlete','trainingTop','trainingShorts','leftSock','rightSock','leftBand','rightBand'];
type Paint={fill:Material,ink?:Material};

function assignments(ops:BaseOptions,station:Station,span:Span) {
  const {zone,side}=span;
  const {sleeve,shorts,socks,waist,collar}=station;
  const mask=(ops.cover??[]).filter(c=>c.zone===zone&&(!c.side||c.side===side));
  const discardHead=!ops.keepHead&&zone==='skull';
  const bands:number[]=[];
  if(zone==='torso')bands.push(waist,collar,waist-.79,collar-.55);
  if(zone==='arm')bands.push(sleeve,sleeve+.48);
  const wrist=(ops.wristbands===true||ops.wristbands===side)&&(zone==='hand'||zone==='arm');
  if(wrist)bands.push(50.82,50.92,51.07,51.73,53.34,54.04,54.19,54.29);
  if(zone==='leg')bands.push(shorts,shorts+.61,socks,socks-.49,socks-1.24,socks-1.85);
  for(const band of mask)bands.push(band.from??-Infinity,band.to??Infinity);
  const cuts=Array.from(new Set(bands.filter(Number.isFinite))).sort((a,b)=>a-b);
  const assign=(y:number):Piece|undefined=>{
    if(discardHead||mask.some(t=>y>=(t.from??-Infinity)&&y<=(t.to??Infinity)))return;
    if(zone==='torso'){
      if(y>collar)return 'athlete';
      return y<waist?'trainingShorts':'trainingTop';
    }
    if(wrist&&y>=50.82&&y<=54.29)return side===1?'leftBand':'rightBand';
    if(zone==='arm'&&y>sleeve)return 'trainingTop';
    if(zone==='leg'){
      if(y>shorts)return 'trainingShorts';
      if(y<socks)return side>0?'leftSock':'rightSock';
    }
    return 'athlete';
  };
  function accent(y:number){
    return zone==='arm'?y>sleeve&&y<sleeve+.48:
      zone==='torso'?(y>waist-.79&&y<waist)||(y>collar-.55&&y<collar):
      zone==='leg'?(y>shorts&&y<shorts+.61)||(y>socks-1.85&&y<socks-1.24)||(y>socks-.49&&y<socks):false;
  }
  return {cuts,assign,accent};
}

// Cut triangles on a true plane in bind space. Shared edge intersections
// retain the donor UV seam and are skinned by the same four weights from
// either garment. Keeping both sides flush prevents gaps as a joint folds.
type Corner={
  id:number,p:Vector3,n:Vector3,u:number,v:number,
  joints:number[],weights:number[],
};
function clip(corners:Corner[],y:number,cross:(a:Corner,b:Corner)=>Corner):[Corner[],Corner[]] {
  const low:Corner[]=[],high:Corner[]=[];
  let a=corners[corners.length-1];
  for(const b of corners){
    if((a.p.y<y&&b.p.y>y)||(a.p.y>y&&b.p.y<y)){
      const middle=cross(a,b);
      low.push(middle);high.push(middle);
    }
    if(b.p.y<=y)low.push(b);
    if(b.p.y>=y)high.push(b);
    a=b;
  }
  return [low,high];
}
function interpolate(left:Corner,right:Corner,y:number,id:number):Corner {
  const a=left.p.y<right.p.y?left:right,b=a===left?right:left;
  const t=(y-a.p.y)/(b.p.y-a.p.y);
  const combined=new Map<number,number>();
  for(let k=0;k<4;k++){
    const aBone=a.joints[k],bBone=b.joints[k];
    combined.set(aBone,(combined.get(aBone)??0)+(1-t)*a.weights[k]);
    combined.set(bBone,(combined.get(bBone)??0)+t*b.weights[k]);
  }
  const ranked=Array.from(combined).sort((a,b)=>b[1]-a[1]||a[0]-b[0]).slice(0,4);
  const sum=ranked.reduce((acc,k)=>acc+k[1],0);
  while(ranked.length<4)ranked.push([0,0]);
  const p=a.p.clone().lerp(b.p,t);
  p.y=y;
  return {p,id,n:a.n.clone().lerp(b.n,t).normalize(),u:a.u+(b.u-a.u)*t,v:a.v+(b.v-a.v)*t,
    joints:ranked.map(x=>x[0]),weights:ranked.map(x=>x[1]/sum)};
}

function geometry(){
  const cache=new Map<number,number>();
  const positions:number[]=[],normals:number[]=[],colors:number[]=[],uv:number[]=[];
  const joints:number[]=[],weights:number[]=[],labels:number[]=[],tailoring:number[]=[],indices:number[]=[];
  function add(poly:Corner[],color:Color,skin:boolean,trim:boolean){
    const ids=poly.map(c=>{
      const key=c.id*2+Number(trim),ch=cache.get(key);
      if(ch!==undefined)return ch;
      const idx=positions.length/3;
      cache.set(key,idx);
      c.p.toArray(positions,positions.length);
      c.n.toArray(normals,normals.length);
      color.toArray(colors,colors.length);
      uv.push(c.u,c.v);
      labels.push(0,skin?.74:0,skin?0:.08);
      tailoring.push(skin?1:0,0,skin?0:.09,1);
      joints.push(...c.joints);weights.push(...c.weights);
      return idx;
    });
    for(let j=2;j<ids.length;j++)indices.push(ids[0],ids[j-1],ids[j]);
  }
  const output=()=>new BufferGeometry().setIndex(indices)
    .setAttribute('position',new Float32BufferAttribute(positions,3))
    .setAttribute('normal',new Float32BufferAttribute(normals,3))
    .setAttribute('color',new Float32BufferAttribute(colors,3))
    .setAttribute('uv',new Float32BufferAttribute(uv,2))
    .setAttribute('headArt',new Float32BufferAttribute(labels,3))
    .setAttribute('tailoring',new Float32BufferAttribute(tailoring,4))
    .setAttribute('skinIndex',new Uint16BufferAttribute(joints,4))
    .setAttribute('skinWeight',new Float32BufferAttribute(weights,4));
  return {add,output,indices};
}

function fabric(s:Surface,station:Station,b:Body){
  const {waist,shorts,socks}=station;
  const pro=isPro(b.id);
  for(let j=0;j<s.p.length;j++){
    const p=s.p[j],zone=zones[source.zones[j]],y=p.y;
    const side=p.x<0?-1:1;
    if(zone==='arm'||zone==='hand'){
      // Roll the hand extraction's attachment loop into the forearm.
      // Support a little extra depth where the wrist rotates in pronation.
      const k=Math.exp(-((y-50.55)**2)/7.6);
      const notch=Math.exp(-((y-50.10547)**2)/.077);
      p.x=side*b.shoulder+(p.x-side*b.shoulder)*(1+.075*k+.077*notch);
      p.z*=1+.14*k+.063*notch;
    }
    if(b.mens&&zone==='arm'){
      // Build up the radial side of the forearm, then the anterior biceps
      // plane that runs into the artist's wider upper-arm ring. Leave the
      // wrist extraction, knuckles and elbow axis in their original frames.
      const u=p.x*side-b.shoulder,front=smooth((p.z+.2)/1.58);
      const wrist=(b.muscle-1)*.29*bell(y-52.12,1.38)*smooth((y-50.2)/1.26);
      const radius=bell(y-58.8,2.92),flex=bell(y-68.91,2.57);
      p.x+=side*u*(wrist+.047*radius*smooth((u+.3)/1.54)+.065*flex);
      p.z+=wrist*p.z+b.muscle*(front*(.18*radius+.37*flex)-.083*(1-front)*bell(y-66.9,2.37));
    }
    if(pro&&zone==='arm'){
      // Shape the underlying surface before the sleeve is fitted. Taper
      // to zero around the elbow, wrist and shoulder attachment rings.
      const u=p.x*side-b.shoulder;
      const upper=smooth((y-63.6)/2)*smooth((76.8-y)/2);
      const flex=bell(y-68.5,2.55),cap=bell(y-74.3,2.2);
      const lower=bell(y-58.35,2.6)*smooth((62.8-y)/2)*smooth((y-52)/2);
      p.x+=side*u*(upper*(.063*flex+.068*cap-.035*bell(y-71.4,1.3))+.044*lower);
      p.z*=1+upper*(p.z>0?.087*flex:.056*bell(y-67.4,2.65))+.034*lower;
    }
    if(zone==='torso'){
      // Bridge the sternum and smooth the front plane of a compression top.
      const front=smooth((p.z-2)/2.1),a=Math.abs(p.x)/b.build;
      const chest=Math.exp(-((y-72.2)**2)/15.4);
      const tension=.74*front*chest;
      const outer=6.31-.083*(y-72.6)**2-.25*Math.max(0,a-4.25)**2;
      p.z+=(outer*(1+(b.build-1)*.69)-p.z)*tension;
      const d=.088+.035*Math.exp(-((y-waist)**2)/1.2);
      const offset=d*smooth((80.6-y)/2);
      p.x+=p.x*offset/6.5;p.z+=p.z*offset/4.7;
    }
    if(zone==='leg'){
      const coverage=smooth((y-shorts+.6)/1.3);
      const band=smooth((socks-y+.23)/.78);
      const ease=coverage*.185+band*.091;
      const medial=(p.x*side-b.hip)/2.85;
      const calf=Math.exp(-((y-23.08)**2)/18.5),patella=Math.exp(-((y-32.13)**2)/1.85);
      const lateral=Math.exp(-((medial-.57)**2)/.26);
      if(pro){
        const quad=bell(y-36.8-1.4*medial,2.8)*smooth((shorts-y)/2);
        p.x+=side*medial*.105*quad;
        p.z+=.17*quad*smooth(p.z/2);
      }
      p.x+=side*(calf*(.17+.23*medial)+.11*lateral*patella);
      p.z+=smooth((p.z+.4)/2.6)*(.23*patella-.155*Math.exp(-((y-30.49)**2)/.62)
        +.21*calf*Math.exp(-((medial+.09)**2)/.066))-.16*calf*(1-smooth((p.z+2)/2.1));
      p.x+=ease*(p.x-side*b.hip)/4.66*smooth(Math.abs(p.x)/1.7);
      p.z+=ease*p.z/5.08;
      // Keep the foreleg in a basketball silhouette below the calf.
      const sole=Math.exp(-((y-11.4)**2)/27);
      p.x+=(p.x-side*b.hip)*sole*.081;
      p.z*=1+.08*sole;
    }
  }
}

// Vary the thickness only away from shared cuts. Pronation can change the
// cross-section substantially, but the tape and wrist always close together.
function shapeWristband(g:BufferGeometry,b:Body,s:Side){
  const p=g.getAttribute('position'),uv=g.getAttribute('uv');
  const finish=g.getAttribute('tailoring');
  for(let i=0;i<p.count;i++){
    const dy=Math.min(p.getY(i)-50.82,54.29-p.getY(i));
    const roll=greenhouse?Math.exp(-(((dy-.30)/.18)**2))*smooth(dy/.18):0;
    const groove=greenhouse?Math.exp(-(((dy-.63)/.14)**2)):0;
    const lift=.194*smooth(dy/.21)+.041*Math.exp(-(((dy-.165)/.092)**2))*smooth(dy/.08)
      +.09*roll-.036*groove;
    const x=p.getX(i)-s*b.shoulder,z=p.getZ(i)-.041;
    const radius=Math.max(.1,Math.hypot(x,z));
    p.setX(i,p.getX(i)+lift*x/radius);
    p.setZ(i,p.getZ(i)+lift*z/radius);
    uv.setXY(i,.5+.452*x/radius,(9+366*(p.getY(i)-48.8)/8)/384);
    finish.setXYZW(i,0,.078*(1-smooth(dy/.263))+.12*groove,.07+.116*roll,.64);
  }
  g.computeVertexNormals();
}

export function createBase(b:Body,paint:Paint,options:BaseOptions={}) {
  if(b.mens)throw new Error('Use a women’s profile for the fitted athlete base.');
  const base=assemble(b,paint,options);
  const twist=fitForearms(b,Array.from(base.parts.values(),m=>m.geometry));
  function apply(pose:Pose){
    base.apply(pose);
    twist(pose);
  }
  return {...base,apply};
}

// Crop the weighted limb and hand topology only. The men's torso, head and
// clothing are cut by their own artists and never use the training layers.
export function createMensLimbs(b:Body,paint:Paint,options:Pick<BaseOptions,'cover'|'wristbands'|'colors'>) {
  if(!b.mens)throw new Error('Expected a men’s profile for the limb fit.');
  return assemble(b,paint,{...options,sleeve:88,socks:-2,shorts:59,trim:false});
}

// On the men's kit, wait for both sides of each sleeve join before
// distributing twist. Identical rest edges then get identical corrections.
export function fitForearms(b:Body,geometries:BufferGeometry[]){
  const prepare=geometries.map(g=>preserveForearms(g,b));
  return (pose:Pose)=>{for(const correct of prepare)correct(pose);};
}

function assemble(b:Body,paint:Paint,options:BaseOptions) {
  const rig=armature(b),s=surface(b);
  const station={sleeve:options.sleeve??72.72,waist:options.waist??60.3,
    shorts:options.shorts??45.47,socks:options.socks??14.57,collar:80.6};
  fabric(s,station,b);
  const full=new BufferGeometry().setAttribute('position',
    new Float32BufferAttribute(s.p.flatMap(p=>[p.x,p.y,p.z]),3)).setIndex(s.triangles.flat());
  full.computeVertexNormals();
  const basis=full.getAttribute('normal');
  const defaults:Record<Piece,string>={athlete:b.skin,trainingTop:'#235173',trainingShorts:'#14243E',
    leftSock:'#F1F4F5',rightSock:'#F1F4F5',leftBand:'#173E41',rightBand:'#173E41'};
  const perRegion=zones.map(zone=>[assignments(options,station,{zone,side:-1}),
    assignments(options,station,{zone,side:1})]);
  const pieces=new Map(order.map(part=>[part,{g:geometry(),color:new Color(options.colors?.[part]??defaults[part])}]));
  const accent=new Color(options.trim||'#77D8CD');
  const cache=new Map<number,Corner>(),edgeCache=new Map<string,Corner>();
  let cursor=0;
  const corner=(j:number,loop:number):Corner=>{
    const key=j*65536+loop;
    const current=cache.get(key);if(current)return current;
    const vertex={id:++cursor,p:s.p[j],n:v().fromBufferAttribute(basis,j),
      u:source.uv[loop*2]/32767,v:source.uv[loop*2+1]/32767,joints:source.joints.slice(j*4,j*4+4),
      weights:source.weights.slice(j*4,j*4+4).map(x=>x/65535)};
    cache.set(key,vertex);
    return vertex;
  };
  for(let t=0;t<s.triangles.length;t++){
    const z=s.zones[t],tri=s.triangles[t];
    if(b.mens&&(z==='torso'||z==='skull'))continue;
    if(z==='skull'&&!options.keepHead)continue;
    const side=+(s.p[tri[0]].x+s.p[tri[1]].x+s.p[tri[2]].x>0);
    const rules=perRegion[zones.indexOf(z)][side];
    let polygon=tri.map((j,c)=>corner(j,source.loops[(t>>1)*4+(t%2&&c?c+1:c)]));
    const min=Math.min(...polygon.map(c=>c.p.y)),max=Math.max(...polygon.map(c=>c.p.y));
    const emit=(poly:Corner[])=>{
      if(poly.length<3)return;
      const y=poly.reduce((a,c)=>a+c.p.y,0)/poly.length,part=rules.assign(y);
      if(!part)return;
      const {g,color}=pieces.get(part)!;
      const edge=options.trim!==false&&rules.accent(y);
      g.add(poly,edge?accent:color,part==='athlete',edge);
    };
    for(const y of rules.cuts){
      if(y<=min||y>=max)continue;
      const [lower,upper]=clip(polygon,y,(a,b)=>{
        const id=Math.min(a.id,b.id)+'/'+Math.max(a.id,b.id)+'/'+y;
        const current=edgeCache.get(id);
        if(current)return current;
        const entry=interpolate(a,b,y,++cursor);
        edgeCache.set(id,entry);return entry;
      });
      emit(lower);polygon=upper;
    }
    emit(polygon);
  }
  const parts=new Map<Piece,SkinnedMesh>();
  let visible=0;
  for(const [part,{g:builder}] of pieces){
    if(!builder.indices.length)continue;
    visible+=builder.indices.length/3;
    const g=builder.output();
    // Shape Malik's exposed arm after clipping. Clear the elbow fold. Both
    // copies of the shoulder seam keep their positions and normals.
    if(part==='athlete'&&b.id==='malik'){
      const p=g.getAttribute('position'),n=g.getAttribute('normal');
      for(let i=0;i<p.count;i++){
        const y=p.getY(i);
        if(y<=64.5||y>=69.379)continue;
        const x=p.getX(i),z=p.getZ(i),side=Math.sign(x);
        const t=(y-64.5)/4.88,k=16*t*t*(1-t)*(1-t);
        const slope=32*t*(1-t)*(1-2*t)/4.88;
        // The outer triceps peaks closer to the elbow than the biceps.
        const outer=1+.25*(1-2*t),a=k*outer,da=slope*outer-.5*k/4.88;
        const offset=.145*(x-side*b.shoulder)+side*.105;
        const front=z>0?.084:.044,tilt=z>0?.46:-.25;
        const arc=front*(1+tilt*(2*t-1)),dz=k*arc;
        p.setXYZ(i,x+offset*a,y,z*(1+dz));
        const nx=n.getX(i)/(1+.145*a),nz=n.getZ(i)/(1+dz);
        const ny=n.getY(i)-offset*da*nx-z*(slope*arc+2*front*tilt*k/4.88)*nz;
        const size=Math.hypot(nx,ny,nz);
        if(size>0)n.setXYZ(i,nx/size,ny/size,nz/size);
      }
    }
    if(part==='rightBand'||part==='leftBand')shapeWristband(g,b,part==='leftBand'?1:-1);
    const add=(m:Material,outline=false)=>{
      const mesh=new SkinnedMesh(g,m);
      mesh.name=outline?'Contour':part;
      mesh.renderOrder=outline?2:0;
      mesh.bind(rig.skeleton,new Matrix4());
      mesh.frustumCulled=false;
      rig.root.add(mesh);
      return mesh;
    };
    parts.set(part,add(options.material?.[part]??paint.fill));
    if(paint.ink)add(paint.ink,true);
  }
  full.dispose();
  const dispose=()=>{
    for(const mesh of parts.values())mesh.geometry.dispose();
    rig.root.removeFromParent();rig.skeleton.dispose();
  };
  return {...rig,parts,visible,dispose};
}
