import type {Vector3} from 'three';
import { EWebAction as A, WebActionFlags as F, type MatchState, type PlayerState } from '../../../src/sim/types';
import {inMotion} from '../../../src/render/2d/anticipation';
import {place,type Pose} from '../../../src/render/toon/rig';
import {blendPose} from '../../../src/render/toon/bridge';
import type { Body } from '../../../src/render/toon/roster';
import { Joint, armLength, foreLength, clamp, mix, smooth, v } from '../../../src/render/toon/mesh';

// A poster can start its knockdown timer while the hand is still
// blocking. Leave that hit intact. Lower and stand on the Down clock.
export function createRecovery(b:Body){
  const soles=[-1,1].map(()=>({anchor:v(),keep:0,rise:0,depth:0,ahead:0,step:0}));
  const local=v(),lastReach=[0,0];
  const bones=armLength**2+foreLength**2,diameter=2*armLength*foreLength;
  const bend=(d2:number)=>Math.acos(clamp((d2-bones)/diameter,-1,1));
  let turn:Pose[number]['rotation'];
  let airLift=0,moveX=0,moveZ=0,progress=1,settle=1;
  let held:Pose|undefined;
  let foldRate=0,arm=0,restart=0;
  let overhead=false,post=0,heel=0,kick=0,wave=0,faceX=0,faceZ=0;
  const out={shiftX:0,shiftZ:0,travel:0,down:false,active:false,plant:false,level:10,back:0,eyes:0,push:0,seat:0,extra:0,soles,
    cushion(pose:Pose){
      if(!held||settle>=1)return;
      const height=held[Joint.Hip].at.y+(out.extra-airLift)/b.unit;
      const y=mix(height,pose[Joint.Hip].at.y,settle);
      const next=progress===0?held:blendPose(held,pose,progress);
      const extra=y-next[Joint.Hip].at.y;
      for(let i=0;i<pose.length;i++){
        place(pose,i,next[i].at,next[i].rotation);
        pose[i].at.y+=extra;
      }
    },
    // Protect the bracing palm as weight moves onto the seat. The
    // reaching arm stays free until its own wrist approaches the floor.
    brace(goal:Vector3,shoulder:Vector3,fingers:Vector3,normal:Vector3,pole:Vector3){
      if(!out.active)return 0;
      const index=arm++;
      const side=index===0?-1:1;
      // The checked arm stays aloft a beat after the opposite palm posts.
      // Lift in court space so the reclining chest cannot bury the hand.
      const surprise=side===-post?wave:0;
      if(surprise>0){
        // Open past the ear on a side hit. The lifted hand and
        // sneaker otherwise close in the same forward lane.
        const across=heel===post?9:-12;
        const forward=heel===post?10:-4;
        local.set(across*side*faceZ+forward*faceX,heel===post?23:29,forward*faceZ-across*side*faceX);
        goal.lerp(local,(heel===post?.73:.90)*surprise);
        pole.lerp(local.set(side*faceZ,-.52,-side*faceX),surprise);
        fingers.lerp(local.set(.31*side*faceZ,1,-.31*side*faceX),surprise).normalize();
        normal.lerp(local.set(faceX,0,faceZ),surprise).normalize();
      }
      // A checked hand is still near full extension on the last Block sample.
      // Ease that arm into a brace before supporting the body on that palm.
      if(foldRate>0){
        const from=bend(lastReach[index]),to=bend(goal.lengthSq());
        const angle=clamp(to,from-foldRate,from+foldRate);
        if(angle!==to)goal.setLength(Math.sqrt(bones+diameter*Math.cos(angle)));
      }
      if(restart>0){
        local.set(side*1.5,-3.1,12.5).applyQuaternion(turn);
        goal.lerp(local,restart*.72);
      }
      const y=goal.y+shoulder.y;
      const load=1-smooth((y-3.1)/6);
      if(load>0){
        pole.y+=.087*load;
        goal.y=mix(y,1.7,load)-shoulder.y;
        const away=local.copy(goal).setY(0).normalize();
        fingers.lerp(away,load).normalize();
        normal.lerp(local.set(0,-1,0),load).normalize();
      }
      return Math.max(load,surprise);
    },
    place(i:number,origin:Vector3,goal:Vector3){
      const f=soles[i];
      if(f.keep>0)goal.lerp(local.subVectors(f.anchor,origin).setY(0),f.keep);
      goal.x+=f.step*sx;
      goal.z+=f.step*sz;
      if(kick>0&&(i===1?1:-1)===heel){
        const reach=heel*(overhead?-3:4)*kick;
        goal.x+=faceZ*reach;
        goal.z-=faceX*reach;
      }
      return f.rise;
    }};
  let x=0,y=0,z=0,rate=0,serial=-1,lead=0,stopped=false;
  let top=44,start=0,velocity=0;
  let dx=0,dz=0,sx=0,sz=0,checkRun=false,veer=0;
  return (s:MatchState,p:PlayerState,dt:number,init:boolean,pose:Pose,origin:Vector3)=>{
    const id=p.actionId;
    const fresh=init||dt<=0||dt>.08;
    const lateral=fresh?0:(p.x-x)*p.faceY-(p.y-y)*p.faceX;
    const prior=z,travel=rate;
    const residual=airLift>0?out.extra:0;
    // Recoil ends with a planted stand. Keep the locomotion phase
    // on the unmodified game path through the stand and the next plant.
    out.travel=id===A.Down||id===A.Block&&p.down>0?Math.hypot(p.x/b.unit-x/b.unit,p.y/b.unit-y/b.unit):0;
    x=p.x;y=p.y;z=p.z;
    rate=fresh?0:(z-prior)/dt;
    out.down=id===A.Down||p.down>0&&id!==A.Block;
    const weight=out.down?1:0;
    out.level=10;
    kick=wave=0;
    out.shiftX=out.shiftZ=0;
    out.back=out.eyes=out.seat=weight;
    out.push=out.extra=0;out.active=out.plant=false;
    for(const f of soles){f.depth=f.ahead=weight;f.keep=f.rise=f.step=0;}
    const knocked=id===A.Block&&!!(p.actionFlags&F.Poster)&&p.down>0&&p.z<.01&&p.index!==s.owner;
    // A block can lose its simulation height when the contact clock stops.
    // Keep the last airborne pose through that stop, then finish the arc.
    progress=settle=1;
    if(fresh||(!knocked&&id!==A.Down)){
      moveX=moveZ=airLift=0;
    }else if(knocked){
      if(prior>.2){
        airLift=prior;
        held=pose.map(n=>({at:n.at.clone(),rotation:n.rotation.clone()}));
        // A teammate can run through the landing lane while this actor is
        // falling. Choose the free shoulder while both soles are still up.
        for(const other of s.players){
          if(other.index===p.index||other.team!==p.team)continue;
          const rx=other.x-p.x,rz=other.y-p.y;
          const across=other.vx*p.faceY-other.vy*p.faceX;
          if(Math.abs(across)<1.55)continue;
          const until=-(rx*p.faceY-rz*p.faceX)/across;
          const front=(rx+until*other.vx)*p.faceX+(rz+until*other.vy)*p.faceY;
          if(until<.08||until>.52||front<0||front>.95)continue;
          const back=clamp(35*b.unit+.38-front*.5,.32,.69);
          const side=Math.sign(across)*.28*back;
          moveX=-p.faceX*back-p.faceY*side;
          moveZ=-p.faceY*back+p.faceX*side;
          break;
        }
      }
      if(airLift>0){
        const t=clamp(p.actionAge/Math.max(.265,Math.sqrt(airLift/9)));
        progress=smooth(t/.88);
        settle=smooth((t-.43)/.5);
        out.extra=airLift*(1-t*t);
        out.shiftX=moveX*smooth(t);
        out.shiftZ=moveZ*smooth(t);
      }
    }
    if(id!==A.Down){serial=-1;return out;}
    const poster=!!(p.actionFlags&F.Poster);
    if(fresh||serial!==p.actionSerial){
      serial=p.actionSerial;
      stopped=false;
      lead=0;
      dx=dz=sx=sz=veer=0;
      checkRun=overhead=false;
      const other=s.players[p.actionPartner];
      const gap=other?(other.x-p.x)*p.faceY-(other.y-p.y)*p.faceX:0;
      if(Math.abs(lateral)>.012)lead=Math.sign(lateral);
      else if(other&&other.team!==p.team&&Math.abs(gap)>.08)lead=-Math.sign(gap);
      else if(!fresh){
        const l=pose[Joint.LFoot].at,r=pose[Joint.RFoot].at;
        const fwd=(l.x-r.x)*p.faceX+(l.z-r.z)*p.faceY;
        lead=Math.abs(l.y-r.y)>1?Math.sign(l.y-r.y):Math.sign(fwd);
      }
      // Keep the bracing hand from the original hit even if a shoe
      // must leave first to clear another player.
      post=heel=lead;
      // An interrupted block can still be descending even after the
      // simulation cleared its jump. Keep that last displayed altitude.
      start=fresh?0:poster?Math.max(prior,residual):prior;
      top=fresh?45:clamp(pose[Joint.Hip].at.y-start/b.unit,38,51);
      velocity=start>prior?-5:clamp(travel,-5,.1);
      for(let i=0;i<2;i++){
        soles[i].anchor.copy(pose[i?Joint.LFoot:Joint.RFoot].at).add(origin);
      }
    }
    if(s.stop?.victim===p.index)stopped=true;
    if(stopped||Math.abs(p.actionSpan-(poster?5:1.95))>.001||p.z>.01)return out;
    // Meet the court along the last descending arc even when the
    // gameplay block resets its height on the handoff.
    out.active=true;
    const t=p.actionAge;
    arm=0;
    foldRate=!fresh&&t<.16?dt*14:0;
    if(foldRate>0){
      lastReach[0]=pose[Joint.RArm].at.distanceToSquared(pose[Joint.RArm+2].at);
      lastReach[1]=pose[Joint.LArm].at.distanceToSquared(pose[Joint.LArm+2].at);
    }
    turn=pose[Joint.Chest].rotation;
    // Only a scheduled restart draws both hands back up from the stand.
    const cue=inMotion(s,p.index);
    restart=p.actionSpan-t<.2&&cue?.next===A.InboundPass?smooth((.161-(cue.until??1))/.145):0;
    const fall=t/(poster?.55:.6);
    const rise=clamp(1-(p.actionSpan-t)/(poster?.45:1.2));
    out.extra=Math.max(0,start+(velocity-9*(t+dt))*(t+dt));
    const drop=smooth(fall/.84),stand=smooth((rise-.23)/.60);
    out.seat=drop*(1-stand);
    // Pick the fall arc once, while both feet are still at the impact.
    // Only the knocked-down player recoils. Leave the approaching player
    // and the ball on their existing paths, and stop before palm support.
    if(t===0){
      for(const actor of s.players){
        if(actor.index===p.index)continue;
        const rx=actor.x-p.x,rz=actor.y-p.y,d=Math.hypot(rx,rz);
        if(d<.01||d>1.55)continue;
        const front=(rx*p.faceX+rz*p.faceY)/d;
        const speed=Math.hypot(actor.vx,actor.vy);
        const closes=-(rx*actor.vx+rz*actor.vy)/d;
        // A finisher may already have zero simulation height while the
        // defender is descending. Leave room for both landing shoes.
        const hit=poster&&actor.index===p.actionPartner;
        const baseline=p.index===s.owner&&Math.abs(p.x)>s.courtLen*.5-.96;
        const landing=hit&&!baseline&&start>.2&&actor.z<.32;
        const direct=actor.team!==p.team&&front>.86&&speed<.75&&(d<.75||d<1.04&&actor.z>.32||landing);
        const side=(rx*p.faceY-rz*p.faceX)/d;
        // A side-on hit sends the defender along the open shoulder.
        // Free the near foot first or the far anchor folds both knees.
        // A glancing hit can carry the inbounder right onto the baseline.
        // Keep that pickup on its original path.
        if(hit&&p.index!==s.owner&&Math.abs(side)>.91&&d<.9){
          const away=-Math.sign(side)*.51/b.unit;
          sx=p.faceY*away;sz=-p.faceX*away;
          dx=-p.faceX*.19;dz=-p.faceY*.19;
          lead=heel=Math.sign(side);
          break;
        }
        const diagonal=poster&&(actor.index===p.actionPartner||actor.team===p.team)&&d<.91&&Math.abs(side*d)<.69&&front>.35&&front<=.86;
        const across=actor.team===p.team&&speed>2.4&&closes>1.1&&Math.abs(front)<.46;
        if(!direct&&!across&&!diagonal)continue;
        // One seated leg reach plus the space taken up by the other shoe.
        const fast=speed>1.55;
        const distance=direct?clamp(39*b.unit+.55-d,actor.z>.32?.65:.57,.90):
          across?39*b.unit+.327:fast?.54:.31;
        checkRun=direct&&landing;
        overhead=hit&&direct&&start>.2&&actor.z>.32;
        dx=-p.faceX*distance;
        dz=-p.faceY*distance;
        if(diagonal){
          // Turn away from the near heel. A running arrival passes further
          // across the seated leg than a nearly stationary landing.
          // A second runner arriving straight at the heels needs room
          // before the low shoe takes weight. Slide while airborne.
          const crowd=poster&&start>.2&&p.index!==s.owner&&s.players.some(q=>{
            if(q.team!==p.team||q.index===p.index)return false;
            const x=q.x-p.x,z=q.y-p.y;
            const ahead=x*p.faceX+z*p.faceY;
            const speed=q.vx*p.faceX+q.vy*p.faceY;
            return ahead>.65&&ahead<1.5&&Math.abs(x*p.faceY-z*p.faceX)<.38&&speed< -1.15;
          });
          const pull=-Math.sign(side)*(crowd?.45:fast?.42:.27)/b.unit;
          sx=p.faceY*pull;
          sz=-p.faceX*pull;
          lead=-Math.sign(pull);
          // A grounded hit across the knees releases the near shoe
          // after the far heel. Inside half a seated leg's reach the
          // contact is beside the hip, so keep the old support.
          if(hit&&start<.2&&Math.abs(side)>front&&front*d>19.5*b.unit)heel=lead;
        }else if(!lead)lead=side>0?-1:1;
        break;
      }
    }
    const resetShift=smooth((rise-.298)/.63);
    // A hanging finisher still occupies the air above the landing.
    // Recoil on the same sample as the first descending step.
    const hanging=poster&&start>.2&&!checkRun&&(dx!==0||dz!==0);
    const slide=(hanging?smooth((t+dt)/.19):smooth(t/(poster?.317:.228)))*(1-resetShift);
    // A scorer can run straight through the landing lane as the dunk
    // ends. Allow a single sideways skid before the bracing palm lands.
    if(checkRun&&t>.18&&t<.265&&!veer){
      const other=s.players[p.actionPartner];
      if(other){
        const along=other.vx*p.faceX+other.vy*p.faceY;
        const across=other.vx*p.faceY-other.vy*p.faceX;
        if(along<-.4&&Math.abs(across)<-.4*along){
          const away=Math.abs(across)>.04?-Math.sign(across):post;
          sx=p.faceY*away*.88/b.unit;sz=-p.faceX*away*.88/b.unit;
          veer=t;
        }
      }
    }
    const slip=veer?smooth((t-veer)/.17):1;
    out.shiftX=slide*(dx+sx*b.unit*slip)+moveX*(1-resetShift-slide);
    out.shiftZ=slide*(dz+sz*b.unit*slip)+moveZ*(1-resetShift-slide);
    out.level=mix(top,3.44,drop)+6.56*smooth((rise-.091)/.159)+39.6*stand;
    const skid=Math.hypot(dx,dz)/b.unit;
    out.plant=rise>(skid>0?.934:.745);
    out.back=0.936*smooth((fall-.03)/.86)*(1-smooth(rise/.54));
    out.eyes=smooth((fall-.06)/.93)*(1-smooth(rise/.48));
    out.push=.56*smooth((rise-.16)/.28)*(1-smooth((rise-.49)/.43));
    if(poster&&t<.9&&post){
      // One high sole, one low heel. The boot crests as the seat takes
      // the weight. Settle completely before the long deadpan hold.
      faceX=p.faceX;faceZ=p.faceY;
      // A side-on hit releases the near shoe first. Let the far
      // heel catch the weight before that near sneaker flies up.
      const change=heel!==post;
      kick=(change?smooth((t-.356)/.168):smooth((t-.203)/.286))*(1-smooth((t-.547)/.243));
      wave=smooth((t-.161)/.241)*(change?1-smooth((t-.596)/.157):1-smooth((t-.552)/.169));
      out.eyes+=.22*kick;
    }
    for(let i=0;i<2;i++){
      const f=soles[i];
      const side=i===1?1:-1;
      // Catch the descent on the low heel before the kick goes high.
      const first=side===(poster&&start>.2&&post&&t<.9?-post:lead);
      const lift=smooth((fall-(first?.01:.148))/(first?.395:.51));
      const reset=smooth((rise-(first?.30:.034))/.365);
      f.keep=fresh?0:1-lift;
      f.ahead=1-reset*(1-.32*out.seat);
      f.depth=lift*f.ahead;
      const air=smooth((fall-(first?.01:.245))/(first?.32:.416));
      f.rise=3.1*(Math.sin(Math.PI*air)+Math.sin(Math.PI*reset));
      if(kick>0&&side===heel){
        f.rise+=(overhead?29:25)*kick;
        // When the finisher is hanging above, tuck the airborne heel
        // toward the seat and show a folded knee beside the long leg.
        f.ahead-=(overhead?.45:.115)*kick;
        f.depth+=.35*kick;
      }
      if(skid>0&&rise>0){
        // Keep each heel in court space until its own step. The arms
        // leave the court before the body moves over the forward heel.
        const base=i===1?4:-4;
        const tuck=clamp((rise-.014)/.272);
        const step=clamp((rise-.285)/.344);
        const trail=clamp((rise-.607)/.323);
        const move=first?step:trail;
        const stance=first?34:mix(34,29,smooth(tuck));
        const target=mix(stance-skid,base,smooth(move))+skid*(1-resetShift);
        f.ahead=(target-base)/(34-base);
        f.depth=1-smooth(first?step:tuck);
        f.step=resetShift-smooth(move);
        f.rise=4.6*Math.sin(Math.PI*move)+(first?0:2.9*Math.sin(Math.PI*tuck));
      }
    }
    return out;
  };
}
