import {supportPhase} from './stepSupport';
import { Matrix4,Quaternion,type Vector3 } from 'three';
import { EWebAction as A,PlayPhase as P,WebActionFlags as F,type MatchState,type PlayerState } from '../../../sim/types';
import { Joint,armJoint,legJoint,armLength,foreLength,hipY,kneeY,ankleY,shoulderY,clamp,mix,smooth,v } from '../../toon/mesh';
import { grip,reach,torso,yawPitch,type Pose } from '../../toon/rig';
import { sides,type Body,type Side } from '../../toon/roster';
import { soleHeight } from '../../toon/shoes';
import { ScoreStyle,scoringStyle } from './scoringStyle';

type Frame={pose:Pose;origin:Vector3;ball:Vector3;contact:boolean;guided:boolean};
const pulse=(t:number,a:number,b:number,c:number)=>smooth((t-a)/(b-a))*smooth((c-t)/(c-b));

// Short acceleration and braking ramps keep the swing speed nearly
// proportional to court travel through the middle of the stride.
function swingProgress(t:number,ramp:number){
  const d=Math.min(t,1-t);
  const area=d<ramp?d*d/(2*ramp):d-ramp/2;
  const progress=area/(1-ramp);
  return t<.5?progress:1-progress;
}

// One transfer, followed by the earned stride and a separate shooting clock.
// Remember the physical pocket, never the suffix of a mirrored clip.
export function createBetweenPickup(b:Body){
  const u=b.unit,front=v(),left=v(),axis=v(),ball=v(),goal=v(),pole=v(),hip=v(),root=v();
  const pelvis=new Quaternion(),chest=new Quaternion();
  const normal=v(),fingers=v(),x=v(),y=v(),z=v(),basis=new Matrix4(),turn=new Quaternion();
  const palm=(out:Quaternion,n:Vector3,f:Vector3)=>{
    y.copy(f).normalize().negate();
    x.crossVectors(y,n).normalize();
    z.crossVectors(x,y);
    return out.setFromRotationMatrix(basis.makeBasis(x,y,z));
  };
  const legs=sides.map(()=>({at:v(),start:v(),knee:v(),pole:v(),q:new Quaternion(),from:new Quaternion()}));
  const arms=sides.map(()=>({q:new Quaternion(),at:v(),entry:new Quaternion(),start:v()}));
  const last=v(),take=v(),prior=v(),priorHip=v(),startHip=v(),bend=v(),set=new Quaternion();
  const landing=v(),post=v(),press=v(),trail=v(),stepAxis=v(),guardSpeed=v();
  let serial=-1,carry=-1,shot=-1,received=-Infinity,high=false,posted=false;
  let planted=false,onset=0,height=0,entryHeight=0;
  let side:Side=1,ready=false;
  let possession:MatchState['possessionId'];
  function reset(){
    serial=carry=shot=-1;
    received=-Infinity;
    guardSpeed.set(0,0,0);
    posted=ready=false;
  }
  function capture(){
    take.copy(last);
    startHip.copy(priorHip);
    for(const arm of arms){arm.entry.copy(arm.q);arm.start.copy(arm.at);}
    for(const leg of legs){leg.start.copy(leg.at);leg.pole.copy(leg.knee);leg.from.copy(leg.q);}
  }
  function save(pose:Pose,origin:Vector3,z:number){
    height=z;prior.copy(origin);
    priorHip.copy(pose[Joint.Hip].at);
    last.copy(ball);
    for(const s of sides){
      const w=pose[armJoint(s)+2],a=arms[s===1?1:0];
      const j=legJoint(s),leg=legs[s===1?1:0];
      leg.at.copy(pose[j+2].at);
      leg.knee.subVectors(pose[j+1].at,pose[j].at).normalize();
      leg.q.copy(pose[j+2].rotation);
      a.q.copy(w.rotation);
      a.at.copy(w.at);
    }
    ready=true;
  }
  return (s:MatchState,p:PlayerState,frame:Frame,dt:number,init:boolean,r:number,eligible:boolean)=>{
    const {pose,origin}=frame,a=p.actionId,t=p.actionPhase,id=p.actionSerial;
    if(init||dt<=0||dt>.05||possession!==s.possessionId)reset();
    possession=s.possessionId;
    if(!eligible||!frame.contact||frame.guided||s.phase!==P.Carry||s.owner!==p.index||
       s.stop||s.blocked||s.ultimate||s.oop||s.freeze||s.paused||p.stun||p.down||(p.actionFlags&F.ReleasePassed))
      return reset();
    const tagged=scoringStyle(p)===ScoreStyle.BetweenRetreat;
    const cross=tagged&&(a===A.Crossover_L||a===A.Crossover_R)&&
      (p.pose==='OB_Between_L'||p.pose==='OB_Between_R')&&!p.actionFlags;
    const shooting=tagged&&a===A.StepBack&&p.actionSpan>1;
    const stride=a===A.Dribble&&scoringStyle(p)===ScoreStyle.Ordinary&&p.pose==='None'&&
      !(p.actionFlags&~(F.Loop|F.ContactActive));
    if(!cross&&!shooting&&!stride||(!shooting&&(p.air||p.z>.005)))return reset();
    ball.subVectors(frame.ball,origin);
    front.set(p.faceX,0,p.faceY).normalize();
    left.set(front.z,0,-front.x);
    const lane=(s.ballX-p.x)*left.x+(s.ballY-p.y)*left.z;
    // A sample between the two Core hand sockets can be centred.
    // Only the descending, already tracked split can bridge that sample.
    const transit=cross&&serial>=0&&serial===id&&Math.abs(lane)<=.06&&t>.4&&t<.5&&
      !Number.isFinite(received)&&s.ballZ<height;
    if(!transit&&!(Math.abs(lane)>.06))return reset();
    if(cross&&serial===id&&(shot>=0||carry>=0))return reset();
    if(cross&&serial!==id){
      if(!ready||t>.22||(serial>=0&&carry<0))return reset();
      serial=id;carry=shot=-1;posted=false;received=-Infinity;
      side=lane<0?1:-1;
      // Compare adjacent Core heights. The visible socket can lag on a fast dribble.
      high=s.ballZ>height;
      entryHeight=height;
      guardSpeed.set(0,0,0);
      onset=s.live;
      capture();
      press.copy(legs[side>0?0:1].start).add(prior);
      legs[side>0?1:0].start.add(prior);
      stepAxis.copy(left).multiplyScalar(side);
    }
    if(stride){
      if(serial<0||shot>=0||side*lane<0||s.live-received>.36||
         (carry<0?id!==serial+1||!p.crossAge:id!==carry)||s.ballZ<last.y*u-.05){
        reset();return save(pose,origin,s.ballZ);
      }
      if(carry<0)carry=id;
    }
    if(shooting&&side*lane<0)return reset();
    if(shooting&&shot!==id){
      if(!ready||serial<0||s.live-received>.36||t>.04||id!==(carry<0?serial:carry)+1)return reset();
      shot=id;capture();
      onset=s.live-dt;
    }
    if(shooting&&t>=.51)return reset();
    if(cross){
      if(!transit&&side*lane>0)received=s.live;
      else if(Number.isFinite(received))return reset();
    }
    axis.copy(left).multiplyScalar(side);
    const incoming=cross&&(transit||side*lane<0);
    const age=stride?s.live-received:0;

    const fade=stride?1-smooth((age-.20)/.15):shooting?1-smooth((t-.35)/.16):1;
    const low=cross?pulse(t,.21,.53,1):0;
    const yaw=Math.atan2(front.x,front.z);
    const point=(out:Vector3,l:number,h:number,d:number)=>out.copy(axis).multiplyScalar(l).addScaledVector(front,d).setY(h);

    // X25 F16-32. Drive the existing pound diagonally through the split.
    // On a rising entry keep the live outside catch until the throw.
    if(cross){
      if(incoming){
        const send=clamp(t/.5);
        const l=take.dot(axis)*u,d=take.dot(front)*u;
        const enter=smooth(t/.125);
        const longPost=clamp(legs[side>0?0:1].start.dot(front)*u/.25);
        const depth=high?mix(d,.47,enter)-.36*smooth((t-.399)/.111):
          mix(d,.11,send)+(.075+.17*longPost)*pulse(t,0,.132,.5)+(.06+.38*send**3)*send*(1-send);
        const lift=high?clamp(entryHeight-take.y*u+.07,0,.20)*(1-smooth(t/.31)):0;
        point(ball,high?mix(l,0,smooth((t-.30)/.235)):mix(l,0,send+.09*Math.sin(Math.PI*send)),
          Math.max(r*u,s.ballZ-lift),depth).multiplyScalar(1/u);
      }else{
        // Stay behind the receiving calf until clear of the outside edge.
        const rise=clamp((s.ballZ-r*u)/.62);
        const l=.54*rise*(.94+1.16*rise-1.1*rise*rise)-.07*smooth((rise-.72)/.28);
        const d=.11-.18*Math.sin(Math.PI*rise)*(.76+.24*smooth(rise/.32))+.135*smooth((rise-.6)/.4);
        point(ball,l,Math.max(r*u,s.ballZ),d).multiplyScalar(1/u);
      }
    }else if(stride){
      // Finish the wrap outside the thigh. Let the elbow fold as the
      // stance closes, leaving the inward gather to the actual shot.
      const close=smooth(age/.24);
      point(goal,.47-.035*close,s.ballZ,.245+.025*close).multiplyScalar(1/u);
      ball.lerp(goal,fade);
    }

    // Scale the receiving stride by leg reach. Keep the original post
    // through the bounce and leave shoe clearance when the rear foot lands.
    const reachM=(hipY-ankleY)*u;
    const plant=.32,brakeAt=plant+.48*reachM;
    // Land on the receiving shoe before the hip moves across it.
    if(cross&&!posted){
      point(post,.34/u,0,.205/u).add(origin);
      trail.copy(origin).addScaledVector(axis,(.34-.045*reachM)/u).addScaledVector(front,-.13/u);
      // Keep the brake target in the original court frame through turns.
      landing.copy(post).addScaledVector(stepAxis,.77*reachM/u).addScaledVector(front,-.145/u);
      posted=!incoming;
    }
    // Measure stride along the original court direction, even as the player turns.
    const travel=posted?Math.max(0,bend.subVectors(origin,post).dot(stepAxis)*u+.34):0;
    if(!shooting)planted=travel>=brakeAt;
    const stancePhase=shooting?supportPhase(p):t;
    const push=shooting?pulse(stancePhase,0,.079,.17):0;
    // The first knee yields into the stop before the opposite leg
    // accepts the reload. Only stance follows delayed first flight.
    const brake=shooting?pulse(stancePhase,.19,.29,.414):0;
    const reload=shooting?pulse(stancePhase,.265,.365,.47):0;
    const accept=stride?smooth((travel-.40)/.46)*fade:0;
    const load=cross?smooth(t/.31):fade;
    const old=pose[Joint.Hip];
    hip.copy(old.at);
    if(!shooting){
      point(goal,4*low,hipY-10-11*low,-1.6);
      if(cross){
        hip.copy(startHip);
        goal.y=mix(startHip.y,hipY-21,smooth(t/.53))+11*smooth((t-.53)/.47);
      }
      hip.lerp(goal,load);
      hip.addScaledVector(axis,-1.25*accept);
      hip.y-=2*accept;
    }else{
      // X25 F39-58: cushion the real hop, then fold into the host shot.
      const base=hipY+Math.max(0,p.z)/u;
      hip.y=mix(hip.y,base-10-4*push-6*brake-3*reload,fade);
      hip.addScaledVector(axis,2.4*brake-1.65*reload);
      hip.lerp(startHip,1-smooth(p.actionAge/.14));
      const collect=smooth(t/.12);
      point(goal,10.8-4*collect,hip.y+7+6*smooth((t-.28)/.11),17.2);
      goal.lerp(take,1-smooth(t/.095));
      ball.lerp(goal,1-smooth((t-.30)/.12));
    }
    pelvis.copy(old.rotation).slerp(yawPitch(yaw,.12,-side*.07*low),load);
    chest.copy(pose[Joint.Chest].rotation).slerp(
      yawPitch(yaw+side*(shooting?.06:.18)*load,.24+.34*low+.18*(push+brake)+.09*(accept+reload),side*.08*low),load);
    const upper=hipY-kneeY,lower=kneeY-ankleY;
    for(const leg of sides){
      const shoe=pose[legJoint(leg)+2];
      const legState=legs[leg===1?1:0];
      if(!shooting){
        const lead=leg===side;
        // Ease into an already moving split. Keep the push foot pinned until the switch.
        const land=Math.min(t/.5,(s.live-onset+.006)/.102);
        const step=lead?(posted?1:land):swingProgress(clamp(travel/plant),.24);
        // Transfer support before lifting the other shoe. A short stride
        // can end in the original lead-first gather instead.
        const stridePart=clamp((travel-plant)/(brakeAt-plant));
        const exit=lead?swingProgress(stridePart,.18):smooth((travel-brakeAt)/(.45*reachM));
        const support=stride?1-smooth((age-.29)/.07):1;
        const start=lead?legState.start:press;
        goal.copy(lead?post:trail);
        goal.y=origin.y+soleHeight(0);
        goal.lerp(start,1-step).sub(origin);
        if(lead)goal.lerp(bend.copy(landing).sub(origin).setY(soleHeight(0)),exit);
        else goal.addScaledVector(stepAxis,.51*reachM*exit/u);
        shoe.at.lerp(goal,support);
        const rise=Math.min(1,2*Math.sin(Math.PI*(exit||step)));
        shoe.rotation.slerp(turn.copy(legState.from).slerp(yawPitch(yaw+leg*.13),step),support);
        const pitch=-Math.asin(clamp(z.set(0,0,1).applyQuaternion(shoe.rotation).y,-1,1));
        const sole=soleHeight(pitch);
        shoe.at.y=Math.max(shoe.at.y,sole+4*rise*support);
        if(!lead&&(step===0||(step===1&&support===1&&!exit)))shoe.at.y=sole;
      }
      if(shooting&&!p.air&&p.z<=.005&&p.actionAge<.20){
        // Catch the stride on the lead shoe before drawing the trail foot in.
        const lead=leg===side;
        const land=mix(.052,.089,smooth((legs[side>0?1:0].start.y-ankleY)/3));
        const step=lead?smooth((p.actionAge+.004)/(land+.004)):smooth((p.actionAge-land)/(.195-land));
        // If the receiving shoe has already landed, finish drawing in the
        // trailing shoe before squaring the lead foot into the gather.
        const settle=planted?(lead?smooth((p.actionAge-.10)/.095):smooth(p.actionAge/.10)):step;
        shoe.at.lerp(legState.start,1-settle);
        shoe.rotation.slerp(legState.from,1-settle);
        const pitch=-Math.asin(clamp(z.set(0,0,1).applyQuaternion(shoe.rotation).y,-1,1));
        const sole=soleHeight(pitch);
        const lift=Math.max(0,legState.start.y-sole);
        const square=lead?2*Math.sin(Math.PI*settle):
          lift*(1-settle)+Math.max(0,3-lift)*Math.sin(Math.PI*settle);
        const swing=planted?square:lead?lift*Math.sqrt(1-step):
          3.5*Math.min(1,2*Math.sin(Math.PI*step));
        shoe.at.y=mix(sole+swing,shoe.at.y,smooth((p.actionAge-.16)/.04));
      }
      const off=goal.set(leg*b.hip,0,0).applyQuaternion(pelvis);
      const dx=hip.x+off.x-shoe.at.x,dz=hip.z+off.z-shoe.at.z;
      hip.y=Math.min(hip.y,shoe.at.y-off.y+Math.sqrt(Math.max(0,(upper+lower-.04)**2-dx*dx-dz*dz)));
    }
    torso(pose,hip,pelvis,chest,pose[Joint.Head].rotation);
    for(const leg of sides){
      const j=legJoint(leg),shoe=pose[j+2];
      root.set(leg*b.hip,0,0).applyQuaternion(pelvis).add(hip);
      const flare=shooting?.08:.52+(cross?1.25*pulse(t,0,.18,.44):0);
      point(pole,leg===side?.1:-flare,0,1);
      if(stride||shooting)pole.lerp(goal.copy(pose[j+1].at).sub(root).normalize(),1-load);
      if(cross||shooting){
        const join=shooting?smooth((p.actionAge+.01)/.11):smooth(t/.24);
        pole.lerp(legs[leg===1?1:0].pole,1-join);
      }
      reach(pose,j,root,shoe.at,pole,upper,lower,left);
    }

    // Open the empty forearm across the body as the other palm meets
    // the rebound. Turn the entire palm frame before curling the fingers.
    for(const arm of sides){
      const j=armJoint(arm),wrist=pose[j+2],history=arms[arm===1?1:0];
      const catching=arm===side;
      const start=cross?smooth(t/.54):1;
      const fold=shooting?smooth(t/.11):0;
      let seat=0;
      if(shooting)seat=catching?1:fold;
      else if(catching&&!incoming)seat=smooth((s.ballZ-.42)/.28);
      else if(!catching&&incoming&&high)seat=1-smooth((t-.36)/.11);
      point(normal,catching?-.28:.84,catching?-1:-.36,.18);
      point(fingers,catching?-.17:.1,0,1);
      palm(turn,normal,fingers);
      if(shooting){
        turn.copy(history.entry).slerp(wrist.rotation,fold);
        if(catching&&t>.34){
          // Roll under the set with a single rotation while the elbow rises.
          palm(turn,point(normal,-.57,0,.82),point(fingers,.11,.99,.08));
          palm(set,point(normal,-.2,.85,.49),point(fingers,.07,-.48,.87));
          turn.slerp(set,smooth((t-.34)/.16));
        }
      }
      else if(cross&&high&&!catching)turn.slerp(history.entry,1-smooth((t-.33)/.25));
      else if(cross)turn.slerp(history.entry,1-start);
      turn.slerp(wrist.rotation,shooting&&catching?smooth((t-.47)/.04):1-fade);
      normal.set(0,0,1).applyQuaternion(turn);
      fingers.set(0,-1,0).applyQuaternion(turn);
      root.set(arm*b.shoulder,shoulderY-72,0).applyQuaternion(chest).add(pose[Joint.Chest].at);
      const counter=cross?low:stride?-smooth(age/.24):0;
      point(goal,catching?20:-12-4*counter,hip.y+(catching?1:8-5*counter),catching?4:17-4*counter);
      if(cross)goal.lerp(history.start,1-start);
      if(shooting){
        goal.copy(history.start);
        if(!catching){
          // Follow the last protective sweep into the guide hand, then yield to the grip.
          const guard=pulse(t,0,.045,.11);
          const elapsed=s.live-onset;
          goal.addScaledVector(guardSpeed,elapsed*(1-smooth(elapsed/.095)));
          goal.addScaledVector(front,2.4*guard);
          goal.y+=hip.y-startHip.y+2*guard;
        }
      }
      pole.copy(ball).addScaledVector(normal,-r-1.05).addScaledVector(fingers,-3.7);
      // On a rising entry the ball is still under the throwing hand when
      // the elbow starts to open. Follow the top of the ball until the
      // protection target is clear of the leather.
      if(cross&&high&&!catching&&incoming){
        const depth=bend.subVectors(goal,pole).dot(normal);
        // Ease across one ball diameter either side of the palm plane.
        // This keeps the exit velocity continuous as the wrist clears.
        const span=2*r;
        const lift=depth>=span?depth:Math.max(0,depth+span)**2/(4*span);
        goal.addScaledVector(normal,-lift);
      }
      goal.lerp(pole,seat).lerp(wrist.at,1-fade);
      point(pole,catching?.55:-.55,-.85,-1).normalize();
      bend.subVectors(pose[j+1].at,pose[j].at).normalize();
      const follow=shooting?smooth((t-.26)/.20):stride?1-fade:1-start;
      pole.lerp(bend,follow);
      const end=reach(pose,j,root,goal,pole,armLength,foreLength,left);
      grip(pose,j,end,fingers,normal,.26,.62,{center:ball,radius:r});
    }
    if(!shooting&&dt>0){
      const wrist=pose[armJoint(side>0?-1:1)+2].at;
      bend.subVectors(wrist,arms[side>0?0:1].at).multiplyScalar(1/dt).clampLength(0,1.8/u);
      guardSpeed.lerp(bend,1-Math.exp(-dt/.035));
    }
    frame.ball.copy(ball).add(origin);
    save(pose,origin,s.ballZ);
  };
}
