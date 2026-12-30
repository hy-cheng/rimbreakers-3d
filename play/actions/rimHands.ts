import {Matrix4,Quaternion,type Vector3} from 'three';
import {Joint,armJoint,armLength,clamp,digitIndex,foreLength,mix,smooth,v} from '../../../../src/render/toon/mesh';
import {chain,grip,reach,type Pose} from '../../../../src/render/toon/rig';
import {sides,type Body,type Side} from '../../../../src/render/toon/roster';
import {PlayPhase as P,WebActionFlags as F,type MatchState,type PlayerState} from '../../../../src/sim/types';
import {defaultRimHold,rimHeight,rimPoint,rimPull} from '../../../../src/render/3d/rimPull';
import {gameAthlete} from '../size';
import {breakaway,powerVariant} from './powerVariants';
import {rimgrazerMotion,rimgrazerVariant} from './rimgrazer';

// The blind return approaches from behind the receiving shoulder.
// Both the incoming flight and the glove use this same point in metres.
export function blindCatch(s:MatchState,p:PlayerState,u=gameAthlete(p.id).unit){
  return v(p.x+(p.team?1:-1)*23.5*u,p.z+93*u,p.y+clamp(.2*(s.ballY-p.y),-.16,.16));
}

// Both the goal and the performer evaluate this on the first dunk sample.
// Speed and lane enter the draw and can change on the way to the basket.
export function rimTake(s:MatchState,p:PlayerState){
  if(s.phase!==P.Dunk||s.owner!==p.index||s.stop||s.blocked||s.oop||s.sky||
    s.dunkCatch||(s.caller!==-1&&(s.relayReceiver??-1)>=0)||
    p.actionFlags&(F.Signature|F.ReleasePassed))return;
  if((s.ultimate||p.actionFlags&F.Ultimate)&&!breakaway(s,p))return;
  return rimgrazerVariant(s,p)??powerVariant(s,p);
}

export function rimHold(s:MatchState,p:PlayerState){
  const take=rimTake(s,p);
  return rimgrazerMotion(take)?.hold??(take==='PD1A03'?12:take==='pd2-f0000'?6:
    take==='pd2-f1943'?3:defaultRimHold(p.actionId));
}

export interface ReturnFeed {age:number;at:Vector3}

function feedHand(root:Vector3,point:Vector3,radius:number){
  const ray=point.clone().sub(root).normalize();
  const tangent=v(0,1).addScaledVector(ray,-ray.y).normalize();
  const pitch=Math.atan2(3.74,radius+1.15);
  const normal=ray.clone().multiplyScalar(Math.cos(pitch)).addScaledVector(tangent,-Math.sin(pitch));
  const fingers=ray.multiplyScalar(Math.sin(pitch)).addScaledVector(tangent,Math.cos(pitch));
  return new Quaternion().setFromRotationMatrix(
    new Matrix4().makeBasis(normal.clone().cross(fingers),fingers.negate(),normal));
}

