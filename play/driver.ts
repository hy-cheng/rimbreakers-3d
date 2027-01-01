import { createHeldEntry } from './actions/heldEntry';
import { createHeldFade } from './actions/heldFade';
import {betweenSeat} from './actions/betweenSeat';
import type {Stroke as SplitStroke} from './actions/splitStroke';
import {createStrokeStream,type Stroke as PassiveStroke,type StrokeMeta} from './passiveStroke';
import { blendPose } from '../toon/bridge';
import { createBetweenRise, betweenFollow, createBetweenExit } from './betweenRise';
import {fadePickup,outsideThigh,returnSocket} from './actions/fadePickup';
import {createSplitEntry} from './actions/splitEntry';
import {ScoreStyle, scoringStyle} from './actions/scoringStyle';
import { createFadeRise, movingFade } from './fadeRise';
import { createFadeTravel } from './fadeTravel';
import { createBetweenPickup } from './actions/betweenPickup';
import { createGatherEntry } from './actions/gatherEntry';
import { createLandingTransfer } from './actions/landingTransfer';
import { spinLayup, createSpinPlant, fitSpinPickup } from './actions/spinLayup';
import { createOneLegFade, oneLegApproach } from './actions/oneLegFade';
import { createCrossedFall } from './actions/crossedFall';
import { createShotCombos } from './actions/shotCombos';
import { createOrbital } from './actions/orbital';
import { createPostPower } from './actions/postPower';
import { createDragEntry, createDragSupport, dragShot } from './actions/dragShot';
import { createCatchSwing } from './actions/catchSwing';
import { createRetreatPlant } from './actions/retreatPlant';
import { createPressureStep } from './actions/pressureStep';
import { createIdleHandle, createSlowCut } from './actions/slowCut';
import { createShieldLoad } from './actions/pressureCut';
import { createFinishStep } from './actions/finishStep';
import { createStartLoad, createSidePush, softPush, createStrideTransfer, createForwardDrive, drivePressure, createRunLean, createNaturalGait, createSendSupport, createSupportExit, createDrivePost, createBrakeStep } from './actions/naturalGait';
import { createProtectDribble } from './actions/protectDribble';
import { createContainDrive } from './actions/containDrive';
import { createAttackStep } from './actions/attackStep';
import { createDriveHandoff, createTransferStep } from './actions/driveHandoff';
import { createLiftStep } from './actions/liftStep';
import { createPullStep } from './actions/pullStep';
import { createEarlyJumper } from './actions/earlyJumper';
import { shammgod } from './actions/shammgod';
import { createPostExit, postBounce, postPickup } from './actions/postBounce';
import {createPostKick} from './actions/postShot';
import { createPostTurn } from './actions/postTurn';
import { hookStride, hookReturn, hookLandingYaw } from './actions/hookStride';
import { runningHook } from './actions/runningHook';
import { postHook } from './actions/postHook';
import {postGuardCue} from './actions/post';
import {onballCues} from './actions/onball';
import {createStepMotion} from './actions/stepback';
import {splitShot} from './actions/splitShot';
import {euroCatchTravel} from './actions/euroCatch';
import {createEuroApproach} from './actions/euroApproach';
import {createEuroEntry} from './actions/euroEntry';
import {createEuroDeflection} from './actions/euroDeflection';
import {euroHands} from './actions/euroHands';
import {createPostDeflection} from './actions/postDeflection';
import {createEuroReturn,createEuroWrap} from './actions/euroReturn';
import {createEuroRange,createEuroLanding} from './actions/euroRange';
import {deliveryPivot} from './actions/delivery';
import { createHesitation } from './actions/handles';
import { createTriple150, createThreatStride } from './actions/triple150';
import type { Vector3 } from 'three';
import { EWebAction as A, PlayPhase as P, WebActionFlags as F, type MatchState, type PlayerState } from '../../../src/sim/types';
import type { Motion } from '../../../src/render/cartoonRig';
import { inMotion } from '../../../src/render/2d/anticipation';
import { actionPose, isWebActionKey } from '../../../src/render/2d/moves/actionPoses';
import { Joint, ankleY, armJoint, armLength, clamp, foreLength, hipY, kneeY, legJoint, mix, shoulderY, smooth, tau, v, wrap } from '../../../src/render/toon/mesh';
import { along, chain as gaitChain, grip, place, reach, rest, torso, yawPitch } from '../../../src/render/toon/rig';
import { sides, type Body, type Side } from '../../../src/render/toon/roster';
import { soleHeight } from '../../../src/render/toon/shoes';
import type { Inertia } from '../../../src/render/toon/dynamics';
import { gatherClock, riseTrack, createShotRoll } from './rise';
import { gameBallRadius } from './size';
import { createStrideClock, strideMode, pushKey, strideKey } from './stride';
import { boundedTurn, handleTurn, pressureTurn } from './turn';
import { createSocketGuard,type CastPose } from './contact';
import { createBoardTouch } from './board';
import { createPivot } from './pivot';
import { createSpinTransfer } from './actions/spin';
import { createCatchRelease, createDriveLane, createCrossover, createCrossStep, createCrossStride, createQuickExit, createQuickFollow, createQuickTake, createQuickCatch, quickPocket } from './actions/handles';
import { createCrossPost } from './actions/handles';
import { dribbleHeight } from './dribbleHeight';
import { createCarryPush, createCrossFlight } from './actions/handles';
import { createReaction } from './actions/react';
import { createEnsemble, cheering } from './actions/ensemble';
import { createOpenFlow, offerFold, rollFromCut } from './actions/offball';
import { createHighPocket, openStroke, freeSweep, type Stroke } from './actions/drive';
import { chain } from '../../../src/render/toon/rig';
import { createPowerImpact } from './actions/powerImpact';
import { createRelayCatch, relayAim, relayTurn } from './actions/relayCatch';
import { dunkArc, dunkPalm, dunkSwat } from './dunkArc';
import { deflecting } from './swat';
import { gatherSocket, createFadeLift, createGatherRelease, inboundRead, shortRestart } from './gather';
import { createPlant, createRunLine } from './plant';
import { doubleSpinCue } from './actions/doubleSpin';
import { helixBase } from './actions/helixBase';
import { helixHands } from './actions/helix';
import { createRecovery } from './recover';
import { outletRead, outletRoom, followPass } from './pass';
import { reverseFinish, reverseRead, cradleReverse, crownClearance, reverseRecoil, peelReverse } from './finish';
import { clearThigh, clearWrist, elbowControl, seatPalm } from './elbow';

import { Euler, Quaternion } from 'three';
import { digitIndex, fingerPath } from '../../../src/render/toon/mesh';
import { fingerPads } from '../../../src/render/toon/grip';
import type { Pose } from '../../../src/render/toon/rig';

// X48 F53/56Ã¢â‚¬â€œ58/63Ã¢â‚¬â€œ64/68Ã¢â‚¬â€œ71 and C06 F4Ã¢â‚¬â€œ9. The visible hand points
// down through flight. These fitted angles describe the silhouette.
// Finger joints and exact ball contacts were absent from the body solve.
function releaseRoll(clearance:number,elevation:number,mps:number,weight=1){
  const span=mix(23,28,smooth((mps-4.2)/1.1));
  const spread=clamp((clearance-3.65)/span);
  const air=spread*(2-spread);
  const downward=mix(80,66,smooth((mps-2.35)/.65));
  return (elevation+downward*Math.PI/180)*air*clamp(weight);
}

// As the pads clear the leather, let the palm follow the elbow earlier
// when the fitted forearm still folds back against the finger direction.
// The existing withdrawal carries the return through the exchange.
function splitRoll(recoil:number,room:number,alignment:number){
  // About one palm length from the contact band in rig units.
  const released=smooth((room-.42)/4.3);
  const bend=smooth((.42-alignment)/.90);
  return .32*recoil+.16*released*bend*recoil*(2-recoil);
}

// Transport fingers and thumb together. Each joint stays at its original
// distance from the wrist. Keep the socket, palm solver and ball untouched.
function carryPalm(pose:Pose,side:Side,to:Vector3,delta:Quaternion){
  const m=armJoint(side)+2,from=pose[m].at.clone();
  const move=(i:number)=>{
    pose[i].at.sub(from).applyQuaternion(delta).add(to);
    pose[i].rotation.premultiply(delta);
  };
  move(m);move(m+1);
  const end=digitIndex(side,4)+3;
  for(let i=digitIndex(side,0);i<end;i++)move(i);
}

// A high dribble can fold back under the near shoulder. Give the ball
// horizontal room while the pads are driving it, then open the elbow
// around the shoulder-to-wrist axis. All distances are in rig units.
function openPocket(pose:Pose,side:Side,ball:Vector3,origin:Vector3,r:number){
  const j=armJoint(side),root=pose[j].at,elbow=pose[j+1].at,wrist=pose[j+2].at;
  const center=ball.clone().sub(origin);
  const seat=center.distanceTo(wrist)-r;
  if(seat<=.5||seat>=3||center.distanceToSquared(root)>(r+12)**2)return;
  const upper=elbow.clone().sub(root),lower=wrist.clone().sub(elbow);
  const radial=center.clone().sub(root),near=radial.clone();
  const along=clamp(near.dot(upper)/upper.lengthSq());
  near.addScaledVector(upper,-along);
  const room=near.length()-r;
  // Taper the deltoid envelope toward the elbow. Avoid chasing a ball
  // already out along the forearm, or an unseated hand.
  const cap=smooth((.46-along)/.13);
  const high=smooth((4.95-room)/4.15)*cap;
  if(room>=6.4||along>=.82)return;
  const pad=smooth((seat-.5)/.9)*smooth((3-seat)/.7)*
    (1-smooth(dribbleRoom(pose,side,center,r)/.1));
  if(!pad)return;
  const out=root.clone().sub(pose[armJoint(side===1?-1:1)].at).setY(0).normalize();
  radial.setY(0);
  const flank=pad*smooth(radial.dot(out)/(r*.6));
  if(!flank)return;
  const fore=center.clone().sub(elbow);
  fore.addScaledVector(lower,-clamp(fore.dot(lower)/lower.lengthSq()));
  // Leave room for the flexed forearm even as the ball exits the pocket.
  const turn=side*.205*flank*smooth((2.1-fore.length()+r)/1.28)*
    smooth((6.4-room)/2.6)*smooth((.82-along)/.22);
  if(!high&&!turn)return;
  const offset=radial.normalize().multiplyScalar(.48*r*high*flank);
  const target=wrist.clone().add(offset),axis=target.clone().sub(root),d=axis.length();
  if(d<=Math.abs(armLength-foreLength)+.02||d>=armLength+foreLength-.02)return;
  axis.normalize();
  const pole=upper.clone().addScaledVector(axis,-upper.dot(axis));
  if(pole.lengthSq()<1e-6)return;
  const run=(armLength*armLength-foreLength*foreLength+d*d)/(2*d);
  const bend=pole.normalize().applyAxisAngle(axis,turn)
    .multiplyScalar(Math.sqrt(Math.max(0,armLength*armLength-run*run))).addScaledVector(axis,run);
  pose[j].rotation.premultiply(new Quaternion().setFromUnitVectors(upper.normalize(),bend.clone().normalize()));
  elbow.copy(root).add(bend);
  pose[j+1].rotation.premultiply(new Quaternion().setFromUnitVectors(lower.normalize(),target.clone().sub(elbow).normalize()));
  carryPalm(pose,side,target,new Quaternion());
  ball.add(offset);
}

// The transfer still controls the ball and feet during the load. Blend
// its last grip toward the shooting palm over the full lift, reseating
// the fingers on the actual ball instead of snapping between sockets.
function seatBetween(pose:Pose,hand:Side,loaded:Quaternion,weight:number,
  ball:Vector3,origin:Vector3,r:number){
  const j=armJoint(hand),old=pose[j+2];
  if(old.rotation.angleTo(loaded)<1e-6)return;
  const q=old.rotation.clone().slerp(loaded,weight);
  const fingers=v(0,-1).applyQuaternion(q),normal=v(0,0,1).applyQuaternion(q);
  const center=ball.clone().sub(origin),root=pose[j].at;
  const target=center.clone().addScaledVector(normal,-r-1.1).addScaledVector(fingers,-3.74);
  const pole=pose[j+1].at.clone().sub(root);
  const wrist=reach(pose,j,root,target,pole,armLength,foreLength,v(hand,0,0));
  grip(pose,j,wrist,fingers,normal,.22,.76,{center,radius:r});
}

// Test the fitted palm, finger segments and distal tips against the
// leather. A hand can stay on its pads after the wrist starts to rise.
const dribblePads=sides.map(side=>fingerPads.map((pads,d)=>{
  const path=fingerPath(side,d),end=path.length-1;
  return {slot:digitIndex(side,d),pads,tip:path[end].sub(path[end-1])};
}));
function dribbleRoom(pose:Pose,side:Side,centre:Vector3,radius:number){
  const delta=v(),axis=v(),tip=v(),m=armJoint(side)+2;
  const gap=(a:Vector3,b:Vector3,r:number)=>{
    delta.subVectors(centre,a);
    axis.subVectors(b,a);
    const t=clamp(delta.dot(axis)/Math.max(1e-8,axis.lengthSq()));
    return delta.addScaledVector(axis,-t).length()-radius-r;
  };
  let space=gap(pose[m].at,pose[m+1].at,1.06);
  for(const f of dribblePads[side>0?1:0]){
    for(let k=0;k<f.pads.length;k++){
      const j=f.slot+k;
      const end=k+1===f.pads.length?tip.copy(f.tip).applyQuaternion(pose[j].rotation).add(pose[j].at):pose[j+1].at;
      space=Math.min(space,gap(pose[j].at,end,Math.min(.53,f.pads[k])));
    }
  }
  return Math.max(0,space-.09);
}

// A lateral cut can spend the whole wrist step limit. Under pressure the
// free ball still has to finish its descent, even on the first push out
// of a catch. Keep the arm motion and use the live height for the low.
function pressureDribble(s:MatchState,p:PlayerState,frame:{pose:Pose,origin:Vector3,ball:Vector3},
    speed:number,height:number,sinceCatch:number,descending:boolean,unit:number,radius:number){
  if(speed<=.55||height>=.92||p.air)return;
  let gap=2.2;
  for(const q of s.players)if(q.team!==p.team)
    gap=Math.min(gap,Math.hypot(q.x-p.x,q.y-p.y));
  if(gap>=2.2)return;
  const {pose,origin,ball}=frame,close=smooth((2.2-gap)/.4);
  const lag=.11*smooth((height-.18)/.52);
  const ceiling=Math.max(radius,height+lag)/unit;
  const moving=Math.max(smooth((speed-1.1)/.8),
    smooth((speed-.55)/.72)*smooth((.5-height)/.25)*smooth((.47-sinceCatch)/.1));
  if(ball.y>ceiling)ball.y=mix(ball.y,ceiling,close*moving*smooth((.92-height)/.4));

  // A turning receiver can step across the incoming pass. Lead that knee
  // on the way down, without turning a straight exit into a hand change.
  if(sinceCatch>=.47||!descending)return;
  const side=pose[Joint.RThigh].at.clone().sub(pose[Joint.LThigh].at).setY(0).normalize();
  const front=v(side.z,0,-side.x),drift=clamp(p.vx*side.x+p.vy*side.z,-2.45,2.45);
  const offset=ball.clone().sub(origin).sub(pose[Joint.Hip].at).dot(side)*unit;
  const release=close*smooth((.47-sinceCatch)/.07)*smooth((speed-1.1)/.65);
  const across=smooth((Math.abs(drift)-1.15)/.86)*smooth((.55-Math.abs(offset))/.24)*
    smooth((.20+offset*Math.sign(drift))/.16);
  const h=ball.y*unit,lead=across*smooth((1.23-h)/.32)*smooth((h-.3)/.48);
  const bow=smooth((.71-h)/.31)*smooth((h-.15)/.12);
  ball.addScaledVector(front,(.165*lead+.03*bow)*release/unit)
    .addScaledVector(side,.064*drift*lead*release/unit);
  // A straight receiver can bring the ball down on the loaded thigh.
  // The deeper the pocket, the further the push must lead that knee.
  const forward=p.vx*front.x+p.vy*front.z;
  if(forward>.75&&h>.4&&h<1.24){
    const local=ball.clone().sub(origin),reach=local.clone().sub(pose[Joint.Hip].at).dot(front)*unit;
    let room=.32;
    for(const s of sides){
      const hip=legJoint(s);
      for(const i of [hip,hip+1]){
        const edge=pose[i+1].at.clone().sub(pose[i].at),near=local.clone().sub(pose[i].at);
        near.addScaledVector(edge,-clamp(near.dot(edge)/edge.lengthSq()));
        room=Math.min(room,near.length()*unit);
      }
    }
    const risk=smooth((.32-room)/.21)*smooth(1.3-Math.abs(drift))*smooth((forward-.75)/.55);
    const send=smooth((1.24-h)/.26)*smooth((h-.4)/.20)*smooth((2.2-gap)/.15);
    const guide=mix(.08,.18,smooth((.52-reach)/.20))*risk*send;
    ball.addScaledVector(front,guide/unit);
  }
}

// A hand change sweeps in front of the stepping leg. The carry flag stays
// set at the floor, so measure actual separation from the finger pads.
function transferLane(p:PlayerState,pose:Pose,ball:Vector3,origin:Vector3,hand:Side,
    lane:number,r:number,unit:number,phase:number,space:number){
  const centre=ball.clone().sub(origin),front=v(p.faceX,0,p.faceY),left=v(p.faceY,0,-p.faceX);
  const room=Math.min(dribbleRoom(pose,-1,centre,r),dribbleRoom(pose,1,centre,r));
  const loose=smooth(room/(.47*r))*smooth((phase+.13)/.14)*space;
  if(loose&&phase<.275){
    let step=0,wide=0;
    for(const side of sides){
      const knee=pose[legJoint(side)+1].at,lead=knee.dot(front);
      step=Math.max(step,lead);
      // Return sooner on the short reach inside the leading foot.
      const flank=knee.dot(left)*Math.sign(lane);
      wide=Math.max(wide,smooth((flank*unit-.155)/.105)*smooth((lead*unit-.13)/.12));
    }
    const back=smooth((mix(.239,.263,wide)-phase)/mix(.11,.16,wide));
    const fold=smooth((mix(.231,.272,wide)-phase)/mix(.065,.085,wide));
    const target=lane*mix(1.12,mix(1.25,1.88,wide),smooth((phase-.02)/.13));
    centre.addScaledVector(front,Math.max(0,step+1.75*r-centre.dot(front))*loose*back)
      .addScaledVector(left,(target-centre.dot(left))*loose*fold);
  }
  if(phase>.14){
    // Clear the fitted knee and the widening lower thigh as the hand
    // takes the ball. Keep the original height and the same physical hand.
    const leg=legJoint(hand),knee=pose[leg+1].at,out=left.multiplyScalar(hand);
    let away=0;
    for(const j of [leg,leg+2]){
      const link=pose[j].at.clone().sub(knee),rel=centre.clone().sub(knee);
      const u=clamp(rel.dot(link)/Math.max(.01,link.lengthSq()));
      rel.addScaledVector(link,-u);
      const flank=rel.dot(out);
      if(flank<=0)continue;
      const span=r+3.6+(j===leg?2.95*smooth(u/.34):0);
      away=Math.max(away,Math.sqrt(Math.max(0,span*span-rel.lengthSq()+flank*flank))-flank);
    }
    if(away>0){
      const shift=out.addScaledVector(front,.38*(1-smooth((phase-.249)/.058)))
        .multiplyScalar(Math.min(away,.6*r)*space*smooth((phase-.14)/.048)*smooth((.485-phase)/.074));
      const take=1-smooth(room/r);
      if(take){
        const arm=armJoint(hand),root=pose[arm].at,held=pose[arm+2].at;
        // Respect the arm's full extension as the wrist moves outside.
        const axis=held.clone().sub(root),ray=shift.clone().normalize(),along=axis.dot(ray);
        const span=armLength+foreLength-.015;
        const spare=Math.max(0,Math.sqrt(Math.max(0,span*span-axis.lengthSq()+along*along))-along);
        const carry=ray.multiplyScalar(Math.min(shift.length()*take,spare));
        if(!room)shift.copy(carry);
        if(carry.lengthSq()>1e-8){
          const wrist=held.clone().add(carry),pole=pose[arm+1].at.clone().sub(root);
          const lat=v(1,0,.16*hand).applyQuaternion(pose[Joint.Chest].rotation);
          reach(pose,arm,root,wrist,pole,armLength,foreLength,lat);
          carryPalm(pose,hand,wrist,new Quaternion());
        }
      }
      centre.add(shift);
    }
  }
  ball.copy(centre).add(origin);
}

// Call after the physical grip. The owning action selects one side and
// supplies the court speed and fade. No action or camera lookup here.
function followDribble(pose:Pose,side:Side,centre:Vector3,radius:number,
    across:Vector3,mps:number,weight=1){
  const m=armJoint(side),wrist=pose[m+2].at.clone();
  const clearance=wrist.distanceTo(centre)-radius;
  if(clearance<=3.65||weight<=0)return 0;
  const ray=pose[m+3].at.clone().sub(wrist).normalize();
  // All finger centres lie within 8.5 rig units of the wrist. Reserve
  // the swept arc before allowing any translation of the hand.
  const space=clearance<12?dribbleRoom(pose,side,centre,radius):Infinity;
  const roll=Math.min(space/8.5,releaseRoll(clearance,Math.asin(clamp(ray.y,-1,1)),mps,weight));
  if(roll>0)carryPalm(pose,side,wrist,new Quaternion().setFromAxisAngle(across,roll));
  return Math.min(clearance>=12?clearance-8.9:Infinity,Math.max(0,space-8.5*roll));
}

// Solve after the existing transport and grip. No corrections feed back
// into the next pose, turn limiter, shoe pins, ball, or serial clock.
function turnPocket(pose:Pose,side:Side,centre:Vector3,r:number,angle:number){
  // Work on the fitted socket. A turn must preserve the grip, bounce
  // height and first free flight, even at the arm's extension limit.
  const arm=armJoint(side),root=pose[arm].at.clone(),held=pose[arm+2].at;
  const co=Math.cos(angle),si=Math.sin(angle);
  const offset=v(centre.x*(co-1)+centre.z*si,0,centre.z*(co-1)-centre.x*si);
  const axis=held.clone().sub(root),len=axis.length();
  const pole=pose[arm+1].at.clone().sub(root);
  const weight=1-smooth((held.distanceTo(centre)-r-4)/2);
  if(weight<=0||len<1)return;
  axis.normalize();
  pole.addScaledVector(axis,-axis.dot(pole)).normalize();
  offset.multiplyScalar(weight);
  const wrist=held.clone().add(offset);
  const chord=wrist.clone().sub(root),reachOver=chord.length()-(armLength+foreLength-.13);
  if(reachOver>0)offset.addScaledVector(chord.setY(0).normalize(),-reachOver);
  wrist.copy(held).add(offset);
  if(wrist.distanceTo(root)>=armLength+foreLength-.01)return;
  const lat=v(1,0,.16*side).applyQuaternion(pose[Joint.Chest].rotation);
  reach(pose,arm,root,wrist,pole,armLength,foreLength,lat);
  carryPalm(pose,side,wrist,new Quaternion());
  centre.add(offset);
}

function applyStroke(c:Stroke,pose:Pose,centre:Vector3,radius:number,
    forward:Vector3,across:Vector3){
  const {hand,stride}=c;
  const room=followDribble(pose,hand,centre,radius,across,c.mps,c.weight);
  if(c.reach<.0001)return;
  const at=(i:number)=>pose[i].at;
  const pivot=at(Joint.Chest).clone(),rest=pose[Joint.Chest].rotation.clone();
  const facing=v(0,0,1).applyQuaternion(rest);
  const swivel=Math.atan2(facing.dot(across),facing.dot(forward));
  const chest=yawPitch(c.wind-.32*stride*swivel).multiply(rest).multiply(yawPitch(0,c.tip,c.bank));
  const rotate=chest.clone().multiply(rest.clone().invert());
  const shoulder=(i:number)=>at(i).clone().sub(pivot).applyQuaternion(rotate).add(at(Joint.Chest));
  const lat=(s:Side)=>v(1,0,.16*s).applyQuaternion(chest);
  if(stride>.0001){
    torso(pose,at(Joint.Hip),pose[Joint.Hip].rotation,chest,pose[Joint.Head].rotation);
    const side=hand>0?-1:1,i=armJoint(side),root=shoulder(i);
    const up=at(i+1).clone().sub(at(i)).applyQuaternion(rotate);
    const fore=at(i+2).clone().sub(at(i+1)),down=fore.clone().applyQuaternion(rotate);
    if(c.off>.0001){
      const sweep=freeSweep(c);
      const guide=(part:Vector3,dir:number[],len:number)=>{
        part.lerp(v(dir[0],dir[1],dir[2]).applyQuaternion(chest).setLength(len),sweep.weight).setLength(len);
      };
      guide(up,sweep.arm,armLength);
      guide(down,sweep.fore,foreLength);
    }
    const elbow=root.clone().add(up),palm=elbow.clone().add(down);
    chain(pose,i,root,elbow,palm,lat(side));
    const trail=new Quaternion().setFromUnitVectors(fore.normalize(),down.normalize());
    carryPalm(pose,side,palm,trail);
  }
  const m=armJoint(hand),root=shoulder(m),wrist=at(m+2).clone();
  const axis=wrist.clone().sub(at(m)),span=axis.length();
  const pole=at(m+1).clone().sub(at(m));
  axis.normalize();
  pole.addScaledVector(axis,-axis.dot(pole)).normalize();
  // A forward push bends in depth. Oblique and changing lanes keep
  // the physical pole established by the ordinary arm controller.
  pole.lerp(forward.clone().negate().setY(-.055),.56*stride);
  const clear=wrist.distanceTo(centre)-radius;
  const free=smooth((clear-5)/12)*c.reach;
  // The reference elbow opens through F6 and folds on receipt. A held
  // hand stays fixed while the shoulder gives. During free flight the
  // hand follows the projected reach with the original outside lane.
  const measured=Math.sqrt(armLength**2+foreLength**2+2*armLength*foreLength*Math.cos(c.elbow));
  const press=c.reach*smooth((span-17)/10.4);
  const fold=1.3+.52*smooth((c.mps-4.1)/1.2);
  const target=mix(span,clamp(measured,span-fold,span+.2),press);
  if(free>0&&room>0){
    const ahead=clamp(centre.clone().sub(wrist).dot(forward),0,foreLength*c.extent/-c.depth);
    const dir=wrist.clone().sub(root).addScaledVector(forward,.86*ahead);
    dir.addScaledVector(across,c.hand*c.lateral*.9);
    const tip=dir.setLength(target).add(root);
    wrist.add(tip.sub(wrist).multiplyScalar(free).clampLength(0,room));
    carryPalm(pose,hand,wrist,new Quaternion());
  }
  const arm=wrist.clone().sub(root),length=arm.length();
  // Give at the collar only near extension. On the high recatch let
  // the native fold take over instead of pulling the hand out again.
  const yieldArm=length<target?smooth((span-24)/3.2):smooth((span-17)/10.4);
  const give=length-clamp((length-target)*yieldArm,-1,1.3);
  root.addScaledVector(arm,1-Math.min(armLength+foreLength-.012,give)/length);
  reach(pose,m,root,wrist,pole,armLength,foreLength,lat(hand));
}

// Front and profile are two observations of one authored action, independent
// of the active court lens. Do not feed screen coordinates into a 3D joint.
function authored(p:PlayerState, s:MatchState, b:Body, m?:Motion) {
  const key=m?.pose?.clip ?? A[p.actionId];
  if(!isWebActionKey(key)) return;
  const input={actionId:key,phase:p.actionPhase,side:p.actionSide,airborne:p.z>.01,
    z:p.z,actorHeight:b.height,secured:s.owner===p.index,ballZ:s.ballZ};
  return {front:actionPose({...input,view:'front'}),side:actionPose({...input,view:'side'})};
}

// Walk15 (X48), F35Ã¢â‚¬â€œ110. The near arm takes the ball on alternate
// half-strides, so CMU 06_04 F155Ã¢â‚¬â€œ283 supplies the missing free swing.
// Pitch, shoulder turn and bank, upper and lower arm from down (degrees).
// Row 0 is the free foot's strike. The real ball keeps its own clock.
const walkStride=[
  [2.61, -3.48, -0.45, -14.57, 10.42],
  [1.32, -2.83, -0.36, -16.79, 13.31],
  [-1.39, -1.58, -0.3, -16.69, 16.04],
  [-3.02, 0.28, -0.17, -15.03, 20.61],
  [-2.34, 1.58, 0, -12.93, 27.3],
  [-1.39, 2.03, 0.09, -10.67, 34.09],
  [-0.85, 2.21, 0.09, -8.64, 38.65],
  [-0.37, 2.25, 0.01, -7.21, 37.97],
  [-0.34, 2.14, -0.1, -6.48, 31.39],
  [-1.23, 1.71, -0.01, -5.92, 23.24],
  [-2.63, 0.79, 0.1, -4.34, 17.74],
  [-2.85, -0.3, -0.14, -1.43, 15.46],
  [-0.88, -1.36, -0.53, 0.28, 15.2],
  [1.59, -2.35, -0.69, -1.83, 14.69],
  [2.82, -3.16, -0.69, -6.73, 11.95],
  [2.94, -3.64, -0.59, -11.22, 9.33],
];

// Walk15 F64Ã¢â‚¬â€œ71 and F102Ã¢â‚¬â€œ109 release, F53Ã¢â‚¬â€œ64 and F90Ã¢â‚¬â€œ102 intake.
// 3D elbow flex every 5% of a dribble, centred on the real low.
const walkFlex=[25.56,22.66,20.54,18.26,17.68,17.2,14.25,11.32,9.84,9.33,9.79,12.58,16.5];
function createWalkBall(b:Body){
  let lastX=0,lastY=0,lastSide:Side=1,settle=0,weight=0,bearing=0,pace=0;
  let carrying=false,receiving=false;
  const guide=[yawPitch(),yawPitch(),yawPitch()],trail=v();
  const rad=Math.PI/180;
  function sample(s:MatchState,p:PlayerState,pose:ReturnType<typeof rest>,cue:ReturnType<typeof inMotion>,
    hand:Side,phase:number,yaw:number,heading:number,travel:number,lane:number,press:number,
    dt:number,init:boolean,open:boolean,centre:Vector3,radius:number){
    const dx=p.x-lastX,dy=p.y-lastY,changed=lastSide!==hand;
    lastX=p.x;lastY=p.y;lastSide=hand;
    const prior=weight;
    weight=0;
    // A high transfer can become a loaded launch several ticks after the
    // hand changes. Leave its first release with the incoming drive.
    const ordinary=s.phase===P.Carry&&s.owner===p.index&&p.actionId===A.Dribble&&!p.crossAge;
    if(init||!ordinary||s.ballZ-p.z<.58)receiving=false;
    if(!init&&ordinary&&(!carrying||changed))receiving=!!(p.actionFlags&F.ContactActive)&&s.ballZ-p.z>.78;
    carrying=ordinary;
    if(init||changed||receiving||!open||!ordinary||p.actionPartner>=0||
       p.down||p.stun||p.air||p.z>.01||s.stop||s.blocked||s.oop||s.ultimate||
       hand*lane<=7.5||p.actionFlags&(F.ReleasePassed|F.TwoHanded|F.Airborne|F.Ultimate|F.Signature)){
      settle=0;return;
    }
    const delta=Math.hypot(dx,dy),speed=delta/dt;
    if(speed<=.31||speed>=3){settle=0;return;}
    const gaining=prior?smooth((speed-pace)/.10):0;
    pace=prior?mix(pace,speed,1-Math.exp(-dt*12)):speed;
    const forward=v(Math.sin(yaw),0,Math.cos(yaw)),across=v(forward.z,0,-forward.x);
    // A deliberate turn starts in the velocity before the chest turns.
    // Lead with the three real travel samples where available. In live
    // input, the first changing step has the same effect without a cue.
    const direction=Math.atan2(dx,dy);
    const change=settle?Math.abs(wrap(direction-bearing)):0;
    bearing=direction;
    const ahead=cue&&cue.seconds>0&&Math.hypot(cue.vx,cue.vy)>.3?
      Math.abs(wrap(Math.atan2(cue.vx,cue.vy)-direction)):0;
    const alignment=(dx*forward.x+dy*forward.z)/delta;
    const straight=Math.min(smooth((alignment-.9)/.08),smooth((.46-Math.abs(travel))/.24),
      1-smooth((Math.max(change,ahead)-.018)/.06));
    const exit=cue?.different;
    const pass=exit&&(exit.action===A.PassChest||exit.action===A.PassBounce||exit.action===A.PassLob);
    const leave=exit?clamp(pass?(exit.until-.162)/.138:(exit.until-.018)/.14):1;
    let room=Math.min(smooth((hand*lane-7.5)/6),mix(leave,smooth(leave),pass?.38:1));
    for(const other of s.players){
      if(other===p)continue;
      const x=other.x-p.x,y=other.y-p.y,gap=Math.hypot(x,y);
      const closing=Math.max(0,(x*(p.vx-other.vx)+y*(p.vy-other.vy))/Math.max(.01,gap));
      const clear=other.team===p.team?1.28:1.9;
      room=Math.min(room,smooth((gap-.19*closing-clear)/.82));
    }
    if(!room){settle=0;return;}
    settle+=clamp(straight-settle,-dt/.24,dt/.26);
    weight=room*smooth(Math.min(settle,(speed-.31)/.92))*(1-smooth((speed-1.45)/1.55));
    if(!weight)return;

    const t=16*(phase/tau+(hand>0?.5:0)+1),i=Math.floor(t),f=t-i;
    const key=(k:number)=>{
      const a=walkStride[(i+15)%16][k],b=walkStride[i%16][k];
      const c=walkStride[(i+1)%16][k],d=walkStride[(i+2)%16][k];
      return rad*(b+.5*f*(c-a+f*(2*a-5*b+4*c-d+f*(3*(b-c)+d-a))));
    };
    // Move the jersey around the solved pelvis. Keep the gaze, playing
    // hand and every digit at their exact socket, including during flight.
    const hip=pose[Joint.Hip],chest=pose[Joint.Chest],head=pose[Joint.Head];
    const active=armJoint(hand),wrist=pose[active+2].at;
    const initial=chest.rotation.clone(),inv=initial.clone().invert();
    const socket=pose[active].at.clone().sub(chest.at).applyQuaternion(inv);
    // CMU right is +X. The rig's right is -X, so a raised right
    // shoulder has negative bank. Add only the actual ball press.
    const chestGoal=yawPitch(heading+hand*(key(1)-.12*press),
      (6.5+2.3*press)*rad+.78*key(0),-hand*(key(2)+.035*press));
    const next=initial.clone().slerp(chestGoal,weight);
    torso(pose,hip.at,hip.rotation,next,head.rotation);
    const shoulder=socket.clone().applyQuaternion(next).add(chest.at);
    const ray=wrist.clone().sub(shoulder);
    // Let the loaded shoulder reach forward before the last few degrees
    // of extension. A locked ball arm must never stretch its forearm.
    const spare=armLength+foreLength-.12;
    const extension=ray.length()-spare;
    if(extension>1){
      next.slerp(initial,.50*smooth((extension-1)/3.2));
      torso(pose,hip.at,hip.rotation,next,head.rotation);
      shoulder.copy(socket).applyQuaternion(next).add(chest.at);
      ray.subVectors(wrist,shoulder);
    }
    // Vary only the last bit of shoulder travel while the palm is clear.
    const free=p.actionFlags&F.ContactActive?0:weight*smooth((wrist.distanceTo(centre)-radius-4.8)/3.2)*
      smooth((.72-s.ballZ+p.z)/.36);
    const u=clamp(6+20*(p.actionPhase>.5?p.actionPhase-1:p.actionPhase),0,12),k=Math.min(11,Math.floor(u));
    const flex=rad*mix(walkFlex[k],walkFlex[k+1],u-k);
    const span=Math.sqrt(armLength**2+foreLength**2+2*armLength*foreLength*Math.cos(flex));
    const length=ray.length(),slide=Math.max(0,length-mix(spare,span,free));
    shoulder.addScaledVector(ray,slide/Math.max(.01,length));
    const axis=wrist.clone().sub(pose[active].at).normalize();
    const bend=pose[active+1].at.clone().sub(pose[active].at);
    bend.addScaledVector(axis,-bend.dot(axis)).normalize();
    ray.normalize();
    bend.applyQuaternion(yawPitch().setFromUnitVectors(axis,ray));
    const back=across.clone().cross(ray).normalize();
    if(back.dot(bend)<0)back.negate();
    bend.lerp(back,weight*.84);
    reach(pose,active,shoulder,wrist,bend,armLength,foreLength,v(1,0,.16*hand).applyQuaternion(next));

    // The unoccupied hand swings behind the thigh on its own heel strike.
    // Interpolate the links, never a shortened shoulder-to-wrist chord.
    const side:Side=hand>0?-1:1,j=armJoint(side);
    const root=pose[j].at.clone().lerp(along(chest,side*b.shoulder,shoulderY-72),weight);
    const link=(joint:number,angle:number,out:number)=>{
      const target=v(0,-Math.cos(angle)).addScaledVector(forward,Math.sin(angle))
        .addScaledVector(across,side*out).normalize();
      const bone=pose[joint],axis=pose[joint+1].at.clone().sub(bone.at).normalize();
      const delta=yawPitch().setFromUnitVectors(axis,target);
      return bone.rotation.clone().premultiply(yawPitch().slerp(delta,weight));
    };
    const upper=link(j,key(3),.27),lower=link(j+1,key(4),.095);
    const palm=pose[j+2].rotation.clone().slerp(yawPitch(yaw-side*1.42,0,side*(key(4)-.14)),weight);
    // An incoming catch may still have the guide high and moving forward.
    // Ease its fall relative to the shoulder through both arm rotations.
    const swing=v(0,-armLength).applyQuaternion(upper).add(v(0,-foreLength).applyQuaternion(lower));
    const rate=prior?clamp(102*dt/Math.max(.01,trail.distanceTo(swing))):1;
    // The walk weight can still rise as a player accelerates. Keep
    // the catch guide while slowing, but let the running arm swing
    // through the last bit of walk on the way out.
    const release=mix(1,rate,smooth((weight-.43)/.52));
    const take=weight>=prior?mix(rate,release,gaining):release;
    guide[0].slerp(upper,take);
    guide[1].slerp(lower,take);
    guide[2].slerp(palm,take);
    place(pose,j,root,guide[0]);
    const elbow=v(0,-armLength).applyQuaternion(guide[0]).add(root);
    place(pose,j+1,elbow,guide[1]);
    const handAt=v(0,-foreLength).applyQuaternion(guide[1]).add(elbow);
    trail.subVectors(handAt,root);
    grip(pose,j,handAt,v(0,-1).applyQuaternion(guide[2]),v(0,0,1).applyQuaternion(guide[2]),.47,.36);
  }
  return {sample,get weight(){return weight;}};
}

const foot=()=>({pin:v(),blockPush:false,pitch:0,angle:0,planted:false,at:v(),rise:0});

// A shielding forearm changes direction independently of the running
// swing. Read its final orientation, including the lift on the off side.
// Open the fingers ahead of a catch and follow the real guide on approach.
function easyKnuckles(pose:Pose,side:Side,centre:Vector3,r:number,
    settle:number,close:number,prior:Quaternion,dt:number,limit:boolean){
  const j=armJoint(side);
  const wrist=pose[j+2],fore=wrist.at.clone().sub(pose[j+1].at).normalize();
  const space=wrist.at.distanceTo(centre)-r;
  const room=smooth((space-7)/6);
  if(!room||settle<=0)return false;
  const before=v(0,-1).applyQuaternion(wrist.rotation);
  const normal=v(0,0,1).applyQuaternion(wrist.rotation);
  const loose=fore.clone().addScaledVector(normal,.078).normalize();
  const turn=new Quaternion().slerp(new Quaternion().setFromUnitVectors(before,loose),settle*room);
  const rotation=turn.multiply(wrist.rotation);
  if(limit&&settle>.45&&room>.6){
    const arc=prior.angleTo(rotation);
    if(arc>dt*16)rotation.slerp(prior,(1-dt*16/arc)*room*smooth((settle-.45)/.45));
  }
  const flex=close*smooth((space-9.5)/8);
  grip(pose,j,wrist.at,v(0,-1).applyQuaternion(rotation),v(0,0,1).applyQuaternion(rotation),
    mix(.47,.807,flex),mix(.36,.16,flex));
  prior.copy(wrist.rotation);
  return true;
}
const arm=()=>({target:v(),normal:v(),fingers:v(),pole:v(),sent:v(),bend:elbowControl()});

// A call for a return changes the hands first. The receiver still
// runs on the same supports until the approach actually loads.
function cutsForRelay(s:MatchState,p:PlayerState){
  return p.actionId===A.UltimateTell&&s.owner>=0&&p.index!==s.owner&&
    p.actionPartner===s.owner&&s.caller===s.owner;
}

// At speed the upper arm is already behind the ribs as the same-side
// thigh peaks. Use one beat for both arm solves across a change of lane.
function runArmBeat(phase:number,side:Side,drive:number){
  return phase+1.5*drive+(side<0?Math.PI:0);
}

// Empty-hand locomotion. Preserve the driver's distance clock and full
// source pose so an interrupted step never seeds a catch or protected arm.
function createFreeGait(b:Body,weights:number[],stopping:number[],swings:number[]) {
  const out=rest(b),prior=v(),vel=v();
  const supports=sides.map(()=>({pin:v(),axis:v(),carry:v(),pitch:0,loaded:false,
    entry:v(),direction:v(),lift:0,swing:0,turn:0,weight:0,held:0,touch:v(),settled:false,joining:0,route:1,back:0,unwind:0}));
  let offerAge=1,offerSide:Side|0=0;
  let oldSpeed=0,acceleration=0,age=0,course=0,launch=false,starting=0,entryTime=.14;
  const peel=v(),landing=v();
  let brake:Side=-1,releaseAge=1;
  let outside:Side=1,transfer=0,stepTime=0,phaseLead=0,settle=.31,lastFacing=0,marked=0,rolling=false;
  const leg=hipY-ankleY,rad=Math.PI/180;
  let inheritedLean=0;
  const sample=(pose:typeof out,s:MatchState,p:PlayerState,origin:Vector3,phase:number,span:number,
    base:number,yaw:number,dt:number,init:boolean,reserved:boolean,guard:boolean,checkLift:number,
    armDrive:number,next?:A,until?:number,future?:number)=>{
    inheritedLean=0;
    const reset=init||dt<=0||dt>.08;
    vel.subVectors(origin,prior).setY(0);
    prior.copy(origin);
    const speed=reset?Math.hypot(p.vx,p.vy):vel.length()*b.unit/dt;
    const previous=oldSpeed;
    const change=reset?0:clamp((speed-oldSpeed)/dt,-12,12);
    acceleration=reset?0:mix(acceleration,change,1-Math.exp(-dt*16));
    oldSpeed=speed;
    const a=p.actionId,heading=Math.atan2(vel.x,vel.z);
    const route=a===A.Cut||a===A.ScreenRoll||a===A.ScreenPop;
    const turn=wrap(heading-course);
    course=heading;
    const bearing=Math.abs(wrap(course-yaw)),closing=lastFacing-bearing;
    lastFacing=bearing;
    marked=reset?0:guard?.94:Math.max(0,marked-dt);
    const coastTime=.085;
    function release(coast=false){
      // RunOffer. Lead with the open palm. Carry the trailing elbow
      // around the ribs until the original two-hand receipt takes over.
      const take=a===A.CatchBall&&s.owner!==p.index&&s.phase===P.Pass&&p.actionPhase<.40;
      // A hard change of heading can drop the free pose within one tick.
      // Ease only its upper body out while the feet take the new line.
      const duration=coast?coastTime:.145;
      if(reset||p.air||p.stun||p.down||p.z||!coast&&(!take&&a!==A.CallForBall||
        !offerAge&&out[Joint.Chest].rotation.angleTo(pose[Joint.Chest].rotation)<.14))offerAge=1;
      if(offerAge<duration){
        if(!offerAge){
          const feed=v(s.ballX,s.ballZ,s.ballY).multiplyScalar(1/b.unit).sub(origin);
          const left=pose[Joint.LPalm].at.distanceToSquared(feed)<pose[Joint.RPalm].at.distanceToSquared(feed);
          offerSide=take?(left?1:-1):0;
        }
        if(!!offerSide!==take)offerAge=1;
        offerAge+=dt;
        const blend=(1-smooth(offerAge/duration))*(take?smooth((.4-p.actionPhase)/.14):1);
        if(blend){
          const hip=pose[Joint.Hip],chest=pose[Joint.Chest],old=out[Joint.Chest];
          // On a braking check the shoulders follow the last stride.
          // A defender still accelerating into help only needs the arms.
          const turnWeight=(take||route) ? .48 : a===A.Contest ? smooth(-acceleration/4) : 1;
          if(a===A.Contest)inheritedLean=blend*turnWeight;
          const yaw=chest.rotation.clone().slerp(old.rotation,blend*turnWeight);
          torso(pose,hip.at,hip.rotation,yaw,pose[Joint.Head].rotation);
          for(const side of sides)if(side!==offerSide){
            const j=armJoint(side),wrist=pose[j+2],arm=out[j];
            const root=arm.at.clone().sub(old.at).add(chest.at).lerp(pose[j].at,1-blend);
            const swing=(k:number,len:number)=>{
              const a=pose[k+1].at.clone().sub(pose[k].at);
              return a.lerp(out[k+1].at.clone().sub(out[k].at),blend).setLength(len);
            };
            const elbow=swing(j,armLength).add(root),end=swing(j+1,foreLength).add(elbow);
            gaitChain(pose,j,root,elbow,end,v(1,0,.16*side).applyQuaternion(yaw));
            const palm=wrist.rotation.clone().slerp(out[j+2].rotation,blend);
            grip(pose,j,end,v(0,-1).applyQuaternion(palm),v(0,0,1).applyQuaternion(palm),.47*blend,.36*blend);
          }
        }
      }
      launch=false;starting=0;age=0;transfer=0;rolling=false;
      for(const side of sides){
        const f=supports[side===1?1:0],foot=pose[legJoint(side)+2];
        f.loaded=false;f.settled=false;f.swing=0;f.weight=0;f.held=0;f.joining=0;f.route=1;f.back=0;f.carry.setScalar(0);
        f.entry.copy(foot.at).add(origin);
        f.direction.set(0,0,1).applyQuaternion(foot.rotation);
        f.pitch=Math.asin(clamp(-f.direction.y,-1,1));
        f.direction.setY(0).normalize();
        f.lift=foot.at.y-soleHeight(f.pitch);
      }
      return pose;
    }
    // A blocked shot can stop the direction clock midway through a
    // departing foot's swing. Finish its blend over the same planted leg.
    const frozen=!reset&&!reserved&&!guard&&s.freeze&&s.phase===P.Loose&&s.blocked&&!s.stop&&!s.paused&&
      s.owner!==p.index&&!p.down&&!p.stun&&!p.lock&&!p.air&&!p.z&&
      a>=A.Walk&&a<=A.Sprint&&p.actionPartner<0&&!(p.actionFlags&~F.Loop);
    for(const side of sides){
      const f=supports[side===1?1:0];
      if(!frozen){f.unwind=0;continue;}
      const j=legJoint(side),foot=pose[j+2];
      if(f.held>0&&!f.loaded){
        const pitch=-Math.asin(clamp(v(0,0,1).applyQuaternion(foot.rotation).y,-1,1));
        if(foot.at.y>soleHeight(pitch)+.34)f.unwind=.1;
      }
      if(f.unwind<=0)continue;
      f.unwind=Math.max(0,f.unwind-dt);
      if(!f.unwind)continue;
      const previous=out[j+2],root=pose[j].at;
      const t=1-f.unwind/.1,w=(1-t)*(1-t*t);
      const target=foot.at.clone().lerp(previous.at,w);
      foot.rotation.slerp(previous.rotation,w);
      const axis=v(0,0,1).applyQuaternion(foot.rotation).setY(0).normalize();
      const knee=pose[j+1].at.clone().lerp(out[j+1].at,w);
      const pole=knee.sub(root.clone().lerp(target,.5));
      const at=reach(pose,j,root,target,pole,hipY-kneeY,kneeY-ankleY,v(axis.z,0,-axis.x));
      foot.at.copy(at);
    }
    const cutting=cutsForRelay(s,p);
    if(reset||reserved||s.owner===p.index||s.stop||s.freeze||s.paused||
      p.down||p.stun||p.lock||p.air||p.z||speed>10){
      releaseAge=1;return release();
    }
    if(guard||!cutting&&(a<A.Walk||a>A.Sprint||p.actionPartner>=0||p.actionFlags&~F.Loop)){
      releaseAge=1;
      // Keep the running elbow through a cut, roll or grounded check.
      // The feet and new route already own the change of direction.
      const turnIn=route&&(previous>5||offerAge>0&&offerAge<coastTime);
      return release(turnIn||a===A.Contest||guard&&previous>3.65&&a>=A.GuardStance&&a<=A.GuardShuffleR);
    }
    // Give a nearby defender or teammate the original clearance. Also read
    // the closing lane so the change of silhouette precedes the overlap.
    let gap=Infinity,clear=Infinity,runway=Infinity;
    for(const q of s.players)if(q.index!==p.index){
      const x=q.x-p.x,z=q.y-p.y,dx=q.vx-p.vx,dz=q.vy-p.vy;
      const d=Math.hypot(x,z),closing=x*dx+z*dz;
      const time=clamp(-closing/Math.max(.001,dx*dx+dz*dz),0,.25);
      const separation=Math.hypot(x+time*dx,z+time*dz);
      const forward=clamp(-closing/Math.max(.001,dx*dx+dz*dz),0,.44);
      runway=Math.min(runway,Math.hypot(x+forward*dx,z+forward*dz)+(q.team===p.team?.32:0));
      gap=Math.min(gap,separation+(q.team===p.team?.32:0));
      clear=Math.min(clear,separation+(q.team===p.team&&closing>.35*d?.49:0));
    }
    // Lateral deceleration can release a planted shoe a sample before the
    // rubber clears. Roll off its old forefoot, then repay the small offset
    // while the shoe is airborne. The other leg and entire top stay original.
    if(gap>1.72&&bearing>.98&&bearing<2.14&&!age){
      if(releaseAge>=.1&&change<-5&&speed>2.45){
        for(const side of sides){
          const f=supports[side===1?1:0],foot=pose[legJoint(side)+2];
          const heading=v(0,0,1).applyQuaternion(foot.rotation);
          const pitch=Math.asin(clamp(-heading.y,-1,1));
          if(f.lift>.22||foot.at.y-soleHeight(pitch)>.22||Math.abs(pitch)>.14||
            supports[side===1?0:1].lift<3.8)continue;
          const delta=f.entry.clone().sub(origin).sub(foot.at).setY(0);
          if(delta.lengthSq()<1.6||delta.lengthSq()>36)continue;
          brake=side;releaseAge=0;
          peel.copy(delta).addScaledVector(f.direction,.138*(ankleY+.6)+7.35)
            .addScaledVector(heading.setY(0).normalize(),-7.35);
          break;
        }
      }
      if(releaseAge<.1){
        const j=legJoint(brake),foot=pose[j+2],alpha=1-smooth(releaseAge/.1);
        const heading=v(0,0,1).applyQuaternion(foot.rotation);
        const pitch=Math.asin(clamp(-heading.y,-1,1));
        const angle=Math.atan2(heading.x,heading.z),rolled=pitch+.138*alpha;
        const target=foot.at.clone().addScaledVector(peel,alpha);
        target.y+=soleHeight(rolled)-soleHeight(pitch);
        const unit=heading.setY(0).normalize(),root=pose[j].at;
        const pole=pose[j+1].at.clone().sub(root.clone().lerp(foot.at,.5));
        for(let n=0;n<pose.length;n++)place(out,n,pose[n].at,pose[n].rotation);
        const tip=reach(out,j,root,target,pole,hipY-kneeY,kneeY-ankleY,v(unit.z,0,-unit.x));
        place(out,j+2,tip,yawPitch(angle,rolled));
        release();releaseAge+=dt;
        return out;
      }
    }else releaseAge=1;
    const alongRun=v(Math.sin(course),0,Math.cos(course)),across=v(alongRun.z,0,-alongRun.x);
    // Leaving a wide turn, the loaded shoe can be well across the new
    // heading. Finish that real step before adopting the running cycle.
    const accelerate=a===A.Walk&&next===A.Jog&&closing>0&&closing<=.047&&speed<2.5&&(future??speed)>speed+.035;
    if(!age&&gap>2.1&&bearing>.61&&bearing<1.35&&(closing>.047||accelerate)&&speed>1&&
      change>1.05&&Math.abs(turn)<.11){
      for(const side of sides){
        const f=supports[side===1?1:0],foot=pose[legJoint(side)+2];
        const load=f.entry.clone().sub(origin);
        const lead=supports[side===1?0:1],depth=load.dot(alongRun);
        // On an oblique walk into a jog, transfer before a stretched
        // planted heel would have to be moved a second time.
        const strideOut=accelerate&&depth<-14&&lead.entry.clone().sub(origin).dot(alongRun)>3;
        if(f.lift>.25||foot.at.y>ankleY+.4||lead.lift<2||depth>-9||
          !strideOut&&(closing<=.047||load.distanceToSquared(foot.at)<1.6))continue;
        // On an accelerating cut a normal running step can overtake
        // this short walk transfer. Keep its existing support clock.
        const arriving=(phase/tau+(side===1?1:1.5))%1;
        const duration=strideOut?.178:.122;
        const aligned=bearing-closing*duration/dt<.54;
        if(!strideOut&&arriving<.20&&aligned)continue;
        outside=side;transfer=dt;rolling=strideOut;
        stepTime=duration;
        const reach=(speed+.5*change*stepTime)*stepTime/b.unit;
        landing.copy(origin).addScaledVector(alongRun,reach+(rolling?17:11)).addScaledVector(across,-side*6);
        const u=(phase/tau+(side===1?1:1.5))%1;
        phaseLead=clamp(.49-u-reach/span,0,.215);
        // At running speed dissipate a large phase correction over the
        // following swing. Pulling it back in stance drags the hips down.
        settle=rolling?.57:.31+Math.max(0,phaseLead-.04)*3.8*smooth((speed-1.95)/1.1);
        f.pin.copy(f.entry);f.axis.copy(f.direction);f.loaded=true;
        f.turn=Math.atan2(f.axis.x,f.axis.z);
        for(const leg of supports)leg.weight=1;
        break;
      }
    }else if(transfer)transfer+=dt;
    // Use the actual two feet left by a pass or an idle. The leading foot
    // can already be carrying weight while the distance clock approaches it.
    const crossed=!age&&supports[0].entry.clone().sub(origin).dot(across)>3&&
      supports[1].entry.clone().sub(origin).dot(across)<-3;
    if(!transfer&&crossed)return release();
    const finalStep=next!=null&&(next<A.Walk||next>A.Sprint);
    if(finalStep&&(until??0)<=dt*1.05)return release();
    if(age===0&&!finalStep&&clear>1.24&&(clear>1.85||clear>gap||bearing<.4)&&
      speed>.26&&speed<.9&&change>3.3&&(future===undefined||future>speed+.025)&&bearing<1.05&&
      (bearing<.54||closing>.002)&&
      supports.every(f=>f.lift<.4))launch=true;
    const leaving=supports.some(f=>f.held>.001);
    if(speed<.24||gap<.83||Math.abs(turn)>dt*9&&previous>.2||
      bearing>(transfer&&transfer<stepTime?1.35:leaving?2:launch?1.1:.72))
      return release(armDrive>0&&gap>=.83);
    if(!age)entryTime=.14+(launch?0:.083*smooth((speed-2.1)/1.6)*smooth((bearing-.21)/.33));
    age+=dt;
    const exit=finalStep||marked>0&&next===A.Walk?
      smooth(((until??0)-.008)/.136):1;
    const envelope=smooth((gap-1.16)/.43)*exit;
    const enter=transfer?smooth((age-.042)/mix(.234,.27,smooth((settle-.31)/.18))):smooth(age/entryTime);
    // Release the arm swing earlier when a walker turns in place.
    const turning=(1-smooth((speed-2.2)/.9))*smooth((-closing/dt-1.1)/3.5);
    const straight=1-smooth((bearing-.24+.26*turning)/(.48+.26*turning));
    const w=envelope*enter*smooth((speed-.28)/.92)*straight;
    if(launch)starting+=dt;
    const entry=launch?(1-smooth((starting-.49)/.33))*smooth((clear-1.11)/.19)*exit:0;
    const legs=Math.max(w,entry,transfer?(1-smooth((transfer-.32-.46*(settle-.31))/.14))*exit:0);
    if(legs<.0001&&!leaving)return release();
    // 16_16 / 16_21 walk, 35_17 jog, 127_15 and 127_08 run. A speed
    // crossing changes the amplitude and duty, never the supporting side.
    const jog=smooth((speed-1.4)/1.38),fast=smooth((speed-2.6)/3.9);
    const pulse=Math.cos(phase+.29);
    const twist=(.037+.048*jog+.037*fast)*pulse;
    const lean=.088+.07*jog+.137*fast+(.06+.023*jog)*clamp(acceleration/6,-1,1)
      +smooth((speed-1.65)/1.65)*(.106+.055*clamp(acceleration/6,-1,1));
    const roll=.027*Math.sin(phase+.53);
    const pelvis=pose[0].rotation.clone().slerp(yawPitch(base-.32*twist,.31*lean,-.43*roll),w);
    const chest=pose[2].rotation.clone().slerp(yawPitch(base+.34*wrap(yaw-base)+.68*twist,lean,roll),w);
    const stride=phase/tau;
    const hip=pose[0].at.clone();
    const sink=Math.cos(2*(phase-.68));
    const loaded=launch||transfer?1:smooth(Math.min(supports[0].weight,supports[1].weight));
    hip.y=mix(hip.y,50.75-jog*(1.22+.53*fast)-(.37+jog*(1.38+.37*fast))*sink,w*loaded);
    // A jog closing into traffic has a short flight. Carry the last push
    // until the other heel is almost down, without changing cadence.
    const check=smooth((gap-runway-.08)/.25)*smooth((1.62-runway)/.28)*(1-smooth((speed-2.5)/.45));
    const stance=Math.min(.56,mix(Math.min(.56,41/span),Math.min(.376,(32.4+7.8*fast)/span),jog)+.057*check*jog);
    const land=mix(Math.min(15,span*.213),8.9+2.35*fast,jog);
    const toeOff=.49+.165*jog+.093*fast;
    const strike=-.16*(1-jog);
    // Integrating the ground curve gives ankle travel around the loaded
    // rubber. A turning heel must not drag the toe across the floor.
    const rollAt=(angle:number)=>angle*(ankleY+4.3*angle);
    for(const side of sides){
      const j=legJoint(side),foot=pose[j+2],shoe=out[j+2];
      const f=supports[side===1?1:0];
      const original=-Math.asin(clamp(v(0,0,1).applyQuaternion(foot.rotation).y,-1,1));
      const sourceClear=Math.max(0,foot.at.y-soleHeight(original));
      const advance=transfer?phaseLead*smooth(transfer/stepTime)*(1-smooth((transfer-stepTime)/settle)):0;
      const raw=(stride+(side===1?1:1.5))%1;
      const u=(raw+advance)%1;
      const t=clamp(u/stance),air=clamp((u-stance)/(1-stance));
      // Acquire an ongoing step only in flight. Keep the existing support
      // under a departing guard. On a shortening stride prepare the next
      // defensive plant while there is still air under the returning heel.
      const forecast=Math.min(change,acceleration,((future??speed)-speed)/.033);
      const walking=(1-smooth((speed-3.64)/.25))*smooth((-forecast-1.85)/1.85);
      const slowing=marked>0&&next===A.Jog?1:Math.max(walking,next===A.Jog||speed<3.78?smooth((-acceleration-2.35)/2.4)*
        (1-smooth((speed-3.98)/.72)):0);
      const take=smooth((age-.165)/.15)*smooth((speed-.98)/.96)*
        (1-smooth(marked/.19)*(1-smooth((speed-2.93)/.56)));
      if(air<.08){f.joining=0;f.route=1;}
      if(launch&&starting===dt)f.weight=1;
      else if(air>.08&&air<.966&&(entry<.01||starting>.32&&runway<1.53)&&(!transfer||transfer>.34)&&(f.weight>.85||
        sourceClear>(air<.14&&!f.weight?1.8:.84))){
        const space=gap>2||speed>3.78&&bearing<.25&&gap>1.61&&runway>1.17?1:smooth((runway-1.08)/.46);
        const prepared=take*(1-slowing*smooth((air-.38)/.36))*space;
        const target=finalStep||prepared<.2?0:air<.57||speed>3.78?prepared:Math.min(prepared,f.weight);
        if(!f.weight&&target>0&&air<.32&&!transfer&&!launch&&!marked)
          f.joining=smooth((gap-1.66)/.42)*smooth((speed-2.28)/.54)*(1-smooth((speed-3.59)/.61));
        f.weight+=clamp(target-f.weight,-dt*12,dt*10);
      }
      // When both the torso and the original shoe turn into a sidestep,
      // release a partial anchor on the actual lift, before the next guard.
      const unweighted=bearing>.72&&sourceClear>.38&&f.held<.86;
      const held=(f.held-(f.loaded&&!unweighted?0:dt*9))*(1-smooth((air-.22)/.33));
      const interrupted=launch&&starting<.28&&speed<1;
      const pivot=finalStep?smooth(((until??0)-(interrupted?.092:.015))/.095):1;
      const step=1-smooth((air-.03)/.25)+smooth((air-.64)/.23);
      const authority=launch||transfer?legs:legs*mix(1,smooth((legs-.11)/.33),step);
      f.held=Math.max(authority*f.weight,held);
      // Braking shortens the distance clock. A flat shoe can stay in
      // stance while the hips pass the whole length of the leg. Roll off
      // before the pin can drag the torso down or pop on the idle sample.
      const distance=f.loaded?-(f.pin.x-origin.x)*alongRun.x-(f.pin.z-origin.z)*alongRun.z:0;
      if(!f.back&&f.held>.14&&change<-.5&&acceleration<-.5&&speed<4.2&&(
        distance>leg*.45||speed<1.85))f.back=dt;
      else if(f.back)f.back+=dt;
      if(f.back>.155&&speed>1.85&&acceleration>0){f.held=0;f.weight=0;f.back=0;}
      if(f.loaded&&f.held>.4&&f.back>0)stopping[side>0?1:0]=f.back;
      const leave=smooth(f.back/.15);
      const share=f.held*pivot*(1-leave);
      weights[side>0?1:0]=share;
      swings[side>0?1:0]=air;
      if(share<.0001){
        f.loaded=false;f.settled=false;f.carry.setScalar(0);
        place(out,j+2,foot.at,foot.rotation);
        const socket=v(side*b.hip,0).applyQuaternion(pelvis);
        const dx=foot.at.x-hip.x-socket.x,dz=foot.at.z-hip.z-socket.z;
        hip.y=Math.min(hip.y,foot.at.y-socket.y+Math.sqrt(Math.max(0,(leg-.28)**2-dx*dx-dz*dz)));
        continue;
      }
      const rotating=toeOff*smooth((t-.44)/.56);
      let pitch=strike*(1-smooth(t/.25))+rotating;
      let depth=land-u*span+rollAt(pitch);
      let rise=0;
      if(air>0){
        // First continue behind the hip, then fold under the thigh and
        // reach. Both end slopes equal the negative ground speed.
        const travel=span*(1-stance);
        const back=land-stance*span+rollAt(toeOff),front=land+rollAt(strike);
        const a=.16-.04*fast,c=.84;
        const lower=back-travel*a*.5,higher=front+travel*(1-c)*.5;
        depth=air<a?lower+travel*(a-air)**2/(2*a):
          air>c?higher-travel*(air-c)**2/(2*(1-c)):mix(lower,higher,smooth((air-a)/(c-a)));
        pitch=mix(toeOff,.71+.25*jog+.21*fast,smooth(air/.31));
        pitch=mix(pitch,strike,smooth((air-.32)/.56));
        const arc=Math.sin(Math.PI*(air+.069*Math.sin(Math.PI*air)));
        rise=(2.4+4.8*jog+6.5*fast)*arc*arc*(1-(.17*jog+.12*fast)*smooth((air-.395)/.2));
        // 16_21, 35_17 and 127_08. The heel rises while the thigh
        // still trails. Peak bend follows it as the knee comes forward.
        // Leave the original roll and approach unchanged at each end.
        // If the torso starts turning away while the heel is leaving,
        // finish in the existing turning pose. A sustained oblique run
        // retains its full trailing arc.
        if(air<.37){
          const opening=Math.max(0,-closing/dt);
          const curve=smooth((Math.max(opening,Math.abs(turn)/dt)-.34)/.93);
          const aim=1-curve*smooth((bearing+.028*opening-.117)/.31);
          f.route=Math.min(f.route,Math.max(aim,f.route-16*dt));
        }
        const stroke=(transfer?smooth((transfer-stepTime-settle*.64)/.24):1)*f.route;
        const swing=stroke*smooth((air-.037)/.16)*(1-smooth((air-.68)/.20));
        const trailing=smooth((air-.10)/.205)*(1-smooth((air-.403)/.325));
        depth-=swing*leg*(.056+.075*jog+.012*fast)*trailing;
        const toe=mix(toeOff,.765+.035*jog+.065*fast,smooth(air/.15));
        const returnPitch=toe-(.09+.13*jog)*smooth((air-.15)/.19)+
          (.035+.138*jog)*smooth((air-.34)/.18);
        const fall=mix(returnPitch,strike-.075*jog,smooth((air-.47)/.344));
        pitch=mix(pitch,fall,swing);
        const curve=Math.sin(Math.PI*(air+(.183-.037*jog+.043*fast)*Math.sin(Math.PI*air)));
        const low=(1.59+4.78*jog+3.64*fast)*curve*curve;
        const quick=smooth((speed/b.unit-310)/45);
        rise=mix(rise,low,stroke*smooth((air-.04)/.155)*(1-smooth((air-.52+.03*quick)/(.36-.017*quick))));
      }
      const target=alongRun.clone().multiplyScalar(depth).addScaledVector(across,side*(6.45-.81*jog));
      let toe=course+side*(.102-.048*jog);
      if(transfer&&transfer<stepTime+dt){
        if(side!==outside){
          const t=clamp(transfer/stepTime);
          target.copy(f.entry).lerp(landing,smooth(rolling?t-.31*t*(1-t):t)).sub(origin);
          // The cut already lifted this knee. Land the leading shoe
          // continuously through the walk without winding it up again.
          rise=rolling?f.lift*mix(1-smooth(t),(1-t)**1.5,.76):
            f.lift*(1-smooth(t))+1.6*Math.sin(Math.PI*t)**2;
          pitch=f.pitch*(1-smooth(t));
          const a=Math.atan2(f.direction.x,f.direction.z);
          toe=a+wrap(toe-a)*smooth(t);
        }else{
          const push=smooth(transfer/(stepTime*.74));
          pitch=mix(.71*push,pitch,smooth((transfer/stepTime-.66)/.45));
        }
      }
      if(launch&&starting===dt){
        f.pin.copy(f.entry);f.axis.copy(f.direction);
        // If the incoming foot is still behind at strike, take a short
        // bridging step before the other heel peels off. Never slide the
        // planted pair to the ideal positions of an already moving cycle.
        const delta=target.clone().add(origin).sub(f.entry).dot(alongRun);
        f.swing=u<.135&&delta>10?.156:air>0&&(u<.87||delta>10)?.23:0;
        f.loaded=!f.swing;
        f.turn=Math.atan2(f.axis.x,f.axis.z);
      }
      if(launch&&f.swing>0){
        const t=clamp((starting-dt)/f.swing);
        const blend=smooth((t-.06)/.88),arch=Math.sin(Math.PI*t)**2;
        target.lerp(f.entry.clone().sub(origin),1-blend);
        if(f.swing<.2)target.addScaledVector(across,side*5.35*arch);
        pitch=mix(f.pitch,pitch,blend);
        rise=Math.max(rise*smooth(t/.62),2.9*arch);
        f.axis.set(Math.sin(toe),0,Math.cos(toe)).lerp(f.direction,1-blend).normalize();
        f.turn=Math.atan2(f.axis.x,f.axis.z);
        if(t===1)f.swing=0;
      }
      if(f.loaded&&air>.75)rise=0;
      const flat=rise<.345;
      if(launch&&starting<.235&&(f.loaded||Math.abs(pitch-f.pitch)>.28))
        pitch=mix(f.pitch,pitch,smooth((starting-.085)/.15));
      if(f.loaded){
        const roll=.5*(soleHeight(pitch)+soleHeight(f.pitch))*(pitch-f.pitch);
        const last=f.pin.clone().sub(origin).addScaledVector(f.axis,roll);
        if(launch&&starting<.26||transfer&&transfer<stepTime&&side===outside){
          const turn=clamp(wrap(base+side*.102-f.turn),-dt*5.4,dt*5.4);
          const pivot=mix(-1.7,7,smooth(pitch/.16));
          last.addScaledVector(f.axis,pivot);
          f.turn+=turn;f.axis.set(Math.sin(f.turn),0,Math.cos(f.turn));
          last.addScaledVector(f.axis,-pivot);
        }
        if(flat)target.copy(last);
        else f.carry.copy(last).sub(target);
      }else if(!f.swing){
        f.turn=launch&&starting<.33||transfer&&side===outside&&transfer<.34?
          f.turn+clamp(wrap(toe-f.turn),-dt*6,dt*6):toe;
        f.axis.set(Math.sin(f.turn),0,Math.cos(f.turn));
      }
      if(!flat)target.addScaledVector(f.carry,1-smooth((air-.05)/(transfer&&side===outside&&transfer<.32?.33:.48)));
      else f.carry.setScalar(0);
      f.loaded=flat&&!f.swing;
      f.pitch=pitch;f.pin.copy(target).add(origin);
      const aim=Math.atan2(f.axis.x,f.axis.z);
      shoe.rotation.copy(foot.rotation).slerp(yawPitch(aim,pitch),share);
      const final=-Math.asin(clamp(v(0,0,1).applyQuaternion(shoe.rotation).y,-1,1));
      shoe.at.copy(foot.at).lerp(target,share);
      let height=mix(sourceClear,rise,share);
      if(f.joining){
        // A new jog can arrive part way through a swing. The outgoing
        // ankle peaks later. Blend through a single broad tread crest
        // and let the actual incoming strike own the last part.
        const join=smooth((air-.18)/.16)*(1-smooth((air-.64)/.20));
        const roll=8.82-2.34*smooth((air-.298)/.23)-1.42*smooth((air-.51)/.32);
        const finish=finalStep?smooth(((until??0)-.087)/.088):1;
        height=mix(height,roll,join*f.joining*straight*smooth(share/.24)*finish);
      }
      if(rolling&&side===outside&&transfer>stepTime&&transfer<stepTime+settle){
        // First recovery after the wide walk. As the lane closes, the
        // two heel crests are out of phase. Follow one apex through the
        // middle of the swing, retaining each end of the measured step.
        const from=.43-phaseLead,flight=clamp((raw-from)/(1-from));
        const middle=smooth((flight-.10)/.30)*(1-smooth((flight-.68)/.16));
        height=mix(height,(7.2+6.5*fast)*Math.sqrt(Math.sin(Math.PI*flight)),middle);
      }
      height+=2.85*4*leave*(1-leave)*f.held;
      shoe.at.y=soleHeight(final)+height;
      if(finalStep&&share>0&&f.loaded){
        const distance=foot.at.clone().sub(target).setY(0).length();
        shoe.at.y+=Math.min(2.15,distance*.165)*4*pivot*(1-pivot)*f.held;
      }
      // A mixed strike can arrive one sample before the old ankle. Anchor
      // the actual low shoe through the landing and retain that correction
      // in its existing pin. It leaves with the next natural toe release.
      const striking=(u>.85||u<.075)&&Math.abs(final)<.14;
      const rollingOff=t>.8&&air<.1&&final>.2;
      const touching=(!launch||starting>.82)&&!transfer&&!finalStep&&f.loaded&&height<.34&&
        (striking||rollingOff)&&share>.42&&share<.98;
      const tread=touching&&rollingOff?v(0,-ankleY,8.1).applyQuaternion(shoe.rotation):null;
      if(touching&&f.settled){
        const delta=f.touch.clone().sub(origin).sub(shoe.at);
        if(tread)delta.sub(tread);
        delta.setY(0);
        if(delta.lengthSq()<2.25){
          shoe.at.add(delta);
          f.pin.addScaledVector(delta,1/share);
        }
      }
      f.settled=touching;
      if(touching){
        f.touch.copy(shoe.at).add(origin);
        if(tread)f.touch.add(tread);
      }
      const socket=v(side*b.hip,0).applyQuaternion(pelvis);
      const dx=shoe.at.x-hip.x-socket.x,dz=shoe.at.z-hip.z-socket.z;
      hip.y=Math.min(hip.y,shoe.at.y-socket.y+Math.sqrt(Math.max(0,(leg-.28)**2-dx*dx-dz*dz)));
    }
    torso(out,hip,pelvis,chest,pose[Joint.Head].rotation);
    for(const side of sides){
      const j=legJoint(side),shoe=out[j+2];
      const axis=v(0,0,1).applyQuaternion(shoe.rotation).setY(0).normalize();
      const pole=axis.clone().lerp(alongRun,.63*w).normalize();
      const at=reach(out,j,along(out[Joint.Hip],side*b.hip,0),shoe.at,pole,hipY-kneeY,kneeY-ankleY,v(axis.z,0,-axis.x));
      shoe.at.copy(at);
      // The elbow leaves first. The forearm folds later and the opposite
      // hand rises outside the ribs. Keep the head looking at the play.
      const arm=armJoint(side),beat=runArmBeat(phase,side,armDrive);
      const swing=Math.cos(beat+.36);
      // Rotate the existing running swing toward the high check in the
      // forward plane. A straight vector blend would fold through the ribs.
      const drive=rad*(-6-14*jog-5*fast-(12+15*jog+9*fast+5*armDrive)*swing);
      const upper=mix(drive,Math.PI-Math.atan2(.18,.84),checkLift);
      const fold=rad*(46+43*jog+8*fast-(5+6*jog)*Math.cos(beat-.12));
      const lower=mix(drive+fold,Math.PI-Math.atan2(.12,.98),checkLift);
      const dir=(x:number,y:number,z:number)=>v(0,y).addScaledVector(across,side*x).addScaledVector(alongRun,z).normalize();
      const shoulder=along(out[Joint.Chest],side*b.shoulder,shoulderY-72+.32*Math.cos(beat+.62),-.29*swing);
      shoulder.lerp(pose[arm].at,1-w);
      const old=(n:number)=>pose[arm+n+1].at.clone().sub(pose[arm+n].at).normalize();
      const humerus=old(0).lerp(dir(.325,-Math.cos(upper),Math.sin(upper)),w).setLength(armLength);
      const fore=old(1).lerp(dir(.078-.19*jog*(1-swing),-Math.cos(lower),Math.sin(lower)),w).setLength(foreLength);
      const elbow=shoulder.clone().add(humerus),wrist=elbow.clone().add(fore);
      gaitChain(out,arm,shoulder,elbow,wrist,v(1,0,.16*side).applyQuaternion(chest));
      const lag=lower-.13*Math.sin(beat-.24);
      const palm=pose[arm+2].rotation;
      const fingers=v(0,-1,0).applyQuaternion(palm).lerp(dir(.04,-Math.cos(lag),Math.sin(lag)),w);
      const normal=v(0,0,1).applyQuaternion(palm).lerp(dir(-1,0,.18),w);
      grip(out,arm,wrist,fingers,normal,.47,.36);
    }
    offerAge=w>.12?0:1;
    return out;
  };
  return {sample,get inheritedLean(){return inheritedLean;}};
}

// One clock and two world-space support pins per actor. The result is owned
// by this driver and stays valid until its next sample.
// Follow the ground through stance and lift the heel behind the belt.
// CMU 06_04, 127_07Ã¢â‚¬â€œ08 and X48 show the knee folding later in swing.
function createCarrySwing(b:Body){
  const out=rest(b),last=v(),delta=v();
  const tracks=sides.map(()=>({at:v(),angle:0,held:false,departure:false,release:v(),yaw:0,settle:0,tip:v()}));
  let effort=0,bearing=0,velocity=0,cycle=0,stepOffset=0;
  const sleeve=v(),cuffAt=v(),swing=v(),returning=v();
  let off:Side|0=0,turnIn=1;
  const stride=(a:number,b:number,t:number)=>mix(a,b,smooth(t));
  return (origin:Vector3,phase:number,yaw:number,dt:number,init:boolean,
    eligible:boolean,until:number,room:number)=>{
    delta.subVectors(origin,last).setY(0);last.copy(origin);
    const reset=init||dt<=0||dt>.065;
    const raw=reset?0:delta.length()*b.unit/dt;
    const course=raw>.2?Math.atan2(delta.x,delta.z):bearing;
    const angle=wrap(course-yaw);
    const target=eligible&&!reset?smooth((raw-.52)/.48)*
      (1-smooth((Math.abs(angle)-.68)/.68))*smooth((room-.91)/.63):0;
    const was=effort;
    effort=!eligible||reset?0:effort+clamp(target-effort,-dt*7.5,dt*6);
    if(!effort){
      off=0;turnIn=1;stepOffset=0;
      for(const f of tracks){f.held=false;f.departure=false;f.settle=0;}
      return;
    }
    velocity=was?mix(velocity,raw,1-Math.exp(-dt*21)):raw;
    bearing=was?bearing+clamp(wrap(course-bearing),-dt*5,dt*5):course;
    const axis=v(Math.sin(bearing),0,Math.cos(bearing)),left=v(axis.z,0,-axis.x);
    const run=smooth((velocity-1.32)/3.14),fast=smooth((velocity-4.3)/1.9);
    // Use a minimum interval between opposite landings as the step opens.
    const tempo=smooth((velocity-1.75)/1.75);
    const ticks=mix(23.5,15.3,tempo);
    const length=Math.max((52+129*clamp(velocity/7.4))*(1-.085*tempo),2*velocity*ticks/(60*b.unit));
    cycle=was?cycle+Math.min(velocity*dt/(b.unit*length),.036):phase/tau;
    const duty=Math.min(.552,40.5/length);
    const fade=smooth((until-.026)/.228);
    const weight=smooth(effort)*fade;
    function sample(pose:Pose,freeSide:Side|0,freeWeight:number,height:number,legWeight=weight){
    for(let n=0;n<pose.length;n++){
      out[n].at.copy(pose[n].at);out[n].rotation.copy(pose[n].rotation);
    }
    for(const sign of sides){
      const leg=legJoint(sign),f=tracks[sign===1?1:0],inShoe=pose[leg+2],socket=pose[leg].at;
      const u=(cycle+stepOffset+(sign>0?0:.5)+1)%1;
      const flight=clamp((u-duty)/(1-duty));
      const shoeYaw=bearing+sign*mix(.105,.065,run);
      const half=length*duty*.5-6.35*run;
      const goal=left.clone().multiplyScalar(sign*mix(6.7,5.85,run));
      let pitch=0,lift=0;
      if(!flight){
        if(!f.held){
          f.held=true;
          // Braking can widen stance time back over a toe that just lifted.
          // Finish a short step from that toe instead of teleporting to the
          // other shoe. A new gait cycle still gets a normal plant.
          // Below running speed keep the braking foot pinned. The
          // filtered velocity can still be high after a sudden stop.
          f.settle=raw>1.85&&f.departure&&u>.10&&was>0 ? .10 : 0;
          if(f.settle)f.tip.copy(f.at);
          f.angle=shoeYaw;
          f.at.copy(velocity<.7||!was||u>.10?inShoe.at:goal.addScaledVector(axis,half-length*u)).add(origin);
        }
        // Finish stance over the same metatarsal, even on the last step.
        pitch=mix(.102,.232,run)*smooth((u/duty-.72)/.28);
        goal.copy(f.at).sub(origin);
        if(f.settle>0){
          f.settle=Math.max(0,f.settle-dt);
          goal.lerp(f.tip.clone().sub(origin),smooth(f.settle/.10));
          lift=2.8*Math.sin(Math.PI*f.settle/.10);
        }
        const roll=7.14*(1-Math.cos(pitch))+ankleY*Math.sin(pitch);
        goal.addScaledVector(v(Math.sin(f.angle),0,Math.cos(f.angle)),roll);
        f.release.copy(goal);
      }else{
        const apex=mix(.188,.231,run);
        const rear=mix(25.6,27.8,run)+1.24*fast;
        const t=flight;
        if(f.held){f.yaw=f.angle;f.departure=true;}
        else if(!was||!f.release.lengthSq()){f.release.copy(goal).addScaledVector(axis,-half);f.yaw=shoeYaw;}
        f.held=false;
        const toeOff=f.release.dot(axis),lastSide=f.release.dot(left);
        const landing=half,towards=clamp((t-apex)/(1-apex));
        const d=t<apex?stride(toeOff,-rear,t/apex):
          stride(-rear,landing,towards)+Math.min(83,length*(1-duty)*(1-apex))*towards*towards*(1-towards);
        goal.addScaledVector(axis,d).addScaledVector(left,(lastSide-goal.dot(left))*(1-smooth(t/.54)));
        const height=t<apex?smooth((t/apex)**.82):1-smooth(towards**1.25);
        pitch=height*(mix(.285,.654,run)+.06*fast)+(1-height)*(t<apex?mix(.102,.232,run):0);
        lift=height*(mix(3.75,9.48,run)+1.48*fast);
        f.angle=f.yaw+wrap(shoeYaw-f.yaw)*smooth(t/.65);
        if(t<apex&&f.departure){
          const pin=f.at.clone().sub(origin);
          pin.addScaledVector(v(Math.sin(f.yaw),0,Math.cos(f.yaw)),
            7.14*(1-Math.cos(pitch))+ankleY*Math.sin(pitch));
          goal.lerp(pin,1-smooth((lift-.235)/4.3));
        }
      }
      const toe=v(0,0,1).applyQuaternion(inShoe.rotation);
      const rawPitch=-Math.asin(clamp(toe.y,-1,1)),rawAngle=Math.atan2(toe.x,toe.z);
      const heading=rawAngle+wrap(f.angle-rawAngle)*legWeight;
      pitch=mix(rawPitch,pitch,legWeight);
      goal.lerp(inShoe.at,1-legWeight);
      goal.y=soleHeight(pitch)+mix(inShoe.at.y-soleHeight(rawPitch),lift,legWeight);
      const pole=yawPitch(heading);
      const ankle=reach(out,leg,socket,goal,v(0,0,1).applyQuaternion(pole),
        hipY-kneeY,kneeY-ankleY,v(1).applyQuaternion(pole));
      place(out,leg+2,ankle,yawPitch(heading,pitch));
    }
    if(freeSide&&weight>0&&velocity>1.85){
      // Counter the opposite stride with the unoccupied arm. The ball
      // hand, its timing, and the final open hand at a pass stay live.
      const j=armJoint(freeSide),shoulder=out[j].at;
      const press=.5-.5*Math.cos(tau*(cycle+(freeSide<0?.5:0)+.068));
      const pull=smooth((velocity-2.1)/1.65)*Math.min(weight,freeWeight);
      const upper=out[j+1].at.clone().sub(shoulder).normalize();
      const lower=out[j+2].at.clone().sub(out[j+1].at).normalize();
      const aim=(pitch:number,width:number)=>axis.clone().multiplyScalar(Math.sin(pitch))
        .addScaledVector(left,freeSide*width).setY(-Math.cos(pitch)).normalize();
      const forward=mix(-.958,.207,press);
      const blade=upper.lerp(aim(forward,.24),pull*.88).normalize();
      const arrive=lower.clone().lerp(aim(forward+mix(.95,1.61,press),-.09),pull*.66).normalize();
      const point=shoulder.clone().addScaledVector(blade,armLength);
      const cuff=point.clone().addScaledVector(arrive,foreLength);
      chain(out,j,shoulder,point,cuff,left);
      carryPalm(out,freeSide,cuff,new Quaternion().setFromUnitVectors(lower,arrive));
      // The low bounce changes hands before the ball is back in reach.
      // Finish a large off-arm swing through that exchange.
      const side:Side=freeSide<0?1:-1,k=armJoint(side),take=out[k].at;
      if(off===side){
        const gap=swing.copy(take).add(sleeve).add(cuffAt).distanceTo(out[k+2].at)*b.unit;
        if(gap>.22&&height<.48){
          swing.copy(sleeve);returning.copy(cuffAt);turnIn=0;
        }else turnIn=1;
      }
      if(turnIn<1){
        turnIn=clamp(turnIn+dt/.086);
        const w=(1-smooth(turnIn))*smooth((.65-height)/.27);
        const elbow=out[k+1].at.clone().sub(take).lerp(swing,w).setLength(armLength).add(take);
        const blade=out[k+2].at.clone().sub(out[k+1].at);
        const end=blade.clone().lerp(returning,w).setLength(foreLength);
        const change=new Quaternion().setFromUnitVectors(blade.normalize(),end.clone().normalize());
        end.add(elbow);
        chain(out,k,take,elbow,end,left);
        carryPalm(out,side,end,change);
      }
      off=freeSide;sleeve.subVectors(point,shoulder);cuffAt.subVectors(cuff,point);
    }else{off=0;turnIn=1;}
    return out;
    }
    function post(i:number,at:Vector3){
      const f=tracks[i];
      if(!f.held||f.settle>0)return false;
      f.at.x=at.x;
      f.at.z=at.z;
      f.release.copy(at).sub(origin);
      return true;
    }
    // The short opening steps move the legs ahead of the bounce. When
    // the drive subsides, finish the same airborne step on the carry.
    // The dribble and its free arm stay on the original clock.
    function align(beat:number|undefined){
      if(beat===undefined)return;
      const change=beat-cycle;
      stepOffset=change-Math.round(change);
    }
    return {cycle,legCycle:cycle+stepOffset,weight,sample,duty,post,align,fading:effort<was};
  };
}

export function createDriver(b:Body,lineup?:readonly Body[]) {
  const pose=rest(b),feet=[foot(),foot()],arms=[arm(),arm()],unit=b.unit;
  const stepMotion=createStepMotion(b);
  const splitEntry=createSplitEntry(unit);
  let gatherEntry:ReturnType<typeof createGatherEntry>|undefined;
  const betweenPickup=createBetweenPickup(b);
  let catchSerial=-1,catchOrder:MatchState['possessionId'];
  const approachSupport=createEuroApproach();
  const euroEntry=createEuroEntry(unit);
  const euroWrap=createEuroWrap(),euroReturn=createEuroReturn(unit),deflection=createEuroDeflection(carryPalm);
  const euroLanding=createEuroLanding(),euroRange=createEuroRange(),euroArm=euroHands();
  const betweenRise=createBetweenRise();
  const betweenExit=createBetweenExit(blendPose,carryPalm);
  const fadeRise=createFadeRise();
  const fadeTravel=createFadeTravel();
  const postKick=createPostKick();
  const postDeflection=createPostDeflection(unit,blendPose,carryPalm);
  let joinedInFlight=false;
  let shotBoost=0,heldAim=0;
  const origin=v(),ball=v();
  const naturalGait=createNaturalGait(b);
  const brakeStep=createBrakeStep(b);
  let compression=0,unload=1,duration=.13;
  const sendSupport=createSendSupport(b);
  const supportExit=createSupportExit(b);
  const drivePost=createDrivePost(b),runLine=createRunLine(b);
  const runLean=createRunLean();
  const startLoad=createStartLoad(b),sidePush=createSidePush(b);
  let beforePush:Pose|undefined;
  const finishStep=createFinishStep(b);
  const strideTransfer=createStrideTransfer(b);
  const forwardDrive=createForwardDrive();
  let euroExit=false;
  let driveHeading=0,carriedTilt=0,releaseTilt=0,priorMove=-1,nod=0,passSerial=-1;
  let returnSerial=-1;
  const lastSpine=v();
  let stickDrive=0;
  const swingArm=sides.map(()=>({ready:false,pickup:false,palm:v(),elbow:v()}));
  const freeGait=createFreeGait(b,naturalGait.free,naturalGait.brake,naturalGait.swings);
  let screenTravelTime=0;
  const expression={focus:0,effort:0,blink:0,gazeX:0,gazeY:0};
  const frame={pose,origin,ball,redirectY:Infinity,openStep:false,runningGather:false,driveHand:0,throughLegs:false,clearance:v(),contact:false,guided:false,speed:0,turn:0,lift:0,expression,inertia:undefined as Inertia|undefined};
  // Never feed displayed rotations back into capture, spine or support history.
  const shown=pose.slice(),upAxis=v(0,1),turnHead=new Quaternion();
  const headView={at:v(),rotation:new Quaternion()},neckView={at:v(),rotation:new Quaternion()};
  let sourcePose:Pose|undefined;
  let spinScan:'shot'|'follow'|undefined;
  let scanDelta=0;
  const strideClock=createStrideClock(b.height);
  let prev=-Infinity,id='',yaw=0,height=0,lean=0,twist=0,look=0,roll=0,base=0;
  let scanActive=false,scanYaw=0,scanPitch=0,scanChest=0,scanRate=0;
  let hand:Side=-1,receive=-Infinity;
  let strideEntry:ReturnType<typeof hookStride>|undefined;
  const hookWrist=new Quaternion();
  let hookSide:Side=1,hookSerial=-1;
  let inboundSide:Side=1;
  let lastInboundHold=-Infinity,inboundLean=0;
  const walkBall=createWalkBall(b);
  const protectDribble=createProtectDribble(b);
  let relaxed=0,lastQuiet:Side=1,wasLoose=false;
  const knuckle=new Quaternion();
  const pullHands=[new Quaternion(),new Quaternion()];
  let exitStep=false,guideCurl=0;
  let guideSide:Side=1;
  const highPocket=createHighPocket();
  const carrySwing=createCarrySwing(b);
  const driveHandoff=createDriveHandoff(b),transferStep=createTransferStep(b);
  const earlyJumper=createEarlyJumper(b);
  const liftStep=createLiftStep(b);
  const pullStep=createPullStep(b,carryPalm);
  const attackStep=createAttackStep(b);
  const pressureStep=createPressureStep(b);
  const previousSocket=v();
  const postExit=createPostExit();
  let resumeStride:((player:PlayerState,legs:Pose,delta:number)=>boolean)|undefined;
  const lastLegs:Pose=[];
  let passingSupport:Side|undefined;
  const passingOrigin=v(),passingAxis=v();
  let postTurn=createPostTurn();
  let boardExit=false,partialPost=false;
  let postStroke:ReturnType<typeof postBounce>;
  const crossFit=createCrossover(b),crossStep=createCrossStep(b);
  const quickCatch=createQuickCatch();
  const crossStride=createCrossStride(b);
  const quickExit=createQuickExit();
  const quickFollow=createQuickFollow(b);
  const quickTake=createQuickTake(b);
  const crossPost=createCrossPost(b);
  let hookLoad=0;
  let previousDribble=false;
  const crossFlight=createCrossFlight(b),carryPush=createCarryPush(b);
  const fitBall=createSocketGuard(b,frame.clearance,lineup);
  const boardTouch=createBoardTouch(b);
  const spinHands=helixHands(b);
  const transferSpin=createSpinTransfer(b);
  const driveLane=createDriveLane(b,carryPalm);
  const sendCatch=createCatchRelease(b,carryPalm);
  let ordinaryContact=false;
  const reactionCue=createReaction(),accent=createEnsemble(),releasePose=createGatherRelease();
  const readOpen=createOpenFlow();
  let scoringHand:Side=-1;
  const oneLegFade=createOneLegFade(b.unit);
  const rise=riseTrack(b),orbital=createOrbital(b),combo=createShotCombos(b),fallOver=createCrossedFall(b);
  const rockShot=createShotRoll(b);
  let openRelease=0;
  const spinLanding=createLandingTransfer();
  const spinPlant=createSpinPlant();
  let landingSerial=-1,previousSole=Infinity,previousHip=Infinity,landingAge=-1,touchHeight=0,descent=0;
  let lastSpinHold=-Infinity,spinSerial=-1;
  const transport=boundedTurn();
  const recover=createRecovery(b),stabilize=createPlant(b),turnSpin=createPivot(b);
  const hesitation28=createHesitation();
  const idleHandle=createIdleHandle(b);
  const slowCut=createSlowCut(b),leanOut=v();
  const shieldLoad=createShieldLoad(b);
  const turnOut=v();
  let flightStep=false,postLoad=0,postAge=Infinity;
  let returnAge=1,shieldAge=1;
  const containDrive=createContainDrive(b);
  const triple150=createTriple150();
  const retreatPlant=createRetreatPlant(b);
  const heldFade=createHeldFade();
  const heldEntry=createHeldEntry(unit);
  const dragEntry=createDragEntry(),dragSupport=createDragSupport(unit);
  const catchSwing=createCatchSwing();
  let strideHold=0,catchLoad=0,catchAge=Infinity,settleHeight=Infinity;
  const postPower=createPostPower();
  const threatStride=createThreatStride();
  const impact=createPowerImpact(b);
  const relayCatch=createRelayCatch();
  const finish=reverseFinish(),recoil=reverseRecoil(),fadeLift=createFadeLift();
  let press=0,lastReverse=-Infinity;
  let reachSide:Side=1,approachAt=0;
  let tracking=false;
  let chasingPass=false,receiveBearing=0,markBearing=0,pivot=0;
  let helpDistance=0,highSide:Side=1,highOwner=-1,highRead=0,blockRead=0,coverage=0;
  let paintRead=0,paintGuard=-1,paintOwner=-1,runCheck=0;
  let previousGuard=-1,guardAge=1,guardHeading=0,foldAge=1;
  let recoverAt=-Infinity,pending=-Infinity,foldAt=-Infinity,carried=0;
  const intercept=v();
  const lastTouch=v(),lastCuff=v(),looseOffset=v(),looseGrip=v();
  let looseAt=-Infinity,looseSide:Side=1;
  let exchanging=false,wing=false,shooting=false,lastBounce=0,bounceSpeed=0;
  let passOffset=0,passBlend=0,cradled=false;
  let splitRecoil=0,splitTouch=false,peelSide:Side=1;
  let lastSend=-Infinity,sendSide:Side=1,room=0;
  const gate=createStrokeStream();
  let redraw:typeof frame|undefined;
  let euroDisplay:typeof frame|undefined,euroSerial=-1;
  const splitRelease=v();
  let splitOrder=-1;
  const blockTravel=v();
  let blockSettle=Infinity;
  let revoked=false,ordinaryOwner=-1,observed=false;
  let endpoint:Quaternion|undefined,seat=false,endpointRadius=0;
  // The opposite hip loads over the incoming tread before the brake takes weight.
  const loadAxis=v(),shorten=v(),tread=v(),anchor=v();
  let loadAge=0,onToe=false;
  let loadLeg=0, loadOwner=-1;
  function reset() { loadLeg=0;gate.reset();redraw=undefined;endpoint=undefined;ordinaryOwner=-1;observed=revoked=false;prev=-Infinity; }
  function sample(s:MatchState,p:PlayerState,m?:Motion,sphere?:Vector3,radius=gameBallRadius,screens?:readonly CastPose[]) {
    const comboShot=splitShot(s,p);
    if(comboShot){
      s=comboShot.state;p=comboShot.actor;m=undefined;
    }else if(p.actionId===A.StepBack&&p.actionSpan>1&&!p.crossAge&&(p.hold>0||p.pose==='Jumper')&&
      scoringStyle(p)===ScoreStyle.Ordinary&&
      !(p.actionFlags&(F.Signature|F.Ultimate))&&!s.ultimate){
      // Reuse only the shot, with the ordinary live release and contest rules.
      p={...p,scoreStyle:ScoreStyle.BetweenRetreat};
    }
    const dt=s.live-prev;
    const init=p.id!==id || dt<0 || dt>.32;
    const player=p as PlayerState & {stroke?:PassiveStroke;strokeMeta?:StrokeMeta;spinPickup?:unknown};
    const state=s as MatchState & {possessionId?:number};
    const ordinaryOwnerNow=s.owner===p.index&&s.phase===P.Carry&&p.actionId===A.Dribble;
    const upright=ordinaryOwnerNow&&!s.freeze&&!s.blocked&&!s.stop&&!s.oop&&!s.ultimate&&
      !player.spinPickup&&!p.chain&&!p.stun&&!p.down&&!p.crossAge&&!p.air&&p.z===0&&p.pose==='None';
    if(!init && dt===0){
      // The Euro fit can return a separate pose and ball. Reuse both on
      // a repeated tick without advancing the support or grip solvers.
      if(euroDisplay&&p.actionId===A.EuroStep&&p.actionSerial===euroSerial&&s.owner===p.index)
        return euroDisplay;
      // A terminal fraction can be delivered before the identical completed
      // endpoint. Consume only its observation, never a second gait solve.
      if(endpoint&&upright&&!s.paused&&radius===endpointRadius&&gate.terminal(player,state)){
        const chest=endpoint;
        endpoint=undefined;
        const beat=gate.advance(player,state,0,true,seat,-hand);
        return beat?presentStroke(s,p,radius,chest,beat):frame;
      }
      if(gate.repeat(player,state,upright))return redraw??frame;
      // A protected seat also publishes the underlying socket. Revoke it
      // on contradiction, without suppressing unrelated baseline frames.
      revoked=revoked||observed||(ordinaryOwner>=0&&s.owner!==ordinaryOwner);
      redraw=undefined;endpoint=undefined;
      return revoked?{...frame,contact:false,guided:false}:frame;
    }
    // A legacy caller has no observer socket to revoke. Remember only
    // that this uninterrupted owner supplied rows, never a prior grip.
    const hasRow=player.stroke!==undefined||player.strokeMeta!==undefined;
    ordinaryOwner=ordinaryOwnerNow&&(hasRow||(!init&&ordinaryOwner===p.index))?p.index:-1;
    euroDisplay=undefined;
    observed=upright&&hasRow;
    revoked=false;
    redraw=undefined;endpoint=undefined;
    // Check the last displayed pads before restoring temporary entry poses.
    // A separately animated return already owns its own deceleration.
    const collecting=!init&&dt>0&&dt<=.025&&p.actionId===A.EuroStep&&p.actionPhase<.12&&
      s.owner===p.index&&s.phase===P.Carry&&!s.stop&&!s.freeze&&!s.paused&&!s.blocked&&
      !s.ultimate&&!s.oop&&!p.down&&!p.stun&&!p.air&&!(p.actionFlags&F.ReleasePassed);
    let seatedEuro=false;
    if(collecting&&frame.ball===ball&&catchSerial===p.actionSerial&&catchOrder===s.possessionId&&frame.contact&&!frame.guided){
      const held=frame.ball.clone().sub(frame.origin);
      seatedEuro=dribbleRoom(frame.pose,-1,held,radius/unit)===0&&dribbleRoom(frame.pose,1,held,radius/unit)===0;
    }
    catchSerial=collecting?p.actionSerial:-1;
    catchOrder=s.possessionId;
    const deflectedPost=postDeflection.begin(s,p,postKick.previous(frame.pose),init||dt>.05);
    euroReturn.restore(frame);
    if(sourcePose){frame.pose=sourcePose;sourcePose=undefined;}
    if(strideEntry&&(init||p.actionId!==A.HookShot||strideEntry.serial!==p.actionSerial))strideEntry=undefined;
    if(!init&&dt<=.035&&priorMove===A.Dribble&&p.actionId===A.HookShot&&p.actionAge<.035){
      const entry=runningHook(s,p,unit);
      if(entry&&s.phase===P.Carry)strideEntry=hookStride(frame.pose,frame.origin,entry.side,p.actionSerial,dt/p.actionSpan,entry.absorb);
    }
    if(!gatherEntry&&s.owner===p.index&&p.actionId===A.Dribble)gatherEntry=createGatherEntry(unit);
    gatherEntry?.begin(s,p,frame,dt,init);
    // Possession includes the free bounce. Only follow a downstroke from a
    // palm that was actually seated before the current stride sample.
    const runningHandle=!init&&dt<=.035&&previousDribble&&p.actionId===A.Dribble&&
      s.phase===P.Carry&&s.owner===p.index&&frame.contact&&!frame.guided&&
      !(p.actionFlags&~F.Loop)&&!s.freeze&&!s.paused;
    const lastHand=hand;
    let seatError=Infinity;
    if(runningHandle){
      const prior=frame.ball.clone().sub(frame.origin),palm=frame.pose[armJoint(hand)+2];
      const miss=v(0,-3.74,radius/unit+1.15).applyQuaternion(palm.rotation).add(palm.at).distanceTo(prior);
      if(miss<1&&dribbleRoom(frame.pose,hand,prior,radius/unit)===0)seatError=miss;
    }
    const redirectY=frame.redirectY;
    frame.redirectY=Infinity;
    id=p.id; prev=s.live;
    const crossEntry=!init&&s.owner===p.index&&s.phase===P.Carry&&!p.actionFlags&&p.actionPhase<.037&&
      (p.actionId===A.Crossover_L||p.actionId===A.Crossover_R)?
      [frame.pose[Joint.RPalm].at.clone(),frame.pose[Joint.LPalm].at.clone()]:undefined;
    const pickup=fadePickup(s,p);
    oneLegFade.capture(frame.pose,p,hand,init,origin,pickup?.waiting);
    if(resumeStride||passingSupport||p.actionId===A.Fadeaway){
      for(const side of sides){
        const j=legJoint(side);
        for(let k=j;k<=j+2;k++){
          const item=lastLegs[k]??={at:v(),rotation:new Quaternion()};
          item.at.copy(frame.pose[k].at);
          item.rotation.copy(frame.pose[k].rotation);
        }
      }
    }
    const priorPose=beforePush??frame.pose;
    spinPlant.capture(p,frame.pose,origin,init,frame.contact?frame.ball:undefined,gatherEntry?.heldArrival(radius/unit));
    frame.pose=pose;
    frame.ball=ball;
    const ease=(rate:number)=>init?1:1-Math.exp(-rate*dt);
    if(init)lastReverse=-Infinity;
    const rimAge=s.phase!==P.Dunk&&s.owner!==p.index?s.live-lastReverse:Infinity;
    // The owner has changed but the airborne scorer is still finishing.
    // The receiving side's block request cannot own the outgoing arms.
    const a=p.actionId, action=rimAge<.53?undefined:m?.action, take=authored(p,s,b,m);
    const cue=oneLegApproach(p,inMotion(s,p.index));
    if(init)spinHands.reset();
    const incomingHeight=ball.y;
    const finishCue=a===A.UltimateExec&&!cue?.interruptedTell?doubleSpinCue(s,p):undefined;
    const helix=finishCue&&spinHands.prepare(finishCue,p.actionSerial,pose,origin,ball,radius/unit,init)?finishCue:undefined;
    frame.throughLegs=false;
    frame.contact=ordinaryContact;
    frame.guided=false;
    const intake=a===A.CatchBall || action==='catch';
    const response=reactionCue(s,p,init,dt,feet[0].planted||feet[1].planted);
    const approach=p.faceX*response.vx+p.faceY*response.vy;
    const strong=smooth((approach-1.1)/2.35);
    // A short pass can clear the guard read for just two ticks.
    // Keep the defensive stance through the flight while walking
    // the assignment. A chase or a different action takes over.
    const marking=!init&&tracking&&dt<=.05&&p.team!==s.team&&s.phase===P.Pass&&(s.playDuration??1)<.205&&
      a===A.Walk&&Math.hypot(response.vx,response.vy)<1.5&&!s.stop&&!s.ultimate;
    const guard=marking||response.groundedRead||(a>=A.GuardStance && a<=A.Closeout)||a===A.DenyStance||
      (action==='guard' && !(a>=A.Jog && a<=A.Sprint && approach>1.65));
    tracking=!!guard;
    const drag=dragShot(p,s.owner===p.index&&s.phase===P.Carry&&!s.stop&&!s.ultimate&&!s.oop&&!p.down&&!p.stun);
    const stepShot=a===A.StepBack&&p.actionSpan>=1;
    const retreat=a===A.StepBack||!drag&&(a===A.Crossover_L||a===A.Crossover_R)&&p.actionSpan<.45?stepMotion(s,p,a===A.StepBack&&p.actionSpan<1?priorPose:pose,origin,init,cue,hand):undefined;
    frame.openStep=!!retreat&&a===A.StepBack;
    const euro=a===A.EuroStep,spin=a===A.Spin_CW||a===A.Spin_CCW;
    const shoot=stepShot||euro||(a>=A.ShotGather && a<=A.Dunk_AlleyOop) ||
      (a!==A.StepBack && (action==='release'||action==='dunk'));
    // The pickup clock stops while the receiver cuts. Only the release
    // flag can free the ball. The phase also includes the flight length.
    const serving=s.phase===P.Inbound && s.owner===p.index && a===A.InboundPass;
    const inbound=serving && !(p.actionFlags&F.ReleasePassed);
    const waiting=inbound && s.playDuration!==undefined &&
      p.actionAge+.0001>=p.actionSpan-s.playDuration;
    if(init||!serving||inbound)lastInboundHold=waiting?s.live:-Infinity;
    const pushAge=s.live-lastInboundHold;
    const outletTarget=Number.isFinite(pushAge)?s.players[p.actionPartner]:undefined;
    const outletRange=outletTarget?Math.hypot(outletTarget.x-p.x,outletTarget.y-p.y):Infinity;
    const closeOutlet=outletTarget?smooth((1.45-outletRange)/.75):0;
    const offer=waiting?undefined:shortRestart(s,p,unit,cue);
    // A resting pocket can briefly recover the end of CatchBall on its
    // step to the shot. Wait for an actual push, not the stale phase.
    const pumping=a===A.PumpFake || a===A.TT_Pump || (a===A.ShotGather&&cue?.fake);
    const transfer=intake && s.owner===p.index && p.actionPhase>.69 &&
      (cue?.next===A.Dribble || (s.ballZ-p.z<.45*b.height && s.ballZ-p.z<lastBounce-.008));
    const dribble=!pumping&&!stepShot&&!euro&&(a===A.Dribble || action==='dribble' || action==='cross' || transfer);
    const carryDribble=dribble || a===A.Crossover_L || a===A.Crossover_R;
    const fall=recover(s,p,dt,init,pose,origin),down=fall.down;
    const dunk=s.phase===P.Dunk && s.owner===p.index;
    const dunkTime=s.playElapsed??p.actionAge;
    const beforeLob=dunk && dunkTime<(s.dunkCatch??0);
    const reverseGrip=dunk&&s.ultimate&&s.dunkClip==='UpAndUnder';
    const holding=!s.stop && s.owner===p.index && (s.phase===P.Carry || s.phase===P.Tell ||
      (dunk && !beforeLob && !(p.actionFlags & F.ReleasePassed)));
    const sky=!down&&!fall.active&&runningHook(s,p,unit);
    if(strideEntry&&(!sky||sky.side!==strideEntry.side||p.actionPhase>=.52))strideEntry=undefined;
    if(sky&&!init)hookWrist.copy(priorPose[armJoint(sky.side)+2].rotation);
    const hookPose=sky||postHook(p,holding&&s.phase===P.Carry&&(!s.ultimate||p.ultName==='Skyhook')&&!s.oop);
    if(init)postTurn=createPostTurn();
    const turnaround=postTurn(s,p,priorPose,init||down||fall.active?0:dt,cue?.fadeRelease,origin,ball,unit);
    // A broadcast release cue may guide the arms, but its legacy
    // anticipation curve would replace an already rising live jump.
    const styledFade=movingFade(p)&&!s.ultimate&&!s.oop;
    const bridge=fadeLift(s,p,styledFade?undefined:cue?.fadeRelease,dt,init);
    // On a seek into flight there was no lower held socket to bridge.
    if(!styledFade||!(p.actionFlags&F.ReleasePassed))joinedInFlight=false;
    else if(init)joinedInFlight=true;
    let jump=Math.max(0,hookPose.lift+response.jump+fall.extra+(joinedInFlight?0:bridge))/unit;
    jump=impact.lift(s,p,jump,unit,init);
    const rising=a===A.ShotGather&&p.shotCue===1&&!p.lay&&p.actionSpan>.35&&!s.ultimate&&!s.blocked&&!s.oop;
    if(rising)heldAim=clamp((p.hold-p.actionSpan+.02)/.52);
    else if(init||a!==A.Jumper)heldAim=0;
    // Spend the first live lift sample on the toe. A front-loaded parabola
    // recovers that time on the drive, with zero extra lift at the apex.
    if(rising&&jump>0&&p.hold>.60*p.actionSpan){
      const elapsed=p.hold-.60*p.actionSpan,span=.40*p.actionSpan;
      const t=clamp(elapsed/span),u=clamp((elapsed-1/60)/(span-1/60));
      jump*=u*(2-u+.72*(1-u)**2)/(t*(2-t));
    }

    // Use the fitted rise, including the release bridge. Keep the same
    // airborne arc through a change of action until the shooter lands.
    const excluded=!!(s.ultimate||s.oop||dunk||pumping);
    const extension=betweenRise(p,jump*unit,init,excluded||!!s.stop);
    const riseOffset=fadeRise(p,jump*unit,init,excluded,deflectedPost)??extension?.offset;
    if(init||jump===0||down||s.ultimate||s.oop||dunk||riseOffset!==undefined)shotBoost=0;
    if(riseOffset===undefined&&jump>0&&!down&&!s.ultimate&&!s.oop&&!dunk&&!pumping&&s.owner===p.index&&
       (s.phase===P.Carry||s.phase===P.Shot)){
      if(stepShot&&p.actionPhase>.4)shotBoost=.20;
      else if(euro&&p.actionPhase>.45)shotBoost=.16;
      else if(a===A.Fadeaway)shotBoost=turnaround?0:.20;
      else if(a===A.ShotGather||a===A.Jumper)shotBoost=.16;
    }
    // A blocked jumper can become Idle while still above the court.
    // Follow the actual lift and the shooter's own carried release. The
    // illustrated follow-through can end earlier or be absent altogether.
    const afterSwat=s.phase===P.Loose && s.blocked && s.owner===p.index;
    const stillUp=!down && !p.stun && (!!p.air || p.z>.09 || jump*unit>.22);
    const releasedFade=oneLegFade.recover(s,p,dt,init);
    const block=a===A.Block || a===A.Contest || action==='contest' ||
      (afterSwat ? stillUp&&!releasedFade&&!deflectedPost : action==='block');
    if(reverseGrip&&holding&&p.z>.18)lastReverse=s.live;
    const reverseLift=finish(!!reverseGrip&&holding,dunkTime,p.z,s.dunkApex??0,s.playDuration??0,dt,init)/unit;
    const speed=Math.hypot(response.vx,response.vy),run=smooth((speed-.14)/2.3);
    const pace=clamp(speed/7.4);
    const gaining=!init&&speed>frame.speed*7.4+dt;
    const lag=fadeTravel(s,p,dt,init);
    const x=(p.x+fall.shiftX-lag.x)/unit,z=(p.y+fall.shiftZ-lag.y)/unit;
    const dist=init?0:fall.active||fall.shiftX||fall.shiftZ?fall.travel:Math.hypot(x-origin.x,z-origin.z);
    const pushDX=x-origin.x,pushDZ=z-origin.z;
    origin.set(x,0,z);
    const ordinary=spin&&holding?transferSpin(s,p,cue,init,dt,lastBounce,ball,priorPose,pushDX,pushDZ):undefined;
    if(sphere)ball.copy(sphere);else ball.set(s.ballX,s.ballZ,s.ballY);
    if(holding&&(lag.x||lag.y)){ball.x-=lag.x;ball.z-=lag.y;}
    ball.multiplyScalar(1/unit);
    const local=ball.clone().sub(origin),r=radius/unit;
    const face=Math.atan2(p.faceX,p.faceY);
    const travel=Math.atan2(response.vx,response.vy);
    const shadeDrive=containDrive(s,p,dt,init,!!(jump||down||fall.active||a===A.Block||intake||holding||shoot||pumping||offer));
    const guardLoad=shadeDrive?.stance??(guard?1:0);
    const fresh=!init && s.live-receive<.05;
    const approaching=intake && s.owner!==p.index && (s.phase===P.Pass || s.phase===P.Inbound);
    if(init)chasingPass=false;
    if(approaching&&!fresh){
      chasingPass=speed>1.85 || (speed>1.25 && approach>0);
      receiveBearing=wrap(Math.atan2(local.x,local.z)-travel);
      approachAt=s.live;
    }
    const inStride=chasingPass && (approaching || (holding && s.live-receive<.34 && !shoot));
    const catchTurn=inStride?smooth((s.live-approachAt+.018)/.108)*
      (approaching?1:1-smooth((s.live-receive-.031)/.21)):0;
    const aim=inStride && speed>.45?travel+clamp(wrap(face-travel),-.23,.23)*(1-catchTurn):(shadeDrive?.aim??face);
    const outlet=outletRead(s,p,face,init?face:yaw,cue,holding);
    const receiver=inboundRead(s,p,face,Math.hypot(local.x,local.z)*unit);
    // The feet can still face the sprint lane as the catch closes.
    // Choose the pivot from the receiving shoulder and the locked pass
    // target. The ballhandler's simulation facing is still mid-turn.
    const to=s.players[p.actionPartner];
    if(init||a!==A.PassChest||p.down||p.air||p.stun||s.stop||s.ultimate||s.oop||!to||to.team!==p.team)returnSerial=-1;
    else if(priorMove===A.CatchBall&&holding)returnSerial=p.actionSerial;
    const returning=returnSerial>=0&&p.actionSerial===returnSerial&&p.actionAge<.33;
    const bearing=returning?Math.atan2(to.x-p.x,to.y-p.y):0;
    let turn=wrap((returning?bearing:outlet?.bearing??receiver?.aim??(dunk?relayAim(s,p,aim):aim))-yaw);
    if(returning&&Math.abs(turn)>2.66&&turn*wrap(bearing-base-twist)<0)turn-=Math.sign(turn)*2*Math.PI;
    const openTurn=!holding&&!p.air&&!jump&&!p.stun&&!down&&!s.stop&&!s.ultimate&&s.owner!==p.index&&
      (a<=A.Sprint||a===A.DenyStance||a===A.ScreenUnder||a===A.ScreenOver);
    const spinUp=returning?1.94:openTurn?smooth((Math.abs(turn)-.42)/.64)*smooth((speed-.18)/1.12):0;
    const turnRate=returning?16.8:7.35+5.35*spinUp;
    yaw=init?face:yaw+clamp(turn*ease(22),-dt*turnRate,dt*turnRate);
    const forward=v(Math.sin(yaw),0,Math.cos(yaw)),across=v(forward.z,0,-forward.x);
    const dir=(u:number,y:number,d:number)=>v(0,y).addScaledVector(across,u).addScaledVector(forward,d);
    const idle=idleHandle(s,p,dt,init,local,across,forward);
    const lane=local.x*Math.cos(face)-local.z*Math.sin(face);
    const support=take?.front.ballHand??m?.pose?.ballHand;
    if(init){receive=-Infinity;wing=shooting=false;}
    const distance=Math.hypot(local.x,local.z)*unit;
    const intoPlay=s.phase===P.Inbound;
    // A live strip interrupts the shooting animation before control
    // actually changes. Keep absorbing the gathering ball until the strip.
    const stripped=s.stop?.kind==='rip'&&s.stop.victim===p.index&&s.stop.age<s.stop.hit;
    const receivePass=approaching;
    const until=intake?clamp(Math.round((.412-p.actionPhase)*24.3),1,11):0;
    const meet=receiver?.high?1:receivePass ? (intoPlay&&!inStride?smooth((1.42-distance)/.91):smooth((11-until)/5)) : 0;
    const feeding=holding && (a===A.PassChest || a===A.PassBounce || a===A.PassLob);
    const next=cue?.different;
    const quickLob=intake&&p.actionPhase>.69&&next?.action===A.PassLob;
    const prePass=holding&&!feeding&&(!intake||quickLob)&&!shoot&&next &&
      (next.action===A.PassLob || next.action===A.PassChest || next.action===A.PassBounce)
        ?smooth((.162-next.until)/.152)*smooth((s.ballZ-p.z-.38)/.38):0;
    const lob=a===A.PassLob || prePass>0&&next?.action===A.PassLob;
    const bouncePass=a===A.PassBounce || prePass>0&&next?.action===A.PassBounce;
    if(inbound && (init || !frame.contact || p.actionPhase<.04))inboundSide=lane>0?1:-1;
    const continuing=fresh;
    if(meet>0){
      if(!continuing)approachAt=s.live;
      receive=s.live;
      wing=!intoPlay&&!inStride;
    }
    // A running dunk approach starts the dribble on the actual ownership
    // change. A full-length catch fold would hold through its first low.
    const driveIn=holding&&a===A.Dribble&&s.caller===p.index&&s.phase===P.Carry&&
      !prePass&&!s.ultimate&&!s.oop&&!s.blocked&&!p.crossAge&&!jump&&!down;
    const catchWeight=holding?1-smooth(driveIn?(s.live-receive-.022)/.093:(s.live-receive-.07)/.19):meet;
    const previousContact=!init && frame.contact;
    // Continue the reach for a short tip in stride. Only the hand follows
    // the broken pass. The game owns the ball until contact actually returns.
    if(init||s.phase!==P.Loose||down)looseAt=-Infinity;
    else if(previousContact&&chasingPass&&s.live-receive<.05){
      looseOffset.subVectors(lastTouch,ball);
      looseAt=s.live;
    }
    const tipAge=s.live-looseAt;
    const tipping=tipAge<.104;
    if(tipping)looseGrip.copy(local).addScaledVector(looseOffset,1-smooth(tipAge/.264));
    // A swat can become possession while the action is still Block and
    // the proxy says dribble. Reach before ownership, then tuck the catch.
    const snatch=a===A.ReboundGrab || a===A.Putback || a===A.Block || a===A.Contest;
    const intercepting=s.phase===P.Loose && (snatch || cue?.next===A.ReboundGrab || cue?.next===A.Block);
    // A pass can arrive during a call or a defensive reach, before the
    // action selector emits CatchBall. Start the hands along the incoming
    // line. A player who misses the lane never takes control of the ball.
    const pass=s.phase===P.Pass&&s.owner!==p.index&&!intake?s.players[s.owner]:undefined;
    const invited=pass&&pass.team===p.team&&pass.actionPartner===p.index&&a===A.CallForBall;
    const swiping=pass&&pass.team!==p.team&&p.actionPartner===s.owner&&block;
    const reachPass=invited||swiping?smooth((1.81-distance)/1.04):0;
    if(init)pending=-Infinity;
    if(reachPass>.48)pending=s.live;
    const earlyGrip=holding&&!intake&&s.live-pending<.095;
    const anticipate=receiver?.anticipate??(intercepting?smooth((1.48-distance)/.65)*smooth((local.y-height-12-jump)/16):reachPass);
    if(init || !holding || !snatch)recoverAt=-Infinity;
    if(snatch&&holding&&recoverAt===-Infinity)recoverAt=s.live;
    const boardAge=s.live-recoverAt;
    const board=boardAge<(a===A.Putback?.20:.32);
    // A contested second jump can end directly in a low stationary hold.
    // Let the guide open first as the ball descends past the shoulder.
    if(init||!holding||(a!==A.Block&&a!==A.Idle))foldAt=-Infinity;
    if(board&&a===A.Block){
      foldAt=s.live;
      carried=smooth((boardAge-.106)/.086);
    }
    const reboundHold=carried*(1-smooth((s.live-foldAt-.029)/.07));
    const receiving=meet>0 && (inStride?until<5:intoPlay?distance<1.22:until<8);
    frame.contact=holding || receiving || inbound;
    if(init || (!holding && !shoot && (!meet||!continuing)))hand=(support==='left'||p.actionSide===-1)?1:-1;
    if(meet>0 && !continuing && Math.abs(lane)>4)hand=lane>0?1:-1;
    if(meet>0 && !continuing){
      if(inStride)hand=receiveBearing>=0?1:-1;
      reachSide=hand;
    }
    // A wing catch can turn into a dribble on the opposite side.
    // Bring the ball across the chest as the guide hand releases.
    const acrossCatch=wing&&intake&&holding&&s.phase===P.Carry&&lane*reachSide < -4;
    const foldOff=acrossCatch?smooth((p.actionPhase-.54)/.295):0;
    if(inbound)hand=inboundSide;
    if(holding&&!dunk&&Math.abs(lane)>4 && ((!wing&&!inStride)||catchWeight<.7))hand=lane>0?1:-1;
    if((hookPose.active||euro||a===A.ScoopLayup||a===A.Dunk_AlleyOop)&&p.actionSide&&
       !(p.actionFlags&F.Ultimate))hand=p.actionSide<0?1:-1;
    // The interpolated launch socket can cross the midline while the
    // previous sample still owns the ball. Keep the recorded shot side.
    if(extension&&stepShot&&p.actionSide)hand=p.actionSide<0?1:-1;
    if(ordinary)hand=ordinary.hand;
    if(drag)hand=drag.hand;
    const fadeSide=init?(support==='left'?1:support==='right'?-1:p.actionSide===-1?1:-1):hand;
    const fade=oneLegFade(s,p,fadeSide,dir,jump*unit,dt,init,cue?.fadeRelease,!!(fall.active||down||tipping||stripped),pickup);
    if(fade)hand=fade.hand;
    if(sky){
      hand=sky.side;
      hookSerial=-1;
    }else if(hookPose.active){
      // The live shoulders turn later than the simulation facing.
      // Latch during the pivot, while both hands are still gathering.
      if(init)hookSerial=-1;
      if(hookSerial!==p.actionSerial&&p.actionAge>=.115){
        hookSerial=p.actionSerial;
        hookSide=hand;
        let gap=1.85;
        for(const q of s.players){
          if(q.team===p.team||q.down)continue;
          const d=Math.hypot(q.x-p.x,q.y-p.y);
          if(d>=gap)continue;
          gap=d;
          const clearance=(side:Side)=>{
            const shoulder=pose[armJoint(side)].at;
            return Math.hypot(q.x-(origin.x+shoulder.x)*unit,q.y-(origin.z+shoulder.z)*unit);
          };
          const difference=clearance(1)-clearance(-1);
          hookSide=init||Math.abs(difference)<.025?hand:difference>0?1:-1;
        }
      }
      if(hookSerial===p.actionSerial)hand=hookSide;
    }else hookSerial=-1;
    if(turnaround)hand=turnaround.hand(hand);
    if(init||shoot||holding)scoringHand=hand;
    if(cheering(a))hand=scoringHand;
    if(init)lastSend=-Infinity;
    if(feeding){
      if(s.live-lastSend>.04)sendSide=hand;
      else hand=sendSide;
      lastSend=s.live;
    }
    const sendAge=s.live-lastSend;
    const throwOut=!holding&&a===A.PassLob
      ?1-smooth((sendAge-.064)/.15):0;
    // The low right-to-left wrap is still a one-hand carry. Pick it
    // up with the guide as it returns above the near thigh.
    const takeoff=s.dunkTakeoff??1.95;
    const twoUp=reverseGrip&&(dunkTime>takeoff-.21 || s.ballZ-p.z>1.22);
    const around=reverseGrip?reverseRead(dunkTime,takeoff,Math.atan2(lane,local.dot(forward)),Math.sign(p.faceX)):undefined;
    if(reverseGrip&&!twoUp&&Math.abs(lane)>5)hand=lane>0?1:-1;
    press=mix(press,reverseGrip?smooth((dunkTime-(s.playDuration??0)+.14)/.12):0,ease(reverseGrip?55:27));
    const gathering=a===A.ShotGather;
    const scoop=a===A.ScoopLayup;
    const lifting=scoop||a===A.Floater||a===A.HookShot||a===A.Layup_L||a===A.Layup_R;
    const receiveLow=holding&&lifting&&p.actionAge<(a===A.HookShot?.375:.199);
    const dunkLoad=gathering && p.shotCue===0 && !p.lay;
    const peel=sky?smooth((p.actionPhase-.10)/.15):
      a===A.Putback?smooth((p.actionPhase-.265)/.095):euro?smooth((p.actionPhase-.64)/.08):hookPose.active?smooth((p.actionAge-.295)/.075):stepShot?smooth((p.actionPhase-.481)/.085):
      gathering&&!dunkLoad?smooth((p.actionPhase-.69)/.23):0;
    const postGather=a===A.PostDropStep&&p.actionPhase<.90;
    const sharing=board||postGather||feeding||prePass>.42||pumping||twoUp?true:dunk?!!(p.actionFlags&F.TwoHanded)||
      dunkTime<(s.dunkClip==='Dunk_A'&&a===A.Dunk_OneHand&&!(p.actionFlags&(F.Ultimate|F.Signature))&&!s.ultimate?.45:.092):
      (!transfer && (intake || catchWeight>.18)) || (inbound && (waiting || p.actionPhase>.10)) ||
      (!dribble && peel<1 && (!!(p.actionFlags&F.TwoHanded) ||
      support==='both' || gathering || hookPose.active || euro || stepShot || a===A.Putback || (!shoot && Math.abs(lane)<6)));
    const faceSwing=catchSwing(p,wing?reachSide:hand,s.live,init,!!(holding&&s.phase===P.Carry&&!down&&!jump&&
      !p.air&&!p.stun&&!s.ultimate&&!s.oop&&!prePass&&!stripped));
    const both=drag?drag.both:!!faceSwing||sharing&&(!ordinary||ordinary.f<3.15);
    // As the stride grows the contact part of the cycle shortens. A fixed
    // half-stride would drag the ankle eighty units behind a fast athlete.
    const travelAngle=wrap(travel-yaw);
    // A lateral cut needs a shorter stance than a forward sprint. Keep
    // the same stride clock and lift the inside foot before the full split.
    const cross=smooth((Math.abs(Math.sin(travelAngle))-.32)/.6);
    // Shorter contacts when covering or taking on a defender. Advance
    // the distance clock continuously across run and dribble changes.
    const floorAction=!p.air&&!jump&&!p.stun&&!down&&!inStride&&!s.stop&&!s.ultimate&&
      (a>=A.Walk&&a<=A.Dribble||a>=A.GuardStance&&a<=A.Closeout||a===A.BallProtect);
    let nearest=2.2;
    if(floorAction&&speed>.21&&(speed<4.6||p.sprinting)){
      for(const q of s.players)if(q.team!==p.team)
        nearest=Math.min(nearest,Math.hypot(q.x-p.x,q.y-p.y));
    }
    const crowded=1-smooth((nearest-1.1)/1.1);
    const cadence=floorAction?Math.max(.087*smooth((speed-1.9)/1.36)*(1-smooth((speed-4.1)/1.9)),
      .26*crowded*smooth((speed-.21)/1.04)*(1-smooth((speed-2.5)/2.1))):0;
    // Use shorter steps out of the plant. Lengthen them by distance
    // travelled, leaving the upper-body dribble clock untouched.
    const routeRun=a===A.Cut||a===A.CallForBall||a===A.ScreenRoll||a===A.ScreenPop;
    const scramble=a===A.Contest||a===A.DenyStance||a===A.Closeout||a===A.ScreenOver||a===A.ScreenUnder||a===A.DefenderRecover;
    const pursuitRun=(routeRun||scramble)&&!holding&&!p.air&&!p.z&&!jump&&!p.stun&&!down&&
      !inStride&&!s.stop&&!s.ultimate&&!s.oop&&!s.blocked&&s.owner!==p.index;
    // On a run out of a route, speed up the authored cycle as well.
    // The lower-body pass can then hand back the same swinging leg.
    const runningLane=pursuitRun&&(routeRun||a===A.DefenderRecover);
    const launching=runningLane||floorAction&&a>=A.Walk&&a<=A.Sprint&&p.sprinting&&!guard;
    const mode=strideMode(a,(a===A.CatchBall||!holding&&s.owner!==p.index&&(floorAction||runningLane))&&
      !s.freeze&&!s.paused&&!p.z&&!s.oop&&!s.blocked&&!s.stop&&!p.stun&&!down&&!p.air&&!s.ultimate,runningLane,guard,p.actionPartner);
    const {phase,span,duty,sprint:sprintShape,arms:armDrive}=strideClock(mode,launching,Math.cos(travelAngle),
      speed,dist,cadence,cross,dt,init,m?.runPhase??0);
    const stride=Math.cos(phase+(.5-duty)*Math.PI);
    const air=smooth(jump/9);
    const gait=[strideKey((phase/tau+1.5)%1),strideKey((phase/tau+1)%1)];
    const pushHeight=local.y*unit-p.z;
    if(init || !previousContact)bounceSpeed=0;
    else if(Math.abs(pushHeight-lastBounce)>.001)bounceSpeed=(pushHeight-lastBounce)/dt;
    lastBounce=pushHeight;
    const push=pushKey(pushHeight,bounceSpeed);
    const pressure=smooth((4.3-distance)/3.1);
    const chase=mix(1,smooth((speed-1.5)/2.55)*(1-.67*pressure),guardLoad);
    const stepWeight=inStride?1:1-catchWeight;
    const drive=(inStride?run:strong)*(1-air)*mix(.18,1,chase)*stepWeight;
    const running=run*(1-air)*stepWeight*mix(.46,1,chase);
    // Read the ball independently of the assigned cutter.
    if(init){highOwner=-1;highRead=0;blockRead=0;coverage=paintRead=0;}
    const handler=s.players[s.owner];
    const carrying=s.phase===P.Carry;
    const depth=handler?s.courtLen*.5-(handler.team?-handler.x:handler.x):Infinity;
    const inside=handler&&depth>=0&&depth<=4.6&&Math.abs(handler.y)<=2.35;
    const intent=p.defenseCue;
    const dribbleCue=intent==='wide'||intent==='help';
    const ordinaryDefence=a===A.Idle||a===A.Walk||a===A.Jog||(inside||dribbleCue)&&carrying&&(a===A.Run||a===A.Sprint)||
      a>=A.GuardStance&&a<=A.Contest||a===A.DenyStance;
    const reading=ordinaryDefence&&p.team!==s.team&&!holding&&!jump&&!p.air&&!p.reach&&!p.stun&&
      !down&&!fall.active&&!s.stop&&!s.ultimate&&!intake&&!tipping&&!intercepting&&
      !accent.brace&&!postGuardCue(s,p)&&(carrying||s.phase===P.Pass||s.phase===P.Shot);
    const range=carrying&&handler?Math.min(distance,Math.hypot(handler.x-p.x,handler.y-p.y)+.22):distance;
    // Ease the live selection through the existing distance blend. Uncued tapes
    // retain their continuous range read, including its close-in response.
    const targetRange=dribbleCue?(intent==='wide'?1.8:3.35):range;
    helpDistance=init?targetRange:mix(helpDistance,targetRange,ease(22));
    const far=smooth(((dribbleCue?helpDistance:Math.min(range+.34,helpDistance))-1.8)/1.55);
    const perimeter=handler?smooth((Math.hypot((handler.team?-1:1)*(s.courtLen*.5-s.rimInset)-handler.x,handler.y)-2.8)/1.8):0;

    // A catch still has its dribble. Only the spent pickup carries both flags.
    const dead=handler&&(handler.actionId===A.PumpFake||
      (handler.actionId===A.TT_Hold&&(handler.actionFlags&F.ContactActive)&&(handler.actionFlags&F.TwoHanded)));
    const shotRead=handler&&(handler.actionId===A.ShotGather||handler.shotCue===1||s.phase===P.Shot);
    const threat=handler&&handler.team!==p.team&&(dead||shotRead);
    const close=handler?1-smooth((Math.hypot(handler.x-p.x,handler.y-p.y)-1.52)/.97):0;
    const protecting=handler?.actionId===A.BallProtect;
    const eligible=reading&&(!p.palm||threat||handler?.actionId===A.Dribble)&&(!protecting||far>0);
    const special=cue?.next===A.ScreenHit||cue?.next===A.Stun||cue?.next===A.CatchBall||
      cue?.next===A.ScreenOver||cue?.next===A.ScreenUnder||cue?.next===A.Swipe;
    const available=special?smooth(((cue?.until??1)-.05)/.14):1;
    // Only the closest available defender shows both hands. A catch
    // with a live dribble remains a low guard, even inside the lane.
    const paintGather=inside&&carrying&&(dead||shotRead||handler.shotCue===2||
      handler.actionId===A.TT_Pump||handler.actionId===A.EuroStep||
      handler.actionId>=A.Layup_L&&handler.actionId<=A.HookShot);
    // Keep the primary through small changes in separation while a helper
    // rotates. A hit or airborne reaction yields at once.
    const prior=!init&&paintOwner===s.owner?paintGuard:-1;
    paintOwner=s.owner;
    paintGuard=-1;
    let bestGap=2.49;
    if(intent===undefined&&paintGather)for(const q of s.players){
      if(q.team===s.team||q.air||q.stun||q.down||q.reach||
        !(q.actionId<=A.Sprint||q.actionId>=A.GuardStance&&q.actionId<=A.Contest||
          q.actionId===A.DenyStance)||postGuardCue(s,q))continue;
      const other=Math.hypot(handler.x-q.x,handler.y-q.y);
      const score=other-(q.index===prior?.26:0);
      if(other<2.49&&score<bestGap){paintGuard=q.index;bestGap=score;}
    }
    const show=reading&&(intent===undefined?paintGuard===p.index:intent==='vertical'&&carrying);
    const alert=!inside&&eligible&&threat&&close>0&&(p.actionPartner===s.owner||close>.64)&&
      (perimeter>0||highOwner===s.owner);
    if((alert||show)&&highOwner!==s.owner){
      highSide=Math.abs(lane*unit)>.08?(lane>0?1:-1):handler.actionSide>0?1:-1;
      highOwner=s.owner;
    }
    highRead=clamp(highRead+(alert?1:-1)*(init?1:dt*5.5));
    // A prepared defender can already be showing both hands before
    // the primary changes. Carry that reach through the contest handoff.
    if((a===A.Jog||a===A.Run||a===A.Sprint)&&show&&intent==='vertical'&&!init&&!paintRead){
      const height=Math.min(arms[0].target.y,arms[1].target.y);
      paintRead=smooth(height/(armLength+foreLength));
    }
    paintRead=clamp(paintRead+(show?1:-1)*(init?1:dt*5.5));
    const movingCheck=intent==='vertical'&&show&&(a===A.Run||a===A.Sprint);
    // Carry the existing paint lift through a jog and into the running swing.
    runCheck=a===A.Jog&&show&&intent==='vertical'?paintRead:
      init||intent===undefined||!(a===A.Run||a===A.Sprint)?0:
      mix(runCheck,movingCheck?paintRead:Math.min(runCheck,paintRead),ease(19));
    if(runCheck<.001)runCheck=0;
    if(!highRead&&!paintRead)highOwner=-1;
    const vertical=smooth(paintRead)*(reading||a===A.Block&&!s.ultimate&&!s.oop&&
      !(p.actionFlags&F.Poster)&&p.actionPartner===s.owner?1:0);
    // Only the engine's accepted block can take over the raised shoulder.
    if(a!==A.Block||s.blocked||s.ultimate||s.oop||(p.actionFlags&F.Poster)||!shotRead)blockRead=0;
    else if(previousGuard!==A.Block&&highOwner>=0&&highOwner===s.owner)blockRead=smooth(highRead);
    if(blockRead)response.side=highSide;
    const liftRead=blockRead?blockRead*(1-smooth(p.actionPhase/.33)):
      eligible?smooth(highRead)*close*available:0;
    const liveDribble=carrying&&handler?.actionId===A.Dribble;
    // A nearby dribbler can pass behind the defender's actual assignment.
    // Keep the arm in that passing lane and let the other arm run. The
    // distance hint must never repaint this as two-handed ball pressure.
    const denyingOther=liveDribble&&a===A.DenyStance&&p.actionPartner>=0&&p.actionPartner!==s.owner;
    const baseRead=eligible&&(dribbleCue||guard||a===A.Contest||a===A.Idle||a===A.Walk)&&
      !denyingOther&&!(intent==='none'&&liveDribble);
    coverage=mix(coverage,baseRead?1:0,ease(19));
    const liveGuard=baseRead&&handler?.actionId===A.Dribble;
    const pursuit=smooth((speed-1.6)/1.65);
    const contain=baseRead?coverage*available*(liveGuard?1:1-pursuit):0;
    const helpLoad=contain*far;
    const denyWidth=contain*(1-far)*(handler?.actionId===A.Dribble?1:perimeter)*(carrying&&!protecting?1:0);
    accent.sample(s,ordinary?.actor??p,cue,response,hand,holding,both,!!(meet||anticipate||intake||earlyGrip||tipping),
      prePass,sendAge,sendSide,feet[1].planted,feet[0].planted,phase,pushHeight,travelAngle,dt,init,frame.openStep);
    const freeMove=readOpen(s,p,accent.side,accent.weight,feet[1].planted,feet[0].planted,
      holding||intake||(both&&a!==A.Cut)||!!earlyGrip||!!tipping||!!meet,init);
    const gesture=freeMove??accent;
    // When the catch is turning into the pressing arm, let its shoulder
    // finish loading after the guide peels. Keep counterturns immediate.
    const settleSpin=ordinary&&sharing&&hand*turn>0&&ordinary.f<=4.4;
    const bounce=holding && carryDribble && !both && !shoot && !settleSpin?1:0;
    const strokeCue=!init&&dist>0&&a===A.Dribble&&bounce&&!p.crossAge&&!prePass&&!intake&&
      !stripped&&!earlyGrip&&!tipping&&!meet&&!catchWeight&&!p.air&&!s.stop&&!s.ultimate&&s.phase===P.Carry
      ?openStroke(s.players,p,hand,dist*unit/dt,(pushDX*forward.x+pushDZ*forward.z)/dist,
        travelAngle,lane*unit,pushHeight,bounceSpeed,cue?.different?.until??1,phase,accent.weight):undefined;
    const movingBall=!!bounce&&a===A.Dribble&&!p.crossAge&&!prePass&&!intake&&
      !stripped&&!earlyGrip&&!tipping&&!meet&&!catchWeight&&!p.air&&!s.stop&&!s.ultimate&&
      !down&&jump<.2&&s.phase===P.Carry;
    const carrySpeed=init?0:dist*unit/dt;
    const carryLine=wrap(face-travel);
    const pocketTurn=highPocket(movingBall&&!init&&carrySpeed>2.2&&pushHeight>.76&&
      Math.abs(carryLine)<1.1&&Math.abs(lane)*unit>.20&&
      s.players.every(q=>q.index===p.index||Math.hypot(q.x-p.x,q.y-p.y)>1.5),
      dt,hand,face,pushHeight,carryLine);
    const openCarry=(movingBall||!!prePass&&holding&&a===A.Dribble&&!down&&jump<.2)&&!guard&&!board&&!block&&!fall.active&&!s.oop&&
      !s.blocked;
    let strideSpace=2;
    if(openCarry)for(const q of s.players)if(q.index!==p.index)
      strideSpace=Math.min(strideSpace,Math.hypot(q.x-p.x,q.y-p.y));
    // The change of hand needs its own leading foot through the low.
    // Fade the open-floor gait when checking a stride under pressure.
    if(p.pose==='Carry_Split'||p.pose==='Carry_BackSplit')
      strideSpace=Math.min(strideSpace,.91+.63*smooth((carrySpeed-3.05)/1.8));
    const runningStep=carrySwing(origin,phase,yaw,dt,init,openCarry,cue?.different?.until??1,strideSpace);
    const pump=running*mix(.68,1,strong);
    const reachDrive=push.reach*bounce;
    const load=init?0:clamp((feet[1].at.dot(forward)-feet[0].at.dot(forward))/32,-1,1);
    const lateralStep=run*Math.sin(travelAngle);
    const keyTurn=gait[1].turn;
    const swivel=(keyTurn*1.22+.11*load)*pump;
    const defence=guard||block?pressureTurn(lateralStep,pressure,
      Math.tanh(local.dot(across)/41),keyTurn*run*2.3,Math.abs(load))*(1-.9*chase):0;
    let approachFoot=-1,approachBeat=0;
    const plant=inStride||cheering(a)||response.moving?undefined:take?.front;
    const landing=shoot && !holding?(1-smooth(Math.abs(p.actionAge-.51)/.17))*(sky?sky.landingWeight:1):0;
    // A quiet stance can yield after the shot unlocks. Drop that bias
    // immediately on a new move and let the usual height filter take over.
    if(sky)hookLoad=sky.recovery;
    else if(init||dt>.05||jump||p.air||down||p.stun||holding||s.stop||s.ultimate||s.blocked||
            (a!==A.Idle&&a!==A.BoxPinned))hookLoad=0;
    const targetHeight=(down?fall.level:shadeDrive?mix(50.6,43.2,guardLoad):guard?45.2:plant?clamp(-plant.hip+9,35,52):dribble?46.8:50.6)-landing*7-hookLoad*(sky?sky.transfer:1);
    if(!sky&&hookLoad)hookLoad=hookLoad<.001?0:hookLoad*Math.exp(-dt*13);
    const brace=action==='guard'&&!guard&&a===A.Jog&&!holding&&!down&&!jump&&!p.air&&!p.stun?
      smooth((2.65-approach)/1.03)*.81:0;
    height=mix(height,mix(mix(targetHeight,45.2,brace)+run*(1.6*Math.cos(2*phase)-1),
      gait[1].pelvis-(dribble?2.6:0),drive)-reachDrive*1.8,ease(24));
    lean=mix(lean,mix((shadeDrive?mix(.12,.34,guardLoad):guard?.32:dribble?.29:.12)+run*.19*Math.cos(travelAngle)+
      .085*reachDrive+.032*pump*Math.sin(2*phase)-air*.14,-1.36,fall.back)+fall.push,ease(19));
    const control=plant?clamp(-plant.lean,-.25,.25)*(1-pump):0;
    const coil=spin?0:handleTurn(hand,push.reach,a===A.BallProtect?1:0,drive)*bounce*(retreat?.coil??1);
    const holdTurn=holding && !bounce && !shoot && !intake && !feeding?
      hand*clamp((Math.abs(lane)-3)/21)*.36:0;
    const passTurn=feeding?hand*(.26-.48*smooth(p.actionPhase/.15)):0;
    const target=s.players[p.actionPartner]??s.players[s.owner];
    const marked=(guard||block)&&target&&target.team!==p.team;
    // The simulation can keep the prior clock through a reassignment.
    const sweepRate=init||dt<=0?0:Math.abs(wrap(yaw-guardHeading))/dt;
    guardHeading=yaw;
    guardAge=init?1:previousGuard!==a?0:guardAge+dt;
    // Ease the first bend when a lateral reach returns to a walk.
    const leaving=previousGuard>=A.GuardStance&&previousGuard<=A.GuardShuffleR;
    const folding=a===A.Walk||a===A.Idle||a===A.DenyStance;
    foldAge=init||!folding?1:leaving?0:foldAge+dt;
    previousGuard=a;
    const dx=marked?target.x+.055*target.vx-p.x:0;
    const dz=marked?target.y+.055*target.vy-p.y:0;
    const reaction=marked?1-smooth((Math.hypot(dx,dz)-1.7)/2.1):0;
    let angle=wrap(Math.atan2(dx,dz)-yaw);
    if(!init && Math.abs(angle)>2.64 && Math.abs(markBearing)>.8)angle=Math.sign(markBearing)*Math.abs(angle);
    markBearing=mix(markBearing,clamp(angle,-1.72,1.72)*reaction,ease(24));
    const planted=feet.some(f=>f.planted);
    const pivotWeight=init?1:(planted||p.planted)?.87:.07;
    pivot=mix(pivot,markBearing*smooth((Math.abs(markBearing)-.35)/.96),ease(11*pivotWeight));
    const readThreat=clamp(.63*markBearing-.32*pivot,-.65,.65);
    const readPass=clamp(receiveBearing*.58,-.66,.66);
    const winding=mix(swivel*(1-.17*bounce)+defence+coil+holdTurn+passTurn+control+
      readThreat,readPass,catchTurn);
    const cast=returning?clamp(turn,-.56,.56):outlet?mix(winding,outlet.wind,outlet.pull):winding;
    twist=mix(twist,clamp(around?.wind??cast,-.57,.57),ease(33));
    roll=mix(roll,clamp((plant?.tilt??0)*.42+.097*stride*run-hand*.078*reachDrive,-.25,.25),ease(23));
    const hipYaw=yaw+hand*hookPose.turn+(retreat?.turn??0)+clamp(lateralStep*.91,-.75,.75)*(guard?.32:.81)+
      .39*pivot*(guard||block?1:0);
    const hipRate=returning?17.2:8+5.91*spinUp;
    base=init?hipYaw:base+clamp(wrap(hipYaw-base)*ease(returning?78:28),-dt*hipRate,dt*hipRate);
    // Keep the clock through the end of recovery even after the pose fades out.
    if(init||spinSerial!==p.actionSerial||a!==A.ScoopLayup||s.owner!==p.index||
       s.stop||s.blocked||p.down||p.stun||s.ultimate||s.oop)lastSpinHold=-Infinity;
    if(a===A.ScoopLayup&&s.phase===P.Shot&&!Number.isFinite(lastSpinHold))lastSpinHold=s.live;
    spinSerial=p.actionSerial;
    const wrap39=!down&&!fall.active&&!tipping&&!earlyGrip&&!meet&&
      spinLayup(s,p,hand,jump,s.live-lastSpinHold);
    if(!wrap39)spinPlant.clear();
    if(wrap39&&holding)lastSpinHold=s.live;
    const hipTurn=base-(.32+.13*sprintShape)*swivel-.14*(coil+defence);
    const pelvis=yawPitch(hipTurn,lean*.3,-roll*.27);
    if(wrap39)pelvis.slerp(yawPitch(base+wrap39.belt,.06),wrap39.weight);
    const lateralAxis=v(Math.cos(base),0,-Math.sin(base));
    const chestOffset=clamp(.48*wrap(yaw-base),-.28,.28);
    room=mix(room,outletRoom(s,p),ease(21));
    const hesitationLoad28=a===A.Hesitation && bounce && !prePass && !down && !jump &&
      !s.stop && !s.ultimate && !stripped && !tipping && !intake && !meet && !p.air &&
      s.phase===P.Carry && !(p.actionFlags&F.ContactActive) && hand*lane*unit>.08
      ? hesitation28(s.live,p.actionSerial,p.actionPhase,hand,pushHeight,bounceSpeed,
        planted,init||dt<=0?0:dist*unit/dt,turn,init,p,s) : undefined;
    // Keep the keyed shoulder lean independent of the support and gaze.
    const ribYaw=base+hand*hookPose.twist+(retreat?.twist??0)+chestOffset+clamp(twist+gesture.twist,-.69,.69),ribPitch=hookPose.pitch+(retreat?.pitch??0)+mix(lean,-.065,room)+gesture.pitch+helpLoad*Math.max(0,.40-lean-gesture.pitch),ribRoll=hand*hookPose.roll+(retreat?.roll??0)+clamp(roll+gesture.roll,-.39,.39);
    const power=postPower(s,p,dt,init);
    // After a point-blank lob, give the receiver room to bring it down
    // past the inbounder's face without stepping off the planted feet.
    const give=outletRange<1.1 ? .32*smooth((1.1-outletRange)/.35)*smooth((pushAge-.12)/.18) : 0;
    inboundLean=init?0:mix(inboundLean,give,ease(give?22:12));
    const chest=yawPitch(ribYaw+power.turn+(dunk?relayTurn(s,p,hand):0),ribPitch+power.pitch-inboundLean,ribRoll+power.roll);
    const followPlay=marked?markBearing:holding?0:wrap(Math.atan2(local.x,local.z)-yaw);
    // A runner loses sight of a dribbler directly behind them. Ease back
    // to the travel line instead of snapping from one shoulder to the other.
    const offBall=s.phase===P.Carry&&!holding&&s.owner!==p.index&&a<=A.Closeout&&
      !s.stop&&!s.oop&&!s.ultimate&&!p.down&&!p.stun&&p.pose==='None';
    const visible=offBall&&!marked?1-smooth((Math.abs(followPlay)-1.65)/1.3):1;
    const glance=clamp(mix(followPlay*visible,receiveBearing,catchTurn),-1.49,1.49);
    const scan=returning?clamp(turn,-1.2,1.2):outlet?mix(glance,outlet.eyes,outlet.pull):glance;
    look=mix(look,around?.eyes??scan,ease(15));
    const glanceY=clamp(Math.atan2(local.y-jump-height-34,Math.hypot(local.x,local.z)),-.28,.34);
    const eyes=yaw+.72*look;
    const glanceLead=freeMove?freeMove.gaze*clamp(wrap(Math.atan2(local.x,local.z)-eyes),-.52,.52):0;
    const gaze=yawPitch(eyes+glanceLead+(ordinary?.eyes??0),mix(holding?(shoot?-.19:.035):-glanceY*.78,-.98,fall.eyes),.24*roll);
    const hip=dir(1.1*run*stride,0,mix(-lean*4.2,-5,fall.seat));
    let hipTop=height+jump-hookPose.sink;
    // X03 closeout and X07 cutoff: reach ahead on descent, then yield
    // over the tread. The action can change to Idle on the contact tick.
    if(init||dt>.05||down||p.stun||holding||s.ultimate||s.oop||s.stop||
       (a!==A.Block&&(p.z>0||p.air))||(p.actionFlags&(F.Poster|F.Ultimate))){
      blockTravel.set(0,0,0);
      blockSettle=Infinity;
    }
    if(a===A.Block&&p.z>0&&p.actionPhase>.5&&!s.ultimate&&!s.oop&&!s.stop&&
       !(p.actionFlags&(F.Poster|F.Ultimate))&&!down&&!p.stun&&!holding){
      blockTravel.set(p.vx,0,p.vy).clampLength(0,1);
      blockSettle=0;
    }else if(!p.z)blockSettle+=dt;
    const brakeWeight=blockSettle<.18 ? (p.z>0?smooth((p.actionPhase-.57)/.37):
      1-smooth((blockSettle-.07)/.11)):0;
    const brakeSpeed=blockTravel.length();
    if(brakeWeight&&blockSettle>0)
      hipTop-=4*brakeSpeed*brakeWeight*smooth(blockSettle/.065);
    if(strideEntry)hipTop-=strideEntry.load(hipTop,p.actionPhase);
    hip.addScaledVector(forward,power.depth).addScaledVector(across,power.lateral);
    if(fade){
      hip.addScaledVector(across,fade.shift);
      hipTop-=fade.drop;
      chest.multiply(yawPitch(0,fade.pitch));
    }else if(pickup?.waiting){
      chest.multiply(yawPitch(0,.08*pickup.load));
    }
    hipTop-=power.drop;
    if(turnaround){
      const {plant,load,drop,twist,look,lean}=turnaround;
      hipTop=turnaround.seat(hipTop-drop);
      hip.addScaledVector(turnaround.support,.39*load).addScaledVector(forward,-2*load-3*lean);
      chest.multiply(yawPitch(twist,.13*load-.08*lean,-plant*.07*load));
      gaze.multiply(yawPitch(look,-.06*load));
    }
    if(retreat)hipTop+=retreat.hip(hip);
    if(extension)hipTop+=5.15*extension.push+1.8*extension.heel-5*extension.absorb;
    if(wrap39){
      hip.addScaledVector(lateralAxis,spinPlant.support(hand)*2.6*wrap39.load);
      hipTop-=4.1*wrap39.load+wrap39.absorb;
    }
    const split=euroRange(s,p,hand,across,forward,origin,jump,init,init?0:euroEntry.braking(s,p));
    if(split){
      hipTop+=split.load(hip);
      pelvis.slerp(yawPitch(yaw,lean*.3,-roll*.27),split.square);
    }
    if(ordinary)hipTop-=ordinary.drop;
    if(hesitationLoad28)hipTop=mix(hipTop,hesitationLoad28.hip,hesitationLoad28.weight);
    const slow=slowCut(s,p,hand,speed,init,dt,!!bounce&&!prePass&&!down&&!jump&&!earlyGrip&&!intake&&!tipping&&!meet&&!catchWeight&&!stripped,across,forward,feet);
    const walkSplit=slow&&'exitSide' in slow&&slow.automatic?slow.exitSide:0;
    // Idle and walking transfers share the ordinary dribble action.
    frame.throughLegs=!!walkSplit||!!idle?.w||p.pose==='Carry_Split'||p.pose==='Carry_BackSplit'||
      !!p.pose?.startsWith('OB_Between_');
    // A pressure split adds compression and lean after the regular gait
    // filter. Keep that load until the stepping leg can accept the turn.
    const enteringStride=a===A.PostBackDown&&priorMove===A.Dribble&&sides.every(side=>{
      const foot=priorPose[legJoint(side)+2];
      const pitch=-Math.asin(clamp(v(0,0,1).applyQuaternion(foot.rotation).y,-1,1));
      return foot.at.y>soleHeight(pitch)+1;
    });
    let receivingLoad=0;
    const receivePost=!init&&dt>=0&&dt<=.05&&holding&&a===A.PostBackDown&&s.phase===P.Carry&&
      !down&&!jump&&!p.air&&!p.z&&!p.stun&&!s.stop&&!s.freeze&&!s.paused&&!s.oop&&!s.ultimate&&!s.blocked;
    let postMark:Vector3|undefined;
    if(receivePost&&(enteringStride||flightStep&&postAge<.13)){
      for(const other of s.players){
        if(other.team===p.team||other.down)continue;
        const gap=v(other.x-p.x,0,other.y-p.y);
        if(gap.length()<(postMark?.length()??.95))postMark=gap;
      }
    }
    // Only a contested stop interrupts the running stride. Do not
    // redirect a free approach when a defender closes later.
    flightStep=receivePost&&(enteringStride?!!postMark:flightStep);
    // The finished dribble may have changed the reach after arm IK.
    // Start each new shoulder-relative target at the displayed wrist.
    if(receivePost&&priorMove===A.Dribble){
      for(const side of sides){
        const i=side>0?1:0,j=armJoint(side);
        arms[i].target.subVectors(priorPose[j+2].at,priorPose[j].at);
      }
    }
    if(slow&&a===A.Dribble&&holding&&!init&&s.phase===P.Carry&&!s.stop&&!s.paused&&!s.freeze)postAge=0;
    else if(!receivePost)postAge=Infinity;
    else if(enteringStride&&flightStep&&postAge!==0){
      postAge=0;
      leanOut.setScalar(0);
      const turn=new Euler().setFromQuaternion(priorPose[Joint.Chest].rotation,'YXZ');
      turnOut.set(wrap(turn.y-ribYaw-power.turn),turn.x-ribPitch-power.pitch,wrap(turn.z-ribRoll-power.roll));
    }
    // Backdown reaches peak load at phase .32 of a .60 second beat.
    // The low redirect already has support and can unwind sooner.
    if(receivePost&&postAge<.192){
      if(!postAge)postLoad=priorPose[Joint.Hip].at.y;
      postAge+=dt;
      const unload=flightStep?.192:.10;
      const load=1-smooth(postAge/unload);
      const unwind=flightStep?1-smooth(postAge/.11):load;
      receivingLoad=(hipTop-postLoad)*load;
      hipTop-=receivingLoad;
      hip.addScaledVector(leanOut,1-smooth(postAge/.087));
      chest.copy(yawPitch(ribYaw+power.turn+turnOut.x*unwind,ribPitch+power.pitch+turnOut.y*unwind,ribRoll+power.roll+turnOut.z*unwind));
    }
    if(slow){
      leanOut.copy(hip);
      hipTop+=slow.load(hip);
      leanOut.subVectors(hip,leanOut);
      returnAge=slow.redirect&&a===A.Dribble?0:1;
      // Carry the load from a caught high dribble. A free ball can
      // already be on its way to the opposite hand or out of reach.
      shieldAge=p.actionFlags&F.ContactActive?returnAge:1;
      turnOut.set(slow.yaw,slow.pitch,slow.roll);
      chest.copy(yawPitch(ribYaw+slow.yaw,ribPitch+slow.pitch,ribRoll+slow.roll));
    }else if(!init&&shieldAge<.124&&dt<=.05&&a===A.BallProtect&&!p.actionFlags&&
             holding&&s.phase===P.Carry&&!s.stop&&!s.freeze&&!s.paused&&!jump&&!down&&!p.air&&!p.stun){
      // On a soft check the feet brake first. Keep the outside lean
      // through the plant, then bring the shoulders back over the feet.
      returnAge=1;
      shieldAge+=dt;
      const w=1-smooth(shieldAge/.124);
      hip.addScaledVector(leanOut,w);
      chest.copy(yawPitch(ribYaw+turnOut.x*w,ribPitch+turnOut.y*w,ribRoll+turnOut.z*w));
    }else if(!init&&returnAge<.067&&dt<=.05&&!jump&&!down&&!p.air&&!p.stun&&
             (a===A.Crossover_L||a===A.Crossover_R)&&holding&&s.phase===P.Carry&&
             !s.stop&&!s.freeze&&!s.paused){
      // Finish shifting off the check over the first few live frames.
      // The new move takes the hand and direction immediately.
      shieldAge=1;
      returnAge+=dt;
      hip.addScaledVector(leanOut,Math.max(0,1-returnAge/.067));
    }else returnAge=shieldAge=1;
    if(idle){
      const {side,w}=idle;
      hip.addScaledVector(across,side*5*w);
      hipTop-=(6-1.5*Math.abs(side))*w;
      chest.copy(yawPitch(ribYaw+.12*side*w,ribPitch+.12*w,ribRoll-.065*side*w));
    }
    const driving=attackStep(carrySpeed,yaw,dt,init,movingBall&&openCarry&&!slow&&!ordinary);
    const crossing=crossStride(p,movingBall,!drag&&!!bounce&&!prePass&&!jump&&!down&&!intake&&!stripped&&
      s.phase===P.Carry&&!s.stop&&!s.ultimate&&!p.actionFlags,dt,init);
    // A slow redirect can replace the first drive on the very next
    // sample. Carry the existing bend into the new weight shift.
    if(driving){compression=driving.drop;unload=0;}
    else if(movingBall&&slow&&!init&&unload<duration){
      if(unload===0)duration=mix(.130,0.221,smooth((.1-Math.cos(travelAngle))/.85));
      unload+=dt;
      hipTop-=compression*(1-smooth(unload/duration));
    }else unload=1;
    if(driving){
      hipTop-=driving.drop;
      if(driving.pitch)chest.copy(yawPitch(ribYaw,ribPitch+driving.pitch,ribRoll));
    }
    if(crossing?.pitch){
      hipTop-=crossing.drop;
      chest.copy(yawPitch(ribYaw,ribPitch+crossing.pitch,ribRoll));
    }
    const brakeLoad=brakeStep.load(speed,travel,dt,!!(!init&&openCarry&&!slow&&!crossing?.pitch&&
      !s.freeze&&!s.stop&&!s.paused&&!guard&&!jump),strideSpace);
    if(brakeLoad){
      hipTop-=Math.max(0,4.4*brakeLoad-(driving?.drop??0));
    }
    brakeStep.body(hip,chest,brakeLoad);
    hipTop-=retreatPlant.sample(p.vx,p.vy,p.faceX,p.faceY,dt,!!(!init&&movingBall&&!slow&&!crossing?.pitch&&
      !s.freeze&&!s.stop&&!s.paused&&!guard&&!jump&&strideSpace>1.12),chest);
    const loadSide=feet[0].rise>1.5?1:feet[1].rise>1.5?-1:0;
    // Keep the screen's offer and opening step. Once travelling,
    // both feet take support from the same running cycle. Layering
    // the offer's raised foot over that cycle can lift both shoes.
    const leavingScreen=(a===A.ScreenRoll||a===A.ScreenPop)&&s.team===p.team&&
      s.owner!==p.index&&!frame.contact&&!p.air&&!jump&&!down&&!p.stun&&!s.stop;
    screenTravelTime=!leavingScreen||init?0:screenTravelTime+dt;
    const directExit=cue?.next!==undefined&&cue.next!==a&&screenTravelTime+(cue.until??1)<.245;
    const fromScreen=leavingScreen&&!directExit?
      smooth((screenTravelTime-.111)/.091)*smooth((speed-.92)/1.13):0;
    const passPost=a===A.PassChest&&!init&&!down&&jump<.2&&run<.15?deliveryPivot(s,p,b,pose,feet,dt):undefined;
    let gatherBlend=1;
    const threatStep=threatStride(p,hand,dir,hip,dt,(drop,pitch,blend=1)=>{
      gatherBlend=blend;
      hipTop-=drop;
      chest.copy(yawPitch(ribYaw,ribPitch+pitch,ribRoll));
    },init,holding&&s.phase===P.Carry&&
      !down&&!jump&&!p.air&&!s.ultimate&&!s.oop&&!p.stun,origin);
    // An immediate dribble takes the ball at once. Unload the hips
    // over the first bounce instead of standing up on the handoff tick.
    const offCatch=!init&&holding&&a===A.Dribble&&s.phase===P.Carry&&catchLoad>0&&!jump&&!down&&!p.stun&&!s.ultimate;
    const firstDribble=offCatch&&priorMove===A.CatchBall;
    catchAge=firstDribble?0:offCatch?catchAge+dt:Infinity;
    catchLoad=faceSwing?.drop??(offCatch?Math.max(0,catchLoad-30*dt):0);
    hipTop-=catchLoad;
    if(faceSwing){
      chest.copy(yawPitch(ribYaw+faceSwing.turn,ribPitch+faceSwing.pitch,ribRoll+faceSwing.roll));
    }
    if(drag){
      hipTop-=drag.drop;
      hip.addScaledVector(across,drag.shift);
      chest.copy(yawPitch(ribYaw+drag.turn,ribPitch+drag.pitch,ribRoll+drag.roll));
    }
    // Accept the returning stroke over the opposite hip without turning
    // the pelvis away from the live dribble heading.
    if(pickup?.waiting&&pickup.reachS>0){
      const accept=smooth(pickup.reachS/.1);
      hip.lerp(dir(-hand*4.7,0,0),accept);
      hipTop=Math.min(hipTop,hipY-9.5*accept);
    }
    const stoppedCross=!drag&&!retreat&&(a===A.Crossover_L||a===A.Crossover_R)&&bounce&&speed<.12&&
      !prePass&&!down&&!jump&&!earlyGrip&&!intake&&!tipping&&!meet&&!catchWeight&&!stripped&&
      s.phase===P.Carry&&!s.stop&&!s.ultimate&&!s.oop&&!s.blocked&&!p.actionFlags&&hand*lane*unit>.06?
      crossStep(s,p,feet,origin,hand,frame.speed,init,dt,cue?.next===A.Dribble?cue.until:undefined):undefined;
    const iversonStep=!drag&&quickExit(p,feet,origin,lateralAxis,hand,a===A.Dribble,
      !init&&holding&&!down&&!jump&&!p.air&&!p.stun&&(a===A.Dribble||!p.actionFlags)&&!s.ultimate&&!s.oop&&
      !s.stop&&s.phase===P.Carry&&speed<.12,dt);
    const jabbing=a===A.TT_Jab_L||a===A.TT_Jab_R;
    const wideBase=!!idle||!!faceSwing||holding&&(a===A.TT_Hold||jabbing||a===A.TT_Go_L||a===A.TT_Go_R);
    for(const side of sides) {
      const fi=side===1?1:0,f=feet[fi];
      const u=(phase/tau+(side>0?0:.5)+1)%1;
      // Complete the recovery stride before the support leg exhausts its reach.
      const recoverStep=extension&&stepShot&&!jump&&p.actionPhase>.75;
      const flight=clamp((u-duty)/(1-duty)*(recoverStep?1+.54*smooth((speed-1.15)/.63):1));
      const stroke=u<duty?1-2*u/duty:2*smooth(flight)-1;
      const key=side===1?plant?.right:plant?.left;
      const spread=fall.active?10.8:key?clamp(Math.abs(key[2])*.84,6,19):shadeDrive?mix(9,17.5,guardLoad):guard?16:9;
      const yieldStep=clamp(run*(1-air)*stepWeight);
      const offset=stroke*yieldStep*span*duty*.5;
      const width=shadeDrive?mix(6+2.5*cross,15.4-1.4*cross,guardLoad):guard?13.6-2.4*cross:6+2.5*cross;
      const lateral=side*Math.max(5.2+1.35*cross*yieldStep,mix(spread,width,yieldStep)+side*offset*Math.sin(travelAngle));
      const heel=fall.soles[fi].depth;
      const depth=mix(side*mix(4+5*catchWeight,0,yieldStep)+offset*Math.cos(travelAngle),34,fall.soles[fi].ahead);
      const swing=Math.sin(Math.PI*flight);
      let footLift=down?0:Math.max(swing*swing*yieldStep*(6+pace*13),key?clamp(-key[3]-5,0,26)*(1-fromScreen):0);
      if(euro&&key&&holding&&s.owner===p.index&&!init&&dt>0&&dt<=.025&&
         !jump&&!p.air&&!p.z&&!down&&!s.stop&&!s.blocked&&!s.freeze&&!s.paused&&
         !p.stun&&!s.ultimate&&!s.oop&&p.actionPhase<.15&&speed>2&&u<duty&&
         footLift>0&&swing===0){
        approachFoot=fi;
        approachBeat=u/duty;
      }
      if(!key && !down)footLift=mix(footLift,gait[fi].heel*smooth(flight/.19)*(.65+.42*pace),drive);
      // Let the folded heel fall as it passes beneath the hip on a
      // moving catch. The pre-catch cycle was still lifting the toe
      // as the knee reached the hand carrying the first bounce.
      if(inStride&&speed>2&&!down&&!jump){
        const landing=smooth((flight-.24)/.41);
        footLift*=1-.57*landing*smooth((speed-2)/1.85);
      }
      const goal=dir(lateral,0,depth);
      // Let the feet collect under the hips like a jumper. Both shoes
      // drift together as the upper body leans away from the basket.
      if(a===A.Fadeaway&&p.index===s.owner&&!s.ultimate&&!down&&jump>0){
        const collect=smooth(jump*unit/.34);
        goal.lerp(dir(side*11.6,0,side*2+2),collect);
        footLift=mix(footLift,turnaround?0:1.8,collect);
      }
      if(idle){
        const step=smooth((idle.age-(side>0?.13:0))/.13);
        goal.lerp(dir(side*21,0,side*idle.lead*14),step);
        footLift=footLift*(1-idle.w)+16*step*(1-step);
      }
      if(threatStep&&!faceSwing)footLift=threatStep(side,goal,footLift,f.at);
      if(faceSwing)footLift=faceSwing.step(side,goal,footLift,dir,wrap(face-yaw));
      if(stoppedCross)footLift=stoppedCross(side,goal,footLift);
      if(fade)footLift=fade.step(side,goal,footLift);
      if(slow)footLift=slow.step(side,goal,footLift);
      if(iversonStep)footLift=iversonStep(side,goal);
      if(drag)footLift=drag.step(side,goal,footLift,dir);
      if(power.stance)goal.lerp(dir(side*power.width,0,side*power.split),power.stance);
      if(turnaround)footLift=turnaround.step(side,goal,footLift,across,forward);
      if(sky){
        footLift=sky.step(side,goal,footLift,dir);
        strideEntry?.collect(side,goal,forward,p.actionPhase);
        if(strideEntry?.transfer(side))footLift*=smooth((p.actionPhase-.20)/.10);
        if(side===sky.side)hookReturn(goal,side,yaw,p.actionPhase);
      }
      if(down)footLift=fall.place(fi,origin,goal);
      if(brakeWeight&&brakeSpeed){
        const lead=blockTravel.dot(lateralAxis)>=0?1:-1;
        goal.addScaledVector(blockTravel,brakeWeight*(side===lead?.17:.055)/unit);
        footLift*=1-brakeWeight*brakeSpeed;
      }
      const pitch=mix(footLift*.023+.22*air+.085*side*air,-.86,heel);
      const angle=base+side*(.13-.06*run+(wideBase?.18:0));
      if(init)f.planted=false;
      const lock=jump<.2 && footLift<.28 && (!down||fall.plant);
      const anchor=v(side*b.hip,0).applyQuaternion(pelvis).add(hip);
      const pin=f.pin.clone().sub(origin);
      const acrossPin=side*pin.dot(lateralAxis);
      const horizontal=Math.hypot(pin.x-anchor.x,pin.z-anchor.z);
      // A closing guard can turn just inside the stride margin while
      // still supported. Keep that post until extension, then let the
      // trailing leg fold under the rising body.
      if(init || a!==A.Block || !jump)f.blockPush=false;
      if(guard && cue?.next===A.Block && lock && f.planted && horizontal<26 &&
        acrossPin>4 && acrossPin<=5.35 && Math.abs(wrap(angle-f.angle))<.27)f.blockPush=true;
      // A planted shoe can cross the yaw limit on the walk into a jog.
      // Pivot on it while the other foot travels, without taking a new step.
      const swivel=wrap(angle-f.angle);
      if(lock&&f.planted&&Math.abs(swivel)>=.27&&Math.abs(swivel)<.27+4*dt&&
        a===A.Walk&&s.owner!==p.index&&!guard&&!catchWeight&&!fromScreen&&
        side===loadSide&&horizontal<20&&acrossPin>5.35&&speed>1&&speed>frame.speed*7.4+dt&&u<.20&&
        Math.abs(travelAngle)>.61&&Math.abs(travelAngle)<1.35)
        f.angle+=clamp(swivel,-4*dt,4*dt);
      // In the split the waist passes beyond the walking stride margin.
      // Keep the weighted post until the heel rolls or the leg extends.
      const loading=!!(slow&&'pressure' in slow&&slow.pressure>.28);
      // Turn over the planted forefoot through a checked dribble. Don't
      // lift and replace the same shoe on every small change of facing.
      if(loading&&slow.waiting&&lock&&f.planted&&horizontal<26&&acrossPin>5.35)
        f.angle+=clamp(swivel,-5*dt,5*dt);
      const steady=loading&&horizontal<29&&acrossPin>3.6&&Math.abs(wrap(angle-f.angle))<.48;
      // Rotate on the loaded foot while the opposite knee opens.
      const pivot=wideBase&&horizontal<39&&acrossPin>5.35||
        recoverStep&&feet[1-fi].rise>.25&&horizontal<26&&acrossPin>2;
      if(pivot&&lock&&f.planted)f.angle+=clamp(swivel,-6*dt,6*dt);
      const post=wrap39&&side===spinPlant.support(hand)&&wrap39.load>.12&&horizontal<25&&acrossPin>2;
      const transferPost=strideEntry?.transfer(side)&&p.actionPhase>=.075&&p.actionPhase<.26;
      const loaded=sky&&(sky.support(side)||transferPost)&&horizontal<29;
      const hold=lock && f.planted && (loaded || post || steady || pivot ||
        horizontal<26 && (acrossPin>5.35 || f.blockPush) && Math.abs(swivel)<.27);
      // Allow the trailing knee to unlock over the forefoot before the
      // planted shoe reaches the limit of the airborne stride.
      const trail=fromScreen?(anchor.x-pin.x)*Math.sin(travel)+(anchor.z-pin.z)*Math.cos(travel):0;
      const toeOff=fromScreen*smooth((trail-7)/10)*smooth((u/duty-.40)/.44)*
        (1-smooth((flight-.065)/.20));
      const pushPost=!!bounce&&!p.crossAge&&side===hand&&Math.abs(travelAngle)<.84&&speed>.75;
      const solePost=pushPost&&side===loadSide&&lock&&f.planted&&horizontal<29;
      const peel=pushPost&&!down&&!lock&&jump<.2?smooth(f.rise/7):1;
      if(iversonStep){
        // Transfer owns the shoe path, including the landing sample.
      }else if(hold){
        goal.copy(pin);
      }else if(solePost){
        const slide=clamp((horizontal-19)/8)+clamp((1-acrossPin)/7);
        goal.sub(pin).setY(0).clampLength(0,dt*46*clamp(slide)).add(pin);
      } else if(!init){
        const distance=pin.distanceTo(goal);
        const relocation=lock && !steady && distance>3.3;
        if(relocation)footLift=Math.max(footLift,mix(Math.min(recoverStep?1.65:3.5,distance*.24),0,toeOff));
        if(loading&&!steady&&horizontal>26)footLift=Math.max(footLift,5*smooth((horizontal-26)/8));
        if(toeOff>0)footLift=Math.max(footLift,toeOff*Math.min(1.12,.54+.56*f.rise));
        const radius=dt*(f.blockPush?mix(90,290,smooth(jump/20)):relocation?(recoverStep?196:310):mix(104,450,peel));
        goal.sub(f.at.setY(0)).clampLength(0,radius).add(f.at);
        if(toeOff>0)goal.sub(pin).setY(0).clampLength(0,dt*mix(540,205,toeOff)).add(pin);
      }
      if(!hold||iversonStep) {
        const alongHip=side*goal.dot(lateralAxis);
        if(!iversonStep&&!solePost&&alongHip<5.35)goal.addScaledVector(lateralAxis,side*(5.35-alongHip)*peel);
        // A lateral cut can free the supporting foot while the other
        // shoe is still coming down. Roll off the floor pin before
        // closing to the faster stride, including the first unlocked tick.
        if(slow?.redirect&&!init&&f.rise<4){
          goal.sub(pin).setY(0).clampLength(0,dt*mix(58,450,smooth(f.rise/4))).add(pin);
        }
        f.angle=init?angle:f.angle+wrap(angle-f.angle)*ease(25);
        f.angle=base+side*clamp(side*wrap(f.angle-base),.025,.32);
        if(sky&&!init&&!f.planted&&p.actionPhase>.66){
          // Let the returning shoe approach the outer stance angle
          // before pinning. The first post still follows the facing.
          const aim=side===sky.side?yaw+side*.32:yaw;
          f.angle=hookLandingYaw(f.angle,aim,p.actionPhase,dt);
        }
        f.pin.copy(goal).add(origin);
      }
      f.pitch=mix(f.pitch,toeOff>0?Math.max(pitch,toeOff*.60):pitch,ease(32));
      if(turnaround?.plant===side&&!jump){
        f.pitch+=.14*turnaround.sweep*ease(32);
        footLift*=1-turnaround.load;
      }
      f.rise=init?footLift:f.rise+clamp(footLift-f.rise,-dt*245,dt*245);
      f.planted=lock && f.rise<.25;
      f.at.copy(goal);
      if(sky)f.pitch=sky.heel(side,f.pitch);
      if(fade)fade.sole(side,f,origin);
      else if(pickup?.waiting&&pickup.reachS>0&&f.rise>0&&!f.planted){
        // Close the swinging stride while the live ball rises. The loaded
        // shoe keeps its floor pin and the existing cadence owns touchdown.
        const incoming=smooth(pickup.reachS/.105)*smooth(f.rise/1.2);
        f.at.lerp(dir(side*9,0,side===hand?3:-12),incoming);
      }
      f.at.y=soleHeight(f.pitch)+jump+f.rise;
      if(fade)hipTop=fade.propel(side,f,origin,anchor,hipTop,jump);
      retreat?.soles(side,f,origin,jump);
      const toe=f.pitch+.27*(extension?.heel??0);
      if(extension?.heel)f.at.y+=soleHeight(toe)-soleHeight(f.pitch);
      split?.sole(side,f);
      turnaround?.sole(side,f,origin,jump,base);
      naturalGait.roll(fi,f.at,anchor,extension?.heel?toe:f.pitch,f.angle,hipTop,speed,dt,!init&&!holding&&!p.air&&!p.z&&!jump&&!down&&!p.stun&&
        (a===A.DenyStance||a>=A.Walk&&a<=A.Sprint)&&Math.abs(travelAngle)<.78);
      if(movingBall&&slow?.redirect&&!slow.automatic&&speed<1.92&&f.rise>.15&&!f.planted){
        const up=hipTop+anchor.y-f.at.y;
        const radius=Math.sqrt(Math.max(0,(hipY-ankleY-.7)**2-up*up));
        const horiz=Math.hypot(f.at.x-anchor.x,f.at.z-anchor.z);
        if(horiz>radius){
          const fold=smooth((1.92-speed)/.72)*smooth((f.rise-.15)/1.17)*smooth((.18-Math.cos(travelAngle))/.78);
          const ease=fold*Math.min(1.64,horiz-radius)/horiz;
          f.at.x+=ease*(anchor.x-f.at.x);f.at.z+=ease*(anchor.z-f.at.z);
        }
      }
      if(wrap39)wrap39.step(side,f.at,anchor,base,jump,spinPlant,origin);
      const dx=anchor.x-f.at.x,dz=anchor.z-f.at.z;
      const actual=naturalGait.post(side,origin,!!(movingBall&&!init),!init&&!guard&&!down&&!jump&&a>=A.Walk&&a<=A.Sprint&&!p.air&&!p.stun&&!holding);
      if(actual){
        const x=anchor.x-actual.x,z=anchor.z-actual.z;
        hipTop=Math.min(hipTop,actual.y-anchor.y+Math.sqrt(Math.max(0,(hipY-ankleY-.14)**2-x*x-z*z)));
      }else hipTop=Math.min(hipTop,f.at.y-anchor.y+Math.sqrt(Math.max(0,(hipY-ankleY-.14)**2-dx*dx-dz*dz)));
    }
    // Yield only after a descending, released Spin reaches the rolled outsole.
    if(!wrap39||s.phase!==P.Shot||init||landingSerial!==p.actionSerial){
      landingSerial=p.actionSerial;
      previousSole=previousHip=Infinity;
      landingAge=-1;
    }
    if(wrap39&&s.phase===P.Shot&&landingAge>=0){
      landingAge+=dt;
      const height=hipTop+origin.y;
      const clearance=feet.map((f,i)=>f.at.y+origin.y-soleHeight(naturalGait.toe[i]+wrap39.toe(i?1:-1)));
      const duration=.078;
      const x=clamp(landingAge/duration);
      const yieldHeight=touchHeight-descent*duration*x*(1-.5*x);
      hipTop-=Math.max(0,height-yieldHeight)*wrap39.weight;
      // Maintain flexion over each loaded ankle. Fade the reserve as
      // the shoe rolls clear without sliding the horizontal contact.
      const thigh=hipY-kneeY,shin=kneeY-ankleY;
      for(const side of sides){
        const i=side===1?1:0,foot=feet[i].at;
        const anchor=v(side*b.hip,0).applyQuaternion(pelvis).add(hip);
        const flex=.44*(1-smooth(clearance[i]/2))*smooth(landingAge/.05);
        if(!flex)continue;
        const length2=thigh*thigh+shin*shin+2*thigh*shin*Math.cos(flex);
        const span2=(anchor.x-foot.x)**2+(anchor.z-foot.z)**2;
        hipTop=Math.min(hipTop,foot.y-anchor.y+Math.sqrt(Math.max(0,length2-span2)));
      }
    }
    const check=pressureStep.stand(s,p,dt,!init&&!p.stun&&!down&&!jump&&!p.air&&!p.z&&!inStride&&
      !fall.active&&!s.stop&&!s.paused&&!s.freeze&&!s.ultimate&&!s.oop&&s.phase===P.Carry&&
      !idle&&(!holding||a===A.BallProtect||movingBall)&&!ordinary&&!iversonStep&&!stoppedCross&&!retreat&&!split&&!(slow&&'pressure' in slow),
      hip,feet,naturalGait.toe,speed,base,hand);
    if(check){
      hipTop-=check.load;
      chest.multiply(yawPitch(0,check.lean));
    }
    // The arriving step can hand off to a narrower standing key.
    // Settle on the receiving leg before letting the hips rise.
    const settleLow=(a===A.CatchBall||a===A.GuardStance&&speed<.45)&&!jump&&!p.air&&!p.z&&!p.down&&!p.stun;
    if(settleLow&&!init&&dt>0&&dt<=.05&&speed<1.35)
      hipTop=Math.min(hipTop,settleHeight+(a===A.GuardStance?1.24:.84)*dt/unit);
    settleHeight=settleLow?hipTop:Infinity;
    if(pickup?.waiting)hipTop=Math.min(hipTop,hipY-7.8*pickup.load);
    hip.y=hipTop;
    if(sky)sky.orient(pelvis,chest,gaze);
    const triple=triple150(p,next,both,holding && s.phase===P.Carry && !down && !jump && !p.air && !s.ultimate && !s.oop,init);
    if(triple)hip.y-=triple.drop;
    if(freeMove?.stride)hip.y=Math.min(hip.y,height+jump-freeMove.stride*offerFold(feet,travel));
    if(freeMove?.load){
      hip.y-=freeMove.load;
      hip.addScaledVector(lateralAxis,freeMove.shift);
    }
    // Register the old release shelf before loading the ribcage. A
    // deeper stance must not add a held tick at either end of flight.
    const grip28=hesitationLoad28?chest.clone():undefined;
    let chestY28=0;
    if(hesitationLoad28){
      torso(pose,hip.clone().setY(height+jump),pelvis,chest,gaze);
      chestY28=pose[Joint.Chest].at.y;
      chest.copy(yawPitch(ribYaw,mix(ribPitch,hesitationLoad28.pitch,hesitationLoad28.weight),ribRoll));
    }
    if(wrap39){
      const w=wrap39.weight;
      chest.slerp(yawPitch(base+wrap39.ribs,.22*wrap39.load-.09*wrap39.open,hand*.09*wrap39.tuck),w);
      if(s.phase===P.Carry&&!(p.actionFlags&F.ReleasePassed))spinPlant.recoil(hip,chest,wrap39.ground,p.z);
      gaze.slerp(yawPitch(base+wrap39.spot,-.12-.23*wrap39.open),w);
    }
    const displayLift=reverseLift+(riseOffset??shotBoost*(rising?clamp(jump*unit/1.28):smooth((jump*unit-.04)/.76)))/unit;
    split?.draw(chest);
    split?.bank(pelvis,chest);
    torso(pose,hip,pelvis,chest,gaze);
    if(sky)sky.transferWeight(pose[Joint.Hip].rotation);
    // Twist about the belt's local up axis below the fitted spine.
    // Both hip sockets lead the takeoff without moving the carry.
    if(wrap39&&wrap39.preload)pose[Joint.Hip].rotation.multiply(yawPitch(wrap39.preload));
    for(const side of sides){
      const i=side===1?1:0,f=feet[i],leg=legJoint(side);
      const heading=f.angle+(wrap39?wrap39.feet:0);
      const axis=yawPitch(heading);
      const ankle=reach(pose,leg,along(pose[Joint.Hip],side*b.hip,0),f.at,
        v(0,fall.soles[i].depth,1).applyQuaternion(axis),hipY-kneeY,kneeY-ankleY,v(1).applyQuaternion(axis));
      const shoe=yawPitch(heading,sky||fade?f.pitch:naturalGait.toe[i]+(wrap39?wrap39.toe(side):0));
      if(wrap39)spinPlant.roll(side,shoe,wrap39.ground,wrap39.peel);
      place(pose,leg+2,ankle,shoe);
    }
    if(anticipate||boardAge===0&&!earlyGrip){
      const at=pose[Joint.Chest].at;
      const point=intercept.copy(local).sub(at).applyQuaternion(chest.clone().invert());
      point.x=clamp(point.x,-8.5,8.5);
      point.y=clamp(point.y,-5,32);
      point.z=clamp(point.z,16,28);
      if(reachPass){
        const forward=invited?18:22;
        const fold=smooth((1.43-distance)/1.08);
        point.y=mix(clamp(point.y,-3,14),invited?-2:4,fold);
        point.z=mix(point.z,forward,fold);
      }
      point.clampLength(0,34.5);
    }
    // Reach through a side window with travel, then fold into the chest.
    const meetTurn=clamp(receiveBearing,-1.31,1.31);
    const turnToFront=approaching?0:smooth((s.live-receive)/.18);
    const spread=meetTurn*(1-turnToFront);
    const out=mix(27,21,turnToFront);
    const pocket=dir(Math.sin(spread)*out,hip.y+mix(24,17,turnToFront),Math.cos(spread)*out);
    // The game clock can switch ownership at the actor origin or raise a
    // gathered socket while the knees are still bent. Keep the simulation's
    // release and flight intact and solve this attached arc in arm range.
    let gripPressure=0,compactDraw=0;
    let screenedCatch=false;
    const ageIn=s.live-receive;
    const heldDrive=holding&&previousContact&&a===A.Dribble&&s.phase===P.Carry&&ageIn<.34&&
      !prePass&&!s.ultimate&&!s.oop&&!s.blocked&&!p.crossAge&&!jump&&!down;
    if(!heldDrive)cradled=false;
    if(frame.contact){
      if(waiting){
        // Bring the return down to the ribs. Keep both palms on the same
        // target as the body turns, even if the receiver runs right past.
        local.copy(dir(hand*7*closeOutlet,pose[Joint.Chest].at.y-4.5,19-3*closeOutlet));
        if(previousContact)local.sub(previousSocket).clampLength(0,dt*295).add(previousSocket);
      }else if(inbound){
        // The inbound proxy returns from behind the baseline. Receive it
        // outside the near shoulder, then send it overhead in front.
        const t=p.actionPhase;
        const entry=smooth((t-.008)/.113);
        const push=smooth((t-.054)/.102);
        const extend=smooth((t-.139)/.163);
        const feed=dir(hand*(1-push)*31,77+extend*19+10*(1-smooth((t-.09)/.06)),18+extend*18);
        local.lerp(feed,entry*(1-smooth((t-.211)/.089)));
      }
      else if(feeding||prePass>0){
        // Take the final bounce at the outside rib, then turn the palms
        // toward the lane. A quick alley feed only has two launch ticks.
        const extend=feeding?smooth(p.actionAge/(lob?.068:.097)):0;
        const y=lob?mix(1,10,extend):bouncePass?mix(-6,-9,extend):mix(-3,4.2,extend);
        const socket=v(hand*mix(lob?7:5.5,1.6,extend),y,lob?mix(18.3,20.7,extend):mix(19,28,extend))
          .applyQuaternion(chest).add(pose[Joint.Chest].at);
        if(outlet&&feeding){
          const hinge=clamp(wrap(outlet.aim-yaw),-.78,.78);
          socket.addScaledVector(across,hinge*(5+5.5*extend));
        }
        local.lerp(socket,feeding?1:prePass);
      }
      else if(pumping){
        const high=clamp(local.y-pose[Joint.Chest].at.y,-6,12);
        local.copy(v(hand*7,high,19.8).applyQuaternion(chest).add(pose[Joint.Chest].at));
      }
      else if(inStride&&meet>0){
        const closing=smooth((5-until)/4);
        local.lerp(pocket,closing);
        if(Math.abs(receiveBearing)>1.27)
          local.addScaledVector(across,reachSide*15*Math.sin(Math.PI*closing));
      }
      else if(meet>0){if(intoPlay)local.lerp(dir(hand*6,hip.y+21,24),receiver?.fold??meet);}
      else if(dunkLoad){
        // The nine-step power gather is a cradle at the outside hip.
        // A jump shot's gather already includes lift.
        const weight=smooth(p.actionPhase);
        local.copy(dir(hand*mix(13,7.5,weight),hip.y+mix(11,19,weight),21));
      }
      else if(reverseGrip){
        local.y-=reverseLift;
        cradleReverse(local,pose[Joint.Chest].at,chest,hand,dunkTime,takeoff,twoUp);
      }
      else if(dunk && !s.oop){
        const takeoff=s.dunkTakeoff??.23, top=s.dunkApex??.58;
        const carry=smooth(dunkTime/Math.max(.12,takeoff));
        const rim=smooth((dunkTime-.84*takeoff)/Math.max(.11,top-.84*takeoff));
        const cradle=dir(hand*mix(7.5,both?1.4:10.5,carry),hip.y+mix(19,44,carry),21-5*carry);
        local.lerp(cradle,1-rim);
      }
      else if(gathering){
        const lift=smooth(p.actionPhase/.72);
        local.copy(dir(hand*mix(13,7.9,lift),hip.y+mix(16,45,lift)+peel*8,21-lift*6+peel*3));
      } else if(catchWeight>0){
        const close=smooth((s.live-receive)/.17);
        const receivingSide=acrossCatch?reachSide*(1-2*foldOff):hand;
        local.lerp(inStride?pocket:dir(receivingSide*(6+5*close),hip.y+21-9*close,24-5*close),catchWeight);
      }
      if(bounce && prePass===0){
        local.addScaledVector(forward,push.depth*mix(.4,1,drive));
        // A guard can redirect or brace a dribbler at any phase.
        // Keep the live vertical path through the body check, including
        // the low point of a bounce that started before the reaction.
        const low=smooth(((hesitationLoad28?height+jump:hip.y)+3-local.y)/12);
        const flank=hand*local.dot(lateralAxis);
        if(flank>7)local.addScaledVector(lateralAxis,hand*Math.max(0,19.8-flank)*low);
      }
      if(board){
        const tuck=smooth((boardAge-.036)/.174);
        const target=intercept.clone().lerp(v(hand*4.1,-.72,18.6),tuck)
          .applyQuaternion(chest).add(pose[Joint.Chest].at);
        local.lerp(target,1-smooth((boardAge-.216)/.104));
      }
      if(earlyGrip){
        const handoff=1-smooth((s.live-pending-.025)/.07);
        const centre=intercept.clone().applyQuaternion(chest).add(pose[Joint.Chest].at);
        local.lerp(centre,handoff);
      }
      if(dunk)dunkArc(s,p,pose,local,hand,r,previousContact?previousSocket:undefined,dt,b.shoulder);
      impact.whip(s,p,pose,local,hand,r);
      if(receiveLow){
        // The two hands meet in front of the loaded hip after the last
        // bounce. Preserve the height of the rising ball and use the lane
        // of the taking arm when the hook winds across the chest.
        const centre=pose[Joint.Chest].at;
        const pick=local.clone().sub(centre).applyQuaternion(chest.clone().invert());
        const low=1-smooth((pick.y+9)/17);
        const hook=a===A.HookShot;
        const fading=smooth((p.actionAge-(hook?.235:.1))/(hook?.14:.099));
        const pocket=v(hand*(scoop?12:hook?7.6:9),Math.max(-18,pick.y),18.6);
        local.lerp(pocket.applyQuaternion(chest).add(centre),low*(1-fading));
      }
      if(!board&&!earlyGrip&&!prePass&&!pumping)gatherSocket(s,p,pose,local,hand,holding,cue,r,cue?.fadeRelease,frame.openStep);
      if(extension&&holding&&s.phase===P.Carry&&!board&&!earlyGrip&&!prePass&&!pumping){
        // Bring the ball up over the shooting shoulder, outside the contest.
        local.addScaledVector(across,hand*10.6*extension.pocket).addScaledVector(forward,-extension.tuck);
        local.y+=3.32*extension.extend;
      }
      hookPose.socket(pose,local,hand,r,holding);
      turnaround?.pocket(local,pose[Joint.Chest].at,chest,hand);
      if(holding)split?.tuck(local,seatedEuro);
      if(bounce&&!both&&!prePass&&!intake&&!earlyGrip&&!catchWeight&&!stripped&&!s.stop&&!s.ultimate&&!s.oop&&!s.blocked)
        quickPocket(p,local,across,hand,unit);
      triple?.pocket(local,pose[Joint.Chest].at,chest,hand,prePass,previousSocket);
      faceSwing?.pocket(local,pose[Joint.Chest].at,chest);
      if(previousContact&&holding)retreat?.gather(local,previousSocket);
      if(reboundHold)local.addScaledVector(forward,4.75*reboundHold);
      if(bounce&&holding&&!both&&!prePass&&!earlyGrip&&!intake&&!catchWeight&&!stripped&&!down&&!jump&&
         s.phase===P.Carry&&!s.ultimate&&!s.stop&&!s.blocked&&!s.oop)carryPush(s,p,local,dt,init);
      const draw=split&&holding&&!stripped&&!earlyGrip&&!prePass&&!intake&&!anticipate&&!meet&&!fall.active
        ?smooth((p.actionPhase-.12)/.09)*(1-smooth((p.actionPhase-.75)/.04))*fitBall.pressure(s,p):0;
      const lifted=draw&&screens?origin.clone().setY(displayLift):origin;
      if(draw){
        // Resolve the side of the screen before limiting travel from
        // the last grip. Otherwise the limit can feed a far-side
        // correction back into the next frame throughout the cross.
        gripPressure=draw;
        // At the belt, a direct crossing needs room for a full diameter.
        // If the two bodies leave less, carry across the yielding ribs.
        if(screens){
          let squeeze=0;
          for(const other of screens){
            if(!other.frame||other===screens[p.index]||other.frame.contact)continue;
            const dx=other.frame.origin.x*other.b.unit-origin.x*unit;
            const dz=other.frame.origin.z*other.b.unit-origin.z*unit;
            const span=Math.hypot(dx,dz);
            const front=smooth((dx*forward.x+dz*forward.z)/Math.max(2*radius,.001));
            const room=span-unit*8.3*b.build-other.b.unit*7.75-2*radius;
            squeeze=Math.max(squeeze,front*smooth((radius*.65-room)/radius));
          }
          compactDraw=squeeze*draw*smooth((p.actionPhase-.16)/.18);
          local.y+=compactDraw*Math.max(0,pose[Joint.Chest].at.y+6-local.y);
        }
        // Without a fitted cast reserve the forward half-depth of a leaning chest
        // both for placement and for the spine response to the screen.
        const reserve=screens?0:4;
        if(reserve)fitBall.pocket(s,p,local,draw,reserve);
        const raw=local.clone();
        fitBall(pose,local,hand,true,s,p,draw,.0005*draw/unit);
        // If the ribs have pushed the grip back into the screen,
        // make space by rolling the linked spine away from the contact.
        const room=local.clone();
        fitBall.pocket(s,p,room,draw,reserve);
        if(screens)fitBall.screen(screens,p.index,lifted,room,draw);
        room.sub(local);
        const need=room.length();
        if(need>0){
          const axis=v(room.z,0,-room.x).normalize();
          const lean=.36*Math.tanh(need/(.36*(8.55+.49*8.35)));
          chest.premultiply(new Quaternion().setFromAxisAngle(axis,lean*draw));
          torso(pose,hip,pelvis,chest,gaze);
          local.copy(raw);
          fitBall(pose,local,hand,true,s,p,draw,.0005*draw/unit);
        }
        // Project the pocket into both seated wrist ranges using the
        // same moving shoulders and bend allowance as the final solve.
        const roots=[armStart(-1).shoulder,armStart(1).shoulder];
        for(let pass=0;pass<4;pass++){
          let adjusted=false;
          for(const side of sides){
            const i=side===1?1:0;
            const {requested}=euroArm(side,hand,p.actionPhase,true,roots[i],pose[Joint.Chest].at,
              local,across,forward,r,arms[i],arms[i].pole,draw,compactDraw);
            const grip=side===hand?1:1-smooth((p.actionPhase-.605)/.093);
            const distance=requested.length(),excess=grip*(distance-(armLength+foreLength-2-.0005/unit));
            if(excess<=0)continue;
            local.addScaledVector(requested,-draw*excess/distance);
            adjusted=true;
          }
          if(!adjusted)break;
          fitBall(pose,local,hand,true,s,p,draw,.0005*draw/unit);
        }
        local.lerp(raw,1-draw);
      }
      if(previousContact && holding && !board){
        if(postStroke&&!init&&dt<=.05)postPickup(s,p,postStroke,previousSocket,arms,local);
        // A command can arrive during the free return of a pressure
        // dribble. Load the pickup from the last displayed height.
        if(redirectY<.93&&!init&&dt<=.05&&s.phase===P.Carry&&!s.ultimate&&!s.blocked&&!s.oop&&
           (feeding||a===A.JumpPass||a===A.PumpFake||a===A.ShotGather)){
          previousSocket.y=Math.min(previousSocket.y,redirectY/unit);
        }
        // A climbing ball on the last bounce can move over 16 cm per tick.
        // Let it arrive at the loaded hand before the passing or scoop grip.
        const quick=feeding&&!lob||receiveLow&&p.actionAge<.13&&(scoop||previousSocket.y<hip.y+1);
        // A short gather has to carry the ball up with the jumping torso.
        const liftPass=a===A.JumpPass&&redirectY<1.14&&!init&&dt<=.05;
        if(liftPass){
          // Let the rising ball clear the lead knee before drawing it
          // across the stance toward the centre of the chest.
          const out=.88*smooth((1.08-previousSocket.y*unit)/.48);
          local.x+=(previousSocket.x-local.x)*out;
          local.z+=(previousSocket.z-local.z)*out;
        }
        if(turnaround)previousSocket.y+=turnaround.lift;
        const cap=quick?762:liftPass?580:feeding?360:dunk&&dunkSwat(s,p)?490:365;
        const pickupSpeed=fade?.pickup(local,previousSocket,hip,previousDribble,cap)??cap;
        const travel=seatedEuro&&split
          ?euroCatchTravel(local,previousSocket,r,dt*pickupSpeed):dt*pickupSpeed;
        local.sub(previousSocket).clampLength(0,travel).add(previousSocket);
        // Keep lifting the low ball into the rising two-hand throw.
        if(liftPass)frame.redirectY=local.y*unit;
      }
      if(holding && carryDribble && !board && !intake && !catchWeight){
        local.y=dribbleHeight(local.y*unit,radius,dt,previousContact)/unit;
      }
      if(reverseGrip&&twoUp)crownClearance(pose,local,r,dunkTime,takeoff);
      slow?.pocket?.(local,pose);
      retreat?.bounce(local,hand,s.ballZ,r);
      offer?.lift(pose,local,hand);
      // At a running receipt the dribble clock can pass its first low
      // while the guide is still holding the catch. Roll the ball over
      // the rising knee to the working side before releasing it.
      if(heldDrive&&!driveIn&&both&&ageIn<.17&&speed>2.4&&bounceSpeed<-3&&pushHeight<.44*b.height)cradled=true;
      if(cradled){
        const turn=smooth((ageIn-.098)/.13);
        const drop=smooth((ageIn-.107)/.106);
        const fold=smooth((ageIn-.085)/.072)*(1-smooth((ageIn-.243)/.094));
        const across=v(1,0,0).applyQuaternion(chest).setY(0).normalize();
        const ahead=v(-across.z,0,across.x);
        const tuck=hip.clone().addScaledVector(across,(Math.abs(lane)>4?Math.sign(lane):hand)*21.4*turn)
          .addScaledVector(ahead,19.5-5.7*turn);
        tuck.y+=12.9-7.85*drop;
        tuck.y-=9.6*smooth((ageIn-.18)/.066)-4.5*smooth((ageIn-.24)/.078);
        if(wing){
          const open=smooth((ageIn-.115)/.055)*(1-smooth((ageIn-.207)/.051));
          tuck.y+=3.45*open;
          tuck.addScaledVector(ahead,3.6*open);
          tuck.addScaledVector(across,hand*4.25*turn*open);
        }
        local.lerp(tuck,fold);
      }
      // The socket limit protects the hands at a gather. It can shave off
      // the entire floor beat when a live exchange is also moving sideways.
      // Let the driven ball descend independently of that lateral limit.
      const runningLow=p.sprinting&&(ageIn<.4||Math.abs(lane)*unit<.34)&&
        s.phase===P.Carry&&(a===A.Dribble||transfer)&&
        !prePass&&!earlyGrip&&!p.crossAge&&!s.stop&&!s.ultimate&&!s.oop&&!s.blocked&&!jump&&!down;
      const fromCatch=driveIn&&wing&&ageIn<.25&&bounceSpeed<0;
      if((driveIn||runningLow)&&bounce||fromCatch){
        const floor=Math.max(1-smooth((pushHeight-.35)/.52),fromCatch?smooth((ageIn-.032)/.08):0);
        local.y=mix(local.y,Math.max(radius,pushHeight)/unit,floor);
      }
      if(fromCatch&&speed>2.5){
        // On a running switch the receiving knee is already high. Push
        // the ball down ahead of the hips before it crosses the stride.
        const along=v(p.vx,0,p.vy).normalize();
        const lead=(.285+.047*Math.min(speed,6.8))/unit;
        const send=smooth((ageIn-.005)/.079)*(1-smooth((ageIn-.11)/.075));
        const gap=lead-along.dot(local)+along.dot(hip);
        if(gap>0)local.addScaledVector(along,gap*send*smooth((speed-2.5)/1.3));
      }
      if(holding&&!prePass&&!stripped&&(a===A.BallProtect||movingBall&&slow?.automatic)){
        const brace=a===A.BallProtect||p.pose==='Carry_Load';
        const incoming=brace?1:
          smooth((p.actionPhase-.28)/.125)*(1-smooth((p.actionPhase-.575)/.155));
        shieldLoad(s,p,pose,hand,local,incoming*(1-smooth((speed-.75)/.83)),brace,init);
      }
      if(faceSwing){
        const over=faceSwing.weight;
        local.y+=Math.max(0,Math.min(5.6,hip.y+6.9-local.y))*over;
        local.addScaledVector(forward,2.4*over);
      }
      if(catchAge<.24&&speed>.3){
        // As the hand leaves a wide catch, push the first bounce in
        // front of the loaded knee. Preserve the height and floor beat.
        const line=v(p.vx,0,p.vy).normalize();
        const extend=smooth((catchAge+.035)/.066)*(1-smooth((catchAge-.085)/.145));
        const lead=26.7+3.8*clamp(speed/2);
        const short=lead+line.dot(hip)-line.dot(local);
        if(short>0)local.addScaledVector(line,Math.min(12.6,short)*extend);
        if(previousContact&&catchAge<.05){
          const cap=dt*10.1/unit;
          const bounceY=local.y;
          local.sub(previousSocket).setY(0).clampLength(0,cap).add(previousSocket).setY(bounceY);
        }
      }
      if(wrap39&&holding)wrap39.socket(local,along(pose[Joint.Chest],hand*b.shoulder,shoulderY-72),chest,r);
      if(wrap39&&holding)gatherEntry?.protect(p,r,local,wrap39.ground,wrap39.carryRise);
      // Let the palm reach up to the return as the knees stay bent.
      if(receivingLoad>0)local.y+=.25*receivingLoad;
      screenedCatch=fitBall(pose,local,hand,meet===0||intoPlay,s,p,draw,.0005*draw/unit);
      if(draw&&screens){
        // The temporal travel limit can put the centre back inside a
        // leaning opponent. Project before storing the next socket.
        const screen=local.clone();
        // Both the held point and the arm chain turn about the hip
        // after IK. Test in that display frame and solve in rig space.
        const project=(seed=local)=>{
          const {top,bottom}=transport.preview(pose,dt,init,spinUp);
          const angle=Math.abs(top)+Math.abs(bottom)<1e-6?0:top;
          const turn=yawPitch(angle);
          screen.copy(seed).sub(hip).applyQuaternion(turn).add(hip);
          const before=screen.clone();
          fitBall.screen(screens,p.index,lifted,screen,draw);
          screen.sub(before).applyQuaternion(turn.invert()).add(seed);
        };
        project();
        // Refit the ribs as the centre crosses from the hip to the
        // chest. Use a diminishing rotation budget for residual overlap.
        const ribs=screen.clone();
        for(let pass=0;pass<5;pass++){
          fitBall(pose,ribs.copy(screen),hand,true,undefined,undefined,0,.0005*draw/unit);
          ribs.sub(screen);
          const overlap=Math.min(ribs.length(),local.distanceTo(screen));
          if(overlap<=0)break;
          const axis=v(screen.z-local.z,0,local.x-screen.x).normalize();
          const budget=.40/(1+pass*2);
          const angle=budget*Math.tanh(overlap/(budget*8.55));
          chest.premultiply(new Quaternion().setFromAxisAngle(axis,angle*draw));
          torso(pose,hip,pelvis,chest,gaze);
          project();
        }
        // Alternate short corrections along the two actual surface normals.
        for(let i=0;i<8;i++){
          fitBall(pose,ribs.copy(screen),hand,true,undefined,undefined,0,.0005*draw/unit);
          if(ribs.distanceTo(screen)*unit<.0001)break;
          project(ribs);
        }
        local.copy(screen);
      }
      // Keep the low shield within reach as the back turns across the lane.
      if(a===A.PostBackDown&&holding){
        const root=along(pose[Joint.Chest],hand*b.shoulder,shoulderY-72);
        local.sub(root).clampLength(0,armLength+foreLength+6.3).add(root);
      }
      drag?.pocket(local,previousSocket,dir,r);
      if(pickup&&(fade||pickup.waiting&&bounce)){
        returnSocket(pickup,s,p,local,unit,r);
        if((fade||pickup.reachS>0)&&!(loadLeg&&fade))outsideThigh(pose,hand,local,r);
      }
      previousSocket.copy(local);
      retreatPlant.pocket(local,hand,r);
      ball.copy(local).add(origin);
    }
    function armStart(side:Side){
      const i=side===1?1:0;
      const shoulder=along(pose[Joint.Chest],side*b.shoulder,shoulderY-72);
      const beat=runArmBeat(phase,side,armDrive);
      const lead=.5+.5*side*Math.tanh(lane/26);
      const breathe=Math.sin(s.live*3.9+p.index*1.03+side*.43);
      const stagger=Math.sin(beat-.34);
      const sample=armDrive?strideKey((beat/tau+1)%1):gait[i];
      const recover=runningStep&&side!==hand&&bounce&&!both?runningStep:undefined;
      const armCycle=recover?strideKey((recover.cycle+(side<0?1.5:1))%1):sample;
      const w=recover?.weight??0;
      const step=w?{...sample,upper:mix(sample.upper,armCycle.upper,w),fold:mix(sample.fold,armCycle.fold,w),
        drive:mix(sample.drive,armCycle.drive,w),lift:mix(sample.lift,armCycle.lift,w)}:sample;
      const active=bounce && side===hand;
      const carried=active?push.drive*bounce:0;
      const collar=active?.56*step.drive*pump+carried:
        step.drive*pump+(guard?.58*lead*pressure+.24*stagger*run:0);
      const shrug=active?.35*step.lift*pump+push.lift:
        step.lift*pump+(guard?.49*stagger*run:0);
      shoulder.add(v(.14*side*Math.abs(collar),shrug,collar).applyQuaternion(chest));
      if(press>.001)shoulder.add(v(0,1.56*press,2.38*press).applyQuaternion(chest));
      return {shoulder,beat,lead,breathe,stagger,step,active};
    }
    for(const side of sides){
      const i=side===1?1:0,leg=legJoint(side);
      const arm=armJoint(side),armState=arms[i];
      const key=side===1?plant?.rear:plant?.front;
      const profile=side===1?take?.side.front:take?.side.rear;
      const follow=shoot&&!holding && !!(p.actionFlags&F.ReleasePassed);
      const high=block&&!response.groundedRead || (!follow&&shoot) || a===A.ReboundGrab;
      const {shoulder,beat,lead,breathe,stagger,step,active}=armStart(side);
      // Upper arm reverses with the opposite foot. Elbow flexion and palm
      // roll crest later so the forearm can trail, fold and open on its own.
      const swing=Math.cos(beat-.12);
      const upper=mix(-.14+.13*breathe-run*(.47+.38*pace)*swing,step.upper,pump)
        -armDrive*(.06+.19*swing);
      const fold=mix(.46+.23*Math.sin(s.live*4.2+side*.37)+run*(.77-.32*Math.cos(beat-.51)),step.fold,pump);
      const lower=upper+fold-.14*run*stagger;
      const lateral=.24+.09*(1-run)+.07*pressure;
      let humerus=dir(side*lateral,-Math.cos(upper),Math.sin(upper));
      let fore=dir(-side*.04,-Math.cos(lower),Math.sin(lower));
      if(holding && carryDribble && side!==hand && !both){
        const push=smooth((.97-local.y*unit)/.73);
        const jab=.5+.5*Math.sin(tau*p.actionPhase-.5);
        const forwardReach=.28+.45*push+.22*jab+.16*stagger*run;
        humerus.lerp(dir(side*(.59+.31*push),-.89+.34*push,-.31+.54*forwardReach),1-drive*.93);
        fore.lerp(dir(side*(.44-.58*forwardReach),.27-.76*push+.27*jab,.83+.39*forwardReach),1-drive*.93);
        // Keep the elbow near the ribs and the hand ahead of the hip
        // while probing. Give the arm back to the drive as speed builds.
        if(a===A.Dribble&&!p.crossAge&&s.phase===P.Carry){
          const ready=1-smooth((speed-.9)/1.45);
          humerus.lerp(dir(side*.31,-1,-.09-.12*run*swing),ready);
          fore.lerp(dir(side*.08,-.19+.035*breathe-.12*run*swing,.94),ready);
        }
      }
      if(guard){
        const acrossBall=pressure*lead;
        const brace=run*stagger;
        const load=clamp(.21+.56*pressure+.18*brace+.12*breathe);
        const extension=clamp(.24+.73*acrossBall+.19*brace+.11*breathe);
        const tracking=clamp((local.y-shoulder.y)*.032,-.92,.87);
        const read=1-.88*chase;
        humerus.lerp(dir(side*(.78+.39*load-.29*acrossBall),-.91+.56*load,-.34+.52*extension),read);
        fore.lerp(dir(side*(.74-.56*extension),-.25+.48*load+.36*brace+.12*breathe+
          tracking*acrossBall, .66+.65*extension),read);
      }
      if(high){
        const thrust=clamp(.46+.48*lead+.22*air+.11*breathe);
        humerus=dir(side*(.77-.47*thrust),-.64+1.59*thrust,.69-.35*thrust);
        fore=dir(side*(.26-.39*thrust),1,.52-.31*thrust+.13*stagger);
      }
      const palmLag=lower-.17*run*Math.sin(beat-.63);
      let fingers=guard||high?fore.clone().normalize():dir(side*.12,-Math.cos(palmLag),Math.sin(palmLag)).normalize();
      let normal=dir(-side,0,high?1:.18).normalize();
      humerus.normalize();
      fore.normalize();
      let pole=humerus.clone().sub(fore).normalize();
      let goal=shoulder.clone().addScaledVector(humerus,armLength).addScaledVector(fore,foreLength);
      if(key && profile && plant && !follow && !transfer && a!==A.ReboundGrab && a!==A.ScreenRoll){
        const extension=Math.abs(profile[2]+.73*key[2]);
        const y=(plant.hip-profile[3])*.88;
        goal=hip.clone().add(dir(key[2]*.85,y,clamp(8+extension*.87,8,31)+lean*16));
        pole=dir(side*clamp(Math.abs(key[0])*.039,.25,1.1),-.87,-.67);
        fingers=dir(side*.2,clamp((key[1]-key[3])*.09,-1,1),.63).normalize();
      }
      if(a===A.ScreenSet || a===A.ScreenRoll){
        accent.steer(side,chest,shoulder,goal,pole,fingers,normal);
        const other=s.players[p.actionPartner];
        const squeeze=other?smooth((1.02-Math.hypot(other.x-p.x,other.y-p.y))/.48):0;
        const weight=a===A.ScreenSet?1:1-smooth((speed-.25)/1.85);
        // Setter r2c2. The shoulder nearest the cut receives the pressure.
        // Stagger the palms in depth before the new leading arm drives out.
        const depth=13.8+side*2.05-1.9*squeeze;
        const brace=v(side*3.05,-3.7+side*1.56+1.22*squeeze,depth).applyQuaternion(chest);
        goal.lerp(brace.add(pose[Joint.Chest].at),weight);
        pole.lerp(v(side*(.65+.22*squeeze),-.94,-.37).applyQuaternion(chest),weight);
        fingers.lerp(v(-side*.4,.72,.34).applyQuaternion(chest).normalize(),weight);
        normal.lerp(v(-side*.24,0,-1).applyQuaternion(chest).normalize(),weight);
      }
      if(follow){
        const guide=side!==hand;
        const weight=1-smooth((p.actionAge-(guide?.09:.24))/.32);
        goal.lerp(shoulder.clone().add(dir(guide?side*9:side*1.6,guide?11:23,guide?12:14)),weight);
        normal.lerp(dir(-side*.31,guide?.12:-1,.46).normalize(),weight);
        fingers.lerp(dir(-side*.09,guide?.83:-.7,.84).normalize(),weight);
        pole.lerp(dir(side*.42,-.77,.3),weight);
      }
      const contact=stripped||earlyGrip||(frame.contact || meet>0) && (side===hand || both);
      if((!contact||ordinary?.free)&&a!==A.ScreenSet&&a!==A.ScreenRoll)
      {
        // A compact retreat can put the empty guide on the phrase's lead
        // arm. Only the actual shooting hand keeps its own finger follow.
        const keepFollow=follow&&(side===hand||!stepShot||scoringStyle(p)!==ScoreStyle.BetweenRetreat);
        if(retreat)accent.steer(side,chest,shoulder,goal,pole,fingers,normal,retreat.reach(side===hand,follow),keepFollow);
        else gesture.steer(side,chest,shoulder,goal,pole,fingers,normal,1,keepFollow);
      }
      // AngleShow and Shuffle: check with the near palm, keep the
      // counter arm available. A receiving player hasn't started a shot.
      if(guard && marked && (a>=A.GuardStance && a<=A.Closeout || a===A.DenyStance || a===A.Contest || (a>=A.Walk && a<=A.Sprint || a===A.Idle) && action==='guard') &&
          !contact && !meet && !anticipate && !intake && !holding && !tipping && !intercepting &&
          !p.stun && !p.air && !fall.active && !jump && !accent.brace && !s.stop){
        const owner=s.players[s.owner],on=target===owner;
        const threat=on && (target.actionId===A.ShotGather || target.actionId===A.Fadeaway ||
          target.actionId===A.EuroStep || target.actionId===A.StepBack && target.actionSpan>1 ||
          target.actionId===A.PumpFake || target.actionId===A.TT_Pump || s.phase===P.Shot || s.phase===P.Dunk);
        // Keep the actual contest score at shooting distance.
        const gap=Math.hypot(dx,dz),near=response.pressure;
        const handoff=cue?.next===A.ScreenHit || cue?.next===A.Block || cue?.next===A.ScreenOver ||
          cue?.next===A.ScreenUnder || cue?.next===A.CatchBall || cue?.next===A.Stun;
        // A new hit can first be visible only ten samples before impact.
        const ready=handoff?smooth(((cue?.until??1)*60-3)/7):1;
        // Leave already crowded ball protection to the contact solver.
        const room=on && target.actionId===A.BallProtect?smooth((distance-.83)/.42):1;
        // The forecast may not see the resuming walk when the feet stop.
        // Retain the check briefly, then ease into or out of a longer rest.
        const rest=a===A.Idle?smooth((guardAge-.075)/.13):0;
        const resume=cue?.next===A.Walk?smooth((.16667-(cue.until??1))/.13):0;
        const weight=(a===A.GuardStance?0:.94)*(1-rest*(1-resume))*room*ready*(threat?smooth((gap-2.35)/1.35):1);
        const slide=clamp((response.vx*across.x+response.vy*across.z)/2,-1,1);
        const laneSide=local.dot(across)*unit;
        // Once the passer starts to send, stay with the chest rather than
        // switching hands to chase the departing ball across the body.
        const sending=on && (target.actionId===A.PassChest || target.actionId===A.PassBounce ||
          target.actionId===A.PassLob || target.actionId===A.JumpPass);
        const peel=sending?smooth(target.actionAge/.14):0;
        const shade=on?mix(laneSide,dx*across.x+dz*across.z,peel):dx*across.x+dz*across.z+.32*clamp(laneSide,-1,1);
        const check=.5+.5*side*Math.tanh(4*shade+.65*slide+.81*response.side);
        const support=(+feet[i].planted)-(+feet[1-i].planted);
        const brake=clamp(.5+.22*support+.28*run*stagger);
        const close=smooth((3.55-gap)/2.42);
        const route=on?0:close*(a===A.DenyStance?1:.72);
        const closeout=onballCues[9];
        const checking=a===A.Closeout||a===A.Contest?
          smooth((p.actionPhase-closeout.brake)/(closeout.check-closeout.brake))*
          (1-smooth((p.actionPhase-closeout.show)/(1-closeout.show))):0;
        const show=(1-peel)*check*(on?close*(.91+.09*near+.26*checking):route);
        const pursue=smooth((speed-1.04)/2.38)*(1-.84*Math.max(near,on?close:0));
        const track=clamp((local.y-shoulder.y)*unit,-.56,.42);
        // X04 drop step returns to the actual opposing arm swing. X03
        // brakes into a short check and folds as the support transfers.
        const u=dir(side*(.28+.26*near+.46*route*check+.16*show),
          -.98+show*(.64+.23*brake),-.23+.54*show+.14*brake);
        const f=dir(side*(.03+.14*near+.58*route*check-.28*show),
          -.68+.39*near+.22*brake+show*(1.06+(on?.56*track:.12)),.64+.46*show);
        // Keep the keyed stance and let the shuffle carry its lateral line.
        if(a===A.GuardStance){
          const palm=dir(0,-.35,1);
          normal.copy(palm.addScaledVector(fingers,-palm.dot(fingers)).normalize());
        }else if(a===A.GuardShuffleL||a===A.GuardShuffleR){
          const lift=.22*check+.10*brake+.06*side*slide-(on?0:.38);
          u.copy(dir(side*(.73+.44*lift),-.69+lift,-.13+.14*lift));
          f.copy(dir(side*(.68+.56*lift),-.73+lift,.11+.20*lift));
          normal.lerp(dir(0,-.35,1).normalize(),weight*(1-pursue)).normalize();
        }
        u.normalize().lerp(dir(side*.24,-Math.cos(upper),Math.sin(upper)),pursue).normalize();
        f.normalize().lerp(dir(-side*.05,-Math.cos(lower),Math.sin(lower)),pursue).normalize();
        goal.lerp(shoulder.clone().addScaledVector(u,armLength).addScaledVector(f,foreLength),weight);
        pole.lerp(u.sub(f).normalize(),weight);
        fingers.lerp(f,weight).normalize();
      }
      // Low loose hands in help, long lateral forearms at the perimeter.
      // Carry the checking hand through the takeoff into the keyed swat.
      if(!contact&&(helpLoad||denyWidth||liftRead||vertical)){
        const shade=.5+.5*side*Math.tanh(lane/17);
        const hang=dir(side*(.33+.13*shade+.12*run),-.96,-.24+.15*shade).normalize();
        const low=dir(side*(.22+.14*run),-.93,.25+.22*shade).normalize();
        if(liveGuard&&pursuit){
          hang.lerp(dir(side*.24,-Math.cos(upper),Math.sin(upper)),pursuit).normalize();
          low.lerp(dir(-side*.05,-Math.cos(lower),Math.sin(lower)),pursuit).normalize();
        }
        const u=dir(side*.84,-.53+.08*shade,-.1).normalize();
        const f=dir(side*.86,-.52+.11*shade,.13).normalize();
        const wide=denyWidth;
        const reach=wide+helpLoad;
        const lowMix=reach?helpLoad/reach:0;
        u.lerp(hang,lowMix);f.lerp(low,lowMix);
        const cover=side===highSide?liftRead:0;
        const weight=mix(reach,1,liftRead);
        const up=weight?cover/weight:0;
        // As a shooter gathers inside the checking arm, open the elbow
        // outboard before the ball reaches it. Never swap sides in flight.
        const pocket=up&&a===A.Contest&&handler?.actionId===A.ShotGather&&carrying?
          smooth((1.18-distance)/.35)*smooth((p.actionAge+.016)/.115):0;
        u.lerp(dir(side*(.64+.33*pocket),.22,.73-.69*pocket),up).normalize();
        f.lerp(dir(side*(-.16+.28*pocket),.97,.20-.17*pocket),up).normalize();
        goal.lerp(shoulder.clone().addScaledVector(u,armLength).addScaledVector(f,foreLength),weight);
        pole.lerp(u.sub(f).normalize(),weight);
        fingers.lerp(f,weight).normalize();
        const palm=dir(-side*lowMix*(1-up),-.25*(1-up),1-.8*lowMix*(1-up));
        normal.lerp(palm.addScaledVector(f,-palm.dot(f)).normalize(),weight).normalize();
        if(vertical){
          // Open the elbows clear of the gather, forearms upright and palms
          // forward. Ease off into the existing block or pass follow-through.
          const upper=dir(side*.51,.84,.18).normalize();
          const lower=dir(-side*.14,.98,.12).normalize();
          goal.lerp(shoulder.clone().addScaledVector(upper,armLength).addScaledVector(lower,foreLength),vertical);
          pole.lerp(upper.sub(lower).normalize(),vertical);
          fingers.lerp(lower,vertical).normalize();
          normal.lerp(dir(0,-.12,1).normalize(),vertical).normalize();
        }
      }
      if(!contact&&!meet&&!anticipate&&!tipping&&!earlyGrip&&!accent.brace&&!liftRead&&!vertical)
        shadeDrive?.arm(side,chest,shoulder,goal,pole,fingers,normal,upper,lower);
      if(!contact&&accent.brace>0){
        const shift=clamp(local.dot(across)/65,-1,1);
        const load=.42*breathe+.41*accent.brace+.34*side*shift;
        goal.addScaledVector(dir(-side*1.25*load,2.85*load,-3.5*load),accent.brace);
        pole.lerp(dir(side*(.7+.42*load),-.76,-.32+.26*breathe),.055*accent.brace);
      }
      if(around&&!twoUp&&side!==hand){
        // Bring the guide down from the fake and fold it across the next
        // load. A low wrap cannot leave the opposite palm overhead.
        const open=smooth((dunkTime-.46)/.48)*(1-smooth((dunkTime-1.08)/.62));
        const elbow=v(side*(8+6*open),-11+6*open,14+3*open);
        goal.copy(elbow.applyQuaternion(chest)).add(shoulder);
        normal=v(-side,-.42,.67).applyQuaternion(chest).normalize();
        fingers=v(-side*.18,-.38,1).applyQuaternion(chest).normalize();
        pole=v(side*.68,-1,-.46).applyQuaternion(chest);
      }
      if(outlet&&!holding&&sendAge<.19&&!contact){
        followPass(goal,shoulder,armState.sent,fingers,normal,pole,chest,outlet.aim,sendAge,side,side===sendSide,bouncePass);
      }
      if(throwOut){
        const leading=side===sendSide;
        const height=leading?22:12;
        const reach=v(side*(leading?-1:3.8),height,13.5).applyQuaternion(chest).add(shoulder);
        goal.lerp(reach,throwOut);
        const direction=v(-side*.14,.58,1).normalize().applyQuaternion(chest);
        fingers.lerp(direction,throwOut);
        normal.lerp(v(-side*.52,-.45,1).normalize().applyQuaternion(chest),throwOut);
        pole.lerp(v(side*.62,-1,-.3).applyQuaternion(chest),throwOut);
      }
      if(anticipate&&!deflecting(s,p)){
        const point=intercept.clone().add(v(side*(r+.22),-3.2,-5.24))
          .applyQuaternion(chest).add(pose[Joint.Chest].at);
        goal.lerp(point,anticipate);
        normal.lerp(v(-side,.02,.4).applyQuaternion(chest).normalize(),anticipate);
        fingers.lerp(v(side*.25,.54,1).applyQuaternion(chest).normalize(),anticipate);
        pole.lerp(v(side*.68,-1,-.22).applyQuaternion(chest),anticipate);
      }
      if(contact){
        const trail=ordinary?.free?goal:undefined;
        const guide=side!==hand;
        const under=shoot?smooth((local.y-shoulder.y+13)/24):0;
        if(stripped||earlyGrip){
          normal=v(-side,.02,.4).applyQuaternion(chest).normalize();
          fingers=v(side*.24,.54,1).applyQuaternion(chest).normalize();
        }else if(reverseGrip&&!twoUp){
          normal=local.clone().sub(shoulder).normalize().lerp(v(-side,-.54,.3).applyQuaternion(chest),.48).normalize();
          fingers=v(.16*side,-.48,1).applyQuaternion(chest).normalize();
        }else if(twoUp){
          const wave=smooth((local.y-shoulder.y-5)/16);
          normal=v(-side,.47*wave,.33-.48*wave).applyQuaternion(chest).normalize();
          fingers=v(side*.3,.49+.42*wave,1-1.39*wave).applyQuaternion(chest).normalize();
          normal.lerp(local.clone().sub(shoulder).normalize(),.48*wave).normalize();
        }else if(board||feeding||prePass>.42||pumping){
          normal=v(-side,.02,.4).applyQuaternion(chest).normalize();
          fingers=v(side*.24,.54,1).applyQuaternion(chest).normalize();
        }else if(dribble && !both){
          normal=dir(-side*.12,-1,.12+.28*push.reach).normalize();
          fingers=dir(-side*.17,.19,1).normalize();
        }else if(guide || both && !shoot){
          normal=dir(-side,.02,.4).normalize();
          fingers=dir(.24*side,.42,1).normalize();
        }else{
          normal=dir(-side*(.7-.47*under),under,1-.43*under).normalize();
          fingers=dir(.04*side,1-under*1.38,.18+under).normalize();
        }
        if(ordinary&&sharing&&!guide&&ordinary.f<4.75){
          const roll=smooth((ordinary.f-.95)/3.8);
          normal=dir(-side,.02,.4).normalize().lerp(dir(-side*.12,-1,.12+.28*push.reach).normalize(),roll).normalize();
          fingers=dir(side*.24,.42,1).normalize().lerp(dir(-side*.17,.19,1).normalize(),roll).normalize();
        }
        if(reboundHold&&!board&&!guide){
          const wrap=1-smooth((s.live-foldAt)/.05);
          normal.lerp(v(-side,.02,.4).applyQuaternion(chest).normalize(),wrap).normalize();
          fingers.lerp(v(side*.24,.54,1).applyQuaternion(chest).normalize(),wrap).normalize();
        }
        if(a===A.PostBackDown&&holding&&!guide){
          // Roll over the top in the direction of reach. A vertical palm
          // doubles back along the forearm when the elbow straightens.
          const out=local.clone().sub(shoulder).normalize();
          const top=Math.abs(out.y)<.99?v(0,1,0).addScaledVector(out,-out.y).normalize():across;
          normal.copy(out).multiplyScalar(.6).addScaledVector(top,-.8);
          fingers.copy(out).multiplyScalar(.8).addScaledVector(top,.6);
        }
        if(dunk&&!guide)dunkPalm(s,p,pose,local,hand,r,shoulder,normal,fingers);
        if(extension?.pocket&&guide&&holding&&!earlyGrip&&!stripped&&s.phase===P.Carry){
          // Keep the guide fingers upright as the ball clears the brow.
          fingers.lerp(dir(side*.1,1,.12).normalize(),extension.pocket);
        }
        if(extension?.pocket&&!guide&&!earlyGrip&&!stripped&&holding&&s.phase===P.Carry){
          // Cock the hand behind the rising ball. The fingers point up
          // past the back seam, then roll toward the basket on release.
          const roll=.50-.32*extension.extend;
          normal.lerp(dir(-side*.18,roll,1).normalize(),extension.pocket).normalize();
          fingers.lerp(dir(side*.09,1,-roll).normalize(),extension.pocket).normalize();
        }
        if(retreat&&!guide)retreat.grip(normal,fingers,armState);
        fingers.addScaledVector(normal,-fingers.dot(normal)).normalize();
        if(acrossCatch&&side===-reachSide){
          // Roll the working palm from the side of the ball to the top.
          const retain=1-smooth((p.actionPhase-.66)/.26);
          normal.lerp(dir(-side,.02,.4).normalize(),retain).normalize();
          fingers.lerp(dir(.24*side,.42,1).normalize(),retain).normalize();
          fingers.addScaledVector(normal,-fingers.dot(normal)).normalize();
        }
        if(inStride && !transfer && both){
          const faceGrip=yawPitch(yaw+spread);
          normal=v(-side,.06,.32).applyQuaternion(faceGrip).normalize();
          fingers=v(side*.32,.36,1).applyQuaternion(faceGrip).normalize();
        }
        if(cradled&&both&&side===hand){
          const roll=smooth((ageIn-.161)/.039);
          normal.lerp(dir(-side*.12,-1,.12+.28*push.reach).normalize(),roll).normalize();
          fingers.lerp(dir(-side*.17,.19,1).normalize(),roll).normalize();
          fingers.addScaledVector(normal,-fingers.dot(normal)).normalize();
        }
        if(split&&holding&&!guide&&!stripped&&!earlyGrip&&!prePass&&!intake)
          split.palm(normal,fingers);
        const socket=receiver||screenedCatch||waiting?local:inStride&&meet>0?pocket:meet>0?dir(hand*6,hip.y+21,24):inbound&&p.actionPhase<.12?
          dir(hand*3,77,18):local;
        goal=socket.clone().addScaledVector(normal,-r-1.15).addScaledVector(fingers,-3.74);
        if(screenedCatch&&!holding)goal.lerp(shoulder,.124*(1-smooth((p.actionAge-.067)/.078)));
        if(dribble && !both){
          const flight=smooth((.78-local.y*unit)/.4);
          if(grip28&&side===hand){
            const heldY=chestY28+shoulder.clone().sub(pose[Joint.Chest].at)
              .applyQuaternion(chest.clone().invert()).applyQuaternion(grip28).y;
            goal.y=Math.max(goal.y,mix(heldY,shoulder.y,smooth((.63-local.y*unit)/.24))-22.1);
          }else{
            goal.y=Math.max(goal.y,shoulder.y-(a===A.BallProtect?27:retreat?.limit??22.1));
          }
          goal.addScaledVector(forward,-flight*2.2);
        }
        pole=active?dir(side*(.15-.13*drive),-.79,-1.12):dir(side*(dribble?.22:.47),-1,-.4);
        if(ordinary?.free){
          const f=ordinary.f;
          goal.y+=f<10?4*smooth((f-ordinary.releaseAt)/.55):3.5*smooth((15-f)/.7);
          if(trail)goal.lerp(trail,ordinary.peel);
        }
        if(twoUp){
          const clear=smooth((local.y-shoulder.y-8)/11);
          pole.lerp(v(side*1.08,-.49,.74).applyQuaternion(chest),clear);
        }
      }
      if(split&&holding&&contact&&side!==hand&&peel&&!stripped&&!earlyGrip&&!prePass&&!intake)
        gesture.steer(side,chest,shoulder,goal,pole,fingers,normal,peel);
      if(rimAge<.51&&!contact&&!down)
        peelReverse(rimAge,side,chest,shoulder,armState.sent,goal,fingers,normal,pole);
      const tip=tipping&&side===looseSide;
      if(tip){
        const outward=looseGrip.clone().sub(shoulder).normalize();
        normal=outward.lerp(v(0,.8,0),.34).normalize();
        fingers=armState.fingers.clone().normalize();
        fingers.addScaledVector(normal,-fingers.dot(normal)).normalize();
        goal=looseGrip.clone().addScaledVector(normal,-r-1.17).addScaledVector(fingers,-3.65);
        goal.lerp(lastCuff.clone().add(looseGrip),.46*(1-smooth((tipAge-.008)/.04)));
        pole=v(side*.5,-.92,-.34).applyQuaternion(chest);
      }
      offer?.reach(pose,side,shoulder,local,r,goal,fingers,normal,pole);
      if(pushAge>0 && pushAge<.17){
        // Follow the actual grip out of the pocket. A nearby teammate
        // needs a higher, shorter push to clear the space between heads.
        const reach=1-(1-clamp(pushAge/.072))**2;
        const follow=1-smooth((pushAge-.06)/.11);
        goal.lerp(dir(side*(r+1+reach),-1.6+reach*(10+7*closeOutlet),
          -6.2+reach*(15-10*closeOutlet)).add(previousSocket),follow);
        fingers.lerp(dir(side*.15,.27+closeOutlet*.4,1).normalize(),follow).normalize();
        normal.lerp(dir(-side*.75,-.25,.5).normalize(),follow).normalize();
        pole.lerp(dir(side*.6,-.8,-.43),follow);
      }
      if(ordinary?.guide&&!contact){
        normal.lerp(dir(-side*.12,-1,.12+.28*push.reach).normalize(),ordinary.guide).normalize();
        fingers.lerp(dir(-side*.17,.19,1).normalize(),ordinary.guide).normalize();
      }
      // A pass may depart between samples. Let the shaded arm finish
      // withdrawing across the guard-to-idle change without delaying a catch.
      const leavePass=s.phase===P.Pass && s.team!==p.team && !contact && !tip &&
        !anticipate && !meet && !intake && !holding && !block && !fall.active &&
        (a===A.Idle || a>=A.GuardStance && a<=A.Closeout);
      // The hand can change assignments faster than the shoulder can turn.
      // Spread the new reach over the brake, leaving committed touches alone.
      const changing=guard && marked && s.phase===P.Carry &&
        !contact && !tip && !meet && !anticipate && !fall.active && !p.stun && !jump;
      const arrival=a===A.DenyStance && speed>1.6 || a===A.Closeout && target?.actionId===A.CatchBall;
      const screen=cue?.next===A.ScreenOver || cue?.next===A.ScreenUnder;
      const available=screen?smooth(((cue?.until??1)*60-5)/5):1;
      const pivotRead=a===A.Walk && p.actionPartner<0?smooth((sweepRate-3)/4)*.72*available:0;
      const releaseWide=foldAge<.14&&!contact&&!tip&&!meet&&!anticipate&&!holding&&!intake&&
        !block&&!jump&&!p.stun&&!fall.active&&!s.stop?1-smooth(foldAge/.14):0;
      const brakeIn=Math.max(releaseWide,changing?(arrival?1-smooth((guardAge-.055)/.13):pivotRead):0);
      const weight=brakeIn?ease(mix(34,10,brakeIn)):leavePass?ease(16):ordinary?.free?ease(34):contact||tip?1:ease(34);
      const free=!contact&&!tip || (dribble && !both && local.y*unit<.68);
      // Keep the cuff outboard during low carries, passing the raised knee
      // on its outside. Ease the clearance out above the waistband.
      if(free){
        const outside=side*goal.clone().sub(hip).dot(lateralAxis);
        const clear=smooth((hip.y+13-goal.y)/12);
        goal.addScaledVector(lateralAxis,side*Math.max(0,b.hip+10-outside)*clear);
        if(side!==hand && (transfer||carryDribble) && holding){
          const through=clamp((b.hip+10-outside)/9);
          goal.y+=Math.max(0,hip.y+11-goal.y)*through;
        }
      }
      if(contact || key)clearWrist(goal,pose[Joint.Chest].at,chest,side);
      retreat?.arm(side,hand,chest,shoulder,goal,pole,fingers,normal);
      if(side===hand&&slow&&'elbow' in slow&&slow.elbow)
        pole.lerp(lateralAxis.clone().multiplyScalar(1.38*side).addScaledVector(forward,-.57).setY(-.47),slow.elbow);
      goal.sub(shoulder).clampLength(0,armLength+foreLength-.17);
      // Preserve reach as the wrist sweeps an arc to avoid snapping the elbow shut.
      const radius=releaseWide?mix(armState.target.length(),goal.length(),weight):0;
      if(init)armState.target.copy(goal);
      else armState.target.add(goal.sub(armState.target).multiplyScalar(weight).clampLength(0,dt*(brakeIn?mix(380,142,brakeIn):offer&&inbound?500:380)));
      if(releaseWide)armState.target.setLength(mix(armState.target.length(),radius,releaseWide));
      armState.pole.lerp(pole,ease(mix(28,12,brakeIn)));
      const preparing=meet>0&&!frame.contact;
      if(receivePost&&postAge<.095&&receivingLoad>0){
        const turn=1-smooth(postAge/.095);
        fingers.lerp(armState.fingers,.21*turn);
        normal.lerp(armState.normal,.21*turn);
      }
      armState.fingers.lerp(fingers,ease(preparing?23+27*meet:contact?50:23));
      armState.normal.lerp(normal,ease(contact?50:23));
      retreat?.fold(armState.target,pose[arm].at,pose[arm+2].at,shoulder,side===hand,dt);
      const settling=!frame.contact&&(intake||sendAge<.46||a===A.PassChest||a===A.PassBounce||a===A.PassLob);
      if(settling){
        const near=armState.fingers.clone().setLength(7.4).add(armState.target).add(shoulder).sub(hip);
        const height=1-smooth((Math.abs(near.y)-9)/8);
        const depth=1-smooth((Math.abs(near.dot(forward))-5.7)/8);
        const room=Math.min(5,Math.max(0,b.hip+13.5-side*near.dot(lateralAxis)));
        armState.target.addScaledVector(lateralAxis,side*room*height*depth);
      }
      if(settling && intake){
        // Bring the knuckles and finger tips round the shirt on the way
        // from the running arm to the catch. The held palm owns its socket.
        const tip=armState.target.clone().add(shoulder).add(armState.fingers.clone().setLength(6.8));
        const arc=tip.clone();
        clearWrist(arc,pose[Joint.Chest].at,chest,side);
        armState.target.add(arc.sub(tip).clampLength(0,5.8));
      }
      if(settling || holding&&carryDribble || s.phase===P.Tell && p.index===s.owner)
        clearThigh(armState.target,shoulder,armState.fingers,pose[leg].at,pose[leg+1].at,lateralAxis,side);
      // A new assignment can be beyond the player who just lost the
      // ball. Fold against that body without drawing the check back
      // from the live handler.
      const runner=a<=A.Sprint||a===A.Closeout;
      const switching=!runner&&(!!shadeDrive||a===A.DefenderRecover);
      if(!contact&&!tip&&!meet&&!anticipate&&!holding&&!intake&&!fall.active&&(!block||switching)&&!jump&&
          !p.down&&!p.stun&&!s.stop&&!s.ultimate&&(runner||switching)){
        const wrist=armState.target;
        for(const q of s.players){
          if(switching&&(q.index===s.owner||q.index===p.actionPartner))continue;
          if(q.team===p.team||q.down||q.air||(q.actionId>A.Sprint&&q.actionId!==A.CelebrateScore))continue;
          const dx=q.x-p.x,dz=q.y-p.y,gap=Math.hypot(dx,dz);
          if(gap>=1.15||gap<.01)continue;
          const x=dx/gap,z=dz/gap,wx=(shoulder.x+wrist.x)*unit,wz=(shoulder.z+wrist.z)*unit;
          const reachTo=wx*x+wz*z,acrossFrom=wx*z-wz*x;
          const room=switching&&shadeDrive ? .43 : .36;
          const fold=Math.max(0,reachTo+room-gap)*(1-smooth((Math.abs(acrossFrom)-.19)/.24));
          if(fold>0){
            wrist.x-=fold*x/unit;wrist.z-=fold*z/unit;
            wrist.y-=.38*fold/unit;
          }
        }
      }
      turnaround?.wrist(side,hand,armState,shoulder,chest,local,r);
      if(frame.contact||stripped||tip)seatPalm(armState.target,shoulder,armState.fingers,armState.normal,tip?looseGrip:local,r);
      const brace=fall.brace(armState.target,shoulder,armState.fingers,armState.normal,armState.pole);
      const hinge=armState.bend(armState.target,armState.pole,shoulder,pose[Joint.Chest].at,chest,side,init||!!turnaround?.entry,dt);
      const fitted=split&&!stripped&&!earlyGrip&&!prePass&&!intake&&!anticipate&&!meet&&!fall.active&&(holding||follow)
        ?euroArm(side,hand,p.actionPhase,holding,shoulder,pose[Joint.Chest].at,local,across,forward,r,armState,hinge,gripPressure,compactDraw)
        :undefined;
      const cuff=fitted??armState;
      if(wrap39)wrap39.arm(side,shoulder,chest,local,r,armState,hinge);
      if(feeding)armState.sent.copy(armState.target);
      else if(reverseGrip&&holding)armState.sent.copy(armState.target).applyQuaternion(chest.clone().invert());
      const palmSeat=shoulder.clone().add(cuff.target);
      let digit=cuff.fingers,seatNormal=cuff.normal;
      if(stepShot&&side===hand&&holding&&contact&&scoringStyle(p)===ScoreStyle.BetweenRetreat){
        const active=(p as PlayerState & {stroke?:SplitStroke}).stroke;
        if(!active?.splitActive||active.stage===7&&active.owner===p.index&&active.hand===-hand){
          const roll=betweenSeat(local,shoulder,side,forward,across,digit,seatNormal);
          if(roll){
            digit=digit.clone().applyQuaternion(roll);
            seatNormal=seatNormal.clone().applyQuaternion(roll);
            palmSeat.sub(local).applyQuaternion(roll).add(local);
          }
        }
      }
      const wrist=reach(pose,arm,shoulder,palmSeat,fitted?.hinge??hinge,
        armLength,foreLength,v(1,0,.16*side).applyQuaternion(chest));
      const seat=wrap39?holding&&(side===hand||wrap39.guide>.5):contact||tip;
      const curl39=wrap39&&side===hand?wrap39.curl:undefined;
      const postPalm=turnaround&&side===hand?turnaround.finish(hand,pose[arm+1].at,wrist,local):undefined;
      const relaxedCurl=postPalm&&follow&&!seat?postPalm.curl:.47;
      // The loaded Euro finger pads compress by a tenth of a millimetre.
      // The lifted shooter bows from the solved forearm. A court-down
      // finger target would point straight back at a rising elbow.
      let aim=postPalm?.fingers??digit,pad=postPalm?.normal??seatNormal;
      if(follow&&side===hand&&stepShot&&scoringStyle(p)===ScoreStyle.BetweenRetreat){
        const lower=wrist.clone().sub(pose[arm+1].at).normalize();
        const bow=smooth((lower.y+.25)/1.15);
        const drop=smooth((p.actionPhase-.73)/.20);
        const hinge=across.clone().addScaledVector(lower,-across.dot(lower)).normalize();
        aim=lower.applyAxisAngle(hinge,1.10*bow*(1-drop));
        pad=hinge.cross(aim).normalize().lerp(pad,drop);
        aim.lerp(postPalm?.fingers??digit,smooth((p.actionPhase-.86)/.14));
      }
      grip(pose,arm,wrist,aim,pad,curl39??(brace?.47-.4*brace:contact?.22:guard||high||a===A.CallForBall&&side===gesture.side&&gesture.weight>.22?.15:key?.[4]==='fist'?.89:relaxedCurl),
        contact||guard||tip?.76:.36,seat?{center:tip?looseGrip:local,radius:fitted&&holding?r-.0001/unit:r}:undefined);
    }
    // A live dribble has already left the catch. Let a pull-up
    // collect that bounce instead of resuming the high receiving grip.
    const pullGather=gathering&&priorMove===A.Dribble&&p.shotCue===1&&!p.lay;
    if(screenedCatch||pullGather)wing=false;
    const setShot=gathering && !dunkLoad && !pumping && !p.lay && holding;
    // A retreat during the gather can switch to Fadeaway while X is still down.
    // Clear the set-shot latch until the ball actually leaves the hands.
    const released=a===A.Jumper || (a===A.Fadeaway && !!(p.actionFlags&F.ReleasePassed));
    // A complete, uncovered gather has time to go through the forefoot.
    // A short pull-up, a fake or an unconfirmed horizon retains its own timing.
    const closeTime=Math.max(0,p.actionSpan-p.hold);
    const freeSet=setShot && a===A.ShotGather && p.shotCue===1 && p.shotCoverage===0 &&
      !s.ultimate && !cue?.fake && p.actionSpan>0 && (cue?.release??cue?.through??0)>=.95*p.actionSpan &&
      s.players.every(q=>q.team===p.team || Math.hypot(q.x-p.x+(q.vx-p.vx)*closeTime,
        q.y-p.y+(q.vy-p.vy)*closeTime)>3);
    if(init||a!==A.Jumper)openRelease=freeSet?(cue?.release??0):0;
    if(setShot)shooting=true;
    else if(!released)shooting=false;
    const age=s.live-receive;
    const folded=wing && holding && age<.46;
    // The pass can glance off a hand and stay loose for a few ticks.
    // Keep reaching through the deflection without owning the flight.
    const spill=wing && s.phase===P.Loose && !down && age<.21;
    if(setShot || (released && shooting) || (wing && meet>0) || folded || spill){
      // Match the normalized gather, the first free tick and the time
      // since release. Short receipts and drives can break out early.
      const clock=setShot?gatherClock(p.actionPhase,p.hold,cue?.release,wing?age:Infinity):released?35+60*p.actionAge:
        spill?-18-passOffset*(1-smooth(age/.075))+Math.max(0,60*age-1):
        meet>0?-18-until:Math.min(0,-18+Math.max(0,60*age-1));
      const settle=folded && (!transfer||acrossCatch) && (a<=A.Walk || a===A.Run || intake || setShot);
      const start=settle?(1-smooth((speed-1.4)/1.5))*(1-smooth((age-.35)/.1))*(1-foldOff):0;
      const entry=smooth((s.live-approachAt+.008)/.118);
      const weight=setShot?Math.max(start,wing && age<.45?1:smooth(clock/5)):
        spill?passBlend*(1-smooth((age-.067)/.143)):
        released?1-smooth((clock-59)/17):meet>0?Math.min(meet,entry):
          Math.min(entry,Math.max(start,1-smooth((age-.05)/.18)));
      if(wing&&meet>0){passOffset=until;passBlend=weight;}
      // A wing catch can run straight into a live dribble. End the
      // two-hand fold with the catch so it cannot lift the first bounce.
      const foldWeight=driveIn?Math.min(weight,catchWeight):weight*(1-(faceSwing?.weight??0));
      rise(pose,clock,foldWeight*gatherBlend,yaw,setShot||released?hand:reachSide,jump,local,frame.contact?1:0,r,
        setShot&&(!wing||(cue?.release??0)>.61)?cue?.release:undefined,
        setShot?(ball,clock)=>fitBall.avoid(s,p,ball,clock):undefined,openRelease,p.hold,p.actionSpan,rising,heldAim);
    }
    // Keep the court-space socket independent of the final posed turn.
    // Feeding that rotation back into the next sample spirals the ball inward.
    if(frame.contact&&folded&&speed<2.2)previousSocket.copy(local);
    transport(pose,local,dt,init||!!wrap39,frame.contact,inbound?0:meet?1-smooth((until-1)/6):1,spinUp);
    releasePose(s,p,pose,hand,frame.contact,dt,init,local,r);
    if(extension&&stepShot&&!frame.contact&&s.owner===p.index&&s.phase===P.Shot&&
       !s.blocked&&!p.down&&!p.stun&&(p.actionFlags&F.ReleasePassed)){
      const arm=armJoint(hand),wrist=pose[arm+2].at;
      const roll=betweenFollow(p,pose[arm+1].at,wrist,pose[arm+3].at,across);
      if(roll)carryPalm(pose,hand,wrist.clone(),roll);
    }
    if(!ordinary)turnSpin(s,p,pose,local,hand,frame.contact,dt,init);
    stabilize(pose,origin,jump,down,dt,init||!!split?.stepping||!!turnaround?.stance||!!wrap39&&holding||!!retreat&&a===A.StepBack&&!stepShot&&p.crossAge<.001,a===A.PostDropStep?p.actionPhase:-1,
      (a===A.Fadeaway||a===A.HookShot)&&holding&&!s.ultimate&&!s.oop,a===A.Idle||a===A.Walk,
      fade?.receiving);
    rockShot(pose,origin,freeSet?p.actionPhase:0,init);
    if(freeMove?.heel)rollFromCut(pose,origin,s.live,freeMove.side,freeMove.heel,freeMove.trail);
    if(!fade)oneLegFade.exit(pose,dt,frame.contact||frame.guided);
    fade?.support(pose,origin);
    fade?.arms(pose,local,r,frame.contact);
    ordinary?.solve(pose,origin,local,r);
    // Translate the fitted body and held socket together. The free ball
    // continues under flight.ts from the last point of contact.
    origin.y=displayLift;
    recoil(pose,p.z+reverseLift*unit,dunkTime,takeoff,s.dunkApex??0,s.playDuration??0,
      Math.sign(p.faceX),!!reverseGrip,s.live,init,origin);
    boardTouch(s,p,pose,local,hand,frame.contact,init,r,cue);
    if(!frame.contact)fall.cushion(pose);
    impact.finish(pose,origin,hand,frame.contact);
    relayCatch(s,p,pose,local,hand,r,frame.contact,init);
    ordinaryContact=frame.contact;
    if(ordinary?.loose){frame.contact=false;frame.guided=true;}
    if(helix){
      helixBase(helix,p,b,pose,s);
      frame.contact=spinHands.fit(helix,p,s,pose,origin,local,r,fitBall,init);
      frame.guided=!frame.contact&&helix.phase*78<66;
    }else if(frame.contact&&(a===A.Dribble||finishCue)){
      spinHands.approach(pose,local,p,s.live,cue?.next===A.UltimateExec?cue.until:undefined,r,init);
      // A rising free bounce can enter the windup before either hand
      // reaches it. Show its ordinary path without assigning a grip.
      if(finishCue&&local.y+origin.y>incomingHeight){frame.contact=false;frame.guided=true;}
    }
    if(pocketTurn&&frame.contact&&!frame.guided)turnPocket(pose,hand,local,r,pocketTurn);
    // Solve on the working rig before gait layers can substitute a cached pose.
    if(sky&&!stripped){
      if(frame.contact)ball.copy(local).add(origin);
      postExit(s,p,frame,postStroke,init?0:dt,r,unit);
      sky.finish(pose,hookWrist,dt,init,frame.contact,ball,origin,r);
      if(frame.contact)local.subVectors(ball,origin);
    }
    if(frame.contact||frame.guided)ball.copy(local).add(origin);
    if(frame.contact&&meet&&chasingPass){
      lastTouch.copy(ball);
      const offset=local.clone().sub(pose[Joint.Chest].at).applyQuaternion(pose[Joint.Chest].rotation.clone().invert());
      looseSide=offset.x>0?1:-1;
      lastCuff.copy(pose[armJoint(looseSide)+2].at).sub(local);
    }
    if(strokeCue&&frame.contact)applyStroke(strokeCue,pose,local,r,forward,across);
    if(hesitationLoad28?.release && frame.contact && !earlyGrip && !catchWeight)
      followDribble(pose,hand,local,r,across,hesitationLoad28.mps,hesitationLoad28.release);
    passPost?.();
    naturalGait.free.fill(0);naturalGait.brake.fill(0);
    const groundedCheck=a===A.Contest&&response.groundedRead&&carrying&&handler?.actionId===A.Dribble;
    frame.pose=freeGait.sample(pose,s,p,origin,phase,span,base,yaw,dt,init,
      frame.contact||frame.guided||block&&!groundedCheck||holding||dribble||inStride||tipping||down||jump>.01,
      guard,runCheck,armDrive,cue?.next,cue?.until,cue?.seconds?Math.hypot(cue.vx,cue.vy):undefined);
    frame.speed=pace;
    walkBall.sample(s,p,pose,cue,hand,phase,yaw,base+chestOffset,travelAngle,lane,
      push.reach,dt,init,!!(bounce&&frame.contact&&!frame.guided&&!accent.driveLaunch&&
        !prePass&&!anticipate&&!meet&&!intake&&!tipping&&!stripped&&!earlyGrip&&!catchWeight&&
        !inStride&&!fall.active&&!jump&&!down&&!guard&&!shoot&&!block&&!board),local,r);
    frame.lift=(jump+origin.y)*.018;
    if(!drag&&!retreat&&(a===A.Crossover_L||a===A.Crossover_R)&&bounce&&frame.contact&&!both&&
        !prePass&&!earlyGrip&&!intake&&!tipping&&!anticipate&&!meet&&!catchWeight&&!stripped&&!down&&
        s.phase===P.Carry&&!s.stop&&!s.ultimate&&!s.oop&&!s.blocked&&!p.actionFlags)
      frame.pose=crossFit(s,p,pose,local,r,hand,lane*unit,yaw,dt,init,crossEntry,cue?(cue.until??1):undefined);
    frame.pose=quickFollow(s,p,frame.pose,yaw,dt,init,
      !drag&&dribble&&!!bounce&&frame.contact&&!both&&!prePass&&!down&&!jump&&!earlyGrip&&!intake&&
      !tipping&&!meet&&!catchWeight&&!stripped&&s.phase===P.Carry&&!s.stop&&!s.ultimate&&!s.oop&&!s.blocked,hand);
    if(!drag&&!retreat&&(a===A.Crossover_L||a===A.Crossover_R)&&bounce&&frame.contact&&!both&&!frame.guided&&speed<.12&&
        !prePass&&!down&&!jump&&!earlyGrip&&!intake&&!tipping&&!anticipate&&!meet&&!catchWeight&&!stripped&&
        s.phase===P.Carry&&!s.stop&&!s.ultimate&&!s.oop&&!s.blocked&&!p.actionFlags&&hand*lane*unit>.06)
      frame.pose=crossPost(s,p,frame.pose,origin,hand,previousDribble,init,dt);
    previousDribble=a===A.Dribble&&!!bounce&&s.owner===p.index&&s.phase===P.Carry&&pace>.14;
    if(!drag&&!retreat&&(a===A.Crossover_L||a===A.Crossover_R)&&bounce&&frame.contact&&!both&&!frame.guided&&
        !prePass&&!earlyGrip&&!intake&&!tipping&&!anticipate&&!meet&&!catchWeight&&!stripped&&!down&&
        s.phase===P.Carry&&!s.stop&&!s.ultimate&&!s.oop&&!s.blocked&&!p.actionFlags)
      frame.ball=crossFlight(s,p,frame.pose,ball,origin,r,hand,lane*unit,init,previousSocket);
    const crossDribble=a===A.Crossover_L||a===A.Crossover_R;
    const freeAction=a===A.Dribble||a===A.Hesitation||a===A.BallProtect||crossDribble||spin||
      (a===A.StepBack&&!stepShot&&(!retreat||p.actionPhase>.61));
    const lateCatch=a===A.CatchBall&&p.actionPhase>.61&&!both;
    const freeCarry=!drag&&holding&&s.phase===P.Carry&&!s.ultimate&&!s.stop&&!s.blocked&&!s.oop&&
      !tipping&&!stripped&&!earlyGrip&&!guard&&!block&&!board&&!fall.active&&!down&&!shoot&&
      ((freeAction&&!anticipate&&!intake&&!meet&&!catchWeight&&(!both||prePass>0))||lateCatch);
    const quiet:Side=hand>0?-1:1;
    const reachSoon=cue?.different;
    const preparingPull=a===A.Dribble&&reachSoon?.action===A.StepBack;
    const through=reachSoon&&(preparingPull||reachSoon.action===A.Dribble||reachSoon.action===A.Hesitation||
      reachSoon.action===A.BallProtect||reachSoon.action===A.Spin_CW||reachSoon.action===A.Spin_CCW||
      reachSoon.action===A.Crossover_L||reachSoon.action===A.Crossover_R);
    const willPass=reachSoon&&(reachSoon.action===A.PassLob||reachSoon.action===A.PassBounce||
      reachSoon.action===A.PassChest);
    const prepare=reachSoon&&!through?smooth((reachSoon.until-(willPass?.058:.01))/(willPass?.05:.128)):1;
    const stretch=crossDribble&&bounceSpeed<0?smooth((pushHeight-.16)/.52):1;
    const moving=freeCarry?Math.min(prepare,1-(ordinary?.guide??0)):0;
    const same=!init&&lastQuiet===quiet;
    relaxed=!same?0:relaxed+clamp(moving-relaxed,-dt*15,dt*8);
    const line=Math.min(prepare,smooth(relaxed));
    const openPalm=a===A.StepBack&&!stepShot&&!retreat&&p.actionPhase<=.5?
      1-smooth((p.actionPhase-.378)/.19):1;
    const fold=Math.min(line,stretch,openPalm,1-smooth((prePass-.025)/.4),1-(ordinary?.guide??0));
    const used=freeCarry&&line>0&&easyKnuckles(frame.pose,quiet,local,r,line,fold,knuckle,dt,wasLoose&&same);
    // Match the loose dribbling hand to its arriving reach. Once
    // the fingers are within reach, leave the solved grip untouched.
    const pulling=a===A.StepBack&&holding&&s.phase===P.Carry&&!s.stop&&!s.blocked&&
      !s.ultimate&&!s.oop&&!tipping&&!stripped&&!earlyGrip&&!intake&&!down&&!fall.active;
    if(!pulling||init)guideCurl=0;
    if(preparingPull&&freeCarry&&used){
      guideCurl=fold;
      guideSide=quiet;
    }else if(pulling)guideCurl=Math.max(0,guideCurl-dt*11);
    if(pulling||preparingPull&&freeCarry){
      for(const side of sides){
        const prior=pullHands[side>0?1:0],wrist=frame.pose[armJoint(side)+2];
        if(!init&&exitStep&&pulling){
          const arc=prior.angleTo(wrist.rotation);
          const room=smooth((wrist.at.distanceTo(local)-r-9)/7);
          if(room&&arc>dt*17){
            const next=wrist.rotation.clone().slerp(prior,(1-dt*17/arc)*room);
            carryPalm(frame.pose,side,wrist.at.clone(),next.multiply(wrist.rotation.clone().invert()));
          }
          // Open the hand over the withdrawal before the guide can touch.
          if(guideCurl>0&&side===guideSide&&(stepShot||retreat)){
            const q=wrist.rotation,clench=guideCurl*smooth((wrist.at.distanceTo(local)-r-5.6)/4.2);
            if(clench>.02)grip(frame.pose,armJoint(side),wrist.at,v(0,-1).applyQuaternion(q),v(0,0,1).applyQuaternion(q),
              mix(.47,.807,clench),mix(.36,.16,clench));
          }
        }
        prior.copy(wrist.rotation);
      }
    }
    exitStep=pulling||!!(preparingPull&&freeCarry);
    lastQuiet=quiet;
    wasLoose=used;
    if(runningStep){
      frame.pose=runningStep.sample(frame.pose,freeCarry&&!both&&!prePass?quiet:0,line,local.y*unit,runningStep.weight);
    }
    driving?.feet(frame.pose,origin);
    crossing?.feet(frame.pose,origin,across,forward);
    driveHandoff(s,p,frame.pose,origin,dt,init,!!runningStep);
    slow?.settle?.(frame.pose,origin,frame.ball);
    const transferPhase=p.actionPhase>.5?p.actionPhase-1:p.actionPhase;
    if(init||!movingBall||!freeCarry||!frame.contact||frame.guided||p.stun||s.freeze||s.paused||
        transferPhase<-.13||transferPhase>=.485)exchanging=false;
    else{
      // A steady dribble sits at either .36 m palm socket. Only an
      // exchange passes between them. Remember it until the high pickup.
      if(transferPhase<.26&&Math.abs(lane)*unit<.359)exchanging=true;
      if(exchanging){
        let space=2.2;
        for(const q of s.players)if(q.team!==p.team)space=Math.min(space,Math.hypot(q.x-p.x,q.y-p.y));
        if(!idle&&!slow?.automatic&&space>1.5)transferLane(p,frame.pose,ball,origin,hand,lane,r,unit,transferPhase,smooth((space-1.5)/.7));
      }
    }
    quickCatch(p,frame.pose,frame.ball,origin,hand,r,dt,
      !init&&freeCarry&&!prePass&&!both&&frame.contact&&!frame.guided&&!s.freeze&&!s.paused,a===A.Dribble);
    protectDribble(s,p,frame.pose,hand,forward,dt,init,carrySpeed,carryLine,
      !!(movingBall&&freeCarry&&frame.contact&&!frame.guided&&!inStride&&!ordinary),line);
    // A grounded closeout, contest or screen still needs the running
    // heel to pass the hip. Leave the upper-body action on its own clock.
    const cutting=cutsForRelay(s,p);
    const travelling=!down&&!jump&&!p.air&&!p.stun&&!inStride&&!fall.active&&!ordinary&&!threatStep&&
      !iversonStep&&!stoppedCross&&!retreat&&!split&&!s.stop&&!s.freeze&&!s.paused&&
      (a===A.Dribble&&movingBall||a>=A.Walk&&a<=A.Sprint||a===A.DenyStance||a>=A.GuardStance&&a<=A.Closeout||
        cutting||pursuitRun&&speed>1.05||
        !p.z&&(a===A.Contest||a===A.ScreenUnder||a===A.ScreenOver));
    const ripRun=!!threatStep&&movingBall&&speed>2.2;
    // The catch controls the arms immediately. Continue the running
    // shoes under the receiver until the dribble owns a full stride.
    const catchingRun=a===A.CatchBall&&!faceSwing;
    const runCatch=(catchingRun||a===A.Dribble&&strideHold>0)&&!init&&!jump&&!s.stop&&!s.freeze&&!p.air&&
      !s.ultimate&&!p.down&&!p.stun&&!s.paused&&!p.z&&dt>0&&dt<=.05&&
      speed>(strideHold?2.9:4.28)&&Math.cos(travelAngle)>.58&&naturalGait.carryBeat()!==undefined;
    strideHold=runCatch?(catchingRun?.28:Math.max(0,strideHold-dt)):0;
    naturalGait.sample(frame.pose,origin,phase,duty,speed,travelAngle,dt,init,travelling||ripRun||runCatch,
      guard,runningStep,feet,movingBall,p.sprinting,cutting,
      slow&&'pressure' in slow?slow.pressure*(1-.72*smooth((speed-1.75)/1.65)):0,pursuitRun,runningLane);
    // Let a braking walker finish transferring support during the
    // block pause, even when the run cycle is no longer advancing.
    const bracing=s.phase===P.Loose&&s.blocked&&(
      a===A.Contest&&p.actionPartner===s.owner||
      s.freeze>0&&a===A.Walk&&s.owner!==p.index);
    supportExit(frame.pose,origin,dt,!init&&!p.air&&!p.z&&!p.stun&&!jump&&!down&&(!inStride||a===A.CatchBall||a===A.Dribble)&&!fall.active&&!s.stop&&!s.paused&&(!s.freeze||bracing)&&
      !faceSwing&&(travelling||bracing||inStride&&a===A.Dribble||a===A.Swipe||a===A.StealWhiff||a===A.DefenderBite||
        a===A.ScreenSet||a===A.CatchBall||a===A.CallForBall||a===A.Idle||a===A.PassChest||a===A.PassBounce),
      a,guard,speed,travelAngle,naturalGait.free[0]>.1&&naturalGait.free[1]>.1,
      s.phase===P.Shot&&a===A.Closeout&&!s.blocked,
      a===A.Idle&&s.owner!==p.index&&speed<.75&&s.players.some(q=>q.index!==p.index&&!q.down&&Math.hypot(q.x-p.x,q.y-p.y)<.64),bracing&&a===A.Walk);
    // A moving relay can stop on the call. Let the last free leg
    // come through before the thrower steps out of that plant.
    const relay=a===A.UltimateTell&&s.phase===P.Tell&&p.index===s.owner&&
      p.actionPartner>=0&&p.actionPartner!==p.index&&s.caller===p.index&&speed<.12;
    sendSupport(frame.pose,origin,dt,!!(travelling&&(movingBall&&runningStep&&runningStep.weight>.1&&!slow||
      (a===A.Walk||a===A.Jog)&&p.index===s.owner&&speed<.6)||!faceSwing&&a===A.CatchBall&&!p.air&&!down&&!jump&&!p.stun),
      !!(!init&&!down&&!jump&&!p.air&&!p.stun&&!p.z&&!s.stop&&!s.paused&&!s.freeze&&!s.blocked&&!s.oop&&!s.ultimate&&
        (relay||(a===A.PassChest||a===A.PassBounce)&&!(p.actionFlags&(F.Airborne|F.Ultimate|F.Signature)))),
      a===A.Dribble&&p.index===s.owner&&speed>.52&&speed<3.15&&!p.crossAge&&!p.air&&!down&&!jump&&!p.stun);
    drivePost(frame.pose,origin,dt,!init&&!down&&!p.air&&!p.z&&!p.stun&&!fall.active&&!s.stop&&!s.freeze&&!s.paused&&
      (!faceSwing&&a===A.CatchBall||a===A.Dribble||a>=A.Jog&&a<=A.Sprint||a===A.Dunk_AlleyOop),a,speed,!!travelling);
    // A weak-side runner can still be playing a defensive upper-body key.
    // Only narrow an advancing step with room for a normal heel recovery.
    const chasing=a===A.DenyStance||a===A.Closeout||a===A.Contest;
    let lineStep=0;
    if(travelling&&speed>2.4&&!holding&&!frame.contact&&s.owner!==p.index&&
       !s.oop&&!s.ultimate&&!s.blocked&&(a===A.Run||a===A.Sprint||chasing)){
      const bearing=Math.max(Math.abs(travelAngle),Math.abs(wrap(travel-face)));
      lineStep=smooth((speed-2.4)/1.15)*(1-smooth((bearing-.4)/.31));
      // Brace against a mark or an intersecting path. Running abreast
      // of a teammate by itself doesn't call for a defensive stance.
      if(lineStep)for(const q of s.players)if(q.index!==p.index){
        const dx=p.x-q.x,dz=p.y-q.y;
        if(dx*dx+dz*dz>=4)continue;
        const gap=Math.hypot(dx,dz);
        if(p.team!==q.team)lineStep*=smooth((gap-1.1)/(chasing?.8:.38));
        else{
          const vx=p.vx-q.vx,vz=p.vy-q.vy;
          const closing=-(vx*dx+vz*dz)/Math.max(.01,gap);
          if(closing>1.3){
            const projected=Math.hypot(dx+vx*.12,dz+vz*.12);
            lineStep*=1-smooth((closing-1.3)/2)*smooth((1.1-projected)/.48);
          }
        }
      }
    }
    runLine(frame.pose,travel,speed,lineStep,dt,init);
    transferStep(frame.pose,p,dt,!init&&holding&&!p.air&&!p.z&&!p.stun&&!jump&&!down&&!s.freeze&&!s.stop&&
      !s.paused&&!s.ultimate&&!s.oop&&!s.blocked&&s.phase===P.Carry,origin);
    pressureStep.cross(frame.pose,origin,dt,a,!init&&!p.air&&!p.z&&!p.stun&&!jump&&!down&&!fall.active&&
      !s.stop&&!s.paused&&!s.freeze&&!s.ultimate&&!s.oop&&s.phase===P.Carry&&!iversonStep&&!ordinary);
    // The running stride can fade as the player clears a cut next to
    // another body. Pass its landing to the foot solver before the blend
    // uncovers a stale rear plant from the split.
    if(runningStep?.fading&&runningStep.weight>.30&&slow&&'pressure' in slow&&speed>3&&travelling){
      for(const side of sides){
        const shoe=frame.pose[legJoint(side)+2],f=feet[side===1?1:0];
        const pitch=-Math.asin(clamp(v(0,0,1).applyQuaternion(shoe.rotation).y,-1,1));
        if(shoe.at.dot(forward)>0&&(shoe.at.y-soleHeight(pitch))*unit<.023){
          f.pin.copy(shoe.at).add(origin);
          runningStep.post(side===1?1:0,f.pin);
          f.planted=true;
        }
      }
    }
    const redirect=!!slow?.redirect&&!slow.automatic&&p.sprinting&&speed>1.55;
    const sprintCarry=movingBall&&(!slow||redirect)&&!drag&&!crossing?.pitch;
    const sprintFree=(a>=A.Walk&&a<=A.Sprint&&p.actionPartner<0||pursuitRun)&&
      !frame.contact&&!frame.guided&&!holding&&s.owner!==p.index;
    // The triple-threat rip supplies its own first step. Let the shoulders
    // stay over that planted foot while the dribble takes the weight.
    const ripExit=ripRun&&sprintCarry;
    const advancing=!init&&(travelling||ripExit)&&(!guard||pursuitRun)&&!s.ultimate;
    const {thrust,surge}=forwardDrive(speed,Math.cos(face-travel),dt,!!(runCatch||advancing&&(sprintCarry||sprintFree)),
      p.sprinting,phase,ripExit||naturalGait.planted(),carriedTilt,runCatch);
    // A hard check can reduce velocity to zero in a tick. Keep the torso
    // travelling down the last meaningful lane until the plant unloads.
    if(init||thrust<.015)driveHeading=travel;
    else if(speed>1.2)driveHeading+=clamp(wrap(travel-driveHeading),-dt*6,dt*6);
    const recoverLean=!init&&!frame.contact&&!frame.guided&&(a>=A.GuardStance&&a<=A.Contest||a===A.DenyStance);
    // A cutter can run into either team. Come up over the last
    // support if another player occupies the lane ahead. A runner
    // beside us or matching our pace needs no change.
    let aheadPressure=0;
    if(advancing&&sprintFree){
      const x=Math.sin(driveHeading),z=Math.cos(driveHeading);
      const lateral=1-.35*smooth((speed-3.9)/1.6);
      for(const q of s.players)if(q.index!==p.index&&!q.down){
        const dx=q.x-p.x,dz=q.y-p.y;
        const closing=(p.vx-q.vx)*x+(p.vy-q.vy)*z;
        aheadPressure=Math.max(aheadPressure,drivePressure(x*dx+z*dz,lateral*(z*dx-x*dz))*
          smooth(closing/1.6));
      }
    }
    runLean(frame.pose,speed,driveHeading,dt,advancing&&sprintFree,p.sprinting,nearest,thrust,
      scramble?.62*surge:surge,recoverLean||a===A.Dunk_AlleyOop&&!frame.contact&&!frame.guided,aheadPressure,sprintShape,freeGait.inheritedLean);
    frame.turn=mix(frame.turn,init?0:clamp(turn,-1,1),ease(16));
    expression.focus=mix(expression.focus,guard||holding||block?.76:.34,ease(12));
    expression.effort=mix(expression.effort,clamp(.62*pace+.39*air+(down?.6:0)),ease(15));
    expression.gazeX=clamp(look*.58,-.65,.65);
    expression.gazeY=holding?.12:glanceY*.73;
    expression.blink=smooth(1-Math.abs((s.live+p.index*.647)%3.7-3.49)/.077);
    // Finish the hook above the outside shoulder. Keep the elbow open
    // across the release boundary, even when the generic layup pose recovers.
    if(!sky&&hookPose.active&&!down&&!stripped){
      const t=p.actionAge,w=smooth((t-.315)/.124)*(1-smooth((t-.603)/.135));
      if(w>0){
        const side=hookSide,j=armJoint(side),chain=frame.pose;
        const shoulder=chain[j].at,wrist=chain[j+2],curl=smooth((t-.45)/.095);
        const line=v(0,1).addScaledVector(across,.16*side).addScaledVector(forward,.09);
        const goal=wrist.at.clone().lerp(line.setLength(armLength+foreLength-.015).add(shoulder),w);
        const pole=across.clone().multiplyScalar(side).addScaledVector(forward,-.48);
        const tip=v(0,1-.94*curl).addScaledVector(forward,.18+curl).normalize();
        const palm=v(0,.64-.96*curl).addScaledVector(forward,.8).normalize();
        const fingers=v(0,-1).applyQuaternion(wrist.rotation).lerp(tip,w);
        const normal=v(0,0,1).applyQuaternion(wrist.rotation).lerp(palm,w);
        const cuff=reach(chain,j,shoulder,goal,pole,armLength,foreLength,across);
        if(frame.contact){
          local.lerp(cuff.clone().addScaledVector(palm,r+1.15).addScaledVector(tip,3.74),w);
          frame.ball.copy(local).add(origin);
        }
        grip(chain,j,cuff,fingers,normal,.16,.82,frame.contact?{center:local,radius:r}:undefined);
      }
    }
    const pullUp=pullStep.apply(s,p,frame.pose,origin,frame.ball,frame.contact,dt,init,feet);
    frame.runningGather=!!pullUp;
    frame.driveHand=rising?hand:0;
    frame.pose=earlyJumper(s,p,frame.pose,frame.contact,dt,init,origin.y,!!pullUp);
    liftStep(s,p,frame.pose,dt,init);
    shammgod(s,p,frame,r,unit);
    if(!sky||stripped)postExit(s,p,frame,postStroke,init?0:dt,r,unit);
    // The two-hand catch flag can come back on the first rising frame
    // even though the newly released dribble is still at ankle height.
    const firstRise=a===A.CatchBall&&p.actionPhase>.61&&holding&&s.phase===P.Carry&&
      previousContact&&pushHeight<.48&&bounceSpeed>0&&!s.blocked&&!s.oop&&!s.ultimate&&!s.stop;
    if(((a===A.Dribble||lateCatch)&&freeCarry&&bounce||firstRise)&&frame.contact&&!frame.guided&&
       !prePass&&!p.crossAge&&!slow?.automatic&&!driveIn){
      pressureDribble(s,p,frame,speed,pushHeight,ageIn,bounceSpeed<0,unit,radius);
    }
    // A rebound can first advertise the post clock on the return
    // half. Keep the board grip until the next genuine post stroke.
    partialPost=!init&&dt<=.05&&holding&&a===A.PostBackDown&&p.actionPhase>.5&&(boardExit||partialPost);
    boardExit=holding&&a===A.ReboundGrab;
    quickTake(s,p,frame,dt,init);
    postStroke=partialPost?undefined:postBounce(s,p,frame,hand,r,unit);
    // After solving the bounce, let the shoulders drive through the
    // handoff. Reconnect the elbows to the original hand targets.
    const grounded=!init&&dt>0&&dt<=.05&&!p.stun&&!p.down&&!s.stop&&!s.paused&&!s.freeze&&!s.ultimate&&
      !p.air&&!p.z&&!jump&&!fall.active;
    const plantRip=a===A.Dribble&&(priorMove===A.TT_Go_L||priorMove===A.TT_Go_R);
    const jabPush=plantRip||(priorMove===A.TT_Jab_L||priorMove===A.TT_Jab_R)&&(a===A.TT_Go_L||a===A.TT_Go_R);
    // Keep the weight from a lateral push through the short hop into
    // the shot pocket. The game still supplies the hop and jump heights.
    const gatherHop=a===A.ShotGather&&p.z>0&&p.z<.07&&p.actionAge<.23&&holding&&
      !p.air&&!init&&!s.stop&&!p.down&&!p.stun&&!s.ultimate&&!s.paused&&!s.freeze;
    const crossGather=(priorMove===A.Crossover_L||priorMove===A.Crossover_R)&&a===A.ShotGather;
    const selling=priorMove===A.ShotGather&&a===A.PumpFake;
    // A button pass can stop a sprint in one tick. Stay over the
    // arriving leg, then lift the belt and gaze with the follow-through.
    if(!grounded||a!==A.PassChest)passSerial=-1;
    else if(priorMove===A.Dribble&&s.human===p.team&&speed<.32&&lastSpine.y<.93)passSerial=p.actionSerial;
    const runSend=passSerial>=0&&passSerial===p.actionSerial;
    if(!grounded&&!gatherHop)releaseTilt=0;
    else if(grounded&&a!==priorMove){
      const receiving=priorMove===A.CatchBall&&sprintCarry;
      const takingOver=priorMove===A.Dribble&&(a>=A.Crossover_L&&a<=A.Hesitation||
        a>=A.ShotGather&&a<=A.ScoopLayup||a>=A.PassChest&&a<=A.PassLob||a===A.BallProtect);
      releaseTilt=runSend?.222:pullGather?.205:crossGather?.176:(receiving||takingOver||jabPush||selling)?.10:0;
    }
    // A pickup inherits the loaded belt height. A real jump can still
    // leave the ground on the simulation tick that starts the shot.
    const gatherRise=grounded&&(selling||crossGather||
      priorMove===A.Dribble&&(a===A.ShotGather||a===A.BallProtect||a===A.Floater));
    const checkRise=jabPush||gatherRise||grounded&&priorMove!==a&&priorMove>=A.Walk&&priorMove<=A.Dribble&&
      (a>=A.Walk&&a<=A.Contest||a>=A.Crossover_L&&a<=A.Hesitation||a>=A.PassChest&&a<=A.PassLob);
    const runningFinish=priorMove===A.Dribble&&a>=A.Layup_L&&a<=A.ScoopLayup;
    euroExit=!init&&a===A.CelebrateScore&&(priorMove===A.EuroStep||euroExit);
    priorMove=grounded?a:-1;
    const inherit=releaseTilt>0;
    releaseTilt=Math.max(0,releaseTilt-dt);
    // A held direction can exit the double crossover during the first
    // exchange. Follow the hips through that push before the dribble
    // changes tracks. Leave a retreat or a second exchange free.
    const crossPush=(p.pose==='OB_DoubleCross_L'||p.pose==='OB_DoubleCross_R')&&
      p.actionPhase>.285&&p.actionPhase<.51&&grounded&&gaining&&speed>.65&&Math.cos(travelAngle)>.64;
    if(crossPush)stickDrive=smooth((speed-.72)/.96);
    else if(init||!sprintCarry||!gaining)stickDrive=0;
    else stickDrive=Math.max(0,stickDrive-dt*4);
    const firstPush=advancing&&gaining&&(sprintFree||sprintCarry)&&
      (thrust>0||p.sprinting&&speed>1.1&&Math.cos(travelAngle)>.64)&&(thrust<.76||surge<.36);
    const loadFloater=a===A.Floater&&grounded&&p.actionAge<.17;
    const catchSettle=grounded&&a===A.Dribble&&s.live-receive<.59&&speed<.4;
    const carryArms=!!(catchSettle||(sprintCarry||runCatch)&&thrust||inherit||crossPush||loadFloater);
    const setting=inherit&&gathering&&!pullUp&&speed<.75;
    const stayLow=firstPush||setting&&p.actionAge<.20;
    const riseLimit=runSend&&releaseTilt>.105?.78:crossPush||stickDrive>0?18*unit:stayLow?.23:0;
    const sink=naturalGait.compress(frame.pose,thrust*smooth(surge/.42),carryArms,thrust,dt,
      checkRise,(grounded||gatherHop)&&(carryArms||!holding&&!frame.contact&&!frame.guided),riseLimit);
    let lanePressure=0;
    if(carryArms){
      const chain=frame.pose,hip=chain[Joint.Hip].at;
      const spine=chain[Joint.Head].at.clone().sub(hip).normalize();
      const x=Math.sin(driveHeading),z=Math.cos(driveHeading);
      if(sprintCarry&&thrust)for(const q of s.players)if(q.team!==p.team&&!q.down){
        const dx=q.x-p.x,dz=q.y-p.y;
        lanePressure=Math.max(lanePressure,drivePressure(x*dx+z*dz,z*dx-x*dz));
      }
      const pitch=crossPush?.61:.44+.58*surge;
      const target=v(x,1/Math.tan(mix(pitch,Math.min(.257,pitch),lanePressure)),z).normalize();
      const tiltWeight=mix(thrust,Math.min(1,thrust*10),smooth(-surge/.32));
      const blend=mix(tiltWeight,1,(crossPush?.81:.53)*smooth(stickDrive));
      target.lerp(spine,1-blend).normalize();
      // Turn the trunk through a live redirect. Keep the original wrist
      // targets even if the locomotion pose changes in a single tick.
      const angle=lastSpine.angleTo(target),limit=dt*(runSend?3.44:inherit?5:3.65);
      if(angle>limit)target.lerp(lastSpine,1-limit/angle).normalize();
      const tilt=yawPitch(0).setFromUnitVectors(spine,target);
      for(let j=Joint.Spine;j<=Joint.Head;j++){
        chain[j].at.sub(hip).applyQuaternion(tilt).add(hip);
        if(j!==Joint.Head)chain[j].rotation.premultiply(tilt);
      }
      for(const side of sides){
        const j=armJoint(side),wrist=chain[j+2].at;
        const shoulder=chain[j].at.clone();
        shoulder.y-=sink;
        shoulder.sub(hip).applyQuaternion(tilt).add(hip);
        // Carry the free swing with its shoulder. As either hand nears
        // the ball, keep the original wrist and solve only the elbow.
        // Measure across the floor so a descending bounce never releases
        // the handling arm into a free swing at the bottom of the dribble.
        const gap=Math.hypot(wrist.x+origin.x-frame.ball.x,wrist.z+origin.z-frame.ball.z)*unit;
        const free=smooth((gap-.26)/.22);
        const goal=wrist.clone().addScaledVector(shoulder.clone().sub(chain[j].at),free);
        const pole=chain[j+1].at.clone().sub(chain[j].at);
        // A collision can switch the free arm to a shield in one tick.
        // Finish that swing without delaying either hand at the ball.
        const last=swingArm[side>0?1:0];
        // The guide may start a full arm swing away from the returning
        // bounce. Bring it in from the shoulder as the shooting hand rises.
        const guide=last.pickup&&inherit&&(gathering||a===A.BallProtect&&free>.92);
        if(guide||last.ready&&grounded&&sprintCarry&&free>.95){
          const from=last.palm.clone().add(shoulder);
          const swing=goal.distanceTo(from)*unit;
          const step=dt*(guide?10.6+3.6*smooth(p.actionAge/.073):8);
          if(swing>step){
            const mixIn=step/swing;
            goal.lerp(from,1-mixIn);
            pole.lerp(last.elbow,1-mixIn);
          }
        }
        const cuff=reach(chain,j,shoulder,goal,pole,armLength,foreLength,across);
        if(cuff.distanceToSquared(wrist)>1e-8)carryPalm(chain,side,cuff,yawPitch(0));
        if(!runningHandle||side!==hand||lastHand!==hand||!sprintCarry||!freeCarry||
           !frame.contact||frame.guided||ordinary||prePass||both)continue;

        // Work in the loaded shoulder frame. The earlier upright solve
        // cannot spend the elbow room created by the lean into the run.
        const palm=chain[j+2].rotation,centre=frame.ball.clone().sub(origin);
        const along=cuff.clone().sub(chain[j+1].at).normalize();
        if(bounceSpeed<0&&seatError<1){
          const seat=v(0,3.74,-r-1.15).applyQuaternion(palm).add(centre);
          const drop=cuff.y-seat.y;
          const shear=Math.hypot(seat.x-cuff.x,seat.z-cuff.z);
          // Let a separating outlet go. Follow only a short downward
          // stroke under the palm, leaving flexion for the next beat.
          const spare=armLength+foreLength-seat.distanceTo(shoulder);
          const follow=smooth((1-seatError)/.6)*smooth(-along.y/.48)*smooth(spare-.5)
            *smooth((4-drop)/1.5)*smooth((.7-shear)/.45);
          if(follow<=0||drop<=0)continue;
          const room=dribbleRoom(chain,side,centre,r);
          const travel=follow*Math.min(room,drop,1.65);
          if(travel<=0)continue;
          const target=cuff.clone().addScaledVector(along,travel);
          const tip=reach(chain,j,shoulder,target,pole,armLength,foreLength,across);
          const q=palm.clone().multiply(yawPitch(side*travel*.1,-travel*.15));
          grip(chain,j,tip,v(0,-1,0).applyQuaternion(q),v(0,0,1).applyQuaternion(q),
            .22,.76,{center:centre,radius:r});
        }else if(bounceSpeed>0){
          // Unfold the detached wrist into the return. Budget rotation
          // against the sweep of the longest finger and stop at contact.
          const fingers=v(0,-1,0).applyQuaternion(palm);
          const bend=along.angleTo(fingers);
          if(bend<=1.16)continue;
          const room=dribbleRoom(chain,side,centre,r);
          const turn=Math.min(.4*(bend-1.16),room/9)*smooth((2*r-room)/r);
          const axis=fingers.cross(along);
          if(turn>0&&axis.lengthSq()>1e-8)
            carryPalm(chain,side,cuff,yawPitch(0).setFromAxisAngle(axis.normalize(),turn));
        }
      }
    }
    for(const side of sides){
      const last=swingArm[side>0?1:0],j=armJoint(side);
      last.ready=grounded&&sprintCarry;
      last.pickup=grounded&&holding&&a===A.Dribble||inherit&&(gathering||a===A.BallProtect);
      if(!last.ready&&!last.pickup)continue;
      last.palm.subVectors(frame.pose[j+2].at,frame.pose[j].at);
      last.elbow.subVectors(frame.pose[j+1].at,frame.pose[j].at);
    }
    const upper=frame.pose[Joint.Head].at,hipAt=frame.pose[Joint.Hip].at;
    lastSpine.subVectors(upper,hipAt).normalize();
    carriedTilt=Math.atan2((upper.x-hipAt.x)*Math.sin(travel)+(upper.z-hipAt.z)*Math.cos(travel),upper.y-hipAt.y);
    const changeHand=(a>=A.Crossover_L&&a<=A.Spin_CCW)||a===A.Hesitation;
    const pressing=grounded&&(a===A.TT_Go_L||a===A.TT_Go_R||ripExit)?
      smooth((carriedTilt-.16)/.29)*smooth((speed-.44)/1.45):changeHand&&grounded?smooth((carriedTilt-.24)/.44)*smooth((speed-1.4)/1.6):0;
    if(thrust||inherit||pressing||grounded&&(a===A.CatchBall||nod&&(sprintCarry||changeHand))){
      // Nod along the player's own sightline, preserving the court scan.
      const head=frame.pose[Joint.Head].rotation;
      const look=v(0,0,1).applyQuaternion(head);
      const pitch=Math.asin(clamp(-look.y,-1,1));
      const axis=v(look.z,0,-look.x).normalize();
      // On the loaded exit the chest has already started travelling
      // before the dribble clock resumes. Follow that press through the join.
      const aim=mix(mix(pitch,.208,pressing),.045+.205*smooth((surge+.31)/.84)*(1-lanePressure),thrust);
      const lookDown=mix(aim,Math.max(aim,.172),smooth(stickDrive));
      if(offBall&&!nod)nod=pitch;
      nod+=clamp(lookDown-nod,-dt*3.4,dt*3.4);
      head.premultiply(yawPitch(0).setFromAxisAngle(axis,nod-pitch));
    }else nod=0;
    naturalGait.finishSwing(frame.pose,dt,init,thrust);
    // A change of assignment can face the simulation downcourt while
    // the visible player is still pivoting on the old supporting leg.
    const laneAxis=frame.pose[Joint.LThigh].at.clone().sub(frame.pose[Joint.RThigh].at).setY(0).normalize();
    const aligned=laneAxis.x*Math.cos(travel)-laneAxis.z*Math.sin(travel);
    const legDrive=thrust*smooth((Math.min(aligned,Math.cos(travelAngle))-.12)/.67);
    naturalGait.driveStep(frame.pose,origin,legDrive,recoverLean||sprintFree||sprintCarry||runCatch,dt,ripExit,scramble,sprintShape);
    const checkingBrake=brakeStep.checking();
    if(legDrive>.62&&sprintCarry&&checkingBrake)runningStep?.align(naturalGait.carryBeat());
    brakeStep.plant(frame.pose,origin,face,pickup?.waiting);
    const receivingLeg=brakeStep.receivingLeg();
    retreatPlant.finish(frame.pose,origin);
    dragEntry(frame.pose,origin,drag?p.actionPhase:-1,dt,init);
    const cutDrive=(a===A.Crossover_L||a===A.Crossover_R)&&gaining&&speed>.85;
    const kneeDrive=Math.cos(travelAngle)>.64&&!brakeLoad&&!walkSplit&&(cutDrive||
      (travelling||ripExit)&&speed>1.55&&(p.sprinting||thrust>.15||(sprintCarry||sprintFree)&&gaining));
    const recovering=a===A.DefenderBite||a===A.DefenderRecover;
    const walkOut=a===A.CelebrateScore&&speed>.22;
    // The passer can still own the ball state during its flight.
    const releasedPass=a>=A.PassChest&&a<=A.PassLob&&!!(p.actionFlags&F.ReleasePassed)&&speed>.35;
    const passOut=releasedPass&&s.owner!==p.index;
    const strideActive=walkOut||passOut||pullGather||kneeDrive||thrust>0||travelling&&speed>2.6||(pursuitRun||changeHand)&&speed>.65||
      a===A.CatchBall||recovering||a===A.Dribble&&movingBall&&speed<.2&&!walkSplit&&!idle;
    const offBallStop=a===A.Idle&&!holding&&!frame.contact&&!frame.guided&&s.owner!==p.index;
    strideTransfer(frame.pose,origin,dt,grounded&&!fade&&!wrap39&&!split?.stepping||bracing&&a===A.Walk,{
      backdown:flightStep||receivePost&&sidePush.postSupport(),postMark,postLanding:flightStep?1-smooth((postAge-dt)/.095):0,
      walkOut:walkOut&&euroExit,running:strideActive,freeRun:sprintFree&&!pursuitRun,heading:travel,driving:kneeDrive,speed,
      braking:checkingBrake||brakeLoad>.05,receivingLeg,
      settling:offBallStop||a>=A.Walk&&a<=A.Sprint||a===A.Dribble&&!walkSplit&&!idle&&!drag&&!retreat||
        !!faceSwing||a>=A.GuardStance&&a<=A.Contest||a===A.DenyStance,
      shuffling:a>=A.GuardStance&&a<=A.Closeout,
      setting:setting&&p.actionAge<.072,afterPass:releasedPass,
      throwing:a>=A.PassChest&&a<=A.PassLob,passFollow:a>=A.Idle&&a<=A.Sprint,
      catching:a===A.CatchBall,dribbling:a===A.Dribble,pickup:a===A.ShotGather&&p.actionAge<.13,
      opening:!!faceSwing,hopping:gatherHop,runningFinish,floater:a===A.Floater,crossSupport:drag&&p.crossShotSide?(p.actionPhase<.46?1:-1)*p.crossShotSide:0,
      recovering,pivoting:(a===A.Spin_CW||a===A.Spin_CCW)&&p.actionAge<.32,
      receiving:firstDribble?'plant':plantRip?'rip':offCatch||ripExit?'follow':undefined,
      stepping:!holding&&!frame.contact&&!frame.guided&&(sprintFree||recoverLean||pursuitRun)||
        sprintCarry&&!walkSplit&&Math.abs(Math.sin(travelAngle))>.72
    });
    dragSupport(p,frame.pose,origin,dt,init,!!drag,holding&&s.phase===P.Carry&&!s.stop&&!s.blocked&&!s.oop&&!s.ultimate&&!down&&!p.stun,
      !init&&s.owner===p.index&&!s.stop&&!s.blocked&&!s.oop&&!s.ultimate&&!down&&!p.stun&&!s.freeze&&!s.paused&&
      (s.phase===P.Carry&&holding||s.phase===P.Shot&&a===A.Jumper)?s.possessionId:undefined);
    const finishApproach=a===A.ShotGather||a>=A.Layup_L&&a<=A.ScoopLayup;
    if(grounded&&speed>.62&&(a>=A.Walk&&a<=A.Contest||a===A.CatchBall||finishApproach||
      sprintCarry||sprintFree||changeHand||recoverLean||ripExit||pursuitRun))
      softPush(frame.pose,b,travel,speed);
    if(faceSwing||catchAge<.15){
      const open=faceSwing?faceSwing.weight:1-smooth(catchAge/.15);
      for(const side of sides){
        const j=legJoint(side),socket=frame.pose[j].at,shoe=frame.pose[j+2].at;
        const heading=dir(side*.87,0,.86);
        const pole=frame.pose[j+1].at.clone().sub(socket).normalize();
        const width=side*across.dot(shoe.clone().sub(socket));
        const bend=open*smooth((width-8)/13);
        if(!bend)continue;
        pole.lerp(heading,.29*bend);
        reach(frame.pose,j,socket,shoe,pole,hipY-kneeY,kneeY-ankleY,across);
      }
    }
    // A trailing shoe needs a shorter first step than a passing shoe.
    // Keep this transfer independent of the shared stride clock.
    const recoveryMove=!!turnaround||a===A.CelebrateScore||a===A.Idle||
      a===A.Walk||a===A.Jog||a===A.Run||a===A.Sprint;
    if(!grounded||s.blocked||!recoveryMove)resumeStride=undefined;
    // When braking interrupts the passing step, hand its planted foot
    // to the same recovery that already owns trailing-leg exits.
    const interrupted=grounded&&!s.blocked&&!turnaround&&recoveryMove&&
      (a===A.Idle||a===A.CelebrateScore||a===A.Walk)?passingSupport:undefined;
    passingSupport=turnaround?.passing;
    if(passingSupport){
      passingOrigin.copy(origin);
      passingAxis.set(p.vx,0,p.vy).normalize();
    }
    if(grounded&&!s.blocked&&!resumeStride&&(interrupted||turnaround?.trailing&&speed>.6)){
      const axis=interrupted?passingAxis.clone():v(p.vx,0,p.vy).normalize(),lat=v(axis.z,0,-axis.x);
      for(const side of sides){
        const stance=legJoint(side)+2,free=legJoint(-side as Side)+2;
        const pin=frame.pose[stance],swing=frame.pose[free];
        const basis=v(0,0,1).applyQuaternion(pin.rotation);
        const pitch=-Math.asin(basis.y);
        const trail=-pin.at.dot(axis);
        if(interrupted?side!==interrupted:trail<9||trail>14||basis.dot(axis)<.85||Math.abs(pin.at.y-soleHeight(pitch))>.05||
          swing.at.y<soleHeight(-Math.asin(v(0,0,1).applyQuaternion(swing.rotation).y))+.5||swing.at.dot(axis)>-5)continue;
        const yaw=Math.atan2(basis.x,basis.z);
        const start=origin.clone(),mark=pin.at.clone().add(origin);
        const target=start.clone().addScaledVector(axis,23).addScaledVector(lat,-side*7);
        const end=start.clone().addScaledVector(axis,36).addScaledVector(lat,side*7);
        turnaround?.commitTravel();const previous=lastLegs[free];
        const from=previous.at.clone().add(origin).addScaledVector(axis,-dist),orient=previous.rotation.clone();
        const heading=Math.atan2(axis.x,axis.z);
        const roll=(a:number,b:number)=> (b-a)*(soleHeight(a)+4*soleHeight((a+b)/2)+soleHeight(b))/6;
        let released:number|undefined;
        let settling:{leg:Side,second:boolean,time:number,length:number,feet?:{at:Vector3,rot:Quaternion,pole:Vector3}[]}|undefined;
        const previousOrigin=(interrupted?passingOrigin:origin).clone();
        let catching=!!interrupted&&lastLegs[free].at.dot(axis)>0;
        if(interrupted)settling={leg:-interrupted as Side,second:false,time:0,length:0};
        resumeStride=(p,lastLegs,dt)=>{
          const priorRoot=previousOrigin.clone();previousOrigin.copy(origin);
          const d=origin.clone().sub(start).dot(axis);
          const forwardSpeed=p.vx*axis.x+p.vy*axis.z;
          if(!settling&&(forwardSpeed<1.3||released!==undefined&&p.actionId!==A.Jog&&p.actionId!==A.Run&&p.actionId!==A.Sprint)){
            const gap=(k:Side)=>{
              const f=lastLegs[legJoint(k)+2];
              return f.at.y-soleHeight(-Math.asin(v(0,0,1).applyQuaternion(f.rotation).y));
            };
            const lifted=released!==undefined?side:gap(side)>gap(-side as Side)?side:-side;
            settling={leg:lifted as Side,second:false,time:0,length:0};
          }
          // On braking, let one shoe follow the current authored step.
          // Do not unload its support until the receiving sole is down.
          if(settling){
            const m=settling;
            if(!m.feet){
              m.feet=sides.map(k=>{
                const j=legJoint(k),foot=lastLegs[j+2];
                return {at:foot.at.clone().add(priorRoot),rot:foot.rotation.clone(),pole:lastLegs[j+1].at.clone().sub(lastLegs[j].at).normalize()};
              });
              const j=legJoint(m.leg);
              const distance=m.feet[sides.indexOf(m.leg)].at.distanceTo(frame.pose[j+2].at.clone().add(origin));
              m.length=catching?.035:Math.max(.09,Math.sqrt(distance)*(interrupted?.05:.039));
              if(interrupted&&!catching&&!m.second)m.length=Math.max(m.length,Math.sqrt(Math.max(0,forwardSpeed))*.165);
              m.time=0;
            }
            m.time+=dt;
            let done=false;
            for(const k of sides){
              if(k!==m.leg&&m.second)continue;
              const j=legJoint(k),shoe=frame.pose[j+2],socket=frame.pose[j].at;
              const f=m.feet[sides.indexOf(k)],isSwing=m.leg===k;
              const progress=isSwing?smooth(m.time/m.length):0;
              const floor=(q:Quaternion)=>soleHeight(-Math.asin(v(0,0,1).applyQuaternion(q).y));
              const goal=f.at.clone().sub(origin).lerp(shoe.at,progress);
              const rot=f.rot.clone().slerp(shoe.rotation,progress);
              const height=Math.max(0,f.at.y-floor(f.rot));
              const lift=Math.max(0,shoe.at.y-floor(shoe.rotation));
              const arc=Math.min(2.7,.17*f.at.distanceTo(shoe.at.clone().add(origin)));
              goal.y=floor(rot)+mix(height,lift,progress)+4*arc*progress*(1-progress);
              // Finish the existing descent over its court position before
              // releasing the old support into the authored stride.
              if(catching&&isSwing){
                goal.copy(f.at).sub(origin);
                rot.copy(f.rot);
                goal.y=floor(rot)+height*(1-progress);
                done=progress===1;
              }
              if(!isSwing){
                const dir=v(0,0,1).applyQuaternion(f.rot);
                const heading=Math.atan2(dir.x,dir.z);
                const pitch=-Math.asin(dir.y);
                const behind=-goal.dot(axis);
                const liftHeel=smooth((behind-9)/15)*smooth(m.time*5);
                const bend=mix(pitch,.78,liftHeel);
                rot.copy(yawPitch(heading,bend));
                goal.addScaledVector(v(Math.sin(heading),0,Math.cos(heading)),roll(pitch,bend));
                goal.y=floor(rot);
              }
              // Keep the current tread loaded as the hip rises. Roll over
              // the heel in front of the body and the forefoot behind it.
              if(interrupted&&(!isSwing||catching)&&goal.distanceTo(socket)>hipY-ankleY-.65){
                const dir=v(0,0,1).applyQuaternion(rot);
                const heading=Math.atan2(dir.x,dir.z),pitch=-Math.asin(dir.y);
                const base=goal.clone(),delta=base.y-floor(rot);
                const adjust=(angle:number)=>{
                  rot.copy(yawPitch(heading,angle));
                  goal.copy(base).addScaledVector(v(Math.sin(heading),0,Math.cos(heading)),roll(pitch,angle));
                  goal.y=floor(rot)+delta;
                };
                let low=pitch,high=goal.dot(axis)>0?Math.min(-.65,pitch):Math.max(.94,pitch);
                for(let n=0;n<9;n++){
                  const mid=(low+high)/2;
                  adjust(mid);
                  if(goal.distanceTo(socket)>hipY-ankleY-.65)low=mid;else high=mid;
                }
                adjust(high);
              }
              // Keep some knee bend mid-swing without moving either endpoint.
              if(interrupted&&isSwing&&!catching){
                const reachLimit=hipY-ankleY-3*progress*(1-progress);
                const dx=goal.x-socket.x,dz=goal.z-socket.z;
                const rise=socket.y-Math.sqrt(Math.max(0,reachLimit*reachLimit-dx*dx-dz*dz));
                goal.y=Math.max(goal.y,rise);
              }
              if(progress===1&&!catching){
                done=m.second||lift<.05&&(!interrupted||forwardSpeed<.65||goal.dot(axis)<-18);
                continue;
              }
              const pole=f.pole.clone().lerp(frame.pose[j+1].at.clone().sub(socket).normalize(),progress);
              shoe.at.copy(reach(frame.pose,j,socket,goal,pole,hipY-kneeY,kneeY-ankleY,lat));
              shoe.rotation.copy(rot);
            }
            if(done){
              if(m.second)return false;
              if(catching){catching=false;settling={leg:-m.leg as Side,second:false,time:0,length:0};return true;}
              settling={leg:-m.leg as Side,second:true,time:0,length:0};
            }
            return true;
          }

          const bend=mix(pitch,.63,smooth(d/11));
          const pushed=mark.clone().addScaledVector(v(Math.sin(yaw),0,Math.cos(yaw)),roll(pitch,bend));
          const t=clamp(d/11),u=clamp((d-11)/18);
          const w=clamp((d-29)/22);
          const landPitch=.37*smooth((d-18)/11)*(1-smooth(w));
          // Use the same bounded peak speed on both recovery steps.
          const easeWalk = (t:number)=>t<.21?t*t/(.42*.79):t>.79?1-(1-t)*(1-t)/(.42*.79):(t-.105)/.79;
          const receive=from.clone().lerp(target,easeWalk(t)).addScaledVector(axis,roll(0,d<29?landPitch:.37));
          const next=frame.pose[free].at.clone().add(origin);
          receive.lerp(next,easeWalk(w));
          const sole=frame.pose[free];
          if(w===1&&released===undefined&&sole.at.y<=soleHeight(-Math.asin(v(0,0,1).applyQuaternion(sole.rotation).y))+.05)released=d;
          // Running already owns the receiving foot. Roll off over one ankle height.
          const leave=released===undefined?0:smooth((d-released)/ankleY);
          const toe=.58*smooth((d-39)/12);
          const back=pushed.lerp(end,easeWalk(u)).addScaledVector(axis,roll(0,toe));
          for(const k of sides){
            const j=legJoint(k),shoe=frame.pose[j+2],socket=frame.pose[j].at;
            const old=k===side;
            const goal=(old?back:receive).sub(origin);
            const rot=old?yawPitch(yaw,bend).slerp(yawPitch(heading,toe),smooth(u)):orient.clone().slerp(yawPitch(heading,landPitch),smooth(t));
            if(!old)rot.slerp(shoe.rotation,smooth(w));
            const tilt=-Math.asin(v(0,0,1).applyQuaternion(rot).y);
            goal.y=soleHeight(tilt)+(old?4*16*u*u*(1-u)*(1-u):(from.y-soleHeight(-Math.asin(v(0,0,1).applyQuaternion(orient).y)))*(1-smooth(t))+3*16*t*t*(1-t)*(1-t)+3*16*w*w*(1-w)*(1-w));
            const fade=old?leave:smooth(w);
            if(old){goal.lerp(shoe.at,leave);rot.slerp(shoe.rotation,leave)}
            if(fade===1)continue;
            const pole=frame.pose[j+1].at.clone().sub(socket).normalize().lerp(axis,smooth(d/6)*.82*(1-fade));
            shoe.at.copy(reach(frame.pose,j,socket,goal,pole,hipY-kneeY,kneeY-ankleY,lat));
            shoe.rotation.copy(rot);
          }
          return leave<1;
        };
        break;
      }
    }
    if(resumeStride&&!resumeStride(p,lastLegs,dt))resumeStride=undefined;
    // Carry the free ball with the moving player. A rotating pelvis
    // can pull the bounce backwards during a long opening step.
    // The stationary exchange below keeps its fixed stagger instead.
    if(walkSplit){
      const t=p.actionPhase>.5?p.actionPhase-1:p.actionPhase;
      const w=smooth((t+.32)/.11)*(1-smooth((t-.17)/.13));
      const rel=frame.ball.clone().sub(origin);
      const x=walkSplit*(t<0?.50*t:.46*clamp(t/.20));
      const z=t<0?.055-1.15*t:.055-.07*smooth(t/.10)+.31*smooth((t-.10)/.18);
      frame.ball.addScaledVector(across,w*(x/unit-rel.dot(across)));
      frame.ball.addScaledVector(forward,w*(z/unit-rel.dot(forward)));
      if(t>.22)transferLane(p,frame.pose,frame.ball,origin,hand,lane,r,unit,t,smooth((t-.22)/.065));
    }
    if(idle){
      const t=p.actionPhase>.5?p.actionPhase-1:p.actionPhase;
      const weight=smooth((.30-Math.abs(t))/.15)*idle.w;
      if(weight){
        const centre=frame.pose[Joint.Hip].at.clone().add(origin);
        const rel=frame.ball.clone().sub(centre);
        const through=idle.lead,cross=idle.from;
        const lateral=frame.pose[Joint.LThigh].at.clone().sub(frame.pose[Joint.RThigh].at).setY(0).normalize();
        const ahead=v(-lateral.z,0,lateral.x);
        const feetMid=frame.pose[legJoint(1)+2].at.clone().lerp(frame.pose[legJoint(-1)+2].at,.5);
        const offset=clamp(feetMid.sub(frame.pose[Joint.Hip].at).dot(lateral)*unit,-.10,.10);
        const x=-cross*.56*clamp(t/.19,-1,1)+offset*(1-smooth(Math.abs(t)/.12));
        const z=.06-.38*clamp(through*x/.24,-1,1)+.48*smooth((through*x-.17)/.39);
        frame.ball.addScaledVector(lateral,weight*(x/unit-rel.dot(lateral)));
        frame.ball.addScaledVector(ahead,weight*(z/unit-rel.dot(ahead)));
      }
    }
    const mayGuideDribble=grounded&&holding&&s.phase===P.Carry&&frame.contact&&!frame.guided&&
      !s.oop&&!s.blocked&&!walkSplit&&!idle&&!split;
    sendCatch(s,p,frame.pose,frame.ball,origin,dt,!!mayGuideDribble,!!faceSwing,radius);
    driveLane(p,frame.pose,frame.ball,origin,hand,dt,!!mayGuideDribble,!!ordinary,Math.max(radius,s.ballZ));
    const canGather=!init&&holding&&s.phase===P.Carry&&!p.stun&&!p.down&&!s.stop&&!s.freeze&&!s.ultimate&&!s.oop&&!s.blocked;
    if(a!==A.Dribble)pullStep.finish(p,frame.pose,origin,frame.ball,dt,!!(canGather&&frame.contact&&!frame.guided),radius);
    orbital(s,p,frame,face,r,init);
    combo(s,p,frame,face,r,init);
    beforePush=frame.pose;
    const openDribble=!!(movingBall&&freeCarry&&frame.contact&&!frame.guided&&
      p.pose==='None'&&!inStride&&!ordinary&&!walkSplit&&!split&&!retreat&&!crossing?.pitch);
    // A replay half tick can move the root before velocity supplies a heading.
    // Do not plant a lateral foot from the idle facing on that sample.
    // The checking step owns the other foot. Shorten this swing before it lands.
    if(init||!pickup||loadOwner!==s.possessionId)loadLeg=0;
    if(pickup?.waiting&&receivingLeg&&!loadLeg){
      loadLeg=receivingLeg===Joint.RThigh?Joint.LThigh:Joint.RThigh;
      loadOwner=s.possessionId!;
      loadAge=0;onToe=false;
      shorten.subVectors(frame.pose[loadLeg].at,frame.pose[loadLeg+2].at).setY(0).multiplyScalar(.5).clampLength(0,4.6);
      loadAxis.subVectors(frame.pose[loadLeg+1].at,frame.pose[loadLeg].at).setY(0).normalize();
    }
    frame.pose=sidePush(frame.pose,origin,dt,grounded,!loadLeg&&openDribble&&speed>.01,carrySpeed,travel,face,receivingLeg,receivePost&&!flightStep);
    if(loadLeg&&pickup){
      const j=loadLeg,hip=frame.pose[j].at,shoe=frame.pose[j+2];
      const load=pickup.waiting?1:1-smooth((pickup.heldS-.032)/.12);
      const step=smooth(loadAge/.049)*(pickup.waiting?1:1-smooth((pickup.heldS-.042)/.076));
      loadAge+=dt;
      if(pickup.waiting){
        shoe.at.addScaledVector(shorten,step);
        tread.copy(shoe.at).add(origin);
      }else{
        const planted=tread.clone().sub(origin);
        planted.y=shoe.at.y;
        shoe.at.lerp(planted,step);
      }
      // Keep the planted toe under the knee. Only unwind the heading
      // as support passes to the new foot, preserving the authored pitch.
      const direction=v(0,0,1).applyQuaternion(shoe.rotation);
      const plantedYaw=Math.atan2(loadAxis.x,loadAxis.z)+(j===Joint.LThigh?1:-1)*.16;
      const steer=wrap(plantedYaw-Math.atan2(direction.x,direction.z));
      shoe.rotation.premultiply(new Quaternion().setFromAxisAngle(v(0,1),steer*load*smooth(loadAge/.066)));
      // Roll about the loaded forefoot until the other shoe takes weight.
      const toe=v(0,-ankleY,7.36).applyQuaternion(shoe.rotation);
      const pitch=-Math.asin(clamp(v(0,0,1).applyQuaternion(shoe.rotation).y,-1,1));
      if(pickup.waiting&&!onToe&&shoe.at.y-soleHeight(pitch)<.015){
        onToe=true;
        anchor.copy(shoe.at).add(origin).add(toe);
      }
      if(onToe){
        const loadShare=step;
        const at=anchor.clone().sub(origin).sub(toe);
        at.y=shoe.at.y;
        shoe.at.lerp(at,loadShare);
      }
      const pole=frame.pose[j+1].at.clone().sub(hip);
      // Preserve the initial loading plane through receipt and unwind on the rising heel.
      const yaw=(j===Joint.LThigh?1:-1)*.28*smooth((loadAge-.032)/.085);
      const flex=pole.clone().setY(0).length();
      pole.lerp(loadAxis.clone().applyAxisAngle(v(0,1),yaw).multiplyScalar(flex).setY(pole.y),load);
      const lateral=v(1,0,0).applyQuaternion(shoe.rotation);
      shoe.at.copy(reach(frame.pose,j,hip,shoe.at.clone(),pole,hipY-kneeY,kneeY-ankleY,lateral));
      if(!load)loadLeg=0;
    }
    const freeStep=!holding&&!frame.contact&&!frame.guided&&!s.blocked&&!s.oop&&
      (a>=A.Idle&&a<=A.Sprint||a>=A.GuardStance&&a<=A.Closeout||a===A.DenyStance||pursuitRun);
    const loadedHand=extension?.pocket&&p.actionPhase>.397&&frame.contact&&holding&&s.phase===P.Carry&&
      !stripped&&!down&&p.actionPhase<.51?frame.pose[armJoint(hand)+2].rotation.clone():undefined;
    const enteringSplit=!!(holding&&!init&&!prePass&&!intake&&!stripped&&!fall.active);
    betweenPickup(s,p,frame,dt,init,r,!splitEntry.advancing(s,p,frame,enteringSplit,dt)&&!prePass&&!earlyGrip&&!intake&&!stripped&&
      !anticipate&&!meet&&!catchWeight&&!tipping&&!fall.active&&!down&&!drag);
    if(loadedHand)seatBetween(frame.pose,hand,loadedHand,
      smooth((p.actionPhase-.397)/.084),frame.ball,origin,r);
    splitEntry(s,p,frame,dt,radius,enteringSplit,hand);
    const startable=frame.pose===beforePush&&!freeMove?.load&&!brakeLoad&&
      (freeStep||openDribble&&Math.abs(Math.sin(travelAngle))<.81);
    frame.pose=startLoad(frame.pose,dt,grounded,startable,speed,face,routeRun||scramble);
    // Follow the solved forearm on the free part of the bounce. Rotate
    // in the palm plane so the normal keeps tracking the next press.
    if(openDribble&&grounded&&!init&&carrySpeed>.01){
      const j=armJoint(hand),palm=frame.pose[j+2];
      openPocket(frame.pose,hand,frame.ball,origin,r);
      const gap=palm.at.clone().add(origin).distanceTo(frame.ball)-r;
      // Yield before a change of hands as the bounce crosses the body.
      const flank=hand*((s.ballX-p.x)*p.faceY-(s.ballY-p.y)*p.faceX);
      const room=smooth((gap-8)/13.8)*smooth(carrySpeed/2)*smooth(flank/(2*radius));
      // Once the pads release, relax an acute sideways fold without
      // changing the palm normal, the wrist position or the bounce.
      const free=gap>2.3&&gap<22?smooth((gap-2.3)/2.25)*smooth((dribbleRoom(frame.pose,hand,
        frame.ball.clone().sub(origin),r)-.08)/2.05)*smooth((22-gap)/5):0;
      if(room||free){
        const q=palm.rotation;
        const axis=palm.at.clone().sub(frame.pose[j+1].at).normalize().applyQuaternion(q.clone().invert());
        const turn=Math.atan2(axis.x,-axis.y);
        const excess=Math.max(0,Math.abs(turn)-.75);
        // Leave oblique reaches alone until sideways travel dominates the finger line.
        const lateral=smooth((Math.abs(axis.x)+2*axis.y)/.65);
        const early=free*smooth((Math.abs(turn)-1.19)/.52)*smooth((.6-Math.abs(axis.z))/.35)*
          smooth(flank/(2*radius))*smooth(carrySpeed/2);
        const angle=Math.sign(turn)*.62*Math.tanh(2.3*excess)*Math.max(room,early)*lateral*smooth((.65-axis.y)/.6);
        if(angle)carryPalm(frame.pose,hand,palm.at.clone(),
          new Quaternion().setFromAxisAngle(v(0,0,1).applyQuaternion(q),angle));
      }
    }
    // The outgoing split can take the elbow past a still-aimed palm.
    // Arm the recoil only at the ball. Let the same arm finish withdrawing
    // through a change of dribble side or entry to a back-down.
    const splitCarry=movingBall&&p.pose==='Carry_Split'&&frame.contact&&!frame.guided;
    if(init||!grounded||!holding||down||stripped||feeding||s.stop||s.ultimate||
        (a!==A.Dribble&&a!==A.PostBackDown)){
      splitRecoil=0;
      splitTouch=false;
    }else if(splitCarry||splitRecoil>0){
      if(!splitRecoil&&peelSide!==hand){peelSide=hand;splitTouch=false;}
      const side=peelSide,j=armJoint(side),arm=frame.pose[j],elbow=frame.pose[j+1],palm=frame.pose[j+2];
      const fore=palm.at.clone().sub(elbow.at),line=fore.clone().normalize();
      const fingers=v(0,-1,0).applyQuaternion(palm.rotation);
      const room=dribbleRoom(frame.pose,side,frame.ball.clone().sub(origin),r);
      if(!splitCarry||side!==hand)splitTouch=false;
      else if(room<.42)splitTouch=true;
      const load=splitTouch?smooth((.24-line.dot(fingers))/.88):0;
      // A stationary exchange needs less backswing. Limit the target,
      // not the return rate, so the wrist still unwinds on a hand change.
      const withdraw=Math.min(load,.8+.2*smooth(speed));
      splitRecoil=clamp(withdraw,splitRecoil-dt*14,splitRecoil+dt*21)*smooth((room-.42)/1.65);
      if(splitRecoil){
        // Swing each segment from its fitted axis without recomputing the
        // pole at full reach. Carry the digits rigidly with the wrist.
        const chest=frame.pose[Joint.Chest].rotation;
        const upper=elbow.at.clone().sub(arm.at);
        const swing=(from:Vector3,to:Vector3,t:number)=>new Quaternion().slerp(
          new Quaternion().setFromUnitVectors(from.clone().normalize(),to.normalize()),t);
        // Sweep wide on the way out and back to clear the moving thigh.
        const arc=.86*(1-splitRecoil);
        const back=swing(upper,v((.64+arc)*side,-1,-.34).applyQuaternion(chest),.52*splitRecoil);
        const lift=swing(line,v((.57+arc)*side,-.12,1).applyQuaternion(chest),.84*splitRecoil);
        arm.rotation.premultiply(back);
        elbow.at.copy(arm.at).add(upper.applyQuaternion(back));
        elbow.rotation.premultiply(lift);
        fore.applyQuaternion(lift);
        const roll=splitRoll(splitRecoil,room,fingers.dot(fore.clone().normalize()));
        carryPalm(frame.pose,side,elbow.at.clone().add(fore),swing(fingers,fore,roll));
      }
    }else splitTouch=false;
    // When the low crossover runs ahead of a swinging shoe, fold
    // the leg slightly higher and inside the ball. Keep the floor pin,
    // horizontal stride and both segment lengths from the gait solver.
    if(splitCarry&&grounded&&speed<1.25){
      const ball=frame.ball.clone().sub(origin);
      for(const side of sides){
        const j=legJoint(side),hip=frame.pose[j].at,knee=frame.pose[j+1].at,foot=frame.pose[j+2];
        const toe=v(0,0,1).applyQuaternion(foot.rotation);
        const gap=(foot.at.y-soleHeight(-Math.asin(clamp(toe.y,-1,1))))*unit;
        const rel=ball.clone().sub(foot.at).multiplyScalar(unit);
        const near=smooth((.60-rel.length())/.14)*smooth((rel.dot(toe)-.04)/.31);
        const tuck=smooth((.6-ball.y*unit)/.14)*.062*smooth((gap-.003)/.016)*near*(1-smooth((speed-.65)/.60));
        if(tuck<=0)continue;
        const target=foot.at.clone().add(v(0,tuck/unit,0));
        const lateral=v(1).applyQuaternion(foot.rotation);
        const pole=knee.clone().sub(hip).addScaledVector(lateral,-side*.92*tuck/unit);
        foot.at.copy(reach(frame.pose,j,hip,target,pole,hip.distanceTo(knee),knee.distanceTo(foot.at),lateral));
      }
    }
    heldFade(p,frame.pose,dt,!!(!init&&dt>0&&dt<=.05&&holding&&s.phase===P.Carry&&!s.stop&&!s.blocked&&!s.oop&&!s.ultimate&&!down&&!p.stun),
      !init&&dt>0&&dt<=.05&&s.owner===p.index&&!s.stop&&!s.blocked&&!s.oop&&!s.ultimate&&!down&&!p.stun&&
      !s.freeze&&!s.paused&&!fall.active&&!p.lay&&!('scoreStyle' in p&&p.scoreStyle)&&
      (s.phase===P.Carry&&holding||s.phase===P.Shot&&released)?s.possessionId:undefined);
    heldEntry(p,frame.pose,origin,dt,!!(!init&&dt>0&&dt<=.05&&holding&&s.phase===P.Carry&&!s.stop&&!s.blocked&&!s.oop&&!s.ultimate&&!down&&!p.stun));
    fallOver(s,p,frame,face,init);
    finishStep.apply(p,frame.pose,origin,dt,grounded,!init&&holding&&!s.ultimate&&!s.stop&&!s.paused&&!s.freeze&&!s.oop&&!p.down&&!p.stun&&!fall.active);
    strideEntry?.finish(frame.pose,origin,p.actionPhase);
    if(gatherEntry?.active)gatherEntry.finish(frame,r);
    // Follow the outgoing shooter through the rebound or inbound. Possession
    // may change while the same player's head is still following the ball.
    const spinReleased=s.phase===P.Shot&&s.owner===p.index&&scoop&&
      scoringStyle(p)===ScoreStyle.SpinLayup&&!!(p.actionFlags&F.ReleasePassed);
    if(init){spinScan=undefined;scanDelta=0;}
    if(spinReleased)spinScan='shot';
    else if(spinScan){
      const recovery=(a===A.BoxPinned||a===A.CelebrateScore||a===A.Idle)&&
        (s.phase===P.Shot||s.phase===P.Loose||s.phase===P.Inbound);
      if(!recovery){
        if(spinScan==='shot'&&s.playDuration&&(s.playElapsed??0)>=s.playDuration)scanDelta=0;
        spinScan=undefined;
      }else if(a!==A.Idle||s.phase===P.Inbound)spinScan='follow';
    }
    const scanning=!s.stop&&!s.ultimate&&!s.oop&&!p.stun&&!marked&&!holding&&
      !inStride&&!outlet&&!around&&!freeMove&&!down&&!fall.active;
    const rear=smooth(1+Math.cos(followPlay))-1;
    const remaining=(s.playDuration??0)-(s.playElapsed??0);
    const handback=s.playDuration&&Number.isFinite(remaining)?smooth(remaining*15/3):1;
    // Keep the authored shot handback. Once the shooter is following a
    // rebound or inbound, filter the difference of scan targets at the look
    // rate, so the signed seam cancels and the offset decays on reacquisition.
    const ordinaryScan=a===A.Idle&&(s.phase===P.Loose||s.phase===P.Shot&&s.owner===p.index);
    if(spinScan==='shot'){
      scanDelta=scanning?look*rear*handback*(wrap39?1-wrap39.weight:1):0;
    }else if(spinScan||scanDelta){
      scanDelta=mix(scanDelta,spinScan&&scanning?scan*rear:0,ease(15));
      if(Math.abs(scanDelta)<1e-7)scanDelta=0;
    }
    const correction=.72*(spinScan||scanDelta?scanDelta:
      ordinaryScan&&scanning?look*rear*handback:0);
    if(correction){
      sourcePose=frame.pose;
      for(let j=0;j<shown.length;j++)shown[j]=sourcePose[j];
      headView.at=sourcePose[Joint.Head].at;
      neckView.at=sourcePose[Joint.Neck].at;
      headView.rotation.copy(sourcePose[Joint.Head].rotation).premultiply(turnHead.setFromAxisAngle(upAxis,correction));
      neckView.rotation.copy(sourcePose[Joint.Neck].rotation).premultiply(turnHead.setFromAxisAngle(upAxis,.42*correction));
      shown[Joint.Head]=headView;
      shown[Joint.Neck]=neckView;
      frame.pose=shown;
    }
    euroReturn.finish(s,p,frame,r,dt,init);
    const recovered=deflection(frame.pose,euro&&s.phase===P.Shot&&s.owner===p.index&&!frame.contact?hand:0,
      afterSwat&&(a===A.Walk||a===A.Idle)&&!frame.contact&&!frame.guided&&!down&&!p.stun&&!s.stop,dt,init);
    const landed=euroLanding(s,p,recovered,origin,dt,init,!!(holding||frame.contact||frame.guided||fall.active));
    const arrival=euroEntry(s,p,landed,origin,frame.ball,r,dt,init);
    if(arrival!==frame.pose){
      sourcePose??=frame.pose;
      frame.pose=arrival;
    }
    frame.pose=betweenExit(s,p,frame.pose,dt,init,frame.contact||frame.guided,jump,hand,across);
    if(pickup?.waiting&&bounce){
      // Free returns still use the ordinary dribble lane. Check the final
      // fitted leg once that lane and the pressure step have been applied.
      if(!pickup.reachS){
        const free=frame.ball.clone().sub(origin);
        outsideThigh(frame.pose,hand,free,r);
        frame.ball.copy(free).add(origin);
      }
      oneLegFade.prepare(frame.pose,dt);
    }
    if(loadLeg&&pickup&&(pickup.waiting?pickup.reachS>0:pickup.heldS<.068)){
      // Bow into the returning ball about the hip without extending either limb.
      const weight=pickup.waiting?smooth(pickup.reachS/.133):1-smooth(pickup.heldS/.068);
      const aim=shorten.clone().negate().normalize();
      const bow=new Quaternion().setFromAxisAngle(v(aim.z,0,-aim.x),weight*.185);
      const root=frame.pose[Joint.Hip].at;
      for(const k of [Joint.Spine,Joint.Chest,Joint.Neck,Joint.Head,Joint.RArm,Joint.LArm]){
        const part=frame.pose[k];
        part.at.sub(root).applyQuaternion(bow).add(root);
        if(k===Joint.Spine||k===Joint.Chest)part.rotation.premultiply(bow);
      }
      for(const k of [Joint.RArm,Joint.LArm]){
        const pose=frame.pose,start=pose[k].at,tip=pose[k+2].at;
        const pole=pose[k+1].at.clone().sub(start);
        const end=reach(pose,k,start,tip,pole,armLength,foreLength,v(1,0,0).applyQuaternion(chest));
        const delta=end.sub(tip);
        const first=k===Joint.RArm?19:38;
        for(const j of [k+2,k+3])pose[j].at.add(delta);
        for(let j=first;j<first+19;j++)pose[j].at.add(delta);
      }
    }
    if(loadLeg&&pickup&&!pickup.waiting&&pickup.heldS<.05&&frame.contact){
      const pose=frame.pose,k=armJoint(hand),center=frame.ball.clone().sub(origin);
      const blend=smooth((pickup.heldS+.012)/.058);
      const q=pose[k+2].rotation;
      const normal=v(0,-1,0).lerp(v(0,0,1).applyQuaternion(q),blend).normalize();
      const fingers=v(p.faceX,0,p.faceY).lerp(v(0,-1,0).applyQuaternion(q),blend).projectOnPlane(normal).normalize();
      const mark=center.clone().addScaledVector(normal,-r-1.2).addScaledVector(fingers,-3.74);
      const elbow=pose[k+1].at.clone().sub(pose[k].at).normalize();
      elbow.lerp(v(-p.faceX,-.32,-.38*p.faceY).normalize(),1-blend);
      const tip=reach(pose,k,pose[k].at,mark,elbow,armLength,foreLength,v(1,0,.16*hand).applyQuaternion(chest));
      grip(pose,k,tip,fingers,normal,.18,.55,{center,radius:r});
    }
    brakeStep.remember(frame.pose,origin,dt,!init&&!!pickup?.waiting);
    const strokeEligible=!!(!init&&upright&&!s.paused&&holding&&movingBall&&freeCarry&&!split);
    seat=!!(strokeEligible&&frame.contact&&!frame.guided&&frame.pose[armJoint(hand)+2].at.clone()
      .add(frame.origin).distanceTo(frame.ball)*unit<radius+.08);
    if(strokeEligible&&player.strokeMeta?.completed===false){endpoint=chest;endpointRadius=radius;}
    const beat=gate.advance(player,state,dt,strokeEligible,seat,-hand);
    if(init||down||p.stun||s.stop||s.blocked||s.ultimate||s.oop||frame.contact||frame.guided||beat)spinLanding.reset();
    // Once the running lean and the turn have settled, limit the scan
    // in court space. Retain the authored neck link and the head roll.
    // Rebound ownership can precede the visible grip by several ticks.
    // Let the chin follow the descending ball through that handoff.
    const followBoard=a===A.ReboundGrab&&!p.down&&!p.stun&&!s.stop;
    // A pass or shot changes the game phase while a runner is still
    // turning. Keep the same scan clock until locomotion itself ends.
    const steadyScan=followBoard||(a<=A.Closeout&&!s.stop&&!s.ultimate&&!p.down&&!p.stun&&p.pose==='None');
    if(steadyScan){
      const neck=frame.pose[Joint.Neck],head=frame.pose[Joint.Head];
      const forward=v(0,0,1).applyQuaternion(head.rotation);
      const chestLine=v(0,0,1).applyQuaternion(frame.pose[Joint.Chest].rotation);
      const shoulder=Math.atan2(chestLine.x,chestLine.z);
      const wanted=Math.atan2(forward.x,forward.z),pitch=Math.asin(clamp(-forward.y,-1,1));
      const active=scanActive&&!init&&dt<=.05;
      // Leave room for the next few frames of a hard turn. Waiting until
      // the neck reaches its stop would whip the face around with the ribs.
      const turn=active&&dt>0?wrap(shoulder-scanChest)/dt:0;
      scanChest=shoulder;
      const limit=Math.PI/3;
      const lead=clamp(turn*.16,-.82,.82);
      const beltLine=v(0,0,1).applyQuaternion(frame.pose[Joint.Hip].rotation);
      const belt=clamp(wrap(Math.atan2(beltLine.x,beltLine.z)-shoulder),-.88,.88);
      // When the hips lead the turn, start tracking before the chest
      // unwinds. Keep the eyes free to scan during an ordinary stride.
      const target=shoulder+clamp(wrap(wanted-shoulder),
        Math.max(-.82+Math.max(0,lead),belt-.9),Math.min(.82+Math.min(0,lead),belt+.9));
      const speed=clamp(wrap(target-scanYaw)*26+clamp(turn*.45,-4,4),-6.35,6.35);
      scanRate=active?mix(scanRate,speed,1-Math.exp(-32*dt)):0;
      const next=active?scanYaw+dt*scanRate:target;
      scanYaw=shoulder+clamp(wrap(next-shoulder),-limit,limit);
      scanPitch=active?scanPitch+clamp(pitch-scanPitch,-dt*2.8,dt*2.8):pitch;
      if(Math.abs(wrap(scanYaw-wanted))+Math.abs(scanPitch-pitch)>1e-6){
        const delta=yawPitch(scanYaw,scanPitch).multiply(yawPitch(wanted,pitch).invert());
        head.rotation.premultiply(delta);
        const bend=new Quaternion().slerp(delta,.42);
        neck.rotation.premultiply(bend);
        head.at.sub(neck.at).applyQuaternion(bend).add(neck.at);
      }
    }
    scanActive=steadyScan;
    if(a===A.Dribble){
      const shown=beat?presentStroke(s,p,radius,chest,beat):frame;
      // Remember the stroke that was displayed, including its free descent.
      // The driver socket can be a whole stride ahead of that ball.
      pullStep.finish(p,shown.pose,origin,shown.ball,dt,!!(canGather&&(beat||frame.contact&&!frame.guided)),radius);
      if(beat)return shown;
    }
    if(wrap39&&holding&&s.phase===P.Carry)fitSpinPickup(p,frame,hand,chest,r,unit,wrap39.curl);
    // Let the eyes follow the cross-body gather over the shielding
    // shoulder. Articulate after the stride and pickup have recorded
    // their spine axis so the nod cannot steer the hands or the ball.
    if(wrap39&&wrap39.chin){
      const chin=wrap39.chin,neck=frame.pose[Joint.Neck],head=frame.pose[Joint.Head];
      const link=head.at.clone().sub(neck.at).applyQuaternion(neck.rotation.clone().invert());
      head.rotation.multiply(yawPitch(hand*.06*chin,.32*chin,-hand*.19*chin));
      const target=frame.pose[Joint.Chest].rotation.clone().slerp(head.rotation,.42);
      neck.rotation.slerp(target,smooth(chin));
      head.at.copy(link.applyQuaternion(neck.rotation)).add(neck.at);
    }
    // Read the settled shoes after plant stabilization. This tick's first
    // support supplies the entry velocity for next tick's leg solve.
    if(wrap39&&s.phase===P.Shot&&landingAge<0){
      let low=Infinity;
      for(const side of sides){
        const shoe=frame.pose[legJoint(side)+2];
        const pitch=-Math.asin(clamp(v(0,0,1).applyQuaternion(shoe.rotation).y,-1,1));
        low=Math.min(low,shoe.at.y+origin.y-soleHeight(pitch));
      }
      const level=frame.pose[Joint.Hip].at.y+origin.y;
      if(Number.isFinite(previousHip)&&previousHip>level&&previousSole>low&&low*unit<=.001){
        landingAge=0;
        touchHeight=level;
        descent=Math.min((previousHip-level)/dt,hipY*1.5);
        spinLanding.begin(level,descent);
      }
      previousHip=level;
      previousSole=low;
    }
    const exitPose=postDeflection.fit(spinLanding.fit(frame.pose,origin,dt));
    const kicked=postKick.fit(exitPose,s,p,dt,turnaround?.launch,!!turnaround||deflectedPost);
    const fitted=turnaround&&!deflectedPost?turnaround.recover(kicked):kicked;
    if(fitted!==frame.pose){sourcePose??=frame.pose;frame.pose=fitted;}
    const wrapped=euroWrap(s,p,frame,r,init||dt<=0||dt>.025,dribbleRoom,gripPressure);
    const display=approachSupport(wrapped,euro&&!init?p.actionSerial:-1,p.actionPhase,approachFoot,approachBeat,p.vx,p.vy);
    if(comboShot){
      const tick=comboShot.tick;
      if(tick>6&&tick<30){
        display.contact=false;
        display.guided=true;
        // Send the bounce through the gap at ankle height, then clear the
        // receiving shin before returning to the hand. Adapt to stance width.
        if(tick>12){
          const weight=smooth((tick-12)/6)*(1-smooth((tick-25)/5));
          const center=display.ball.clone().sub(origin);
          const shin=(foot:number)=>{
            const a=display.pose[foot].at,k=display.pose[foot-1].at;
            return a.clone().lerp(k,clamp((center.y-a.y)/Math.max(.01,k.y-a.y)));
          };
          const right=shin(Joint.RFoot),left=shin(Joint.LFoot);
          const axis=left.clone().sub(right).setY(0).normalize();
          const depth=.27*Math.sin(Math.PI*clamp((tick-12)/16)+Math.PI/2);
          const target=right.lerp(left,.5+.82*smooth((tick-20)/8))
            .addScaledVector(v(-axis.z,0,axis.x),depth/unit);
          target.y=(radius+.035*Math.abs(tick-20))/unit;
          display.ball.lerp(target.add(origin),weight);
        }
      }
      // Keep the release at this body's fingertips, then rejoin the
      // protected flight without changing the result or the scoring clock.
      if(s.phase===P.Carry&&tick>118){
        splitOrder=p.actionSerial;
        splitRelease.copy(display.ball).sub(v(s.ballX,s.ballZ,s.ballY).multiplyScalar(1/unit));
      }else if(s.phase===P.Shot&&!init&&splitOrder===p.actionSerial&&tick<140){
        display.ball.addScaledVector(splitRelease,1-smooth((tick-124)/16));
        display.contact=false;
        display.guided=true;
      }else splitOrder=-1;
    }else splitOrder=-1;
    if(euro&&display!==frame){euroDisplay=display;euroSerial=p.actionSerial;}
    return display;
  }
  function presentStroke(s:MatchState,p:PlayerState,radius:number,chest:Quaternion,
      beat:NonNullable<ReturnType<typeof gate.advance>>){
      const r=radius/unit;
      const {phase,hz,stage}=beat;
      const display={...frame,pose:frame.pose.map(j=>({...j,at:j.at.clone(),rotation:j.rotation.clone()})),
        ball:frame.ball.clone()};
      const elapsed=(phase-.82+(phase<.22?1:0))/hz,arrival=phase<.5?(phase-.22)/hz:-1;
      const loose=elapsed>=0&&arrival<0;
      const protectedGrip=smooth((phase-.235)/.23)*(1-smooth((phase-.565)/.218));
      const loading=!!loadLeg&&fadePickup(s,p)?.waiting;
      const wt=loading?1:1-protectedGrip;
      // Solve the sending arm on a presentation copy. The native driver
      // keeps its own ball, hand and history for interrupts and subsequent moves.
      const shift=v(s.ballX,Math.max(radius,s.ballZ),s.ballY).divideScalar(unit).sub(display.ball).multiplyScalar(wt);
      display.ball.add(shift);
      const j=armJoint(hand),pose=display.pose,shoulder=pose[j].at,q=pose[j+2].rotation;
      const receive=arrival>-.10?smooth((arrival+.085)/.085):0;
      const crest=loading?0:smooth((phase-.29)/.16)*(1-smooth((phase-.57)/.15));
      const follow=(1-crest)*(receive?receive:(1-smooth((Math.max(0,elapsed)*hz)/.125)));
      const f=v(p.faceX,0,p.faceY).normalize();
      const n=v(0,0,1).applyQuaternion(q).lerp(v(0,-1,0),follow).normalize();
      const finger=v(0,-1,0).applyQuaternion(q).lerp(f,follow).projectOnPlane(n).normalize();
      const center=display.ball.clone().sub(frame.origin);
      const ray=center.clone().sub(shoulder).normalize();
      const swivel=new Quaternion().setFromUnitVectors(n.clone().multiplyScalar(r+1.2).addScaledVector(finger,3.74).normalize(),ray);
      const arc=new Quaternion().slerp(swivel,.45*follow);
      n.applyQuaternion(arc);finger.applyQuaternion(arc);
      const target=center.clone().addScaledVector(n,-r-1.2).addScaledVector(finger,-3.74);
      target.lerp(pose[j+2].at.clone().add(shift),crest);
      const chase=receive?receive:1-smooth((Math.max(0,elapsed)*hz)/.197);
      target.lerp(pose[j+2].at,!loose?0:1-wt*chase);
      if(loose&&chase>0)target.y+=(receive?6:13)*chase*(1-chase);
      if(loose){const dist=target.distanceTo(shoulder),limit=(armLength+foreLength)*.92; if(dist>limit)target.sub(shoulder).setLength(limit+(dist-limit)*.4).add(shoulder);}
      const air=stage===1?smooth((phase-.64)/.15):stage===2?smooth((.36-phase)/.12):0;
      const extra=air*r*.13;
      target.addScaledVector(n,-extra);
      const pole=pose[j+1].at.clone().sub(shoulder).normalize().lerp(v(hand,-1,-.45).applyQuaternion(chest).normalize(),follow);
      // Begin the tuck during the actual reach, before the fade takes the hand.
      const loadBeat=loading?fadePickup(s,p):undefined;
      if(loadBeat){
        const tuck=smooth((loadBeat.reachS-.042)/.108);
        pole.normalize().lerp(v(-p.faceX,-.32,-.38*p.faceY).normalize(),tuck);
      }
      const w=reach(pose,j,shoulder,target,pole,armLength,foreLength,v(1,0,.16*hand).applyQuaternion(chest));
      if(loose){
        const axis=w.clone().sub(pose[j+1].at).normalize();
        const away=smooth((center.distanceTo(w)-r-2)/7);
        const relaxed=new Quaternion().slerp(new Quaternion().setFromUnitVectors(finger,axis),.42*away);
        finger.applyQuaternion(relaxed);n.applyQuaternion(relaxed);
      }
      grip(pose,j,w,finger,n,.18,.55,loose?undefined:{center,radius:r+extra});
      display.contact=beat.attached;
      display.guided=!display.contact;
      return redraw=display;
  }
  return {sample,reset};
}
