import {Vector3,Quaternion} from 'three';
import {armLength,foreLength,Joint,legJoint,digitIndex,digits,fingerPath,clamp,smooth} from '../../../src/render/toon/mesh';
import type {Pose} from '../../../src/render/toon/rig';
import type {Body} from '../../../src/render/toon/roster';
import {EWebAction as Action,PlayPhase,type MatchState,type PlayerState} from '../../../src/sim/types';
import {gameBallRadius,gameAthlete} from './size';
import {inMotion} from '../../../src/render/2d/anticipation';


// A close stagger can cut across the passer's last winding grip. Only
// open the far side of the catch if another defender crowds the feed.
export function screenedSide(s:MatchState,passer:PlayerState,receiver:PlayerState,anticipate=false){
  const dx=receiver.x-passer.x,dz=receiver.y-passer.y,d=Math.hypot(dx,dz);
  if(d<.72||d>1.8)return 0;
  let side=0,near=0;
  for(const other of s.players){
    if(other.team===passer.team)continue;
    const x=other.x-passer.x,z=other.y-passer.y;
    const along=(x*dx+z*dz)/d,across=(x*dz-z*dx)/d;
    if(along<-.36||along>d+.12||Math.abs(across)>.86)continue;
    near++;
    if(Math.hypot(x,z)>.95||Math.abs(across)<.20)continue;
    const cue=anticipate?inMotion(s,other.index):undefined;
    if(other.actionId===Action.Stun||(cue?.next===Action.Stun&&(cue.until??1)<.056)){
      side=Math.sign(across)*(anticipate?smooth((.95-Math.hypot(x,z))/.19):1);
    }
  }
  return near>1?side:0;
}

