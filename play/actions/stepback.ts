import {supportPhase} from './stepSupport';
import type { Phrases } from './score';
import { createRetreatDribble, retreating } from './retreatDribble';

import { ScoreStyle, scoringStyle } from './scoringStyle';
import { Matrix4, Quaternion, type Vector3 } from 'three';
import { EWebAction as A, PlayPhase as P, WebActionFlags as Flags, type MatchState, type PlayerState } from '../../../../src/sim/types';
import { armLength, clamp, foreLength, legJoint, mix, smooth, v, wrap } from '../../../../src/render/toon/mesh';
import type { Pose } from '../../../../src/render/toon/rig';
import type { Body, Side } from '../../../../src/render/toon/roster';
import { soleHeight } from '../../../../src/render/toon/shoes';
import type { Approach } from '../../../../src/render/2d/anticipation';

// The B-away move rebounds on the opposite side. Keep both hands on
// their original paths across the low even when the proxy changes lanes.
export const openPullback = {
  lead: 'action',
  keys: [
    [0,    0,    0,    0,   [0,   [.53,-.83,-.18], [.13,-.46,.88]]],
    [.20,  3.1, -3.4,  1.7, [.45, [.63,-.70,-.34], [.08,-.31,.95]]],
    [.33,  5.3, -5.3,  3.8, [.75, [.60,-.76,-.23], [.26,-.56,.79]]],
    [.41,  8.4, -3.0,  3.2, [.82, [.45,-.89,-.11], [.19,-.68,.71]]],
    [.50,  8.9,  2.0,  1.1, [.70, [.36,-.93, .07], [.07,-.80,.60]],
                              [.70, [.42,-.76, .50], [.23,-.67,.71]]],
    [.59,  7.0,  4.8, -1.6, undefined, [.81, [.35,-.91, .21], [.15,-.79,.60]]],
    [.69,  3.6,  6.4, -2.3, undefined, [.78, [.41,-.86,-.31], [.18,-.39,.90]]],
    [.83,  1.7,  3.8, -2.2, undefined, [.63, [.45,-.86,-.23], [.07,-.33,.94]]],
    [1,    0,    0,    0,   undefined, [0,   [.49,-.84,-.22], [.02, .02, 1]]],
  ],
} satisfies Phrases[number];

const bell=(x:number,from:number,peak:number,end:number)=>
  smooth((x-from)/(peak-from))*(1-smooth((x-peak)/(end-peak)));
// A short acceleration and brake keep the middle of a long shoe stroke
// at a steady speed, while leaving zero velocity at both contacts.
const stroke=(q:number)=>q<.2?q*q/.32:q>.8?1-(1-q)*(1-q)/.32:(q-.1)/.8;

// Select once at entry so that a closing defender cannot change the
// foot pattern midair. Include the nearest approach over the next .30 s
// at current velocities, the same horizon as the motion reader.
function roomToStep(s:MatchState,p:PlayerState){
  for(const other of s.players){
    if(other.index===p.index)continue;
    const x=other.x-p.x,z=other.y-p.y,vx=other.vx-p.vx,vz=other.vy-p.vy;
    const nearest=clamp(-(x*vx+z*vz)/Math.max(.001,vx*vx+vz*vz),0,.30);
    if(Math.hypot(x+nearest*vx,z+nearest*vz)<=(other.team===p.team?1.25:1.75))return false;
  }
  return true;
}

