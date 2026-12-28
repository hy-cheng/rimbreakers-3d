import { Bone, Euler, Float32BufferAttribute, Matrix4, Mesh, Quaternion, Skeleton, SkinnedMesh,
  Uint16BufferAttribute, Vector3 } from 'three';
import { Joint } from '../mesh';
import { clamp, type Point } from './mesh';
import { smooth } from './sculpt';
import type { Pose } from '../rig';

type Control=[name:string,position:Point,parent?:number];
export type Impulse=readonly [lateral:number,lift:number,forward:number,yaw:number];
export interface Air {near:Impulse;far:Impulse;plait?:number;fan?:Point;sweep?:Point}
export type Mount='fringe'|'crest'|'curl'|'temple'|'nape'|'plait'|'fall'|'bob'|'pony'|'drape'|'ribbon'|'halo'|'crop'|'tufts';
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

function plait():Chain {
  const controls:Control[]=[
    ['Plait root',[5.69,.42,-3.21]],
    ['Plait shoulder',[6.85,-8.54,1.46]],
    ['Plait collar',[6.32,-13.17,4.99]],
    ['Plait lengths',[5.81,-17.98,6.39]],
    ['Plait gold tie',[5.61,-22.1,6.62]],
    ['Plait free ends',[5.45,-24.51,6.95]]
  ];
  return {
    controls,
    influences:(_x,y)=>{
      for(let i=1;i<controls.length;i++) {
        const at=controls[i][1][1],half=i===1?2.9:i<4?2.03:1.1;
        if(y<at-half)continue;
        const w=smooth(at+half,at-half,y);
        return [[i-1,1-w],[i,w]];
      }
      return [[controls.length-1,1]];
    },
    pose:(joints,{time,pace,yaw,height,headPitch,headYaw,pose,air})=>{
      const bend=Math.sin(headYaw),activity=pace+.33*height;
      for(let i=1;i<joints.length;i++) {
        const phase=time*10.8-i*.58,tip=i/5;
        const lift=(.009+.021*tip)*Math.sin(phase*1.57)*activity;
        const swing=air?air.near[0]*(1-tip)+air.far[0]*tip:0;
        const kick=air?air.near[1]*(1-tip)+air.far[1]*tip:0;
        const drag=air?air.near[2]*(1-tip)+air.far[2]*tip:0;
        const spin=air?air.near[3]*(1-tip)+air.far[3]*tip:0;
        const load=i===1?-.094*bend-.084*headPitch:i===2?.103*bend:i===3?.127*bend:0;
        joints[i].rotation.set(load+lift-(i===1?.041*activity:0)-.058*drag-.062*kick,
          -.031*yaw+tip*.064*activity*Math.sin(phase)+.004*Math.sin(time*3.1-i*.57)+.077*spin,
          tip*(.043*activity*Math.cos(phase)+.066*yaw)+(i===1?.034*bend:0)+.083*swing,'YXZ');
      }
      if(pose)settlePlait(joints,pose,air);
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
      const [nx,ny,nz,spin]=air?.near??[0,0,0,0];
      const [fx,fy,fz,drag]=air?.far??[0,0,0,0];
      root.rotation.set(-.027*nz,.023*spin,.019*nx,'YXZ');
      point.rotation.set(-.088*fz-.061*fy-.038*pace,.035*drag,.052*fx+.017*yaw,'YXZ');
      for(const side of [-1,1]){
        const wing=side===1?left:right;
        wing.rotation.set(-.037*ny-.042*fz,.045*drag-.051*side*nz,
          .098*side*ny+.072*side*fy+.04*fx+.023*pace*sway,'YXZ');
        const wisp=side===1?wispL:wispR;
        if(wisp)wisp.rotation.set(-.047*fy-.056*fz,.056*drag,.052*fx+.025*side*fy,'YXZ');
      }
    }
  };
}

// Symmetric short hair. Hold the scalp and band, flex the outer coils
// and let exposed ends below a cap trail farther than a fitted crop.
function crown(kind:'halo'|'crop'|'tufts'):Chain {
  const trailing=kind==='tufts';
  const flex=kind==='crop'?.44:1;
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
      const [x,y,z,twist]=air?.near??[0,0,0,0];
      const [tx,ty,tz,drag]=air?.far??[0,0,0,0];
      const lift=trailing?-1:1;
      shell.position.set(flex*(.09*x+.055*tx+.043*pace*sway),
        flex*(.13*y+.084*ty+.062*pace*bounce),flex*(.094*z+.065*tz-.068*pace));
      shell.rotation.set(lift*flex*(.014*z+.009*tz-.009*pace),
        flex*(.023*twist+.012*drag-.022*yaw),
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
      const [nx,ny,nz,spin]=air?.near??[0,0,0,0];
      const [fx,fy,fz,drag]=air?.far??[0,0,0,0];
      base.rotation.set(.03*nz,.049*spin+.041*nz,-.11*ny+.032*pace*Math.sin(time*16),'YXZ');
      end.rotation.set(.081*fx,.118*drag+.095*fz+.042*yaw,-.16*fy+.051*nx,'YXZ');
    }
  };
}

