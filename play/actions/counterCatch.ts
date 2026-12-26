import {Quaternion,type Vector3} from 'three';
import {PlayPhase as P,type MatchState} from '../../../sim/types';
import {Joint,ankleY,armJoint,armLength,clamp,foreLength,hipY,kneeY,legJoint,mix,smooth,v} from '../../toon/mesh';
import {grip,reach,type Pose} from '../../toon/rig';
import {sides,type Body} from '../../toon/roster';
import {soleHeight} from '../../toon/shoes';
import {gameBallRadius} from '../size';

type Frame={pose:Pose;origin:Vector3;contact:boolean;ball:Vector3};
type Actor={frame?:Frame;b:Body};
const taper=(a:number,b:number,t:number)=>smooth((t-a)/(b-a));
const copy=(pose:Pose)=>pose.map(j=>({at:j.at.clone(),rotation:j.rotation.clone()}));
const up=v(0,1);
const world=(f:Frame,j:number,u:number)=>f.pose[j].at.clone().add(f.origin).multiplyScalar(u);
const local=(w:Vector3,f:Frame,u:number)=>w.clone().multiplyScalar(1/u).sub(f.origin);
function floor(f:Frame,i:number){
  const toe=v(0,0,1).applyQuaternion(f.pose[i].rotation);
  return soleHeight(-Math.asin(clamp(toe.y,-1,1)));
}