// Store the arriving shoes before the generic stride samples the new move.
// Work in court space while loaded. The shoulders, drive foot and release
// still follow the recorded direction and the simulation's live clock.
export function createStepMotion(b:Body) {
  const feet=([-1,1] as const).map(side=>({
    side,j:legJoint(side),start:v(),at:v(),next:v(),yaw:0,pitch:0,clear:0,
  }));
  const forward=v(),across=v(),travel=v(),goal=v(),pole=v(),pocket=v(),from=v();
  const u=b.unit;
  let serial=-1,last=-Infinity,t=0,elapsed=0,live=false,oneTwo=false,pinned=false,open=false;
  let supportTime=0;
  let support:Side=1,low=0,received=false,age=0,extended=0;
  const wrapBack=createRetreatDribble(u,forward,across);
  let behind=false,waiting=false,lastX=0,lastY=0;
  let sending:Side=1;
  let measuring=false,pull=false,released=false;
  const basis=new Matrix4(),prior=new Quaternion(),next=new Quaternion();
  const x=v(),y=v(),z=v();
  function frame(q:Quaternion,n:Vector3,f:Vector3){
    y.copy(f).normalize().negate();
    x.crossVectors(y,n);
    if(x.lengthSq()<1e-6)return false;
    z.crossVectors(x.normalize(),y);
    q.setFromRotationMatrix(basis.makeBasis(x,y,z));
    return true;
  }
  function rollPalm(n:Vector3,f:Vector3,toN:Vector3,toF:Vector3,w:number){
    if(!w||!frame(prior,n,f)||!frame(next,toN,toF))return;
    prior.slerp(next,w);
    n.set(0,0,1).applyQuaternion(prior);
    f.set(0,-1,0).applyQuaternion(prior);
  }
  function landings(x:number,y:number){
    for(const f of feet){
      const first=f.side!==support;
      f.at.set(x/u,0,y/u).addScaledVector(across,f.side*9.2);
      if(live){
        const time=first?.128:.254-.047*low;
        const width=f.side*travel.dot(across)*time;
        f.at.addScaledVector(forward,travel.dot(forward)*time);
        f.at.addScaledVector(across,f.side*clamp(width,(first?-.20:-.58)/u,(first?.16:.60)/u));
        const leading=clamp(f.side*travel.dot(across)*u/1.2);
        const follow=first?.31+.047*leading:.417;
        f.next.set(x/u,0,y/u).addScaledVector(travel,follow)
          .addScaledVector(across,f.side*(9.2+2.65*leading))
          .addScaledVector(forward,f.side*4.05);
      }else f.at.addScaledVector(forward,-19).addScaledVector(across,f.side*3);
    }
  }
  function begin(s:MatchState,p:PlayerState,pose:Pose,origin:Vector3,init:boolean,cue?:Approach,hand?:Side){
    if(s.owner!==p.index||s.oop||s.ultimate||s.stop||s.blocked||p.down||p.stun||
       (s.phase!==P.Carry&&s.phase!==P.Shot))return;
    if((p.actionId===A.Crossover_L||p.actionId===A.Crossover_R)&&
       (p.pose==='OB_Between_L'||p.pose==='OB_Between_R')&&
       scoringStyle(p)===ScoreStyle.BetweenRetreat)return;
    t=p.actionPhase;
    live=p.actionSpan<1;
    const wasPull=pull;
    pull=p.actionId===A.StepBack&&p.actionSpan>1&&
      scoringStyle(p)===ScoreStyle.BetweenRetreat;
    released=!!(p.actionFlags&Flags.ReleasePassed);
    oneTwo=p.actionSpan>2.18;
    age=p.actionAge;
    supportTime=pull&&!released?supportPhase(p):t;
    elapsed=p.crossAge;
    if(!live&&p.crossAge)return;
    forward.set(p.faceX,0,p.faceY).normalize();
    across.set(forward.z,0,-forward.x);
    from.set(p.x/u,0,p.y/u).sub(origin).negate();
    const cross=p.actionId===A.Crossover_L||p.actionId===A.Crossover_R;
    const fresh=init||wasPull!==pull||serial!==p.actionSerial||s.live-last>.061||s.live<last||behind!==cross;
    // A manual seat has no future tape. Wait for the first actual step,
    // then latch the direction through the brake and hand change.
    if(fresh)measuring=false;
    if(!fresh&&measuring&&s.live>last){
      travel.set(p.x-lastX,0,p.y-lastY).multiplyScalar(1/(s.live-last)).clampLength(0,2.6).multiplyScalar(1/u);
      landings(lastX,lastY);
      measuring=false;
    }
    if(fresh&&cross&&!cue?.seconds){
      behind=waiting=true;
      serial=p.actionSerial;
      last=s.live;
      lastX=p.x;
      lastY=p.y;
      return;
    }
    if(!fresh&&waiting&&s.live>last){
      const seconds=s.live-last;
      cue={vx:(p.x-lastX)/seconds,vy:(p.y-lastY)/seconds,seconds};
    }
    if(fresh||waiting){
      waiting=false;
      serial=p.actionSerial;
      behind=cross;
      open=cross?retreating(s,p,cue):roomToStep(s,p);
      // Returning motion also selects open gather and launch in the driver.
      // Leave a crowded shot to the existing compact pickup and release.
      if(!open){last=s.live;return;}
      if(cross){
        // The physical ball lane reflects with the court. The action label does not.
        const lane=(s.ballX-p.x)*across.x+(s.ballY-p.y)*across.z;
        sending=Math.abs(lane)>.05 ? (lane*(t<.5?1:-1)>0?1:-1) : hand??1;
      }
      extended=0;
      received=false;
      low=live?clamp((.69-s.ballZ)/.27):0;
      pinned=!init&&t<(live?.14:.04);
      if(pinned){
        for(const f of feet){
          const shoe=pose[f.j+2];
          f.start.copy(shoe.at).add(origin);
          const toe=pole.set(0,0,1).applyQuaternion(shoe.rotation);
          f.yaw=Math.atan2(toe.x,toe.z);
          f.pitch=-Math.asin(clamp(toe.y,-1,1));
          f.clear=Math.max(0,shoe.at.y-soleHeight(f.pitch));
        }
        support=feet[0].clear<=feet[1].clear?-1:1;
        if(live&&!cross&&Math.abs(feet[0].clear-feet[1].clear)*u<.016){
          const span=(j:number)=>pose[j].at.distanceToSquared(pose[j+2].at);
          support=span(feet[0].j)<=span(feet[1].j)?-1:1;
        }
        const press=feet[support>0?1:0];
        extended=clamp((pole.copy(press.start).sub(origin).dot(forward)*u-.18)/.24);
        travel.set(cue?.vx??0,0,cue?.vy??0).clampLength(0,2.6).multiplyScalar(1/u);
        if(live&&travel.length()*u<.25){
          if(!cross&&!cue?.seconds){
            lastX=p.x;
            lastY=p.y;
            measuring=true;
          }else pinned=false;
        }
        landings(p.x,p.y);
      }
    }
    last=s.live;
    if(behind&&open)wrapBack.sample(t,sending);
    return open?motion:undefined;
  }
  // The simulation covers the entire retreat on its first arc. Keep part
  // of it in reserve until the front foot has accepted the first landing.
  function reserve(land:number){
    return 22*smooth((t-.105)/(land-.105))*(1-smooth((t-land-.014)/.102));
  }
  function hip(offset?:Vector3){
    const t=supportTime;
    if(behind)return -wrapBack.sink;
    if(live)return -3.95*bell(t,0,.456,.9)-2.22*extended*bell(elapsed,-.012,.054,.147);
    const land=oneTwo?.278:.256,rise=oneTwo?.429:.411,down=oneTwo?.82:.815;
    // One hop on the host root. X25 F39-51 brake, F52-58 rise.
    if(pull){
      const plant=bell(t,land-.042,land+.047,rise);
      offset?.addScaledVector(across,support*2.6*plant);
      return -10*bell(t,0,.079,.17)-4*bell(t,.105,.205,land+.04)
        -12*plant+2.35*bell(t,rise-.064,rise+.04,down)
        -8.7*bell(t,down-.045,down+.043,.998);
    }
    if(pinned){
      const load=bell(t,land-.055,land+.013,land+.065);
      const brake=bell(t,land+.047,land+.097,rise);
      offset?.addScaledVector(forward,reserve(land)).addScaledVector(across,support*(4*brake-5*load));
      return -10.8*bell(t,0,.073,.157)-5.6*bell(t,.11,.213,land+.03)
        -9.5*load-12*brake+2.35*bell(t,rise-.064,rise+.04,down)
        -8.7*bell(t,down-.045,down+.043,.998);
    }
    return -10.8*bell(t,0,.073,.157)-5.6*bell(t,.11,.213,land+.056)
      -11.8*bell(t,land-.064,land+.052,rise)
      +2.35*bell(t,rise-.064,rise+.04,down)
      -8.7*bell(t,down-.045,down+.043,.998);
  }
  function gather(ball:Vector3,previous:Vector3){
    if(live||age>.15)return;
    // The simulation socket already rises toward the launch point.
    // Collect the preceding bounce first, without chasing that rise.
    if(!received){pocket.copy(previous);received=true;}
    if(pull){
      // Fold from the actual local catch, with no extra forward pound.
      if(!released)ball.lerp(pocket,1-smooth(age/.15));
      return;
    }
    const close=smooth((age+1/60)/.153);
    ball.lerp(pocket,1-close).addScaledVector(forward,2.05*Math.sin(close*Math.PI));
  }
  function grip(normal:Vector3,fingers:Vector3,from:{normal:Vector3,fingers:Vector3}){
    if(live||age>.168||from.normal.lengthSq()<.1)return;
    const w=1-smooth((age-.012)/.152);
    if(pull){
      if(!released)rollPalm(normal,fingers,from.normal,from.fingers,w);
      return;
    }
    normal.lerp(from.normal,w).normalize();
    fingers.lerp(from.fingers,w).normalize();
  }
  function reach(shooter:boolean,follow:boolean){
    if(live||shooter&&!follow)return 1;
    const release=oneTwo?.609:.597;
    return 1+(shooter?.225:.378)*smooth((t-release+.06)/.054)*
      (1-smooth((t-(shooter?.723:.659))/(shooter?.1:.118)));
  }
  // As a free arm reaches full length, millimetres of extra reach can
  // straighten the elbow in one tick. Ease the length by elbow angle
  // before the standard thigh and palm checks. Keep a held shooter free.
  function fold(target:Vector3,root:Vector3,wrist:Vector3,shoulder:Vector3,primary:boolean,dt:number){
    if(!pinned||!live&&(primary||age>.164&&t<.514))return;
    const free=live?(t<.5?!primary:t<.635):!primary&&age<.134;
    if(free){
      const previous=goal.copy(wrist).add(from).sub(shoulder);
      target.sub(previous).clampLength(0,dt*(live?5.7:6.4)/u).add(previous);
    }
    const previous=root.distanceTo(wrist);
    const square=armLength*armLength+foreLength*foreLength,pair=2*armLength*foreLength;
    const bend=Math.acos(clamp((previous*previous-square)/pair,-1,1));
    const speed=dt*(live?17.3:15.4);
    const low=Math.sqrt(square+pair*Math.cos(Math.min(Math.PI,bend+speed)));
    const high=Math.sqrt(square+pair*Math.cos(Math.max(0,bend-speed)));
    target.clampLength(low,high);
  }
  // The low point is at the lane change in both the 25- and 18-sample
  // moves. Map the two flanks onto one continuous forward bounce.
  function bounce(ball:Vector3,hand:Side,rawY:number,r:number){
    if(!live)return;
    if(behind)return wrapBack.bounce(ball,rawY,r);
    const w=Math.max(low*smooth(t/.15),smooth((t-.293)/.102))*(1-smooth((t-.651)/.177));
    if(!w&&(t<=.278||t>=.5))return;
    // The accelerated entry advances twice as fast up to the floor.
    // Recover time on each side of the change of rate before steering
    // across the lane. The impact itself stays at the recorded sample.
    const left=Math.max(t,1/3)-.5+.5*Math.min(t-1/3,0);
    const seconds=left*(left<0?mix(.696,.348,low):.60);
    const k=smooth(.5+seconds/.236),x=(t<.5?hand:-hand)*(1-2*k);
    const clear=.104*(1-low)*bell(t,.294,.404,.52)+.072*bell(t,.58,.713,.915);
    const reach=.56+.12*bell(t,.088,.355,.51)-.152*smooth((t-.497)/.183);
    goal.copy(forward).multiplyScalar((mix(.388+.177*4*k*(1-k),reach,low)+clear)/u)
      .addScaledVector(across,.402*x/u);
    goal.y=Math.max(r,rawY/u);
    ball.lerp(goal,w);
    // A high incoming dribble can dwell at the pocket until only a few
    // ticks remain. Let the palm push earlier. Bound the descent by the
    // height from which the ball can still fall to this same floor beat.
    if(seconds<0){
      const highest=r-seconds*(7.48+4.905*seconds)/u;
      ball.y-=Math.max(0,ball.y-highest)*smooth((t-.278)/.072);
    }
  }
  // X25 F11–17 opens into the low and X44 F7–17 recovers the free
  // elbow. Both wrists travel independently while the ball is below reach.
  function arm(side:Side,hand:Side,chest:Quaternion,shoulder:Vector3,target:Vector3,
    bend:Vector3,fingers:Vector3,normal:Vector3){
    if(behind)return wrapBack.arm(side,shoulder,target,bend,fingers,normal);
    if(!live){
      const release=oneTwo?.609:.597;
      if(pull){
        // F59-62. Supply the recovery target. createGatherRelease carries
        // the last held arm across the first free tick and eases into it.
        if(released&&side===hand){
          const w=smooth((t-release+.002)/.06)*(1-smooth((t-.69)/.084));
          goal.copy(forward).negate().setY(-.68);
          pole.copy(forward).multiplyScalar(.68).setY(-1);
          rollPalm(normal,fingers,goal,pole,w);
        }
        return;
      }
      if(side===hand&&t>=release-.001){
        const hold=1-smooth((t-.69)/.084);
        fingers.lerp(goal.copy(forward).setY(-.71).normalize(),hold).normalize();
        normal.lerp(goal.copy(forward).setY(-1.74).normalize(),hold).normalize();
      }
      return;
    }
    const sent=side===(t<.5?hand:-hand);
    const w=smooth((t-(sent?.306-.24*low:.233-.124*low))/(sent?.137+.16*low:.205+.09*low))*
      (1-smooth((t-(sent?.57:.546))/(sent?.18:.203)));
    if(!w)return;
    const q=smooth((t-.471)/.166);
    // X25 F15 out, up and forward to the X44 F15 refold.
    const upper=sent?v(side*mix(.416,.405,q),mix(-.758,-.86,q),mix(.503,-.31,q)):
      v(side*mix(.47,.4,q),-.88,mix(-.14,.14,q));
    const fore=sent?v(side*mix(.233,.185,q),mix(-.67,-.393,q),mix(.705,.901,q)):
      v(side*.15,mix(-.53,-.71,q),mix(.84,.69,q));
    upper.normalize().applyQuaternion(chest);
    fore.normalize().applyQuaternion(chest);
    goal.copy(shoulder).addScaledVector(upper,armLength).addScaledVector(fore,foreLength);
    target.lerp(goal,w);
    bend.lerp(pole.subVectors(upper,fore).normalize(),w);
    fingers.lerp(goal.copy(forward).addScaledVector(across,-side*.17).normalize(),w).normalize();
    normal.lerp(goal.set(0,-1,0).addScaledVector(across,-side*.15).normalize(),w).normalize();
  }
  // Put the contact into the driver's own shoe pin before its hip and
  // knee solve. The next dribble inherits the same physical support.
  function soles(side:Side,foot:{pin:Vector3,at:Vector3,rise:number,planted:boolean,angle:number,pitch:number},
    origin:Vector3,jump:number){
    if(!pinned)return;
    const t=supportTime;
    const f=feet[side>0?1:0],push=side===support;
    const join=live?0:smooth((t-.433)/.117);
    if(join>=1)return;
    let clear:number,turn:number,pitch:number;
    if(live){
      const receive=.20-.051*low,plant=behind?.05-.0167*low:.082-.027*low;
      const arrive=behind?plant+.0167*(2-low):plant+.0167;
      const q=measuring?0:clamp(push?(elapsed-plant)/(receive-plant):(elapsed+(behind?.0167:0))/arrive);
      goal.copy(f.start).lerp(f.at,stroke(q)).sub(origin);
      const step=Math.sin(q*Math.PI)**2;
      clear=f.clear*(1-smooth((elapsed+(behind?.0167:0))/(push?.030:arrive)))+
        (push?4.88:Math.max(0,3.15-f.clear))*step;
      // The next foot can leave only after this one has carried the load.
      // A compressed pickup can finish before a second full stride.
      const follow=clamp(push?(elapsed-.317)/.083:(elapsed-receive)/(.112+.018*low));
      goal.lerp(pole.copy(f.next).sub(origin),stroke(follow));
      const arc=Math.sin(follow*Math.PI)**2;
      clear+=(push?3.82:4.16)*arc;
      turn=smooth(q);
      pitch=.20*step+.174*arc;
    }else if(pull){
      // Keep both court anchors through compression. Let the real hop
      // transport the shoes, landing wide without a second rear step.
      const land=oneTwo?.278:.256;
      const flight=clamp((t-.101)/(land-.101));
      const settle=smooth(t/.076);
      turn=stroke(flight);
      goal.copy(f.start).sub(origin);
      pole.copy(across).multiplyScalar(side*13).addScaledVector(forward,push?2.5:-2.5);
      goal.lerp(pole,turn);
      clear=f.clear*(1-settle);
      pitch=(push?.29:.16)*Math.sin(Math.PI*flight)**2;
    }else{
      // 7534248896424398087 F186 / F248 / F310 (zero based).
      // Reach back on the free side, then reverse the split as the
      // original support overtakes it. Compress the two teaching holds.
      const first=clamp(t/.079),setup=push?0:stroke(first);
      goal.copy(f.start).lerp(f.at,setup).sub(origin);
      const land=oneTwo?.278:.256;
      const swing=stroke(clamp((t-(oneTwo?.098:.101))/.109));
      // F248 front contact drives the second retreat. The rear shoe
      // brakes first, then the front shoe draws in under the F310 set.
      const receive=land+.061,finish=land+(oneTwo?.121:.113);
      const place=stroke(clamp((t-.208)/(land-.208)));
      const close=stroke(clamp(push?(t-land)/.061:(t-land-.033)/(finish-land-.033)));
      const step=mix((t<land?reserve(land):22)+(push?-21:mix(18,9,place)),push?-5:4,close);
      const aim=pole.copy(across).multiplyScalar(f.side*mix(12,8.8,close))
        .addScaledVector(forward,step);
      goal.lerp(aim,swing);
      const reach=push?0:Math.sin(first*Math.PI)**2;
      const pass=push?bell(t,.096,.202,receive):bell(t,.105,.19,land);
      const draw=push?0:bell(t,land+.033,land+.072,finish);
      clear=f.clear*(1-smooth((t+.008)/(push?.018:.079)))+5.6*reach+(push?10:6)*pass+7*draw;
      pitch=.24*reach+(push?.39:-.16)*pass+.32*draw;
      turn=Math.max(setup,swing);
    }
    const facing=Math.atan2(forward.x,forward.z)+side*.118;
    const target=f.yaw+wrap(facing-f.yaw)*turn;
    foot.angle+=wrap(target-foot.angle)*(1-join);
    foot.pitch=mix(mix(f.pitch,0,turn)+pitch,foot.pitch,join);
    foot.rise=mix(clear,foot.rise,join);
    foot.planted=jump<.2&&foot.rise<.25;
    foot.at.lerp(goal,1-join);
    foot.at.y=soleHeight(foot.pitch)+jump+foot.rise;
    foot.pin.copy(foot.at).setY(0).add(origin);
  }
  const motion={hip,gather,grip,reach,fold,bounce,arm,soles,
    get turn(){return behind?wrapBack.turn:0;},
    get twist(){return behind?wrapBack.twist:0;},
    get pitch(){return behind?wrapBack.pitch:0;},
    get roll(){return behind?wrapBack.roll:0;},
    get limit(){return live?22.1+3.45*bell(t,.58,.799,.994):22.1;},
    get coil(){return live?
    1-smooth((t-.292)/.173)+smooth((t-.558)/.222):1;}};
  return begin;
}

