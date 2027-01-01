import {createActionBlend,createGripTransfer,createCatchCushion} from './actionBlend';
import {createDreamShake} from './actions/dreamShake';
import {createLanding,createPushOff} from './pushOff';
import {applyContestedFinish,createFinishGaze,createShieldFinish} from './contestedFinish';
import {createBodyContact} from './bodyContact';
import {createFinishLoad} from './finishLoad';
import {createExpiry} from './expiry';
import {createSplitPress} from './actions/splitPress';
import {createStopImpact} from './actions/stopImpact';
import {createChallengeRise,createContestLaunch,createDenyRoom,createPassBlock} from './actions/challengeRise';
import {createLobRoom} from './lobRoom';
import {applyShowDunk} from './actions/showDunk';
import {createRunningGather} from './actions/runningGather';
import { Quaternion as PickRotation, type Vector3 as PickVector } from 'three';
import { EWebAction as PickAction, WebActionFlags as PickFlags, type MatchState as PickState } from '../../../src/sim/types';
import { Joint as PickJoint, armJoint as pickArm, legJoint as pickLeg, smooth as pickEase, v as pickV } from '../../../src/render/toon/mesh';
import { along as pickAlong, chain as pickChain, grip as pickGrip, reach as pickReach, torso as pickTorso, yawPitch as pickAngles, type Pose as PickPose } from '../../../src/render/toon/rig';
import { soleHeight as pickFloor } from '../../../src/render/toon/shoes';
import { sides as pickSides } from '../../../src/render/toon/roster';
import { gameBallRadius as pickRadius } from './size';
import {applyDelivery,resetDelivery} from './actions/delivery';
import {createSetPick} from './setPick';
import {createReload} from './reload';
import {createApproachRoom} from './approachRoom';
import {createGrounded} from './grounded';
import {createEmptyHand} from './emptyHand';
import {createLowReceive} from './lowReceive';
import type {Vector3} from 'three';
import {EWebAction,PlayPhase,WebActionFlags,type MatchState,type PlayerState} from '../../../src/sim/types';
import {courtMotion} from '../../../src/render/cartoonRig';
import type {CourtCamera} from '../../../src/render/court';
import type {Body} from '../../../src/render/toon/roster';
import {v} from '../../../src/render/toon/mesh';
import {gameBallRadius as radius,gameAthlete} from './size';
import {createDriver} from './driver';
import {createFinishLanding} from './finishLanding';
import {createFinishClock} from './finishClock';
import {createRimExit} from './rimExit';
import {createPassArrival} from './actions/passArrival';
import {createPassArc} from './actions/passArc';
import {createBlockedLanding} from './actions/blockedLanding';
import {outgoingBall,createCatchLane} from './flight';
import {liveInertia} from './inertia';
import {createSwat} from './swat';
import {createPressure} from './pressure';
import {createTurnGuard} from './turnGuard';
import {createDescent} from './descent';
import {createLaunch} from './challenge';
import {createPostSpace} from './postSpace';

import * as fallRig from '../../../src/render/toon/rig';
import * as fallMesh from '../../../src/render/toon/mesh';
import {blendPose as blendFall} from '../../../src/render/toon/bridge';
import {soleHeight as fallSole} from '../../../src/render/toon/shoes';

