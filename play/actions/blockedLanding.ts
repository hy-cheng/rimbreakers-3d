import {Quaternion,type Vector3} from 'three';
import {EWebAction as A,PlayPhase as P,type MatchState} from '../../../../src/sim/types';
import {Joint,ankleY,armJoint,armLength,clamp,digitIndex,foreLength,hipY,kneeY,legJoint,mix,smooth,v} from '../../../../src/render/toon/mesh';
import {chain,grip,reach,rest,torso,yawPitch,type Pose} from '../../../../src/render/toon/rig';
import {sides,type Body,type Side} from '../../../../src/render/toon/roster';
import {soleHeight} from '../../../../src/render/toon/shoes';

import {gameBallRadius} from "../size";
type Frame={ball:Vector3;pose:Pose;origin:Vector3;contact:boolean;guided:boolean};
type Actor<T extends Frame>={b:Body;frame?:T};

function tread(q:Quaternion){
  const toe=v(0,0,1).applyQuaternion(q).y,up=v(0,1).applyQuaternion(q).y;
  return soleHeight(Math.atan2(-toe,up))*Math.hypot(toe,up);
}

function turn(a:Vector3,b:Vector3,t:number){
  const q=new Quaternion().setFromUnitVectors(a.normalize(),b.normalize());
  return a.applyQuaternion(new Quaternion().slerp(q,t));
}

// Follow the empty hand around the moving opponent's knee, shin and shoe.
// Rotate the complete chain about its shoulder to preserve the palm pose.
function clearLegs<T extends Frame>(pose:Pose,origin:Vector3,u:number,other:Actor<T>|undefined,angles:number[],dt:number){
  const far=other?.frame;
  if(!far||!other)return;
  const world=(p:Vector3)=>p.clone().add(origin).multiplyScalar(u);
  const threat=(p:Vector3)=>p.clone().add(far.origin).multiplyScalar(other.b.unit);
  const legs=sides.flatMap(side=>{
    const j=legJoint(side),foot=far.pose[j+2];
    const top=threat(far.pose[j].at),knee=threat(far.pose[j+1].at),ankle=threat(foot.at);
    const toe=threat(v(0,-2,8.7).applyQuaternion(foot.rotation).add(foot.at));
    return [[top,knee,.192],[knee,ankle,.174],[ankle,toe,.174]] as const;
  }).map(([start,end,r])=>{const axis=end.clone().sub(start);return {start,axis,r,span:axis.lengthSq()};});
  const to=threat(far.pose[0].at).sub(world(pose[0].at)).setY(0).normalize();
  for(const side of sides){
    const j=armJoint(side),n=side===1?1:0,prior=angles[n];
    const pivot=pose[j].at.clone(),root=world(pivot);
    const elbow=world(pose[j+1].at).sub(root),wrist=world(pose[j+2].at).sub(root),palm=world(pose[j+3].at).sub(root);
    const points=[elbow,elbow.clone().lerp(wrist,.5),wrist,palm,wrist.clone().lerp(palm,2.03)];
    const pos=v(),delta=v();
    const shade=clamp((elbow.x*to.z-elbow.z*to.x)/.13,-1,1);
    const cost=(angle:number)=>{
      const turn=yawPitch(angle);
      let conflict=0;
      for(let i=0;i<points.length;i++){
        pos.copy(points[i]).applyQuaternion(turn).add(root);
        for(const {axis,start,r,span} of legs){
          delta.subVectors(pos,start);
          delta.addScaledVector(axis,-clamp(delta.dot(axis)/span));
          conflict=Math.max(conflict,r-.006*i-delta.length());
        }
      }
      return conflict**2+.0014*angle**2+.00065*(angle-prior)**2-.00008*shade*angle;
    };
    let aim=0,score=cost(0);
    if(score>.00065*prior**2+1e-12){
      for(let i=-13;i<=13;i++){
        const angle=i*.08;
        if(prior*angle<-.025&&Math.abs(prior)>.12)continue;
        const loss=cost(angle);
        if(loss<score){aim=angle;score=loss;}
      }
    }
    const yaw=angles[n]=prior+clamp(aim-prior,-15*dt,15*dt);
    if(!yaw)continue;
    const q=yawPitch(yaw),digit=digitIndex(side,0);
    const rotate=(k:number)=>{
      pose[k].at.sub(pivot).applyQuaternion(q).add(pivot);
      pose[k].rotation.premultiply(q);
    };
    for(let k=j;k<j+4;k++)rotate(k);
    for(let k=digit;k<digit+19;k++)rotate(k);
  }
}

