import {Quaternion,type Vector3} from 'three';
import {EWebAction as A,PlayPhase as P,type MatchState} from '../../../sim/types';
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

// Keep the overhead stop separate from a low rip after the receipt.
// Its owner, victim, impact and transfer all come from the live stop.
export function createCounterCatch(){
  // Keep the incoming tangent and exit single-shot. The native clock
  // pauses on impact. The visible gather keeps going on live time.
  let slot=-1,began=-Infinity,won=-Infinity,entered=-Infinity;
  const source=v(),launch=v(),shooterStart=v(),initial=[v(),v()];
  let descent:Pose|undefined,last:Pose|undefined;
  let closed=-Infinity,hand=1,intercept=false;
  const around=v(),stepStart=v(),toe=v();
  let stepSide=0;
  const pocket=v(),outside=v(),clearance=v();
  let carry=1,guard=false,exiting=false,strip=false;
  const unwind=(age:number)=>1-taper(.34,.563,age);
  function turn(pose:Pose,yaw:number){
    const rot=new Quaternion().setFromAxisAngle(up,yaw),hip=pose[Joint.Hip].at;
    for(let i=1;i<pose.length;i++){
      if(i>=Joint.RThigh&&i<=Joint.RFoot||i>=Joint.LThigh&&i<=Joint.LFoot)continue;
      pose[i].at.sub(hip).applyQuaternion(rot).add(hip);
      pose[i].rotation.premultiply(rot);
    }
  }
  function reset(){stepStart.setScalar(0);strip=intercept=false;slot=-1;began=won=entered=-Infinity;descent=last=undefined;closed=-Infinity;}

  // A running strip keeps the last loaded leg until the chest overtakes
  // it. Roll that toe out of the reach limit, then catch the approaching
  // weight on the other shoe before the low transfer.
  function step(f:Frame,b:Body,p:number){
    const u=b.unit,pose=f.pose,hip=world(f,Joint.Hip,u);
    if(p<.015||!stepStart.y){stepStart.copy(hip);stepSide=0;return;}
    const path=hip.clone().sub(stepStart).setY(0),travel=path.length();
    if(!stepSide&&p<.4&&travel>.085){
      for(const side of sides) {
        const j=legJoint(side)+2;
        if(pose[j].at.y+f.origin.y<floor(f,j)+.01/u){
          stepSide=side;stepStart.y=hip.y;toe.copy(world(f,j,u));break;
        }
      }
    }
    if(!stepSide||p<=.31||p>=.997||travel<.15)return;
    const scale=clamp((travel/smooth(p)-.6)/.43);
    if(p<.62){
      const ease=clamp(stepStart.y-hip.y,0,.05)*scale/u;
      stepStart.y=Math.max(hip.y,stepStart.y);
      for(let k=0;k<pose.length;k++)if(k!==Joint.LFoot&&k!==Joint.RFoot)pose[k].at.y+=ease;
    }
    path.normalize();
    const across=pose[Joint.LThigh].at.clone().sub(pose[Joint.RThigh].at).setY(0).normalize();
    const goalHip=hip.clone().addScaledVector(path,travel*(1/smooth(p)-1));
    for(const side of sides){
      const j=legJoint(side),foot=pose[j+2],goal=foot.at.clone();
      const grade=floor(f,j+2)-f.origin.y;
      if(side===stepSide){
        const plant=goalHip.clone().addScaledVector(across,.18*side);
        goal.copy(local(toe.clone().lerp(plant,taper(.32,.882,p)),f,u));
        goal.y=grade+.104*Math.sin(Math.PI*taper(.35,.908,p))/u;
        goal.lerp(foot.at,taper(.8,.997,p));
      }else{
        const ahead=travel*(1/smooth(p)-1)*taper(.34,.755,p);
        goal.addScaledVector(path,ahead/u);
        goal.y=mix(goal.y,grade,taper(.484,.748,p));
      }
      goal.lerp(foot.at,1-scale);
      const lateral=v(1).applyQuaternion(foot.rotation),pole=v(0,0,1).applyQuaternion(foot.rotation);
      foot.at.copy(reach(pose,j,pose[j].at,goal,pole,hipY-kneeY,kneeY-ankleY,lateral));
    }
  }

  function recover(f:Frame,b:Body,t:number,impact:number,after:number){
    const u=b.unit,pose=f.pose=copy(f.pose);
    const hip=world(f,Joint.Hip,u);
    const height=strip?
      mix(shooterStart.y,hipY*u*.79,taper(-.032,impact+.192,t))-.076*Math.sin(Math.PI*taper(.047,.315,after)):
      mix(shooterStart.y,hipY*u-.054,taper(-.012,impact+.068,t))-.058*Math.sin(Math.PI*taper(impact-.01,impact+.16,t));
    const exit=strip?taper(.186,.322,after):taper(.065,.205,after);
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
        const settle=strip?taper(0,.103,after):exit;
        j.at.lerp(fromHip,1-settle);
        j.rotation.slerp(key.rotation,1-settle);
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
    if(!play&&strip&&slot===s.owner&&s.phase===P.Carry&&!init&&s.live-closed<.061&&last&&
       (s.players[slot]?.actionId===A.Contest||s.players[slot]?.actionId===A.Dribble)){
      const a=actors[slot],f=a.frame;
      if(!f)return reset();
      const pose=f.pose=copy(f.pose);
      const j=armJoint(hand===1?-1:1),root=pose[j].at,lead=last[j+2],wrist=pose[j+2];
      const blend=taper(0,.058,s.live-closed);
      const delta=lead.at.clone().sub(last[Joint.Hip].at).add(local(ball,f,a.b.unit)).addScaledVector(pocket,-1/a.b.unit);
      const pole=last[j+1].at.clone().sub(last[j].at).lerp(pose[j+1].at.clone().sub(root),blend);
      const goal=reach(pose,j,root,delta.lerp(wrist.at,blend),pole,armLength,foreLength,v(1));
      const rotation=lead.rotation.clone().slerp(wrist.rotation,blend);
      grip(pose,j,goal,v(0,-1).applyQuaternion(rotation),v(0,0,1).applyQuaternion(rotation),.1,.56);
      return;
    }
    if(!play&&!strip&&last&&!init&&s.owner===slot&&s.live>closed&&s.live-closed<(guard?.288:.166)&&s.phase===P.Carry){
      const a=actors[slot],f=a.frame;
      if(!f||!f.contact)return reset();
      const age=s.live-closed,u=a.b.unit;
      if(intercept&&!exiting){
        const d=(side:1|-1)=>world(f,armJoint(side)+2,u).distanceToSquared(ball);
        hand=guard?carry:d(1)<d(-1)?1:-1;
        exiting=true;
      }
      const pose=f.pose=copy(f.pose);
      const exit=taper(0,.16,age);
      turn(pose,intercept?carry*1.68*unwind(s.live-won):hand*1.68*(1-exit));
      const guide=pocket.clone().addScaledVector(world(f,Joint.Hip,u),1);
      const ahead=intercept?taper(-.023,.150,age):taper(.048,.125,age);
      guide.y=mix(guide.y,ball.y,taper(0,.086,age));
      if(intercept){
        const centre=world(f,Joint.Hip,u);
        const next=ball.clone().sub(centre).setY(0);
        if(guard){
          const open=taper(.162,.288,age);
          next.lerp(outside,1-open).addScaledVector(clearance,Math.sin(Math.PI*open));
        }
        const start=guide.clone().sub(centre).setY(0);
        const yaw=Math.atan2(start.z*next.x-start.x*next.z,start.dot(next));
        const arc=start.clone().applyAxisAngle(up,yaw*ahead).setLength(mix(start.length(),next.length(),ahead));
        ball.copy(centre).add(arc).setY(guide.y);
      }else ball.lerp(guide,1-ahead);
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
          end.lerp(high.clone().addScaledVector(inward,-(gameBallRadius/u+1.1)).addScaledVector(direction,-4.25),1-(guard?taper(.129,.210,age):intercept?taper(.055,.164,age):taper(.10,.161,age)));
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
    // A charged block of a lob awards possession at the stop's hit.
    // It is distinct from the ordinary tipped ball, which stays loose.
    const lob=(play?.kind==='block'||play?.kind==='catch')&&!play.shot&&(
      (s.phase===P.Dunk&&s.players[play.victim]?.actionId===A.Dunk_AlleyOop&&
       (s.playElapsed??0)<(s.dunkCatch??0))||
      (intercept&&slot===play.actor&&s.owner===slot&&s.phase===P.Carry));
    const rip=play?.kind==='rip'&&!play.shot&&(
      (s.phase===P.Dunk&&s.players[play.victim]?.actionId===A.Dunk_AlleyOop&&
       (s.playElapsed??0)>=(s.dunkCatch??0))||
      (strip&&slot===play.actor&&s.owner===slot&&s.phase===P.Carry));
    if(!play||(!lob&&!rip&&(!play.shot||play.kind!=='catch'))||play.actor!==play.receiver||
       play.actor===play.victim||play.hit<=0){reset();return;}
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
      intercept=lob;strip=rip;around.setScalar(0);guard=false;carry=play.side;exiting=false;
      // A low underhand toss can start directly below its nominal
      // intercept. Give it room on the outside of the passer's face.
      if(lob&&target.y-source.y>.75)for(const p of s.players){
        const a=actors[p.index],f=a.frame;
        if(p.team!==s.team||!f)continue;
        const head=world(f,Joint.Head,a.b.unit);
        const u=(head.y-source.y)/(target.y-source.y);
        if(u<=0||u>=.91||head.distanceTo(source)>.5+head.y-source.y)continue;
        const side=source.clone().lerp(target,u).sub(head).setY(0);
        const extra=.455-side.length();
        if(extra>0&&extra>around.length())around.copy(side).setLength(extra);
      }
      for(const side of sides){
        const j=armJoint(side);
        initial[side===1?1:0].subVectors(f.pose[j+2].at,f.pose[j].at);
      }
    }
    entered=play.age;
    if(secured&&!Number.isFinite(won))won=s.live-Math.max(0,play.age-end);
    const after=secured?s.live-won:play.age-end;
    const t=secured?end+after:play.age;
    if(!lob)recover(shooter,vct.b,t,end,after);
    if(rip){
      // The lob had already reached its receiver. Keep the low contest
      // and the strip clock. Neither player earns a second jump.
      const pose=f.pose=copy(f.pose);
      if(!secured)step(f,a.b,t/end);
      const across=pose[Joint.LArm].at.clone().sub(pose[Joint.RArm].at).setY(0).normalize();
      const forward=v(-across.z,0,across.x),j=armJoint(play.side===1?-1:1);
      const stock=pose[j+2],root=pose[j].at,goal=local(ball,f,u);
      const fingers=forward.clone().addScaledVector(up,-.34).normalize();
      const normal=across.clone().multiplyScalar(play.side).addScaledVector(up,-.28).normalize();
      const grab=goal.clone().addScaledVector(normal,-(gameBallRadius/u+1.05)).addScaledVector(fingers,-4.25);
      const extend=taper(.072,end-.004,t);
      const pole=across.clone().multiplyScalar(-play.side*.675).addScaledVector(up,-.65);
      const aim=stock.at.clone().lerp(grab,extend);
      const bend=pose[j+1].at.clone().sub(root).normalize().lerp(pole,extend);
      const wrist=reach(pose,j,root,aim,bend,armLength,foreLength,across);
      const finger=v(0,-1).applyQuaternion(stock.rotation).lerp(fingers,extend).normalize();
      const palm=v(0,0,1).applyQuaternion(stock.rotation).lerp(normal,extend).normalize();
      grip(pose,j,wrist,finger,palm,.1,.56,secured&&extend>.8?{center:goal,radius:gameBallRadius/u}:undefined);
      if(secured){
        f.contact=true;
        f.ball.copy(ball).multiplyScalar(1/u);
        closed=s.live;last=pose;hand=play.side;
        pocket.copy(ball).sub(world(f,Joint.Hip,u));
      }
      return;
    }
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
    if(lob&&secured&&Math.abs(after)<.008){
      for(const p of s.players){
        if(p.team===s.players[slot].team)continue;
        const other=actors[p.index];
        if(!other.frame)continue;
        const gap=world(other.frame,Joint.Chest,other.b.unit).sub(centre).setY(0);
        if(gap.length()>.765)continue;
        const side=gap.dot(across)*play.side,front=gap.dot(forward);
        if(side>.41&&front>-.24)carry=-play.side;
        if(front>.33&&Math.abs(side)<.26){
          guard=true;
          outside.copy(forward).multiplyScalar(.608).addScaledVector(across,play.side*.20);
          clearance.copy(forward).multiplyScalar(.232);
        }
      }
    }
    const spin=carry*1.68*taper(.018,.284,after)*(lob?unwind(after):1);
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
      ball.y+=(lob?.79:.34)*fraction*(1-fraction);
      if(lob)ball.addScaledVector(around,Math.sin(Math.PI*fraction));
    }else{
      const point=centre.clone().addScaledVector(forward,mix(.58,.472,brace))
        .addScaledVector(across,carry*(.03+.122*brace));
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
      const start=initial[side===1?1:0];
      const goal=root.clone().add(start).lerp(target,offer);
      if(lob&&play.kind==='catch'&&offer<1){
        // An arm rising from behind the chest must arc around the shoulder.
        const line=target.clone().sub(root).sub(start);
        const middle=clamp(-line.dot(start)/Math.max(1e-6,line.lengthSq()));
        const near=start.clone().addScaledVector(line,middle).length();
        const bow=forward.clone().addScaledVector(across,side*.33);
        line.normalize();
        bow.addScaledVector(line,-line.dot(bow)).normalize();
        goal.addScaledVector(bow,Math.max(0,12-near)*4*offer*(1-offer));
      }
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
