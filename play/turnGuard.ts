import { Quaternion } from 'three';
import type { Vector3 } from 'three';
import type { MatchState } from '../../../src/sim/types';
import { WebActionFlags as F } from '../../../src/sim/types';
import type { Body } from '../../../src/render/toon/roster';
import { Joint, smooth, v as point } from '../../../src/render/toon/mesh';
import { reach, type Pose } from '../../../src/render/toon/rig';
import { soleHeight } from '../../../src/render/toon/shoes';
import { doubleSpinCue } from './actions/doubleSpin';
import { gameBallRadius as leatherRadius } from './size';

type GuardActor={b:Body;frame?:{pose:Pose;origin:Vector3;contact:boolean;guided?:boolean}};
const feet=[Joint.RFoot,Joint.LFoot];
const arms=[Joint.RArm,Joint.LArm];

function floorGap(pose:Pose,j:number,origin:Vector3,u:number){
  const foot=pose[j],toe=point(0,0,1).applyQuaternion(foot.rotation),up=point(0,1).applyQuaternion(foot.rotation);
  return (foot.at.y+origin.y-soleHeight(Math.atan2(-toe.y,up.y))*Math.hypot(toe.y,up.y))*u;
}

// Keep the upper body and hip sockets together. Move the free step before
// it lands. Solve back to the old support with the incoming bend plane.
function brake(pose:Pose,lead:number,away:Vector3,belt:number,step:number,oneFoot=false){
  const shift=away.clone().multiplyScalar(belt);
  const targets=feet.map(j=>{
    const foot=pose[j],ankle=foot.at.clone(),base=pose[j-2].at,knee=pose[j-1].at;
    // Both legs share the final vertical adjustment, applied once below.
    const root=base.clone().addScaledVector(away,belt),a=base.distanceTo(knee),b=knee.distanceTo(ankle);
    const axis=ankle.clone().sub(base).normalize(),pole=knee.clone().sub(base);
    pole.addScaledVector(axis,-pole.dot(axis));
    if(j===lead)ankle.addScaledVector(away,step);
    const horizontal=(root.x-ankle.x)**2+(root.z-ankle.z)**2;
    const height=Math.sqrt(Math.max(0,(a+b-.06)**2-horizontal));
    shift.y=Math.min(shift.y,ankle.y+height-root.y);
    return {j,root,ankle,a,b,pole,foot};
  });
  for(const {j,root,ankle,a,b,pole,foot} of targets){
    if(oneFoot&&!shift.y&&j!==lead)continue;
    root.y+=shift.y;
    reach(pose,j-2,root,ankle,pole,a,b,point(1).applyQuaternion(foot.rotation));
    foot.at.copy(ankle);
  }
  for(let j=0;j<pose.length;j++){
    if(j>=Joint.RThigh&&j<=Joint.RFoot||j>=Joint.LThigh&&j<=Joint.LFoot)continue;
    pose[j].at.add(shift);
  }
}

// Sweep the empty hand, cuff and individual fingers as a single chain.
function sweep(pose:Pose,j:number,pivot:number,turn:Quaternion){
  const centre=pose[pivot].at,first=j===Joint.RArm?19:38;
  for(let k=pivot;k<pose.length;k++){
    if(k>j+3&&(k<first||k>=first+19))continue;
    const node=pose[k];
    if(k!==pivot)node.at.sub(centre).applyQuaternion(turn).add(centre);
    node.rotation.premultiply(turn);
  }
}

