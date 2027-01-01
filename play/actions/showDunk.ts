import {Quaternion,type Vector3} from 'three';
import {PlayPhase,type MatchState} from '../../../sim/types';
import {Joint,armJoint,armLength,foreLength,legJoint,hipY,ankleY,shoulderY,v,clamp} from '../../toon/mesh';
import {blendPose} from '../../toon/bridge';
import {along,grip,reach,torso,yawPitch} from '../../toon/rig';
import {sides} from '../../toon/roster';
import {soleHeight} from '../../toon/shoes';
import {gameBallRadius} from '../size';
import {type Actor,step,wrap,fresh,world,local,shoes,legs} from './dunkPose';

// Preserve the settled base while the ordinary defense driver is still
// cycling its shuffle. Reacquire on a new play or a backwards seek.
const plants=new WeakMap<Actor,{live:number;age:number;feet:ReturnType<typeof shoes>;hip:Vector3}>();

// Brace for a charge. Keep the shoes on their original marks, stack the
// spine over the hips and draw both elbows against the ribs.
function braceGuard(actor:Actor,forward:Vector3,age:number,live:number){
  const {frame:f,b}=actor;
  // Let the normal defensive shuffle finish before anchoring both feet.
  if(!f||age<.25)return;
  const weight=step(.25,.41,age)*(1-step(.82,1,age));
  let plant=plants.get(actor);
  if(!plant||age<plant.age||live<plant.live||live-plant.live>.1){
    plant={live,age,feet:shoes(b,f),hip:world(f.pose[0].at,f,b)};
    // The trailing shoe may still be airborne when the shuffle ends.
    // Ease both soles flat while the guard sinks into the brace.
    for(const foot of plant.feet){
      foot.pitch=0;
      foot.lift=0;
      foot.at.y=soleHeight(0)*b.unit;
    }
    plants.set(actor,plant);
  }
  plant.age=age;
  plant.live=live;
  if(!weight)return;
  const raw=f.pose,pose=fresh(raw);
  f.pose=pose;
  const yaw=Math.atan2(forward.x,forward.z),lat=v(forward.z,0,-forward.x);
  const flinch=step(.34,.49,age)*(1-step(.61,.85,age));
  const pelvis=yawPitch(yaw),chest=yawPitch(yaw-.11*flinch,-.045-.085*flinch);
  const hip=local(plant.hip,f,b).setY(50-f.origin.y);
  // Preserve both soles even when entering from a long lateral stride.
  for(const [i,side] of sides.entries()){
    const foot=local(plant.feet[i].at,f,b);
    const gap=foot.clone().sub(hip).addScaledVector(lat,-side*b.hip).setY(0);
    const rise=Math.sqrt(Math.max(0,(hipY-ankleY-.02)**2-gap.lengthSq()));
    hip.y=Math.min(hip.y,foot.y+rise);
  }
  torso(pose,hip,pelvis,chest,yawPitch(yaw-.26*flinch,.035+.17*flinch));
  for(const side of sides){
    pose[legJoint(side)].at.copy(hip).addScaledVector(lat,side*b.hip);
    const arm=armJoint(side),upper=pose[Joint.Chest];
    const root=along(upper,side*b.shoulder,shoulderY-72+.8*flinch);
    const goal=along(upper,side*3,side*1.7-5+4*flinch,11);
    const pole=lat.clone().multiplyScalar(side*.24).setY(-1).addScaledVector(forward,-.15);
    const tip=reach(pose,arm,root,goal,pole,armLength,foreLength,lat);
    grip(pose,arm,tip,lat.clone().multiplyScalar(-side).setY(.38),forward.clone().negate(),.42,.22);
  }
  legs(b,f,plant.feet);
  f.pose=blendPose(raw,pose,weight);
}

function fold(actor:Actor,axis:Vector3,angle:number){
  const {frame:f}=actor;
  if(!f)return;
  const hip=f.pose[Joint.Hip].at.clone();
  const turn=new Quaternion().setFromAxisAngle(v(axis.z,0,-axis.x),angle);
  f.pose=fresh(f.pose);
  for(const [i,j] of f.pose.entries()){
    if(i===Joint.Hip||i===Joint.RThigh||i===Joint.LThigh)continue;
    j.at.sub(hip).applyQuaternion(turn).add(hip);
    j.rotation.premultiply(turn);
  }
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
  const mina=p.id==='mina_takahashi';
  const compact=hurdle&&mina,shortStep=mina&&!hurdle&&!pike;
  const other=actors[p.actionPartner];
  if(hurdle&&other?.frame&&s.players[p.actionPartner].team!==p.team){
    const q=s.players[p.actionPartner];
    braceGuard(other,v(q.faceX,0,q.faceY).normalize(),age,s.live);
  }
  const tuck=step(.01,.29,u)*(1-step(.55,.87,u));
  if(!tuck)return;
  fold(actor,axis,(hurdle?.12:pike?.72:.39)*tuck);
  // Retain Core's travel through the crossover. The stock rim reach
  // can swap sides of the post when passing another player in the air.
  const hip=world(f.pose[0].at,f,b);
  const carry=v(p.x-hip.x,0,p.y-hip.z).multiplyScalar(step(.06,.28,u)*(1-step(.46,.78,u)));
  // The finisher supplies clearance. Shorter jumpers need more lift
  // when the defender is tall. Rejoin the shared grip before rim contact.
  if(hurdle&&other?.frame){
    const extra=Math.max(0,other.b.height+.32-(b.height*.51+1.38));
    carry.y=extra*step(0,.30,u)*(1-step(.43,.80,u));
  }
  hip.add(carry);
  ball.add(carry);
  for(const joint of f.pose)joint.at.addScaledVector(carry,1/b.unit);
  const at=(x:number,y:number,z:number)=>hip.clone().addScaledVector(lat,x*b.unit)
    .addScaledVector(axis,z*b.unit).setY(hip.y+y*b.unit);
  const feet=shoes(b,f);
  for(const [i,side] of sides.entries()){
    const foot=feet[i],lift=pike||side===1;
    // Keep Mina's ankle within 45 degrees of vertical from the pelvis.
    const target=compact?at(side*29,-33,side*12):hurdle?at(side*39,-12,side*19):
      shortStep?(lift?at(8,-20,17):at(-7,-44,-17)):
      pike?at(side*7,-24,37):lift?at(side*11,-6,33):at(-9,-37,-28);
    foot.at.lerp(target,tuck);
    foot.yaw+=wrap(Math.atan2(axis.x,axis.z)+side*(compact?.42:hurdle?.77:.08)-foot.yaw)*tuck;
    foot.pitch+=((hurdle?.54:lift?-.32:1.02)-foot.pitch)*tuck;
  }
  legs(b,f,feet,pike?tuck:0);
  // The one-knee pass starts inside the lifted thigh. The pike pass
  // travels beneath both shins. Finish on the original rim socket.
  const sweep=step(.19,.57,u),up=step(.54,.79,u);
  const weight=step(0,.22,u)*(1-step(.62,.89,u));
  const target=hurdle?at(-17,43,-6):
    shortStep?at(-7+33*sweep,-12+30*up,8+16*up):
    pike?at(-26+52*sweep,-14+32*up,12+13*up):
    at(-7+36*sweep,-10+28*up,19+6*up);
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