/** Solve the suspended braid in chest space. Keep the full rest length of
 *  each section and transfer the uncorrected roll onto the new tangent. */
function settlePlait(joints:Bone[],pose:Pose,air?:Air) {
  const chest=pose[Joint.Chest],head=pose[Joint.Head];
  const inverse=chest.rotation.clone().invert();
  const at=(i:Joint)=>pose[i].at.clone().sub(chest.at).applyQuaternion(inverse);
  const shoulder=at(Joint.LArm),elbow=at(Joint.LFore);
  const upper=elbow.clone().sub(shoulder);
  const parent=inverse.clone().multiply(head.rotation);
  // As the head turns toward the plait, the tie travels behind the shoulder.
  // Let the first loop drop with it. The elbow still takes priority on a reach.
  const look=new Euler().setFromQuaternion(parent,'YXZ');
  const sweep=smooth(.08,.47,look.y);
  const p=joints[0].position.clone().applyQuaternion(parent).add(at(Joint.Head));
  const near=air?.near,far=air?.far;
  const lateral=(near?.[0]??0)*.28+(far?.[0]??0)*.91+(far?.[3]??0)*.44;
  const up=(near?.[1]??0)*.28+(far?.[1]??0)*1.14+(far?.[2]??0)*.93;
  let bendAxis:Vector3|undefined,offset:Vector3|undefined,fittedParent:Quaternion|undefined;
  for(let i=0;i<joints.length-1;i++) {
    if(i===3&&air?.plait)bendAxis=new Vector3(0,0,1).applyQuaternion((fittedParent??parent).clone().invert());
    const q=parent.clone().multiply(joints[i].quaternion);
    const v=joints[i+1].position.clone().applyQuaternion(q);
    const aim=p.clone().add(v);
    const reach=smooth(4,12,elbow.z)*smooth(16,9,elbow.x)*smooth(-8,4,elbow.y);
    const x=[6.15,5.78,5.32,5.15,5.11][i]-reach*[1.83,2.38,1.46,.82,.32][i];
    const z=[3.03,6.54,7.62,7.94,7.99][i]+reach*[0,.14,.5,.44,.38][i];
    const influence=[.15,.35,.6,.88,.95][i];
    aim.x=x+(aim.x-x)*[.24,.2,.34,.68,.82][i]+lateral*influence*(1-reach*.7);
    const dz=aim.z-z+up*influence;
    aim.z=z+.5*(dz+Math.sqrt(dz*dz+.23))*[.37,.62,.78,.95,1][i];
    if(i===0) {
      aim.z-=2.5*sweep*(1-reach*.9);
      aim.x-=1.56*sweep*(1-reach*.9);
    }
    const arm=shoulder.clone().addScaledVector(upper,clamp(aim.clone().sub(shoulder).dot(upper)/upper.lengthSq()));
    const d=5.62**2-(arm.y-aim.y)**2-(arm.z-aim.z)**2;
    if(d>0) {
      const over=aim.x-arm.x+Math.sqrt(d);
      aim.x-=.5*(over+Math.sqrt(over*over+.12))*smooth(0,5,d);
    }
    const tangent=aim.sub(p).normalize();
    q.premultiply(new Quaternion().setFromUnitVectors(v.clone().normalize(),tangent));
    v.copy(joints[i+1].position).applyQuaternion(q);
    // First find the free drape. Redirect only the loaded section and
    // use the following turns to recover the original line and swing.
    let fitted=q;
    if(i===0) {
      const bank=smooth(.052,.133,-look.z);
      const support=Math.max(bank,smooth(.455,.585,-look.x));
      if(support>0){
        const back=smooth(.59,.9,look.y)*bank;
        const target=v.clone();
        target.z+=2.12*smooth(11.55,9.23,p.y+v.y)*support-1.4*back;
        target.x+=(.32*support+1.6*back)*sweep;
        fitted=new Quaternion().setFromUnitVectors(tangent,target.clone().normalize()).multiply(q);
        offset=target.setLength(v.length()).sub(v);
      }
    }else if(offset&&i<=2){
      const target=v.clone().sub(offset).setLength(v.length());
      fitted=new Quaternion().setFromUnitVectors(tangent,target.clone().normalize()).multiply(q);
      offset.add(target).sub(v);
    }
    joints[i].quaternion.copy(fittedParent??parent).invert().multiply(fitted);
    p.add(v);
    parent.copy(q);
    fittedParent=fitted===q?undefined:fitted;
  }
  if(bendAxis&&air?.plait)joints[3].quaternion.premultiply(new Quaternion().setFromAxisAngle(bendAxis,-air.plait));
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
  const chain=mount==='curl'?curls(side):mount==='plait'?plait():mount==='temple'?tendrils(side):
    mount==='fringe'?bangs(dani):mount==='crest'?tuft():mount==='nape'?nape():mount==='drape'?drape():
    mount==='halo'||mount==='crop'||mount==='tufts'?crown(mount):
    mount==='ribbon'?ribbons():cascade(mount);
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
function tendrils(side:number):Chain {
  const s=side<0?'R':'L';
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
    pose:([base,end,sweep],{pace,yaw,headPitch,headYaw,sway,air,pose})=>{
      const t=side*Math.sin(headYaw);
      // Keep the plait-side temple lock falling in front of its own shoulder.
      // The three unbraided lengths on the right tuck closer to the ear
      // during a turn. Their outer points also lift over a raised sleeve.
      const settle=side>0?smooth(.075,.57,t):0;
      let guard=0,raised=0;
      const carry=side>0?air?.sweep?.[2]??0:0;
      if(pose){
        const chest=pose[Joint.Chest],joint=pose[side<0?Joint.RFore:Joint.LFore];
        const elbow=joint.at.clone().sub(chest.at).applyQuaternion(chest.rotation.clone().invert());
        // The fan eases off the sleeve over a longer arc than the root.
        // Below the shoulder its lower points stay clear of the jersey.
        raised=armRise(elbow.y);
        guard=smooth(1,11,elbow.y)*smooth(17,10,Math.abs(elbow.x));
      }
      // Wrap the loose side around the jaw as the head turns. The elbow
      // influences the lower fold separately, so lifting the arm cannot
      // abruptly release the hair near the cheek.
      const [wrap,tuck,fold]=side<0?air?.fan??fanAngles(t,raised):[0,0,0];
      if(sweep) {
        // Let the strands slide off a lifted sleeve over a wider arc.
        sweep.rotation.set(.136*wrap+.244*tuck-.036*guard,0,(.683-.064*tuck)*guard,'YXZ');
        sweep.scale.y=1-.238*tuck-.051*wrap;
      }
      base.rotation.set(.303*wrap+.19*settle-.09-.34*headPitch-.11*t-.04*(air?.near[2]??0),.04*yaw,
        -.046*carry+.022*pace*sway+.041*(air?.near[0]??0)-.052*side*guard,'YXZ');
      end.scale.y=1-.154*fold-.281*wrap;
      end.rotation.set((.745-.17*smooth(.31,.43,t)*smooth(.076,.171,-headPitch))*wrap+.42*settle+.491*fold-.107-.251*headPitch-.63*t-.073*pace-.167*(air?.far[2]??0),
        -.152*headYaw+.098*(air?.far[3]??0),.029*pace*sway+.132*(air?.far[0]??0)-.178*side*guard,'YXZ');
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
      if(air?.sweep) {
        root.rotation.z-=air.sweep[1];
        root.rotation.x+=air.sweep[0];
      }
      wing.rotation.y=-.865*smooth(.193,.472,-headYaw);
      root.rotation.y-=.156*smooth(.55,.8,-headYaw);
      ear.rotation.y=1.47*smooth(.2,.81,headYaw);
      root.rotation.x+=-.46*headPitch+.043*(air?.near[1]??0)+.061;
      root.rotation.y+=-.29*headYaw+.042*(air?.near[3]??0);
      tips.rotation.set(.139*pace+.072*height-.51*headPitch+.03*pace*Math.sin(time*15.6)+.122*(air?.far[1]??0),
        -.154*yaw-.55*headYaw+.15*(air?.far[3]??0),.063*pace*Math.sin(time*10.6)+.079*yaw+.12*(air?.far[0]??0),'YXZ');
    }
  };
}

