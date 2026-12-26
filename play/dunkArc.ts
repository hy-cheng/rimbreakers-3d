import type {Vector3} from 'three';
import {EWebAction as A,PlayPhase as P,WebActionFlags as F,type MatchState,type PlayerState} from '../../../src/sim/types';
import {Joint,armLength,foreLength,mix,shoulderY,smooth,v} from '../../../src/render/toon/mesh';
import {inMotion} from '../../../src/render/2d/anticipation';
import {gameBallRadius} from './size';
import type {Pose} from '../../../src/render/toon/rig';
import {athlete} from '../../../src/render/toon/roster';
import windmill from './actions/windmill';
import {breakaway} from './actions/powerVariants';
import {readKeys} from './actions/curves';

// A is the long windmill track, dispatched as a one-hand finish. Its
// guide leaves at frame 14, the outside hand crests at 34 and hits at 48.
export function dunkAPhase(age:number){
  const frame=Math.max(0,age*30);
  if(frame<13)return .131*frame/13;
  if(frame<19.5)return mix(.131,.263,(frame-13)/6.5);
  if(frame<26)return mix(.263,.335,(frame-19.5)/6.5);
  if(frame<34)return mix(.335,.471,(frame-26)/8);
  if(frame<48)return mix(.471,.565,(frame-34)/14);
  return mix(.565,1,Math.min(1,(frame-48)/14));
}

function finish(s:MatchState,p:PlayerState){
  // A previous receiver can survive into an unrelated possession. The
  // ordinary split has no caller, including after a teammate's relay.
  const relay=(s.relayReceiver??-1)>=0&&s.caller!==-1;
  if(s.phase!==P.Dunk||s.owner!==p.index||s.stop||s.blocked||s.sky||s.oop||
    relay||(s.dunkCatch??0)>0||
    p.actionFlags&(F.ReleasePassed|F.TwoHanded|F.Signature))return;
  if(breakaway(s,p))return windmill[45];
  if(s.ultimate||p.actionFlags&F.Ultimate)return;
  if(p.actionId===A.Dunk_Tomahawk&&
    (s.dunkClip==='Dunk_Tomahawk'||s.dunkClip==='Power_Split_Tomahawk'))return windmill[44];
  if(p.actionId===A.Dunk_OneHand&&s.dunkClip==='Dunk_A')return windmill[45];
}

// Keep the rising ball above the outside shoulder when a live challenge
// closes the lane. Both makes and misses can draw this protected gather.
// Only a witnessed loose ball can trigger an actual strike.
export function guardedRise(s:MatchState,p:PlayerState){
  if(p.actionId!==A.Dunk_Tomahawk||s.stop||s.ultimate||
    (s.dunkClip!=='Dunk_Tomahawk'&&s.dunkClip!=='Power_Split_Tomahawk'))return 0;
  const t=p.actionPhase;
  const rise=smooth((t-.006)/.105)*(1-smooth((t-.212)/.136));
  if(!rise)return 0;
  let pressure=0;
  for(const d of s.players){
    if(d.team===p.team||(d.down||d.stun)&&!s.dunkPoster)continue;
    const gap=Math.hypot(d.x-p.x,d.y-p.y);
    // A wide contest can shape the launch while the shooter is planting.
    // Once airborne, a new closeout keeps its actual distance. An active
    // block still raises the gather immediately, including after a turn.
    const plant=s.dunkTakeoff??0;
    const atPlant=(s.playElapsed??p.actionAge)-d.actionAge<=plant+1/60;
    const contest=d.actionPartner===p.index&&(d.actionId===A.Block||d.actionId===A.Contest&&atPlant);
    // The powered split carries low under the arm until the defender
    // actually steps in. A distant closeout leaves the cross-body swing.
    if(s.dunkClip==='Power_Split_Tomahawk'){
      if(contest)pressure=Math.max(pressure,smooth(((d.actionId===A.Block?2.5:1.76)-gap)/.52));
    }else pressure=Math.max(pressure,smooth(((contest?2.5:1.85)-gap)/.66));
  }
  return rise*pressure;
}