// Ball sockets are in the actor's 100-height bind units. Fit the grip
// before the two wrist targets are solved. Keeping the correction flat
// preserves bounce height and the authored pickup and release times.
export function createSocketGuard(b:Body,clearance?:Vector3,lineup?:readonly Body[]){
  const r=gameBallRadius/b.unit;
  const scale=b.build/(b.jacket?.962:1.015);
  // [joint, height, cross-section half-width, front depth, projection].
  const sections=[
    [Joint.Hip,.4,8.3,5.51,-.29],
    [Joint.Hip,4.1,7.26,5.1,-.22],
    [Joint.Spine,.2,6.77,4.65,.12],
    [Joint.Chest,-4,6.52,4.82,.24],
    [Joint.Chest,.7,7.85,5.9,.54],
    [Joint.Chest,4.2,7.69,5.32,.35],
    [Joint.Chest,6.66,7.22,4.01,.09],
  ].map(([j,y,w,d,z])=>{
    const deep=d*(1+.61*(scale-1));
    return {j,offset:new Vector3(0,y,z),edge:Math.max(0,w*scale-deep),radius:r+deep};
  });
  const centre=new Vector3(),lateral=new Vector3(),front=new Vector3(),delta=new Vector3();
  const nearby=new Map<string,Body>();
  function dimensions(player:PlayerState){
    if(lineup)return lineup[player.index];
    const saved=nearby.get(player.id);
    if(saved)return saved;
    const target=gameAthlete(player.id);
    nearby.set(player.id,target);
    return target;
  }
  function pocket(s:MatchState,p:PlayerState,local:Vector3,draw:number,lean=0){
    // Slide the grip around a screen before solving either wrist.
    for(const other of s.players){
      if(other.index===p.index)continue;
      let x=p.x+local.x*b.unit-other.x,z=p.y+local.z*b.unit-other.y;
      if(x*x+z*z>.45*.45&&!draw)continue;
      const target=dimensions(other);
      const level=local.y*b.unit-other.z;
      const h=level-clamp(level,.43*target.height,.735*target.height);
      // A receiver faces the pass with both arms already reaching. Allow
      // for the defender leaning in before solving that two-handed grip.
      const receive=p.actionId===Action.CatchBall;
      if(receive){
        const lean=target.unit*1.98*clamp((level/target.height-.5)/.17,0,1.15);
        x-=other.faceX*lean;z-=other.faceY*lean;
      }
      const clearance=gameBallRadius+target.unit*(receive?8.58:7.42*target.build);
      const free=clearance*clearance-h*h;
      if(draw){
        const dx=p.x-other.x,dz=p.y-other.y,span=Math.hypot(dx,dz);
        if(span>0){
          const nx=dx/span,nz=dz/span;
          const side=x*nz-z*nx;
          // Keep the centre on the near side, allowing for the fitted
          // chest depth. This parabola bounds the circular section
          // without a vertical tangent at the edge of the pocket.
          const radius=clearance+target.unit*lean;
          const depth=radius-(side*side+h*h)/(2*radius);
          const need=depth-x*nx-z*nz;
          const margin=clearance*.1;
          if(need > -margin){
            const push=draw*smooth(span/clearance)*(need>=margin?need:(need+margin)**2/(4*margin));
            x+=push*nx;z+=push*nz;
            local.x+=push*nx/b.unit;
            local.z+=push*nz/b.unit;
          }
        }
      }
      if(x*x+z*z<free){
        // Keep the shift on the carrier's side of a deep crossing.
        const bias=.372*smooth((.216-Math.hypot(x,z))/.166);
        const dx=x+bias*(p.x-other.x),dz=z+bias*(p.y-other.y);
        const d=Math.max(.0001,Math.hypot(dx,dz));
        const nx=dx/d,nz=dz/d,along=x*nx+z*nz;
        const push=Math.min(.273,Math.sqrt(along*along+free-x*x-z*z)-along);
        local.x+=push*nx/b.unit;
        local.z+=push*nz/b.unit;
        x+=push*nx;z+=push*nz;
      }
      // The jacket and its hanging plait project from the left shoulder.
      // Roll toward the open side of both torsos. Preserve intake height and
      // stop before this can turn into an early push on the first bounce.
      if(receive&&target.jacket&&h<.125){
        const ax=p.x-other.x,az=p.y-other.y,span=Math.hypot(ax,az);
        if(span<.39||span>.83)continue;
        const along=(x*az-z*ax)/span;
        const flank=smooth(-along/.108);
        const lift=smooth((level/target.height-.51)/.15)*(1-smooth(h/.125));
        const slide=smooth((.43-Math.hypot(x,z))/.105)*lift*.086*flank;
        local.x+=slide*(-az+.45*ax)/(b.unit*span);
        local.z+=slide*(ax+.45*az)/(b.unit*span);
      }
    }
  }

  // A running thigh can come alongside the wrist during a high dribble.
  // Use the sewn upper leg as a capsule and carry the whole grip sideways.
  function liftedThigh(pose:Pose,local:Vector3){
    for(const side of [-1,1] as const){
      const j=legJoint(side),hip=pose[j].at,knee=pose[j+1].at;
      if(local.y<knee.y-9||local.y>hip.y+6)continue;
      front.subVectors(knee,hip);
      delta.subVectors(local,hip);
      const at=clamp(delta.dot(front)/Math.max(1,front.lengthSq()),.1,.74);
      delta.addScaledVector(front,-at);
      const width=r+5.92*b.build;
      const d=delta.length(),flat=Math.hypot(delta.x,delta.z);
      if(flat<1||d>=width+.64)continue;
      const cover=width-d;
      const skim=cover>.64?cover:(cover+.64)**2/2.56;
      const amount=Math.min(skim/flat,3.1/flat);
      local.x+=delta.x*amount;
      local.z+=delta.z*amount;
    }
  }
  function fitBall(pose:Pose,local:Vector3,hand:number,attached=true,s?:MatchState,p?:PlayerState,draw=0,padding=0){
    clearance?.setScalar(0);

    let screened=false;
    if(s&&p&&p.actionId===Action.CatchBall&&p.actionAge<.46){
      const from=s.players[p.actionPartner];
      if(from?.actionId===Action.PassChest){
        const side=screenedSide(s,from,p);
        if(side){
          // The receiver reaches into the lane from the waist, instead
          // of drawing the catch and both wrists through the defender.
          const x=from.x-p.x,z=from.y-p.y,d=Math.hypot(x,z)*b.unit;
          const w=1-smooth((p.actionAge-.205)/.18);
          local.x+=((x*.29-side*z*.569)/d-local.x)*w;
          local.z+=((z*.29+side*x*.569)/d-local.z)*w;
          local.y+=(.574*b.height/b.unit-local.y)*w;
          screened=true;
        }
      }
    }
    if(!attached)return screened;
    if(s&&p&&p.actionId===Action.PassChest&&s.phase===PlayPhase.Carry){
      const to=s.players[p.actionPartner];
      const side=to&&screenedSide(s,p,to,true);
      if(side){
        const dx=to.x-p.x,dz=to.y-p.y,age=p.actionAge;
        const turn=Math.sign(side)*(clamp(.083-age,0,.083)*28-.156*smooth((age-.044)/.023));
        const reach=(18.4-.86*smooth((age-.030)/.021)+1.2*smooth((age-.068)/.017))/Math.hypot(dx,dz);
        const chest=pose[Joint.Chest].at;
        const w=Math.abs(side);
        local.x+=(chest.x+(dx*Math.cos(turn)+dz*Math.sin(turn))*reach-local.x)*w;
        local.z+=(chest.z+(dz*Math.cos(turn)-dx*Math.sin(turn))*reach-local.z)*w;
        local.y-=.055/b.unit*smooth((age-.043)/.041)*w;
      }
    }
    if(p?.actionId===Action.Dribble)liftedThigh(pose,local);
    if(s&&p)pocket(s,p,local,draw);
    for(const {j,offset,edge,radius} of sections){
      const joint=pose[j];
      centre.copy(offset).applyQuaternion(joint.rotation).add(joint.at);
      if(Math.abs(local.y-centre.y)>radius)continue;
      lateral.set(1,0,0).applyQuaternion(joint.rotation);
      lateral.y=0;lateral.normalize();
      front.set(-lateral.z,0,lateral.x);
      delta.subVectors(local,centre);
      const x=delta.dot(lateral),z=delta.dot(front),y=delta.y;
      const dx=x-clamp(x,-edge,edge);
      const square=(radius+padding)**2-y*y;
      const clear=square-dx*dx-z*z;
      if(clear<=0)continue;
      // A lateral hold slides around the near hip. A central gather comes
      // up the front, even at possession changes inside the old hip proxy.
      const wing=smooth((Math.abs(dx)-.26)/6.8);
      const side=(Math.abs(x)>.1?Math.sign(x):hand)*wing;
      const forward=1-.72*wing;
      const into=side*dx+forward*z;
      const length=side*side+forward*forward;
      const travel=(Math.sqrt(into*into+length*clear)-into)/length;
      local.addScaledVector(lateral,travel*side).addScaledVector(front,travel*forward);
    }
    return screened;
  }
  // Curve the hands around a nearby head before solving either elbow.
  // Leave an intentional reach to the matching block and shot.
  const shift=new Vector3();
  function avoid(s:MatchState,p:PlayerState,ball:Vector3,clock:number){
    if(p.actionId!==Action.ShotGather||clock<10||clock>=36)return;
    const x=p.x+ball.x*b.unit,y=ball.y*b.unit,z=p.y+ball.z*b.unit;
    let correction=0;
    for(const other of s.players){
      if(other.index===p.index||other.down>0||other.actionId===Action.Block)continue;
      if(Math.abs(x-other.x)>.86||Math.abs(z-other.y)>.86)continue;
      const body=dimensions(other);
      // If both players occupy the same stance, a wrist adjustment
      // cannot separate the bodies. Leave that to the crowd response.
      const reach=Math.hypot(other.x-p.x,other.y-p.y);
      if(reach<.59)continue;
      const tip=body.unit*8.45;
      const dx=x-other.x-other.faceX*tip-.024*other.vx;
      const dz=z-other.y-other.faceY*tip-.024*other.vy;
      const dy=(y-other.z-body.height*.838)*.565;
      const depth=Math.hypot(dx,dz);
      const gap=gameBallRadius+body.unit*9.8-Math.hypot(depth,dy);
      if(gap<=correction||depth<.05)continue;
      correction=gap;
      shift.set(dx,0,dz).multiplyScalar(Math.min(.094,gap*.56)*smooth((reach-.59)/.14)*(1-smooth((clock-30)/8))/(depth*b.unit));
    }
    if(correction){
      clearance?.copy(shift).multiplyScalar(b.unit);
      return shift;
    }
  }
  // No pocket change when the nearest torso is beyond arm and ball range.
  function pressure(s:MatchState,p:PlayerState){
    let weight=0;
    for(const other of s.players){
      if(other.index===p.index)continue;
      const d=Math.hypot(p.x-other.x,p.y-other.y);
      const limit=b.unit*(b.shoulder+armLength+foreLength)+2*gameBallRadius+dimensions(other).unit*7.42;
      weight=Math.max(weight,smooth((limit-d)/(2*gameBallRadius)));
    }
    return weight;
  }
  const at=new Vector3(),section=laneSection(at);
  function screen(cast:readonly CastPose[],owner:number,origin:Vector3,local:Vector3,weight:number){
    const y=(origin.y+local.y)*b.unit;
    for(let i=0;i<cast.length;i++){
      if(i===owner)continue;
      const {frame,b:body}=cast[i];
      if(!frame||frame.contact)continue;
      const radius=section(y,frame.origin,frame.pose,body.unit)+.0005;
      const available=radius**2-(y-at.y)**2;
      if(available<=0)continue;
      const dx=(local.x+origin.x)*b.unit-at.x,dz=(local.z+origin.z)*b.unit-at.z;
      const length=Math.hypot(dx,dz);
      if(length>=Math.sqrt(available)||!length)continue;
      const amount=weight*(Math.sqrt(available)-length)/(length*b.unit);
      local.x+=dx*amount;
      local.z+=dz*amount;
    }
  }
  return Object.assign(fitBall,{avoid,pressure,pocket,screen});
}

