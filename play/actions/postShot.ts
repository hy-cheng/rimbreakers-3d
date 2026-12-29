import {gameBallRadius} from '../size';
import {createPostFinish,openingReach} from './postFinish';
import {createFadeRise,fadeLoad} from '../fadeRise';
import { Matrix4, Quaternion, type Vector3 } from 'three';
import { PlayPhase as P, WebActionFlags as F, type MatchState, type PlayerState } from '../../../sim/types';
import { Joint, armJoint, digitIndex, armLength, legJoint, mix, smooth, v, wrap } from '../../toon/mesh';
import { soleHeight } from '../../toon/shoes';
import type { Pose } from '../../toon/rig';
import type { Side } from '../../toon/roster';


type Arm={pole?:Vector3,target:Vector3,normal:Vector3,fingers:Vector3};

// Recover the loaded outsole sample from the support height and its
// pitch derivative. Keep that material point fixed through the turn.
const rollPitch=.23;
const lever=(soleHeight(rollPitch+.0001)-soleHeight(rollPitch-.0001))/.0002;
const toeZ=lever*Math.cos(rollPitch)+soleHeight(rollPitch)*Math.sin(rollPitch);
const toeY=soleHeight(rollPitch)*Math.cos(rollPitch)-lever*Math.sin(rollPitch);
export function toeOffset(pitch:number){
  return toeZ*Math.cos(pitch)-toeY*Math.sin(pitch);
}


// Current constraints at the end of ground support, in rig units.
// Webs are R/L seated grip orientations before the finish roll.
export interface PostLoad {
  actor:number;
  order:number|undefined;
  free:Side;
  hand:Side;
  facing:number;
  stanceCentre:Vector3;
  pressure:Vector3;
  compression:number;
  hipRest:number;
  elevation:number;
  flare:number;
  narrow:number;
  webs:readonly [Quaternion,Quaternion];
}

export function loadedSide(last:Pose,unit:number,fallback:Side):Side{
  const height=(side:Side)=>{
    const ankle=last[legJoint(side)+2];
    const d=v(0,0,1).applyQuaternion(ankle.rotation);
    return (ankle.at.y-soleHeight(Math.atan2(-d.y,Math.hypot(d.x,d.z))))*unit;
  };
  const gap=height(-1)-height(1);
  return Math.abs(gap)<.001?fallback:gap>0?-1:1;
}

// Reserved callable entry at lift. No live button or unlock. Accepts a
// target-facing stance and real native shot samples, without a turn.
export function createPostShot(input:PostLoad){
  const phase=createPostPhase();
  const load={...input,stanceCentre:input.stanceCentre.clone(),pressure:input.pressure.clone(),
    webs:[input.webs[0].clone(),input.webs[1].clone()] as const};
  let ended=false,first=true;
  return (s:MatchState,p:PlayerState,last:Pose,dt:number,release:number|undefined,origin:Vector3,unit:number)=>{
    const carry=s.phase===P.Carry&&!(p.actionFlags&F.ReleasePassed);
    const shot=s.phase===P.Shot&&!!(p.actionFlags&F.ReleasePassed);
    if(ended||s.owner!==load.actor||p.index!==load.actor||s.possessionId!==load.order||
       !(dt>0&&dt<=.32)||s.blocked||s.stop||s.ultimate||s.paused||s.oop||s.freeze||p.stun||p.down||
       !(carry||shot)||!Number.isFinite(p.z)||!Number.isFinite(p.actionAge)||!Number.isFinite(p.actionPhase)||
       (first&&(!carry||!(p.z>.001)))||(!first&&carry&&phase.fired)){
      ended=true;
      return;
    }
    const step=phase.solve(s,p,last,dt,release,origin,unit,carry,shot,false,first?load:undefined);
    first=false;
    return step;
  };
}

