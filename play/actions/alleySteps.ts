import type { Vector3 } from 'three';
import { EWebAction as A, PlayPhase as P, type MatchState, type PlayerState } from '../../../sim/types';
import { ankleY, clamp, hipY, legJoint, mix, smooth, v } from '../../toon/mesh';
import { sides } from '../../toon/roster';
import { soleHeight } from '../../toon/shoes';
import { type Actor, type Shoe, step, horizontal, wrap, world, fresh, shoes, legs } from './dunkPose';

// Load and launch the receiving runner from the last real cut or stationary stance.
type RunIn={at:number;centre:Vector3;hip:Vector3;feet:Shoe[];motion:Vector3};

function forecast(old:RunIn,player:PlayerState,elapsed:number,take:number,live:number){
  const axis=v(player.x,0,player.y).sub(old.centre),dt=live-old.at;
  if(elapsed<=0||elapsed>.074||dt<=0||dt>.068||axis.length()<.045)return;
  // A held lob moves the cutter one live stride at the rim before release,
  // then adds the first sample of the timed run. Extrapolate only the latter.
  // Other releases skip that stride and keep the velocity of the earlier
  // route, so a stride across the run was never part of this step.
  const strideIn=v(player.vx,0,player.vy).multiplyScalar(dt),along=strideIn.dot(axis)/axis.length();
  if(along<=0||along>=axis.length()||strideIn.length()-along>.02*along)strideIn.set(0,0,0);
  return axis.sub(strideIn).multiplyScalar(take/elapsed).add(strideIn).add(old.centre);
}

function alleySteps(old:RunIn,player:PlayerState,plant:Vector3,share:number){
  const axis=plant.clone().sub(old.centre),length=axis.length();
  if(length<.045)return;
  const roll=length<.9;
  axis.normalize();
  const facing=old.feet[0].yaw+wrap(old.feet[1].yaw-old.feet[0].yaw)*.5;
  let heading=Math.atan2(axis.x,axis.z);
  // A receiver already facing the passer can cross the lane backward.
  // Keep both toes and both knee poles on the existing body side.
  if(Math.abs(wrap(heading-facing))>1.95)heading+=Math.PI;
  const yaw=facing+clamp(wrap(heading-facing),-.88,.88);
  const lateral=v(Math.cos(yaw),0,-Math.sin(yaw));
  const delta=clamp(length*share-old.motion.dot(axis),-.04,.04);
  const count=clamp(Math.round(length/1.57),length>1.34?2:1,4);
  // On a direction change the front patch of tread can be only a
  // finger-width higher. Land it under the moving chest instead of
  // extending the trailing knee all the way back through the first step.
  const rank=(foot:Shoe)=>foot.lift-.032*step(.39,.69,foot.at.clone().sub(old.hip).dot(axis));
  const anchor=rank(old.feet[0])<=rank(old.feet[1])?0:1;
  const stride=length/count;
  const point=(n:number)=>n*stride-.097;
  const width=Math.min(.39,.32*stride);
  // Allow the trailing shoe to complete its first swing on a short cut.
  const start=(n:number)=>point(n)-(n===1?Math.min(width,.25*stride):width);
  const end=(n:number)=>point(n)+width;
  return {old,plant,slot:player.index,axis,lateral,yaw,roll,delta,anchor,count,length,stride,start,end,point};
}