// A future contact is witnessed on the paired defender. A closeout,
// an ordinary rising 44 and a dunk already in a stop have no lead-in.
export function dunkSwat(s:MatchState,p:PlayerState):number{
  if(p.actionId!==A.Dunk_Tomahawk||!(p.actionFlags&F.Airborne)||!(p.z>0)||
    p.actionFlags&(F.Poster|F.ContactActive)||s.dunkPoster||s.freeze>0||s.paused||
    finish(s,p)!==windmill[44])return 0;
  const now=s.playElapsed??p.actionAge;
  if(now<=(s.dunkTakeoff??0)||now>=(s.dunkApex??0))return 0;
  for(const q of s.players){
    if(q.actionId!==A.Block||q.actionPartner!==p.index||q.team===p.team||
      !(q.actionFlags&F.Airborne)||q.actionFlags&(F.ContactActive|F.Ultimate|F.Signature))continue;
    const left=inMotion(s,q.index)?.swatIn;
    if(left!==undefined&&left>0&&left<.1&&now+left<=(s.dunkApex??0))return left;
  }
  return 0;
}

const clock=(s:MatchState,p:PlayerState)=>s.dunkClip==='Dunk_A'?dunkAPhase(s.playElapsed??p.actionAge):p.actionPhase;
// Match the driver's leather-to-wrist offset along the normal and fingers.
const pad=1.15,knuckle=3.74;

// The torso is current here. Arm joints are still from the previous
// sample, so reconstruct the shoulder from the same bind as the driver.
const channels=new Float64Array(17);
export function dunkArc(s:MatchState,p:PlayerState,pose:Pose,local:Vector3,hand:number,radius:number,
  previous?:Vector3,dt=1/60,span=athlete(p.id).shoulder):void{
  const phrase=finish(s,p);
  if(!phrase)return;
  const t=clock(s,p);
  const chest=pose[Joint.Chest];
  readKeys(phrase,t,channels);
  const upper=v(hand*channels[4],channels[5],channels[6]).normalize();
  const fore=v(hand*channels[7],channels[8],channels[9]).normalize();
  const wrist=upper.multiplyScalar(armLength).addScaledVector(fore,foreLength);
  // Carry the center past the cuff. It turns down with the palm through
  // the low pass, then rolls up the outside of the shoulder on the rise.
  const reach=wrist.clone().normalize().lerp(fore,.28).normalize();
  const hawk=phrase===windmill[44];
  const curl=hawk?smooth((t-.31)/.09)*(1-smooth((t-.442)/.064)):
    smooth((t-.343)/.065)*(1-smooth((t-.448)/.082));
  const shoulder=v(hand*span,shoulderY-72);
  const grip=Math.hypot(radius+pad,knuckle);
  const target=wrist.addScaledVector(reach,grip-1.45*curl).add(shoulder);
  if(hawk){
    // On takeoff the whole body can rise faster than the socket cap.
    // Travel around the ear before bringing the ball behind the crown.
    const outside=smooth((t-.071)/.061)*(1-smooth((t-.219)/.078));
    target.x+=hand*outside*Math.max(0,radius+13.3-hand*target.x);
    const lift=smooth((t-.049)/.084)*(1-smooth((t-.164)/.094));
    target.z*=1-.38*lift;
    target.y+=lift*Math.max(0,39-target.y);
  }else{
    // The raised thigh crosses the short route to the hip. Start the
    // outward roll one ball radius early, then rejoin the wide reach.
    const outside=smooth((t-.176)/.068)*(1-smooth((t-.244)/.052));
    target.x+=hand*radius*outside;
  }
  target.sub(shoulder).clampLength(0,armLength+foreLength-.4+grip).add(shoulder)
    .applyQuaternion(chest.rotation).add(chest.at);
  // Start the roll in the shared pickup. Waiting for the guide to open
  // forces the wrist to race across a side-on cradle in the next tick.
  local.lerp(target,smooth(t/.10)*(1-smooth((t-.44)/.117)));

  // A sharp turn can leave the shared cradle beside the shoulder. Roll
  // it diagonally into both hands until the guide starts opening.
  if(t<.061){
    const pickup=target.subVectors(local,chest.at).applyQuaternion(chest.rotation.clone().invert());
    const side=Math.min(hand*(pickup.x-shoulder.x)-.6*radius,2*radius-pickup.z);
    if(side>0)local.addScaledVector(v(-hand,0,1).applyQuaternion(chest.rotation),
      .5*side*(1-smooth((t-.03)/.031)));
  }

  const guard=hawk?guardedRise(s,p):0;
  if(guard){
    const shoulderAt=shoulder.clone().applyQuaternion(chest.rotation).add(chest.at);
    const u=radius/gameBallRadius,head=pose[Joint.Head].at;
    const hold=v(s.ballX-p.x,s.ballZ,s.ballY-p.y).multiplyScalar(u);
    hold.y=Math.max(head.y+radius+12,hold.y);
    // Carry outside the ear before crossing the crown.
    const pocket=v(hand*(radius+5),armLength+foreLength+grip-4,7).applyQuaternion(chest.rotation).add(shoulderAt);
    hold.lerp(pocket,1-smooth((t-.072)/.071));
    hold.sub(shoulderAt).clampLength(0,armLength+foreLength+grip-.7).add(shoulderAt);
    local.lerp(hold,guard);
  }
  const left=previous&&dt>0&&dt<.07?dunkSwat(s,p):0;
  if(previous&&left){
    // On the rising leg, height above takeoff is proportional to
    // t(2*apex-t). Advance that same lift to the witnessed contact.
    // The carrier's origin already supplies horizontal travel.
    const plant=s.dunkTakeoff??0,age=(s.playElapsed??p.actionAge)-plant;
    const span=(s.dunkApex??0)-plant;
    const lift=p.z*left*(2*(span-age)-left)/(age*(2*span-age));
    target.set(s.ballX-p.x,s.ballZ+lift,s.ballY-p.y).multiplyScalar(radius/gameBallRadius);
    local.copy(previous).lerp(target,dt/(dt+left));
    // Climb over the crown before the speed cap draws the ball inward.
    const head=pose[Joint.Head].at;
    const clear=(radius+12.65)**2-(local.x-head.x)**2-(local.z-head.z)**2;
    if(clear>0)local.y=Math.max(local.y,head.y+Math.sqrt(clear));
    shoulder.applyQuaternion(chest.rotation).add(chest.at);
    local.sub(shoulder).clampLength(0,armLength+foreLength+grip-1.22).add(shoulder);
  }else if(t>.44){
    // The rim height is absolute. On a shorter reach, leave room for
    // the rolled palm and draw an overextended grip back over its shoulder.
    shoulder.applyQuaternion(chest.rotation).add(chest.at);
    const arm=target.subVectors(local,shoulder);
    const limit=armLength+foreLength+grip-1.35;
    const excess=arm.length()-limit;
    if(excess>0){
      const out=v(hand,0,0).applyQuaternion(chest.rotation);
      arm.addScaledVector(out,Math.min(.55*excess,Math.max(0,-arm.dot(out))));
      local.lerp(arm.setLength(limit).add(shoulder),smooth((t-.44)/.074));
    }
  }

  // A centered rim proxy can run right through the top of a tall head.
  const head=pose[Joint.Head].at,away=target.subVectors(local,head);
  if(away.lengthSq()<(radius+10.65)**2){
    if(away.lengthSq()<1e-6)away.set(0,1,0);
    local.copy(head).add(away.setLength(radius+10.65));
  }
}

