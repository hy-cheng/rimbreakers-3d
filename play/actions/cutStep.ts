import type { Vector3, Quaternion } from 'three';
import { EWebAction as A, PlayPhase as P, type MatchState, type PlayerState } from '../../../sim/types';
import { armJoint, armLength, foreLength, clamp, mix, v } from '../../toon/mesh';
import { sides, type Body } from '../../toon/roster';
import { soleHeight } from '../../toon/shoes';
import { grip, reach } from '../../toon/rig';
import type { Frame } from '../performance';
import { type Actor, type Shoe, step, wrap, world, fresh, shoes, legs } from './dunkPose';
import type { Stride } from './runningPlant';

function carry(b:Body,f:Frame,shift:Vector3){
  f.pose=fresh(f.pose);
  for(const joint of f.pose)joint.at.addScaledVector(shift,1/b.unit);
}

// A running signature can go straight into a fake during the tell.
// Finish the incoming stride under the ball before the scripted pump.
function checkStep(run:Stride,b:Body,f:Frame,ball:Vector3,t:number){
  const hip=world(f.pose[0].at,f,b);
  const remaining=run.hip.clone().sub(hip);
  remaining.y=0;
  if(remaining.dot(run.axis)>-.06)return;
  const feet=shoes(b,f);
  const u=clamp(t/.166);
  const axis=run.axis;
  const along=remaining.dot(axis);
  remaining.addScaledVector(axis,-along).multiplyScalar(1-step(.042,.166,t));
  remaining.addScaledVector(axis,along*Math.pow(1-u,1.35));
  remaining.y=(run.hip.y-hip.y)*(1-step(0,.125,t));
  carry(b,f,remaining);
  ball.add(remaining);
  for(const [i,foot]of feet.entries()){
    const old=run.shoes[i],post=old.lift<.045;
    const land=post?step(.048,.154,t):clamp(t/.087);
    const roll=Math.sin(Math.PI*step(.026,.148,t));
    const pitch=mix(old.pitch,foot.pitch,land)+(post?.31*roll:0);
    const lift=mix(old.lift,foot.lift*land,land)
      +(post?.076*roll*roll:.036*Math.sin(Math.PI*land));
    foot.at.lerp(old.at,1-land);
    foot.yaw=old.yaw+wrap(foot.yaw-old.yaw)*land;
    foot.pitch=pitch;
    foot.at.y=soleHeight(pitch)*b.unit+lift;
  }
  legs(b,f,feet);
}

type Cut={
  slot:number; caller:number; start:number; duration:number;
  axis:Vector3; side:Vector3; hip:Vector3; feet:Shoe[];
  distance:number; post:number; load:number;
};

function cutIn(s:MatchState,p:PlayerState,b:Body,f:Frame){
  const axis=v(p.vx,0,p.vy),speed=axis.length();
  const start=s.playElapsed??p.actionAge;
  const duration=(s.playDuration??p.actionSpan)-start;
  if(speed<3.6||duration<.215)return;
  axis.normalize();
  const side=v(axis.z,0,-axis.x);
  const rim=v((p.team?-1:1)*(s.courtLen/2-s.rimInset)-p.x,0,-p.y);
  // Match::InsideDunkPlant. Reserve a last step for the live cutter
  // when the cut reaches the lane before the passer finishes winding up.
  const across=rim.dot(side);
  if(Math.abs(across)>=3)return;
  const lane=rim.dot(axis)-Math.sqrt(9-across*across);
  if(lane>speed*.215||lane<.55||duration-lane/speed<.076)return;
  const feet=shoes(b,f);
  const post=feet[0].lift<=feet[1].lift?0:1;
  const hip=world(f.pose[0].at,f,b);
  const distance=lane+.045+v(p.x,hip.y,p.y).sub(hip).dot(axis);
  // A trailing foot may still have most of a stride to cover on
  // the cut. Give it the travel time before loading the other heel.
  const swing=feet[1-post].at;
  const travel=distance-.37*b.height*.5-swing.clone().sub(hip).dot(axis);
  const load=clamp(.052+Math.max(0,travel)/9.8,.093,Math.min(.212,duration*.51));
  return {slot:p.index,caller:s.owner,start,duration,axis,side,hip,feet,distance,post,load};
}

