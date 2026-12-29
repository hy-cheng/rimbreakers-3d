import {grip, reach, type Pose} from '../../toon/rig';
import {soleHeight} from '../../toon/shoes';
import {Matrix4, Quaternion, type Vector3} from 'three';
import {EWebAction as A, PlayPhase as P, WebActionFlags as F, type MatchState, type PlayerState} from '../../../sim/types';
import {ankleY, legJoint, armJoint, armLength, foreLength, clamp, mix, smooth, tau, v} from '../../toon/mesh';
import type {Side} from '../../toon/roster';
import {ScoreStyle, scoringStyle} from './scoringStyle';

// Both fields are seconds from the same committed lay start. Missing clocks
// leave ordinary and legacy spins on their original clip progression.
type SpinClock={layElapsedS?:number; spinTakeoffS?:number};
export function supportPhase(p:PlayerState & SpinClock){
  const {layElapsedS:age,spinTakeoffS:duration}=p;
  if(age===undefined||duration===undefined||!Number.isFinite(age)||age<0||
    !Number.isFinite(duration)||duration<=0||!Number.isFinite(p.actionSpan)||duration>=p.actionSpan)return;
  return clamp(age/duration);
}

// Sustain compression as the old toe unloads and the receiving heel settles.
// Return the last part of the drive during forefoot roll.
function transferLoad(g:number){
  return 1.3*smooth((g-.40)/.26)*(1-smooth((g-.74)/.26));
}

