import {Quaternion,type Vector3} from 'three';
import {EWebAction as A,PlayPhase as P,WebActionFlags as F,type MatchState,type PlayerState} from '../../../src/sim/types';
import {armJoint,clamp,digitIndex,Joint as J,legJoint,smooth,v} from '../toon/mesh';
import {rest,type Pose} from '../toon/rig';
import {sides,type Body} from '../toon/roster';
import {soleHeight} from '../toon/shoes';
import {quickLowAge} from './actions/handles';
import {gameBallRadius} from './size';
import type {Frame} from './performance';

// The next pose is a moving target. Carry the displayed pose and its velocity
// across the cut, then increase the response until the authored motion is exact.
// All positions below are in the rig's court axes relative to the moving origin.
export function createActionBlend(b:Body){
  const armBall=v(),relative=v(),aim=v(),dir=v(),finger=v(),axis=v(),target=v();
  const priorGap=[Infinity,Infinity];
  const unit=b.unit,out=rest(b),last=rest(b).slice(0,J.LFingers+1),older=rest(b).slice(0,J.LFingers+1);
  const anchor=v(),support=v(),coast=v(),motion=v(),lastBall=v(),priorOrigin=v(),tip=v(),pole=v(),lat=v(),center=v(),offset=v();
  const q=new Quaternion(),turn=new Quaternion(),rot=new Quaternion(),inv=new Quaternion();
  let time=-Infinity,age=1,action=-1,step=0,plant=-1,land=Infinity,unpin=Infinity,passing=false;
  let active=false,released=false,receiving=false,ready=false,follow=1;

  function reset(){
    time=-Infinity;age=follow=1;step=0;action=plant=-1;
    active=receiving=released=ready=passing=false;
  }

  function position(to:Vector3,j:number,k:number){
    // Critically damped two-sample response. A new cut starts from what
    // actually reached the screen, including a cut during an earlier blend.
    const from=last[j].at;
    return to.lerp(from,1-k*k).addScaledVector(offset.subVectors(from,older[j].at),step*(1-k)**2);
  }
  function rotation(to:Quaternion,j:number,k:number){
    const from=last[j].rotation;
    turn.copy(from).multiply(inv.copy(older[j].rotation).invert());
    return to.slerp(from,1-k*k).premultiply(q.identity().slerp(turn,step*(1-k)**2));
  }
  function carry(raw:Pose,j:number,parent:number,axis:number){
    rot.copy(out[axis].rotation).multiply(inv.copy(raw[axis].rotation).invert());
    out[j].at.sub(raw[parent].at).applyQuaternion(rot).add(out[parent].at);
  }
  function floor(pose:Pose,j:number){
    const shoe=pose[j],y=offset.set(0,0,1).applyQuaternion(shoe.rotation).y;
    return soleHeight(-Math.asin(clamp(y,-1,1)));
  }
  function limb(raw:Pose,j:number,end:Vector3,k:number){
    // Project the blended bend onto the reach circle. Preserve both actual
    // segment lengths, including a different arm fit on either athlete.
    const mid=raw[j+1].at,a=raw[j].at.distanceTo(mid),c=mid.distanceTo(raw[j+2].at);
    const root=out[j].at;
    axis.subVectors(end,root);
    const d=clamp(axis.length(),Math.abs(a-c)+.001,(a+c)*(j===J.LArm||j===J.RArm?.995:1));
    if(axis.lengthSq()<1e-8)axis.set(0,-1,0);
    axis.normalize();
    const run=(a*a-c*c+d*d)/(2*d);
    pole.addScaledVector(axis,-axis.dot(pole));
    if(pole.lengthSq()<1e-8)pole.crossVectors(lat,axis);
    if(pole.lengthSq()<1e-8)pole.set(0,0,1).addScaledVector(axis,-axis.z);
    out[j+1].at.copy(root).addScaledVector(axis,run).addScaledVector(pole.normalize(),Math.sqrt(Math.max(0,a*a-run*run)));
    target.copy(root).addScaledVector(axis,d);
    // Do not let a changing elbow pole flip the sleeve around the bone.
    for(let i=j;i<j+2;i++){
      const basis=rotation(out[i].rotation.copy(raw[i].rotation),i,k);
      dir.set(0,-1,0).applyQuaternion(basis);
      aim.subVectors(i===j?out[j+1].at:target,out[i].at).normalize();
      basis.premultiply(rot.setFromUnitVectors(dir,aim));
    }
    return target;
  }
  function legs(raw:Pose,p:PlayerState,origin:Vector3,k:number){
    const hip=out[J.Hip].at;
    // A two-foot receive can become a pivot before the drive foot ever
    // steps. Carry just its support mark through the turn.
    if(plant>=0){
      const foot=out[plant],ground=floor(out,plant);
      const other=plant===J.LFoot?J.RFoot:J.LFoot;
      const incoming=out[other].at,low=floor(out,other);
      if(p.air||p.z>.01||age>.31)plant=-1;
      else{
        if(land===Infinity&&age>.035&&(incoming.y-low)*unit<.009){
          land=age;
          support.copy(incoming).add(origin);
        }
        const u=smooth((age-land)/.078);
        foot.at.lerp(tip.subVectors(anchor,origin),1-u);
        foot.at.y=Math.max(ground+.046*Math.sin(Math.PI*u)/unit,foot.at.y);
        if(land<Infinity){
          if(unpin===Infinity&&(u===1&&(foot.at.y-ground)*unit<.01||age>.206))unpin=age;
          const leave=smooth((age-unpin)/.071);
          incoming.lerp(tip.subVectors(support,origin),1-leave);
          incoming.y=Math.max(low,incoming.y);
          if(leave===1)plant=-1;
        }
      }
    }
    // Lower the hip when necessary so that neither tread has to slide.
    for(const side of sides){
      const j=legJoint(side);
      carry(raw,j,J.Hip,J.Hip);
      const root=out[j].at,ankle=out[j+2].at;
      const len=raw[j].at.distanceTo(raw[j+1].at)+raw[j+1].at.distanceTo(raw[j+2].at);
      const dy=ankle.y-root.y+Math.sqrt(Math.max(0,len*len-(root.x-ankle.x)**2-(root.z-ankle.z)**2));
      if(dy<0)hip.y+=dy;
    }
    for(const side of sides){
      const j=legJoint(side);
      carry(raw,j,J.Hip,J.Hip);
      pole.subVectors(raw[j+1].at,raw[j].at);
      lat.set(1,0,0).applyQuaternion(out[J.Hip].rotation);
      limb(raw,j,out[j+2].at,k);
    }
  }
  function arms(raw:Pose,k:number,transfer?:HandShift){
    for(const side of sides){
      const j=armJoint(side),palm=j+2,first=digitIndex(side,0),end=first+19;
      carry(raw,j,J.Chest,J.Chest);
      let gap=Infinity;
      armBall.copy(center);
      if(transfer)armBall.addScaledVector(transfer.shift,-1/unit);
      if(armBall.distanceToSquared(raw[palm].at)<40*40){
        for(let i=first;i<end;i++)gap=Math.min(gap,armBall.distanceToSquared(raw[i].at));
      }
      // Leave the grip and finger group on the moving ball. The other
      // arm can continue swinging while the body is changing direction.
      const before=priorGap[side<0?0:1],now=Math.sqrt(gap)*unit-gameBallRadius;
      const hold=transfer?.relay&&before<.29;
      const lock=hold?1:released?0:1-smooth((Math.max(now,before*.76)-.024)/.26);
      const hand=k+(1-k)*lock;
      const palmTurn=k+(1-k)*lock*lock;
      const wrist=position(tip.copy(raw[palm].at),palm,hand);
      if(hold){
        const far=raw[armJoint(side===-1?1:-1)+3].at;
        relative.subVectors(raw[j+3].at,far).setLength((gameBallRadius+.023)/unit);
        wrist.add(relative).add(center).sub(raw[j+3].at);
      }else if(transfer){
        wrist.addScaledVector(transfer.shift,lock/unit);
      }
      rotation(out[palm].rotation,palm,palmTurn);
      const change=rot.copy(out[palm].rotation).multiply(inv.copy(raw[palm].rotation).invert());
      if(action===A.ShotGather&&priorGap[side<0?1:0]<.085&&before>.02&&before<.8&&now<.3){
        // Ease the guide onto the leather in the frame of the moving ball.
        relative.subVectors(last[palm].at,lastBall).add(center);
        wrist.sub(relative).clampLength(0,(.36*before+.031)/unit).add(relative);
      }
      if(lock>0&&now<.08||action===A.PassChest&&released&&follow<.055){
        const radius=(gameBallRadius+.003)/unit;
        for(let pass=0;pass<2;pass++)for(let i=first;i<end;i++){
          finger.subVectors(raw[i].at,raw[palm].at).applyQuaternion(change).add(wrist).sub(center);
          const r=finger.length();
          if(r<radius&&r>1e-4)wrist.addScaledVector(finger,(radius-r)/r);
        }
      }
      if(receiving){
        // Let a moving catch continue into the next frame instead of
        // repaying a whole reach correction when the first hand meets it.
        relative.copy(last[palm].at).addScaledVector(motion,-1/60);
        const limit=(.21+.11*smooth((before-.18)/.23))/unit;
        wrist.sub(relative).clampLength(0,limit).add(relative);
      }
      position(pole.copy(raw[j+1].at),j+1,k);
      pole.sub(out[j].at);
      lat.set(1,0,.16*side).applyQuaternion(out[J.Chest].rotation);
      const actual=limb(raw,j,wrist,k);
      rot.copy(out[palm].rotation).multiply(inv.copy(raw[palm].rotation).invert());
      const move=(i:number)=>{
        out[i].at.sub(raw[palm].at).applyQuaternion(rot).add(actual);
        out[i].rotation.premultiply(rot);
      };
      out[palm].at.copy(actual);move(palm+1);
      for(let i=first;i<end;i++)move(i);
    }
  }
  function sample(s:MatchState,p:PlayerState,f:Frame,ball:Vector3,transfer?:HandShift):Frame{
    const dt=s.live-time,raw=f.pose;
    const valid=ready&&dt>0&&dt<=.04&&priorOrigin.distanceToSquared(f.origin)*unit*unit<.45**2;
    const allowed=!s.stop&&!s.freeze&&!s.blocked&&!s.oop&&!s.ultimate&&!p.down&&!p.stun&&!p.layContest&&
      s.phase!==P.Final&&s.phase!==P.Inbound&&!(p.actionFlags&(F.Ultimate|F.Signature|F.Poster));
    if(!dt)return active?{...f,pose:out}:f;
    // Changes of gait share a stride and an already-rate-limited scan.
    // Reopening the spring on every speed band makes that scan catch up in jerks.
    const change=action!==p.actionId&&(action>A.Closeout||p.actionId>A.Closeout)&&!(action===A.ShotGather&&p.actionId===A.Jumper);
    if(!valid||!allowed){age=1;plant=-1;passing=false;}
    else if(change){
      age=0;plant=-1;land=unpin=Infinity;
      passing=action===A.CatchBall&&p.actionId===A.PassChest&&!p.air;
      if(passing)coast.copy(motion).setY(0).clampLength(0,4.8/unit);
      if(passing&&
          last[J.RFoot].at.y-floor(last,J.RFoot)<.5&&last[J.LFoot].at.y-floor(last,J.LFoot)<.5){
        plant=last[J.RFoot].at.y<=last[J.LFoot].at.y?J.RFoot:J.LFoot;
        anchor.copy(last[plant].at).add(priorOrigin);
      }
    }
    const sent=!!(p.actionFlags&F.ReleasePassed);
    if(!valid||!allowed||change)follow=1;
    const taking=p.actionId===A.CatchBall&&f.contact;
    if(valid&&allowed&&((taking&&!receiving)||(action===A.PassChest&&action===p.actionId&&sent&&!released)))follow=0;
    receiving=taking;
    released=sent;action=p.actionId;
    active=age<.21||follow<.18||plant>=0||!!transfer?.steered;
    if(active){
      for(let j=0;j<raw.length;j++){
        out[j].at.copy(raw[j].at);
        out[j].rotation.copy(raw[j].rotation);
      }
      const t=smooth(age/.21);
      const response=(base:number)=>1-(1-base)**(60*dt)*(1-t);
      center.copy(ball).divideScalar(unit).sub(f.origin);
      const body=response(.44);
      if((age<.21||plant>=0)&&(!p.air||p.actionId===A.ShotGather)){
        const hip=out[J.Hip].at;
        if(passing&&age<.18){
          const t=clamp((age+dt)/.18);
          hip.addScaledVector(coast,.18*t*(1-t)**2);
          hip.y-=Math.min(2.25,coast.length()*.012)*Math.sin(Math.PI*t);
        }
        position(hip,J.Hip,body);
        rotation(out[J.Hip].rotation,J.Hip,passing?response(.84):body);
        legs(raw,p,f.origin,body);
      }
      for(let j=J.Spine;j<=J.Head;j++){
        const a=out[j].rotation;
        rotation(a,j,j===J.Head?response(.48):body);
        if(passing){
          dir.set(0,0,1).applyQuaternion(a);
          aim.set(0,0,1).applyQuaternion(raw[j].rotation);
          const angle=Math.atan2(aim.x*dir.z-aim.z*dir.x,aim.x*dir.x+aim.z*dir.z);
          a.premultiply(q.setFromAxisAngle(offset.set(0,1,0),angle*.70));
        }
      }
      carry(raw,J.Spine,J.Hip,J.Spine);
      carry(raw,J.Chest,J.Spine,J.Chest);
      carry(raw,J.Neck,J.Chest,J.Chest);
      carry(raw,J.Head,J.Neck,J.Neck);
      const settle=receiving?.50:.34;
      arms(raw,Math.min(response(.55),settle+(1-settle)*smooth(follow/.19)),transfer);follow+=dt;
      age+=dt;
    }
    const shown=active?out:raw;
    center.copy(ball).divideScalar(unit).sub(f.origin);
    for(const side of sides){
      const j=armJoint(side)+2;
      let d=center.distanceToSquared(shown[j].at);
      if(d<40*40){
        const i0=digitIndex(side,0);
        for(let i=i0;i<i0+19;i++)d=Math.min(d,center.distanceToSquared(shown[i].at));
      }
      priorGap[side<0?0:1]=Math.sqrt(d)*unit-gameBallRadius;
    }
    lastBall.copy(center);
    for(let j=0;j<=J.LFingers;j++){
      older[j].at.copy(last[j].at);older[j].rotation.copy(last[j].rotation);
      last[j].at.copy(shown[j].at);last[j].rotation.copy(shown[j].rotation);
    }
    if(valid)motion.subVectors(f.origin,priorOrigin).multiplyScalar(1/dt);
    else motion.set(0,0,0);
    priorOrigin.copy(f.origin);time=s.live;step=valid&&allowed?1:0;ready=allowed;
    return active?{...f,pose:out}:f;
  }
  return {sample,reset};
}

