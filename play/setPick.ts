import {Quaternion, type Vector3} from 'three';
import {EWebAction as A, PlayPhase as P, WebActionFlags as F, type MatchState, type PlayerState} from '../../../src/sim/types';
import {inMotion} from '../../../src/render/2d/anticipation';
import {Joint,ankleY,armJoint,armLength,clamp,foreLength,hipY,kneeY,legJoint,mix,smooth,v,wrap} from '../../../src/render/toon/mesh';
import {grip,place,reach,rest,torso,yawPitch,type Pose} from '../../../src/render/toon/rig';
import {sides,type Body,type Side} from '../../../src/render/toon/roster';
import {soleHeight} from '../../../src/render/toon/shoes';

type Actor={b:Body;frame?:{pose:Pose;origin:Vector3;contact:boolean;guided:boolean}};
const up=v(0,1,0);
const forward=(rotation:Quaternion)=>v(0,0,1).applyQuaternion(rotation);
const heading=(rotation:Quaternion)=>{
  const d=forward(rotation);
  return Math.atan2(d.x,d.z);
};
const height=(pose:Pose,j:number)=>pose[j].at.y-soleHeight(-Math.asin(clamp(forward(pose[j].rotation).y,-1,1)));

// The free wrist crosses low over the belt. The other forearm covers it
// at a different height and depth. The hands stay separate, palms in.
function gather(pose:Pose,raw:Pose,from:Pose,side:Side,near:Side,age:number,load:number,
                give:number,leaving:boolean,release:number,receive:number){
  const j=armJoint(side),rib=pose[Joint.Chest],high=side===near?1:-1;
  const prior=from[Joint.Chest].rotation.clone().invert(),base=raw[Joint.Chest].rotation.clone().invert();
  const offset=(p:Pose,k:number,q:Quaternion)=>p[k].at.clone().sub(p[Joint.Chest].at).applyQuaternion(q);
  const shoulder=offset(raw,j,base).applyQuaternion(rib.rotation).add(rib.at);
  const wrist=offset(from,j+2,prior),elbow=offset(from,j+1,prior);
  const low=leaving?0:clamp((-9-wrist.y)/7);
  const hand=prior.clone().multiply(from[j+2].rotation);
  const t=leaving?smooth((release-(high>0?.018:0))/.135):smooth((age-(high>0?.024:0))/.214);
  const reachIn=leaving?offset(raw,j+2,base):
    v(side*mix(7.6,3.55,load),mix(-6.1,-10.1,load)+high*2.15+give*.85,12.1+1.32*high-1.06*give);
  wrist.lerp(reachIn,t);
  const sweep=4*t*(1-t);
  wrist.x+=side*(leaving?3.48:1.72)*sweep;
  wrist.y+=low*1.9*sweep;
  wrist.z+=(leaving?2.6:1.54-low*1.15)*sweep;
  if(receive)wrist.lerp(offset(raw,j+2,base),receive);
  const pole=leaving?offset(raw,j+1,base):v(side*12.65,-8.1,.42+high*.55);
  if(receive)pole.lerp(offset(raw,j+1,base),receive);
  elbow.lerp(pole,t).applyQuaternion(rib.rotation).add(rib.at).sub(shoulder);
  const tip=reach(pose,j,shoulder,wrist.applyQuaternion(rib.rotation).add(rib.at),
    elbow,armLength,foreLength,v(1,0,.16*side).applyQuaternion(rib.rotation));
  if(leaving)hand.slerp(base.multiply(raw[j+2].rotation),t);
  else{
    const aim=v(-side*(.62+.32*load),-.42+.21*high+.37*(1-load),.64-.49*load);
    grip(pose,j,tip,aim,v(-.24*side,0,-1),.42);
    hand.slerp(pose[j+2].rotation,t);
    if(receive)hand.slerp(base.multiply(raw[j+2].rotation),receive);
  }
  hand.premultiply(rib.rotation);
  grip(pose,j,tip,v(0,-1,0).applyQuaternion(hand),forward(hand),.47-.1*load,.36);
}

