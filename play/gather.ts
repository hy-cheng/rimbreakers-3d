import {ScoreStyle,scoringStyle} from './actions/scoringStyle';
import {Matrix4,Quaternion,type Vector3} from 'three';
import {EWebAction as A,PlayPhase as P,WebActionFlags as F,type MatchState,type PlayerState} from '../../../src/sim/types';
import {inMotion} from '../../../src/render/2d/anticipation';
import type {Approach} from '../../../src/render/2d/anticipation';
import {place,type Pose} from '../../../src/render/toon/rig';
import {blendPose} from '../../../src/render/toon/bridge';
import {Joint,clamp,digitIndex,mix,smooth,v} from '../../../src/render/toon/mesh';


// Read the inbounder before CatchBall. The outlet target can start facing
// upcourt, with the pass coming over her shoulder. Open to that side
// early and follow the rising ball with the same hand target as the grip.
export function inboundRead(s:MatchState,p:PlayerState,face:number,ballDistance:number){
  if(s.phase!==P.Inbound||s.owner===p.index)return;
  const server=s.players[s.owner];
  if(!server||server.actionId!==A.InboundPass||server.actionPartner!==p.index||server.team!==p.team)return;
  const angle=Math.atan2(server.x-p.x,server.y-p.y)-face;
  const bearing=Math.atan2(Math.sin(angle),Math.cos(angle));
  const open=smooth((Math.abs(bearing)-.48)/1.35)*smooth((server.actionPhase-.05)/.49);
  const short=Math.hypot(server.x-p.x,server.y-p.y)<1.1;
  // In close quarters the lob can already be descending over the
  // forehead when the first ordinary catch pose is signalled.
  const high=short&&server.actionPhase>.56&&(server.actionFlags&F.ReleasePassed)!==0;
  return {high,aim:face+.84*bearing*open,anticipate:smooth((1.71-ballDistance)/.83),
    fold:high?smooth((server.actionPhase-.53)/.29):smooth((.79-ballDistance)/.34)*smooth((1.965-s.ballZ)/.38)};
}