// A swat can clear the attacker's rise in one sample. Start from the fitted
// pose and let just the empty-handed player land while play age is frozen.
// Fold the flared lower leg under its own hip when someone runs
// underneath a high lob. Use only the current fitted bodies.
function crowdFold(){
  const weight=[0,0];
  let time=-Infinity,slot=-1,shown:Pose|undefined;
  function reset(){time=-Infinity;shown=undefined;weight.fill(0);}
  function take<T extends Frame>(s:MatchState,actors:readonly Actor<T>[],f:T,u:number,ball:Vector3){
    if(s.owner!==slot||s.live<time||s.live-time>.06)reset();
    if(s.live===time)return shown?{...f,pose:shown}:f;
    const dt=Math.min(1/30,s.live-time);
    time=s.live;slot=s.owner;shown=undefined;
    const world=(p:Vector3)=>p.clone().add(f.origin).multiplyScalar(u);
    const root=world(f.pose[Joint.Hip].at);
    const incoming=Math.hypot(ball.x-root.x,ball.z-root.z)<1.1;
    const targets:Vector3[][]=[],heads:Vector3[]=[];
    for(const [i,actor] of actors.entries()){
      const far=actor?.frame;
      if(!far||s.players[i]?.team===s.players[slot].team)continue;
      const at=(n:number)=>far.pose[n].at.clone().add(far.origin).multiplyScalar(actor.b.unit);
      const hip=at(Joint.Hip);
      if(Math.hypot(hip.x-root.x,hip.z-root.z)>1.48)continue;
      // Before the pass reaches either hand, fold only for a runner
      // cutting behind the receiver. A front challenge may interrupt it.
      if(!f.contact){
        const peer=s.players[i],p=s.players[slot];
        if(!incoming||Math.hypot(peer.vx-p.vx,peer.vy-p.vy)<1.8||
           hip.clone().sub(root).applyQuaternion(f.pose[Joint.Hip].rotation.clone().invert()).z>-.09)continue;
      }
      heads.push(at(Joint.Head));
      targets.push([hip,at(Joint.Chest),at(Joint.RArm),at(Joint.LArm),
        at(Joint.RThigh),at(Joint.RShin),at(Joint.LThigh),at(Joint.LShin)]);
    }
    for(const side of sides){
      const j=legJoint(side),k=side===1?1:0;
      const foot=f.pose[j+2],base=f.pose[j].at,ankle=world(foot.at);
      const out=base.clone().sub(f.pose[0].at).setY(0).normalize();
      const width=foot.at.clone().sub(base).dot(out)*u;
      const toe=world(v(0,-2,8.7).applyQuaternion(foot.rotation).add(foot.at));
      const heel=world(v(0,-2,-2.5).applyQuaternion(foot.rotation).add(foot.at));
      let gap=.62,rise=0;
      for(const body of targets)for(let m=0;m<body.length;m+=2){
        if(m>=4)rise=Math.max(rise,smooth((body[m].y-ankle.y+.45)/.38));
        const axis=body[m+1].clone().sub(body[m]);
        for(const point of [heel,toe,ankle]){
          const off=point.clone().sub(body[m]);
          off.addScaledVector(axis,-clamp(axis.dot(off)/axis.lengthSq()));
          gap=Math.min(gap,off.length()+(m>=4?.07:m===2?.04:0));
        }
      }
      const strength=smooth((.52+.086*weight[k]-gap)/.205)*smooth((ankle.y-.67)/.34)*smooth((width+.05)/.177);
      if(!weight[k]&&strength<.04)continue;
      const t=weight[k]+=clamp(strength-weight[k],-7.8*dt,16*dt);
      if(!t)continue;
      const pole=f.pose[j+1].at.clone().sub(base);
      const face=toe.sub(heel).setY(0).normalize();
      const depth=foot.at.clone().sub(base).dot(face)*u;
      const sweep=smooth((.022-depth)/.19);
      const at=foot.at.clone().addScaledVector(out,(mix(-.063,.16-.21*rise,sweep)-width)*t/u)
        .addScaledVector(face,(mix(-.054,.267,sweep)-depth)*t/u);
      at.y+=mix(.167,.08,sweep)*t/u;
      pole.normalize().lerp(face.clone().addScaledVector(out,mix(-.156,.052,sweep)),t);
      shown??=f.pose.map(q=>({at:q.at.clone(),rotation:q.rotation.clone()}));
      shown[j+2].at.copy(reach(shown,j,base,at,pole,hipY-kneeY,kneeY-ankleY,v(face.z,0,-face.x)));
    }
    if(f.contact&&heads.length)for(const side of sides){
      const j=armJoint(side),palm=world(f.pose[j+3].at);
      if(palm.distanceTo(ball)<.36)continue;
      let risk=0;
      for(const head of heads){
        const crown=head.clone();crown.y+=.08;
        risk=Math.max(risk,smooth((.59-palm.distanceTo(crown))/.4));
      }
      if(!risk)continue;
      shown??=f.pose.map(q=>({at:q.at.clone(),rotation:q.rotation.clone()}));
      const pivot=f.pose[j].at;
      const ray=f.pose[j+3].at.clone().sub(pivot).normalize();
      const out=pivot.clone().sub(f.pose[Joint.Chest].at).setY(0).normalize();
      const axis=ray.cross(out).normalize();
      const q=new Quaternion().setFromAxisAngle(axis,.395*risk);
      const rotate=(k:number)=>{
        shown![k].at.sub(pivot).applyQuaternion(q).add(pivot);
        shown![k].rotation.premultiply(q);
      };
      for(let k=j;k<j+4;k++)rotate(k);
      const finger=digitIndex(side,0);
      for(let k=finger;k<finger+19;k++)rotate(k);
    }
    return shown?{...f,pose:shown}:f;
  }
  return {reset,take};
}

// The supported driver keeps its whole descent. Only the two empty
// arms react, starting on the held pose and folding into the next stride.
function quickRecoil(raw:Pose,from:Pose,carry:Side,t:number,space:number){
  const pose=raw.map(q=>({at:q.at.clone(),rotation:q.rotation.clone()}));
  const chest=pose[Joint.Chest].rotation;
  const follow=chest.clone().multiply(from[Joint.Chest].rotation.clone().invert());
  for(const side of sides){
    const j=armJoint(side),lost=side===carry;
    const close=clamp(side*space);
    const start=mix(lost?1:2,1,close);
    const reach=from[j+2].at.clone().sub(from[j].at).applyQuaternion(from[Joint.Chest].rotation.clone().invert());
    const cross=lost?smooth((-side*reach.x-9)/4)*smooth((reach.z-6)/5):0;
    const shock=smooth((t-start+1)/mix(lost?8-2.6*cross:7,7,close))*mix(lost?.71:.55,0.84,close);
    const back=smooth((t-mix(lost?6+7.5*cross:8,10,close))/mix(lost?13-7.5*cross:11,9,close));
    const link=(k:number,goal:Vector3)=>{
      if(close)goal.lerp(k===j?v(side*0.75,-0.48,-0.73):v(side*-0.12,0.62,-0.73),close);
      const a=from[k+1].at.clone().sub(from[k].at).applyQuaternion(follow);
      const b=raw[k+1].at.clone().sub(raw[k].at);
      return turn(turn(a,goal.applyQuaternion(chest),shock),b,back);
    };
    const upper=link(j,lost?v(side*.85,.11-1.14*cross,.01+.20*cross):v(side*.77,-.27,.56));
    const lower=link(j+1,lost?v(side*(.43-.66*cross),.82-.42*cross,.39+.42*cross):v(side*.54,.29,.67));
    const set=(k:number,dir:Vector3)=>{
      const old=from[k+1].at.clone().sub(from[k].at).normalize().applyQuaternion(follow);
      const home=raw[k+1].at.clone().sub(raw[k].at).normalize();
      const delta=new Quaternion().setFromUnitVectors(old,dir).multiply(follow);
      const end=new Quaternion().setFromUnitVectors(home,dir);
      pose[k].rotation.copy(from[k].rotation).premultiply(delta)
        .slerp(raw[k].rotation.clone().premultiply(end),back);
      return {delta,end};
    };
    set(j,upper);
    const {delta,end}=set(j+1,lower);
    const elbow=pose[j+1].at.copy(upper).multiplyScalar(armLength).add(pose[j].at);
    const wrist=pose[j+2].at.copy(lower).multiplyScalar(foreLength).add(elbow);
    const hand=from[j+2].rotation.clone().premultiply(delta).slerp(raw[j+2].rotation.clone().premultiply(end),back);
    const show=shock*(1-back);
    hand.multiply(yawPitch(0,-.12*show,side*.65*show));
    grip(pose,j,wrist,v(0,-1).applyQuaternion(hand),v(0,0,1).applyQuaternion(hand),.26-.18*show,.65+.34*show);
  }
  return pose;
}

// The second palm closes around the brow while the first fingertips
// already hold the incoming ball. Open a bend in the guide elbow and
// roll that palm on the visible surface, leaving the first reach alone.
function guideBoard(pose:Pose,side:Side,socket:Vector3,center:Vector3,r:number,open:boolean){
  const chest=pose[Joint.Chest],head=pose[Joint.Head].at;
  const across=v(1,0,0).applyQuaternion(chest.rotation);
  const j=armJoint(side),base=pose[j].at,elbow=pose[j+1].at,home=pose[j+2];
  if(home.at.y<head.y)return false;
  const lower=home.at.clone().sub(elbow);
  const near=elbow.clone().addScaledVector(lower,clamp(head.clone().sub(elbow).dot(lower)/lower.lengthSq()));
  const room=clamp((9.84-near.distanceTo(head))/2.35);
  if(!room)return false;
  const goal=home.at.clone().addScaledVector(v(1.18*side,-1.63,2.18).applyQuaternion(chest.rotation),room);
  const touch=open?0:1-smooth((home.at.distanceTo(center)-r-2.36)/2.3);
  const off=home.at.clone().sub(socket);
  if(touch)goal.lerp(goal.clone().sub(center).setLength(off.length()).add(center),touch);
  const axis=home.at.clone().sub(base).normalize();
  const pole=elbow.clone().sub(base);
  pole.addScaledVector(axis,-axis.dot(pole)).normalize().lerp(v(side,.2,.58).normalize().applyQuaternion(chest.rotation),.88*room);
  const wrist=reach(pose,j,base,goal,pole,armLength,foreLength,across);
  const palm=home.rotation.clone();
  if(touch){
    const roll=new Quaternion().setFromUnitVectors(off.normalize(),wrist.clone().sub(center).normalize());
    palm.premultiply(new Quaternion().slerp(roll,touch));
  }
  grip(pose,j,wrist,v(0,-1).applyQuaternion(palm),v(0,0,1).applyQuaternion(palm),.22,.76,open?undefined:{center,radius:r});
  return true;
}

