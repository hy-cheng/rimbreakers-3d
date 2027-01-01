import { Matrix4, Quaternion, type Vector3 } from 'three';
import { blendPose } from '../../../src/render/toon/bridge';
import { along, grip, place, reach, rest, torso, yawPitch, type Pose } from '../../../src/render/toon/rig';
import { ankleY, armJoint, armLength, clamp, digitIndex, foreLength, hipY, Joint, kneeY, legJoint, mix, shoulderY, smooth, v } from '../../../src/render/toon/mesh';
import { sides, type Body, type Side } from '../../../src/render/toon/roster';
import { soleHeight } from '../../../src/render/toon/shoes';
import jumpKeys from './rise.json';
import receipt from './receipt.json';

// Each end has its own footwork. The incoming hand changes while the
// bracing leg stays on the floor. Store only unique upper-body landmarks.
const keys=receipt.map(([t,...values])=>{
  const original=jumpKeys.find(k=>k[0]===t)??[t,...values.slice(10)];
  return [...original,...values.slice(0,10)];
});

// The loaded palm faces across the body and the follow-through faces
// down. Interpolate the roll as a full palm frame to keep both axes
// perpendicular through the turn.
function palmFrame(fingers:Vector3,normal:Vector3){
  const y=fingers.clone().normalize().negate(),x=v().crossVectors(y,normal).normalize();
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x,y,v().crossVectors(x,y)));
}

// A hurried pull-up and an ordinary catch-and-shoot can share the same
// nominal phase. Use the actual planned release when the clock is short.
// Keep the cushion after a direct catch, even if gather starts immediately.
export function gatherClock(phase:number,hold:number,release:number|undefined,receiptAge:number){
  let clock=1+36*phase;
  if(release && release>hold){
    const remaining=release-hold;
    const timed=1+35*hold/release;
    const adjust=smooth((.3-remaining)/.085);
    if(timed>clock)clock=mix(clock,timed,adjust);
  }
  const fold=Math.max(0,19-receiptAge*60);
  return Math.min(35.95,clock-fold*(1-smooth((clock-1)/22)));
}

// Times are offsets from the two-hand pocket, with release at 36.
// [time, hip xyz, pelvis/chest/gaze ypr, ball from hip, guide, shot].
// Each limb stores the sole, ankle angles, shoulder offset, elbow and wrist
// from hip, then longitudinal and contact axes of the palm.
function landmark(k:number[],t:number){
  let j=1;
  while(j<keys.length-1 && keys[j][0]<t)j++;
  const a=keys[j-1],b=keys[j];
  const u=clamp((t-a[0])/(b[0]-a[0]));
  for(let i=0;i<a.length;i++)k[i]=mix(a[i],b[i],u);
}

