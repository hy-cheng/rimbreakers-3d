import type { Vector3 } from 'three';
import { EWebAction as A, PlayPhase as P, type MatchState } from '../../../sim/types';
import { ankleY, clamp, hipY, kneeY, legJoint, mix, v } from '../../toon/mesh';
import { sides } from '../../toon/roster';
import { soleHeight } from '../../toon/shoes';
import { breakaway } from './powerVariants';
import { type Actor, type Shoe, step, wrap, world, fresh, shoes, legs } from './dunkPose';

// The ordinary running gather and its contact with the floor.
// Enter the ordinary rim gather on the feet that actually came in.
// The ball and torso already follow the live attack and remain untouched.
export function createRunningSupport(){
  type Last={slot:number;action:number;feet:Shoe[];axis:Vector3;hip:Vector3};
  let last:Last|undefined,entry:Last|undefined,standing:Last|undefined;
  let carry=-1;
  let boardTime=0,bend=0,release:number[]|undefined;
  let plantFoot:{slot:number;k:number;axis:Vector3;shoe:Shoe}|undefined;
  function reset(){last=entry=standing=release=plantFoot=undefined;}
  function apply(s:MatchState,actors:Actor[]){
    const p=s.players[s.owner],actor=actors[s.owner],f=actor?.frame;
    const swing=s.ultimate&&s.phase===P.Dunk&&breakaway(s,p);
    if(!p||!actor||!f||s.stop||s.blocked||s.rimHit||(s.ultimate&&!swing)||s.oop||p.stun||p.down)return reset();
    const {b}=actor,action=p.actionId;
    // A braking scoop can exhaust the last post before the jump.
    // Roll off the planted forefoot rather than stepping onto it twice.
    if(action===A.Dunk_TwoHand&&s.phase===P.Dunk&&s.dunkClip==='Power_Drop_Step'){
      const air=(s.playElapsed??p.actionAge)-(s.dunkTakeoff??0);
      if(air<-.105||air>.083)return reset();
      const feet=shoes(b,f),axis=v(p.vx,0,p.vy),scale=b.height/2;
      const hip=world(f.pose[0].at,f,b);
      if(!plantFoot&&air<-.039&&axis.length()>2.45&&axis.length()<5.6){
        axis.normalize();
        const k=feet.findIndex(h=>h.lift<.012&&hip.clone().sub(h.at).dot(axis)>.285*scale);
        if(k>=0&&feet[1-k].lift>.11&&feet[1-k].lift<.24)
          plantFoot={slot:p.index,k,axis,shoe:feet[k]};
      }
      if(plantFoot?.slot===p.index){
        const {shoe,k,axis}=plantFoot,foot=feet[k];
        const thigh=world(f.pose[legJoint(sides[k])].at,f,b);
        const stretch=thigh.distanceTo(shoe.at)-(hipY-ankleY-1.17)*b.unit;
        const load=clamp(stretch/(.157*scale));
        const blend=1-step(-.008,.083,air);
        const pitch=mix(shoe.pitch,.79,load);
        const at=shoe.at.clone().addScaledVector(axis,.104*scale*load);
        foot.at.lerp(at,blend);
        foot.pitch=mix(foot.pitch,pitch,blend);
        foot.yaw+=wrap(shoe.yaw-foot.yaw)*blend;
        foot.at.y=soleHeight(foot.pitch)*b.unit+(air<0?0:foot.lift);
        const saved=f.pose;
        f.pose=fresh(saved);
        legs(b,f,feet);
        const other=legJoint(sides[1-k]);
        for(let i=other;i<=other+2;i++)f.pose[i]=saved[i];
      }
      return;
    }
    const paid=action===A.Dunk_OneHand&&s.dunkClip==='Dunk_Long';
    const post=s.phase===P.Dunk&&(paid||action===A.Dunk_Tomahawk&&s.dunkClip==='Dunk_Tomahawk');
    const gather=action===A.ShotGather&&s.phase===P.Carry&&Math.abs(p.actionSpan-.15)<.003;
    const previous=last?.slot===p.index?last:undefined;
    // Peel the last post of a running putback off the floor before
    // handing the soles back to the airborne layup.
    if(action===A.Putback){
      if(previous?.action!==action)reset();
      if(p.z<=.001){
        last={slot:p.index,action,feet:shoes(b,f),axis:v(p.vx,0,p.vy),hip:world(f.pose[0].at,f,b)};
        boardTime=s.live;
      }else if(last&&last.feet.some(h=>h.lift>.045)&&last.feet.some(h=>h.lift<.012)){
        const age=s.live-boardTime;
        if(age>=.118)return reset();
        const feet=shoes(b,f);
        const rise=world(f.pose[0].at,f,b).sub(last.hip);
        for(const [i,foot]of feet.entries()){
          const old=last.feet[i],post=old.lift<.012;
          const u=step(post?.007:0,post?.116:.092,age);
          const heel=post?.36*Math.sin(Math.PI*clamp(age/.115)):0;
          foot.at.lerp(old.at.clone().add(rise),1-u);
          foot.pitch=mix(old.pitch,foot.pitch,u)+heel;
          foot.at.y=Math.max(foot.at.y,soleHeight(foot.pitch)*b.unit);
          foot.yaw=old.yaw+wrap(foot.yaw-old.yaw)*u;
        }
        f.pose=fresh(f.pose);
        legs(b,f,feet);
      }
      return;
    }
    const pickup=action===A.UltimateTell&&p.ultName==='Breakaway Swing';
    if(!pickup&&!swing&&!post&&!gather&&action!==A.Dribble&&action!==A.Layup_L&&action!==A.Layup_R)return reset();
    const toRim=v((p.team?-1:1)*(s.courtLen/2-s.rimInset)-p.x,0,-p.y);
    if(toRim.lengthSq()>16||(!swing&&!post&&p.z>.001))return reset();
    const axis=v(p.vx,0,p.vy),speed=axis.length();

    // A direct pickup can enter on the last loaded shoe. Keep the
    // toe through the turn as the other knee comes under the new line.
    if(pickup){
      const age=s.playElapsed??p.actionAge,span=s.playDuration??p.actionSpan;
      if(previous?.action===A.Dribble&&age<.04&&previous.axis.length()>2.45)
        entry=previous;
      if(!entry||entry.slot!==p.index||entry.action!==A.Dribble)return reset();
      const hip=world(f.pose[0].at,f,b),feet=shoes(b,f);
      const load=entry.feet[0].lift<=entry.feet[1].lift?0:1;
      const dir=entry.axis.clone().normalize(),size=b.height/2;
      const t=clamp(age/Math.min(.15,span));
      for(const [i,foot]of feet.entries()){
        const old=entry.feet[i];
        const seat=i===load;
        const u=seat?step(.19,1.09,t):1-Math.pow(1-t,2);
        const angle=step(.03,.97,t);
        const roll=seat?step(.05,.53,t)*(1-step(.56,.98,t)):0;
        const at=old.at.clone().lerp(foot.at,u);
        at.addScaledVector(dir,.09*size*roll);
        foot.yaw=old.yaw+wrap(foot.yaw-old.yaw)*angle;
        foot.pitch=mix(old.pitch,foot.pitch,u)+roll*.56;
        at.y=soleHeight(foot.pitch)*b.unit+mix(old.lift,foot.lift,seat?u:step(.48,1,t))
          +size*(seat?.033*roll:.058*Math.sin(Math.PI*t));
        foot.at.copy(at);
      }
      f.pose=fresh(f.pose);
      legs(b,f,feet);
      last={slot:p.index,action,axis,hip,feet};
      if(t>=1)entry=undefined;
      return;
    }

    // The power swing already owns the gather. Keep the support that
    // arrived with the dribble, then put the other shoe under the last
    // long step. Only the ground stride changes, the circle stays live.
    if(swing){
      const age=s.playElapsed??p.actionAge,take=s.dunkTakeoff??0,air=age-take;
      if(previous?.action!==action)
        entry=previous?.action===A.Dribble&&age<.04&&speed>2.4?{...previous,axis}:undefined;
      if(!entry||entry.slot!==p.index||air>=.109)return reset();
      const dir=entry.axis.clone().normalize(),across=v(dir.z,0,-dir.x);
      const yaw=Math.atan2(dir.x,dir.z),size=b.height/2,feet=shoes(b,f);
      const hip=world(f.pose[0].at,f,b);
      const [one,two]=entry.feet;
      const load=one.lift<=two.lift?0:1;
      const reach=entry.axis.length()*(take+1/60);
      const seat=take*.694,blend=1-step(.001,.109,air);
      const along=hip.clone().sub(entry.hip).dot(dir);
      for(const [i,foot]of feet.entries()){
        const old=entry.feet[i],side=sides[i];
        let at=old.at.clone(),pitch=old.pitch;
        if(i===load){
          const trailing=along-old.at.clone().sub(entry.hip).dot(dir);
          const heel=step(.21*size,.51*size,trailing);
          const u=step(.34*size,.87*size,trailing);
          const through=step(.05,.255,age);
          const back=hip.clone().addScaledVector(dir,mix(-.36,.072,through)*size)
            .addScaledVector(across,side*.163*size);
          at.addScaledVector(dir,.088*size*heel).lerp(back,u);
          pitch=mix(mix(old.pitch,.73,heel),.34,through);
          at.y=soleHeight(pitch)*b.unit+old.lift*(1-step(-.016,.064,age))+
            u*size*mix(.078,.269,through);
        }else{
          const t=clamp((age+1/60)/(seat+1/60));
          const next=entry.hip.clone().addScaledVector(dir,reach-.14*size)
            .addScaledVector(across,side*.136*size);
          const lift=step(-.047,.036,air);
          const swingHeight=Math.sin(Math.PI*t);
          at.lerp(next,t*(1+t*(1-t)*.58)).addScaledVector(dir,.090*size*lift);
          pitch=mix(old.pitch,.02,t)+.19*swingHeight+.72*lift;
          at.y=soleHeight(pitch)*b.unit+old.lift*(1-t)+size*.101*swingHeight;
        }
        if(air>0)at.y+=p.z;
        const turn=old.yaw+wrap(yaw-old.yaw)*step(-.014,.14,age);
        foot.at.lerp(at,blend);
        foot.pitch=mix(foot.pitch,pitch,blend);
        foot.yaw+=wrap(turn-foot.yaw)*blend;
      }
      f.pose=fresh(f.pose);
      legs(b,f,feet);
      last={slot:p.index,action,axis,hip,feet};
      return;
    }
    const age=post?s.playElapsed??p.actionAge:p.actionAge;
    if(!previous||previous.action!==action){
      release=undefined;
      entry=standing=undefined;
      if(previous&&age<.054&&(
        (gather&&previous.action===A.Dribble&&toRim.length()<3.3&&previous.axis.dot(toRim.normalize())>.45&&previous.axis.length()>3.6)||
        (post&&speed>3.6&&(previous.action===A.ShotGather||previous.action===A.Layup_L||previous.action===A.Layup_R)))){
        entry=post?{...previous,axis}:previous;
        bend=wrap(Math.atan2(toRim.x,toRim.z)-Math.atan2(previous.axis.x,previous.axis.z));
      }
    }
    if(entry&&gather&&!release) {
      carry=-1;
      // Preserve the last drive off the toe when the short gather
      // supplies another ground post on the same leading leg.
      const axis=entry.axis.clone().normalize();
      const target=shoes(b,f);
      if(entry.axis.length()*Math.cos(bend)<3.6){
        carry=target.findIndex((h,i)=>h.lift<.117&&entry!.feet[i].lift<.10&&
          h.at.clone().sub(entry!.feet[i].at).dot(axis)>.21);
      }
      release=entry.feet.map((old,i)=>{
        const next=target[i];
        const advance=next.at.clone().sub(old.at).dot(axis);
        return (1-step(.012,.044,old.lift))*step(.25,.46,advance)*
          (1-step(.05,.14,next.lift))*step(.10,.22,target[1-i].lift);
      });
    }
    const off=age-(s.dunkTakeoff??0);
    if(post&&!entry){
      // A set take has no incoming running support. Carry the actual
      // loaded shoes through extension before sweeping the heels back.
      if(off<=0){
        const feet=shoes(b,f);
        standing=feet.every(h=>h.lift<.025)
          ?{slot:p.index,action,feet,axis,hip:world(f.pose[0].at,f,b)}:undefined;
      }else if(standing&&off<.134){
        const feet=shoes(b,f);
        const rise=world(f.pose[0].at,f,b).sub(standing.hip);
        const u=step(-.004,.134,off);
        for(const [i,foot]of feet.entries()){
          const old=standing.feet[i];
          foot.at.lerp(old.at.clone().add(rise),1-u);
          foot.yaw=old.yaw+wrap(foot.yaw-old.yaw)*u;
          foot.pitch=mix(old.pitch,foot.pitch,u);
        }
        f.pose=fresh(f.pose);legs(b,f,feet);
      }
    }
    if(entry&&age<(post?(s.dunkTakeoff??0)+.426:.15)){
      const feet=shoes(b,f);
      let changed=false;
      for(const [i,foot]of feet.entries()){
        const old=entry.feet[i];
        let planted=old.lift<.033;
        if(post){
          // Turn over the loaded shoe, lift the opposite thigh and fold
          // the heel underneath. The live takeoff time leads the action.
          const axis=entry.axis.clone().normalize(),size=b.height/2;
          const lateral=v(axis.z,0,-axis.x),side=sides[i];
          const hip=world(f.pose[0].at,f,b);
          // On the long one-handed gather the old support can already
          // be well behind the hips. Bring the high, leading shoe down
          // into the cut and release the rear foot instead of dragging it.
          const change=paid&&entry.feet.some(h=>h.lift<.055&&h.at.clone().sub(entry!.hip).dot(axis)<-.13)
            &&entry.feet.some(h=>h.lift>.09&&h.at.clone().sub(entry!.hip).dot(axis)>.055);
          const duration=s.dunkTakeoff??0;
          // A fast gather can cover the same distance in eight ticks.
          // Keep the decision on the incoming pace through the airborne turn.
          const long=duration>.14||(duration>=.125&&entry.axis.length()*duration>.78*size);
          const exchange=!paid&&long
            &&entry.feet.some(h=>h.lift<.012&&h.at.clone().sub(entry!.hip).dot(axis)<-.13)
            &&entry.feet.some(h=>h.lift>.10&&h.at.clone().sub(entry!.hip).dot(axis)>.05);
          if(change||exchange)planted=old.lift>.09;
          const end=step(.153,.41,off);
          const drive=step(-.076,.118,off);
          const heading=Math.atan2(axis.x,axis.z)+side*.09;
          const pitch=planted?.80:.36;
          const back=planted?-.423:.221;
          const goal=hip.clone().addScaledVector(axis,back*size)
            .addScaledVector(lateral,side*(b.hip*b.unit+.029*size));
          goal.y-=size*(planted?.761:.566);
          let next=foot.at.clone(),turn=foot.yaw,roll=foot.pitch;
          if(!planted&&entry.action!==A.ShotGather){
            // The layup animation carries a small root lead. Release
            // it over the opening stride as the game turns to the rim.
            const from=entry.hip.clone().addScaledVector(entry.axis,age);
            next.addScaledVector(from.sub(hip),1-step(.018,.123,age));
          }
          if(planted){
            const push=step(-.082,.043,off);
            const meet=change?step(0,.051,age):old.lift>.009?step(0,.042,age):0;
            const reach=old.lift>.009?.83:.13;
            const plant=entry.hip.clone().addScaledVector(axis,.524*size).addScaledVector(lateral,side*.148*size);
            const seat=paid?old.at.clone().lerp(plant,change?meet:0):
              old.at.clone().lerp(foot.at,meet*reach*(1-step(.004,.086,off)));
            seat.addScaledVector(axis,.108*size*push);
            roll=mix(old.pitch,.703,push);
            turn=old.yaw+wrap(heading-old.yaw)*step(0,.161,age);
            seat.y=soleHeight(roll)*b.unit+old.lift*(1-meet);
            next=seat;
          }
          if(paid&&!planted){
            next.lerp(old.at,1-step(.009,.119,age));
            if(change&&old.lift<.012){
              const peel=step(.014,.066,age)*(1-step(.072,.134,age));
              roll+=.35*peel;
            }
            next.y=Math.max(next.y,soleHeight(roll)*b.unit);
          }
          if(exchange){
            // The remaining run exceeds the rear leg's reach. Roll
            // off that toe and drive the leading foot under the hips
            // for the actual launch. Both contacts follow the court.
            const strike=clamp(.55*duration,.082,.103);
            if(planted){
              const u=clamp(age/strike);
              const meet=1-(1-u)*(1-u);
              const target=entry.hip.clone().addScaledVector(axis,speed*strike+.18*size);
              target.addScaledVector(lateral,side*.145*size);
              next.copy(old.at).lerp(target,meet);
              const push=step(-.059,.037,off);
              roll=mix(mix(old.pitch,.13,meet),.73,push);
              next.addScaledVector(axis,.089*size*push);
              next.y=soleHeight(roll)*b.unit+old.lift*(1-u);
              turn=old.yaw+wrap(heading-old.yaw)*step(0,.13,age);
            }else{
              const peel=step(0,.079,age);
              const stride=step(.008,duration+.030,age);
              next.copy(old.at).addScaledVector(axis,.14*size*peel);
              const high=hip.clone().addScaledVector(axis,.183*size);
              high.addScaledVector(lateral,side*(b.hip*b.unit+.035*size));
              next.lerp(high,stride);
              roll=mix(old.pitch,.85,peel);
              turn=old.yaw+wrap(heading-old.yaw)*stride;
              next.y=soleHeight(roll)*b.unit+old.lift*(1-peel)+.16*size*stride;
            }
          }
          const weight=planted?step(-.031,.154,off):drive;
          next.lerp(goal,weight);
          const travel=1-end;
          foot.at.lerp(next,travel);
          foot.pitch=mix(foot.pitch,mix(roll,pitch,weight),travel);
          foot.yaw+=wrap(turn+wrap(heading-turn)*weight-foot.yaw)*travel;
          if(planted&&off>0&&off<.26){
            const root=world(f.pose[legJoint(side)].at,f,b);
            const flex=.31+.63*step(.008,.18,off);
            const leg=hipY-ankleY;
            const span=Math.sqrt(leg*leg-2*(hipY-kneeY)*(kneeY-ankleY)*(1-Math.cos(flex)))*b.unit;
            const distance=foot.at.distanceTo(root);
            if(distance>span)foot.at.lerp(root,(1-span/distance)*(1-step(.165,.26,off)));
          }
          foot.at.y=Math.max(foot.at.y,soleHeight(foot.pitch)*b.unit);
          changed=true;
          continue;
        }
        // A fast diagonal pickup can be crossing the lane on the last
        // toe. Reach for the floor along the approach before turning in.
        if(gather&&carry===i){
          const toward=entry.axis.clone().normalize();
          const across=v(toward.z,0,-toward.x);
          const along=old.at.clone().sub(entry.hip).dot(toward);
          const arriving=along>0;
          // Reach into an inside cut while the foot is airborne. Once
          // loaded it should already be pointing into the jump.
          const inside=arriving&&sides[i]*Math.sin(bend)<-.68;
          const post=arriving&&!inside?foot.at:entry.hip.clone()
            .addScaledVector(entry.axis,inside?.172:.101)
            .addScaledVector(across,sides[i]*(inside?.18:.142)*b.height/2);
          const t=clamp((age+.01)/.101);
          const beat=Math.sin(Math.PI*t);
          const to=old.at.clone().lerp(post,t*(1+.51*(1-t)*(2*t-1)));
          const pitch=mix(old.pitch,0,t)+.42*beat;
          const blend=arriving?t:step(.109,.152,age);
          const angle=Math.atan2(toward.x,toward.z);
          foot.at.lerp(to,arriving?1:1-blend);
          foot.yaw=old.yaw+wrap(angle+.11*sides[i]-old.yaw)*t+wrap(foot.yaw-angle-.11*sides[i])*blend;
          foot.pitch=mix(pitch,foot.pitch,blend)+(arriving?0:.29*step(.103,.15,age));
          foot.at.y=soleHeight(foot.pitch)*b.unit+
            (arriving?mix(old.lift,inside?0:foot.lift,t)+.073*beat:mix(old.lift*(1-t)+.073*beat,foot.lift,blend*.44));
          changed=true;
          continue;
        }
        const w=planted?step(-.005,.097,age):
          1-Math.pow(1-clamp((age+1/60)/.123),1.58);
        const line=foot.at.clone().lerp(old.at,1-w);
        if(planted&&gather&&age<.069){
          const ahead=line.clone().sub(old.at).dot(entry.axis);
          if(ahead<0)line.addScaledVector(entry.axis,-ahead/Math.max(.01,entry.axis.lengthSq()));
        }
        foot.at.copy(line);
        foot.yaw=old.yaw+wrap(foot.yaw-old.yaw)*w;
        foot.pitch=mix(old.pitch,foot.pitch,w);
        // A cutting gather is already approaching the turn. Place
        // the reaching foot into that lane before the heel comes down.
        if(!planted&&gather){
          const direction=entry.axis.clone().normalize();
          const across=v(direction.z,0,-direction.x);
          const cut=Math.sin(bend)*step(.008,.098,age);
          foot.at.addScaledVector(across,cut*.211);
          foot.yaw+=cut*.51;
        }
        const push=release?.[i]??0;
        const roll=push*Math.sin(Math.PI*step(-.019,.082,age));
        const lift=push*Math.sin(Math.PI*step(-.002,.098,age));
        foot.pitch+=.54*roll;
        foot.at.y=soleHeight(foot.pitch)*b.unit+mix(old.lift,foot.lift,w)+.105*lift;
        if(gather&&carry>=0&&planted&&age<.094){
          // Roll the last toe as the other leg opens. The trailing knee
          // must have room to fold before the hip overtakes the heel.
          const dir=entry.axis.clone().normalize();
          const behind=entry.hip.clone().sub(old.at).dot(dir);
          const heel=step(.15,.30,behind)*step(-.018,.033,age)*(1-step(.038,.089,age));
          foot.at.addScaledVector(dir,.091*heel);
          const rolled=foot.pitch+.54*heel;
          foot.at.y+=(soleHeight(rolled)-soleHeight(foot.pitch))*b.unit;
          foot.pitch=rolled;
        }
        if(push&&age>.105&&previous){
          // Take weight on the shoe that just landed. In particular
          // a turn at the end of the lane must not walk it sideways.
          const seat=previous.feet[i];
          foot.at.lerp(seat.at,push);
          foot.pitch=mix(foot.pitch,seat.pitch,push);
          foot.yaw+=wrap(seat.yaw-foot.yaw)*push;
        }
        changed=true;
      }
      if(changed){f.pose=fresh(f.pose);legs(b,f,feet);}
    }else entry=undefined;
    last={slot:p.index,action,feet:shoes(b,f),axis,hip:world(f.pose[0].at,f,b)};
  }
  return {apply,reset};
}
