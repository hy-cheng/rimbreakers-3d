import { Quaternion, type Vector3 } from 'three';
import { EWebAction as A, PlayPhase as P, type MatchState, type PlayerState } from '../../../sim/types';
import { Joint, ankleY, armJoint, armLength, foreLength, clamp, hipY, kneeY, legJoint, mix, smooth, v } from '../../toon/mesh';
import { grip, reach, type Pose } from '../../toon/rig';
import { sides, type Body, type Side } from '../../toon/roster';
import { soleHeight } from '../../toon/shoes';
import { gameBallRadius } from '../size';
import { rimHeight, rimRadius } from '../../3d/rimPull';
import type { Frame } from '../performance';
import { breakaway } from './powerVariants';
import { type Actor, step, world, local, fresh, shoes, legs } from './dunkPose';

// Preserve the loaded arm through the power gather, a swat or a pass out of the jump.
// A paired power move can still be at the low outside hip when a
// defender leaves the floor. Let the gather turn up in response to
// that jump, including when the attacker subsequently gets through.
export function createPowerGather(){
  type Empty={side:Side;wrist:Vector3;elbow:Vector3;q:Quaternion};
  type Attack={slot:number;serial:number;began:number;from:Vector3;side:Side;two:boolean;
    wind:boolean;low:boolean;hands:Empty[];lost?:number;
    entry:number; span:number; late:number; brace:number};
  let lift:Attack|undefined;
  function extend(b:Body,f:Frame,weight:number){
    // Finish the knee and torso load on the last shoe. The reaching
    // shoulder comes over the waist before either hand goes overhead.
    const pose=f.pose,feet=shoes(b,f),root=pose[0].at;
    const up=pose[Joint.Head].at.clone().sub(root).normalize();
    const straight=new Quaternion().setFromUnitVectors(up,v(0,1,0));
    const q=new Quaternion().slerp(straight,.96*weight);
    for(let i=1;i<pose.length;i++){
      if(i>=Joint.RThigh&&i<=Joint.RFoot||i>=Joint.LThigh&&i<=Joint.LFoot)continue;
      pose[i].at.sub(root).applyQuaternion(q).add(root);
      pose[i].rotation.premultiply(q);
    }
    for(const joint of pose)joint.at.y+=.109*weight/b.unit;
    for(const foot of feet){
      const heel=step(.031,.136,foot.lift);
      const tilt=(1-heel)*.30*weight;
      const old=soleHeight(foot.pitch);
      foot.pitch+=tilt;
      foot.at.y+=(soleHeight(foot.pitch)-old)*b.unit+.083*weight*heel;
    }
    legs(b,f,feet);
  }
  // Roll the upper chest back under an early contest. Keep both
  // feet and the direction of the reaching hands during the peel.
  function brace(p:PlayerState,b:Body,f:Frame,weight:number){
    if(weight<=0)return;
    const feet=shoes(b,f),pose=f.pose,root=pose[0].at;
    const back=v(-.297*p.faceX,1,-.297*p.faceY).normalize();
    const rotation=new Quaternion().setFromUnitVectors(v(0,1),back);
    const q=new Quaternion().slerp(rotation,weight);
    for(let i=1;i<pose.length;i++){
      if(i>=Joint.RThigh&&i<=Joint.RFoot||i>=Joint.LThigh&&i<=Joint.LFoot)continue;
      pose[i].at.sub(root).applyQuaternion(q).add(root);
      pose[i].rotation.premultiply(q);
    }
    for(const joint of pose)joint.at.y-=.038*weight/b.unit;
    legs(b,f,feet);
  }
  function reset(){lift=undefined;}
  function apply(s:MatchState,actors:Actor[],ball:Vector3){
    const p=s.players[s.owner],a=p?.actionId;
    if(s.stop||s.rimHit||(s.ultimate&&!breakaway(s,p))||s.oop||s.sky)return reset();
    if(s.phase===P.Loose&&s.blocked&&lift){
      const actor=actors[lift.slot],f=actor?.frame,player=s.players[lift.slot];
      if(!f||f.contact||player.down||player.stun)return reset();
      lift.lost??=s.live;
      const elapsed=s.live-lift.lost;
      if(elapsed>.205)return reset();
      const u=step(-.008,.205,elapsed);
      const swing=Math.sin(Math.PI*u);
      const pose=f.pose=fresh(f.pose);
      if(lift.low)extend(actor.b,f,step(.015,.117,s.live-lift.began)*(1-step(0,.172,elapsed)));
      brace(player,actor.b,f,lift.brace*step(-.015,.064,s.live-lift.began+.027*lift.entry)*(1-step(.063,.201,elapsed)));
      const lat=v(1,0,0).applyQuaternion(pose[Joint.Chest].rotation).setY(0).normalize();
      for(const h of lift.hands){
        const j=armJoint(h.side),root=pose[j].at,hand=pose[j+2];
        const end=h.wrist.clone().add(root).lerp(hand.at,u)
          .addScaledVector(lat,h.side*(1.1+6*swing)*(1-u));
        const pole=h.elbow.clone().lerp(pose[j+1].at.clone().sub(root),u);
        const q=h.q.clone().slerp(hand.rotation,u);
        const wrist=reach(pose,j,root,end,pole,armLength,foreLength,lat);
        grip(pose,j,wrist,v(0,-1).applyQuaternion(q),v(0,0,1).applyQuaternion(q),.13,.59);
      }
      return;
    }
    if(!p||s.phase!==P.Dunk||s.blocked||!s.dunkClip?.startsWith('Power_')||
       (a!==A.Dunk_TwoHand&&a!==A.Dunk_OneHand&&a!==A.Dunk_Windmill))return reset();
    const {b,frame:f}=actors[s.owner];
    if(!f?.contact)return reset();
    const rise=(s.playElapsed??p.actionAge)-(s.dunkTakeoff??0);
    if(rise>.294)return reset();
    const hip=world(f.pose[0].at,f,b);
    if(lift?.slot!==p.index||lift.serial!==p.actionSerial){
      lift=undefined;
      // A defender arriving after the low pocket has begun to rise is
      // playing the flight. Keep that carry available for a real outlet.
      const drop=s.dunkClip==='Power_Drop_Step';
      if(rise>(drop?-.032:.092))return;
      const guard=s.players.find(q=>q.team!==p.team&&q.actionId===A.Block&&
        q.actionPartner===p.index&&q.z>.01&&Math.hypot(q.x-p.x,q.y-p.y)<1.70);
      if(!guard)return;
      const late=drop?step(-.10,-.059,rise):0;
      const entry=drop?step(.025,.086,guard.actionAge):0;
      const d=(side:Side)=>world(f.pose[armJoint(side)+2].at,f,b).distanceToSquared(ball);
      lift={slot:p.index,serial:p.actionSerial,began:s.live,from:ball.clone().sub(hip),
        side:d(1)<d(-1)?1:-1,two:a===A.Dunk_TwoHand,wind:a===A.Dunk_Windmill,
        low:ball.y-hip.y<.625,hands:[],late,entry,span:1-.36*late,brace:drop?step(.150,.248,-rise):0};
    }
    const {two,wind,low}=lift;
    const age=s.live-lift.began+.027*lift.entry;
    const release=step(.101,.294,rise);
    const u=clamp((age+.011)/((low?.114:.089)*lift.span));
    const meet=step(-.009,.04,age)*(1-release);
    const pose=f.pose=fresh(f.pose);
    if(low)extend(b,f,step(.015,.117*lift.span,age)*(1-release));
    const lat=v(1,0,0).applyQuaternion(pose[Joint.Chest].rotation).setY(0).normalize();
    const forward=v(-lat.z,0,lat.x);
    const face=world(pose[Joint.Head].at,f,b);
    const r=gameBallRadius/b.unit;
    const level=world(pose[armJoint(lift.side)].at,f,b);
    const opposite=world(pose[armJoint(lift.side===1?-1:1)].at,f,b);
    if(two)level.lerp(opposite,.5);
    const target=level.clone().addScaledVector(forward,low?-.014:.084);
    target.y=Math.min(level.y+(armLength+foreLength)*b.unit+(low?.180:.136),s.ballZ-.015+.062*lift.late+.49*lift.entry);
    const lead=lift.from.clone().add(hip);
    if(wind)lead.y=Math.max(lead.y,ball.y);
    const next=lead.lerp(target,1-(1-u)**1.56);
    // Finish the outside turn before bringing the ball over the face.
    const ray=next.clone().sub(face);
    const height=ray.y;
    ray.y=0;
    const gap=.355-.43*height*height/.355-ray.length();
    if(gap>0&&Math.abs(height)<.44){
      const out=two?forward:lat.clone().multiplyScalar(lift.side);
      ray.lerp(out,.35).normalize();
      next.addScaledVector(ray,gap*(1-step(.27,.44,Math.abs(height))));
    }
    ball.lerp(next,1-release);
    brace(p,b,f,lift.brace*step(-.015,.064,age)*(1-step(.076,.189,age)));
    const center=local(ball,f,b);
    lift.hands=[];
    for(const side of sides){
      if(!two&&side!==lift.side)continue;
      const j=armJoint(side),root=pose[j].at,hand=pose[j+2];
      const across=lat.clone().multiplyScalar(side);
      const aim=center.clone().sub(root).normalize();
      const normal=aim.clone().addScaledVector(across,two?-.91:-.22).normalize();
      const fingers=forward.clone().addScaledVector(across,.32);
      fingers.addScaledVector(normal,-normal.dot(fingers)).normalize();
      const point=center.clone().addScaledVector(normal,-r-1.02).addScaledVector(fingers,-3.74);
      const pole=pose[j+1].at.clone().sub(root).normalize();
      pole.lerp(across.clone().addScaledVector(forward,.48).setY(-.38),meet);
      const q=hand.rotation.clone();
      const place=point.lerp(hand.at,1-meet);
      const wrist=reach(pose,j,root,place,pole,armLength,foreLength,lat);
      fingers.lerp(v(0,-1).applyQuaternion(q),1-meet);
      normal.lerp(v(0,0,1).applyQuaternion(q),1-meet);
      grip(pose,j,wrist,fingers,normal,.18,.72,{center,radius:r});
      lift.hands.push({side,wrist:wrist.clone().sub(root),elbow:pose[j+1].at.clone().sub(root),q:hand.rotation.clone()});
    }
  }
  return {apply,reset};
}

