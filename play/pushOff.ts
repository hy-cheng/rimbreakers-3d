import {Quaternion} from 'three';
import {EWebAction as A,PlayPhase as P,WebActionFlags as F,type MatchState} from '../../sim/types';
import {Joint,clamp,digitIndex,smooth,v} from '../toon/mesh';
import {soleHeight} from '../toon/shoes';
import type {Frame} from './performance';

type Actor={frame?:Frame;b:{unit:number}};
const legs=[Joint.RThigh,Joint.LThigh];
const up=v(1,0,0);
const maxToePitch=65*Math.PI/180;
function tread(q:Quaternion){
  return -Math.asin(clamp(v(0,0,1).applyQuaternion(q).y,-1,1));
}
function stance(){
  const feet=legs.map(()=>({at:v(),pitch:0,rotation:new Quaternion(),gap:0,descending:false,
    lastSupport:-Infinity,base:v(),basePitch:0,baseTurn:new Quaternion()}));
  return {time:-Infinity,feet,hip:0,load:0,free:false,windup:false,box:false};
}

// Only the displayed pose changes. Retain the incoming knee plane and the
// original twist of each limb, including mirrored and single-leg plants.
export function refitLimb(source:Frame['pose'],pose:Frame['pose'],j:number,margin=.08){
  const a=source[j].at,b=source[j+1].at,c=source[j+2].at;
  const root=pose[j].at,ankle=pose[j+2].at,axis=ankle.clone().sub(root);
  const thigh=a.distanceTo(b),shin=b.distanceTo(c),d=axis.length();
  if(d<Math.abs(thigh-shin)+.01)return;
  axis.normalize();
  const span=Math.min(d,thigh+shin-margin);
  ankle.copy(root).addScaledVector(axis,span);
  const old=c.clone().sub(a).normalize();
  const pole=b.clone().sub(a);
  pole.addScaledVector(old,-pole.dot(old)).applyQuaternion(new Quaternion().setFromUnitVectors(old,axis));
  if(pole.lengthSq()<1e-7){
    // A straight elbow or knee has no incoming bend plane. The fallback
    // must also be perpendicular to the new line to keep both lengths.
    pole.set(0,0,1).applyQuaternion(pose[j+2].rotation);
    pole.addScaledVector(axis,-axis.dot(pole));
    if(pole.lengthSq()<1e-7)pole.set(Math.abs(axis.x)<.8?1:0,0,Math.abs(axis.x)<.8?0:1).cross(axis);
  }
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
      if(!f||p.down||p.stun||s.stop){plants.delete(i);continue;}
      if(s.freeze||s.paused)continue;
      if(p.z<=0){
        const plant=plants.get(i)??stance();
        plants.set(i,plant);
        const dt=s.live-plant.time;
        const owner=s.players[s.owner]?.actionId;
        // Air counts from the accepted input. Only the airborne flag
        // signals lift. A real grounded windup replaces the visual dip.
        plant.windup=a===A.Block&&p.air>0&&!s.blocked&&!s.oop&&s.phase!==P.Dunk&&
          !(p.actionFlags&(F.Airborne|F.ContactActive|F.Signature|F.Ultimate));
        const reading=plant.windup||a===A.BoxOut&&s.phase===P.Shot||a===A.Contest&&
          (s.phase===P.Shot||owner>=A.ShotGather&&owner<=A.Putback);
        const depth=reading&&!s.blocked&&!f.contact&&!f.guided?clamp((f.pose[Joint.Hip].at.y-41)*.6,0,4.2):0;
        const load=!f.contact&&!f.guided&&dt>=0&&dt<.05?plant.load+clamp(depth-plant.load,-dt*33,dt*43):0;
        // The transition from a contest to a box-out can raise both soles
        // together. Keep the lower one grounded without flattening a step.
        const clearance=reading&&a===A.BoxOut?Math.min(...legs.map(j=>{
          const foot=f.pose[j+2];
          return foot.at.y+f.origin.y-soleHeight(tread(foot.rotation));
        })):0;
        const seat=clearance*actor.b.unit<.11?Math.max(0,clearance):0;
        let displayed=f;
        if(load>0||seat>0){
          const pose=f.pose.map(q=>({at:q.at.clone(),rotation:q.rotation.clone()}));
          for(const j of legs){
            pose[j+2].at.y+=load-seat;
            refitLimb(f.pose,pose,j);
          }
          displayed={...f,pose,origin:f.origin.clone().setY(f.origin.y-load)};
          actor.frame=displayed;
        }
        plant.time=s.live;plant.load=load;
        plant.hip=f.pose[Joint.Hip].at.y+f.origin.y-load;
        // Do not delay the upper body in a close swat or a dunk collision.
        plant.free=s.phase!==P.Dunk&&!s.oop&&Math.hypot(s.ballX-p.x,s.ballY-p.y)>.83;
        plant.box=a===A.BoxOut&&s.phase===P.Shot;
        for(const [k,j] of legs.entries()){
          const shoe=displayed.pose[j+2],pin=plant.feet[k];
          pin.rotation.copy(shoe.rotation);
          pin.at.copy(shoe.at).add(displayed.origin);
          pin.pitch=tread(pin.rotation);
          const gap=pin.at.y-soleHeight(pin.pitch);
          pin.descending=dt>0&&dt<.05&&gap<pin.gap;
          pin.gap=gap;
          if(gap*actor.b.unit<=.02){
            pin.lastSupport=s.live;
            pin.base.copy(pin.at);pin.basePitch=pin.pitch;pin.baseTurn.copy(pin.rotation);
          }
        }
        continue;
      }
      const plant=plants.get(i);
      if(!plant)continue;
      const t=(s.live-plant.time)*60;
      if(t<=0||t>=13){plants.delete(i);continue;}
      // A running gather already owns the braking step. The small hop
      // on its approach clock is not the jump that sends the shot.
      if(f.runningGather&&p.actionAge<.15){
        plants.delete(i);continue;
      }
      const defense=a===A.Block||a===A.ReboundGrab||a===A.Contest;
      if(s.blocked&&a!==A.Block){plants.delete(i);continue;}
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
      // A runner can be between steps when the rebound begins. Finish
      // the descending step or roll off a toe just leaving the ground.
      const foot=plant.feet[post];
      const recent=plant.time-foot.lastSupport<=2.1/60&&!foot.descending;
      const landing=a===A.ReboundGrab&&low*u>.02&&(foot.descending||recent);
      const free=plant.free&&defense&&!plant.windup&&!s.blocked&&!f.contact&&!f.guided&&
        s.owner!==i&&low*u<(landing?.105:.065);
      // Return to the live arc over the ascent. Catching up in two
      // ticks would accelerate the athlete abruptly in midair.
      const brake=Math.max(0,rise+2.35*t-1.48*t*t);
      const debt=Math.min(.375/u+plant.load,Math.max(0,rise-4.8));
      const repay=debt*(1-smooth((t-3)/10));
      let press=free?brake+(repay-brake)*smooth(t-2):0;
      // A high carom can be directly overhead while still well out of
      // reach. Use the vertical room for the push and rejoin before grip.
      if(!free&&plant.box&&a===A.Block&&!s.blocked&&!s.oop&&s.phase===P.Shot&&
         !f.contact&&!f.guided&&s.owner!==i&&low*u<.02){
        const high=Math.max(f.pose[Joint.LPalm].at.y,f.pose[Joint.RPalm].at.y)+f.origin.y;
        const room=Math.max(0,(s.ballZ-.2)/u-high);
        press=Math.min(room,.30/u,Math.max(0,rise-1.55*t))*(1-smooth((t-2)/8));
      }
      const origin=f.origin.clone();
      origin.y-=press;
      const pose=f.pose.map(q=>({at:q.at.clone(),rotation:q.rotation.clone()}));
      for(const [k,j] of legs.entries()){
        const pin=plant.feet[k],foot=pose[j+2],hip=pose[j].at;
        const gap=pin.gap-low;
        const settle=landing&&free;
        const support=k===post?1:settle?0:1-smooth((gap*u-.012)/.05);
        if((!support||t>=11)&&!press)continue;
        const weight=support*(1-smooth((t-4)/7));
        const pinWeight=weight*(1-smooth((t-(free?4:2))/6))*(settle?1:1-smooth((low*u-.02)/.09));
        const roll=smooth((t-(free?1:0))/3);

        const retain=settle&&k===post&&recent;
        const pitch=retain?pin.basePitch:pin.pitch;
        const rotation=retain?pin.baseTurn:pin.rotation;
        // Mirror the early heel with the fitted shooting hand. The action
        // side alone does not tell us which arm received the last dribble.
        const lift=f.driveHand&&p.hold>=.6*p.actionSpan;
        const lead=k===(f.driveHand<0?0:1);
        const toe=lift?Math.max(pitch,1.04-.25*smooth((t-1)/5)-(lead?.61*(1-smooth((t-1)/2)):0)):Math.max(pitch*(1-roll),.73*roll);
        const target=rotation.clone().multiply(new Quaternion().setFromAxisAngle(up,toe-pitch));
        foot.rotation.slerp(target,pinWeight);
        foot.rotation.multiply(new Quaternion().setFromAxisAngle(up,(toe-tread(foot.rotation))*weight));
        const floor=soleHeight(tread(foot.rotation))-origin.y;
        // Roll forward over the curved outsole while the heel rises.
        const anchor=(retain?pin.base:pin.at).clone().sub(origin);
        const mid=(pitch+toe)*.5;
        const advance=(toe-pitch)*(soleHeight(pitch)+4*soleHeight(mid)+soleHeight(toe))/6;
        const forward=v(0,0,1).applyQuaternion(rotation).setY(0).normalize();
        anchor.addScaledVector(forward,advance);
        anchor.y=floor+Math.max(0,pin.gap)*(1-(settle?smooth(t):roll));
        const goal=foot.at.lerp(anchor,pinWeight);
        const length=f.pose[j].at.distanceTo(f.pose[j+1].at)+f.pose[j+1].at.distanceTo(f.pose[j+2].at);
        if(lift&&lead&&t<1.5){
          const reach=Math.sqrt(Math.max(0,(.98*length)**2-(goal.x-hip.x)**2-(goal.z-hip.z)**2));
          goal.y=Math.max(hip.y-reach,floor+.044/u);
        }
        const span=Math.sqrt(Math.max(0,(length-.54)**2-(goal.x-hip.x)**2-(goal.z-hip.z)**2));
        const drive=weight*smooth((t-1)/3);
        // Lowering the pelvis must not drag a recovering shoe back
        // across the ground. Keep its own clearance until it swings up.
        const swing=free?(1-support)*Math.max(0,pin.gap)*(1-smooth((t-4)/4)):0;
        goal.y=Math.max(floor+swing,goal.y+(hip.y-span-goal.y)*drive);
        // Finish the push after clearance, then let the authored tuck take over.
        const follow=support*smooth(t-3)*smooth((goal.y-floor)*u/.09)*(1-smooth((t-6)/5));
        if(follow>0){
          // Pitch about the court-horizontal shoe axis so ankle roll
          // doesn't change the toe angle on a turning takeoff.
          const axis=v(0,0,1).applyQuaternion(foot.rotation);
          axis.set(axis.z,0,-axis.x).normalize();
          const pitchNow=tread(foot.rotation);
          const point=(maxToePitch-pitchNow)*follow*smooth((t-3)/2);
          foot.rotation.premultiply(new Quaternion().setFromAxisAngle(axis,point));
          const reach=Math.sqrt(Math.max(0,(length-.26)**2-(goal.x-hip.x)**2-(goal.z-hip.z)**2));
          const limit=soleHeight(tread(foot.rotation))-origin.y;
          goal.y=Math.max(limit,goal.y-.48*follow*Math.max(0,goal.y-hip.y+reach));
        }
        refitLimb(f.pose,pose,j);
      }
      actor.frame={...f,origin,pose};
    }
  }
  return {apply,reset};
}

