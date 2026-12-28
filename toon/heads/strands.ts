import { Bone, Euler, Float32BufferAttribute, Matrix4, Mesh, Quaternion, Skeleton, SkinnedMesh,
  Uint16BufferAttribute, Vector3 } from 'three';
import { Joint } from '../mesh';
import { clamp, type Point } from './mesh';
import { smooth } from './sculpt';
import type { Pose } from '../rig';

type Control=[name:string,position:Point,parent?:number];
export type Impulse=readonly [lateral:number,lift:number,forward:number,yaw:number];
export interface Air {near:Impulse;far:Impulse;pace?:number;plait?:number;fan?:Point;sweep?:Point}
const still:Impulse=[0,0,0,0];

// A loose end is still travelling when the tie changes direction.
// Extend the delay between springs, tapering at the travel limit.
// Both inputs come from the same tick, also during a replay seek.
function trail(near:number,far:number){
  return far+.23*(far-near)*(1-far*far);
}

// An unloaded tassel can travel on a gentle cut. Compress hard checks
// progressively so the same response stays bounded on a landing.
function toss(v:number){
  return 1.8*v/Math.sqrt(1+2.24*v*v);
}
export type Mount='fringe'|'crest'|'curl'|'temple'|'nape'|'plait'|'fall'|'backBraid'|'bob'|'pony'|'drape'|'ribbon'|'halo'|'crop'|'tufts';
export type Motion={
  time:number; pace:number; yaw:number; height:number; headPitch:number; headYaw:number;
  sway:number; bounce:number; pose?:Pose; air?:Air;
};
type Weight=[index:number,weight:number];
interface Chain {
  controls:Control[];
  influences:(x:number,y:number,z:number)=>Weight[];
  pose:(joints:Bone[],motion:Motion)=>void;
}

export function hairMotion(pivot:Bone, movement:number, side:number, time:number, pace:number, yaw:number,
  height:number, headRelativeYaw:number, headRelativePitch:number, pose?:Pose, air?:Air):Motion {
  const sway=Math.sin(time*10.8+side*1.3);
  const bounce=Math.sin(time*17.4+side*.65);
  // Keep the root at the scalp as the gaze rotates away from the chest.
  // A braid draped in front has to clear its own turning shoulder.
  const long=movement<0 ? .83 : clamp((movement-.47)*1.7);
  const chestYaw=clamp(headRelativeYaw,-1.35,1.35);
  const shoulder=movement<0 ? .34*side*Math.sin(chestYaw) : 0;
  pivot.rotation.set(
    movement*(pace*(.22+.052*bounce)+.071*height+.015*Math.sin(time*3.14))
      - long*clamp(headRelativePitch,-.83,.83)-shoulder,
    movement*(-.26*yaw+.028*pace*sway)-long*chestYaw,
    movement*(.088*pace*sway+.069*yaw+.025*side*pace),'YXZ');
  return {time,pace,yaw,height,sway,bounce,headPitch:clamp(headRelativePitch,-.83,.83),headYaw:chestYaw,pose,air};
}

function attach(chain:Chain,pivot:Bone) {
  const joints:Bone[]=[];
  chain.controls.forEach(([name,p,source],i)=>{
    const parent=source??i-1;
    const joint=i===0?pivot:new Bone();
    joint.position.fromArray(p);
    joint.name=name;
    if(i!==0) {
      const rest=chain.controls[parent][1];
      joint.position.x-=rest[0];
      joint.position.y-=rest[1];
      joint.position.z-=rest[2];
      joints[parent].add(joint);
    }
    joints.push(joint);
  });
  return joints;
}

// A long weave continues well below the short gold tie. Divide the
// actual drop at the middle of the brush, in positive shoulder space
// (the right-side mount reflects this whole chain). Short tassels keep
// their original six links, including the one used by bakePlait.
function brushLink(mesh:Mesh) {
  const points=mesh.geometry.getAttribute('position');
  let lowest=0;
  for(let i=0;i<points.count;i++)lowest=Math.min(lowest,points.getY(i));
  const drop=-24.51-lowest;
  if(drop<8)return;
  const span=.46*drop,y=-24.51-span;
  let x=0,z=0,count=0;
  for(let i=0;i<points.count;i++){
    if(Math.abs(points.getY(i)-y)>1.1)continue;
    x+=Math.abs(points.getX(i));z+=points.getZ(i);count++;
  }
  const position:Point=[count?x/count:5.45,y,count?z/count:6.95];
  const parent=new Quaternion(),inverse=new Quaternion(),angle=new Quaternion();
  const down=new Vector3(),guide=new Vector3();
  const load=smooth(8,19,drop);

  // Lean progressively toward gravity. Do this in the parent space of
  // each link, so an elbow clearing the collar cannot throw the entire
  // brush sideways. Let the ends follow the slower of the two springs.
  function follow(joints:Bone[],pose:Pose|undefined,air:Air|undefined,
                  activity:number,time:number,cross:number,kick:number){
    joints[6].quaternion.identity();
    const [x,y,z,spin]=air?.near??still;
    const [u,v,w,twist]=air?.far??still;
    const energy=activity*activity+x*x+y*y+z*z+spin*spin+u*u+v*v+w*w+twist*twist;
    if(!energy)return;
    const moving=energy/(energy+.0025);
    if(pose)parent.copy(pose[Joint.Head].rotation);
    else parent.identity();
    for(let i=0;i<4;i++)parent.multiply(joints[i].quaternion);
    for(let i=4;i<=6;i++){
      const joint=joints[i],phase=time*10.8-.84*i;
      const lane=i===6?.35*cross:.17*cross+.19*u;
      const rise=i===6?.29*kick:.14*kick+.21*w;
      // A hard stop sends the two springs through zero at different
      // times. Roll into the rear limit (-.062) with no step at rest.
      const arc=.5*(rise+Math.hypot(rise,.124)-.124);
      guide.set(lane+.115*activity*Math.cos(phase),0,
        arc+activity*(.084-.095*Math.sin(phase)));
      if(pose)guide.applyQuaternion(pose[Joint.Chest].rotation);
      guide.y-=1;
      guide.normalize().applyQuaternion(inverse.copy(parent).invert());
      down.set(0,-1,0).applyQuaternion(joint.quaternion);
      const ease=i===4?.31:i===5?.57+.12*load:.78;
      guide.lerp(down,1-moving*ease).normalize();
      joint.quaternion.premultiply(angle.setFromUnitVectors(down,guide));
      parent.multiply(joint.quaternion);
    }
  }
  return {position,half:.58*span,load,follow};
}

