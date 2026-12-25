import type { Vector3 } from 'three';
import { EWebAction as A, PlayPhase as P, WebActionFlags as F, type MatchState, type PlayerState } from '../../../../src/sim/types';
import { Joint, ankleY, armJoint, armLength, clamp, foreLength, hipY, kneeY, legJoint, mix, smooth, v } from '../../../../src/render/toon/mesh';
import { along, grip, reach, torso, yawPitch, type Pose } from '../../../../src/render/toon/rig';
import { sides } from '../../../../src/render/toon/roster';
import { soleHeight } from '../../../../src/render/toon/shoes';

type Frame = {pose:Pose, origin:Vector3, ball:Vector3, contact:boolean, guided:boolean};

// UL_Tala_Shammgod uses the same 30 Hz clip clock in HandleRhythm and
// LightsOut. The first impact changes the assigned hand. It must still
// cross the body to meet the rising ball on the bait side.
export function shammgod(s:MatchState,p:PlayerState,frame:Frame,r:number,unit:number) {
  if(s.owner!==p.index || s.stop || p.down || p.stun || p.air) return;
  const signature=s.phase===P.Carry && p.actionId===A.SignatureMove &&
    (p.actionFlags&F.Signature) && Math.abs(p.actionSpan*30-43)<.01 && p.actionSide;
  const intro=s.phase===P.Dunk && s.ultimate && s.dunkClip==='ShammgodDunk' &&
    (s.dunkTakeoff??0)>=43/30 && (s.playDuration??0)>43/30;
  if(!signature&&!intro)return;
  const f=30*(signature?p.actionAge:s.playElapsed??0);
  if(f<=0||f>=43)return;
  // The raw lane changes sides at beat zero. Read it in the actual
  // court basis so a reflected play also reflects the physical hand.
  const lane=(s.ballX-p.x)*p.faceY-(s.ballY-p.y)*p.faceX;
  const exit=signature && Math.abs(lane)>.1 ? Math.sign(lane)*(f<24?-1:1) :
    signature ? -p.actionSide : -1;
  const step=(a:number,b:number)=>smooth((f-a)/(b-a));
  const w=step(0,10)*(1-step(38.5,43));
  const face=Math.atan2(p.faceX,p.faceY),axis=yawPitch(face);
  const at=(x:number,y:number,z:number)=>v(exit*x,y,z).applyQuaternion(axis);
  const {pose,origin,ball}=frame;
  const belt=pose[Joint.Hip],rib=pose[Joint.Chest];
  const pelvisWidth=pose[Joint.RThigh].at.distanceTo(pose[Joint.LThigh].at)*.5;
  const shoulderWidth=pose[Joint.RArm].at.distanceTo(pose[Joint.LArm].at)*.5;
  // Solo F4920-36. Extend the bait leg as the receiving shoulder crosses.
  // The belt checks behind the toe, then leaves before the hand opens.
  const split=step(19,31),pull=step(31,34.8),launch=step(32,39);
  const across=step(22,31)*(1-pull);
  const hip=belt.at.clone().lerp(at(-4-7*split+19*launch,46-10*split+2*launch,2+3*split),w);
  const pelvis=belt.rotation.clone().slerp(yawPitch(face+exit*(-.19*split+.39*pull),.13),w);
  const chest=rib.rotation.clone().slerp(yawPitch(face+exit*(-.76*across+.23*pull),
    .34+.29*split-.16*launch,exit*(.14+.13*across-.35*pull)),w);
  const gaze=pose[Joint.Head].rotation.clone().slerp(yawPitch(face+exit*(.2*pull-.1),.1),w);
  for(const side of sides){
    const j=legJoint(side),shoe=pose[j+2],lead=side!==exit;
    const stride=lead?split:step(30,36.8);
    const lift=lead?6*step(18,25)*(1-step(25,31)):5*step(29,33)*(1-step(33,37));
    const pitch=lead?-.19*step(23,28)*(1-step(28,32)):.23*split*(1-stride);
    // Counter the travelling root through support, then release the
    // rear foot as the snatch turns into the first running stride.
    const plant=signature?clamp(f-30,0,6)*2.15*(1-step(35.5,39.5)):0;
    const hold=signature?step(23,31)*(1-stride):0;
    const spot=lead?at(-13-14*stride-plant,0,3+15*stride-.39*plant):
      at(17+8*stride-18*hold,0,-7-7*hold+17*stride);
    spot.y=soleHeight(pitch)+lift;
    shoe.at.lerp(spot,w);
    shoe.rotation.slerp(yawPitch(face+side*(.12+.15*stride),pitch),w);
    const root=v(side*pelvisWidth).applyQuaternion(pelvis);
    const dx=hip.x+root.x-shoe.at.x,dz=hip.z+root.z-shoe.at.z;
    hip.y=Math.min(hip.y,shoe.at.y-root.y+Math.sqrt(Math.max(0,(hipY-ankleY-.05)**2-dx*dx-dz*dz)));
  }
  torso(pose,hip,pelvis,chest,gaze);
  for(const side of sides){
    const j=legJoint(side),shoe=pose[j+2];
    shoe.at.copy(reach(pose,j,along(belt,side*pelvisWidth,0),shoe.at,
      v(0,0,1).applyQuaternion(shoe.rotation),hipY-kneeY,kneeY-ankleY,v(1).applyQuaternion(shoe.rotation)));
  }

  // F4936-46. Sweep through the centre without re-gripping on the
  // pushing side. Keep the first live floor, then fit the fast second pound and
  // wide catch inside the remaining signature clock (F4936-62).
  const local=ball.clone().sub(origin);
  const rise=clamp((f-24)/7);
  const height=f<24?s.ballZ/unit:f<31?mix(r,39,1-(1-rise)**2):
    f<34.7?mix(39,r,clamp((f-31)/3.7)**2):
    mix(r,41,1-(1-clamp((f-34.7)/4.3))**2);
  const target=at(-22-15*step(11,24)+7*step(24,31)+69*step(31,37),
    Math.max(r,height),23+9*step(11,25)-7*pull);
  local.lerp(target,w);
  // Press from the wide catch into the live floor at clip frame 41.
  // Rejoin the rising simulation ball before the signature ends.
  if(f>39 && f<=39.35) local.y=41;
  if(f>39.35 && f<41.15){
    const down=clamp((f-39.35)/1.65);
    local.y=mix(41,r,down*(.65+.35*down));
  }else if(f>=41.15) local.y=Math.max(r,s.ballZ/unit);
  const taking=f>=24;
  const contact=taking?f>=28.5&&(f<=33.1||f>=36.7&&f<39.8):f<=15&&height>36;
  for(const side of sides){
    const j=armJoint(side),wrist=pose[j+2],receiver=side===exit;
    const shoulder=along(rib,side*shoulderWidth,5.3);
    const own=receiver?step(21,28.5):1-step(15,23);
    const sweep=receiver?1-pull:0;
    const palm=at(.48*sweep,-1,.05).normalize();
    const tips=at(-.78*sweep,.05,1);
    tips.addScaledVector(palm,-tips.dot(palm)).normalize();
    const socket=local.clone().addScaledVector(palm,-r-1.15).addScaledVector(tips,-3.74);
    const quiet=receiver?at(14,48,13):at(-25+13*pull,38+18*pull,2+19*pull);
    const goal=wrist.at.clone().lerp(quiet.lerp(socket,own),w);
    const pole=v(.6*side,-.64,-.9).applyQuaternion(chest);
    const landed=reach(pose,j,shoulder,goal,pole,armLength,foreLength,v(1,0,.16*side).applyQuaternion(chest));
    const touch=contact&&receiver===taking;
    if(touch&&f>=10&&f<39.8)local.add(landed.clone().sub(goal));
    const finger=v(0,-1).applyQuaternion(wrist.rotation).lerp(at(0,-1,.25).lerp(tips,own),w);
    const normal=v(0,0,1).applyQuaternion(wrist.rotation).lerp(at(-side*exit,0,0).lerp(palm,own),w);
    grip(pose,j,landed,finger,normal,.31,.68,touch?{center:local,radius:r}:undefined);
  }
  ball.copy(local).add(origin);
  frame.contact=contact;
  frame.guided=!contact;
}