type HandShift={shift:Vector3;steered:boolean;relay:boolean};

// The receiving hands may meet the pass before Core transfers ownership.
// Carry a little incoming speed through that first touch, then give the
// fitted hand socket full control by the next button edge.
export function createCatchCushion(){
  const last=v(),velocity=v(),shift=v(),center=v();
  let to=-1,from=-1,time=-Infinity,contact=-Infinity;
  function reset(){to=from=-1;time=contact=-Infinity;}
  const hand:HandShift={shift,steered:true,relay:false};
  function apply(s:MatchState,actors:{frame?:Frame;b:{unit:number}}[],ball:Vector3){
    const dt=s.live-time,passer=s.players[s.owner];
    if(s.phase!==P.Pass||s.stop||s.freeze||s.ultimate||s.blocked||s.oop||s.rimHit||!passer){
      reset();return -1;
    }
    if(dt<=0||dt>.025||from!==s.owner){
      reset();
      if(passer.actionId!==A.PassChest||passer.actionFlags&(F.Signature|F.Ultimate|F.Airborne))return -1;
      to=passer.actionPartner;from=s.owner;time=s.live;
      last.copy(ball);velocity.set(0,0,0);
      return -1;
    }
    const p=s.players[to],take=actors[to],f=take?.frame;
    let index=-1;
    const calling=p?.actionId===A.CallForBall;
    if(f&&!f.guided&&(calling||p?.actionId===A.CatchBall)&&p.actionPartner===from&&
        !p.down&&!p.stun&&!p.air&&p.team===passer.team){
      center.copy(f.pose[J.LFingers].at).lerp(f.pose[J.RFingers].at,.5).add(f.origin).multiplyScalar(take.b.unit);
      const gap=center.distanceTo(ball);
      const left=(s.playDuration??0)-(s.playElapsed??0);
      const advance=calling?.14-left:p.actionAge;
      if(gap>.18&&advance>0&&advance<.158&&
         (calling||s.human!==passer.team)&&contact===-Infinity&&
         !actors.some((a,i)=>i!==to&&(a.frame?.guided||a.frame?.contact||s.players[i].pose==='Pass_Intercept'))){
        // A runner can turn across the original target. Spread the approach
        // to the moving pocket over the reach instead of snapping on contact.
        const eta=Math.max(0,calling?left:Math.min(.140-p.actionAge,left-dt));
        const lead=eta*.66;
        shift.copy(center);shift.x+=p.vx*lead;shift.z+=p.vy*lead;
        // Keep an on-line ball travelling through the reaching hands.
        const speed=Math.max(.9*velocity.length(),.90*(center.distanceTo(last)-gap));
        shift.sub(last).multiplyScalar(dt/(eta+dt)).clampLength(Math.min(.36,speed),.41);
        shift.add(last).sub(ball).clampLength(0,1.05);
        const weight=smooth(advance/.067)*smooth((gap-.18)/.26);
        ball.addScaledVector(shift,weight);
      }
      if(f.contact&&gap<.20){
        if(!Number.isFinite(contact))contact=s.live;
        const k=.62+.38*smooth((s.live-contact)/.024);
        shift.subVectors(last,ball).multiplyScalar(1-k*k).addScaledVector(velocity,(1-k)**2).clampLength(0,.14);
        ball.add(shift);index=to;
      }else if(f.contact&&gap<.49&&contact===-Infinity){
        shift.copy(last).add(velocity).sub(ball);
        const amt=shift.length()-.064;
        if(amt>0)ball.add(shift.setLength(Math.min(.10,amt*.7)));
      }
    }
    velocity.subVectors(ball,last).clampLength(0,.32);
    last.copy(ball);time=s.live;
    return index;
  }
  return {hand,apply,reset};
}

