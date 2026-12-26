import type {Vector3} from 'three';
import {EWebAction as A,PlayPhase as P,WebActionFlags as F,type MatchState} from '../../../../src/sim/types';
import {Joint,armJoint,legJoint,armLength,foreLength,hipY,kneeY,ankleY,shoulderY,v,smooth,clamp,mix} from '../../toon/mesh';
import {along,grip,place,reach,torso,yawPitch,type Pose} from '../../toon/rig';
import {soleHeight} from '../../toon/shoes';
import {sides,type Body} from '../../toon/roster';
import {gameBallRadius} from '../size';

type Actor={b:Body;frame?:{origin:Vector3;pose:Pose;contact:boolean}};

// The ball can finish rolling behind a standing inbounder while the last
// teammate gets up. Follow that ball, then lift it around the turned knee.
// A seated owner retrieves it during their own stand in flight.ts.
export function createInboundPickup(){
  let slot=-1,low=0,load=0,hand=0,delayed=false,planted=false,braced=false;
  const floor=v(),plant=v(),brace=v();
  const plantTurn=yawPitch(),braceTurn=yawPitch();
  function reset(){
    slot=-1;low=load=hand=0;delayed=planted=braced=false;
  }
  function apply(s:MatchState,actors:readonly Actor[]|undefined,ball:Vector3,dt:number){
    const actor=actors?.[s.owner],f=actor?.frame,p=s.players[s.owner];
    if(s.phase!==P.Inbound||!s.made||s.stop||s.freeze||s.rimHit||s.blocked||s.paused||
       !p||!actor||!f||p.air||p.z>.01||!(dt>0&&dt<.07)){
      reset();return;
    }
    if(slot!==s.owner){reset();slot=s.owner;}
    const serving=p.actionId===A.InboundPass,age=serving?p.actionAge:0;
    const released=serving&&!!(p.actionFlags&F.ReleasePassed);
    if(!serving){
      let wait=0;
      for(const mate of s.players)if(mate.team===p.team){
        if(mate.down>1.5)delayed=true;
        wait=Math.max(wait,mate.down);
      }
      if(!delayed)return;
      low=s.ballZ<.30?low+dt:0;
      if(p.down||p.actionId===A.Down||low<.18||f.contact||(s.playElapsed??0)>0){
        load=hand=0;planted=braced=false;return;
      }
      const x=ball.x-p.x,z=ball.z-p.y,d=Math.hypot(x,z);
      const closing=(x*p.vx+z*p.vy)/Math.max(.1,d);
      if(d>1.98||d<.52||wait>.44||(!load&&wait===0&&closing<.31)){
        load=hand=0;planted=braced=false;return;
      }
      const ready=Math.min(clamp((.44-wait)/.38),clamp((1.98-d)/.72));
      load=Math.min(ready,load+dt/.225);
      if(!load)return;
      floor.copy(ball);
      if(!hand)hand=Math.sign(x*p.faceY-z*p.faceX)||1;
    }else if(!load||age>.29||Math.abs(p.actionSpan-(s.playDuration??0)-.1)>.002||(!released&&!f.contact)){
      reset();return;
    }

    const b=actor.b,u=b.unit,raw=f.pose;
    const pose=raw.map(j=>({at:j.at.clone(),rotation:j.rotation.clone()}));
    const face=Math.atan2(p.faceX,p.faceY);
    const forward=(a:number)=>v(Math.sin(a),0,Math.cos(a));
    const right=(a:number)=>v(Math.cos(a),0,-Math.sin(a));
    const offset=floor.clone().multiplyScalar(1/u).sub(f.origin).setY(0);
    const distance=offset.length(),toward=offset.normalize();
    const angle=hand*Math.acos(clamp(toward.dot(forward(face)),-1,1));
    const enter=smooth(load),exit=smooth((age-.125)/.154),weight=enter*(1-exit);
    const lift=smooth((age-.014)/.102),raise=smooth(age/.150),swing=smooth(age/.135);
    const turn=angle*(1-.86*swing);
    const chestYaw=face+.88*turn;
    const waistYaw=face+.47*turn;
    const tilt=mix(1.27,.12,smooth(age/.144));
    const rotation=(j:Joint,a:number,pitch:number)=>raw[j].rotation.clone().slerp(yawPitch(a,pitch),weight);
    const pelvis=rotation(Joint.Hip,waistYaw,.44*tilt);
    const chest=rotation(Joint.Chest,chestYaw,tilt);
    const gaze=rotation(Joint.Head,face+turn*.85*(1-raise),.65*(1-lift));
    const hip=raw[Joint.Hip].at.clone().lerp(toward.clone()
      .multiplyScalar(clamp(distance-31,0,21)*(1-swing)).setY(mix(23.8,48,raise)+1.55*Math.sin(Math.PI*lift)),weight);

    // One step back onto the ball side. Leave the supporting tread in
    // court space and give the returning step an actual swing phase.
    const legs=sides.map(side=>{
      const j=legJoint(side),shoe=raw[j+2],at=shoe.at.clone(),rot=shoe.rotation.clone();
      const toe=v(0,0,1).applyQuaternion(rot);
      const high=Math.max(0,at.y-soleHeight(-Math.asin(clamp(toe.y,-1,1))));
      let lift=0;
      if(side===hand){
        const step=smooth((load-.32)/.54)*(1-smooth((age-.164)/.116));
        if(!planted){
          plant.copy(toward).multiplyScalar(clamp(distance-28,9,36))
            .addScaledVector(right(face),side*6).add(f.origin);
          plantTurn.copy(yawPitch(face+hand*1.26));
          planted=load>=.80;
        }
        rot.slerp(plantTurn,step);
        at.lerp(plant.clone().sub(f.origin),step);
        lift=high*(1-step)+4.3*Math.sin(step*Math.PI);
      }else{
        if(!braced){
          brace.copy(at).add(f.origin);braceTurn.copy(rot);braced=load>=.37;
        }
        const support=smooth((load-.16)/.21)*(1-smooth((age-.043)/.102));
        const target=brace.clone().sub(f.origin);
        const move=smooth(Math.hypot(target.x-at.x,target.z-at.z)/10);
        at.lerp(target,support);rot.slerp(braceTurn,support);
        const yaw=v(0,0,1).applyQuaternion(rot).setY(0).normalize();
        const align=smooth((1-yaw.dot(forward(face))-.20)/.55);
        rot.slerp(yawPitch(face+.23*hand),align*support);
        lift=high*(1-support)+3*move*Math.sin(support*Math.PI);
      }
      toe.set(0,0,1).applyQuaternion(rot);
      at.y=soleHeight(-Math.asin(clamp(toe.y,-1,1)))+lift;
      const root=v(side*b.hip,0).applyQuaternion(pelvis);
      const horizontal=(hip.x+root.x-at.x)**2+(hip.z+root.z-at.z)**2;
      hip.y=Math.min(hip.y,at.y-root.y+Math.sqrt(Math.max(0,(hipY-ankleY-.025)**2-horizontal)));
      return {j,at,rot,root};
    });
    torso(pose,hip,pelvis,chest,gaze);
    for(const {j,at,rot,root} of legs){
      root.add(hip);
      const direction=v(0,0,1).applyQuaternion(rot).setY(0).normalize();
      const pole=direction.clone().multiplyScalar(Math.max(3,root.y-at.y))
        .setY(Math.max(3,at.clone().sub(root).dot(direction))).normalize();
      pole.lerp(raw[j+1].at.clone().sub(raw[j].at).normalize(),1-weight);
      const end=reach(pose,j,root,at,pole,hipY-kneeY,kneeY-ankleY,v(direction.z,0,-direction.x));
      place(pose,j+2,end,rot);
    }

    // Both hands close at the last bounce. Lift in an arc around the leg,
    // leaving the outlet flight anchored to the last held sample.
    const push=clamp(age*12);
    const orbit=.86*push+.14*smooth(push);
    const arc=face+mix(angle,hand*1.06,orbit);
    const centre=forward(arc).multiplyScalar(mix(distance,25,orbit)+5.9*Math.sin(Math.PI*orbit));
    centre.y=mix(floor.y/u,50,.34*push+.66*smooth(push)-.126*Math.sin(Math.PI*push)**2);
    if(serving&&!released)ball.copy(centre).add(f.origin).multiplyScalar(u);
    const carry=smooth((load-.15)/.80)*(1-exit);
    // Continue the push along the departing pass. Bound the follow-through
    // by how far the ball has actually gone, even on a very short feed.
    const peel=released?smooth((age-5/60)*60):0;
    if(released){
      const travel=ball.clone().multiplyScalar(1/u).sub(f.origin).sub(centre);
      const line=clamp(Math.hypot(travel.x,travel.z)/Math.max(1,travel.y));
      centre.addScaledVector(travel,.88/Math.hypot(1,travel.length()/(1+23*line*line)));
    }
    const gripYaw=face+(chestYaw-face)*(1-smooth(age/.098));
    const open=serving?2.35*peel:2.8*(1-enter)+2.3;
    for(const side of sides){
      const j=armJoint(side),shoulder=along(pose[Joint.Chest],side*b.shoulder,shoulderY-72);
      const pitch=mix(1.02,-.22,lift);
      const fingers=forward(gripYaw).multiplyScalar(Math.cos(pitch)).setY(-Math.sin(pitch));
      const normal=right(gripYaw).multiplyScalar(-side).addScaledVector(forward(gripYaw),.22*lift).normalize();
      fingers.addScaledVector(normal,-normal.dot(fingers)).normalize();
      const target=centre.clone().addScaledVector(normal,-gameBallRadius/u-1.15-open)
        .addScaledVector(fingers,-3.74).add(v(0,serving?0:5.5,0));
      const goal=raw[j+2].at.clone().lerp(target,carry);
      const pole=right(chestYaw).multiplyScalar(side*.84)
        .addScaledVector(forward(chestYaw),-.82).setY(-.58-.44*lift);
      pole.lerp(raw[j+1].at.clone().sub(raw[j].at).normalize(),1-carry);
      const wrist=reach(pose,j,shoulder,goal,pole,armLength,foreLength,right(chestYaw));
      const old=raw[j+2].rotation;
      fingers.lerp(v(0,-1,0).applyQuaternion(old),1-carry).normalize();
      normal.lerp(v(0,0,1).applyQuaternion(old),1-carry).normalize();
      grip(pose,j,wrist,fingers,normal,.21-.14*peel,.46+.22*peel,serving&&!released?{center:centre,radius:gameBallRadius/u}:undefined);
    }
    f.pose=pose;
  }
  return {apply,reset};
}
