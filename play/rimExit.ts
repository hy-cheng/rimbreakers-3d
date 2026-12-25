import {Quaternion,type Vector3} from 'three';
import {PlayPhase as P,type MatchState} from '../../../src/sim/types';
import {Joint,armJoint,clamp,digitIndex,fingerPath,smooth,v} from '../../../src/render/toon/mesh';
import type {Pose} from '../../../src/render/toon/rig';
import {sides,type Side} from '../../../src/render/toon/roster';
import {gameBallRadius} from './size';
import {rimHold} from './actions/rimHands';

type Actor={b:{unit:number},frame?:{pose:Pose,origin:Vector3,contact:boolean}};

// A free elbow can swing back across the drop after the hand leaves the
// rim. Swing the upper arm and forearm separately and keep the wrist and
// curled digits rigidly attached to the forearm. Never redirect the ball
// or turn a gripping hand to solve a loose-ball contact.
export function createRimExit(){
  let last:MatchState|undefined,at=-Infinity,slot=-1,hold=0;
  const rest=new Quaternion(),arms=Array.from({length:12},()=>({
    upper:new Quaternion(),lower:new Quaternion(),time:-Infinity,
    shoulder:v(),elbow:v(),wrist:v()
  }));
  function reset(){
    last=undefined;
    at=-Infinity;
    slot=-1;
    for(const arm of arms)arm.time=-Infinity;
  }
  function apply(s:MatchState & {finishAge?:number},actors:readonly Actor[],ball:Vector3){
    const prev=last;
    const dt=prev?s.live-prev.live:0;
    if(s.phase===P.Dunk&&!s.blocked&&!s.rimHit&&!s.stop){
      const p=s.players[s.owner];
      if(p&&(!prev||prev.phase!==P.Dunk||prev.owner!==s.owner||
          prev.players[s.owner].actionSerial!==p.actionSerial||dt<0||dt>.21)){
        reset();
        slot=s.owner;
        hold=rimHold(s,p);
      }
      last=s;
      return;
    }
    const final=s.phase===P.Final;
    if(!prev||slot<0||s.blocked||s.rimHit||s.stop||(!final&&s.phase!==P.Inbound)||dt<0){
      if(last)reset();
      return;
    }
    if(prev.phase===P.Dunk){
      const p=prev.players[slot],age=final?s.finishAge??0:0;
      if(dt-age>.21||s.score[p.team]<=prev.score[p.team]||s.players[slot].dunks<=p.dunks){
        reset();return;
      }
      at=s.live-age;
    }
    const beat=(s.live-at)*60;
    if(beat>63||(!final&&(s.playElapsed??0)>0)){reset();return;}
    last=s;
    if(dt<=0)return;
    // A downed player can delay the inbound by a full bounce. Fade
    // before pickup so the next held action has no residual correction.
    const receiver=s.players[s.owner];
    const distance=final||!receiver?Infinity:Math.hypot(receiver.x-s.ballX,receiver.y-s.ballY);
    let wait=39-beat;
    if(receiver&&!final)for(const p of s.players)if(p.team===receiver.team)wait=Math.max(wait,60*p.down);
    const fade=(1-smooth((beat-54)/9))*(1-smooth((1.69-distance)/.45)*(1-smooth(wait/6)));
    for(let i=0;i<actors.length;i++){
      const {b,frame}=actors[i];
      if(!frame||frame.contact||i===slot&&beat<hold+.1)continue;
      const centre=ball.clone().multiplyScalar(1/b.unit).sub(frame.origin);
      for(const side of sides){
        const track=arms[2*i+(side>0?1:0)];
        const j=armJoint(side);
        const change=swing(frame.pose,j,side,centre,b.unit,track,fade,dt,beat);
        if(change)frame.pose=change;
      }
    }
  }
  const fingers=sides.map(side=>Array.from({length:5},(_,n)=>{
    const points=fingerPath(side,n);
    return {id:digitIndex(side,n)+points.length-2,end:points.at(-1)!.sub(points.at(-2)!)};
  }));
  const axis=v(),heading=v(),nearest=v(),offset=v(),line=v(),end=v(),tip=v(),zero=v();
  const turn=new Quaternion(),aim=new Quaternion(),delta=new Quaternion();
  function swing(pose:Pose,j:number,side:Side,centre:Vector3,u:number,track:typeof arms[number],
                 weight:number,dt:number,beat:number){
    const shoulder=pose[j].at,elbow=pose[j+1].at,wrist=pose[j+2].at;
    if(!weight||(shoulder.distanceToSquared(centre)>(1.16/u)**2&&
      (track.upper.w===1&&track.lower.w===1||beat-track.time>1.5)))return;
    const radius=gameBallRadius/u;
    const ready=beat-track.time<=1.5;
    const originalElbow=elbow,originalWrist=wrist;
    if(!ready){track.upper.identity();track.lower.identity();}
    function pivot(root:Vector3,link:Vector3,q:Quaternion,lower:boolean){
      const toward=centre.clone().sub(root),distance=toward.length();
      if(distance<.001)return;
      heading.copy(toward).multiplyScalar(1/distance);
      aim.copy(q).slerp(rest,1-Math.exp(-dt*16));
      const lastRoot=lower?track.elbow:track.shoulder;
      const before=lower?track.wrist:track.elbow;
      if(ready&&q.w<.99999){
        const prev=before.clone().sub(lastRoot);
        delta.setFromUnitVectors(end.copy(link).normalize(),prev.normalize());
        aim.slerp(delta,.36);
      }
      let worst=0,bound=0;
      function test(start:Vector3,finish:Vector3,r:number){
        line.subVectors(finish,start);
        const a=clamp(offset.subVectors(toward,start).dot(line)/Math.max(.001,line.lengthSq()));
        offset.copy(start).addScaledVector(line,a);
        const depth=r-offset.distanceTo(toward);
        if(depth>worst){worst=depth;bound=r;nearest.copy(offset);}
      }
      // Project the nearest point on each limb out of the ball. The
      // cosine rule gives the tangent angle at the shoulder or elbow.
      for(let pass=0;pass<8;pass++){
        worst=0;
        end.copy(link).applyQuaternion(aim);
        test(zero,end,radius+(lower?3.25:3.83));
        if(lower)for(const {id,end:ext} of fingers[side>0?1:0]){
          tip.copy(ext).applyQuaternion(pose[id].rotation).add(pose[id].at).sub(originalElbow).applyQuaternion(aim);
          test(end,tip,radius+1.77);
        }
        if(worst<.02)break;
        const reach=nearest.length();
        if(reach<.1)break;
        nearest.multiplyScalar(1/reach);
        const arc=Math.acos(clamp((distance*distance+reach*reach-bound*bound)/(2*reach*distance),-1,1));
        const yaw=arc-Math.acos(clamp(nearest.dot(heading),-1,1));
        axis.crossVectors(heading,nearest);
        if(axis.lengthSq()<1e-6)axis.crossVectors(heading,offset.subVectors(root,pose[Joint.Chest].at));
        if(axis.lengthSq()<1e-6||yaw<=0)break;
        aim.premultiply(turn.setFromAxisAngle(axis.normalize(),yaw));
      }
      const span=aim.angleTo(rest);
      if(span>.001)aim.slerp(rest,1-weight*Math.min(1,1.56/span));
      if(ready&&weight>.98&&(q.w<.99999||aim.w<.99999)){
        const to=end.copy(link).applyQuaternion(aim).normalize();
        const last=offset.subVectors(before,root).normalize();
        const arc=last.angleTo(to),limit=dt*(lower?29:25);
        if(arc>limit)aim.premultiply(turn.setFromUnitVectors(to,last).slerp(rest,limit/arc));
      }
      q.copy(aim);
      if(q.angleTo(rest)<.003)q.identity();
    }
    const upper=originalElbow.clone().sub(shoulder),lower=originalWrist.clone().sub(originalElbow);
    pivot(shoulder,upper,track.upper,false);
    const bend=upper.applyQuaternion(track.upper).add(shoulder);
    pivot(bend,lower,track.lower,true);
    track.time=beat;
    track.shoulder.copy(shoulder);
    track.elbow.copy(bend);track.wrist.copy(lower).applyQuaternion(track.lower).add(bend);
    if(track.upper.w===1&&track.lower.w===1)return;
    // Keep the driver's previous pose clean for its next step.
    const out=pose.slice();
    out[j]={at:shoulder.clone(),rotation:pose[j].rotation.clone().premultiply(track.upper)};
    out[j+1]={at:bend,rotation:pose[j+1].rotation.clone().premultiply(track.lower)};
    const rotate=(index:number)=>{
      const part=pose[index];
      out[index]={
        at:part.at.clone().sub(originalElbow).applyQuaternion(track.lower).add(bend),
        rotation:part.rotation.clone().premultiply(track.lower),
      };
    };
    rotate(j+2);rotate(j+3);
    const digit=digitIndex(side,0);
    for(let k=digit;k<digit+19;k++)rotate(k);
    return out;
  }
  return {apply,reset};
}
