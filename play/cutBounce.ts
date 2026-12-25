// Proposed sibling of flight.ts. All distances outside the rig are metres.
import type {Vector3} from 'three';
import {EWebAction as A,PlayPhase as P,WebActionFlags as F,type MatchState} from '../../../src/sim/types';
import {inMotion} from '../../../src/render/2d/anticipation';
import {Joint,clamp,digitIndex,fingerPath,smooth,v} from '../../../src/render/toon/mesh';
import {fingerPads} from '../../../src/render/toon/grip';
import type {Pose} from '../../../src/render/toon/rig';
import type {Body} from '../../../src/render/toon/roster';
import {soleHeight} from '../../../src/render/toon/shoes';
import {gameBallRadius as radius} from './size';

type Actor={b:Body;frame?:{pose:Pose;origin:Vector3;contact:boolean;guided?:boolean}};
const feet=[Joint.RFoot,Joint.LFoot],hands=[Joint.RPalm,Joint.LPalm];
const pads=([-1,1] as const).map(side=>fingerPads.flatMap((radii,f)=>{
  const path=fingerPath(side,f);
  return radii.map((r,i)=>({j:digitIndex(side,f)+i,tip:path[i+1].clone().sub(path[i]),r}));
}));
// Knit and calf profile from the lower quarter of the thigh to the ankle
// in eighths of each bone. Allow for the rear displacement of the calf.
const profile=[3.8,3.44,3.34,3.4,4,4.45,4,3.35,2.8,2.8,2.8];