// Read the same leaned spine as the display collision pass, without
// advancing its velocity or directional history.
function laneSection(p:Vector3){
  const hip=new Vector3(),chest=new Vector3(),spine=new Vector3();
  return (height:number,origin:Vector3,pose:Pose,unit:number)=>{
      hip.copy(pose[Joint.Hip].at).add(origin).multiplyScalar(unit);
      chest.copy(pose[Joint.Chest].at).add(origin).multiplyScalar(unit);
      spine.subVectors(chest,hip);
      const t=clamp((height-hip.y)/Math.max(.12,spine.y),0,1.24);
      p.copy(hip).addScaledVector(spine,t);
      return gameBallRadius+unit*(7.75+.89*Math.abs(t-.55));
  };
}

export type CastPose={b:Body,frame?:{origin:Vector3,pose:Pose,contact:boolean,guided?:boolean,clearance?:Vector3,redirectY?:number}};

// For an open lane, do nothing. Where the simulated pass cuts the newly
// widened silhouette, carry the visible arc around the nearest side of
// the rib cage. Deflections are lateral, so impact height stays fixed.
export function createLaneGuard(){
  const p=new Vector3(),section=laneSection(p);
  const shift=new Vector3(),velocity=new Vector3(),normal=new Vector3();
  const corrections=new Map<Body,Vector3>();
  function release(){
    corrections.clear();
  }
  function steer(actors:readonly CastPose[],ball:Vector3,previous:Vector3,held:boolean,closing:boolean,sender?:Body){
    velocity.subVectors(ball,previous).setY(0).normalize();
    let crowded=false;
    // Preserve the receiving lane when projecting out of the passer.
    for(let i=0;i<actors.length+(sender?1:0);i++){
      const {b,frame}=i===actors.length?actors.find(a=>a.b===sender)!:actors[i];
      if(i<actors.length&&sender===b)continue;
      if(!frame||(frame.contact&&!closing))continue;
      const {origin,pose}=frame;
      const unit=b.unit;
      const bias=corrections.get(b);
      // Reject complete misses before visiting the fitted joints.
      if(Math.abs(origin.x*unit-ball.x)>.96||Math.abs(origin.z*unit-ball.z)>.96){
        if(bias)corrections.delete(b);
        continue;
      }
      const radius=section(ball.y,origin,pose,unit);
      const h=ball.y-p.y;
      const available=radius*radius-h*h;
      shift.subVectors(ball,p).setY(0);
      if(b!==sender&&available>0&&shift.lengthSq()<available+.056)crowded=true;
      if(available<=0||shift.lengthSq()>=available){
        if(bias)corrections.delete(b);
        continue;
      }
      if(bias&&bias.dot(shift)>-.064)normal.copy(bias);
      else {
        if(velocity.lengthSq()>.04&&!held){
          normal.set(-velocity.z,0,velocity.x);
          if(normal.dot(shift)<0)normal.negate();
        }else normal.copy(shift).normalize();
        if(crowded&&sender===b)normal.addScaledVector(velocity,.648).normalize();
        corrections.set(b,normal.clone());
      }
      const along=shift.dot(normal);
      const needed=Math.sqrt(Math.max(0,along*along+available-shift.lengthSq()))-along;
      // A held ball can roll a little in the fingers. Never pull it away
      // from an attached hand to compensate for a defender crowding in.
      ball.addScaledVector(normal,Math.min(needed,held?.044:.383));
    }
  }
  return {release,steer};
}

