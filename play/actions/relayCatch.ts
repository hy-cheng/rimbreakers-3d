import {Matrix4,Quaternion,type Vector3} from 'three';
import {EWebAction as A,PlayPhase as P,WebActionFlags as F,type MatchState,type PlayerState} from '../../../../src/sim/types';
import {Joint,armJoint,armLength,clamp,foreLength,smooth,v} from '../../../../src/render/toon/mesh';
import {grip,reach,type Pose} from '../../../../src/render/toon/rig';
import type {Side} from '../../../../src/render/toon/roster';

function turningFeed(s:MatchState,p:PlayerState){
  return p.actionId===A.Dunk_AlleyOop&&!s.ultimate&&(s.dunkClip==='Dunk_B'||s.dunkClip==='Dunk_F');
}

function turnClock(s:MatchState,p:PlayerState){
  if(!turningFeed(s,p)||!s.dunkCatch||
     s.stop||s.blocked||s.rimHit||p.actionFlags&(F.ReleasePassed|F.TwoHanded))return;
  return (s.playElapsed??p.actionAge)-s.dunkCatch;
}

// On a cross-body feed, start turning toward the rim in the air.
// The driver's usual yaw limit keeps the hips and shoulders together.
// Following the ball all the way puts the elbow inside the chest.
export function relayAim(s:MatchState,p:PlayerState,aim:number){
  const t=turnClock(s,p);
  // The overhead catch needs the shoulder clear before the wrist
  // reaches eye level. Allow the extra turn while the ball is high.
  const lead=s.dunkClip==='Dunk_F'?.59:.49;
  if(t===undefined||t<=-lead||t>=.48||p.z<=0)return aim;
  const rim=(p.team?-1:1)*(s.courtLen*.5-s.rimInset);
  const angle=Math.atan2(rim-p.x,-p.y)-aim;
  const turn=Math.atan2(Math.sin(angle),Math.cos(angle));
  if(turn*p.actionSide<=0)return aim;
  return aim+turn*smooth((t+lead)/.29)*(1-smooth((t-.30)/.18));
}

// Open the receiving shoulder before fitting the palm around the ball.
export function relayTurn(s:MatchState,p:PlayerState,hand:Side){
  if(s.dunkClip!=='Dunk_B')return 0;
  const t=turnClock(s,p);
  if(t===undefined)return 0;
  return -.32*hand*smooth((t+.36)/.31)*(1-smooth((t-.01)/.28));
}