function screen(b:Body){
  const memory=rest(b),out=rest(b),originBefore=v(),mark=v(),stepFrom=v(),stepTo=v(),support=v();
  const post=v(),postRotation=new Quaternion(),descending=v(),gatherStep=v();
  let last=-Infinity,active=false,began=0,landed=Infinity,exit=Infinity,met=Infinity;
  let near:Side=1,swing:Side=1,move:Side=1,started=Infinity,fromYaw=0,toYaw=0;
  let previous=false,load=0,press=0,contactMask=0,impactSide=1,transfer=Infinity;
  let pivot=false,brake:Side|0=0,check=Infinity,replant=Infinity,recovering:Side=1,toeOff=-Infinity;
  let opening:Side|0=0,opened=-Infinity;
  let unfold=-Infinity;
  let catchPost:{leg:number;point:Vector3;since:number;release:number;turn?:Quaternion;support?:Vector3}|undefined;
  const save=(pose:Pose)=>{
    for(let j=0;j<=Joint.LPalm;j++)place(memory,j,pose[j].at,pose[j].rotation);
  };
  return (s:MatchState,p:PlayerState,f:NonNullable<Actor['frame']>,ball?:Vector3)=>{
    const now=s.live,dt=now-last,init=dt<0||dt>.1,origin=f.origin,raw=f.pose;
    if(!dt)return;
    if(init){active=false;previous=false;}
    const speed=init?Math.hypot(p.vx,p.vy):Math.hypot(origin.x-originBefore.x,origin.z-originBefore.z)*b.unit/dt;
    const a=p.actionId,cue=inMotion(s,p.index);
    const allowed=p.team===s.team&&p.index!==s.owner&&!s.stop&&!s.ultimate&&!p.air&&!p.down&&!p.stun&&
      !f.contact&&!f.guided&&p.z<.005&&!(p.actionFlags&F.Airborne)&&(s.phase===P.Carry||s.phase===P.Pass);
    const setting=allowed&&a===A.ScreenSet;
    // Calling for a lob or a relay changes the hands while the feet
    // are still pushing off the pick. Finish that transfer first.
    const signal=a===A.CallForBall||a===A.UltimateTell&&p.actionPartner===s.owner;
    const leaving=allowed&&active&&!setting&&(a===A.ScreenRoll||a===A.ScreenPop||signal||a<=A.Sprint);
    // If the pass finds a roller before the next foot lands, the
    // receiving pose has a different starting mark. Keep the shoe
    // that actually supported the roll until the opposite leg loads.
    const collecting=a===A.CatchBall&&!s.stop&&!s.ultimate&&!p.air&&!p.down&&!p.stun&&p.z<.005;
    if(!collecting||init){
      catchPost=undefined;
      unfold=-Infinity;
    }else if(active&&exit===Infinity){
      // A pass directly out of the screen can skip the roll entirely.
      // The receiving track assumes the foot has already come forward.
      // Keep that mark until the other foot actually takes the load.
      unfold=now-dt;
      let change=.15;
      for(const side of sides){
        const leg=legJoint(side),j=leg+2;
        if(height(out,j)*b.unit>.014)continue;
        const point=out[j].at.clone().add(originBefore);
        const gap=raw[j].at.clone().add(origin).sub(point).setY(0).length()*b.unit;
        if(gap>change){
          change=gap;
          catchPost={leg,point,since:now,release:Infinity,turn:out[j].rotation.clone()};
        }
      }
    }else if(active){
      const leg=height(out,Joint.LFoot)<height(out,Joint.RFoot)?Joint.LThigh:Joint.RThigh;
      const other=leg===Joint.LThigh?Joint.RFoot:Joint.LFoot;
      if(height(out,leg+2)*b.unit<.015&&height(raw,other)*b.unit>.04&&height(raw,leg+2)*b.unit<.025){
        const point=out[leg+2].at.clone().add(originBefore);
        catchPost={leg,point,since:now,release:Infinity};
      }
    }
    if(catchPost){
      const {leg,point,since}=catchPost,j=leg+2,other=leg===Joint.LThigh?Joint.RFoot:Joint.LFoot;
      const foot=raw[j].at,hip=raw[leg].at;
      const goal=point.clone().sub(origin);
      const ready=height(raw,other)*b.unit<.014;
      const lift=catchPost.turn?ready&&height(raw,j)*b.unit>.017||now-since>.17:
        ready||now-since>.21||goal.distanceTo(foot)*b.unit>.32;
      if(lift&&catchPost.release===Infinity){
        catchPost.release=now;
        if(ready&&catchPost.turn)catchPost.support=raw[other].at.clone().add(origin);
      }
      const weight=1-smooth((now-catchPost.release)/.092);
      if(weight>0){
        // During a direct receipt, one side of the new stance may
        // already call for a second step. Pivot on the shoe that took
        // the first step until the other one finishes the short turn.
        if(catchPost.support){
          const support=raw[other],socket=raw[other-2].at;
          const to=catchPost.support.clone().sub(origin);
          to.y=support.at.y-height(raw,other);
          const keep=smooth(weight/.6);
          if(to.distanceToSquared(support.at)*b.unit**2<.34**2){
            to.lerp(support.at,1-keep);
            support.at.copy(reach(raw,other-2,socket,to,forward(support.rotation),hipY-kneeY,kneeY-ankleY,v(1,0,0).applyQuaternion(support.rotation)));
          }else catchPost.support=undefined;
        }
        const rise=height(raw,j);
        if(catchPost.turn){
          const pivot=1-.63*smooth((now-since)/.18);
          raw[j].rotation.slerp(catchPost.turn,weight*pivot);
        }
        const floor=foot.y-height(raw,j);
        goal.lerp(foot,1-weight);
        const step=4*weight*(1-weight)*.039/b.unit;
        goal.y=floor+Math.max((1-weight)*rise,step);
        const pole=raw[leg+1].at.clone().sub(hip);
        // Direct receptions can start on the other side of the
        // screen. The knee bends over the turning toe until it lifts.
        if(catchPost.turn)pole.normalize().lerp(forward(raw[j].rotation),smooth(weight/.75));
        foot.copy(reach(raw,leg,hip,goal,pole,hipY-kneeY,kneeY-ankleY,v(1,0,0).applyQuaternion(raw[j].rotation)));
      }else catchPost=undefined;
    }
    // Open the folded arms while the pass is travelling. At an
    // immediate receipt the ball already needs the original grip.
    const openingArms=1-smooth((now-unfold)/.066);
    if(openingArms&&ball){
      for(const side of sides){
        const j=armJoint(side),w=raw[j+2];
        const gap=w.at.clone().add(origin).multiplyScalar(b.unit).distanceTo(ball);
        const keep=openingArms*smooth((gap-.22)/.24);
        if(!keep)continue;
        const target=w.at.clone().lerp(out[j+2].at,keep);
        const pole=raw[j+1].at.clone().lerp(out[j+1].at,keep).sub(raw[j].at);
        const turn=w.rotation.clone().slerp(out[j+2].rotation,keep);
        const tip=reach(raw,j,raw[j].at,target,pole,armLength,foreLength,
          v(1,0,.16*side).applyQuaternion(raw[Joint.Chest].rotation));
        grip(raw,j,tip,v(0,-1,0).applyQuaternion(turn),forward(turn),.43,.36);
      }
    }
    const short=setting&&(!active||exit!==Infinity)&&cue?.next!==undefined&&cue.next!==A.ScreenSet&&(cue.until??1)<.118&&speed>1;
    const complete=replant!==Infinity?now-replant>.27:now-exit>.414||now-exit>.158&&now-transfer>(pivot?.209:.163);
    if(!setting&&!leaving||short||leaving&&complete){
      active=false;previous=allowed;
      if(allowed)save(raw);
      originBefore.copy(origin);last=now;
      return;
    }
    const continuing=active,delta=originBefore.clone().sub(origin);
    const axis=v(p.faceY,0,-p.faceX).normalize(),front=v(p.faceX,0,p.faceY).normalize();
    const yaw=Math.atan2(front.x,front.z),other=s.players[p.actionPartner];
    if(setting&&(!active||exit!==Infinity)){
      if(!previous)save(raw);
      else if(active)save(out);
      began=now-(init?Math.max(0,p.actionAge):dt);
      landed=exit=started=met=transfer=Infinity;
      active=true;pivot=false;brake=0;toeOff=-Infinity;check=replant=Infinity;load=press=contactMask=0;
      const side=other?(other.x-p.x)*axis.x+(other.y-p.y)*axis.z:0;
      near=(Math.abs(side)>.04?side:axis.x*p.vx+axis.z*p.vy)>0?1:-1;
    }
    if(leaving&&exit===Infinity){
      exit=now-dt;save(out);mark.copy(originBefore);
      const effort=(j:number)=>height(memory,j)+.22*height(raw,j)+raw[j].at.clone().add(origin).sub(mark).distanceTo(memory[j].at);
      swing=effort(Joint.LFoot)>effort(Joint.RFoot)?1:-1;
    }
    last=now;originBefore.copy(origin);previous=true;
    const age=now-began,release=leaving?now-exit:0;
    const receive=setting&&cue?.next===A.CatchBall?smooth((.166-(cue.until??1))/.145):0;
    // A change of serial often offers two airborne shoes for a single
    // sample. Keep the pushing foot in court space through the other
    // foot's landing. A genuine accelerating run can leave the ground.
    if(leaving&&transfer===Infinity){
      // A held screen can release with both soles still flat. Let the
      // first heel that actually lifts identify the departing leg.
      if(release<.055&&speed<1.5&&Math.max(height(memory,Joint.LFoot),height(memory,Joint.RFoot))<.25){
        const l=height(raw,Joint.LFoot),r=height(raw,Joint.RFoot);
        if(Math.min(l,r)<.25&&Math.max(l,r)*b.unit>.008)swing=l>r?1:-1;
      }
      const first=legJoint(swing)+2;
      const planted=height(raw,first)<.25;
      const otherFoot=legJoint(swing===1?-1:1)+2;
      // Take the first heel contact when the other shoe is already
      // clearly into swing. Waiting a full beat can miss this plant.
      const clearing=speed>1.2&&height(raw,otherFoot)*b.unit>.065;
      const ready=release>=(clearing?.095:.118);
      if(ready&&planted||speed>=2.01||release>=.234){
        transfer=now;
        // A walk away can turn through the first landing. That planted
        // foot takes the weight until the other shoe is under the body.
        pivot=planted&&speed<1.5&&a<=A.Sprint;
        if(pivot)support.copy(raw[first].at).add(origin);
      }
    }
    const clear=Math.max(height(raw,Joint.LFoot),height(raw,Joint.RFoot));
    // A check out of a brace can turn the free ankle back toward the
    // body before it has landed. Keep the other sole bearing weight
    // through the reversal. Transfer only after finishing this stride.
    if(setting&&continuing&&landed!==Infinity&&!brake&&speed<2&&
       Math.min(height(raw,Joint.RFoot),height(raw,Joint.LFoot))>.5){
      for(const side of sides){
        const j=legJoint(side)+2,free=legJoint(side===1?-1:1)+2;
        if(height(out,j)>.23||height(out,free)<1.1)continue;
        brake=side;
        post.copy(out[j].at).add(origin).add(delta);
        postRotation.copy(out[j].rotation);
        break;
      }
    }
    if(setting&&brake){
      const free=legJoint(brake===1?-1:1)+2;
      if(check===Infinity&&height(raw,free)<.3){
        check=now-dt;descending.copy(out[free].at).add(origin).add(delta);
      }
      if(speed>2.1||now-check>.17)brake=0;
    }
    const turn=Math.abs(wrap(heading(raw[Joint.Hip].rotation)-yaw));
    if(setting&&landed===Infinity&&speed<.8&&clear<.8&&turn<.31){
      landed=now;
      // Only correct an inherited narrow/crossed stance. The sound foot
      // carries the weight throughout one low recovery step in court space.
      const r=-raw[Joint.RFoot].at.dot(axis),l=raw[Joint.LFoot].at.dot(axis);
      if(Math.min(r,l)<10&&r+l<31.2&&(cue?.until??1)>.115){
        move=l<r?1:-1;
        const foot=raw[legJoint(move)+2];
        stepFrom.copy(foot.at).add(origin);
        stepTo.copy(origin).addScaledVector(axis,move*16.65)
          .addScaledVector(front,clamp(foot.at.dot(front),-5.1,5.1)).setY(ankleY);
        fromYaw=heading(foot.rotation);toYaw=yaw+.132*move;
        started=now;
      }
    }
    // Read the defender's first paired sample, independent of a later
    // clip reset. A second defender can meet the same planted setter
    // while the first is still down. Neither event moves the other actor.
    if(setting){
      let contacts=0;
      for(const q of s.players){
        if(q.team===p.team||q.actionId!==A.ScreenHit||q.actionPartner!==p.index)continue;
        const bit=1<<q.index;
        contacts|=bit;
        const hard=q.actionSpan>=1.199;
        if(!(contactMask&bit)&&q.actionAge<(hard?.06:.275)){
          met=now;press=hard?1:.73;
          impactSide=Math.sign((q.x-p.x)*axis.x+(q.y-p.y)*axis.z)||near;
        }
      }
      contactMask=contacts;
    }
    const touch=now-met,give=press*smooth(touch/.116)*(1-smooth((touch-.14)/.17));
    const settle=now-landed,step=clamp((now-started)/.155);
    const released=smooth(release/.155);
    if(setting){
      const ready=smooth((age-.07)/.205)*(1-smooth((speed-.46)/2.17));
      const set=smooth(settle/.205);
      load=mix(ready*.64,1,set);
      if(settle>.18&&speed>.56)load*=1-smooth((speed-.56)/1.58);
    }
    const strength=load*(1-released)*(1-receive),weight=4*step*(1-step);
    const breath=Math.sin(4.3*age)*smooth((age-.44)/.4);
    const sink=smooth(settle/.125)*(1-smooth((settle-.13)/.19));
    const hip=raw[Joint.Hip].at.clone();
    const aim=46.55-1.44*sink-2.52*give+.23*breath;
    hip.y=mix(hip.y,aim,strength);
    hip.addScaledVector(front,-strength*(1.1+.87*give));
    hip.addScaledVector(axis,-1.38*weight*move*(1-released));
    if(leaving)hip.y=mix(memory[Joint.Hip].at.y,hip.y,smooth(release/.115));
    const chest=raw[Joint.Chest].rotation.clone();
    const settleYaw=heading(chest)-.039*impactSide*give;
    chest.slerp(yawPitch(settleYaw,.235+.063*sink+.058*give-.012*breath,-.039*impactSide*give),strength);
    if(leaving)chest.slerp(memory[Joint.Chest].rotation,1-smooth(release/.105));
    const pelvis=raw[Joint.Hip].rotation;
    // When the first foot is already loaded and the other is still
    // reaching low, give the walk one more short step. Blending back
    // to a translating planted sole would drag it along the floor.
    const shifted=now-transfer;
    if(leaving&&pivot&&speed<1.9&&replant===Infinity&&shifted>.035&&shifted<.112){
      const planted=legJoint(swing)+2,free=legJoint(swing===1?-1:1)+2;
      const shift=raw[planted].at.clone().add(origin).distanceTo(support)*b.unit;
      if(shift>.014&&height(raw,planted)<.23&&height(raw,free)>.5&&height(raw,free)<2.6){
        replant=now;
        gatherStep.copy(raw[free].at).add(origin).setY(ankleY);
      }
    }
    // A screen can release while the match still shows the set.
    // Start with the shoe that actually leaves its mark. The opposite
    // tread supports the step until the leading leg takes the weight.
    if(!setting||!continuing||now-opened>.155)opening=0;
    if(setting&&continuing&&!opening&&!brake&&speed>.55&&speed<1.8&&
       age>.12&&weight===0&&clear*b.unit<.032&&
       sides.every(side=>height(out,legJoint(side)+2)*b.unit<.012)){
      const speedAt=(side:Side)=>{
        const j=legJoint(side)+2;
        return out[j].at.clone().add(delta).sub(raw[j].at).setY(0).length()*b.unit/dt;
      };
      const l=speedAt(1),r=speedAt(-1);
      if(Math.max(l,r)>2.05&&Math.min(l,r)<1.1){
        opening=l>r?1:-1;
        opened=now-dt;
      }
    }
    const feet=sides.map(side=>{
      const j=legJoint(side),foot=raw[j+2],at=foot.at.clone(),rotation=foot.rotation.clone();
      if(leaving&&!(load<.005&&started===Infinity&&speed>=2)){
        const u=clamp(side===swing?release/.118:(now-transfer)/.116);
        const start=memory[j+2].at.clone().add(mark).sub(origin);
        const d=start.clone().sub(at).setY(0).length();
        const airborne=height(raw,Joint.LFoot)>.23&&height(raw,Joint.RFoot)>.23;
        const lift=airborne&&side!==swing&&speed<2.01?0:4*u*(1-u)*Math.min(3.1,d*.23);
        at.lerp(start,1-smooth(u));at.y+=lift;
        rotation.slerp(memory[j+2].rotation,1-smooth(u));
        if(replant!==Infinity){
          const t=now-replant;
          if(side===swing){
            const q=clamp((t-.05)/.103);
            at.lerp(support.clone().sub(origin),1-smooth(q));at.y+=2.15*4*q*(1-q);
          }else{
            const hold=smooth((t+dt)/.065)*(1-smooth((t-.154)/.096));
            const onCourt=gatherStep.clone().sub(origin);
            onCourt.y=soleHeight(-Math.asin(clamp(forward(rotation).y,-1,1)));
            at.lerp(onCourt,hold);
          }
        }else if(pivot&&side===swing){
          const hold=1-smooth((now-transfer-.116)/.083);
          const onCourt=support.clone().sub(origin);
          onCourt.y=soleHeight(-Math.asin(clamp(forward(rotation).y,-1,1)));
          const length=Math.hypot(onCourt.x-at.x,onCourt.z-at.z)*b.unit;
          at.lerp(onCourt,hold);
          const off=smooth((speed-1.72)/.6)*smooth((length-.07)/.13);
          if(off){
            const step=4*hold*(1-hold)*off;
            const facing=heading(rotation),tilt=-Math.asin(clamp(forward(rotation).y,-1,1));
            const tip=tilt+.42*step;
            rotation.copy(yawPitch(facing,tip));
            at.y+=soleHeight(tip)-soleHeight(tilt)+2.3*step;
          }
        }
      }else if(side===move&&started!==Infinity){
        const pitch=.12*weight;
        at.lerpVectors(stepFrom,stepTo,smooth(step)).sub(origin);
        at.y=soleHeight(pitch)+3.05*weight*weight;
        rotation.copy(yawPitch(fromYaw+wrap(toYaw-fromYaw)*smooth(step),pitch));
      }
      if(continuing){
        const before=out[j+2],prior=before.at.clone().add(delta);
        const otherFoot=legJoint(side===1?-1:1)+2;
        if(setting&&brake){
          if(side===brake){
            at.copy(post).sub(origin);rotation.copy(postRotation);
          }else if(check!==Infinity){
            at.lerp(descending.clone().sub(origin),1-smooth((now-check)/.071));
          }
        }
        // Carry an incoming airborne toe through the change of target
        // instead of moving it all the way to the new lane in one tick.
        if(opening){
          const t=now-opened;
          const floor=soleHeight(-Math.asin(clamp(forward(rotation).y,-1,1)));
          if(side===opening){
            const arc=Math.sin(Math.PI*clamp(t/.117));
            at.y=Math.max(at.y,floor+.076*arc*arc/b.unit);
          }else{
            const u=smooth((t-.074)/.071);
            at.lerp(prior,1-u);
            at.y=Math.max(at.y,floor+.048*u*(1-smooth((t-.118)/.045))/b.unit);
          }
        }
        const distance=at.distanceTo(prior)*b.unit;
        const lowSwing=setting&&!brake&&!opening&&height(raw,otherFoot)<.23&&height(raw,j+2)<1.25;
        if(lowSwing&&height(raw,j+2)>.12&&height(out,j+2)<.25&&distance>4*dt){
          recovering=side;toeOff=now-dt;
        }
        const across=lowSwing&&recovering===side&&now-toeOff<.15;
        // On a fast roll the free heel can pass the post at over twice
        // hip speed. Keep up with that swing while the screen releases,
        // or all the lost ground appears in the first unassisted pose.
        const clearance=Math.max(height(out,j+2),height(raw,j+2))*b.unit;
        const swingSpeed=8.4+4.2*smooth((speed-2.5)/1.97)*smooth((clearance-.008)/.047);
        const travel=(across?(height(out,j+2)<.25?3.1:5.57):setting?7.45:swingSpeed)*dt;
        if(distance>travel){
          const h=at.y;
          at.lerp(prior,1-travel/distance);
          if(height(raw,j+2)<.23||setting&&h<prior.y&&height(raw,otherFoot)>.23)at.y=h;
        }
        // The incoming leg can still be travelling when the screen
        // key has reached the floor. Finish its step over the actual
        // court mark before letting the shoe take weight.
        if(setting&&speed<.8&&side!==brake&&height(out,j+2)*b.unit>.018&&height(raw,otherFoot)*b.unit<.072){
          const pace=Math.hypot(at.x-prior.x,at.z-prior.z)*b.unit/dt;
          const floor=soleHeight(-Math.asin(clamp(forward(rotation).y,-1,1)));
          const clearanceLeft=Math.min(.055/b.unit,height(out,j+2));
          at.y=Math.max(at.y,floor+clearanceLeft*smooth((pace-1.8)/4.2));
        }
        // Give a recovering tread real clearance. A low horizontal
        // translation is not a step, however small the knee bend.
        if(across){
          const reach=Math.hypot(at.x-prior.x,at.z-prior.z)*b.unit;
          const middle=smooth((reach/dt-.5)/5.1);
          const floor=soleHeight(-Math.asin(clamp(forward(rotation).y,-1,1)));
          const arc=Math.sin(Math.PI*clamp((now-toeOff)/.14));
          at.y=Math.max(at.y,floor+middle*(1.36+1.35*arc));
        }
      }
      const socket=raw[j].at.clone().sub(raw[Joint.Hip].at);
      const dx=at.x-hip.x-socket.x,dz=at.z-hip.z-socket.z;
      hip.y=Math.min(hip.y,at.y-socket.y+Math.sqrt(Math.max(0,(hipY-ankleY-.06)**2-dx*dx-dz*dz)));
      return {j,at,rotation,socket};
    });
    torso(out,hip,pelvis,chest,raw[Joint.Head].rotation);
    for(const {j,at,rotation,socket} of feet){
      const toe=forward(rotation).setY(0).normalize();
      const ankle=reach(out,j,socket.add(hip),at,toe,hipY-kneeY,kneeY-ankleY,up.clone().cross(toe));
      place(out,j+2,ankle,rotation);
    }
    for(const side of sides)gather(out,raw,memory,side,near,age,load,give,leaving,release,receive);
    f.pose=out;
  };
}