function curls(side:number):Chain {
  const s=side<0?'R':'L';
  const near=new Vector3(),far=new Vector3();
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
        const q=pose[Joint.Chest].rotation.clone().invert().multiply(pose[Joint.Head].rotation);
        const roll=new Euler().setFromQuaternion(q,'YXZ').z;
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
      tips.position.set(2.54*side+.26*fx,-.28+.31*fy,.11+.24*fz);
      low.scale.set(1-.019*ny,1+.035*ny,1-.016*ny);
      root.rotation.z+=.111*side*ny+.047*nx;
      root.rotation.y+=.091*spin-.065*side*nz;
      high.rotation.set(.066*pace*bounce+.035*height+.127*nz,-.068*yaw+.093*spin,
        .035*side*pace*sway-.124*nx+.094*side*ny,'YXZ');
      low.rotation.set(.052*pace*carry+.107*height-.127*fz+.137*fy,-.125*yaw+.155*drag,
        .064*pace*sway+.044*side*height+.157*fx+.122*side*fy,'YXZ');
      tips.rotation.set(.102*pace*carry-.17*fz,-.145*yaw-.03*height+.16*drag,
        .091*pace*carry+.059*side*height+.12*fx+.155*side*fy,'YXZ');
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
      for(const s of [-1,1])for(let k=0;k<3;k++){
        const [cross,lift,trail,spin]=(k===0?air?.near:air?.far)??[0,0,0,0];
        const phase=time*10.7-.87*k+.58*s;
        const wave=pace*Math.sin(phase);
        const bend=k===0?-.48*headPitch:0;
        const turn=k===0?-.42*headYaw:0;
        joints[(s<0?1:4)+k].rotation.set(
          bend+.14*pace+.075*height+.105*lift-.09*trail+.085*wave,
          turn-.09*yaw+.12*spin+.075*wave,
          .13*cross+.07*yaw+.058*s*pace+.105*pace*Math.cos(phase),'YXZ');
      }
    }
  };
}

