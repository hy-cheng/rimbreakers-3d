import {createPostReturn} from './actions/postBounce';
import {openingGrip} from './actions/openingGrip';
import {createRollingTake} from './actions/rollingTake';
import {createInboundPickup} from './actions/inboundPickup';
import {createBounceLane} from './cutBounce';
import {createSlamBall} from './slamBall';
import {blindCatch} from './actions/rimHands';
import {createLaneGuard,createPeerGuard,screenedSide} from './contact';
import {Vector3} from 'three';
import {gameBallRadius} from './size';
import {inMotion} from '../../../src/render/2d/anticipation';
import {EWebAction as Action,PlayPhase,WebActionFlags as F,type MatchState} from '../../../src/sim/types';
import {smooth,clamp,Joint,armLength,foreLength,v} from '../../../src/render/toon/mesh';
import {grip,reach,type Pose} from '../../../src/render/toon/rig';

// A secured ball is posed at the fingers, while the sim's attachment is a
// gameplay proxy. Shed the difference at the start of the flight. No delay
// on blocks or rebounds, no re-timing the catch or the collision at the rim.
export function outgoingBall(){
  const postReturn=createPostReturn(),skipPress=createSkipPress();
  const pickup=createInboundPickup(),rolling=createRollingTake();
  const bounceLane=createBounceLane(),slam=createSlamBall();
  const lane=createLaneGuard(),hands=createPeerGuard();
  const previous=new Vector3(),velocity=new Vector3(),offset=new Vector3(),step=new Vector3();
  const rim=3.05;
  const floorHand=new Vector3(),guideHand=new Vector3();
  let retrieving=-1,recoveringRight=false,exitClearance=false;
  const unshifted=new Vector3(),unshiftedSpeed=new Vector3();
  let guarded=false;
  let rawHeight=0,riseScale=0,carryRise=0;
  let fadeStart=0,hookStart=0,hookAt=0;
  let sendHeight=0;
  const sideStep=new Vector3(),earlyPalm=new Vector3();
  let fastFeed=false,feedSide=0;
  const inboundOffset=new Vector3(),inboundArch=new Vector3();
  let inboundAt=-Infinity,inboundSpan=0;
  let lastGrip=-1,postDribbler=-1,postTarget=-1;
  let held=false,last=-Infinity,start=-Infinity,span=0;
  let phase:PlayPhase|undefined;
  const launch=new Vector3(),drift=new Vector3();
  const stepPoint=new Vector3(),stepRate=new Vector3();
  let stepLaunch=false;
  const floaterFrom=new Vector3();
  let floaterAt=-Infinity,sightGuard=-1,sightX=0,sightZ=0,proxyX=0;
  let directed=false,delay=0;
  let chestRise=0;
  let swat=-1,tap=Joint.LFingers,swatAt=-Infinity;
  let rounding=false,intercept=false;
  const raw=new Vector3(),through=new Vector3();
  const deflection=new Vector3(),spill=new Vector3();
  const pressFrom=new Vector3();
  let cutRise=false,pressAt=-Infinity;
  let redirect=-1,redirectDrop=0,fall=0,wasDribbling=false;
  let lastPush=false,returnAt=-Infinity;
  let quickAt=-Infinity,quickOrder=-1;
  let turning=false,looseAt=-Infinity,looseDrop=0,looseFall=0;
  let reboundAt=-Infinity,leadIn=-1;
  let cross=false,spillAt=-Infinity,drop=0,skip=0;
  let diveAt=-Infinity,handoff=-Infinity,lostAt=-Infinity,lastPhase=PlayPhase.Final;
  let passFrom=-1,passTo=-1;
  // An inside-out push passes in front of the loaded thigh. Give it
  // room along the current hips, then come back under the catching
  // wrist. Only the free arc between hands gets this extra reach.
  function crossFront(actor:Parameters<typeof lane.steer>[0][number]|undefined,ball:Vector3,weight:number,limit:number,lead=.46){
    if(!actor?.frame||weight<=0)return;
    const {pose,origin}=actor.frame;
    const side=raw.subVectors(pose[Joint.RThigh].at,pose[Joint.LThigh].at).setY(0).normalize();
    const forward=through.set(side.z,0,-side.x);
    const reach=step.copy(pose[Joint.Hip].at).add(origin).multiplyScalar(-actor.b.unit).add(ball);
    const advance=reach.dot(forward),outside=Math.abs(reach.dot(side));
    const inside=smooth((.47-outside)/.15)*smooth((advance-.1)/.2);
    ball.addScaledVector(forward,clamp(lead-advance,0,limit)*inside*weight);
  }
  function reset(){
    pickup.reset();rolling.reset();skipPress.reset();
    lastPush=false;returnAt=-Infinity;
    quickAt=-Infinity;quickOrder=-1;
    redirect=-1;wasDribbling=turning=false;looseAt=-Infinity;
    cross=false;spillAt=-Infinity;reboundAt=-Infinity;leadIn=-1;
    cutRise=false;pressAt=-Infinity;
    slam.reset();
    floaterAt=-Infinity;sightGuard=-1;
    passFrom=passTo=-1;
    rawHeight=riseScale=sendHeight=carryRise=chestRise=0;
    inboundAt=-Infinity;inboundSpan=0;retrieving=-1;exitClearance=false;
    diveAt=handoff=lostAt=-Infinity;lastPhase=PlayPhase.Final;fastFeed=false;
    bounceLane.reset();lane.release();hands.clear();rounding=false;
    held=guarded=false;swat=-1;intercept=false;postTarget=postDribbler=lastGrip=-1;last=-Infinity;span=0;velocity.setScalar(0);
  }
  function apply(state:MatchState,ball:Vector3,contact:boolean,actors?:Parameters<typeof lane.steer>[0]){
    const dt=state.live-last;
    const valid=dt>0&&dt<.07;
    if(!dt)return ball.copy(previous);
    const earlyLob=state.phase===PlayPhase.Dunk && (state.playElapsed??0)<(state.dunkCatch??0);
    const shot=state.phase===PlayPhase.Shot;
    // A direct push can leave the rising post dribble before the next
    // grip. Use that visible release point for the normal pass blend.
    const outlet=valid&&postDribbler>=0&&postDribbler===state.owner&&state.phase===PlayPhase.Pass&&
      !contact&&!state.oop&&!state.ultimate&&!state.stop&&!state.blocked&&!state.rimHit&&!state.freeze&&
      state.players[state.owner]?.actionId===Action.PassChest&&
      (state.players[state.owner].actionFlags&F.ReleasePassed)!==0;
    // A fully extended post hook can sit more than 1.6 m above the
    // simulation's low socket. Only bridge an observed release by the
    // same player. Retain the ordinary correction on shorter hooks.
    const highHook=shot&&held&&!contact&&lastPhase===PlayPhase.Carry&&lastGrip===state.owner&&
      state.players[state.owner]?.actionId===Action.HookShot&&
      (state.players[state.owner].actionFlags&F.ReleasePassed)&&
      previous.y>ball.y&&previous.distanceToSquared(ball)>=2.56;
    // On a short feed the receiver can prepare the catch before the
    // leather gets there. Do not pull it backwards to a distant hand.
    const short=state.phase===PlayPhase.Pass && !state.stop && valid &&
      directed && span>0 && phase===state.phase && contact;
    if(short && !held && state.live-start<.05){
      const jump=step.subVectors(ball,previous);
      intercept=jump.lengthSq()>.33*.33 && jump.dot(drift)<-.018*drift.length();
    }else if(!short)intercept=false;
    if(!valid || (contact&&!intercept) || (!shot&&!earlyLob&&state.phase!==PlayPhase.Pass) ||
        state.rimHit || state.blocked || state.stop || (state.oop&&!earlyLob) || state.ultimate ||
        state.freeze>0)span=0;
    else if(outlet||highHook||held && !contact && previous.distanceToSquared(ball)<2.56){
      if(shot&&guarded){
        previous.copy(unshifted);
        velocity.copy(unshiftedSpeed);
      }
      // Keep the first free sample moving through the wrist rather than
      // snapping to the internal release socket. Bound the carry by the
      // actual flight interval. Short feeds need a shorter correction.
      span=Math.min(shot?.185:.115,.36*(state.playDuration||(shot?.9:.36)));
      start=state.live;delay=0;swat=-1;
      phase=state.phase;
      const delta=step.copy(ball).sub(previous);
      const lift=clamp(velocity.y*.66+3.2,4,11.5);
      const lowOrigin=shot && previous.y<rim && rawHeight<ball.y && ball.y<previous.y;
      const palmRise=velocity.y;
      chestRise=0;
      const tangent=velocity.multiplyScalar(dt).lerp(delta,(lowOrigin||highHook) ? .05 : .28);
      carryRise=0;
      fadeStart=hookStart=0;
      if(highHook){
        hookStart=previous.y;
        hookAt=last;
        carryRise=Math.min(.31,.50*(state.playDuration||.58));
      }
      // A high jumper can already be above the rim with the palm rising
      // past its simulation socket. Carry its upward direction without
      // changing the end point or the timing of a pending block.
      const shotAction=state.players[state.owner]?.actionId;
      if(shot && (shotAction===Action.Jumper||shotAction===Action.Fadeaway) &&
         previous.y>=rim && ball.y>rawHeight && ball.y<previous.y &&
         !state.players.some(p=>p.actionId===Action.Block && p.actionPartner===state.owner && inMotion(state,p.index)?.swatIn)){
        tangent.y=Math.max(tangent.y,Math.min(3.2*dt,.46*(ball.y-rawHeight)));
        carryRise=Math.min(.355,.42*(state.playDuration??.92));
        // A quick post exit can release a metre above the simulated socket.
        // Its catch-up speed drops sharply once the proxy reaches the arc.
        if(shotAction===Action.Fadeaway && previous.y-ball.y>1)
          fadeStart=previous.y+tangent.y;
      }
      // An open step-back can start above its internal release socket.
      // Keep the recorded upward step at release, including long attempts.
      const shooter=actors?.[state.owner]?.frame;
      stepLaunch=shot&&!!shooter&&'openStep' in shooter&&shooter.openStep===true&&
         state.releaseDefender===-1&&state.players[state.owner]?.actionId===Action.StepBack&&
         state.players[state.owner].actionSpan>1&&ball.y>rawHeight&&rawHeight>0;
      if(stepLaunch){
        tangent.y=Math.max(tangent.y,Math.min(7.4*dt,ball.y-rawHeight));
      }
      tangent.clampLength(0,(shot?12:16)*dt);
      if(stepLaunch){
        stepPoint.copy(ball);
        stepRate.copy(tangent).multiplyScalar(1/dt);
      }
      offset.copy(previous).add(tangent).sub(ball);
      // On an upward release the simulation can still be below the
      // raised hand. Carry the same fraction of the remaining rise to
      // rim height, starting at the visible hand. Retain the free clock.
      riseScale=lowOrigin&&!highHook
        ? (previous.y-rawHeight)/(rim-rawHeight) : 0;
      // The catch side already has an intended target in the play data.
      // Continue from the visible palm toward it as the proxy takes over.
      // A lob assigns possession to the receiver before the ball arrives.
      const sender=state.players[state.owner];
      const receiver=earlyLob?sender:state.players[sender?.actionPartner];
      directed=!shot && !!receiver && (earlyLob||receiver!==sender);
      if(directed){
        launch.copy(previous);
        const duration=Math.max(.116,(earlyLob?state.dunkCatch:state.playDuration)??.35);
        drift.set(receiver.x-launch.x,0,receiver.y-launch.z);
        const speed=clamp(drift.length()/duration,earlyLob?3.2:6.15,14.3);
        drift.normalize().multiplyScalar(speed);
        // Keep the lob's height tied to the flight rather than flattening
        // the first part of the toss at the launch height.
        if(earlyLob)drift.y=lift;
        // Start at waist height while the hand turns the rising dribble.
        else if(outlet)chestRise=9.6;
        // A standing chest throw can leave a rising palm above a low
        // socket. The proxy catches up over its first two samples.
        // Carry the measured release slope through that catch-up and
        // arrive on the existing path with its own terminal slope.
        else if(state.phase===PlayPhase.Pass&&lastPhase===PlayPhase.Carry&&
          sender?.actionId===Action.PassChest&&sender.pose==='OB_Pass_Chest'&&
          (sender.actionFlags&F.TwoHanded)&&(sender.actionFlags&F.ReleasePassed)&&
          !(sender.actionFlags&(F.Airborne|F.Signature|F.Ultimate))&&lastGrip===sender.index&&
          !sender.air&&!sender.down&&!sender.stun&&!sender.reach&&sender.z<=.01&&
          Math.hypot(sender.vx,sender.vy)<.22&&duration>.18&&palmRise>0&&
          launch.y-rawHeight>.15&&ball.y-rawHeight>.15&&ball.y<launch.y+.07&&
          state.players.every(q=>q===sender||Math.hypot(q.x-sender.x,q.y-sender.y)>2.05)){
          chestRise=clamp(palmRise,1.7,3.4);
        }
        if(!earlyLob&&state.phase===PlayPhase.Pass){
          // Select a tangent before the emerging pass meets a screen.
          let nearest=.088;
          for(const p of state.players){
            if(p===sender||p===receiver)continue;
            const dx=p.x-launch.x,dz=p.y-launch.z,level=launch.y-p.z;
            const dist=Math.hypot(dx,dz);
            if(dist<(outlet?.12:.34)||dist>1.18||level<(outlet?.3:.77)||level>1.73)continue;
            const vx=drift.x-p.vx,vz=drift.z-p.vy;
            const speed=Math.hypot(vx,vz)||.01;
            const along=(dx*vx+dz*vz)/speed;
            const side=(vx*dz-vz*dx)/speed;
            if(along<=.04||along>=nearest*speed||Math.abs(side)>=.289)continue;
            // A reachable swipe should graze the moving hand instead of
            // flying past the shoulder and cutting back through the face.
            const actor=actors?.[p.index],cue=inMotion(state,p.index);
            if(actor?.frame && p.team!==sender.team && p.actionPartner===sender.index &&
               cue?.next===Action.Swipe &&
               cue.until && cue.until<.126){
              const {pose,origin}=actor.frame;
              // Bias the reaching hand slightly in the direction of travel.
              const near=(j:number)=>{
                const tip=step.copy(pose[j].at).add(origin).multiplyScalar(actor.b.unit);
                const x=tip.x-launch.x,z=tip.z-launch.z;
                return tip.distanceTo(launch)-.052*(p.vx*x+p.vy*z);
              };
              const right=near(Joint.RFingers),left=near(Joint.LFingers);
              if(Math.min(left,right)<.81){
                tap=left<right?Joint.LFingers:Joint.RFingers;
                swat=p.index;
                swatAt=state.live+cue.until;
                break;
              }
            }
            const offset=(Math.sign(side)||1)*(.485-Math.abs(side));
            const denom=Math.max(.043,along/speed);
            drift.x+=offset*(vz/speed)/denom;
            drift.z-=offset*(vx/speed)/denom;
            drift.clampLength(0,16.6);
            delay=outlet?0:Math.min(.042,along/speed*.78);
            span=Math.min(.164,duration*(outlet?.60:.36));
            nearest=along/speed;
          }
        }
      }
    }
    if(!span || phase!==state.phase || !shot)carryRise=0;
    if(carryRise){
      const u=clamp((state.live-start)/carryRise);
      if(hookStart){
        // Continue up from the visible palm and join the real shot
        // near the crest. A live block stops this correction immediately.
        const t=state.live-hookAt,duration=state.playDuration||.58;
        const speed=(rim-hookStart)/duration+4.905*duration;
        const arc=hookStart+t*(speed-4.905*t);
        ball.y+=(arc-ball.y)*(1-smooth((u-.42)/.58));
      }else if(fadeStart){
        const t=u*carryRise;
        const rise=fadeStart+t*(6.35-5.8*t);
        ball.y+=(rise-ball.y)*(1-smooth((u-.45)/.55));
      }else ball.y+=offset.y*(1-u)*(1-u);
      if(u>=1)carryRise=0;
    }
    if(span && phase===state.phase){
      const age=intercept?
        ((state.playElapsed??0)/Math.max(.12,state.playDuration??.35)-.52)/.18:
        (state.live-start-delay)/span;
      if(age>=1){if(!carryRise)span=0;}
      else {
        const w=1-smooth(age);
        if(directed){
          const time=(state.live-start)*(intercept?.54:1)+dt;
          ball.x+=(launch.x+drift.x*time-ball.x)*w;
          ball.z+=(launch.z+drift.z*time-ball.z)*w;
          if(earlyLob)ball.y+=(launch.y+drift.y*time-ball.y)*w;
          else if(intercept)ball.y+=(launch.y-.079-ball.y)*w;
          else if(chestRise&&!delay&&swat<0&&!contact)ball.y+=(launch.y+chestRise*time-ball.y)*w;
          else ball.y+=offset.y*w;
        }else {
          // Ease the first few horizontal samples into the measured arc.
          // This expires inside the ordinary flight correction window.
          if(shot&&stepLaunch&&state.players[state.owner]?.actionId===Action.StepBack){
            const time=state.live-start;
            const pull=Math.exp(-42*time)*w;
            ball.x+=(stepPoint.x+time*stepRate.x-ball.x)*pull;
            ball.z+=(stepPoint.z+time*stepRate.z-ball.z)*pull;
          }
          if(carryRise){ball.x+=offset.x*w;ball.z+=offset.z*w;}
          else ball.addScaledVector(offset,w);
          if(riseScale){
            const headroom=Math.max(0,rim-state.ballZ);
            ball.y=state.ballZ+riseScale*Math.min(headroom,(rim-rawHeight)*w);
          }
        }
      }
    }
    const sender=state.players[state.owner];
    const duration=state.playDuration??0;
    // A pending block can bend the scoop toward the defender's palm.
    // If the shooter leaves the defender's 60-degree view before they
    // meet, that guide drops in a single frame. Keep the wrist arc going
    // through the withdrawal. Real swats and rim touches take priority.
    const floater=valid&&sender?.actionId===Action.Floater&&!state.stop&&!state.ultimate&&
      !state.freeze&&!state.blocked&&!state.rimHit;
    if(!floater||!shot||contact)floaterAt=-Infinity;
    if(floater&&shot&&held&&!contact&&duration>.34&&sightGuard>=0&&state.releaseDefender===sightGuard){
      const d=state.players[sightGuard];
      if(d.actionId===Action.Block&&!inMotion(state,d.index)?.swatIn){
        const dx=sender.x-d.x,dz=sender.y-d.y;
        const px=dx+(dx-sightX)*(.075/dt),pz=dz+(dz-sightZ)*(.075/dt);
        const away=(state.ballX-proxyX)*(sender.team?1:-1);
        if(away>dt*1.5&&px*d.faceX+pz*d.faceY<.5*Math.hypot(px,pz)){
          floaterAt=state.live;
          floaterFrom.copy(ball);
        }
      }
    }
    sightGuard=-1;
    if(floater&&contact){
      const d=state.players.find(p=>p.team!==sender.team&&p.actionId===Action.Block);
      if(d){
        sightGuard=d.index;
        sightX=sender.x-d.x;sightZ=sender.y-d.y;proxyX=state.ballX;
      }
    }
    const since=state.live-floaterAt;
    if(since>0&&since<.205){
      const u=since/duration,hoop=(sender.team?-1:1)*(.5*state.courtLen-state.rimInset);
      through.set(hoop,rim,0).lerp(floaterFrom,1-u);
      through.y+=2.15*u*(1-u);
      ball.lerp(through,1-smooth((since-.085)/.12));
    }

    // Roll to the bracing hand before it rises, then turn toward the
    // second palm during the last part of the stand.
    const baseline=.5*state.courtLen;
    const nearby=state.phase===PlayPhase.Inbound&&state.made&&!state.stop&&
      sender?.actionId===Action.Down&&sender.down>0&&
      Math.hypot(baseline-Math.abs(sender.x),sender.y)<.96;
    if(nearby){
      // The loose ball falls out of the net along the baseline. Keep the
      // earlier bounces beside the grounded player's feet and hair.
      const travel=Math.abs(state.ballX)-baseline+state.rimInset;
      // The previous finisher can still be directly under the rim.
      if(!exitClearance&&travel<.115)exitClearance=state.players.some(p=>p!==sender&&
        Math.abs(p.x-state.ballX)<1.15&&Math.abs(p.y-state.ballY)<1.1);
      const roll=smooth((travel-.41)/.485);
      const beside=exitClearance?smooth((travel-.084)/.165)*(1+.185*(1-roll)):roll;
      const bend=smooth((1.35-sender.down)/.78);
      const arc=smooth((2.69-sender.down)/1.36);
      ball.z-=Math.sign(sender.y||1)*.812*beside*(1-.86*bend);
      if(exitClearance)ball.x+=Math.sign(sender.x)*.18*smooth((travel-.242)/.213)*(1-smooth((travel-.532)/.362));
      ball.x+=Math.sign(sender.x)*arc*(.337-.153*bend);
      ball.y=Math.max(gameBallRadius,ball.y);
    }else exitClearance=false;
    const collecting=nearby&&sender.down<.62;
    const closingGrip=valid&&retrieving===state.owner&&state.phase===PlayPhase.Inbound&&contact&&
      sender?.actionId===Action.InboundPass&&sender.actionAge<.076;
    if((collecting||closingGrip)&&actors?.[state.owner]?.frame){
      const actor=actors[state.owner],{pose,origin}=actor.frame!;
      floorHand.copy(pose[Joint.RFingers].at).add(origin).multiplyScalar(actor.b.unit);
      guideHand.copy(pose[Joint.LFingers].at).add(origin).multiplyScalar(actor.b.unit);
      if(retrieving!==state.owner){
        recoveringRight=floorHand.distanceToSquared(ball)<guideHand.distanceToSquared(ball);
        retrieving=state.owner;
      }
      const near=recoveringRight?floorHand:guideHand;
      const far=recoveringRight?guideHand:floorHand;
      const lift=smooth((.62-sender.down)/.305);
      const join=smooth((.165-sender.down)/.165);
      const span=guideHand.distanceTo(floorHand);
      const depth=clamp(.5*span,.15,.207);
      const opening=.119*smooth((.161-sender.down)/.101)*smooth((.76-span)/.4);
      const fx=.5*(floorHand.x+guideHand.x)-sender.x;
      const fz=.5*(floorHand.z+guideHand.z)-sender.y;
      const scale=opening/Math.max(.24,Math.hypot(fx,fz));
      far.sub(near).normalize();
      step.set(sender.faceX,.91,sender.faceY).normalize().lerp(far,join)
        .normalize().multiplyScalar(depth).add(near);
      step.x+=fx*scale;
      step.z+=fz*scale;
      step.y=Math.max(gameBallRadius,step.y+.05*(1-smooth((near.y-.045)/.096)));
      // Finish the forearm lift while both knees are still extending.
      if(collecting)step.y+=.071*smooth((.072-sender.down)/.055);
      else step.y=Math.max(step.y,previous.y+2.23*dt);
      ball.lerp(step,lift);
    }else retrieving=-1;

    // The opening snapshot already has ReleasePassed. TV can advance live
    // through the lineup while the actual pass stays at playElapsed zero.
    const inbound=state.phase===PlayPhase.Inbound && !contact && !state.stop &&
      sender?.actionId===Action.InboundPass && (sender.actionFlags&F.ReleasePassed)!==0;
    const opening=inbound && !state.made && state.possessionId===0 &&
      Math.abs(sender.actionSpan-duration)<.001 ? actors?.[state.owner] : undefined;
    if(!inbound || !valid || opening)inboundSpan=0;
    if(opening?.frame){
      // Start in front of the shirt and return to the original receiver's
      // path before the catch, including on a first draw already in flight.
      const elapsed=state.playElapsed??sender.actionAge,unit=opening.b.unit;
      // Keep the seams still in the grip only until the first free tick.
      if(elapsed===0)opening.frame.contact=true;
      const u=clamp(elapsed/Math.max(.001,duration-.135));
      const rise=smooth((elapsed-.025)/.325);
      const ahead=(18+rise)*unit;
      // Ease back into the usual head-high launch above the 1.30 m proxy.
      step.set(sender.faceX*ahead,(.98*opening.b.height-1.30)*rise,sender.faceY*ahead);
      ball.addScaledVector(step,(1-u)*(1-u*u));
    }else if(inbound){
      const actor=actors?.[state.owner];
      const elapsed=state.playElapsed??0;
      if(held||!valid)inboundArch.setScalar(0);
      if(valid && held && lastPhase===PlayPhase.Inbound){
        inboundOffset.subVectors(previous,ball);
        const receiver=state.players[sender.actionPartner];
        if(receiver){
          const dx=receiver.x-sender.x,dz=receiver.y-sender.y,dist=Math.hypot(dx,dz);
          if(dist>.2&&dist<1.1){
            const side=Math.sign((previous.z-sender.y)*dx-(previous.x-sender.x)*dz);
            inboundArch.set(-side*dz/dist,.0,side*dx/dist).multiplyScalar(.148);
            inboundArch.y=.196;
            inboundArch.multiplyScalar(smooth((1.1-dist)/.35));
          }
          const weight=dt/Math.max(.14,duration-elapsed);
          inboundOffset.x+=(receiver.x-previous.x)*weight;
          inboundOffset.z+=(receiver.y-previous.z)*weight;
          inboundOffset.y+=Math.min(4.2,2*(duration-elapsed)+2.8)*dt;
        }
      }else if(!valid && elapsed<.001 && actor?.frame){
        const {pose,origin}=actor.frame;
        inboundOffset.addVectors(pose[Joint.RFingers].at,pose[Joint.LFingers].at)
          .multiplyScalar(.5).add(origin).multiplyScalar(actor.b.unit).sub(ball);
      }
      if((valid && held && lastPhase===PlayPhase.Inbound) || (!valid && elapsed<.001 && actor?.frame)){
        inboundAt=state.live;
        inboundSpan=Math.max(0,duration-elapsed-.135);
      }
      if(inboundSpan>0){
        const u=clamp((state.live-inboundAt)/inboundSpan);
        ball.addScaledVector(inboundOffset,(1-u)*(1-u*u));
        const transit=clamp((state.live-inboundAt+dt)/inboundSpan);
        ball.addScaledVector(inboundArch,5.2*transit*Math.pow(1-transit,1.5));
      }
    }

    // A very short chest feed can assign the ball to an approaching
    // glove before it has left the thrower's arms. Travel from the last
    // visible hold until the first actual handover instead.
    if(state.phase!==PlayPhase.Pass||!valid||state.stop||!contact||duration<=0||duration>.154)fastFeed=false;
    else if(lastPhase===PlayPhase.Carry&&held&&sender?.actionId===Action.PassChest){
      const receiver=state.players[sender.actionPartner];
      feedSide=receiver?screenedSide(state,sender,receiver):0;
      if(feedSide){
        earlyPalm.copy(previous);
        fastFeed=true;
      }
    }
    if(fastFeed&&sender){
      const receiver=state.players[sender.actionPartner],age=state.playElapsed??0;
      if(receiver&&age<duration*.68){
        const u=clamp(age/(duration*.68));
        const dx=receiver.x-sender.x,dz=receiver.y-sender.y,d=Math.hypot(dx,dz);
        const offset=-(.284-.036*smooth((u-.22)/.18))*smooth((u+.102)/.46)*Math.sin(Math.PI*u)*feedSide/Math.max(.72,d);
        step.copy(earlyPalm).lerp(ball,u);
        step.x-=dz*offset;
        step.z+=dx*offset;
        step.y-=.010*Math.sin(u*Math.PI)+.009*Math.sin(Math.PI*clamp((u-.21)/.43));
        const advance=-.035*Math.sin(Math.PI*clamp(u/.411));
        step.x+=advance*dx/d;step.z+=advance*dz/d;
        ball.copy(step);
      }
    }
    const bounce=state.phase===PlayPhase.Pass && sender?.actionId===Action.PassBounce &&
      !state.stop && swat<0 && !state.blocked && !state.freeze && duration>0;
    // The receiving arm starts its fold up to .14 s before a secure
    // catch. On a quick pass that overlaps the descent to the floor.
    const fold=bounce?smooth((.14-.4*duration)/.024):0;
    if(!fold||!valid)sendHeight=0;
    else if(lastPhase!==PlayPhase.Pass && held){
      sendHeight=previous.y;
      sideStep.setScalar(0);
      // A short pass thrown back across a running thigh leaves from
      // the outside of that leg. Keep the same flank through the turn.
      const actor=actors?.[sender.index];
      if(actor?.frame && directed){
        const {origin,pose}=actor.frame;
        const forward=raw.copy(drift).setY(0).normalize();
        const across=through.copy(pose[Joint.Hip].at).add(origin)
          .multiplyScalar(actor.b.unit).sub(launch);
        const ahead=across.dot(forward);
        if(ahead>0 && ahead<.63 && Math.abs(across.y)<.31){
          sideStep.set(-forward.z,0,forward.x);
          const side=sideStep.dot(across);
          sideStep.multiplyScalar(-(Math.sign(side)||1));
          let arc=0;
          for(const j of [Joint.LShin,Joint.RShin]){
            const leg=step.copy(pose[j].at).add(origin).multiplyScalar(actor.b.unit).sub(launch);
            const along=leg.dot(forward);
            const lateral=leg.dot(sideStep);
            if(along<=0 || along>.85 || Math.abs(lateral)>.3)continue;
            const clear=gameBallRadius+actor.b.unit*5;
            arc=Math.max(arc,(lateral+clear)*1.45);
          }
          sideStep.multiplyScalar(Math.min(.47,arc)*smooth(ahead/.35));
        }
      }
    }
    let skipImpact=0;
    if(sendHeight){
      const t=state.playElapsed??0;
      // Scale the descent to the actual release and receiving heights.
      // With a low throw and a high catch, waiting until .6 of the clock
      // leaves only a few frames to rise. Keep the original pass duration.
      const target=(actors?.[sender.actionPartner]?.b.height??1.93)*.755;
      const height=Math.max(.05,sendHeight-gameBallRadius);
      const clock=1/60;
      const fraction=.6+fold*(clamp(height/(height+target-gameBallRadius),.32,.6)-.6);
      const impact=Math.max(clock,Math.round(duration*fraction/clock)*clock);
      skipImpact=impact;
      ball.addScaledVector(sideStep,fold*Math.sin(Math.PI*clamp(t/(.50*duration))));
      if(Math.abs(t-impact)<dt*.5)ball.y=gameBallRadius;
      else if(t<impact){
        const u=t/impact;
        ball.y=gameBallRadius+(1-u)*(sendHeight-gameBallRadius+
          Math.min(.65,4.905*impact*impact)*u);
      }else{
        const u=clamp((t-impact)/(duration-impact));

        const up=gameBallRadius+(target-gameBallRadius)*u*(1.13-.13*u);
        ball.y+=(up-ball.y)*(1-smooth((u-.51)/.49));
      }
    }
    if(state.phase===PlayPhase.Pass)ball.y=Math.max(gameBallRadius,ball.y);
    const loose=state.phase===PlayPhase.Loose;
    if(swat>=0 && actors && valid && !contact && state.live<=swatAt+.001 &&
       !state.stop && (state.phase===PlayPhase.Pass||loose)){
      const {b,frame}=actors[swat];
      if(frame){
        step.copy(frame.pose[tap].at).add(frame.origin).multiplyScalar(b.unit);
        const time=clamp((state.live-start+dt)/(swatAt-start+dt));
        // Offset the palm base by a ball radius plus the extended fingers.
        const ratio=1-(gameBallRadius+.069)/Math.max(.256,step.distanceTo(launch));
        ball.copy(launch).lerp(step,time*ratio);
      }
    }else swat=-1;
    const passing=state.phase===PlayPhase.Pass||state.phase===PlayPhase.Inbound;
    // Contact can begin on anticipation. Approach the glove from the
    // incoming direction on the first reach before closing the hand.
    if(valid && contact && state.phase===PlayPhase.Carry &&
       (lastPhase===PlayPhase.Pass || lastPhase===PlayPhase.Loose))handoff=state.live;
    // Once the named teammate takes a manual pass, the driver has seated
    // both hands. A second flight correction can leave the ball behind them.
    const manual=state.human===state.team&&sender?.team===state.team&&!state.stop&&!state.oop&&!state.ultimate;
    const caught=valid&&manual&&state.phase===PlayPhase.Carry&&state.owner===passTo&&
      sender.actionId===Action.CatchBall&&sender.actionPartner===passFrom&&!!(sender.actionFlags&F.ContactActive)&&
      contact&&actors?.[passTo]?.frame?.contact;
    if(manual&&state.phase===PlayPhase.Pass){
      if(!valid||lastPhase!==PlayPhase.Pass||passFrom!==state.owner)passTo=-1;
      passFrom=state.owner;
      const target=state.players[sender.actionPartner];
      if(target?.team===state.team&&target!==sender&&(sender.actionFlags&F.ReleasePassed)&&
         sender.actionId>=Action.PassChest&&sender.actionId<=Action.JumpPass)passTo=target.index;
      const taking=state.players[passTo]?.actionId;
      if(taking===Action.Layup_L||taking===Action.Layup_R)passTo=-1;
    }else if(!caught)passFrom=passTo=-1;
    const closing=valid && contact && !caught && (passing||state.live-handoff<.05);
    // A player recovering their own deflection is still within reach.
    // Preserve the longer incoming path when a different player takes it.
    const recover=lastPhase===PlayPhase.Loose&&state.live-lostAt<.095&&lastGrip===state.owner;
    // The feed can leave outside a defender's thigh. Once the other
    // player opens up, carry that line to the approaching hand instead
    // of converging on the receiver's centre and turning out again.
    if(outlet)postTarget=sender.actionPartner;
    if(!valid||state.phase!==PlayPhase.Pass||state.blocked||state.stop||state.freeze||state.oop||state.ultimate||
       sender?.actionPartner!==postTarget||sender?.actionId!==Action.PassChest)postTarget=-1;
    if(postTarget>=0){
      const target=state.players[postTarget],take=actors?.[postTarget];
      // Allow the last 40 ms for both hands to close on the ball.
      const untilGrip=duration-(state.playElapsed??0)-.04;
      if(take?.frame&&target?.actionId===Action.CatchBall&&target.actionPartner===state.owner&&untilGrip>0){
        const {origin,pose}=take.frame;
        floorHand.copy(pose[Joint.RFingers].at).add(origin).multiplyScalar(take.b.unit);
        guideHand.copy(pose[Joint.LFingers].at).add(origin).multiplyScalar(take.b.unit);
        const palm=floorHand.distanceToSquared(previous)<guideHand.distanceToSquared(previous)?floorHand:guideHand;
        const left=untilGrip+dt;
        step.set(palm.x+target.vx*left,previous.y,palm.z+target.vy*left);
        step.sub(previous).multiplyScalar(dt/left).clampLength(0,dt*16);
        ball.x=previous.x+step.x;
        ball.z=previous.z+step.z;
      }
    }
    const reach=recover?.224:.457;
    let approaching=closing&&ball.distanceToSquared(previous)>reach*reach;
    // On the last reach, clipping the remaining step can put the centre
    // inside a finger. Finish it only when both hands bracket the ball.
    if(approaching&&manual&&state.phase===PlayPhase.Pass&&passTo>=0&&
       state.players[passTo].actionId===Action.CatchBall&&state.players[passTo].actionPartner===passFrom&&
       ball.distanceToSquared(previous)<=(reach+gameBallRadius)**2){
      const actor=actors?.[passTo],frame=actor?.frame;
      if(actor&&frame?.contact){
        const palm=(joint:Joint)=>step.copy(frame.pose[joint].at).add(frame.origin)
          .multiplyScalar(actor.b.unit).distanceToSquared(ball)<=(gameBallRadius+.069)**2;
        if(palm(Joint.LFingers)&&palm(Joint.RFingers))approaching=false;
      }
    }
    if(approaching){
      const toward=step.subVectors(ball,previous).clampLength(0,reach);
      ball.copy(previous).add(toward);
    }
    // A lost crossover can start the loose-ball clock at court height.
    // Let the visible ball fall from the departing hand, moving diagonally
    // into the skip. The original free flight takes over by the first crest.
    if(valid&&!contact&&loose&&sender?.actionId===Action.Fumble&&state.owner===lastGrip&&
       !state.stop&&!state.rimHit&&!state.blocked&&!state.ultimate&&!state.freeze){
      if(cross&&held&&lastPhase===PlayPhase.Carry&&ball.y<.20&&previous.distanceToSquared(ball)>.40*.40){
        spillAt=last;
        spill.subVectors(previous,ball);
        drop=previous.y-gameBallRadius;
        skip=clamp(Math.round(drop/.12),1,7)/60;
      }
      const age=state.live-spillAt;
      if(age<.2){
        const lag=1-smooth(age/.14);
        ball.x+=spill.x*lag;
        ball.z+=spill.z*lag;
        if(age<=skip){
          const u=age/skip;
          ball.y=gameBallRadius+drop*(1-u)*(.30*u+1);
        }else{
          const u=clamp((age-skip)/.10);
          ball.y=gameBallRadius+(ball.y-gameBallRadius)*u*(2-u);
        }
      }
    }else spillAt=-Infinity;
    cross=contact&&(sender?.actionId===Action.Crossover_L||sender?.actionId===Action.Crossover_R);
    // A fumbled pass briefly becomes free before the receiving hand closes
    // on it again. Start the drop from the visible point of contact.
    if(valid && !contact && loose && (held||swat>=0) && lastPhase===PlayPhase.Pass){
      if(swat>=0)deflection.subVectors(ball,step.set(state.ballX,state.ballZ,state.ballY));
      else deflection.subVectors(previous,ball).addScaledVector(velocity,dt*.24);
      lostAt=state.live;
    }
    if(valid && !contact && loose && lostAt>-Infinity){
      if(swat>=0)ball.set(state.ballX,state.ballZ,state.ballY);
      const fade=smooth((state.live-lostAt)/.264);
      ball.addScaledVector(deflection,1-fade);
    }else lostAt=-Infinity;
    // The referee can branch straight from a thrown pass to a defender
    // diving into its path. Match the moving leather at the cut and ease
    // onto the interception trajectory before the scripted point of touch.
    const dive=state.stop?.kind==='dive' && !state.stop.shot ? state.stop:undefined;
    if(valid && dive && !contact && dive.age<dive.hit && !state.freeze){
      if(dive.age<dt*.5){
        deflection.subVectors(previous,ball).addScaledVector(velocity,dt*.4);
        diveAt=state.live;
      }
      const age=(state.live-diveAt)/Math.min(.173,dive.hit);
      if(age<1)ball.addScaledVector(deflection,1-smooth(age));
    }else diveAt=-Infinity;
    const lowShot=shot && (state.playElapsed??1)<.116 && ball.y<2.52;
    const open=passing||earlyLob||lowShot||state.phase===PlayPhase.Carry||state.phase===PlayPhase.Tell;
    // Keep a secured drop step inside its hand pose. The bracing defender
    // moves out of the pocket after this pass, while a late ball-only
    // diversion would push the leather through the carrier's hands.
    const postGrip=contact&&sender?.actionId===Action.PostDropStep;
    const dropping=slam.apply(state,ball,contact,actors,dt);
    if(actors&&valid&&open&&!dropping&&!postGrip&&!caught&&!state.rimHit&&!state.blocked&&!state.freeze){
      const departing=state.phase===PlayPhase.Pass && !contact && !state.stop && (state.playElapsed??1)<.26;
      if(departing)raw.copy(ball);
      if(departing&&rounding){
        through.copy(previous).addScaledVector(velocity,dt).setY(ball.y);
        step.subVectors(ball,through).clampLength(0,dt*8.1);
        ball.copy(through).add(step);
      }
      const free=approaching || (sendHeight>0 && contact && (state.playElapsed??0)<duration-.046);
      lane.steer(actors,ball,previous,contact&&!earlyLob&&!free,free,(outlet||held)&&!contact&&state.phase===PlayPhase.Pass?actors[state.owner]?.b:undefined);
      rounding=departing&&raw.distanceToSquared(ball)>1e-8;
    }else lane.release();
    bounceLane.steer(state,actors,ball,previous,valid&&held&&contact&&lastGrip===state.owner);
    // In a live exchange the socket limit can spend the vertical part of
    // the step on lateral travel. Let the free ball hit once on the beat
    // and leave the floor immediately, even through the next moving pose.
    if(valid&&lastGrip===state.owner&&state.phase===PlayPhase.Carry&&
       !state.stop&&!state.oop&&!state.ultimate&&!state.blocked&&!state.freeze&&sender&&
       !sender.air&&!sender.down&&!sender.stun&&sender.z<=.005){
      // Only the standard InAndOut and Carry clocks share this low.
      // In particular, Shammgod has its own two authored throws.
      const frames=Math.round(30*sender.actionSpan);
      const cue=sender.actionId===Action.SignatureMove&&(sender.actionFlags&F.Signature)&&
        (frames===12||frames===36);
      const carry=(sender.actionId===Action.Crossover_L||sender.actionId===Action.Crossover_R)&&
        /^OB_Carry0[5679]_/.test(sender.pose);
      if(contact&&held&&(cue||carry)&&sender.actionPhase<.8){
        const fall=cue&&frames===36&&sender.actionPhase<.5;
        const u=2*sender.actionPhase;
        const height=state.ballZ+(fall?u*(.48*Math.max(0,state.ballZ-.135)+(gameBallRadius-.135)*u):0);
        ball.y+=Math.max(0,height-ball.y)*(1-smooth((state.ballZ-.54)/.36));
      }
      // If a long signature begins during an already falling dribble,
      // complete that stroke and return it to the moving hand. The
      // second push still lands halfway through the authored action.
      const arm=actors?.[state.owner];
      if(cue&&held&&contact&&frames===36&&arm?.frame&&sender.actionPhase<.5){
        if(sender.actionPhase<.04&&sender.crossAge<dt*.5&&
           previous.y<.65&&velocity.y<-2)
          leadIn=Math.max(0,previous.y-gameBallRadius);
        if(leadIn>=0){
          const phase=sender.actionPhase;
          const {pose,origin}=arm.frame;
          floorHand.copy(pose[Joint.RFingers].at).add(origin).multiplyScalar(arm.b.unit);
          guideHand.copy(pose[Joint.LFingers].at).add(origin).multiplyScalar(arm.b.unit);
          const palm=floorHand.distanceToSquared(ball)<guideHand.distanceToSquared(ball)?floorHand:guideHand;
          const rise=Math.max(0,palm.y-2*gameBallRadius);
          // A call on the floor is already at the start of the rebound.
          const floor=Math.min(.14,.54*leadIn);
          ball.y=gameBallRadius+(phase<floor?leadIn*(1-phase/floor):
            rise*Math.sin(Math.PI*(phase-floor)/(.5-floor)));
        }
      }else leadIn=-1;
      // If pressure takes over on the upswing, do not begin a second
      // pound under an empty hand. Join the shielding side as it comes down.
      if(contact&&held&&sender.actionId===Action.BallProtect){
        if(cutRise&&velocity.y>2&&previous.y<.38&&ball.y<previous.y){
          pressAt=last;
          pressFrom.copy(previous);
        }
        const age=state.live-pressAt;
        if(age>0&&age<.14){
          const height=pressFrom.y+age*(3.4-4.905*age);
          if(height>ball.y){
            ball.lerp(pressFrom,1-smooth(age/.118));
            ball.y=height;
          }else pressAt=-Infinity;
        }
      }else pressAt=-Infinity;
      cutRise=!!cue&&sender.actionPhase>.5&&sender.actionPhase<.6;
      // A hard run can leave the previous pose pinned at the low as
      // the dribble starts rising. Carry that rebound under a new turn
      // until the hand path catches up, without advancing the next beat.
      const running=sender.actionId===Action.Dribble;
      const spin=sender.actionId===Action.Spin_CW||sender.actionId===Action.Spin_CCW;
      if(running&&contact&&held&&sender.actionPhase<.12&&state.ballZ>rawHeight&&
          state.ballZ>.225&&previous.y<gameBallRadius+.01&&ball.y<gameBallRadius+.01)
        reboundAt=last;
      const t=state.live-reboundAt;
      if(t>0&&t<.28&&(running||spin)){
        const arc=gameBallRadius+t*(3.6-4.905*t);
        const lift=Math.min(state.ballZ,arc)-ball.y;
        if(lift>0)ball.y+=lift*(1-smooth((t-.21)/.07));
        else reboundAt=-Infinity;
      }else reboundAt=-Infinity;
    }else{reboundAt=pressAt=-Infinity;leadIn=-1;cutRise=false;}
    // On the blind return the receiver takes the ball behind the shoulder.
    // Meet the glove on the recorded catch, keeping the rest of the lob intact.
    if(earlyLob&&!contact&&state.dunkClip==='BlindGlassLob'&&state.made&&!state.stop&&!state.rimHit&&!state.blocked){
      const left=(state.dunkCatch??0)-(state.playElapsed??0);
      if(left<.19)ball.lerp(blindCatch(state,state.players[state.owner],actors?.[state.owner]?.b.unit),smooth(1-left/.19));
    }
    if(actors)hands.guard(state,actors,ball,dt);
    pickup.apply(state,actors,ball,dt);
    rolling.apply(state,actors,ball,dt);
    if(opening?.frame)openingGrip(sender,opening.frame,opening.b.unit,ball,state.playElapsed??sender.actionAge);
    const across=sender?.pose==='Redirect_L_Drive'||sender?.pose==='Redirect_R';
    // The high redirect pocket can interrupt a free downward stroke.
    // Complete that bounce across the front and rise to the moving hand.
    if(valid&&held&&contact&&lastGrip===state.owner&&lastPhase===PlayPhase.Carry&&
       state.phase===PlayPhase.Carry&&sender?.actionId===Action.BallProtect&&
       (across||sender.pose==='Redirect_L'||sender.pose==='Redirect_R_Probe')&&
       !(sender.actionFlags&F.ContactActive)&&!state.stop&&!state.blocked&&!state.ultimate&&
       !state.freeze&&!sender.air&&!sender.down&&!sender.stun){
      const age=sender.actionAge,unadjusted=ball.y;
      // A drive starts on the opposite hip. Only finish a ball already
      // travelling freely down from a live dribble. A post or a pass
      // can start in the very same pose with a secured ball.
      const descending=across?wasDribbling&&previous.y>gameBallRadius+.01&&
        previous.y<.64&&velocity.y<-2:velocity.y<-.75&&previous.y>.215;
      if(age>0&&age<=dt+.001&&sender.actionSerial!==redirect&&descending){
        redirect=sender.actionSerial;
        redirectDrop=previous.y-gameBallRadius;
        const step=across?Math.max(.114,-1.16*velocity.y/60):.114;
        fall=Math.max(across?1:2,Math.round(redirectDrop/step))/60;
      }
      const t=redirect===sender.actionSerial?age-fall:Infinity;
      if(t<.15){
        if(t<0)ball.y=gameBallRadius-redirectDrop*t/fall*(1+.28*age/fall);
        else ball.y=Math.min(ball.y,gameBallRadius+t*(6.7-18*t));
      }
      const arm=actors?.[state.owner];
      if(across&&Math.abs(age-2/3)<.022){
        // The rig floor is slightly higher than the capture radius.
        // Roll straight off that one impact on the crossing stroke.
        ball.y=Math.max(ball.y,gameBallRadius+Math.abs(age-2/3)*2.02);
      }
      const first=t>.06&&t<.4&&age<.44;
      if(arm?.frame&&(across?age>.7&&age<.97:first||age>.75&&age<1.34)){
        const {pose,origin}=arm.frame;
        floorHand.copy(pose[Joint.RFingers].at).add(origin).multiplyScalar(arm.b.unit);
        guideHand.copy(pose[Joint.LFingers].at).add(origin).multiplyScalar(arm.b.unit);
        const palm=floorHand.distanceToSquared(ball)<guideHand.distanceToSquared(ball)?floorHand:guideHand;
        if(across){
          // The driving side reaches under the checking arm sooner.
          // Meet that palm before pitching into the next short stroke.
          ball.y+=clamp(palm.y-ball.y-.155,0,.145)*smooth((age-.70)/.17)*(1-smooth((age-.91)/.06));
        }else if(first){
          // A high receiving arm can leave the first bounce suspended
          // at the old pocket. Keep it rising under the palm.
          ball.y+=Math.max(0,palm.y-ball.y-.26)*smooth((t-.06)/.07)*(1-smooth((age-.32)/.1));
        }else{
          // On the later rebound the shoulder opens before the old
          // socket rises. Carry some momentum as the wrist turns.
          palm.y-=gameBallRadius+.035;
          ball.lerp(palm,smooth((age-.75)/.16)*(1-smooth((age-1.08)/.24)));
          ball.lerp(previous,Math.exp(-32*dt)*smooth((age-.9)/.1)*(1-smooth((age-1.2)/.14)));
        }
      }
      // Cross to the other hand on the last stride. Let the short
      // return reach the next grip even on a running chest pass.
      if(across&&age>.92&&age<1.24){
        const u=Math.abs(age-1.05);
        ball.y=Math.min(ball.y,gameBallRadius+u*(8.65-16*u));
        crossFront(arm,ball,smooth((age-.92)/.043)*(1-smooth((age-.97)/.065)),.13);
      }
      if(across&&arm?.frame&&ball.y<unadjusted-.01)arm.frame.redirectY=ball.y;
    }else redirect=-1;
    const postRise=postReturn(state,ball,previous,velocity,gameBallRadius,valid?dt:0,valid&&held&&lastGrip===state.owner);
    if(postRise){
      const actor=actors?.[state.owner];
      if(actor?.frame){
        const {pose,origin}=actor.frame;
        const local=raw.copy(ball).multiplyScalar(1/actor.b.unit).sub(origin);
        const knee=Math.min(local.distanceTo(pose[Joint.LShin].at),local.distanceTo(pose[Joint.RShin].at));
        const close=smooth((.285-knee*actor.b.unit)/.155);
        crossFront(actor,ball,postRise*close,.115,.49);
      }
    }
    // A paid run can start on the high half of its own clock, or go
    // straight into a gather. Finish the falling dribble first, then
    // meet the moving wrist before the next push or the two-hand cup.
    const carry=state.phase===PlayPhase.Carry&&sender?.actionId===Action.Dribble;
    const gather=state.phase===PlayPhase.Tell&&sender?.actionId===Action.UltimateTell;
    const live=contact&&!state.stop&&!state.blocked&&!state.freeze&&!state.oop&&
      (carry||gather)&&!sender.air&&!sender.down&&!sender.stun;
    // A defender can let go during the crossing dribble. Keep that
    // travelling ball free until it reaches the new hand.
    if(valid&&live&&carry&&held&&lastGrip===state.owner){
      if(turning&&previous.y>gameBallRadius+.01&&previous.y<.64&&velocity.y<-1.1){
        looseDrop=previous.y-gameBallRadius;
        looseFall=Math.max(1,Math.round(looseDrop/.137))/60;
        looseAt=last+looseFall;
      }
      const t=state.live-looseAt;
      if(t<-.001)ball.y=gameBallRadius-looseDrop*t/looseFall;
      else if(t<.14){
        ball.y=Math.min(ball.y,gameBallRadius+Math.max(0,t)*(9.7-20*t));
        crossFront(actors?.[state.owner],ball,smooth(t/.05)*(1-smooth((t-.06)/.036)),.078);
      }
      else looseAt=-Infinity;
    }else looseAt=-Infinity;
    // A live pressure stroke can leave for a Quick before the floor.
    // Finish the loose bounce under the opening step. The new pose owns
    // the arms, the crossing lane, the pocket and its next push.
    if(valid&&cross&&held&&sender&&lastGrip===state.owner&&state.phase===PlayPhase.Carry&&
       !state.stop&&!state.blocked&&!state.freeze&&!state.ultimate&&!state.oop&&
       !sender.air&&!sender.down&&!sender.stun&&/^OB_Quick_/.test(sender.pose)){
      if(turning&&sender.actionAge<dt*.5&&previous.y>gameBallRadius+.01&&previous.y<.64&&velocity.y<-1.1){
        quickOrder=sender.actionSerial;
        quickAt=last+Math.max(1,Math.round((previous.y-gameBallRadius)/.2))/60;
      }
      const t=sender.actionSerial===quickOrder?state.live-quickAt:Infinity;
      if(t<-.001)ball.y=gameBallRadius+(previous.y-gameBallRadius)*t/(t-dt)*1.08;
      else if(t<.06)ball.y=Math.min(ball.y,gameBallRadius+Math.max(0,t)*(16.3-28*t));
    }else quickAt=-Infinity;
    turning=across&&sender?.actionId===Action.BallProtect&&!(sender.actionFlags&F.ContactActive)&&
      state.phase===PlayPhase.Carry&&!state.stop&&!state.freeze&&!state.blocked&&!state.ultimate;
    if(valid&&live&&held&&lastGrip===state.owner&&state.caller===state.owner){
      if(lastPush&&sender.meter===0&&previous.y>.21&&previous.y<.54&&velocity.y<-3&&ball.y>previous.y){
        // In stride the last free drop can take another sample. A gather
        // already has both arms coming down to receive the bounce.
        returnAt=state.live+(carry&&previous.y>.35&&dt<.022?dt:0);
      }
      const t=state.live-returnAt;
      if(t<-.001)ball.y=(previous.y+gameBallRadius)*.5;
      else if(t<.06)ball.y=Math.min(ball.y,gameBallRadius+Math.max(0,t)*(17.7-80*t));
      else returnAt=-Infinity;
    }else returnAt=-Infinity;
    lastPush=live&&carry&&sender.ultReady&&sender.actionPhase>.8;
    // A nearby face can briefly redirect the two hands while gathering.
    // Keep that clearance out of the launch velocity and aim.
    const clearance=contact&&sender?.actionId===Action.ShotGather?
      actors?.[sender.index]?.frame?.clearance:undefined;
    if(valid&&clearance?.lengthSq()){
      raw.subVectors(ball,clearance);
      unshiftedSpeed.subVectors(raw,guarded?unshifted:previous).multiplyScalar(1/dt);
      unshifted.copy(raw);
      guarded=true;
    }else guarded=false;
    skipPress.apply(state,actors?.[state.owner],ball,previous,dt,skipImpact,contact);
    if(contact)rawHeight=state.ballZ;
    postDribbler=!contact&&state.phase===PlayPhase.Carry&&sender?.actionId===Action.PostBackDown&&
      actors?.[sender.index]?.frame?.guided?sender.index:-1;
    wasDribbling=carry;
    lastPhase=state.phase;
    if(valid)velocity.subVectors(ball,previous).multiplyScalar(1/dt);
    else velocity.setScalar(0);
    if(contact&&actors)lastGrip=actors.findIndex(a=>a.frame?.contact);
    previous.copy(ball);held=contact;last=state.live;
  }
  return {apply,reset};
}


