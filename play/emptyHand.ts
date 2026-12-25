import { Quaternion, type Vector3 } from 'three';
import { EWebAction as A, PlayPhase as P, WebActionFlags as F, type MatchState } from '../../../src/sim/types';
import { armJoint, clamp, digitIndex, Joint, smooth, v } from '../../../src/render/toon/mesh';
import type { Pose } from '../../../src/render/toon/rig';
import { sides, type Body, type Side } from '../../../src/render/toon/roster';
import { gameBallRadius } from './size';

type Frame={pose:Pose;origin:Vector3;contact:boolean;guided?:boolean};
type Actor={b:Body;frame?:Frame};
const chain=[Joint.Hip,Joint.Chest,Joint.RThigh,Joint.RShin,Joint.LThigh,Joint.LShin];

// A second challenge can come up through the first jumper's withdrawing
// hand. Follow relative motion in court space, independently for each arm.
function passingArm(side:Side){
  const j=armJoint(side),first=digitIndex(side,0);
  const track=Array.from({length:10},()=>({at:v(),last:v(),step:v(),point:v()}));
  const up=v(),span=v(),offset=v(),delta=v(),turn=new Quaternion();
  let angle=0,follow=0,ready=false;
  function reset(){angle=follow=0;ready=false;}
  function apply(f:Frame,u:number,guard:Frame,b:Body,ball:Vector3,dt:number,closing:boolean){
    if(!closing&&!angle)return;
    const {pose,origin}=f,arm=pose[j],elbow=pose[j+1],wrist=pose[j+2];
    const palm=track[1].at.addVectors(wrist.at,origin).multiplyScalar(u);
    if(palm.distanceToSquared(ball)<(gameBallRadius+16*u)**2||
        offset.addVectors(arm.at,origin).multiplyScalar(u).distanceToSquared(ball)<(gameBallRadius+38*u)**2){
      reset();return;
    }
    let pressure=0;
    if(closing){
      track[0].at.copy(wrist.at).lerp(elbow.at,.22).add(origin).multiplyScalar(u);
      track[2].at.addVectors(pose[j+3].at,origin).multiplyScalar(u);
      track[3].at.copy(pose[digitIndex(side,2)+3].at).lerp(wrist.at,-.13).add(origin).multiplyScalar(u);
      for(let i=0;i<chain.length;i++)
        track[4+i].at.addVectors(guard.pose[chain[i]].at,guard.origin).multiplyScalar(b.unit);
      for(const t of track){
        t.step.subVectors(t.at,t.last).multiplyScalar(ready?1/dt:0);
        t.last.copy(t.at);
      }
      if(!ready){ready=true;return;}
      // Check the cuff, palm, knuckles and the end of the open hand
      // against the waist and both passing thighs, including the lead-in.
      for(let n=0;n<=4;n++){
        for(const t of track)t.point.copy(t.at).addScaledVector(t.step,n/60);
        for(let k=4;k<10;k+=2){
          const root=track[k].point;
          span.subVectors(track[k+1].point,root);
          const size=Math.max(.0001,span.lengthSq());
          // Projected paths are less certain further out. A glancing
          // pass outside the fitted leg should leave the arm alone.
          const width=((k===4?8.3:6.1)-.14*n*n)*b.unit;
          for(let i=0;i<4;i++){
            offset.subVectors(track[i].point,root);
            offset.addScaledVector(span,-clamp(offset.dot(span)/size));
            const near=smooth((width-offset.length())/(3.3*b.unit));
            pressure=Math.max(pressure,near*(1-.08*n));
          }
        }
      }
    }
    angle+=clamp(.86*pressure-angle,-dt*6,dt*8.1);
    if(!angle){follow=0;return;}
    // Swing the upper link back under the shoulder. Carry the forearm
    // and open hand together, keeping the original palm and finger curl.
    up.set(0,1,0).applyQuaternion(pose[Joint.Chest].rotation);
    turn.setFromAxisAngle(up,side*angle);
    span.subVectors(elbow.at,arm.at);
    delta.copy(span).applyQuaternion(turn).sub(span);
    arm.rotation.premultiply(turn);
    // Let the forearm follow a folding upper arm when the wrist would
    // double back onto the shoulder. While it is extended, keep the
    // fingertips moving clear of the leg. Ease out into the planted step.
    const fold=smooth((18-wrist.at.distanceTo(arm.at))/3);
    const close=smooth((13-offset.addVectors(wrist.at,delta).distanceTo(arm.at))/6);
    const swing=.8*angle*close*fold;
    follow+=clamp(swing-follow,-dt*7.4,dt*17);
    turn.setFromAxisAngle(up,side*follow);
    const shift=(k:number)=>{
      const node=pose[k];
      node.at.sub(elbow.at).applyQuaternion(turn).add(elbow.at).add(delta);
      node.rotation.premultiply(turn);
    };
    shift(j+2);shift(j+3);
    for(let k=first;k<first+19;k++)shift(k);
    elbow.at.add(delta);
    elbow.rotation.premultiply(turn);
  }
  return {apply,reset};
}

export function createEmptyHand(){
  const arms=sides.map(passingArm);
  let last=-Infinity,slot=-1,partner=-1,serial=-1,source=-1;
  let possession:number|undefined,exiting=false;
  function reset(){
    last=-Infinity;slot=partner=serial=source=-1;possession=undefined;exiting=false;
    for(const arm of arms)arm.reset();
  }
  function apply(s:MatchState,actors:readonly Actor[],ball:Vector3){
    const dt=s.live-last;
    if(!dt)return;
    if(dt<0||dt>.04)reset();
    const p=s.players[s.owner],q=s.players[s.actor];
    if(!p||!q||!s.blocked||s.phase!==P.Loose||s.freeze||s.paused||s.stop||s.ultimate||s.oop||
       s.rimHit||s.dunkPoster||q.actionId!==A.Block||q.actionPartner!==p.index||p.team===q.team||
       p.down||q.down||p.stun||q.stun||((p.actionFlags|q.actionFlags)&(F.Poster|F.Ultimate|F.Signature))||
       p.hold||p.reach||q.hold||q.reach||actors.some(a=>a.frame?.contact||a.frame?.guided)){reset();return;}
    const a=actors[p.index],b=actors[q.index];
    if(!a?.frame||!b?.frame){reset();return;}
    const repeated=p.actionId===A.Block&&q.air>0&&p.air>q.air&&q.z>0&&p.z>0&&
      !!(p.actionFlags&q.actionFlags&F.Airborne)&&p.air<=(s.playElapsed??0);
    const same=possession===s.possessionId&&slot===p.index&&partner===q.index&&serial===q.actionSerial;
    if(repeated){
      if(!same||exiting||source!==p.actionSerial){
        reset();possession=s.possessionId;slot=p.index;partner=q.index;serial=q.actionSerial;
      }
    }else{
      // Carry only this challenge through its own grounded recovery.
      if(!same||p.actionId!==A.Idle||p.air||p.z||(exiting&&source!==p.actionSerial)){reset();return;}
      exiting=true;
    }
    source=p.actionSerial;last=s.live;
    for(const arm of arms)arm.apply(a.frame,a.b.unit,b.frame,b.b,ball,dt,repeated);
  }
  return {apply,reset};
}
