import type {Vector3} from 'three';
import {EWebAction as A,PlayPhase as P,WebActionFlags as F,type MatchState} from '../../../../src/sim/types';
import {Joint,clamp,smooth,digitIndex,v} from '../../../../src/render/toon/mesh';
import type {Body} from '../../../../src/render/toon/roster';
import type {Pose} from '../../../../src/render/toon/rig';
import {gameBallRadius} from '../size';

export type PassActor={b:Body;frame?:{pose:Pose;origin:Vector3;contact:boolean;guided:boolean}};

export function handRoom(actor:PassActor,ball:Vector3,dribble=false){
  const {b:{unit},frame}=actor;
  if(!frame)return Infinity;
  const p=ball.clone().multiplyScalar(1/unit).sub(frame.origin),pose=frame.pose;
  const left=p.distanceToSquared(pose[Joint.LPalm].at),right=p.distanceToSquared(pose[Joint.RPalm].at);
  let gap=Math.min(left,right);
  if(dribble&&(gap*unit*unit>.24*.24||Math.max(left,right)*unit*unit<.34*.34))return Infinity;
  for(let j=digitIndex(-1,0);j<pose.length;j++)gap=Math.min(gap,p.distanceToSquared(pose[j].at));
  return Math.sqrt(gap)*unit;
}

