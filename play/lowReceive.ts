import {Quaternion,type Vector3} from 'three';
import {EWebAction as A, PlayPhase as P, WebActionFlags as F,type MatchState} from '../../../src/sim/types';
import {inMotion} from '../../../src/render/2d/anticipation';
import {armJoint,armLength,clamp,foreLength,Joint,smooth,v,wrap} from '../../../src/render/toon/mesh';
import {grip,reach} from '../../../src/render/toon/rig';
import {soleHeight} from '../../../src/render/toon/shoes';
import {sides,type Body,type Side} from '../../../src/render/toon/roster';
import type {Frame} from './performance';
import {gameBallRadius as radius} from './size';

// A grounded swipe can end in a low catch without a pass or CatchBall clip.
// Work from the shown bounce, after flight. Keep the outgoing owner and
// free leather untouched. Only the confirmed new owner can move a socket.
export function createLowReceive(){
  type Actor={b:Body;frame?:Frame};
  const prior=v(),wing=v(),ahead=v(),up=v(0,1),point=v();
  const across=.066,finish=.2;
  let last=-Infinity,owner=-1,slot=-1,serial=-1,possession=-1,lead:Side=-1;
  let until=Infinity,touch=-Infinity,lag=0,ready=false;
  function reset(){
    last=touch=-Infinity;owner=slot=serial=possession=-1;until=Infinity;ready=false;
  }
  function supported(f:Frame){
    for(const j of [Joint.RFoot,Joint.LFoot]){
      const shoe=f.pose[j],z=point.set(0,0,1).applyQuaternion(shoe.rotation).y;
      const y=point.set(0,1,0).applyQuaternion(shoe.rotation).y;
      if(Math.abs(shoe.at.y+f.origin.y-soleHeight(Math.atan2(-z,y))*Math.hypot(z,y))<.32)return true;
    }
    return false;
  }
  function apply(s:MatchState,actors:readonly Actor[],ball:Vector3){
    const dt=s.live-last,carrier=s.players[s.owner];
    if(!dt)return;
    if(s.phase!==P.Tell&&slot<0)return;
    if(!carrier||s.stop||s.paused||s.freeze||s.oop||s.ultimate||s.blocked||s.rimHit||s.dunkPoster||
      s.possessionId===undefined||!actors[s.owner]?.frame?.contact||actors[s.owner].frame!.guided)return reset();
    if(dt<0||dt>.034)reset();
    const approach=inMotion(s,s.owner),free=s.phase===P.Tell;
    if(free){
      // Both ends have to be coming out of the same interrupted action.
      if(!approach?.interruptedTell||approach.next!==A.Idle||!approach.until)return reset();
      const p=s.players.find(q=>q.team!==s.team&&q.actionId===A.Swipe&&q.actionPartner===s.owner);
      const cue=p&&inMotion(s,p.index);
      if(!p||!cue||cue.next!==A.Idle||!cue.until||cue.until!==approach.until||!p.reach||p.reach>cue.until+.018||
        p.down||p.stun||p.air||p.z||p.hold||carrier.air||carrier.z||carrier.actionFlags&F.ReleasePassed)return reset();
      if(owner!==s.owner||p.index!==slot||p.actionSerial!==serial||possession!==s.possessionId){
        reset();owner=s.owner;slot=p.index;serial=p.actionSerial;possession=s.possessionId;
        last=s.live;prior.copy(ball);return;
      }
      const a=actors[slot],other=actors[owner],f=a.frame;
      if(until!==Infinity&&Math.abs(until-dt-cue.until)>.003)return reset();
      if(!f||f.contact||f.guided||!supported(f)||ball.y<=prior.y||
        ball.y>(f.pose[Joint.Hip].at.y+f.origin.y)*a.b.unit||Math.hypot(ball.x-p.x,ball.z-p.y)>a.b.height*.31)return reset();
      for(const j of [Joint.RPalm,Joint.LPalm]){
        point.addVectors(other.frame!.pose[j].at,other.frame!.origin).multiplyScalar(other.b.unit);
        if(point.distanceTo(ball)<radius+9*other.b.unit)return reset();
      }
      if(until===Infinity){
        ahead.set(carrier.x-p.x,0,carrier.y-p.y).normalize();
        wing.set(ahead.z,0,-ahead.x);
        const lateral=wing.dot(point.set(ball.x-p.x,0,ball.z-p.y));
        if(Math.abs(lateral)<radius*.72)return reset();
        lead=lateral<0?-1:1;
        wing.multiplyScalar(lead);
      }
      until=cue.until;
      prior.copy(ball);
    }else{
      if(slot<0||!Number.isFinite(until)||s.phase!==P.Carry||s.owner!==slot||carrier.team!==s.team||
        carrier.actionId!==A.Idle||carrier.down||carrier.stun||carrier.air||carrier.z||carrier.reach||carrier.hold||
        !supported(actors[slot].frame!))return reset();
      if(touch===-Infinity){
        if(!ready||Math.abs(until-dt)>.003||s.possessionId===possession||carrier.actionSerial===serial||
          s.players[owner].team===carrier.team||ball.y<=prior.y)return reset();
        touch=s.live;serial=carrier.actionSerial;possession=s.possessionId;
      }
      if(possession!==s.possessionId||serial!==carrier.actionSerial||s.live-touch>=finish)return reset();
    }
    last=s.live;
    const {b,frame}=actors[slot],{origin,pose}=frame!,unit=b.unit,r=radius/unit;
    const hip=pose[Joint.Hip].at,chest=pose[Joint.Chest];
    const age=free?-until:s.live-touch;
    const take=smooth((age+.133)/.106),release=smooth((age-.076)/(finish-.076));
    // Hinge from the hip. Preserve the planted pelvis, legs and worn shoes.
    const lean=take*(1-smooth((age+.022)/.13));
    const turn=new Quaternion().setFromAxisAngle(up,lead*.29*lean)
      .multiply(new Quaternion().setFromAxisAngle(v(wing.z,0,-wing.x),.15*lean));
    if(lean)for(let j=1;j<pose.length;j++){
      if(j>=Joint.RThigh&&j<=Joint.RFoot||j>=Joint.LThigh&&j<=Joint.LFoot)continue;
      pose[j].at.sub(hip).applyQuaternion(turn).add(hip);
      pose[j].rotation.premultiply(turn);
    }
    const original=ball.clone().multiplyScalar(1/unit).sub(origin),centre=original.clone();
    if(!free){
      // Cushion on the approaching side, then carry the pocket around
      // each fitted thigh at the existing height into the unmodified grip.
      const radial=centre.clone().sub(hip).setY(0);
      const angle=(d:Vector3)=>Math.atan2(d.dot(wing),d.dot(ahead));
      if(!age){
        point.copy(prior).multiplyScalar(1/unit).sub(origin).sub(hip);
        lag=clamp(angle(point),0,1.98);
      }
      const phase=clamp(age/across);
      const cross=(lag+.51*phase)*(1-phase)-.075*phase-25*Math.max(age-across,0);
      const arc=wrap(cross-angle(radial))*(1-smooth((age-across)/(finish-across)));
      const axis=radial.clone().normalize().applyAxisAngle(up,lead*arc);
      let length=r+7.46+clamp((centre.y-hip.y)*.09,0,1.1);
      for(const j of [Joint.RThigh,Joint.LThigh])for(let k=0;k<=6;k++){
        point.lerpVectors(pose[j].at,pose[j+1].at,k/10).sub(hip);
        point.y+=hip.y-centre.y;
        const d=point.dot(axis),room=(r+6.55*b.build)**2+d*d-point.lengthSq();
        if(room>0)length=Math.max(length,d+Math.sqrt(room));
      }
      length+=.80*(1-smooth(age/.02))+Math.max(0,radial.length()-length)*smooth((age-.069)/.114);
      centre.copy(hip).addScaledVector(axis,length).setY(original.y);
      frame!.ball.set(centre.x+origin.x,frame!.ball.y,centre.z+origin.z);
      ball.set(frame!.ball.x*unit,ball.y,frame!.ball.z*unit);
    }
    for(const side of sides){
      const first=side===lead,j=armJoint(side),root=pose[j].at,palm=pose[j+2];
      const peel=first?smooth((age-.051)/.077):release;
      const join=first?take:smooth((age+.135)/.072);
      const w=join*(1-peel);
      if(!w)continue;
      const out=wing.clone().multiplyScalar(first?1:-1);
      const cup=first?smooth((age+.04)/.103):1;
      const forward=first?smooth((age+.014)/.083):1;
      const pitch=-.32+1.14*cup,roll=-.1+1.21*forward;
      const swivel=first ? .29*smooth((age+.08)/.065)*(1-smooth(age/.058)):0;
      const tangent=ahead.clone().multiplyScalar(Math.cos(swivel)).addScaledVector(out,Math.sin(swivel));
      const edge=out.clone().multiplyScalar(Math.cos(swivel)).addScaledVector(ahead,-Math.sin(swivel));
      const normal=edge.clone().multiplyScalar(-Math.cos(pitch)).addScaledVector(up,-Math.sin(pitch));
      const fingers=edge.clone().multiplyScalar(Math.sin(pitch)).addScaledVector(up,-Math.cos(pitch))
        .multiplyScalar(Math.cos(roll)).addScaledVector(tangent,Math.sin(roll));
      const point=centre.clone().addScaledVector(normal,-r-1.15).addScaledVector(fingers,-3.74);
      if(free&&first){
        const catchUp=smooth((age+.048)/.043);
        point.copy(hip).addScaledVector(wing,16.7).addScaledVector(ahead,-3.4).addScaledVector(up,-3.2);
        const low=centre.clone().addScaledVector(wing,r+3.45).addScaledVector(up,r+3.2);
        point.lerp(low,.52*catchUp).sub(centre).clampLength(r+6.5+2.65*(1-catchUp),Infinity).add(centre);
      }
      if(!first){
        const slide=smooth((age+.004)/.062);
        point.lerp(hip.clone().addScaledVector(out,16-11*slide).addScaledVector(ahead,11+3*slide).addScaledVector(up,2+5*slide),1-smooth((age-.036)/.033));
      }
      point.sub(root).clampLength(0,armLength+foreLength-.35).add(root);
      const carry=palm.at.clone();
      if(!first&&peel)carry.sub(original).add(centre);
      point.lerp(carry,1-w);
      if(!first&&peel)point.sub(centre).setLength(Math.hypot(r+1.15,3.74)).add(centre);
      fingers.lerp(v(0,-1).applyQuaternion(palm.rotation),1-w).normalize();
      normal.lerp(v(0,0,1).applyQuaternion(palm.rotation),1-w).normalize();
      const elbow=pose[j+1].at,axis=palm.at.clone().sub(root).normalize(),bend=elbow.clone().sub(root);
      bend.addScaledVector(axis,-axis.dot(bend)).normalize();
      const tuck=first?1.1*(1-smooth((age-.041)/.041)):0;
      const pole=out.clone().addScaledVector(ahead,-.7-tuck).addScaledVector(up,-.55).normalize().lerp(bend,1-w);
      if(!first&&peel){
        // Keep the underside of the forearm out of a high pocket.
        const high=smooth((centre.y+17-root.y)/3)*smooth(peel/.45)*(1-smooth((peel-.71)/.29));
        pole.addScaledVector(up,.56*high);
      }
      const wrist=reach(pose,j,root,point,pole,armLength,foreLength,v(1,0,side*.16).applyQuaternion(chest.rotation));
      grip(pose,j,wrist,fingers,normal,.2,.76,free?undefined:{center:centre,radius:r});
      if(free&&first)ready=!!(s.players[slot].actionFlags&F.ContactActive)&&wrist.distanceTo(centre)<r+9.5;
    }
  }
  return {apply,reset};
}