// The short Step_Back is still a live handle. The action side receives.
// Leave both wrists to the transfer as the rebound changes sides.
const pullback = {
  lead: 'action',
  keys: [
    [0,    0,    0,    0,   [0,   [.53,-.83,-.18], [.13,-.46,.88]]],
    [.20,  2.4, -3.2,  1.7, [.54, [.63,-.70,-.34], [.08,-.31,.95]]],
    [.35,  3.7, -5.6,  3.4, [.69, [.71,-.65,-.28], [.26,-.57,.78]]],
    [.45,  5.8, -3.1,  2.1, [.48, [.53,-.83,-.09], [.16,-.66,.73]]],
    [.50,  6.2,  0,     .6, [0,   [.41,-.89, .19], [.08,-.63,.77]],
                              [0,   [.28,-.92, .25], [.11,-.53,.84]]],
    [.64,  4.5,  4.2, -1.9, undefined, [.55, [.45,-.89, .03], [.17,-.60,.78]]],
    [.81,  2.1,  5.1, -2.3, undefined, [.68, [.54,-.81,-.23], [.09,-.19,.98]]],
    [1,    0,    0,    0,   undefined, [0,   [.49,-.84,-.22], [.02, .02, 1]]],
  ],
} satisfies Phrases[number];

// C05 F10–16 stop, C10 F13–21 fold. Both feet receive the brake together.
// The guide closes on the pickup, before the shot arm folds under the ball.
const hop = {
  lead: 'action',
  keys: [
    [0,    0,    0,    0,   undefined, [0,   [.46,-.88,-.10], [-.08,-.42,.90]]],
    [.054, 8.2, 10.7, -5.1, undefined, [.74, [.34,-.93, .16], [-.54,-.10,.84]]],
    [.101,11.3, 14.4, -7.4, [.47, [.35,-.93,.12], [-.11,-.19,.98]], [.82, [.31,-.92,.24], [-.59,-.08,.80]]],
    [.177,-2.7,  4.1, -3.2, [.54, [.28,-.94,.19], [-.23,-.11,.97]], [.85, [.28,-.91,.32], [-.53, .01,.85]]],
    [.256, 1.9,  1.3, -1.1, [.58, [.24,-.93,.28], [-.34, .02,.94]], [.87, [.31,-.89,.34], [-.54, .12,.83]]],
    [.302,11.7, -4.2,   .6, [.61, [.30,-.93,.22], [-.37, .16,.92]], [.86, [.39,-.86,.33], [-.56, .27,.78]]],
    [.362, 4.1, -3.6,  1.6, [.65, [.34,-.78,.52], [-.58, .57,.58]], [.85, [.46,-.68,.57], [-.50, .71,.49]]],
    [.411, 1.2, -2.4,   .8, [.71, [.43,-.57,.70], [-.56, .79,.24]], [.86, [.49,-.34,.80], [-.45, .86,.24]]],
    [.50, -2.1,  -.7,  1.1, [.77, [.21,-.12,.97], [-.30, .91,.29]], [.84, [.39, .19,.90], [-.39, .90,.17]]],
    [.555,-3.4, -2.3,  2.4, [.81, [.15, .48,.86], [-.24, .95,.22]], [.78, [.28, .45,.85], [-.32, .94,.12]]],
    [.597,-3.8, -4.8,  3.4, [.88, [.08, .82,.57], [-.09, .98,.15]], [.80, [.24, .56,.79], [-.23, .96,.15]]],
    [.655,-3.3, -5.7,  3.9, [.90, [.11, .85,.52], [-.02, .99,.09]], [.74, [.33, .40,.85], [-.19, .96,.21]]],
    [.744,-1.4, -4.2,  2.8, [.78, [.13, .82,.55], [-.04, .99,.13]], [.65, [.48,-.32,.81], [-.16, .77,.62]]],
    [.814, 2.4, -2.2,  1.2, [.65, [.22, .54,.81], [-.08, .95,.30]], [.47, [.49,-.77,.41], [ .04,-.11,.99]]],
    [.866, 5.1,   .7,  -.5, [.51, [.34,-.16,.93], [-.19, .83,.52]], [.32, [.42,-.91,.05], [ .09,-.60,.79]]],
    [1,    0,    0,    0,   [0,   [.35,-.93,.09], [-.13,-.36,.92]], [0,   [.30,-.94,-.16],[ .04,-.66,.75]]],
  ],
} satisfies Phrases[number];

