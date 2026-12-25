import type { Vector3 } from 'three';
import { EWebAction as A, PlayPhase as P, WebActionFlags as F, type MatchState, type PlayerState } from '../../../../src/sim/types';
import type { Approach } from '../../../../src/render/2d/anticipation';
import { ankleY, armJoint, armLength, digitIndex, foreLength, hipY, Joint, kneeY, legJoint, v, clamp, smooth, wrap } from '../../../../src/render/toon/mesh';
import { reach, yawPitch, type Pose } from '../../../../src/render/toon/rig';
import type { Body, Side } from '../../../../src/render/toon/roster';
import { soleHeight } from '../../../../src/render/toon/shoes';
import { readKeys } from './curves';
import type { Phrase } from './score';
import type { Phrases } from './score';

// The pivot side guards first and receives last. Keep it as primary even
// while the ball is loose between Guard frames 6 and 15 (floor at 10).
export default {
  // OB_Spin_L · right press, low drag around the left foot, late shoulder lead.
  24: {
    lead: 'action',
    keys: [
      [0, 0, 0, 0, [0, [.51,-.78,-.36], [.08,-.66,.75]]],
      [.10, 2, -2, 2, [.68, [.69,-.55,-.46], [.24,-.91,.34]]],
      [.20, 5, -4, 4, [.85, [.78,-.43,-.45], [.36,-.89,.28]],
        [0, [.61,-.76,.19], [.33,-.71,.62]]],
      [8/30, 6, -3, 3, [.79, [.68,-.69,-.24], [.13,-.77,.62]],
        [.29, [.61,-.73,.29], [.25,-.72,.65]]],
      [10/30, 7, 1, 1, [.56, [.64,-.75,.11], [.28,-.57,.77]],
        [.54, [.60,-.78,.19], [.16,-.66,.73]]],
      [.42, 8, -2, -3, [.31, [.50,-.79,.37], [.25,-.48,.84]],
        [.73, [.65,-.74,-.16], [.24,-.89,.39]]],
      [.50, 8, -3, -6, [0, [.42,-.89,.17], [.14,-.67,.73]],
        [.86, [.80,-.47,-.37], [.39,-.88,.27]]],
      [.59, 7, -10, -3, undefined, [.84, [.84,-.52,-.27], [.04,-.32,.95]]],
      [.68, 6, -16, 5, undefined, [.93, [.46,-.84,-.29], [-.22,.23,.95]]],
      [23/30, 5, -6, 4, undefined, [.88, [.38,-.91,-.17], [-.12,.04,.99]]],
      [26/30, 3, 4, -2, undefined, [.76, [.51,-.76,-.41], [.09,-.61,.79]]],
      [28/30, 2, 3, -1, undefined, [.46, [.63,-.57,-.52], [.22,-.92,.32]]],
      [1, 0, 0, 0, undefined, [0, [.49,-.79,-.37], [.12,-.69,.71]]],
    ],
  },
  // OB_Spin_R · deeper left push and earlier recoil over the right pivot.
  // Carry the fold out into a dribble, omitting the source's airborne gather.
  25: {
    lead: 'action',
    keys: [
      [0, 0, 0, 0, [0, [.47,-.81,-.35], [.06,-.57,.82]]],
      [.09, 4, 2, 2, [.59, [.54,-.63,-.56], [.16,-.86,.49]]],
      [.16, 7, 1, 4, [.82, [.71,-.41,-.57], [.24,-.95,.21]]],
      [.20, 8, 3, 3, [.87, [.72,-.48,-.50], [.28,-.91,.32]],
        [0, [.49,-.86,.10], [.10,-.78,.62]]],
      [.28, 7, 7, -1, [.78, [.58,-.77,-.24], [.22,-.76,.61]],
        [.35, [.58,-.81,.06], [.10,-.70,.71]]],
      [10/30, 6, 4, -4, [.64, [.57,-.81,.14], [.18,-.78,.60]],
        [.51, [.64,-.75,.16], [.22,-.79,.57]]],
      [.41, 4, -3, -6, [.36, [.42,-.87,.27], [.04,-.55,.84]],
        [.76, [.73,-.62,-.29], [.35,-.88,.32]]],
      [.50, 6, -13, -4, [0, [.40,-.90,.17], [.06,-.62,.78]],
        [.91, [.77,-.48,-.43], [.48,-.85,.21]]],
      [.57, 5, -12, 1, undefined, [.89, [.82,-.57,-.31], [.07,-.38,.91]]],
      [.65, 6, -7, 5, undefined, [.86, [.54,-.83,-.15], [-.15,.17,.97]]],
      [22/30, 7, 1, 4, undefined, [.92, [.39,-.89,.24], [-.13,-.11,.99]]],
      [.84, 5, 5, 1, undefined, [.81, [.49,-.85,-.20], [-.04,-.47,.88]]],
      [.93, 2, 3, -2, undefined, [.52, [.61,-.55,-.57], [.19,-.92,.34]]],
      [1, 0, 0, 0, undefined, [0, [.46,-.78,-.42], [.11,-.75,.65]]],
    ],
  },
} satisfies Phrases;