function plait(mesh?:Mesh):Chain {
  const settlePlait=plaitFitter();
  const brush=mesh&&brushLink(mesh);
  const controls:Control[]=[
    ['Plait root',[5.69,.42,-3.21]],
    ['Plait shoulder',[6.85,-8.54,1.46]],
    ['Plait collar',[6.32,-13.17,4.99]],
    ['Plait lengths',[5.81,-17.98,6.39]],
    ['Plait gold tie',[5.61,-22.1,6.62]],
    ['Plait free ends',[5.45,-24.51,6.95]]
  ];
  if(brush)controls.push(['Plait trailing brush',brush.position]);
  return {
    controls,
    influences:(_x,y)=>{
      for(let i=1;i<controls.length;i++) {
        const at=controls[i][1][1],half=i===1?2.9:i<4?2.03:i===6&&brush?brush.half:1.1;
        if(y<at-half)continue;
        const w=smooth(at+half,at-half,y);
        return [[i-1,1-w],[i,w]];
      }
      return [[controls.length-1,1]];
    },
    pose:(joints,{time,pace,yaw,height,headPitch,headYaw,pose,air})=>{
      const bend=Math.sin(headYaw),activity=pace+.33*height;
      const [nx,ny,nz,turn]=air?.near??still;
      const [fx,fy,fz,twist]=air?.far??still;
      const dx=trail(nx,fx)-fx,dy=trail(ny,fy)-fy,dz=trail(nz,fz)-fz,dt=trail(turn,twist)-twist;
      const kickOut=toss(fz+dz+.54*(fy+dy));
      const cross=toss(fx+dx+.46*(twist+dt));
      for(let i=1;i<=5;i++) {
        const phase=time*10.8-i*.58,tip=i/5;
        const loose=tip*tip;
        const free=smooth(2,5,i)*(brush?.79-.19*brush.load:1);
        const lift=(.009+.031*tip)*Math.sin(phase*1.57)*activity;
        const swing=nx+(fx-nx)*tip+dx*loose;
        const kick=ny+(fy-ny)*tip+dy*loose;
        const drag=nz+(fz-nz)*tip+dz*loose;
        const spin=turn+(twist-turn)*tip+dt*loose;
        const load=i===1?-.094*bend-.084*headPitch:i===2?.103*bend:i===3?.127*bend:0;
        const flick=free*(.108*cross+.102*activity*Math.cos(phase-.41));
        const rise=free*(.113*Math.max(0,kickOut)+.059*Math.abs(cross)+.042*activity*(1-Math.sin(phase*1.57)));
        joints[i].rotation.set(load+lift-(i===1?.041*activity:0)-(.058+.025*loose)*drag-(.062+.024*loose)*kick-rise,
          -.031*yaw+tip*.079*activity*Math.sin(phase)+.004*Math.sin(time*3.1-i*.57)+(.077+.048*loose)*spin,
          tip*(.057*activity*Math.cos(phase)+.066*yaw)+(i===1?.034*bend:0)+(.083+.042*loose)*swing+flick,'YXZ');
      }
      if(pose)settlePlait(joints,pose,air);
      brush?.follow(joints,pose,air,activity,time,cross,kickOut);
    }
  };
}

function bangs(dani:boolean):Chain {
  const root:Point=dani?[0,2.71,4.83]:[-1.28,5.91,3.41];
  const pivot=dani?3.93:3.78;
  const controls:Control[]=[['Fringe part',root],['Fringe centre',[-.72,.64,5.58],0],
    ['Fringe R',[-pivot,.89,4.42],0],['Fringe L',[pivot,.89,4.42],0]];
  if(dani)controls.push(['Cheek wisp R',[-4.27,-2.21,3.42],0],['Cheek wisp L',[4.27,-2.21,3.42],0]);
  return {
    controls,
    influences:(x,y)=>{
      const layer=smooth(dani?2.9:5.4,-1.25,y);
      const loose=Math.max(layer,smooth(4.37,7.03,Math.abs(x)));
      const wing=smooth(1.05,3.8,Math.abs(x));
      const wisp=dani?smooth(-.24,-1.89,y)*wing:0;
      if(wisp>0)return [[0,1-loose],[1,loose*(1-wing)],[x<0?2:3,loose*(wing-wisp)],[x<0?4:5,loose*wisp]];
      return [[0,1-loose],[1,loose*(1-wing)],[x<0?2:3,loose*wing]];
    },
    pose:([root,point,right,left,wispR,wispL],{pace,sway,yaw,air})=>{
      const [nx,ny,nz,spin]=air?.near??still;
      const [fx,fy,fz,drag]=air?.far??still;
      root.rotation.set(-.027*nz,.023*spin,.019*nx,'YXZ');
      point.rotation.set(-.093*fz-.067*fy-.038*pace,.043*drag,.059*fx+.017*yaw,'YXZ');
      for(const side of [-1,1]){
        const wing=side===1?left:right;
        wing.rotation.set(-.042*ny-.051*fz,.06*drag-.054*side*nz,
          .109*side*ny+.083*side*fy+.056*fx+.03*pace*sway,'YXZ');
        const wisp=side===1?wispL:wispR;
        if(wisp)wisp.rotation.set(-.061*fy-.069*trail(nz,fz),.074*trail(spin,drag),
          .073*trail(nx,fx)+.037*side*fy,'YXZ');
      }
    }
  };
}