// The defender's own screen clock starts at the collision. It need not set
// Down. Stage the response on a separate pose so the rest of the cast and
// the next driver sample keep the game's original contacts and ball path.
function createScreenFall(){
  const {smooth,clamp,mix,Joint,legJoint,armJoint,hipY,kneeY,ankleY,armLength,foreLength,shoulderY}=fallMesh;
  const {yawPitch,along,place,torso,reach,grip}=fallRig;
  let slot=-1,serial=-1,last=-Infinity,age=0;
  let start:fallRig.Pose|undefined;
  const root=v(),previous=v(),carry=v();
  let observed=-Infinity;
  let facing=0,rear=0,front=0,brace:1|-1=1;
  let crowded=0,crossing=0,trail=0;

  function clearFall(){slot=serial=-1;last=observed=-Infinity;start=undefined;carry.set(0,0,0);}
  function capture(s:MatchState,p:PlayerState,prior?:Frame){
    // A rip elsewhere can change possession while the victim's own clock
    // is stopped. On a cold seek the remaining stun identifies that victim.
    const same=slot===p.index&&serial===p.actionSerial&&s.live>=last&&s.live-last<=.12&&p.actionAge+.025>=age;
    const stunned=p.stun>0&&p.actionAge>.06&&Math.abs(p.actionSpan-p.actionAge-p.stun)<.035;
    if(p.actionId!==EWebAction.ScreenHit||p.actionSpan<1.199||(!same&&p.team===s.team&&!stunned)||
        s.owner===p.index||p.air||p.z>.01){
      if(slot>=0)clearFall();
      if(prior&&s.live!==observed){previous.copy(prior.origin);observed=s.live;}
      return;
    }
    if(!same){
      slot=p.index;serial=p.actionSerial;
      const q=s.players[p.actionPartner];
      const x=q?q.x-p.x:0,z=q?q.y-p.y:0,gap=Math.max(.01,Math.hypot(x,z));
      const side=(x*p.faceY-z*p.faceX)/gap,ahead=(x*p.faceX+z*p.faceY)/gap;
      // In a blind pick the other player occupies the back-fall lane.
      // Turn onto the open hip. Keep this choice through the setter's roll.
      // A setter who has rolled away is not evidence for a second turn.
      const apart=p.actionAge>p.actionSpan*.6&&gap>.86;
      rear=apart?0:smooth((-ahead-.2)/.7);
      front=apart?0:smooth((ahead-.42)/.5);
      facing=Math.atan2(p.faceX,p.faceY);
      root.set(p.x,0,p.y);
      start=prior&&p.actionAge<.07&&s.live>=observed&&s.live-observed<.12?
        prior.pose.map(j=>({at:j.at.clone(),rotation:j.rotation.clone()})):undefined;
      carry.set(0,0,0);
      if(start&&prior&&s.live>observed&&s.live-observed<.04){
        const clear=[Joint.RFoot,Joint.LFoot].every(j=>{
          const f=start![j],y=v(0,0,1).applyQuaternion(f.rotation).y;
          return f.at.y-fallSole(-Math.asin(clamp(y,-1,1)))>.8;
        });
        if(clear)carry.subVectors(prior.origin,previous).setY(0).clampLength(0,2.3);
      }
      if(prior)previous.copy(prior.origin);
      const lead=start?start[Joint.LFoot].at.y-start[Joint.RFoot].at.y:0;
      brace=(Math.abs(side)>.035?side:lead)>0?-1:1;
      // Decide once at impact. Keep a clear pocket for a rolling setter,
      // a guard beside the post, or a runner cutting across the fall lane.
      crowded=crossing=trail=0;
      for(const o of s.players){
        if(o.index===slot||o.index===p.actionPartner)continue;
        const dx=o.x-p.x,dz=o.y-p.y;
        const lateral=(dx*p.faceY-dz*p.faceX)*brace,forward=dx*p.faceX+dz*p.faceY;
        const across=(o.vx*p.faceY-o.vy*p.faceX)*brace,through=o.vx*p.faceX+o.vy*p.faceY;
        const close=smooth((1.08-Math.abs(lateral))/.38)*smooth((1.03-Math.abs(forward))/.48);
        if(lateral>0&&forward>-.22)crowded=Math.max(crowded,front*close);
        if(lateral<0&&forward<0)crossing=Math.max(crossing,rear*smooth((1.45+lateral)/.46)*
          smooth((through-1)/2)*smooth((1.35+forward)/.45));
        if(forward<-.16)trail=Math.max(trail,smooth((.58-Math.abs(lateral+.2*across))/.38)*
          smooth((-.16-forward)/.28)*smooth((1.2+forward)/.4)*(1-rear));
      }
    }
    last=s.live;age=p.actionAge;
  }

  // Contact, checked step, loss of support, seat, hand release, step in,
  // return. The first descent uses 10cd K6–14, then the seat from K21–27.
  // Do not sample the masked pelvis at F110–114 or the 7d shoulder swap.
  // Columns after K are hip, pitch, bank toward brace, gaze and free wrist.
  const keys=[
    [6, 45,  .16, .01, .01,  7,-10,14],
    [8, 43, -.05, .05,-.07,  4, -2,16],
    [10,39, -.28, .09,-.14,  2,  4,15],
    [12,32, -.47, .14,-.17,  4,  7,15],
    [14,25, -.63, .19,-.20,  8,  8,16],
    [17,15, -.87, .24,-.29, 12,  8,17],
    [19, 8, -1.03,.21,-.41, 13,  9,15],
    [21,4.3,-1.19,.13,-.59, 12, 10,12],
    [24,3.9,-1.32,.06,-.76, 10, 11,10],
    [27,3.9,-1.25,.07,-.63,  8, 10,10],
    [30,3.9,-1.02,.10,-.35,  7,  7,13],
    [33,4.6,-.66, .16,-.08,  8,  4,16],
    [36,7.4,-.20, .24, .16, 11, -1,18],
    [39,14,  .29, .27, .25, 13, -6,17],
    [42,23,  .66, .21, .26, 12,-11,14],
    [46,35,  .61, .13, .17,  8,-15,12],
    [50,39,  .41, .07, .07,  7,-15,13],
    [54,40.5,.30, .02, .01,  8,-12,14],
  ];
  function solve(s:MatchState,b:Body,frame:Frame):Frame{
    if(slot<0||frame.contact||frame.guided)return frame;
    const p=s.players[slot],k=6+48*clamp(age/p.actionSpan);
    const span=(a:number,z:number)=>smooth((k-a)/(z-a));
    let n=0;
    while(n<keys.length-2&&k>keys[n+1][0])n++;
    const dt=keys[n+1][0]-keys[n][0],t=clamp((k-keys[n][0])/dt);
    const curve=(j:number)=>{
      const slope=(i:number)=>(keys[i+1][j]-keys[i][j])/(keys[i+1][0]-keys[i][0]);
      const tangent=(i:number)=>{
        if(i===0||i===keys.length-1)return 0;
        const a=slope(i-1),c=slope(i);
        return a*c>0?2*a*c/(a+c):0;
      };
      return mix(keys[n][j],keys[n+1][j],smooth(t))+
        dt*t*(1-t)*((1-t)*tangent(n)-t*tangent(n+1));
    };
    const pose=fallRig.rest(b),from=start??frame.pose,origin=frame.origin;
    // When the check catches both shoes off the floor, carry the measured
    // incoming travel through compression. Never carry a planted foot.
    const flying=carry.lengthSq()>.001;
    const inertia=(.62+.83*span(6,7.4))*(1-span(6.6,10.8));
    const old=start?previous.clone().sub(origin).addScaledVector(carry,inertia):v();
    const fixed=root.clone().multiplyScalar(1/b.unit).sub(origin);
    const land=span(6,21),push=span(32+2*front,47+4.5*front);
    const turn=-brace*(.28*(1-front)+.61*rear);
    const lane=facing+turn,axis=facing+turn*span(7,22)*(1-span(32,46));
    const dir=(x:number,y:number,z:number,angle=axis)=>v(x,y,z).applyQuaternion(yawPitch(angle));
    const pocket=brace*(17.6*crossing-11.9*crowded);
    const seat=dir(brace*(3.9+5.2*rear),0,-22-9*front+8*rear,lane)
      .add(fixed).add(dir(pocket,0,-5.5*crowded,facing));
    // The longer cut carries its folded gusset below the standard cuff.
    const settled=span(16,21)*(1-span(29,35));
    const stand=curve(1)+((b.jacket?2.08:.10)-.88*rear)*settled;
    const check=trail*span(6,12)*(1-span(13,20));
    const gather=front*span(32,40)*(1-span(46,53));
    const room=span(36,44)*(1-span(47,53.7));
    const roll=(front-crowded)*span(42,47)*(1-span(49,53.6));
    const hip=from[Joint.Hip].at.clone().add(old).lerp(seat,land)
      .lerp(fixed,push).setY(stand).add(dir(-brace*crowded*(5*gather+4*room),0,
        9*check-6.4*gather-(6.8*front+2.9*crowded)*room-3.7*roll,facing));
    const pitch=curve(2)+.37*rear*span(12,22)*(1-span(26,37))+.18*check-.15*gather-.11*front*room-.06*roll,bank=curve(3);
    const banked=-brace*bank;
    const pelvis=yawPitch(axis,pitch*(.68-.21*settled),banked*.21);
    const chest=yawPitch(axis+brace*(.19*span(6,11)-.33*span(11,22)+.23*span(27,40))*(1-span(43,52)),
      pitch,banked);
    const gaze=yawPitch(facing+turn*.48*span(8,21)*(1-span(28,43))-.24*brace*(1-span(32,48)),
      curve(4)+.21*rear*span(15,22)*(1-span(26,36)),banked*.42);
    torso(pose,hip,pelvis,chest,gaze);
    for(const side of [-1,1] as const){
      const support=side===brace;
      const leg=legJoint(side),shoe=leg+2;
      const a=from[shoe],q=frame.pose[shoe];
      const first=v(0,0,1).applyQuaternion(a.rotation);
      const incoming=Math.max(0,a.at.y-fallSole(-Math.asin(clamp(first.y,-1,1))));
      const toeOff=incoming>.8?(flying?5.25:6):support?10:8-3.8*crossing;
      const airborne=support&&incoming>.8;
      const kick=span(toeOff,support?(airborne?12.7:16.5):22-8*crossing);
      const behind=front>.5;
      const tuck=support?span(26,34):span(33,behind?45:42);
      const step=support?(behind?span(48,53.5):span(42,48.8)):0;
      const set=support?step:tuck;
      // Leave each sole in court space until that shoe actually moves.
      const shoeRoom=Math.max(0,b.unit-.0218)*1550;
      const heel=dir(side*(support?11:9),0,support?26-4*crowded:43-7*front-10*rear-8.2*crossing-shoeRoom,lane)
        .add(seat).addScaledVector(dir(brace,0,0,facing),rear*8);
      const goal=a.at.clone().add(old).lerp(heel,kick);
      // Tuck under the seated athlete, not the original screen position.
      // A blind-side turn can put that old mark behind the folding knee.
      const offset=seat.clone().sub(fixed);
      const across=offset.dot(dir(side,0,0,facing)),ahead=offset.dot(dir(0,0,1,facing));
      const planted=dir(side*Math.max(13-10.7*crowded,across+4.5),0,Math.max(2.2-11*front-5*crowded,ahead+18),facing).add(fixed);
      if(support)goal.lerp(planted,tuck);
      const ready=dir(side*18.9,0,side*4,facing);
      const settle=support||behind?0:span(48.8,53.5);
      goal.lerp(support||behind?ready:dir(side*14,0,5.8,facing).add(fixed),set).lerp(ready,settle);
      const roll=support?-.26:-.87;
      const up=dir(0,1,0);
      const rotation=a.rotation.clone().slerp(yawPitch(lane+.14*side,roll),kick)
        .slerp(yawPitch(facing+.13*side,.10*Math.sin(Math.PI*tuck)),tuck);
      if(flying&&!support&&k<12.4){
        // A checked stride can leave a high shin inside the setter's knee.
        // Draw the leading shoe under its own hip, toes tracking the knee.
        const out=a.at.clone().sub(from[Joint.Hip].at).dot(dir(0,0,1,facing));
        const dodge=front*smooth((out-10)/7)*(1-span(7.7,12.4));
        goal.add(dir(-side*10*dodge,0,-11*dodge,facing));
        rotation.slerp(yawPitch(facing+.04*side),.89*dodge);
      }
      const release=span(52,53.7);
      goal.lerp(q.at,release);rotation.slerp(q.rotation,release);
      const frontAxis=v(0,0,1).applyQuaternion(rotation);
      const angle=Math.atan2(frontAxis.x,frontAxis.z);
      const lift=incoming*(1-span(flying&&support?4.4:6,support?9.3:19))+
        (airborne?.81:support?1.9:7.2)*Math.sin(Math.PI*(airborne?kick*kick:kick))+
        (support?3.3:4.6)*Math.sin(Math.PI*tuck)+4.3*Math.sin(Math.PI*step)+2.45*Math.sin(Math.PI*settle);
      const finalRise=Math.max(0,q.at.y-fallSole(-Math.asin(clamp(v(0,0,1).applyQuaternion(q.rotation).y,-1,1))));
      goal.y=fallSole(-Math.asin(clamp(frontAxis.y,-1,1)))+mix(lift,finalRise,release);
      const joint=along(pose[Joint.Hip],side*b.hip,0);
      const forward=dir(0,0,1,angle);
      const bend=forward.clone().multiplyScalar(Math.max(3,joint.y-goal.y))
        .addScaledVector(up,Math.max(4.5,goal.clone().sub(joint).dot(forward))).normalize();
      const ankle=reach(pose,leg,joint,goal,bend,hipY-kneeY,kneeY-ankleY,dir(1,0,0,angle));
      place(pose,shoe,ankle,rotation);
    }
    for(const side of [-1,1] as const){
      const arm=armJoint(side),post=side===brace;
      const shoulder=along(pose[Joint.Chest],side*b.shoulder,shoulderY-72);
      const palm=dir(brace*16.8,1.58,-17.8,lane).add(seat);
      const load=post?span(9,19)*(1-span(34,41)):0;
      const armGoal=post?dir(side*(9+6*span(33,39)-7*span(41,49)),-13-7*span(25,40),4-10*span(9,17)+15*span(38,48)):
        dir(side*curve(5),curve(6),curve(7));
      if(post){
        const drive=span(35,40)*(1-span(49,53));
        armGoal.add(dir(0,0,-drive*(9.5*front+7.5*crossing)));
      }
      const target=armGoal.add(shoulder).lerp(palm,load);
      // Let the elbow yield into a brace instead of hitting full extension
      // and snapping sharply back a few samples later.
      const limit=armLength+foreLength-.48,soft=3.5,over=target.distanceTo(shoulder)-limit+soft;
      if(over>0)target.sub(shoulder).setLength(limit-soft*Math.exp(-over/soft)).add(shoulder);
      const open=span(31,37)*(1-span(39,45));
      const pole=dir(side*.85,post?.06:-.59+1.08*open,-.69);
      const wrist=reach(pose,arm,shoulder,target,pole,armLength,foreLength,dir(1,0,.13*side));
      const hand=dir(side*.23,post?-.84:.71-1.37*span(24,42),.64)
        .lerp(dir(side*.89,-.025,-.46,lane),load).normalize();
      const normal=dir(-side,-.13,.12).lerp(v(0,-1,0),load).normalize();
      grip(pose,arm,wrist,hand,normal,.29-.28*load,.39+.36*load);
    }
    const enter=span(flying?5.3:6,11),exit=span(45+2*front,53.6);
    const previousPose=start&&enter<1?start.map(j=>({at:j.at.clone().add(old),rotation:j.rotation})):frame.pose;
    let result=enter<1?blendFall(previousPose,pose,enter):pose;
    if(exit>0){
      // The screen driver's last generic crouch goes down once more and
      // straightens both elbows. Finish this rise in a loaded guard instead.
      const ready=frame.pose.map(j=>({at:j.at.clone(),rotation:j.rotation.clone()}));
      const lift=Math.max(0,stand-ready[Joint.Hip].at.y);
      for(const j of [Joint.Hip,Joint.Spine,Joint.Chest,Joint.Neck,Joint.Head])ready[j].at.y+=lift;
      for(const side of [-1,1] as const){
        const leg=legJoint(side),arm=armJoint(side),hand=arm+2;
        const thigh=ready[leg].at.clone();
        const knee=ready[leg+1].at.clone().sub(thigh);
        thigh.y+=lift;
        // Match the new upper-body guard while the loaded shoe stays put.
        // Pass each ankle to the live stance at the end of its own step.
        const foot=ready[leg+2].at.copy(pose[leg+2].at);
        ready[leg+2].rotation.copy(pose[leg+2].rotation);
        foot.copy(reach(ready,leg,thigh,foot,knee,hipY-kneeY,kneeY-ankleY,dir(1,0,0,facing)));
        const shoulder=ready[arm].at.clone();shoulder.y+=lift;
        const target=dir(17.9*side,-14.9,8.4,facing).add(shoulder);
        const elbow=ready[arm+1].at.clone().sub(ready[arm].at);
        const wrist=reach(ready,arm,shoulder,target,elbow,armLength,foreLength,dir(1,0,0,facing));
        const shift=wrist.sub(ready[hand].at);
        ready[hand].at.add(shift);ready[hand+1].at.add(shift);
        const finger=fallMesh.digitIndex(side,0);
        for(let j=finger;j<finger+19;j++)ready[j].at.add(shift);
      }
      result=blendFall(pose,ready,exit);
    }
    const expression={...frame.expression};
    expression.effort=mix(expression.effort,.85,enter*(1-exit));
    expression.blink=Math.max(expression.blink,span(7,9)*(1-span(9,12)),span(19,21)*(1-span(23,26)));
    return {...frame,pose:result,expression};
  }
  return {capture,solve,reset:clearFall};
}

