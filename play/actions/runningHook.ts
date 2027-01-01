import {soleHeight} from '../../toon/shoes';
import { Matrix4, Quaternion, type Vector3 } from 'three';
import { EWebAction as A, PlayPhase as P, WebActionFlags as F, type MatchState, type PlayerState } from '../../../sim/types';
import { Joint, legJoint, armJoint, armLength, clamp, foreLength, mix, smooth, v } from '../../toon/mesh';
import { grip, reach, yawPitch, type Pose } from '../../toon/rig';
import type { Side } from '../../toon/roster';
import { ScoreStyle, scoringStyle } from './scoringStyle';

export function runningHook(s:MatchState,p:PlayerState,unit=0) {
  const post=p.ultName==='Skyhook'&&p.actionSpan>1;
  if(p.actionId!==A.HookShot||scoringStyle(p)!==ScoreStyle.RunningHook||
     !p.actionSide||s.owner!==p.index||s.stop||s.blocked||s.oop||
     p.down||p.stun||((s.ultimate||p.actionFlags&F.Ultimate)&&!post&&p.ultName!=='Running Skyhook'))return;
  const held=s.phase===P.Carry;
  const released=!!(p.actionFlags&F.ReleasePassed);
  if(held?released:s.phase!==P.Shot||!released)return;
  const side:Side=p.actionSide<0?1:-1;
  const t=p.actionPhase,beat=(a:number,b:number)=>smooth((t-a)/(b-a));
  // IvSa_q2trjY 2827-2875: carry the last stride into the opposite shoe.
  // 2881-2905: load, then roll through the toe before opening in flight.
  const load=beat(0,.24)-beat(.25,.42),drive=beat(.18,.48)-beat(.65,.91);
  const turn=beat(.05,.47)-beat(.69,1);
  // Fold the legs into the strike, then take most of the load as the
  // post accepts weight and the second foot comes underneath.
  const land=.37*beat(.78,.87)+.63*beat(.836,.906)-beat(.91,1);
  // Absorb the strike after the post reaches the floor, then blend
  // into the stance filter before the next stride.
  // Scale the loading response when the stance filter would otherwise
  // give a short rig less than 84 mm of compression.
  const absorb=unit?clamp((.084/unit-4)/.5):0;
  const yieldLoad=(.65+.36*absorb)*(beat(.84,.93)-beat(.93,1))
    +.22*absorb*(beat(.85,.94)-beat(.94,1))
    +.15*(beat(.85,.925)-beat(.925,1));
  const wind=beat(.18,.51)-beat(.58,.845);
  const shield=beat(.16,.46)-beat(.59,.98);
  // Separate the airborne arc from leg extension. Keep reaching
  // through release as the shot stance starts to lower the hips.
  const push=beat(.24,.5)-beat(.66,.88),reachUp=beat(.59,.67)-beat(.67,.81);
  const rim=Math.atan2((p.team?-1:1)*(s.courtLen*.5-s.rimInset)-p.x,-p.y);
  return {
    // The shot stance already wants to crouch when the hand opens.
    // Feed it in over the descent, before the landing leg takes weight.
    landingWeight:clamp((t-.60)/.18),
    // Hand the remaining compression to the stance filter while the
    // direct sink unwinds. Neither term contributes to airborne lift.
    recovery:(5.2+.54*absorb)*beat(.89,.98),
    transfer:clamp((t-.89)/.11)**2,
    side,absorb,active:true,lift:0, // Core supplies the complete arc through p.z.
    sink:7*load+4*land+yieldLoad-2.5*push-1.2*reachUp,turn:.49*turn,twist:.53*turn,
    pitch:.21*load-.06*drive,roll:.12*drive,
    socket(){}, // Keep the stock pickup until the solved wrist takes contact.
    // The guide shoulder leads. Let the hips unwind before the chest
    // without steering the planted shoe or the driver's next stride.
    orient(hips:Quaternion,chest:Quaternion,gaze:Quaternion){
      if(post){
        // Present the guide shoulder to the rim. The shooting side stays
        // behind the torso until the wrist rolls over the top.
        const blade=beat(0,.35)-beat(.67,.97);
        hips.slerp(yawPitch(rim+side*1.07,.12*load),blade);
        chest.slerp(yawPitch(rim+side*1.52,.16*load,side*.09*drive),blade);
        gaze.slerp(yawPitch(rim+side*.16,-.25-.12*drive),beat(0,.24)-beat(.78,1));
        return;
      }
      hips.premultiply(yawPitch(side*.26*wind));
      chest.premultiply(yawPitch(side*.55*shield));
      gaze.slerp(yawPitch(rim+side*.065*shield,-.26-.12*drive),beat(0,.32)-beat(.79,1));
    },
    // Roll the pelvis under the resolved spine before solving the legs.
    // The push carries the driving hip up, then yields over the landing foot.
    transferWeight(hips:Quaternion){
      const load=beat(.18,.27)-beat(.27,.39);
      const pass=beat(.36,.48)-beat(.48,.69);
      const receive=beat(.77,.916)-beat(.916,1);
      const bank=.05*load+.095*pass+.055*receive;
      if(bank)hips.multiply(yawPitch(0,0,side*bank));
    },
    support(leg:Side){return leg!==side&&((t>=.145&&t<.38)||(t>=.84&&t<.92));},
    step(leg:Side,goal:Vector3,rise:number,dir:(x:number,y:number,z:number)=>Vector3){
      const post=leg!==side,w=beat(0,.14)-beat(post?.93:.82,1);
      // Start unfolding the compact stride before release so the free
      // foot can follow the knee down instead of catching up at touchdown.
      const swing=drive-absorb*.15*(beat(.51,.72)-beat(.72,.88));
      // Unfold the raised leg while the outside arm is still climbing.
      // Let the push leg lengthen before it returns under the pelvis.
      const unfold=beat(.44,.612)-beat(.612,.88);
      // Let the push shoe return continuously instead of holding its clearance through release.
      const extend=beat(.39,.55)-beat(.55,.73);
      const lead=post?12-21*beat(.29,.575)+9*beat(.61,.83):-11+24*drive;
      // Keep the toe under the turning hip through extension. Let the
      // shoe trail only once the knee has unloaded.
      const width=post?8+2*(beat(.2,.38)-beat(.38,.57)+beat(.62,.84)):8;
      // Find the return stride before contact. Hold the outsole down
      // while the knee yields, then hand lift back to the gait.
      goal.lerp(dir(leg*width,0,lead),post?beat(0,.14)-beat(.64,.84):w);
      // Let the driving leg unfold through release and recoil as
      // the feet return under the hips.
      const knee=16+1.6*beat(.38,.49)-6*beat(.49,.73)+2.4*beat(.73,.86);
      const returnStep=knee*swing-(2.3-.91*absorb)*unfold+absorb*1.35*(beat(.78,.87)-beat(.87,.96));
      return mix(rise,post?5*(1-beat(.04,.145))+4*(beat(.38,.535)-beat(.535,.84))-1.9*extend:returnStep,w);
    },
    heel(leg:Side,pitch:number){
      const point=.05*(beat(.67,.745)-beat(.745,.83));
      return mix(pitch,leg===side?.36*drive+point:.515*(beat(.225,.425)-beat(.445,.86)),
        beat(0,.15)-beat(leg===side?.8:.93,1));
    },
    finish(pose:Pose,last:Quaternion,dt:number,init:boolean,contact:boolean,
      ball:Vector3,origin:Vector3,r:number){
      // Recycle the former push shoe after toe-off, without feeding a
      // shorter target back into the stance solver or steering the landing.
      if(t>.50&&t<.84){
        const post=legJoint(side===1?-1:1),hip=pose[post].at;
        const knee=pose[post+1].at,shoe=pose[post+2];
        const along=v(0,0,1).applyQuaternion(shoe.rotation);
        const sole=shoe.at.y+origin.y-soleHeight(-Math.asin(clamp(along.y,-1,1)));
        along.setY(0).normalize();
        const trail=hip.clone().sub(shoe.at).dot(along);
        if(sole>0&&trail>0){
          const u=(t-.50)/.34;
          // A smooth pulse peaks before the ankle would otherwise start
          // catching up. Both ends rejoin with zero added velocity.
          const w=16*u*u*(1-u)*(1-u)*(1.5-u)*smooth(sole/3);
          const goal=shoe.at.clone().addScaledVector(along,.20*trail*w);
          goal.y+=(hip.y-shoe.at.y)*.016*w;
          const pole=knee.clone().sub(hip);
          const lateral=v(1,0,0).applyQuaternion(shoe.rotation);
          shoe.at.copy(reach(pose,post,hip,goal,pole,hip.distanceTo(knee),knee.distanceTo(shoe.at),lateral));
        }
      }
      const j=armJoint(side),shoulder=pose[j].at,wrist=pose[j+2];
      const chest=pose[Joint.Chest].rotation;
      const local=(x:number,y:number,z:number)=>v(side*x,y,z).applyQuaternion(chest);
      const lat=v(1).applyQuaternion(chest);
      function hand(tip:Vector3,normal:Vector3){
        const y=tip.normalize().negate(),x=v().crossVectors(y,normal).normalize();
        return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x,y,v().crossVectors(x,y)));
      }
      // Receive across the belt. The elbow trails the ball as the hand
      // turns underneath it, before the longer swing outside the shoulder.
      const open=beat(.125,.43),sweep=beat(.17,.612),snap=beat(.615,.805);
      const angle=-.87+2.16*sweep,c=Math.cos(angle),h=Math.sin(angle);
      const radial=local(c,h,0),roll=.5*beat(.36,.58);
      const normal=local(-h*Math.cos(roll),c*Math.cos(roll),Math.sin(roll));
      const bend=.88*snap-.4*(beat(.41,.63)-snap);
      const direction=radial.clone().multiplyScalar(Math.cos(bend)).addScaledVector(normal,Math.sin(bend));
      direction.add(local(0,0,.32*(beat(.29,.46)-beat(.52,.59))));
      normal.multiplyScalar(Math.cos(bend)).addScaledVector(radial,-Math.sin(bend));
      const q=hand(local(-.32,-.12,1),local(-1,.48,0))
        .slerp(hand(direction,normal),beat(.14,.47));
      // Let the arm give a little as the palm rolls over, taking speed
      // out of the steep part of the return before the shoe lands.
      const recover=beat(.63,.99)+.035*(beat(.63,.735)-beat(.735,.85));
      q.slerp(wrist.rotation,1-beat(0,.025)+recover);

      // The elbow opens outside the shoulder on the rise (2911–2919).
      // Hand the reach over to the crown lift before the final offer so
      // the last part of the swing follows the original ball path.
      const reachOut=2.25*(beat(.32,.49)-beat(.45,.585));
      const carry=1.8*(beat(.39,.54)-beat(.535,.585))+reachOut;
      const extension=11+carry+10*beat(.16,.52)+6.7*beat(.535,.63),depth=3;
      const lane=depth+4*beat(.55,.68);
      const sweepPoint=radial.multiplyScalar(Math.sqrt(extension*extension+depth*depth-lane*lane))
        .add(local(0,0,lane+12*(1-open)));
      // Receive in front of the shooting shoulder. Leave room for the
      // sphere between the forearms as the chest turns behind it.
      const target=local(-3,-10+5*load,16).lerp(sweepPoint,open).add(shoulder);
      if(open<1)target.add(local(3*load,0,.86*r+1.25*load*load).multiplyScalar(1-open));
      // Open the elbow under the ball, then roll off the fingertips.
      // Pivot about the grip so the hand arc cannot redirect the shot.
      const offer=beat(.47,.575)-beat(.575,.625);
      const socket=offer>0?v(0,-3.74,r+1.15).applyQuaternion(q):undefined;
      if(socket){
        const axis=target.clone().sub(shoulder).cross(socket).normalize();
        q.premultiply(new Quaternion().setFromAxisAngle(axis,.32*offer));
      }
      if(!init)q.copy(last.clone().rotateTowards(q,dt*16));
      if(socket)target.add(socket).sub(v(0,-3.74,r+1.15).applyQuaternion(q));
      if(post&&held&&contact&&t<.2){
        // Pick up the actual post grip before swinging the ball to the far side.
        const incoming=ball.clone().sub(origin).sub(v(0,-3.74,r+1.15).applyQuaternion(q));
        target.lerp(incoming,1-beat(0,.2));
      }
      const pole=local(.66*(1-open),-.84*(1-open),-.68-.32*open)
        .lerp(pose[j+1].at.clone().sub(shoulder).normalize(),beat(.66,.94));
      // Let the extended arm descend through the space in front of the
      // chest instead of cutting a straight chord back to the shoulder.
      const arc=Math.sin(Math.PI*recover);
      const length=mix(target.distanceTo(shoulder),wrist.at.distanceTo(shoulder),recover);
      target.lerp(wrist.at,recover).sub(shoulder).add(local(4,0,14*arc).multiplyScalar(arc))
        .setLength(length).add(shoulder);
      pole.add(local(.28,.85,-.52).multiplyScalar(arc));
      const cuff=reach(pose,j,shoulder,target,pole,armLength,foreLength,lat);
      // The humerus crosses the chest lateral axis twice. Transport its
      // frame through abduction so a parallel reference cannot flip the
      // sleeve or change the fitted shoulder's quaternion hemisphere.
      const axis=pose[j+1].at.clone().sub(shoulder).normalize();
      const swing=new Quaternion().setFromUnitVectors(local(1,0,0),axis)
        .multiply(chest).multiply(new Quaternion().setFromAxisAngle(v(0,0,1),side*Math.PI/2));
      pose[j].rotation.slerp(swing,1-beat(.92,1));
      const fingers=v(0,-1).applyQuaternion(q),palm=v(0,0,1).applyQuaternion(q);
      const center=cuff.clone().addScaledVector(palm,r+1.15).addScaledVector(fingers,3.74);
      const carrying=held&&contact;
      if(carrying)ball.copy(center).add(origin);
      grip(pose,j,cuff,fingers,palm,.14+.17*snap,.72,carrying?{center,radius:r,roll:.6*beat(.55,.65)}:undefined);

      // Fold the forearm across the exposed ribs as the ball rises.
      // The elbow trails the wrist to leave room for the face.
      const g=armJoint(side===1?-1:1),root=pose[g].at,guide=pose[g+2];
      const peel=beat(.18,.35),guard=beat(.23,.48)-beat(.64,.91),rest=beat(.69,1);
      // Lead the reach with the palm so the inward turn is already underway
      // when the incoming dribble gives way to the pocket.
      const gather=beat(0,.09),turnIn=.4+.6*gather;
      const hold=hand(local(.5*gather,-.12,1),local(1,.48,0));
      const seat=center.clone().sub(v(0,-3.74,r+1.15).applyQuaternion(hold));
      seat.lerp(local(-7,-15,11).add(root),1-(.25+.75*gather));
      // Keep the wrist tucked as the fingers wrap, easing out before peel.
      seat.add(local(0,0,-2).multiplyScalar(gather-beat(.12,.18)));
      hold.slerp(guide.rotation.clone().slerp(hand(local(.1,-.14,1),local(1,-1.15,0)),.48),1-turnIn);
      const goal=seat.lerp(local(-7-6*guard,-12+10*guard,14-7*guard).add(root),peel)
        .lerp(guide.at,rest);
      if(post&&t<.14)goal.lerp(guide.at,1-beat(0,.14));
      const elbow=local(-.66,-.84,-.68-.65*guard).lerp(pose[g+1].at.clone().sub(root).normalize(),rest);
      const support=reach(pose,g,root,goal,elbow,armLength,foreLength,lat);
      const fore=support.clone().sub(pose[g+1].at);
      hold.slerp(hand(fore.add(local(-1.6*guard,.9*guard,0)),local(1,.2,0)),peel).slerp(guide.rotation,rest);
      grip(pose,g,support,v(0,-1).applyQuaternion(hold),v(0,0,1).applyQuaternion(hold),
        .13+.16*peel,.55,carrying?{center,radius:r}:undefined);
    },
  };
}