// Symmetric short hair. Hold the scalp and band, flex the outer coils
// and let exposed ends below a cap trail farther than a fitted crop.
function crown(kind:'halo'|'crop'|'tufts'):Chain {
  const trailing=kind==='tufts';
  const flex=kind==='crop'?.55:trailing?1.33:1.18;
  return {
    controls:[['Crown seat',[0,1,-.6]],['Crown shell',[0,1,-.6]]],
    influences:(x,y,z)=>{
      const radius=Math.hypot(x,(y-1)*.92,(z+.6)*.82);
      const t=trailing?smooth(.26,-4.42,y):smooth(4.95,7.74,radius)
        *(smooth(1.95,5.34,y)+smooth(.45,-3.2,y));
      return [[0,1-t],[1,t]];
    },
    pose:([,shell],{pace,yaw,air,sway,bounce})=>{
      // Baked impulses are damped. Sample absolutely for seeks and redraws.
      const [x,y,z,twist]=air?.near??still;
      const [tx,ty,tz,drag]=air?.far??still;
      const lift=trailing?-1:1;
      shell.position.set(flex*(.09*x+.055*tx+.043*pace*sway),
        flex*(.13*y+.084*ty+.062*pace*bounce),flex*(.094*z+.065*tz-.068*pace));
      shell.rotation.set(lift*flex*(.014*z+.009*tz-.009*pace),
        flex*(.023*twist+.019*drag-.026*yaw),
        -lift*flex*(.013*x+.009*tx+.007*pace*sway),'YXZ');
    }
  };
}

function tuft():Chain {
  return {
    controls:[['Crown tuft',[-1.34,6.61,2.36]],['Crown return',[-5.23,7.33,3.04]]],
    influences:(x)=>{
      const t=smooth(-3.1,-7.1,x);
      return [[0,1-t],[1,t]];
    },
    pose:([base,end],{time,pace,yaw,air})=>{
      const [nx,ny,nz,spin]=air?.near??still;
      const [fx,fy,fz,drag]=air?.far??still;
      base.rotation.set(.03*nz,.053*spin+.046*nz,-.127*ny+.04*pace*Math.sin(time*16),'YXZ');
      end.rotation.set(.105*trail(nx,fx),.149*trail(spin,drag)+.112*fz+.047*yaw,
        -.214*trail(ny,fy)+.056*nx,'YXZ');
    }
  };
}

/** Solve the suspended braid in chest space. Keep the full rest length of
 *  each section and transfer the uncorrected roll onto the new tangent. */