// The receive action starts before the fingers meet the ball. For a high
// catch off a moving dribble, carry the throw along the incoming lane from
// its visible release. Return the whole ball to the fitted hands at touch.
export function createPassArrival(){
  const raw=v(),start=v(),aim=v(),lane=v(),across=v(),point=v(),shown=v();
  const hands=v(),palms=v(),scratch=v();
  let last=-Infinity,drive=-1,from=-1,to=-1,age=0,begin=0,weight=0,drawn=false;
  let possession:number|undefined;
  let phase=-1,stride=false,duration=0;
  function reset(){
    last=-Infinity;
    drive=from=to=-1;
    begin=age=weight=0;
    phase=-1;
    drawn=false;
  }
  function apply(s:MatchState,actors:readonly PassActor[],ball:Vector3){
    const dt=s.live-last,elapsed=s.playElapsed??0,total=s.playDuration??0;
    const passer=s.players[s.owner];
    if(dt===0){
      if(drawn&&s.phase===P.Pass&&s.owner===from&&s.possessionId===possession&&elapsed===age&&
         !s.stop&&passer&&(passer.actionId!==A.PassChest||passer.actionPartner===to))ball.copy(shown);
      return;
    }
    if(dt<0||dt>.025||s.possessionId!==possession)reset();
    if(!passer||s.stop||s.oop||s.ultimate||s.blocked||s.freeze||s.paused||passer.team!==s.team){
      reset();return;
    }
    const previous=drive,step=age;
    last=s.live;
    age=elapsed;
    drawn=false;
    possession=s.possessionId;
    if(s.phase!==P.Pass){
      const actor=actors[s.owner];
      drive=s.phase===P.Carry&&passer.actionId===A.Dribble&&!passer.crossAge&&
        Math.hypot(passer.vx,passer.vy)>.32&&actor?.frame?.contact&&!actor.frame.guided&&
        handRoom(actor,ball,true)<gameBallRadius+.025?s.owner:-1;
      from=to=-1;
      begin=weight=0;
      phase=-1;
      return;
    }
    drive=-1;
    if(previous===s.owner&&passer.actionId===A.PassChest&&passer.actionFlags&F.ReleasePassed&&
       !(passer.actionFlags&(F.Airborne|F.Signature|F.Ultimate|F.ContactActive))&&
       !passer.air&&!passer.down&&!passer.stun&&!passer.reach&&
       s.players.every(p=>p===passer||Math.hypot(p.x-passer.x,p.y-passer.y)>2.05)&&
       Math.abs(passer.actionAge-elapsed)<.008&&Math.abs(elapsed-dt)<.006&&total>.28){
      duration=total;
      from=previous;
      to=passer.actionPartner;
    }else if(from!==s.owner||total!==duration||Math.abs(elapsed-step-dt)>.005){
      reset();return;
    }
    const receiver=s.players[to],actor=actors[to],frame=actor?.frame;
    if(!receiver||receiver===passer||receiver.team!==passer.team||receiver.down||receiver.stun||receiver.air||!frame||
       passer.actionId===A.PassBounce||passer.actionId===A.PassLob||
       receiver.actionId===A.CatchBall&&receiver.actionPartner!==from||
       passer.actionId===A.PassChest&&passer.actionPartner!==to||
       actors.some((a,i)=>a.frame?.guided||i!==to&&a.frame?.contact)){
      reset();return;
    }
    // A low or level delivery already reaches its fitted height.
    const height=actor.b.height,meet=.716*height;
    const left=total-elapsed;
    if(!begin){
      lane.set(s.ballX-raw.x,0,s.ballY-raw.z);
      raw.set(s.ballX,s.ballZ,s.ballY);
      // Let flight keep the first three samples, including the release
      // tangent. Start only when the ball is clear of the loaded hand.
      if(elapsed<.048)return;
      weight=smooth((meet-raw.y-.015)/.10);
      if(!weight||lane.length()<dt*6||handRoom(actors[from],ball)<gameBallRadius+.09){reset();return;}
      begin=elapsed;
      lane.normalize();
      across.set(-lane.z,0,lane.x);
      // Settling on a wing shortens the reach. A player crossing the
      // lane can still be running as the catch starts. Project only the
      // component across this pass and stay within the receiver's reach.
      const horizon=left-.076;
      const along=receiver.vx*lane.x+receiver.vy*lane.z;
      const side=receiver.vx*across.x+receiver.vy*across.z;
      const moving=smooth((along-8*horizon-.8)/.6);
      const cross=clamp((receiver.x-raw.x)*across.x+(receiver.y-raw.z)*across.z+horizon*side,
        -.255*height,.255*height);
      const run=clamp(.48*height-Math.abs(cross),.225*height,.44*height);
      const wing=.315*height-.38*Math.abs(cross);
      const open=clamp(side/.43,-1,1)*(.315*height-.15*Math.abs(cross));
      aim.copy(lane).multiplyScalar(wing+(run-wing)*moving).addScaledVector(across,cross+(open-cross)*moving);
      start.copy(ball);
      return;
    }
    const gap=frame.contact?handRoom(actor,ball):Infinity;
    if(gap<=gameBallRadius+.05){reset();return;}
    const span=total-begin-.076,u=clamp((elapsed-begin)/span);
    point.subVectors(start,raw).lerp(aim,u);
    point.x+=s.ballX;point.z+=s.ballY;
    const y=clamp((elapsed-begin)/(span-.021));
    point.y=start.y+y*(meet-start.y+Math.min(.51,1.12*span)*(1-y));

    if(receiver.actionId===A.CatchBall){
      const {pose,origin}=frame,t=receiver.actionPhase,speed=Math.hypot(receiver.vx,receiver.vy);
      if(phase<0)stride=speed>1.85;
      hands.copy(pose[Joint.LFingers].at).lerp(pose[Joint.RFingers].at,.5).add(origin).multiplyScalar(actor.b.unit);
      if(stride&&phase>=0&&t>phase){
        // The hands can open on either side of the stride. Read both,
        // allowing the remaining reach to carry the pocket with the player.
        const beats=Math.max(0,(.375-t)/(t-phase)),eta=Math.min(.17,dt*beats);
        point.y+=clamp(hands.y+.008-point.y,-.04,.04)*smooth((t-.12)/.205)*.72;
        palms.copy(pose[Joint.LPalm].at).lerp(pose[Joint.RPalm].at,.5).add(origin).multiplyScalar(actor.b.unit);
        hands.addScaledVector(scratch.subVectors(hands,palms).normalize(),.044);
        hands.x+=receiver.vx*eta*.78;hands.z+=receiver.vy*eta*.78;
        hands.lerp(start,eta/(elapsed-begin+eta));
        const w=.73*smooth((t-.105)/.22);
        point.x+=(hands.x-point.x)*w;
        point.z+=(hands.z-point.z)*w;
        if(frame.contact){
          // The fitted path may still be converging from behind. Do not
          // overtake the final close or expose a second catch.
          const advance=.38*gap+gameBallRadius*smooth((2-speed)/1.2)+.09*smooth((gap-.65)/.9);
          point.addScaledVector(lane,Math.min(0,advance-scratch.subVectors(point,ball).dot(lane)));
        }
      }else if(!stride&&frame.contact){
        const side=clamp(hands.sub(point).dot(across),-.17,.17);
        point.addScaledVector(across,side*smooth((.183-left)/.089)*.48);
      }
      phase=t;
    }
    const blend=weight*smooth((gap-gameBallRadius-.05)/.106);
    point.lerpVectors(ball,point,blend);
    if(frame.contact&&handRoom(actor,point)<gameBallRadius+.05){
      // Shorten the lead in the floor plane before conceding height. A
      // closing finger can be closer than the midpoint of the two palms.
      palms.copy(ball);palms.y=point.y;
      if(handRoom(actor,palms)<gameBallRadius+.05)palms.copy(ball);
      let lo=0,hi=1;
      for(let j=0;j<6;j++){
        const mid=(lo+hi)/2;
        if(handRoom(actor,scratch.copy(palms).lerp(point,mid))<gameBallRadius+.05)hi=mid;
        else lo=mid;
      }
      point.lerp(palms,1-lo);
    }
    ball.copy(point);
    shown.copy(ball);drawn=true;
  }
  return {apply,reset};
}