// A cancelled windup keeps its ordinary carrier flag even when the low
// bounce is well beyond either hand. Route that free part around the shins.
// Never change its height, attach it to a hand or advance the play.
export function createBounceLane(){
  const forward=v(),outside=v(),step=v(),aim=v(),point=v(),toe=v(),up=v(),knee=v(),ankle=v(),hip=v();
  const history=new Map<Actor,Vector3[]>(),from=v(),delta=v();
  const centre=v(),proposal=v();
  let owner=-1,serial=-1,possession=-1,offset=0,travel=0;
  let rebound=0,shoe=0,top=0;
  function reset(){
    owner=serial=possession=-1;
    offset=travel=rebound=shoe=top=0;
    history.clear();
    outside.setScalar(0);
  }
  function inHand(actor:Actor,ball:Vector3){
    const {pose,origin}=actor.frame!,u=actor.b.unit,r=radius/u;
    centre.copy(ball).multiplyScalar(1/u).sub(origin);
    for(let i=0;i<hands.length;i++){
      const wrist=pose[hands[i]];
      if(wrist.at.distanceToSquared(centre)>(r+10)**2)continue;
      point.set(0,-3.74,0).applyQuaternion(wrist.rotation).add(wrist.at);
      if(wrist.at.distanceToSquared(centre)<(r+1.3)**2||point.distanceToSquared(centre)<(r+2)**2)return true;
      for(const pad of pads[i]){
        const q=pose[pad.j];
        point.copy(pad.tip).applyQuaternion(q.rotation).add(q.at);
        if(point.distanceToSquared(centre)<(r+pad.r)**2)return true;
      }
    }
    return false;
  }
  function steer(s:MatchState,actors:readonly Actor[]|undefined,ball:Vector3,previous:Vector3,continuous:boolean){
    const p=s.players[s.owner],carrier=actors?.[s.owner];
    if(!continuous||!actors||actors.length!==s.players.length||p?.index!==s.owner||!carrier?.frame?.contact||
       s.phase!==P.Tell||s.caller!==s.owner||s.possessionId===undefined||
       s.stop||s.paused||s.freeze||s.rimHit||s.blocked||s.oop||s.ultimate||p.air||p.down||p.stun||
       p.actionId!==A.UltimateExec||p.actionFlags&F.ReleasePassed)return reset();
    const cue=inMotion(s,p.index);
    if(!cue)return reset();
    const {pose,origin}=carrier.frame,unit=carrier.b.unit;
    if(ball.y>radius+unit*(origin.y+Math.max(pose[Joint.RShin].at.y,pose[Joint.LShin].at.y)))return reset();
    // A receiving, guided or genuinely reachable ball belongs to the hand solver.
    for(const a of actors)if(!a.frame||a.frame.guided||(a!==carrier&&a.frame.contact)||inHand(a,ball))return reset();
    if(owner!==s.owner||serial!==p.actionSerial||possession!==s.possessionId)reset();
    step.subVectors(ball,previous).addScaledVector(outside,offset);
    aim.set(s.ballX-ball.x,0,s.ballY-ball.z);
    if(!cue.interruptedTell)reset();
    if(owner<0){
      // Acquire only on a measured, low crossing of the body toward the
      // ordinary game socket. Replays without a lead-in cannot start a bend.
      forward.set(p.faceX,0,p.faceY).normalize();
      point.copy(origin).multiplyScalar(unit).sub(ball);
      const speed=step.dot(forward);
      if(!speed||step.dot(aim)<=0||aim.lengthSq()<radius*radius)return;
      forward.multiplyScalar(Math.sign(speed));
      if(point.dot(forward)<0||point.dot(forward)>aim.dot(forward))return;
      outside.set(forward.z,0,-forward.x);
      if(outside.dot(point)>0)outside.negate();
      owner=s.owner;serial=p.actionSerial;possession=s.possessionId;
    }

    let required=0,approach=0;
    // Test the full sphere against short sections of the worn lower leg.
    // Project the exclusion onto one persistent side of the incoming lane.
    // Changing to a fresh radial normal at the axis would flip the leather.
    for(const a of actors){
      const {pose,origin}=a.frame!,u=a.b.unit;
      const along=point.copy(origin).multiplyScalar(u).sub(ball).dot(forward);
      if((!cue.interruptedTell&&a!==carrier)||Math.abs(along)>a.b.height*.65){history.delete(a);continue;}
      let cursor=0;
      const marks=history.get(a)??[];
      history.set(a,marks);
      for(const j of feet){
        const foot=pose[j];
        knee.copy(pose[j-1].at).add(origin).multiplyScalar(u);
        ankle.copy(foot.at).add(origin).multiplyScalar(u);
        hip.copy(pose[j-2].at).add(origin).multiplyScalar(u);
        toe.set(0,0,1).applyQuaternion(foot.rotation);
        up.set(0,1,0).applyQuaternion(foot.rotation);
        const floor=ankle.y-soleHeight(Math.atan2(-toe.y,up.y))*Math.hypot(toe.y,up.y)*u;
        const planted=1-smooth(floor/radius);
        function guard(width:number){
          const old=marks[cursor];
          if(old)from.subVectors(old,previous);
          (marks[cursor++]??=v()).copy(point);
          if(!cue!.interruptedTell)return;
          point.sub(ball);
          const r=radius+width*u,h=outside.dot(point),d=forward.dot(point);
          if(Math.abs(h)>=r||Math.abs(point.y)>2*r)return;
          const square=r*r-point.y*point.y-d*d;
          if(square>0){
            const clearance=h+Math.sqrt(square);
            if(clearance>required){
              required=clearance;
              if(ball.y<=radius&&planted>0){
                shoe=radius+2*(ankle.y-floor);
                top=knee.y+radius*.4;
              }
            }
          }
          // A moving calf can cross between two clear samples. Solve the
          // closest point on the relative segment on the same outward side.
          if(old&&from.dot(outside)<0&&h<=required){
            const q=Math.min(r*r,from.lengthSq());
            const clips=(shift:number)=>{
              delta.subVectors(point,from).addScaledVector(outside,-shift);
              const t=clamp(-from.dot(delta)/Math.max(1e-9,delta.lengthSq()));
              return delta.multiplyScalar(t).add(from).lengthSq()<q-1e-10;
            };
            if(clips(required)){
              let lo=required,hi=radius*3;
              if(clips(hi)){required=Infinity;return;}
              while(hi-lo>.0001){
                const mid=(lo+hi)*.5;
                if(clips(mid))lo=mid;else hi=mid;
              }
              required=hi;
            }
          }
          // Allow the approaching stance to unfold through one shank.
          // At the exit let the raised foot leave the lane with the ball.
          const before=a===carrier?along:d;
          const span=before>0?knee.distanceTo(ankle)+2*radius:radius*(a===carrier?3.45:2.55);
          const clearance=1-smooth(Math.hypot(before/span,point.y/(2*r)));
          if(a===carrier||before<r||aim.dot(forward)>radius)
            approach=Math.max(approach,(h+r)*clearance);
        }
        for(let k=-2;k<=8;k++){
          point.copy(knee).lerp(k<0?hip:ankle,Math.abs(k)/8);
          guard(profile[k+2]);
        }
        point.copy(ankle).addScaledVector(toe,-1.4*u).addScaledVector(up,-u);guard(3.75);
        point.copy(ankle).addScaledVector(toe,3*u).addScaledVector(up,-1.7*u);guard(3.85);
        point.copy(ankle).addScaledVector(toe,7*u).addScaledVector(up,-2*u);guard(4.25+.18*planted);
      }
    }
    if(!cue.interruptedTell)return;
    // Carry lateral momentum across the gap between two passing legs.
    // The next rising stroke returns to the original lane on clearance.
    const distance=step.length();
    if(step.y<0&&travel>0&&aim.dot(forward)>0){
      const coast=Math.exp(-distance/(radius*3))*smooth(aim.dot(forward)/distance);
      approach=Math.max(approach,offset+Math.min(travel,distance*.65)*coast);
    }
    if(step.y<0&&required>0)approach=Math.max(approach,offset);
    if(ball.y<=radius&&required&&top>shoe)rebound=Math.max(offset,required);
    if(rebound)approach=rebound*(1-smooth((ball.y-shoe)/(top-shoe)));
    // Ease away from a passing shin instead of dropping all its pressure
    // as soon as the last cross-section clears the approaching sphere.
    const release=offset+Math.min(0,travel)-distance*.48;
    const next=Math.max(required,approach,release);
    if(!Number.isFinite(next)||next>radius*3)return reset();
    proposal.copy(ball).addScaledVector(outside,next);
    for(const a of actors)if(inHand(a,proposal))return reset();
    travel=next-offset;
    offset=next;
    ball.copy(proposal);
  }
  return {reset,steer};
}
