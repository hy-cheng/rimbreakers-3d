import { inMotion } from '../../2d/anticipation';
import { Quaternion, type Vector3 } from 'three';
import { EWebAction as A, PlayPhase, WebActionFlags as Flag, type MatchState } from '../../../sim/types';
import { Joint, hipY, kneeY, ankleY, smooth, clamp, v, digitIndex } from '../../toon/mesh';
import { chain, grip, reach } from '../../toon/rig';
import { soleHeight } from '../../toon/shoes';
import type { Body } from '../../toon/roster';
import type { Frame } from '../performance';

type Actor = { frame?: Frame; b: Body };
type Foot = { j: Joint; point: Vector3; rotation: Quaternion; low: number; receive?: Vector3 };
type Load = { actor: Actor; carrier: Actor; feet: Foot[]; hip: Vector3; clock: number };
type Step = { load: Load; brace?: Vector3; start: number };

function floor(q: Quaternion) {
  return soleHeight(-Math.asin(clamp(v(0,0,1).applyQuaternion(q).y,-1,1)));
}

function seat(f: Frame, u: number, step: Step, age: number) {
  const {load,brace}=step;
  // A grounded poster sends the defender sideways while the clock holds.
  // Let the trunk take that impulse over the last two steps of the fall.
  const offset=brace ? brace.clone().multiplyScalar(1-smooth((age+1.45)/4.25))
                     : v(0,-.072*(1-smooth(age/3)),0);
  const pose=f.pose=f.pose.map(j=>({at:j.at.clone().addScaledVector(offset,1/u),rotation:j.rotation.clone()}));
  for (const leg of load.feet) {
    const j=leg.j;
    const endFloor=floor(pose[j].rotation);
    const shoe=pose[j];
    const raw=shoe.at.clone().add(f.origin).multiplyScalar(u).sub(offset);
    const post=leg.low<.012;
    const from=brace ? smooth((age+1)/(post?5:3.5)) : smooth((age+1)/(post?6:5));
    const to=leg.point.clone().lerp(raw,from);
    shoe.rotation.slerp(leg.rotation,1-from);
    const bottom=floor(shoe.rotation)*u;
    const low=raw.y-endFloor*u;
    if (brace) {
      if (post) {
        const sweep=smooth((age+.42)/4.35);
        to.copy(leg.point).lerp(raw,sweep);
        to.y=bottom+Math.sin(Math.PI*sweep)*.135*smooth(age)+low*sweep;
      } else {
        // Catch the stumble on the other instep before both legs tuck.
        leg.receive??=leg.point.clone().lerp(raw,.70);
        to.copy(leg.point).lerp(leg.receive,smooth((age+1)/2))
          .lerp(raw,smooth((age-2)/2));
        to.y=bottom+leg.low*(1-smooth(age))+low*smooth((age-2)/2);
      }
    } else {
      // Drive off the loaded shoe. The trailing knee can fold immediately.
      to.y=bottom+leg.low*(1-from)+low*(post?.20+.80*smooth(age/4):.68+.32*smooth(age/3));
    }
    const base=pose[j-2].at.clone();
    const end=to.multiplyScalar(1/u).sub(f.origin);
    // Reserve a bend and release the toe when the post has run out of reach.
    const span=(hipY-ankleY)*.977, dx=base.x-end.x, dz=base.z-end.z;
    end.y=Math.max(end.y,base.y-Math.sqrt(Math.max(0,span*span-dx*dx-dz*dz)));
    const forward=v(0,0,1).applyQuaternion(shoe.rotation).setY(0).normalize();
    const side=v(1,0,0).applyQuaternion(shoe.rotation);
    shoe.at.copy(reach(pose,j-2,base,end,forward,hipY-kneeY,kneeY-ankleY,side));
  }
}

export function createChallengeRise() {
  let load:Load|undefined, step:Step|undefined;
  function reset() {load=undefined;step=undefined;}
  function apply(s:MatchState,actors:readonly Actor[]) {
    const p=s.players[s.dunkChallenger??-1], carrier=actors[s.owner], actor=actors[p?.index];
    const f=actor?.frame;
    if (s.phase!==PlayPhase.Dunk || !p || !carrier || p.actionPartner!==s.owner ||
        s.stop || s.paused || !f || f.guided || f.contact) return reset();
    const u=actor.b.unit;
    const point=(j:Joint)=>f.pose[j].at.clone().add(f.origin).multiplyScalar(u);
    if (p.actionId===A.Closeout || p.actionId===A.Contest) {
      step=undefined;
      const feet=[Joint.RFoot,Joint.LFoot].map(j=>{
        const rotation=f.pose[j].rotation.clone(),at=point(j);
        return {j,rotation,point:at,low:at.y-u*floor(rotation)};
      });
      load=!p.z && !p.down && feet.some(k=>k.low<.012)
        ? {actor,carrier,feet,hip:point(Joint.Hip),clock:s.live} : undefined;
      return;
    }
    if (p.actionId!==A.Block) return reset();
    if (load) {
      const dt=s.live-load.clock;
      if (dt<=0 || dt>.025) return reset();
      const hit=load.hip.clone().sub(point(Joint.Hip)).setY(0);
      // A short shove can still sweep the post out from under a turned hip.
      const swept=load.feet.some(k=>k.low<.012 && k.point.clone().sub(point(k.j)).setY(0).length()>.25);
      if (p.down && !p.z && s.freeze && (p.actionFlags&Flag.Poster) && (hit.length()>.24||swept)) {
        step={load,brace:hit,start:s.live};
      } else if (s.ultimate && p.z>.1 && !(p.actionFlags&Flag.ContactActive) && swept) {
        step={load,start:s.live};
      }
      load=undefined;
    }
    if (!step) return;
    const age=(s.live-step.start)*60;
    if (actor!==step.load.actor || carrier!==step.load.carrier || age<0 || age>=5 ||
        (!step.brace && (!p.z || p.actionFlags&Flag.ContactActive))) return reset();
    seat(actor.frame={...f},u,step,age);
  }
  return {apply,reset};
}