// Keep the incoming stride in court space until the post releases.
// Only the two entry samples persist. Neither is updated by the leg solve.
export function createSpinPlant(){
  const start=v(),shoes=[v(),v()],rotations=[new Quaternion(),new Quaternion()];
  let serial=-1,post=0,runningPost=false,exchange=false,heading=0,seated=false;
  let travel=0,incoming=0,pivot=0,open=0,approach=0,trailing=0;
  function clear(){serial=-1;open=0;trailing=0;}
  function capture(p:PlayerState,pose:{at:Vector3;rotation:Quaternion}[],origin:Vector3,init:boolean,ball?:Vector3,arrival=false){
    if(init||p.actionId!==A.ScoopLayup||scoringStyle(p)!==ScoreStyle.SpinLayup)return clear();
    if(serial===p.actionSerial)return;
    if(p.z>0||p.lay>.18)return clear();
    serial=p.actionSerial;
    // A wrist trailing behind its shoulder has to clear the hip on
    // recovery. Leave a forward reaching pickup on its existing line.
    const arm=armJoint(p.actionSide<0?1:-1);
    const wrist=pose[arm+2],shoulder=pose[arm];
    trailing=wrist&&shoulder?smooth(((shoulder.at.x-wrist.at.x)*p.faceX+
      (shoulder.at.z-wrist.at.z)*p.faceY)/(.75*foreLength)):0;
    open=0;
    if(ball){
      // Only open the empty arm when the other hand led the incoming bounce.
      // Sample the palm and all finger joints before the driver reuses the pose.
      const local=ball.clone().sub(origin);
      const gap=(j:number)=>{
        let d=Math.min(pose[j+2].at.distanceTo(local),pose[j+3].at.distanceTo(local));
        const first=j===8?19:38;
        for(let i=first;i<first+19;i++)d=Math.min(d,pose[i].at.distanceTo(local));
        return d;
      };
      const other=gap(arm===8?15:8),own=gap(arm);
      open=smooth((own-other)/foreLength)*smooth((own-foreLength)/foreLength);
    }
    start.copy(origin); approach=Math.hypot(p.vx,p.vy)||0;
    pivot=supportPhase(p)!==undefined?-.8*p.actionSide:0;
    heading=Math.atan2(p.faceX,p.faceY);
    for(const side of [-1,1] as const){
      const i=side===1?1:0,shoe=pose[legJoint(side)+2];
      shoes[i].copy(shoe.at);
      rotations[i].copy(shoe.rotation);
    }
    const distance=(foot:Vector3)=>Math.hypot(foot.x-16*p.faceX,foot.z-16*p.faceY,foot.y-ankleY);
    post=distance(shoes[1])<distance(shoes[0])?1:0;
    // A raised heel can still be on the floor. Test the incoming sole.
    seated=shoes[post].y-soleHeight(pitch(rotations[post]))<.12;
    // Transfer only from a lagging loaded toe to a shoe already in
    // recovery. A viable existing support keeps its original post.
    const ahead=(shoe:Vector3)=>shoe.x*p.faceX+shoe.z*p.faceY;
    const swing=shoes[1-post];
    exchange=arrival&&seated&&
      ahead(shoes[post].clone().add(v(0,-ankleY,7.36).applyQuaternion(rotations[post]))) < 0&&swing.y>ankleY+10&&p.vx*p.faceX+p.vy*p.faceY>3;
    // In a running flight gap the receiving shoe can be on the finishing
    // side. Keep its opposite leg swinging through the plant and takeoff.
    runningPost=arrival&&!seated&&swing.y-soleHeight(pitch(rotations[1-post]))>.12&&
      approach>0&&(post===1?1:-1)===(p.actionSide<0?1:-1);
    if(exchange){post=1-post;seated=false;}
    if(seated)pivot*=.55;
  }
  const pitch=(q:Quaternion)=>Math.asin(clamp(-v(0,0,1).applyQuaternion(q).y,-1,1));
  // A heel already settling into support can roll sooner than a shoe
  // still travelling to its post. Preserve the captured forefoot in push().
  function liftHeel(g:number){
    if(!pivot){
      const roll=seated?0:smooth(approach/5)*smooth((shoes[post].y-ankleY)/10);
      if(!roll)return smooth((g-.68)/.32)*(seated?.60:.28);
      const start=.68-.09*roll;
      return smooth((g-start)/(1-start))*.28;
    }
    return seated?.60*smooth((g-.21)/.79):.34*smooth((g-.45)/.55);
  }
  function rear(g:number){
    return rotations[1-post].clone().multiply(new Quaternion().setFromAxisAngle(v(1),.55*smooth(g/.52)));
  }
  function roll(side:Side,q:Quaternion,g:number,release:number){
    if(serial<0||release===1)return;
    const i=side===1?1:0;
    if(exchange&&i!==post){
      q.slerp(rear(g),1-smooth((g-.55)/.45));
      return;
    }
    if(i===post){
      const flat=new Quaternion().setFromAxisAngle(v(0,1,0),heading+side*.08+pivot*liftHeel(g));
      flat.multiply(new Quaternion().setFromAxisAngle(v(1),liftHeel(g)));
      q.slerp(flat,1-release);
    }
    q.slerp(rotations[i],1-smooth((pivot?incoming:g)/(i===post?.45:1)));
  }
  function plant(side:Side,origin:Vector3,base:number,g:number,peel=0){
    if(serial<0)return;
    const i=side===1?1:0,from=shoes[i]; incoming=g;
    travel=(origin.x-start.x)*Math.sin(heading)+(origin.z-start.z)*Math.cos(heading);
    // Load the shoe closest to the plant, even on a wrong-foot takeoff. The drive knee
    // takes over in flight, independently of which stride entered first.
    if(i!==post){
      const wind=runningPost? smooth((g-.35)/.65)*smooth(approach/4) : 0;
      // Sweep the unloaded leg outside the receiving hip. The toe stays
      // anchored until the exchange releases it into the existing arc.
      const x=side*(exchange?12:8+2*wind),z=-7+6*wind;
      const goal=v(x*Math.cos(base)+z*Math.sin(base),13+2*wind,z*Math.cos(base)-x*Math.sin(base));
      if(exchange){
        // Roll off the old toe and recover the rear leg through ascent.
        const free=smooth((g+.43*Math.sqrt(peel)-.51)/.92);
        const toe=v(0,-ankleY,7.36),q=rear(g);
        const ankle=from.clone().add(start).sub(origin).add(toe.clone().applyQuaternion(rotations[i])).sub(toe.applyQuaternion(q));
        const lift=soleHeight(pitch(q));
        ankle.lerp(goal,free);
        return ankle.setY(mix(lift,goal.y,smooth((g-.51)/.49)));
      }
      return from.clone().lerp(goal,g);
    }
    const x=side*8;
    // Place the forefoot ahead of the moving hip before accepting weight.
    const landing=v(x*Math.cos(heading)+16*Math.sin(heading),ankleY,16*Math.cos(heading)-x*Math.sin(heading));
    // A returning stride with both shoes clear can brake earlier than a transfer.
    const flight=exchange?0:smooth(approach/5)*smooth((from.y-ankleY)/10);
    const phase=clamp(g/(.46+.12*smooth((from.y-7)/17)-.035*flight));
    const arrive=exchange?smooth(phase):phase*(1+phase*(1-phase));
    if(seated)return from.clone().add(start).sub(origin);
    // Brake the recovering shoe on approach to the fixed court point.
    const swing=smooth((from.y-ankleY)/5);
    landing.lerp(from,1-swing).setY(ankleY);
    const arc=Math.min(1.5,from.distanceTo(landing)*.12)*4*arrive*(1-arrive);
    return from.clone().lerp(landing,arrive).add(start).sub(origin).addScaledVector(v(0,1),arc);
  }
  function push(side:Side,at:Vector3,g:number){
    if(serial<0||(side===1?1:0)!==post)return;
    // Rotate the captured shoe around the metatarsal before the foot
    // folds back under the hip. Disengage with the existing flight blend.
    if(seated){
      const q=new Quaternion();
      roll(side,q,g,0);
      const point=v(0,-ankleY,7.36);
      const offset=point.clone().applyQuaternion(rotations[post]).sub(point.applyQuaternion(q));
      at.add(offset.setY(0));
      at.y+=soleHeight(pitch(q))-shoes[post].y;
      return;
    }
    const a=liftHeel(g);
    if(!pivot){
      const forward=7.36*(1-Math.cos(a))+ankleY*Math.sin(a);
      at.x+=forward*Math.sin(heading+side*.08);
      at.z+=forward*Math.cos(heading+side*.08);
      at.y+=soleHeight(a)-ankleY;
      return;
    }
    const forward=7.36*Math.cos(a)-ankleY*Math.sin(a),bearing=heading+side*.08;
    at.x+=7.36*Math.sin(bearing)-forward*Math.sin(bearing+pivot*a);
    at.z+=7.36*Math.cos(bearing)-forward*Math.cos(bearing+pivot*a);
    at.y+=soleHeight(a)-ankleY;
  }
  const support=(hand:Side)=>serial<0?-hand:post===1?1:-1;
  // The belt trails the rolling post while the ribs continue forward. Use the
  // entry bearing throughout the turn and unload with ascent, never elapsed frames.
  function recoil(hip:Vector3,chest:Quaternion,g:number,z:number){
    if(serial<0)return;
    // Shorten the seated leg while the root passes its forefoot.
    // The shoe stays pinned and the offset expires before flight.
    if(seated&&pivot&&g<1){
      const forward=v(Math.sin(heading),0,Math.cos(heading));
      const lag=travel+hip.clone().sub(shoes[post]).dot(forward)-7.36;
      const load=smooth(g/.5)*(1-smooth((g-.52)/.48));
      hip.addScaledVector(forward,-1.25*load*smooth(lag/20)*smooth(approach/6));
      // Accept weight early, then finish the extra drive before toe-off.
      const press=smooth(g/.38)*(1-smooth((g-.42)/.40));
      hip.y-=2.2*load+1.15*press;
    }else if(exchange&&g<1){
      // Absorb the approach on the outgoing toe, then drive from the
      // receiving post. Keep both court anchors in their original frames.
      const brake=clamp(g/.40);
      const accept=brake*(2-brake)*(1-smooth((g-.42)/.58));
      hip.y-=4.25*accept+transferLoad(g);
    }else if(!seated&&g<1){
      hip.y-=1.2*smooth((shoes[post].y-ankleY)/10)*smooth(approach/6)*smooth(g/.45)*(1-smooth((g-.45)/.55));
    }
    const a=smooth((g+z/.21-.836)/.164)*(1-smooth((z-.012)/.24))*Math.min(1,approach/6);
    if(!a)return;
    hip.x-=Math.sin(heading)*a*.84;
    hip.z-=Math.cos(heading)*a*.84;
    chest.premultiply(new Quaternion().setFromAxisAngle(v(Math.cos(heading),0,-Math.sin(heading)),a*.025));
  }
  return {get transfer(){return serial>=0&&exchange;},get stepping(){return serial>=0&&runningPost;},get vacant(){return open;},recoil,capture,clear,plant,roll,support,push,get trailing(){return trailing;}};
}

