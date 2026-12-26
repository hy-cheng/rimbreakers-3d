import { Quaternion, type Vector3 } from 'three';
import { EWebAction as A, PlayPhase as P, type MatchState } from '../../../sim/types';
import { Joint, armJoint, armLength, foreLength, clamp, mix, v } from '../../toon/mesh';
import { grip, reach } from '../../toon/rig';
import { sides, type Side } from '../../toon/roster';
import { soleHeight } from '../../toon/shoes';
import { gameBallRadius } from '../size';
import { type Actor, type Shoe, fresh, legs, local, shoes, step, world, wrap } from './dunkPose';

const up=v(0,1);
const load=(a:number,b:number,c:number,t:number)=>step(a,b,t)*(1-step(b,c,t));
function turn(t:number){
  const q=clamp(t/62);
  return 2*Math.PI*(.43*q+.57*step(0,1,q));
}
type Start={slot:number;hip:Vector3;feet:Shoe[];across:Vector3;forward:Vector3;turn:number;hand:Side;rear:number;face:number;side:number};

// The motor traces the arc of the feet but keeps facing the basket for
// aiming. Let the chest and cup lead the planted turn independently.
export function createPivotSpin(){
  let start:Start|undefined;
  function reset(){start=undefined;}
  function apply(s:MatchState,cast:Actor[],ball:Vector3){
    const p=s.players[s.owner],a=cast[s.owner],f=a?.frame;
    const tell=p?.actionId===A.UltimateTell&&s.phase===P.Tell&&p.ultName==='Vanishing Act';
    const turnIn=s.phase===P.Dunk&&s.dunkClip==='PivotSpinDunk'&&s.ultimate;
    if(!f||!p||!f.contact||s.stop||s.blocked||s.rimHit||(!tell&&!turnIn))return reset();
    const age=s.playElapsed??p.actionAge;
    const t=tell?60*(age-(s.playDuration??p.actionSpan)):62*age/(s.dunkTakeoff||1);
    if(t< -34||t>=77)return reset();
    const {b}=a,u=b.unit,feet=shoes(b,f),pose=f.pose=fresh(f.pose);
    const old=world(pose[Joint.Hip].at,f,b);
    const across=pose[Joint.LThigh].at.clone().sub(pose[Joint.RThigh].at).setY(0).normalize();
    const forward=v(-across.z,0,across.x);
    const recess=.083*load(-34,-23,-10,t)+.123*load(-10,-1,5,t);
    const height=(dy:number)=>{
      for(const part of pose)part.at.y+=dy/u;
      ball.y+=dy;
    };
    if(tell){
      reset();
      height(-recess);
      legs(b,f,feet);
      f.ball.copy(ball).multiplyScalar(1/u);
      return;
    }
    if(!start||start.slot!==s.owner){
      // A seek partway into the dunk has no reliable first support.
      if(t>1.1)return;
      const distance=(side:Side)=>world(pose[armJoint(side)+2].at,f,b).distanceToSquared(ball);
      let rear=0,face=0,side=0;
      for(const other of s.players){
        if(p.team===other.team)continue;
        const player=cast[other.index],body=player?.frame;
        if(!body)continue;
        const point=world(body.pose[Joint.Hip].at,body,player.b).sub(old).setY(0);
        const gap=point.length(),front=point.dot(forward),lane=Math.abs(point.dot(across));
        const pressure=1-step(.88,1.25,gap);
        rear=Math.max(rear,pressure*step(.38,.62,-front)*(1-step(.14,.32,lane)));
        side=Math.max(side,pressure*step(.43,.71,lane)*(1-step(.34,.74,Math.abs(front))));
        face=Math.max(face,step(.65,.97,front)*(1-step(1.23,1.53,gap)));
      }
      start={slot:s.owner,hip:old,feet,across,forward,turn:0,hand:distance(1)<distance(-1)?1:-1,rear,face,side};
    }
    const path=start;
    if(!path.turn&&t>.4){
      const cross=old.clone().sub(path.hip).dot(path.across);
      path.turn=Math.sign(cross)||path.hand;
    }
    const spin=path.turn*turn(t),chest=path.turn*turn(t+2.3*Math.sin(Math.PI*clamp(t/62)));
    const weight=recess+.118*load(9,20,35,t)+.095*load(42,52,62,t);
    const spring=t>=4&&t<=12||t>=34&&t<=43?p.z:0;
    const delta=t<=62.01?path.hip.y+spring-weight-old.y:0;
    height(delta);
    const root=pose[Joint.Hip].at,hip=world(root,f,b);
    const pelvis=new Quaternion().setFromAxisAngle(up,spin);
    const trunk=new Quaternion().setFromAxisAngle(up,chest);
    for(let k=0;k<pose.length;k++){
      const pivot=k===Joint.Hip||k>=Joint.RThigh&&k<=Joint.RFoot||k>=Joint.LThigh&&k<=Joint.LFoot;
      const rot=pivot?pelvis:trunk;
      if(k!==Joint.Hip)pose[k].at.sub(root).applyQuaternion(rot).add(root);
      pose[k].rotation.premultiply(rot);
    }

    // First hop lands on the trailing leg. Pivot around its toe. The
    // second hop changes posts and drives the freed knee toward the hoop.
    const lat=across.clone().applyQuaternion(pelvis);
    const front=forward.clone().applyQuaternion(pelvis);
    const out=step(62,77,t);
    for(const [i,side] of sides.entries()){
      const foot=feet[i],initial=path.feet[i];
      const first=side*path.turn<0;
      const post=first?step(3,12,t)*(1-step(34,43,t)):step(32,43,t);
      const target=hip.clone().addScaledVector(lat,side*.229).addScaledVector(front,mix(-.052,.176,step(46,62,t)));
      const anchor=path.hip.clone().addScaledVector(path.across,path.turn*(first?.185:.142)).addScaledVector(path.forward,first?.675:1.202);
      const yaw=Math.atan2(front.x,front.z)+side*.092;
      const toe=.10;
      const bearing=Math.atan2(path.forward.x,path.forward.z)+path.turn*(first?2.33:5.51);
      anchor.x+=toe*(Math.sin(bearing)-Math.sin(yaw));
      anchor.z+=toe*(Math.cos(bearing)-Math.cos(yaw));
      target.lerp(anchor,post);
      const free=first?step(34,43,t):step(1,10,t)*(1-step(35,43,t));
      const swing=first?.144+.145*step(50,66,t):.091+.095*load(20,31,42,t);
      const air=Math.max(0,hip.y-path.hip.y);
      const lift=air+free*swing;
      const merge=step(first?3:1,first?12:10,t);
      const roll=first?.31*load(24,34,42,t):.32*load(50,62,74,t);
      const pitch=mix(initial.pitch,.18*free+roll,merge);
      target.y=soleHeight(pitch)*u+lift;
      target.lerp(initial.at,1-merge);
      foot.at.lerp(target,1-out);
      const facing=initial.yaw+wrap(yaw-initial.yaw)*step(0,9,t);
      foot.yaw+=wrap(facing-foot.yaw)*(1-out);
      foot.pitch=mix(pitch,foot.pitch,out);
    }
    legs(b,f,feet);

    const hold=step(0,9,t)*(1-step(42,60,t));
    if(t<75){
      const sideward=across.clone().applyQuaternion(trunk);
      const facing=forward.clone().applyQuaternion(trunk);
      const rel=ball.sub(hip).applyQuaternion(trunk);
      // Cup outside the reaching arm, bracing low against pressure at
      // the back. On a high closing step take it over the defender.
      const back=path.rear*step(5,19,t)*(1-step(31,44,t));
      const ahead=path.face*step(2,10,t)*(1-step(18,29,t));
      const side=path.side*step(4,14,t)*(1-step(25,36,t));
      const draw=.40+.05*step(30,46,t)-.243*back+.184*ahead;
      const lateral=mix(path.hand*.089,path.turn*.266,back)+path.turn*.107*ahead;
      const tuck=hip.clone().addScaledVector(facing,.39-.09*back-.09*side).addScaledVector(sideward,lateral);
      tuck.y+=draw;
      rel.add(hip).lerp(tuck,hold);
      const clear=sideward.clone().multiplyScalar(path.hand*.113*load(42,51,60,t))
        .addScaledVector(facing,.177*path.face*load(51,60,75,t));
      ball.add(clear);
      clear.multiplyScalar(1/u);
      const centre=local(ball,f,b),radius=gameBallRadius/u;
      for(const side of sides){
        const j=armJoint(side),palm=pose[j+2],base=pose[j].at;
        const dir=up.clone().addScaledVector(facing,.58).normalize();
        const inner=sideward.clone().multiplyScalar(-side);
        dir.addScaledVector(up,-1.15*back).normalize();
        const target=centre.clone().addScaledVector(dir,-4.25).addScaledVector(inner,-(radius+1.2));
        const bend=sideward.clone().multiplyScalar(.56*side).addScaledVector(facing,-.56).setY(-.81);
        const pole=pose[j+1].at.clone().sub(base).normalize().lerp(bend,hold);
        const end=palm.at.clone();
        if(side===path.hand)end.add(clear);
        end.lerp(target,hold);
        if(side!==path.hand){
          const open=load(43,51,60,t)/u;
          end.addScaledVector(sideward,side*.150*open).addScaledVector(up,-.080*open);
        }
        const wrist=reach(pose,j,base,end,pole,armLength,foreLength,sideward);
        const finger=v(0,-1).applyQuaternion(palm.rotation).lerp(dir,hold).normalize();
        const normal=v(0,0,1).applyQuaternion(palm.rotation).lerp(inner,hold).normalize();
        grip(pose,j,wrist,finger,normal,.08,.65,hold>.34?{center:centre,radius}:undefined);
      }
      f.ball.copy(ball).multiplyScalar(1/u);
    }
  }
  return {apply,reset};
}