// On a compressed restart the two heads can be closer together than the
// width of the ball and both faces. Reach toward the return before the
// hand closes, then bring the ball over the open shoulder.
export function shortRestart(s:MatchState,p:PlayerState,unit:number,cue?:Approach){
  if(s.phase!==P.Inbound)return;
  const passer=s.players[s.owner];
  const receives=passer?.actionId===A.InboundPass&&passer.actionPartner===p.index;
  const sender=s.owner===p.index;
  if(!passer||(!receives&&!sender))return;
  const holding=sender&&p.actionId===A.InboundPass;
  const leave=passer.actionId===A.InboundPass&&(passer.actionFlags&F.ReleasePassed)!==0;
  if(sender&&!holding&&(cue?.next!==A.InboundPass||(cue.until??1)>.16))return;
  if(leave&&passer.actionPhase>.78)return;
  const range=(q:PlayerState)=>Math.hypot(q.x-p.x,q.y-p.y);
  const q=receives?passer:holding?s.players[p.actionPartner]:
    s.players.find(a=>a.index!==p.index&&a.team===p.team&&range(a)<1.1);
  if(!q||q.team!==p.team)return;
  const d=range(q);
  if(d<=.2||d>=1.1)return;
  const dx=(q.x-p.x)/d,dz=(q.y-p.y)/d;
  const close=smooth((1.1-d)/.35);
  const t=holding?p.actionPhase:0;
  const prepare=holding?1:smooth((.16-(cue?.until??.16))/.125);
  return {
    lift(pose:Pose,local:Vector3,hand:number){
      if(leave||t<=.092)return;
      const h=pose[Joint.Head].at;
      const side=Math.sign((local.z-h.z)*dx-(local.x-h.x)*dz)||hand;
      const target=v((.235*dx-.246*side*dz)/unit,1.5,(.235*dz+.246*side*dx)/unit).add(h);
      local.lerp(target,close*smooth((t-.092)/.036));
    },
    reach(pose:Pose,side:number,shoulder:Vector3,local:Vector3,r:number,goal:Vector3,fingers:Vector3,normal:Vector3,pole:Vector3){
      const chest=pose[Joint.Chest].rotation;
      const other=v(dx*d/unit,0,dz*d/unit);
      const near=shoulder.clone().sub(other).setY(0).length()*unit;
      if(receives||leave){
        // Split the follow-through and the incoming guard around the
        // crowded side. Let go before the receiver claims the high catch.
        const u=passer.actionPhase;
        const beat=receives?smooth((u-.043)/.107)*(1-smooth((u-.35)/.19)):
          smooth((u-.125)/.092)*(1-smooth((u-.50)/.28));
        const gap=goal.clone().sub(other).setY(0).length()*unit;
        const w=close*beat*smooth((.73-Math.min(gap,near))/.23);
        if(w<=0)return;
        const away=v(side*dz,0,-side*dx).multiplyScalar(receives?1:-1);
        const h=receives?mix(-7,16,smooth((u-.176)/.29)):mix(15,-11,smooth((u-.235)/.36));
        const pad=receives?13:15;
        const open=shoulder.clone().addScaledVector(away,pad).add(v(dx*(receives?3:-5),h,dz*(receives?3:-5)));
        const give=receives?0:smooth((u-.289)/.185);
        open.lerp(v(side*6,mix(10,-17,smooth((u-.28)/.28)),6*(1-smooth((u-.48)/.13))).applyQuaternion(chest).add(shoulder),give);
        if(!receives)open.addScaledVector(v(side,0,0).applyQuaternion(chest),6*(1-smooth((u-.207)/.133)));
        goal.lerp(open,w);
        pole.lerp(away.clone().add(v(receives?0:-dx,-.72,receives?0:-dz)).lerp(v(side*.84,-.78,-.35).applyQuaternion(chest),give),w);
        fingers.lerp(away.clone().add(v(0,receives ? .56 : -.57,0)).lerp(v(0,-1,.2).applyQuaternion(chest),give).normalize(),w).normalize();
        normal.lerp(v(dx,.03,dz),w).normalize();
        return;
      }
      // The ball comes back low and sideways. Step the near arm toward
      // it first and take it in both hands as it climbs past the chest.
      const w=prepare*close;
      const pressure=close*smooth((.70-near)/.24);
      const reach=local.clone().sub(shoulder).normalize();
      const inward=v(-side,.25,.65).applyQuaternion(chest).normalize();
      const palm=reach.lerp(inward,.64).normalize();
      const line=v(.2*side,.72,.64).applyQuaternion(chest);
      line.addScaledVector(palm,-line.dot(palm)).normalize();
      const catchAt=local.clone().addScaledVector(palm,-r-1.1).addScaledVector(line,-3.74);
      const ballSide=local.clone().applyQuaternion(chest.clone().invert()).x*side;
      const low=smooth((ballSide+1)/11);
      const early=smooth((t-.038)/.052);
      const ready=v(1.6*side,-1-4.4*low,22).applyQuaternion(chest).add(shoulder);
      ready.y+=3.8*smooth((t-.025)/.057);
      ready.addScaledVector(v(-dx,0,-dz),pressure*15);
      ready.addScaledVector(v(-side*9,0,1).applyQuaternion(chest),pressure);
      goal.lerp(ready.lerp(catchAt,early),w);
      fingers.lerp(line,w).normalize();
      normal.lerp(palm,w).normalize();
      pole.lerp(v(.91*side,-.74,.27).applyQuaternion(chest).lerp(v(-dx,-.59,-dz).addScaledVector(v(0,0,1).applyQuaternion(chest),0.57),pressure),w);
    }
  };
}

