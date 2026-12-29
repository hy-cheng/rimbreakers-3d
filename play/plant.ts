import type {Vector3} from 'three';
import {reach, type Pose} from '../../../src/render/toon/rig';
import {ankleY, clamp, hipY, Joint, kneeY, legJoint, smooth, v, wrap} from '../../../src/render/toon/mesh';
import type {Body} from '../../../src/render/toon/roster';
import {soleHeight} from '../../../src/render/toon/shoes';

// Resolve remaining contact drift after motion keys and torso transport.
// Keep the driver's free step, pitch, knee direction and anatomical reach.
export function createPlant(b:Body){
  const originBefore=v(),delta=v(),velocity=v();
  const upper=hipY-kneeY,lowerLength=kneeY-ankleY;
  // Project the ankle into an annulus around the hip. The law of cosines
  // limits additional flexion or extension to about eight degrees, while
  // preserving both link lengths, the original toe heading and pelvis.
  const ss=upper*upper+lowerLength*lowerLength,ab=2*upper*lowerLength;
  const allowance=.146;
  // Sample the same four shoe sections as the independent tread check.
  const stance=([-1,1] as const).map(side=>({
    side,j:legJoint(side),floor:0,clear:0,last:v(),offset:v(),loaded:false,was:0,carrying:false,support:v(),
    forward:v(),lateral:v(),authored:v(),pivot:v(),
    panels:[[-1.7,2.7,2.25],[1.7,2.95,1.94],[4.65,2.22,1.9],[7.38,1.78,1.55]]
      .map(([z,y,radius])=>({local:v(0,y-ankleY,z),at:v(),radius}))
  }));
  const target=v(),stanceAxis=v(),centre=v(),previousAxis=v();
  let hop=1,step=-1,progress=0;
  const departureFoot=v();
  function regular(pose:Pose,origin:Vector3,jump:number,down:boolean,dt:number,init:boolean,turnShot:boolean,settle:boolean,receiving:number){
    // Travel uses metres. Velocity and ankle offsets use model units.
    const travel=velocity.subVectors(origin,originBefore).length()*b.unit;
    const off=init||dt<=0||dt>.08||down||travel>.18+13*dt;
    const speedNow=off?0:travel/dt;
    velocity.setY(0).multiplyScalar(off?0:1/dt);
    originBefore.copy(origin);
    const flight=jump>.2;
    // A small two-foot gather lifts slowly. Blend the loaded stance out
    // over the first 100 ms to avoid snapping the toes back to the
    // uncorrected takeoff on the first few millimetres of lift.
    const start=flight&&hop===0;
    const turning=start&&turnShot&&stance.some(k=>k.offset.length()>13);
    if(start&&(jump*b.unit>(turning?.060:.032)||speedNow>1.5||!stance[0].loaded||!stance[1].loaded))hop=1;
    const previous=hop;
    hop=flight?Math.min(1,hop+dt*10):0;
    if(off||flight||!settle||speedNow>.8)step=-1;
    if(off||hop>.9999){
      hop=1;
      for(const k of stance){k.loaded=false;k.offset.setScalar(0);k.clear=0;}
      return;
    }
    const flightBlend=flight?smooth(1-hop)/smooth(1-previous):0;
    let lower=0;
    const left=pose[stance[1].j].at,right=pose[stance[0].j].at;
    stanceAxis.subVectors(left,right).setY(0).normalize();
    // A fast facing reversal loads the forefoot. The ankle must circle
    // that planted patch instead of translating it under the shoe.
    const angularSpeed=previousAxis.distanceTo(stanceAxis)/dt;
    const pivotWeight=clamp((angularSpeed-5.2)/1.6)*clamp((1.9-speedNow)/.55);
    previousAxis.copy(stanceAxis);
    centre.addVectors(left,right).multiplyScalar(.5);
    for(let i=0;i<2;i++){
      const k=stance[i],foot=pose[k.j+2];
      k.authored.copy(foot.at);
      k.forward.set(0,0,1).applyQuaternion(foot.rotation);
      k.floor=soleHeight(-Math.asin(clamp(k.forward.y,-1,1)));
      // A returning one-leg shot captures the displayed foot and carries
      // its own court pin through the roll. Do not pin the same ankle to
      // the preceding stride as well, or project that stride across the hip.
      k.was=k.clear;
      k.carrying=k.loaded;
      if(k.side===receiving)k.support.copy(foot.at);
      else if(k.loaded)k.support.subVectors(k.last,origin);
      else k.support.copy(foot.at).add(k.offset);
      k.clear=foot.at.y-k.floor;
      k.lateral.set(1,0,0).applyQuaternion(foot.rotation);
      k.forward.setY(0).normalize();
      if(k.clear<stance[lower].clear)lower=i;
    }
    // A turn in place can leave two widely staggered supports on the
    // wrong sides of the rotating pelvis. Replant one shoe at a time.
    if(step<0&&settle&&!flight&&speedNow<.55&&stance.every(k=>k.loaded&&k.clear<.5)){
      const width=delta.subVectors(stance[1].support,stance[0].support).dot(stanceAxis);
      if(width<14&&delta.subVectors(stance[1].authored,stance[0].authored).dot(stanceAxis)>15){
        step=stance[0].support.distanceToSquared(stance[0].authored)>
          stance[1].support.distanceToSquared(stance[1].authored)?0:1;
        departureFoot.copy(stance[step].last);
        progress=0;
      }
    }
    if(step>=0)progress=Math.min(1,progress+dt*8);
    for(let i=0;i<2;i++){
      const k=stance[i],shoe=pose[k.j+2],ankle=shoe.at,hip=pose[k.j].at;
      // On a braking step only the lower foot can settle across the
      // last two centimetres. Preserve swing clearance on the other leg.
      const partner=stance[1-i];
      const oldPost=k.carrying&&!partner.carrying&&k.clear<1.45&&partner.clear>.29;
      const switchStep=partner.carrying&&!k.carrying&&partner.clear<1.45;
      const grounded=!flight&&(k.clear<.29||(speedNow<1.48&&(oldPost||(!switchStep&&i===lower&&k.clear<1.03))));
      if(flight){
        if(start){
          const weight=smooth((k.offset.length()*b.unit-.016)/.028);
          // A long post turn can still be loaded at lift. Release that
          // ground correction over the hop instead of losing it at once.
          const reachLimit=turnShot?10.5+16*smooth((k.offset.length()-13)/3):10.5;
          k.offset.subVectors(k.support,ankle).setY(0).clampLength(0,reachLimit).multiplyScalar(weight);
        }
        k.offset.multiplyScalar(flightBlend);
      }else if(k.side===receiving){
        k.offset.setScalar(0);
      }else if(grounded&&k.loaded){
        const outside=k.side*delta.subVectors(k.support,centre).dot(stanceAxis);
        const pivot=5.85*pivotWeight*clamp((outside-3.5)/5);
        k.offset.subVectors(k.last,origin).sub(ankle)
          .addScaledVector(k.pivot,pivot).addScaledVector(k.forward,-pivot).setY(0).clampLength(0,24.5);
      }else if(k.was-k.clear>1e-5&&k.clear<8){
        // A level sole can differ by round-off after pitch is removed.
        // Only a descending foot should lead the lateral landing.
        // Let a lateral step land ahead of the moving hip. Leading the
        // swing avoids correcting the planted foot during recovery.
        const crossing=k.side*velocity.dot(stanceAxis);
        const lead=clamp(crossing*.16,0,10.5)*clamp((8-k.clear)/6)*clamp((speedNow-1.65)/.8);
        delta.copy(stanceAxis).multiplyScalar(k.side*lead);
        k.offset.lerp(delta,1-Math.exp(-28*dt));
      }else k.offset.multiplyScalar(Math.exp(-12*dt));
      target.copy(ankle).add(k.offset);
      if(grounded)target.y=k.floor;
      if(i===step){
        target.copy(departureFoot).sub(origin).lerp(ankle,smooth(progress));
        target.y=ankle.y+2.6*Math.sin(Math.PI*progress)**2;
        k.offset.subVectors(target,ankle).setY(0);
      }
      const below=partner.carrying||(partner.clear<2.5&&partner.clear<k.clear);
      if(!flight&&!grounded&&below&&k.clear<10){
        delta.subVectors(target,partner.support);
        const stagger=Math.abs(delta.dot(k.forward));
        const apart=k.side*delta.dot(stanceAxis);
        const clearance=6.65*clamp((13-stagger)/6)*clamp((10-k.clear)/5);
        if(apart<clearance){
          target.addScaledVector(stanceAxis,k.side*(clearance-apart));
          k.offset.subVectors(target,ankle).setY(0);
        }
      }
      if(k.offset.lengthSq()>.0001||Math.abs(target.y-ankle.y)>.001){
        const outside=k.side*delta.subVectors(target,centre).dot(stanceAxis);
        // A staggered or lifted shoe has room to cross the middle during a
        // cut. Flat, side-by-side shoes must leave space for both soles.
        const slide=delta.subVectors(target,partner.authored).dot(k.forward);
        const room=Math.max(clamp((partner.clear-.4)/2.8),clamp((Math.abs(slide)-5.3)/6.3));
        const neighbour=k.side*delta.subVectors(partner.authored,centre).dot(stanceAxis);
        const inside=Math.max(-4.35,Math.min(3.25,neighbour+6.55)-7.58*room)-3.45*clamp((Math.abs(slide)-9.25)/5);
        if(!flight&&outside<inside)target.addScaledVector(stanceAxis,k.side*(inside-outside));
        const flex=Math.acos(clamp((hip.distanceToSquared(ankle)-ss)/ab,-1,1));
        const height=(target.y-hip.y)**2;
        const radius=Math.sqrt(Math.max(0,ss+ab*Math.cos(Math.max(.1,flex-allowance))-height));
        const min=Math.sqrt(Math.max(0,ss+ab*Math.cos(flex+allowance)-height));
        delta.copy(target).sub(hip).setY(0).clampLength(min,radius);
        target.x=hip.x+delta.x;
        target.z=hip.z+delta.z;
        const at=reach(pose,k.j,hip,target,k.forward,upper,lowerLength,k.lateral);
        k.offset.subVectors(at,ankle).setY(0);
        ankle.copy(at);
      }
      k.last.copy(ankle).add(origin);
      k.pivot.copy(k.forward);
      k.loaded=grounded&&(step!==i||progress===1);
    }
    if(progress===1)step=-1;
    // If two outside shoe panels approach on a sharp turn, ease only as
    // far back toward the authored step as the pair of soles requires.
    const [rightFoot,leftFoot]=stance;
    const r=pose[rightFoot.j+2].at,l=pose[leftFoot.j+2].at;
    if(r.distanceToSquared(l)<21*21){
      const revert=centre.subVectors(leftFoot.authored,rightFoot.authored).sub(l).add(r).setY(0);
      const length=revert.lengthSq();
      if(length<.0001)return;
      for(const k of stance)for(const part of k.panels){
        const shoe=pose[k.j+2];
        part.at.copy(part.local).applyQuaternion(shoe.rotation).add(shoe.at);
      }
      let ease=0;
      for(let pass=0;pass<2;pass++)for(const right of rightFoot.panels)for(const left of leftFoot.panels){
        const radius=left.radius+right.radius+.54;
        const first=delta.subVectors(left.at,right.at).lengthSq()-radius*radius;
        // A second link may move toward contact when we relieve the first.
        // Accumulate the first *exit* for every intervening pair too.
        const dot=delta.dot(revert);
        if(first+2*dot*ease+length*ease*ease>=0)continue;
        const hit=(Math.sqrt(dot*dot-length*first)-dot)/length;
        ease=Math.max(ease,clamp(hit));
      }
      if(ease>0)for(const k of stance){
        const ankle=pose[k.j+2].at;
        target.copy(ankle).lerp(k.authored,ease).setY(ankle.y);
        const at=reach(pose,k.j,pose[k.j].at,target,k.forward,upper,lowerLength,k.lateral);
        ankle.copy(at);
        k.offset.subVectors(ankle,k.authored).setY(0);
        k.last.copy(ankle).add(origin);
      }
    }
  }

  // The post turn translates while its feet are keyed in the rotating
  // chest frame. The support shoe rolls around its forefoot while
  // the free foot reaches for the next plant. Keep the two contacts
  // in court space, without steering the hip, hands or the ball.
  const departure=v(),landing=v(),carry=v(),oldAxis=v(),drift=v(),lastOrigin=v(),baseAnchor=v(),nextAnchor=v(),deltaFoot=v();
  const soles=stance.map(()=>({at:v(),dir:v(),clear:0}));
  let lastPhase=-1,postSide=0;
  return function stabilize(pose:Pose,origin:Vector3,jump:number,down:boolean,dt:number,init:boolean,post=-1,turnShot=false,settle=false,receiving=0){
    regular(pose,origin,jump,down,dt,init,turnShot,settle,receiving);
    if(post<0||hop>0||init||down||jump>.2||dt<=0||dt>.08){lastPhase=-1;return;}
    if(post<lastPhase||post-lastPhase>.16)lastPhase=-1;
    if(lastPhase<0&&post>.12)return;
    const axis=stanceAxis;
    if(lastPhase<0){
      departure.copy(origin);postSide=0;drift.setScalar(0);oldAxis.copy(axis);
      for(let n=0;n<2;n++){
        const foot=pose[stance[n].j+2],s=soles[n];
        s.dir.copy(stance[n].forward);
        s.at.copy(foot.at).add(origin);
        s.clear=Math.max(0,foot.at.y-stance[n].floor);
      }
    }else{
      deltaFoot.subVectors(origin,lastOrigin).setY(0);
      if(post<=.15&&post>lastPhase)drift.copy(deltaFoot).multiplyScalar(1/(post-lastPhase)).clampLength(0,1.18/b.unit);
    }
    const turn=axis.x*oldAxis.z-axis.z*oldAxis.x;
    if(!postSide&&post>.12&&drift.length()*b.unit>.1){
      const sweep=turn!==0?Math.sign(turn):Math.sign(axis.dot(drift))||1;
      postSide=-sweep;
    }
    lastPhase=post;oldAxis.copy(axis);lastOrigin.copy(origin);
    if(!postSide&&post>.15){lastPhase=-1;return;}
    // First contact near one third of the turn, second at two thirds.
    // Bias toward travel, capped to avoid a split on a hard spin.
    const land=.34,follow=.67;
    if(postSide&&post<=land+.001){
      nextAnchor.copy(origin).addScaledVector(axis,-postSide*6).addScaledVector(drift,.55-post);
      const fixed=soles[postSide<0?0:1].at;
      deltaFoot.subVectors(nextAnchor,fixed).setY(0).clampLength(0,39);
      nextAnchor.copy(fixed).setY(0).add(deltaFoot);
    }
    // Carry the second shoe into the open lane on the exit heading.
    if(postSide&&post<=follow+.001){
      const a=(.78-post)*2.94*(-postSide);
      const cos=Math.cos(a),sin=Math.sin(a);
      carry.set(axis.x*cos+axis.z*sin,0,axis.z*cos-axis.x*sin);
      landing.copy(departure).addScaledVector(drift,.85).addScaledVector(carry,postSide*17);
      const room=postSide*deltaFoot.subVectors(landing,nextAnchor).dot(carry);
      if(room<14)landing.addScaledVector(carry,postSide*(14-room));
    }
    for(let n=0;n<2;n++){
      const k=stance[n],s=soles[n],shoe=pose[k.j+2],hip=pose[k.j].at;
      const postFoot=k.side===postSide;
      // Preserve heading and bend plane. Roll around the front tread.
      baseAnchor.copy(s.at).sub(origin).addScaledVector(s.dir,4.2).addScaledVector(k.forward,-4.2);
      baseAnchor.y=k.floor+s.clear*(1-smooth(post/.12));
      if(postSide&&!postFoot){
        const q=clamp((post-.085)/(land-.085));
        target.copy(nextAnchor).sub(origin);
        target.y=k.floor;
        target.lerp(baseAnchor,1-q*(.71+.29*q*(3-2*q)));
        target.y+=3.35*Math.sin(q*Math.PI)**2;
        const launch=clamp((post-.65)/.35);
        target.lerp(shoe.at,smooth(launch));
        target.y+=1.8*Math.sin(Math.PI*launch)**2;
      }else{
        const q=clamp((post-land)/(follow-land));
        target.copy(baseAnchor);
        if(postSide){
          deltaFoot.copy(landing).sub(origin).setY(k.floor);
          target.lerp(deltaFoot,q*(.48+.52*q*(3-2*q)));
          target.y+=3.7*Math.sin(q*Math.PI)**2;
          const depart=clamp((post-.785)/.215);
          target.lerp(shoe.at,smooth(depart));
          target.y+=Math.sin(Math.PI*depart)**2;
        }
      }
      // Bound the step to the current link lengths with at least 19° of flex.
      const radius=Math.sqrt(Math.max(0,ss+ab*.942-(target.y-hip.y)**2));
      deltaFoot.subVectors(target,hip).setY(0).clampLength(0,radius);
      target.x=hip.x+deltaFoot.x;target.z=hip.z+deltaFoot.z;
      const at=reach(pose,k.j,hip,target,k.forward,upper,lowerLength,k.lateral);
      shoe.at.copy(at);
    }
  };
}