// The genuine two-hand counter is the only stop that grants this grip.
// Its owner, victim, impact and transfer all come from the live stop.
export function createCounterCatch(){
  // Keep the incoming tangent and exit single-shot. The native clock
  // pauses on impact. The visible gather keeps going on live time.
  let slot=-1,began=-Infinity,won=-Infinity,entered=-Infinity;
  const source=v(),launch=v(),shooterStart=v(),initial=[v(),v()];
  let descent:Pose|undefined,last:Pose|undefined;
  let closed=-Infinity,hand=1;
  const pocket=v();
  function turn(pose:Pose,yaw:number){
    const rot=new Quaternion().setFromAxisAngle(up,yaw),hip=pose[Joint.Hip].at;
    for(let i=1;i<pose.length;i++){
      if(i>=Joint.RThigh&&i<=Joint.RFoot||i>=Joint.LThigh&&i<=Joint.LFoot)continue;
      pose[i].at.sub(hip).applyQuaternion(rot).add(hip);
      pose[i].rotation.premultiply(rot);
    }
  }
  function reset(){slot=-1;began=won=entered=-Infinity;descent=last=undefined;closed=-Infinity;}

  function recover(f:Frame,b:Body,t:number,impact:number,after:number){
    const u=b.unit,pose=f.pose=copy(f.pose);
    const hip=world(f,Joint.Hip,u);
    const height=mix(shooterStart.y,hipY*u-.054,taper(-.012,impact+.068,t))-.058*Math.sin(Math.PI*taper(impact-.01,impact+.16,t));
    const exit=taper(.065,.205,after);
    const dy=(height-hip.y)*(1-exit)/u;
    for(const j of pose)j.at.y+=dy;
    if(after<0){
      descent=copy(pose);
      for(const j of descent)j.at.add(f.origin);
    }else if(descent&&exit<1){
      const from=descent;
      for(let i=0;i<pose.length;i++){
        const key=from[i],j=pose[i];
        const fromHip=key.at.clone().sub(from[Joint.Hip].at).add(pose[Joint.Hip].at);
        j.at.lerp(fromHip,1-exit);
        j.rotation.slerp(key.rotation,1-exit);
      }
    }
    for(const side of sides){
      const j=legJoint(side),foot=pose[j+2];
      const grade=floor(f,j+2)-f.origin.y;
      if(foot.at.y<grade){
        const lateral=v(1).applyQuaternion(foot.rotation);
        const pole=v(0,0,1).applyQuaternion(foot.rotation);
        foot.at.copy(reach(pose,j,pose[j].at,foot.at.setY(grade),pole,hipY-kneeY,kneeY-ankleY,lateral));
      }
    }
  }

  function apply(s:MatchState,actors:readonly Actor[],ball:Vector3,prev:Vector3,velocity:Vector3,init:boolean){
    const play=s.stop;
    // Untuck over the first dribble, immediately yielding on a pass, lost
    // grip or possession change. Do not pull a free ball back to the palm.
    if(!play&&last&&!init&&s.owner===slot&&s.live>closed&&s.live-closed<.166&&s.phase===P.Carry){
      const a=actors[slot],f=a.frame;
      if(!f||!f.contact)return reset();
      const pose=f.pose=copy(f.pose),age=s.live-closed,u=a.b.unit;
      const exit=taper(0,.16,age);
      turn(pose,hand*1.68*(1-exit));
      const guide=pocket.clone().addScaledVector(world(f,Joint.Hip,u),1);
      const ahead=taper(.048,.125,age);
      guide.y=mix(guide.y,ball.y,taper(0,.086,age));
      ball.lerp(guide,1-ahead);
      f.ball.copy(ball).multiplyScalar(1/u);
      const high=local(ball,f,u);
      for(const side of sides){
        const j=armJoint(side),wrist=pose[j+2],start=last[j+2];
        const target=start.at.clone().sub(last[Joint.Hip].at).add(pose[Joint.Hip].at);
        if(side===hand)target.addScaledVector(high.clone().sub(pose[Joint.Hip].at).addScaledVector(pocket,-1/u),1);
        const end=wrist.at.clone().lerp(target,1-exit);
        const lean=pose[j+1].at.clone().sub(pose[j].at).lerp(last[j+1].at.clone().sub(last[j].at),1-exit);
        const held=side===hand;
        const press=taper(0,.101,age);
        const rotation=wrist.rotation.clone().slerp(start.rotation,1-(held?press:exit));
        const direction=v(0,-1).applyQuaternion(rotation);
        const inward=v(0,0,1).applyQuaternion(rotation);
        if(held){
          end.lerp(high.clone().addScaledVector(inward,-(gameBallRadius/u+1.1)).addScaledVector(direction,-4.25),1-taper(.10,.161,age));
        }else{
          const out=end.clone().sub(high).normalize();
          const dist=end.distanceTo(high),open=taper(0,.056,age);
          if(dist<(gameBallRadius/u+1.13+4.35*open))end.copy(high).addScaledVector(out,gameBallRadius/u+1.13+4.35*open);
        }
        const at=reach(pose,j,pose[j].at,end,lean,armLength,foreLength,v(1));
        grip(pose,j,at,direction,inward,.08,.67,held?{center:high,radius:gameBallRadius/u}:undefined);
      }
      return;
    }
    if(!play?.shot||play.kind!=='catch'||play.actor!==play.receiver||play.actor===play.victim||play.hit<=0){reset();return;}
    const a=actors[play.actor],vct=actors[play.victim];
    const f=a?.frame,shooter=vct?.frame;
    if(!f||!shooter||s.live<began)return reset();
    const u=a.b.unit,end=play.hit,secured=s.owner===play.actor;
    const target=v(play.contactX,play.contactZ,play.contactY);
    if(init||slot!==play.actor||play.age<entered){
      reset();
      slot=play.actor;began=s.live-play.age;
      source.copy(init?ball:prev);
      launch.copy(velocity).clampLength(0,.095);
      shooterStart.copy(world(shooter,Joint.Hip,vct.b.unit));
      for(const side of sides){
        const j=armJoint(side);
        initial[side===1?1:0].subVectors(f.pose[j+2].at,f.pose[j].at);
      }
    }
    entered=play.age;
    if(secured&&!Number.isFinite(won))won=s.live-Math.max(0,play.age-end);
    const after=secured?s.live-won:play.age-end;
    const t=secured?end+after:play.age;
    recover(shooter,vct.b,t,end,after);
    const pose=f.pose=copy(f.pose);
    const centre=world(f,Joint.Hip,u);
    const r=gameBallRadius/u;
    const across=pose[Joint.LArm].at.clone().sub(pose[Joint.RArm].at).setY(0).normalize();
    const forward=v(-across.z,0,across.x);
    const rise=clamp((t-.042)/(end-.042));
    const settle=clamp(after/.348);
    const lift=(rise*(2-rise))*(1-settle*settle);
    const dip=Math.sin(Math.PI*taper(0,.09,t))*.063+Math.sin(Math.PI*taper(.27,.462,after))*.098;
    const shoulder=world(f,Joint.LArm,u).lerp(world(f,Joint.RArm,u),.5);
    const needed=clamp(target.y-shoulder.y-23.5*u,0,1.4);
    const delta=forward.clone().multiplyScalar(.055*lift).setY(lift*needed-dip);
    centre.add(delta);
    for(const key of pose)key.at.addScaledVector(delta,1/u);
    for(const side of sides){
      const j=legJoint(side),foot=pose[j+2];
      const tuck=lift*.072*(side===play.side?1.4:.7);
      foot.at.addScaledVector(forward,-tuck/u).y+=tuck/u;
      const air=taper(.05,.132,t)*(1-taper(.178,.32,after));
      const track=pose[Joint.Hip].at.clone().addScaledVector(across,side*(a.b.hip+3.7));
      track.addScaledVector(forward,-(tuck/u+lift*6));
      track.y-=(hipY-ankleY)-lift*(side===play.side?10:5);
      foot.at.lerp(track,air);
      foot.at.y=Math.max(foot.at.y,floor(f,j+2)-f.origin.y);
      const pole=forward.clone().addScaledVector(across,side*.12);
      foot.at.copy(reach(pose,j,pose[j].at,foot.at,pole,hipY-kneeY,kneeY-ankleY,across));
    }

    // Turn the catch shoulder in the air, before bringing the ball past
    // the face. Keep the grounded feet independent of the turn.
    const spin=play.side*1.68*taper(.018,.284,after);
    turn(pose,spin);
    across.applyAxisAngle(up,spin);
    forward.applyAxisAngle(up,spin);
    // An ordinary shot is already in flight as the special begins. Start
    // at the visible release instead of snapping to the simulation proxy.
    const pull=taper(.02,.374,after),brace=taper(.205,.40,after);
    if(!secured){
      const fraction=clamp((t+1/60)/(end+1/60));
      ball.copy(source).lerp(target,fraction);
      ball.addScaledVector(launch,(end*60+1)*fraction*(1-fraction)**2*.44);
      ball.y+=.34*fraction*(1-fraction);
    }else{
      const point=centre.clone().addScaledVector(forward,mix(.58,.472,brace))
        .addScaledVector(across,play.side*(.03+.122*brace));
      point.y+=mix(1.12,.205,pull);
      ball.copy(target).lerp(point,taper(-.008,.203,after));
      f.contact=true;
      f.ball.copy(ball).multiplyScalar(1/u);
    }

    const offer=clamp(t/(end*.82));
    const high=local(ball,f,u);
    const away=1-taper(.048,end+.03,t);
    for(const side of sides){
      const j=armJoint(side),hand=pose[j+2],root=pose[j].at;
      const axis=up.clone().lerp(forward,taper(.14,.36,after)).normalize();
      const target=high.clone().addScaledVector(across,side*(r+1.1+away*7+(secured?0:1.22)));
      target.addScaledVector(axis,-4.25);
      if(!secured)target.addScaledVector(up,-(.84+11*(1-taper(.09,end+.025,t))));
      target.sub(root).clampLength(0,armLength+foreLength-.09).add(root);
      const goal=root.clone().add(initial[side===1?1:0]).lerp(target,offer);
      const bend=across.clone().multiplyScalar(side*.58).addScaledVector(forward,-.53);
      bend.y=-.65;
      const pole=pose[j+1].at.clone().sub(root).normalize().lerp(bend,offer);
      const fingers=v(0,-1).applyQuaternion(hand.rotation).lerp(axis,offer).normalize();
      const normal=v(0,0,1).applyQuaternion(hand.rotation).lerp(across.clone().multiplyScalar(-side),offer);
      const wrist=reach(pose,j,root,goal,pole,armLength,foreLength,across);
      grip(pose,j,wrist,fingers,normal,.08,.67,secured?{center:high,radius:r}:undefined);
    }
    if(secured){
      last=pose;
      closed=s.live;
      hand=play.side;
      pocket.copy(ball).sub(centre);
    }
  }
  return {apply,reset};
}