// Some jumpers and fades hand off directly to an airborne track
// whose first sample is already at the apex. Keep one rising impulse,
// followed by the recorded landing time. Never lift an unrelated actor.
export function createFadeLift(){
  let lift=0,fall=-1,peak=0,prior=0,loaded=false;
  let elevated=false,speed=0,coast=0,jumper=0,plannedFade=false;
  return (s:MatchState,p:PlayerState,releaseAt:number|undefined,dt:number,init:boolean)=>{
    if(init){lift=0;fall=-1;loaded=elevated=plannedFade=false;speed=coast=jumper=0;}
    // Only bridge an observed discontinuity from the last real gather.
    // Ordinary jumping releases already have continuous elevation.
    const previous=prior,wasLoaded=loaded;
    prior=p.z;
    // The rim changes possession immediately. A blocked dunk drops into
    // Loose just as abruptly, but pauses the actors at impact. Continue
    // from the previous carrier's own elevation and measured velocity.
    const airborne=elevated,lastJump=jumper;
    const shooting=s.phase===P.Shot&&s.owner===p.index&&p.actionId===A.Jumper;
    jumper=0;
    elevated=s.phase===P.Dunk&&s.owner===p.index&&p.actionId===A.Dunk_Tomahawk&&
      !s.ultimate&&!s.oop&&p.z>.04;
    if(elevated){
      coast=0;
      speed=init?0:clamp((p.z-previous)/dt,-5.4,5.4);
    }else if(airborne&&s.phase!==P.Dunk&&previous-p.z>.22){
      const blocked=s.phase===P.Loose&&s.blocked;
      coast=previous+dt*(blocked?Math.max(0,speed):Math.min(0,speed));
      speed=blocked?-3.55:Math.min(-.9,speed);
    }else if(lastJump>.22&&s.phase===P.Loose&&s.blocked&&p.z<.04){
      // On a blocked jumper the shooter can become Idle mid-flight.
      // Keep the visible height through the stop, then descend once.
      coast=lastJump;
      speed=-.9;
      fall=-1;
    }else if(coast>0){
      if(p.z>.04||p.down>0||s.phase===P.Dunk||s.phase===P.Carry&&s.owner===p.index)coast=0;
      else if(!(s.blocked&&s.freeze>0)){
        speed=Math.max(-5.9,speed-17.2*dt);
        coast=Math.max(0,coast+speed*dt);
      }
    }
    if(coast>0)return Math.max(0,coast-p.z);
    loaded=p.actionId===A.ShotGather&&s.owner===p.index&&s.phase===P.Carry;
    if(wasLoaded&&p.actionId===A.Jumper&&s.owner===p.index&&s.phase===P.Shot&&
       !s.oop&&!s.ultimate&&p.z-previous>.046){
      plannedFade=false;
      lift=previous;
      peak=p.z;
      fall=0;
    }
    if(p.actionId!==A.Fadeaway&&fall<0){
      plannedFade=false;
      if(shooting)jumper=p.z;
      return 0;
    }
    if(s.phase===P.Carry&&s.owner===p.index&&p.actionId===A.Fadeaway){
      fall=-1;
      // With live input the release time is unknown. Start the release
      // from the last height actually drawn while the button was held.
      plannedFade=!!releaseAt&&releaseAt>0;
      if(!releaseAt||releaseAt<=0){lift=p.z;return 0;}
      // F389Ã¢â‚¬â€œ413. Leave the floor during the fold and brake into the
      // high set. Only anticipate a release observed in the lookahead.
      const push=clamp(1-(releaseAt-p.actionAge)/Math.min(.225,.92*releaseAt));
      lift=.49*push*push*(2.35-1.35*push);
      return lift-p.z;
    }
    if(fall<0&&p.actionId===A.Fadeaway&&s.phase===P.Shot&&p.z>.74){
      lift=Math.max(.135,lift);
      peak=p.z;
      fall=0;
    }
    if(fall<0||p.z<.001){
      lift=0;fall=-1;plannedFade=false;
      return 0;
    }
    fall+=dt;
    if(plannedFade&&lift>.30){
      const t=clamp(fall/.096);
      const height=mix(lift,.56,t*(2-t));
      return p.z*(height/peak-1);
    }
    const span=peak-lift;
    const ratio=Math.min(1,(span<.2 ? .53 : 1.97)*fall/Math.max(span,.001));
    const rise=lift+span*(span<.65?ratio*(2-ratio):ratio);
    const offset=p.z*(Math.min(peak,rise)/peak-1);
    if(shooting)jumper=p.z+offset;
    return offset;
  };
}


