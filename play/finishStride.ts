import {Quaternion,type Vector3} from 'three';
import {EWebAction as A,PlayPhase as P,type MatchState,type PlayerState} from '../../sim/types';
import {clutchBasket} from '../3d/fanReactions';
import {Joint as J,armJoint,clamp,digitIndex,legJoint,mix,smooth,v} from '../toon/mesh';
import {yawPitch,type Pose} from '../toon/rig';
import {sides,type Body,type Side} from '../toon/roster';
import {soleHeight} from '../toon/shoes';
import {basketDelayTicks} from './basketTiming';
import type {Frame} from './performance';
import {refitLimb} from './pushOff';

type Actor={b:Body;frame?:Frame};
type Sample=MatchState&{finishAge?:number};

const tick=1/60;
const gap=.25;        // seconds, the same limit as the finish reaction
const grounded=.07;   // metres under the lower shoe
const raised=.025;    // metres under a shoe that still has a step to finish
const still=.12;      // m/s, an ankle the driver has stopped moving
const ankle=4.3,toe=7.36,heel=-2.91; // sole landmarks, model units

interface Step{
  side:Side;start:number;span:number;relax:number;held:boolean;
  target:Vector3;     // planted ankle, court space in model units
  yaw:number;land:number;pitch:number; // shoe heading, pitch at contact and at rest
  shift:Vector3;drop:number;rise:number;lean:number;
}
interface Track{moved:number;age:number;feet?:Vector3[];raw?:Frame;step?:Step}
interface Event{scorer:number;live:number;score:string;delay:number;age:number;tracks:Track[]}

const flatten=(q:Vector3)=>q.setY(0).normalize();
const lateral=(q:Quaternion)=>flatten(v(1).applyQuaternion(q));
const ahead=(side:Vector3)=>v(-side.z,0,side.x);
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
const tread=(q:Quaternion)=>-Math.asin(clamp(v(0,0,1).applyQuaternion(q).y,-1,1));
const about=(axis:Vector3,angle:number)=>new Quaternion().setFromAxisAngle(axis,angle);
const clearance=(f:Frame,h:Side)=>{
  const shoe=f.pose[legJoint(h)+2];
  return shoe.at.y+f.origin.y-soleHeight(tread(shoe.rotation));
};
// How far the ankle travels as the shoe rolls flat over a fixed toe or heel.
const roll=(p:number)=>(p>0?toe:heel)*(1-Math.cos(p))+ankle*Math.sin(p);

// A tie or a lead change credited from a live shot on the very sample that
// ended the period. Dunks have their own descent.
function judge(before:Sample,s:Sample):Event|undefined{
  const step=s.live-before.live;
  if(before.phase!==P.Shot||step<-1e-6||step>.07||s.ot!==before.ot||s.players.length!==before.players.length||
    s.players.some((p,i)=>p.id!==before.players[i].id)||(s.finishAge??0)>gap)return;
  const home=s.score[0]-before.score[0],away=s.score[1]-before.score[1],value=home+away;
  if(home*away!==0||value<1||value>3)return;
  if(!clutchBasket(before.score[0]-before.score[1],s.score[0]-s.score[1],s.time,false))return;
  return {scorer:before.owner,live:s.live,score:s.score.join(),delay:basketDelayTicks(before)*tick,age:-1,
    tracks:s.players.map(()=>({moved:0,age:-1}))};
}

// Someone leaning on an opponent or on the ball keeps those hands, so the
// torso above the step stays where it is.
function holding(s:MatchState,p:PlayerState,f:Frame){
  const a=p.actionId,o=s.players[p.actionPartner];
  return f.contact||f.guided||!!o&&(a>=A.PostBackDown&&a<=A.BoxOut||a>=A.BoxPinned&&a<=A.BoxSpinOff)&&
    Math.hypot(o.x-p.x,o.y-p.y)<.95;
}