// A return above the head and a lob falling in front of the chest use
// different approaches. Measure the horizontal lead before the jump
// peaks. Fold the elbow beside the head on the shorter offers.
export function createRelayCatch(){
  let approaching=-1,lastTurn=-Infinity,compact=false;
  const lastGrip=new Quaternion(),lastOffer=v(),lastPole=v();
  let lastBeat=Infinity,turnAt=Infinity,poleAt=-Infinity;
  return function receive(s:MatchState,p:PlayerState,pose:Pose,ball:Vector3,hand:Side,r:number,contact:boolean,init:boolean){
    if(init||approaching!==p.actionSerial){approaching=-1;lastTurn=poleAt=-Infinity;}
    const high=p.actionId===A.Dunk_AlleyOop&&s.dunkClip==='Dunk_E';
    // When a defender intercepts the lob, the dunk clip freezes.
    // Ease out only the existing open reach, on the defensive stop clock.
    const offer=!s.stop?1:high&&s.stop.kind==='catch'&&!contact&&lastTurn>=0
      &&(s.playElapsed??p.actionAge)<(s.dunkCatch??0)?1-smooth(s.stop.age/.136):0;
    if(s.phase!==P.Dunk||s.owner!==p.index||!s.dunkCatch||!offer||s.blocked||s.rimHit||
      p.actionFlags&(F.ReleasePassed|F.TwoHanded)){
      approaching=-1;
      return;
    }
    const running=p.actionId===A.Dunk_AlleyOop&&s.dunkClip==='Dunk_A';
    const turning=turningFeed(s,p);
    const lob=p.actionId===A.Dunk_AlleyOop&&(running||turning||s.dunkClip==='Dunk_C'||high)&&!s.ultimate;
    // Both the approach and the suspended hold follow the clip clock.
    const t=60*((s.playElapsed??p.actionAge)-s.dunkCatch);
    if(lob){
      if(t<=-20){
        turnAt=Infinity;lastBeat=t;lastOffer.copy(ball);
        const lead=Math.hypot(ball.x,ball.z);
        compact=running||s.dunkClip==='Dunk_C'||!high&&lead<=armLength+foreLength+r;
        approaching=!high||lead>armLength+foreLength+2*r?p.actionSerial:-1;
        return;
      }
      if(approaching!==p.actionSerial||t>=(high?23:running?18:12))return;
    }else{
      approaching=-1;
      if(p.actionId!==A.Dunk_Windmill||s.dunkClip!=='PartnerMonsterDunk'||!s.ultimate||
        s.caller!==p.index||t<=-24||t>=18)return;
    }
    if(running){
      const lane=pose[Joint.LArm].at.clone().sub(pose[Joint.RArm].at).setY(0).normalize();
      if(!Number.isFinite(turnAt)){
        // Follow the incoming flight across the chest. A same-side
        // delivery already lands in the authored pocket.
        const dt=t-lastBeat;
        if(t<-5&&dt>0&&dt<4){
          const speed=ball.clone().sub(lastOffer).dot(lane)*-hand/dt;
          const width=ball.clone().sub(pose[armJoint(hand)].at).dot(lane)*-hand;
          if(width-t*speed>2.6*r&&speed>.09*r)turnAt=t-dt;
        }
        if(!Number.isFinite(turnAt)){lastBeat=t;lastOffer.copy(ball);return;}
      }
      const turn=smooth((t-turnAt)/(-2-turnAt))*(1-smooth((t-4)/14));
      const yaw=new Quaternion().setFromAxisAngle(v(0,1),-hand*1.12*turn);
      const pivot=pose[Joint.Spine].at;
      for(const [k,part] of pose.entries()){
        if(k===Joint.Hip||k>=Joint.RThigh&&k<=Joint.RFoot||k>=Joint.LThigh&&k<=Joint.LFoot)continue;
        if(k!==Joint.Spine)part.at.sub(pivot).applyQuaternion(yaw).add(pivot);
        part.rotation.premultiply(yaw);
      }
    }
    const open=lob?offer*smooth(running?(t-turnAt)/(-1-turnAt):(t+20)/19):smooth((t+24)/12);
    const meet=lob?open:smooth((t+12)/12);
    const fold=lob?smooth((t-4)/(running?14:8)):smooth((t-3)/15);
    const j=armJoint(hand),root=pose[j].at,wrist=pose[j+2];
    const across=pose[Joint.LArm].at.clone().sub(pose[Joint.RArm].at).setY(0).normalize();
    const forward=v(-across.z,0,across.x),out=across.clone().multiplyScalar(hand);
    const normal=out.clone().multiplyScalar(-.59).setY(.81).normalize();
    const target=new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(
      normal.clone().cross(forward),forward.clone().negate(),normal));
    const rotation=wrist.rotation.clone().slerp(target,open*(1-fold));
    const offset=v(0,-3.74,r+1.15).applyQuaternion(rotation);
    // Leave space for the open fingers until the ball reaches the palm.
    if(!contact)offset.multiplyScalar(1+(lob?.10:.18*smooth(-t)));
    // Roll the palm around the sphere on a long cross-body reach. Keep
    // the leather on its path and leave the arm at its actual length.
    const line=ball.clone().sub(root),d=line.length(),k=offset.length();
    const span=armLength+foreLength-.1;
    if(contact&&d&&line.distanceTo(offset)>span){
      const angle=Math.acos(clamp((d*d+k*k-span*span)/(2*d*k),-1,1));
      const turn=new Quaternion().setFromUnitVectors(offset.clone().normalize(),line.normalize());
      turn.rotateTowards(new Quaternion(),angle);
      offset.applyQuaternion(turn);
      rotation.premultiply(turn);
    }
    // Offer the open hand below the incoming lob, taking out its
    // remaining horizontal and vertical travel as it falls.
    const pocket=ball.clone(),turn=v();
    if(lob&&!contact){
      if(turning&&lastBeat<t&&lastBeat>t-5){
        // Keep the palm up and lead the observed sweep into the turn.
        const sweep=ball.clone().sub(lastOffer).setY(0);
        pocket.addScaledVector(sweep,.8*Math.min(5,-t/(t-lastBeat)));
      }else if(compact&&lastBeat<t&&lastBeat>t-5){
        // Aim ahead of the descending pass during the turn. The sweep
        // is estimated only from the observed ball relative to the chest.
        const sweep=ball.clone().sub(lastOffer).setY(0);
        pocket.addScaledVector(sweep,.78*Math.min(6,-t/(t-lastBeat)));
        // A pass crossing the body needs an open lane around the
        // temple. Carry the elbow in front before folding inward.
        const cross=smooth((-sweep.dot(out)/((t-lastBeat)*r)-.015)/.075);
        const arc=smooth((t+20)/12)*(1-smooth((t+7)/6.9));
        turn.set(-sweep.z,0,sweep.x).normalize();
        turn.multiplyScalar(Math.sign(turn.dot(forward))*cross*arc);
      }else{
        const flat=pocket.clone().setY(0).normalize();
        pocket.addScaledVector(flat,.20*r*t);
      }
      lastOffer.copy(ball);lastBeat=t;
      if(!turning)pocket.y+=.24*r*t;
    }
    const goal=wrist.at.clone();
    if(!lob){
      const outside=root.clone().addScaledVector(out,18).addScaledVector(forward,6);
      outside.y+=13;
      goal.lerp(outside,open);
    }
    goal.lerp(pocket.sub(offset),meet);
    if(turn.lengthSq()>0){
      const relative=goal.clone().sub(pose[Joint.Head].at);
      const near=1-smooth((Math.abs(relative.y)/r-.85)/.7);
      goal.addScaledVector(turn,near*clamp(1.76*r-relative.dot(turn),0,2.45*r));
    }
    const upper=pose[j+1].at.clone().sub(root).normalize();
    // An arm rising from inside can line up with the shoulder axis.
    // Carry its sleeve forward through the lift to avoid a sudden roll.
    if(!lob)across.addScaledVector(forward,1.2*hand*open*(1-meet)*(1-smooth(upper.dot(out))));
    const bend=lob&&compact?out.multiplyScalar(.51).addScaledVector(forward,1.12).setY(-.44):
      lob?out.multiplyScalar(.72).addScaledVector(forward,.25).setY(-.94):out.addScaledVector(forward,-.56);
    const pole=upper.lerp(bend,open*(1-fold));
    if(turning){
      // As the wrist passes over the shoulder, the elbow can flip to
      // the other side of the reach. Limit its roll about the arm axis.
      const axis=goal.clone().sub(root).normalize(),dt=s.live-poleAt;
      pole.addScaledVector(axis,-axis.dot(pole)).normalize();
      if(dt>0&&dt<.055){
        lastPole.addScaledVector(axis,-axis.dot(lastPole)).normalize();
        const angle=Math.atan2(axis.dot(lastPole.clone().cross(pole)),lastPole.dot(pole));
        if(Math.abs(angle)>dt*22)pole.copy(lastPole).applyAxisAngle(axis,Math.sign(angle)*dt*22);
      }
      lastPole.copy(pole);poleAt=s.live;
    }
    const tip=reach(pose,j,root,goal,pole,armLength,foreLength,across);
    // Follow the incoming high lob around the ball with a relaxed wrist.
    // Project the forearm onto the tangent plane and roll about the original
    // socket axis. The fitted hand retains the same contact point.
    if(high){
      const axis=offset.normalize();
      const toward=tip.clone().sub(pose[j+1].at);
      const travel=toward.addScaledVector(axis,-toward.dot(axis)).normalize();
      if(travel.lengthSq()>.001){
        const normal=axis.clone().multiplyScalar(r+1.15).addScaledVector(travel,-3.74).normalize();
        const fingers=axis.multiplyScalar(3.74).addScaledVector(travel,r+1.15).normalize();
        const grasp=new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(
          normal.clone().cross(fingers),fingers.negate(),normal));
        const arrive=offer*smooth((t+20)/12),leave=smooth((t-17)/6);
        rotation.slerp(grasp,arrive*(1-leave));
      }
      const dt=(s.live-lastTurn)*60;
      if(dt>=0&&dt<3.61&&!init){
        const before=v(0,-3.74,r+1.15).normalize().applyQuaternion(lastGrip);
        const after=v(0,-3.74,r+1.15).normalize().applyQuaternion(rotation);
        const carried=lastGrip.clone().premultiply(new Quaternion().setFromUnitVectors(before,after));
        const delta=carried.angleTo(rotation);
        if(delta>.32*dt)rotation.slerp(carried,1-.32*dt/delta);
      }
      lastGrip.copy(rotation);lastTurn=s.live;
    }
    grip(pose,j,tip,v(0,-1).applyQuaternion(rotation),v(0,0,1).applyQuaternion(rotation),
      contact?.22:.15-.01*open,.36+.4*open,contact?{center:ball,radius:r}:undefined);
  };
}