export function createPostPhase(){

  const finish=createPostFinish();
  const postMark=v(),path=v(),outgoing=v(),catchMark=v();
  let rear:Side|undefined,received=false,spent=false,rollYaw=0,rollBase=0;
  const riseOffset=createFadeRise();
  const support=v(),base=v(),front=v(),axis=v(),pickup=v();
  const feet=[-1,1].map(()=>({at:v(),toe:v(),yaw:0,pitch:0,clear:0}));
  const hands=[-1,1].map(()=>({from:v(),held:v(),reach:v(),pole:v(),shoulder:v()}));
  let winding=0,seat=0,landed=-1,z=0,crest=0,braceYaw:number|undefined;
  const palms=[new Quaternion(),new Quaternion()],basis=new Matrix4(),target=new Quaternion();
  let face=0,plant:Side=1,hold=0,fired=false,shake=false;
  let late=false,pivot=0,remaining=0,armRemaining=0,fallingRelease=false,shooting:Side|undefined;

  const entry={feet,palms,base,support,pickup,hands,
    prepare(values:{seat:number,plant:Side,hold:number,pivot:number,face:number,winding:number,late:boolean,shake:boolean}){
      ({seat,plant,hold,pivot,face,winding,late,shake}=values);
    },
    load(s:MatchState,p:PlayerState,free:Side):PostLoad{
      const facing=braceYaw??Math.atan2(p.faceX,p.faceY);
      const front=v(Math.sin(facing),0,Math.cos(facing));
      const anchor=feet[plant>0?1:0].toe;
      const yaw=facing-plant*.15;
      const lane=base.clone().addScaledVector(v(front.z,0,-front.x),-plant*11)
        .addScaledVector(front,-10).addScaledVector(v(Math.sin(yaw),0,Math.cos(yaw)),toeZ);
      return {actor:p.index,order:s.possessionId,free,hand:shooting??(p.actionSide<0?1:-1),
        facing,stanceCentre:base,pressure:support,compression:winding,hipRest:seat,elevation:z,
        flare:smooth((anchor.clone().sub(base).dot(front)-5)/7),
        narrow:smooth(1-lane.distanceTo(anchor)/13),webs:[palms[0],palms[1]]};
    }
  };
  let launch:PostLoad|undefined;
  function solve(s:MatchState,p:PlayerState,last:Pose,dt:number,release:number|undefined,origin:Vector3,
                 unit:number,carry:boolean,shot:boolean,start:boolean,initial?:PostLoad){
    if(initial){
      launch=initial;
      plant=initial.free;
      shooting=initial.hand;
      braceYaw=initial.facing;
      support.copy(initial.pressure);
      base.copy(initial.stanceCentre);
      winding=initial.compression;
      seat=initial.hipRest;
      z=crest=initial.elevation;
      palms.forEach((q,i)=>q.copy(initial.webs[i]));
    }

    // The released span can be replaced. Anchor the remaining fraction
    // to the actual first free phase, then follow the shrinking tail.
    const left=Math.max(0,p.actionSpan-p.actionAge);
    if(shot&&!fired){
      remaining=left/Math.max(.001,Math.min(1,2*(1-p.actionPhase)));
      // A release on the way down can inherit an almost exhausted
      // carry phase. The hands were still on the ball one sample ago.
      fallingRelease=z<crest&&p.z<z;
      armRemaining=fallingRelease?left+dt:remaining;
    }
    const lift=(p.z-z)/unit;
    if(shot&&z>=.001&&p.z<.001&&!p.air&&landed<0)landed=p.actionAge;
    z=p.z;
    fired=shot;
    crest=Math.max(crest,z);
    const gather=shot?1:p.actionAge===0?0:release&&release>0?p.actionAge/release:2*p.actionPhase;
    const follow=shot?1-Math.min(1,left/Math.max(.001,remaining)):0;
    const unroll=shot?1-Math.min(1,left/Math.max(.001,armRemaining)):0;
    const elapsed=launch?p.actionAge:(late?0:hold)+p.actionAge;
    const engage=smooth(elapsed/.105);
    const load=late?0:engage*(1-smooth((gather-.15)/.45));
    const sweep=launch?0:smooth(pivot/.26)*(1-smooth((pivot-.55)/.45))*(1-smooth(gather/.24));
    const rise=smooth((gather-.18)/.57);
    const lean=smooth((gather-.5)/.5)*(1-smooth(follow/.54));
    const brace=smooth(gather/.26)*(1-rise);
    // Dream Shake, tt-7604537181977316626. Retarget the second fake:
    // F279 waist, F288-297 eyes, F312-324 tuck, F337-358 step across.
    // The post turn spends its first beats at actionAge zero. Use the
    // continuous pickup clock, returning control before the actual rise.
    const beat=elapsed*60;
    const room=shake&&carry&&!launch?1-smooth((gather-.21)/.21):0;
    const show=room*smooth((beat-5)/10)*(1-smooth((beat-16)/9));
    const peek=room*smooth((beat-2)/9)*(1-smooth((beat-13)/8));
    const duck=room*smooth((beat-15)/7)*(1-smooth((beat-22)/7));
    // X28: rock on the forefoot, step around it, then catch the
    // retreat with staggered shoes during the actual separation hop.
    const stance=!late&&carry&&gather<1;
    let visualOffset:number|undefined;
    const impact=landed<0?0:p.actionAge-landed;
    // Only the first grounded transfer after a real landing. The free
    // shoe must already be passing under the body while the support
    // knee still has room to extend. Leave a trailing swing to the gait.
    const recovering=shot&&landed>=0&&impact>0&&!late&&!p.air&&!z&&dt<=.05;
    if(recovering&&!spent&&!rear&&Math.hypot(p.vx,p.vy)>.6){
      const along=v(p.vx,0,p.vy).normalize();
      let grounded=false;
      for(const side of [-1,1] as const){
        const shoe=last[legJoint(side)+2],other=last[legJoint(side===1?-1:1)+2];
        const dir=v(0,0,1).applyQuaternion(shoe.rotation);
        const pitch=Math.atan2(-dir.y,Math.hypot(dir.x,dir.z));
        if(shoe.at.y-soleHeight(pitch)>.1)continue;
        grounded=true;
        const behind=-shoe.at.dot(along);
        if(dir.dot(along)<.8||behind<5||behind>14||other.at.dot(along)<-4)continue;
        const toe=v(0,0,1).applyQuaternion(other.rotation);
        if(other.at.y-soleHeight(Math.atan2(-toe.y,Math.hypot(toe.x,toe.z)))<.5)continue;
        rear=side;
        path.copy(along);
        rollYaw=Math.atan2(dir.x,dir.z);
        rollBase=pitch;
        postMark.copy(shoe.at).add(origin);
        break;
      }
      if(!grounded)spent=true;
    }
    // Measure actual forward travel from the loaded ankle in rig units.
    // The receiving sole comes down before the old toe leaves.
    if(rear&&(!recovering||p.vx*path.x+p.vy*path.z<=0))spent=true;
    const stride=rear&&!spent?
      (p.x/unit-postMark.x)*path.x+(p.y/unit-postMark.z)*path.z:0;
    const pushOff=smooth((stride-7)/21);
    const receiveStep=smooth((stride-16)/12);
    const depart=Math.max(0,Math.min(1,(stride-29)/11));
    const swingOut=mix(smooth(depart),depart,.68);
    if(swingOut===1)spent=true;
    const transferring=!!rear&&recovering&&!spent;
    const absorb=smooth(impact/.105)*(1-smooth((impact-.105)/.22));
    const unfold=smooth((elapsed+.01)/.12);
    // Keep the dribble bend until the receiving leg can take the hips.
    const retreatStep=smooth(gather/.21);
    const followStep=smooth((gather-.21)/.22);
    const accept=retreatStep*(1-followStep);
    // Extend over the retreat plant as the trailing shoe closes. The
    // driver owns elevation. Give its airborne stance back on the rise.
    const drive=late?0:smooth((gather-.26)/.22)*(1-smooth((gather-.46)/.29));
    // The following knee stays softer through the crest. Unfold it
    // on descent before the ankle has to accept the floor.
    const trail=late||landed>=0?0:smooth((gather-.49)/.18)*
      (2.8-1.2*smooth((gather-.67)/.28))*(1-smooth(follow/.36));
    return {
      // The ball and loaded arm solve have finished. Transfer the ribs
      // over the landing base without feeding a display offset back into
      // the driver, the deflection retainer or the next launch.
      recover(live:Pose){
        if(!shot||late||fallingRelease||!crest||s.blocked||s.freeze||s.stop||s.paused)return live;
        const descent=Math.sqrt(Math.max(0,1-z/crest));
        const settle=1-smooth(impact/.19);
        const open=smooth((descent-.16)/.44)*settle;
        if(!open)return live;
        const axis=v(p.faceY,0,-p.faceX).normalize();
        const out=live.slice();
        const bend=(a:number)=>new Quaternion().setFromAxisAngle(axis,a);
        const hinge=(j:number,parent:number,q:Quaternion)=>{
          const at=live[j].at.clone().sub(live[parent].at).applyQuaternion(q).add(out[parent].at);
          out[j]={at,rotation:live[j].rotation.clone()};
        };
        const pitch=.115*open*(1-.65*smooth((descent-.62)/.38));
        const ribs=bend(pitch);
        for(const j of [Joint.Spine,Joint.Chest]){
          hinge(j,Joint.Hip,ribs);
          out[j].rotation.premultiply(ribs);
        }
        // Counter the chest hinge at the neck while the eyes stay up.
        const neck=bend(-.34*pitch);
        hinge(Joint.Neck,Joint.Chest,neck);
        out[Joint.Neck].rotation.premultiply(neck);
        hinge(Joint.Head,Joint.Neck,neck);
        for(const side of [-1,1] as const){
          const j=armJoint(side),lead=side===shooting;
          const lower=smooth((descent-(lead?.28:.17))/.44)*settle;
          const sleeve=bend((lead?.045:.065)*lower);
          const fore=bend((lead?.084:.065)*open);
          // As the guide leaves the pocket, open the elbow away from
          // the temple. The whole arm turns before the wrist lowers.
          if(!lead){
            // Ease the elbow over a longer arc after clearing the temple.
            const span=.14+.055*smooth((descent-.18)/.15);
            const fan=smooth((descent-.16)/span)*(1-smooth((descent-.31)/.33));
            const swing=new Quaternion().setFromAxisAngle(v(p.faceX,0,p.faceY).normalize(),-side*.165*fan);
            sleeve.premultiply(swing);
            fore.premultiply(swing);
          }
          hinge(j,Joint.Chest,ribs);
          hinge(j+1,j,sleeve);
          hinge(j+2,j+1,fore);
          out[j].rotation.premultiply(sleeve);
          out[j+1].rotation.premultiply(fore);
          // Leave palm roll and the whole finger fan in the release frame.
          const delta=out[j+2].at.clone().sub(live[j+2].at);
          const first=digitIndex(side,0);
          const carry=(k:number)=>{out[k]={at:live[k].at.clone().add(delta),rotation:live[k].rotation.clone()};};
          carry(j+3);
          for(let k=first;k<first+19;k++)carry(k);
        }
        return out;
      },
      // As on the pivot, this stance owns the rolling shoe. A second
      // ankle pin would make the tread skid as the heel rises.
      // The passing shoe takes the load only once its court mark is fixed.
      passing:transferring&&rear?(received?-rear as Side:rear):undefined,
      trailing:recovering&&!spent&&!rear,commitTravel:()=>{spent=true},launch:initial?.free,entry:start,stance:stance||transferring,lift,plant,load,sweep,lean,support,
      show,peek,duck,shake:shake&&carry&&!launch,
      seat(height:number){
        // The wide receiving stance already uses more horizontal reach.
        // Keep some bend while the ankle rolls through its last support.
        // Let the leg take up the first part of the actual lift,
        // bounded to one extra rig unit as the foot leaves.
        const ascent=Math.max(0,z);
        const give=winding*(1.05+ascent/(unit+ascent));
        return mix(seat,height,late?1:unfold*(.38+.62*rise))+(9-give)*drive-6.5*absorb
          -3.7*pushOff*(1-smooth((stride-26)/15))+2.8*show-3.2*duck;
      },
      sole(side:Side,f:{at:Vector3,angle:number,pitch:number,rise:number,pin:Vector3,planted?:boolean},root:Vector3,jump:number,heading:number){
        if(transferring){
          if(side===rear){
            // Integrate the support height through the pitch change.
            // Move the ankle so the loaded tread stays on the floor.
            const bend=mix(rollBase,.79,pushOff);
            const travel=(bend-rollBase)*(soleHeight(rollBase)+
              4*soleHeight((bend+rollBase)/2)+soleHeight(bend))/6;
            const arc=Math.sin(Math.PI*swingOut);
            f.angle=rollYaw+wrap(f.angle-rollYaw)*swingOut;
            f.pitch=mix(bend,f.pitch,swingOut);
            f.rise=swingOut*f.rise+1.9*arc;
            f.at.copy(postMark).sub(root)
              .addScaledVector(v(Math.sin(rollYaw),0,Math.cos(rollYaw)),travel)
              .lerp(outgoing,swingOut).addScaledVector(path,3.6*arc);
          }else{
            if(!received&&receiveStep===1){
              catchMark.copy(f.at).add(root);
              received=true;
            }
            if(received)f.at.copy(catchMark).sub(root);
            f.pitch*=1-receiveStep;
            f.rise*=1-receiveStep;
          }
          f.at.y=soleHeight(f.pitch)+f.rise;
          f.pin.copy(f.at).add(root);
          f.planted=f.rise===0;
          return;
        }
        if(!stance)return;
        const foot=feet[side>0?1:0],post=side===plant;
        if(gather>0&&braceYaw===undefined)braceYaw=Math.atan2(p.faceX,p.faceY);
        const retreat=braceYaw??face+Math.PI;
        // One receiving step. The old pivot leaves only after the catch.
        const receive=launch?1:mix(.78*pivot,1,smooth(gather/.12));
        const leave=launch?1:smooth((gather-.14)/.36);
        const transfer=post?leave:receive;
        const flight=Math.sin(Math.PI*transfer);
        // The gather can run ahead of the actual jump. The rising
        // Core trajectory leaves the floor quadratically. Bound the
        // airborne blend by that ascent, not the hold duration.
        const risePhase=.49+.04*Math.sqrt(Math.max(0,jump));
        const extension=mix(Math.min(gather,risePhase),gather,smooth((jump-12)/16));
        const offset=visualOffset??=(riseOffset(p,jump*unit,start,false)??0)/unit;
        const ascent=jump+offset;
        // When the gather leads the rise, spend the remaining leg
        // extension before passing the feet to the airborne stance.
        const delayed=smooth((gather-risePhase-.03)/.03);
        const air=smooth((extension-.49)/.37);
        const open=launch?1:smooth(pivot);
        const anchor=feet[plant>0?1:0].toe;
        // A pivot already forward of the hips needs a wider catch.
        // Bring the free shoe around that shin, then trail behind it.
        const ahead=anchor.clone().sub(base).dot(v(Math.sin(retreat),0,Math.cos(retreat)));
        const outside=launch?.flare??smooth((ahead-5)/7);
        const width=side*11,depth=post?-14:-10;
        front.set(Math.sin(retreat),0,Math.cos(retreat));
        axis.set(Math.cos(retreat),0,-Math.sin(retreat));
        const targetYaw=retreat+side*.15;
        const mark=base.clone().addScaledVector(axis,width).addScaledVector(front,depth)
          .addScaledVector(v(Math.sin(targetYaw),0,Math.cos(targetYaw)),toeZ);
        // Leave room for both forefeet when the retreat lane
        // would put the new toe directly on the support.
        const receivingYaw=retreat-plant*.15;
        const lane=post?base.clone().addScaledVector(axis,-plant*11).addScaledVector(front,-10)
          .addScaledVector(v(Math.sin(receivingYaw),0,Math.cos(receivingYaw)),toeZ):mark;
        const narrow=launch?.narrow??smooth(1-lane.distanceTo(anchor)/13);
        const crowded=post?0:narrow;
        // Open the swinging knee before the toe passes the pivot.
        // Ease off as the shoe settles into its original receiving mark.
        const crowd=crowded*smooth((crowded-.05)/.30);
        // As the free shoe comes down in a narrow lane, let the toe
        // open first and keep the knee low beside the pressure.
        const arc=crowd*flight*(1-smooth((receive-.26)/.45));
        const aim=side*.12*outside*open*(1-smooth((leave-.28)/.72));
        const turn=post?.35*narrow*smooth((narrow-.05)/.30)*Math.sin(Math.PI*receive)*(1-smooth((receive-.52)/.26)):0;
        const yaw=(launch?heading+side*.15:foot.yaw+wrap(heading+side*.15-foot.yaw)*open)+aim-side*(.95+.22*(1-receive))*crowd*flight-.19*side*arc+side*turn;
        const onToe=(launch?1:smooth(pivot/.65))*(1-smooth((extension-.53)/.18));
        const push=smooth((gather-.38+.035*outside)/(.11+.035*outside))*(1-smooth((extension-.49)/.22));
        const roll=post?rollPitch*sweep+.11*onToe*(1-sweep):.13*onToe;
        const pitch=mix(foot.pitch*(1-unfold)+roll+(post?.17:.10)*flight+(post?.16:.10+.41*outside)*push,f.pitch,air);
        mark.addScaledVector(front,-12*crowded+(post?-5*outside:8*outside))
          .addScaledVector(axis,-side*(5*crowded+(post?-5*outside:23.5*outside)));
        const at=foot.toe.clone().lerp(mark,transfer)
          .addScaledVector(v(Math.sin(yaw),0,Math.cos(yaw)),-toeOffset(pitch));
        at.addScaledVector(axis,side*(4+(post?-13:-11)*outside-6*crowded-3.5*crowd)*flight)
          .addScaledVector(front,(post?-3-11*outside:5-9*crowded+11*crowd+2*outside)*flight);
        at.addScaledVector(front,9*arc).addScaledVector(axis,-side*arc);
        at.sub(root);
        if(air>0){
          const c=Math.cos(heading),sn=Math.sin(heading);
          const travel=mix(air,smooth(ascent/27),.8*delayed*(1-smooth((ascent-19)/8)));
          at.lerp(v(side*11.6*c+(side*2+2)*sn,0,-side*11.6*sn+(side*2+2)*c),travel);
        }
        if(jump>0&&!post){
          // Fold the extended receiving knee as soon as the sole is free.
          at.lerp(v(side*11.6*Math.cos(heading),0,-side*11.6*Math.sin(heading)),outside*smooth((gather-.46)/.23)*smooth(jump)*(1-air));
        }
        const fold=post?0:Math.min(trail,2.8*smooth((extension-.49)/.18));
        const rise=fold+mix(foot.clear*(1-.04*crowd)*(1-smooth((elapsed+.008)/.045))+5*flight-2*arc+(post?3*leave:0),f.rise,air);
        f.angle=yaw+wrap(f.angle-yaw)*air;
        f.pitch=pitch;f.rise=rise;
        // Absorb the early loading pulse with the legs. The driver
        // applies its visual height offset after solving the knees.
        const extend=delayed*ascent*(post?.35:.515)*(1-smooth((ascent-8)/17));
        const lift=ascent*smooth((gather-.32)/.14)-extend;
        f.at.copy(at).setY(soleHeight(pitch)+lift-offset+rise);
        f.pin.copy(f.at).add(root);
      },
      hand(lane:Side):Side{
        return shooting??=p.actionSide?(p.actionSide<0?1:-1):lane;
      },
      step(side:Side,goal:Vector3,lift:number,across:Vector3,forward:Vector3){
        if(transferring){
          if(side===rear)outgoing.copy(goal);
          else{
            // Reach about one thigh length forward. Brake the free
            // shoe against the advancing root as its sole comes down.
            const mark=path.clone().multiplyScalar(23+.24*Math.max(0,28-stride))
              .addScaledVector(v(path.z,0,-path.x),side*7);
            goal.lerp(mark,smooth((stride-9)/19));
            if(received)return 0;
          }
        }
        // The ordinary gait lift returns as jump height diminishes.
        // Leave both soles descending with the body until contact.
        if(!late&&shot&&landed<0&&crest>0){
          // Lead the landing with the wider drive leg. Return to the
          // driver's actual plant as the remaining clearance disappears.
          const descent=1-z/crest;
          const spread=smooth(descent)*(1-smooth((descent-.87)/.13));
          const reach=side===plant?16:12;
          const landing=across.clone().multiplyScalar(side*reach)
            .addScaledVector(forward,side<0?-3:4);
          goal.lerp(landing,spread);
          return side===plant?0:trail;
        }
        if(carry&&!stance&&z>0&&!late)return side===plant?0:trail;
        if(side===plant)return lift*(1-load);
        goal.addScaledVector(across,side*5*sweep).addScaledVector(forward,6*sweep-3*brace);
        return lift+4.8*sweep;
      },
      drop:5.6*load+2*brace+2.2*(smooth((follow-.43)/.19)-smooth((follow-.62)/.33)),
      look:late||launch?0:-plant*.46*load*(1-pivot),
      twist:plant*load*(.12-.32*(launch?1:pivot)-.09*accept)-plant*.108*winding*(1-smooth(gather/.41)),
      // X28 F9-33: clear the thigh, receive across the waist, square
      // below the chest. Return to the authored high set before release.
      pocket(ball:Vector3,centre:Vector3,chest:Quaternion,hand:Side){
        const lane=hand*(8-6*(launch?1:pivot)+4*rise);
        ball.lerp(v(lane,-15+5*(launch?1:pivot)+14*rise,18+2*brace).applyQuaternion(chest).add(centre),
          engage*(1-rise));
        if(carry&&elapsed>=.22){
          // Keep the rising ball on the carrying side until the shoulder
          // opens, then draw it in before sending it up from the palm.
          const outside=1.85*hand*smooth((gather-.41)/.13)*(1-smooth((gather-.64)/.12));
          const tuck=5.1*smooth((gather-.76)/.15)*(1-smooth((gather-.91)/.17))*smooth(p.z/.6);
          if(!late){
            ball.x+=outside*p.faceY-tuck*p.faceX;
            ball.z-=outside*p.faceX+tuck*p.faceY;
          }
          const reserve=fadeLoad(gather,!!release&&release>0,p.z);
          if(reserve)ball.addScaledVector(v(-2.3*p.faceX,-3.5,-2.3*p.faceY),reserve);
        }
        if(!launch&&!late&&gather<.4){
          // Lift outside the loaded thigh before bringing the guide across.
          const cross=smooth((elapsed-.025)/.24);
          const high=v(hand*26,-5,4).lerp(v(hand*3,-3,19),cross);
          const take=smooth((elapsed+.046)/.139);
          high.lerp(pickup,1-take);
          ball.lerp(high.applyQuaternion(chest).add(centre),1-smooth((gather-.305)/.095));
        }
        if(!late&&carry){
          // Sweep around the shoulder before lifting into the shooting pocket.
          const wrap=launch?0:smooth((elapsed-.075)/.115)*(1-smooth((elapsed-.18)/.10));
          const low=smooth((elapsed-.09)/.14)*(1-smooth((gather-.42)/.245));
          let space=Infinity;
          for(const other of s.players??[]){
            if(other.team!==p.team)space=Math.min(space,Math.hypot(other.x-p.x,other.y-p.y));
          }
          const room=smooth((space-.55)/.18);
          const level=ball.clone().sub(centre).applyQuaternion(chest.clone().invert()).y;
          const chin=smooth((level-22)/5)*smooth((gather-.76)/.09)*(1-smooth((gather-.91)/.075));
          const sweep=low*room;
          const across=3.5*wrap+.7*low-2*sweep*smooth((gather-.4)/.13);
          // Keep the guide and shooting palm together below the chin
          // until the ball has passed the turning shoulder.
          // Give the ball extra room when its diameter exceeds the upper arm length.
          const extra=smooth((2*gameBallRadius/unit-armLength)/1.5);
          const shelf=extra*room*room*smooth((gather-0.2)/0.34)*(1-smooth((gather-0.54)/0.23));
          const under=-1.65*shelf-2.5*sweep*smooth((gather-.3)/.18);
          const depth=1.55*shelf+2.2*wrap+sweep*(4+1.5*smooth((gather-.23)/.18))+4.5*chin*room;
          ball.add(v(hand*across,under,depth).applyQuaternion(chest));
          // Cross the shooting shoulder as the ribs reverse. Keep the
          // guide on the opposite seam until the ball clears the chin.
          if(shake){
            // Bring the ball around the elbow before lifting. A straight
            // diagonal from the last bounce folds the wrist into the ribs.
            const collect=smooth(beat/7)*(1-smooth((beat-14)/7));
            ball.lerp(v(hand*2,-8,22).applyQuaternion(chest).add(centre),collect);
          }
          if(show)ball.lerp(v(plant*2,24,18).applyQuaternion(chest).add(centre),show);
          if(duck)ball.lerp(v(-plant*9,-6,21).applyQuaternion(chest).add(centre),duck);
        }
      },
      finish(hand:Side,elbow:Vector3,wrist:Vector3,ball:Vector3){
        return finish(hand,palms[hand>0?1:0],elbow,wrist,ball,v(p.faceY,0,-p.faceX),gather,shot?unroll:undefined,dt);
      },
      wrist(side:Side,hand:Side,arm:Arm,shoulder:Vector3,chest:Quaternion,ball:Vector3,r:number){
        const q=palms[side>0?1:0];
        const guide=side!==hand,armPath=hands[side>0?1:0];
        const set=guide?0:Math.max(rise,.77*show);
        // Keep the two webs on opposite sides. Turn the shooting palm
        // under the ball while the guide stays open at the outer seam.
        const shield=guide||late||shot?0:smooth(elapsed/.065)*(1-smooth((elapsed-.085)/.082));
        const z=v(-side*(1-.78*set-.55*shield),-.18+1.05*set,.42+.05*set+.5*shield).normalize();
        // Carry the elbow below the returning ball until the guide seats.
        if(!guide&&!late&&!shot&&elapsed<.21)
          arm.pole?.lerp(v(side*.25,-1,-1).applyQuaternion(chest),1-smooth((elapsed-.095)/.115));
        const y=v(side*.12,-.32+.97*set-(guide?.58*rise:0),-1);
        const x=v().crossVectors(y,z).normalize();
        y.crossVectors(z,x);
        // As the guide peels, roll the shooting web around the ball.
        // Recompute the seated wrist from that same contact basis below.
        if(!guide&&!shot){
          const roll=.33*smooth((gather-.84)/.21);
          y.applyAxisAngle(x,roll);
          z.crossVectors(x,y);
        }
        target.setFromRotationMatrix(basis.makeBasis(x,y,z)).premultiply(chest);
        if(shot){
          y.copy(arm.fingers).normalize().negate();
          if(!guide){
            const snap=smooth(unroll/.17)*(1-smooth((unroll-.26)/.28));
            y.lerp(v(0,1,0),.32*snap).normalize();
          }
          x.crossVectors(y,arm.normal);
          if(x.lengthSq()>.0001){
            x.normalize(); z.crossVectors(x,y);
            target.setFromRotationMatrix(basis.makeBasis(x,y,z));
          }else target.copy(q);
        }
        // Extend first. Let the fingers turn down as the elbow opens.
        const rollSpeed=shot&&!guide?mix(2,17,smooth(unroll/.15)):17;
        q.rotateTowards(target,dt*rollSpeed);
        arm.normal.set(0,0,1).applyQuaternion(q);
        arm.fingers.set(0,-1,0).applyQuaternion(q);
        if(shot){
          // Unroll from the actual last held reach, then give the ordinary
          // recovery its arm back as the shooting shoulder comes down.
          const ease=smooth((unroll-(guide?.025:.14))/(guide?.34:.39));
          const end=armPath.held.clone();
          if(fallingRelease){
            // The trunk comes upright under the hands. Carry the elbow
            // plane through that change and let the guide trail the turn.
            const carryThrough=1-smooth(unroll/.17);
            arm.pole?.lerp(armPath.pole,carryThrough);
            const shift=armPath.shoulder.clone().sub(shoulder).setY(0);
            end.addScaledVector(shift,(guide?.85:.55)*carryThrough);
          }
          if(!guide){
            // Spend the remaining elbow bend as the shoulder drops.
            // Keep reaching through the roll without locking the arm.
            const extension=fallingRelease?Math.min(1,unroll/.17):smooth(unroll/.17);
            const open=1-(1-extension)**4;
            end.addScaledVector(v(p.faceX,0,p.faceY),1.6*open*(1-smooth(unroll/.22)))
              .setLength(mix(armPath.held.length(),27.55,open));
            // A replaced shot span can start partway into the unroll.
            // Bound shoulder-relative travel from the actual held pose.
            end.sub(armPath.reach).clampLength(0,120*dt).add(armPath.reach);
            if(!ease)end.setLength(openingReach(armPath.reach.length(),end.length(),dt));
            armPath.reach.copy(end);
          }
          arm.target.lerp(end,1-ease);
          return;
        }
        const seat=v().subVectors(ball,shoulder).addScaledVector(arm.normal,-r-1.16)
          .addScaledVector(arm.fingers,-3.74);
        const peel=guide?smooth((gather-.84)/.16):0;
        const out=v(side,0,0).applyQuaternion(chest);
        const gap=(guide?5:4-2*rise-4*shield)+5*peel-seat.dot(out)-shoulder.dot(out)+ball.dot(out);
        seat.addScaledVector(out,Math.max(0,gap));
        if(!guide&&!late&&elapsed<.033){
          const receive=smooth((elapsed+.012)/.045);
          seat.lerp(armPath.from.clone().sub(origin).sub(shoulder),1-receive);
        }
        if(guide){
          const take=smooth((elapsed+.01)/(late?.17:.20));
          seat.lerp(armPath.from.clone().sub(origin).sub(shoulder),1-take);
          seat.setLength(Math.min(seat.length(),27.7-5*peel));
        }
        arm.target.copy(seat).clampLength(0,27.7);
        if(arm.pole)armPath.pole.copy(arm.pole);
        armPath.shoulder.copy(shoulder);
        armPath.held.copy(arm.target);
        armPath.reach.copy(arm.target);
      }
    };
  }
  return {entry,solve,get fired(){return fired;}};
}