// After a layup leaves the two-hand pocket the free fingers can sweep
// back through the leather. Turn the guide forearm around its elbow,
// using the most exposed finger to find the clear side of the sphere.
function liftGuide(pose:Pose,side:-1|1,ball:Vector3,radius:number,weight:number){
  const arm=side>0?Joint.LArm:Joint.RArm,elbow=pose[arm+1];
  const centre=ball.clone().sub(elbow.at),d=centre.length(),r=radius+.54;
  if(d<r||d>r+27)return;
  centre.divideScalar(d);
  const limb=v(),edge=v(),best=v();
  let gap=0;
  const base=digitIndex(side,0);
  for(let i=0;i<19;i++){
    const node=pose[base+i];
    const terminal=i===18||i%4===3;
    if(terminal)edge.set(0,i===18?-.8:-.96,0).applyQuaternion(node.rotation).add(node.at);
    else edge.copy(node.at);
    if(edge.distanceToSquared(ball)>=r*r)continue;
    limb.copy(edge).sub(elbow.at);
    const m=limb.length();
    const cone=Math.acos(clamp((d*d+m*m-r*r)/(2*d*m),-1,1));
    const angle=cone-Math.acos(clamp(limb.dot(centre)/m,-1,1));
    if(angle>gap){gap=angle;best.copy(limb);}
  }
  if(gap<.001)return;
  const axis=edge.crossVectors(centre,best);
  if(axis.lengthSq()<.0001)return;
  const q=new Quaternion().setFromAxisAngle(axis.normalize(),weight*Math.min(gap,.24));
  elbow.rotation.premultiply(q);
  const turn=(i:number)=>{
    pose[i].at.sub(elbow.at).applyQuaternion(q).add(elbow.at);
    pose[i].rotation.premultiply(q);
  };
  turn(arm+2);turn(arm+3);
  for(let i=0;i<19;i++)turn(base+i);
}

// Retain the whole pose through a blocked impact. On the first moving
// samples ease out of the arrested gesture about the descending hips.
function stoppedFinish(){
  let saved:Pose|undefined,mark=-1,frozenY=0,ready=false,jumper=false,dy=0;
  return (s:MatchState,p:PlayerState,pose:Pose,dt:number,init:boolean)=>{
    if(init){ready=false;mark=-1;}
    const shooting=s.phase===P.Shot&&s.owner===p.index&&p.actionId===A.Jumper;
    if(p.z>.22&&(shooting||s.phase===P.Dunk&&s.owner===p.index&&
       p.actionId===A.Dunk_Tomahawk&&!s.ultimate&&!s.oop)){
      jumper=shooting;
      saved??=pose.map(()=>({at:v(),rotation:new Quaternion()}));
      for(let i=0;i<pose.length;i++)place(saved,i,pose[i].at,pose[i].rotation);
      ready=true;mark=-1;
      return;
    }
    if(ready){
      ready=false;
      if(s.phase===P.Loose&&s.blocked&&s.freeze>0){
        frozenY=jumper&&saved?saved[Joint.Hip].at.y:pose[Joint.Hip].at.y;
        dy=frozenY-pose[Joint.Hip].at.y;
        mark=0;
      }
    }
    if(!saved||mark<0)return;
    // The last stopped jumper sample already reports zero freeze. The
    // strike still holds until the loose-ball clock has actually advanced.
    const still=jumper&&s.phase===P.Loose&&s.blocked&&s.playElapsed===0;
    if(!still&&!(s.blocked&&s.freeze>0))mark+=dt;
    if(mark>=.142||p.down>0||s.phase===P.Dunk||s.phase===P.Carry&&s.owner===p.index){mark=-1;return;}
    const y=mark===0?frozenY:pose[Joint.Hip].at.y+dy*(1-smooth(mark/.142));
    const lift=y-saved[Joint.Hip].at.y;
    for(const item of saved)item.at.y+=lift;
    const next=blendPose(saved,pose,smooth(mark/.142));
    for(let i=0;i<pose.length;i++)place(pose,i,next[i].at,next[i].rotation);
  };
}