// Before an alley catch the receiver can start from a cut or from rest.
// Derive the remaining run and support from the observed pass speed and
// launch marker. No forecast of the catch or block is involved.
export function createAlleySteps(){
  const waiting=new Map<number,RunIn>();
  let run:ReturnType<typeof alleySteps>;
  let first:{at:Vector3;elapsed:number;live:number}|undefined;
  let launch:{feet:Shoe[];hip:Vector3;last:number}|undefined;
  let rising:{feet:Shoe[];hip:Vector3;time:number;slot:number;lift:number}|undefined;
  function reset(){waiting.clear();run=launch=rising=first=undefined;}
  // Take the final planted support after the screener and off-ball passes.
  function remember(s:MatchState,actors:Actor[]){
    // A cut interrupted just as the toe leaves must receive the same
    // extended shoe, even though the default airborne pose is crouched.
    if(!s.stop){
      rising=undefined;
      const p=s.players[s.owner];
      if(s.phase===P.Dunk&&p?.actionId===A.Dunk_AlleyOop&&p.z>0&&p.z<.29&&(s.playElapsed??0)<(s.dunkCatch??0)){
        const {b,frame:f}=actors[s.owner];
        if(f)rising={feet:shoes(b,f),hip:world(f.pose[0].at,f,b),time:s.live,slot:s.owner,lift:p.z};
      }
    }
    if(s.phase!==P.Carry||s.stop||s.ultimate){waiting.clear();return;}
    for(const p of s.players){
        if(p.team!==s.team||p.index===s.owner||p.down||p.stun||
          Math.hypot((p.team?-1:1)*(s.courtLen/2-s.rimInset)-p.x,p.y)>8)continue;
        const {b,frame:f}=actors[p.index];
        if(!f)continue;
        const centre=v(p.x,0,p.y),old=waiting.get(p.index);
        if(old?.at===s.live)continue;
        const motion=old&&s.live-old.at<.07?centre.clone().sub(old.centre):v();
        waiting.set(p.index,{at:s.live,centre,hip:world(f.pose[0].at,f,b),feet:shoes(b,f),motion});
    }
  }
  function apply(s:MatchState,actors:Actor[]){
    const player=s.players[s.owner];
    // An awarded interception can catch the runner half a stride from
    // the post. Land the leading shoe, then let the other leg take the
    // last step under the hips before the contact reaction takes over.
    const stop=s.stop;
    if(rising&&stop?.kind==='catch'&&!stop.shot&&stop.victim===rising.slot&&
       stop.actor===stop.receiver&&s.live>rising.time&&s.live-rising.time<stop.hit+.14){
      const {b,frame:f}=actors[rising.slot],age=s.live-rising.time;
      if(!f||f.contact)return;
      const feet=shoes(b,f),from=rising.feet,post=from[0].lift<from[1].lift?0:1;
      const hip=world(f.pose[0].at,f,b),release=step(stop.hit,stop.hit+.123,age);
      const plant=step(0,.165,age),load=.069*Math.sin(Math.PI*step(.032,.267,age));
      const height=rising.hip.y-(rising.lift+.027)*plant-load;
      f.pose=fresh(f.pose);
      for(const joint of f.pose)joint.at.y+=(height-hip.y)*(1-release)/b.unit;
      for(const [i,foot] of feet.entries()){
        const old=from[i],down=i===post;
        const travel=down?step(.133,.293,age):step(0,.162,age);
        const transfer=down?step(.117,.297,age):step(0,.154,age);
        foot.at.lerp(old.at,1-travel);
        foot.yaw+=wrap(old.yaw-foot.yaw)*(1-transfer);
        foot.pitch=mix(old.pitch,foot.pitch,transfer);
        const rise=down?old.lift*(1-step(0,.057,age))+.096*Math.sin(Math.PI*travel):old.lift*(1-transfer);
        foot.at.y=soleHeight(foot.pitch)*b.unit+mix(rise,foot.lift,release);
      }
      legs(b,f,feet);
      return;
    }
    if(launch&&run&&player&&run.slot===s.owner&&player.actionId===A.Dunk_AlleyOop&&
       stop?.kind==='block'&&!stop.shot&&stop.victim===s.owner&&
       s.phase===P.Dunk&&!player.z&&(s.playElapsed??0)<(s.dunkTakeoff??0)){
      const {b,frame:f}=actors[s.owner],age=s.live-launch.last;
      if(!f||f.contact||age<0||age>=Math.min(.283,stop.hit-.022))return;
      const before=launch.feet,feet=shoes(b,f),hip=world(f.pose[0].at,f,b);
      const size=b.height*.5,post=before[0].lift<before[1].lift?0:1;
      const swing=1-post,travel=horizontal(feet[swing].at,before[swing].at);
      const land=clamp(.052+travel/7.85,.084,.172);
      const advance=step(0,.138,age),dip=step(.008,.101,age)*(1-step(.101,.245,age));
      const target=launch.hip.clone().lerp(hip,advance);
      target.y-=.058*size*dip;
      for(const [i,foot] of feet.entries()){
        const shoe=before[i],load=i===post;
        const delay=load?land-.015:0;
        const elapsed=step(delay,load?land+.105:land,age);
        const pivot=horizontal(foot.at,shoe.at);
        const hop=clamp((pivot-.04)*.25,0,.126)*Math.sin(Math.PI*elapsed);
        const hang=load?1-step(0,.053,age):1-elapsed;
        const lift=shoe.lift*hang+foot.lift*elapsed+hop*(1-clamp(shoe.lift/.22));
        foot.at.lerp(shoe.at,1-elapsed);
        foot.pitch=mix(shoe.pitch,foot.pitch,load?step(0,.055,age):elapsed);
        foot.yaw+=wrap(shoe.yaw-foot.yaw)*(1-elapsed);
        foot.at.y=soleHeight(foot.pitch)*b.unit+lift;
      }
      const shift=target.sub(hip).multiplyScalar(1/b.unit);
      f.pose=fresh(f.pose);
      for(const k of f.pose)k.at.add(shift);
      legs(b,f,feet);
      return;
    }
    if(s.phase!==P.Dunk||!player||player.actionId!==A.Dunk_AlleyOop||s.blocked||s.stop||s.ultimate){
      run=launch=first=undefined;
      return;
    }
    const age=s.playElapsed??player.actionAge,take=s.dunkTakeoff??0;
    const off=age-take,old=waiting.get(player.index);
    if(!run&&old&&take>.15){
      const plant=forecast(old,player,age,take,s.live);
      run=plant&&alleySteps(old,player,plant,age/take);
      first=run&&{at:v(player.x,0,player.y),elapsed:age,live:s.live};
    }else if(run&&first&&s.live>first.live&&age>first.elapsed){
      // Both release paths look alike when the cutter was already heading
      // to the plant. The second sample is purely the timed run, so it
      // settles where that run ends before the first new step lands.
      if(run.slot===player.index&&s.live-first.live<.068&&age<take){
        const plant=v(player.x,0,player.y).sub(first.at)
          .multiplyScalar((take-first.elapsed)/(age-first.elapsed)).add(first.at);
        if(plant.distanceTo(run.plant)>.02)run=alleySteps(run.old,player,plant,first.elapsed/take)??run;
      }
      first=undefined;
    }
    waiting.clear();
    const {frame:f,b}=actors[player.index];
    if(!f||!run||run.slot!==player.index||off>.62||player.stun||player.down)return;
    const {axis,lateral,count,anchor,point,start,end,length,stride,yaw}=run;
    const size=b.height/2;
    const tick=(s.live-run.old.at)*60;
    const delay=.83*run.delta*tick*Math.exp(-tick/4.1)*(1-step(.52,.97,age/take));
    const distance=clamp(age/take)*length-delay;
    const liveHip=world(f.pose[0].at,f,b);
    const hip=liveHip.clone(),feet=shoes(b,f);
    if(off>0){
      // The airborne clock speeds up just after the spring. Carry the
      // actual post and heel through that transition in real time.
      if(!launch)return;
      const age=s.live-launch.last,turn=step(.003,.17,age);
      if(turn>=1)return;
      f.pose=fresh(f.pose);
      for(const [i,foot]of feet.entries()){
        const old=launch.feet[i];
        const post=old.lift<.10;
        const push=post?Math.sin(Math.PI*turn):0;
        const boot=old.at.clone().sub(launch.hip).add(hip)
          .addScaledVector(axis,-.192*size*push);
        boot.y-=push*.048*size;
        foot.at.lerp(boot,1-turn);
        foot.pitch=mix(old.pitch,foot.pitch,turn)+.285*push;
        foot.yaw+=wrap(old.yaw-foot.yaw)*(1-turn);
      }
      legs(b,f,feet);
      return;
    }
    if(run.roll){launch={feet,hip,last:s.live};return;}
    const origin=run.old.centre;
    const enter=step(0,Math.min(.62,length*.31),distance);
    const pulse=.5+.5*Math.cos((distance+.097)*Math.PI*2/stride);
    const load=step(length-.64,length-.23,distance)*(1-step(length-.20,length+.05,distance));
    if(!f.contact){
      const lead=run.old.hip.clone().sub(origin).setY(0).multiplyScalar(1-enter);
      const height=mix(run.old.hip.y,b.height*(.520-.031*pulse-.028*load),enter);
      const route=origin.clone().addScaledVector(axis,distance).add(lead).setY(height);
      hip.copy(route);
    }
    f.pose=fresh(f.pose);
    for(const [i,foot]of feet.entries()){
      const side=sides[i],entry=run.old.feet[i];
      const width=side*(b.hip*b.unit+.022*size);
      const plant=(n:number)=>origin.clone().addScaledVector(axis,point(n)).addScaledVector(lateral,width);
      let prev=i===anchor?0:-1;
      while(prev+2<=count&&distance>=start(prev+2))prev+=2;
      const next=prev+2;
      const from=prev<=0?entry.at:plant(prev);
      const finish=next>count;
      const goal=finish?origin.clone().addScaledVector(axis,length+.234*size).addScaledVector(lateral,width):plant(next);
      const lift=prev<0?0:prev===0?clamp(from.clone().sub(origin).dot(axis)+.36,.11,.66):end(prev);
      const receive=finish?length:start(next);
      const swing=clamp((distance-lift)/Math.max(.14,receive-lift));
      const arc=Math.sin(Math.PI*swing);
      const trailing=prev===0?step(.26,.49,origin.clone().sub(from).dot(axis)):0;
      const travel=smooth(swing)+.34*trailing*swing*(1-swing)*(1-swing);
      const high=finish?.294*size*step(-.19,0,off):0;
      const at=from.clone().lerp(goal,travel).addScaledVector(axis,-.088*size*arc);
      let pitch=(prev<=0?entry.pitch:0)*(1-travel)+arc*(.87-.82*swing);
      let toe=prev<=0?entry.yaw:yaw+side*.091;
      toe+=wrap(yaw+side*.091-toe)*travel;
      const early=prev<0?entry.lift*(1-travel):prev===0?entry.lift*(1-step(0,.159,distance)):0;
      // The high knee belongs to the jump. On the ground the feet
      // should pass one another under the hips, with a shorter swing
      // for the two quick steps through a crowded lane.
      const gain=step(2.45,7.45,length/take);
      const clearance=mix(.126,.225,gain)*size;
      const toeLift=Math.max(early,clearance*arc*(finish?.82:1),high*travel);
      if(prev===count){
        const push=step(-.064,.053,off);
        pitch+=.61*push;
        at.addScaledVector(axis,.087*size*push);
      }
      at.y=soleHeight(pitch)*b.unit+toeLift;
      foot.at.copy(at);
      foot.pitch=pitch;
      foot.yaw=toe;
      if(!f.contact){
        const rise=world(f.pose[legJoint(side)].at,f,b).sub(liveHip);
        const span=horizontal(hip.clone().add(rise),at);
        const length=(hipY-ankleY)*b.unit;
        const flex=.29+.26*step(-.057,0,off);
        const reach=length*Math.cos(flex*.5);
        const top=at.y-rise.y+Math.sqrt(Math.max(.37*size*size,reach*reach-span*span));
        hip.y=Math.min(hip.y,top);
      }
    }
    const shift=hip.clone().sub(liveHip).multiplyScalar(1/b.unit);
    for(const h of f.pose)h.at.add(shift);
    legs(b,f,feet);
    launch={feet:shoes(b,f),hip,last:s.live};
  }
  return {apply,remember,reset};
}
