import { Quaternion, type Vector3 } from 'three';
import { EWebAction as Action, PlayPhase as Phase, type MatchState } from '../../sim/types';
import { Joint } from '../toon/mesh';
import { fresh, shoes, type Actor } from './actions/dunkPose';

// A held jumper can lose possession while rising. Core immediately starts
// the inbound, but violationWipe needs 130 ms to cover the outgoing figure.
// Keep a separate display copy. Never feed it back to the driver or flight.
export function createExpiry(){
  type Carry={
    slot:number; actor:Actor; serial:number; possession?:number;
    live:number; origin:Vector3; velocity:Vector3;
    pose:ReturnType<typeof fresh>; ball:Vector3; swing:number; clearance:number;
  };
  type Wipe={
    live:number; owner:number; receiver:Actor; possession?:number;
    serial:number; action:Action; receiverSerial:number; receiverAction:Action;
  };
  let last:Carry|undefined, start:Wipe|undefined;
  function reset(){ last=start=undefined; }
  function apply(s:MatchState,actors:Actor[],ball:Vector3){
    if(s.blocked||!Number.isFinite(s.clock)||s.clock<0||!Number.isFinite(s.live)){
      reset();return;
    }
    const prev=last;
    if(s.phase===Phase.Carry){
      const slot=s.owner,p=s.players[slot],actor=actors[slot],f=actor?.frame;
      if(!p||!f?.contact||s.clock>.1||p.down||p.stun||p.z<=0||
         !(p.actionId===Action.ShotGather||p.actionId===Action.Jumper||p.actionId===Action.Fadeaway)){
        reset();return;
      }
      if(!Number.isFinite(actor.b?.unit)||actor.b.unit<=0){reset();return;}
      const pose=fresh(f.pose),origin=f.origin.clone(),velocity=origin.clone().setScalar(0);
      const grip=ball.clone().divideScalar(actor.b.unit).sub(origin);
      let swing=0;
      if(prev&&start===undefined&&prev.slot===slot&&prev.actor===actor&&
         prev.possession===s.possessionId&&prev.serial===p.actionSerial){
        const dt=s.live-prev.live;
        if(dt===0)return;
        if(dt>0&&dt<=.05){
          velocity.copy(origin).add(pose[0].at).sub(prev.origin).sub(prev.pose[0].at)
            .multiplyScalar(1/dt).clampLength(0,6/actor.b.unit);
          const a=Joint.RArm,b=Joint.LArm;
          const axis=pose[b].at.clone().sub(pose[a].at).normalize();
          const ray=(hand:Vector3,shoulder:Vector3)=>hand.clone().sub(shoulder).projectOnPlane(axis);
          const from=ray(prev.ball,prev.pose[a].at),to=ray(grip,pose[a].at);
          const angle=Math.atan2(axis.dot(from.clone().cross(to)),from.dot(to));
          swing=Math.max(-4,Math.min(4,angle/dt));
        }
      }
      start=undefined;
      last={slot,actor,possession:s.possessionId,serial:p.actionSerial,live:s.live,origin,velocity,pose,
        ball:grip,swing,clearance:Math.min(...shoes(actor.b,f).map(shoe=>shoe.lift))};
      return;
    }
    if(!prev)return;
    const elapsed=s.live-prev.live;
    if(s.phase!==Phase.Inbound||s.message!=='SHOT CLOCK'||elapsed<=0||
       (start===undefined&&elapsed>.05)||s.owner===prev.slot){reset();return;}
    const actor=actors[prev.slot],f=actor?.frame,p=s.players[prev.slot];
    const receiver=s.players[s.owner],target=actors[s.owner];
    if(!p||!receiver||!f||actor!==prev.actor||!target?.frame||target===actor||
       !Number.isFinite(actor.b?.unit)||actor.b.unit<=0){reset();return;}
    // The violation itself changes ownership and can reset both actions.
    // Compare subsequent samples with that inbound, never with the shot.
    start??={live:s.live,owner:s.owner,receiver:target,possession:s.possessionId,
      serial:p.actionSerial,action:p.actionId,
      receiverSerial:receiver.actionSerial,receiverAction:receiver.actionId};
    if(s.live<start.live||s.live-start.live>=.14||s.owner!==start.owner||target!==start.receiver||
       s.possessionId!==start.possession||p.actionSerial!==start.serial||
       p.actionId!==start.action||receiver.actionSerial!==start.receiverSerial||
       receiver.actionId!==start.receiverAction){reset();return;}
    // Coast towards the apex. Rotate the complete grip about the shoulder
    // line so the fitted palms and ball keep their previous separation.
    const coast=.065*(1-Math.exp(-elapsed/.065));
    const origin=prev.origin.clone().addScaledVector(prev.velocity,coast);
    origin.y=Math.max(prev.origin.y-prev.clearance/actor.b.unit,
      origin.y-4.905*elapsed*elapsed/actor.b.unit);
    const pose=fresh(prev.pose),pivot=pose[Joint.RArm].at;
    const axis=pose[Joint.LArm].at.clone().sub(pivot).normalize();
    const turn=new Quaternion().setFromAxisAngle(axis,prev.swing*coast);
    const rotate=(v:Vector3)=>v.sub(pivot).applyQuaternion(turn).add(pivot);
    for(let j=Joint.RArm;j<pose.length;j++){
      if(j>=Joint.LThigh&&j<Joint.LArm)continue;
      if(j!==Joint.RArm)rotate(pose[j].at);
      pose[j].rotation.premultiply(turn);
    }
    const sphere=rotate(prev.ball.clone()).add(origin);
    actor.frame={...f,pose,origin,ball:sphere};
    ball.copy(sphere).multiplyScalar(actor.b.unit);
  }
  return {apply,reset};
}
