import {Quaternion,type Vector3} from 'three';
import {PlayPhase,type MatchState} from '../../../sim/types';
import {Joint,armJoint,armLength,foreLength,v,clamp} from '../../toon/mesh';
import {grip,reach} from '../../toon/rig';
import {sides} from '../../toon/roster';
import {gameBallRadius} from '../size';
import {type Actor,step,wrap,fresh,world,local,shoes,legs} from './dunkPose';

// Fold over planted shoes. Rotate the shoulders, hands and head with the
// chest, keeping the pelvis and the two leg sockets below the hinge.
function fold(actor:Actor,axis:Vector3,angle:number,sink:number){
  const {b,frame:f}=actor;
  if(!f)return;
  const feet=shoes(b,f),hip=f.pose[Joint.Hip].at.clone();
  const turn=new Quaternion().setFromAxisAngle(v(axis.z,0,-axis.x),angle);
  f.pose=fresh(f.pose);
  for(const [i,j] of f.pose.entries()){
    if(i===Joint.Hip||i===Joint.RThigh||i===Joint.LThigh)j.at.y-=sink;
    else{
      j.at.sub(hip).applyQuaternion(turn).add(hip);
      j.at.y-=sink;
      j.rotation.premultiply(turn);
    }
  }
  if(sink)legs(b,f,feet);
}

export function applyShowDunk(s:MatchState,actors:Actor[],ball:Vector3){
  if(s.phase!==PlayPhase.Dunk||!s.ultimate||s.dunkClip!=='ProtectedDunk')return;
  const p=s.players[s.owner],actor=actors[s.owner],{frame:f,b}=actor;
  if(!f)return;
  const take=s.dunkTakeoff??0,age=s.playElapsed??0;
  const u=clamp((age-take)/Math.max(.01,(s.playDuration??1)-take));
  const hoop=(p.team?-1:1)*(s.courtLen/2-s.rimInset);
  const axis=v(hoop-p.x,0,-p.y).normalize(),lat=v(axis.z,0,-axis.x);
  const hurdle=p.ultName==='Dunk of Death',pike=p.ultName==='Under Both Legs';
  const other=actors[p.actionPartner];
  if(hurdle&&other?.frame&&s.players[p.actionPartner].team!==p.team){
    const brace=step(0,.30,age)*(1-step(.60,.99,age));
    const q=s.players[p.actionPartner];
    fold(other,v(q.faceX,0,q.faceY).normalize(),.94*brace,17*brace);
  }
  const tuck=step(.01,.29,u)*(1-step(.55,.87,u));
  if(!tuck)return;
  fold(actor,axis,(hurdle?.12:pike?.52:.39)*tuck,0);
  // Retain Core's travel through the crossover. The stock rim reach
  // can swap sides of the post when passing another player in the air.
  const hip=world(f.pose[0].at,f,b);
  const carry=v(p.x-hip.x,0,p.y-hip.z).multiplyScalar(step(.06,.28,u)*(1-step(.46,.78,u)));
  hip.add(carry);
  ball.add(carry);
  for(const joint of f.pose)joint.at.addScaledVector(carry,1/b.unit);
  const at=(x:number,y:number,z:number)=>hip.clone().addScaledVector(lat,x*b.unit)
    .addScaledVector(axis,z*b.unit).setY(hip.y+y*b.unit);
  const feet=shoes(b,f);
  for(const [i,side] of sides.entries()){
    const foot=feet[i],lift=pike||side===1;
    const target=hurdle?at(side*39,-12,side*19):
      lift?at(side*(pike?8:11),pike?4:-6,pike?46:33):at(-9,-37,-28);
    foot.at.lerp(target,tuck);
    foot.yaw+=wrap(Math.atan2(axis.x,axis.z)+side*(hurdle?.77:.08)-foot.yaw)*tuck;
    foot.pitch+=((hurdle?.54:lift?-.32:1.02)-foot.pitch)*tuck;
  }
  legs(b,f,feet,pike?tuck:0);
  // The one-knee pass starts inside the lifted thigh. The pike pass
  // travels beneath both shins. Finish on the original rim socket.
  const sweep=step(.19,.57,u),up=step(.54,.79,u);
  const weight=step(0,.22,u)*(1-step(.62,.89,u));
  const target=hurdle?at(-17,43,-6):
    at((pike?-29:-7)+(pike?58:36)*sweep,-10+28*up,19+6*up);
  ball.lerp(target,weight);
  const center=local(ball,f,b),radius=gameBallRadius/b.unit;
  for(const side of sides){
    const arm=armJoint(side),base=f.pose[arm].at,hand=f.pose[arm+2];
    const hold=hurdle?(side===-1?1:0):side===-1?1-step(.44,.64,u):step(.20,.41,u);
    // Follow the moving ball before the leg transfer is fully weighted.
    const w=hold*step(0,.085,u)*(1-step(.77,.93,u));
    if(!w)continue;
    const normal=lat.clone().multiplyScalar(-side).setY(.52).normalize();
    const fingers=axis.clone().addScaledVector(normal,.48).normalize();
    const goal=center.clone().addScaledVector(normal,-radius-.65).addScaledVector(fingers,-4);
    const pole=f.pose[arm+1].at.clone().sub(base).normalize()
      .lerp(lat.clone().multiplyScalar(side*.7).addScaledVector(axis,-.62).setY(-.6),w);
    const tip=reach(f.pose,arm,base,hand.at.clone().lerp(goal,w),pole,armLength,foreLength,lat);
    grip(f.pose,arm,tip,v(0,-1).applyQuaternion(hand.rotation).lerp(fingers,w),
      v(0,0,1).applyQuaternion(hand.rotation).lerp(normal,w),.22,.55,{center,radius});
  }
}