// Keep the previous unswept pose for the block solver. Kick geometry
// is presentation only and never fed back through the next gait solve.
export function createPostKick(){
  let free:Side|undefined,actor=-1,crest=0;
  const axis=v(),forward=v();
  // Only the extra kick angles survive credit. The original deflection
  // still drives the underlying leg pose and the entire upper body.
  const extra=[0,0,0,0,0,0];
  let creditHeight=0,clearance=1,height=0,climb=0;
  let below:Pose|undefined;
  let sample:{x:number,y:number}[]|undefined,pressure=[0,0];
  return {
    previous(shown:Pose){return below??shown;},
    fit(live:Pose,s:MatchState,p:PlayerState,dt:number,launch:Side|undefined,active:boolean){
      below=undefined;
      if(launch){
        extra.fill(0);
        creditHeight=height=climb=0;
        clearance=1;
        free=launch;
        crest=0;
        actor=p.index;
        axis.set(-p.faceY,0,p.faceX).normalize();
        forward.set(p.faceX,0,p.faceY).normalize();
        pressure=[0,0];
        sample=s.players?.map(q=>({x:q.x-p.x,y:q.y-p.y}));
      }
      if(!active||actor!==p.index||!(p.z>.001)){
        free=undefined;
        sample=undefined;
        return live;
      }
      if(!free)return live;
      // Native velocity excludes displacement from airborne contact.
      // Measure the approaching lane once, before either foot opens.
      if(!launch&&sample&&dt>0){
        for(const q of s.players){
          const before=sample[q.index];
          if(!before||q.team===p.team)continue;
          const x=q.x-p.x,y=q.y-p.y;
          const offset=v(x,0,y).addScaledVector(v(x-before.x,0,y-before.y),.20/dt);
          clearance=Math.min(clearance,smooth((offset.length()-.90)/.16));
          const ahead=offset.dot(forward),lane=offset.dot(axis);
          const near=smooth((1.15-ahead)/.30)*smooth((ahead+.08)/.38);
          for(const side of [-1,1] as const){
            const index=side>0?1:0;
            pressure[index]=Math.max(pressure[index],near*smooth((.80-Math.abs(lane+.12*side))/.28)*smooth((.35-lane*side)/.28));
          }
        }
        sample=undefined;
      }
      // Signed speed distinguishes rise from descent at equal heights.
      // Keep the last moving sample during a held or frozen observation.
      if(dt>0&&height!==p.z)climb=(p.z-height)/dt;
      height=p.z;
      if(p.z<=.12)return live;
      crest=Math.max(crest,p.z);
      // On descent, recover toward the landing stance without repeating
      // the takeoff tuck. A frozen elevation cannot advance this blend.
      const recover=smooth((crest-p.z-.09)/.36);
      below=live;
      const pose=live.slice();
      const rise=smooth((p.z-.12)/1.16);
      const open=smooth((p.z-.40)/.88);
      // Forecast protects lift. Spend the available space only once the
      // defender actually separates, relative to the launch heading.
      let room=1,kneeRoom=1,space=Infinity;
      if(!s.blocked)for(const q of s.players){
        if(q.team===p.team)continue;
        const d=v(q.x-p.x,0,q.y-p.y);
        space=Math.min(space,d.length());
        const lane=Math.abs(d.dot(axis)),depth=d.dot(forward);
        const outside=Math.max(smooth((lane-.45)/.48),smooth(-depth/.4));
        room=Math.min(room,Math.max(outside,smooth((depth-.575)/.245)));
        kneeRoom=Math.min(kneeRoom,Math.max(outside,smooth((depth-.645)/.225)));
      }
      // Descent distance grows quadratically near the apex. A gradual
      // angular return avoids multiplying two closing height gates.
      // Keep the credited deflection on its original recovery.
      const drop=Math.sqrt(Math.max(0,crest-p.z));
      const returning=s.blocked?0:smooth((drop-.135)/.15);
      const extend=mix(smooth((p.z-.67)/.57)*(1-smooth((crest-p.z-.06)/.47)),
        smooth((crest-.67)/.57)*(1-smooth((drop-.15)/.70)),returning);
      // Shed the incoming offset by physical descent, never elapsed
      // hit-stop time. Meet the stock angles before the kick disengages.
      if(s.blocked&&!creditHeight)creditHeight=p.z;
      const retain=s.blocked?smooth((p.z-.12)/(creditHeight-.12)):0;
      const turn=new Quaternion(),swing=new Quaternion();
      for(const side of [-1,1] as const){
        const j=legJoint(side);
        const near=pressure[side>0?1:0],other=pressure[side>0?0:1];
        const fold=smooth((p.z-.12)/.78);
        const reach=smooth((p.z-.96)/.32);
        const through=mix(reach,smooth((crest-.96)/.32)*(1-smooth((drop-.16)/.62)),returning);
        const tuck=mix(-.41*fold+.18*through,.08*rise,recover);
        const high=.42*rise-.075*open;
        const angles=side===free?
          [mix(high,tuck,near),mix(.63*open,.37*through,near)-.085*other*open,.25*open]:
          [-.50*fold*near*(1-recover),-.09*rise,-.10*rise];
        // In a contested lane keep the reaching foot outside. Collect
        // the folded support knee under its hip as it unloads, with a
        // counterturn below the knee so the ankle stays in its lane.
        const i=side>0?3:0;
        if(s.blocked){
          for(let k=0;k<3;k++)angles[k]+=extra[i+k]*retain;
        }else if(side===free){
          // Leave the shin long through release, then let the heel
          // collect underneath before the return to stance.
          angles[1]-=.15*returning*(1-near)*smooth((drop-.10)/.46)*smooth((p.z-.23)/.68);
          const available=room*extend;
          angles[0]+=.44*near*kneeRoom*extend;
          angles[1]+=.36*near*available*open;
          angles[2]-=.15*near*available;
          // Let the thigh lead. Keep the heel behind it until the crest,
          // then open the shin and gather it again before weight returns.
          // A crowded launch only gets the later sweep as the lane clears.
          const wide=smooth((space-1)/.25);
          const late=smooth((space-.64)/.36)*smooth((drop-.18)/.40);
          const lane=mix(wide,1,late)*room;
          const lift=smooth((p.z-.90)/.38);
          const drive=wide*room*lift*(1-smooth(drop/.60));
          const swingOut=lane*smooth((p.z-.25)/.48)*
            (.41*smooth((crest-.97)/.31)+.59*smooth(drop/.34))*(1-smooth((drop-.28)/.67));
          angles[0]+=.085*drive+.075*wide*swingOut;
          angles[1]+=(.21+.125*wide)*swingOut-.075*drive;
          angles[2]+=.20*swingOut;
          // Unfold from the knee, not the whole leg at once. The thigh
          // leads with the heel tucked, then yields as the shin swings
          // through. Leave the original compact path in a closing lane.
          const sweep=clearance*room*smooth((space-.79)/.21)*smooth((p.z-.48)/.64);
          const lead=sweep*smooth((climb+1.95)/5.1);
          const flick=sweep*smooth((.48-climb)/2.20)*(1-smooth((-climb-1.45)/2.05));
          angles[0]+=.16*lead-.008*flick;
          angles[1]+=-.35*lead+.082*flick;
          angles[2]+=-.11*lead+.09*flick;
          const stockTuck=mix(-.41*fold+.18*reach,.08*rise,recover);
          extra[i]=angles[0]-mix(high,stockTuck,near);
          extra[i+1]=angles[1]-(mix(.63*open,.37*reach,near)-.085*other*open);
          extra[i+2]=angles[2]-.25*open;
        }else{
          angles[1]-=.44*other*(1-near)*room*extend;
          // Finish the toe peel only after the native shoe is airborne.
          angles[2]-=.16*smooth((p.z-.12)/.20)*(1-smooth((p.z-.32)/.36))*(1-recover);
          extra[i+1]=angles[1]+.09*rise;
          extra[i+2]=angles[2]+.10*rise;
        }
        const collect=.12*near*open;
        const spread=side===free?
          [near*.12*reach,(near*.09+other*.18)*open,other*.09*open]:
          [-collect,.75*collect,0];
        let at=live[j].at.clone();
        for(let k=0;k<3;k++){
          const link=live[j+k];
          turn.setFromAxisAngle(axis,angles[k]).premultiply(swing.setFromAxisAngle(forward,side*spread[k]));
          pose[j+k]={at,rotation:link.rotation.clone().premultiply(turn)};
          if(k<2)at=live[j+k+1].at.clone().sub(link.at).applyQuaternion(turn).add(at);
        }
      }
      return pose;
    }
  };
}