// On a second rise the loose ball can pass just behind the blocker’s
// shoulder. Lift the empty palm towards it before closing the fingers.
function offerAgain<T extends Frame>(s:MatchState,actors:readonly Actor<T>[],ball:Vector3){
  if(s.phase!==P.Loose||!s.blocked||s.actor===s.owner)return;
  const p=s.players[s.actor],actor=actors[s.actor],f=actor?.frame;
  if(!f||f.contact||f.guided||p.actionId!==A.Block||p.actionPhase<.94||p.air<.10||p.z<.64)return;
  const raw=f.pose,u=actor.b.unit,chest=raw[Joint.Chest];
  const center=ball.clone().divideScalar(u).sub(f.origin);
  const rel=center.clone().sub(chest.at).applyQuaternion(chest.rotation.clone().invert());
  if(rel.y<21||rel.z>-6||Math.abs(rel.x)<12)return;
  const side:Side=rel.x<0?-1:1,j=armJoint(side),base=raw[j].at,home=raw[j+2];
  const span=armLength+foreLength+8.2+gameBallRadius/u;
  const amount=smooth((span+5-center.distanceTo(base))/5.7)*smooth((-rel.z-6)/11);
  if(!amount)return;
  const pose=raw.map(x=>({at:x.at.clone(),rotation:x.rotation.clone()}));
  const goal=home.at.clone().addScaledVector(v(1.5*side,1.1,-4.4).applyQuaternion(chest.rotation),amount);
  const pole=raw[j+1].at.clone().sub(base);
  const wrist=reach(pose,j,base,goal,pole,armLength,foreLength,v(1,0,.16*side).applyQuaternion(chest.rotation));
  const old=v(0,-1).applyQuaternion(home.rotation);
  const aimed=v(side*.47,1,-.16).applyQuaternion(chest.rotation).normalize();
  const motion=new Quaternion().setFromUnitVectors(old,aimed);
  const palm=home.rotation.clone().premultiply(new Quaternion().slerp(motion,amount));
  grip(pose,j,wrist,v(0,-1).applyQuaternion(palm),v(0,0,1).applyQuaternion(palm),.08,.76);
  actor.frame={...f,pose};
}