function plaitFitter(){
  const inverse=new Quaternion(),parent=new Quaternion(),fittedParent=new Quaternion();
  const q=new Quaternion(),fitted=new Quaternion(),aimRotation=new Quaternion(),look=new Euler();
  const shoulder=new Vector3(),elbow=new Vector3(),upper=new Vector3(),p=new Vector3();
  const v=new Vector3(),aim=new Vector3(),arm=new Vector3(),target=new Vector3();
  const bendAxis=new Vector3(),offset=new Vector3();
  // The first two links pass the shoulder. Give the released braid its
  // lateral throw and delayed lift mostly below that support.
  const spans=[
    [6.15,1.83,3.03,0,.15,.24,.37],
    [5.78,2.38,6.54,.14,.35,.2,.62],
    [5.32,1.46,7.62,.5,.6,.34,.78],
    [5.15,.82,7.94,.44,.88,.68,.95],
    [5.11,.32,7.99,.38,.95,.82,1]
  ];
  return (joints:Bone[],pose:Pose,air?:Air)=>{
    const chest=pose[Joint.Chest],head=pose[Joint.Head];
    inverse.copy(chest.rotation).invert();
    shoulder.subVectors(pose[Joint.LArm].at,chest.at).applyQuaternion(inverse);
    elbow.subVectors(pose[Joint.LFore].at,chest.at).applyQuaternion(inverse);
    upper.subVectors(elbow,shoulder);
    const lengthSq=Math.max(1e-8,upper.lengthSq());
    parent.copy(inverse).multiply(head.rotation);
    fittedParent.copy(parent);
    look.setFromQuaternion(parent,'YXZ');
    const sweep=smooth(.08,.47,look.y);
    const reach=smooth(4,12,elbow.z)*smooth(16,9,elbow.x)*smooth(-8,4,elbow.y);
    p.subVectors(head.at,chest.at).applyQuaternion(inverse).add(v.copy(joints[0].position).applyQuaternion(parent));
    const [nx,ny,nz,spin]=air?.near??still;
    const [fx,fy,fz,drag]=air?.far??still;
    const lateral=.28*nx+1.08*trail(nx,fx)+.56*trail(spin,drag);
    const up=.28*ny+1.32*trail(ny,fy)+1.07*trail(nz,fz);
    const tossX=1.16*toss(.68*lateral),tossZ=.94*toss(.48*up);
    const bank=smooth(.052,.133,-look.z);
    const support=Math.max(bank,smooth(.455,.585,-look.x));
    for(let i=0;i<spans.length;i++){
      if(i===3&&air?.plait)bendAxis.set(0,0,1).applyQuaternion(aimRotation.copy(fittedParent).invert());
      q.copy(parent).multiply(joints[i].quaternion);
      v.copy(joints[i+1].position).applyQuaternion(q);
      aim.addVectors(p,v);
      const [x0,reachX,z0,reachZ,influence,side,front]=spans[i];
      const x=x0-reach*reachX,z=z0+reach*reachZ;
      const free=smooth(1,4,i);
      aim.x=x+(aim.x-x)*side+(lateral*influence+tossX*free)*(1-reach*.7);
      const dz=aim.z-z+up*influence+tossZ*free;
      aim.z=z+.5*(dz+Math.sqrt(dz*dz+.23))*front;
      if(i===0){
        aim.z-=2.5*sweep*(1-reach*.9);
        aim.x-=1.56*sweep*(1-reach*.9);
      }
      const along=clamp(target.subVectors(aim,shoulder).dot(upper)/lengthSq);
      arm.copy(shoulder).addScaledVector(upper,along);
      const d=5.62**2-(arm.y-aim.y)**2-(arm.z-aim.z)**2;
      if(d>0){
        const over=aim.x-arm.x+Math.sqrt(d);
        aim.x-=.5*(over+Math.sqrt(over*over+.12))*smooth(0,5,d);
      }
      const tangent=aim.sub(p).normalize();
      q.premultiply(aimRotation.setFromUnitVectors(v.normalize(),tangent));
      v.copy(joints[i+1].position).applyQuaternion(q);
      // Settle the loaded section locally, then return the original length
      // and swing over the next two links. No state carries between frames.
      fitted.copy(q);
      if(support>0&&i<=2){
        if(i===0){
          const back=smooth(.59,.9,look.y)*bank;
          target.copy(v);
          target.z+=2.12*smooth(11.55,9.23,p.y+v.y)*support-1.4*back;
          target.x+=(.32*support+1.6*back)*sweep;
          offset.setScalar(0);
        }else target.copy(v).sub(offset);
        target.setLength(v.length());
        offset.add(target).sub(v);
        fitted.premultiply(aimRotation.setFromUnitVectors(tangent,target.normalize()));
      }
      joints[i].quaternion.copy(fittedParent).invert().multiply(fitted);
      p.add(v);
      parent.copy(q);
      fittedParent.copy(fitted);
    }
    if(air?.plait)joints[3].quaternion.premultiply(aimRotation.setFromAxisAngle(bendAxis,-air.plait));
  };
}

type RecordedPose={pose:Pose;speed:number;turn:number;lift:number;inertia:{hair:Air}};

/** Measure the dressed tassel against the thigh before the take starts.
 *  Preload the loose length on approach, then ease it back more slowly.
 *  Scrubbing and replay speed never change the cloth or the collision. */
export function bakePlait(samples:readonly RecordedPose[],hz:number) {
  const chain=plait(),joints=attach(chain,new Bone());
  const bend=new Float32Array(samples.length);
  const fan:Point[]=[],sweep:Point[]=[];
  const before=Math.ceil(.15*hz),after=Math.ceil(.2*hz);
  for(const [i,{pose,speed,turn,lift,inertia}] of samples.entries()){
    const chest=pose[Joint.Chest],head=pose[Joint.Head];
    const inv=chest.rotation.clone().invert(),q=inv.clone().multiply(head.rotation);
    const look=new Euler().setFromQuaternion(q,'YXZ');
    const elbow=pose[Joint.RFore].at.clone().sub(chest.at).applyQuaternion(inv);
    // The loose ends ride up against the collar when the neck rolls.
    const brace=smooth(.057,.149,-look.z*Math.sin(look.y));
    sweep.push([.173*smooth(.455,.62,-look.x)+.23*brace,
      1.19*look.z*brace,smooth(.075,.18,-look.z)*smooth(.2,.52,look.y)]);
    fan.push(fanAngles(-Math.sin(clamp(look.y,-1.35,1.35)),armRise(elbow.y)));
    const air={near:inertia.hair.near,far:inertia.hair.far};
    chain.pose(joints,hairMotion(joints[0],-.31,1,i/hz,clamp(speed),clamp(turn/5,-1,1),
      clamp(lift,0,1.5),look.y,look.x,pose,air));
    const tip=new Vector3(-.39,-4.71,-.25);
    for(let j=joints.length-1;j>=0;j--)tip.applyQuaternion(joints[j].quaternion).add(joints[j].position);
    const hip=pose[Joint.LThigh].at;
    tip.applyQuaternion(q).add(head.at.clone().sub(hip).applyQuaternion(inv));
    const leg=pose[Joint.LShin].at.clone().sub(hip).applyQuaternion(inv);
    const along=clamp(tip.dot(leg)/leg.lengthSq());
    const gap=tip.addScaledVector(leg,-along).length();
    const amount=.416*smooth(5.6,2.25,gap);
    if(amount===0)continue;
    for(let j=Math.max(0,i-before);j<=Math.min(i+after,bend.length-1);j++) {
      const gain=smooth(j<i?before:after,0,Math.abs(j-i));
      bend[j]=Math.max(bend[j],amount*gain);
    }
  }
  // Ramp the unfurling through a turn. The weights must ease too, since
  // a smooth head turn can cross the entire fold in four display samples.
  const window=Math.ceil(.102*hz);
  samples.forEach(({inertia},i)=>{
    const angles:Point=[0,0,0],pressure:Point=[0,0,0];
    let sum=0;
    for(let k=-window;k<=window;k++){
      const v=fan[Math.max(0,Math.min(fan.length-1,i+k))],w=1+Math.cos(Math.PI*k/window);
      const contact=sweep[Math.max(0,Math.min(sweep.length-1,i+k))];
      for(let m=0;m<3;m++) {
        angles[m]+=w*v[m];
        const blend=contact[m]*w*.5;
        if(Math.abs(blend)>Math.abs(pressure[m]))pressure[m]=blend;
      }
      sum+=w;
    }
    inertia.hair.fan=[angles[0]/sum,angles[1]/sum,angles[2]/sum];
    inertia.hair.sweep=pressure;
    inertia.hair.plait=bend[i];
  });
}

