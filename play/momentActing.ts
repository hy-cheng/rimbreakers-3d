import {Quaternion,type Vector3} from 'three';
import {EWebAction as A,PlayPhase as P,WebActionFlags as F,type MatchState,type PlayerState} from '../../sim/types';
import type {Inertia} from '../toon/dynamics';
import type {Air,Impulse} from '../toon/heads/strands';
import {Joint as J,armJoint,clamp,digitIndex,legJoint,smooth,v} from '../toon/mesh';
import {along,yawPitch,type Pose} from '../toon/rig';
import {sides,type Body} from '../toon/roster';
import {soleHeight} from '../toon/shoes';
import {liveInertia} from './inertia';
import type {Moment} from './moment';
import type {Frame} from './performance';
import {refitLimb} from './pushOff';

type Actor={b:Body;frame?:Frame};
const up=v(0,1,0),identity=new Quaternion();
const tick=1/60;
// The same limit as the finish gaze, in radians per second. A faster
// authored head keeps its own speed. This pass never makes it quicker.
const headRate=6.45;
const spine=[J.Spine,J.Chest,J.Neck,J.Head] as const;

// A spring follows each target. A moment can end, change owner or be
// replaced on any tick and the shoulders still travel to the next one.
const channels={
  // Struck athlete. Under-damped, for one small rebound of the shoulders.
  pitch:[36,.56],twist:[34,.52],roll:[31,.58],trail:[19,.46],nod:[23,.72],
  // Witness.
  look:[13,1],flinch:[33,.82],duck:[29,.9],shrug:[31,.8],guard:[24,.95],sink:[25,.9],turn:[14,1]
} as const;
type Channel=keyof typeof channels;
const names=Object.keys(channels) as Channel[];

function memory(){
  const x={} as Record<Channel,number>,speed={} as Record<Channel,number>;
  for(const n of names)x[n]=speed[n]=0;
  return {x,speed,pins:[1,1],reach:1,grip:0,
    // World direction of the lean, latched at the hit.
    away:v(),room:1,moment:-1,focus:v(),aimed:false,
    raw:new Quaternion(),head:new Quaternion(),seen:false,easing:false,
    before:liveInertia(),after:liveInertia(),settle:0,
    input:undefined as Frame|undefined,output:undefined as Frame|undefined};
}
type Memory=ReturnType<typeof memory>;

const pulse=(age:number,rise:number,hold:number,fall:number)=>
  age<0?0:smooth(age/rise)*(1-smooth((age-rise-hold)/fall));
const finite=(p:Vector3)=>Number.isFinite(p.x+p.y+p.z);
const about=(axis:Vector3,angle:number)=>new Quaternion().setFromAxisAngle(axis,angle);

// Actions that own the whole figure, and anyone in a paired exchange.
function authored(s:MatchState,p:PlayerState){
  const a=p.actionId,stop=s.stop;
  return !!(p.down||p.stun||p.air||p.z>.01||
    p.actionFlags&(F.Airborne|F.Signature|F.Ultimate|F.Poster)||
    a>=A.Block&&a<=A.Down||a===A.AnkleBroken||a===A.DefenderBite||a===A.DefenderRecover||
    a>=A.ShotGather&&a<=A.Dunk_AlleyOop||a>=A.PostBackDown&&a<=A.CelebratePoster||
    stop&&(stop.actor===p.index||stop.victim===p.index||stop.receiver===p.index)||
    s.oop&&(p.index===s.owner||p.index===s.relayReceiver||p.index===s.caller));
}

function mixAir(a:Air,after:Air,before:Air):Air{
  const add=(x:Impulse,y:Impulse,z:Impulse):Impulse=>{
    const at=(i:number)=>clamp(x[i]+y[i]-z[i],-1,1);
    return [at(0),at(1),at(2),at(3)];
  };
  return {...a,near:add(a.near,after.near,before.near),far:add(a.far,after.far,before.far)};
}