type Arm={target:Vector3; fingers:Vector3; normal:Vector3};
function palm(f:Vector3,n:Vector3){
  const y=f.clone().normalize().negate(),x=y.clone().cross(n);
  if(x.lengthSq()<1e-8)x.crossVectors(y,Math.abs(y.z)<.95?v(0,0,1):v(1));
  x.normalize();
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x,y,x.clone().cross(y)));
}

export function spinLayup(s:MatchState,p:PlayerState,h:Side,jump:number,sinceHold:number){
  if(p.actionId!==A.ScoopLayup||scoringStyle(p)!==ScoreStyle.SpinLayup||!p.actionSide||p.actionSide*h>=0||
    s.owner!==p.index||s.stop||s.blocked||s.ultimate||s.oop||p.down||p.stun||
    (p.actionFlags&F.Ultimate))return;
  const held=s.phase===P.Carry&&!(p.actionFlags&F.ReleasePassed);
  if(!held&&(s.phase!==P.Shot||!(p.actionFlags&F.ReleasePassed)))return;
  // Core f05642e: GatherStride changes rate at LaneOpenS. Height() is
  // a quarter sine from that plant to release, independent of clip span.
  // Join the ground, rise and shot clocks at lift and release.
  const lift=.25,release=.545,tailRate=(1-release)/.50;
  const phase=supportPhase(p),extended=phase!==undefined;
  const ground=held&&p.z<=0?(phase??clamp(p.lay/.18)):1,rise=2/Math.PI*Math.asin(clamp(p.z/.62));
  const elapsed=s.playElapsed??(Number.isFinite(sinceHold)?sinceHold:0);
  const t=held?(p.z>0?mix(lift,release,rise):lift*ground):release+tailRate*elapsed;
  const span=(a:number,b:number)=>smooth((t-a)/(b-a));
  // The bearing to the ball can wrap behind the head near the rim.
  // Keep the torso and gaze with the plant through compression, but
  // let the arms settle from the follow-through on their original arc.
  const compression=.89;
  const weight=span(0,.115)*(1-span(compression,1.02));
  // Incoming reach follows the pickup clip. The support leg follows
  // the physical lay clock, even when the clip has passed its old lift.
  const handTime=held&&p.z<=0?lift*clamp(p.lay/.18):t;
  const handSpan=(a:number,b:number)=>smooth((handTime-a)/(b-a));
  const armWeight=handSpan(0,.115)*(1-span(.805,1.02));
  if(!weight)return;
  // Offset the shoulders, eyes and trailing foot without wrapping yaw at pi.
  const load=span(0,.135)*(1-span(.14,.291));
  // Settle from the approach, then extend as the heel rises.
  const compressionBase=2.1*(1-span(.02,.125));
  const compressionIn=extended?compressionBase+3.7*span(.10,.175)*(1-span(.175,.25)):compressionBase+1.5*span(.06,.17)*(1-span(.17,.26));
  // Keep yielding through sole contact. The turn and gaze unwind separately.
  const settle=.925;
  const absorb=compressionIn+3.15*span(.843,settle)*(1-span(settle,.991));
  // Accelerate and brake over the outer quarters. Carry angular speed
  // through the tuck instead of concentrating it at the middle sample.
  const u=clamp((t-lift)/(.528-lift));
  const arcTurn=u<.25?8*u*u/3:u>.75?1-8*(1-u)**2/3:(4*u-.5)/3;
  // Let the rise inherit the push, accelerate through the fold and
  // rejoin the established finishing arc before the wrist clears.
  const turn=mix(smooth(u)+.36*u*(1-u)**3,arcTurn,smooth((u-.55)/.35));
  const advance=Math.max(0,(p.vx??0)*(p.faceX??0)+(p.vy??0)*(p.faceY??0));
  // A moving plant can use the shoulder lead to turn the belt before
  // departure. Fade this out below walking speed for stationary scoops.
  const shoulderLead=.36;
  const run=smooth(advance/1.5);
  const push=(extended?.87:shoulderLead)*ground**(extended?1.32:1.55)/tau;
  // Integrate two smooth changes of angular rate. Choose the peak from
  // the remaining arc so both heading and speed meet the release curve.
  const fold=.49,join=.90,finish=1-8*(1-join)**2/3;
  const start=.74,end=16*(1-join)/3;
  const peak=(2*(finish-push)-fold*start-(join-fold)*end)/join;
  const integral=(x:number)=>x*x*x*(1-.5*x);
  const launch=u<fold?push+start*u+(peak-start)*fold*integral(u/fold):
    push+(start+peak)*fold/2+peak*(u-fold)+(end-peak)*(join-fold)*integral((u-fold)/(join-fold));
  const carried=u<join?mix(turn,launch,run):turn;
  const lead=4*turn*(1-turn),coil=span(.07,.29)*(1-turn);
  const unwind=span(.36,.48)*(1-span(.49,.68));
  const driveIn=ground**(4-smooth(advance/7));
  // Lead with the pelvis as the loaded shoe rolls. Leave the ribs
  // and both wrist sockets on the original protection arc.
  const preload=h*.24*span(.10,lift)*(1-span(lift,.405));
  const belt=h*(tau*carried+.14*driveIn*(1-turn));
  // Carry the pickup through its hand exchange before the chest catches
  // up. The swing leg follows as the planted foot rolls off its anchor.
  const ribs=h*(tau*mix(turn,carried,span(.115,.31))+.46*coil+shoulderLead*lead+.19*unwind);
  const spot=mix(ribs+h*(.26*coil+.60*lead),h*tau,span(.407,.5));
  const feet=h*(tau*mix(turn,carried,span(lift,.34))-.38*lead);
  const peel=span(lift,.34),drive=peel*(1-span(release,.82));
  let yieldY=0,vacant=0,trailing=0,swing=h;
  function step(side:Side,at:Vector3,anchor:Vector3,base:number,rise=jump,
    entry?:ReturnType<typeof createSpinPlant>,origin?:Vector3){
    if(entry?.transfer)yieldY=transferLoad(ground);
    if(entry?.stepping)swing=entry.support(h)===1?-1:1;
    if(entry&&origin&&peel<1){
      trailing=entry.trailing; vacant=entry.vacant;
      const shoe=entry.plant(side,origin,base,extended?Math.min(1,p.lay/.18):ground,peel);
      if(shoe){at.copy(shoe).setY(shoe.y+rise);entry.push(side,at,ground);}
    }
    // Unload the second shoe only as the new facing leads the hips.
    // The driver may already be lifting it to relocate its court pin.
    // Supply any missing clearance without stacking two step heights.
    if(side===h){
      at.y+=1.8*span(.79,.87)*(1-span(.87,.915));
      const turnOut=Math.abs(p.faceX*Math.cos(base)-p.faceY*Math.sin(base));
      const unload=span(.94,1)*(1-span(1,1.02))*smooth(turnOut/.48);
      if(unload)at.y=Math.max(at.y,ankleY+2*unload);
    }
    // Recover the trailing post under the hip before the landing solve.
    if(swing!==h&&side===h&&!held){
      const extend=span(release,.755)*(1-span(.87,.95));
      const a=base+feet;
      const goal=v(anchor.x+side*7*Math.cos(a)-4*Math.sin(a),rise+ankleY+4,anchor.z-4*Math.cos(a)-side*7*Math.sin(a));
      at.lerp(goal,extend);
    }
    if(!drive)return;
    const knee=side===swing,angle=base+feet;
    const sweep=span(.32,.49);
    // Scissor across the turn. As the shooting side extends, open
    // the folded leg and let the other heel recoil under the seat.
    const unfold=span(.46,.72);
    // Carry both heels forward with the rising thigh before the fold.
    // Shorten the trailing lever without narrowing the scissor.
    const advanceFeet=1.5*(1-span(.34,.44));
    const cross=swing!==h?1:0;
    const z=advanceFeet+(knee?11-3*sweep-6*unfold-3*cross:-12-3*lead+5*unfold+cross*(5+2*lead));
    // Open the moving scissor through the deposit, then yield to the landing.
    const spreadLegs=run*span(.36,.53)*(1-span(.64,.79));
    const x=side*(4+lead+2*unfold+2.4*spreadLegs);
    const height=knee?19+6*lead-7*unfold-3*spreadLegs-2*cross:8+6*lead+3*unfold+cross*2;
    at.lerp(v(anchor.x+x*Math.cos(angle)+z*Math.sin(angle),rise+height,
      anchor.z+z*Math.cos(angle)-x*Math.sin(angle)),drive);
  }
  const toe=(side:Side)=>drive*(side===swing?.28:.46);

  // OVR F649–682: the opposite arm carries wide while the finishing
  // hand opens. F694–740: bring the ball in before the second hand returns.
  const high=handSpan(.19,.345),tuck=handSpan(.335,.415),open=handSpan(.41,.52);
  const free=Math.max(0,(t-release)/tailRate);
  const guide=1-handSpan(.424,.498),out=smooth(free/.13);
  const lower=smooth((free-.055)/.365);
  const curl=.22-.16*out+.29*lower;
  const spread=handSpan(.16,.299)*(1-handSpan(.345,.41));
  const receive=handSpan(.343,.409);
  const reach=armLength+foreLength-.07;
  // Lift the elbow while the hand is still outside. Finish with the forearm
  // rising beside the head and let the fingers follow the shot.
  const extend=handSpan(.436,.596),clear=handSpan(.432,.526);
  const outside=handSpan(.4,.478)*(1-handSpan(.482,.534));
  // Keep space in front of the shoulder as the elbow folds, then
  // follow the downward swing into the receiving arm's stance.
  const foldRoom=2*span(.73,.82)*(1-span(.82,.98));
  const follow=5*span(.835,.95);
  const wrist=v(h*(-11+19*open-11*clear+11*outside+4*lower),
    -9+12*open+30*extend-36*lower-follow,17+4*open-15*clear+3*outside+6*out-7*lower+foldRoom);
  // Carry the wrist around the crown before straightening into release.
  // Return to the authored line before the last two held samples.
  const arc=handSpan(.454,.509)*(1-handSpan(.509,.533));
  wrist.addScaledVector(v(h,0,1),1.75*arc);
  wrist.clampLength(0,reach);
  const facing=palm(v(h*(-.32+.68*open-.5*clear),.24+.31*clear-.64*out-1.2*lower,1),
    v(-h*(.96-.74*clear+.64*lower),.32+.78*clear-.85*lower,.08));
  // During the hand exchange, gather the ball toward the shooting
  // shoulder before extending. Flex the elbow and turn the supporting
  // palm under the ball while the torso unwinds through the lane.
  const cradle=handSpan(.366,.436)*(1-handSpan(.436,.505));
  wrist.addScaledVector(v(h*3.6,0.75,-1.7*handSpan(.42,.445)),cradle);
  facing.slerp(palm(v(-h*.28,.58,1),v(-h*.36,1,-.32)),0.28*cradle);
  // Keep the leather outside the turn and tip the carrying palm
  // underneath it before the finishing hand closes.
  const guard=handSpan(.27,.336)*(1-handSpan(.336,.392));
  const carry=palm(v(h*.4,.59,1),v(h,.36+.21*guard,.14));

  // Roll the carrying palm behind the ball as the arm opens. This brings
  // the wrist inside reach without moving the ball or changing the elbow pole.
  const roll=handSpan(.16,.25)*(1-handSpan(.345,.47));
  carry.premultiply(new Quaternion().setFromAxisAngle(v(0,1),-h*.42*roll));
  function socket(ball:Vector3,root:Vector3,q:Quaternion,r:number){
    const offset=v(0,-4,r+1.2).applyQuaternion(facing).add(wrist);
    const sweep=v(-h*(14+12*spread),-20+27*high-12*tuck,21-4*high);
    sweep.x-=h*.85*guard;
    // Let the outside carry rise into the tuck without a high second crest.
    sweep.y-=4.5*guard+2.2*run*handSpan(.27,.324)*(1-handSpan(.324,.377));
    offset.lerp(sweep,1-receive);
    ball.lerp(offset.applyQuaternion(q).add(root),weight);
    // Keep the shoulder drop out of the protected carry target.
    ball.y+=yieldY*weight;
  }
  function arm(side:Side,root:Vector3,q:Quaternion,ball:Vector3,r:number,a:Arm,pole:Vector3){
    const main=side===h;
    if(yieldY){root=root.clone();root.y+=yieldY;}
    const shield=palm(v(side*.43,-.8,.46),v(-side,.15,.52));
    const frame=main?facing.clone().slerp(shield,spread):shield.slerp(carry,guide);
    frame.premultiply(q);
    const recover=handSpan(.56,.85);
    const target=main?v(side*(9+8*spread),-16+10*spread,15-11*spread):
      v(side*(18-7*recover),-8-8*recover,2+10*recover);
    target.applyQuaternion(q);
    if(main&&!held)target.copy(wrist).applyQuaternion(q);
    const touchWeight=main?(held?1-spread:0):guide;
    if(touchWeight){
      const touch=v(0,4,-r-1.2).applyQuaternion(frame).add(ball).sub(root);
      target.lerp(touch,touchWeight).clampLength(0,reach);
    }
    // The live bounce may still be outside the carrying shoulder.
    // Leave that hand free to collect it while the other clears the hip.
    const lane=(s.ballX-p.x)*p.faceY-(s.ballY-p.y)*p.faceX;
    const across=ball.clone().sub(root).applyQuaternion(q.clone().invert());
    const empty=smooth((-side*across.x-6)/11);
    const near=main&&Number.isFinite(lane)?smooth((side*lane/Math.max(.15,s.ballZ)-.26)/.18):0;
    const avoid=empty*(1-near)*handSpan(0,.075)*(1-handSpan(.095,.20));
    target.lerp(v(side*7,-11,10).applyQuaternion(q),avoid);
    if(main&&vacant)
      target.lerp(v(side*15,-9,15).applyQuaternion(q),vacant*handSpan(.10,.21)*(1-handSpan(.23,.31))*empty);
    const room=main?trailing*empty*(1-near)*handSpan(.07,.14)*(1-handSpan(.20,.26)):0;
    if(room)target.addScaledVector(v(side,0,1).applyQuaternion(q),8*room).clampLength(0,reach);
    const radius=mix(a.target.length(),target.length(),armWeight);
    a.target.lerp(target,armWeight).setLength(radius);
    if(avoid){
      const lateral=v(side,0,0).applyQuaternion(q);
      a.target.addScaledVector(lateral,avoid*Math.max(0,20-a.target.dot(lateral))).clampLength(0,reach);
    }
    pole.lerp(v(side*(.75+room),-1,-.62+.65*room).applyQuaternion(q),armWeight);
    const rotation=armWeight===1?frame:palm(a.fingers,a.normal).slerp(frame,armWeight);
    // As the finishing arm clears the leather, carry the fingers around
    // with the folding forearm. Keep the authored twist about that line.
    if(main&&(held?spread>0:lower>0)){
      // Once the follow-through descends, unwind with the forearm instead
      // of pointing the fingers down while the elbow is still below them.
      // Fade with the arm so the next action owns its original hand frame.
      const relax=held
        ?smooth((a.target.clone().add(root).distanceTo(ball)-r-9)/17)*handSpan(.16,.21)*(1-handSpan(.35,.41))
        :lower*armWeight;
      if(relax){
        const d=clamp(a.target.length(),armLength-foreLength+.001,armLength+foreLength-.009);
        const axis=a.target.clone().normalize();
        const along=(armLength*armLength-foreLength*foreLength+d*d)/(2*d);
        const bend=pole.clone().addScaledVector(axis,-axis.dot(pole)).normalize();
        const fore=axis.multiplyScalar(d-along).addScaledVector(bend,-Math.sqrt(Math.max(0,armLength*armLength-along*along))).normalize();
        const swing=new Quaternion().setFromUnitVectors(v(0,-1,0).applyQuaternion(rotation),fore);
        rotation.premultiply(new Quaternion().slerp(swing,.63*relax));
      }
    }
    a.fingers.set(0,-1,0).applyQuaternion(rotation);
    a.normal.set(0,0,1).applyQuaternion(rotation);
    if(yieldY)a.target.y+=yieldY;
  }
  // The support clock begins at commitment. Spot the finish again
  // at takeoff, before the returning guide closes.
  const chin=held?smooth(ground/.39)*(1-span(.11,lift)):0;
  return {ground,chin,carryRise:span(lift,.345),peel,weight,load,absorb,belt,preload,ribs,spot,feet,step,toe,tuck,open,guide,curl,socket,arm};
}