/** Each detachable length owns its skin and bind pose. The root is kept
 *  in head space while all subsequent joints are local to their parent. */
export function dressHair(mesh:Mesh,pivot:Bone,dani:boolean,mount:Mount,side:number) {
  const chain=mount==='curl'?curls(side):mount==='plait'?plait(mesh):mount==='temple'?tendrils(side,mesh):
    mount==='fringe'?bangs(dani):mount==='crest'?tuft():mount==='nape'?nape():mount==='drape'?drape():
    mount==='halo'||mount==='crop'||mount==='tufts'?crown(mount):
    mount==='backBraid'?backBraid():mount==='ribbon'?ribbons():cascade(mount);
  const joints=attach(chain,pivot);
  const g=mesh.geometry,a=g.getAttribute('position');
  const indices=new Uint16Array(a.count*4),weights=new Float32Array(a.count*4);
  for(let j=0;j<a.count;j++) {
    const data=chain.influences(a.getX(j),a.getY(j),a.getZ(j));
    data.forEach(([bone,w],k)=>{
      indices[j*4+k]=bone;
      weights[j*4+k]=w;
    });
  }
  g.setAttribute('skinIndex',new Uint16BufferAttribute(indices,4));
  g.setAttribute('skinWeight',new Float32BufferAttribute(weights,4));
  pivot.updateMatrixWorld(true);
  const skeleton=new Skeleton(joints);
  const skin=new SkinnedMesh(g,mesh.material);
  skin.bind(skeleton,new Matrix4());
  skin.name=pivot.name+' • lengths';
  skin.frustumCulled=false;
  return {skin,joints,pose:(motion:Motion)=>chain.pose(joints,motion)};
}

function armRise(y:number){return smooth(0,3.75,y)*smooth(-3.5,14.5,y);}
function fanAngles(t:number,raised:number):Point {
  return [smooth(.152,.463,t),smooth(.03+.076*raised,.235+.235*raised,t),
    smooth(.042+.084*raised,.211+.206*raised,t)];
}
function tendrils(side:number,mesh:Mesh):Chain {
  const s=side<0?'R':'L';
  // A short cheek curl can finish above the first swinging length. It
  // still has depth over the cheek, so let it twist at its temple pin.
  const points=mesh.geometry.getAttribute('position');
  let lowest=Infinity;
  for(let i=0;i<points.count&&lowest>-3.71;i++)lowest=Math.min(lowest,points.getY(i));
  const short=smooth(-3.71,-3.4,lowest);
  const position=new Vector3(),inverse=new Quaternion();
  const controls:Control[]=[['Temple '+s,[side*4.45,-2.65,2.33]],['Temple tip '+s,[side*4.16,-5.28,2.39]]];
  if(side<0)controls.push(['Temple fan R',[-6.18,-3.24,-.32],1]);
  return {
    controls,
    influences:(x,y)=>{
      let w=smooth(-3.71,-7.62,y);
      if(side>0)return [[0,1-w],[1,w]];
      // Keep the fine cheek strand curved when its end folds near the ear.
      w+=(smooth(-2.15,-9.46,y)-w)*smooth(-5.52,-4.78,x);
      const sweep=Math.max(smooth(-4.79,-5.65,x),smooth(-11.75,-13.12,y));
      return [[0,1-w],[1,w*(1-sweep)],[2,w*sweep]];
    },
    pose:([base,end,sweep],{pace,yaw,headPitch,headYaw,sway,bounce,air,pose})=>{
      const t=side*Math.sin(headYaw);
      // Keep the plait-side temple lock falling in front of its own shoulder.
      // The three unbraided lengths on the right tuck closer to the ear
      // during a turn. Their outer points also lift over a raised sleeve.
      const settle=side>0?smooth(.075,.57,t):0;
      let guard=0,raised=0;
      const carry=side>0?air?.sweep?.[2]??0:0;
      if(pose){
        const chest=pose[Joint.Chest],joint=pose[side<0?Joint.RFore:Joint.LFore];
        const elbow=position.subVectors(joint.at,chest.at).applyQuaternion(inverse.copy(chest.rotation).invert());
        // The fan eases off the sleeve over a longer arc than the root.
        // Below the shoulder its lower points stay clear of the jersey.
        raised=armRise(elbow.y);
        guard=smooth(1,11,elbow.y)*smooth(17,10,Math.abs(elbow.x));
      }
      // Wrap the loose side around the jaw as the head turns. The elbow
      // influences the lower fold separately, so lifting the arm cannot
      // abruptly release the hair near the cheek.
      const [wrap,tuck,fold]=side<0?air?.fan??fanAngles(t,raised):still;
      const [nx,,nz,spin]=air?.near??still;
      const [fx,,fz,drag]=air?.far??still;
      if(sweep) {
        // Let the strands slide off a lifted sleeve over a wider arc.
        sweep.rotation.set(.136*wrap+.244*tuck-.036*guard,0,(.683-.064*tuck)*guard,'YXZ');
        sweep.scale.y=1-.238*tuck-.051*wrap;
      }
      const flick=short*(.043*pace*bounce+.029*trail(spin,drag));
      base.rotation.set(.303*wrap+.19*settle-.09-.34*headPitch-.11*t-.045*nz,.04*yaw+flick,
        -.046*carry+.027*pace*sway+.047*nx-.052*side*guard,'YXZ');
      end.scale.y=1-.154*fold-.281*wrap;
      end.rotation.set((.745-.17*smooth(.31,.43,t)*smooth(.076,.171,-headPitch))*wrap+.42*settle+.491*fold-.107-.251*headPitch-.63*t-.073*pace-.189*trail(nz,fz),
        -.152*headYaw+.12*trail(spin,drag),.038*pace*sway+.158*trail(nx,fx)-.178*side*guard,'YXZ');
    }
  };
}

