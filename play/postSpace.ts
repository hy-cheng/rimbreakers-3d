import type { Vector3 } from 'three';
import { EWebAction as A, PlayPhase, type MatchState } from '../../../src/sim/types';
import { Joint, hipY, kneeY, ankleY, smooth, v } from '../../../src/render/toon/mesh';
import { reach, type Pose } from '../../../src/render/toon/rig';
import type { Body } from '../../../src/render/toon/roster';
import { soleHeight } from '../../../src/render/toon/shoes';

type Actor = { b: Body; frame?: {pose: Pose; origin: Vector3; contact: boolean} };
const upper = hipY-kneeY, lower = kneeY-ankleY;
const maxReach2 = upper*upper+lower*lower+2*upper*lower*Math.cos(Math.PI/12);

function response(){
  return {
    x: 0, z: 0, start: -Infinity, owner: -1, help: false, reaching: false, valid: false,
    drive: v(), side: v(), away: v(), brace: false, stride: 0,
    feet: [Joint.RFoot, Joint.LFoot].map(j=>({
      j, anchor: v(), target: v(), rest: v(), rise: 0, sole: 0, down: false, loaded: false, holding: false
    }))
  };
}

// React to the actual impulse through a loaded stance. A signed turn
// already taking the defender away needs no second recoil. Track the two
// support patches in court coordinates and never modify the carrier,
// gripped ball, simulation or the origin used by the next driver tick.
export function createPostSpace(){
  const tracks = Array.from({length:6},response);
  const forward = v(), lateral = v(), pole = v(), drive = v(), shift = v(), delta = v();
  let clock = -Infinity;
  function reset(){
    clock = -Infinity;
    for(const k of tracks){ k.start = -Infinity; k.valid = false; }
  }

  function apply(s:MatchState,actors:readonly Actor[]){
    const dt = s.live-clock;
    if(!dt)return;
    if(dt<0||dt>.07)reset();
    const p = s.players[s.owner];
    const carry = p && s.phase===PlayPhase.Carry && !s.freeze && !s.stop && !s.ultimate && !s.blocked;
    const post = carry && p.actionId===A.PostDropStep && actors[p.index].frame?.contact && clock!==-Infinity;
    if(post){
      const prior = tracks[p.index];
      drive.set(p.x-prior.x,0,p.y-prior.z).normalize();
    }
    for(const q of s.players){
      const k = tracks[q.index], actor = actors[q.index], f = actor.frame;
      if(!f||!carry||p.team===q.team||q.down||q.air||f.contact){
        k.start = -Infinity;
        k.valid = false;
        continue;
      }
      if(k.start===-Infinity&&!post)continue;
      const {pose,origin} = f, unit = actor.b.unit;
      let supported = false;
      for(const foot of k.feet){
        const toe = pose[foot.j];
        forward.set(0,0,1).applyQuaternion(toe.rotation);
        lateral.set(0,1,0).applyQuaternion(toe.rotation);
        foot.sole = soleHeight(Math.atan2(-forward.y,lateral.y))*Math.hypot(forward.y,lateral.y)-origin.y;
        foot.down = (toe.at.y-foot.sole)*unit<.012;
        supported ||= foot.down;
      }
      if(post&&supported&&q.actionPartner===p.index){
        const dx = q.x-p.x, dz = q.y-p.y, gap = Math.hypot(dx,dz);
        const vx = q.x-k.x, vz = q.y-k.z;
        const cross = vz*drive.x-vx*drive.z;

        // Stun reports zero velocity even as the inbound collision
        // moves the guard. Use measured closing speed and the component
        // across the drive. Record the support side before the turn.
        if(q.actionId===A.Stun&&q.actionAge<dt*.6&&gap<.92&&
          vx*dx+vz*dz < -.84*dt && Math.abs(cross)>2.4*dt){
          k.start = s.live;
          k.owner = p.index;
          k.reaching = false;
          k.help = p.actionPhase>.5;
          k.drive.copy(drive);
          k.side.set(-drive.z,0,drive.x).multiplyScalar(Math.sign(cross));
          k.brace = k.valid && k.feet[0].down!==k.feet[1].down && Math.abs(cross)>4.6*dt;
          k.stride = Math.min(.66,Math.abs(cross)*.09/dt)/unit;
          for(const foot of k.feet){
            foot.rest.copy(foot.anchor);
            foot.rise=Math.max(0,pose[foot.j].at.y-foot.sole);
          }
        }else if(q.actionId===A.StealWhiff&&s.live-k.start>.6&&p.actionPhase>=.46&&p.actionPhase<.61&&
          gap<1.13&&drive.x*dx+drive.z*dz>.6*gap){
          // The reaching defender rocks back onto the advancing foot.
          k.start = s.live;
          k.owner = p.index;
          k.reaching = true;
          k.away.set(dx,0,dz).normalize();
        }
      }
      const t = s.live-k.start;
      if(k.owner!==p.index||t>=(k.reaching?.56:1.83)){
        k.start = -Infinity;
        k.valid = !!post;
        if(post) for(const foot of k.feet){
          foot.anchor.copy(pose[foot.j].at).add(origin);
          foot.holding = foot.down;
        }
        continue;
      }
      if(k.reaching){
        shift.copy(k.away).multiplyScalar(.219*smooth(t/.17)*(1-smooth((t-.22)/.18)));
      }else if(k.help){
        // A second defender still faces the runner. Open the lane in
        // front, then turn the back hip away from the departing elbow.
        const check = smooth((t+.016)/.118)*(1-smooth((t-.72)/.89));
        const turn = smooth((t-.39)/.30)*(1-smooth((t-.78)/.6));
        shift.copy(k.drive).multiplyScalar(.77*check).addScaledVector(k.side,-.255*check+.294*turn);
      }else{
        // First contact turns the marker past the lead shoulder. Take
        // the retreat behind the spin, away from the recovering help.
        const leave = smooth((t-.22)/.48);
        const check = .315*smooth((t+.025)/.16)+(t<.20?.16*Math.sin(t*Math.PI/.20)**2:0);
        const back = .704*leave*(1-smooth((t-1.06)/.46));
        const across = .555*smooth((t-.036)/.195)*(1-smooth((t-.66)/.89));
        const retreat = .657*smooth((t-.415)/.40)*(1-smooth((t-1.155)/.45));
        shift.copy(k.drive).multiplyScalar(check*(1-leave)-back).addScaledVector(k.side,across*(1-leave)-retreat);
      }
      shift.divideScalar(unit);
      for(const foot of k.feet){
        const {j,anchor,target,down} = foot;
        target.copy(pose[j].at).add(origin);
        if(!t){
          foot.loaded = down;
          if(!k.valid){ anchor.copy(target); foot.holding = down; }
        }
        target.addScaledVector(shift,k.reaching&&foot.loaded?smooth((t-.124)/.13):1);
        delta.subVectors(target,anchor).setY(0);
        const travel = delta.length()*unit;
        const pin = down && foot.holding && travel<.175;
        if(pin||travel>9.3*dt){
          delta.setLength(pin?0:9.3*dt/unit);
          target.x = anchor.x+delta.x;
          target.z = anchor.z+delta.z;
        }
        if(!k.reaching&&!k.help&&foot.loaded&&!pin&&t<.14)
          target.y += .071*smooth((t-.044)/.052)*(1-smooth((t-.096)/.040))/unit;
        if(!k.reaching&&down&&!pin&&travel>.068)
          target.y += .026*smooth((travel-.068)/.09)/unit;
        target.sub(origin);
        if(!k.reaching&&!k.help&&k.brace&&t<.34){
          // Take the advancing step first and let the trailing foot
          // pass through while the leading knee accepts the load.
          const split=k.stride;
          const lead=!foot.loaded;
          const a=lead?Math.min(1,(t+dt)/.0667):Math.max(0,Math.min(1,(t-.0333)/.100));
          const b=lead?Math.max(0,Math.min(1,(t-.1333)/.0833)):Math.max(0,Math.min(1,(t-.2167)/.0833));
          const sewn=delta.copy(foot.rest)
            .addScaledVector(k.side,split*a*(lead?1:1.53))
            .addScaledVector(k.drive,split*a*(lead?.38:.615));
          sewn.y=foot.sole+(lead?foot.rise*(1-smooth(a)):.082*Math.sin(a*Math.PI)**2/unit);
          if(lead){
            sewn.addScaledVector(k.side,split*1.1*b).addScaledVector(k.drive,-split*.23*b);
            target.copy(sewn).sub(origin);
            target.y+=.115*Math.sin(b*Math.PI)**2/unit;
          }else{
            target.lerp(sewn.sub(origin),1-b);
            target.y+=.044*Math.sin(b*Math.PI)**2/unit;
          }
        }

        // Settle slightly over a braced knee before allowing the toe to
        // yield. Retain the ankle pitch and the direction of knee flex.
        if(pin&&k.reaching){
          const hip = pose[j-2].at;
          const dx = hip.x+shift.x-target.x,dz = hip.z+shift.z-target.z;
          const limit = target.y-hip.y+Math.sqrt(Math.max(0,maxReach2-dx*dx-dz*dz));
          shift.y = Math.max(-.046/unit,Math.min(shift.y,limit));
        }
      }
      for(const node of pose)node.at.add(shift);
      for(const foot of k.feet){
        const {j,target} = foot;
        const toe = pose[j], hip = pose[j-2].at;
        const room = Math.sqrt(Math.max(0,maxReach2-(target.y-hip.y)**2));
        delta.subVectors(target,hip).setY(0).clampLength(0,room);
        target.x = hip.x+delta.x;
        target.z = hip.z+delta.z;
        if(target.distanceToSquared(toe.at)>1e-7){
          lateral.set(1,0,0).applyQuaternion(toe.rotation);
          pole.set(0,0,1).applyQuaternion(toe.rotation).setY(0).normalize();
          toe.at.copy(reach(pose,j-2,hip,target,pole,upper,lower,lateral));
        }
        foot.anchor.copy(toe.at).add(origin);
        foot.holding = (toe.at.y-foot.sole)*unit<.012;
      }
    }
    clock = s.live;
    for(const q of s.players){
      const k = tracks[q.index];
      k.x = q.x; k.z = q.y;
    }
  }
  return {apply,reset};
}