// Share the approved movement across hand signs, sizes and both ends.
// The live state owns the jump and destination. Mirror the limb controls
// without reflecting any garment, head, skinned mesh or court-space scale.
export function riseTrack(b:Body){
  const pose=rest(b);
  const row=Array<number>(keys[0].length),watch=row.slice();
  return function apply(out:Pose,clock:number,weight:number,yaw:number,hand:Side,jump:number,
    center:Vector3,contact:number,radius:number,release?:number,
    avoid?:(ball:Vector3,clock:number)=>Vector3|undefined,
    open=0,hold=0,span=0,driving=false,heldAim=0){
    // Time the leg drive to full extension just before leaving the court.
    // While the button remains down, save the lockout for actual release.
    const stride=clock;
    if(driving&&contact&&span>.35&&clock>31.6&&!release){
      const extra=Math.max(0,1+36*hold/span-31.6);
      clock=Math.min(clock,31.6+3.25*(1-Math.exp(-extra/3.25)));
    }
    const finish=open>0 && clock>54;
    const follow=finish?1-smooth((clock-66)/17):weight;
    if(weight<=0&&follow<=0)return;
    if(open>0 && contact>0 && hold>.60*span && open>span+.018){
      // Only a confirmed late shot can use the remaining air time.
      // Preserve takeoff and the last supported ball position.
      const last=open-1/60;
      const step=clamp((hold-.60*span)/(last-.60*span));
      const air=step*(1-.4*smooth((.60-span)/.1)*(1-step)**2);
      const finishAt=Math.max(span,last-1/60);
      clock=Math.min(clock,mix(22.6,35.95,clamp((hold-.60*span)/(finishAt-.60*span))));
      const arc=clamp((hold-.60*span)/(.40*span));
      if(arc>0)jump*=Math.min(1,air*(2-air)/(arc*(2-arc)));
    }
    if(release&&release<.329&&contact>0&&clock>0&&clock<36){
      // A quick pull-up starts under the ribs. There is no time to
      // recover a high catch, dip again and still carry the guide up.
      const fast=smooth((.329-release)/.099);
      const u=clamp((clock-1)/35);
      const loaded=u<.275?12+6*u/.275:u<.595?18+4*(u-.275)/.32:
        u<.765?22+5.1*(u-.595)/.17:u<.84?27.1+3.3*(u-.765)/.075:clock;
      weight=mix(weight,smooth((u+.018)/.383),fast);
      clock=mix(clock,loaded,fast);
    }
    landmark(row,clock);
    // Keep the guide moving down and away after it leaves the leather.
    // Pay the difference back into its normal descent through follow-through.
    const drift=heldAim*(1-smooth((clock-36)/18));
    if(drift){
      row[28]-=6.3*drift;
      row[29]-=2.6*drift;
      row[25]-=2.1*drift;
    }
    if(finish){
      // Maintain the shot arm through compression while the other elbow returns first.
      const delay=smooth((clock-54)/12);
      landmark(watch,clock-3.8*delay);
      for(let i=21;i<36;i++)row[i]=watch[i];
      landmark(watch,clock-5.6*delay);
      for(let i=41;i<56;i++)row[i]=watch[i];
    }
    const turn=yawPitch(yaw);
    const axis=(i:number)=>v(hand*row[i],row[i+1],row[i+2]).applyQuaternion(turn);
    const basis=(i:number)=>yawPitch(yaw+hand*row[i],row[i+1],hand*row[i+2]);
    const hip=axis(1);
    // Roll to the forefoot before the flight clock takes over.
    const drive=driving&&contact?smooth((stride-20.95)/2.55)*(1-smooth((stride-23.58)/4.7)):0;
    hip.y+=jump+9.4*drive;
    // Step off the high catch. Once the bare sole settles, take the
    // weight up over both feet before compressing for the shot.
    const recover=smooth((clock+18)/9)*(1-smooth((clock-4)/9));
    const coil=smooth((clock+12)/7)*(1-smooth((clock+3)/7));
    hip.add(v(0,6.7*recover-1.8*coil,3.15*recover).applyQuaternion(turn));
    const ball=axis(13).add(hip);
    const pelvis=basis(4);
    const chest=basis(7);
    const ankle=(index:number)=>{
      const alt=index===16?56:61;
      const pitch=row[(hand===1?index:alt)+4]+.89*drive**4;
      // Close the free foot under the pelvis before that sole bears weight.
      const close=index===16?smooth((clock+21)/8)*(1-smooth((clock-3)/7)):0;
      const depth=mix(row[alt+2],row[38],.88*close);
      const sole=hand===1?axis(index):v(row[alt],row[alt+1],depth).applyQuaternion(turn);
      sole.y=jump+Math.max(sole.y,soleHeight(pitch));
      const heading=yaw+row[(hand===1?index:alt)+3];
      return {sole,pitch,heading};
    };
    const gear=[ankle(16),ankle(36)];
    // Acceleration should come from the leg extending across several
    // samples. Reserve the last few degrees for the end of toe-off.
    const extension=driving&&contact&&stride>18&&stride<24.5?
      1-.274*(1-smooth((stride-19.71)/4.46)):1;
    for(const side of sides){
      const {sole}=gear[side===hand?1:0];
      const socket=v(side*b.hip,0).applyQuaternion(pelvis);
      const dx=hip.x+socket.x-sole.x,dz=hip.z+socket.z-sole.z;
      const top=sole.y-socket.y+Math.sqrt(Math.max(0,((hipY-ankleY-.014)*extension)**2-dx*dx-dz*dz));
      if(top<hip.y){ball.y+=top-hip.y;hip.y=top;}
    }
    torso(pose,hip,pelvis,chest,basis(10));
    const shift=contact>0?avoid?.(ball,clock):undefined;
    if(shift)ball.add(shift);
    for(const side of sides){
      const lead=side===hand;
      const {sole,pitch,heading}=gear[lead?1:0];
      const leg=legJoint(side);
      const foot=yawPitch(heading);
      const end=reach(pose,leg,along(pose[Joint.Hip],side*b.hip,0),sole,v(0,0,1).applyQuaternion(foot),
        hipY-kneeY,kneeY-ankleY,v(1).applyQuaternion(foot));
      place(pose,leg+2,end,yawPitch(heading,pitch));
      const j=armJoint(side),index=lead?36:16;
      const shoulder=along(pose[Joint.Chest],side*b.shoulder,shoulderY-72).add(axis(index+5));
      const pole=axis(index+8).add(hip).sub(shoulder);
      const target=axis(index+11).add(hip);
      if(shift)target.add(shift);
      const normal=axis(index+17);
      const seal=lead?1-smooth((clock-33)/3):1-smooth((clock-25)/4);
      target.addScaledVector(normal,-(radius-6.65)*seal);
      const wrist=reach(pose,j,shoulder,target,pole,armLength,foreLength,v(1,0,side*.16).applyQuaternion(chest));
      const fingers=axis(index+14);
      if(lead&&clock>34&&clock<51){
        // Roll off the fingertips at 36. Complete the wrist drop after
        // separation, then relax into the captured follow-through.
        const flick=smooth((clock-34)/11)*(1-smooth((clock-45)/6));
        const tip=v(-.08*hand,-.46,.89).applyQuaternion(turn);
        const pad=v(-.09*hand,-.89,-.46).applyQuaternion(turn);
        const roll=palmFrame(fingers,normal).slerp(palmFrame(tip,pad),flick);
        fingers.set(0,-1,0).applyQuaternion(roll);
        normal.set(0,0,1).applyQuaternion(roll);
      }
      const rolling=lead?smooth((clock-27)/7):0;
      grip(pose,j,wrist,fingers,normal,.13,.94,contact>0?{center:ball,radius,roll:rolling}:undefined);
    }
    if(contact>0)center.lerp(ball,weight*contact*smooth((clock+28)/6));
    const next=blendPose(out,pose,weight);
    if(!finish){
      for(let j=0;j<out.length;j++)place(out,j,next[j].at,next[j].rotation);
      return;
    }
    // Keep the anatomical shoulder on the same chest as both elbows.
    for(const side of sides){
      const u=side===hand?follow:1-smooth((clock-63)/15);
      const after=u===weight?next:blendPose(out,pose,u);
      const arm=armJoint(side),finger=digitIndex(side,0);
      const drift=next[arm].at.clone().sub(after[arm].at);
      for(let j=arm;j<arm+4;j++)place(out,j,after[j].at.clone().add(drift),after[j].rotation);
      for(let j=finger;j<finger+19;j++)place(out,j,after[j].at.clone().add(drift),after[j].rotation);
    }
    for(let j=0;j<19;j++)if(j<8||(j>=12&&j<15))place(out,j,next[j].at,next[j].rotation);
  };
}

