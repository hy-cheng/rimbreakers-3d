import { Quaternion, type Vector3 } from 'three';
import { EWebAction as A, PlayPhase as P, type MatchState } from '../../../sim/types';
import { Joint, armJoint, armLength, foreLength, clamp, mix, v } from '../../toon/mesh';
import { grip, reach } from '../../toon/rig';
import { sides, type Body, type Side } from '../../toon/roster';
import { soleHeight } from '../../toon/shoes';
import { gameBallRadius } from '../size';
import type { Frame } from '../performance';
import { type Actor, type Shoe, step, horizontal, wrap, world, local, fresh, shoes, legs, reachPocket } from './dunkPose';
import { openGuide } from './dunkFlight';

// Carry the ball and upper body through the wind-up and the turn.
// Wind the ball inside the elbow line so the turns come from the whole
// body. The hands open toward the rail once the shoulders have uncoiled.
function windUp(b:Body,f:Frame,ball:Vector3,axis:Vector3,hip:Vector3,age:number,u:number){
  const hold=step(.013,.152,age)*(1-step(.682,.897,u));
  if(!hold||!f.contact)return;
  const lateral=v(axis.z,0,-axis.x);
  const tight=step(.017,.29,u)*(1-step(.44,.708,u));
  const up=step(.43,.76,u);
  const target=hip.clone().addScaledVector(axis,b.height*(.243-.074*tight+.025*up));
  target.y+=b.height*(.234-.014*tight+.145*up);
  ball.lerp(target,hold);
  const center=local(ball,f,b),radius=gameBallRadius/b.unit;
  for(const side of sides){
    const j=armJoint(side),root=f.pose[j].at,wrist=f.pose[j+2],last=wrist.rotation.clone();
    const normal=lateral.clone().multiplyScalar(-side).addScaledVector(axis,.42).normalize();
    const fingers=axis.clone().addScaledVector(normal,.56).setY(.45+up*.24).normalize();
    const goal=local(target,f,b).addScaledVector(normal,-radius-.7).addScaledVector(fingers,-4.5);
    const elbow=lateral.clone().multiplyScalar(side*.41).addScaledVector(axis,-.57).setY(-.91);
    const pole=f.pose[j+1].at.clone().sub(root).normalize().lerp(elbow,hold);
    const aim=wrist.at.clone().lerp(goal,hold);
    const to=reach(f.pose,j,root,aim,pole,armLength,foreLength,lateral);
    grip(f.pose,j,to,v(0,-1).applyQuaternion(last).lerp(fingers,hold),
      v(0,0,1).applyQuaternion(last).lerp(normal,hold),.20,.55,{center,radius});
  }
}