function nape():Chain {
  return {
    controls:[['Nape',[-.15,.62,-3.3]],['Nape tips',[.01,-5.64,-5.31]],['Ear flyaway L',[5.31,-.73,-1.21],0],
      ['Ear flyaway R',[-5.34,-2.98,-2.01],1]],
    influences:(x,y,z)=>{
      const w=smooth(-2.73,-8.63,y);
      // The high left return folds from the root. The lower right lock
      // keeps the moving nape as its parent to follow an elevated shoulder.
      const side=smooth(4.79,6.34,x)*smooth(-6.6,-3.6,y)*smooth(-3.48,-2.13,z);
      const wing=smooth(-5.49,-7.04,x)*smooth(-3.1,-5.9,y)*smooth(-3.3,-1.63,z);
      const mass=1-side-wing;
      return [[0,(1-w)*(1-side)],[1,w*mass],[2,side],[3,w*wing]];
    },
    pose:([root,tips,ear,wing],{time,pace,yaw,height,headPitch,headYaw,air})=>{
      const [nx,ny,,spin]=air?.near??still;
      const [fx,fy,,drag]=air?.far??still;
      if(air?.sweep) {
        root.rotation.z-=air.sweep[1];
        root.rotation.x+=air.sweep[0];
      }
      wing.rotation.y=-.865*smooth(.193,.472,-headYaw);
      root.rotation.y-=.156*smooth(.55,.8,-headYaw);
      ear.rotation.y=1.47*smooth(.2,.81,headYaw);
      root.rotation.x+=-.46*headPitch+.047*ny+.061;
      root.rotation.y+=-.29*headYaw+.05*spin;
      tips.rotation.set(.151*pace+.082*height-.51*headPitch+.045*pace*Math.sin(time*15.6)+.154*trail(ny,fy),
        -.16*yaw-.55*headYaw+.187*trail(spin,drag),.082*pace*Math.sin(time*10.6)+.081*yaw+.158*trail(nx,fx),'YXZ');
    }
  };
}

function curls(side:number):Chain {
  const s=side<0?'R':'L';
  const near=new Vector3(),far=new Vector3();
  const relative=new Quaternion(),angles=new Euler();
  return {
    controls:[
      ['Curl tie '+s,[4.68*side,.83,-3.91]],
      ['Upper roll '+s,[5.56*side,3.37,-3.74],0],
      ['Lower roll '+s,[6.57*side,-1.17,-4.13],0],
      ['Outer hooks '+s,[9.11*side,-1.45,-4.02],2]
    ],
    influences:(x,y,z)=>{
      const reach=clamp(Math.hypot(Math.abs(x)-4.68,y-.83,z+3.91)/5.58);
      const lower=smooth(3.88,-1.24,y),outer=smooth(7.59,12.16,Math.abs(x));
      return [[0,1-reach],[1,reach*(1-lower)],[2,reach*lower*(1-outer)],[3,reach*lower*outer]];
    },
    pose:([root,high,low,tips],{time,pace,yaw,height,bounce,sway,headPitch,headYaw,pose,air})=>{
      if(air) {
        near.fromArray(air.near);
        far.fromArray(air.far);
      } else {
        near.setScalar(0);
        far.setScalar(0);
      }
      if(pose){
        const q=relative.copy(pose[Joint.Chest].rotation).invert().multiply(pose[Joint.Head].rotation);
        const roll=angles.setFromQuaternion(q,'YXZ').z;
        q.invert();
        near.applyQuaternion(q);
        far.applyQuaternion(q);
        root.rotation.z-=.82*roll;
        root.rotation.x-=.74*headPitch;
        root.rotation.y-=.24*headYaw;
      }
      const carry=Math.sin(time*11.31+side*.31-.9);
      const spin=air?.near[3]??0,drag=air?.far[3]??0;
      const {x:nx,y:ny,z:nz}=near,{x:fx,y:fy,z:fz}=far;
      // Keep the fastened section fixed while the lower puff follows the
      // turn later than the tight upper roll. The outer hooks trail again.
      // Rebuild from bind space on each sample, including a replay seek.
      high.position.set(.88*side+.47*nx,2.54+.52*ny+.13*fy,.17+.3*nz);
      low.position.set(1.89*side+.94*fx+.24*nx,-2+.77*fy+.43*ny,-.22+.75*fz);
      tips.position.set(2.54*side+.32*trail(nx,fx),-.28+.37*trail(ny,fy),.11+.29*trail(nz,fz));
      low.scale.set(1-.019*ny,1+.035*ny,1-.016*ny);
      root.rotation.z+=.111*side*ny+.047*nx;
      root.rotation.y+=.091*spin-.065*side*nz;
      high.rotation.set(.066*pace*bounce+.035*height+.127*nz,-.068*yaw+.093*spin,
        .035*side*pace*sway-.124*nx+.094*side*ny,'YXZ');
      low.rotation.set(.052*pace*carry+.107*height-.127*fz+.137*fy,-.125*yaw+.155*drag,
        .064*pace*sway+.044*side*height+.157*fx+.122*side*fy,'YXZ');
      tips.rotation.set(.126*pace*carry-.18*trail(nz,fz),-.149*yaw-.03*height+.19*trail(spin,drag),
        .108*pace*carry+.064*side*height+.134*trail(nx,fx)+.176*side*trail(ny,fy),'YXZ');
    }
  };
}