// Keep the departing wrist on the release arc for the first free samples.
// Blend directions so both links retain their lengths on the way down.
export function createGatherRelease(){
  const held=[new Quaternion(),new Quaternion(),new Quaternion()];
  const axis=v(),delta=new Quaternion(),end=new Quaternion(),old=v(),e=v();
  let age=1,arm=Joint.RArm,action=A.Idle;
  let serial=-1,style=ScoreStyle.Ordinary;
  const pause=stoppedFinish();
  return (s:MatchState,p:PlayerState,pose:Pose,hand:number,contact:boolean,dt:number,init:boolean,local?:Vector3,radius?:number)=>{
    // Give the shooting arm room to the outside as an imminent swat checks the ball.
    if(p.actionId===A.Jumper&&s.phase===P.Shot&&s.owner===p.index&&local&&p.actionAge<.08&&
       s.players.some(other=>other.actionId===A.Block&&other.actionPartner===p.index&&
         inMotion(s,other.index)?.swatIn)){
      const side=pose[Joint.RArm+2].at.y>pose[Joint.LArm+2].at.y?-1:1;
      const arm=side===1?Joint.LArm:Joint.RArm,shoulder=pose[arm].at,wrist=pose[arm+2].at;
      e.subVectors(wrist,shoulder);
      old.subVectors(wrist,local).setY(0);
      axis.crossVectors(e,old).normalize();
      const angle=0.183*(1-smooth((p.actionAge-.0167)/.064));
      if(axis.lengthSq()>.1)delta.setFromAxisAngle(axis,angle);else delta.identity();
      const move=(k:number)=>{
        pose[k].at.sub(shoulder).applyQuaternion(delta).add(shoulder);
        pose[k].rotation.premultiply(delta);
      };
      pose[arm].rotation.premultiply(delta);
      for(let i=1;i<4;i++)move(arm+i);
      const base=digitIndex(side,0);
      for(let i=0;i<19;i++)move(base+i);
    }
    pause(s,p,pose,dt,init);
    const current=scoringStyle(p);
    // These moves solve their own shooting arms. A retreat still uses the
    // last held wrist, as do the ordinary shooting actions.
    const ownArm=p.actionId===A.EuroStep&&!!p.actionSide&&!(p.actionFlags&F.Ultimate)||
      p.actionId===A.HookShot&&current===ScoreStyle.RunningHook||
      p.actionId===A.ScoopLayup&&current===ScoreStyle.SpinLayup||
      p.actionId===A.Fadeaway&&(current===ScoreStyle.OneLegFade||current===ScoreStyle.PostTurn);
    // Stock can capture a new contact on the reset frame. Only tagged
    // moves opt into the stricter interruption and serial checks.
    if(init||s.stop||p.down>0){age=1;action=A.Idle;}
    const styled=current!==ScoreStyle.Ordinary;
    if(ownArm||styled&&(s.stop||s.blocked||s.ultimate||s.oop||p.down||p.stun)){age=1;return;}
    if(contact){
      const a=p.actionId;
      age=1;
      if((a===A.Layup_L||a===A.Layup_R)&&local&&radius&&p.actionPhase>.164&&p.actionPhase<.334){
        const ease=smooth((p.actionPhase-.164)/.036)*(1-smooth((p.actionPhase-.29)/.044));
        liftGuide(pose,hand>0?-1:1,local,radius,ease);
      }
      if(s.phase!==P.Carry||s.owner!==p.index||p.actionPhase<.08||
        !(a===A.StepBack&&p.actionSpan>1||a===A.EuroStep||a>=A.Fadeaway&&a<=A.Putback))return;
      arm=hand>0?Joint.LArm:Joint.RArm;
      if(pose[arm+2].at.y<pose[arm].at.y+1)return;
      for(let i=0;i<3;i++)held[i].copy(pose[arm+i].rotation);
      action=a;
      serial=p.actionSerial;
      style=current;
      age=0;
      return;
    }
    if(age>.345)return;
    if(s.phase!==P.Shot||s.owner!==p.index||current!==style||
       styled&&(p.actionId!==action||p.actionSerial!==serial)){age=1;return;}
    age+=dt;
    const hook=action===A.HookShot;
    const push=smooth(age/.072)-smooth((age-dt)/.072);
    const curl=smooth((age-.017)/.095)-smooth((age-dt-.017)/.095);
    axis.set(1,0,0).applyQuaternion(pose[Joint.Chest].rotation);
    const j=arm+2,base=digitIndex(arm===Joint.LArm?1:-1,0);
    old.copy(pose[j].at);
    e.copy(pose[arm+1].at);
    for(let i=0;i<3;i++){
      const node=pose[arm+i],q=node.rotation;
      const blend=smooth((age-(.044+.009*i))/.219);
      const stroke=i===2?.40*curl-.035*push:-(i===1?.105:.046)*push;
      end.setFromAxisAngle(axis,hook?stroke*.76:stroke).multiply(held[i]);
      delta.copy(q).invert();
      const rate=12.2+2.1*i;
      const betweenWrist=i===2&&action===A.StepBack&&style===ScoreStyle.BetweenRetreat;
      if(betweenWrist){
        // Pass through a neutral wrist while the elbow extends. The
        // supporting and following palms can face opposite hemispheres.
        const y=pose[arm+1].at.clone().sub(pose[j].at).normalize();
        const z=v(arm===Joint.LArm?-.72:.72,0,.7).applyQuaternion(pose[Joint.Chest].rotation);
        const x=v().crossVectors(y,z);
        if(x.lengthSq()<1e-8)x.crossVectors(y,axis);
        x.normalize();
        z.crossVectors(x,y);
        const neutral=new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x,y,z));
        const r=clamp(age/.325);
        // Ease from the held wrist over the full interval. Front-loading
        // the neutral blend doubles the initial angular acceleration.
        end.copy(held[i]).slerp(neutral,smooth(r)).slerp(q,smooth(r*r));
      }else{
        end.rotateTowards(q,Math.min(dt*rate,end.angleTo(q)*blend));
        held[i].copy(end);
      }
      q.slerp(end,1-smooth((age-.286)/.052));
      if(betweenWrist){
        // Transfer lateral roll to the forearm as the fingers leave the ball.
        const lower=pose[j].at.clone().sub(pose[arm+1].at).normalize();
        const x=v(1,0,0).applyQuaternion(q);
        const flat=x.clone().addScaledVector(lower,-.53*x.dot(lower)).normalize();
        q.premultiply(new Quaternion().setFromUnitVectors(x,flat).slerp(new Quaternion(),1-smooth(age/.10)));
      }
      delta.premultiply(q);
      if(i===0)e.sub(node.at).applyQuaternion(delta).add(node.at);
      else if(i===1){
        pose[j].at.sub(node.at).applyQuaternion(delta).add(e);
        node.at.copy(e);
      }else{
        const move=(k:number)=>{
          pose[k].at.sub(old).applyQuaternion(delta).add(node.at);
          pose[k].rotation.premultiply(delta);
        };
        move(j+1);
        for(let k=base;k<base+19;k++)move(k);
      }
    }
  };
}

