import {Matrix4, Quaternion, Vector3, type Bone, type Object3D, type Skeleton, SkinnedMesh} from 'three';
import type {Frame} from '../play/performance';
import {gameBallRadius} from '../play/height';
import {armJoint, clamp, Joint, mix, smooth, v} from '../toon/mesh';
import {sides, type Side} from '../toon/roster';
import type {GearActor, GearCue} from './gearTypes';
import {airStrength, createGrowthAir} from './gearGrowthAir';

// High Rise. The athlete swells from the belt up while posting. Only the
// skinning matrices of the finished drawing change. Pose, bones, legs, feet,
// hands and the ball keep their sampled transforms, so the next ordinary
// frame needs no correction and no contact has to be solved again.
export const growthInches=[12,15,18] as const;
export const releaseTicks=12;
const surge=16,calm=24;
// Upright distances from belt to neck, neck to head joint and on to the crown.
const trunk=25.9,nape=10.6,crown=8.4;
const headShare=.5;

const clock=(age:number,reduced:boolean)=>smooth(age/(reduced?calm:surge));
// Width briefly passes its final size. Height never does.
const flex=(age:number,reduced:boolean)=>reduced?0:Math.sin(Math.PI*clamp((age-5)/22))**2;

type Part={at:Vector3;to:Vector3;from:Quaternion;turn:Quaternion;scale:Vector3};
const part=():Part=>({at:v(),to:v(),from:new Quaternion(),turn:new Quaternion(),scale:v(1,1,1)});
// A bone follows one joint, blends two along the spine, or stays as drawn.
type Follow={a:number;b:number;t:number;bulk:number}|undefined;

function follow(bone:Bone,y:number):Follow {
  const n=bone.name,side:Side=/[.]R$/.test(n)?-1:1,arm=armJoint(side);
  const one=(a:number,bulk=1)=>({a,b:a,t:0,bulk});
  if(/^(wrist|finger|metacarpal|upperleg|lowerleg|foot|toe|root|pelvis)/.test(n))return;
  if(n.startsWith('upperarm'))return one(arm,n.startsWith('upperarm01')?1:1.08);
  if(n.startsWith('lowerarm'))return one(arm+1,n.startsWith('lowerarm01')?.8:.3);
  if(/^(clavicle|shoulder|breast)/.test(n))return one(Joint.Chest);
  if(/^(spine|neck)/.test(n)){
    const guide=[55.1,63.45,72,81,91.6],low=y<63.45?0:y<72?1:y<81?2:3;
    return {a:low,b:low+1,t:clamp((y-guide[low])/(guide[low+1]-guide[low])),bulk:1};
  }
  return one(Joint.Head);
}

function createRig(model:GearActor['model']) {
  const parts=Array.from({length:armJoint(1)+2},part);
  const head=model.head.root as Object3D;
  const seat=head.position.clone(),size=head.scale.clone();
  const skeletons=new Set<Skeleton>();
  (function visit(o:Object3D){
    if(o===head)return;
    if(o instanceof SkinnedMesh)skeletons.add(o.skeleton);
    for(const child of o.children)visit(child);
  })(model.group);
  const tracks=[...skeletons].map(skeleton=>{
    const {bones,boneInverses}=skeleton;
    const list:Follow[]=[];
    const resolve=(i:number):Follow=>{
      // Cloth folds are extra bones under the joint they are sewn to.
      if(!bones[i].name.includes(' · '))return follow(bones[i],-boneInverses[i].elements[13]);
      const parent=bones.indexOf(bones[i].parent as Bone);
      return parent<0?undefined:resolve(parent);
    };
    for(let i=0;i<bones.length;i++)list.push(resolve(i));
    return {skeleton,list,update:undefined as (()=>void)|undefined};
  });
  const world=new Matrix4(),undo=new Matrix4(),m=new Matrix4(),step=new Matrix4(),bone=new Matrix4();
  const at=v(),to=v(),scale=v(),from=new Quaternion(),turn=new Quaternion(),one=v(1,1,1);

  function deform({a,b,t,bulk}:NonNullable<Follow>){
    const p=parts[a],q=parts[b];
    at.copy(p.at).lerp(q.at,t);to.copy(p.to).lerp(q.to,t);
    from.copy(p.from).slerp(q.from,t);turn.copy(p.turn).slerp(q.turn,t);
    scale.copy(p.scale).lerp(q.scale,t);
    scale.x=1+(scale.x-1)*bulk;scale.z=1+(scale.z-1)*bulk;
    m.compose(to,turn,scale);
    return m.multiply(step.compose(at,from,one).invert());
  }
  let active=false;
  return {
    parts,
    show(){
      // The portrait hangs from the head joint, outside the body skeleton.
      const h=parts[Joint.Head];
      head.position.copy(h.to).sub(h.at).applyQuaternion(from.copy(h.from).invert())
        .add(at.copy(seat).multiply(h.scale));
      head.scale.copy(size).multiply(h.scale);
      if(active)return;
      active=true;
      for(const track of tracks){
        const {skeleton,list}=track;
        const own=Object.hasOwn(skeleton,'update')?skeleton.update:undefined;
        const base=skeleton.update;
        track.update=own;
        skeleton.update=()=>{
          base.call(skeleton);
          world.copy(model.group.matrixWorld);undo.copy(world).invert();
          const out=skeleton.boneMatrices!;
          for(let i=0;i<list.length;i++){
            const f=list[i];
            if(!f)continue;
            bone.fromArray(out,i*16).premultiply(undo).premultiply(deform(f)).premultiply(world).toArray(out,i*16);
          }
        };
      }
    },
    hide(){
      if(!active)return;
      active=false;
      head.position.copy(seat);head.scale.copy(size);
      for(const {skeleton,update} of tracks){
        if(update)skeleton.update=update;
        else delete (skeleton as {update?:()=>void}).update;
      }
    },
  };
}
type Rig=ReturnType<typeof createRig>;

