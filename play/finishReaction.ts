import {Quaternion,type Vector3} from 'three';
import {EWebAction as A,PlayPhase as P,type MatchState} from '../../sim/types';
import {clutchBasket} from '../3d/fanReactions';
import {blendPose} from '../toon/bridge';
import {Joint as J,armJoint,clamp,legJoint,mix,smooth,v} from '../toon/mesh';
import {along,grip,reach,yawPitch,type Pose} from '../toon/rig';
import {sides,type Body,type Side} from '../toon/roster';
import {soleHeight} from '../toon/shoes';
import {basketDelayTicks} from './basketTiming';
import type {Frame} from './performance';
import {refitLimb} from './pushOff';
import {gameBallRadius} from './size';

type Actor={b:Body;frame?:Frame;floor?:{z:number}};
type Sample=MatchState&{finishAge?:number};
type Key=readonly [tick:number,out:number,up:number,forward:number];

const rimHeight=3.05;
// Seconds. One slow frame may be skipped. A longer gap is a seek or a return
// to a hidden tab, and nobody starts celebrating halfway through it.
const gap=.25;
const grounded=.07; // metres under the lower shoe, enough for a running step

// Wrist from its own shoulder in the frame of the ribs, body units. Every
// path starts in front of the chest so no elbow folds through a shoulder.
const raise:readonly Key[]=[[0,1,-8,13],[8,0,-8,12],[15,3,8,16],[23,3,25,4],[45,3,25,4],
  [53,3,9,16],[60,0,-7,12],[70,1,-11,10],[112,1,-10,10.5],[150,3,-18,9]];
const pump:readonly Key[]=[[0,1,-8,13],[10,1,-2,14],[19,2,-12,9],[31,1,-4,14],[40,2,-13,9],
  [96,2,-12,9.5],[136,3,-18,9]];
const clench:readonly Key[]=[[0,2,-13,11],[12,2,-10,12],[22,3,-15,10],[84,3,-15,10],[126,4,-19,9]];

// Monotone, so a held fist stays still between its two keys.
function follow(keys:readonly Key[],t:number){
  let n=0;
  while(n<keys.length-2&&t>keys[n+1][0])n++;
  const a=keys[n],b=keys[n+1],span=b[0]-a[0],u=clamp((t-a[0])/span);
  const at=(k:number)=>{
    const slope=(i:number)=>(keys[i+1][k]-keys[i][k])/(keys[i+1][0]-keys[i][0]);
    const tangent=(i:number)=>{
      if(!i||i===keys.length-1)return 0;
      const x=slope(i-1),y=slope(i);
      return x*y>0?2*x*y/(x+y):0;
    };
    return mix(a[k],b[k],smooth(u))+span*u*(1-u)*((1-u)*tangent(n)-u*tangent(n+1));
  };
  return v(at(1),at(2),at(3));
}

type Part='scorer'|'first'|'second'|'beaten';
interface Track{
  part:Part;delay:number;amount:number;
  ready:number; // finishAge at which this player can move, or Infinity
  flown:boolean;arms:boolean;high:boolean;lead:Side;turn:number;
  output?:Frame;
}
interface Event{
  scorer:number;side:number;tie:boolean;delay:number;live:number;score:string;
  age:number;start:number;tracks?:Track[];
}

const tread=(q:Quaternion)=>-Math.asin(clamp(v(0,0,1).applyQuaternion(q).y,-1,1));
const flat=(f:Vector3)=>Math.atan2(f.x,f.z);
const facing=(q:Quaternion)=>v(0,0,1).applyQuaternion(q);
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
const centre=(a:Actor)=>a.frame!.pose[J.Chest].at.clone().add(a.frame!.origin).multiplyScalar(a.b.unit);
const around=(axis:Vector3,angle:number)=>new Quaternion().setFromAxisAngle(axis,angle);

function clearance({b,frame}:Actor){
  return Math.min(...sides.map(h=>{
    const shoe=frame!.pose[legJoint(h)+2];
    return shoe.at.y+frame!.origin.y-soleHeight(tread(shoe.rotation));
  }))*b.unit;
}

// A stride can be held with one knee high. Slide a loose hand off that thigh
// or shin, sideways or ahead, before the arm is solved to it.
const nearest=v(),hand=v(),bone=v();
function clearLegs(wrist:Vector3,pose:Pose,radius:number,out:Vector3){
  for(let pass=0;pass<4;pass++)for(const h of sides)for(const k of [0,1]){
    const j=legJoint(h)+k,a=pose[j].at;
    bone.subVectors(pose[j+1].at,a);
    for(const drop of [0,3.5,7]){
      hand.copy(wrist).setY(wrist.y-drop);
      nearest.copy(a).addScaledVector(bone,clamp(hand.clone().sub(a).dot(bone)/bone.lengthSq()));
      const away=hand.clone().sub(nearest),d=away.length();
      if(d>=radius)continue;
      away.setY(0).addScaledVector(out,3).normalize();
      wrist.addScaledVector(away,radius-d);
    }
  }
}