// A block attempt can outlast a chest pass. The defender is still
// airborne when the target changes to the receiver. Let the missed
// block clear the passer, then give the near foot a clear landing.
export function createPassBlock(){
  const tracks=new Map<number,{serial:number;passer:number;landing:number;shift:Vector3;feet:number[]}>();
  function reset(){tracks.clear();}
  function apply(s:MatchState,actors:readonly Actor[]){
    for(const p of s.players){
      const i=p.index,actor=actors[i],f=actor.frame;
      let track=tracks.get(i);
      const blocking=p.actionId===A.Block&&p.z>0;
      const returning=track&&s.live>=track.landing-.001&&s.live-track.landing<.92&&
        !p.air&&!p.z&&p.actionId!==A.Dribble&&(p.actionId<=A.Contest||p.actionId===A.DenyStance);
      if(!blocking&&!returning||p.down||p.stun||!f||f.guided||f.contact||
          s.oop||s.ultimate||s.blocked||s.stop){
        tracks.delete(i);
        continue;
      }
      if(!track||blocking&&track.serial!==p.actionSerial){
        tracks.delete(i);
        const other=s.players[p.actionPartner];
        if(!other||other.team===p.team||other.actionId<A.PassChest||other.actionId>A.PassLob||
           !(other.actionFlags&Flag.ReleasePassed)||other.z)continue;
        track={serial:p.actionSerial,passer:other.index,landing:s.live+(p.actionSpan-p.actionAge),shift:v(),feet:[0,0]};
        tracks.set(i,track);
      }
      const other=actors[track.passer],body=other?.frame;
      if(!body)continue;
      const u=actor.b.unit;
      const centre=f.pose[Joint.Hip].at.clone().add(f.origin).multiplyScalar(u);
      const head=body.pose[Joint.Head].at.clone().add(body.origin).multiplyScalar(other.b.unit);
      const away=centre.sub(head).setY(0);
      const gap=away.length();
      const room=u*20+other.b.unit*10;
      const amount=Math.min(.40,Math.max(0,room-gap))*smooth(p.z/.81)*smooth(gap/.135);
      // The pass is already out. Preserve the live reach at the peak.
      // Ease away on the descent and keep that landing when the
      // simulation clears the block and its partner on the same tick.
      const age=s.live-track.landing;
      if(blocking){
        const carry=smooth((.235+age)/.20);
        track.shift.copy(away).multiplyScalar(carry*clamp(room+.105-gap,0,.257)/Math.max(gap,.19));
      }
      if(!amount&&!track.shift.lengthSq())continue;
      const axis=v(-away.z,0,away.x).normalize();
      const turn=new Quaternion().setFromAxisAngle(axis,amount/(u*36));
      const pivot=f.pose[Joint.Chest].at;
      const pose=f.pose.map(q=>({at:q.at.clone(),rotation:q.rotation.clone()}));
      for(const j of [Joint.Hip,Joint.Spine,Joint.RThigh,Joint.RShin,Joint.RFoot,Joint.LThigh,Joint.LShin,Joint.LFoot]){
        pose[j].at.sub(pivot).applyQuaternion(turn).add(pivot);
        pose[j].rotation.premultiply(turn);
      }
      if(!track.shift.lengthSq()){actor.frame={...f,pose};continue;}
      // Leave room for the passing shoulder as the contest comes
      // down. Recover over the landing without moving a planted sole.
      const bias=track.shift;
      const land=1-smooth((age-.015)/.16);
      const origin=f.origin.clone().addScaledVector(bias,land/u);
      for(const j of [Joint.RThigh,Joint.LThigh]){
        const root=pose[j].at,shoe=pose[j+2];
        const low=(shoe.at.y-floor(shoe.rotation))*u;
        const ix=j===Joint.LThigh?1:0;
        // A pivoting passer can sweep the toe across the landing
        // after the ankles have separated. Leave room for that turn.
        const unweight=smooth((age-.62-ix*.15)/.14);
        if(blocking){
          const point=shoe.at.clone().add(f.origin).multiplyScalar(u).setY(0);
          const distance=(foot:Joint)=>body.pose[foot].at.clone().add(body.origin).multiplyScalar(other.b.unit).setY(0).distanceTo(point);
          const pocket=body.pose[Joint.Hip].at.clone().add(body.origin).multiplyScalar(other.b.unit).setY(0);
          const pivot=smooth((.58-pocket.distanceTo(point))/.27);
          track.feet[ix]=Math.max(pivot,smooth((.295-Math.min(distance(Joint.RFoot),distance(Joint.LFoot)))/.23));
        }else if(age>.034){
          track.feet[ix]=Math.min(track.feet[ix],1-smooth((low-.005)/.088));
        }
        // If both feet stay down, take a short reset one foot at a time.
        const hold=track.feet[ix]*1.21*(1-unweight);
        const goal=shoe.at.clone().addScaledVector(bias,(hold-land)/u);
        goal.y+=Math.min(.048,bias.length()*.19)*track.feet[ix]*Math.sin(unweight*Math.PI)/u;
        const pole=pose[j+1].at.clone().sub(root);
        const axis=v(1,0,0).applyQuaternion(shoe.rotation);
        shoe.at.copy(reach(pose,j,root,goal,pole,hipY-kneeY,kneeY-ankleY,axis));
      }
      // Bring the near elbow down outside the passing shoulder.
      // Rotate both links before rebuilding the hand at the new wrist.
      const gather=smooth((age+.225)/.195)*(1-smooth((age-.03)/.105))*smooth((room+.11-gap)/.225);
      if(gather)for(const j of [Joint.RArm,Joint.LArm]){
        const shoulder=pose[j].at;
        const near=smooth((.72-shoulder.clone().add(f.origin).multiplyScalar(u).setY(0).distanceTo(head.clone().setY(0)))/.42);
        const down=v(away.x*near*1.53,-1,away.z*near*1.53).normalize();
        const fold=(a:number,w:number)=>{
          const d=pose[a+1].at.clone().sub(pose[a].at),r=d.length();
          return d.normalize().lerp(down,gather*w).normalize().multiplyScalar(r);
        };
        const elbow=fold(j,.14+near*.36).add(shoulder);
        const palm=fold(j+1,.29+near*.30).add(elbow);
        const rot=pose[j+2].rotation;
        chain(pose,j,shoulder,elbow,palm,v(1,0,0).applyQuaternion(pose[j].rotation));
        grip(pose,j,palm,v(0,-1,0).applyQuaternion(rot),v(0,0,1).applyQuaternion(rot),.15,.60);
      }
      actor.frame={...f,pose,origin};
    }
  }
  return {apply,reset};
}