// See Morant / Adams F56-84. On a close pass the chasing player
// slips the shoulder past the pick. Measure the two finished poses so
// the head comes up only as far as necessary, even if the feet stop.
function clearPick(){
  const shift=v(),target=v(),normal=v(),gap=v(),point=v(),turn=new Quaternion();
  let last=-Infinity;
  return (s:MatchState,p:PlayerState,actors:readonly Actor[])=>{
    const {b,frame:f}=actors[p.index],dt=s.live-last;
    last=s.live;
    const a=p.actionId;
    const chase=a<=A.Sprint||a>=A.GuardStance&&a<=A.Contest||a===A.DenyStance||
      a===A.ScreenUnder||a===A.ScreenOver||a===A.DefenderRecover;
    const roll=a===A.ScreenRoll||a===A.ScreenPop;
    if(!f||!(roll||chase&&s.team!==p.team)||f.contact||f.guided||p.air||p.z||p.stun||p.down||
      s.stop||s.ultimate||dt<0||dt>.05){shift.setScalar(0);return;}
    const hip=f.pose[Joint.Hip].at,head=f.pose[Joint.Head].at;
    target.setScalar(0);
    for(const q of s.players){
      if(q.team===p.team||q.down||q.air||q.z)continue;
      const setting=q.actionId===A.ScreenSet;
      if(!setting&&!roll&&q.index!==s.owner&&a!==A.DenyStance&&a!==A.Closeout)continue;
      const other=actors[q.index],pick=other.frame;
      if(!pick||Math.hypot(q.x-p.x,q.y-p.y)>(a===A.Closeout?1.56:1.23))continue;
      normal.set(q.x-p.x,0,q.y-p.y).normalize();
      // On the roll a smaller player's head can meet a shoulder
      // even with the other head well clear. Use the actual court gap.
      // Let a runner see the collision a few frames ahead. The root
      // can be stopped before the trailing shoulder has come through.
      const dx=q.vx-p.vx,dz=q.vy-p.vy;
      const distance=(j:number)=>{
        gap.copy(pick.pose[j].at).add(pick.origin).multiplyScalar(other.b.unit).sub(point);
        const lead=clamp(-(gap.x*dx+gap.z*dz)/(dx*dx+dz*dz+.01),0,a===A.Closeout?.095:roll?.074:.045);
        return Math.hypot(gap.x+lead*dx,gap.y,gap.z+lead*dz);
      };
      point.copy(head).add(f.origin).multiplyScalar(b.unit);
      let need=(setting?.406:.354)-distance(Joint.Head);
      if(roll||setting&&(a===A.Closeout||a===A.Contest)){
        // A shorter defender can run under the screener's chin.
        // See the near shoulder before the switch to closeout.
        need=Math.max(need,(roll?.395:.375)-Math.min(distance(Joint.RArm),distance(Joint.LArm)));
      }
      if(a===A.Closeout){
        // Slip a taller defender's leading shoulder past a smaller
        // runner, even when their heads are at different heights.
        for(const side of sides){
          point.copy(f.pose[armJoint(side)].at).add(f.origin).multiplyScalar(b.unit);
          need=Math.max(need,.385-distance(Joint.Head));
        }
      }
      const amount=clamp(need/Math.max(.48,(head.y-hip.y)*b.unit),0,.364);
      if(amount*amount>target.lengthSq())target.copy(normal).multiplyScalar(amount);
    }
    shift.add(target.sub(shift).multiplyScalar(1-Math.exp(-58*dt)).clampLength(0,dt*2.55));
    const lift=shift.length();
    if(lift<.001){shift.setScalar(0);return;}
    turn.setFromAxisAngle(normal.set(-shift.z,0,shift.x).normalize(),lift);
    for(let j=Joint.Spine;j<f.pose.length;j++){
      if(j>=Joint.RThigh&&j<=Joint.RFoot||j>=Joint.LThigh&&j<=Joint.LFoot)continue;
      const joint=f.pose[j];
      joint.at.sub(hip).applyQuaternion(turn).add(hip);
      if(j!==Joint.Head)joint.rotation.premultiply(turn);
    }
  };
}

// Only the final visual pose is replaced. Driver pins, grip, the six world
// origins, possession, playback and the secondary solver keep their clocks.
export function createSetPick(){
  const slots:Array<ReturnType<typeof screen>>=[];
  const chasing:Array<ReturnType<typeof clearPick>>=[];
  function apply(s:MatchState,actors:readonly Actor[],ball?:Vector3){
    for(const p of s.players){
      const a=actors[p.index];
      if(a.frame)(slots[p.index]??=screen(a.b))(s,p,a.frame,ball);
    }
    for(const p of s.players)(chasing[p.index]??=clearPick())(s,p,actors);
  }
  return {apply,reset(){slots.length=chasing.length=0;}};
}