// Rotate an unassigned hand clear of the leather with the upper arm.
// This preserves every hand angle, elbow fold and limb length, including
// the stitched sleeve. Challenge, steal and block contacts are authored.
export function createPeerGuard(){
  const history=new Map<Body,[Vector3,Vector3]>();
  const centre=new Vector3(),reach=new Vector3(),radial=new Vector3(),end=new Vector3();
  const adjust=new Vector3(),axis=new Vector3(),wanted=new Vector3();
  const tilt=new Quaternion();
  const fingers=([-1,1] as const).map(side=>digits.map((_,i)=>{
    const path=fingerPath(side,i);
    return {j:digitIndex(side,i)+path.length-2,tip:path[path.length-1].sub(path[path.length-2])};
  }));
  const basisA=new Vector3(),basisB=new Vector3(),future=new Vector3();
  const goal=new Vector3(),against=new Vector3(),check=new Vector3();
  const sweep=Array.from({length:16},(_,i)=>[Math.cos(i*Math.PI/8),Math.sin(i*Math.PI/8)]);
  const landmarks=Array.from({length:24},()=>new Vector3());
  const pads=new Float64Array(landmarks.length);
  const memory=new Map<Body,[Vector3,Vector3]>();
  function clear(){history.clear();memory.clear();}
  function guard(s:MatchState,actors:readonly CastPose[],ball:Vector3,dt:number){
    if(!(dt>0&&dt<.07)||s.freeze||s.blocked||s.rimHit){clear();return;}
    for(let i=0;i<actors.length;i++){
      const {frame,b}=actors[i],who=s.players[i];
      const a=who.actionId;
      const free=a<=Action.Closeout||a===Action.Cut||a===Action.DenyStance||a===Action.ScreenSet;
      const throwing=(a>=Action.PassChest&&a<=Action.JumpPass||a===Action.InboundPass) &&
        (s.phase===PlayPhase.Pass||s.phase===PlayPhase.Inbound||s.phase===PlayPhase.Dunk);
      if(!frame||frame.contact||(!throwing&&(s.owner===i||!free))||s.stop?.actor===i){
        history.delete(b);memory.delete(b);continue;
      }
      const {pose,origin}=frame,unit=b.unit;
      if(Math.abs(ball.x-origin.x*unit)>1.36||Math.abs(ball.z-origin.z*unit)>1.36){
        history.delete(b);memory.delete(b);continue;
      }
      centre.copy(ball).multiplyScalar(1/unit).sub(origin);
      const r=gameBallRadius/unit;
      if(!history.has(b))history.set(b,[new Vector3(),new Vector3()]);
      if(!memory.has(b))memory.set(b,[new Vector3(),new Vector3()]);
      for(let n=0;n<2;n++){
        const base=n===0?Joint.RArm:Joint.LArm;
        const root=pose[base].at,wrist=pose[base+2].at;
        const turn=history.get(b)![n],prior=memory.get(b)![n];
        reach.subVectors(centre,wrist);
        if(prior.lengthSq())future.subVectors(reach,prior).multiplyScalar(1.2).clampLength(0,8);
        else future.setScalar(0);
        prior.copy(reach);
        const close=prior.lengthSq()<(r+18)**2;
        if(!close&&!turn.lengthSq())continue;
        wanted.setScalar(0);
        radial.subVectors(centre,root);
        future.add(radial);
        let count=0;
        function mark(p:Vector3,radius:number){
          landmarks[count].subVectors(p,root);pads[count++]=r+radius;
        }
        mark(wrist,1.3);mark(pose[base+3].at,1.19);
        for(const {j,tip} of fingers[n]){
          mark(pose[j-2].at,.84);mark(pose[j-1].at,.63);mark(pose[j].at,.47);
          mark(end.copy(tip).applyQuaternion(pose[j].rotation).add(pose[j].at),.34);
        }
        function depth(p:Vector3,extra:number){
          let error=0;
          for(let i=0;i<count;i++)error=Math.max(error,pads[i]+extra-p.distanceTo(landmarks[i]));
          return error*error;
        }
        let best=depth(radial,.18)+.56*depth(future,-1)+5.8*turn.lengthSq();
        if(best>.001){
          reach.subVectors(wrist,root).normalize();
          basisA.set(0,1,0);
          if(Math.abs(reach.y)>.95)basisA.set(1,0,0);
          basisA.cross(reach).normalize();
          basisB.crossVectors(reach,basisA);
          for(const [x,y] of sweep){
            axis.copy(basisA).multiplyScalar(x).addScaledVector(basisB,y);
            for(let i=1;i<=10;i++){
              const theta=i*.034;
              goal.copy(axis).multiplyScalar(theta);
              const travel=goal.distanceToSquared(turn);
              const effort=theta*theta*9.4+travel*5.8;
              if(effort>=best)continue;
              tilt.setFromAxisAngle(axis,-theta);
              against.copy(radial).applyQuaternion(tilt);
              check.copy(future).applyQuaternion(tilt);
              const score=depth(against,.18)+.56*depth(check,-1)+effort;
              if(score<best){best=score;wanted.copy(goal);}
            }
          }
        }
        adjust.subVectors(wanted,turn).clampLength(0,(wanted.lengthSq()>turn.lengthSq()?8.7:5.4)*dt);
        turn.add(adjust);
        const size=turn.length();
        if(size<.001){turn.setScalar(0);continue;}
        tilt.setFromAxisAngle(axis.copy(turn).multiplyScalar(1/size),size);
        const move=(j:number)=>{
          const part=pose[j];
          part.at.sub(root).applyQuaternion(tilt).add(root);
          part.rotation.premultiply(tilt);
        };
        pose[base].rotation.premultiply(tilt);
        for(let j=base+1;j<=base+3;j++)move(j);
        const finger=digitIndex(n?1:-1,0);
        for(let j=finger;j<finger+19;j++)move(j);
      }
    }
  }
  return {guard,clear};
}