function cascade(kind:'fall'|'bob'|'pony'):Chain {
  const bob=kind==='bob',high=kind==='pony';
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
    pose:([tie,...chain],{time,pace,yaw,height,headPitch,headYaw,pose,air})=>{
      const [nx,ny,nz,spin]=air?.near??[0,0,0,0];
      const [fx,fy,fz,drag]=air?.far??[0,0,0,0];
      const roll=pose?new Euler().setFromQuaternion(pose[Joint.Chest].rotation.clone().invert().multiply(pose[Joint.Head].rotation),'YXZ').z:0;
      const force=high?1.28:.77;
      tie.rotation.set(bob?0:-headPitch*.62+.12*pace,-headYaw*(bob?.05:.55),bob?0:-.73*roll,'YXZ');
      for(let i=0;i<chain.length;i++){
        const t=i/(chain.length-1),beat=time*10.67-.74*i;
        const lift=ny+(fy-ny)*t,trail=nz+(fz-nz)*t,cross=nx+(fx-nx)*t;
        if(bob){
          // Short lengths need more angular travel below the ears. Keep
          // the crown fitted and delay the feathered ends by one fold.
          chain[i].rotation.set(.045*pace+.068*pace*Math.sin(beat*1.39)+.05*height+.084*lift-.063*trail,
            .09*(spin+(drag-spin)*t)-.084*yaw+.056*pace*Math.sin(beat),
            .108*cross+.082*pace*Math.cos(beat)+.056*yaw,'YXZ');
          continue;
        }
        const rocking=.041*pace*Math.sin(beat*1.39)+.054*height+.066*lift-.054*trail;
        const back=i===0?-.28*headPitch+.073*pace:.047*pace;
        chain[i].rotation.set(back+force*rocking,force*(.065*(spin+(drag-spin)*t)-.052*yaw+.028*pace*Math.sin(beat)),
          force*(.092*cross+.032*pace*Math.cos(beat)+.031*yaw),'YXZ');
      }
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
      const [nx,ny,nz,spin]=air?.near??[0,0,0,0];
      const [fx,fy,fz,drag]=air?.far??[0,0,0,0];
      const side=(joint:Joint)=>{
        if(!pose)return 0;
        inverse.copy(pose[Joint.Chest].rotation).invert();
        offset.subVectors(pose[joint].at,pose[Joint.Chest].at).applyQuaternion(inverse);
        return smooth(-3.34,-14,offset.z)*smooth(19,9,Math.abs(offset.x));
      };
      const right=side(Joint.RFore),left=side(Joint.LFore);
      const pull=Math.max(right,left);
      const [root,shoulder,mid,tip]=joints;
      base.pose([root,shoulder,mid,tip],motion);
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
        joints[i+1].rotation.set(.169*fy-.14*fz+.119*flick+.091*height,
          .178*drag-.103*yaw+.069*flick,.151*fx+s*(.071*pace+.135*flick),'YXZ');
      }
    }
  };
}