function readPressure(){
  const away=point();
  const tracks=feet.map(()=>point()),back=point();
  let free=0,room=0,set=0,landed=false,lifted=false;
  let before=0,x=0,z=0,first=0,lead=0,arm=0,travel=0,peel=Infinity;
  function reset(){before=lead=arm=travel=free=set=0;peel=Infinity;}
  function apply(s:MatchState,k:number,actor:GuardActor,ball:Vector3,dt:number,turned:boolean,carrier:GuardActor){
    const p=s.players[k],q=s.players[s.owner],frame=actor.frame;
    if(!frame||p.team===q.team||p.actionPartner!==q.index||frame.contact||frame.guided||
       p.down||p.stun||p.air||p.z||p.actionFlags&(F.Poster|F.Signature|F.Airborne))return reset();
    const {pose,origin}=frame,u=actor.b.unit,dx=p.x-q.x,dz=p.y-q.y,d=Math.hypot(dx,dz);
    const closing=before?(before-d)/dt:0;
    const advance=before?((x-p.x)*dx+(z-p.y)*dz)/(d*dt):0;
    const measured=before>0;
    before=d;x=p.x;z=p.y;
    const contest=turned&&(p.actionFlags&F.ContactActive);
    const local=ball.clone().multiplyScalar(1/u).sub(origin);
    if(!lead&&!arm&&!free&&contest&&closing>2.4&&d-.105*closing<.77&&dx*p.faceX+dz*p.faceY<-.8*d){
      const [r,l]=feet.map(j=>floorGap(pose,j,origin,u));
      if(Math.min(r,l)<.008){
        // A fast approach into a checking pivot needs a shorter last step.
        if(advance>2.35&&Math.max(r,l)>.095){
          lead=r>l?Joint.RFoot:Joint.LFoot;
          away.set(dx/d,0,dz/d);
          travel=Math.min(11.5,.061*advance/u);
          first=s.live;
        }else if(closing-advance>2.3&&Math.max(r,l)>.015){
          // The shooter is coming through the challenge. Open the ball-side
          // arm before the ribs arrive, without replacing the real stride.
          away.set(dx/d,0,dz/d);
          arm=pose[Joint.RArm].at.distanceToSquared(local)<pose[Joint.LArm].at.distanceToSquared(local)?Joint.RArm:Joint.LArm;
          first=s.live;
        }
      }
    }
    const age=s.live-first+dt;
    if(lead){
      const sole=floorGap(pose,lead,origin,u);
      if(age>.16&&sole>.008&&peel===Infinity)peel=s.live;
      const load=smooth(age/.145)*(1-smooth((d-.87)/.59));
      const step=smooth(age/.122)*(1-smooth((s.live-peel)/.125));
      if(!step&&age>.16)return reset();
      brake(pose,lead,away,travel*load,travel*step);
      return;
    }
    if(arm){
      const weight=smooth(age/.105)*(1-smooth((age-.173)/.139));
      if(!weight)return reset();
      // Give at the shoulder as the attacker arrives under it. The hinge
      // is at the belt, leaving both sockets, knees and shoes undisturbed.
      const hinge=pose[Joint.Hip].at;
      const rock=new Quaternion().setFromAxisAngle(point(away.z,0,-away.x),.13*weight);
      for(let j=Joint.Spine;j<pose.length;j++){
        if(j>=Joint.RThigh&&j<=Joint.RFoot||j>=Joint.LThigh&&j<=Joint.LFoot)continue;
        pose[j].at.sub(hinge).applyQuaternion(rock).add(hinge);
        pose[j].rotation.premultiply(rock);
      }
      const side=arm===Joint.RArm?-1:1;
      const turn=new Quaternion().setFromAxisAngle(point(0,1),side*.66*weight);
      sweep(pose,arm,arm,turn);
      return;
    }
    // The near foot can be taking a short backward step while the other
    // foot is already down. Finish the step clear of the turning shin.
    const other=(j:number)=>carrier.frame!.pose[j].at.clone().add(carrier.frame!.origin)
      .multiplyScalar(carrier.b.unit/u).sub(origin);
    for(const [index,j] of feet.entries()){
      const foot=pose[j],now=foot.at.clone().add(origin),motion=now.clone().sub(tracks[index]).setY(0);
      tracks[index].copy(now);
      const gap=floorGap(pose,j,origin,u);
      if(!free&&measured&&turned&&p.actionFlags&F.Loop&&d<.77&&gap>.015&&
         floorGap(pose,feet[1-index],origin,u)<.008&&dx*p.faceX+dz*p.faceY<-.8*d){
        back.set(dx/d,0,dz/d);
        const inset=foot.at.clone().sub(other(Joint.Hip)).dot(back);
        const b=pose[j-1].at.distanceTo(foot.at);
        if(motion.dot(back)*u>dt&&inset<.88*b){
          room=Math.min(.05/u,.88*b-inset);free=j;landed=lifted=false;
        }
      }
      if(free!==j)continue;
      if(gap<.008){
        if(lifted)set=0;
        landed=true;
      }
      else if(!landed)set=Math.min(room,set+.34*Math.max(0,motion.dot(back)));
      else{
        lifted=true;
        set=Math.max(0,set-Math.max(.3*motion.length(),gap/u));
      }
      if(!set)free=0;
    }
    // Only one placement per sample. A hard extension needs the common
    // belt adjustment for both sockets, never a forced longer shin.
    if(free)brake(pose,free,back,0,set,true);
    if(!contest)return;
    // On a low-to-high challenge the ball can rise into the falling edge
    // of an open palm. Carry the forearm up around the existing elbow.
    for(const j of arms){
      const wrist=pose[j+2].at,elbow=pose[j+1].at;
      const gap=Math.min(wrist.distanceTo(local),pose[j+3].at.distanceTo(local))*u-leatherRadius;
      // After the ball leaves the low reach, let the high empty arm skim
      // around the head. Carry the entire chain from its shoulder.
      if(gap>.2&&wrist.y>elbow.y){
        const palm=pose[j+3].at,clear=palm.clone().sub(other(Joint.Head));
        const give=.13*smooth((.36-clear.length()*u)/.16);
        const hinge=palm.clone().sub(pose[j].at).cross(clear).normalize();
        if(give&&hinge.lengthSq()>.99)sweep(pose,j,j,new Quaternion().setFromAxisAngle(hinge,give));
      }
      const amount=Math.min(.34,Math.max(0,(2.2-gap/u)/16));
      if(!amount||wrist.y<local.y)continue;
      const axis=wrist.clone().sub(elbow).cross(point(0,1)).normalize();
      if(axis.lengthSq()>.99)sweep(pose,j,j+1,new Quaternion().setFromAxisAngle(axis,amount));
    }
  }
  return {apply,reset};
}

export function createTurnGuard(){
  const reads=Array.from({length:6},readPressure);
  let last=-Infinity,owner=-1,serial=-1;
  function reset(){for(const read of reads)read.reset();last=-Infinity;owner=serial=-1;}
  function apply(s:MatchState,actors:readonly GuardActor[],ball:Vector3){
    const q=s.players[s.owner],dt=s.live-last;
    if(!q||s.paused||s.stop||s.freeze||!actors[s.owner]?.frame?.contact||!doubleSpinCue(s,q)?.held)return reset();
    if(!dt)return;
    if(dt<0||dt>.07||owner!==s.owner||serial!==q.actionSerial)reset();
    last=s.live;owner=s.owner;serial=q.actionSerial;
    // The call alone cannot launch a response. The fitted pelvis must
    // actually leave the shot line before pressure can start a correction.
    const facing=point(0,0,1).applyQuaternion(actors[s.owner].frame!.pose[Joint.Hip].rotation).setY(0).normalize();
    const turned=facing.x*q.faceX+facing.z*q.faceY<Math.cos(Math.PI/9);
    for(const p of s.players)reads[p.index].apply(s,p.index,actors[p.index],ball,dt,turned,actors[s.owner]);
  }
  return {apply,reset};
}