export function createShowFinish(){
  type Entry={slot:number;from:Vector3;axis:Vector3;rim:Vector3;post:number;feet:Shoe[];
    start:number;guide?:Side;release?:number;shield?:Side;dunks:number;route:Vector3;cup:number;
    seat?:{post:number;foot:Shoe;start:number}};
  let entry:Entry|undefined;
  function reset(){entry=undefined;}
  function apply(s:MatchState,actors:Actor[],ball:Vector3){
    if(entry&&s.phase===P.Inbound&&s.actor===entry.slot&&s.players[entry.slot]?.dunks>entry.dunks){
      const p=s.players[entry.slot],{b,frame:f}=actors[entry.slot];
      if(!f||s.stop||p.down||p.stun||p.actionAge>.689&&p.actionId!==A.UltimateExec)return reset();
      const after=s.live-(entry.release??=s.live);
      if(entry.guide&&after<.215){
        f.pose=fresh(f.pose);
        openGuide(entry,b,f,ball,1,1+after,after);
      }
      if(p.actionId===A.CelebratePoster||p.actionId===A.CelebrateScore){
        const feet=shoes(b,f),post=feet[0].lift<feet[1].lift?0:1;
        if(!entry.seat&&feet[post].lift<.075)entry.seat={post,foot:feet[post],start:s.live};
        if(entry.seat){
          const seat=entry.seat,age=s.live-seat.start;
          const foot=feet[seat.post],lock=1-step(.042,.179,age);
          f.pose=fresh(f.pose);
          const bend=(.022+.073*step(0,.076,age))*(1-step(.082,.216,age));
          for(const h of f.pose)h.at.y-=bend*b.height/(2*b.unit);
          foot.at.lerp(seat.foot.at,lock);
          foot.pitch=mix(foot.pitch,seat.foot.pitch,lock);
          foot.yaw+=wrap(seat.foot.yaw-foot.yaw)*lock;
          foot.at.y=soleHeight(foot.pitch)*b.unit+foot.lift*step(.026,.116,age);
          legs(b,f,feet);
        }
      }
      return;
    }
    const spin=s.dunkClip==='Tornado',take=s.dunkTakeoff??0;
    if(s.phase!==P.Dunk||!s.ultimate||s.oop||s.stop||s.rimHit||s.blocked||
       !(spin||s.dunkClip==='ShootingStar')||take<.12)return reset();
    const player=s.players[s.owner],actor=actors[s.owner];
    if(!player||!actor?.frame||player.down||player.stun||player.actionId!==A.UltimateExec)return reset();
    const {b,frame:f}=actor;
    const age=s.playElapsed??player.actionAge,duration=s.playDuration??player.actionSpan;
    const lift=age-take,u=clamp(lift/Math.max(.12,duration-take));
    const base=world(f.pose[0].at,f,b);
    if(!entry&&age<.05){
      const rim=v((player.team?-1:1)*(s.courtLen/2-s.rimInset),0,0);
      const axis=rim.clone().sub(base).setY(0).normalize(),feet=shoes(b,f);
      const load=(i:number)=>feet[i].at.clone().sub(base).dot(axis)-1.25*feet[i].lift;
      const first=load(1)>load(0)?1:0;
      const route=v(),across=v(axis.z,0,-axis.x);
      let pressure=0,cup=0;
      // Reserve the open shoulder at the actual gather. Keep this side
      // through the whole wind-up even when the defender subsequently turns.
      for(const rival of s.players){
        const other=actors[rival.index];
        if(rival.team===player.team||rival.down||!other.frame)continue;
        const delta=world(other.frame.pose[Joint.Head].at,other.frame,other.b).sub(base).setY(0);
        if(!spin&&delta.dot(axis)<-.14)continue;
        const side=delta.dot(across),near=1-step(spin?1.15:.85,spin?1.83:1.64,delta.length());
        if(near>pressure){
          pressure=near;
          const front=delta.dot(axis);
          cup=spin?step(.09,.33,front)*(1-step(.81,1.13,front))*(1-step(.21,.52,Math.abs(side))):0;
          route.copy(across).multiplyScalar((side<0?1:-1)*near*(spin?.345:.385));
        }
      }
      entry={slot:player.index,from:base.clone(),axis,rim,post:spin?first:1-first,feet,start:s.live,dunks:player.dunks,route,cup};
    }
    if(!entry||entry.slot!==s.owner)return;
    const {axis,rim,post,from}=entry;
    const lateral=v(axis.z,0,-axis.x);
    const size=b.height/2,hip=base.clone();
    const ground=clamp(age/take);
    const sink=step(0,.48,ground)*(1-step(.55,1,ground));
    const air=clamp((s.live-entry.start-take)/Math.max(.26,duration-take));
    const beat=mix(u,air,spin?0:.53);
    const follow=step(.43,.985,beat);
    const uturn=clamp(u/.876);
    // Accelerate into two complete rotations, with a short unwind into
    // the known finishing side. The final grip is the original rim pose.
    const turn=spin?sides[post]*Math.PI*4*
      (uturn<.14?uturn*uturn/.28:uturn>.86?.86-(1-uturn)**2/.28:uturn-.07)/.86:0;
    const weight=1-step(.705,.969,u);
    const room=horizontal(rim,from)-.47;
    const progress=age/duration;
    const travel=room*progress+Math.min(.135,room*.12)*step(0,.16,progress)*(1-step(.32,.8,progress));
    hip.addScaledVector(axis,weight*(travel-base.clone().sub(from).dot(axis)));
    const guard=step(.014,.283,age)*(1-step(spin?.721:.116,spin?.928:.467,u));
    hip.addScaledVector(entry.route,guard);
    const finish=clamp((ground-.64)/.36);
    const groundHeight=from.y+size*(-.114*step(0,.48,ground)+.132*finish*finish);
    hip.y=mix(base.y,groundHeight+player.z,1-step(-.002,.16,lift));
    const tilt=new Quaternion().setFromAxisAngle(lateral,.23*sink);
    f.pose=fresh(f.pose);
    const root=f.pose[0].at.clone(),target=local(hip,f,b);
    for(const joint of f.pose){
      joint.at.sub(root).applyQuaternion(tilt).add(target);
      joint.rotation.premultiply(tilt);
    }
    if(f.contact)ball.sub(base).applyQuaternion(tilt).add(hip);
    openGuide(entry,b,f,ball,(u-(spin?.61:.03))*1.15,beat,-1);
    if(spin)windUp(b,f,ball,axis,hip,age,u);
    else if(f.contact&&u>.15&&u<.81){
      const before=ball.clone();
      reachPocket(b,f,ball);
      ball.lerp(before,1-.85*step(.15,.29,u)*(1-step(.65,.81,u)));
    }
    if(f.contact&&age>.01&&u<.89){
      // Roll up the outside shoulder rather than through the forehead.
      // In a crowd, moving outboard leaves room for the opposing chest.
      const head=world(f.pose[Joint.Head].at,f,b);
      const rel=ball.clone().sub(head);
      const d=gameBallRadius+.104*b.height;
      if(rel.lengthSq()<d*d){
        entry.shield??=ball.clone().sub(hip).dot(lateral)>0?1:-1;
        const out=spin?axis:entry.route.lengthSq()>.04?axis.clone().add(entry.route).normalize():
          lateral.clone().multiplyScalar(entry.shield).addScaledVector(axis,.19).normalize();
        const depth=rel.dot(out),clear=Math.sqrt(Math.max(0,d*d-rel.lengthSq()+depth*depth))-depth;
        const shift=out.clone().multiplyScalar(Math.min(.225,clear));
        ball.add(shift);
        const center=local(ball,f,b),radius=gameBallRadius/b.unit;
        for(const side of sides){
          const j=armJoint(side),root=f.pose[j].at,hand=f.pose[j+2];
          if(horizontal(world(hand.at,f,b),ball)>.55)continue;
          const q=hand.rotation.clone(),pole=f.pose[j+1].at.clone().sub(root).normalize();
          const to=hand.at.clone().addScaledVector(shift,1/b.unit);
          const wrist=reach(f.pose,j,root,to,pole,armLength,foreLength,lateral);
          grip(f.pose,j,wrist,v(0,-1).applyQuaternion(q),v(0,0,1).applyQuaternion(q),.20,.55,{center,radius});
        }
      }
    }
    // When the defender is directly in the pocket the lowering ball
    // travels outside that shoulder. Bring the cup back in before turning.
    const sweep=entry.cup*step(-.016,.066,age)*(1-step(.117,.302,age));
    if(sweep&&f.contact){
      const shift=entry.route.clone().multiplyScalar(.762*sweep);
      ball.add(shift);
      const center=local(ball,f,b),radius=gameBallRadius/b.unit;
      for(const side of sides){
        const j=armJoint(side),root=f.pose[j].at,hand=f.pose[j+2];
        const q=hand.rotation.clone(),pole=f.pose[j+1].at.clone().sub(root);
        const to=hand.at.clone().addScaledVector(shift,1/b.unit);
        const wrist=reach(f.pose,j,root,to,pole,armLength,foreLength,lateral);
        grip(f.pose,j,wrist,v(0,-1).applyQuaternion(q),v(0,0,1).applyQuaternion(q),.20,.55,{center,radius});
      }
    }
    const feet=shoes(b,f),turnOut=step(.74,1,u);
    const heading=Math.atan2(axis.x,axis.z);
    for(const [i,foot]of feet.entries()){
      const free=i!==post,side=sides[i],old=entry.feet[i];
      const drive=free?step(spin?.036:.473,.963,ground):step(-.006,.17,lift);
      const close=spin?step(.04,.32,u)*(1-step(.51,.824,u)):0;
      const along=free?mix(.219,-.124,follow)-.212*close:mix(-.415,-.221,follow)+.237*close;
      const low=free?mix(.48,.81,follow)-.086*close:mix(.792,.601,follow)-.32*close;
      const goal=hip.clone().addScaledVector(axis,size*along)
        .addScaledVector(lateral,side*(b.hip*b.unit+size*(.037-.054*close)));
      goal.y-=low*size;
      const load=old.at.clone();
      const stride=spin||free?0:step(.021,.504,ground);
      if(stride){
        const seat=from.clone().addScaledVector(axis,.457*size)
          .addScaledVector(lateral,side*(b.hip*b.unit+.034*size)).addScaledVector(entry.route,.79);
        load.lerp(seat,stride);
      }
      const toe=free?0:step(.70,1,ground);
      load.addScaledVector(axis,.075*size*toe);
      const pitch=old.pitch*(1-step(0,.28,ground))+.44*toe;
      load.y=soleHeight(pitch)*b.unit+old.lift*(1-step(0,.21,ground))+.121*size*Math.sin(Math.PI*stride);
      if(lift>0)load.y+=player.z;
      if(free&&drive<1)load.y+=.072*size*Math.sin(drive*Math.PI);
      const at=load.lerp(goal,drive);
      const yaw=old.yaw+wrap(heading+side*.072-old.yaw)*drive;
      foot.at.lerp(at,1-turnOut);
      foot.yaw+=wrap(yaw-foot.yaw)*(1-turnOut);
      foot.pitch=mix(mix(pitch,free?.38+.39*close:.79,drive),foot.pitch,turnOut);
      foot.at.y=Math.max(foot.at.y,soleHeight(foot.pitch)*b.unit);
    }
    legs(b,f,feet);
    if(turn){
      const q=new Quaternion().setFromAxisAngle(v(0,1,0),turn);
      for(const joint of f.pose){
        joint.at.sub(target).applyQuaternion(q).add(target);
        joint.rotation.premultiply(q);
      }
      if(f.contact)ball.sub(hip).applyQuaternion(q).add(hip);
    }
  }
  return {apply,reset};
}