// A rejected shooter can jump back into a loose ball from behind. Lift
// the nearer hand first, then bring the opposite palm around the temple.
function chaseBoard(){
  let slot=-1,serial=-1,last=-Infinity,lift=0,side:Side=-1;
  let sink=0,held=-Infinity,shown:Pose|undefined;
  const incoming=v();
  function reset(){slot=-1;last=held=-Infinity;lift=0;shown=undefined;}
  function take<T extends Frame>(s:MatchState,f:T,u:number,ball:Vector3){
    const p=s.players[s.owner];
    const loose=s.phase===P.Loose&&s.blocked&&s.actor!==s.owner&&!f.contact;
    const carry=s.phase===P.Carry&&s.owner===s.actor&&f.contact;
    if(p.actionId!==A.Block||!p.air||!p.z||f.guided||!(loose||carry)){reset();return f;}
    let dt=s.live-last;
    if(dt<0||dt>.06||slot!==p.index||serial!==p.actionSerial){
      reset();slot=p.index;serial=p.actionSerial;dt=1/60;
    }
    if(!dt)return shown?{...f,pose:shown}:f;
    last=s.live;shown=undefined;
    const center=ball.clone().multiplyScalar(1/u).sub(f.origin),raw=f.pose;
    const right=raw[Joint.RArm].at,left=raw[Joint.LArm].at;
    const across=left.clone().sub(right).setY(0).normalize(),front=v(-across.z,0,across.x);
    const rel=center.clone().sub(right).lerp(center.clone().sub(left),.5).multiplyScalar(u);
    const flank=rel.dot(across),deep=-rel.dot(front);
    if(loose){
      // Only commit on the rising jump, after a clear side has opened.
      // A high ball close behind the shoulders also has a clear side
      // once its offset exceeds half a palm. Scale the lane to arm span.
      const arm=(armLength+foreLength)*u;
      const near=deep>arm&&rel.length()<2*arm+gameBallRadius;
      const valid=p.air>.10&&p.air<(lift?.29:.21)&&rel.y>.42&&rel.length()<1.86&&
        Math.abs(flank)>(near?2*u:gameBallRadius*1.5)&&deep>.285;
      if(!lift)side=flank<0?-1:1;
      lift=clamp(lift+(valid&&flank*side>0?9.1:-6.4)*dt);
      held=-Infinity;
    }else if(lift&&held===-Infinity)held=s.live;
    const taking=!lift;
    if(taking){
      if(!carry||rel.y<.36)return f;
      if(held===-Infinity){
        if(center.distanceToSquared(f.ball.clone().sub(f.origin))*u*u<.0001)return f;
        side=flank<0?-1:1;
      }
    }
    const t=loose||taking?0:(s.live-held)*60;
    const pose=raw.map(x=>({at:x.at.clone(),rotation:x.rotation.clone()}));
    const guide=()=>guideBoard(pose,side===1?-1:1,f.ball.clone().sub(f.origin),center,gameBallRadius/u,taking&&held===-Infinity);
    // On a tight overhead return the blocker can take a second jump.
    // Open the trapped guide arm, then meet the same visible ball with
    // the near hand. Keep the long catch open until it reaches the palm.
    if(taking){
      if(!guide())return f;
      const turning=held!==-Infinity;
      held=s.live;
      const offset=center.clone().add(f.origin).sub(f.ball);
      const gap=offset.length()*u;
      if(gap<.30){
        const j=armJoint(side),base=raw[j].at,home=raw[j+2];
        const goal=home.at.clone().add(offset),palm=home.rotation.clone();
        if(turning&&gap>.01){
          const line=v(side*.48,1,-.20).applyQuaternion(raw[Joint.Chest].rotation).normalize();
          const arc=new Quaternion().setFromUnitVectors(v(0,-1).applyQuaternion(palm),line);
          const roll=new Quaternion().slerp(arc,smooth(gap/.30));
          goal.sub(center).applyQuaternion(roll).add(center);
          palm.premultiply(roll);
        }
        if(gap>.01&&goal.distanceTo(base)<armLength+foreLength-.1){
          const pole=raw[j+1].at.clone().sub(base);
          const wrist=reach(pose,j,base,goal,pole,armLength,foreLength,across);
          grip(pose,j,wrist,v(0,-1).applyQuaternion(palm),v(0,0,1).applyQuaternion(palm),
            .22,.76,{center,radius:gameBallRadius/u});
        }
        shown=pose;
        return {...f,pose};
      }
    }
    if(t>=2.999){
      if(!guide()){reset();return f;}
      shown=pose;
      return {...f,pose};
    }
    const j=armJoint(side),root=raw[j].at,home=raw[j+2];
    const ray=center.clone().sub(root);
    if(loose)incoming.copy(ray).multiplyScalar(-1).addScaledVector(front,.34/u).setY(0).normalize();
    else if(!t){
      // The visual carry can still be converging on the two-hand socket.
      // Advance over the visible surface, never attach the ball here.
      incoming.copy(f.ball).sub(f.origin).sub(center);
      if(incoming.lengthSq()*u*u<.09){reset();return f;}
      sink=Math.atan2(-incoming.y,Math.hypot(incoming.x,incoming.z));
      incoming.setY(0).normalize();
    }
    const face=v(0,-1).applyQuaternion(home.rotation).setY(0).normalize();
    const line=turn(incoming.clone(),face,smooth(t/4.6));
    const normal=v(line.z,0,-line.x).multiplyScalar(-side);
    const angle=-.91+.893*t+(loose?0:clamp(sink,0,.21)*t*.5);
    const fingers=line.clone().multiplyScalar(Math.sin(angle)).setY(Math.cos(angle));
    // Open digits meet first. Roll over the pads as the other hand arrives.
    if(taking){
      const q=raw[Joint.Chest].rotation;
      fingers.set(side*.48,1,-.20).applyQuaternion(q).normalize();
      normal.set(side*.29,0,-1).applyQuaternion(q);
      normal.addScaledVector(fingers,-fingers.dot(normal)).normalize();
    }
    const r=gameBallRadius/u,a=taking?.1:Math.min(.9,t<1?.86*(1-t):.68*(t-1));
    const wrist=loose?ray.clone().addScaledVector(front,deep*.7/u).setLength(armLength+foreLength-2.2).add(root):
      center.clone().addScaledVector(fingers,-(8.19+r*a)).addScaledVector(normal,-(1.24+r*Math.sqrt(1-a*a)));
    const amount=taking?1:smooth(lift)*(1-smooth(t-2));
    wrist.lerp(home.at,1-amount);
    const steer=(a:Vector3,b:Vector3)=>new Quaternion().setFromUnitVectors(a.normalize(),b.normalize());
    const move=steer(home.at.clone().sub(root),wrist.clone().sub(root));
    const pole=raw[j+1].at.clone().sub(root).applyQuaternion(move);
    const tip=reach(pose,j,root,wrist,pole,armLength,foreLength,across);
    pose[j+2].at.copy(tip);
    for(let k=j;k<j+2;k++){
      const rot=steer(raw[k+1].at.clone().sub(raw[k].at),pose[k+1].at.clone().sub(pose[k].at));
      pose[k].rotation.copy(raw[k].rotation).premultiply(rot);
    }
    grip(pose,j,tip,fingers,normal,.025,.75);
    const palm=pose[j+2].rotation.clone().slerp(home.rotation,1-amount);
    grip(pose,j,tip,v(0,-1).applyQuaternion(palm),v(0,0,1).applyQuaternion(palm),.025,.75,carry?{center,radius:r}:undefined);
    if(carry&&!taking)guide();
    shown=pose;
    return {...f,pose};
  }
  return {reset,take};
}
// A second jump can rise beside a blocker already on the way down.
// Draw only the crowded lower chain under its own side, then meet the
// driver's original tread. The loose-ball and carry clocks keep running.
function clearBoard(){
  let slot=-1,peer=-1,serial=-1,last=-Infinity,begin=0,side:Side=-1;
  let shown:Pose|undefined;
  function reset(){slot=peer=-1;last=-Infinity;shown=undefined;}
  function take<T extends Frame>(s:MatchState,actors:readonly Actor<T>[],f:T,u:number){
    const p=s.players[s.owner];
    const loose=s.phase===P.Loose&&s.blocked&&!f.contact;
    const carry=s.phase===P.Carry&&s.actor===s.owner&&f.contact;
    if(p.actionId!==A.Block||!p.air||!p.z||f.guided||!(loose||carry)){reset();return f;}
    if(s.live<last||s.live-last>.06||slot!==p.index||serial!==p.actionSerial)reset();
    if(last===s.live)return shown?{...f,pose:shown}:f;
    const index=peer<0?s.actor:peer,other=actors[index],target=other?.frame,rival=s.players[index];
    if(!target||!rival||rival.team===p.team){reset();return f;}
    const raw=f.pose,hip=raw[Joint.Hip].at;
    const offset=target.pose[Joint.Hip].at.clone().add(target.origin).multiplyScalar(other.b.unit)
      .addScaledVector(f.origin,-u).addScaledVector(hip,-u);
    const across=raw[Joint.LThigh].at.clone().sub(raw[Joint.RThigh].at).setY(0).normalize();
    const flank=offset.dot(across),gap=Math.hypot(offset.x,offset.z);
    if(peer<0){
      if(!loose||p.air>.09||rival.actionId!==A.Block||rival.actionPartner!==p.index||
         rival.air<p.air+.16||Math.abs(flank)<.32||gap>.72)return f;
      slot=p.index;serial=p.actionSerial;peer=index;side=flank<0?-1:1;begin=p.air-1/60;
    }
    last=s.live;shown=undefined;
    const load=smooth((p.air-begin)/.133)*smooth((1.18-gap)/.45);
    const t=load*(p.air>.26?smooth((p.z-.128)/.67):1);
    if(!t)return f;
    const j=legJoint(side);
    const out=across.clone().multiplyScalar(side),face=v(-across.z,0,across.x);
    const heel=smooth((offset.y+1.15)/.345);
    const pose=shown=raw.map(x=>({at:x.at.clone(),rotation:x.rotation.clone()}));
    const link=(k:number,length:number,wide:number,depth:number)=>{
      const was=raw[k+1].at.clone().sub(raw[k].at).normalize();
      const dir=v(0,-1).addScaledVector(out,wide).addScaledVector(face,depth);
      const swing=turn(was.clone(),dir,t);
      pose[k+1].at.copy(pose[k].at).addScaledVector(swing,length);
      pose[k].rotation.premultiply(new Quaternion().setFromUnitVectors(was,swing));
    };
    link(j,hipY-kneeY,-.145,.126);
    link(j+1,kneeY-ankleY,-.012,-.123-.545*heel);
    pose[j+2].rotation.multiply(yawPitch(0,.14*t*heel));
    return {...f,pose};
  }
  return {take,reset};
}
// A second chase can put a descending blocker across the runner's shoulder.
// Ease off that lateral travel in the air, settle both shoes where they land,
// and give the displacement back on the first free stride.
function boardSpacing(){
  let hero=-1,guard=-1,serial=-1,last=-Infinity,previous=0,active=false,exit=Infinity;
  const before=v(),shift=v(),land=v(),drift=v();
  let grounded=false,shown:Vector3|undefined;
  function reset(){hero=guard=serial=-1;last=-Infinity;exit=Infinity;grounded=active=false;shown=undefined;}
  function take<T extends Frame>(s:MatchState,actors:readonly Actor<T>[]){
    const dt=s.live-last;
    if(dt<0||dt>.06)reset();
    const index=active?guard:s.actor,rival=s.players[index],other=actors[index],f=other?.frame;
    if(!rival||!other||!f||rival.down||rival.stun||f.contact||f.guided||s.stop||s.rimHit)return reset();
    if(last===s.live){
      if(shown&&index===guard)other.frame={...f,origin:shown};
      return;
    }
    last=s.live;shown=undefined;
    if(!active){
      const p=s.players[s.owner];
      if(s.phase!==P.Loose||!s.blocked||!p||p.z||p.actionId>A.Sprint||rival.team===p.team||
         rival.actionId!==A.Block||rival.actionPartner!==p.index||!rival.air||!rival.z)return reset();
      const away=v(rival.x-p.x,0,rival.y-p.y),gap=away.length();
      const current=v(rival.x,0,rival.y);
      const ready=guard===index&&hero===p.index&&serial===rival.actionSerial;
      const closing=(previous-gap)/dt,step=current.clone().sub(before);
      hero=p.index;guard=index;serial=rival.actionSerial;previous=gap;before.copy(current);
      if(!ready||rival.air<.11||rival.air>.23||gap>.90||closing<.7||
         Math.abs(away.x*p.faceY-away.z*p.faceX)<.86*gap||step.dot(away)>-.85*gap*dt)return;
      shift.set(0,0,0);drift.copy(step).normalize();
      active=true;
    }
    const u=other.b.unit;
    if(!grounded&&rival.z>.1&&rival.actionSerial===serial&&s.owner===hero){
      const p=s.players[hero];
      const away=v(rival.x-p.x,0,rival.y-p.y);
      const width=clamp(.91-away.length(),0,.335);
      const target=away.normalize().addScaledVector(drift,-.5*smooth(rival.z)).setLength(width);
      shift.add(target.sub(shift).clampLength(0,2*dt));
    }
    if(!grounded&&!rival.z){grounded=true;land.set(rival.x,0,rival.y);}
    if(exit===Infinity){
      const free=[Joint.RFoot,Joint.LFoot].every(k=>(f.pose[k].at.y+f.origin.y-tread(f.pose[k].rotation))*u>.018);
      const travel=Math.hypot(rival.x-land.x,rival.y-land.z);
      if(grounded&&travel>.13&&(free||travel>.72)||
        !grounded&&rival.actionSerial!==serial||s.owner!==hero||s.phase!==P.Loose&&s.phase!==P.Carry)exit=s.live;
    }
    const weight=1-smooth((s.live-exit)/.132);
    if(!weight)return reset();
    shown=f.origin.clone().addScaledVector(shift,weight/u);
    other.frame={...f,origin:shown};
  }
  return {take,reset};
}