const inv=new Quaternion(),delta=new Quaternion();
const local=v(),line=v(),pole=v(),elbow=v(),before=v(),after=v();
function carry(p:Part,parent:Part,at:Vector3){
  p.at.copy(at);
  p.to.copy(at).sub(parent.at).applyQuaternion(inv.copy(parent.from).invert())
    .multiply(parent.scale).applyQuaternion(parent.from).add(parent.to);
}
function aim(p:Part,rotation:Quaternion,end:Vector3,newEnd:Vector3){
  p.from.copy(rotation);
  before.copy(end).sub(p.at).normalize();after.copy(newEnd).sub(p.to).normalize();
  p.turn.copy(rotation).premultiply(delta.setFromUnitVectors(before,after));
}

// Width follows height at first, then levels off. Tier III is as broad as an
// athlete of that stature, not inflated in proportion to the stretched trunk.
const girth=(amount:number)=>amount/(1+.9*amount);
// amount is the added fraction of trunk length, pump the matching width.
function build(rig:Rig,{b}:GearActor,frame:Frame,amount:number,pump:number) {
  const {pose}=frame,{parts}=rig,length=1+amount,small=1+amount*headShare;
  for(let j=Joint.Hip;j<=Joint.Head;j++){
    parts[j].from.copy(pose[j].rotation);parts[j].turn.copy(pose[j].rotation);
  }
  const hip=parts[Joint.Hip],spine=parts[Joint.Spine],chest=parts[Joint.Chest];
  const neck=parts[Joint.Neck],head=parts[Joint.Head];
  hip.at.copy(pose[Joint.Hip].at);hip.to.copy(hip.at);hip.scale.set(1,1,1);
  spine.scale.set(1+pump*.66,length,1+pump*.6);
  chest.scale.set(1+pump*1.12,length,1+pump*.92);
  neck.scale.set(1+pump*.8,small,1+pump*.7);
  head.scale.setScalar(small);

  // Keep the back where the defender leans on it. Grow into the open space
  // in front, except for the room a protected ball already occupies.
  let forward=pump*.92*4.7*b.build;
  local.copy(frame.ball).sub(frame.origin).sub(pose[Joint.Chest].at)
    .applyQuaternion(inv.copy(pose[Joint.Chest].rotation).invert());
  const r=gameBallRadius/b.unit,front=5.6*b.build*chest.scale.z;
  const near=smooth((b.shoulder*1.2+r-Math.abs(local.x))/5)*smooth((local.z-2)/4)*
    smooth((local.y+27)/6)*smooth((24-local.y)/6);
  forward=mix(forward,clamp(local.z-r-front,-forward,forward),near);

  spine.at.copy(pose[Joint.Spine].at);
  spine.to.copy(spine.at).sub(hip.at).multiplyScalar(length).add(hip.to)
    .add(local.set(0,0,forward*.5).applyQuaternion(spine.from));
  chest.at.copy(pose[Joint.Chest].at);
  chest.to.copy(chest.at).sub(spine.at).multiplyScalar(length).add(spine.to)
    .add(local.set(0,0,forward*.5).applyQuaternion(chest.from));
  neck.at.copy(pose[Joint.Neck].at);
  neck.to.copy(neck.at).sub(chest.at).multiplyScalar(length).add(chest.to);
  head.at.copy(pose[Joint.Head].at);
  head.to.copy(head.at).sub(neck.at).multiplyScalar(small).add(neck.to);

  for(const side of sides){
    const j=armJoint(side),upper=parts[j],fore=parts[j+1];
    const hinge=pose[j+1].at,wrist=pose[j+2].at;
    carry(upper,chest,pose[j].at);
    const a=hinge.distanceTo(upper.at),c=wrist.distanceTo(hinge);
    line.copy(wrist).sub(upper.to);
    const d=Math.max(.001,line.length());line.divideScalar(d);
    // The wrist is a fixed contact. Lengthen the sleeve to reach it from
    // the raised shoulder and bend at the same side of the arm.
    const reach=Math.max(1+.62*amount,d/(.999*(a+c)));
    const A=a*reach,C=c*reach,run=clamp((A*A-C*C+d*d)/(2*d),-A,A);
    // Lead the elbow out and forward, clear of the broader chest.
    pole.copy(hinge).sub(upper.at).addScaledVector(local.set(side,-.3,.3)
      .applyQuaternion(chest.from),amount*14);
    pole.addScaledVector(line,-pole.dot(line));
    if(pole.lengthSq()<1e-7)pole.set(0,-1,0).addScaledVector(line,line.y);
    elbow.copy(upper.to).addScaledVector(line,run)
      .addScaledVector(pole.normalize(),Math.sqrt(Math.max(0,A*A-run*run)));
    aim(upper,pose[j].rotation,hinge,elbow);
    fore.at.copy(hinge);fore.to.copy(elbow);
    aim(fore,pose[j+1].rotation,wrist,wrist);
    upper.scale.set(1+pump,reach,1+pump);
    fore.scale.set(1+pump,elbow.distanceTo(wrist)/Math.max(.001,c),1+pump);
  }
}