// The match stops on the horn, often in the middle of a stride. Finish that
// step under the hips, stand up out of a deep crouch once the basket has
// cleared, then breathe. Call just before the finish reaction, which owns the
// arms and the mood. The support shoe, roots, ball and match stay as they are.
export function createFinishStride(){
  let last:Sample|undefined,event:Event|undefined;
  function reset(){last=event=undefined;}

  // Decide the whole step once, so nothing can flicker while it lands.
  function plan(s:MatchState,frames:readonly(Frame|undefined)[],actors:readonly Actor[],e:Event,i:number,start:number):Step|undefined{
    const p=s.players[i],f=frames[i]!,b=actors[i].b,u=b.unit,src=f.pose;
    if(p.down||p.stun||p.actionId===A.Down||p.actionId===A.ScreenHit||p.actionId===A.AnkleBroken)return;
    if(i!==e.scorer&&p.z>.05)return;
    const air=sides.map(h=>clearance(f,h)),n=air[0]>air[1]?0:1,side=sides[n];
    if(air[1-n]*u>grounded||air[n]*u<raised)return;
    const leg=legJoint(side),other=legJoint(-side as Side),held=holding(s,p,f);
    const right=lateral(src[J.Hip].rotation),front=ahead(right),out=right.clone().multiplyScalar(side);
    const support=src[other+2].at,thigh=src[leg].at;
    const length=(j:number)=>(src[j].at.distanceTo(src[j+1].at)+src[j+1].at.distanceTo(src[j+2].at))*.982;

    // Straight down from where the shoe hangs, unless that would cross the
    // support foot or leave the legs in a split. When the weight is already
    // past the support, swing through and catch it.
    const from=src[leg+2].at,offset=from.clone().sub(support);
    const weight=src[J.Hip].at.clone().lerp(src[J.Chest].at,.6).sub(support).dot(front);
    const catching=Math.min(30,weight+1),fall=clamp(offset.dot(front),-27,24);
    const goal=support.clone().setY(0)
      .addScaledVector(out,clamp(offset.dot(out),11.5,32))
      .addScaledVector(front,Math.max(fall,mix(fall,catching,smooth((weight-3)/7))));
    // Leave room beside anyone else's shoe.
    for(let pass=0;pass<3;pass++)for(const [k,q] of frames.entries()){
      if(k===i||!q)continue;
      for(const h of sides){
        const away=goal.clone().sub(q.pose[legJoint(h)+2].at.clone().add(q.origin).multiplyScalar(actors[k].b.unit/u).sub(f.origin)).setY(0);
        const d=away.length()*u;
        if(d>=.24||clearance(q,h)*actors[k].b.unit>.3)continue;
        if(d<1e-4)away.copy(out);
        goal.addScaledVector(away.normalize(),(.24-d)/u);
      }
    }
    // A shoe left well behind the hips rests on the ball of the foot.
    const pitch=.42*smooth((thigh.clone().sub(goal).dot(front)-9)/20);
    const level=soleHeight(pitch)-f.origin.y,give=held?0:3.5;
    const room=Math.sqrt(Math.max(0,length(leg)**2-Math.max(0,thigh.y-give-level)**2));
    const span=goal.clone().sub(thigh).setY(0);
    if(span.length()>room)goal.copy(thigh).setY(0).add(span.setLength(room));
    goal.y=level;

    // Bring the weight back between the two shoes, and only as low as the
    // longer leg needs.
    const hip=src[J.Hip].at,shift=v();
    if(!held)shift.copy(support).add(goal).multiplyScalar(.5).addScaledVector(front,1.5).sub(hip).setY(0)
      .multiplyScalar(.42).clampLength(0,4.5);
    const limit=Math.min(...([[leg,goal],[other,support]] as const).map(([j,at])=>{
      const root=src[j].at.clone().add(shift);
      return at.y+Math.sqrt(Math.max(0,length(j)**2-(at.x-root.x)**2-(at.z-root.z)**2))-root.y;
    }));
    const drop=held?0:Math.min(0,limit);
    const lean=tread(src[J.Chest].rotation);
    const swing=Math.hypot(goal.x-from.x,goal.z-from.z)*u;
    const yawHip=Math.atan2(front.x,front.z),face=ahead(lateral(src[leg+2].rotation));
    const incoming=tread(src[leg+2].rotation);
    return {side,start,held,target:goal.add(f.origin),shift,drop,pitch,
      span:clamp(13+30*air[n]*u+8*swing,15,29)*tick,
      relax:Math.max(e.delay,start+9*tick),
      yaw:yawHip+side*clamp(wrap(Math.atan2(face.x,face.z)-yawHip)*side,-.06,.5),
      land:Math.max(pitch,clamp(incoming*.35,-.16,.24)),
      rise:held?0:clamp(.5*(50.5-hip.y-f.origin.y-drop),0,Math.max(0,Math.min(4.2,limit-drop-.3))),
      lean:held?0:Math.min(.32,.5*Math.max(0,lean-.24))};
  }

  function perform(f:Frame,step:Step,age:number,i:number):Frame{
    const src=f.pose,{side}=step,t=(age-step.start)/step.span;
    const out:Pose=src.map(q=>({at:q.at.clone(),rotation:q.rotation.clone()}));
    const right=lateral(src[J.Hip].rotation);
    const body=smooth(t/1.15),ease=smooth((age-step.relax)/.8);
    // Breathing only ever settles the hips, so no knee can lock on it.
    const phase=(age-step.relax)*2*Math.PI/2.7+i*1.3,calm=step.held?0:ease;
    const move=step.shift.clone().multiplyScalar(body)
      .setY(step.drop*body+step.rise*ease-.2*calm*(1+Math.sin(phase)));
    const back=-step.lean*ease+.010*calm*Math.sin(phase+.6);

    if(!step.held){
      const axis=lateral(src[J.Chest].rotation);
      const chest=about(axis,back),half=about(axis,back*.62);
      out[J.Hip].at.add(move);
      out[J.Hip].rotation.premultiply(about(right,back*.35));
      for(const h of sides)out[legJoint(h)].at.add(move);
      const carry=(j:number,parent:number,q:Quaternion)=>
        out[j].at.copy(src[j].at).sub(src[parent].at).applyQuaternion(q).add(out[parent].at);
      carry(J.Spine,J.Hip,half);out[J.Spine].rotation.premultiply(half);
      carry(J.Chest,J.Spine,chest);out[J.Chest].rotation.premultiply(chest);
      // The eyes stay on what they were watching. The neck shares the rest.
      const nape=about(axis,back*.5);
      carry(J.Neck,J.Chest,chest);out[J.Neck].rotation.premultiply(nape);
      carry(J.Head,J.Neck,nape);
      for(const h of sides){
        const j=armJoint(h),d=digitIndex(h,0);
        for(const k of [j,j+1,j+2,j+3,...Array.from({length:19},(_,n)=>d+n)]){
          carry(k,J.Chest,chest);out[k].rotation.premultiply(chest);
        }
      }
    }

    // The planted leg only bends above its shoe.
    const other=legJoint(-side as Side),leg=legJoint(side);
    if(!step.held){refitLimb(src,out,other,0);out[other+2].at.copy(src[other+2].at);}

    // Toe or heel first, then roll flat over the point that touched.
    const shoe=out[leg+2],from=src[leg+2],travel=smooth(t),fall=smooth(t/.86);
    const pitch=mix(step.land,step.pitch,smooth((t-.72)/.55));
    shoe.rotation.copy(from.rotation).slerp(yawPitch(step.yaw,pitch),fall);
    const goal=step.target.clone().sub(f.origin)
      .addScaledVector(v(Math.sin(step.yaw),0,Math.cos(step.yaw)),roll(pitch)-roll(step.pitch));
    shoe.at.copy(from.at).lerp(goal,travel);
    shoe.at.y=soleHeight(tread(shoe.rotation))-f.origin.y+clearance(f,side)*(1-fall);
    refitLimb(src,out,leg,0);

    // A trailing knee points at the floor. Bring it round over the toes.
    const root=out[leg].at,axis=shoe.at.clone().sub(root).normalize();
    const flat=(q:Vector3)=>q.addScaledVector(axis,-axis.dot(q));
    const knee=flat(out[leg+1].at.clone().sub(root));
    const aim=flat(ahead(right).add(v(Math.sin(step.yaw),0,Math.cos(step.yaw))));
    if(knee.lengthSq()>1e-4&&aim.lengthSq()>1e-4){
      const angle=Math.atan2(axis.dot(knee.clone().cross(aim)),knee.dot(aim));
      const turn=about(axis,angle*.8*travel);
      out[leg+1].at.sub(root).applyQuaternion(turn).add(root);
      out[leg].rotation.premultiply(turn);out[leg+1].rotation.premultiply(turn);
    }
    return {...f,pose:out};
  }

  function apply(s:Sample,actors:readonly Actor[]){
    const before=last;
    last=s;
    if(s.phase!==P.Final||s.time>0){event=undefined;return;}
    // A new match, a seek or a late join arrives already finished.
    if(before&&before.phase!==P.Final)event=judge(before,s);
    const e=event;
    if(!e)return;
    if(s.live!==e.live||s.score.join()!==e.score){event=undefined;return;}
    if(s.finishAge===undefined)return;
    const age=s.finishAge;
    if(!Number.isFinite(age)||age<e.age-1e-6){event=undefined;return;}
    // A slow frame can finish a step but never begin one.
    const skipped=age-Math.max(0,e.age)>gap;
    e.age=age;
    // A paused cast, and the first sample after it, hands back the frames
    // that later passes finished. Work from the ones we were given.
    const retained=!!before&&before.live===s.live&&!!(s.paused||before.paused);
    const frames=actors.map((a,i)=>retained&&e.tracks[i].step?e.tracks[i].raw:a.frame);
    for(const [i,track] of e.tracks.entries()){
      const f=frames[i],u=actors[i]?.b.unit;
      if(!f)continue;
      const dt=age-track.age;
      if(!retained&&dt>1e-6){
        const feet=sides.map(h=>f.pose[legJoint(h)+2].at.clone().add(f.origin));
        if(track.feet&&feet.some((q,k)=>q.distanceTo(track.feet![k])*u>still*dt))track.moved=age;
        track.feet=feet;track.age=age;
      }
      // Let the driver bring down its own last step, or a jump, first.
      if(!track.step&&!skipped&&!retained&&age>track.moved+1.5*tick)track.step=plan(s,frames,actors,e,i,track.moved+tick);
      track.raw=f;
    }
    for(const [i,{step}] of e.tracks.entries()){
      const f=frames[i];
      if(step&&f)actors[i].frame=age>step.start?perform(f,step,age,i):f;
    }
  }
  return {apply,reset};
}