// Guard frame, degrees of winding, pelvic compression, gaze lead.
// SPL is a held drag with a late head turn. SPR winds earlier. Keep its
// push and shoulder catch-up, leaving the subsequent jump out of the spin.
const drag:Phrase={keys:[
  [0,0,0,0],[3,0,1,0],[6,6,3.65,2],[9,23,4.7,6],[10,34,4.9,10],
  [12,66,5,19],[15,124,4.2,17],[17,168,3.8,28],[20,235,3,37],
  [23,294,2,29],[26,337,1.1,15],[27,349,1.4,9],[29,360,0,0],[30,360,0,0],
]};
const push:Phrase={keys:[
  [0,0,0,0],[3,3,2,1],[6,12,3.6,1],[9,32,3.3,-2],[10,43,3.1,-4],
  [12,77,3.5,-6],[15,139,5.1,5],[17,184,3.8,16],[20,251,2.3,25],
  [22,290,1.6,28],[25,335,1,19],[27,354,1.4,6],[29,360,0,0],[30,360,0,0],
]};
// X44, F63–75. Projected swing ankle relative to the loaded one,
// corrected by the end-to-end grade. 28.74 px at peak, screened in depth.
const swing:Phrase={keys:[
  [0,0,0,0],[1,2.03,0,0],[2,4.6,0,0],[3,9.31,0,0],[4,20.06,0,0],[5,24.14,0,0],
  [6,26.91,0,0],[7,27.24,0,0],[8,28.74,0,0],[9,22.91,0,0],[10,9.64,0,0],[11,4.07,0,0],[12,0,0,0],
]};
const rad=Math.PI/180;
const signed=(n:number):Side=>n>0?1:-1;