export type Frame=ReturnType<ReturnType<typeof createDriver>['sample']>;

// On an iron miss the notice restarts PoseTime. A retained stepback clip
// can then report its old lift for an idle shooter who already landed.
// Give the floor and the rig the same grounded sample, leaving the tape intact.
function shootingReaction(s:MatchState,p:PlayerState){
  if(s.phase===PlayPhase.Loose && s.rimHit && !s.blocked && p.index===s.owner &&
     p.pose==='Frustrated_Miss' && p.actionId===EWebAction.Idle && p.z>0 &&
     !p.air && !(p.actionFlags&WebActionFlags.Airborne) && !p.down && !p.stun)
    return {...p,z:0};
  return p;
}

// Live and the offline motion audit pose the same six people, in the same
// order. Neither the camera frame rate nor a paused redraw advances a joint.
export function createPerformance<T extends object>(state:MatchState,view:(b:Body,p:PlayerState)=>T,fit?:(p:PlayerState)=>Body|undefined){
  if(state.teamSize!==3 || state.players.length!==6)throw Error('Expected the Live starting six');
  const impact=createStopImpact();
  const dreamShake=createDreamShake(),bodyContact=createBodyContact(),finishGaze=createFinishGaze(),shield=createShieldFinish();
  const pushOff=createPushOff(),landing=createLanding();
  const finishLoad=createFinishLoad();
  const expiry=createExpiry();
  const runGather=createRunningGather();
  const flight=outgoingBall(),catchLane=createCatchLane(),swat=createSwat(),leather=v();
  const finishClock=createFinishClock(),finishLanding=createFinishLanding();
  const exitArms=createRimExit();
  const pressure=createPressure();
  const turnGuard=createTurnGuard();
  const descent=createDescent();
  const launch=createLaunch();
  const redirect=createApproachRoom();
  const reload=createReload();
  const grounded=createGrounded();
  const emptyHand=createEmptyHand();
  const receiveLow=createLowReceive();
  const passArrival=createPassArrival();
  const passArc=createPassArc();
  const blockedLanding=createBlockedLanding();
  const lobRoom=createLobRoom();
  const challengeRise=createChallengeRise();
  const passBlock=createPassBlock();
  const denyRoom=createDenyRoom();
  const contestLaunch=createContestLaunch();
  const screenFalls=state.players.map(()=>createScreenFall());
  const postSpace=createPostSpace();
  const pickStun=createPickStun();
  const setPick=createSetPick();
  // Contact uses the same measurements as the painted opponent.
  const bodies=state.players.map(p=>fit?.(p)??gameAthlete(p.id));
  const actors=state.players.map(p=>{
    const b=bodies[p.index];
    const driver=createDriver(b,bodies);
    return {id:p.id,...view(b,p),b,driver,secondary:liveInertia(),frame:undefined as Frame|undefined,floor:p};
  });
  const transfer=createGripTransfer(),cushion=createCatchCushion();
  const transitions=bodies.map(createActionBlend);
  let sampled=-Infinity,paused=false;
  const shown=v();
  const press=createSplitPress();
  function sample(cam:CourtCamera,state:MatchState,time:number,leatherWorld:Vector3){
    // Pause can deliver a fresh state object at the same simulation
    // instant. The drivers would reuse their poses, but the shared
    // passes would turn a shoulder twice or lose a landing in progress.
    if(state.live<sampled)reset();
    if(state.live===sampled&&(state.paused||paused)){
      paused=!!state.paused;
      leatherWorld.copy(shown);
      return;
    }
    const s=finishLanding.sample(finishClock.sample(state));
    if(s!==state)time+=s.live-state.live;
    leather.set(s.ballX,s.ballZ,s.ballY);
    leatherWorld.copy(leather);
    let contact=false;
    // Fit a held Euro against this tick's other bodies. Sample each
    // driver once and retain roster order for display-ball ownership.
    const last=s.phase===PlayPhase.Carry&&s.players[s.owner]?.actionId===EWebAction.EuroStep?s.owner:-1;
    for(let i=0;i<s.players.length;i++){
      const player=s.players[last<0||i<last?i:i===s.players.length-1?last:i+1];
      const p=shootingReaction(s,player);
      const actor=actors[p.index];
      if(p.id!==actor.id)throw Error('A new lineup needs a fresh cast');
      screenFalls[p.index].capture(s,p,actor.frame);
      const {m,floorActor}=courtMotion(cam,p,s,time);
      actor.frame=actor.driver.sample(s,p,m,leather,radius,p.index===last?actors:undefined);
      actor.floor=floorActor;
    }
    for(const player of s.players){
      const actor=actors[player.index],frame=actor.frame!;
      if(frame.contact||frame.guided){
        leatherWorld.copy(frame.ball).multiplyScalar(actor.b.unit);
        contact||=frame.contact;
      }
    }
    flight.apply(s,leatherWorld,contact,actors,shown);
    runGather.apply(s,actors,leatherWorld);
    swat.apply(s,actors,leatherWorld);
    pressure.apply(s,actors,leatherWorld);
    turnGuard.apply(s,actors,leatherWorld);
    descent.apply(s,actors);
    launch.apply(s,actors);
    redirect.apply(s,actors);
    reload.apply(s,actors);
    grounded.apply(s,actors);
    postSpace.apply(s,actors);
    emptyHand.apply(s,actors,leatherWorld);
    receiveLow.apply(s,actors,leatherWorld);
    applyDelivery(s,actors,leatherWorld);
    setPick.apply(s,actors,leatherWorld);
    pickStun.apply(s,actors,leatherWorld);
    exitArms.apply(s,actors,leatherWorld);
    passArrival.apply(s,actors,leatherWorld);
    blockedLanding.apply(s,actors,leatherWorld);
    swat.release(s,actors,leatherWorld);
    lobRoom.apply(s,actors,leatherWorld);
    challengeRise.apply(s,actors);
    passBlock.apply(s,actors);
    denyRoom.apply(s,actors);
    contestLaunch.apply(s,actors);
    catchLane.apply(s,actors,leatherWorld);
    for(const actor of actors){
      const track=screenFalls[actor.floor.index];
      actor.frame=track.solve(s,actor.b,actor.frame!);
    }
    impact.apply(s,actors,leatherWorld);
    applyShowDunk(s,actors,leatherWorld);
    const carrier=actors[s.owner];
    // The driver reuses its frame. Keep the press pose on the display side.
    if(carrier?.frame&&s.players[s.owner]?.pose==='Carry_Split')carrier.frame={...carrier.frame};
    press.apply(s,carrier?.frame,leatherWorld,carrier?.b.unit??1,radius);
    runGather.remember(s,actors);
    transfer.apply(s,actors,leatherWorld);
    passArc.apply(s,actors,leatherWorld);
    const receiver=cushion.apply(s,actors,leatherWorld);
    finishLoad.apply(s,actors);
    landing.apply(s,actors);
    pushOff.apply(s,actors);
    applyContestedFinish(s,actors,leatherWorld);
    bodyContact.apply(s,actors,leatherWorld);
    shield.apply(s,actors,leatherWorld);
    finishGaze.apply(s,actors);
    finishLanding.settle(s,actors);
    dreamShake.apply(s,actors,leatherWorld,radius);
    expiry.apply(state,actors,leatherWorld);
    for(const p of s.players){
      const actor=actors[p.index];
      actor.frame=transitions[p.index].sample(s,p,actor.frame!,leatherWorld,p.index===s.owner?transfer:p.index===receiver?cushion.hand:undefined);
    }
    for(const actor of actors){
      const frame=actor.frame!;
      frame.inertia=actor.secondary.sample(frame.pose,frame.origin,s.live,frame.speed);
    }
    sampled=state.live;paused=!!state.paused;shown.copy(leatherWorld);
  }
  function reset(){
    impact.reset();
    dreamShake.reset();bodyContact.reset();finishGaze.reset();shield.reset();
    finishLoad.reset();landing.reset();pushOff.reset();
    press.reset();
    expiry.reset();
    finishClock.reset();finishLanding.reset();sampled=-Infinity;paused=false;
    exitArms.reset();
    passArrival.reset();
    passArc.reset();
    transfer.reset();cushion.reset();
    blockedLanding.reset();lobRoom.reset();challengeRise.reset();passBlock.reset();denyRoom.reset();contestLaunch.reset();
    setPick.reset();catchLane.reset();resetDelivery(actors);
    flight.reset();swat.reset();runGather.reset();pressure.reset();turnGuard.reset();descent.reset();launch.reset();redirect.reset();reload.reset();grounded.reset();postSpace.reset();emptyHand.reset();receiveLow.reset();
    for(const track of screenFalls)track.reset();
    for(const transition of transitions)transition.reset();
    pickStun.reset();
    for(const a of actors){a.driver.reset();a.secondary.reset();}
  }
  return {actors,sample,reset};
}

