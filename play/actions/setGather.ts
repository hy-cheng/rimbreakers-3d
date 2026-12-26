import { Quaternion, type Vector3 } from 'three';
import { EWebAction as A, PlayPhase as P, type MatchState } from '../../../sim/types';
import { Joint, ankleY, armJoint, armLength, clamp, digitIndex, foreLength, hipY, kneeY, legJoint, mix, v } from '../../toon/mesh';
import { reach, yawPitch } from '../../toon/rig';
import { sides, type Body } from '../../toon/roster';
import { soleHeight } from '../../toon/shoes';
import type { Frame } from '../performance';
import { type Actor, type Shoe, fresh, horizontal, local, shoes, step, world, wrap } from './dunkPose';

type Brake={slot:number;feet:Shoe[];hip:Vector3;lean:Vector3;time:number};
type Settle=Brake&{post:number;land:number;settle:number};

// A short gather can begin just as the dribbler finishes decelerating.
// Use the actual loaded shoe, including when the authored stance leads
// with the other leg. The command and the next takeoff keep their clocks.
export function createSetGather(){
  let brake:Brake|undefined,load:Settle|undefined;
  function reset(){brake=load=undefined;}
  function apply(s:MatchState,actors:Actor[]){
    const p=s.players[s.owner],a=actors[s.owner],f=a?.frame;
    if(!p||!f||s.stop||s.ultimate||s.blocked||s.oop||s.rimHit||p.down||p.stun)return reset();
    const {b}=a,t=s.live,act=p.actionId;
    const low=act===A.Dribble&&s.phase===P.Carry&&!p.z&&Math.hypot(p.vx,p.vy)<2.5;
    const take=act===A.ShotGather&&s.phase===P.Carry&&Math.abs(p.actionSpan-.15)<.003;
    const next=s.phase===P.Dunk&&act>=A.Dunk_OneHand&&act<=A.Dunk_Windmill;
    if(low){
      load=undefined;
      const distance=Math.hypot((p.team?-1:1)*(s.courtLen/2-s.rimInset)-p.x,p.y);
      brake=distance<3.3?{time:t,slot:p.index,hip:world(f.pose[Joint.Hip].at,f,b),
        lean:f.pose[Joint.Neck].at.clone().sub(f.pose[Joint.Hip].at).normalize(),feet:shoes(b,f)}:undefined;
      return;
    }
    if(!take&&!next)return reset();
    if(brake&&brake.slot===p.index&&take&&t-brake.time<.05){
      const post=brake.feet[0].lift<=brake.feet[1].lift?0:1;
      const foot=brake.feet[post],planned=shoes(b,f);
      const gap=horizontal(foot.at,planned[post].at);
      const free=horizontal(brake.feet[1-post].at,planned[1-post].at);
      if(foot.lift<.035&&Math.max(gap,free)>.215){
        const land=clamp(free/6.5,.045,.084);
        load={...brake,post,land,settle:land+clamp(gap/5.4,.068,.127)};
      }
    }
    brake=undefined;
    if(!load||load.slot!==p.index||t<load.time||t-load.time>.51)return reset();
    const elapsed=t-load.time,feet=shoes(b,f);
    const hip=world(f.pose[Joint.Hip].at,f,b);
    const release=step(load.land,load.settle,elapsed);
    if(release===1&&elapsed>=.158)return reset();
    f.pose=fresh(f.pose);
    for(const [k,goal] of feet.entries()){
      const start=load.feet[k],holding=k===load.post;
      const w=holding?release:1-Math.pow(1-clamp(elapsed/load.land),1.28);
      const toe=holding ? Math.sin(Math.PI*release) : 0;
      const height=mix(start.lift,goal.lift,w)+toe*.078;
      goal.at.lerp(start.at,1-w);
      goal.pitch=mix(start.pitch,goal.pitch,w)+toe*.24;
      goal.yaw=start.yaw+wrap(goal.yaw-start.yaw)*w;
      goal.at.y=soleHeight(goal.pitch)*b.unit+height;
    }
    const fold=Math.min(0,(load.hip.y-hip.y)*(1-step(0,.158,elapsed)));
    const spine=f.pose[Joint.Neck].at.clone().sub(f.pose[Joint.Hip].at).normalize();
    const lean=new Quaternion().slerp(new Quaternion().setFromUnitVectors(spine,load.lean),1-step(0,.111,elapsed));
    settle(b,f,feet,fold,1-release,lean);
  }
  return {apply,reset};
}

function settle(b:Body,f:Frame,feet:Shoe[],drop:number,strength:number,lean:Quaternion){
  const pose=f.pose;
  // A live arm is already lifting the ball. Give the hips enough room
  // to bend over the post, carrying the shoulders without moving the grip.
  for(const [k,side] of sides.entries()){
    const thigh=world(pose[legJoint(side)].at,f,b),foot=feet[k].at;
    const range=(hipY-ankleY-.03)*b.unit;
    const height=Math.sqrt(Math.max(0,range**2-horizontal(thigh,foot)**2));
    drop=Math.min(drop,Math.max(-.125,foot.y+height-thigh.y)*strength);
  }
  const shift=drop/b.unit;
  const pivot=pose[Joint.Hip].at.clone();
  const carry=(at:Vector3)=>{
    at.sub(pivot).applyQuaternion(lean).add(pivot);
    at.y+=shift;
  };
  pose[Joint.Hip].at.y+=shift;
  for(let i=Joint.Spine;i<=Joint.Head;i++){
    carry(pose[i].at);
    pose[i].rotation.premultiply(lean);
  }
  for(const [k,side] of sides.entries()){
    const foot=feet[k],leg=legJoint(side),arm=armJoint(side);
    if(shift||lean.w<1){
      const shoulder=pose[arm].at,hand=pose[arm+2].at;
      const elbow=pose[arm+1].at.clone().sub(shoulder);
      const across=v(1,0,0).applyQuaternion(pose[arm].rotation);
      carry(shoulder);
      const wrist=reach(pose,arm,shoulder,hand,elbow,armLength,foreLength,across);
      const delta=wrist.sub(hand);
      for(let j=arm+2;j<=arm+3;j++)pose[j].at.add(delta);
      const first=digitIndex(side,0);
      for(let j=first;j<digitIndex(side,4)+3;j++)pose[j].at.add(delta);
    }
    const thigh=pose[leg].at;
    const knee=pose[leg+1].at.clone().sub(thigh);
    thigh.y+=shift;
    const lat=v(Math.cos(foot.yaw),0,-Math.sin(foot.yaw));
    knee.normalize().lerp(v(-lat.z,0,lat.x),strength);
    const end=reach(pose,leg,thigh,local(foot.at,f,b),knee,hipY-kneeY,kneeY-ankleY,lat);
    pose[leg+2].at.copy(end);
    pose[leg+2].rotation.copy(yawPitch(foot.yaw,foot.pitch));
  }
}
