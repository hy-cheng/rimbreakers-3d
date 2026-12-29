import {Quaternion} from 'three';
import {EWebAction as A,PlayPhase as P,type MatchState} from '../../sim/types';
import {Joint,clamp,smooth,v} from '../toon/mesh';
import {soleHeight} from '../toon/shoes';
import type {Frame} from './performance';

type Actor={frame?:Frame;b:{unit:number}};
const legs=[Joint.RThigh,Joint.LThigh];
const up=v(1,0,0);
function tread(q:Quaternion){
  return -Math.asin(clamp(v(0,0,1).applyQuaternion(q).y,-1,1));
}
function stance(){
  const feet=legs.map(()=>({at:v(),pitch:0,rotation:new Quaternion(),gap:0}));
  return {time:-Infinity,feet,hip:0,load:0,free:false};
}

// Only the displayed pose changes. Retain the incoming knee plane and the
// original twist of each limb, including mirrored and single-leg plants.
function solve(source:Frame['pose'],pose:Frame['pose'],j:number){
  const a=source[j].at,b=source[j+1].at,c=source[j+2].at;
  const root=pose[j].at,ankle=pose[j+2].at,axis=ankle.clone().sub(root);
  const thigh=a.distanceTo(b),shin=b.distanceTo(c),d=axis.length();
  if(d<Math.abs(thigh-shin)+.01)return;
  axis.normalize();
  const span=Math.min(d,thigh+shin-.08);
  ankle.copy(root).addScaledVector(axis,span);
  const old=c.clone().sub(a).normalize();
  const pole=b.clone().sub(a);
  pole.addScaledVector(old,-pole.dot(old)).applyQuaternion(new Quaternion().setFromUnitVectors(old,axis));
  if(pole.lengthSq()<1e-7)pole.set(0,0,1).applyQuaternion(pose[j+2].rotation);
  const run=(span*span+thigh*thigh-shin*shin)/(2*span);
  pose[j+1].at.copy(root).addScaledVector(axis,run)
    .addScaledVector(pole.normalize(),Math.sqrt(Math.max(0,thigh*thigh-run*run)));
  for(const k of [j,j+1]){
    const from=source[k+1].at.clone().sub(source[k].at).normalize();
    const to=pose[k+1].at.clone().sub(pose[k].at).normalize();
    pose[k].rotation.premultiply(new Quaternion().setFromUnitVectors(from,to));
  }
}

