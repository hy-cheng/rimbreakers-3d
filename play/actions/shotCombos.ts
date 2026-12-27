import type { Vector3 } from 'three';
import { EWebAction as A, WebActionFlags as F, PlayPhase as P, type MatchState, type PlayerState } from '../../../sim/types';
import { armLength, foreLength, hipY, kneeY, ankleY, shoulderY, armJoint, legJoint, Joint, clamp, mix, smooth, v } from '../../toon/mesh';
import { along, grip, place, reach, rest, torso, yawPitch, type Pose } from '../../toon/rig';
import { blendPose } from '../../toon/bridge';
import { soleHeight } from '../../toon/shoes';
import { sides, type Body, type Side } from '../../toon/roster';
import { riseTrack } from '../rise';

export const shotComboNames=['Spin Out','Shammgod','Disappear','False Start','Wrong Way'] as const;
type Frame={pose:Pose;origin:Vector3;ball:Vector3;contact:boolean;guided:boolean};
// 30 Hz from activation. Ball xyz in the shot axis, belt shift, compression,
// chest pitch and yaw in degrees, foot stagger, width and receiving hand.
// A zero ball height is a floor contact, regardless of body scale.
type Key=[number,number,number,number,number,number,number,number,number,number,Side];
const tracks:Key[][]=[
  // tt-7575553407134534919 F1-90. Show, brake wide and wrap the outside hip.
  [[0,21,53,16,0,47,12,0,6,13,1],[7,24,0,25,3,41,23,-11,10,16,1],
   [13,23,56,20,5,44,15,-14,5,14,1],[20,25,0,23,4,39,26,-8,-11,15,1],
   [26,23,51,16,6,39,24,18,12,17,1],[32,23,57,-8,2,41,17,82,5,12,1],
   [37,-8,57,-22,-3,40,17,167,-7,12,1],[42,-23,56,3,-4,41,11,263,6,13,1],
   [47,-8,55,23,-3,39,16,340,-6,14,1],[51,6,61,22,0,40,16,360,3,12,1]],
  // tt-7619074561384008991 F3240-3289 and tt-7573288211808783624 F21-58.
  [[0,21,53,16,0,47,12,0,5,13,1],[8,24,0,23,2,43,20,-8,9,15,1],
   [14,24,53,22,5,43,21,-13,6,14,1],[21,27,0,42,6,39,31,-17,14,16,-1],
   [27,16,42,35,5,37,34,23,13,16,-1],[32,-7,0,30,0,36,30,13,8,18,-1],
   [38,-28,49,17,-6,41,16,12,-10,16,-1],[44,-20,54,19,-4,42,10,9,-6,14,-1],
   [51,-6,61,22,0,40,16,0,-3,12,-1]],
  // tt-7534248896424398087 F70-177, F207-332. Wrap, retreat, second retreat.
  [[0,-21,53,16,0,47,12,0,-5,13,-1],[7,-23,0,21,-3,42,19,12,-10,15,-1],
   [14,-25,49,10,-5,41,23,-7,-10,15,-1],[20,0,0,-22,0,42,24,-13,2,12,1],
   [25,25,48,-5,5,42,19,16,10,14,1],[29,25,54,15,4,45,12,4,7,13,1],
   [35,24,0,21,1,39,14,-10,-9,16,1],[42,22,52,20,3,43,8,-11,8,15,1],
   [46,15,55,23,1,42,12,-7,7,13,1],[51,6,61,22,0,40,16,0,3,12,1]],
  // tt-7459080835560410376 F1-277. Two splits, cross, sell the drive, stop.
  [[0,-21,53,16,0,47,12,0,-6,13,-1],[7,0,0,0,3,40,23,-19,13,17,1],
   [13,25,46,6,6,42,19,-13,10,16,1],[19,0,0,0,-3,39,24,20,-13,17,-1],
   [25,-23,47,6,-6,40,23,13,-9,16,-1],[30,0,0,30,1,37,30,-7,-10,17,1],
   [35,26,47,19,5,39,30,-18,12,14,1],[41,22,0,19,4,36,23,-13,15,17,1],
   [46,19,50,21,1,41,11,-5,6,13,1],[51,6,61,22,0,40,16,0,3,12,1]],
  // tt-7385588439418195207 F81-481. Reach, pull back, throw across and chase.
  [[0,21,53,16,0,47,12,0,6,13,1],[8,0,0,0,-4,39,25,19,-14,17,-1],
   [15,-25,47,9,-6,42,20,14,-10,16,-1],[21,-27,0,25,-6,38,27,20,-12,16,-1],
   [27,-26,55,18,-5,45,9,18,-6,15,-1],[34,-7,0,28,-2,37,26,16,-12,17,1],
   [40,27,48,23,6,40,23,-23,11,16,1],[46,17,54,21,4,42,12,-9,8,14,1],
   [51,6,61,22,0,40,16,0,3,12,1]]
];