// A defender can be denying a cutter just as a second defender closes.
// Only anticipate a pass through the occupied lane. These are off-ball
// corrections, applied after both performances have been sampled.
type Denial = {move:Vector3;feet:Vector3[];last?:Vector3[];arms:Quaternion[];released:number;shield:boolean;share:number};

function tuckInsideArm(pose:Frame['pose'],arm:Joint,shift:Vector3,unit:number,turns:Quaternion[],start:number,dt:number,denying:boolean,sweep?:Vector3[]){
  const shoulder=pose[arm].at;
  const to=shift.clone().normalize().negate();
  const inside=(j:number)=>to.dot(pose[j].at.clone().sub(shoulder))*unit;
  const weight=Math.min(1,shift.length()*unit/(denying?.12:.10))*smooth((Math.max(inside(arm+1),inside(arm+2))-.014)/.31);
  // Fold the inside elbow, keeping the forearm up. Filter the correction
  // in angle space so a change of marking hand cannot shorten a bone.
  const tuck=to.clone().multiplyScalar(-.81).setY(-1).normalize();
  const side=arm===Joint.RArm?1:-1;
  const high=tuck.clone().lerp(v(0,1,0),.94).addScaledVector(v(-to.z,0,to.x),side*.31).normalize();
  function fold(n:number,target:Vector3,w:number){
    const dir=pose[n+1].at.clone().sub(pose[n].at),span=dir.length();
    dir.normalize();
    const desired=new Quaternion().setFromUnitVectors(dir,dir.clone().lerp(target,w*weight).normalize());
    const angle=turns[start+n-arm];
    angle.rotateTowards(desired,Math.min(dt*9,angle.angleTo(desired)*(1-Math.exp(-dt*23))));
    dir.applyQuaternion(angle);
    // On an aerial miss, continue the raised arm past the ball.
    // One projection can otherwise turn it through the other jumper.
    if(sweep){
      const previous=sweep[start+n-arm]??=dir.clone();
      const turn=new Quaternion().setFromUnitVectors(previous,dir);
      dir.copy(previous).applyQuaternion(new Quaternion().rotateTowards(turn,dt*13));
      previous.copy(dir);
    }
    return dir.multiplyScalar(span);
  }
  const elbow=fold(arm,tuck,denying?.68:.54).add(shoulder);
  const wrist=fold(arm+1,high,denying?.68:.62).add(elbow);
  chain(pose,arm,shoulder,elbow,wrist,v(1,0,0).applyQuaternion(pose[arm].rotation));
  const offset=wrist.sub(pose[arm+2].at);
  pose[arm+2].at.add(offset);
  pose[arm+3].at.add(offset);
  const first=digitIndex(arm===Joint.RArm?-1:1,0);
  for(let n=first;n<first+19;n++)pose[n].at.add(offset);
}