// Root F24–37 and C08 F26–36. Keep the outside shoulder loaded across
// first contact. The closing step, squaring and elbow lift are separate.
const oneTwo = {
  lead: 'action',
  keys: [
    [0,    0,    0,    0,   undefined, [0,   [.54,-.80,-.26], [.06,-.59,.80]]],
    [.052, 9.4, 11.1, -5.2, undefined, [.73, [.43,-.90, .09], [-.46,-.33,.83]]],
    [.098,12.2, 16.6, -7.8, [.46, [.28,-.94,.18], [-.08,-.28,.96]], [.80, [.32,-.91,.25], [-.55,-.17,.82]]],
    [.188,-1.6,  6.2, -6.4, [.57, [.22,-.96,.16], [-.27,-.24,.93]], [.86, [.30,-.93,.21], [-.53,-.04,.85]]],
    [.248,-2.8,  2.3, -5.6, [.63, [.20,-.96,.19], [-.40,-.15,.90]], [.85, [.36,-.90,.25], [-.45,-.15,.88]]],
    [.278, 1.6, -1.4, -4.7, [.66, [.26,-.95,.17], [-.54,-.11,.83]], [.84, [.42,-.86,.28], [-.45,-.21,.87]]],
    [.326,12.8, -7.8, -3.5, [.68, [.29,-.91,.29], [-.54, .08,.84]], [.87, [.46,-.82,.35], [-.53, .09,.84]]],
    [.374, 5.2, -2.7,   .2, [.70, [.34,-.85,.40], [-.52, .39,.76]], [.87, [.47,-.76,.46], [-.51, .49,.71]]],
    [.429, 1.8,  2.4,  1.4, [.73, [.40,-.63,.67], [-.56, .77,.31]], [.84, [.51,-.36,.78], [-.42, .86,.26]]],
    [.515,-1.7,  1.2,   .6, [.77, [.25,-.19,.95], [-.35, .89,.30]], [.83, [.40, .23,.89], [-.38, .92,.12]]],
    [.566,-3.6, -2.8,  1.9, [.83, [.20, .36,.91], [-.27, .94,.22]], [.80, [.28, .48,.83], [-.30, .95,.10]]],
    [.609,-3.9, -5.9,  3.1, [.89, [.08, .84,.54], [-.08, .99,.11]], [.81, [.18, .62,.76], [-.23, .97,.12]]],
    [.674,-2.8, -6.4,  4.3, [.91, [.13, .86,.49], [ .02, .99,.08]], [.75, [.26, .46,.85], [-.20, .96,.19]]],
    [.749,-1.3, -4.9,  3.8, [.80, [.15, .81,.57], [-.02, .98,.17]], [.63, [.49,-.15,.86], [-.13, .83,.54]]],
    [.819, 2.1, -2.4,  1.4, [.69, [.26, .50,.83], [-.12, .95,.29]], [.48, [.55,-.72,.42], [-.11, .09,.99]]],
    [.877, 5.4,  1.8, -1.2, [.48, [.37,-.24,.90], [-.25, .79,.55]], [.30, [.44,-.89,.11], [ .04,-.48,.88]]],
    [1,    0,    0,    0,   [0,   [.34,-.93,.13], [-.12,-.29,.95]], [0,   [.31,-.94,-.15],[ .08,-.66,.75]]],
  ],
} satisfies Phrases[number];