function jump(cut:Cut,b:Body,f:Frame,t:number,air:number){
  const {axis,side,hip:start,post,distance,duration,load}=cut;
  const amount=1-step(.19,.48,air);
  const size=b.height*.5;
  const live=world(f.pose[0].at,f,b),feet=shoes(b,f);
  const n=clamp(t/duration),dip=step(.38,.76,n);
  const up=clamp((n-.75)/.25);
  const hip=start.clone().addScaledVector(axis,distance*n*(1.80-.80*n));
  hip.y=mix(start.y,b.height*.495,step(0,.36,n))-.143*size*dip+.155*size*up*up;
  if(air>0){
    hip.copy(live);
    hip.addScaledVector(axis,.066*Math.sin(Math.PI*clamp(air/.225)));
  }else{
    // The motor can cross the three-metre line by a partial step.
    // Use the actual plant on the final drive into the air.
    const settle=step(.67,1,n);
    const residual=live.clone().sub(start).addScaledVector(axis,-distance);
    residual.y=0;
    hip.addScaledVector(residual,settle).addScaledVector(axis,-.056*n*(1-n));
  }
  carry(b,f,hip.clone().sub(live).multiplyScalar(amount));
  for(const [i,foot]of feet.entries()){
    const old=cut.feet[i],receives=i!==post;
    const lateral=sides[i];
    const yaw=Math.atan2(axis.x,axis.z)+lateral*.12;
    const width=(b.hip*b.unit+.042*size)*lateral;
    const release=receives?0:clamp(.033+old.at.clone().sub(start).dot(axis)*.22,0,.102);
    const land=receives?load:duration*.71;
    const u=clamp((t-release)/(land-release));
    const travel=receives?u+u*(1-u)*(.18+.67*u):step(0,1,u);
    const pad=receives?-.37:.048;
    const at=start.clone().addScaledVector(axis,distance+pad*size).addScaledVector(side,width);
    at.lerp(old.at,1-travel);
    const toe=step(receives?-.128:-.072,receives?-.008:.018,t-duration);
    const roll=receives?0:Math.sin(Math.PI*step(release-.027,land-.012,t));
    let pitch=mix(old.pitch,.04,travel)+.53*roll+.57*toe;
    const turn=old.yaw+wrap(yaw-old.yaw)*travel;
    const lift=old.lift*(receives?1-u:1-step(0,.068,t))+size*(.235*roll*roll+(receives?.081:0)*toe);
    at.addScaledVector(axis,.086*size*toe);
    at.y=soleHeight(pitch)*b.unit+lift;
    if(air>0){
      const rise=step(0,receives?.225:.193,air);
      const goal=hip.clone().addScaledVector(axis,(receives?.234:-.402)*size).addScaledVector(side,width);
      goal.y-=(receives?.568:.758)*size;
      at.y+=(hip.y-b.height*.512)*(1-rise);
      at.lerp(goal,rise);
      pitch=mix(pitch,receives?.25:.85,rise);
    }
    foot.at.lerp(at,amount);
    foot.pitch=mix(foot.pitch,pitch,amount);
    foot.yaw+=wrap(turn-foot.yaw)*amount;
    foot.at.y=Math.max(foot.at.y,soleHeight(foot.pitch)*b.unit);
  }
  legs(b,f,feet);

  // Start the offer as the hips extend. Keep the hand shape and let
  // the forearm follow the original high reach once both shoes lift.
  const time=t-duration+air;
  const lift=step(-.117,-.005,time)*(1-step(-.044,.078,time));
  if(lift>0)for(const side of sides){
    const pose=f.pose,j=armJoint(side),root=pose[j].at;
    const hand=pose[j+2],goal=hand.at.clone().addScaledVector(axis,.167*lift/b.unit);
    goal.y+=.210*lift/b.unit;
    const pole=pose[j+1].at.clone().sub(root);
    const old=hand.rotation.clone();
    const wrist=reach(pose,j,root,goal,pole,armLength,foreLength,cut.side);
    grip(pose,j,wrist,v(0,-1).applyQuaternion(old),v(0,0,1).applyQuaternion(old),.18,.62);
  }
}

// Let the passer load under the ball before straightening into release.
// The original throw reaches full extension several pictures too early.
function heave(b:Body,f:Frame,axis:Vector3,t:number,ball?:Vector3){
  if(t<=-.258||t>=.226)return;
  const dip=step(-.258,-.105,t)*(1-step(-.094,.02,t));
  const drive=step(-.055,.054,t)*(1-step(.068,.226,t));
  const shift=axis.clone().multiplyScalar(.037*drive);
  shift.y=-.082*dip+.064*drive;
  const feet=shoes(b,f);
  carry(b,f,shift);
  legs(b,f,feet);
  if(!ball)return;
  const tuck=axis.clone().multiplyScalar(-.051*dip);
  tuck.y=-.067*dip;
  ball.add(shift).add(tuck);
  if(!dip)return;
  const lateral=v(axis.z,0,-axis.x);
  for(const side of sides){
    const j=armJoint(side),pose=f.pose,root=pose[j].at,hand=pose[j+2];
    const target=hand.at.clone().addScaledVector(tuck,1/b.unit);
    const pole=lateral.clone().multiplyScalar(side*.41).addScaledVector(axis,-.29);
    pole.y=-.8;
    const rot=hand.rotation.clone();
    const wrist=reach(pose,j,root,target,pole,armLength,foreLength,lateral);
    grip(pose,j,wrist,v(0,-1).applyQuaternion(rot),v(0,0,1).applyQuaternion(rot),.19,.66);
  }
}

type Pitch={
  side:number;
  from:number;
  to:number;
  axis:Vector3;
  hands:{at:Vector3;elbow:Vector3;rotation:Quaternion}[];
};

