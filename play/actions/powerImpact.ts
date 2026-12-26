import type {Vector3} from 'three';
import {PlayPhase as P, WebActionFlags as F,type MatchState,type PlayerState} from '../../../../src/sim/types';
import {Joint,armLength,foreLength,armJoint,legJoint,mix,smooth,v} from '../../../../src/render/toon/mesh';
import {grip,reach,yawPitch,type Pose} from '../../../../src/render/toon/rig';
import {sides,type Body,type Side} from '../../../../src/render/toon/roster';
import {guardedRise} from '../dunkArc';
import {gameBallRadius} from '../size';
import {blindCatch,createRimHands,rimHold,rimTake,type ReturnFeed} from './rimHands';
import {rimgrazerMotion,sampleTrack} from './rimgrazer';

// The scoring tick clears the play, clip and (on several finishes) lift.
// Carry this performer's approach into the grip only on a witnessed make.
export function createPowerImpact(b:Body){
  const hands=createRimHands(b);
  let variant:ReturnType<typeof rimTake>;
  let graze:ReturnType<typeof rimgrazerMotion>;
  let feed:ReturnFeed|undefined;
  let socket:Vector3|undefined,radius=0,swingWeight=0,protectedLift=0;
  let extra=0,rim=0,hold=0,land=0,poster=false,pair=false;
  let score=0,dunks=0,last=-Infinity,scored=-Infinity;
  let swingLift=0,serial=-1, action=0, beat=0, yaw=0, carrier:Side=1;
  const ramp=(start:number,end:number)=>smooth((beat-start)/(end-start));
  function lift(s:MatchState,p:PlayerState,jump:number,unit:number,init:boolean){
    socket=feed=undefined;
    protectedLift=guardedRise(s,p);
    swingWeight=0;
    extra=0;
    const tail=s.phase===P.Final?(s as MatchState & {finishAge?:number}).finishAge:undefined;
    if(init||s.blocked||s.rimHit||s.stop)action=0;
    const owner=s.phase===P.Dunk&&s.owner===p.index&&!s.stop&&!s.blocked&&!s.rimHit;
    if(owner&&!(p.actionFlags&F.ReleasePassed)){
      if(!action||scored!==-Infinity||serial!==p.actionSerial||action!==p.actionId){
        variant=rimTake(s,p);
        graze=rimgrazerMotion(variant);
        hold=rimHold(s,p);
        pair=p.actionId===43||!!(p.actionFlags&F.TwoHanded)||s.dunkClip==='UpAndUnder'||
          variant==='RG05'||variant==='RG07'||variant==='RG08';
        action=p.actionId;
        serial=p.actionSerial;
        scored=-Infinity;
        hands.reset();
      }
      if(s.dunkClip==='BlindGlassLob'&&s.dunkCatch){
        const age=60*((s.playElapsed??p.actionAge)-s.dunkCatch);
        if(age>=-14&&age<10)feed={at:blindCatch(s,p,unit),age};
      }
      yaw=Math.atan2(p.faceX,p.faceY);
      rim=(p.team?-1:1)*(s.courtLen/2-s.rimInset);
      poster=!!s.dunkPoster||!!(p.actionFlags&F.Poster);
      score=s.score[p.team];
      dunks=p.dunks;
      last=s.live;
    }else if(action&&scored===-Infinity){
      // TV may present the first Final sample partway into its hold.
      // Test the score transition at the original play time.
      const at=s.live-(tail??0);
      if(at<last||at-last>.21||s.score[p.team]<=score||p.dunks<=dunks)action=0;
      else scored=at;
    }
    if(!action)return jump;
    const released=scored!==-Infinity;
    // Some ultimates stay at .994 until the first celebration sample.
    // The rim and both hands use the same live age, including slow replays.
    beat=released?60*(s.live-scored):60*((s.playElapsed??p.actionAge)-(s.playDuration??0));
    // A made basket at the horn can retain its scorer as owner.
    if(released&&((s.owner===p.index&&s.phase!==P.Final)||p.down||p.stun||beat>=40&&
      (serial!==p.actionSerial||p.z<=0||beat>90))){
      action=0;
      return jump;
    }
    const hang=graze?.hang??(variant?variant==='PD1A03'?11:variant==='pd2-f0000'?5:
      variant==='pd2-f1943'?3:action===43?13:action===44?7:4:hold);
    land=graze?.land??(variant==='PD1A03'?30:hang+18);
    const fall=Math.min(1,Math.max(0,(beat-hang)/(land-hang)));
    // Keep all authored launches, including the feed and pivot. A fresh
    // landing track may supply zero height or jump back up to its apex.
    if(!variant){
      // Poster pressure starts the generic rise before Pivot's plant.
      // Keep both shoes loaded through takeoff, then follow the authored lift.
      if(!released&&action===64&&poster&&s.dunkClip==='PivotSpinDunk'&&
        (s.playElapsed??p.actionAge)<=(s.dunkTakeoff??0)+1e-5)return 0;
      if(!released)return jump;
      if(beat>=land&&(serial!==p.actionSerial||p.z<=0))return jump;
      return (3.05-103*unit+.1524)*(1-fall*fall)/unit;
    }
    const plant=s.dunkTakeoff??0,span=(s.playDuration??0)-plant;
    // Raise the whole fitted pose and held ball together. The windmill
    // crests earlier than the other finishes. Keep the same touchdown.
    const riseWeight=span>0?ramp(-60*span,action===45?-24:-10):0;
    extra=.1524*(released?1-fall*fall:riseWeight);
    if(action===45&&!released){
      // Bridge only the loss of lift on scoring.
      swingLift=jump*unit;
      return jump;
    }
    const height=action===45?swingLift:3.05-103*unit;
    if(!released){
      if(span<=0)return jump;
      const rise=smooth(((s.playElapsed??p.actionAge)-plant)/span*1.18);
      const lifted=(height+.09*(1-ramp(-8,0)))*rise/unit;
      return action===44?mix(lifted,jump,guardedRise(s,p)):lifted;
    }
    return height*(1-fall*fall)/unit;
  }

  function whip(s:MatchState,p:PlayerState,pose:Pose,local:Vector3,hand:Side,r:number){
    if(!action||s.phase!==P.Dunk||p.actionFlags&F.ReleasePassed)return;
    carrier=hand;
    socket=local;
    radius=r;
    if(action===64&&s.dunkClip==='PivotSpinDunk'){
      // Draw around the ear before contact with the defender. Keep the
      // elbow bent until the shoulder turns into the shared overhead grip.
      const draw=ramp(-100,-73),weight=draw*(1-ramp(-28,-16));
      if(weight){
        const chest=pose[Joint.Chest],rise=ramp(-65,-39);
        const out=mix(16,19,ramp(-64,-54))-2*rise+22*(1-draw);
        const pocket=v(hand*out,mix(11,35,rise),
          mix(-11,6,ramp(-68,-48))-5*ramp(-48,-26));
        local.lerp(pocket.applyQuaternion(chest.rotation).add(chest.at),weight);
      }
      return;
    }
    if(!variant)return;
    // Pair both palms after the airborne turn in finish().
    if(variant==='RG05'||variant==='RG07'||variant==='RG08')return;
    if(graze){
      const chest=pose[Joint.Chest],target=sampleTrack(graze.path,beat);
      target.x*=hand;
      target.applyQuaternion(chest.rotation).add(chest.at);
      local.lerp(target,ramp(-49,-40)*(1-ramp(-10,-1))*(1-guardedRise(s,p)));
      return;
    }
    if(action===45){
      const t=p.actionPhase,chest=pose[Joint.Chest];
      const show=smooth((t-.075)/.065)*(1-smooth((t-.17)/.075));
      local.lerp(v(hand*8,37,19).applyQuaternion(chest.rotation).add(chest.at),show);
      swingWeight=smooth((t-.09)/.05)*(1-smooth((t-.305)/.015));
      return;
    }
    const two=action===43,hawk=action===44;
    const punch=ramp(-10,-1);
    const chest=pose[Joint.Chest];
    // Approach from below the elbows. Keep both palms forward of the
    // forehead on the paired lift and the single hand outside the ear.
    if(variant==='PD1A03'||variant==='pd2-f0000'||variant==='pd2-f1943'){
      const wide=variant==='PD1A03';
      const up=two?ramp(-37,-15):wide?ramp(-35,-12):ramp(-28,-9);
      const out=two?mix(-10,0,up):wide?mix(16,34,up):mix(10,b.shoulder+r+1,up);
      const high=two?29:wide?19:32;
      const depth=two?19:wide?4:13;
      const path=v(hand*out,mix(-5,high,up),mix(23,depth,up))
        .applyQuaternion(chest.rotation).add(chest.at);
      local.lerp(path,ramp(-45,-34)*(1-ramp(wide?-13:-9,-1))*(1-guardedRise(s,p)));
      return;
    }
    // Keep the ball outside the throwing ear until the final rotation.
    const wind=ramp(-28,-11);
    const target=v(two?0:hand*(b.shoulder+r+2),
      mix(16,hawk?21:25,wind),two?15:hawk?mix(-15,-24,wind):mix(15,-6,wind))
      .applyQuaternion(chest.rotation).add(chest.at);
    target.y+=9*ramp(-12,-6);
    local.lerp(target,(hawk?ramp(-34,-21):ramp(-43,-30))*(1-punch)*(1-guardedRise(s,p)));
  }

  function power(pose:Pose,origin:Vector3,contact:boolean){
    origin.y+=extra/b.unit;
    // The rising shoulder can outrun the shared socket speed limit.
    // Carry the leather on the solved palm through the low pass without
    // feeding the final pose back into the next tick's arc.
    if(contact&&socket&&swingWeight){
      const j=armJoint(carrier),palm=pose[j+2];
      const fingers=v(0,-1).applyQuaternion(palm.rotation);
      const normal=v(0,0,1).applyQuaternion(palm.rotation);
      const center=palm.at.clone().addScaledVector(normal,radius+1.15).addScaledVector(fingers,3.74);
      socket.lerp(center,swingWeight);
      grip(pose,j,palm.at,fingers,normal,.22,.76,{center:socket,radius});
    }
    const reverse=variant==='RG05';
    const gather=reverse||variant==='RG07'||variant==='RG08';
    if(beat<(gather?-51:-25)||beat>=40)return;
    const two=action===43||gather,hawk=action===44;
    const wide=variant==='PD1A03',paired=variant==='pd2-f0000',split=variant==='pd2-f1943';
    const hip=pose[Joint.Hip].at.clone();
    const exit=1-ramp(two?32:26,40);
    const turn=reverse?carrier*Math.PI*ramp(-42,-21)*(1-ramp(7,39)):
      carrier*(graze?.turn??(wide?.92:paired?-.36:split?-.81:two?.14:hawk?.44:.66))
      *ramp(paired?8:split?4:two?16:6,split?21:26)*exit;
    const rotate=yawPitch(turn);
    if(turn)for(const part of pose){
      part.at.sub(hip).applyQuaternion(rotate).add(hip);
      part.rotation.premultiply(rotate);
    }
    const forward=v(Math.sin(yaw+turn),0,Math.cos(yaw+turn));
    const lateral=v(forward.z,0,-forward.x);
    if(gather&&contact&&socket&&graze){
      const weight=ramp(-51,-48);
      const middle=pose[armJoint(-1)].at.clone().lerp(pose[armJoint(1)].at,.5);
      const point=sampleTrack(graze.path,beat);
      const strike=ramp(-6,0);
      middle.addScaledVector(lateral,carrier*point.x).addScaledVector(forward,point.z);
      middle.y+=point.y;
      // A two-hand track can also be a contested tomahawk. Let both
      // hands keep the raised gather before resuming the authored finish.
      socket.lerp(middle.lerp(v(rim/b.unit,3.09/b.unit,0).sub(origin),strike),weight*(1-protectedLift));
      for(const side of sides){
        const j=armJoint(side),root=pose[j].at;
        const aim=socket.clone().addScaledVector(lateral,side*(radius+1.15));
        aim.addScaledVector(root.clone().sub(aim).normalize(),3.74);
        aim.sub(socket).setLength(Math.hypot(radius+1.15,3.74)).add(socket);
        const goal=pose[j+2].at.clone().lerp(aim,weight);
        const pole=lateral.clone().multiplyScalar(side).addScaledVector(forward,.5);
        if(hawk&&protectedLift){
          const chest=pose[Joint.Chest].rotation,inverse=chest.clone().invert();
          const head=pose[Joint.Head].at.clone().sub(root).applyQuaternion(inverse);
          const line=socket.clone().sub(root).applyQuaternion(inverse);
          const pass=smooth((line.y-head.y+6)/14)*smooth((-side*line.x-10)/7)*protectedLift;
          if(pass){
            const depth=Math.max(-1,Math.min(1,(line.z-head.z)/14));
            const bow=1-depth*depth;
            const at=head.add(v(side*(.2+13*bow),3+4*bow,14*depth-2.1*bow)).applyQuaternion(chest).add(root);
            goal.lerp(at,pass);
            pole.lerp(v(side*(.36+bow),0,depth).applyQuaternion(chest),pass);
          }
        }
        // Match the incoming elbow and finger turn to the same gather as the wrist.
        const takeover=hawk&&protectedLift?weight:1;
        if(takeover<1){
          if(takeover<1e-5)continue;
          pole.lerp(pose[j+1].at.clone().sub(root).normalize(),1-takeover);
        }
        const to=reach(pose,j,root,goal,pole,armLength,foreLength,lateral);
        const normal=socket.clone().sub(to).normalize();
        const fingers=to.clone().sub(root).normalize();
        if(takeover<1){
          const from=pose[j+2].rotation;
          fingers.lerp(v(0,-1).applyQuaternion(from),1-takeover);
          normal.lerp(v(0,0,1).applyQuaternion(from),1-takeover);
        }
        grip(pose,j,to,fingers,normal,.22,.76,{center:socket,radius});
      }
    }
    if(action===45&&beat<0)return;
    for(const side of sides){
      const lead=side===carrier;
      const leg=legJoint(side),root=pose[leg].at.clone();
      const load=ramp(-25,-7),swing=ramp(-5,two?19:12);
      const kick=two?ramp(10,21)*(1-ramp(21,30)):0;
      let angle=(action===45?ramp(0,8):1)*load*exit*mix(lead?-.28:-.48,lead?(two?.65:.44):.27,swing)
        *(1-ramp(two?21:13,two?31:24))+(lead?.45:-.2)*kick;
      let spread=side*(two?.25:.11)*ramp(13,two?30:22)*exit;
      if(graze){
        const legs=sampleTrack(graze.legs,beat);
        angle=lead?legs.x:legs.y;
        spread=side*legs.z;
      }else if(wide||paired||split){
        // Scissor into the shield, trail as a pair on the break, or
        // drive one knee straight up and lengthen into the vertical hit.
        const start=paired?-.58:wide?(lead?.37:-.71):(lead?.83:-.32);
        const endAngle=paired?(lead?-.15:-.43):wide?(lead?-.29:.41):(lead?.16:-.23);
        angle=ramp(-25,-12)*mix(start,endAngle,ramp(split?-12:-4,split?1:10))*(1-ramp(10,21));
        const flare=wide?.23:paired?.035:.06;
        spread=side*exit*ramp(-25,-9)*mix(flare,paired?.19:split?.12:.18,ramp(8,21));
      }
      const q=yawPitch().setFromAxisAngle(forward,spread)
        .multiply(yawPitch().setFromAxisAngle(lateral,-angle));
      if(paired){
        // The NY break gathers both shoes behind the hips before the
        // release fans them out. Rotate both bones about the same thigh.
        const ankle=pose[leg+2].at.clone().sub(root).applyQuaternion(q).normalize();
        const trail=v(0,-.81).addScaledVector(forward,-.58)
          .addScaledVector(lateral,side*.025).normalize();
        const gather=ramp(-24,-11)*(1-ramp(-1,10));
        const align=yawPitch().setFromUnitVectors(ankle,trail);
        q.premultiply(yawPitch().slerp(align,gather));
      }
      for(let i=leg;i<=leg+2;i++){
        pose[i].at.sub(root).applyQuaternion(q).add(root);
        pose[i].rotation.premultiply(q);
      }
    }
  }
  function finish(pose:Pose,origin:Vector3,hand:Side,contact:boolean){
    if(!action)return;
    const released=scored!==-Infinity;
    if(variant)power(pose,origin,contact);
    else if(released&&beat<land)origin.y=0; // the common landing now includes the reverse
    // Prepare for the blind pass, preserving the simulation's first grip.
    if(feed&&!contact){
      hands.prepare(pose,origin,hand,feed,gameBallRadius/b.unit);
      return;
    }
    if(released?contact:!contact||!socket)return;
    hands.fit(pose,origin,carrier,pair,beat,rim,action,hold,land,poster,socket,radius,variant,feed);
  }
  return {lift,whip,finish};
}