// A gathered ponytail swings around a high knot. Loose lengths are rooted
// under the back of the head. Only the tips of the short bob follow the turn.
// The folded tails start inside one knot. Keep the first row fixed and
// let each free end follow its own curve without splitting the draw call.
function ribbons():Chain {
  const controls:Control[]=[['Bow',[0,0,-6.74]]];
  for(const s of [-1,1]){
    controls.push(['Ribbon tie',[s*1.24,-2.33,-7.91],0],
      ['Ribbon fold',[s*4.64,-8.02,-9.96]],['Ribbon hem',[s*4.93,-13.6,-12.71]]);
  }
  return {
    controls,
    influences:(x,y)=>{
      const i=x<0?1:4;
      if(y>-2.33){
        const w=smooth(-.45,-2.33,y);
        return [[0,1-w],[i,w]];
      }
      const j=y>-8.02?i:i+1;
      const w=smooth(controls[j][1][1],controls[j+1][1][1],y);
      return [[j,1-w],[j+1,w]];
    },
    pose:(joints,{time,pace,yaw,height,headPitch,headYaw,air})=>{
      joints[0].rotation.set(0,0,0);
      const [nx,ny,nz,turn]=air?.near??still;
      const [fx,fy,fz,twist]=air?.far??still;
      for(const s of [-1,1])for(let k=0;k<3;k++){
        const cross=k===0?nx:k===1?fx:trail(nx,fx);
        const lift=k===0?ny:k===1?fy:trail(ny,fy);
        const drag=k===0?nz:k===1?fz:trail(nz,fz);
        const spin=k===0?turn:k===1?twist:trail(turn,twist);
        const phase=time*10.7-.87*k+.58*s;
        const wave=pace*Math.sin(phase);
        const bend=k===0?-.48*headPitch:0;
        const follow=k===0?-.42*headYaw:0;
        const flex=.94+.26*k;
        joints[(s<0?1:4)+k].rotation.set(
          bend+.14*pace+.075*height+flex*(.105*lift-.09*drag+.085*wave),
          follow-.09*yaw+flex*(.12*spin+.075*wave),
          .07*yaw+.058*s*pace+flex*(.13*cross+.105*pace*Math.cos(phase)+.034*s*lift),'YXZ');
      }
    }
  };
}

function cascade(kind:'fall'|'bob'|'pony'):Chain {
  const bob=kind==='bob',high=kind==='pony';
  const relative=new Quaternion(),angles=new Euler();
  const rest:Point[]=bob?[[0,2.2,-1.3],[0,-1.13,-1.8],[0,-4.6,-2.83]]:
    high?[[.56,6.33,-5.49],[2.34,3.97,-10.14],[3.11,-4.31,-11.6],[1.67,-13.7,-13.89]]:
      [[0,1,-5.03],[0,-5.88,-6.38],[0,-12.37,-9.11],[0,-22.27,-12.08]];
  return {
    controls:rest.map((p,i)=>[kind+' '+i,p]),
    influences:(_x,y,z)=>{
      const level=high?y-.94*Math.max(0,-z-8.2):y;
      for(let j=1;j<rest.length;j++){
        const a=rest[j-1][1],b=rest[j][1];
        if(level<b)continue;
        const t=smooth(a,b,level);
        return [[j-1,1-t],[j,t]];
      }
      return [[rest.length-1,1]];
    },
    pose:(joints,{time,pace,yaw,height,headPitch,headYaw,pose,air})=>{
      const tie=joints[0];
      const [nx,ny,nz,spin]=air?.near??still;
      const [fx,fy,fz,drag]=air?.far??still;
      const roll=pose?angles.setFromQuaternion(relative.copy(pose[Joint.Chest].rotation).invert().multiply(pose[Joint.Head].rotation),'YXZ').z:0;
      const force=high?1.44:.91;
      tie.rotation.set(bob?0:-headPitch*.62+.12*pace,-headYaw*(bob?.05:.55),bob?0:-.73*roll,'YXZ');
      for(let i=0;i<rest.length-1;i++){
        const t=i/(rest.length-2),beat=time*10.67-.74*i;
        const lift=t===1?trail(ny,fy):ny+(fy-ny)*t;
        const pull=t===1?trail(nz,fz):nz+(fz-nz)*t;
        const cross=t===1?trail(nx,fx):nx+(fx-nx)*t;
        const twist=t===1?trail(spin,drag):spin+(drag-spin)*t;
        if(bob){
          // Short lengths need more angular travel below the ears. Keep
          // the crown fitted and delay the feathered ends by one fold.
          joints[i+1].rotation.set(.05*pace+.082*pace*Math.sin(beat*1.39)+.061*height+.101*lift-.078*pull,
            .116*twist-.094*yaw+.071*pace*Math.sin(beat),
            .131*cross+.096*pace*Math.cos(beat)+.062*yaw,'YXZ');
          continue;
        }
        const rocking=.048*pace*Math.sin(beat*1.39)+.057*height+.069*lift-.058*pull;
        const back=i===0?-.28*headPitch+.073*pace:.047*pace;
        joints[i+1].rotation.set(back+force*rocking,force*(.077*twist-.057*yaw+.031*pace*Math.sin(beat)),
          force*(.097*cross+.037*pace*Math.cos(beat)+.036*yaw),'YXZ');
      }
    }
  };
}

