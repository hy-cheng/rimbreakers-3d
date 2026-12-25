import { Quaternion, type Vector3 } from 'three';
import { EWebAction as A, PlayPhase as P, WebActionFlags as F, type MatchState } from '../../../src/sim/types';
import { Joint, clamp, smooth, v } from '../../../src/render/toon/mesh';
import type { Pose } from '../../../src/render/toon/rig';
import type { Body } from '../../../src/render/toon/roster';
import { soleHeight } from '../../../src/render/toon/shoes';

type Actor={b:Body;frame?:{pose:Pose;origin:Vector3;contact:boolean;guided:boolean}};
const arms=[Joint.RArm,Joint.LArm],legs=[Joint.RThigh,Joint.LThigh];
const trunk=[Joint.Spine,Joint.Chest,Joint.Neck,Joint.Head];

// After a stopped shot a grounded blocker can still be stepping in as the
// other player leaves the floor again. Read that closing pair at the load.
// Let the lower player yield over the existing steps. The jumper can
// counter-lean and move the two shoes together. Keep every palm fixed.
export function createGrounded(){
  const axis=v(),normal=v(),turn=new Quaternion(),swing=new Quaternion();
  const pivot=v(),delta=v(),centre=v(),goal=v(),offset=v(),line=v(),brace=v(),course=v(),across=v();
  const a=v(),b=v(),c=v(),pole=v(),to=v(),from=v();
  let last=-Infinity,slot=-1,partner=-1,serial=-1,launch=-1,possession:number|undefined;
  let falling=false,ready=false,prior=0,separation=0,initialGap=0,pressure=0;
  let courtGap=0,apex=0,pitch=1;
  let near=Joint.RArm,inside=Joint.LArm,lean=0,elbow=0,trail=0;

  function reset(){
    last=-Infinity;slot=partner=serial=launch=-1;possession=undefined;
    falling=ready=false;courtGap=apex=prior=separation=initialGap=pressure=lean=elbow=trail=0;
  }
  function position(actor:Actor,j:number,out:Vector3){
    const {pose,origin}=actor.frame!;
    return out.addVectors(pose[j].at,origin).multiplyScalar(actor.b.unit);
  }
  function height(actor:Actor,j:number){
    const {pose,origin}=actor.frame!,foot=pose[j];
    const toe=a.set(0,0,1).applyQuaternion(foot.rotation).y;
    const up=b.set(0,1,0).applyQuaternion(foot.rotation).y;
    return (foot.at.y+origin.y-soleHeight(Math.atan2(-toe,up))*Math.hypot(toe,up))*actor.b.unit;
  }
  function rotate(point:Vector3){
    return point.sub(pivot).applyQuaternion(turn).add(pivot).add(delta);
  }
  function span(pose:Pose,j:number){
    const mid=pose[j+1].at;
    return pose[j].at.distanceTo(mid)+pose[j+2].at.distanceTo(mid);
  }
  function room(d:Vector3,length:number){
    const h=d.dot(normal);
    return h+Math.sqrt(Math.max(0,h*h+length*length-d.lengthSq()));
  }

  // Transport the original bend plane. Swing each link onto its new axis
  // without twisting the sleeve or propagating the change into the palm.
  function place(pose:Pose,j:number,root:Vector3,end:Vector3){
    const upper=pose[j],lower=pose[j+1];
    upper.rotation.premultiply(swing.setFromUnitVectors(a.normalize(),from.subVectors(c,root).normalize()));
    lower.rotation.premultiply(swing.setFromUnitVectors(b.normalize(),from.subVectors(end,c).normalize()));
    upper.at.copy(root);lower.at.copy(c);pose[j+2].at.copy(end);
  }
  function bend(pose:Pose,j:number,root:Vector3,end:Vector3){
    const start=pose[j].at,mid=pose[j+1].at,tip=pose[j+2].at;
    const x=a.subVectors(mid,start).length(),y=b.subVectors(tip,mid).length();
    from.subVectors(tip,start).normalize();
    const d=to.subVectors(end,root).length();
    to.normalize();
    const along=(x*x+d*d-y*y)/(2*d);
    pole.copy(a).addScaledVector(from,-a.dot(from));
    if(pole.lengthSq()<1e-10){
      pole.set(0,0,1).applyQuaternion(pose[j].rotation);
      pole.addScaledVector(from,-pole.dot(from));
      if(pole.lengthSq()<1e-10){
        if(Math.abs(from.x)<.9)pole.set(1,0,0);
        else pole.set(0,0,1);
        pole.addScaledVector(from,-pole.dot(from));
      }
    }
    if((j===Joint.RThigh||j===Joint.LThigh)&&from.y<-.5&&to.y<-.5){
      pole.y=-(pole.x*to.x+pole.z*to.z)/to.y;
      pole.normalize();
    }else pole.normalize().applyQuaternion(swing.setFromUnitVectors(from,to));
    c.copy(root).addScaledVector(to,along).addScaledVector(pole,Math.sqrt(Math.max(0,x*x-along*along)));
    place(pose,j,root,end);
  }
  function swivel(pose:Pose,j:number,angle:number){
    if(!angle)return;
    const root=pose[j].at,mid=pose[j+1].at,end=pose[j+2].at;
    a.subVectors(mid,root);b.subVectors(end,mid);
    axis.subVectors(end,root).normalize();
    turn.setFromAxisAngle(axis,j===Joint.RArm?angle:-angle);
    c.copy(a).applyQuaternion(turn).add(root);
    place(pose,j,root,end);
  }
  function reachable(pose:Pose){
    for(const j of arms){
      const start=pose[j].at,mid=pose[j+1].at,end=pose[j+2].at;
      const distance=rotate(centre.copy(start)).distanceTo(end);
      if(distance>span(pose,j)||distance<=Math.abs(start.distanceTo(mid)-mid.distanceTo(end))+.001)return false;
    }
    return true;
  }
  function torso(pose:Pose){
    for(const j of arms)bend(pose,j,rotate(centre.copy(pose[j].at)),pose[j+2].at);
    for(const j of trunk){
      rotate(pose[j].at);
      if(j!==Joint.Head)pose[j].rotation.premultiply(turn);
    }
  }
  function jump(actor:Actor,depth:number,lift:number){
    if(depth<=0)return;
    const {pose}=actor.frame!,u=actor.b.unit;
    axis.subVectors(pose[Joint.RArm].at,pose[Joint.LArm].at).setY(0).normalize().multiplyScalar(pitch);
    pivot.copy(pose[Joint.Hip].at);
    // Reserve a bend in both knees. A short reach limits the whole move,
    // never just one shoe. Preserve the entire original inter-foot vector.
    let rise=depth*(.11+.092*smooth(lift/(54*u)))/u;
    for(const j of legs){
      const d=a.subVectors(pose[j].at,pose[j+2].at),length=span(pose,j)-.69;
      rise=Math.min(rise,Math.max(0,Math.sqrt(Math.max(0,length*length-d.x*d.x-d.z*d.z))-d.y));
    }
    let scale=1,angle=0;
    for(;;){
      angle=scale*depth*.57/(22*u);
      turn.setFromAxisAngle(axis,angle);
      delta.set(0,rise*scale,0);
      let shift=scale*depth/u;
      for(const j of arms){
        const root=rotate(centre.copy(pose[j].at)),end=pose[j+2].at;
        shift=Math.min(shift,room(a.subVectors(end,root),span(pose,j)-.36));
      }
      delta.addScaledVector(normal,Math.max(0,shift));
      if(reachable(pose))break;
      if((scale*=.5)<.01)return;
    }
    torso(pose);
    // Let the head stay over the neck while the rib cage tips into the reach.
    const neck=pose[Joint.Neck];
    turn.setFromAxisAngle(axis,-angle);
    pose[Joint.Head].at.sub(neck.at).applyQuaternion(turn).add(neck.at);
    neck.rotation.premultiply(turn);
    pose[Joint.Hip].at.add(delta);
    let extra=.08*depth*scale/u*smooth(lift/(61*u));
    for(const j of legs){
      const d=a.subVectors(pose[j].at,pose[j+2].at);
      d.y+=delta.y;
      extra=Math.min(extra,room(d,span(pose,j)-.69));
    }
    for(const j of legs){
      const root=pose[j].at,end=pose[j+2].at;
      offset.copy(root).add(delta);
      goal.copy(end).add(delta).setY(end.y).addScaledVector(normal,Math.max(0,extra));
      bend(pose,j,offset,goal);
    }
  }
  function giveWay(guard:Actor,jumper:Actor,amount:number,load=0){
    const pose=guard.frame!.pose;
    if(lean>0||load>0){
      position(guard,Joint.Hip,line).sub(position(jumper,Joint.Hip,a)).setY(0).normalize();
      axis.set(line.z,0,-line.x);
      pivot.copy(pose[Joint.Hip].at);
      for(let scale=1;scale>.01;scale*=.5){
        turn.setFromAxisAngle(axis,lean*amount*scale);
        if(load>0){
          a.set(brace.z,0,-brace.x).normalize();
          turn.premultiply(swing.setFromAxisAngle(a,.018*load*scale));
        }
        // Move the pelvis down and away over the existing ankle targets.
        delta.copy(brace).setY(-.17).multiplyScalar(load*scale);
        if(!reachable(pose))continue;
        let reach=true;
        if(load>0)for(const j of legs){
          const end=pose[j+2].at;
          if(offset.copy(pose[j].at).add(delta).distanceTo(end)>span(pose,j)-.5)reach=false;
        }
        if(!reach)continue;
        torso(pose);
        if(lean>0){
          const neck=pose[Joint.Neck];
          // Let the shoulder slip past the hand without carrying the head
          // into a pursuing player. Return most of the lateral travel
          // using the measured neck length, retaining a small follow.
          const head=pose[Joint.Head].at;
          const lever=head.distanceTo(pivot)/Math.max(1,head.distanceTo(neck.at));
          swing.setFromAxisAngle(axis,-Math.min(0.5,lean*amount*scale*lever*0.82));
          head.sub(neck.at).applyQuaternion(swing).add(neck.at);
          neck.rotation.premultiply(swing);
        }
        if(load>0){
          pose[Joint.Hip].at.add(delta);
          for(const j of legs)bend(pose,j,offset.copy(pose[j].at).add(delta),pose[j+2].at);
        }
        break;
      }
    }
    swivel(pose,inside,elbow*amount);
  }
  function apply(s:MatchState,actors:readonly Actor[]){
    const dt=s.live-last;
    if(!dt)return;
    const p=s.players[s.actor],q=s.players[s.owner];
    if(!p||!q||s.phase!==P.Loose||!s.blocked||s.freeze||s.paused||s.stop||s.oop||s.ultimate||s.rimHit||s.dunkPoster||
       p.actionId!==A.Block||p.actionPartner!==q.index||p.team===q.team||p.air||p.z||p.actionFlags&F.Airborne||
       p.down||q.down||p.stun||q.stun||p.hold||q.hold||p.reach||q.reach||
       (p.actionFlags|q.actionFlags)&(F.Poster|F.Signature|F.Ultimate)||actors.some(x=>x.frame?.contact||x.frame?.guided)){
      reset();return;
    }
    const guard=actors[p.index],jumper=actors[q.index];
    if(!guard?.frame||!jumper?.frame){reset();return;}
    if(dt<0||dt>.04||slot!==p.index||partner!==q.index||possession!==s.possessionId||serial!==p.actionSerial){
      reset();slot=p.index;partner=q.index;possession=s.possessionId;serial=p.actionSerial;
    }
    last=s.live;
    const right=height(jumper,Joint.RFoot),left=height(jumper,Joint.LFoot),lift=Math.min(right,left);
    const u=jumper.b.unit,w=guard.b.unit;
    position(jumper,Joint.Hip,line).sub(position(guard,Joint.Hip,a)).setY(0);
    if(!q.air&&!q.z&&q.actionId===A.Idle){
      if(trail>0){
        trail=Math.max(0,trail-dt*9);
        if(trail>0)giveWay(guard,jumper,smooth(trail));
        else reset();
        return;
      }
      // The simulation can already say Idle while the stopped pose is
      // still descending. Require the real landing before the next jump.
      falling||=lift>.015;
      ready=falling&&Math.max(Math.abs(right),Math.abs(left))<.006&&
        Math.abs(Math.min(height(guard,Joint.RFoot),height(guard,Joint.LFoot)))<.006;
      separation=line.length();courtGap=Math.hypot(q.x-p.x,q.y-p.y);
      return;
    }
    if(!ready||q.actionId!==A.Block||!q.air||!q.z||!(q.actionFlags&F.Airborne)||lift<=.006||
       (launch!==-1&&launch!==q.actionSerial)){reset();return;}
    const gap=Math.hypot(q.x-p.x,q.y-p.y);
    if(!pressure){
      const limit=(jumper.b.shoulder+3.5)*u+(guard.b.shoulder+3.5)*w;
      // Fitted hips can close while the two court positions are separating.
      // Require both a closing body and continuing pressure on the floor.
      const closing=(separation-line.length())/dt;
      normal.set(q.x-p.x,0,q.y-p.y);
      if(q.air>.035||Math.abs(Math.min(height(guard,Joint.RFoot),height(guard,Joint.LFoot)))>.006||
         !gap||gap>=limit||gap>courtGap+dt*.30||line.dot(normal)<gap*gap||line.length()-gap<4*w||closing<=0){reset();return;}
      pressure=smooth((limit-gap)/(4*w))*smooth(closing/1.25);
      normal.addScaledVector(line,.52).normalize();
      // Choose anatomical sides from the actual arms at load. Keep them
      // through the guard's turn, even when the two shoulders exchange depth.
      const pose=jumper.frame.pose;
      a.subVectors(pose[Joint.RArm].at,pose[Joint.LArm].at);
      near=a.dot(normal)<0?Joint.RArm:Joint.LArm;
      pitch=a.x*normal.z-a.z*normal.x>0?-1:1;
      position(jumper,Joint.Chest,centre);
      const distance=(j:number)=>position(guard,j,a).sub(centre).setY(0).lengthSq();
      inside=distance(Joint.RPalm)<distance(Joint.LPalm)?Joint.RArm:Joint.LArm;
      const guardPose=guard.frame.pose;
      const other=inside===Joint.RArm?Joint.LArm:Joint.RArm;
      brace.subVectors(guardPose[other].at,guardPose[inside].at).setY(0);
      brace.addScaledVector(normal,-brace.dot(normal)).normalize().addScaledVector(normal,-.58).normalize();
      course.copy(normal);across.copy(brace).addScaledVector(normal,-normal.dot(brace)).normalize();
      // Estimate the flight height once from the measured free soles and
      // the takeoff clock. Follow their actual rise and fall thereafter.
      const fraction=q.air/q.actionSpan;
      if(!(fraction>0&&fraction<.5)){reset();return;}
      apex=lift/(4*fraction*(1-fraction));
      initialGap=gap;launch=q.actionSerial;
    }
    const rising=lift>prior;
    prior=lift;
    const open=smooth((gap-initialGap-2*u)/(16*u));
    const h=clamp(lift/apex);
    // As the guard steps aside, the jumper takes the other side of that
    // step. A rounded crest removes the hang from a clipped height ramp.
    normal.copy(course).addScaledVector(across,-.36*smooth((h-.36)/.55)).normalize();
    const depth=pressure*(1-open)*10.25*(u+w)*h*(1+.36*(1-h)-1.16*(1-h)**4);
    jump(jumper,depth,lift);
    if(rising){
      const raise=1.25*pressure*smooth(lift/(19*u))*(1-smooth((lift-31*u)/(19*u)));
      swivel(jumper.frame.pose,near,raise);
    }
    lean=rising?0:.15*pressure*smooth((55*u-lift)/(47*u));
    elbow=Math.min(1.3*pressure,elbow+pressure*dt*(9*smooth((lift-44*u)/(19*u))+(rising?0:5)));
    trail=1;
    const load=pressure*(1-open)*3.8*h*smooth((h-.3)/.48);
    giveWay(guard,jumper,1,load);
  }
  return {apply,reset};
}