// Use shoe contact rather than action age. A rim hang can continue long
// after the simulation jump ends, and a rebound can change action midair.
export function createLanding(){
  const tracks=new Map<number,{time:number;peak:number;gap:number;hip:number;
    start:number;level:number;depth:number;duration:number;carry:ReturnType<typeof v>}>();
  function reset(){tracks.clear();}
  function apply(s:MatchState,actors:Actor[]){
    if(s.paused)return;
    for(const p of s.players){
      const i=p.index,actor=actors[i],f=actor.frame;
      if(!f||p.down||p.stun){tracks.delete(i);continue;}
      const u=actor.b.unit,hip=f.pose[Joint.Hip].at.y+f.origin.y;
      const gaps=legs.map(j=>{
        const shoe=f.pose[j+2];
        return shoe.at.y+f.origin.y-soleHeight(tread(shoe.rotation));
      });
      const gap=Math.min(...gaps);
      let q=tracks.get(i);
      if(!q||s.live<q.time||s.live-q.time>.055){
        q={time:s.live,peak:0,gap,hip,start:-Infinity,level:0,depth:0,duration:0,carry:v()};
        tracks.set(i,q);
      }
      const dt=s.live-q.time;
      // A long sprint stride can clear both soles by more than 17 cm.
      // Only jump clips can extend the flight past the simulation clock.
      const aerial=(p.actionFlags&F.Airborne)||p.actionId===A.Block||p.actionId===A.ReboundGrab||
        p.actionId===A.JumpPass||p.actionId>=A.Jumper&&p.actionId<=A.Dunk_AlleyOop;
      if(gap*u>.055&&(p.z>.04||aerial&&gap*u>.17)){
        q.peak=Math.max(q.peak,gap*u);
        q.start=-Infinity;
      }
      if(q.peak>.07&&gap*u<=.035&&q.gap>gap&&dt>0){
        const speed=Math.max(0,(q.hip-hip)*u/dt);
        const force=.55*smooth(q.peak/.8)+.45*smooth(speed/7);
        q.start=s.live;q.level=hip;
        q.depth=4+4.5*force;
        q.duration=.32+.09*force-.08*smooth(Math.hypot(p.vx,p.vy)/5);
        // The planted shoe brakes first. Keep the incoming direction
        // through compression even if a new stick input reverses it.
        q.carry.set(p.vx,0,p.vy).multiplyScalar(.016/u);
        const support=f.pose[legs[gaps[0]<=gaps[1]?0:1]+2].at;
        const oneFoot=smooth((Math.abs(gaps[1]-gaps[0])*u-.015)/.085);
        q.carry.addScaledVector(support.clone().sub(f.pose[Joint.Hip].at).setY(0),.16*oneFoot)
          .clampLength(0,.055/u);
        q.peak=0;
      }
      q.gap=gap;q.hip=hip;q.time=s.live;
      const age=s.live-q.start;
      if(age<=0||age>=q.duration)continue;
      // Brake fastest on contact, then stand up more slowly. Credit the
      // authored crouch and keep a running foot on its existing path.
      const load=1-(1-clamp(age/.105))**2;
      const recover=1-smooth((age-.105)/(q.duration-.105));
      let drop=Math.min(hip-34,hip-q.level+q.depth*load,10)*recover;
      if(drop<=0)continue;
      const arms=f.contact||f.guided?[Joint.RArm,Joint.LArm]:[];
      // Keep the wrists on the ball. Only use the bend available in the elbows.
      for(const j of arms){
        const a=f.pose[j].at,b=f.pose[j+1].at,c=f.pose[j+2].at;
        const length=a.distanceTo(b)+b.distanceTo(c);
        drop=Math.min(drop,a.y-c.y+Math.sqrt(Math.max(0,length**2-(a.x-c.x)**2-(a.z-c.z)**2)));
      }
      if(drop<=0)continue;
      const pins=[...legs,...arms];
      const delta=q.carry.clone().multiplyScalar(-load*recover);
      // Limit travel to the remaining horizontal reach after the dip.
      // This keeps both feet and the loaded wrists on their original marks.
      if(delta.lengthSq()>0){
        let distance=delta.length();
        delta.normalize();
        for(const j of pins){
          const a=f.pose[j].at,b=f.pose[j+1].at,c=f.pose[j+2].at;
          const length=a.distanceTo(b)+b.distanceTo(c);
          const offset=c.clone().sub(a);
          offset.y+=drop;
          const along=offset.dot(delta);
          distance=Math.min(distance,Math.sqrt(Math.max(0,along*along+length*length-offset.lengthSq()))-along);
        }
        delta.multiplyScalar(Math.max(0,distance));
      }
      delta.y=drop;
      const pose=f.pose.map(q=>({at:q.at.clone(),rotation:q.rotation.clone()}));
      for(const j of pins){
        pose[j+2].at.add(delta);
        if(arms.includes(j))pose[j+3].at.add(delta);
        refitLimb(f.pose,pose,j,0);
      }
      // The detailed digits are independent joints in the same space as
      // the palms. Moving only the two summary finger joints tears the grip.
      if(arms.length)for(let n=digitIndex(-1,0);n<pose.length;n++)pose[n].at.add(delta);
      actor.frame={...f,pose,origin:f.origin.clone().sub(delta)};
    }
  }
  return {apply,reset};
}