// A real airborne pass exits the power track while the jump is still in
// progress. Carry the last velocity through that turn. Give the high
// outlet room to clear the front lip before joining the outgoing pass.
export function createPowerOutlet(){
  type Flight={slot:number;serial:number;live:number;pose:Pose;hip:Vector3;ball:Vector3;
    speed:Vector3;push:Vector3;pass?:number;gap?:Vector3;
    send?:{ball:Vector3;hands:{at:Vector3;q:Quaternion}[];lane?:Vector3;start?:number}};
  let flight:Flight|undefined;
  let landing:{slot:number;serial:number;start?:number}|undefined;
  function reset(){flight=undefined;landing=undefined;}
  function apply(s:MatchState,actors:Actor[],ball:Vector3){
    if(s.stop||s.rimHit||s.blocked||s.ultimate||s.oop||s.sky)return reset();
    if(landing){
      const recipient=actors[landing.slot],player=s.players[landing.slot],frame=recipient?.frame;
      const follow=player?.actionId===A.JumpPass&&player.actionSerial===landing.serial;
      const leaving=landing.start!==undefined&&player&&player.actionId<=A.Run&&!player.z;
      if(!frame||frame.contact||!player||player.down||player.stun||(!follow&&!leaving))landing=undefined;
      else if(player.z<=.001){
        // Let both knees receive the fall. The opposite shoe and the
        // first step into the next action retain their actual timings.
        landing.start??=s.live;
        const t=s.live-landing.start;
        if(t>=.213)landing=undefined;
        else{
          const b=recipient.b,feet=shoes(b,frame);
          const sink=.054*b.height*(1-(1-clamp(t/.085))**2.4)*(1-step(.067,.213,t));
          frame.pose=fresh(frame.pose);
          for(const joint of frame.pose)joint.at.y-=sink/b.unit;
          legs(b,frame,feet);
        }
        flight=undefined;
        return;
      }
    }
    const p=s.players[s.owner],a=actors[s.owner],f=a?.frame;
    if(!p||!f||p.down||p.stun||p.z<=.01){flight=undefined;return;}
    const b=a.b;
    if(s.phase===P.Dunk&&p.actionId===A.Dunk_TwoHand&&
       s.dunkClip?.startsWith('Power_')&&f.contact){
      const hip=world(f.pose[0].at,f,b),speed=v(),push=v();
      if(flight?.slot===p.index&&flight.serial===p.actionSerial&&s.live>flight.live){
        const dt=s.live-flight.live;
        speed.copy(hip).sub(flight.hip).divideScalar(dt).clampLength(0,8);
        push.copy(ball).sub(flight.ball).divideScalar(dt).clampLength(0,10);
      }
      flight={slot:p.index,serial:p.actionSerial,live:s.live,pose:fresh(f.pose),hip,
        ball:ball.clone(),speed,push};
      return;
    }
    if(!flight||flight.slot!==p.index||p.actionId!==A.JumpPass||
       (s.phase!==P.Carry&&s.phase!==P.Pass)){flight=undefined;return;}
    if(s.phase===P.Pass)landing??={slot:p.index,serial:p.actionSerial};
    const age=s.live-flight.live;
    const lift=step(.3,4,flight.speed.y),duration=mix(.349,.182,lift);
    if(age>=duration||age<0){flight=undefined;return;}
    flight.pass??=p.actionSerial;
    if(flight.pass!==p.actionSerial)return reset();
    const live=world(f.pose[0].at,f,b);
    const gap=flight.gap??=flight.hip.clone().sub(live);
    const start=flight.pose,raw=f.pose,pose=f.pose=fresh(raw),liveRoot=raw[0].at;
    const t=clamp(age/.154),u=age/duration;
    const shift=gap.clone().setY(0).multiplyScalar(1-smooth(t))
      .addScaledVector(flight.speed,age*(1-t)**2);
    // A player who has already crested cannot gain another half metre
    // when the native flight proxy resumes on the jump pass.
    const climb=gap.y*(1-smooth(u))+(flight.speed.y+.83)*age*(1-u)**2;
    const fall=flight.hip.y+Math.min(.32,flight.speed.y)*age-1.47*age*age-live.y;
    const bend=.122;
    const down=fall<=-bend?fall:fall>=bend?0:-((bend-fall)**2)/(4*bend);
    shift.y=mix(down*(1-step(.86,1,u)),climb,lift);
    const root=liveRoot.clone().addScaledVector(shift,1/b.unit);
    const from=flight.ball.clone().sub(flight.hip).divideScalar(b.unit);
    const line=local(ball,f,b);
    const turn=1-step(0,.147,age);
    if(s.phase===P.Carry&&f.contact){
      const path=flight.ball.clone().addScaledVector(flight.push,age*(1-step(0,.087,age)));
      ball.lerp(path,1-step(0,.084,age));
      const other=s.players[p.actionPartner];
      if(other){
        const line=v(other.x-p.x,0,other.y-p.y).normalize();
        ball.addScaledVector(line,.14*step(.018,.084,age));
      }
    }
    // Stay outside the rail when a high finish becomes a pass. Keep the
    // original line from the opening to the cup while the arms turn, then
    // let the ball continue on its true lane once it clears the net.
    const rim=(p.team?-1:1)*(s.courtLen/2-s.rimInset);
    const out=v(flight.ball.x-rim,0,flight.ball.z),span=out.length();
    const high=1-step(.33,.54,Math.abs(flight.ball.y-rimHeight));
    const near=high*step(.05,.22,span)*(1-step(.54,.86,span));
    out.normalize();
    const outside=(p:Vector3)=>(p.x-rim)*out.x+p.z*out.z;
    if(near&&age<.166){
      const clearance=Math.min(.38,Math.max(0,rimRadius+gameBallRadius+.112-outside(ball)));
      const hold=step(0,.051,age)*(1-step(.1,.166,age));
      ball.addScaledVector(out,clearance*hold*near);
    }
    const center=local(ball,f,b);
    for(let i=0;i<pose.length;i++){
      const joint=pose[i];
      joint.at.sub(liveRoot).lerp(start[i].at.clone().sub(start[0].at),turn).add(root);
      joint.rotation.slerp(start[i].rotation,turn);
    }
    const held=s.phase===P.Carry&&f.contact,r=gameBallRadius/b.unit;
    const send=!held&&s.phase===P.Pass?flight.send:undefined;
    if(send&&!send.lane){
      // Read the direction at the actual release. Keep pushing into
      // that lane while the ball gets clear, then relax the guide.
      send.lane=ball.clone().sub(send.ball).normalize();
      send.start=s.live;
    }
    const since=send?.start===undefined?1:s.live-send.start;
    const follow=1-step(.013,.084,since);
    const clear=near*step(0,.063,age)*(1-step(.239,.351,age))*(1-step(.88,1,u));
    if(!turn&&!follow&&!clear)return;
    const lat=v(1,0,0).applyQuaternion(pose[Joint.Chest].rotation).normalize();
    for(const [i,side] of sides.entries()){
      const leg=legJoint(side),thigh=pose[leg].at;
      const knee=pose[leg+1].at.clone().sub(thigh);
      const shoe=pose[leg+2].at.clone();
      pose[leg+2].at.copy(reach(pose,leg,thigh,shoe,knee,hipY-kneeY,kneeY-ankleY,lat));
      const j=armJoint(side),arm=pose[j].at;
      const pole=pose[j+1].at.clone().sub(arm);
      const q=pose[j+2].rotation,aim=pose[j+2].at.clone();
      if(held){
        const carried=start[j+2].at.clone().sub(start[0].at).sub(from);
        const offset=raw[j+2].at.clone().sub(line);
        offset.lerp(carried,1-step(.015,.08,age)).setLength(r+2.21);
        aim.copy(center).add(offset);
      }else if(send?.lane&&follow>0){
        const hand=send.hands[i],exit=step(0,.039,since);
        const push=hand.at.clone().addScaledVector(send.lane,.106+.062*exit)
          .addScaledVector(lat,side*(.017+.048*exit));
        aim.lerp(local(push,f,b),follow);
        q.slerp(hand.q,.71*follow);
      }
      if(clear){
        const shoulder=world(arm,f,b);
        const inside=clear*(1-step(.29,.46,outside(shoulder)));
        if(inside){
          const back=v(-out.z,0,out.x);
          if(back.x*(flight.hip.x-rim)+back.z*flight.hip.z<0)back.negate();
          const extend=step(.038,.128,age);
          const elbow=out.clone().multiplyScalar(mix(.034,.26,extend))
            .addScaledVector(back,mix(-.23,.15,extend)).setY(-.21);
          pole.lerp(elbow.divideScalar(b.unit),inside);
          if(send){
            const wrist=world(aim,f,b);
            const sweep=step(.011,.151,since);
            const hand=send.hands[i].at;
            const down=hand.y-.09-.58*sweep;
            wrist.addScaledVector(out,Math.max(0,.363-outside(wrist))*inside);
            wrist.y-=Math.max(0,wrist.y-down)*inside;
            const depth=(wrist.x-rim)*back.x+wrist.z*back.z;
            wrist.addScaledVector(back,Math.max(0,.072-depth)*inside*step(.012,.093,since));
            aim.copy(local(wrist,f,b));
          }
        }
      }
      const normal=center.clone().sub(aim).normalize();
      const fingers=v(0,-1).applyQuaternion(q);
      const cup=held?1:1-step(r+2,r+6,center.distanceTo(aim));
      fingers.addScaledVector(normal,-cup*fingers.dot(normal)).normalize();
      normal.lerp(v(0,0,1).applyQuaternion(q),1-cup).normalize();
      if(!held&&cup>0)aim.addScaledVector(normal,-Math.max(0,r+2.6-aim.distanceTo(center)));
      const wrist=reach(pose,j,arm,aim,pole,armLength,foreLength,lat);
      grip(pose,j,wrist,fingers,normal,.12,.64,{center,radius:r});
    }
    if(held)flight.send={ball:ball.clone(),hands:sides.map(side=>{
      const hand=pose[armJoint(side)+2];
      return {at:world(hand.at,f,b),q:hand.rotation.clone()};
    })};
  }
  return {apply,reset};
}
