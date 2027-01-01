import type { Vector3 } from 'three';
import { EWebAction as A, WebActionFlags as F, PlayPhase as P, type MatchState, type PlayerState } from '../../../sim/types';
import { armLength, foreLength, hipY, kneeY, ankleY, shoulderY, armJoint, legJoint, Joint, clamp, mix, smooth, v } from '../../toon/mesh';
import { along, grip, place, reach, rest, torso, yawPitch, type Pose } from '../../toon/rig';
import { blendPose } from '../../toon/bridge';
import { soleHeight } from '../../toon/shoes';
import { sides, type Body, type Side } from '../../toon/roster';
import { riseTrack } from '../rise';
import {splitShotRelease} from './splitShot';

export const shotComboNames=['Spin Out','Shammgod','Disappear','False Start','Wrong Way'] as const;
type Frame={pose:Pose;origin:Vector3;ball:Vector3;contact:boolean;guided:boolean};
// 30 Hz from activation. Ball xyz in the shot axis, belt shift, compression,
// chest pitch and yaw in degrees, foot stagger, width and receiving hand.
// A zero ball height is a floor contact, regardless of body scale.
type Key=[number,number,number,number,number,number,number,number,number,number,Side];
const tracks:Key[][]=[
  // tt-7575553407134534919 F39?66, second angle F240?330.
  // Extend the bounce past the knee. Stay low until the back knee comes through.
  [[0,21,53,16,0,47,12,0,6,13,1],[7,24,0,25,3,41,23,-11,10,16,1],
   [12,19,62,20,-4,47,9,-9,5,14,1],[15,23,52,24,-6,39,27,12,6,13,1],
   [20,34,0,33,3,31,41,30,22,27,1],[23,34,31,28,7,25,45,35,22,27,1],
   [26,30,40,21,9,24,42,48,20,25,1],[29,27,42,7,8,26,38,74,17,22,1],
   [33,11,47,-20,-4,34,24,131,9,17,1],[37,-17,53,-17,-8,37,18,205,2,15,1],
   [42,-23,56,3,-4,41,11,279,6,13,1],
   [47,-8,55,23,-3,39,16,340,-6,14,1],[51,6,61,22,0,40,16,360,3,12,1]],
  // tt-7442799904944082219 F51?150. Throw ahead, chase it down with
  // the opposite hand and rip across the front knee into a lateral gather.
  [[0,21,53,16,0,47,12,0,5,13,1],[4,27,48,31,1,45,17,-14,7,14,1],
   [10,50,0,54,-2,48,11,-8,10,13,1],[20,43,47,36,11,34,28,59,19,29,-1],
   [22,40,45,34,13,29,35,62,20,31,-1],[25,12,32,40,1,27,40,32,14,31,-1],
   [29,-7,0,41,-5,30,36,4,5,30,-1],[36,-43,44,27,-5,35,24,-23,-12,20,-1],
   [44,-17,46,22,-7,28,32,-8,-7,17,-1],[51,-6,60,22,0,34,16,0,-3,12,-1]],
  // tt-7534248896424398087 F70-177, F207-332. Wrap, retreat, second retreat.
  [[0,-21,53,16,0,47,12,0,-5,13,-1],[7,-23,0,21,-3,42,19,12,-10,15,-1],
   [14,-37,44,11,-8,33,32,-18,-16,19,-1],[20,-8,0,-29,-7,29,33,-15,-19,21,1],
   [25,28,41,-7,6,32,26,16,10,14,1],[29,25,54,15,7,44,12,4,7,13,1],
   [35,35,0,27,5,30,26,10,18,18,1],[42,22,52,20,3,43,8,-11,8,15,1],
   [46,15,55,23,1,42,12,-7,7,13,1],[51,6,61,22,0,40,16,0,3,12,1]],
  // tt-7459080835560410376 F1-277. Two splits, cross, sell the drive, stop.
  [[0,-21,53,16,0,47,12,0,-6,13,-1],[7,0,0,0,3,40,23,-19,13,17,1],
   [13,31,46,-4,6,42,19,-13,10,16,1],[19,0,0,-11,-3,39,24,20,-13,17,-1],
   [25,-32,47,-3,-6,40,23,13,-9,16,-1],[30,0,0,38,1,37,30,-7,-10,17,1],
   [35,40,43,26,11,30,33,16,14,26,1],[38,40,38,27,12,28,34,21,13,28,1],[41,31,0,30,0,34,22,-6,15,17,1],
   [46,19,50,21,1,41,11,-5,6,13,1],[51,6,61,22,0,40,16,0,3,12,1]],
  // tt-7385588439418195207 F81-481. Reach, pull back, throw across and chase.
  [[0,21,53,16,0,47,12,0,6,13,1],[8,0,0,0,-4,39,25,19,-14,17,-1],
   [15,-32,47,10,-6,42,20,14,-10,16,-1],[21,-37,0,32,-8,31,36,-21,-17,21,-1],
   [27,-32,51,13,-9,37,16,-12,-6,15,-1],[31,-35,40,20,-12,28,33,-23,-13,26,-1],[34,-3,0,34,-3,30,26,-5,-12,17,1],
   [40,35,48,20,10,40,21,16,11,16,1],[46,17,54,21,4,42,12,-9,8,14,1],
   [51,6,61,22,0,40,16,0,3,12,1]]
];

