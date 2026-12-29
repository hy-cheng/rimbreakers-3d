import type {Approach} from '../../2d/anticipation';
import type {FadePickup} from './fadePickup';
import {blendPose} from '../../toon/bridge';
import {fadeLoad} from '../fadeRise';
import {Matrix4,Quaternion,type Vector3} from 'three';
import {EWebAction as A,PlayPhase as P,WebActionFlags as F,type MatchState,type PlayerState} from '../../../sim/types';
import {Joint,digitIndex,armJoint,legJoint,armLength,foreLength,hipY,kneeY,ankleY,mix,smooth,v} from '../../toon/mesh';
import {grip,reach,yawPitch,type Pose} from '../../toon/rig';
import type {Side} from '../../toon/roster';
import {soleHeight} from '../../toon/shoes';
import {fadePhase} from './stepback';
import {ScoreStyle,scoringStyle} from './scoringStyle';

type Dir=(x:number,y:number,z:number)=>Vector3;

// The broadcast horizon can acquire or lose a release midway through a
// plant. Keep the phrase, feet and socket on the same live action clock.
// The actual release flag starts the finish. Preserve every other cue.
export function oneLegApproach(p:PlayerState,cue:Approach|undefined){
  if(cue?.fadeRelease===undefined||p.actionId!==A.Fadeaway||
     scoringStyle(p)!==ScoreStyle.OneLegFade||p.actionFlags&(F.Signature|F.Ultimate))return cue;
  return {...cue,fadeRelease:undefined};
}

