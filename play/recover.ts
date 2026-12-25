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
      // A checked hand is still near full extension on the last Block sample.
      // Ease that arm into a brace before supporting the body on that palm.
      if(foldRate>0){
        const from=bend(lastReach[index]),to=bend(goal.lengthSq());
        const angle=clamp(to,from-foldRate,from+foldRate);
        if(angle!==to)goal.setLength(Math.sqrt(bones+diameter*Math.cos(angle)));
      }
      if(restart>0){
        const side=index===0?-1:1;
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
      return load;
    },
    place(i:number,origin:Vector3,goal:Vector3){
      const f=soles[i];
      if(f.keep>0)goal.lerp(local.subVectors(f.anchor,origin).setY(0),f.keep);
      goal.x+=f.step*sx;
      goal.z+=f.step*sz;
      return f.rise;
    }};
  let x=0,y=0,z=0,rate=0,serial=-1,lead=0,stopped=false;
  let top=44,start=0,velocity=0;
  let dx=0,dz=0,sx=0,sz=0;
  return (s:MatchState,p:PlayerState,dt:number,init:boolean,pose:Pose,origin:Vector3)=>{
    const id=p.actionId;
    const fresh=init||dt<=0||dt>.08;
    const lateral=fresh?0:(p.x-x)*p.faceY-(p.y-y)*p.faceX;
    const prior=z,travel=rate;
    // Recoil ends with a planted stand. Keep the locomotion phase
    // on the unmodified game path through the stand and the next plant.
    out.travel=id===A.Down||id===A.Block&&p.down>0?Math.hypot(p.x/b.unit-x/b.unit,p.y/b.unit-y/b.unit):0;
    x=p.x;y=p.y;z=p.z;
    rate=fresh?0:(z-prior)/dt;
    out.down=id===A.Down||p.down>0&&id!==A.Block;
    const weight=out.down?1:0;
    out.level=10;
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
      dx=dz=sx=sz=0;
      const other=s.players[p.actionPartner];
      const gap=other?(other.x-p.x)*p.faceY-(other.y-p.y)*p.faceX:0;
      if(Math.abs(lateral)>.012)lead=Math.sign(lateral);
      else if(other&&other.team!==p.team&&Math.abs(gap)>.08)lead=-Math.sign(gap);
      else if(!fresh){
        const l=pose[Joint.LFoot].at,r=pose[Joint.RFoot].at;
        const fwd=(l.x-r.x)*p.faceX+(l.z-r.z)*p.faceY;
        lead=Math.abs(l.y-r.y)>1?Math.sign(l.y-r.y):Math.sign(fwd);
      }
      top=fresh?45:clamp(pose[Joint.Hip].at.y-prior/b.unit,38,51);
      start=fresh?0:prior;
      velocity=clamp(travel,-5,.1);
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
        const direct=actor.team!==p.team&&front>.86&&speed<.75&&(d<.75||d<1.04&&actor.z>.32);
        const side=(rx*p.faceY-rz*p.faceX)/d;
        const diagonal=poster&&(actor.index===p.actionPartner||actor.team===p.team)&&d<.91&&Math.abs(side*d)<.69&&front>.35&&front<=.86;
        const across=actor.team===p.team&&speed>2.4&&closes>1.1&&Math.abs(front)<.46;
        if(!direct&&!across&&!diagonal)continue;
        // One seated leg reach plus the space taken up by the other shoe.
        const fast=speed>1.55;
        const distance=direct?clamp(39*b.unit+.55-d,actor.z>.32?.65:.57,.90):
          across?39*b.unit+.327:fast?.54:.31;
        dx=-p.faceX*distance;
        dz=-p.faceY*distance;
        if(diagonal){
          // Turn away from the near heel. A running arrival passes further
          // across the seated leg than a nearly stationary landing.
          const pull=-Math.sign(side)*(fast?.42:.27)/b.unit;
          sx=p.faceY*pull;
          sz=-p.faceX*pull;
          lead=-Math.sign(pull);
        }else if(!lead)lead=side>0?-1:1;
        break;
      }
    }
    const resetShift=smooth((rise-.298)/.63);
    const slide=smooth(t/(poster?.317:.228))*(1-resetShift);
    out.shiftX=slide*(dx+sx*b.unit)+moveX*(1-resetShift-slide);
    out.shiftZ=slide*(dz+sz*b.unit)+moveZ*(1-resetShift-slide);
    out.level=mix(top,3.44,drop)+6.56*smooth((rise-.091)/.159)+39.6*stand;
    const skid=Math.hypot(dx,dz)/b.unit;
    out.plant=rise>(skid>0?.934:.745);
    out.back=0.936*smooth((fall-.03)/.86)*(1-smooth(rise/.54));
    out.eyes=smooth((fall-.06)/.93)*(1-smooth(rise/.48));
    out.push=.56*smooth((rise-.16)/.28)*(1-smooth((rise-.49)/.43));
    for(let i=0;i<2;i++){
      const f=soles[i];
      const first=(i===1?1:-1)===lead;
      const lift=smooth((fall-(first?.01:.148))/(first?.395:.51));
      const reset=smooth((rise-(first?.30:.034))/.365);
      f.keep=fresh?0:1-lift;
      f.ahead=1-reset*(1-.32*out.seat);
      f.depth=lift*f.ahead;
      const air=smooth((fall-(first?.01:.245))/(first?.32:.416));
      f.rise=3.1*(Math.sin(Math.PI*air)+Math.sin(Math.PI*reset));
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