type SpinPickup={
  pending:boolean; hand:1|-1;
  pos:[number,number,number]; vel:[number,number,number];
  fraction:number; ageS:number; palmGapM:number;
};
type PickupFrame={pose:Pose;origin:Vector3;ball:Vector3;contact:boolean;guided:boolean};

// Called only on the committed carry, after the authored gather and gait.
// Web already supplies Y-up metres. Swap the hand convention here once.
// Never feed a solved hand or display velocity back into the match.
export function fitSpinPickup(p:PlayerState & SpinClock & {spinPickup?:SpinPickup},
  frame:PickupFrame,hand:Side,chest:Quaternion,r:number,unit:number,curl:number){
  const {spinPickup:pick,layElapsedS:loadTime}=p;
  if(!pick||supportPhase(p)===undefined||loadTime===undefined||
    !triple(pick.pos)||!triple(pick.vel)||(pick.hand!==1&&pick.hand!==-1)||
    !Number.isFinite(pick.ageS)||pick.ageS>=.20||typeof pick.pending!=='boolean')return;
  const gap=pick.palmGapM;
  if(!Number.isFinite(gap)||!Number.isFinite(pick.fraction))return;
  if(pick.pending ? !(pick.ageS===-1&&pick.fraction===-1) :
    !(pick.ageS>=0&&pick.fraction>=0&&pick.fraction<=1))return;
  const side:Side=pick.hand===1?-1:1,j=armJoint(side),root=frame.pose[j].at;
  const center=v(...pick.pos).divideScalar(unit).sub(frame.origin);
  if(pick.pending){
    // Rotate the bend plane about the hip-to-ankle line. Neither
    // endpoint nor the shoe frame is moved by this clearance.
    const leg=legJoint(side),thigh=frame.pose[leg],shin=frame.pose[leg+1];
    const line=frame.pose[leg+2].at.clone().sub(thigh.at).normalize();
    const reachKnee=shin.at.clone().sub(thigh.at);
    const away=shin.at.clone().sub(center);
    // Knee envelope in rig units. Dampen the lever near extension.
    const room=r+3.6-away.length();
    if(room>0){
      const lever=line.clone().cross(reachKnee).dot(away.normalize());
      const angle=clamp(room*lever/(lever*lever+4),-.095,.095);
      const pivot=new Quaternion().setFromAxisAngle(line,angle);
      shin.at.copy(reachKnee.applyQuaternion(pivot)).add(thigh.at);
      thigh.rotation.premultiply(pivot);
      shin.rotation.premultiply(pivot);
    }
  }
  const ease5=(x:number)=>{const t=clamp(x);return t*t*t*(10+t*(-15+6*t))};
  const age=pick.ageS;
  // Keep the initial secured sample on the incoming trajectory. A
  // cross-body transfer needs more travel than a same-hand carry.
  // The quintic weight has zero slope and curvature at each end.
  const blend=ease5((age-.013)/(side===hand ? .142 : .082));
  const authored=frame.ball.clone().sub(frame.origin);
  if(blend===1)center.copy(authored);
  else center.lerp(authored,blend);
  // Reach for the displaced socket without moving either shoulder.
  const off=armJoint(side===1?-1:1);
  const other=frame.pose[off].at, guide=frame.pose[off+2];
  if(side===hand&&blend<1){
    const want=guide.at.clone().add(center).sub(authored);
    want.lerp(guide.at,1-smooth((loadTime-.04)/.078));
    const tip=reach(frame.pose,off,other,want,frame.pose[off+1].at.clone().sub(other),armLength,foreLength,v(1,0,-.16*side).applyQuaternion(chest));
    grip(frame.pose,off,tip,v(0,-1,0).applyQuaternion(guide.rotation),v(0,0,1).applyQuaternion(guide.rotation),.22,.76,pick.pending?undefined:{center,radius:r});
  }
  const ahead=v(p.faceX,0,p.faceY).normalize();
  const axis=center.clone().sub(root).normalize();
  const across=v(ahead.z,0,-ahead.x).multiplyScalar(side);
  const load=side===hand?smooth(Math.max(0,pick.ageS)/.085):0;
  const down=v(0,-1,0),tilt=new Quaternion().setFromUnitVectors(down,axis);
  const swing=new Quaternion().slerp(tilt,load);
  const normal=down.applyQuaternion(swing);
  const fingers=ahead.clone().applyQuaternion(swing);
  const turn=new Quaternion().setFromUnitVectors(normal.clone().multiplyScalar(r+1.2).addScaledVector(fingers,3.74).normalize(),axis);
  const seat=new Quaternion().slerp(turn,load);
  fingers.applyQuaternion(seat);normal.applyQuaternion(seat);
  const align=smooth(loadTime/.072);
  const target=center.clone().addScaledVector(normal,-r-1.2).addScaledVector(fingers,-3.74);
  if(pick.pending){
    target.y+=gap/unit;
    target.lerp(frame.pose[j+2].at,1-align);
  }
  const pole=across.clone().add(v(0,-1,0)).addScaledVector(ahead,-.7);
  if(pick.pending){
    pole.lerp(frame.pose[j+1].at.clone().sub(root).normalize(),1-align);
    const q=frame.pose[j+2].rotation;
    fingers.lerp(v(0,-1,0).applyQuaternion(q),1-align).normalize();
    normal.lerp(v(0,0,1).applyQuaternion(q),1-align).normalize();
  }
  // Let the empty hand clear the new carrier. The opposite assignment
  // retains the incoming hand on the leather as the palm rolls over.
  const back=side===hand?smooth((age-.043)/.157):smooth(age/.10);
  const q=frame.pose[j+2].rotation;
  if(back){
    const arc=new Quaternion().setFromUnitVectors(normal,v(0,0,1).applyQuaternion(q));
    const twist=new Quaternion().setFromUnitVectors(fingers.clone().applyQuaternion(arc),v(0,-1,0).applyQuaternion(q));
    const rot=new Quaternion().slerp(twist.multiply(arc),side===hand?smooth((age-.048)/.115):back);
    fingers.applyQuaternion(rot);normal.applyQuaternion(rot);
    const old=frame.pose[j+2].at;
    if(side===hand){
      target.lerp(old,back);
      const clearance=4*back*(1-back)*smooth((age-.06)/.05);
      target.addScaledVector(v(-side*2,-6,0).applyQuaternion(chest),clearance);
    }
    else target.copy(center).addScaledVector(normal,-r-1.2).addScaledVector(fingers,-3.74).lerp(old,ease5((age-.12)/.06));
    pole.normalize().lerp(frame.pose[j+1].at.clone().sub(root).normalize(),side===hand?smooth((age-.015)/.11):back);
  }
  // Keep the empty elbow low while the wrist clears the new carrier.
  if(side===hand&&back>0)pole.y-=2.5*back*(1-back);
  const tip=reach(frame.pose,j,root,target,pole,armLength,foreLength,v(1,0,.16*side).applyQuaternion(chest));
  grip(frame.pose,j,tip,fingers,normal,mix(.18,side===hand?curl:.22,back),mix(.55,.76,back),
    pick.pending||side===hand&&back>.5?undefined:{center,radius:r});
  if(blend<1)frame.ball.copy(center).add(frame.origin);
  frame.contact=!pick.pending;frame.guided=pick.pending;
}

function triple(x:number[]){
  return Array.isArray(x)&&x.length===3&&Number.isFinite(x[0])&&Number.isFinite(x[1])&&Number.isFinite(x[2]);
}