export function createBlockedLanding(){
  let space=0,shortRecoil=false,carried=false,folded=false;
  const fold=crowdFold(),board=chaseBoard(),room=clearBoard(),spacing=boardSpacing();
  const guards=[0,0],deflect=[0,0],drift=v(),lean=v();
  let slot=-1,last=-Infinity,held=-Infinity,first=0,land=0,released=false;
  let from:Pose|undefined,shown:Pose|undefined;
  const origin=v(),peelAway=v();
  let carrying:Side=-1,travel=0,scale=1,rising=0;
  const shoes=sides.map(side=>({side,j:legJoint(side),air:0,launch:0,mark:v(),yaw:0}));
  function reset(){
    slot=-1;last=held=-Infinity;shown=undefined;guards.fill(0);deflect.fill(0);drift.set(0,0,0);lean.set(0,0,0);
  }
  function apply<T extends Frame>(s:MatchState,actors:readonly Actor<T>[],ball:Vector3){
    const dt=s.live-last;
    if(dt<0||dt>.06)reset();
    last=s.live;
    const p=s.players[s.owner],actor=actors[s.owner];
    let f=actor?.frame;
    if(!p||!f||p.down||p.stun||s.stop||s.rimHit||s.ultimate||s.oop){fold.reset();board.reset();room.reset();spacing.reset();return reset();}
    const u=actor.b.unit;
    actor.frame=f=room.take(s,actors,board.take(s,f,u,ball),u);
    spacing.take(s,actors);
    offerAgain(s,actors,ball);
    const attempt=s.phase===P.Dunk&&p.actionId>=A.Dunk_OneHand&&p.actionId<=A.Dunk_AlleyOop;
    const driver=f;
    if(attempt&&p.actionId===A.Dunk_AlleyOop&&s.dunkClip==='Dunk_E'&&!s.blocked&&!s.dunkPoster&&p.z>.2){
      actor.frame=f=fold.take(s,actors,f,u,ball);
    }else fold.reset();
    // The jump shot may have left the hand before the defender reaches it.
    // Record only a visible follow-through, never a grounded or guided catch.
    const shot=s.phase===P.Shot&&(p.actionId===A.Jumper||p.actionId===A.Fadeaway)&&!f.contact&&!f.guided;
    if((shot||attempt&&!s.dunkPoster&&f.contact)&&!s.blocked&&p.z>.2){
      released=shot;carried=attempt&&p.actionId!==A.Dunk_AlleyOop;
      if(!dt&&slot===p.index)return;
      folded=driver!==f&&shoes.some(({j})=>driver.pose[j+2].at.distanceTo(f!.pose[j+2].at)*u>.04);
      for(const shoe of shoes){
        const foot=driver.pose[shoe.j+2];
        shoe.launch=foot.at.y+driver.origin.y-tread(foot.rotation);
      }
      from??=rest(actor.b);
      for(let i=0;i<from.length;i++){
        from[i].at.copy(f.pose[i].at);
        from[i].rotation.copy(f.pose[i].rotation);
      }
      origin.copy(f.origin);
      const leather=ball.clone().multiplyScalar(1/u).sub(origin);
      carrying=from[Joint.RPalm].at.distanceToSquared(leather)<from[Joint.LPalm].at.distanceToSquared(leather)?-1:1;
      slot=p.index;held=s.live;shown=undefined;guards.fill(0);deflect.fill(0);drift.set(0,0,0);lean.set(0,0,0);
      return;
    }
    // A fresh jump takes the whole driver pose. Only let an empty arm
    // finish clearing a nearby shoe while its old correction winds down.
    if(from&&shown&&slot===p.index&&s.phase===P.Loose&&s.blocked&&p.actionId===A.Block&&!f.contact&&!f.guided&&guards.some(Boolean)){
      if(!dt){actor.frame={...f,pose:shown};return;}
      const pose=f.pose.map(j=>({at:j.at.clone(),rotation:j.rotation.clone()}));
      clearLegs(pose,f.origin,u,actors[s.actor],guards,dt);
      if(!guards.some(Boolean))return reset();
      shown=pose;actor.frame={...f,pose};return;
    }
    if(!from||slot!==p.index||s.phase!==P.Loose||!s.blocked||s.actor===slot||
       p.air||p.z||p.pose==='Charge_Stumble'||p.actionId>A.Sprint||f.contact||f.guided)return reset();
    if(!dt){
      if(shown)actor.frame={...f,pose:shown};
      return;
    }
    const beat=60*(s.live-held),raw=f.pose;
    if(!shown){
      if(beat>3.61)return reset();
      const face=Math.atan2(p.faceX,p.faceY);
      const release=ball.clone().multiplyScalar(1/u).sub(origin);
      peelAway.subVectors(from[armJoint(carrying)+2].at,release).setY(0).normalize();
      const across=p.vx*p.faceY-p.vy*p.faceX;
      const running=smooth((Math.abs(across)-1.5)/3);
      travel=Math.sign(across)*running;
      // Let the landing base lead a lateral pursuit. Root travel has stopped
      // during hit stop. Never integrate the reported speed on every tick.
      const lead=v(p.vx,0,p.vy).multiplyScalar((.06+.042*running)/u);
      for(const shoe of shoes){
        const foot=from[shoe.j+2];
        shoe.air=foot.at.y+origin.y-tread(foot.rotation);
        shoe.yaw=face+shoe.side*.13;
        shoe.mark.set(shoe.side*(9.4+2.6*running),0,shoe.side*2.2)
          .applyQuaternion(yawPitch(face)).add(f.origin).add(lead);
      }
      const low=Math.min(shoes[0].launch,shoes[1].launch)*u;
      const delta=(raw[Joint.Hip].at.y+f.origin.y-from[Joint.Hip].at.y-origin.y)*u;
      shortRecoil=carried&&low>.2&&Math.abs(delta)<.2;
      if(!shortRecoil&&(low<.2||Math.abs(delta)<.2))return reset();
      space=0;
      const other=actors[s.actor],hit=other?.frame;
      if(shortRecoil&&hit)for(const side of sides){
        const off=hit.pose[Joint.Head].at.clone().add(hit.origin).multiplyScalar(other.b.unit/u)
          .sub(f.origin).sub(raw[armJoint(side)].at).applyQuaternion(raw[Joint.Chest].rotation.clone().invert()).multiplyScalar(u);
        space+=side*smooth((.245-Math.abs(off.z))/.14)*smooth((.58-side*off.x)/.175)
          *smooth((side*off.x+.074)/.18)*smooth((.46-Math.abs(.4-off.y))/.20);
      }
      // A prior jump layer can already be preserving elevation. Replace
      // only the discontinuity at a confirmed block against a real rival.
      const defender=s.players[s.actor];
      if(released&&(delta>-.2||defender?.actionId!==A.Block||defender.team===p.team||
          p.pose!=='Frustrated_Miss'))return reset();
      scale=.62+.38*smooth((low-.20)/.65);
      rising=delta>0?1:0;
      first=shoes[0].launch<shoes[1].launch?-1:1;
      // With nearly level shoes the trailing pad takes the first weight,
      // leaving the leading leg a beat to flex instead of locking straight.
      if(Math.abs(travel)>.6&&Math.abs(shoes[0].launch-shoes[1].launch)*u<.04)first=-Math.sign(travel);
      land=clamp(14*Math.sqrt(low/1.06)+rising*5,8,18);
    }
    if(shortRecoil){
      if(beat>=19)return reset();
      shown=quickRecoil(raw,from,carrying,beat,space);
      actor.frame={...f,pose:shown};return;
    }
    if(beat>=Math.max(land,14)+17)return reset();
    const pose=rest(actor.b),old=origin.clone().sub(f.origin);
    const air=clamp(beat/land),settle=clamp((beat-land)/6);
    const gather=smooth(air),rise=smooth((beat-land-5)/6),step=smooth((beat-Math.max(land,14)-11)/6);
    const hip=from[Joint.Hip].at.clone().add(old).lerp(raw[Joint.Hip].at,gather);
    // Carry the fall into about six samples of yielding knee flexion.
    const height=mix(from[Joint.Hip].at.y+old.y,50,air*(.20+.80*air));
    // An early swat can arrive while the player is still ascending.
    // During recovery subtract the driver's remaining common shoe lift.
    const coast=(t:number)=>rising*.136*Math.sin(Math.PI*t)/u;
    const extra=rising?Math.max(0,Math.min(...shoes.map(({j})=>{
      const foot=raw[j+2];
      return foot.at.y+f.origin.y-tread(foot.rotation);
    }))):0;
    hip.y=mix(height+coast(air)-(.132/u)*settle*(2-settle),raw[Joint.Hip].at.y-extra+2*(1-step),rise);
    const orient=(j:number)=>from![j].rotation.clone().slerp(raw[j].rotation,gather);
    const belt=orient(Joint.Hip),chest=orient(Joint.Chest);
    chest.multiply(yawPitch(0,.10*settle*(1-rise)));
    // Shoulders recoil first. The higher sneaker pedals forward while the
    // other foot searches for the floor. Both are back under the hips at touch.
    const up=scale*smooth((beat-1)/6)*(1-smooth((beat-land*.52)/(land*.68)));
    const catchSelf=scale*smooth((beat-land+4)/6)*(1-smooth((beat-land-3)/6));
    const tilt=chest.clone();
    chest.multiply(yawPitch(0,-.38*up+.14*catchSelf,carrying*(.17*up-.10*catchSelf)));
    const marker=actors[s.actor],threat=marker?.frame;
    const approach=folded?11:7;
    if(threat&&beat>land-approach){
      const k=marker.b.unit;
      const near=sides.map(side=>threat.pose[legJoint(side)+1].at.clone().add(threat.origin).multiplyScalar(k)
        .sub(hip.clone().add(f.origin).multiplyScalar(u)).setY(0)).sort((a,b)=>a.lengthSq()-b.lengthSq())[0];
      const dodge=smooth((.47-near.length())/.15)*smooth((beat-land+approach)/(folded?6:7))*(1-step);
      const hold=Math.max(dodge,lean.length()-dt*(3+10*smooth((beat-land-2)/4)));
      lean.lerp(near.normalize().multiplyScalar(hold),1-Math.exp(-dt*64));
      if(lean.lengthSq()>.00001){
        hip.addScaledVector(lean,-(folded?0.232:.119)/u);
        chest.premultiply(new Quaternion().setFromAxisAngle(v(-lean.z,0,lean.x).normalize(),lean.length()*.334));
      }
    }
    const recoil=chest.clone().multiply(tilt.clone().invert());
    for(const shoe of shoes){
      const {side,j}=shoe,foot=pose[j+2],start=from[j+2];
      const touch=land+(side===first?0:1),t=clamp(beat/touch);
      const kick=scale*smooth(t/.46)*(1-smooth((t-.46)/.54));
      const heel=(side===first?.19:-.29)*kick+.18*(1-smooth((beat-touch)/5))+.19*rise;
      // For a stationary follow-through the idle tread is already known.
      // Set that landing patch before loading it, then keep it planted.
      if(released&&p.actionId===A.Idle&&beat<=land)shoe.mark.copy(raw[j+2].at).add(f.origin).setY(0);
      const mark=shoe.mark.clone().sub(f.origin);
      const axis=yawPitch(shoe.yaw),q=yawPitch(shoe.yaw,heel);
      mark.add(v(0,-ankleY,7.3).applyQuaternion(axis)).sub(v(0,-ankleY,7.3).applyQuaternion(q));
      foot.rotation.copy(start.rotation).slerp(q,smooth(t)).slerp(raw[j+2].rotation,step);
      foot.at.copy(start.at).add(old).lerp(mark,smooth(t));
      foot.at.add(v(side*.055,0,side===first?-.076:.225).applyQuaternion(axis).multiplyScalar(kick/u));
      foot.at.y=coast(t)+(side===first?0:.145)*kick/u+tread(foot.rotation)+shoe.air*(1-t)*(.8*t+1)-f.origin.y;
      // Once the body really travels across the lane, keep the leading
      // tread fixed and let the other heel come through under the pelvis.
      const moved=(old.z*p.faceX-old.x*p.faceY)*u*travel;
      const stride=Math.max(0,-side*travel)*smooth((beat-land-3)/5)*smooth((moved-.02)/.13);
      if(stride){
        const chase=v(side*11,0,side*1.3).applyQuaternion(belt);
        chase.y=foot.at.y+.111/u;
        foot.at.lerp(chase,stride);
      }
      foot.at.lerp(raw[j+2].at,step);
      foot.at.y-=extra*step;
      if(released&&step)foot.at.y=Math.max(foot.at.y,tread(foot.rotation)-f.origin.y);
      const root=v(side*actor.b.hip,0,0).applyQuaternion(belt);
      const dx=hip.x+root.x-foot.at.x,dz=hip.z+root.z-foot.at.z;
      hip.y=Math.min(hip.y,foot.at.y-root.y+Math.sqrt(Math.max(0,(hipY-ankleY-.05)**2-dx*dx-dz*dz)));
    }
    const gaze=orient(Joint.Head).multiply(yawPitch(.10*carrying*up,-.44*up+.28*catchSelf,-.14*carrying*up));
    torso(pose,hip,belt,chest,gaze);
    for(const {side,j} of shoes){
      const foot=pose[j+2],root=v(side*actor.b.hip,0,0).applyQuaternion(belt).add(hip);
      // Let the airborne knee and toe turn together below the rival's hip.
      // Restore the intended landing patch before the first sole takes weight.
      const toward=root.clone().sub(hip).normalize().dot(lean);
      const close=folded?smooth((toward-.03)/.23)*smooth((beat-land+12)/6)*(1-smooth((beat-land+5)/5)):0;
      if(close){
        const swing=yawPitch(-side*0.56*close);
        foot.at.sub(root).applyQuaternion(swing).add(root);
        foot.rotation.premultiply(swing);
      }
      const pole=v(0,0,1).applyQuaternion(foot.rotation).setY(0).normalize();
      foot.at.copy(reach(pose,j,root,foot.at,pole,hipY-kneeY,kneeY-ankleY,v(pole.z,0,-pole.x)));
    }
    // Unwind the two links separately. A linear wrist blend can fold the
    // elbow back across the face as the hand leaves the resting sphere.
    for(const side of sides){
      const arm=armJoint(side),palm=arm+2;
      const reaching=side===carrying;
      const peel=1-(1-clamp(beat/(reaching?13:15)))**1.5;
      const recover=smooth((beat-land+1-rising*6)/10);
      // The empty shooting hand hangs up for a beat as the other arm braces.
      const flare=scale*(reaching
        ?smooth((beat-2)/8)*(.875-.57*smooth((beat-land*.52)/14))*(1-smooth((beat-land)/9))
        :smooth((beat-1)/8.8)*(1-smooth((beat-land*.48)/(land*.77))));
      const shoulder=from[arm].at.clone().sub(from[Joint.Hip].at)
        .lerp(raw[arm].at.clone().sub(raw[Joint.Hip].at),gather).applyQuaternion(recoil).add(hip);
      const link=(k:number,goal:Vector3,fling:Vector3)=>{
        const start=from![k+1].at.clone().sub(from![k].at);
        const end=raw[k+1].at.clone().sub(raw[k].at);
        const arc=turn(start,goal.applyQuaternion(tilt),peel);
        return turn(turn(arc,fling.applyQuaternion(chest),flare),end,recover);
      };
      const swing=reaching?v(side*.52,-.33,-.80):v(side*.50,-.68,-.59);
      const open=reaching?v(side*.26,.75,.59):v(side*.50,-.07,.67);
      const elbow=link(arm,v(side*.52,-.83,-.23),swing).multiplyScalar(armLength).add(shoulder);
      let wrist=link(arm+1,v(side*.18,-.89,.42),open).multiplyScalar(foreLength).add(elbow);
      const across=v(1,0,.16*side).applyQuaternion(chest);
      // At a late swat the leather drops into the opening. Fold back on
      // the incoming side until even the fingertips are clear of the lip.
      const space=reaching?1-smooth((beat-1)/3):0;
      if(space){
        const gap=wrist.clone().add(f.origin).multiplyScalar(u).sub(ball).dot(peelAway);
        const rim=Math.abs(ball.x)-(s.courtLen/2-s.rimInset);
        const room=.20+.14*smooth(1-Math.hypot(rim,ball.z)/.41);
        wrist.addScaledVector(peelAway,space*Math.max(0,room-gap)/u);
        wrist=reach(pose,arm,shoulder,wrist,elbow.sub(shoulder),armLength,foreLength,across);
      }else chain(pose,arm,shoulder,elbow,wrist,across);
      // Roll the exposed elbow clear of the blocker's arm on impact.
      // Read the fitted bodies once. No predicted steal or takeoff cue.
      const branch=side===1?1:0;
      if(!shown&&threat){
        const world=(pt:Vector3)=>pt.clone().add(threat.origin).multiplyScalar(marker.b.unit);
        const high=world(threat.pose[Joint.Hip].at).sub(hip.clone().add(f.origin).multiplyScalar(u)).setY(0);
        const gap=high.length();
        const points=[shoulder,pose[arm+1].at,wrist].map(pt=>pt.clone().add(f.origin).multiplyScalar(u));
        points.push(points[0].clone().lerp(points[1],.5),points[1].clone().lerp(points[2],.5));
        let room=.21;
        for(const other of sides)for(let j=armJoint(other);j<armJoint(other)+3;j++){
          const a=world(threat.pose[j].at),ab=world(threat.pose[j+1].at).sub(a);
          for(const point of points){
            const ac=point.clone().sub(a);
            room=Math.min(room,ac.addScaledVector(ab,-clamp(ab.dot(ac)/ab.lengthSq())).length());
          }
        }
        deflect[branch]=smooth((.21-room)/.082);
        if(deflect[branch])drift.copy(high.normalize()).multiplyScalar(-.191*smooth((1.12-gap)/.5)/u);
      }
      let kick:Quaternion|undefined;
      const slide=deflect[branch]*smooth(beat/1.75)*(1-smooth((beat-4)/5));
      if(slide){
        const vector=pose[arm+1].at.clone().sub(shoulder).normalize();
        const lift=reaching?.5+.72*smooth(-vector.y/.54):.57;
        const swing=reaching?-.13*clamp(vector.y/.4,-1,1):0;
        const up=vector.clone().cross(v(0,1,0)).normalize();
        kick=yawPitch(swing*slide).multiply(new Quaternion().setFromAxisAngle(up,lift*slide));
        for(let i=arm;i<arm+2;i++){
          pose[i].rotation.premultiply(kick);
          if(i===arm)pose[i+1].at.sub(shoulder).applyQuaternion(kick).add(shoulder);
        }
        wrist.sub(shoulder).applyQuaternion(kick).add(shoulder);
      }
      // Choose the wrist arc in the launch frame. Comparing it to a
      // turning chest each tick can reverse that arc near half a turn.
      const start=from[Joint.Chest].rotation;
      const hand=from[palm].rotation.clone().slerp(start.clone().multiply(yawPitch(-side*1.32)),peel)
        .premultiply(chest.clone().multiply(start.clone().invert())).slerp(raw[palm].rotation,recover);
      hand.multiply(yawPitch(side*.36*flare,-.1*flare,side*(reaching?2.53:1.46)*flare));
      if(kick)hand.premultiply(kick);
      if(reaching){
        const finger=v(0,-1,0).applyQuaternion(hand),fore=wrist.clone().sub(pose[arm+1].at).normalize();
        const align=new Quaternion().setFromUnitVectors(finger,fore);
        const bend=finger.angleTo(fore);
        const unfold=Math.min(.18*beat,.66,Math.max(0,bend-.90)*.72);
        if(unfold)hand.premultiply(new Quaternion().slerp(align,unfold/bend));
      }
      {
        const lastPalm=yawPitch(-guards[branch]).multiply((shown??from)[palm].rotation);
        const arc=lastPalm.angleTo(hand);
        if(arc>dt*28)hand.slerp(lastPalm,1-dt*28/arc);
      }
      grip(pose,arm,wrist,v(0,-1).applyQuaternion(hand),v(0,0,1).applyQuaternion(hand),.16+.31*recover-.14*flare,.54+.43*flare);
    }
    // Keep the driver's cache pristine for the next input and same-tick draw.
    if(drift.lengthSq()){
      const shift=smooth(beat/3.5)*(1-smooth((beat-4)/Math.min(land-4,7)));
      if(shift)for(const joint of pose)joint.at.addScaledVector(drift,shift);
    }
    if(beat>land*.38)clearLegs(pose,f.origin,u,actors[s.actor],guards,dt);
    shown=pose;
    actor.frame={...f,pose};
  }
  const landing=createJumpSettle();
  return {
    apply<T extends Frame>(s:MatchState,actors:readonly Actor<T>[],ball:Vector3){
      apply(s,actors,ball);
      landing.apply(s,actors);
    },
    reset(){fold.reset();board.reset();room.reset();spacing.reset();reset();landing.reset();}
  };
}

