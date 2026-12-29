import { createHeldEntry } from './actions/heldEntry';
import { createHeldFade } from './actions/heldFade';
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
import { postHook } from './actions/postHook';
import {postGuardCue} from './actions/post';
import {onballCues} from './actions/onball';
import {createStepMotion} from './actions/stepback';
import {createEuroRange} from './actions/euroRange';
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
import { createSocketGuard } from './contact';
import { createBoardTouch } from './board';
import { createPivot } from './pivot';
import { createSpinTransfer } from './actions/spin';
import { createCatchRelease, createDriveLane, createCrossover, createCrossStep, createCrossStride, createQuickExit, createQuickFollow, createQuickTake, createQuickCatch, quickPocket } from './actions/handles';
import { createCrossPost } from './actions/handles';
import { createCarryPush, createCrossFlight } from './actions/handles';
import { createReaction } from './actions/react';
import { createEnsemble, cheering } from './actions/ensemble';
import { createOpenFlow, offerFold, rollFromCut } from './actions/offball';
import { createHighPocket, openStroke, freeSweep, type Stroke } from './actions/drive';
import { chain } from '../../../src/render/toon/rig';
import { createPowerImpact } from './actions/powerImpact';
import { createRelayCatch } from './actions/relayCatch';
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

import { Quaternion } from 'three';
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
  const euroRange=createEuroRange();
  let shotBoost=0;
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
  let driveHeading=0,carriedTilt=0,releaseTilt=0,priorMove=-1,nod=0,passSerial=-1;
  const lastSpine=v();
  let stickDrive=0;
  const swingArm=sides.map(()=>({ready:false,pickup:false,palm:v(),elbow:v()}));
  const freeGait=createFreeGait(b,naturalGait.free,naturalGait.brake,naturalGait.swings);
  let screenTravelTime=0;
  const expression={focus:0,effort:0,blink:0,gazeX:0,gazeY:0};
  const frame={pose,origin,ball,redirectY:Infinity,openStep:false,clearance:v(),contact:false,guided:false,speed:0,turn:0,lift:0,expression,inertia:undefined as Inertia|undefined};
  const strideClock=createStrideClock(b.height);
  let prev=-Infinity,id='',yaw=0,height=0,lean=0,twist=0,look=0,roll=0,base=0;
  let hand:Side=-1,receive=-Infinity;
  let hookSide:Side=1,hookSerial=-1;
  let inboundSide:Side=1;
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
  let boardExit=false,partialPost=false;
  let postStroke:ReturnType<typeof postBounce>;
  const crossFit=createCrossover(b),crossStep=createCrossStep(b);
  const quickCatch=createQuickCatch();
  const crossStride=createCrossStride(b);
  const quickExit=createQuickExit();
  const quickFollow=createQuickFollow(b);
  const quickTake=createQuickTake(b);
  const crossPost=createCrossPost(b);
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
  const rise=riseTrack(b),orbital=createOrbital(b),combo=createShotCombos(b),fallOver=createCrossedFall(b);
  const rockShot=createShotRoll(b);
  let openRelease=0;
  const transport=boundedTurn();
  const recover=createRecovery(b),stabilize=createPlant(b),turnSpin=createPivot(b);
  const hesitation28=createHesitation();
  const idleHandle=createIdleHandle(b);
  const slowCut=createSlowCut(b),leanOut=v();
  const shieldLoad=createShieldLoad(b);
  const turnOut=v();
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
  let lastSend=-Infinity,sendSide:Side=1,room=0;
  function reset() { prev=-Infinity; }
  function sample(s:MatchState,p:PlayerState,m?:Motion,sphere?:Vector3,radius=gameBallRadius) {
    const dt=s.live-prev;
    const init=p.id!==id || dt<0 || dt>.32;
    if(!init && dt===0) return frame;
    const redirectY=frame.redirectY;
    frame.redirectY=Infinity;
    id=p.id; prev=s.live;
    const crossEntry=!init&&s.owner===p.index&&s.phase===P.Carry&&!p.actionFlags&&p.actionPhase<.037&&
      (p.actionId===A.Crossover_L||p.actionId===A.Crossover_R)?
      [frame.pose[Joint.RPalm].at.clone(),frame.pose[Joint.LPalm].at.clone()]:undefined;
    const priorPose=beforePush??frame.pose;
    frame.pose=pose;
    frame.ball=ball;
    const ease=(rate:number)=>init?1:1-Math.exp(-rate*dt);
    if(init)lastReverse=-Infinity;
    const rimAge=s.phase!==P.Dunk&&s.owner!==p.index?s.live-lastReverse:Infinity;
    // The owner has changed but the airborne scorer is still finishing.
    // The receiving side's block request cannot own the outgoing arms.
    const a=p.actionId, action=rimAge<.53?undefined:m?.action, take=authored(p,s,b,m);
    const cue=inMotion(s,p.index);
    if(init)spinHands.reset();
    const incomingHeight=ball.y;
    const finishCue=a===A.UltimateExec&&!cue?.interruptedTell?doubleSpinCue(s,p):undefined;
    const helix=finishCue&&spinHands.prepare(finishCue,p.actionSerial,pose,origin,ball,radius/unit,init)?finishCue:undefined;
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
    // A resting pocket can briefly recover the end of CatchBall on its
    // step to the shot. Wait for an actual push, not the stale phase.
    const offer=shortRestart(s,p,unit,cue);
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
    const hookPose=postHook(p,holding&&s.phase===P.Carry&&!s.ultimate&&!s.oop);
    let jump=Math.max(0,hookPose.lift+response.jump+fall.extra+fadeLift(s,p,cue?.fadeRelease,dt,init))/unit;
    jump=impact.lift(s,p,jump,unit,init);
    // Use the fitted rise, including the release bridge. Keep the same
    // airborne arc through a change of action until the shooter lands.
    if(init||jump===0||down||s.ultimate||s.oop||dunk)shotBoost=0;
    if(jump>0&&!down&&!s.ultimate&&!s.oop&&!dunk&&!pumping&&s.owner===p.index&&
       (s.phase===P.Carry||s.phase===P.Shot)){
      if(stepShot&&p.actionPhase>.4)shotBoost=.20;
      else if(euro&&p.actionPhase>.45)shotBoost=.16;
      else if(a===A.Fadeaway)shotBoost=.20;
      else if(a===A.ShotGather||a===A.Jumper)shotBoost=.16;
    }
    // A blocked jumper can become Idle while still above the court.
    // Follow the actual lift and the shooter's own carried release. The
    // illustrated follow-through can end earlier or be absent altogether.
    const afterSwat=s.phase===P.Loose && s.blocked && s.owner===p.index;
    const stillUp=!down && !p.stun && (!!p.air || p.z>.09 || jump*unit>.22);
    const block=a===A.Block || a===A.Contest || action==='contest' ||
      (afterSwat ? stillUp : action==='block');
    if(reverseGrip&&holding&&p.z>.18)lastReverse=s.live;
    const reverseLift=finish(!!reverseGrip&&holding,dunkTime,p.z,s.dunkApex??0,s.playDuration??0,dt,init)/unit;
    const speed=Math.hypot(response.vx,response.vy),run=smooth((speed-.14)/2.3);
    const pace=clamp(speed/7.4);
    const gaining=!init&&speed>frame.speed*7.4+dt;
    const x=(p.x+fall.shiftX)/unit,z=(p.y+fall.shiftZ)/unit;
    const dist=init?0:fall.active||fall.shiftX||fall.shiftZ?fall.travel:Math.hypot(x-origin.x,z-origin.z);
    const pushDX=x-origin.x,pushDZ=z-origin.z;
    origin.set(x,0,z);
    const ordinary=spin&&holding?transferSpin(s,p,cue,init,dt,lastBounce,ball,priorPose,pushDX,pushDZ):undefined;
    if(sphere)ball.copy(sphere);else ball.set(s.ballX,s.ballZ,s.ballY);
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
    const turn=wrap((outlet?.bearing??receiver?.aim??aim)-yaw);
    const openTurn=!holding&&!p.air&&!jump&&!p.stun&&!down&&!s.stop&&!s.ultimate&&s.owner!==p.index&&
      (a<=A.Sprint||a===A.DenyStance||a===A.ScreenUnder||a===A.ScreenOver);
    const spinUp=openTurn?smooth((Math.abs(turn)-.42)/.64)*smooth((speed-.18)/1.12):0;
    const turnRate=7.35+5.35*spinUp;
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
    const inbound=intoPlay && s.owner===p.index && a===A.InboundPass &&
      !(p.actionFlags&F.ReleasePassed) && p.actionPhase<=.30;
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
    if(ordinary)hand=ordinary.hand;
    if(drag)hand=drag.hand;
    if(hookPose.active){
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
    const peel=a===A.Putback?smooth((p.actionPhase-.265)/.095):euro?smooth((p.actionPhase-.64)/.08):hookPose.active?smooth((p.actionAge-.295)/.075):stepShot?smooth((p.actionPhase-.481)/.085):
      gathering&&!dunkLoad?smooth((p.actionPhase-.69)/.23):0;
    const postGather=a===A.PostDropStep&&p.actionPhase<.90;
    const sharing=board||postGather||feeding||prePass>.42||pumping||twoUp?true:dunk?!!(p.actionFlags&F.TwoHanded)||
      dunkTime<(s.dunkClip==='Dunk_A'&&a===A.Dunk_OneHand&&!(p.actionFlags&(F.Ultimate|F.Signature))&&!s.ultimate?.45:.092):
      (!transfer && (intake || catchWeight>.18)) || (inbound && p.actionPhase>.10) ||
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
    const plant=inStride||cheering(a)||response.moving?undefined:take?.front;
    const landing=shoot && !holding?1-smooth(Math.abs(p.actionAge-.51)/.17):0;
    const targetHeight=(down?fall.level:shadeDrive?mix(50.6,43.2,guardLoad):guard?45.2:plant?clamp(-plant.hip+9,35,52):dribble?46.8:50.6)-landing*7;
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
    const cast=outlet?mix(winding,outlet.wind,outlet.pull):winding;
    twist=mix(twist,clamp(around?.wind??cast,-.57,.57),ease(33));
    roll=mix(roll,clamp((plant?.tilt??0)*.42+.097*stride*run-hand*.078*reachDrive,-.25,.25),ease(23));
    const hipYaw=yaw+hand*hookPose.turn+(retreat?.turn??0)+clamp(lateralStep*.91,-.75,.75)*(guard?.32:.81)+
      .39*pivot*(guard||block?1:0);
    const hipRate=8+5.91*spinUp;
    base=init?hipYaw:base+clamp(wrap(hipYaw-base)*ease(28),-dt*hipRate,dt*hipRate);
    const hipTurn=base-(.32+.13*sprintShape)*swivel-.14*(coil+defence);
    const pelvis=yawPitch(hipTurn,lean*.3,-roll*.27);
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
    const chest=yawPitch(ribYaw+power.turn,ribPitch+power.pitch,ribRoll+power.roll);
    const followPlay=marked?markBearing:holding?0:wrap(Math.atan2(local.x,local.z)-yaw);
    const glance=clamp(mix(followPlay,receiveBearing,catchTurn),-1.49,1.49);
    const scan=outlet?mix(glance,outlet.eyes,outlet.pull):glance;
    look=mix(look,around?.eyes??scan,ease(15));
    const glanceY=clamp(Math.atan2(local.y-jump-height-34,Math.hypot(local.x,local.z)),-.28,.34);
    const eyes=yaw+.72*look;
    const glanceLead=freeMove?freeMove.gaze*clamp(wrap(Math.atan2(local.x,local.z)-eyes),-.52,.52):0;
    const gaze=yawPitch(eyes+glanceLead+(ordinary?.eyes??0),mix(holding?(shoot?-.19:.035):-glanceY*.78,-.98,fall.eyes),.24*roll);
    const hip=dir(1.1*run*stride,0,mix(-lean*4.2,-5,fall.seat));
    let hipTop=height+jump-hookPose.sink;
    hip.addScaledVector(forward,power.depth).addScaledVector(across,power.lateral);
    hipTop-=power.drop;
    if(retreat)hipTop+=retreat.hip(hip);
    const split=euroRange(s,p,hand,across,forward,origin,jump,init);
    if(split)hipTop+=split.load(hip);
    if(ordinary)hipTop-=ordinary.drop;
    if(hesitationLoad28)hipTop=mix(hipTop,hesitationLoad28.hip,hesitationLoad28.weight);
    const slow=slowCut(s,p,hand,speed,init,dt,!!bounce&&!prePass&&!down&&!jump&&!earlyGrip&&!intake&&!tipping&&!meet&&!catchWeight&&!stripped,across,forward,feet);
    const walkSplit=slow&&'exitSide' in slow&&slow.automatic?slow.exitSide:0;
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
      const flight=clamp((u-duty)/(1-duty));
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
        footLift=mix(footLift,1.8,collect);
      }
      if(idle){
        const step=smooth((idle.age-(side>0?.13:0))/.13);
        goal.lerp(dir(side*21,0,side*idle.lead*14),step);
        footLift=footLift*(1-idle.w)+16*step*(1-step);
      }
      if(threatStep&&!faceSwing)footLift=threatStep(side,goal,footLift,f.at);
      if(faceSwing)footLift=faceSwing.step(side,goal,footLift,dir,wrap(face-yaw));
      if(stoppedCross)footLift=stoppedCross(side,goal,footLift);
      if(slow)footLift=slow.step(side,goal,footLift);
      if(iversonStep)footLift=iversonStep(side,goal);
      if(drag)footLift=drag.step(side,goal,footLift,dir);
      if(power.stance)goal.lerp(dir(side*power.width,0,side*power.split),power.stance);
      if(down)footLift=fall.place(fi,origin,goal);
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
      const pivot=wideBase&&horizontal<39&&acrossPin>5.35;
      if(pivot&&lock&&f.planted)f.angle+=clamp(swivel,-6*dt,6*dt);
      const hold=lock && f.planted && (steady || pivot ||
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
        if(relocation)footLift=Math.max(footLift,mix(Math.min(3.5,distance*.24),0,toeOff));
        if(loading&&!steady&&horizontal>26)footLift=Math.max(footLift,5*smooth((horizontal-26)/8));
        if(toeOff>0)footLift=Math.max(footLift,toeOff*Math.min(1.12,.54+.56*f.rise));
        const radius=dt*(f.blockPush?mix(90,290,smooth(jump/20)):relocation?310:mix(104,450,peel));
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
        f.pin.copy(goal).add(origin);
      }
      f.pitch=mix(f.pitch,toeOff>0?Math.max(pitch,toeOff*.60):pitch,ease(32));
      f.rise=init?footLift:f.rise+clamp(footLift-f.rise,-dt*245,dt*245);
      f.planted=lock && f.rise<.25;
      f.at.copy(goal);
      f.at.y=soleHeight(f.pitch)+jump+f.rise;
      retreat?.soles(side,f,origin,jump);
      split?.sole(side,f);
      naturalGait.roll(fi,f.at,anchor,f.pitch,f.angle,hipTop,speed,dt,!init&&!holding&&!p.air&&!p.z&&!jump&&!down&&!p.stun&&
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
      const dx=anchor.x-f.at.x,dz=anchor.z-f.at.z;
      const actual=naturalGait.post(side,origin,!!(movingBall&&!init),!init&&!guard&&!down&&!jump&&a>=A.Walk&&a<=A.Sprint&&!p.air&&!p.stun&&!holding);
      if(actual){
        const x=anchor.x-actual.x,z=anchor.z-actual.z;
        hipTop=Math.min(hipTop,actual.y-anchor.y+Math.sqrt(Math.max(0,(hipY-ankleY-.14)**2-x*x-z*z)));
      }else hipTop=Math.min(hipTop,f.at.y-anchor.y+Math.sqrt(Math.max(0,(hipY-ankleY-.14)**2-dx*dx-dz*dz)));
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
    hip.y=hipTop;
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
    torso(pose,hip,pelvis,chest,gaze);
    for(const side of sides){
      const i=side===1?1:0,f=feet[i],leg=legJoint(side);
      const axis=yawPitch(f.angle);
      const ankle=reach(pose,leg,along(pose[Joint.Hip],side*b.hip,0),f.at,
        v(0,fall.soles[i].depth,1).applyQuaternion(axis),hipY-kneeY,kneeY-ankleY,v(1).applyQuaternion(axis));
      place(pose,leg+2,ankle,yawPitch(f.angle,naturalGait.toe[side===1?1:0]));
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
    let screenedCatch=false;
    const ageIn=s.live-receive;
    const heldDrive=holding&&previousContact&&a===A.Dribble&&s.phase===P.Carry&&ageIn<.34&&
      !prePass&&!s.ultimate&&!s.oop&&!s.blocked&&!p.crossAge&&!jump&&!down;
    if(!heldDrive)cradled=false;
    if(frame.contact){
      if(inbound){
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
      hookPose.socket(pose,local,hand,r,holding);
      if(holding)split?.tuck(local);
      if(bounce&&!both&&!prePass&&!intake&&!earlyGrip&&!catchWeight&&!stripped&&!s.stop&&!s.ultimate&&!s.oop&&!s.blocked)
        quickPocket(p,local,across,hand,unit);
      triple?.pocket(local,pose[Joint.Chest].at,chest,hand,prePass,previousSocket);
      faceSwing?.pocket(local,pose[Joint.Chest].at,chest);
      if(previousContact&&holding)retreat?.gather(local,previousSocket);
      if(reboundHold)local.addScaledVector(forward,4.75*reboundHold);
      if(bounce&&holding&&!both&&!prePass&&!earlyGrip&&!intake&&!catchWeight&&!stripped&&!down&&!jump&&
         s.phase===P.Carry&&!s.ultimate&&!s.stop&&!s.blocked&&!s.oop)carryPush(s,p,local,dt,init);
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
        const cap=quick?762:liftPass?580:feeding?360:dunk&&dunkSwat(s,p)?490:365;
        local.sub(previousSocket).clampLength(0,dt*cap).add(previousSocket);
        // Keep lifting the low ball into the rising two-hand throw.
        if(liftPass)frame.redirectY=local.y*unit;
      }
      if(holding && carryDribble && !board && !intake && !catchWeight){
        const elevation=local.y*unit;
        local.y=Math.max(radius,elevation-.065*smooth((.44-elevation)/.24))/unit;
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
      screenedCatch=fitBall(pose,local,hand,meet===0||intoPlay,s,p);
      // Keep the low shield within reach as the back turns across the lane.
      if(a===A.PostBackDown&&holding){
        const root=along(pose[Joint.Chest],hand*b.shoulder,shoulderY-72);
        local.sub(root).clampLength(0,armLength+foreLength+6.3).add(root);
      }
      drag?.pocket(local,previousSocket,dir,r);
      previousSocket.copy(local);
      retreatPlant.pocket(local,hand,r);
      ball.copy(local).add(origin);
    }
    for(const side of sides){
      const i=side===1?1:0,leg=legJoint(side);
      const arm=armJoint(side),armState=arms[i];
      const shoulder=along(pose[Joint.Chest],side*b.shoulder,shoulderY-72);
      const key=side===1?plant?.rear:plant?.front;
      const profile=side===1?take?.side.front:take?.side.rear;
      const follow=shoot&&!holding && !!(p.actionFlags&F.ReleasePassed);
      const high=block&&!response.groundedRead || (!follow&&shoot) || a===A.ReboundGrab;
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
        if(retreat)accent.steer(side,chest,shoulder,goal,pole,fingers,normal,retreat.reach(side===hand,follow),follow);
        else gesture.steer(side,chest,shoulder,goal,pole,fingers,normal,1,follow);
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
        const socket=receiver||screenedCatch?local:inStride&&meet>0?pocket:meet>0?dir(hand*6,hip.y+21,24):inbound&&p.actionPhase<.12?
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
      if(frame.contact||stripped||tip)seatPalm(armState.target,shoulder,armState.fingers,armState.normal,tip?looseGrip:local,r);
      const brace=fall.brace(armState.target,shoulder,armState.fingers,armState.normal,armState.pole);
      const hinge=armState.bend(armState.target,armState.pole,shoulder,pose[Joint.Chest].at,chest,side,init,dt);
      if(feeding)armState.sent.copy(armState.target);
      else if(reverseGrip&&holding)armState.sent.copy(armState.target).applyQuaternion(chest.clone().invert());
      const wrist=reach(pose,arm,shoulder,shoulder.clone().add(armState.target),hinge,
        armLength,foreLength,v(1,0,.16*side).applyQuaternion(chest));
      grip(pose,arm,wrist,armState.fingers,armState.normal,brace?.47-.4*brace:contact?.22:guard||high||a===A.CallForBall&&side===gesture.side&&gesture.weight>.22?.15:key?.[4]==='fist'?.89:.47,
        contact||guard||tip?.76:.36,contact||tip?{center:tip?looseGrip:local,radius:r}:undefined);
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
        setShot?(ball,clock)=>fitBall.avoid(s,p,ball,clock):undefined,openRelease,p.hold,p.actionSpan);
    }
    // Keep the court-space socket independent of the final posed turn.
    // Feeding that rotation back into the next sample spirals the ball inward.
    if(frame.contact&&folded&&speed<2.2)previousSocket.copy(local);
    transport(pose,local,dt,init,frame.contact,inbound?0:meet?1-smooth((until-1)/6):1,spinUp);
    releasePose(s,p,pose,hand,frame.contact,dt,init,local,r);
    if(!ordinary)turnSpin(s,p,pose,local,hand,frame.contact,dt,init);
    stabilize(pose,origin,jump,down,dt,init||!!retreat&&a===A.StepBack&&!stepShot&&p.crossAge<.001,a===A.PostDropStep?p.actionPhase:-1,
      (a===A.Fadeaway||a===A.HookShot)&&holding&&!s.ultimate&&!s.oop,a===A.Idle||a===A.Walk);
    rockShot(pose,origin,freeSet?p.actionPhase:0,init);
    if(freeMove?.heel)rollFromCut(pose,origin,s.live,freeMove.side,freeMove.heel,freeMove.trail);
    ordinary?.solve(pose,origin,local,r);
    // Translate the fitted body and held socket together. The free ball
    // continues under flight.ts from the last point of contact.
    origin.y=reverseLift+shotBoost*smooth((jump*unit-.04)/.76)/unit;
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
    if(hookPose.active&&!down&&!stripped){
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
    frame.pose=earlyJumper(s,p,frame.pose,frame.contact,dt,init,origin.y,!!pullUp);
    liftStep(s,p,frame.pose,dt,init);
    shammgod(s,p,frame,r,unit);
    postExit(s,p,frame,postStroke,init?0:dt,r,unit);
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
    brakeStep.plant(frame.pose,origin,face);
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
    strideTransfer(frame.pose,origin,dt,grounded||bracing&&a===A.Walk,{
      running:strideActive,freeRun:sprintFree&&!pursuitRun,heading:travel,driving:kneeDrive,speed,
      braking:checkingBrake||brakeLoad>.05,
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
    pullStep.finish(p,frame.pose,origin,frame.ball,dt,!!(!init&&holding&&s.phase===P.Carry&&frame.contact&&
      !frame.guided&&!p.stun&&!p.down&&!s.stop&&!s.freeze&&!s.ultimate&&!s.oop&&!s.blocked),radius);
    orbital(s,p,frame,face,r,init);
    combo(s,p,frame,face,r,init);
    beforePush=frame.pose;
    const openDribble=!!(movingBall&&freeCarry&&frame.contact&&!frame.guided&&
      p.pose==='None'&&!inStride&&!ordinary&&!walkSplit&&!split&&!retreat&&!crossing?.pitch);
    // A replay half tick can move the root before velocity supplies a heading.
    // Do not plant a lateral foot from the idle facing on that sample.
    frame.pose=sidePush(frame.pose,origin,dt,grounded,openDribble&&speed>.01,carrySpeed,travel,face);
    const freeStep=!holding&&!frame.contact&&!frame.guided&&!s.blocked&&!s.oop&&
      (a>=A.Idle&&a<=A.Sprint||a>=A.GuardStance&&a<=A.Closeout||a===A.DenyStance||pursuitRun);
    const startable=frame.pose===beforePush&&!freeMove?.load&&!brakeLoad&&
      (freeStep||openDribble&&Math.abs(Math.sin(travelAngle))<.81);
    frame.pose=startLoad(frame.pose,dt,grounded,startable,speed,face,routeRun||scramble);
    heldFade(p,frame.pose,dt,!!(!init&&dt>0&&dt<=.05&&holding&&s.phase===P.Carry&&!s.stop&&!s.blocked&&!s.oop&&!s.ultimate&&!down&&!p.stun),
      !init&&dt>0&&dt<=.05&&s.owner===p.index&&!s.stop&&!s.blocked&&!s.oop&&!s.ultimate&&!down&&!p.stun&&
      !s.freeze&&!s.paused&&!fall.active&&!p.lay&&!('scoreStyle' in p&&p.scoreStyle)&&
      (s.phase===P.Carry&&holding||s.phase===P.Shot&&released)?s.possessionId:undefined);
    heldEntry(p,frame.pose,origin,dt,!!(!init&&dt>0&&dt<=.05&&holding&&s.phase===P.Carry&&!s.stop&&!s.blocked&&!s.oop&&!s.ultimate&&!down&&!p.stun));
    fallOver(s,p,frame,face,init);
    finishStep.apply(p,frame.pose,origin,dt,grounded,!init&&holding&&!s.ultimate&&!s.stop&&!s.paused&&!s.freeze&&!s.oop&&!p.down&&!p.stun&&!fall.active);
    return frame;
  }
  return {sample,reset};
}
