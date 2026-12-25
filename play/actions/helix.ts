// The double spin holds a single display sphere through Tell and Shot.
// The incoming dribble, the free bounce, and the outgoing shot use different
// contact windows. None of the adjustments writes to the simulation.
import type {Vector3} from 'three';
import type {MatchState,PlayerState} from '../../../../src/sim/types';
import {Joint,armJoint,legJoint,armLength,foreLength,shoulderY,clamp,mix,smooth,v} from '../../../../src/render/toon/mesh';
import {type Body,type Side,sides} from '../../../../src/render/toon/roster';
import {along,grip,reach,torso,yawPitch,type Pose} from '../../../../src/render/toon/rig';
import type {createSocketGuard} from '../contact';
import type {doubleSpinCue} from './doubleSpin';
import {actionLayer} from './curves';

type Take = NonNullable<ReturnType<typeof doubleSpinCue>>;
type Guard = ReturnType<typeof createSocketGuard>;
const lastGrip=61.5;

export function helixHands(b:Body){
  const layer=actionLayer();
  const previous=v(),step=v(),entry=v(),correction=v();
  let serial=-1,prior=-Infinity;
  const arms=sides.map(()=>({root:v(),elbow:v(),wrist:v(),palm:v(),tips:v()}));
  let incoming=false,lead:Side=-1,distance=0;

  // On a low approach keep the rising bounce in front of a moving
  // boot while it crosses the ball path. Preserve the incoming height.
  const advance=v(),outside=v(),route=v();
  let toward=-Infinity;
  function approach(pose:Pose,ball:Vector3,p:PlayerState,now:number,
                    next:number|undefined,r:number,init:boolean) {
    if(init)toward=-Infinity;
    if(next!==undefined && next>.06 && next<.145 && ball.y<r+.055/b.unit){
      toward=-Infinity;
      for(const side of sides){
        const foot=pose[legJoint(side)+2];
        if(foot.at.y*b.unit<.18)continue;
        const line=v(0,0,1).applyQuaternion(foot.rotation).setY(0).normalize();
        const span=ball.clone().sub(foot.at).setY(0).multiplyScalar(b.unit);
        const run=p.vx*line.x+p.vy*line.z,fore=span.dot(line);
        if(fore<=.1||fore>run*next+.14||span.length()>.64||run<.5)continue;
        const peel=clamp((foot.at.y*b.unit-.14)/.17);
        advance.copy(line).multiplyScalar(peel*(r+4.3));
        outside.set(line.z,0,-line.x).multiplyScalar(peel*side*(r+.35));
        toward=now+next;
        break;
      }
    }
    const time=toward-now;
    if(time<-.001||time>.15)return;
    ball.addScaledVector(advance,smooth((.102-time)/.06)*(1-.4*smooth((.04-time)/.022)));
    ball.addScaledVector(outside,smooth((.075-time)/.057));
  }

  // Sample before the ordinary pose is advanced. The previous hand can be
  // on the other side, or both hands can still be waiting for a bounce.
  function prepare(take:Take,action:number,pose:Pose,origin:Vector3,ball:Vector3,r:number,init:boolean){
    const f=take.phase*78;
    if(init){incoming=false;return true;}
    if(f>1.01)return true;
    if(serial===action&&prior>0&&prior<1.01&&f>prior)return true;
    entry.copy(ball);
    lead=take.side;
    distance=Infinity;
    for(const side of sides){
      const j=armJoint(side),a=arms[side<0?0:1],w=pose[j+2];
      a.root.copy(pose[j].at).add(origin);
      a.elbow.copy(pose[j+1].at).add(origin);
      a.wrist.copy(w.at).add(origin);
      a.tips.set(0,-1,0).applyQuaternion(w.rotation);
      a.palm.set(0,0,1).applyQuaternion(w.rotation);
      const gap=a.wrist.clone().addScaledVector(a.tips,3.74).distanceTo(ball);
      if(gap+(side===take.side?-.9:.9)<distance){lead=side;distance=gap;}
    }
    incoming=true;
    // A free incoming bounce keeps its first sample before the hand rises.
    return distance<=r+3||f>.51;
  }

  function fit(take:Take,p:PlayerState,s:MatchState,pose:Pose,origin:Vector3,ball:Vector3,
               r:number,guard:Guard,init:boolean) {
    const h=take.side,f=take.phase*78;
    const smoothAt=(a:number,z:number)=>smooth((f-a)/(z-a));
    const continuous=!init&&p.actionSerial===serial&&f>prior&&f-prior<1.1;
    const fresh=!continuous;
    const ribs=pose[Joint.Chest],belt=pose[Joint.Hip],head=pose[Joint.Head];
    layer.sample(take.phrase,take.phase,h);
    const twist=yawPitch(layer.twist,layer.pitch,layer.roll);
    const turn=ribs.rotation.clone().multiply(twist);
    torso(pose,belt.at,belt.rotation,turn,head.rotation);
    const frame=(x:number,y:number,z:number)=>along(ribs,x,y,z);
    const first=frame(h*14,-22,14.5);
    const lift=smoothAt(47.6,57.8),drive=smoothAt(57.5,lastGrip);
    const high=15.2+.42*r;
    // Let the pocket rise over the thigh as the hips sink. Carry that
    // height into the shot so the guide never has to dip a second time.
    const up=v(0,1,0).applyQuaternion(turn);
    const gather=5.9*smoothAt(36,45)*(1-lift);
    const set=frame(h*mix(5.4,2.5,drive),-8+gather+27*lift+5*drive,mix(high,15.5,drive));
    const carry=frame(h*mix(20.6,16.6,smoothAt(12,22)),mix(-20,-13,smoothAt(9,20)),mix(17.5,18,smoothAt(11,24)));
    // Measure the pocket from the socket. A narrow shoulder needs a
    // closer carry to keep a bend in the elbow through the first turn.
    const curl=smoothAt(9.5,15)*(1-smoothAt(24,31));
    const inside=Math.max(0,10.65-b.shoulder)*curl;
    carry.add(v(-h*inside,.58*inside,0).applyQuaternion(turn));
    carry.lerp(set,smoothAt(25,34));
    if(fresh){
      incoming=incoming&&f<=1.01&&!init;
      if(!incoming){
        entry.copy(first).add(origin);lead=h;distance=r;
      }
      correction.setScalar(0);
      step.setScalar(0);
    }
    const open=entry.clone().sub(origin);
    const free=incoming&&distance>r+3;
    const pressing=f<=2.0001;
    const held=take.held&&(!pressing||!free||f>1.5001);
    const atFloor=frame(h*22,-26,30);
    atFloor.y=r;
    // Start near the last hold, drop outside the supporting knee and
    // catch it again with the shooting arm. A loose incoming bounce
    // reaches the first palm before another downward impulse.
    if(incoming){
      const from=frame(lead*15,-18,22);
      if(free)first.copy(from);
      else {
        first.copy(open).lerp(atFloor,lead===h?.29:.13).lerp(from,.32);
      }
    }

    // Plan the free bounce from the actual thigh and shin. A reflected
    // dribble can arrive on a different support. Translate the press and
    // the floor mark together, then let the ball rise back to the palm.
    if(fresh)route.setScalar(0);
    if(incoming&&!free&&f<=2.0001){
      const ray=atFloor.clone().sub(first);
      const axis=v(0,0,1).applyQuaternion(turn).setY(0).normalize();
      const direction=axis.clone().addScaledVector(v(axis.z,0,-axis.x),.32*h).normalize();
      let space=0;
      const j=legJoint(h),knee=pose[j+1].at;
      for(const other of [pose[j].at,pose[j+2].at]){
        for(const t of [0,.22,.44,.66]){
          const leg=knee.clone().lerp(other,t);
          const alongLine=clamp(leg.sub(first).dot(ray)/Math.max(ray.lengthSq(),1));
          const vec=ray.clone().multiplyScalar(alongLine).sub(leg);
          const margin=r+6.85*b.build;
          if(vec.lengthSq()>=margin*margin||alongLine>.82)continue;
          const dot=vec.dot(direction);
          space=Math.max(space,Math.sqrt(margin*margin-vec.lengthSq()+dot*dot)-dot);
        }
      }
      route.lerp(direction.multiplyScalar(Math.min(3.5,space)),fresh?1:.76);
    }
    if(f<9){
      first.addScaledVector(route,.90);
      atFloor.addScaledVector(route,1.26);
    }
    if(!take.released){
      if(pressing)ball.copy(open).lerp(first,clamp(free?(f-.5)/1.5:f/2));
      else if(f<6)ball.copy(first).lerp(atFloor,(f-2)/4);
      else if(f<8.9999)ball.copy(atFloor).lerp(carry,(f-6)/3);
      else ball.copy(carry);
      if(held)guard(pose,ball,pressing?lead:h,true,s,p);
    }else if(f<66){
      // Join the actual free shot over four film frames. Use the last
      // displacement as the starting tangent and decay to the raw arc.
      const face=v(p.faceX,0,p.faceY);
      if(continuous&&prior<61.9999){
        const next=step.clone().clampLength(0,.145/b.unit);
        next.lerp(face.clone().multiplyScalar(.105/b.unit).setY(.156/b.unit),.56);
        correction.copy(previous).add(next).sub(origin).sub(ball);
      }else if(fresh){
        const advance=f-lastGrip;
        correction.copy(set).addScaledVector(face,advance*.23/b.unit);
        correction.y+=advance*.30/b.unit;
        correction.sub(ball);
      }
      ball.addScaledVector(correction,1-smoothAt(62,66));
    }
    if(!fresh)step.copy(ball).add(origin).sub(previous);
    previous.copy(ball).add(origin);prior=f;serial=p.actionSerial;

    for(const side of sides){
      const j=armJoint(side),primary=side===h,shoulder=frame(side*b.shoulder,shoulderY-72,0);
      const guiding=lead===side;
      const starting=guiding&&f<5;
      const touching=held&&(pressing?guiding:primary||take.both);
      const a=arms[side<0?0:1];
      const wrist=pose[j+2],goal=wrist.at.clone();
      const pole=pose[j+1].at.clone().sub(shoulder).normalize();
      const finger=v(0,-1).applyQuaternion(wrist.rotation);
      const normal=v(0,0,1).applyQuaternion(wrist.rotation);
      layer.steer(side,turn,shoulder,goal,pole,finger,normal);
      // Let the free fingers skim over the lead thigh on the first
      // twist before the guide closes onto the ball.
      if(!primary){
        const skim=smoothAt(10,15)*(1-smoothAt(18,24));
        goal.addScaledVector(up,3.7*skim);
      }
      const guide=smoothAt(24,33)*(1-smoothAt(58,65));
      const hold=primary?(guiding?1:smoothAt(2,8.5))*(1-smoothAt(61.5,66)):
        starting?1-smoothAt(2,5):guide;
      const bite=smoothAt(10,19),rise=smoothAt(46,55),cast=smoothAt(53,61.5);
      const palm=primary||starting?v(-side*(.33+.54*bite-.53*cast),-.91+1.02*bite+.81*cast,.125+.36*bite+.47*rise-.46*cast):
        v(-side,.02,.39);
      const tips=primary||starting?v(.08*side,.17+.45*bite+.43*rise-1.42*cast,1):v(.24*side,.42,1);
      palm.applyQuaternion(turn).normalize();tips.applyQuaternion(turn);
      if(incoming&&f<4&&guiding){
        const roll=smoothAt(0,free?2:3.6);
        palm.lerp(a.palm,1-roll).normalize();
        tips.lerp(a.tips,1-roll).normalize();
      }
      tips.addScaledVector(palm,-tips.dot(palm)).normalize();
      const socket=ball.clone();
      if((primary||starting)&&f>2.0001&&f<8.9999){
        const follow=clamp((f-2)/7);
        socket.copy(guiding?first:frame(14*h,-19,15)).lerp(carry,follow);
        socket.y-=Math.sin(Math.PI*follow)*2.2;
      }
      if(!primary&&f>58)socket.copy(frame(h*(5-3.1*clamp((f-58)/2.15)),19,high));
      if(primary&&take.released){
        socket.copy(set).addScaledVector(v(0,1,1).applyQuaternion(turn),4*smoothAt(61.5,65));
      }
      socket.addScaledVector(palm,-r-1.15).addScaledVector(tips,-3.74);
      goal.lerp(socket,hold);
      normal.lerp(palm,hold).normalize();finger.lerp(tips,hold).normalize();
      const flare=primary?.58:.84;
      // The guide rolls forward around the vest, then clears the folded
      // thigh on the way into the two-hand set. Keep the palm on the ball.
      const round=primary?0:smoothAt(25,31)*(1-smoothAt(34,39));
      const liftElbow=primary?0:gather/5.9;
      pole.lerp(v(side*(flare+.44*round+.53*liftElbow),-1+.48*liftElbow,
        -.5+.66*round+.52*liftElbow).applyQuaternion(turn),hold);
      if(incoming&&f<6){
        if(!guiding||free&&f<2){
          const blend=1-smoothAt(guiding?.5:0,guiding?1.8:5);
          goal.lerp(a.wrist.clone().sub(origin),blend);
          normal.lerp(a.palm,blend).normalize();
          finger.lerp(a.tips,blend).normalize();
        }
        if(!guiding&&f<2){
          const d=goal.clone().addScaledVector(finger,3.74).sub(ball);
          const space=r+3.36-d.length();
          if(space>0)goal.addScaledVector(d.normalize(),space);
        }
        const axis=a.wrist.clone().sub(a.root).normalize();
        const prev=a.elbow.clone().sub(a.root);
        prev.addScaledVector(axis,-axis.dot(prev));
        pole.normalize().lerp(prev.normalize(),1-smoothAt(0,5));
      }
      const landed=reach(pose,j,shoulder,goal,pole,armLength,foreLength,v(1,0,.16*side).applyQuaternion(turn));
      const shaping=touching||pressing&&!guiding;
      grip(pose,j,landed,finger,normal,.22,.76,shaping?{center:ball,radius:r}:undefined);
    }
    return held;
  }
  function reset(){prior=-Infinity;serial=-1;toward=-Infinity;incoming=false;}
  return {fit,prepare,approach,reset};
}