function display(frame:Frame,parts:Part[]):Frame {
  const pose=frame.pose.map(p=>({at:p.at.clone(),rotation:p.rotation.clone()}));
  for(const j of [Joint.Spine,Joint.Chest,Joint.Neck,Joint.Head,
    Joint.RArm,Joint.RFore,Joint.LArm,Joint.LFore]){
    pose[j].at.copy(parts[j].to);pose[j].rotation.copy(parts[j].turn);
  }
  return {...frame,origin:frame.origin.clone(),pose};
}

type Hold={serial:number;from:number;level:number;held:number;flex:number};
export function createGearGrowth() {
  const rigs=new Map<GearActor['model'],Rig>(),holds=new Map<GearActor['model'],Hold>();
  const air=createGrowthAir();
  // Call for every actor before model.apply, including without a cue. Apply
  // the original frame. The returned copy only locates the drawn head.
  function paint(actor:GearActor,cues:readonly GearCue[],reduced:boolean):Frame|undefined {
    const {model,frame,floor,b}=actor;
    let cue:GearCue|undefined;
    for(const c of cues)if(c.id==='highRise'&&c.phase==='post'&&c.slot===floor.index&&c.tier>0&&
      c.age>=0&&c.duration>c.age&&(!cue||c.serial>cue.serial))cue=c;
    if(!cue||!frame){
      rigs.get(model)?.hide();
      air.hide(model);
      holds.delete(model);
      return;
    }
    let hold=holds.get(model);
    // Re-entering during the exhale continues from the size on screen.
    if(hold?.serial!==cue.serial){
      hold={serial:cue.serial,from:hold?.level??0,level:0,held:hold?.flex??0,flex:0};
      holds.set(model,hold);
    }
    // An early exit must not keep inflating through its release window.
    const age=Math.min(cue.age,Math.max(0,cue.duration-releaseTicks));
    const fall=smooth((cue.duration-cue.age)/releaseTicks);
    const t=clock(age,reduced);
    hold.level=mix(hold.from,1,t)*fall;
    hold.flex=Math.max(hold.held*(1-t),flex(age,reduced));
    const inches=growthInches[Math.min(3,Math.max(1,Math.round(cue.tier)))-1];
    const full=inches*.0254/b.unit/(trunk+headShare*(nape+crown));
    const amount=full*hold.level;
    let rig=rigs.get(model);
    if(amount<1e-6){rig?.hide();air.hide(model);return;}
    if(!rig)rigs.set(model,rig=createRig(model));
    build(rig,actor,frame,amount,girth(amount)*(1+.24*hold.flex));
    rig.show();
    const shown=display(frame,rig.parts);
    air.show(actor,shown,cue.tier,cue.age,airStrength(cue.age,cue.duration-cue.age,hold.from,cue.tier,reduced));
    return shown;
  }
  function reset(){
    for(const rig of rigs.values())rig.hide();
    air.reset();
    holds.clear();
  }
  return {paint,reset,dispose(){reset();air.dispose();rigs.clear();}};
}