// Preserve the bearing forefoot through push-off. Free feet close gradually
// onto the flight key instead of discarding their support offset in one frame.
export function createShotRoll(b:Body){
  const feet=sides.map(s=>({j:legJoint(s),pin:v(),on:false}));
  return (pose:Pose,origin:Vector3,phase:number,init:boolean)=>{
    const drive=smooth((phase-.45)/.16);
    const airborne=smooth((phase-.60)/.30);
    for(const k of feet){
      if(init||phase<=.42||phase>=.90)k.on=false;
      if(phase<=.42||phase>=.90)continue;
      const foot=pose[k.j+2],hip=pose[k.j].at;
      const forward=v(0,0,1).applyQuaternion(foot.rotation);
      const pitch=-Math.asin(clamp(forward.y,-1,1));
      const ground=soleHeight(pitch),clear=foot.at.y-ground;
      const toe=v(0,-ankleY,6.84).applyQuaternion(foot.rotation);
      if(!k.on){
        if(clear*b.unit>.014||phase>.59)continue;
        k.pin.copy(foot.at).add(toe).add(origin);
        k.on=true;
      }
      const angle=mix(Math.max(pitch,.32*drive),pitch,airborne);
      const q=foot.rotation.clone().multiply(yawPitch(0,angle-pitch));
      const target=k.pin.clone().sub(origin).sub(v(0,-ankleY,6.84).applyQuaternion(q)).lerp(foot.at,airborne);
      target.y=soleHeight(angle)+(phase>.6001?Math.max(0,clear):0);
      const end=reach(pose,k.j,hip.clone(),target,forward.setY(0).normalize(),
        hipY-kneeY,kneeY-ankleY,v(1).applyQuaternion(q));
      place(pose,k.j+2,end,q);
    }
  };
}
