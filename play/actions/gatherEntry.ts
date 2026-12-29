import {passiveRate,type Stroke,type StrokeMeta} from '../passiveStroke';
import {supportPhase} from './spinLayup';
import {Quaternion, type Vector3} from 'three';
import {EWebAction as A,PlayPhase as P,WebActionFlags as F,type MatchState,type PlayerState} from '../../../sim/types';
import {armLength,foreLength,smooth,v} from '../../toon/mesh';
import {grip} from '../../toon/grip';
import type {Pose} from '../../toon/rig';
import {ScoreStyle,scoringStyle} from './scoringStyle';

type Frame={pose:Pose;origin:Vector3;ball:Vector3;contact:boolean;guided:boolean};

function pickupArm(j:number){
  const elbow=v(),wrist=v(),upper=new Quaternion(),lower=new Quaternion(),palm=new Quaternion();
  const axis=v(),pole=v(),goal=v(),tip=v(),normal=v(),swing=new Quaternion(),rotation=new Quaternion();
  const startLocal=v(),hingeLocal=v();
  const incoming=v(),relative=new Quaternion(),target=new Quaternion();
  const previousUpper=new Quaternion();
  let priorDistance=0;
  const contact={center:v(),radius:0};
  function capture(p:Pose,ball:Vector3){
    incoming.subVectors(ball,p[j+2].at);
    priorDistance=incoming.length();
    elbow.subVectors(p[j+1].at,p[j].at);
    wrist.subVectors(p[j+2].at,p[j].at);
    swing.copy(p[2].rotation).invert();
    startLocal.copy(wrist).applyQuaternion(swing);
    hingeLocal.copy(elbow).applyQuaternion(swing);
    previousUpper.copy(swing).multiply(p[j].rotation);
    upper.copy(p[j].rotation);
    lower.copy(p[j+1].rotation);
    palm.copy(p[j+2].rotation);
    relative.copy(lower).invert().multiply(palm);
    return priorDistance;
  }
  // Preserve twist through the changing pole instead of rebuilding the
  // entire forearm frame from a lateral axis near straight extension.
  function align(q:Quaternion,start:Quaternion,end:Quaternion,direction:Vector3,t:number){
    q.slerpQuaternions(start,end,t);
    tip.set(0,-1,0).applyQuaternion(q);
    swing.setFromUnitVectors(tip,direction);
    q.premultiply(swing);
  }
  function solve(src:Pose,out:Pose,ball:Vector3,shift:Vector3,r:number,t:number,guide:boolean,action:number,exchange:number,transfer:number,free:number,carry:boolean,arriving:boolean){
    const shoulder=src[j].at,hinge=out[j+1].at,cuff=out[j+2].at;
    // With the shooting palm already seated, a distant guide must
    // leave its running swing early. Lead the whole arm together,
    // returning to the original blend and tangent at the midpoint.
    if(action===A.ScoopLayup&&guide&&arriving&&t<.5){
      const reach=smooth((priorDistance-armLength-foreLength)/r);
      t+=reach*1.5*t*(1-2*t)**4;
    }
    const cross=exchange*(1-smooth((t-.78)/.22));
    const spin=action===A.ScoopLayup;
    // Running hook already inherits the shooting wrist at 16 rad/s.
    const hook=action===A.HookShot&&!guide;
    // Leave some of the receiving palm's turn for the forearm follow-through.
    const roll=guide&&cross?t-.12*cross*smooth((t-.5)/.4)*(1-t):t;
    rotation.slerpQuaternions(palm,src[j+2].rotation,hook?1:roll);
    goal.copy(src[j+2].at).addScaledVector(shift,guide?0:spin?t*(1-free):1);
    // A seated dribble already has the hook's palm socket. The shifted
    // authored wrist follows the displayed ball as the shoulder turns.
    // Blending toward the old shoulder-relative wrist would pull it off.
    axis.subVectors(goal,shoulder);
    if(!hook||incoming.distanceTo(tip.set(0,-3.74,r+1.15).applyQuaternion(palm))>.05){
      // Keep some reach through the sweep. A straight chord across the
      // shoulder collapses the wrist axis and sharply turns the elbow.
      const length=axis.length()*t+wrist.length()*(1-t);
      axis.lerp(wrist,1-t);
      if(free&&!guide)axis.setLength(axis.length()+(length-axis.length())*free*.45);
    }
    // An approach target for the wrist only. Never solve the ball from
    // either hand, and leave unreachable targets separated.
    goal.set(0,3.74,-r-1.2).applyQuaternion(rotation).add(ball).sub(shoulder);
    if(action===A.HookShot&&guide){
      // Receive the last downstroke before the running hand takes over.
      const proximity=smooth((r+10-priorDistance)/5);
      axis.lerp(goal,proximity*smooth(t/.14)*(1-smooth((t-.22)/.4)));
    }
    let seated=0;
    if(guide){
      // Open the supporting arm around the outside of the rising sphere.
      normal.set(j===8?-1:1,0,0).applyQuaternion(src[2].rotation);
      const arc=Math.sin(Math.PI*t);
      axis.addScaledVector(normal,4*arc*(action===A.HookShot?smooth((t-.2)/.4):1));
      if(spin){
        axis.y+=2*arc;
        // Keep a seated dribble on its palm as the ball rises. A free
        // bounce instead draws the guide around the thigh into reach.
        const error=incoming.distanceTo(tip.set(0,-3.74,r+1.15).applyQuaternion(palm));
        const held=1-smooth(error/3);
        seated=held*(1-smooth((t-.5)/.5));
        // Share the remaining rise with the authored reach as a seated
        // hand leaves the socket. The displayed ball remains independent.
        axis.addScaledVector(shift,held*t*.5);
        const approach=Math.min(1,t/.52);
        // During a cross-body exchange keep the guide reaching for the
        // displayed sphere until the authored wrist takes over. The same
        // arm-length clamp applies, and neither wrist drives the ball.
        const release=transfer>0?smooth((t-.66-.25*transfer)/(.34-.25*transfer)):smooth((t-.66)/.34);
        const reach=seated+(1-seated)*(.5*approach+.5*smooth(approach))*(1-release);
        // Interpolate extension separately from direction. An unreachable
        // socket must not straighten the elbow halfway across the body.
        goal.clampLength(0,armLength+foreLength-.28);
        const length=axis.length()*(1-reach)+goal.length()*reach;
        axis.lerp(goal,reach).setLength(length);
        const sweep=smooth(priorDistance/(armLength+foreLength)-1)*approach*(1-approach)*r*2.5;
        // Lead forward in the chest frame before opening laterally.
        // Both offsets vanish at the original catch.
        axis.addScaledVector(normal,sweep*arc);
        axis.addScaledVector(tip.set(0,0,1).applyQuaternion(src[2].rotation),sweep*(1-approach*approach));
        axis.y+=sweep;
        if(exchange){
          // A distant guide travels from the captured wrist, without first
          // tracking the authored swing back around the hip. Ease into the
          // same reachable socket while the elbow clears the thigh.
          const ease=Math.max(0,(.59-t)/.14);
          const direct=t<.45?t/.52:1-.07/.52*ease*ease;
          // Start with the running arm still swinging and distribute
          // the cross-body reach over the available approach.
          const sweepTravel=.5*smooth(t/.74)+.5*Math.min(1,t/.66);
          const travel=direct+(sweepTravel-direct)*transfer;
          const path=tip.copy(wrist).lerp(goal,travel);
          path.setLength(wrist.length()*(1-travel)+goal.length()*travel);
          const lead=r*travel*(1-travel)**2*(.65+.5*travel);
          normal.set(j===8?-1:1,0,1).applyQuaternion(src[2].rotation);
          path.addScaledVector(normal,7.5*lead);
          path.y+=4*lead;
          axis.lerp(path,cross*(1-smooth((t-.5)/.43)));
          // Carry a close guide into the authored seat. Follow the displayed
          // ball during the blend, then hand back the exact incoming wrist.
          const near=smooth((r+8-tip.copy(axis).add(shoulder).distanceTo(ball))/5);
          tip.copy(src[j+2].at).add(shift).sub(shoulder);
          const seat=smooth((r+8-normal.copy(tip).add(shoulder).distanceTo(ball))/5);
          const blend=smooth((t-.78)/.22);
          goal.lerp(tip,blend);
          axis.lerp(goal,near*exchange*smooth((t-.56)/.28)*(1-blend*(1-seat)));
        }
      }
    }
    // When the guide already carries the ball, let the
    // finishing hand close as the torso comes around.
    if(spin&&!guide){
      axis.lerp(goal,smooth((t-.34)/.56)*(1-smooth((t-.82)/.18))*.45);
      if(cross){
        // Keep the first hand with the rise only while it can still reach.
        const inside=smooth((armLength+foreLength+2-goal.length())/3);
        const close=smooth((r+9-tip.copy(axis).add(shoulder).distanceTo(ball))/4);
        axis.lerp(goal,.36*cross*inside*close);
      }
    }
    // Only transport the empty counterarm when the other palm carried
    // the ball in. Leave moving returns and the actual grip to their IK.
    const guard=carry&&!guide?free:0;
    const travel=t*t*(2-t);
    const follow=guard*smooth((t-.12)/.3);
    const join=smooth((t-.82)/.18);
    const side=j===8?-1:1;
    if(follow){
      // Follow the open guard in chest space. Bow slightly outside
      // the ribs and return to the actual authored endpoint.
      tip.set(side*15,-9,15).lerp(startLocal,1-travel);
      tip.x+=side*r*t*(1-t);
      tip.applyQuaternion(src[2].rotation);
      tip.lerp(normal.subVectors(src[j+2].at,shoulder),join);
      axis.lerp(tip,follow);
    }
    if(!guide&&arriving)axis.copy(goal);
    // A descending dribble can be within fingertip reach without already
    // being seated. Bring that hand to the displayed sphere as it turns,
    // then let the free guide peel only once the shooting hand receives.
    if(action===A.HookShot){
      const near=smooth((r+6-priorDistance)/3);
      const offset=incoming.distanceTo(tip.set(0,-3.74,r+1.15).applyQuaternion(palm));
      const acquire=(hook?1:smooth((offset-.05)/.45))*smooth((t-.26)/.30);
      const keep=guide?1-smooth((t-.73)/.27):1;
      goal.set(0,3.74,-r-1.15).applyQuaternion(rotation).add(ball).sub(shoulder);
      axis.lerp(goal,near*acquire*keep);
    }
    const d=Math.min(armLength+foreLength-.003,Math.max(armLength-foreLength+.01,axis.length()));
    if(axis.lengthSq()<1e-8)axis.copy(wrist);
    axis.normalize();
    const along=(d*d+armLength*armLength-foreLength*foreLength)/(2*d);
    pole.set(0,-armLength,0).applyQuaternion(swing.slerpQuaternions(upper,src[j].rotation,t));
    normal.set(0,foreLength,0).applyQuaternion(swing.slerpQuaternions(lower,src[j+1].rotation,t));
    pole.add(normal);
    if(follow){
      tip.set(side*10,-10,1).lerp(hingeLocal,1-travel).applyQuaternion(src[2].rotation);
      tip.lerp(normal.subVectors(src[j+1].at,shoulder),join);
      pole.lerp(tip.multiplyScalar(2),follow);
    }
    pole.addScaledVector(axis,-pole.dot(axis));
    if(pole.lengthSq()<1e-7)pole.copy(elbow).addScaledVector(axis,-elbow.dot(axis));
    if(pole.lengthSq()<1e-7)pole.set(0,Math.abs(axis.y)<.9?1:0,Math.abs(axis.y)<.9?0:1).cross(axis);
    hinge.copy(shoulder).addScaledVector(axis,along).addScaledVector(pole.normalize(),Math.sqrt(Math.max(0,armLength*armLength-along*along)));
    cuff.copy(shoulder).addScaledVector(axis,d);
    const arm=out[j].rotation;
    align(arm,upper,src[j].rotation,axis.subVectors(hinge,shoulder).normalize(),t);
    if(follow){
      // Transport twist with the chest while respecting the solved bone.
      target.multiplyQuaternions(src[2].rotation,previousUpper);
      target.slerp(src[j].rotation,t*t);
      target.premultiply(swing.setFromUnitVectors(tip.set(0,-1,0).applyQuaternion(target),axis));
      arm.slerp(target,follow);
    }
    // Transport the forearm relative to the palm, retaining only the
    // axial freedom left by the two-link solve.
    target.copy(src[j+1].rotation).invert().multiply(src[j+2].rotation);
    const fore=out[j+1].rotation;
    fore.slerpQuaternions(relative,target,t).invert().premultiply(rotation);
    axis.subVectors(cuff,hinge).normalize();
    fore.premultiply(swing.setFromUnitVectors(tip.set(0,-1,0).applyQuaternion(fore),axis));
    if(spin&&guide){
      target.copy(rotation).premultiply(swing);
      rotation.slerp(target,.18*(1-seated)*Math.sin(Math.PI*t));
    }
    if(spin&&!guide&&(cross||t>.5)){
      // Present the palm before the fingertips skim the rising ball.
      tip.subVectors(ball,cuff);
      const free=smooth((tip.length()-r-7)/4)*smooth((t-.60)/.26);
      const near=smooth((r+20-tip.length())/12);
      const stretch=smooth((goal.length()-armLength-foreLength-2)/5);
      normal.set(0,0,1).applyQuaternion(rotation);
      target.copy(rotation).premultiply(swing.setFromUnitVectors(normal,tip.normalize()));
      rotation.slerp(target,cross*(.07+.21*stretch)*near);
      // Once clear, follow the folding elbow into the open Spin hand.
      target.copy(rotation).premultiply(swing.setFromUnitVectors(tip.set(0,-1,0).applyQuaternion(rotation),axis));
      rotation.slerp(target,.45*free*(1-smooth((t-.81)/.19)));
    }
    contact.center=ball;contact.radius=r;
    grip(out,j,cuff,tip.set(0,-1,0).applyQuaternion(rotation),normal.set(0,0,1).applyQuaternion(rotation),.18,.55,contact);
  }
  function seated(r:number,rolling=false){
    // Permit roll across the pad only with independent radial seating.
    if(rolling&&Math.abs(incoming.length()-Math.hypot(3.74,r+1.15))>.12)return false;
    return incoming.distanceTo(tip.set(0,-3.74,r+1.15).applyQuaternion(palm))<(rolling?1:.05);
  }
  return {capture,solve,seated};
}