// Carrier only, after the socket has been fitted. Roll both palm axes
// together so the ordinary grip solve lands on the outside of the arc.
export function dunkPalm(s:MatchState,p:PlayerState,pose:Pose,local:Vector3,hand:number,radius:number,
  shoulder:Vector3,normal:Vector3,fingers:Vector3):void{
  const phrase=finish(s,p);
  if(!phrase)return;
  const t=clock(s,p);
  const split=s.dunkClip==='Dunk_A'?.131:.061;
  const weight=smooth((t-split)/.076);
  if(!weight)return;
  const radial=local.clone().sub(shoulder).normalize();
  // Finish on the outer panel of the ball. A grip pointing straight up
  // would draw the cuff through the crown as the rim socket centers.
  const chest=pose[Joint.Chest].rotation;
  const left=dunkSwat(s,p);
  const outside=left?.56*smooth((.1-left)/.08):.66*smooth((t-.42)/.106);
  radial.addScaledVector(v(-hand,0,-.13).applyQuaternion(chest),outside).normalize();
  const roll=phrase===windmill[45]?smooth((t-.17)/.117):.72;
  const tangent=v(hand*(1-roll),0,.1+roll).applyQuaternion(chest);
  tangent.addScaledVector(radial,-tangent.dot(radial));
  if(tangent.lengthSq()<1e-6)return;
  tangent.normalize();
  normal.lerp(radial.clone().multiplyScalar(radius+pad).addScaledVector(tangent,-knuckle).normalize(),weight).normalize();
  fingers.lerp(radial.multiplyScalar(knuckle).addScaledVector(tangent,radius+pad).normalize(),weight).normalize();
}