export function createDenyRoom(){
  const offsets=new Map<number,Denial>();
  let last=-1;
  function reset(){offsets.clear();last=-1;}
  function apply(s:MatchState,actors:readonly Actor[]){
    const dt=last<0?0:s.live-last;
    if(dt<0||dt>.1||s.oop||s.stop||s.ultimate){reset();return;}
    last=s.live;
    const mobile=(a:number)=>a>=A.Walk&&a<=A.Sprint||a===A.Closeout;
    const clear=(i:number)=>{
      const p=s.players[i],f=actors[i].frame;
      return !p.z&&!p.down&&!p.stun&&!!f&&!f.guided&&!f.contact&&i!==s.owner;
    };
    for(const p of s.players){
      const i=p.index,handler=s.players[s.owner];
      const waiting=handler&&p.team!==handler.team&&(p.actionId===A.Idle||p.actionId===A.Walk);
      const beaten=handler&&p.team!==handler.team&&p.actionPartner===s.owner&&
        (p.actionId===A.DefenderBite||p.actionId===A.DefenderRecover)&&
        (handler.actionId===A.TT_Go_L||handler.actionId===A.TT_Go_R||handler.actionId===A.Dribble);
      if(!waiting&&!beaten&&p.actionId!==A.DenyStance&&p.actionId!==A.Contest&&!offsets.size)continue;
      const cross=handler&&(handler.actionId===A.Crossover_L||handler.actionId===A.Crossover_R);
      // The on-ball defender can arrive next to the denying guard
      // as the handler drives into a crossover. Make room for the
      // coming plant before either shoe takes the weight.
      const help=handler&&p.team!==handler.team&&(p.actionId===A.Walk||p.actionId===A.DenyStance)&&
        (cross||handler.actionId===A.Dribble&&Math.hypot(handler.vx,handler.vy)>5)&&
        Math.hypot(p.x-handler.x,p.y-handler.y)<1.12&&
        s.players.find(a=>a.index!==i&&a.team===p.team&&a.actionId===A.Closeout&&a.actionPartner===s.owner&&
          Math.hypot(a.x-p.x,a.y-p.y)<1);
      for(const q of s.players){
        const j=q.index;
        if(i===j)continue;
        const id=i*s.players.length+j;
        let pair=offsets.get(id);
        const same=p.team===q.team;
        const held=!!pair&&!same&&(q.actionId===A.Idle||q.actionId===A.Cut);
        const meeting=(p.actionId===A.DenyStance||!!help&&same)&&(mobile(q.actionId)||held)&&(same||p.actionPartner===j);
        // Two retreating defenders can arrive shoulder to shoulder.
        // Let the moving one step around the guard already set there.
        const gather=waiting&&same&&
          (q.actionId===A.Idle||mobile(q.actionId))&&q.actionId!==A.Closeout&&
          !offsets.has(j*s.players.length+i);
        // A floater's high knee and throwing arm need a little room.
        // Only the grounded defender gives way as the shooter rises.
        const finish=!same&&p.actionId===A.Contest&&p.actionPartner===j&&q.actionId===A.Floater;
        const shield=pair?.shield??((!!help||beaten)&&j===s.owner||finish);
        if(!meeting&&!pair&&!shield&&!gather)continue;
        const active=clear(i)&&(shield||clear(j));
        if(!active&&!pair)continue;
        const x=p.x-q.x,z=p.y-q.y,gap=Math.hypot(x,z);
        if(gap<.01){offsets.delete(id);continue;}
        const dx=q.vx-p.vx,dz=q.vy-p.vy;
        const closing=(dx*x+dz*z)/gap;
        const room=smooth((1.07-gap+clamp(.098*closing,0,.52))/.375);
        const contest=same&&p.actionId===A.Contest&&q.actionId===A.Contest;
        const until=contest?p.actionSpan-p.actionAge:finish?.116+.164*smooth((q.z-.28)/.26):1;
        let amount=0;
        if(active&&same&&(meeting||contest))amount=.22*room*smooth((until-.089)/.149);
        if(active&&gather&&!meeting)amount=.175*room;
        // Keep the space once the cutter has braked. Releasing it on
        // the first slow tick snaps the knees back into each other.
        if(active&&!same&&meeting)amount=(.12+.022*smooth((closing-2)/3))*room;
        if(shield){
          const pocket=(actors[i].b.unit+actors[j].b.unit)*23.5;
          if(active&&finish)amount=clamp(.973-gap,0,.248)*smooth((q.z-.09)/.32);
          // Give the recovering defender space to turn past the leading
          // shoulder on a jab. The handler keeps the whole driving line.
          if(active&&beaten&&j===s.owner){
            const turn=.199+.172*smooth((.84-gap)/.19);
            amount=clamp(pocket+.13-gap+clamp(.055*closing,0,.095),0,turn);
          }
          const guarding=p.actionId===A.Walk||p.actionId===A.DenyStance||p.actionId===A.Contest;
          if(active&&j===s.owner&&guarding&&(cross||q.actionId===A.ShotGather||q.actionId===A.Dribble))
            amount=clamp(pocket-gap+.055,0,q.actionId===A.Dribble?.105:.48);
        }
        if(!pair){
          if(!amount)continue;
          const crowded=same||s.players.some(a=>a.index!==i&&p.team===a.team&&Math.hypot(a.x-p.x,a.y-p.y)<1);
          if(same){
            // A helper is cutting across a nearly stationary teammate.
            if(gather&&!meeting){
              if(Math.hypot(p.vx,p.vy)>1.12||closing<2.56||gap>1.18||
                 Math.hypot(x-.143*dx,z-.143*dz)>.63)continue;
            }else if(q.actionId!==A.Closeout||Math.hypot(p.vx,p.vy)>1.36||Math.hypot(q.vx,q.vy)<(help?.76:1.8)||gap>.76||
              !help&&Math.abs(x*dz-z*dx)<gap*1.5)continue;
          }else if(!shield){
            if(q.actionId<A.Jog||q.actionId>A.Sprint||closing<4.6||p.actionAge<.042)continue;
            const lead=crowded?.185:.15;
            if(Math.hypot(x-lead*dx,z-lead*dz)>.50||q.vx*x+q.vy*z<.78*gap*Math.hypot(q.vx,q.vy))continue;
          }
          // With a third body in the gap the guard has to tuck an
          // elbow. Leave the cutter's running arm swing alone.
          const arms=Array.from({length:shield?0:same?8:crowded?4:0},()=>new Quaternion());
          pair={move:v(),feet:[v(),v(),v(),v()],arms,shield,share:0,released:0};
          offsets.set(id,pair);
        }
        // Reaching back into the cutter's path is unsafe while they
        // wait shoulder to shoulder for the next off-ball cue.
        if(held&&!shield&&!pair.arms.length)pair.arms=Array.from({length:4},()=>new Quaternion());
        const shift=pair.move,ahead=same?.065:shield&&q.actionId===A.Dribble?.047:0;
        const target=v(x-ahead*dx,0,z-ahead*dz).setLength(amount);
        if(shield){
          const helper=s.players.find(h=>h.team===p.team&&h.index!==i&&h.actionPartner===j&&(h.actionId===A.Closeout||h.actionId===A.Contest));
          if(helper){
            const tangent=v(-z,0,x).normalize();
            const away=v(p.x-helper.x,0,p.y-helper.y).normalize().dot(tangent);
            target.addScaledVector(tangent,amount*.26*away);
          }
        }
        const recoiling=shield&&p.actionId===A.Stun&&!p.z&&!p.down&&!!actors[i].frame;
        const rate=recoiling?1.06:shield?3.2:same?1.73:amount?2.65:1.08;
        shift.add(target.sub(shift).multiplyScalar(1-Math.exp(-37*dt)).clampLength(0,rate*dt));
        pair.released=amount?0:pair.released+dt;
        if(shift.lengthSq()<1e-6&&pair.feet.every(d=>d.lengthSq()<1e-5)){offsets.delete(id);continue;}
        // Give more of the adjustment to the helper when the mark is close.
        const mark=s.players[p.actionPartner];
        const give=mark&&same?smooth((1.33-Math.hypot(mark.x-p.x,mark.y-p.y))/.52):0;
        pair.share+=clamp(give-pair.share,-dt*9,dt*9);
        const pressure=pair.share;
        for(const k of shield?[i]:[i,j]){
          const first=k===i?0:2;
          // A catch can interrupt a cut before this pair has separated.
          // Unwind the lateral correction through the next support
          // instead of putting the receiver straight back on the root.
          const player=s.players[k];
          // The jab can stun a defender mid-turn. Carry the existing
          // separation into that recoil instead of snapping to the root.
          const hold=!recoiling&&!clear(k);
          if(hold&&(!actors[k].frame||player.z||player.down||player.stun)){
            pair.feet[first].set(0,0,0);
            pair.feet[first+1].set(0,0,0);
            continue;
          }
          const a=actors[k],f=a.frame!,u=a.b.unit;
          if(beaten&&shield)pair.last??=[v(),v()];
          const move=shift.clone().multiplyScalar((k===i?1-.54*pressure:-1-.47*pressure)/u);
          const origin=f.origin.clone().add(move);
          const pose=f.pose.map(q=>({at:q.at.clone(),rotation:q.rotation.clone()}));
          // Place the lifted inside shoe out of the path. A helper going
          // up to contest cannot take the other defender's plant along.
          for(const leg of [Joint.RThigh,Joint.LThigh]){
            const shoe=pose[leg+2],root=pose[leg].at;
            const low=(shoe.at.y-floor(shoe.rotation))*u;
            const carry=pair.feet[first+(leg===Joint.LThigh?1:0)];
            const free=smooth((low-.008)/.052);
            const outside=shoe.at.clone().sub(pose[Joint.Hip].at).dot(move.clone().normalize())*u;
            const near=same?smooth((.12-outside)/.31):1;
            const aim=move.clone().multiplyScalar((same?1.32:finish?.92:shield?1.2:1)*near*smooth((until-.12)/.152));
            const release=smooth((pair.released-.62-(leg===Joint.RThigh?.16:0))/.14);
            const resetHeight=Math.min(.065,carry.length()*u*.75)*Math.sin(Math.PI*release);
            const follow=1-Math.exp(-dt*53*Math.max(free,release));
            carry.add(aim.sub(carry).multiplyScalar(follow).clampLength(0,dt*3.4/u));
            const goal=shoe.at.clone().add(carry).sub(move);
            goal.y+=resetHeight/u;
            const last=pair.last?.[leg===Joint.LThigh?1:0];
            if(recoiling&&last&&player.actionAge<.14){
              const lift=goal.y;
              goal.add(origin).sub(last).clampLength(0,dt*9.8/u).add(last).sub(origin);
              goal.y=lift;
            }
            const axis=v(1,0,0).applyQuaternion(shoe.rotation);
            const ray=shoe.at.clone().sub(root).normalize();
            const bend=pose[leg+1].at.clone().sub(root);
            bend.addScaledVector(ray,-bend.dot(ray));
            shoe.at.copy(reach(pose,leg,root,goal,bend,hipY-kneeY,kneeY-ankleY,axis));
            last?.copy(shoe.at).add(origin);
          }
          if(hold){
            // Keep the grip in world space. Bend the elbow first and
            // follow with the shoulder only on a fully extended reach.
            for(const j of [Joint.RArm,Joint.LArm]){
              const root=pose[j].at,hinge=pose[j+1].at,wrist=pose[j+2].at;
              const upper=root.distanceTo(hinge),fore=hinge.distanceTo(wrist);
              const dir=wrist.clone().sub(root).normalize();
              const bend=hinge.clone().sub(root);
              bend.addScaledVector(dir,-bend.dot(dir));
              const target=wrist.clone().sub(move);
              const ray=target.clone().sub(root).clampLength(Math.abs(upper-fore)+.001,upper+fore-.009);
              root.subVectors(target,ray);
              reach(pose,j,root,target,bend,upper,fore,v(1,0,0).applyQuaternion(pose[j].rotation));
              wrist.sub(move);pose[j+3].at.sub(move);
              const firstDigit=digitIndex(j===Joint.RArm?-1:1,0);
              for(let n=firstDigit;n<firstDigit+19;n++)pose[n].at.sub(move);
            }
          }else if(first*2<pair.arms.length&&shift.lengthSq()>1e-7){
            tuckInsideArm(pose,Joint.RArm,move,u,pair.arms,first*2,dt,!same);
            tuckInsideArm(pose,Joint.LArm,move,u,pair.arms,first*2+2,dt,!same);
          }
          a.frame={...f,pose,origin};
        }
      }
    }
  }
  return {apply,reset};
}