// A released jumper or airborne dunker can preserve the follow-through at a swat.
// Its animated shoes descend well after native air has cleared. Receive the
// lower forefoot first, then let the opposite knee fold into the landing.
function createJumpSettle(){
  let slot=-1,last=-Infinity,first=0,high=0,touch=Infinity,rebound=Infinity;
  let hit=false,shown:Pose|undefined;
  function reset(){
    slot=-1;last=-Infinity;touch=rebound=Infinity;hit=false;shown=undefined;
  }
  function apply<T extends Frame>(s:MatchState,actors:readonly Actor<T>[]){
    if(s.live<last||s.live-last>.056)reset();
    const actor=actors[s.owner],p=s.players[s.owner],f=actor?.frame;
    if(!p||!f||s.stop||s.ultimate||s.oop||s.rimHit)return reset();
    const jumper=s.phase===P.Shot&&p.actionId===A.Jumper&&!f.contact&&!f.guided;
    const dunk=s.phase===P.Dunk&&p.actionId===A.Dunk_Tomahawk;
    if(!s.blocked&&p.z>.14&&(jumper||dunk)){
      const low=sides.map(side=>{
        const shoe=f.pose[legJoint(side)+2];
        return (shoe.at.y+f.origin.y-tread(shoe.rotation))*actor.b.unit;
      });
      first=low[0]<low[1]?0:1;
      slot=p.index;last=s.live;high=Math.min(...low);touch=rebound=Infinity;hit=false;shown=undefined;
      return;
    }
    if(slot<0)return;
    const q=s.players[slot],subject=actors[slot],frame=subject.frame;
    if(!frame||q.down||q.stun||frame.contact||frame.guided||
       (q.actionId!==A.Idle&&q.actionId!==A.Block))return reset();
    if(last===s.live){
      if(shown)subject.frame={...frame,pose:shown};
      return;
    }
    const {pose,origin}=frame,u=subject.b.unit;
    const feet=sides.map(side=>pose[legJoint(side)+2]);
    const height=Math.min(...feet.map(foot=>(foot.at.y+origin.y-tread(foot.rotation))*u));
    if(!hit){
      const defender=s.players[s.actor];
      if(!s.blocked||s.phase!==P.Loose||slot!==p.index||!defender||defender.team===q.team||
         defender.actionId!==A.Block||high<.22||height<high-.14)return reset();
      hit=true;
    }
    const dt=s.live-last;
    last=s.live;shown=undefined;
    if(!Number.isFinite(touch)){
      if(slot!==p.index||!s.blocked||s.phase!==P.Loose||q.actionId!==A.Idle||q.z||q.air)return reset();
      if(height>.26)return;
      if(height<.006)touch=s.live;
    }
    const age=s.live-touch;
    if(age>=.371)return reset();
    // A second leap owns the next takeoff. Unwind only the extra flexion
    // during the first three airborne samples. Neither shoe is delayed.
    if(q.actionId===A.Block)rebound=Math.min(rebound,s.live-dt);
    const weight=1-smooth((s.live-rebound)/.070);
    if(!weight)return reset();
    const descent=1-smooth(height/.26);
    const sink=clamp(age/.106);
    const depth=.112*(1-(1-sink)**2.44)*(1-smooth((age-.112)/.256));
    const load=weight*(.014*descent*(1-smooth(age/.155))+depth);
    const late=weight*.066*descent*(1-smooth(age/.024));
    if(!load&&!late)return;
    const copy=pose.map(j=>({at:j.at.clone(),rotation:j.rotation.clone()}));
    const shift=v(0,-load/u,0);
    const lean=new Quaternion().setFromAxisAngle(v(q.faceY,0,-q.faceX).normalize(),load*.52);
    const base=pose[Joint.Hip].at;
    for(const joint of copy){
      joint.at.sub(base).applyQuaternion(lean).add(base).add(shift);
      joint.rotation.premultiply(lean);
    }
    for(const [i,side]of sides.entries()){
      const j=legJoint(side),foot=copy[j+2],old=feet[i],goal=old.at.clone();
      if(i!==first)goal.y+=late/u;
      const ahead=v(0,0,1).applyQuaternion(old.rotation).setY(0).normalize();
      const across=v(ahead.z,0,-ahead.x);
      foot.at.copy(reach(copy,j,copy[j].at,goal,ahead,hipY-kneeY,kneeY-ankleY,across));
      foot.rotation.copy(old.rotation);
    }
    shown=copy;subject.frame={...frame,pose:copy};
  }
  return {apply,reset};
}