type PickActor={b:{unit:number};frame?:{pose:PickPose;origin:PickVector;contact:boolean;guided:boolean}};

// One defender can hit while another is still down against the same pick.
// Keep the impact clock, incoming support and pressure with the struck body.
function createPickStun(){
  const {Hip,Chest,Head}=PickJoint;
  const V=pickV;
  // Move along an arc. Interpolating the chord accelerates through the
  // middle of a tight fold when a reaching arm reverses direction.
  const turn=(from:PickVector,to:PickVector,u:number)=>{
    if(u<=0)return from;
    if(u>=1)return from.copy(to);
    const q=new PickRotation().setFromUnitVectors(from,to);
    return from.applyQuaternion(new PickRotation().slerp(q,u));
  };
  const memory=()=>({
    active:false,partner:-1,total:0,remaining:0,side:1,flank:0,axis:V(),x:0,z:0,
    rib:new PickRotation(),eyes:new PickRotation(),support:0,warm:false,release:Infinity,
    lastHit:-Infinity,brace:undefined as PickPose|undefined,
    limbs:pickSides.map(side=>({side,leg:pickLeg(side),arm:pickArm(side),
      at:V(),shoe:new PickRotation(),clear:0,upper:V(),lower:V(),palm:new PickRotation(),
      previous:V(),bend:V()}))
  });
  const tracks=Array.from({length:6},memory);
  let time=-Infinity;
  function resetPickStun(){
    time=-Infinity;
    for(const m of tracks)m.active=m.warm=false;
  }

  function apply(s:PickState,actors:PickActor[],leather:PickVector){
    const dt=s.live-time;
    if(dt===0)return;
    time=s.live;
    for(const p of s.players){
      const m=tracks[p.index],f=actors[p.index].frame;
      if(!f){m.warm=m.active=false;continue;}
      if(dt<0||dt>.08)m.warm=m.active=false;
      const q=s.players[p.actionPartner],raw=f.pose;
      // A paired setter can also be labelled ScreenHit. Only the stunned
      // opponent receives this gesture. Short, reciprocal and flagged hits
      // have the same role. The longer screen fall may report down = 0.
      if(p.actionId!==PickAction.ScreenHit||p.actionSpan>=1.199||p.actionSpan<=0||
         !p.stun||p.down||p.air||p.z>.01||!q||q.team===p.team||p.index===s.owner||
         (!m.active&&p.team===s.team)||s.stop||s.ultimate||f.contact||f.guided||
         (p.actionFlags&(PickFlags.Airborne|PickFlags.Ultimate|PickFlags.Signature|PickFlags.Poster))){
        // The last frame of a screen hit has its own folded arms.
        // Open from that brace in the first step of the closeout.
        if(m.warm&&m.brace&&s.live-m.lastHit<.10&&p.actionId===PickAction.Closeout&&
           !p.stun&&!p.down&&!p.air&&!p.z&&!f.contact&&!f.guided&&!s.stop&&!s.ultimate){
          const blend=1-pickEase((s.live-m.lastHit)/.10);
          for(const {arm:j,side} of m.limbs){
            const from=m.brace,shoulder=raw[j].at;
            const swing=(k:number)=>turn(raw[k+1].at.clone().sub(raw[k].at).normalize(),
              from[k+1].at.clone().sub(from[k].at).normalize(),blend).multiplyScalar(raw[k+1].at.distanceTo(raw[k].at));
            const elbow=swing(j).add(shoulder),wrist=swing(j+1).add(elbow);
            const palm=raw[j+2].rotation.clone().slerp(from[j+2].rotation,blend);
            pickChain(raw,j,shoulder,elbow,wrist,V(1,0,.16*side).applyQuaternion(raw[Chest].rotation));
            pickGrip(raw,j,wrist,V(0,-1,0).applyQuaternion(palm),V(0,0,1).applyQuaternion(palm),.17,.56);
          }
        }else m.brace=undefined;
        m.active=false;
        m.warm=true;m.x=p.x;m.z=p.y;
        m.rib.copy(raw[Chest].rotation);m.eyes.copy(raw[Head].rotation);
        for(const l of m.limbs){
          const j=l.arm,shoe=raw[l.leg+2];
          l.at.addVectors(shoe.at,f.origin);l.shoe.copy(shoe.rotation);
          l.upper.subVectors(raw[j+1].at,raw[j].at).normalize();
          l.lower.subVectors(raw[j+2].at,raw[j+1].at).normalize();
          l.previous.copy(l.lower);l.bend.set(0,0,0);
          l.palm.copy(raw[j+2].rotation);
        }
        continue;
      }
      const pitch=(r:PickRotation)=>-Math.asin(Math.max(-1,Math.min(1,V(0,0,1).applyQuaternion(r).y)));
      const start=!m.active||m.partner!==q.index||p.stun>m.remaining+.06;
      if(start){
        const dx=q.x-p.x,dz=q.y-p.y,press=dx*p.faceY-dz*p.faceX;
        const approach=m.warm?(p.x-m.x)*p.faceY-(p.y-m.z)*p.faceX:0;
        m.axis.set(dx,0,dz);
        if(m.axis.lengthSq()<.0001)m.axis.set(p.faceX,0,p.faceY);
        m.axis.normalize();
        m.flank=pickEase((Math.abs(m.axis.x*p.faceY-m.axis.z*p.faceX)-.57)/.26);
        for(const l of m.limbs){
          l.clear=Math.max(0,l.at.y-pickFloor(pitch(l.shoe)));
          l.bend.set(0,0,0);
          if(!m.warm)l.previous.set(0,0,0);
        }
        m.support=m.limbs[0].clear<m.limbs[1].clear?-1:1;
        m.release=Infinity;
        m.side=Math.abs(press)>.045?Math.sign(press):Math.abs(approach)>.001?Math.sign(approach):-m.support;
        // A new viewer can enter at a nonzero age. ScreenBump starts
        // at source frame 6 of 26. After its remap, age is physical again.
        const elapsed=Math.abs(p.actionSpan-.936)<.002&&!(p.actionFlags&PickFlags.ContactActive)
          ?Math.max(0,(26*p.actionPhase-6)/30):p.actionAge;
        m.total=Math.max(.001,p.stun+elapsed);
        m.active=true;m.partner=q.index;
      }
      m.remaining=p.stun;
      // The clip can rewind while stun counts down uninterrupted. Do
      // not replay contact on a new clip age, new serial or setter exit.
      const age=Math.max(0,m.total-p.stun);
      const t=Math.min(1,(age+1/60)/m.total);
      const ease=(a:number,b:number)=>pickEase((t-a)/(b-a));
      const seconds=age+1/60;
      // A brief stun still needs enough time for the incoming arms to
      // decelerate. Compress the catch more than the first shoulder check.
      const short=pickEase((.838-m.total)/.33);
      const split=.21+.055*short;
      const load=ease(0,.19+.06*short);
      const unwind=ease(split,.47+.13*short);
      const check=(short+(1-short)*load)*(1-unwind);
      const fold=ease(.19+.05*short,.46+.13*short)*(1-ease(.47+.11*short,.84));
      const balance=ease(.32+.08*short,.60+.06*short)*(1-ease(.62+.05*short,.92));
      const ready=ease(.67,1);
      const yaw=Math.atan2(p.faceX,p.faceY),side=m.side;
      const out=raw.map(j=>({at:j.at.clone(),rotation:j.rotation.clone()}));
      const recoil=load*(1-unwind);
      const hip=raw[Hip].at.clone().addScaledVector(m.axis,-2.6*recoil-3.5*fold-.9*balance);
      hip.y-=1.35*recoil+1.25*fold+.45*balance;
      const rib=pickAngles(yaw+side*(.22*check-.24*fold-.16*balance)*(1-.31*short),
        .18-(.40-.08*short)*check+(.35-.08*short)*fold+.13*balance,
        side*(.42*check-.19*fold-.08*balance)*(1-.26*short));
      const gaze=pickAngles(yaw+side*(.12*check-.19*balance),
        -.13*check+.21*fold,side*(.18*check-.08*fold));
      rib.slerp(raw[Chest].rotation,ready);
      gaze.slerp(raw[Head].rotation,.35+.65*ready);
      if(m.warm){
        rib.slerp(m.rib,1-ease(0,Math.max(.16,.149/m.total)));
        gaze.slerp(m.eyes,1-ease(.022,Math.max(.22,.167/m.total)));
      }

      // Meet the floor with the arriving shoe before releasing the old
      // post. Carry its actual court mark through the switch of clip.
      const arriving=raw[m.limbs[m.support===1?0:1].leg+2];
      if(seconds>=.139&&arriving.at.y-pickFloor(pitch(arriving.rotation))<.3)
        m.release=Math.min(m.release,seconds);
      for(const l of m.limbs){
        const j=l.leg,shoe=out[j+2],leg=raw[j].at;
        if(m.warm&&age<.5){
          const held=l.side===m.support;
          const delay=held?Math.min(m.release,Math.max(0,m.total-.164)):0;
          const u=pickEase((seconds-delay)/.143);
          const lift=Math.max(0,shoe.at.y-pickFloor(pitch(shoe.rotation)));
          const before=l.at.clone().sub(f.origin);
          const travel=Math.hypot(shoe.at.x-before.x,shoe.at.z-before.z);
          const settle=held?1-pickEase(seconds/.05):1;
          const step=Math.min(3.6,Math.max(0,travel-1.2)*.26);
          shoe.at.lerp(before,1-u);
          shoe.rotation.slerp(l.shoe,1-u);
          shoe.at.y=pickFloor(pitch(shoe.rotation))+(1-u)*l.clear*settle+u*lift+4*u*(1-u)*step;
        }
        const delta=leg.clone().sub(raw[Hip].at);
        const length=leg.distanceTo(raw[j+1].at)+raw[j+1].at.distanceTo(raw[j+2].at)-.012;
        const x=hip.x+delta.x-shoe.at.x,z=hip.z+delta.z-shoe.at.z;
        hip.y=Math.min(hip.y,shoe.at.y-delta.y+Math.sqrt(Math.max(0,length*length-x*x-z*z)));
      }
      pickTorso(out,hip,raw[Hip].rotation,rib,gaze);
      const unit=actors[p.index].b.unit;
      const ball=leather.clone().multiplyScalar(1/unit).sub(f.origin);
      const setter=actors[q.index],body=setter?.frame;
      const other=(j:number)=>body!.pose[j].at.clone().add(body!.origin)
        .multiplyScalar(setter.b.unit/unit).sub(f.origin);
      const pelvis=body&&other(Hip),trunk=pelvis&&other(PickJoint.Neck).sub(pelvis);
      for(const l of m.limbs){
        const j=l.leg,shoe=out[j+2];
        const root=raw[j].at.clone().sub(raw[Hip].at).add(hip);
        const pole=V(0,0,1).applyQuaternion(shoe.rotation).setY(0).normalize();
        pickReach(out,j,root,shoe.at,pole,raw[j].at.distanceTo(raw[j+1].at),
          raw[j+1].at.distanceTo(raw[j+2].at),V(pole.z,0,-pole.x));

        // 3bd F2091/2096/2102/2108. The struck forearm folds first.
        // Open the other arm a beat later as the recovering foot lands.
        const k=l.arm,sign=l.side,near=sign===side;
        const local=raw[k].at.clone().sub(raw[Chest].at).applyQuaternion(raw[Chest].rotation.clone().invert());
        const shoulder=pickAlong(out[Chest],local.x,local.y,local.z);
        const dir=(x:number,y:number,z:number)=>V(sign*x,y,z).normalize();
        const upper=near?dir(.59,-.60+.08*m.flank,.54+.085*m.flank):dir(.54,-.74,-.45);
        const lower=near?dir(-.43,.88,.14+.07*m.flank):dir(.69,-.67,.29);
        const reach=near?ease(.168+.033*short,.572+.14*short):ease(.165+.04*short,.46+.13*short);
        turn(upper,near?dir(.68,-.73,-.22):dir(.85,-.20,-.48),reach);
        // Allow the forearm to open forward past a lateral screen. A
        // square screen leaves the release on the outside of the jersey.
        turn(lower,near?dir(.84-.26*m.flank,-.41-.11*m.flank,.18+.29*m.flank):dir(.42,-.46,.78),reach);
        const catchUp=near?ease(.52+.09*short,.74+.03*short):ease(.47+.09*short,.70+.025*short);
        upper.lerp(near?dir(.63,-.78,-.08):dir(.69,-.49,-.52),catchUp);
        lower.lerp(near?dir(.38,-.53,.63):dir(.39,.14,.91),catchUp);
        upper.lerp(dir(.81,-.58,near?.09:-.075),ready).normalize().applyQuaternion(rib);
        lower.lerp(dir(.61,-.19,.77),ready).normalize().applyQuaternion(rib);
        const arrive=m.warm?(near?ease(.004,Math.max(.185,.181/m.total)):
          ease(.044,Math.max(.245,.198/m.total))):1;
        if(arrive<1){
          turn(upper,l.upper,1-arrive);
          turn(lower,l.lower,1-arrive);
        }
        const elbow=shoulder.clone().addScaledVector(upper,raw[k].at.distanceTo(raw[k+1].at));
        const fore=raw[k+1].at.distanceTo(raw[k+2].at);
        // The free hand has no claim on the leather. Sweep the forearm
        // and fingertips around the setter and the actual dribble arc.
        const clear=(centre:PickVector,r:number)=>{
          const line=centre.clone().sub(elbow),d=line.length(),span=fore+7.8;
          if(d>=span+r||d<=.001)return;
          line.multiplyScalar(1/d);
          const proj=lower.dot(line);
          if(proj<=0)return;
          const tangent=Math.sqrt(Math.max(0,d*d-r*r));
          const limit=tangent>span?(span*span+d*d-r*r)/(2*span*d):tangent/d;
          if(proj<=limit)return;
          const away=lower.clone().addScaledVector(line,-proj);
          away.add(l.previous).addScaledVector(line,-l.previous.dot(line));
          if(away.lengthSq()<.0001)away.set(0,-1,0).addScaledVector(line,line.y);
          lower.copy(line).multiplyScalar(limit).addScaledVector(away.normalize(),Math.sqrt(1-limit*limit)).normalize();
        };
        const free=lower.clone();
        if(pelvis&&trunk){
          const toPalm=elbow.clone().addScaledVector(lower,fore+6.5).sub(pelvis);
          const u=Math.min(1,Math.max(0,toPalm.dot(trunk)/trunk.lengthSq()));
          clear(pelvis.clone().addScaledVector(trunk,u),9.0*setter.b.unit/unit);
        }
        l.bend.lerp(lower.sub(free),Math.min(1,dt*27));
        lower.copy(free).addScaledVector(l.bend,1-.47*ready).normalize();
        clear(ball,(pickRadius+.052)/unit);
        l.previous.copy(lower);
        const wrist=elbow.clone().addScaledVector(lower,fore);
        pickChain(out,k,shoulder,elbow,wrist,V(1,0,.16*sign).applyQuaternion(rib));
        const aim=lower.clone();
        const normal=V(-sign,-.23,-.27*check+.24).applyQuaternion(rib);
        if(arrive<1){
          aim.lerp(V(0,-1,0).applyQuaternion(l.palm),1-arrive);
          normal.lerp(V(0,0,1).applyQuaternion(l.palm),1-arrive);
        }
        pickGrip(out,k,wrist,aim,normal,.17+.16*check,.56);
      }
      m.lastHit=s.live;m.brace=out;
      f.pose=out;
    }
  }
  return {apply,reset:resetPickStun};
}