// One signed step for the whole turn. Some late inputs begin on a falling
// dribble already on the exit side. Crossing the floor cannot swap the pivot.
export function createSpinTransfer(b:Body){
  const track=new Float64Array(17),originAt=v(),release=v(),point=v(),delta=v();
  const pin=v(),press=v(),landing=v(),forward=v(),lateral=v(),tip=v(),start=v();
  const outside=v(),previous=v(),velocity=v(),exit=v(),basis=v();
  let serial=-1,last=-Infinity,side:Side=1,opening:Side=-1;
  let short=false,oldFrame=0,angle=0,frame=0,free=false,clockwise=false,releaseAt=6;
  let planted=false,pressed=false,sent=false,landed=false;
  let face=0,ballY=0,loaded=0,entryDrop=0,momentum=0,approachLane=0,entryAge=0;
  const incoming=[v(),v()],guard=v(),bend=v(),stepPad=v(),pressPad=v();
  const approachYaw=[0,0], entryBall=v();
  let lowEntry=false,firstLow=false,seated=false,anchored=false;
  const offset=(x:number,z:number)=>basis.set(x,0,z).applyQuaternion(yawPitch(face));
  function solve(pose:Pose,origin:Vector3,local:Vector3,radius:number){
    const hip=pose[Joint.Hip].at.clone(),q=yawPitch(angle);
    const f=frame;
    // Fix the forefoot in court coordinates. The heel turns round the pad.
    const target=f<9.6||!planted;
    if(target){
      const across=short?(clockwise?8.4:7.8):clockwise?14.6:12;
      const depth=short?(clockwise?5.6:11.5):clockwise?5.6:8;
      pin.copy(offset(side*across,depth)).add(origin);
      planted=f>=9.6;
    }
    const from=legJoint(signed(-side)),into=legJoint(side);
    velocity.subVectors(origin,previous).setY(0).clampLength(0,3);
    previous.copy(origin);
    if(!pressed){
      press.copy(offset(-side*10.7,6)).add(origin);
      pressed=f>=3.45;
    }
    const off=clockwise?23:22;
    if(!landed){
      landing.copy(offset(side*2,clockwise?13:9)).add(origin);
      landed=f>=off-.25;
    }
    for(const node of pose){
      node.at.sub(hip).applyQuaternion(q).add(hip);
      node.rotation.premultiply(q);
    }
    local.sub(hip).applyQuaternion(q).add(hip);
    if(!free){
      // A falling entry can already bounce before the transfer. Let it
      // reach the real floor instead of following the palm's speed cap.
      if(f<6&&ballY<.5){
        const floor=Math.max(radius,ballY/b.unit);
        local.y-=Math.max(0,local.y-floor)*smooth((.5-ballY)/.30);
      }
      release.copy(local).add(origin);
      sent=true;
    }else{
      if(!sent){
        release.copy(local).add(origin);
        sent=true;
      }
      // The possession proxy can jump 72 cm at the floor event. The actual
      // free ball goes from the last press to the opposite reaching palm.
      const t=clamp((f-releaseAt)/(15-releaseAt));
      const yaw=face-side*(clockwise?124:139)*rad;
      point.set(side*19.8,0,19.5).applyQuaternion(yawPitch(yaw)).add(hip);
      start.copy(release).sub(origin).lerp(point,t);
      // On a one-hand drag the release is already falling. Carry the floor
      // bounce forward around the stepping leg, then return to the same palm.
      if(releaseAt===0&&opening===side){
        const step=clamp(f/6.5);
        const drive=.48*step+.52*smooth(step);
        const back=.18*smooth((f-6.9)/3.2)+.82*smooth((f-10.1)/4.35);
        const lag=clamp(f/1.3)*(1-smooth((f-4.25)/6.55));
        start.addScaledVector(offset(opening*6.1,0),lag);
        start.addScaledVector(offset(0,25.6),drive*(1-back));
      }else if(short){
        const wide=smooth(f/3.6)*(1-smooth((f-6)/5));
        start.addScaledVector(offset(opening*3.1,0),wide);
      }else if(opening===side){
        // A high same-hand press starts beside the hip. Continue forward
        // outside the knee before coming back around the seated forefoot.
        // Normalize only the time from the last real press to the floor.
        const u=f<10?10-4*(10-f)/(10-releaseAt):f;
        const early=releaseAt<6;
        const late=smooth((releaseAt-6)/1.8);
        const push=clamp((u-6)/3.2);
        const front=push*(1.6-.6*push)*(1-smooth((u-9.1)/5.4));
        const lag=smooth((u-6)/1.55)*(1-smooth((u-7.7)/2.9));
        const cross=smooth((u-8.6)/2.7)*(1-smooth((u-11.3)/3.2));
        start.add(offset(opening*((early?10.2:5)*lag-7.5*cross),(early?30.6:27.5-12*late)*front));
      }else if(!clockwise){
        const arc=smooth((f-releaseAt)/2.55)*(1-smooth((f-9.8)/4.2));
        start.addScaledVector(offset(0,7.4),arc);
      }else{
        // Keep the outside of a compact press clear of its opening knee.
        // The ball radius is already expressed in the fitted body units.
        const out=offset(opening,0);
        const wide=clamp(radius+15.25-start.dot(out),0,2);
        const arc=smooth((f-releaseAt)/2)*(1-smooth((f-9.5)/3.25));
        start.addScaledVector(out,wide*arc);
      }
      const weight=smooth((15-f)/1.65);
      local.lerp(start,weight);
      local.y=Math.max(radius,ballY/b.unit);
    }
    if(lowEntry&&f<3.3){
      // A low spin input can switch the raw lane while the ball is already
      // at the floor. Absorb that horizontal reset over the rising half of
      // this bounce. Leave the height and the next grip untouched.
      if(firstLow){
        firstLow=false;
        entryBall.sub(origin).sub(local).setY(0);
        entryBall.multiplyScalar(.9*smooth((entryBall.length()*b.unit-.15)/.075));
      }
      local.addScaledVector(entryBall,1-smooth(f/3.3));
    }
    if(loaded&&f<5){
      // Carry the free elbow over from the end of the dribble. The open
      // guide can start below the waist on a bounce already in flight.
      const far=signed(-opening),arm=armJoint(far),digit=digitIndex(far,0);
      const shoulder=pose[arm].at,wrist=pose[arm+2].at;
      const keep=1-smooth(f/5);
      const target=point.copy(guard).add(shoulder).lerp(wrist,1-keep);
      const pole=tip.copy(pose[arm+1].at).sub(shoulder).lerp(bend,keep);
      lateral.set(1,0,0).applyQuaternion(pose[Joint.Chest].rotation);
      const drift=reach(pose,arm,shoulder,target,pole,armLength,foreLength,lateral).sub(wrist);
      wrist.add(drift);
      pose[arm+3].at.add(drift);
      for(let j=digit;j<digit+19;j++)pose[j].at.add(drift);
    }
    for(const leg of [from,into]){
      const pivot=leg===into,shoe=pose[leg+2],thigh=pose[leg].at;
      forward.set(0,0,1).applyQuaternion(shoe.rotation);
      const pitch=-Math.asin(clamp(forward.y,-1,1));
      const prev=Math.atan2(forward.x,forward.z);
      const roll=pivot?smooth((f-8)/3)*(1-smooth((f-off)/3)):0;
      // Spin and root motion now finish together. Unwind straight into
      // the live stride while the pivot shoe is off the floor.
      const t=clamp((f-off)/(28.6-off));
      const sweep=pivot?t:clamp((f-9.2)/(off-9.6));
      const arc=Math.sin(Math.PI*sweep);
      const approach=smooth((f-.7)/8.3);
      const plant=smooth((f-.15)/3.75);
      if(!pivot)readKeys(swing,12*sweep,track);
      const lift=pivot?3.7*Math.sin(Math.PI*clamp((f-2.5)/6.5))**2+
        5.9*Math.sin(Math.PI*clamp((f-off)/(28.82-off)))**1.5:
        track[0]*.267+1.6*Math.sin(Math.PI*clamp(f/3.1))**2+
        3.8*Math.sin(Math.PI*clamp((f-26.2)/3.8))**1.35;
      const amount=pivot?smooth(f/3)*(1-smooth((f-27)/2.2)):smooth(f/3.8)*(1-smooth((f-27)/2.2));
      const yaw=approachYaw[leg===Joint.RThigh?0:1];
      const entryTurn=loaded&&f<4?wrap(yaw-prev)*(1-smooth(f/4)):0;
      const heading=prev+entryTurn+(pivot?side:-side)*.09*roll;
      const toe=pitch+(roll*.116+lift*.028-pitch)*amount;
      const rot=yawPitch(heading,toe);
      const floor=soleHeight(toe);
      tip.set(0,-ankleY,7.35).applyQuaternion(rot);
      const y=shoe.at.y;
      delta.copy(pivot?pin:press).sub(origin).sub(tip);
      if(pivot){
        point.copy(shoe.at).lerp(delta,approach);
        if(t>0){
          exit.copy(offset(side*10,3)).addScaledVector(velocity,6*(1-t));
          exit.lerp(shoe.at,smooth((t-.26)/.74));
          point.lerp(exit,t*(1.25-.25*t));
        }
      }else{
        outside.set(-side*(10+2.5*arc),0,4-13*arc).applyQuaternion(pose[Joint.Hip].rotation).add(hip);
        delta.lerp(outside,smooth((f-6.5)/6));
        outside.copy(landing).sub(origin).sub(tip);
        delta.lerp(outside,smooth((f-off+6.5)/6.1));
        point.copy(shoe.at).lerp(delta,plant*(1-smooth((f-25.2)/4.45)));
      }
      const support=pivot?1-smooth((f-27.6)/1.65):1-smooth((f-27.25)/2);
      point.y=y+(floor+lift-y)*Math.max(amount,support*smooth(f/2.4));
      if(f>26.2)point.y=Math.max(point.y,floor+lift);
      if(pivot&&f>25.7&&y>floor+lift){
        const raised=y-floor-lift;
        point.y=Math.max(point.y,floor+lift+raised*smooth((f-25.7)/3.65));
      }
      if(pivot&&f>=28.45){
        // Take weight on the first short landing. A redirection can keep
        // this shoe high until after the spin, so leave it in swing.
        if(!seated&&f<29&&point.y-floor<1.55){
          stepPad.copy(point).add(origin).add(tip);
          seated=true;
        }
        if(seated){
          delta.copy(stepPad).sub(origin).sub(tip);
          delta.y=floor;
          const slip=smooth((delta.distanceTo(point)-3.9)/2.0);
          point.lerp(delta,(1-slip)*(1-smooth((f-29.28)/.68)));
        }
      }
      if(loaded&&f<9.6){
        const foot=incoming[leg===Joint.RThigh?0:1];
        const down=loaded===(pivot?side:-side);
        const t=pivot?smooth((f-(down?4.05:1.15))/(down?5.55:8.45)):down?smooth((f-4.5)/5.1):smooth((f-.35)/4.6);
        const wave=Math.sin(Math.PI*t);
        const clearance=foot.y*(1-t)+(pivot?5.5:down?0:2.25)*wave;
        point.lerp(delta.copy(foot).sub(origin),1-t);
        point.y=floor+clearance;
      }
      if(!pivot&&loaded&&f>=4.6&&f<13.6){
        // Hold the actual load under the other foot until the pivot arrives.
        // Only the airborne swing should travel towards the new stride.
        if(!anchored){
          pressPad.copy(point).add(origin).add(tip);
          anchored=true;
        }
        delta.copy(pressPad).sub(origin).sub(tip).setY(point.y);
        point.lerp(delta,1-smooth((f-9.1)/4.5));
      }
      forward.set(0,0,1).applyQuaternion(rot).setY(0).normalize();
      lateral.set(1,0,0).applyQuaternion(rot);
      const end=reach(pose,leg,thigh,point,forward,hipY-kneeY,kneeY-ankleY,lateral);
      shoe.at.copy(end);
      shoe.rotation.copy(rot);
    }
  }
  return (s:MatchState,p:PlayerState,cue:Approach|undefined,init:boolean,dt:number,previousZ:number,prior:Vector3,
          priorPose:Pose,pushDX:number,pushDZ:number)=>{
    if(s.phase!==P.Carry||s.stop||s.ultimate||s.oop||s.owner!==p.index||p.lay||p.hold||p.down||p.stun||p.z>.01||
       p.actionFlags&(F.Signature|F.Ultimate|F.ContactActive|F.Airborne))return;
    const f=30*clamp(p.actionPhase);
    const fresh=init||serial!==p.actionSerial||s.live-last>dt+.001||f<oldFrame-.01;
    clockwise=p.actionId===A.Spin_CW;
    const lane=(s.ballX-p.x)*p.faceY-(s.ballY-p.y)*p.faceX;
    const travel=cue?.seconds?cue.vx*p.faceY-cue.vy*p.faceX:0;
    face=Math.atan2(p.faceX,p.faceY);
    if(fresh){
      side=f>=10?signed(lane):signed(-p.actionSide||-travel);
      opening=signed(lane);
      short=f<6&&s.ballZ<.79&&(init||s.ballZ<previousZ);
      releaseAt=short||(f<6&&opening===side&&s.ballZ<.9&&s.ballZ<previousZ)?0:6;
      pressed=planted=landed=seated=anchored=false;
      sent=releaseAt===0&&!init;
      if(sent)release.copy(prior);
      previous.set(p.x/b.unit,0,p.y/b.unit);
      originAt.set(p.x,0,p.y);
      entryAge=p.crossAge;
      approachLane=p.vx*p.faceY-p.vy*p.faceX;
      loaded=entryDrop=momentum=0;
      lowEntry=firstLow=!init&&f<.1&&s.ballZ<.50;
      if(lowEntry)entryBall.copy(prior);
      if(!init&&f<2){
        // Read the displayed dribble, including the solved gait. The unposed
        // step target can be a full stride away from this support.
        start.copy(previous).sub(delta.set(pushDX,0,pushDZ));
        for(const leg of [Joint.RFoot,Joint.LFoot]){
          const shoe=priorPose[leg],foot=incoming[leg===Joint.RFoot?0:1];
          forward.set(0,0,1).applyQuaternion(shoe.rotation);
          approachYaw[leg===Joint.RFoot?0:1]=Math.atan2(forward.x,forward.z);
          foot.copy(shoe.at).add(start);
          foot.y=Math.max(0,shoe.at.y-soleHeight(-Math.asin(clamp(forward.y,-1,1))));
        }
        loaded=incoming[0].y<incoming[1].y?-1:1;
        entryDrop=clamp((47.5-priorPose[Joint.Hip].at.y)*.34,0,4);
        momentum=smooth((Math.hypot(pushDX,pushDZ)*b.unit/dt-.7)/2);
        const arm=armJoint(signed(-opening));
        guard.copy(priorPose[arm+2].at).sub(priorPose[arm].at);
        bend.copy(priorPose[arm+1].at).sub(priorPose[arm].at);
      }
    }else if(f<4){
      // Match QuickDrive::Approach. Subtract the braking part of an
      // oblique run before reading the physical side of the pivot.
      const age=clamp(p.crossAge-entryAge,0,.20);
      const carried=approachLane*age*(1-2.5*age);
      const dx=(p.x-originAt.x)*p.faceY-(p.y-originAt.z)*p.faceX-carried;
      if(Math.abs(dx)>.004)side=signed(-dx);
    }
    const hand=f<9.999?opening:side;
    readKeys(clockwise?drag:push,f,track);
    const goal=-side*rad*track[0];
    angle=fresh?goal:angle+clamp(wrap(goal-angle),-dt*12.4,dt*12.4);
    // A falling one-hand entry can leave the palm while the shoulders
    // are still gathering. Keep the last actual press and the same plant.
    if(!fresh&&opening===side&&releaseAt===6&&f<4.1&&previousZ>=.9&&s.ballZ<.9)releaseAt=oldFrame;
    last=s.live;serial=p.actionSerial;oldFrame=frame=f;ballY=s.ballZ;
    if(!short&&f>=6&&f<8&&s.ballZ>.846)releaseAt=f;
    free=(short||f>releaseAt)&&f<15;
    const loose=free||(f<6&&s.ballZ<.79);
    const actor=p.actionSide===-side?p:{...p,actionSide:signed(-side)};
    const peel=smooth((f-releaseAt)/(short?7.5:9-releaseAt))*(1-smooth((f-10.3)/3.6));
    const guide=opening!==side?smooth((f-6)/3.9)*(1-smooth((f-10)/4.5)):0;
    // Settle into the pivot and drive out low. Medium-speed entries get a
    // deeper brake from the actual incoming step, independent of the kit.
    const fold=(4.6+1.5*momentum)*smooth(f/7.8)*(1-smooth((f-19)/9.6));
    const drop=track[1]+entryDrop*(1-smooth(f/4.2))+fold;
    return {actor,hand,eyes:-side*rad*track[2],drop,free,loose,f,releaseAt,peel,guide,solve};
  };
}