// A grip is a point on a particular segment of the iron. Choose the arc
// while rising, then retain both contact angles through the hinged pull.
export function createRimHands(b:Body){
  const u=b.unit;
  let sweep:number|undefined,baseline=false;
  let lane=0,order=1,dipSide=1,ready=false,sink=0,lastHip=0,peak=0,back=0;
  const turns=[new Quaternion(),new Quaternion()];
  const reset=()=>{
    ready=false;sweep=undefined;sink=lastHip=peak=back=0;
    for(const arm of track)arm.at=-Infinity;
  };
  // Keep the elbow bending on its current side when the wrist passes
  // close to the shoulder during the peel. A fresh pole on the opposite
  // side can otherwise reverse a folded elbow in one sample.
  const track=sides.map(()=>({upper:v(),fore:v(),tip:v(),at:-Infinity}));
  function carry(pose:Pose,side:Side,across:Vector3,origin:Vector3,t:number,pinned:boolean){
    const j=armJoint(side),root=pose[j].at,elbow=pose[j+1].at,wrist=pose[j+2].at;
    const prev=track[side===1?1:0],dt=t-prev.at;
    const upper=elbow.clone().sub(root).normalize(),fore=wrist.clone().sub(elbow).normalize();
    if(dt>0&&dt<4&&pinned){
      const axis=wrist.clone().sub(root).normalize();
      const old=prev.upper.clone().multiplyScalar(armLength).addScaledVector(prev.fore,foreLength).normalize();
      const pole=prev.upper.clone().applyQuaternion(new Quaternion().setFromUnitVectors(old,axis));
      pole.addScaledVector(axis,-pole.dot(axis)).normalize();
      const bend=upper.clone().addScaledVector(axis,-upper.dot(axis)).normalize();
      const angle=Math.atan2(axis.dot(pole.clone().cross(bend)),pole.dot(bend));
      if(Math.abs(angle)>.3*dt&&pole.lengthSq()>.9){
        pole.applyAxisAngle(axis,Math.sign(angle)*dt*.3);
        reach(pose,j,root,wrist,pole,armLength,foreLength,across);
        upper.subVectors(elbow,root).normalize();
        fore.subVectors(wrist,elbow).normalize();
      }
    }else if(dt>0&&dt<4){
      const roll=(from:Vector3,to:Vector3,limit:number)=>{
        const turn=from.angleTo(to);
        if(turn>dt*limit){
          const delta=new Quaternion().setFromUnitVectors(from,to);
          to.copy(from).applyQuaternion(new Quaternion().slerp(delta,limit*dt/turn));
        }
      };
      roll(prev.upper,upper,.24);
      const bend=upper.clone().multiplyScalar(armLength).add(root);
      const last=prev.tip.clone().sub(origin);
      const aim=wrist.clone().sub(last).clampLength(0,.164/u*dt).add(last);
      fore.subVectors(aim,bend).normalize();
      roll(prev.fore,fore,.32);
      const target=fore.clone().multiplyScalar(foreLength).add(bend);
      chain(pose,j,root,bend,target,across);
      const delta=target.sub(wrist);
      pose[j+2].at.add(delta);
      pose[j+3].at.add(delta);
      for(let k=digitIndex(side,0);k<digitIndex(side,4)+3;k++)pose[k].at.add(delta);
    }
    prev.upper.copy(upper);
    prev.fore.copy(fore);
    prev.tip.copy(wrist).add(origin);
    prev.at=t;
  }

  function prepare(pose:Pose,origin:Vector3,side:Side,feed:ReturnFeed,radius:number){
    const weight=smooth((feed.age+14)/13);
    const j=armJoint(side),root=pose[j].at,wrist=pose[j+2];
    const across=pose[Joint.LArm].at.clone().sub(pose[Joint.RArm].at).setY(0).normalize();
    const at=feed.at.clone().multiplyScalar(1/u).sub(origin);
    const grasp=feedHand(root,at,radius);
    const offset=v(0,-3.74,radius+1.15).applyQuaternion(grasp);
    const goal=wrist.at.clone().lerp(at.sub(offset),weight);
    const pole=pose[j+1].at.clone().sub(root);
    const tip=reach(pose,j,root,goal,pole,armLength,foreLength,across);
    const rotation=wrist.rotation.clone().slerp(grasp,weight);
    grip(pose,j,tip,v(0,-1).applyQuaternion(rotation),v(0,0,1).applyQuaternion(rotation),.14,.75);
  }
  function fit(pose:Pose,origin:Vector3,carrier:Side,pair:boolean,beat:number,rim:number,
      action:number,hold:number,land:number,poster:boolean,socket:Vector3|undefined,radius:number,take:ReturnType<typeof rimTake>,feed?:ReturnFeed,shielded=false){
    const draw=action===43&&!!take;
    if(beat<=(draw?-53:action===46?-17:-40)||beat>=40)return;
    // A track can end between ticks. The final held sample is one
    // interval before the first free sample, even on a fractional clip.
    // A slowed lob or shield spans several pictures per beat. Follow the
    // fractional lift.
    const approach=action===46||shielded?beat:-Math.ceil(-beat-.001);
    const t=socket?Math.min(-1,approach):beat;
    const end=Math.sign(rim),head=pose[Joint.Head].at;
    const across=pose[Joint.LArm].at.clone().sub(pose[Joint.RArm].at).setY(0).normalize();
    const centre=v(rim/u,rimHeight/u).sub(origin);
    if(t>=land){
      for(const side of sides)carry(pose,side,across,origin,t,false);
      return;
    }
    // On a baseline approach the inside arm has to come around the
    // iron from below. Pick the lane on entry and keep it for the roll.
    if(!ready)baseline=draw&&Math.abs(centre.x-pose[Joint.Hip].at.x)*u<.46;
    if(!ready||t<-17){
      // Use the shoulder line, including after a reverse. Changing the
      // court end or orbit cannot exchange the two physical arms.
      order=across.z<0?-1:1;
      lane=clamp(Math.atan2(end*across.x*order,across.z*order),-.95,.95);
      ready=true;
    }
    const step=(a:number,z:number)=>smooth((t-a)/(z-a));
    const load=step(-18,-5),strike=step(-12,-3),pull=step(0,Math.min(hold,6));
    const peel=step(hold,hold+11),release=step(hold,hold+4);
    const weight=strike*(1-peel),settle=step(hold+2,land),leave=step(Math.max(10,hold+1),land);
    const out=v(-end*Math.cos(lane),0,Math.sin(lane));
    const hip=pose[Joint.Hip].at.y+origin.y;
    const catchWeight=feed?1-smooth((feed.age-1)/9):0;
    const away=centre.clone().sub(head).setY(0).addScaledVector(out,(.457-.034*step(-7,-1)+.044*pull)/u)
      .multiplyScalar(load*(1-leave));
    if(socket){
      // Carry the forehead and the raised ball outside the front edge
      // before sweeping over it. A lob must first finish its catch.
      const highBall=smooth(((socket.y-centre.y)*u+1.04)/.80);
      const near=1-smooth((Math.abs(socket.z-centre.z)*u-.19)/.52);
      const outside=Math.max(0,.48/u+end*(head.x-centre.x),
        (.48/u+end*(socket.x-centre.x))*near*highBall);
      const aim=outside*(action===46?step(-17,-13):step(-40,-26));
      back+=clamp((aim-back)*.62,-.055/u,.056/u);
      away.x-=end*back*(1-load);
      // Some signature tracks drop their jump before the strike.
      // Continue the downward approach without raising its original crest.
      peak=Math.max(peak,hip);
      if(!take)away.y=Math.max(0,Math.min(peak,centre.y-43+.024*(-t-1)/u)-hip)*step(-20,-9);

      // Keep the original draw, then press the centre down over the
      // opening. The free ball continues another ten cm on the score.
      const height=.10+.058*Math.min(2,-t-1);
      const top=centre.clone().add(v(0,height/u)).addScaledVector(out,.1*clamp((-t-1)/3)/u);
      socket.add(away).lerp(top,step(-12,-2));
      const path=socket.clone().sub(centre).setY(0);
      const edge=step(-22,-14)*(1-step(-7,-4));
      if(edge){
        const rise=step(-19,-8);
        const high=centre.y+mix(-.92,.29,rise)/u;
        socket.y+=Math.max(0,high-socket.y)*step(-19,-14);
        const gap=(.472/u-path.length())*(1-step(-12,-7));
        if(take==='RG07'){
          // Keep the two-hand dip below the lip, then lift on the
          // open side of the face before turning in over the cylinder.
          if(t<=-17)dipSide=Math.sign(path.z*Math.cos(lane)+end*path.x*Math.sin(lane))||order;
          const brow=head.clone().add(away).sub(centre);
          const arc=Math.atan2(brow.z,-end*brow.x)+dipSide*(.89-.45*step(-12,-8));
          const swing=.466*(1-step(-12,-5))/u;
          const point=centre.clone().add(v(-end*Math.cos(arc)*swing,0,Math.sin(arc)*swing));
          socket.lerp(point.setY(socket.y),step(-22,-13)*(1-step(-8,-4)));
        }else if(gap>0)socket.addScaledVector(path.lerp(out.clone().setLength(.3/u),.4).normalize(),gap*edge);
      }
      // Bring the two-hand gather around the face before takeoff.
      // The ball and wrists make room while the feet bear weight.
      if(draw&&take==='PD1A04'){
        // Lift the paired cup over the brow while the chest advances.
        // Waiting for the last wrist roll pulls the body back from the rim.
        const high=step(-20,-9)*(1-step(-9,-6));
        const height=centre.y+.28/u;
        socket.y+=Math.max(0,height-socket.y)*high;
      }
      const headToBall=socket.clone().sub(head).sub(away);
      if(draw&&t<-23){
        if(sweep===undefined||t<=-51)sweep=Math.atan2(headToBall.z,end*headToBall.x);
        const offer=step(-53,-46)*(1-step(-37,-23));
        const arc=sweep*(1-.90*step(-53,-37));
        const span=.373/u;
        const target=v(end*Math.cos(arc)*span,headToBall.y,Math.sin(arc)*span);
        if(take==='PD1A04')headToBall.lerp(target,offer);
        else headToBall.x+=end*Math.max(0,span-end*headToBall.x)*offer;
        socket.copy(head).add(away).add(headToBall);
      }
      if(take==='pd2-f0000'&&t<-12){
        // Fold the low scoop on the near side while it comes up through
        // the cords' height. Extend over the ring once the wrists are high.
        const rise=(socket.y-centre.y)*u;
        const inside=1-smooth((Math.abs(socket.z-centre.z)*u-.10)/.49);
        const outside=.36+.08*smooth((rise+.55)/.49);
        const hold=smooth((rise+1.44)/.89)*(1-step(-19,-12));
        const waist=pose[Joint.Hip].at;
        const range=Math.hypot(centre.x-waist.x-away.x,centre.z-waist.z-away.z)*u;
        const close=1-smooth((range-.90)/.10);
        const fold=Math.max(0,outside/u+end*(socket.x-centre.x))*inside*hold*close;
        socket.x-=end*fold;
        headToBall.x-=end*fold;
      }
      const space=.347/u;
      if(shielded){
        // A tall finisher carries the ball level with the brow. Lift it
        // over the crown on the way to the rim. Pushing the body aside
        // would throw it back as the ball passes from one side to the other.
        const flat=Math.hypot(headToBall.x,headToBall.z);
        const crown=Math.sqrt(Math.max(0,space*space-flat*flat))-headToBall.y;
        // Ease on and off the crown so the ball can roll into the strike.
        const ease=.20/u,near=Math.max(0,crown+ease);
        const raise=(crown<ease?near*near/(4*ease):crown)*step(-18,-12);
        socket.y+=raise;
        headToBall.y+=raise;
      }
      if(headToBall.length()<space){
        const dy=headToBall.y,flat=headToBall.setY(0),d=flat.length();
        const above=smooth((dy*u-.09)/.17);
        const push=(Math.sqrt(space*space-dy*dy)-d)*(1-above);
        const free=draw?1-step(-31,-21):action===46?1-step(-9,-5):0;
        flat.normalize();
        away.addScaledVector(flat,-push*(1-free));
        socket.addScaledVector(flat,push*free);
        socket.y+=(Math.sqrt(space*space-d*d)-dy)*above;
      }
      const roll=(action===46?step(-17,-12):step(-32,-17))*(1-step(-5,-1));
      if(roll){
        for(const side of sides){
          if(!pair&&carrier!==side)continue;
          const root=pose[armJoint(side)].at.clone().add(away);
          const span=armLength+foreLength-.17+Math.hypot(radius+1.15,3.74);
          const ray=socket.clone().sub(root);
          socket.lerp(ray.clampLength(0,span).add(root),roll);
        }
      }
      if(feed)socket.lerp(feed.at.clone().multiplyScalar(1/u).sub(origin),catchWeight);
    }
    const tilt=rimPull(Math.min(t,hold)/60,action,hold,poster);
    const up=v(-end*Math.sin(tilt),Math.cos(tilt));
    const arms=[];
    let lift=-Infinity;
    for(const side of sides){
      if(!pair&&carrier!==side)continue;
      const j=armJoint(side),root=pose[j].at;
      const angle=lane+order*side*(pair?.73:.48);
      const radial=v(-end*Math.cos(angle)*Math.cos(tilt),-Math.cos(angle)*Math.sin(tilt),Math.sin(angle));
      const target=rimPoint(rim,angle,tilt);
      const iron=v(target.x,target.y,target.z).multiplyScalar(1/u).sub(origin);
      // The wrist sits below and outside the bar. The knuckles clear
      // its upper surface and the finger pads fold down on the inside.
      const pitch=.66+.53*release;
      const fingers=up.clone().multiplyScalar(Math.sin(pitch)).addScaledVector(radial,-Math.cos(pitch));
      const normal=up.clone().multiplyScalar(-Math.cos(pitch)).addScaledVector(radial,-Math.sin(pitch));
      const goal=iron.addScaledVector(radial,3.85+3.5*release).addScaledVector(up,-.88+1.25*release);
      if(socket){
        const turn=.48*(1-step(-5,-1));
        fingers.copy(up).multiplyScalar(Math.cos(turn)).addScaledVector(radial,Math.sin(turn));
        normal.copy(radial).multiplyScalar(-Math.cos(turn)).addScaledVector(up,Math.sin(turn));
        const frame=new Matrix4().makeBasis(normal.clone().cross(fingers),fingers.clone().negate(),normal);
        const a=pose[j+2].rotation.clone().slerp(new Quaternion().setFromRotationMatrix(frame),weight);
        if(feed)a.slerp(feedHand(root.clone().add(away),socket,radius),catchWeight);
        normal.set(0,0,1).applyQuaternion(a);
        fingers.set(0,-1,0).applyQuaternion(a);
        goal.copy(socket).addScaledVector(normal,-radius-1.15).addScaledVector(fingers,-3.74);
      }
      // Move the airborne body to the short arm's reachable height.
      // Keep both bone lengths and let the elbows lengthen under load.
      const span=socket?armLength+foreLength-.15+goal.distanceTo(socket):
        (armLength+foreLength)*(.82+.155*pull);
      const aim=socket??goal;
      const horizontal=(aim.x-root.x-away.x)**2+(aim.z-root.z-away.z)**2;
      lift=Math.max(lift,aim.y-root.y-Math.sqrt(Math.max(0,span*span-horizontal)));
      arms.push({j,side,goal,fingers,normal,radial});
    }
    if(socket){
      away.y=Math.max(away.y,step(-8,-2)*Math.max(0,lift));
      lastHip=hip+away.y;
    }else{
      if(t<=hold+.02)sink=lift;
      const follow=lastHip-hip-.025/u;
      away.y=(sink+Math.max(0,follow-sink)*(1-step(0,8)))*(1-settle);
    }
    for(const part of pose)part.at.add(away);
    if(socket&&t<(draw?-52:-30))return;
    if(socket||weight)for(const {j,side,goal,fingers,normal,radial} of arms){
      const root=pose[j].at,wrist=pose[j+2];
      if(socket){
        // Roll the grasp around the leather until both shoulders can
        // reach it, keeping each wrist at the same distance from centre.
        const ray=root.clone().sub(socket),d=ray.length();
        const offset=goal.clone().sub(socket),k=offset.length();
        ray.normalize();offset.normalize();
        const cos=clamp((d*d+k*k-(armLength+foreLength-.1)**2)/(2*d*k),-1,1);
        const projection=ray.dot(offset);
        if(projection<cos){
          const axis=offset.clone().addScaledVector(ray,-projection).normalize()
            .multiplyScalar(Math.sqrt(1-cos*cos)).addScaledVector(ray,cos);
          const roll=new Quaternion().setFromUnitVectors(offset,axis);
          normal.applyQuaternion(roll);
          fingers.applyQuaternion(roll);
          goal.copy(socket).addScaledVector(axis,k);
        }
      }
      const pole=pose[j+1].at.clone().sub(root).normalize()
        .lerp(across.clone().multiplyScalar(side).addScaledVector(out,-.42),weight);
      if(draw&&socket&&baseline){
        const lead=smooth((end*side*across.x-.15)/.58);
        if(lead){
          // Keep the inside elbow below the rising wrist. Roll forward
          // around the near edge as both palms turn over the top.
          const turn=step(-47,-40)*(1-step(-35,-28));
          pole.lerp(across.clone().multiplyScalar(side).setY(-.79),turn*lead);
          const rail=step(-30,-18)*(1-step(-7,-2));
          pole.lerp(v(-.55*end-across.z,-.62,across.x*1.35),rail*lead);
        }
      }
      const grasp=draw?step(-52,-47):Math.max(catchWeight,step(action===46?-17:-30,-15));
      const join=socket?grasp:weight;
      const to=reach(pose,j,root,wrist.at.clone().lerp(goal,join),pole,armLength,foreLength,across);
      const frame=new Matrix4().makeBasis(normal.clone().cross(fingers),fingers.clone().negate(),normal);
      const rotation=wrist.rotation.clone().slerp(new Quaternion().setFromRotationMatrix(frame),socket?1:weight);
      const previous=turns[side===1?1:0];
      if(peel>0)rotation.copy(previous.rotateTowards(rotation,.67));
      previous.copy(rotation);
      const curl=socket?.22:mix(.46,.681-.435*release,weight);
      grip(pose,j,to,v(0,-1).applyQuaternion(rotation),v(0,0,1).applyQuaternion(rotation),
        curl,socket?.76:.12,socket?{center:socket,radius}:undefined);
      if(!socket&&release<1){
        const thumb=digitIndex(side,4),pivot=pose[thumb].at.clone();
        const twist=new Quaternion().setFromAxisAngle(radial.cross(up),.60*(1-release));
        for(let k=thumb;k<thumb+3;k++){
          pose[k].at.sub(pivot).applyQuaternion(twist).add(pivot);
          pose[k].rotation.premultiply(twist);
        }
      }
    }
    // Let the off arm open outside the descending ball. The throwing
    // hand can cross this lane too, but only once the fingers unhook.
    if(t>0)for(const side of sides){
      const working=pair||side===carrier;
      const spread=working?step(hold+3,hold+8)*(1-step(hold+11,land)):
        step(2,8)*(1-step(12,land));
      if(!spread)continue;
      const j=armJoint(side),root=pose[j].at,wrist=pose[j+2].at.clone();
      const quick=working&&hold<=4;
      const open=across.clone().multiplyScalar(side*(quick?.41:.73))
        .addScaledVector(out,quick?.79:.44).setY(-.56);
      const target=open.setLength(.88*(armLength+foreLength)).add(root);
      const pole=pose[j+1].at.clone().sub(root);
      const to=reach(pose,j,root,wrist.clone().lerp(target,spread*(quick?.54:working?.42:.61)),pole,armLength,foreLength,across);
      const delta=to.clone().sub(wrist);
      pose[j+2].at.copy(to);
      pose[j+3].at.add(delta);
      for(let k=digitIndex(side,0);k<digitIndex(side,4)+3;k++)pose[k].at.add(delta);
    }
    for(const side of sides)if(t>=-18||(baseline&&draw&&t>=-47&&end*side*across.x>.15))
      carry(pose,side,across,origin,t,t<=0||(pair||side===carrier)&&t<=hold+.001);
  }
  return {reset,fit,prepare};
}