// The shot contest can start from a wide plant. Take that exact pose
// into the jump, roll over the loaded toe and close the gap in flight.
// Keep the swat hand and the simulation's jump height and contact clock.
export function createContestLaunch(){
  const room=createContestRoom();
  type Mark={j:Joint;at:Vector3;pole:Vector3;rotation:Quaternion;span:number;low:number;lastContact:number;dy:number};
  const loads=new Map<number,{feet:Mark[];time:number;span:number;speed:number;hip:number;spine:Vector3;
    rise?:{post:number;collect:boolean;drop:number;first:number}}>();
  function reset(){loads.clear();room.reset();}
  function apply(s:MatchState,actors:readonly Actor[]){
    if(s.stop||s.paused||s.oop||s.ultimate){reset();return;}
    if(s.freeze||s.blocked){
      // A swat ends the reach. The other helper is still in flight.
      loads.clear();room.apply(s,actors);return;
    }
    for(const p of s.players){
      const i=p.index,actor=actors[i],f=actor.frame,u=actor.b.unit;
      if(!f||p.stun||p.down||f.contact||f.guided){loads.delete(i);continue;}
      const speed=Math.hypot(p.vx,p.vy);
      const movingHelp=(p.actionId===A.GuardShuffleL||p.actionId===A.GuardShuffleR||p.actionId===A.Jog)&&speed>2.55;
      const closing=p.actionId===A.Contest||p.actionId===A.Closeout||movingHelp;
      if(closing&&!p.z){
        const previous=loads.get(i);
        const feet=[Joint.RFoot,Joint.LFoot].map(j=>{
          const q=f.pose[j],rotation=q.rotation.clone();
          const ray=q.at.clone().sub(f.pose[j-2].at).normalize();
          const pole=f.pose[j-1].at.clone().sub(f.pose[j-2].at);
          pole.addScaledVector(ray,-ray.dot(pole)).normalize();
          const low=q.at.y-floor(rotation),old=previous?.feet[j===Joint.RFoot?0:1];
          const lastContact=low*u<.014?s.live:old?.lastContact??-1;
          return {j,rotation,pole,span:q.at.distanceTo(f.pose[j-2].at),at:q.at.clone().add(f.origin),
            low,lastContact,dy:old?(low-old.low)*u:0};
        });
        loads.set(i,{time:s.live,feet,span:0,speed,spine:f.pose[Joint.Head].at.clone().sub(f.pose[Joint.Hip].at).normalize(),hip:(f.pose[Joint.Hip].at.y+f.origin.y)*u});
        continue;
      }
      const load=loads.get(i);
      if(!load)continue;
      const age=s.live-load.time;
      // The replay sampler interpolates elevation before changing the
      // action. Let the legs start extending on that partial tick but
      // preserve the last real tread contact for the block itself.
      if(!load.span&&closing&&!p.air&&p.z>0&&age>0&&age<.017){
        const pose=f.pose.map(q=>({at:q.at.clone(),rotation:q.rotation.clone()}));
        const rise=(pose[Joint.Hip].at.y+f.origin.y)*u-load.hip;
        const origin=f.origin.clone();
        origin.y-=clamp(rise-age*7.1,0,p.z)/u;
        for(const {j,at,pole,rotation} of load.feet){
          const shoe=pose[j],root=pose[j-2].at;
          shoe.rotation.copy(rotation);
          const goal=at.clone().sub(origin);
          goal.y+=Math.min(p.z,age*2.15)/u;
          const axis=v(1,0,0).applyQuaternion(rotation);
          shoe.at.copy(reach(pose,j-2,root,goal,pole,hipY-kneeY,kneeY-ankleY,axis));
        }
        actor.frame={...f,pose,origin};
        continue;
      }
      const target=s.players[p.actionPartner]?.actionId;
      if(p.actionId!==A.Block||!p.z||age<=0||age>(load.rise?.16:.14)||!target||
        !(target>=A.ShotGather&&target<=A.Putback||target>=A.PassChest&&target<=A.PassLob)){
        loads.delete(i);
        continue;
      }
      if(!load.span){
        const spread=Math.max(...load.feet.map(({j,at})=>at.clone().sub(f.pose[j].at).sub(f.origin).setY(0).length()*u));
        const fast=load.speed>2.55&&target>=A.ShotGather&&target<=A.ScoopLayup;
        if(age>.04||!fast&&spread<.115){loads.delete(i);continue;}
        if(fast){
          const [a,b]=load.feet;
          const foot=a.low<=b.low?a:b;
          // If a closeout was between contacts when the jump began,
          // let the descending foot take the weight. An already rolled
          // toe carries the previous push without a second landing.
          const collect=foot.low*u>.012&&foot.low*u<.153&&
            (foot.dy<-.002||s.live-foot.lastContact>.073&&foot.low*u<.121);
          const rise=(f.pose[Joint.Hip].at.y+f.origin.y)*u-load.hip;
          load.rise={post:foot.j,collect,drop:clamp(rise-age*(collect?1.15:5.3),0,.223),first:age};
        }
        load.span=clamp(.064+spread*.136,.091,.14);
      }
      const push=load.rise;
      const duration=push?.16:load.span;
      const phase=age/duration;
      if(phase>=1){loads.delete(i);continue;}
      const press=push?smooth((push.first+.022-age)/.022)*Math.min(1,push.first*60)*(push.collect?.052:.032):0;
      const drop=push?Math.max(0,push.drop-press)*(1-smooth((age-push.first)/(duration-push.first))):0;
      const pose=f.pose.map(q=>({at:q.at.clone(),rotation:q.rotation.clone()}));
      if(push&&age<.091){
        const hip=pose[Joint.Hip].at;
        const spine=pose[Joint.Head].at.clone().sub(hip).normalize();
        const bend=new Quaternion().slerp(new Quaternion().setFromUnitVectors(spine,load.spine),
          .58*(1-smooth(age/.086)));
        for(let j=Joint.Spine;j<=Joint.Head;j++){
          pose[j].at.sub(hip).applyQuaternion(bend).add(hip);
          if(j!==Joint.Head)pose[j].rotation.premultiply(bend);
        }
        for(const arm of [Joint.RArm,Joint.LArm]){
          const root=pose[arm].at;
          const change=root.clone().sub(hip).applyQuaternion(bend).add(hip).sub(root);
          for(let j=arm;j<=arm+3;j++)pose[j].at.add(change);
          const first=digitIndex(arm===Joint.RArm?-1:1,0);
          for(let j=first;j<first+19&&j<pose.length;j++)pose[j].at.add(change);
        }
      }
      for(const {j,at,pole,rotation,low,span:from} of load.feet){
        const shoe=pose[j],root=pose[j-2].at;
        const high=shoe.at.y-floor(shoe.rotation);
        const planted=1-smooth((low*u-.018)/.078);
        const t=smooth(phase);
        const nextAxis=shoe.at.clone().sub(root).normalize();
        const bend=pose[j-1].at.clone().sub(root);
        bend.addScaledVector(nextAxis,-bend.dot(nextAxis)).normalize();
        bend.lerp(pole,1-t);
        const roll=planted*.42*smooth(age/.025)*(1-smooth((age-.026)/.078));
        shoe.rotation.slerp(rotation,1-t).multiply(new Quaternion().setFromAxisAngle(v(1,0,0),roll));
        const goal=at.clone().sub(f.origin).lerp(shoe.at,t);
        goal.y=floor(shoe.rotation)+low*(1-t)+high-planted*Math.min(.163/u,high)*(1-smooth((age-.016)/(load.span-.016)));
        if(push){
          const drive=j===push.post;
          if(!drive)goal.lerp(shoe.at,clamp(1.39*phase)*(1-phase));
          const elapsed=age-push.first;
          const t=smooth(elapsed/.128);
          const top=high+f.origin.y-drop/u;
          const strike=push.collect&&drive;
          const start=strike?0:low+(drive?.035:.043)/u;
          const offset=(start+(drive?8.25:5.65)*elapsed/u)*(1-t)+Math.max(0,top)*t;
          goal.y=floor(shoe.rotation)+offset+drop/u-f.origin.y;
        }
        // Let the descending shoe reach its mark even on the first
        // sample of a high-refresh jump. Keep a soft knee under load.
        const stretch=push?.collect&&j===push.post?1:smooth(age/.027);
        const span=from+((hipY-ankleY)*.969-from)*stretch;
        const flat=(goal.x-root.x)**2+(goal.z-root.z)**2;
        goal.y=Math.max(goal.y,root.y-Math.sqrt(Math.max(0,span*span-flat)));
        const axis=v(1,0,0).applyQuaternion(shoe.rotation);
        shoe.at.copy(reach(pose,j-2,root,goal,bend,hipY-kneeY,kneeY-ankleY,axis));
      }
      const origin=f.origin.clone();
      origin.y-=drop/u;
      actor.frame={...f,pose,origin};
    }
    room.apply(s,actors);
  }
  return {apply,reset};
}

