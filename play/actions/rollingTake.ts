import type {Vector3} from 'three';
import {EWebAction as A,PlayPhase as P,type MatchState} from '../../../../src/sim/types';
import {Joint,armJoint,legJoint,armLength,foreLength,hipY,kneeY,ankleY,shoulderY,v,smooth,clamp} from '../../toon/mesh';
import {along,grip,place,reach,torso,yawPitch,type Pose} from '../../toon/rig';
import {soleHeight} from '../../toon/shoes';
import {sides,type Body,type Side} from '../../toon/roster';
import {gameBallRadius} from '../size';

type Actor={b:Body;frame?:{origin:Vector3;pose:Pose}};

// A defender can win a rolling fumble while still a full stride from
// the ball. Let the runner lower into that step and push it back up
// into the first live dribble. The award is never predicted or delayed.
export function createRollingTake(){
  let slot=-1,side:Side=1,load=0,age=-1;
  const floor=v(),roll=v();
  const feet=sides.map(()=>({at:v(),turn:yawPitch(),speed:v(),planted:false,offset:0}));
  function reset(){
    slot=-1;load=0;age=-1;
    for(const foot of feet)foot.planted=false;
  }
  function apply(s:MatchState,actors:readonly Actor[]|undefined,ball:Vector3,dt:number){
    const chasing=s.phase===P.Loose&&s.players[s.owner]?.actionId===A.Fumble;
    if(!actors||s.stop||s.freeze||s.paused||s.rimHit||s.blocked||s.oop||s.ultimate||
       !(dt>0&&dt<.07)||!chasing&&(s.phase!==P.Carry||slot<0||s.owner!==slot)){
      reset();return;
    }
    if(chasing){
      if(age>=0)reset();
      let nearest=2.57;
      if(slot<0&&ball.y<.25)for(const p of s.players){
        const x=ball.x-p.x,z=ball.z-p.y,d=Math.hypot(x,z);
        if(p.actionId!==A.Sprint||p.down||p.stun||d>=nearest||d<1.1||
           x*p.vx+z*p.vy<3.55*d||Math.abs(x*p.faceY-z*p.faceX)>.63)continue;
        nearest=d;
        slot=p.index;
        side=x*p.vy-z*p.vx<0?-1:1;
      }
    }
    const actor=actors[slot],f=actor?.frame,p=s.players[slot];
    if(!p||!actor||!f||p.down||p.stun||p.air||p.z>.005||
       (chasing?p.actionId!==A.Sprint:p.actionId!==A.Dribble||p.crossAge>0)){
      reset();return;
    }
    if(chasing){
      const distance=Math.hypot(ball.x-p.x,ball.z-p.y);
      if(distance>2.68||ball.y>.29){reset();return;}
      roll.subVectors(ball,floor).setY(0).multiplyScalar(1/dt).clampLength(0,2.6);
      floor.copy(ball);
      load=Math.min(load+dt/.16,clamp((2.57-distance)/1.32));
    }else{
      if(age<0){
        if(load<.6){reset();return;}
        age=0;
      }else age+=dt;
      if(age>=.255){reset();return;}
    }
    const b=actor.b,u=b.unit,raw=f.pose;
    const pose=raw.map(j=>({at:j.at.clone(),rotation:j.rotation.clone()}));
    const t=Math.max(0,age),weight=smooth(load)*(1-smooth((t-.055)/.202));
    const axis=v(p.vx,0,p.vy);
    if(axis.lengthSq()<1)axis.set(p.faceX,0,p.faceY);
    axis.normalize();
    const lateral=v(axis.z,0,-axis.x),face=Math.atan2(axis.x,axis.z);
    const yaw=face-.11*side;
    const pelvis=raw[0].rotation.clone().slerp(yawPitch(face,.73),weight);
    const chest=raw[Joint.Chest].rotation.clone().slerp(yawPitch(yaw,1.16,-side*.068),weight);
    const head=raw[Joint.Head].rotation.clone().slerp(yawPitch(face,.77),weight);
    const dip=smooth(load*.66+t*5)*(1-smooth((t-.066)/.09));
    const hip=raw[0].at.clone().lerp(axis.clone().multiplyScalar(2.9).setY(35.35-2.9*dip),weight);
    torso(pose,hip,pelvis,chest,head);

    // Roll off the rear toe and let the swing leg keep its speed when
    // the native stance changes from sprint to first dribble.
    for(const [i,sign] of sides.entries()){
      const j=legJoint(sign),shoe=raw[j+2],foot=feet[i];
      const at=shoe.at.clone(),turn=shoe.rotation.clone();
      if(chasing){
        const pitch=-Math.asin(clamp(v(0,0,1).applyQuaternion(turn).y,-1,1));
        const high=(at.y-soleHeight(pitch))*u;
        const behind=hip.clone().sub(at).dot(axis);
        if(foot.planted&&load>.72&&high>.002&&behind>11){
          at.copy(foot.at).sub(f.origin);turn.copy(foot.turn);
        }else foot.planted=behind>8&&high<=.005;
        foot.offset=at.clone().sub(hip).dot(axis);
        const now=at.clone().add(f.origin);
        foot.speed.subVectors(now,foot.at).multiplyScalar(1/dt).setY(0).clampLength(0,10/u);
        foot.at.copy(now);foot.turn.copy(turn);
      }else{
        const time=t+dt;
        const offset=foot.offset;
        const trail=foot.planted||offset<0;
        const ahead=smooth((offset-9)/6);
        // Already past the rear hip on a deep reach, the last toe
        // releases sooner to keep some bend in the departing knee.
        const leave=.076-.041*smooth((-offset-27)/5)-.019*smooth((-offset-33)/4);
        const join=trail?smooth((time-leave)/.112):smooth(time/.148);
        const coast=trail?Math.min(.033,time):time*(1-(2.08+1.8*ahead)*Math.min(time,.16));
        const held=foot.at.clone().sub(f.origin).addScaledVector(foot.speed,coast);
        at.lerp(held,1-join);
        turn.slerp(foot.turn,1-join);
        const pitch=-Math.asin(clamp(v(0,0,1).applyQuaternion(turn).y,-1,1));
        const high=Math.max(0,at.y-soleHeight(pitch));
        const falling=smooth((time-.012)/(.089-.034*ahead))*smooth((.20-time)/.065);
        const rise=trail?high+3.7*Math.sin(Math.PI*join):high*(1-(.58+.13*ahead)*falling);
        at.y=soleHeight(pitch)+rise;
      }
      const root=v(sign*b.hip,0).applyQuaternion(pelvis).add(hip);
      const toe=v(0,0,1).applyQuaternion(turn).setY(0).normalize();
      const pole=toe.clone().multiplyScalar(Math.max(3,root.y-at.y))
        .setY(Math.max(2,at.clone().sub(root).dot(toe))).normalize();
      pole.lerp(raw[j+1].at.clone().sub(raw[j].at).normalize(),1-weight);
      const end=reach(pose,j,root,at,pole,hipY-kneeY,kneeY-ankleY,v(toe.z,0,-toe.x));
      place(pose,j+2,end,turn);
    }
    if(!chasing){
      const glide=1-smooth((t-.037)/.127);
      const centre=floor.clone().addScaledVector(roll,Math.min(.067,t+dt));
      centre.addScaledVector(lateral,side*.254*smooth((t+.011)/.093));
      centre.y=gameBallRadius+.61*smooth((t-.051)/.15);
      ball.lerp(centre,glide);
    }
    const centre=ball.clone().multiplyScalar(1/u).sub(f.origin);
    for(const sign of sides){
      const j=armJoint(sign),shoulder=along(pose[Joint.Chest],sign*b.shoulder,shoulderY-72);
      const back=sign!==side;
      const target=back?hip.clone().addScaledVector(axis,-18).addScaledVector(lateral,sign*16).add(v(0,7)):
        centre.clone().addScaledVector(axis,-6.7).addScaledVector(lateral,sign*5.45).add(v(0,10.25));
      const arm=back?weight:smooth(load)*(1-smooth((t-.096)/.158));
      const delta=target.sub(shoulder).clampLength(0,armLength+foreLength-1.1);
      const goal=raw[j+2].at.clone().lerp(shoulder.clone().add(delta),arm);
      const pole=lateral.clone().multiplyScalar(sign*.71).addScaledVector(axis,back?-.5:-1).setY(back?1:-.19);
      pole.lerp(raw[j+1].at.clone().sub(raw[j].at).normalize(),1-arm);
      const wrist=reach(pose,j,shoulder,goal,pole,armLength,foreLength,lateral);
      const old=raw[j+2].rotation;
      const fingers=back?axis.clone().multiplyScalar(-1):axis.clone().setY(-.58).normalize();
      const normal=back?lateral.clone().multiplyScalar(-sign):axis.clone().multiplyScalar(-.45).setY(-.85).normalize();
      fingers.lerp(v(0,-1,0).applyQuaternion(old),1-arm).normalize();
      normal.lerp(v(0,0,1).applyQuaternion(old),1-arm).normalize();
      grip(pose,j,wrist,fingers,normal,.21,.63);
    }
    f.pose=pose;
  }
  return {apply,reset};
}