// The bridge exposes stale pose names during the gather. Use the duration
// of the selected profile (0.400, 2.149 or 2.216 seconds) for the whole serial.
export function stepBackForSpan(span:number): Phrases[number] {
  return span < 1 ? pullback : span > 2.18 ? oneTwo : hop;
}

// The bridge replaces the fade span on release and holds the old phase
// until age catches up. Remaining recovery still decreases every tick.
// Pass a known release age from the lead-in for a rushed or post fade.
export function fadePhase(phase:number, age:number, span:number, released:boolean, releaseAt?:number) {
  if (released) return 1 - .5 * Math.min(1, Math.max(0, (span - age) / (52 / 60)));
  return Math.min(.5, releaseAt && releaseAt > 0 ? .5 * age / releaseAt : phase);
}

export default {
  26: hop,
  // Spin jump shot F77–90 / F375–417. Rise away with the elbows still
  // folded, then open the shooting arm late. The guide gives way first.
  35: {
    lead: 'action',
    keys: [
      [0,    0,    0,    0,   undefined, [0,   [.44,-.86,.24], [-.13, .09,.99]]],
      [.061, 6.1,  8.4, -2.5, undefined, [.67, [.47,-.85,.25], [-.48, .08,.87]]],
      [.128, 4.8, 12.3, -1.2, [.55, [.28,-.90,.33], [-.41, .07,.91]], [.83, [.35,-.86,.37], [-.54, .19,.82]]],
      [.186, -.8,  9.2,  1.4, [.60, [.25,-.84,.48], [-.48, .29,.83]], [.85, [.35,-.78,.52], [-.46, .49,.74]]],
      [.273,-8.8,  4.4,  2.8, [.68, [.27,-.64,.72], [-.45, .61,.65]], [.87, [.46,-.59,.66], [-.37, .78,.51]]],
      [.342,-15.4,  .9,  3.5, [.74, [.31,-.31,.90], [-.43, .81,.40]], [.86, [.49,-.17,.85], [-.30, .90,.30]]],
      [.424,-20.8,-2.6,  4.7, [.79, [.39,-.10,.91], [-.49, .82,.31]], [.82, [.36, .18,.92], [-.25, .93,.25]]],
      [.463,-22.4,-5.7,  5.6, [.81, [.35, .18,.92], [-.32, .87,.38]], [.77, [.28, .39,.88], [-.25, .93,.26]]],
      [.50, -23.5,-8.8,  6.3, [.90, [.23, .53,.82], [ .09, .75,.65]], [.78, [.22, .56,.80], [-.24, .94,.21]]],
      [.55, -24.2,-9.4,  6.1, [.92, [.22, .56,.80], [ .09, .80,.59]], [.74, [.42, .30,.86], [-.17, .95,.24]]],
      [.635,-20.6,-7.1,  4.3, [.84, [.21, .63,.75], [ .07, .84,.54]], [.67, [.59,-.31,.74], [-.22, .87,.44]]],
      [.72, -12.1,-3.8,  2.7, [.72, [.27, .61,.74], [-.05, .94,.34]], [.58, [.61,-.60,.52], [-.14, .36,.92]]],
      [.77,  -3.5,  -.9,  1.5, [.62, [.31, .39,.87], [-.17, .91,.38]], [.45, [.59,-.74,.32], [ .03,-.12,.99]]],
      [.825, 5.8,  2.6,  -.9, [.51, [.34,-.16,.92], [-.23, .80,.55]], [.32, [.49,-.86,.11], [ .11,-.49,.86]]],
      [.91,  2.7,  1.2,  -.4, [.28, [.37,-.74,.56], [-.24, .28,.93]], [.17, [.37,-.92,-.12],[ .16,-.63,.76]]],
      [1,    0,    0,    0,   [0,   [.34,-.93,.12], [-.10,-.49,.86]], [0,   [.34,-.91,-.23],[ .09,-.69,.72]]],
    ],
  },
} satisfies Phrases;