function pitchFrom(p:PlayerState,b:Body,f:Frame,to:number){
  const hands=sides.map(side=>{
    const j=armJoint(side),pose=f.pose;
    return {at:world(pose[j+2].at,f,b),elbow:pose[j+1].at.clone().sub(pose[j].at),
      rotation:pose[j+2].rotation.clone()};
  });
  return {side:p.actionSide,from:p.index,to,hands,axis:v(p.faceX,0,p.faceY).normalize()};
}

// Carry both wrists through release. The guide opens first, then the
// throwing hand finishes over the top before both settle into the run.
function follow(p:Pitch,b:Body,f:Frame,t:number){
  const {axis}=p,lateral=v(axis.z,0,-axis.x);
  heave(b,f,axis,t);
  f.pose=fresh(f.pose);
  for(const [i,side]of sides.entries()){
    const j=armJoint(side),pose=f.pose,root=pose[j].at,hand=pose[j+2],old=p.hands[i];
    const delay=side===p.side?.031:0;
    const open=step(.044+delay,.267+delay,t);
    const push=1-Math.pow(1-clamp((t+.016)/.085),1.7);
    const goal=old.at.clone().addScaledVector(axis,.155*push)
      .addScaledVector(lateral,side*.091*push);
    goal.y+=.211*push;
    goal.multiplyScalar(1/b.unit).sub(f.origin).lerp(hand.at,open);
    const pole=old.elbow.clone().lerp(pose[j+1].at.clone().sub(root),open);
    const turn=old.rotation.clone().slerp(hand.rotation,open);
    const wrist=reach(pose,j,root,goal,pole,armLength,foreLength,lateral);
    const forward=v(0,-1,0).applyQuaternion(turn);
    const palm=v(0,0,1).applyQuaternion(turn);
    const flick=.76*step(0,.115,t)*(1-open);
    forward.applyAxisAngle(lateral,flick);
    palm.applyAxisAngle(lateral,flick);
    grip(pose,j,wrist,forward,palm,.19,.66);
  }
}

export function createCutStep(){
  let cut:Cut|undefined,run:Stride|undefined;
  let pitch:Pitch|undefined,throwOffset:Vector3|undefined;
  function reset(){cut=run=pitch=throwOffset=undefined;}
  function apply(s:MatchState,actors:Actor[],ball:Vector3,previous?:Stride){
    if(s.stop||s.blocked||s.rimHit)return reset();
    const p=s.players[s.owner],actor=actors[s.owner];
    if(!p||!actor?.frame)return reset();
    if(s.phase===P.Tell&&p.actionId===A.UltimateExec&&s.caller===s.owner){
      if(p.actionAge<.04&&previous?.slot===p.index&&previous.speed>1.5)run=previous;
      if(run?.slot===p.index&&p.actionAge<.166)
        checkStep(run,actor.b,actor.frame,ball,p.actionAge+1/60);
    }else run=undefined;
    if(s.phase===P.Tell&&s.caller===s.owner){
      throwOffset=undefined;
      const receiver=s.players.find(q=>q.index!==s.owner&&q.team===p.team&&
        q.actionId===A.UltimateTell&&q.actionPartner===s.owner);
      const a=receiver&&actors[receiver.index];
      if(!receiver||!a?.frame||receiver.stun||receiver.down){cut=pitch=undefined;return;}
      if(actor.frame.contact){
        if(p.z<=.01)heave(actor.b,actor.frame,v(p.faceX,0,p.faceY).normalize(),
          (s.playElapsed??p.actionAge)-(s.playDuration??p.actionSpan),ball);
        pitch=pitchFrom(p,actor.b,actor.frame,receiver.index);
      }
      if(!cut||cut.slot!==receiver.index||cut.caller!==s.owner)
        cut=cutIn(s,receiver,a.b,a.frame);
      if(cut)jump(cut,a.b,a.frame,(s.playElapsed??receiver.actionAge)-cut.start,0);
      return;
    }
    const elapsed=s.playElapsed??p.actionAge;
    if(cut&&s.phase===P.Dunk&&s.ultimate&&s.owner===cut.slot&&s.caller===cut.caller&&elapsed<.48){
      jump(cut,actor.b,actor.frame,cut.duration,elapsed);
    }else cut=undefined;
    if(pitch&&pitch.to===s.owner&&pitch.from===s.caller&&s.phase===P.Dunk&&s.ultimate&&elapsed<.37){
      const passer=actors[pitch.from];
      if(passer?.frame&&elapsed<.30&&!passer.frame.contact)
        follow(pitch,passer.b,passer.frame,elapsed);
      // As with a self-toss, the hand is ahead of the trajectory's
      // origin. Shed that excess along the flight, not in one frame.
      const sender=s.players[pitch.from];
      if(!throwOffset&&elapsed<.008)throwOffset=ball.clone().sub(v(sender.x,ball.y,sender.y));
      if(throwOffset&&elapsed>0&&!actor.frame.contact){
        ball.addScaledVector(throwOffset,1-step(0,.34,elapsed));
      }
    }else pitch=undefined;
  }
  return {apply,reset};
}