// Secondary acting on the finished pose. Call once per sample, after
// createPerformance. The actor's frame is replaced, never edited, since
// the driver keeps the original. Soles, held hands, the ball and the
// simulation state stay as they arrived.
export function createMomentActing(){
  const tracks=Array.from({length:6},memory);
  let live=-Infinity,beat='',last:MatchState|undefined;

  function reset(){
    live=-Infinity;beat='';last=undefined;
    for(let i=0;i<tracks.length;i++)tracks[i]=memory();
  }

  function subject(goal:Record<Channel,number>,p:PlayerState,m:Moment,track:Memory){
    if(p.down||p.stun||p.actionId===A.CelebrateScore||p.actionId===A.CelebratePoster)return;
    const power=clamp(m.strength)*(m.reduced?.45:1);
    if(!m.dunk){
      // The authored release is the performance. Let the ribs settle.
      goal.pitch=.07*power*pulse(m.landAge,4,1,14);
      return;
    }
    const g=track.grip;
    if(m.hitAge<0){
      // Coil through the plant, then hold the finishing shoulder back.
      const cock=smooth((m.progress-.52)/.26)*(1-smooth((m.progress-.88)/.12));
      const load=m.launchAge<0?smooth(m.charge):1-smooth(m.launchAge/9);
      goal.pitch=(.055*load*smooth(m.charge)-.075*cock)*power;
      goal.twist=.15*g*cock*power;
      return;
    }
    // Finishing shoulder first, then the ribs, head and hanging shins.
    const snap=pulse(m.hitAge,3,2,11),land=pulse(m.landAge,4,1,15);
    goal.pitch=(.29*snap+.13*land)*power;
    goal.twist=-.40*g*snap*power;
    goal.roll=-.13*g*snap*power;
    goal.nod=(.20*pulse(m.hitAge-3,4,3,13)+.10*pulse(m.landAge-2,4,1,13))*power;
    goal.trail=pulse(m.hitAge-2,5,1,16)*(m.landAge<0?1:0)*power;
  }

  function witness(goal:Record<Channel,number>,s:MatchState,p:PlayerState,m:Moment,track:Memory,target:Vector3){
    const strength=clamp(m.strength),lead=s.players[m.owner];
    const gap=Math.hypot(p.x-target.x,p.y-target.z);
    // Vary by slot. Six simultaneous reactions read as choreography.
    const vary=(p.index*3+m.id)%5;
    const interest=smooth((strength-.05)/.34)*(1-smooth((gap-9)/5));
    const partner=p.index===m.partner;
    if(partner&&m.kind==='death'&&s.phase===P.Inbound&&s.owner===p.index){
      // Core can give the inbound to the cleared defender on the hit tick.
      // Let the impact reach their ribs before they collect the ball.
      // Keep the planted stance, closed elbows and gripping wrists intact.
      const reaction=pulse(m.hitAge-1,3,2,12)*(m.reduced?.38:1);
      goal.flinch=.15*reaction*track.room;
      goal.shrug=2.8*reaction;
      goal.duck=.46*reaction;
      goal.look=.62*pulse(m.hitAge-6,6,4,12);
      return;
    }
    if(partner&&(m.hitAge<9||s.phase===P.Dunk))return;
    const notice=m.dunk?smooth((m.launchAge-4-vary)/9):smooth((m.age-7-vary)/12)*.7;
    const after=m.hitAge<0?0:smooth((m.hitAge-2)/6);
    const leave=m.hitAge<0?1:1-smooth((m.hitAge-(m.dunk?40:27)-3*vary)/22);
    const bored=m.landAge<0?1:1-smooth((m.landAge-17-2*vary)/18);
    goal.look=interest*Math.max(.78*notice,after)*Math.min(leave,bored);
    // Someone just released from another action has missed it. Do not
    // start a fresh look back once the ball is already on the floor.
    if(m.hitAge>(partner?30:20)&&track.x.look<.12)goal.look=0;
    goal.turn=goal.look*(partner?0:1);
    if(partner||m.hitAge<0)return;
    const near=1-smooth((gap-2)/6.4);
    const rival=!lead||p.team!==lead.team?1:.6;
    const pace=Math.hypot(p.vx,p.vy);
    const size=near*rival*smooth((strength-.12)/.7)*(m.dunk?1:.4)*(m.reduced?.35:1)*
      (1-.55*smooth((pace-1.6)/3));
    // Nearest first. A distant player is still finishing as the ball drops.
    const age=m.hitAge-1.5-clamp(gap*.56,0,6)-vary*.38;
    const jolt=pulse(age,4,4,22);
    goal.flinch=.33*size*jolt*track.room;
    goal.shrug=2.2*size*pulse(age,4,5,20);
    goal.duck=size*pulse(age,4,3,14);
    goal.guard=1.25*size*pulse(age-1,6,5,21);
    goal.sink=2.9*size*pulse(age,6,3,20)*(1-smooth((pace-.8)/1.6));
  }

  function advance(track:Memory,goal:Record<Channel,number>,dt:number,urgent:boolean){
    const steps=Math.max(1,Math.round(dt*240)),h=dt/steps;
    for(const n of names){
      const [base,damping]=channels[n],omega=urgent?Math.max(base,44):base,zeta=urgent?1:damping;
      for(let i=0;i<steps;i++){
        track.speed[n]+=(omega*omega*(goal[n]-track.x[n])-2*zeta*omega*track.speed[n])*h;
        track.x[n]+=track.speed[n]*h;
      }
      if(!goal[n]&&Math.abs(track.x[n])<2e-4&&Math.abs(track.speed[n])<4e-3)track.x[n]=track.speed[n]=0;
    }
  }

  // Hold the head to the shared turning rate until it rejoins the source.
  function settleHead(track:Memory,raw:Quaternion,wanted:Quaternion,dt:number){
    if(!track.seen||!dt){
      // A redraw of one tick repeats the head it already showed.
      if(track.seen&&track.easing)return track.head.clone();
      return wanted.clone();
    }
    const allowed=Math.max(headRate*dt,track.raw.angleTo(raw));
    return track.head.clone().rotateTowards(wanted,allowed);
  }

  function perform(s:MatchState,actor:Actor,p:PlayerState,track:Memory,ball:Vector3,dt:number){
    const f=actor.frame!,src=f.pose,x=track.x,u=actor.b.unit;
    const active=names.some(n=>x[n]!==0);
    if(!active&&!track.easing){
      track.raw.copy(src[J.Head].rotation);track.head.copy(track.raw);
      if(dt)track.seen=true;
      if(!track.settle)return f;
    }
    const pose:Pose=src.map(j=>({at:j.at.clone(),rotation:j.rotation.clone()}));
    const local=(w:Vector3)=>w.clone().divideScalar(u).sub(f.origin);
    const forward=v(0,0,1).applyQuaternion(src[J.Chest].rotation).setY(0);
    if(forward.lengthSq()<1e-4)forward.set(p.faceX,0,p.faceY);
    if(forward.lengthSq()<1e-6)forward.set(0,0,1);
    forward.normalize();
    const lateral=v(forward.z,0,-forward.x);

    // Gaze target in the chest frame. Do not chase it over the shoulder.
    const eye=track.aimed?local(track.focus).sub(src[J.Head].at):forward.clone();
    const seen=eye.clone().normalize().applyQuaternion(src[J.Chest].rotation.clone().invert());
    const yaw=Math.atan2(seen.x,seen.z);
    const visible=1-smooth((Math.abs(yaw)-1.75)/.75);
    const look=clamp(x.look)*visible;

    const sink=clamp(x.sink,0,3);
    pose[J.Hip].at.y-=sink;
    const legs=sides.map(legJoint);
    for(const j of legs)pose[j].at.y-=sink;

    // Bend above the waistband. The pelvis and both supports are not ours.
    function bend(k:number){
      const away=track.away.lengthSq()>.1?track.away:forward.clone().negate();
      const lean=v().crossVectors(up,away).normalize();
      const chest=about(lean,x.flinch*k)
        .multiply(about(lateral,x.pitch*k))
        .multiply(about(forward,x.roll*k))
        .multiply(about(up,(x.twist+.17*clamp(yaw,-1,1)*visible*clamp(x.turn))*k));
      const gaze=chest.clone().slerp(identity,.55).multiply(about(lateral,x.nod*k));
      const turns=[new Quaternion().slerp(chest,.46),chest,chest.clone().slerp(gaze,.42),gaze];
      for(const [i,j] of spine.entries()){
        // The neck carries the head. The head turn itself comes later.
        const carry=turns[Math.min(i,2)];
        pose[j].at.copy(src[j].at).sub(src[j-1].at).applyQuaternion(carry).add(pose[j-1].at);
        pose[j].rotation.copy(src[j].rotation).premultiply(turns[i]);
      }
      for(const h of sides){
        const j=armJoint(h);
        pose[j].at.copy(src[j].at).sub(src[J.Chest].at).applyQuaternion(chest).add(pose[J.Chest].at);
        pose[j].at.y+=x.shrug*k;
      }
      return chest;
    }
    const length=(j:number)=>src[j].at.distanceTo(src[j+1].at)+src[j+1].at.distanceTo(src[j+2].at);
    // A straight arm on the iron leaves its shoulder nowhere to go. Spend
    // only the bend that the authored elbow can supply.
    // A falling ball can pass beside the chin. Do not nod into it.
    const leather=local(ball),skull=(q:Pose)=>along(q[J.Head],0,5.5,1).distanceTo(leather);
    const air=Math.min(skull(src),.34/u);
    const fits=()=>skull(pose)>=air-.02&&sides.every((h,i)=>{
      const j=armJoint(h);
      if(track.pins[i]<=0)return true;
      const loose=(1-track.pins[i])*12;
      return pose[j].at.distanceTo(src[j+2].at)<=Math.max(length(j)-.03,src[j].at.distanceTo(src[j+2].at))+loose;
    });
    let chest=bend(1),share=1;
    if(!fits()){
      let low=0,high=1;
      for(let i=0;i<9;i++){
        const middle=(low+high)/2;
        bend(middle);
        if(fits())low=middle;
        else high=middle;
      }
      share=low;
    }
    if(dt)track.reach=Math.min(share,track.reach+7*dt);
    share=Math.min(share,track.reach);
    chest=bend(share);

    // Free hands ride the ribs and close in front of them on a flinch.
    const guard=clamp(x.guard),trailing=new Quaternion().slerp(chest,.72);
    for(const [i,h] of sides.entries()){
      const j=armJoint(h),pin=track.pins[i],free=1-pin;
      const old=src[j+2].at,wrist=pose[j+2].at;
      // The shoulder leads and the loose hand arrives behind it.
      wrist.sub(src[J.Chest].at).applyQuaternion(trailing).add(pose[J.Chest].at);
      if(guard){
        // One forearm leads. The other only pulls its elbow to the side.
        const first=h===(p.index%2?1:-1);
        const cover=along(pose[J.Chest],h*(first?6.2:8.4),first?4.4:-5.5,first?14.2:12.4);
        wrist.lerp(cover,guard*(first?.62:.40));
      }
      wrist.lerp(old,pin);
      // A held hand keeps its exact socket, including a full extension.
      if(pin<1||pose[j].at.distanceToSquared(src[j].at)>1e-12)refitLimb(src,pose,j,0);
      if(pin===1)wrist.copy(old);
      const turn=new Quaternion().slerp(chest,free);
      const place=(k:number)=>{
        pose[k].at.copy(src[k].at).sub(old).applyQuaternion(turn).add(wrist);
        pose[k].rotation.copy(src[k].rotation).premultiply(turn);
      };
      pose[j+2].rotation.copy(src[j+2].rotation).premultiply(turn);
      place(j+3);
      const start=digitIndex(h,0);
      for(let k=start;k<start+19;k++)place(k);
    }

    // The shins swing under a player on the rim. Lose the swing before a
    // shoe comes near the floor so it cannot choose the landing mark.
    for(const [i,j] of legs.entries()){
      const shoe=pose[j+2];
      const toe=v(0,0,1).applyQuaternion(shoe.rotation);
      const clear=(shoe.at.y+f.origin.y-soleHeight(-Math.asin(clamp(toe.y,-1,1))))*u;
      const swing=x.trail*smooth((clear-.24)/.38);
      if(swing)shoe.at.addScaledVector(forward,swing*(i?7.4:5.2)).add(v(0,Math.abs(swing)*1.5,0));
      if(swing||sink)refitLimb(src,pose,j,0);
      // Supports are exact. The refit only bends the knee above them.
      if(!swing)shoe.at.copy(src[j+2].at);
    }

    const head=pose[J.Head];
    if(look){
      const base=pose[J.Chest].rotation.clone().invert();
      const d=eye.normalize().applyQuaternion(base);
      const side=Math.atan2(d.x,d.z),rise=Math.asin(clamp(d.y,-1,1));
      const aim=pose[J.Chest].rotation.clone().multiply(yawPitch(clamp(side,-1.12,1.12),clamp(-rise,-.72,.42)));
      head.rotation.slerp(aim,.9*look);
    }
    // Tuck the chin and turn off the noise, then come back up to the rim.
    const duck=clamp(x.duck);
    if(duck)head.rotation.multiply(yawPitch((yaw>0?-1:1)*.17*duck*smooth(Math.abs(yaw)/.25),.27*duck,0));
    const wanted=head.rotation.clone();
    head.rotation.copy(settleHead(track,src[J.Head].rotation,wanted,dt));
    if(dt){
      track.easing=active||head.rotation.angleTo(src[J.Head].rotation)>1e-4;
      track.raw.copy(src[J.Head].rotation);track.head.copy(head.rotation);track.seen=true;
    }

    const expression={...f.expression};
    const blink=x.duck>.12?smooth((x.duck-.12)/.3):0;
    expression.blink=Math.max(expression.blink,.94*blink);
    expression.effort=Math.max(expression.effort,.75*clamp(x.duck+Math.abs(x.pitch)*2));
    if(look){
      // Eyes arrive before the head and close the remaining angle.
      const d=eye.clone().normalize().applyQuaternion(head.rotation.clone().invert());
      const rest=1-look;
      expression.gazeX=expression.gazeX*rest+look*clamp(Math.atan2(d.x,d.z)*1.2,-.65,.65);
      expression.gazeY=expression.gazeY*rest+look*clamp(Math.asin(clamp(d.y,-1,1))*1.2,-.45,.6);
      expression.focus=Math.max(expression.focus,.7*look);
    }

    // Hair and cloth were solved on the incoming pose. Add only what this
    // bend changes, so the shirt catches up after the shoulders stop.
    let inertia=f.inertia;
    if(inertia){
      if(active)track.settle=48;
      else if(dt)track.settle=Math.max(0,track.settle-1);
      const before=track.before.sample(src,f.origin,s.live),after=track.after.sample(pose,f.origin,s.live);
      const base:Inertia=inertia;
      inertia={hair:mixAir(base.hair,after.hair,before.hair),cloth:mixAir(base.cloth,after.cloth,before.cloth)};
    }
    return {...f,pose,expression,inertia};
  }

  function apply(s:MatchState,actors:readonly Actor[],m:Moment|undefined){
    if(s.live<live||s.live-live>.12&&last)reset();
    const now=m?m.id+':'+m.age+':'+m.hitAge+':'+m.landAge:'';
    // The match clock can stand still on a horn dunk. Its own ages still
    // move, so count those samples. A paused redraw does neither.
    const moved=s.live!==live||!s.paused&&s!==last&&now!==beat;
    const dt=!moved||s.paused?0:s.live>live&&Number.isFinite(live)?s.live-live:tick;
    live=s.live;beat=now;last=s;
    const ball=m&&finite(m.ball)?m.ball:v(s.ballX,s.ballZ,s.ballY);

    for(const p of s.players){
      const actor=actors[p.index],track=tracks[p.index],f=actor?.frame;
      if(!f)continue;
      // Pause returns the frame we already finished. Never bend it twice.
      if(f===track.output){if(!dt)continue;actor.frame=track.input;}
      const source=actor.frame!,own=!!m&&p.index===m.owner;
      // Ordinary possessions only need the last head orientation as the
      // speed limit's starting point. Skip the springs and hand probes.
      if(!m&&!track.easing&&!track.settle){
        track.raw.copy(source.pose[J.Head].rotation);track.head.copy(track.raw);
        track.aimed=false;track.seen=true;track.grip=0;track.reach=1;
        track.input=track.output=undefined;
        continue;
      }
      if(dt){
        const goal={} as Record<Channel,number>;
        for(const n of names)goal[n]=0;
        const special=authored(s,p),busy=source.contact||source.guided;
        if(m&&finite(m.focus)&&finite(m.rim)){
          const target=m.dunk||m.hitAge>=0?m.focus:ball;
          if(!own){
            if(!track.aimed)track.focus.copy(target);
            // A pass from hand to iron should not jerk every head at once.
            else track.focus.lerp(target,1-Math.exp(-11*dt));
            track.aimed=true;
          }
          if(track.moment!==m.id||m.hitAge<0){
            track.moment=m.id;
            track.away.set(p.x-target.x,0,p.y-target.z);
            if(track.away.lengthSq()<.04)track.away.set(-p.faceX,0,-p.faceY);
            track.away.normalize();
            track.room=1;
            for(const q of s.players){
              if(q===p)continue;
              const dx=q.x-p.x,dz=q.y-p.y,d=Math.hypot(dx,dz);
              const toward=d>.01?(dx*track.away.x+dz*track.away.z)/d:1;
              track.room=Math.min(track.room,1-smooth((toward-.35)/.4)*(1-smooth((d-.55)/.45)));
            }
          }
          if(own)subject(goal,p,m,track);
          else if(!special&&(!busy||m.kind==='death'&&p.index===m.partner&&s.phase===P.Inbound&&
              p.index===s.owner&&m.hitAge>=0&&m.hitAge<22))
            witness(goal,s,p,m,track,target);
        }
        // Distance to the leather and the iron decides which hand is held.
        const pinned:number[]=[];
        for(const h of sides){
          const palm=source.pose[armJoint(h)+3].at.clone().add(source.origin).multiplyScalar(actor.b.unit);
          let hold=1-smooth((palm.distanceTo(ball)-.30)/.34);
          if(m&&finite(m.rim))hold=Math.max(hold,1-smooth((palm.distanceTo(m.rim)-.42)/.30));
          pinned.push(hold);
        }
        track.pins=pinned;
        if(own){
          const lean=clamp((pinned[1]-pinned[0])*1.4,-1,1);
          track.grip+=(lean-track.grip)*(1-Math.exp(-14*dt));
        }
        advance(track,goal,Math.min(dt,.05),!own&&(busy||special));
      }
      track.input=source;
      actor.frame=perform(s,actor,p,track,ball,dt);
      track.output=actor.frame===source?undefined:actor.frame;
      if(!track.output){track.before.reset();track.after.reset();}
    }
  }
  return {apply,reset};
}