// Pockets are relative to the animated rib cage. A pass or interruption
// owns its own path. Preserve the actual grip clock and physical side.
export function gatherSocket(s:MatchState,p:PlayerState,pose:Pose,local:Vector3,hand:number,
  holding:boolean,cue:Approach|undefined,radius:number,releaseAt?:number,openStep=false){
  if(!holding||s.owner!==p.index||s.phase!==P.Carry||s.ultimate||s.oop)return;
  const a=p.actionId,t=p.actionPhase;
  if(a===A.ShotGather&&p.shotCue===0&&!p.lay&&cue?.next===A.Dunk_Tomahawk){
    // Turn the late cradle over the guide ahead of the ear.
    const load=smooth((t-.21)/.28)*(1-.56*smooth((t-.695)/.222));
    local.add(v(.85*hand,-.7,3.05).multiplyScalar(load).applyQuaternion(pose[Joint.Chest].rotation));
    return;
  }
  if(a!==A.PostDropStep&&a!==A.Spin_CW&&a!==A.Spin_CCW&&a!==A.StepBack&&a!==A.EuroStep&&
    (a<A.Fadeaway||a>A.Putback))return;
  const chest=pose[Joint.Chest];
  const shot=(x:number,y:number,z:number,weight=1)=>{
    const target=v(hand*x,y,z).applyQuaternion(chest.rotation).add(chest.at);
    local.lerp(target,clamp(weight));
  };
  if(a===A.PostDropStep){
    // Close into the guide as the shoulder leads. Carry the ball around
    // the turn in front of the ribs. The dribble side can differ from the
    // direction of the step, so return to the hand on the outgoing lane.
    const tuck=smooth((t+.03)/.28),peel=smooth((t-.67)/.33);
    shot(15.8-13.8*tuck+4.25*peel,-16+11.8*tuck-5.9*peel,12.2+.39*radius-.94*peel);
    return;
  }
  if(a===A.Spin_CW||a===A.Spin_CCW){
    const change=smooth((t-.20)/.30);
    const lane=(s.ballX-p.x)*p.faceY-(s.ballY-p.y)*p.faceX;
    const exit=(t<1/3-.0001?-1:1)*(Math.abs(lane)>.05?Math.sign(lane):hand);
    const goal=v(exit*mix(-19,19,change),0,18+7*Math.sin(Math.PI*change))
      .applyQuaternion(pose[Joint.Hip].rotation).add(chest.at);
    goal.y=local.y;
    local.lerp(goal,smooth((t-.09)/.1)*(1-smooth((t-.55)/.26)));
    local.y=Math.max(local.y,radius);
    return;
  }
  if(cue?.different?.action===A.PassChest||cue?.different?.action===A.PassBounce||
    cue?.different?.action===A.PassLob)return;
  const elbow=15.2+.42*radius;
  const enter=smooth(p.actionAge/.113);
  if(a===A.Putback){
    // Keep the secured rebound at the ribs through the paused reload.
    // The guide leaves on a wide, rising pocket during the second jump.
    const close=smooth(t/.146),lift=smooth((t-.12)/.206),stretch=smooth((t-.283)/.148);
    shot(4.1+1.9*close+5.25*stretch,-.72-3.5*close+22*lift+14*stretch,
      elbow+1.05*close+1.7*stretch);
    return;
  }
  if(a===A.StepBack){
    if(p.actionSpan<1)return;
    const shift=p.actionSpan>2.18?.429:.411;
    const fold=smooth((t-shift+.17)/.19),rise=smooth((t-shift+.037)/.173);
    if(!openStep){
      const stretch=smooth((t-shift-.08)/.1);
      shot(mix(8.8,5.4,fold)+2.8*stretch,-12+12*fold+22*rise+11*stretch,
        elbow+2.5*(1-fold)+1.8*stretch,enter);
      return;
    }
    const lift=clamp((t-shift-.08)/(p.actionSpan>2.18?.093:.098));
    const stretch=lift*lift*(1.77-.77*lift);
    // C08 F27Ã¢â‚¬â€œ34 and C10 F13Ã¢â‚¬â€œ19. Receive above the lead thigh, then
    // fold toward the ribs as the feet close. Leave the high set late.
    const flick=smooth((t-shift-.116)/.062);
    shot(mix(8.8,5.4,fold)+2.8*stretch,-7.6+7.6*fold+22*rise+11*stretch+clamp(1.46+.86*(radius-7.25),1,2.4)*flick,
      elbow+1.2*(1-fold)+1.8*stretch);
    return;
  }
  if(a===A.Fadeaway){
    const phase=releaseAt&&releaseAt>0?clamp((p.actionAge+1/60)/releaseAt):clamp(t*2);
    // F389Ã¢â‚¬â€œ409 holds the ball above the brow through the backward rise.
    // Open toward the hoop late so the leaning chest doesn't pull it back.
    const rise=smooth((phase-.055)/.68),extend=smooth((phase-.74)/.26);
    const open=releaseAt?Math.min(.113,releaseAt*.44):.113;
    shot(8.6-2.9*rise+2.4*extend,-9+32*rise+8*extend,
      elbow+1.2*rise+2.4*extend,smooth(p.actionAge/open));
    return;
  }
  if(a===A.EuroStep){
    // Turn the ribs beneath the gather. Following the full shirt bank
    // takes the ball behind the front hip during the long split.
    const lift=smooth((t-.52)/.20),reach=smooth((t-.665)/.125);
    const ahead=p.faceX||p.faceY?v(p.faceX,0,p.faceY):
      v(0,0,1).applyQuaternion(chest.rotation).setY(0);
    ahead.normalize();
    const target=v(ahead.z,0,-ahead.x).multiplyScalar(hand*(6+2*reach))
      .addScaledVector(ahead,17+2*reach).add(chest.at);
    target.y+=-11+20*lift+27*reach;
    local.lerp(target,smooth((t-.026)/.079));
    return;
  }
  if(a===A.HookShot){
    const fold=smooth(t/.23),sweep=smooth((t-.22)/.218),raise=smooth((t-.354)/.25);
    shot(7+17*sweep-6*raise,-12+12*fold-5*sweep+36*raise,
      elbow-6*sweep+3.5*raise,enter);
    return;
  }
  // One-foot finish. The guide departs before the forearm opens.
  const scoop=a===A.ScoopLayup,floater=a===A.Floater;
  const collect=smooth((t-.006)/.108);
  const lift=smooth((t-(scoop?.116:floater?.07:.045))/(scoop?.275:.205));
  const rise=smooth((t-(floater?.291:.275))/.147);
  const out=scoop?11:6.2;
  shot(mix(10,out,collect)+(scoop?1:floater?2.2:3.8)*rise,
    -12+9*collect+(scoop?13:20)*lift+(scoop?9:16)*rise,
    elbow+2.6*(1-collect)+(scoop?11:1.3)*rise,
    scoop?smooth(p.actionAge/.061):smooth(p.actionAge/.079));
}