// Each counter has its own plant, compression and push, on the shot clock.
// [reach begins, plant, push, feet recover, lead, half-width, stagger]
const stops=[
  [[12,20,28,39,1,28,24]],
  [[11,20,23,36,1,34,20]],
  [[10,15,20,28,-1,21,23],[29,34,36,44,1,17,21]],
  [[29,35,38,46,1,32,14]],
  [[24,30,32,43,-1,31,15]]
] as const;
const rad=Math.PI/180;
export function createShotCombos(b:Body){
  const pose=rest(b),rise=riseTrack(b),offset=v(),unit=b.unit;
  const pins=sides.map(()=>({point:v(),locked:false}));
  const plants=sides.map(()=>({point:v(),locked:false}));
  let previous=-1;
  const incoming=v(),launch=v();
  let loaded=false;
  let carried=false;
  return function apply(s:MatchState,p:PlayerState,frame:Frame,face:number,r:number,init:boolean){
    const index=shotComboNames.findIndex(n=>n===p.ultName);
    if(index<0||p.actionId!==A.UltimateExec||!(p.actionFlags&F.Ultimate)||s.owner!==p.index||s.stop||s.blocked||s.rimHit||
      !(s.phase===P.Tell||s.phase===P.Shot&&s.ultimate)){
      previous=-1;
      carried=index>=0&&p.index===s.owner&&s.phase===P.Carry;
      if(carried)incoming.copy(frame.ball).sub(frame.origin);
      return;
    }
    const f=p.actionAge*30;
    if(!Number.isFinite(f)||f<0||f>78)return;
    if(init||previous<0||f<previous||f-previous>2){
      loaded=false;
      offset.set(0,0,0);
      for(const pin of [...pins,...plants])pin.locked=false;
    }
    previous=f;
    const keys=tracks[index],shot=keys[keys.length-1][10];
    const {origin}=frame,center=frame.ball.clone().sub(origin);
    const held=f<splitShotRelease/2-.0001;
    if(f<51){
      let j=1;
      while(j<keys.length-1&&keys[j][0]<f)j++;
      const a=keys[j-1],z=keys[j],t=clamp((f-a[0])/(z[0]-a[0]));
      const key=(k:number)=>mix(a[k],z[k],smooth(t));
      const turn=key(7)*rad,pitch=key(6)*rad;
      const axis=yawPitch(face),belt=yawPitch(face+turn,pitch*.38);
      const chest=yawPitch(face+turn,pitch,-key(4)*.023);
      const stop=stops[index].find(k=>f>k[0]-2&&f<k[3]+1);
      const jab=index===0;
      const drive=jab?smooth((f-14)/8)*(1-smooth((f-27)/7)):0;
      // Carry the pelvis across the catch while the court track changes
      // segments at frame 36. Sink onto the exit leg before rising.
      const carry=index===1?8*smooth((f-27)/6)-14*smooth((f-32)/9)+6*smooth((f-41)/9):0;
      const hip=v(key(4)+carry,key(5),-2+8*drive).applyQuaternion(axis);
      torso(pose,hip,belt,chest,yawPitch(face+turn*.95+.22*Math.sin(turn),pitch*.27));
      const grounded=!a[2]||!z[2];
      const air=!a[2]?1-t:t;
      const height=grounded?mix(r,a[2]||z[2],1-air*air):key(2);
      const ball=v(key(1),height,key(3)).applyQuaternion(axis);
      // Carry the wrap behind the planted leg before cutting across the back.
      if(index===2&&f>14&&f<20)ball.addScaledVector(v(-1,0,-1).applyQuaternion(axis),10*Math.sin(Math.PI*t));
      if(index===3&&f>19&&f<25)ball.addScaledVector(v(0,0,-1).applyQuaternion(axis),6*Math.sin(Math.PI*t));
      if(index===3&&f>25&&f<30)ball.addScaledVector(v(-1,0,1).applyQuaternion(axis),7*Math.sin(Math.PI*t));
      // Begin reaching across while the ball is free, before the floor exchange.
      const send=a[2]?a[10]:keys[j-2][10];
      const receive=z[2]?z[10]:keys[j+1][10];
      const transfer=!a[2]?mix(.5,1,smooth(t/.72)):mix(0,.5,smooth((t-.28)/.72));
      for(const side of sides){
        const leg=legJoint(side),pin=pins[side===1?1:0];
        // Plant on the side of the exit. The long escapes need a quicker recovery.
        const beat=f+(index!==2&&index!==1?Math.max(0,f-36)*.56:0);
        const lead=index===1||index===3?-1:1;
        const phase=(beat+(side===lead?0:8))%16;
        const swing=Math.sin(Math.PI*clamp((phase-7)/9));
        const foot=yawPitch(face+turn+side*.15,swing*.32);
        const target=v(side*key(9),soleHeight(swing*.32)+swing*7,side*key(8)).applyQuaternion(yawPitch(face+turn));
        if(index===3&&side===-1&&f>13&&f<28){
          // Replant before the second split. A long lock here lets the
          // moving pelvis carry the back shoe across the receiving lane.
          const split=smooth((f-13)/5)*(1-smooth((f-23)/5));
          const back=v(-23,soleHeight(0),-9).applyQuaternion(axis);
          if(f>=18&&f<=23){
            if(!pin.locked)pin.point.copy(back).add(origin);
            pin.locked=true;
            back.copy(pin.point).sub(origin);
          }else pin.locked=false;
          target.lerp(back,split);
        }else if(phase<=7){
          if(!pin.locked)pin.point.copy(target).add(origin);
          pin.locked=true;
          target.copy(pin.point).sub(origin);
        }else if(pin.locked){
          target.lerp(pin.point.clone().sub(origin),1-smooth((phase-7)/8.5));
          if(phase>15)pin.locked=false;
        }
        if(stop){
          const anchor=plants[side===1?1:0];
          const [start,land,push,end,plant,width,depth]=stop;
          const front=side===plant;
          const open=smooth((f-start)/(land-start));
          const fold=smooth((f-land)/(push-land));
          const release=front?push:land+1;
          const recover=front?end:push+3;
          const out=smooth((f-release)/(recover-release));
          const w=smooth((f-start+2)/4)*(1-smooth((f-end+4)/5));
          // Split into the stop. Roll the trailing shoe up as its knee
          // folds, then drive across the planted shoe before it lifts.
          const roll=front?.42*out:(jab?.92:.46)*fold;
          const pitch=roll*(1-out);
          const stride=v(side*mix(12,width,open),0,(front?1:-1)*mix(4,depth,open)).applyQuaternion(axis);
          if(f<land)anchor.locked=false;
          else if(!anchor.locked&&f<=release){
            anchor.point.copy(stride).add(origin);
            anchor.locked=true;
          }
          if(anchor.locked)stride.copy(anchor.point).sub(origin);
          const step=v(side*15,0,side*6).applyQuaternion(yawPitch(face+turn));
          stride.lerp(step,out);
          stride.y=soleHeight(pitch)+(front?8:1)*Math.sin(Math.PI*open)+
            (front?8:5)*Math.sin(Math.PI*out);
          target.lerp(stride,w);
          foot.slerp(yawPitch(face+mix(plant*(front?.62:.26),turn,out),pitch),w);
          if(out===1)anchor.locked=false;
        }
        const sole=reach(pose,leg,along(pose[Joint.Hip],side*b.hip,0),target,
          v(side*.33,0,1).applyQuaternion(belt),hipY-kneeY,kneeY-ankleY,v(1).applyQuaternion(foot));
        place(pose,leg+2,sole,foot);

        const arm=armJoint(side),shoulder=along(pose[Joint.Chest],side*b.shoulder,shoulderY-72);
        const chase=index===1&&f>=4&&f<=20;
        const weight=chase?(side===1?1-smooth((f-4)/4):smooth((f-11)/8)):mix(send===side?1:0,receive===side?1:0,transfer);
        const yank=index===1&&side===-1?smooth((f-15)/5)*(1-smooth((f-22)/4)):0;
        const normal=v(-side*.26-.94*yank,-1,.18).applyQuaternion(chest).normalize();
        const fingers=v(-side*.2,-.14,1).applyQuaternion(chest).normalize();
        const aim=ball.clone().addScaledVector(normal,-r-1).addScaledVector(fingers,-3);
        aim.y=Math.max(aim.y,hip.y+4-6*yank);
        const clear=index===1&&side===1?smooth((f-10)/9)*(1-smooth((f-23)/9)):0;
        const guard=along(pose[Joint.Chest],side*(24+10*drive+12*clear),-7+9*drive+10*clear,14-25*drive-34*clear);
        const wrist=reach(pose,arm,shoulder,guard.lerp(aim,weight),v(side,-1,-.7).applyQuaternion(chest),
          armLength,foreLength,v(1).applyQuaternion(chest));
        grip(pose,arm,wrist,fingers,normal,.15,.85,weight>.94&&wrist.distanceTo(ball)<r+7?{center:ball,radius:r}:undefined);
      }
      const enter=smooth((f+.3)/5);
      const mixed=blendPose(frame.pose,pose,enter);
      for(let k=0;k<mixed.length;k++)place(frame.pose,k,mixed[k].at,mixed[k].rotation);
      // The first bounce can start on either side, at any dribble height.
      // Carry its actual origin through the blend and re-fit the nearer palm.
      if(carried&&!init&&enter<1)center.copy(incoming);
      center.lerp(ball,enter);
      let caught=true;
      if(enter<1){
        let nearest=send,dist=Infinity;
        for(const side of sides){
          const d=frame.pose[armJoint(side)+2].at.distanceTo(center);
          if(d<dist){dist=d;nearest=side;}
        }
        for(const side of sides){
          const j=armJoint(side),w=frame.pose[j+2],shoulder=frame.pose[j].at;
          const delta=w.at.clone().sub(center);
          if(side===nearest||delta.length()<r+2){
            const normal=delta.normalize().negate();
            const fingers=v(0,-1).applyQuaternion(w.rotation);
            fingers.addScaledVector(normal,-normal.dot(fingers)).normalize();
            const goal=center.clone().addScaledVector(normal,-r-1).addScaledVector(fingers,-3);
            const pole=frame.pose[j+1].at.clone().sub(shoulder);
            const axis=v(1).applyQuaternion(frame.pose[j].rotation);
            const at=reach(frame.pose,j,shoulder,goal,pole,armLength,foreLength,axis);
            // On a low rising dribble the ball is still free until the wrist can meet it.
            if(side===nearest) caught=at.distanceTo(goal)*unit<.02;
            grip(frame.pose,j,at,fingers,normal,.14,.9,{center,radius:r});
          }
        }
      }
      frame.contact=enter<1?caught:index===1&&f<20?f<=4||f>=19:!grounded||air<.28;
      frame.guided=!frame.contact;
    }
    if(f>=44){
      const clock=f<=54?22+(f-54):f<=62?22+(f-54)*1.5:34+(f-62)*2;
      const weight=(index===1?smooth((f-46)/5):smooth((f-44)/7))*(1-smooth((f-71)/7));
      rise(frame.pose,clock,weight,face,shot,p.z/unit,center,held||f<62.5?1:0,r);
      // Drift only in the air. Rotate the grip and ball with the shooter.
      if(index===1&&p.z>0){
        const fade=.24*smooth(p.z/.34)*smooth((f-53)/8)*(1-smooth((f-66)/9));
        const tilt=yawPitch(face,-fade).multiply(yawPitch(-face));
        const pivot=frame.pose[Joint.Hip].at.clone();
        for(const joint of frame.pose){
          joint.at.sub(pivot).applyQuaternion(tilt).add(pivot);
          joint.rotation.premultiply(tilt);
        }
        center.sub(pivot).applyQuaternion(tilt).add(pivot);
      }
      if(f<51&&weight>0){
        for(const side of sides){
          const arm=armJoint(side),wrist=frame.pose[arm+2];
          // Rotate around the leather rather than interpolating through it.
          const delta=wrist.at.clone().sub(center);
          if(delta.length()<r+1.65){
            const goal=center.clone().add(delta.setLength(r+1.65));
            const upper=frame.pose[arm],elbow=frame.pose[arm+1].at;
            wrist.at.copy(reach(frame.pose,arm,upper.at,goal,elbow.clone().sub(upper.at),
              armLength,foreLength,v(1).applyQuaternion(upper.rotation)));
          }
          grip(frame.pose,arm,wrist.at,v(0,-1).applyQuaternion(wrist.rotation),
            v(0,0,1).applyQuaternion(wrist.rotation),.13,.94,{center,radius:r});
        }
      }
      if(f>=48&&held){frame.contact=true;frame.guided=false;}
    }
    // Shammgod takes off from the left leg. Keep the ankle in court
    // space through extension, then let the trailing shoe leave with the jump.
    if(index===1&&f>=29&&f<68){
      const axis=yawPitch(face),hip=frame.pose[Joint.Hip];
      const lift=smooth((f-38)/12),push=smooth((f-46)/7);
      const air=smooth((f-51)/7),recover=smooth((f-59)/9);
      if(!loaded&&f>=36){
        launch.copy(v(10,soleHeight(0),13).applyQuaternion(axis)).add(origin);
        loaded=true;
      }
      for(const side of sides){
        const leg=legJoint(side),shoe=frame.pose[leg+2],left=side===1;
        const w=(left?smooth((f-29)/6):smooth((f-37)/4))*(1-recover);
        if(!w)continue;
        const pitch=left?.44*push:.55*lift;
        const foot=shoe.rotation.clone().slerp(yawPitch(face+side*.16,pitch),w);
        const target=left?v(10,soleHeight(0)+8*Math.sin(Math.PI*clamp((f-29)/7)),13).applyQuaternion(axis)
          :v(-13,soleHeight(pitch)+lift*17+p.z/unit,-6+lift*19).applyQuaternion(axis);
        if(left&&loaded){
          target.copy(launch).sub(origin);
          target.y=soleHeight(pitch);
          target.lerp(v(12,soleHeight(pitch)+p.z/unit+3,10).applyQuaternion(axis),air);
        }
        const ankle=reach(frame.pose,leg,along(hip,side*b.hip,0),shoe.at.clone().lerp(target,w),
          v(side*.28,0,1).applyQuaternion(axis),hipY-kneeY,kneeY-ankleY,v(1).applyQuaternion(foot));
        place(frame.pose,leg+2,ankle,foot);
      }
    }
    if(held){
      frame.ball.copy(center).add(origin);
      offset.copy(frame.ball).sub(v(s.ballX,s.ballZ,s.ballY).multiplyScalar(1/unit));
    }else if(f<70){
      frame.contact=false;
      frame.guided=true;
      frame.ball.set(s.ballX,s.ballZ,s.ballY).multiplyScalar(1/unit)
        .addScaledVector(offset,1-smooth((f-62)/8));
    }
  };
}