const rad=Math.PI/180;
export function createShotCombos(b:Body){
  const pose=rest(b),rise=riseTrack(b),offset=v(),unit=b.unit;
  const pins=sides.map(()=>({point:v(),locked:false}));
  let previous=-1;
  const incoming=v();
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
      offset.set(0,0,0);
      for(const pin of pins)pin.locked=false;
    }
    previous=f;
    const keys=tracks[index],shot=keys[keys.length-1][10];
    const {origin}=frame,center=frame.ball.clone().sub(origin);
    const held=f<62-.0001;
    if(f<51){
      let j=1;
      while(j<keys.length-1&&keys[j][0]<f)j++;
      const a=keys[j-1],z=keys[j],t=clamp((f-a[0])/(z[0]-a[0]));
      const key=(k:number)=>mix(a[k],z[k],smooth(t));
      const turn=key(7)*rad,pitch=key(6)*rad;
      const axis=yawPitch(face),belt=yawPitch(face+turn,pitch*.38);
      const chest=yawPitch(face+turn,pitch,-key(4)*.023);
      const hip=v(key(4),key(5),-2).applyQuaternion(axis);
      torso(pose,hip,belt,chest,yawPitch(face+turn*.95+.22*Math.sin(turn),pitch*.27));
      const grounded=!a[2]||!z[2];
      const air=!a[2]?1-t:t;
      const height=grounded?mix(r,a[2]||z[2],1-air*air):key(2);
      const ball=v(key(1),height,key(3)).applyQuaternion(axis);
      // Begin reaching across while the ball is free, before the floor exchange.
      const send=a[2]?a[10]:keys[j-2][10];
      const receive=z[2]?z[10]:keys[j+1][10];
      const transfer=!a[2]?mix(.5,1,smooth(t/.72)):mix(0,.5,smooth((t-.28)/.72));
      for(const side of sides){
        const leg=legJoint(side),pin=pins[side===1?1:0];
        // Plant on the side of the exit. The long escapes need a quicker recovery.
        const beat=f+(index!==2?Math.max(0,f-36)*.56:0);
        const lead=index===1||index===3?-1:1;
        const phase=(beat+(side===lead?0:8))%16;
        const swing=Math.sin(Math.PI*clamp((phase-7)/9));
        const foot=yawPitch(face+turn+side*.15,swing*.32);
        const target=v(side*key(9),soleHeight(swing*.32)+swing*7,side*key(8)).applyQuaternion(yawPitch(face+turn));
        if(phase<=7){
          if(!pin.locked)pin.point.copy(target).add(origin);
          pin.locked=true;
          target.copy(pin.point).sub(origin);
        }else if(pin.locked){
          target.lerp(pin.point.clone().sub(origin),1-smooth((phase-7)/5));
          if(phase>12)pin.locked=false;
        }
        const sole=reach(pose,leg,along(pose[Joint.Hip],side*b.hip,0),target,
          v(side*.33,0,1).applyQuaternion(belt),hipY-kneeY,kneeY-ankleY,v(1).applyQuaternion(foot));
        place(pose,leg+2,sole,foot);

        const arm=armJoint(side),shoulder=along(pose[Joint.Chest],side*b.shoulder,shoulderY-72);
        const weight=mix(send===side?1:0,receive===side?1:0,transfer);
        const normal=v(-side*.26,-1,.18).applyQuaternion(chest).normalize();
        const fingers=v(-side*.2,-.14,1).applyQuaternion(chest).normalize();
        const aim=ball.clone().addScaledVector(normal,-r-1).addScaledVector(fingers,-3);
        aim.y=Math.max(aim.y,hip.y+4);
        const guard=along(pose[Joint.Chest],side*24,-7,14);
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
      frame.contact=enter<1?caught:!grounded||air<.28;
      frame.guided=!frame.contact;
    }
    if(f>=44){
      const clock=f<=54?22+(f-54):f<=62?22+(f-54)*1.5:34+(f-62)*2;
      const weight=smooth((f-44)/7)*(1-smooth((f-71)/7));
      rise(frame.pose,clock,weight,face,shot,p.z/unit,center,held||f<62.5?1:0,r);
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