export function createOneLegFade(unit=0){
  const shoes=[-1,1].map(()=>({from:v(),pin:v(),pitch:0,clearance:0,yaw:0,loaded:false,roll:0,unload:0}));
  const launch=v(),inset=v();
  let strideTime=0,bearing=0;
  let posted=false,seat=0,tilt=0;
  let receiving=0,readAge=0,clearance:number|undefined;
  const heelRoll=.09;
  const entryPole=v(),forward=v(),basis=new Matrix4(),rotation=new Quaternion(),identity=new Quaternion();
  const palms=[new Quaternion(),new Quaternion()],set=[v(),v()];
  let lowReturn=0,active=false,reaching=false,loaded=false,hand:Side=-1;
  // The driver reuses its pose. Read the final arms before lane selection
  // or the incoming action can overwrite the physical carrying hand.
  const prior=Array.from({length:6},()=>new Quaternion());
  let serial=-1,physical:Side|undefined,history=false,tail=false;
  // An intercepted shooter may already be walking in midair. Carry
  // the last released shape, never the ball or a projected block cue.
  let last:Pose|undefined,from:Pose|undefined,order:number|undefined,take=-1,gait=-1;
  let up=0,when=0,span=0,weight=0;
  const front=v();
  function recover(s:MatchState,p:PlayerState,dt:number,reset:boolean){
    const defender=s.players?.[s.actor];
    const swat=s.actor!==p.index&&defender?.actionId===A.Block;
    // A changed owner is safe only while the live block still identifies
    // this shooter. A separate shot or a change of possession cuts the tail.
    if(reset||!(dt>0&&dt<=.05)||!Number.isFinite(s.live)||!Number.isFinite(order)||
       s.possessionId!==order||s.phase!==P.Loose||!s.blocked||
       (s.owner!==p.index&&!(swat&&defender.actionPartner===p.index))||
       !(p.actionId>=A.Idle&&p.actionId<=A.Sprint)||!Number.isFinite(p.actionSerial)||
       p.down||p.stun||s.stop||s.paused||s.oop||s.ultimate||
       !(p.z>0)||!Number.isFinite(p.z)){
      from=undefined;
      return false;
    }
    if(active&&reaching&&last&&swat){
      from=last.map(j=>({at:j.at.clone(),rotation:j.rotation.clone()}));
      up=p.z;take=p.actionSerial;when=s.live-dt;
      span=p.lock+s.freeze;
      front.set(p.faceX,0,p.faceY).normalize();
    }
    if(!from||(p.actionSerial!==take&&p.actionId===gait)||!(span>0&&Number.isFinite(span))){
      from=undefined;
      return false;
    }
    take=p.actionSerial;gait=p.actionId;
    // Hit stop advances live time while the pelvis remains aloft.
    // Complete the release on both elapsed recovery and actual descent.
    const descent=Math.max(0,1-p.z/up);
    weight=smooth(Math.max(descent,(s.live-when)/span+.5*descent));
    return true;
  }
  function remember(pose:Pose){
    for(const h of [-1,1] as const){
      const j=armJoint(h),k=h<0?0:3;
      for(let n=0;n<3;n++)prior[k+n].copy(pose[j+n].rotation);
    }
    history=true;
  }
  function capture(pose:Pose,p:PlayerState,side:Side,init:boolean,origin?:Vector3,preparing=false){
    last=!init&&active&&reaching?pose:undefined;
    history=false;
    physical=undefined;
    if(init){tail=false;return;}
    if(p.actionId===A.Fadeaway&&scoringStyle(p)===ScoreStyle.OneLegFade)physical=side;
    if(physical&&origin&&(!active||serial!==p.actionSerial)){
      const arm=armJoint(physical);
      entryPole.subVectors(pose[arm+1].at,pose[arm].at).normalize();
      for(const h of [-1,1] as const){
        const shoe=shoes[h<0?0:1],foot=pose[legJoint(h)+2];
        shoe.from.copy(foot.at).add(origin);
        forward.set(0,0,1).applyQuaternion(foot.rotation);
        shoe.yaw=Math.atan2(forward.x,forward.z);
        shoe.pitch=Math.atan2(-forward.y,Math.hypot(forward.x,forward.z));
        shoe.clearance=Math.max(0,foot.at.y-soleHeight(shoe.pitch));
      }
    }
    if(physical||active||tail||preparing)remember(pose);
  }
  // Bound the actual solved rotations, including the flexion correction.
  // Rebuild the endpoints from the shoulder so neither bone stretches.
  function follow(pose:Pose,h:Side,q:Quaternion,dt:number){
    const j=armJoint(h),k=h<0?0:3;
    const limit=17*Math.min(1/30,Math.max(0,dt));
    if(tail&&prior[k].angleTo(pose[j].rotation)<=limit&&
       prior[k+1].angleTo(pose[j+1].rotation)<=limit&&prior[k+2].angleTo(q)<=limit)return false;
    let moving=false;
    for(let n=0;n<3;n++){
      const next=n===2?q:pose[j+n].rotation;
      const angle=prior[k+n].angleTo(next);
      if(angle>limit){
        next.slerp(prior[k+n],1-limit/angle);
        moving=true;
      }
      if(n<2)pose[j+n+1].at.set(0,n?-foreLength:-armLength,0).applyQuaternion(next).add(pose[j+n].at);
    }
    // Independent shortest arcs can open the wrist during a large turn.
    // Carry it with the forearm when correcting that bend exceeds the budget.
    const fore=pose[j+1].rotation;
    const base=tail?q:fore,tip=tail?fore:q;
    const oldBase=prior[k+(tail?2:1)],oldTip=prior[k+(tail?1:2)];
    const axis=v(0,-1).applyQuaternion(base),finger=v(0,-1).applyQuaternion(tip);
    const bend=finger.angleTo(axis);
    if(bend>1.36){
      const turn=new Quaternion().setFromUnitVectors(finger,axis);
      tip.premultiply(turn.slerp(identity,1.36/bend));
      const delta=oldTip.angleTo(tip);
      if(delta>limit+1e-6){
        // An incoming dribble can already exceed the bend cone. Use the
        // available arc to re-enter it instead of transporting that bend.
        tip.slerp(oldTip,1-limit/delta);
        const corrected=finger.set(0,-1,0).applyQuaternion(tip).angleTo(axis);
        if(corrected>1.36&&corrected>=finger.set(0,-1,0).applyQuaternion(oldTip)
          .angleTo(axis.set(0,-1,0).applyQuaternion(oldBase)))
          tip.copy(base).multiply(turn.copy(oldBase).invert()).multiply(oldTip);
      }
      if(tail)pose[j+2].at.set(0,-foreLength,0).applyQuaternion(fore).add(pose[j+1].at);
    }
    return moving;
  }
  function exit(pose:Pose,dt:number,busy:boolean){
    if(busy)from=undefined;
    if(from&&weight<1){
      // Keep the hips on the current arc. Sweep the palms forward as
      // the elbows fold, with more travel on the extended shooting side.
      const drop=pose[0].at.y-from[0].at.y;
      for(const joint of pose)joint.at.y-=drop;
      for(const h of [-1,1] as const){
        const arc=(1-weight)*(armLength+foreLength)*(h===hand?2:1);
        pose[armJoint(h)+2].at.addScaledVector(front,arc);
        const start=digitIndex(h,0);
        for(let i=start;i<start+19;i++)pose[i].at.addScaledVector(front,arc);
      }
      const next=blendPose(from,pose,weight);
      // Near an opposed shoulder frame the shortest blend can switch
      // branches. Transport the sleeve along the solved upper arm, then
      // spend only the remaining angular budget on axial rotation.
      for(const h of [-1,1] as const){
        const q=prior[h<0?0:3],target=next[armJoint(h)].rotation;
        const old=v(0,-1).applyQuaternion(q),axis=v(0,-1).applyQuaternion(target);
        const swing=old.angleTo(axis);
        q.premultiply(rotation.setFromUnitVectors(old,axis));
        target.copy(q.rotateTowards(target,Math.sqrt(Math.max(0,(17*dt)**2-swing**2))));
      }
      next.forEach((joint,i)=>{
        pose[i].at.copy(joint.at);
        pose[i].at.y+=drop;
        pose[i].rotation.copy(joint.rotation);
      });
      return;
    }
    if(!tail||!history||busy||!Number.isFinite(dt)){tail=false;return;}
    let moving=false;
    for(const h of [-1,1] as const){
      const j=armJoint(h),w=pose[j+2],q=w.rotation.clone();
      if(follow(pose,h,q,dt)){
        moving=true;
        grip(pose,j,w.at,v(0,-1).applyQuaternion(q),v(0,0,1).applyQuaternion(q),.47);
      }
    }
    tail=moving;
  }
  const sample=(s:MatchState,p:PlayerState,side:Side,dir:Dir,lift:number,dt:number,reset:boolean,release?:number,interrupted=false,pickup?:FadePickup)=>{
    const shot=!!(p.actionFlags&F.ReleasePassed);
    if(!Number.isFinite(dt)||dt<0)dt=0;
    if(!Number.isFinite(release))release=undefined;
    if(reset||interrupted)from=undefined;
    if(reset){entryPole.set(0,0,0);active=tail=history=false;physical=undefined;}
    // Only coast into an empty-handed recovery. Yield immediately to contact.
    tail=(tail||active&&reaching)&&history&&!interrupted&&!s.stop&&!s.blocked&&!s.ultimate&&!s.oop&&
      !p.down&&!p.stun&&(p.actionId===A.Idle||p.actionId===A.Walk);
    if(!Number.isFinite(p.actionAge)||!Number.isFinite(p.actionPhase)||
       (shot&&!Number.isFinite(p.actionSpan))||!Number.isFinite(lift)||lift<0||
       interrupted||p.actionId!==A.Fadeaway||scoringStyle(p)!==ScoreStyle.OneLegFade||
       s.phase!==(shot?P.Shot:P.Carry)||s.owner!==p.index||s.stop||s.blocked||
       s.ultimate||s.oop||p.down||p.stun||p.actionFlags&(F.Signature|F.Ultimate)){
      active=false;
      return;
    }
    const cold=!active||serial!==p.actionSerial;
    serial=p.actionSerial;
    if(cold){
      strideTime=0;
      clearance=undefined;
      inset.set(0,0,0);
      posted=false;
      hand=physical??side;loaded=false;lowReturn=0;
      // Only a warm return has captured the displayed shoe. Never drop a
      // running plant on the strength of a late or restored pickup record.
      receiving=history&&physical&&pickup&&!pickup.waiting&&!shot?-hand:0;
      readAge=receiving&&pickup?p.actionAge-pickup.heldS:0;
    }
    active=true;order=shot?s.possessionId:undefined;
    const t=fadePhase(p.actionPhase,p.actionAge,p.actionSpan,shot,release);
    const air=smooth(lift/.31),finish=smooth((t-.65)/.22);
    // F66-87: accept the retreat on the opposite hip before the pocket rises.
    const plant=smooth(t/.15)*(1-finish);
    const accept=plant*(1-air);
    const load=pickup?.load??accept*(1-smooth((t-.15)/.115));
    // F90-102: bring the bent knee through before allowing the shin to open.
    const drive=smooth((t-.15)/.17);
    const knee=drive*mix(.64*(1-smooth((t-.5)/.075)),1,air)*(1-smooth((t-.57)/.19));
    const stepping=pickup&&!pickup.waitS&&!pickup.reachS;
    const roll=smooth((t-.19)/.093)*(1-smooth(lift/.55));
    // Unfold over the loaded forefoot, then let lift carry the pelvis.
    // The falling foot must not repeat this push on the way down.
    const extend=3.65*smooth((t-.202)/.049)*(1-smooth((t-.27)/.16))*
      Math.max(0,1-Math.sqrt(lift/.78));
    const trail=lift>0?-3.65*smooth(Math.sqrt(lift/.36))*(1-smooth((t-.36)/.23)):0;
    const absorb=shot?smooth((t-.73)/.088)*(1-smooth((t-.818)/.125)):0;
    const open=smooth((t-.36)/.18);
    const fold=posted&&!shot?drive*mix(.64*(1-smooth((t-.5)/.075)),1,smooth(Math.sqrt(lift/.49)))*(1-smooth((t-.57)/.19)):knee;
    // Bring the heel under the rising knee before opening the shin.
    // Recollect the ankle while the chest returns over the landing foot.
    const tuck=smooth((t-.26)/.075)*(1-smooth((t-.335)/.102));
    // Spend less room on the trailing ankle in a crowded descent.
    let nearest=Infinity;
    if(shot)for(const peer of s.players??[]){
      if(peer&&peer.index!==p.index){
        const distance=Math.hypot(peer.x-p.x,peer.y-p.y);
        if(Number.isFinite(distance))nearest=Math.min(nearest,distance);
      }
    }
    // Commit to a compact follow-through at release in body contact.
    // Do not switch elbow paths when the defender subsequently turns.
    if(shot&&clearance===undefined)clearance=smooth((nearest-.65)/.16);
    const space=clearance??0,room=smooth((nearest-.72)/.54);
    const recoil=shot&&inset.lengthSq()>0?room*smooth((t-.5)/.155)*(1-smooth((t-.655)/.126)):0;
    const balance=shot?smooth((t-.52)/.18)*(1-smooth((t-.70)/.159)):0;
    // Let the thigh follow toe-off before fully folding the shin.
    // Start the return after release, clear of the receiving leg.
    const swing=shot?1.6*smooth((t-.525)/.15)*(1-smooth((t-.675)/.105)):0;
    const driveHeight=shot?fold:fold*(1-.32*smooth(lift/.31)*(1-smooth((lift-.31)/.6)));
    const freeRise=driveHeight*(16-1.5*open+1.7*tuck-3*recoil-swing);
    const stride=3+fold*(10+8*open-4*tuck-5*recoil);
    // Continue the drive through the high set, even when the live
    // gather phase has already reached its ceiling before release.
    const planned=release!==undefined&&release>0;
    const reachPhase=planned?t:p.actionPhase;
    const driveUp=shot?1:smooth(lift/.54)*smooth((reachPhase-.43)/(planned?.08:.115));
    const send=smooth((reachPhase-.46)/(planned?.06:.10));
    // Leave the hand already turning at separation. A flat start on
    // the free side would interrupt the roll from the last held sample.
    // The first free sample can be a fraction of a simulation tick.
    const elapsed=s.playElapsed;
    const exit=shot?(elapsed!==undefined&&Number.isFinite(elapsed)&&elapsed>=0
      ?elapsed:(t-.5)*52/30):0;
    const push=smooth(exit/.068);
    const reserve=shot?0:fadeLoad(2*reachPhase,planned,lift);
    const snap=shot?.14+.86*smooth(exit/.18):(.14-.035*reserve)*driveUp;
    // Leave the set on the guide side while the shooting elbow is still folded.
    const peel=smooth((t-.402)/.098);
    const hold=(advance:number)=>1-smooth((t-.68+advance*space)/(.19+advance*space));
    const leadHold=hold(.08);
    // A warm pickup has a measured forearm. Use its full angular budget
    // to catch the rising ball. A seek has no previous sample to follow.
    const advance=Math.min(reset?1/120:1/30,Math.max(0,dt));
    reaching=leadHold>0;
    return {
      hand,receiving:shot?0:receiving,drop:4.6*load+(4.3+1.3*space)*absorb-extend,shift:-hand*(4.7*accept+1.8*knee),
      pitch:.08*load-.13*knee+.095*absorb+.14*space*balance,
      // Land the incoming stride in court space. Keep the post until the
      // actual rise, then fold the unloaded leg under the moving hip.
      propel(leg:Side,f:{at:Vector3,pitch:number},origin:Vector3,anchor:Vector3,top:number,jump:number){
        if(leg===hand||shot||!pickup)return top;
        const shoe=shoes[leg<0?0:1];
        if(!lift&&shoe.loaded){
          const dx=f.at.x-anchor.x,dz=f.at.z-anchor.z;
          // Keep the incoming depth of the load. Once the heel rolls,
          // measure the actual rolling contact before imposing reach.
          const allowance=f.at.y-anchor.y+Math.sqrt(Math.max(0,(hipY-ankleY-.14)**2-dx*dx-dz*dz));
          const tension=smooth((Math.hypot(dx,dz)/(hipY-ankleY)-.31)/.39);
          const heel=mix(shoe.pitch,.52*roll,smooth(pickup.heldS/heelRoll));
          const pitch=heel+.18*tension*(1-roll);
          const sweep=.5*(soleHeight(shoe.pitch)+soleHeight(pitch))*(pitch-shoe.pitch);
          launch.copy(shoe.from).sub(origin).sub(anchor);
          launch.x+=Math.sin(shoe.yaw)*sweep;
          launch.z+=Math.cos(shoe.yaw)*sweep;
          const line=soleHeight(pitch)-anchor.y+Math.sqrt(Math.max(0,(hipY-ankleY)**2-launch.x**2-launch.z**2));
          const demand=top-extend-1.58*smooth((t-.154)/.056)+4.2*smooth((t-.213)/.064);
          // Strength builds through the post. Ease the transition between
          // authored rise and geometric reach instead of clipping the belt.
          const pad=.28+.32*(1-smooth((t-.16)/.09));
          const travel=Math.max(0,2-Math.abs(line-pad-demand));
          seat=Math.min(allowance+roll*tension*4.25,Math.min(demand,line-pad)-travel*travel/8);
          launch.y=soleHeight(pitch)-anchor.y-seat;
          tilt=pitch;
          posted=true;
          f.at.copy(launch).add(anchor);f.at.y+=seat;f.pitch=pitch;
          return seat;
        }
        if(!posted||!lift)return top;
        // The launch vector is hip-relative. Transfer its length and
        // direction separately so the retreat cannot stretch the leg.
        // Native ascent is quadratic at toe-off.
        const progress=Math.sqrt(lift/1.12);
        if(progress>=1){posted=shoe.loaded=false;return top;}
        const unfold=smooth(progress);
        const recoil=(6.4+4*(1-unfold)**4)*progress*(1-unfold);
        const height=mix(seat+jump,top,unfold)-recoil;
        const span=launch.length(),target=dir(leg*8,0,-2-3*air).sub(anchor);
        target.y=soleHeight(f.pitch)+jump+trail-top;
        const length=mix(span,mix(hipY-ankleY+trail,target.length(),smooth((progress-.58)/.42)),unfold);
        f.at.lerpVectors(launch,target,unfold).setLength(length).add(anchor);
        f.at.y+=height;
        f.pitch=mix(tilt,f.pitch,unfold);
        shoe.unload=unfold;
        return height;
      },
      sole(leg:Side,f:{at:Vector3,pin:Vector3,pitch:number,rise:number},origin:Vector3){
        const free=leg===hand,shoe=shoes[leg<0?0:1];
        if(cold){
          shoe.pin.copy(dir(leg*9,0,free?3:-12)).add(origin);
          // Match the plant solver's loaded tread tolerance. A shoe still
          // bearing weight outside this stance cannot be a crossing stride.
          const wide=Math.hypot(shoe.from.x-shoe.pin.x,shoe.from.z-shoe.pin.z)>=12;
          shoe.loaded=!shot&&history&&shoe.clearance<.29&&(wide||!!pickup);
          if(!history){shoe.from.copy(shoe.pin);shoe.pitch=shoe.clearance=0;}
          // A paid read can be nearly over on the first grip sample.
          // Seat a low incoming shoe under its actual track instead of
          // traversing the width of the stance in the remaining sweep.
          else if((pickup&&shoe.clearance<3.5)||(shoe.clearance<1&&!wide))
            shoe.pin.copy(shoe.from);
        }
        // A flying receiving shoe can step farther under the moving hip.
        // Capture the approach direction once so turning cannot drag the pin.
        if(cold&&leg===receiving&&stepping&&shoe.clearance>3.5){
          // A cutter crossing behind the trailing shoe needs the inside
          // lane. Widen the arriving step before contact, never slide it.
          const outside=dir(leg,0,0);
          const speed=Math.hypot(p.vx,p.vy);
          // A direct running pickup still has a braking stride to spend.
          // Predict the receiving post once in court space from the incoming
          // velocity. Never redirect a weighted shoe or a paid dribble read.
          if(unit>0&&speed>2.5&&p.vx*p.faceX+p.vy*p.faceY>2.5){
            const travel=v(p.vx,0,p.vy).normalize();
            const lead=Math.min(.092*speed/unit,.59*(hipY-ankleY));
            bearing=Math.atan2(travel.x,travel.z);
            shoe.pin.copy(origin).addScaledVector(travel,lead).addScaledVector(outside,9);
            strideTime=.165;
          }
          let width=0;
          for(const peer of s.players??[]){
            if(!peer||peer.index===p.index||peer.team!==p.team)continue;
            const x=peer.x-p.x,z=peer.y-p.y;
            const inside=smooth(-(outside.x*x+outside.z*z)/.55);
            width=Math.max(width,inside*smooth((1.5-Math.hypot(x,z))/.45));
          }
          inset.copy(dir(leg*2.7*width,0,1.65)).multiplyScalar(smooth((shoe.clearance-3.5)/6));
        }
        // The foot nearest its plant takes weight first. Do not suspend
        // both shoes for the duration of the longer crossing stride.
        const travel=Math.hypot(shoe.pin.x-shoe.from.x,shoe.pin.z-shoe.from.z);
        // The paid dribble read advanced the torso clock before the airborne
        // shoe arrived. Only elapsed grip time can complete that sweep.
        const span=mix(.072,.156,smooth(Math.max(travel/24,shoe.clearance/13)));
        const landing=leg===receiving&&travel>0;
        const gripAge=pickup?.heldS??(p.actionAge-readAge);
        const progress=strideTime?Math.min(1,Math.max(0,gripAge/strideTime)):0;
        // Accelerate and brake over a quarter stride; coast in between.
        const sweepTime=progress<.25?progress*progress/.375:progress>.75?
          1-(1-progress)**2/.375:(progress-.125)/.75;
        const arrive=landing&&strideTime?sweepTime:landing?smooth(gripAge/Math.min(span,heelRoll)):smooth(p.actionAge/span);
        const depart=shot?1:free?smooth((t-.175)/.15):smooth(lift/.63)*smooth((t-.15)/.1);
        if(depart<1){
          // Land by heel roll. A short remaining intake shortens the
          // horizontal step in proportion, without speeding up the sweep.
          const sweep=landing&&!strideTime?arrive*Math.min(1,heelRoll/span):arrive;
          const at=forward.lerpVectors(shoe.from,shoe.pin,sweep).sub(origin);
          if(free)f.at.copy(dir(leg*10,0,stride));
          f.at.lerp(at,1-depart);
          f.rise=mix(shoe.clearance,free?freeRise:trail,arrive);
          f.pitch=mix(shoe.pitch,free?f.pitch:mix(.35*roll,f.pitch,depart),arrive);
          f.pin.copy(f.at).setY(0).add(origin);
        }
      },
      // The generic stance solve may pull a long, loaded step across
      // the floor. Restore only that tread; leave the other shoe, belt
      // and socket on their solved paths. Carry no offset into recovery.
      support(pose:Pose,origin:Vector3){
        for(const leg of [-1,1] as const){
          const shoe=shoes[leg<0?0:1],free=leg===hand;
          if(!shoe.loaded){
            if(leg===receiving&&stepping&&inset.lengthSq()&&!shot){
              // Keep the load and pocket on their original track. Accept
              // weight with a flexed knee, then roll off the forefoot.
              const w=smooth(pickup.heldS/(strideTime||heelRoll))*(1-smooth(Math.sqrt(lift/.35)));
              if(w>0){
                const j=legJoint(leg),foot=pose[j+2],root=pose[j].at;
                const target=foot.at.clone().addScaledVector(inset,w);
                const pitch=.19*roll*w;
                const before=forward.set(0,0,1).applyQuaternion(foot.rotation);
                const angle=Math.atan2(-before.y,Math.hypot(before.x,before.z));
                target.y+=soleHeight(angle+pitch)-soleHeight(angle);
                foot.rotation.multiply(yawPitch(0,pitch));
                forward.set(0,0,1).applyQuaternion(foot.rotation).setY(0).normalize();
                if(strideTime){
                  const plant=smooth(pickup.heldS/strideTime);
                  const release=smooth(Math.sqrt(lift/.55));
                  const rollAngle=.54*roll;
                  const post=yawPitch(bearing,rollAngle);
                  const toe=v(0,-ankleY,7.36);
                  const pivot=toe.clone().applyQuaternion(yawPitch(bearing)).sub(toe.applyQuaternion(post));
                  const pin=shoe.pin.clone().add(inset).sub(origin).add(pivot);
                  // Pin the forefoot horizontally. Keep the solved clearance
                  // above the rolled tread on the native flight clock.
                  const ground=smooth((plant-.55)/.45);
                  foot.rotation.slerp(post,ground*(1-release));
                  const height=target.y;
                  target.lerp(pin,smooth((plant-.98)/.02)*(1-release));
                  forward.set(0,0,1).applyQuaternion(foot.rotation);
                  const ang=Math.atan2(-forward.y,Math.hypot(forward.x,forward.z));
                  target.y=height+soleHeight(ang)-soleHeight(angle+pitch);
                  forward.setY(0).normalize();
                }
                foot.at.copy(reach(pose,j,root,target,forward,hipY-kneeY,kneeY-ankleY,v(forward.z,0,-forward.x)));
              }
            }
            continue;
          }
          if(!shot){
            // Accept through the heel on the launch foot. The incoming
            // drive foot bears weight on its forefoot until the knee lifts.
            const rise=free?.14+.26*smooth((t-.09)/.1):.52*roll;
            shoe.roll=posted&&!free?tilt:mix(shoe.pitch,rise,pickup?smooth(pickup.heldS/heelRoll):plant);
            if(free||!posted||!lift)shoe.unload=free?smooth((t-.175)/.15):smooth(Math.sqrt(lift/.55));
          }
          // Short releases can interrupt the plant. Blend from the last
          // real load instead of treating release itself as toe-off.
          const unweight=shot?mix(shoe.unload,1,smooth(exit/.18)):shoe.unload;
          if(unweight>=1){shoe.loaded=false;continue;}
          const j=legJoint(leg),root=pose[j].at,foot=pose[j+2],pitch=shoe.roll;
          const direction=yawPitch(shoe.yaw,pitch);
          if(!free&&posted&&lift){
            foot.rotation.copy(direction.slerp(foot.rotation,unweight));
            forward.set(0,0,1).applyQuaternion(foot.rotation).setY(0).normalize();
            foot.at.copy(reach(pose,j,root,foot.at,forward,hipY-kneeY,kneeY-ankleY,v(forward.z,0,-forward.x)));
            continue;
          }
          // Integrate the rolling radius (ankle height) over pitch,
          // measured from the captured shoe, never the previous frame.
          const sweep=.5*(soleHeight(shoe.pitch)+soleHeight(pitch))*(pitch-shoe.pitch);
          const target=v(Math.sin(shoe.yaw)*sweep,0,Math.cos(shoe.yaw)*sweep)
            .add(shoe.from).sub(origin).lerp(foot.at,unweight);
          forward.set(0,0,1).applyQuaternion(foot.rotation);
          const gap=foot.at.y-soleHeight(Math.atan2(-forward.y,Math.hypot(forward.x,forward.z)));
          foot.rotation.copy(direction.slerp(foot.rotation,unweight));
          forward.set(0,0,1).applyQuaternion(foot.rotation);
          target.y=soleHeight(Math.atan2(-forward.y,Math.hypot(forward.x,forward.z)))+gap;
          forward.setY(0).normalize();
          foot.at.copy(reach(pose,j,root,target,forward,hipY-kneeY,kneeY-ankleY,v(forward.z,0,-forward.x)));
        }
      },
      step(leg:Side,goal:Vector3,rise:number){
        const free=leg===hand;
        goal.lerp(dir(leg*(free?10:8),0,free?stride:-2-3*air),plant);
        return mix(rise,free?freeRise:trail,plant);
      },
      // A low dribble is still returning when the gather begins. Bring it
      // up outside the lead knee, then cushion it into the existing socket.
      pickup(ball:Vector3,previous:Vector3,hip:Vector3,dribbling:boolean,speed:number){
        // Move the socket first. Both arms solve against the same ball.
        if(!shot&&(driveUp||reserve)){
          ball.add(dir(0,1.08*driveUp-3.6*reserve,(4.4*send-1.2)*driveUp-2.7*reserve));
        }
        const below=hip.y-previous.y;
        if(cold&&dribbling&&!reset)lowReturn=smooth((below-7)/10);
        if(!lowReturn||shot||p.actionAge>=.13)return speed;
        const weight=lowReturn*(1-smooth(p.actionAge/.13));
        // Keep a short bounce inside the long gather lane instead of
        // pushing it forward and pulling it back. Reserve a thigh length
        // for knee clearance and scale speed with the shorter path.
        const depth=forward.subVectors(previous,hip).dot(dir(0,0,1));
        const outside=29+4*smooth((below-12)/10);
        const path=Math.min(outside,Math.max(hipY-kneeY,depth));
        const lane=dir(hand*9,0,path).add(hip).setY(ball.y);
        ball.lerp(lane,weight*smooth((below+4)/16));
        const cushion=mix(speed,220,weight*smooth((below+9)/10));
        return mix(cushion,700*path/outside,weight*smooth(below/15));
      },
      arms(pose:Pose,ball:Vector3,r:number,contact:boolean){
        if(contact===shot||!leadHold)return;
        // Open the held pocket around the brow before either hand solves.
        // Keep a rounded allowance above the head joint for the fitted
        // crown above the eye line, including room for the hood lip and
        // temple locks. Ease into its surface along the carrying direction.
        if(pickup&&contact){
          // A ball already seated outside the shoulder sweeps across the
          // belt, then rises in front of the turning chest. Both hands
          // solve on this path. A returning bounce keeps its own lane.
          if(!pickup.waitS&&!pickup.reachS){
            const room=smooth(t/.074)*(1-smooth((t-.17)/.138));
            const dip=1-smooth((t-.073)/.092);
            ball.addScaledVector(dir(0,-.18*dip,.59),room*r);
          }
          const head=pose[Joint.Head];
          const away=forward.subVectors(ball,head.at).sub(v(0,1.8).applyQuaternion(head.rotation));
          const gap=away.length()-r-9.55;
          if(gap<1&&away.y>-6){
            const push=gap<-1?-gap:(1-gap)**2/4;
            ball.addScaledVector(away,push*smooth((away.y+6)/5)/Math.max(1,away.length()));
          }
        }
        if(reset&&!history)remember(pose);
        for(const i of [0,1]){
          const lead=i===0,h=lead?hand:hand===1?-1:1;
          const reachWeight=lead?leadHold:hold(.125);
          const j=armJoint(h),root=pose[j].at,wrist=pose[j+2];
          // C11 F12-22: guide opens laterally, index follows over the rim.
          // Rotate both palm axes together through the roll off the pads.
          const pocket=1-smooth(t/.27);
          // Open the wrist as the ball climbs past the hip into the pocket.
          const cradle=smooth((t-.055)/.095)*(1-smooth((t-.15)/.17));
          const angle=lead?1.65*pocket+.42*cradle-.69+2.21*snap:.24+.82*pocket+.43*push;
          const y=dir(0,-Math.cos(angle),-Math.sin(angle));
          const z=lead?dir(-h*2.8*pocket,-Math.sin(angle),Math.cos(angle)).normalize():dir(-h,0,0);
          const q=rotation.setFromRotationMatrix(basis.makeBasis(v().crossVectors(y,z),y,z));
          q.slerp(wrist.rotation,1-reachWeight);
          if(history)palms[i].copy(prior[h<0?2:5]);
          if(cold&&!history)palms[i].copy(q);
          else palms[i].rotateTowards(q,advance*17);
          const fingers=v(0,-1).applyQuaternion(palms[i]),normal=v(0,0,1).applyQuaternion(palms[i]);
          const target=dir(h*(lead?.9:6),lead?25.1:15,lead?11.8:15.5);
          if(contact){
            // During the inward sweep leave room for the guide thumb to
            // turn around the ball. Solve from the rotated palm as a unit.
            const cradleGuide=!lead&&pickup&&!pickup.waitS&&!pickup.reachS?
              smooth(t/.07)*(1-smooth((t-.1)/.08)):0;
            if(cradleGuide)fingers.applyAxisAngle(normal,h*.045*cradleGuide);
            set[i].subVectors(ball,root).addScaledVector(normal,-r-1.15-.10*cradleGuide).addScaledVector(fingers,-4);
          }
          if(contact||loaded){
            // Rotate out of the pocket without shortening the reach along
            // the chord between the last grip and the follow-through.
            // Open the elbow before the arm sweeps out over the rim.
            const length=lead&&shot?mix(set[i].length(),target.length(),1-(1-push)**7):0;
            target.lerp(set[i],1-push);
            if(length)target.setLength(length);
          }
          if(!lead)target.addScaledVector(dir(h*3.7,-5.2,0),peel*(1-push));
          target.add(root).lerp(wrist.at,1-reachWeight);
          // Lower through the space in front of the chest.
          target.addScaledVector(dir(0,0,1),36*reachWeight*(1-reachWeight));
          const pole=dir(h*(lead?.32+.65*(1-lowReturn)*pocket:1),-1,.8-1.45*pocket);
          // Carry the incoming elbow plane into a high pickup while the
          // fingers turn. A free return needs the longer reach instead.
          if(lead&&contact&&p.actionAge<.08&&entryPole.lengthSq())
            pole.normalize().lerp(entryPole,.3*(1-lowReturn)*(1-smooth(p.actionAge/.08)));
          pole.lerp(pose[j+1].at.clone().sub(root).normalize(),1-reachWeight);
          const tip=reach(pose,j,root,target,pole,armLength,foreLength,dir(1,0,.12*h));
          // Keep the whole hand inside the forearm's flexion cone on a low
          // pickup or interrupted rise. Transport the palm with the fingers.
          const fore=tip.clone().sub(pose[j+1].at).normalize();
          const bend=fingers.angleTo(fore);
          if(bend>1.36){
            const turn=new Quaternion().setFromUnitVectors(fingers,fore);
            turn.slerp(identity,1.36/bend);
            fingers.applyQuaternion(turn);
            normal.applyQuaternion(turn);
          }
          if(history){
            const solved=rotation.setFromRotationMatrix(basis.makeBasis(
              v().crossVectors(normal,fingers),fingers.clone().negate(),normal));
            follow(pose,h,solved,advance);
            tip.copy(pose[j+2].at);
            fingers.set(0,-1,0).applyQuaternion(solved);
            normal.set(0,0,1).applyQuaternion(solved);
          }
          // Rotating onto the side of a returning ball changes the seat.
          // Re-solve the two links against the finished palm orientation.
          // As the forearm catches up to the high set, let the elbow fold
          // enough to keep the palm plane outside the ball. Preserve the
          // wrist orientation from follow() and recenter the thumb pad
          // partway only when the ball would enter the palm.
          if(pickup&&lead&&contact&&history&&!reset&&dt>0&&dt<=.05){
            const seat=ball.clone().addScaledVector(normal,-r-1.15).addScaledVector(fingers,-4);
            const seatWeight=1-smooth((pickup.heldS-.09)/.09);
            const inward=forward.subVectors(tip,seat).dot(normal);

            // As the guide opens, follow the rising ball with the shooting
            // palm even when the angular follow has left the arm short.
            const chase=peel*(1-smooth((t-.48)/.06))*smooth(-inward/1.2);
            if(seatWeight||inward>1e-5||chase){
              tip.addScaledVector(normal,-Math.max(0,inward));
              const plane=pose[j+1].at.clone().sub(root).normalize();
              plane.lerp(v(0,-1).applyQuaternion(prior[h<0?0:3]),.75*(1-smooth(pickup.heldS/.1)));
              tip.copy(reach(pose,j,root,tip.lerp(seat,Math.max(seatWeight,.5*smooth(inward),chase)),
                plane,armLength,foreLength,dir(1,0,.12*h)));
              carryTwist(pose,h,dt);
            }
          }
          if(pickup&&!lead&&contact&&history&&!reset&&!peel){
            const forearm=tip.clone().sub(pose[j+1].at).normalize();
            const roll=.06*smooth((fingers.angleTo(forearm)-1.16)/.20);
            fingers.applyAxisAngle(normal,roll*forearm.dot(v().crossVectors(normal,fingers)));
          }
          grip(pose,j,tip,fingers,normal,.19+.14*snap+.14*finish,.68-.32*finish,contact&&(lead||!peel)?{center:ball,radius:r}:undefined);
        }
        loaded=contact||loaded;
      }
    };
  };
  // Keep the hand centre on its returning stroke, allowing the elbow to
  // fold without winding the sleeve around the long axis of the forearm.
  function carryTwist(pose:Pose,h:Side,dt:number){
    const j=armJoint(h),k=h<0?0:3;
    for(let i=0;i<2;i++){
      const q=pose[j+i].rotation,from=prior[k+i];
      const old=v(0,-1).applyQuaternion(from),axis=v(0,-1).applyQuaternion(q);
      const turn=new Quaternion().setFromUnitVectors(old,axis).multiply(from);
      turn.rotateTowards(q,Math.max(0,17*dt-old.angleTo(axis)));
      q.copy(turn);
    }
  }
  function prepare(pose:Pose,dt:number){
    if(!history||!(dt>0&&dt<=.05))return;
    for(const h of [-1,1] as const){
      carryTwist(pose,h,dt);
      const j=armJoint(h),w=pose[j+2],q=w.rotation.clone();
      if(prior[h<0?2:5].angleTo(q)>dt*17){
        q.copy(prior[h<0?2:5]).rotateTowards(w.rotation,dt*17);
        grip(pose,j,w.at,v(0,-1).applyQuaternion(q),v(0,0,1).applyQuaternion(q),.3);
      }
    }
  }
  return Object.assign(sample,{capture,exit,recover,prepare});
}