// Two help defenders can converge through each other on a jump shot.
// Read the first airborne displacement (game velocity is zero in the
// air). Give them separate lanes past the shooter and separate landings.
function createContestRoom(){
  type Jump={
    serial:number;target:number;first:Vector3;clock:number;time:number;land:number;
    begin:number;side:number;open:Vector3;arc:Vector3;set:Vector3;
    free:number[];arms:Quaternion[];sweep:Vector3[];
  };
  const tracks=new Map<number,Jump>();
  let last=-1;
  function reset(){tracks.clear();last=-1;}

  function plan(s:MatchState,i:number,t:Jump,dt:number){
    if(s.live<=t.clock||s.live-t.time>.115||t.side)return;
    const point=(k:number)=>v(s.players[k].x,0,s.players[k].y);
    const velocity=(k:number,u:Jump)=>point(k).sub(u.first).multiplyScalar(1/(s.live-u.clock));
    const step=velocity(i,t),remaining=t.land-s.live;
    const shooter=point(t.target),now=point(i);
    const end=now.clone().addScaledVector(step,remaining).sub(shooter);
    const d=end.length();
    // A lone closeout may end on the shooter's legs. Let the feet
    // swing clear on descent, leaving the initial reach alone.
    t.open.setScalar(0);t.set.setScalar(0);
    if(d>.074&&d<.642&&step.length()>1.4){
      const start=t.first.clone().sub(shooter);
      const turn=Math.sign(start.clone().cross(end).y);
      t.open.copy(end).lerp(start,.35).applyAxisAngle(v(0,1,0),-turn*.85).setLength(Math.min(.354,.701-d));
      t.set.copy(end).setLength(Math.min(.242,.698-d));
    }
    for(const [j,u] of tracks){
      if(i===j||t.target!==u.target||u.side||s.live<=u.clock||s.live-u.time>.15)continue;
      const relative=velocity(j,u).sub(step),gap=point(j).sub(now);
      const near=-gap.dot(relative)/Math.max(.01,relative.lengthSq());
      if(near<.05||near>Math.min(remaining,u.land-s.live))continue;
      const split=gap.addScaledVector(relative,near);
      if(split.length()>.45)continue;
      const meet=now.clone().addScaledVector(step,near).sub(shooter);
      const axis=v(-relative.z,0,relative.x).normalize();
      if(axis.dot(meet.clone().addScaledVector(split,.5))<0)axis.negate();
      const [outside,inside]=split.dot(axis)>0?[u,t]:[t,u];
      const away=outside.first.clone().sub(inside.first).normalize();
      const inner=meet.dot(axis)+Math.min(0,split.dot(axis));
      const extra=clamp(.66-inner,0,.31);
      outside.side=1;inside.side=-1;
      inside.begin=outside.begin=s.live-dt;
      outside.open.copy(axis).multiplyScalar(Math.min(.84,extra+.65-split.length()));
      inside.open.copy(axis).multiplyScalar(extra);
      inside.set.copy(axis).multiplyScalar(Math.min(.19,extra));
      outside.set.copy(axis).multiplyScalar(.206);
      outside.arc.copy(away).multiplyScalar(.238);
      inside.arc.copy(away).multiplyScalar(-.253);
      break;
    }
  }

  function apply(s:MatchState,actors:readonly Actor[]){
    const dt=last<0?0:s.live-last;
    if(dt<0||dt>.05){reset();return;}
    last=s.live;
    for(const p of s.players){
      const i=p.index,f=actors[i].frame;
      const old=tracks.get(i);
      const air=p.actionId===A.Block&&p.z>0;
      if(!air&&!old)continue;
      if(!f||f.contact||f.guided||p.down||p.stun||inMotion(s,i)?.swatIn||s.blocked&&s.actor===i||
         (!air&&old&&(p.z>0||p.actionId>A.Contest||s.live-old.land>.72))){
        tracks.delete(i);continue;
      }
      if(!air||old&&old.serial===p.actionSerial)continue;
      tracks.delete(i);
      if(s.blocked||s.freeze)continue;
      const target=s.players[p.actionPartner];
      if(!target||target.team===p.team||target.down||target.stun||
         (target.actionId!==A.ShotGather&&target.actionId!==A.Jumper)||
         !(p.actionAge<=.046&&p.actionSpan>.24))continue;
      tracks.set(i,{target:target.index,serial:p.actionSerial,first:v(p.x,0,p.y),clock:s.live,
        time:s.live-p.actionAge,land:s.live+p.actionSpan-p.actionAge,begin:s.live,side:0,
        arc:v(),open:v(),set:v(),free:[1,1],sweep:[],arms:[0,1,2,3].map(()=>new Quaternion())});
    }
    if(!s.blocked&&!s.freeze)for(const [i,t] of tracks)plan(s,i,t,dt);
    for(const [i,t] of tracks){
      const a=actors[i],f=a.frame!,p=s.players[i],u=a.b.unit;
      const age=s.live-t.time,down=s.live-t.land;
      const shift=v();
      if(t.side){
        const phase=smooth((s.live-t.begin)/.232)*(1-smooth((down+.133)/.251));
        shift.copy(t.open).multiplyScalar(phase);
        shift.addScaledVector(t.arc,smooth((s.live-t.begin)/.095)*(1-smooth((down+.263)/.178)));
      }else if(t.open.lengthSq()){
        shift.copy(t.open).multiplyScalar(smooth((age-.15)/.29)*(1-smooth((down-.025)/.205)));
      }
      const load=t.side?smooth((down+.065)/.17):smooth((down-.014)/.175);
      shift.lerp(t.set,load).multiplyScalar(1-smooth((down-.33)/.213));
      if(!shift.lengthSq()&&(!t.set.lengthSq()||down<=0||t.free.every(n=>n===0)))continue;
      const pose=f.pose.map(q=>({at:q.at.clone(),rotation:q.rotation.clone()}));
      const origin=f.origin.clone().addScaledVector(shift,1/u);
      // Unfold on approach, then let the hips finish falling after
      // contact. Carry each new plant until that foot steps again.
      const overhang=Math.min(...[Joint.LFoot,Joint.RFoot].map(j=>(pose[j].at.y-floor(pose[j].rotation))*u))-p.z;
      const preload=p.z?clamp(overhang,0,.119)*smooth((down+.163)/.135):0;
      const drop=p.z?0:.143*(1-Math.exp(-Math.max(0,down)*44))*(1-smooth((down-.053)/.187));
      origin.y-=(preload+drop)/u;
      const move=smooth((down+.098)/.098);
      if(move)for(const j of [Joint.RThigh,Joint.LThigh]){
        const hip=pose[j].at,shoe=pose[j+2];
        const k=j===Joint.RThigh?0:1;
        const lift=(shoe.at.y-floor(shoe.rotation))*u;
        const release=smooth((down-.427-.122*k)/.122);
        if(!p.z&&down>.016)t.free[k]=Math.max(t.free[k]-dt*14,Math.min(t.free[k],1-smooth((lift-.005)/.048)));
        const hold=t.free[k]*(1-release);
        const goal=shoe.at.clone().addScaledVector(shift,-move/u).addScaledVector(t.set,hold*move/u);
        goal.y+=(drop+.042*Math.sin(Math.PI*release)*t.free[k])/u;
        const pole=pose[j+1].at.clone().sub(hip),axis=shoe.at.clone().sub(hip).normalize();
        pole.addScaledVector(axis,-axis.dot(pole));
        shoe.at.copy(reach(pose,j,hip,goal,pole,hipY-kneeY,kneeY-ankleY,v(1,0,0).applyQuaternion(shoe.rotation)));
      }
      if(down<.21){
        const change=shift.clone().multiplyScalar(t.side*smooth((age-.092)/.106)*(1-smooth((down+.08)/.095))/u);
        tuckInsideArm(pose,Joint.RArm,change,u,t.arms,0,dt,true,t.sweep);
        tuckInsideArm(pose,Joint.LArm,change,u,t.arms,2,dt,true,t.sweep);
      }
      a.frame={...f,pose,origin};
    }
  }
  return {apply,reset};
}
