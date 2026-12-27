import type {Vector3} from 'three';
import {EWebAction as A, PlayPhase as P, WebActionFlags as F, type MatchState, type PlayerState} from '../../../sim/types';
import {blendPose} from '../../toon/bridge';
import {Joint, ankleY, armJoint, armLength, foreLength, hipY, kneeY, legJoint, mix, shoulderY, smooth, v} from '../../toon/mesh';
import {along, grip, place, reach, rest, torso, yawPitch, type Pose} from '../../toon/rig';
import {sides, type Body} from '../../toon/roster';
import {soleHeight} from '../../toon/shoes';

type Frame={pose:Pose;origin:Vector3};

// tt-7619074561384008991 F3280-3321, green defender. The outside leg
// shoots out as the inside knee folds. Catch the fall on the near palm,
// then pull the extended foot under the belt before standing back up.
export function createCrossedFall(b:Body){
  const pose=rest(b),palm=v(),plant=v();
  let caught=false,planted=false,serial=-1;
  return (s:MatchState,p:PlayerState,frame:Frame,face:number,init:boolean)=>{
    const paired=p.actionId===A.DefenderBite&&!!(p.actionFlags&F.Ultimate)&&
      (s.phase===P.Tell||s.phase===P.Shot&&s.ultimate)&&p.actionPartner===s.owner&&s.players[s.owner]?.ultName==='Shammgod';
    // The gameplay read separates a full ankle break from a lighter bite.
    const broken=p.actionId===A.AnkleBroken;
    if(!(paired||broken)||p.index===s.owner||s.stop||p.down||p.air||p.z>.01){
      caught=planted=false;
      return;
    }
    if(init||serial!==p.actionSerial) caught=planted=false;
    serial=p.actionSerial;
    // Pair the hand brace with the yank, then let the defender stay down
    // during the escape. Only the recovery stretches to the full shot clock.
    const age=p.actionPhase*p.actionSpan;
    const u=paired&&p.actionSpan>.86
      ?age<=.43?.5*age/.43:.5+.5*(age-.43)/(p.actionSpan-.43)
      :p.actionPhase;
    const side=(paired||p.actionSide>=0)?-1:1;
    const span=(a:number,b:number)=>smooth((u-a)/(b-a));
    const weight=span(0,.29)*(1-span(.73,1));
    if(!weight)return;
    const split=span(.05,.45)*(1-span(.56,.86));
    const fold=span(.14,.49)*(1-span(.59,.93));
    const brace=span(.22,.46)*(1-span(.60,.79));
    const axis=yawPitch(face);
    const local=(x:number,y:number,z:number)=>v(x*side,y,z).applyQuaternion(axis);
    const hip=local(6*fold,40-27*fold,-3-3*fold);
    const pelvis=yawPitch(face+.26*side*split,.24+.18*fold);
    const chest=yawPitch(face+.42*side*split,.43+.82*fold,-side*.24*fold);
    torso(pose,hip,pelvis,chest,yawPitch(face-.19*side*fold,.17+.27*fold));
    for(const h of sides){
      const near=h===side;
      const j=legJoint(h),pitch=near?.3*fold:-.19*split;
      const foot=yawPitch(face+h*(near?.57:1.12)*split,pitch);
      const target=local(near?15+7*split:-16-23*split,soleHeight(pitch),near?3+9*fold:3-10*split);
      if(near&&u>=.37&&u<.75){
        if(!planted)plant.copy(target).add(frame.origin);
        planted=true;
        const pin=plant.clone().sub(frame.origin).setY(target.y);
        target.lerp(pin,1-span(.59,.75));
      }else if(near)planted=false;
      if(!near)target.y+=6*Math.sin(Math.PI*span(.56,.86));
      const sole=reach(pose,j,along(pose[Joint.Hip],h*b.hip,0),target,
        local(near?.77:-.45,.38,1),hipY-kneeY,kneeY-ankleY,v(1).applyQuaternion(foot));
      place(pose,j+2,sole,foot);

      const arm=armJoint(h),shoulder=along(pose[Joint.Chest],h*b.shoulder,shoulderY-72);
      const goal=near?local(23,mix(32,2.2,brace),21):local(-31,34+9*fold,9-15*fold);
      if(near&&u>=.46&&u<.73){
        if(!caught)palm.copy(goal).add(frame.origin);
        caught=true;
        goal.lerp(palm.clone().sub(frame.origin).setY(goal.y),1-span(.59,.73));
      }else if(near)caught=false;
      const wrist=reach(pose,arm,shoulder,goal,local(near?1:-.5,-.5,-1),
        armLength,foreLength,v(1).applyQuaternion(chest));
      grip(pose,arm,wrist,local(near?.28:-1,near?-.09:.3,1),local(0,-1,0),.06,.95);
    }
    const mixed=blendPose(frame.pose,pose,weight);
    for(let j=0;j<mixed.length;j++)place(frame.pose,j,mixed[j].at,mixed[j].rotation);
  };
}