// The visible hands can finish receiving while the passer is already turning.
// Keep the last shown grip as the start of the next delivery. PassArc reads
// this corrected grip before the ball is free, so no delay is added in flight.
export function createGripTransfer(){
  const last=v(),velocity=v(),target=v(),pocket=v(),shift=v(),lane=v(),away=v();
  let live=-Infinity,owner=-1,action=-1,age=1,relay=false,side=0;
  let lastCross=-Infinity,steered=false;
  const stroke=v();
  function reset(){live=-Infinity;action=owner=-1;age=1;relay=steered=false;lastCross=-Infinity;}
  function apply(s:MatchState,actors:{frame?:Frame;b:{unit:number;height:number}}[],ball:Vector3){
    const dt=s.live-live,p=s.players[s.owner],actor=actors[s.owner],f=actor?.frame;
    if(!p||!f||s.phase!==P.Carry||s.freeze||s.stop||s.oop||s.ultimate||s.blocked||
       p.actionFlags&(F.ReleasePassed|F.Ultimate|F.Signature)){
      reset();shift.set(0,0,0);return;
    }
    if(!dt&&s.owner===owner&&action===p.actionId){if(age<=.14||steered)ball.copy(last);return;}
    shift.set(0,0,0);
    const warm=s.owner===owner&&dt>0&&dt<.035&&last.distanceToSquared(ball)<1.44;
    const {unit}=actor.b;
    if(!warm||!f.contact||f.guided||p.actionId!==action){
      side=0;
      relay=warm&&action===A.CatchBall&&p.actionId===A.PassChest;
      // Leave an unfinished free bounce to the dribble solver. A grip
      // can start blending only when a wrist has actually caught up.
      const gather=warm&&action===A.Dribble&&p.actionId===A.ShotGather&&p.shotCue===1&&!p.lay&&
        sides.some(side=>pocket.copy(f.pose[armJoint(side)+2].at).add(f.origin)
          .multiplyScalar(unit).distanceToSquared(ball)<.31**2);
      age=f.contact&&!f.guided&&(relay||gather)?0:1;
    }
    if(age<.116){
      const k=.52+.48*smooth(age/(relay?.098:.112));
      target.copy(ball);
      if(relay){
        pocket.copy(f.pose[J.LFingers].at).lerp(f.pose[J.RFingers].at,.5).add(f.origin).multiplyScalar(unit);
        // A turning receiver can run out of reach of the outgoing socket.
        target.sub(pocket).clampLength(0,.046).add(pocket);
        const receiver=s.players[p.actionPartner];
        if(receiver){
          // If the new lane crosses the passer, carry around the receiving
          // side of the chest before extending towards the selected player.
          lane.set(receiver.x-p.x,0,receiver.y-p.y).normalize();
          const chest=pocket.copy(f.pose[J.Chest].at).add(f.origin).multiplyScalar(unit);
          let forward=away.subVectors(target,chest).dot(lane);
          const push=Math.max(0,actor.b.height*.13-forward)*smooth((p.actionAge-.02)/.065);
          target.addScaledVector(lane,push);forward+=push;
          lane.set(-lane.z,0,lane.x);
          if(!side)side=Math.sign(away.subVectors(last,chest).dot(lane))||1;
          const across=away.subVectors(target,chest).dot(lane);
          const width=.17*actor.b.height;
          const clear=Math.sqrt(Math.max(0,width*width-Math.max(0,forward)**2));
          const correction=side*Math.max(0,clear-side*across);
          if(clear>0)target.addScaledVector(lane,correction);
        }
      }
      target.lerp(last,1-k*k).addScaledVector(velocity,(1-k)**2);
      shift.subVectors(target,ball).clampLength(0,relay?.96:.24);
      ball.add(shift);
      age+=dt;
    }else age=1;
    if(!warm)lastCross=-Infinity;
    const cross=p.actionId===A.Crossover_L||p.actionId===A.Crossover_R;
    const split=f.throughLegs;
    const pressure=split&&(p.pose==='Carry_Split'||p.pose==='Carry_BackSplit');
    if(cross)lastCross=s.live;
    steered=cross&&p.crossAge>0&&p.crossAge<=p.actionPhase&&p.actionPhase>.32&&p.actionPhase<.76;
    if(warm&&dt<=.025&&!p.down&&!p.air&&!p.stun&&(cross||pressure||p.actionId===A.Dribble&&s.live-lastCross<.51)){
      // A socket or clearance correction can jump on a handoff. Absorb the
      // excess acceleration in the free stroke, without rounding the bounce.
      // The first free bounce after a cut can change pockets directly
      // under the lead shoe. Start crossing in front of the bent knee
      // while the ball is descending, then fan back out to the hand.
      if(!cross&&!split&&ball.y<.82){
        lane.set(p.faceY,0,-p.faceX);
        const liveSide=(s.ballX-ball.x)*lane.x+(s.ballY-ball.z)*lane.z;
        const depth=(ball.x-p.x)*p.faceX+(ball.z-p.y)*p.faceY;
        const release=smooth((.82-ball.y)/.44)*smooth((.51-s.live+lastCross)/.15);
        shift.copy(lane).multiplyScalar(.94*liveSide)
          .addScaledVector(away.set(p.faceX,0,p.faceY),.86*(.60-depth)).multiplyScalar(release);
        ball.add(shift);
        steered=shift.lengthSq()>1e-6;
      }
      // The wrist changes direction twice inside a split. Carry less
      // sideways velocity through the two turns. Leave the floor tick
      // and the vertical rebound speed exactly on the dribble clock.
      const floor=cross||split||Math.min(last.y,ball.y)<.52;
      const bend=target.copy(last).addScaledVector(stroke,split?.31:1).sub(ball);
      if(floor)bend.y=0;
      const excess=bend.length()-(split?.005:.053);
      if(excess>0){
        bend.setLength(split?Math.min(.29,.55*excess):Math.min(.17,.63*excess));
        ball.add(bend);shift.add(bend);
        steered=true;
      }
      if(cross&&p.actionPhase<.2){
        const age=quickLowAge(p);
        if(age!==undefined&&age<0){
          // A late rising Turbo dribble can leave only three samples
          // for the pound. Ease the wrist down into a five-tick stroke
          // ending at 24 cm/tick. Leave lower incoming bounces alone.
          const u=Math.min(1,-age/5),slope=5*.24;
          const fall=gameBallRadius+6*gameBallRadius*smooth(u)+slope*u*(1-u)**2;
          const drop=Math.max(0,ball.y-fall)*smooth((age+7)/2);
          shift.y-=drop;ball.y-=drop;
          if(drop>0)steered=true;
        }
      }
    }
    if(warm)stroke.subVectors(ball,last);
    else stroke.set(0,0,0);
    if(warm)velocity.subVectors(ball,last).clampLength(0,.16);
    else velocity.set(0,0,0);
    last.copy(ball);
    owner=s.owner;action=p.actionId;live=s.live;
  }
  return {apply,reset,shift,get steered(){return steered;},get relay(){return relay&&age<.14;}};
}