// The one basket that earns a reaction: a tie or a lead change credited from
// a live shot or dunk on the very sample that ended the period.
function judge(before:Sample,s:Sample):Event|undefined{
  if(before.phase!==P.Shot&&before.phase!==P.Dunk)return;
  const step=s.live-before.live;
  if(step<-1e-6||step>.07||s.ot!==before.ot||s.players.length!==before.players.length||
    s.players.some((p,i)=>p.id!==before.players[i].id)||(s.finishAge??0)>gap)return;
  const home=s.score[0]-before.score[0],away=s.score[1]-before.score[1];
  const value=home+away,side=home>0?0:1;
  if(home*away!==0||value<1||value>3)return;
  const now=s.score[0]-s.score[1];
  if(!clutchBasket(before.score[0]-before.score[1],now,s.time,false))return;
  // A legacy overtime frame can carry only the pre-basket box score.
  const p=s.players.find((q,i)=>q.team===side&&q.points>before.players[i].points)??before.players[before.owner];
  if(p?.team!==side)return;
  return {scorer:p.index,side,tie:now===0,delay:basketDelayTicks(before)/60,live:s.live,
    score:s.score.join(),age:-1,start:-1};
}

// Acting for the held court after a buzzer winner or a tie at the horn. Call
// last, on the finished pose. Everything is a function of finishAge, so frame
// rate cannot change it and a repeated paint cannot add to it. Shoes, roots,
// the ball and the match state stay as they arrived.
export function createFinishReaction(){
  let last:Sample|undefined,event:Event|undefined;
  // Every finished frame leads back to the one it was made from.
  const sources=new WeakMap<Frame,Frame>();

  function reset(){last=event=undefined;}

  function cast(s:Sample,e:Event):Track[]{
    const scorer=s.players[e.scorer];
    const distance=(i:number)=>Math.hypot(s.players[i].x-scorer.x,s.players[i].y-scorer.y);
    const mates=s.players.filter(p=>p.team===e.side&&p.index!==e.scorer)
      .sort((a,b)=>distance(a.index)-distance(b.index)||a.index-b.index);
    return s.players.map(p=>{
      const mine=p.index===e.scorer,first=mates[0]?.index===p.index;
      const part:Part=mine?'scorer':p.team!==e.side?'beaten':first?'first':'second';
      const other=s.players[p.actionPartner];
      // Someone leaning on an opponent keeps those hands where they are. A
      // guard's partner is only an assignment, with nothing to let go of.
      const a=p.actionId,leaning=a>=A.PostBackDown&&a<=A.BoxOut||a>=A.BoxPinned&&a<=A.BoxSpinOff;
      const held=!mine&&leaning&&!!other&&Math.hypot(other.x-p.x,other.y-p.y)<.95;
      return {part,arms:!held,
        delay:mine?0:part==='beaten'?5+(p.index%3)*6:first?12:22,
        amount:e.tie?(mine?.78:part==='beaten'?.55:.6):part==='beaten'?.92:1,
        ready:Infinity,flown:false,high:false,lead:1 as Side,turn:18};
    });
  }

  // Decide everything that must not flicker when the player starts to move.
  function begin(s:Sample,actors:readonly Actor[],e:Event,track:Track,i:number,ball:Vector3){
    const actor=actors[i],p=s.players[i],f=actor.frame!,u=actor.b.unit;
    const rim=v((e.side?-1:1)*(s.courtLen/2-s.rimInset),0,0);
    let best=-Infinity;
    for(const h of p.index%2?[1,-1] as const:[-1,1] as const){
      const shoulder=f.pose[armJoint(h)].at.clone().add(f.origin).multiplyScalar(u);
      const from=(q:Vector3)=>Math.hypot(q.x-shoulder.x,q.z-shoulder.z);
      // Use the hand with more air around it, away from the net and bodies.
      let room=Math.min(1.5,from(rim),from(ball));
      actors.forEach((o,k)=>{if(k!==i&&o.frame)room=Math.min(room,from(centre(o)));});
      if(room>best+.05){best=room;track.lead=h;}
    }
    const shoulder=f.pose[armJoint(track.lead)].at.clone().add(f.origin).multiplyScalar(u);
    track.high=track.part==='scorer'&&!e.tie&&Math.hypot(shoulder.x-rim.x,shoulder.z-rim.z)>1.05&&best>.42;
    // Give a head that has further to come proportionally longer.
    track.turn=Math.max(20,f.pose[J.Head].rotation.angleTo(gaze(actors,e,track,i))*24);
  }

  function gaze(actors:readonly Actor[],e:Event,track:Track,i:number){
    const f=actors[i].frame!,ribs=flat(facing(f.pose[J.Chest].rotation));
    if(track.part==='beaten')return yawPitch(ribs+(i%2?.16:-.14),e.tie?.26:.42);
    if(track.part==='scorer')return yawPitch(ribs,-.10);
    const to=centre(actors[e.scorer]).sub(centre(actors[i]));
    const yaw=wrap(flat(to)-ribs);
    // A teammate behind the shoulder gets a glance, never an owl's turn.
    const side=clamp(yaw,-.8,.8)*(1-smooth((Math.abs(yaw)-1.9)/.8));
    return yawPitch(ribs+side,-.02);
  }

  function perform(actors:readonly Actor[],e:Event,track:Track,i:number,t:number):Frame{
    const f=actors[i].frame!,src=f.pose,beaten=track.part==='beaten';
    const amount=track.amount,onset=smooth(t/(beaten?34:14)),power=onset*amount;
    const out:Pose=src.map(q=>({at:q.at.clone(),rotation:q.rotation.clone()}));
    const ribs=src[J.Chest].rotation,front=facing(ribs),yaw=flat(front);
    const forward=v(Math.sin(yaw),0,Math.cos(yaw)),lateral=v(forward.z,0,-forward.x);
    const lean=-Math.asin(clamp(front.y,-1,1));
    // Breathing carries the hold after the bodies underneath have stopped.
    const breath=Math.sin((t/60)*2*Math.PI/(beaten?1.9:1.6)+i*1.3)*onset;
    const beat=track.part==='scorer'?smooth(t/8)*(1-smooth((t-10)/12)):0;

    // Settle over the shoes. The refit only bends the knees above them.
    const sink=(beaten?1.1:.35)*power+1.5*beat*amount-.22*breath+.22*onset;
    for(const j of [J.Hip,J.RThigh,J.LThigh])out[j].at.y-=sink;
    for(const h of sides){
      const j=legJoint(h);
      refitLimb(src,out,j,0);
      out[j+2].at.copy(src[j+2].at);
    }

    // Winners come up out of a run. The beaten side sinks into the ribs,
    // except where a crouch has already folded them.
    const pitch=beaten?.17*(1-smooth((lean-.12)/.3))-.3*Math.max(0,lean-.42):-.5*Math.max(0,lean-.05)-.03;
    const pull=track.high?smooth((t-12)/10)*(1-smooth((t-44)/14)):0;
    const chest=around(lateral,pitch*power+.012*breath+.06*beat*amount)
      .multiply(around(v(0,1),-track.lead*.10*pull)).multiply(around(forward,-track.lead*.06*pull));
    const half=new Quaternion().slerp(chest,.46);
    const carry=(j:number,from:number,q:Quaternion)=>
      out[j].at.copy(src[j].at).sub(src[from].at).applyQuaternion(q).add(out[from].at);
    carry(J.Spine,J.Hip,half);out[J.Spine].rotation.premultiply(half);
    carry(J.Chest,J.Spine,chest);out[J.Chest].rotation.premultiply(chest);
    carry(J.Neck,J.Chest,chest);

    const look=smooth(t/track.turn)*(beaten?mix(.7,1,amount):.9);
    const nod=beaten?0:.05*amount*Math.sin(clamp((t-24)/44)*4*Math.PI)*smooth((t-24)/10);
    const shake=beaten&&i%3===1?.11*amount*Math.sin(clamp((t-54)/66)*3*Math.PI):0;
    const head=out[J.Head].rotation.premultiply(chest).slerp(gaze(actors,e,track,i),look)
      .multiply(yawPitch(shake,nod+.01*breath));
    // The neck shares its turn, on the same offsets the driver supplied.
    const neck=src[J.Neck].rotation.clone().premultiply(chest);
    out[J.Neck].rotation.copy(neck).slerp(out[J.Chest].rotation.clone().slerp(head,.42),look);
    const offset=src[J.Head].at.clone().sub(src[J.Neck].at)
      .applyQuaternion(src[J.Neck].rotation.clone().invert());
    out[J.Head].at.copy(along(out[J.Neck],offset.x,offset.y,offset.z));

    for(const h of sides){
      const j=armJoint(h),lift=(beaten?-1.5*power:h===track.lead?1.7*pull:0)+.3*breath;
      carry(j,J.Chest,chest);out[j].at.y+=lift;
      const delta=out[j].at.clone().sub(src[j].at);
      // Keep the incoming arm intact on its shoulder, then act on it.
      const digits=h===1?38:19;
      for(let k=j;k<j+4;k++)turn(k);
      for(let k=digits;k<digits+19;k++)turn(k);
      function turn(k:number){
        out[k].at.copy(src[k].at).sub(src[j].at).applyQuaternion(chest).add(src[j].at).add(delta);
        out[k].rotation.copy(src[k].rotation).premultiply(chest);
      }
    }
    if(!track.arms)return {...f,pose:out};

    const goal:Pose=out.map(q=>({at:q.at.clone(),rotation:q.rotation.clone()}));
    const upright=yawPitch(yaw);
    for(const h of sides){
      const j=armJoint(h),root=out[j].at,lead=h===track.lead;
      const wide=beaten||!lead&&track.part!=='second';
      const frameOf=wide?upright:out[J.Chest].rotation;
      let at:Vector3;
      if(wide){
        // Loose at the side. A raised contest comes down in front first.
        const high=smooth((out[j+2].at.y-root.y+16)/16)*(1-smooth((t-8)/24));
        at=(beaten?v(4.2,-26,2.5):v(4.5,-22,8)).lerp(v(6,-5,19),high);
      }else at=follow(track.part==='second'?clench:track.high?raise:pump,t);
      const target=v(h*at.x,at.y,at.z).applyQuaternion(frameOf).add(root);
      clearLegs(target,out,5.4+1.3*actors[i].b.muscle,v(h).applyQuaternion(upright));
      const up=smooth((at.y-4)/16);
      const pole=v(h*mix(.55,.8,up),mix(-.8,0,up),mix(-.35,.6,up)).applyQuaternion(frameOf);
      const wrist=reach(goal,j,root,target,pole,src[j].at.distanceTo(src[j+1].at),
        src[j+1].at.distanceTo(src[j+2].at),v(1).applyQuaternion(frameOf));
      const line=wrist.clone().sub(goal[j+1].at);
      const normal=v(-h,.04,wide?.12:-.25).applyQuaternion(frameOf);
      grip(goal,j,wrist,line,normal,wide?.3:.98,.45);
    }
    // A smaller slump still has to let go of a raised contest.
    const blend=smooth(t/(beaten?30:14))*(beaten?.92:amount);
    const pose=blendPose(out,goal,blend);
    // Only the arms were mixed. The legs keep the exact support above.
    for(let k=J.Hip;k<=J.LFoot;k++)if(k<J.RArm||k>J.RFingers)pose[k]=out[k];
    return {...f,pose};
  }

  function apply(s:Sample,actors:readonly Actor[],ball:Vector3){
    const before=last;
    last=s;
    if(s.phase!==P.Final||s.time>0){event=undefined;return;}
    // A new match, a seek or a late join arrives already finished.
    if(before&&before.phase!==P.Final)event=judge(before,s);
    const e=event;
    if(!e)return;
    if(s.live!==e.live||s.score.join()!==e.score){event=undefined;return;}
    // Live paints the resolving tick once before it supplies the hold's age.
    if(s.finishAge===undefined)return;
    const age=s.finishAge;
    if(!Number.isFinite(age)||age<e.age-1e-6||age-Math.max(0,e.age)>gap){event=undefined;return;}
    e.age=age;
    if(e.start<0){
      if(age+1e-6<e.delay||!(ball.y+gameBallRadius<rimHeight)){
        // The ball never came through. Leave the court alone.
        if(age>e.delay+.75)event=undefined;
        return;
      }
      e.start=age;
    }
    const tracks=e.tracks??=cast(s,e);
    for(const [i,track] of tracks.entries()){
      const actor=actors[i],p=s.players[i];
      if(!actor?.frame)continue;
      // A paused cast retains the frame we finished, possibly with an
      // earlier pass run over it again. Show the finished one.
      if(track.output&&s.paused){actor.frame=track.output;continue;}
      actor.frame=sources.get(actor.frame)??actor.frame;
      const f=actor.frame!;
      if(track.ready===Infinity){
        if(p.down||p.stun||p.actionId===A.Down||p.actionId===A.ScreenHit||p.actionId===A.AnkleBroken)continue;
        // The held state can keep a stale height for a scorer whose own
        // landing is still being drawn. Trust the shoes for that player.
        const flying=clearance(actor)>grounded||track.part!=='scorer'&&(actor.floor??p).z>.05;
        if(flying||f.contact||f.guided){track.flown=true;continue;}
        track.ready=Math.max(age+(track.flown?.1:0),e.start+track.delay/60);
      }
      const t=(age-track.ready)*60;
      if(t<=0)continue;
      if(!track.output)begin(s,actors,e,track,i,ball);
      track.output=perform(actors,e,track,i,t);
      sources.set(track.output,f);
    }
    // Everyone reads the others' incoming frames, so roster order is neutral.
    for(const [i,track] of tracks.entries())
      if(track.output&&(age-track.ready)*60>0&&!s.paused)actors[i].frame=track.output;
  }
  return {apply,reset};
}