export function createPushOff(){
  const plants=new Map<number,ReturnType<typeof stance>>();
  function reset(){plants.clear();}
  function apply(s:MatchState,actors:Actor[]){
    for(const p of s.players){
      const i=p.index,actor=actors[i],f=actor.frame,a=p.actionId;
      if(!f||p.down||p.stun||s.stop||s.blocked){plants.delete(i);continue;}
      if(s.freeze||s.paused)continue;
      if(p.z<=0){
        const plant=plants.get(i)??stance();
        plants.set(i,plant);
        const dt=s.live-plant.time;
        const owner=s.players[s.owner]?.actionId;
        const reading=a===A.BoxOut&&s.phase===P.Shot||a===A.Contest&&
          (s.phase===P.Shot||owner>=A.ShotGather&&owner<=A.Putback);
        const depth=reading&&!f.contact&&!f.guided?clamp((f.pose[Joint.Hip].at.y-41)*.6,0,4.2):0;
        const load=!f.contact&&!f.guided&&dt>=0&&dt<.05?plant.load+clamp(depth-plant.load,-dt*33,dt*43):0;
        if(load>0){
          const pose=f.pose.map(q=>({at:q.at.clone(),rotation:q.rotation.clone()}));
          for(const j of legs){
            pose[j+2].at.y+=load;
            solve(f.pose,pose,j);
          }
          actor.frame={...f,pose,origin:f.origin.clone().setY(f.origin.y-load)};
        }
        plant.time=s.live;plant.load=load;
        plant.hip=f.pose[Joint.Hip].at.y+f.origin.y-load;
        // Do not delay the upper body in a close swat or a dunk collision.
        plant.free=s.phase!==P.Dunk&&!s.oop&&Math.hypot(s.ballX-p.x,s.ballY-p.y)>.83;
        for(const [k,j] of legs.entries()){
          const shoe=f.pose[j+2],pin=plant.feet[k];
          pin.rotation.copy(shoe.rotation);
          pin.at.copy(shoe.at).add(f.origin);
          pin.pitch=tread(pin.rotation);
          pin.gap=pin.at.y-soleHeight(pin.pitch);
        }
        continue;
      }
      const plant=plants.get(i);
      if(!plant)continue;
      const t=(s.live-plant.time)*60;
      if(t<=0||t>=13){plants.delete(i);continue;}
      const defense=a===A.Block||a===A.ReboundGrab||a===A.Contest;
      const shot=a>=A.Spin_CW&&a<=A.Spin_CCW||a>=A.ShotGather&&a<=A.Dunk_AlleyOop||a===A.JumpPass||
        a===A.StepBack||a===A.EuroStep||a===A.PostDropStep||a===A.UltimateExec||a===A.SignatureMove;
      if(!defense&&!shot){plants.delete(i);continue;}
      if(t>=11&&!defense){plants.delete(i);continue;}
      const u=actor.b.unit,low=Math.min(...plant.feet.map(q=>q.gap));
      if(low*u>.115){plants.delete(i);continue;}
      const post=plant.feet[0].gap<=plant.feet[1].gap?0:1;
      const rise=f.pose[Joint.Hip].at.y+f.origin.y-plant.hip;
      // A block can enter with 16 cm of lift on the first sample. Spend
      // the first beats braking over the foot, then meet the live arc.
      const free=plant.free&&defense&&!f.contact&&!f.guided&&s.owner!==i&&low*u<.065;
      // Return to the live arc over the ascent. Catching up in two
      // ticks would accelerate the athlete abruptly in midair.
      const brake=Math.max(0,rise+2.35*t-1.48*t*t);
      const debt=Math.min(.375/u+plant.load,Math.max(0,rise-4.8));
      const repay=debt*(1-smooth((t-3)/10));
      const press=free?brake+(repay-brake)*smooth(t-2):0;
      const origin=f.origin.clone();
      origin.y-=press;
      const pose=f.pose.map(q=>({at:q.at.clone(),rotation:q.rotation.clone()}));
      for(const [k,j] of legs.entries()){
        const pin=plant.feet[k],foot=pose[j+2],hip=pose[j].at;
        const gap=pin.gap-low;
        const support=k===post?1:1-smooth((gap*u-.012)/.05);
        if((!support||t>=11)&&!press)continue;
        const weight=support*(1-smooth((t-4)/7));
        const pinWeight=weight*(1-smooth((t-(free?4:2))/6))*(1-smooth((low*u-.02)/.09));
        const roll=smooth((t-(free?1:0))/3);

        const toe=Math.max(pin.pitch*(1-roll),.73*roll);
        const target=pin.rotation.clone().multiply(new Quaternion().setFromAxisAngle(up,toe-pin.pitch));
        foot.rotation.slerp(target,pinWeight);
        foot.rotation.multiply(new Quaternion().setFromAxisAngle(up,(toe-tread(foot.rotation))*weight));
        const floor=soleHeight(tread(foot.rotation))-origin.y;
        // Roll forward over the curved outsole while the heel rises.
        const anchor=pin.at.clone().sub(origin);
        const mid=(pin.pitch+toe)*.5;
        const advance=(toe-pin.pitch)*(soleHeight(pin.pitch)+4*soleHeight(mid)+soleHeight(toe))/6;
        const forward=v(0,0,1).applyQuaternion(pin.rotation).setY(0).normalize();
        anchor.addScaledVector(forward,advance);
        anchor.y=floor+Math.max(0,pin.gap)*(1-roll);
        const goal=foot.at.lerp(anchor,pinWeight);
        const length=f.pose[j].at.distanceTo(f.pose[j+1].at)+f.pose[j+1].at.distanceTo(f.pose[j+2].at);
        const span=Math.sqrt(Math.max(0,(length-.54)**2-(goal.x-hip.x)**2-(goal.z-hip.z)**2));
        const drive=weight*smooth((t-1)/3);
        // Lowering the pelvis must not drag a recovering shoe back
        // across the ground. Keep its own clearance until it swings up.
        const swing=free?(1-support)*Math.max(0,pin.gap)*(1-smooth((t-4)/4)):0;
        goal.y=Math.max(floor+swing,goal.y+(hip.y-span-goal.y)*drive);
        solve(f.pose,pose,j);
      }
      actor.frame={...f,origin,pose};
    }
  }
  return {apply,reset};
}