// A pressure bounce can be sent without a windup. Take its free rise
// under the opening sleeve, then press into the original floor mark.
type SkipActor={b:{unit:number};frame?:{origin:Vector3;pose:Pose;contact:boolean}};
function createSkipPress(){
  let prior=-1,order=-1,owner=-1,side=0,partner=-1,arm=0,elapsed=0;
  const from=v(),push=v(),rise=v(),lane=v(),delta=v();
  function reset(){prior=order=owner=-1;}
  function apply(s:MatchState,actor:SkipActor|undefined,ball:Vector3,previous:Vector3,dt:number,impact:number,contact:boolean){
    const p=s.players[s.owner],last=prior;
    prior=-1;
    if(!actor?.frame||!p||p.index!==s.owner||!(dt>0&&dt<.045)||s.stop||s.paused||s.blocked||s.freeze||s.ultimate||s.oop||s.rimHit||
       p.air||p.down||p.stun||p.z>.04)return reset();
    if(s.phase===PlayPhase.Carry&&p.actionId===Action.BallProtect&&contact&&actor.frame.contact&&
       !p.actionFlags&&p.pose.startsWith('Redirect_')){
      order=-1;owner=p.index;prior=p.actionSerial;side=p.actionSide;
      rise.subVectors(ball,previous).multiplyScalar(1/dt);return;
    }
    const receiver=s.players[p.actionPartner],age=s.playElapsed??0;
    if(contact||s.phase!==PlayPhase.Pass||p.actionId!==Action.PassBounce||!(p.actionFlags&F.ReleasePassed)||
       !receiver||receiver.team!==p.team||owner!==p.index||side!==p.actionSide||impact<.09||age<=0)return reset();
    const {pose,origin}=actor.frame,u=actor.b.unit;
    if(last>=0){
      if(p.actionSerial===last||age>dt+.001||rise.y<=2.5||previous.y>=.58)return reset();
      const distance=(j:number)=>pose[j].at.clone().add(origin).multiplyScalar(u).distanceTo(previous);
      const left=distance(Joint.LFingers),right=distance(Joint.RFingers);
      if(Math.min(left,right)<.39)return reset();
      arm=left<right?Joint.LArm:Joint.RArm;
      lane.set(receiver.x-previous.x,0,receiver.y-previous.z).normalize();
      from.copy(previous);
      push.copy(previous).addScaledVector(rise,.022);
      push.y=Math.min(previous.y+.405,(pose[arm].at.y+origin.y-armLength-foreLength)*u);
      order=p.actionSerial;partner=p.actionPartner;
      elapsed=0;delta.setScalar(0);
    }
    if(order!==p.actionSerial||partner!==p.actionPartner||age<=elapsed||age-elapsed>.045)return reset();
    const hit=2/60;
    if(age<=hit+.00001){
      delta.subVectors(push,ball);
      ball.lerpVectors(from,push,clamp(age/hit));
    }else if(age<impact&&ball.y>gameBallRadius){
      // Fractional draws can straddle the push. Sample the offset at its true age.
      if(elapsed<hit-.00001)delta.lerp(push.clone().sub(ball),(hit-elapsed)/(age-elapsed));
      ball.addScaledVector(delta,1-clamp((age-hit)/(impact-hit)));
    }
    elapsed=age;
    const fold=smooth((age-.052)/.083);
    if(fold>=1)return reset();
    const follow=smooth((age-.017)/.064),palm=pose[arm+2],root=pose[arm].at.clone();
    const shoulder=smooth((age-.029)/.026)*(1-fold);
    root.addScaledVector(lane,.022*shoulder/u);root.y-=.022*shoulder/u;
    const target=push.clone().addScaledVector(lane,-.274+.323*follow);
    target.y+=.201-.201*smooth((age-.032)/.033);
    target.multiplyScalar(1/u).sub(origin).lerp(palm.at,fold);
    const across=v(p.faceY,0,-p.faceX),pole=pose[arm+1].at.clone().sub(root);
    const tip=reach(pose,arm,root,target,pole,armLength,foreLength,across);
    const fingers=lane.clone().setY(-.3-2.5*follow).normalize().lerp(v(0,-1).applyQuaternion(palm.rotation),fold);
    const normal=lane.clone().setY(-1).lerp(v(0,0,1).applyQuaternion(palm.rotation),fold);
    grip(pose,arm,tip,fingers,normal,.18,.63);
  }
  return {apply,reset};
}