// A straight chase can inherit both the guard's wide base and the plant's
// lateral lead from a rocking hip. Bring a wide swing back over its own
// running lane after support is solved. Never feed it into the next plant.
export function createRunLine(b:Body){
  const tracks=([-1,1] as const).map(side=>({side,j:legJoint(side),shift:v(),loaded:false}));
  const across=v(),target=v(),goal=v(),pole=v(),lat=v(),diff=v();
  let speedBefore=0,previous=0,brake=0;
  return (pose:Pose,travel:number,speed:number,weight:number,dt:number,init:boolean)=>{
    const reset=init||dt<=0||dt>.06;
    const braking=reset?0:smooth(((speedBefore-speed)/dt-1)/6);
    const turn=reset?0:Math.abs(wrap(previous-travel))/dt;
    brake=reset?0:brake+(braking-brake)*(1-Math.exp(-21*dt));
    previous=travel;
    speedBefore=speed;
    weight*=1-smooth((turn-1.48)/1.62);
    if(weight)across.set(Math.cos(travel),0,-Math.sin(travel));
    for(const k of tracks){
      if(reset){k.shift.setScalar(0);k.loaded=true;continue;}
      if(!weight&&k.shift.lengthSq()===0){k.loaded=true;continue;}
      const j=k.j,hip=pose[j].at,shoe=pose[j+2];
      pole.set(0,0,1).applyQuaternion(shoe.rotation);
      const clear=shoe.at.y-soleHeight(-Math.asin(clamp(pole.y,-1,1)));
      const low=clear*b.unit<.009;
      // The shift is in world axes. Hold it from landing to lift even
      // when the next action starts or the trunk turns above the shoe.
      if(!low||!k.loaded){
        const outer=k.side*diff.subVectors(shoe.at,pose[Joint.Hip].at).dot(across);
        const excess=Math.max(0,outer-4.1)*smooth((outer-6.25)/3.45);
        // Leave ordinary cycles alone. Ease an existing step out of the
        // lane when braking and allow more lateral speed high in flight.
        const follow=weight*(1-brake*(1-.62*smooth(k.shift.length()/6)));
        goal.copy(across).multiplyScalar(-k.side*excess*follow);
        const drive=goal.sub(k.shift).multiplyScalar(1-Math.exp(-130*dt));
        const lift=smooth((clear-.42)/2.4);
        drive.clampLength(0,dt*(1.7+lift*1.8+follow*.86)/b.unit);
        k.shift.add(drive);
      }
      k.loaded=low;
      if(k.shift.lengthSq()<.0001){k.shift.setScalar(0);continue;}
      // Keep the original tread height and toe direction. Limit reach
      // in the floor plane so the leg cannot pull a planted toe up.
      target.copy(shoe.at).add(k.shift);
      const room=(hipY-ankleY-.01)**2-(target.y-hip.y)**2;
      diff.subVectors(target,hip).setY(0);
      if(diff.lengthSq()>room){
        diff.setLength(Math.sqrt(Math.max(0,room)));
        target.x=hip.x+diff.x;target.z=hip.z+diff.z;
      }
      pole.setY(0).normalize();
      lat.set(pole.z,0,-pole.x);
      shoe.at.copy(reach(pose,j,hip,target,pole,hipY-kneeY,kneeY-ankleY,lat));
    }
  };
}