export function createGatherEntry(unit:number){
  let incomingY=0,priorStep=0,phase=0,priorSerial=-1;
  let possession:MatchState['possessionId'];
  const previous=v(),lastRoot=v(),velocity=v();
  let extended=false,dribble=false,active=false,serial=-1,action=-1,side=0,age=0,elapsed=0,span=0;
  const euroPickupEnd=.11;
  const right=pickupArm(8),left=pickupArm(15);
  const from=v(),start=v(),display=v(),local=v(),shift=v();
  let lift=0,room=0;
  let caught=0,tick=-1,epoch=-1,session:string|number='';
  let carryHeight=0,continuing=false,same=false;
  let coreHeight=0,guideGap=0,firstGap=0;
  let original:Pose|undefined,originalBall:Vector3|undefined,shown:Pose|undefined;
  function begin(s:MatchState,p:PlayerState,f:Frame,dt:number,init:boolean){
    lift=0;
    if(original&&originalBall){
      f.pose=original;f.ball=originalBall;
      original=originalBall=undefined;
    }
    if(!active&&!dribble&&(s.owner!==p.index||p.actionId!==A.Dribble))return;
    const eligible=s.owner===p.index&&s.phase===P.Carry&&!s.stop&&!s.blocked&&!s.ultimate&&!s.oop&&!s.freeze&&!s.paused&&
      !p.down&&!p.stun&&!(p.actionFlags&(F.Ultimate|F.ReleasePassed));
    const observation=p as PlayerState & {stroke?:Stroke;strokeMeta?:StrokeMeta};
    const meta=observation.strokeMeta;
    const prior=dribble;
    dribble=eligible&&p.actionId===A.Dribble;
    if(dribble){
      // Use only the last completed ordinary grip. The scoop has its own
      // authority and no ordinary stroke row. Never extend a free return.
      const o=observation.stroke;
      caught=0;
      if(meta?.completed===true&&meta.status==='valid'&&Number.isSafeInteger(meta.tick)&&
        Number.isSafeInteger(meta.epoch)&&(Number.isSafeInteger(meta.session)||typeof meta.session==='string'&&meta.session.length>0)&&
        o?.owner===p.index&&o.stage===3&&passiveRate(o,prior)&&
        Math.hypot(o.position.x-s.ballX,o.position.y-s.ballY,o.z-s.ballZ)<.0001){
        caught=o.hand;tick=meta.tick;session=meta.session;epoch=meta.epoch;
      }
      priorStep=prior&&!init&&dt>0&&dt<=.025&&possession===s.possessionId?dt:0;
      if(priorStep){previous.copy(f.ball);lastRoot.copy(f.origin);}
      possession=s.possessionId;
      priorSerial=p.actionSerial;
      incomingY=s.ballZ/unit;
    }
    if(init||s.possessionId!==possession||!eligible||dt<=0||dt>.025||!p.actionSide||dribble){active=false;return;}
    const a=p.actionId;
    if(!(a===A.EuroStep||a===A.HookShot&&scoringStyle(p)===ScoreStyle.RunningHook||
        a===A.ScoopLayup&&scoringStyle(p)===ScoreStyle.SpinLayup)){active=false;return;}
    // A compressed Euro can advance more than 36 ms of action time
    // in one live sample. Allow one small phase step at entry and on
    // continuation. Keep the serial, live dt and seek guards intact.
    const fastEuro=a===A.EuroStep&&p.actionPhase-(prior?0:phase)<=.02&&
      p.actionAge-(prior?0:age)<=.06;
    const fresh=p.actionAge<=.035||fastEuro;
    if(prior&&p.actionSerial===priorSerial+1&&fresh&&f.contact&&!f.guided){
      serial=p.actionSerial;action=a;side=p.actionSide;
      extended=supportPhase(p)!==undefined;
      local.subVectors(f.ball,f.origin);
      const rightGap=right.capture(f.pose,local),leftGap=left.capture(f.pose,local);
      guideGap=side<0?rightGap:leftGap;
      firstGap=side<0?leftGap:rightGap;
      // A physical spin can start with the guide already holding the ball.
      // Never infer this from a free return or the new lay target alone.
      same=caught===side&&meta?.completed===true&&meta.tick===tick+1&&
        meta.session===session&&meta.epoch===epoch;
      continuing=(extended||same)&&action===A.ScoopLayup&&priorStep>0&&
        !(p as PlayerState & {spinPickup?:unknown}).spinPickup;
      if(continuing){
        carryHeight=local.y-f.pose[0].at.y;
        // Measure the available rise from the incoming palm socket to
        // the carrying shoulder before the turn changes either one.
        room=Math.min(armLength,Math.max(0,f.pose[(side<0)!==same?8:15].at.y-local.y));
      }
      from.copy(f.ball);start.copy(f.origin);
      velocity.set(0,0,0);
      if(priorStep)velocity.subVectors(from,previous).sub(start).add(lastRoot).divideScalar(priorStep);
      elapsed=0;
      // Return before the short Euro begins its planted range.
      span=a===A.ScoopLayup?8/60:a===A.EuroStep?Math.min(7/60,.12*p.actionSpan):7/60;
      active=true;
    }else if(serial!==p.actionSerial||action!==a||side!==p.actionSide||p.actionPhase<phase||p.actionAge<age||
      (p.actionAge-age>.036&&!fastEuro))active=false;
    phase=p.actionPhase;age=p.actionAge;
    elapsed+=dt;
    // Give the authored hands back before the Euro plant ramp at .12.
    // On a short approach the rising ball reaches the guide first.
    active=active&&elapsed<span-1e-6&&(a!==A.EuroStep||phase<euroPickupEnd);
    if(active)coreHeight=s.ballZ/unit;
  }
  function finish(f:Frame,r:number){
    if(!f.contact||f.guided){active=false;return;}
    // Separate display bones so the authored controller (especially the
    // hook's wrist clock) never integrates its own pickup correction.
    original=f.pose;originalBall=f.ball;
    if(!shown)shown=original.map(()=>({at:v(),rotation:new Quaternion()}));
    for(let i=0;i<original.length;i++){
      shown[i].at.copy(original[i].at);
      shown[i].rotation.copy(original[i].rotation);
    }
    const u=action===A.EuroStep?Math.max(elapsed/span,phase/euroPickupEnd):elapsed/span;
    const t=.65*u+.35*smooth(u);
    display.copy(f.ball);
    if(action!==A.EuroStep){
      // Keep the outgoing dribble tangent in the runner's frame. Core
      // supplies the rising scoop height, including the actual bounce.
      display.subVectors(f.origin,start).add(from).addScaledVector(velocity,elapsed*(1-u)**3);
      if(action===A.ScoopLayup)display.y=coreHeight+(from.y-incomingY)*(1-u);
      else display.y=from.y+(coreHeight-from.y)*u;
      const y=display.y;
      display.lerp(f.ball,smooth(u));
      if(continuing&&((side<0)!==same?right:left).seated(r,same)){
        // Follow compression with the seated hand. Yield the height to
        // the authored socket as the guide releases its incoming grip.
        const low=f.origin.y+f.pose[0].at.y+carryHeight+lift;
        const release=same?smooth((u-.38)/.62):smooth((t-.66)/.34)**2;
        display.y=low+(f.ball.y-low)*release;
      }else if(action===A.ScoopLayup)display.y=y+(f.ball.y-y)*u*u;
    }
    shift.subVectors(display,f.ball);
    local.subVectors(display,f.origin);
    // Only a free bounce across the body needs a longer exchange.
    const length=armLength+foreLength;
    const cross=action===A.ScoopLayup?smooth((guideGap-length-r)/length)*
      smooth((firstGap-r-4)/r)*smooth((guideGap-firstGap)/length):0;
    const transfer=extended&&action===A.ScoopLayup?smooth((guideGap-firstGap)/length):0;
    // When the guide already carries, the distant finishing hand
    // should not inherit its vertical socket correction.
    const free=extended&&action===A.ScoopLayup?smooth((firstGap-guideGap)/length)*smooth((r+5-guideGap)/3):0;
    const carry=!same&&continuing&&(side<0?right:left).seated(r);
    right.solve(original,shown,local,shift,r,t,side<0,action,cross,transfer,free,carry,heldArrival(r));
    left.solve(original,shown,local,shift,r,t,side>0,action,cross,transfer,free,carry,heldArrival(r));
    f.pose=shown;f.ball=display;
  }
  // Add the same lift to both sides of the gather handoff. The arm
  // reaches the protected socket before the normal high carry takes over.
  function protect(p:PlayerState,r:number,ball:Vector3,ground:number,fold:number){
    if(!continuing||serial!==p.actionSerial||side!==p.actionSide||
      (p as PlayerState & {spinPickup?:unknown}).spinPickup||
      !((side<0)!==same?right:left).seated(r,same))return;
    lift=room*smooth(ground)*(1-fold);
    ball.y+=lift;
  }
  function heldArrival(r:number){
    return active&&same&&continuing&&(side<0?left:right).seated(r,true);
  }
  return {begin,finish,protect,heldArrival,get active(){return active;}};
}