// A rear braid that reaches the thighs has two distinct free lengths
// below the jacket. Let the heavy weave bend through the last crossings.
// The clasp stays rigid and only the lighter brush turns underneath it.
function backBraid():Chain {
  const base=cascade('fall');
  const controls:Control[]=[...base.controls,
    ['Lower weave',[-3.32,-36.47,-13.29]],['Brush',[-3.31,-48.28,-12.64]]];
  const parent=new Quaternion(),gravity=new Vector3();
  return {
    controls,
    influences:(x,y,z)=>{
      if(y>=-28)return base.influences(x,y,z);
      if(y>=-48.28){
        const w=smooth(-28,-44.5,y);
        return [[3,1-w],[4,w]];
      }
      const w=smooth(-48.28,-52.4,y);
      return [[4,1-w],[5,w]];
    },
    pose:(joints,motion)=>{
      base.pose(joints,motion);
      const {air,pose,pace,yaw,time}=motion;
      const [x,y,z,spin]=air?.near??still;
      const [u,v,w,twist]=air?.far??still;
      if(pose)parent.copy(pose[Joint.Head].rotation);
      else parent.identity();
      for(let i=0;i<4;i++)parent.multiply(joints[i].quaternion);
      gravity.set(0,-1,0).applyQuaternion(parent.invert());
      const lag=toss(u-.62*x+.31*(twist-spin));
      const pitch=toss(w-.65*z-.44*(v-y));
      const step=time*10.67-2.62;
      joints[4].rotation.set(-.32*gravity.z-.11*pitch+.067*pace*(1+Math.sin(step*1.39)),
        .088*twist-.064*yaw,.39*gravity.x+.147*lag+.054*pace*Math.cos(step),'YXZ');
      joints[5].rotation.set(-.17*pitch+.117*pace*Math.sin(step*1.39-1.11),
        .136*trail(spin,twist),.218*lag+.094*pace*Math.cos(step-.82),'YXZ');
    }
  };
}

// Amara wears loose waist-length hair under the band. The tied centre
// trails the shoulder, then the lighter outside lengths catch up a beat
// later. The two wings share central weights at the nape and shelf.
function drape():Chain {
  const base=cascade('fall');
  const controls=base.controls;
  controls[0][0]='Loose lengths';
  for(const sign of [-1,1]){
    const wing=sign<0?'right':'left';
    controls.push(['Sweep '+wing,[sign*4.6,-10.1,-8.04],1],['Ribbon '+wing,[sign*6.8,-20.27,-12.5],controls.length]);
  }
  const offset=new Vector3(),inverse=new Quaternion();
  return {
    controls,
    influences:(x,y,z)=>{
      const central=base.influences(x,y,z);
      const w=smooth(2.1,7.21,Math.abs(x+.71))*smooth(-5.6,-13.48,y);
      if(!w)return central;
      const i=x<0?4:6,t=smooth(-10.1,-20.27,y);
      const chosen:Weight[]=central.map(([j,v])=>[j,v*(1-w)]);
      chosen.push([i,w*(1-t)],[i+1,w*t]);
      return chosen;
    },
    pose:(joints,motion)=>{
      const {pace,time,pose,yaw,height,air}=motion;
      const [nx,ny,nz,spin]=air?.near??still;
      const [fx,fy,fz,drag]=air?.far??still;
      const side=(joint:Joint)=>{
        if(!pose)return 0;
        inverse.copy(pose[Joint.Chest].rotation).invert();
        offset.subVectors(pose[joint].at,pose[Joint.Chest].at).applyQuaternion(inverse);
        return smooth(-3.34,-14,offset.z)*smooth(19,9,Math.abs(offset.x));
      };
      const right=side(Joint.RFore),left=side(Joint.LFore);
      const pull=Math.max(right,left);
      const [root,shoulder,mid,tip]=joints;
      base.pose(joints,motion);
      const step=time*10.7;
      root.rotation.x+=.134*pace+.104*pull-.037*nz;
      root.rotation.y-=.047*yaw;
      shoulder.rotation.x+=.134*pace+.113*pull+.022*ny;
      mid.rotation.x+=.024*pace+.036*(fy-fz);
      tip.rotation.x+=.103*fy-.094*fz+.064*pace*Math.cos(step-1.45);
      tip.rotation.z+=.125*fx+.058*pace*Math.sin(step-1.94);
      for(const s of [-1,1]){
        const i=s<0?4:6,arm=s<0?right:left;
        const gust=pace*Math.sin(step-1.046-.74*s);
        const flick=pace*Math.cos(step-2.271-.63*s);
        joints[i].rotation.set(.124*pace+.187*arm+.081*gust+.111*ny-.075*nz,
          -.095*yaw+.123*spin+.036*gust,.094*nx+s*(.126*pace+.046*gust)+.033*yaw,'YXZ');
        joints[i+1].rotation.set(.198*trail(ny,fy)-.158*trail(nz,fz)+.139*flick+.099*height,
          .225*trail(spin,drag)-.107*yaw+.082*flick,.179*trail(nx,fx)+s*(.071*pace+.148*flick),'YXZ');
      }
    }
  };
}
