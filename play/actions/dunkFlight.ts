import { Quaternion, type Vector3 } from 'three';
import { EWebAction as A, PlayPhase as P, type MatchState, type PlayerState } from '../../../sim/types';
import { Joint, ankleY, armJoint, armLength, foreLength, clamp, digitIndex, hipY, kneeY, legJoint, mix, v } from '../../toon/mesh';
import { along, grip, reach, torso, yawPitch, type Pose } from '../../toon/rig';
import { sides, type Body, type Side } from '../../toon/roster';
import { soleHeight } from '../../toon/shoes';
import { blendPose } from '../../toon/bridge';
import { fingerPads } from '../../toon/grip';
import { gameBallRadius } from '../size';
import { rimHeight, rimRadius } from '../../3d/rimPull';
import { rimTake } from './rimHands';
import { breakaway } from './powerVariants';
import type { Frame } from '../performance';
import { type Actor, type Shoe, type Guide, step, horizontal, wrap, world, local, fresh, shoes, legs, reachPocket, offerGuide } from './dunkPose';
import type { Gather } from './runningPlant';

// Continue through self-lob flight, rim approach and a real change of possession.
type Jump={
  slot:number;dunks:number;release:number;start:number;mode:NonNullable<Gather['launch']>;
  from:Vector3;axis:Vector3;rim:Vector3;post:number;feet:Shoe[];take:Vector3;guide?:Side;cover:number;
};

// Once the ball has left the two-hand pocket, the guide swings outward,
// then comes down across the wind-up. Read the working side from the
// posed hands. The normal shell, release and catch own the other arm.
export function openGuide(jump:Pick<Jump,'axis'|'guide'>,b:Body,f:Frame,ball:Vector3,elapsed:number,beat:number,after:number){
  if(!jump.guide&&elapsed>.101&&after<0&&f.contact){
    const point=local(ball,f,b);
    const distance=(side:Side)=>f.pose[armJoint(side)+2].at.distanceToSquared(point);
    jump.guide=distance(-1)>distance(1)?-1:1;
  }
  const side=jump.guide;
  if(!side)return;
  // The play clock resets at the basket. Let the free arm finish its
  // swing on live time while the other hand comes off the iron.
  const clear=after>=0?1-step(.013,.215,after):step(.112,.377,elapsed);
  if(!clear)return;
  const arm=armJoint(side),pose=f.pose,root=pose[arm].at,hand=pose[arm+2];
  const {axis}=jump,lateral=v(axis.z,0,-axis.x);
  const sweep=step(.32,.895,beat),recover=step(.856,1.06,beat);
  const forward=mix(.39,-.31,sweep)+.49*recover;
  const down=mix(.28,-.47,sweep)+.035*recover;
  const target=root.clone().addScaledVector(lateral,side*(.435-.19*sweep)*b.height/(2*b.unit))
    .addScaledVector(axis,forward*b.height/(2*b.unit));
  target.y+=down*b.height/(2*b.unit);
  const goal=hand.at.clone().lerp(target,clear);
  const pole=pose[arm+1].at.clone().sub(root).normalize();
  pole.lerp(lateral.clone().multiplyScalar(side*.65).setY(-.49).addScaledVector(axis,-.82),clear);
  const old=hand.rotation.clone(),wrist=reach(pose,arm,root,goal,pole,armLength,foreLength,lateral);
  const fingers=wrist.clone().sub(pose[arm+1].at).normalize().addScaledVector(axis,.19);
  const normal=lateral.multiplyScalar(-side).setY(-.33);
  grip(pose,arm,wrist,v(0,-1).applyQuaternion(old).lerp(fingers,clear),
    v(0,0,1).applyQuaternion(old).lerp(normal,clear),.23,.55);
}

export function createDunkFlight(){
  let jump:Jump|undefined,previous:Vector3|undefined;
  function reset(){jump=undefined;previous=undefined;}
  function apply(s:MatchState,actors:Actor[],ball:Vector3,plan?:Gather){
    const on=s.phase===P.Dunk&&s.ultimate&&!s.oop&&!s.blocked&&!s.stop&&!s.rimHit;
    const elapsed=s.playElapsed??0;
    if(s.phase===P.Tell&&plan?.launch){
      const actor=actors[s.owner];
      if(actor?.frame)previous=world(actor.frame.pose[0].at,actor.frame,actor.b);
    }
    if(!jump&&on&&plan?.launch&&plan.start.slot===s.owner&&elapsed<.05&&
       ((plan.launch==='run'&&s.dunkClip==='ShammgodDunk')||
        (plan.launch==='power'&&s.dunkClip==='VerticalMonsterDunk')||
        (plan.launch==='lob'&&s.dunkClip==='PartnerMonsterDunk'))&&!(s.dunkTakeoff??0)){
      const player=s.players[s.owner],{frame:f,b}=actors[s.owner];
      if(!f)return;
      const from=world(f.pose[0].at,f,b),rim=v((player.team?-1:1)*(s.courtLen/2-s.rimInset),0,0);
      jump={slot:player.index,dunks:player.dunks,mode:plan.launch,start:s.live,from,rim,post:plan.post,cover:plan.cover,
        axis:rim.clone().sub(from).setY(0).normalize(),feet:shoes(b,f),release:Infinity,
        take:from.clone().sub(previous??from).multiplyScalar(60)};
    }
    if(!jump)return;
    const {slot,from,axis,rim,post,mode}=jump;
    const p=s.players[slot],{b,frame:f}=actors[slot];
    if(p.dunks>jump.dunks)jump.release=Math.min(jump.release,s.live);
    const after=s.live-jump.release;
    if(!f||p.down||p.stun||s.stop||s.blocked||s.rimHit||
      (after<0&&(!on||s.owner!==slot))||after>.76){reset();return;}
    const size=b.height/2,duration=s.playDuration??1;
    const u=after>=0?1:clamp(elapsed/duration);
    const hip=world(f.pose[0].at,f,b);
    const delta=v(),feet=shoes(b,f);
    // Carry the open shoulder beyond the last post. Joining the old
    // middle line in the first few ticks sends an elbow into the marker.
    if(after<0&&jump.cover&&elapsed<.469){
      const across=v(axis.z,0,-axis.x);
      delta.addScaledVector(across,from.clone().sub(hip).dot(across)*
        (1-step(.149,.469,elapsed))*step(0,.56,Math.abs(jump.cover)));
    }
    if(mode==='lob'){
      // The throw keeps its own world arc. Let the runner's chest keep
      // advancing past the release, then rejoin the actual catch.
      if(after>=0||elapsed>.72){reset();return;}
      const forward=hip.clone().sub(from).dot(axis);
      const lead=(horizontal(rim,from)-.42)*elapsed/duration;
      const travel=lead+(jump.take.dot(axis)-lead/Math.max(elapsed,.001))*elapsed*Math.exp(-elapsed/.094);
      delta.addScaledVector(axis,(travel-forward)*(1-step(.21,.72,elapsed)));
      f.pose=fresh(f.pose);
      for(const h of f.pose)h.at.addScaledVector(delta,1/b.unit);
      if(f.contact)ball.add(delta);
      // Bring the empty hand back outside the nearest head while the
      // self-toss travels up. The other shoulder continues its swing.
      if(jump.cover&&!f.contact&&elapsed<.451){
        const side=jump.cover>0?-1:1;
        const j=armJoint(side),pivot=f.pose[j].at.clone(),first=digitIndex(side,0);
        const spin=yawPitch(.635*jump.cover*step(.009,.112,elapsed)*(1-step(.288,.451,elapsed)));
        const turn=(n:number)=>{
          const node=f.pose[n];
          node.at.sub(pivot).applyQuaternion(spin).add(pivot);
          node.rotation.premultiply(spin);
        };
        for(let n=j;n<j+4;n++)turn(n);
        for(let n=first;n<first+19;n++)turn(n);
      }
      return;
    }
    if(after<0){
      // The waist continues approaching the iron at the crest. Preserve
      // the last stretch of the original grip and pressure reaction.
      const path=u*(1.06+u*(.29-.35*u));
      const stride=(horizontal(rim,from)-.42)*path;
      const forward=hip.clone().sub(from).dot(axis);
      const launch=elapsed*Math.exp(-elapsed/.089);
      const speed=(horizontal(rim,from)-.42)*1.06/duration;
      delta.addScaledVector(axis,(stride-forward)*(1-step(.73,.962,u))+
        (jump.take.dot(axis)-speed)*launch);
      if(elapsed>0&&elapsed<.21)
        delta.y=(from.y+jump.take.y*elapsed-hip.y)*Math.exp(-elapsed/.048)*(1-step(.12,.21,elapsed));
    }else{
      // Receive through the knees while the landing shoes keep their
      // world position. The next grounded action supplies its own stride.
      const sink=step(.37,.495,after)*(1-step(.50,.741,after));
      delta.y=-size*(mode==='run'?.14:.083)*sink;
    }
    f.pose=fresh(f.pose);
    for(const h of f.pose)h.at.addScaledVector(delta,1/b.unit);
    hip.add(delta);
    if(after<0&&f.contact)ball.add(delta);
    // Seismic slows the play clock close to the top. The rest of the
    // body continues to open gently across this compressed interval.
    const beat=after<0?mix(u,clamp((s.live-jump.start)/duration),mode==='power'?.68:.13):1+after;
    openGuide(jump,b,f,ball,elapsed,beat,after);
    if(f.contact&&u>.14&&u<.70){
      // Through the one-hand turn, the wrist lifts continuously while
      // the nearest point changes from the palm to the fingertips.
      reachPocket(b,f,ball);
      if(mode==='run'&&jump.guide){
        const arm=armJoint(jump.guide>0?-1:1),palm=f.pose[arm+2];
        const turn=step(.258,.574,u),weight=step(.16,.296,u)*(1-step(.54,.675,u));
        const wrist=world(palm.at,f,b);
        ball.y=mix(ball.y,wrist.y+b.height*mix(.066,.119,turn),weight);
      }
    }
    const spring=step(0,.197,elapsed),reachOut=step(.21,.80,beat);
    const swing=step(.68,1.09,beat);
    const settle=after<0?0:step(.132,.371,after);
    for(const [i,foot]of feet.entries()){
      const side=sides[i],free=post!==i;
      const entry=jump.feet[i];
      const rise=after>=0?1:spring;
      // The opposite thigh leads. As the cock completes it unfolds while
      // the heel of the pushing leg travels up behind the shorts.
      const along=free?mix(mix(.22,-.21,reachOut),.305,swing):
        mix(mix(-.474,-.55,reachOut),-.141,swing);
      const down=free?mix(mix(.504,.847,reachOut),.695,swing):
        mix(mix(.773,.643,reachOut),.823,swing);
      const pitch=free?mix(mix(.36,.64,reachOut),-.13,swing):mix(.732,.146,swing);
      const yaw=Math.atan2(axis.x,axis.z)+side*.093;
      const at=hip.clone().addScaledVector(axis,along*size)
        .addScaledVector(v(axis.z,0,-axis.x),side*(b.hip*b.unit+.036*size));
      at.y-=down*size;
      at.lerp(entry.at.clone().sub(from).add(hip),1-rise);
      foot.at.lerp(at,1-settle);
      foot.pitch=mix(mix(entry.pitch,pitch,rise),foot.pitch,settle);
      const turn=entry.yaw+wrap(yaw-entry.yaw)*rise;
      foot.yaw+=wrap(turn-foot.yaw)*(1-settle);
      foot.at.y=Math.max(foot.at.y,soleHeight(foot.pitch)*b.unit);
    }
    legs(b,f,feet);
  }
  return {apply,reset};
}

// The normal close approach can pass under the target while the upper
// body is winding up. Spend the remaining distance on the flight once,
// then let the hand and shoulder finish their own reach to the rim.
export function createRimTravel(){
  // Carry beside the iron while the shoulders turn. Only the final
  // extension crosses the lip. A close threat keeps the original
  // rising lane and the actual loose-ball response.
  function reload(s:MatchState,p:PlayerState,f:Frame,b:Body,ball:Vector3,rim:Vector3,take:ReturnType<typeof rimTake>){
    const lob=s.dunkClip==='Dunk_C',pair=take==='RG07';
    if(!f.contact||(!lob&&!pair&&take!=='RG09'&&take!=='RG03'))return;
    const left=60*((s.playDuration??p.actionSpan)-(s.playElapsed??p.actionAge));
    const height=ball.y-rimHeight,range=horizontal(ball,rim);
    const active=step(6,9,left)*step(-.846,-.488,height)*(lob?1:1-step(.106,.27,height));
    if(!active||range>.67)return;
    const sign=Math.sign(rim.x),x=(rim.x-ball.x)*sign;
    const edge=rimRadius+gameBallRadius+.068;
    const shift=v();
    const soft=(d:number)=>d>.062?d:d<-.062?0:(d+.062)**2/.248;
    if(lob){
      // Long alley windup. Arc around the near quarter of the ring,
      // preserving the live height and the last overhand reach.
      const angle=1.17*step(10,27,left);
      const aim=v(rim.x-sign*edge*Math.cos(angle),ball.y,Math.sign(p.y)*edge*Math.sin(angle));
      const wind=step(6.8,12.55,left)*(1-step(22,34,left));
      shift.subVectors(aim,ball).multiplyScalar(wind);
      // The palm comes up around the near edge before it rolls in.
      // Ease that approach using the live time remaining to the strike.
      shift.y=Math.max(0,.29*step(0,1,(14-left)/5)-height)*step(6,9,left);
    }else if(pair){
      // Both elbows bend back into the rib pocket. The guide and
      // working hand stay on their own sides of the ball.
      const head=world(f.pose[Joint.Head].at,f,b);
      const side=Math.sign(ball.z-head.z);
      const dip=step(.04,.45,-height);
      const front=edge-.063*dip;
      shift.x=-sign*soft(front-.25*ball.z*ball.z-x);
      shift.z=side*soft(.375-.036*dip-side*(ball.z-head.z))*step(-.89,-.175,height);
      shift.multiplyScalar(1-step(.465,.648,range));
    }else{
      const side=Math.sign(ball.z);
      const width=edge-.77*x*x;
      shift.z=side*soft(width-side*ball.z)*(1-step(.403,.48,range));
    }
    shift.multiplyScalar(active);
    if(shift.lengthSq()<1e-10)return;
    f.pose=fresh(f.pose);
    const center=local(ball.clone().add(shift),f,b),radius=gameBallRadius/b.unit;
    for(const side of sides){
      const j=armJoint(side),root=f.pose[j].at,hand=f.pose[j+2];
      const dist=world(hand.at,f,b).distanceTo(ball);
      if(dist>(lob?.45:.313))continue;
      const q=hand.rotation.clone(),pole=f.pose[j+1].at.clone().sub(root);
      const follow=pair?1-step(.218,.313,dist):1;
      const to=hand.at.clone().addScaledVector(shift,follow/b.unit);
      if(lob&&dist<.19)to.copy(center).sub(v(0,-3.74,radius+1.15).applyQuaternion(q));
      const lateral=v(p.faceY,0,-p.faceX);
      // Carry the original elbow plane through the change in direction.
      // Using the old elbow as a fixed point would reverse the fold as
      // the new reach sweeps across that point.
      pole.applyQuaternion(new Quaternion().setFromUnitVectors(
        hand.at.clone().sub(root).normalize(),to.clone().sub(root).normalize()));
      const wrist=reach(f.pose,j,root,to,pole,armLength,foreLength,lateral);
      grip(f.pose,j,wrist,v(0,-1).applyQuaternion(q),v(0,0,1).applyQuaternion(q),.20,.55,{center,radius});
    }
    ball.add(shift);
  }
  // An overhead return rolls up beside the head before the hand
  // reaches over the front of the ring. Turn the wrist around the
  // ball and carry the elbow on the same side of the shoulder.
  function tuck(s:MatchState,p:PlayerState,f:Frame,b:Body,ball:Vector3){
    if(!f.contact)return;
    const t=s.playElapsed??p.actionAge;
    const load=step(.197,.27,t-(s.dunkCatch??0))*step(.09,.153,(s.playDuration??p.actionSpan)-t);
    if(!load)return;
    const j=armJoint(p.actionSide<0?1:-1),head=f.pose[Joint.Head].at;
    const root=f.pose[j].at,elbow=f.pose[j+1].at,hand=f.pose[j+2];
    const fore=hand.at.clone().sub(elbow);
    const nearest=elbow.clone().addScaledVector(fore,clamp(head.clone().sub(elbow).dot(fore)/Math.max(1e-5,fore.lengthSq())));
    const away=nearest.sub(head),dist=away.length()*b.unit;
    if(dist>.24)return;
    const center=local(ball,f,b),offset=hand.at.clone().sub(center);
    const weight=load*(1-step(.108,.24,dist))*(s.dunkClip==='Dunk_C'?.64:1);
    const bend=away.setY(0).normalize();
    const rotated=offset.clone().addScaledVector(bend,.176*weight/b.unit).setLength(offset.length());
    const turn=new Quaternion().setFromUnitVectors(offset.normalize(),rotated.clone().normalize());
    const q=hand.rotation.clone().premultiply(turn);
    const aim=center.clone().add(rotated);
    const pole=elbow.clone().sub(root).addScaledVector(bend,.112*weight/b.unit);
    const lateral=v(p.faceY,0,-p.faceX);
    f.pose=fresh(f.pose);
    const wrist=reach(f.pose,j,root,aim,pole,armLength,foreLength,lateral);
    grip(f.pose,j,wrist,v(0,-1).applyQuaternion(q),v(0,0,1).applyQuaternion(q),.20,.55,
      {center,radius:gameBallRadius/b.unit});
  }
  // The high feed slows as the post defender arrives. Lift past the
  // front of the ring with the forearm still outside, then turn in.
  function sweep(s:MatchState,p:PlayerState,f:Frame,b:Body,ball:Vector3){
    if(!f.contact)return;
    const left=60*((s.playDuration??p.actionSpan)-(s.playElapsed??p.actionAge));
    const weight=step(1,3.6,left)*(1-step(7.2,11.6,left));
    if(!weight)return;
    const j=armJoint(p.actionSide<0?1:-1),root=f.pose[j].at;
    const arm=f.pose[j+1].at,hand=f.pose[j+2];
    const rail=v((p.team?-1:1)*(s.courtLen/2-s.rimInset),rimHeight,0);
    const elbow=world(arm,f,b),wrist=world(hand.at,f,b);
    const rise=wrist.y-elbow.y;
    if(rise<=0)return;
    const out=elbow.clone().lerp(wrist,clamp((rail.y-elbow.y)/rise)).sub(rail).setY(0);
    const room=rimRadius+.172-out.length();
    if(room<=0)return;
    const delta=out.normalize().multiplyScalar(room*weight);
    const crest=.215+.111*step(2.95,7.12,left);
    const roll=step(.15,.205,ball.y-rimHeight)*(1-step(7.2,8.1,left));
    delta.y=weight*mix(.036,crest+rimHeight-ball.y,roll);
    ball.add(delta);
    const goal=hand.at.clone().addScaledVector(delta,1/b.unit);
    const pole=arm.clone().sub(root).addScaledVector(delta,.91/b.unit);
    const lateral=v(p.faceY,0,-p.faceX);
    f.pose=fresh(f.pose);
    const high=reach(f.pose,j,root,goal,pole,armLength,foreLength,lateral);
    const q=hand.rotation;
    grip(f.pose,j,high,v(0,-1).applyQuaternion(q),v(0,0,1).applyQuaternion(q),.20,.55,
      {center:local(ball,f,b),radius:gameBallRadius/b.unit});
  }
  // The free arm stays up on the high outside finish. Take the
  // forearm around the side of the ring, retaining the wrist height.
  function guide(s:MatchState,p:PlayerState,f:Frame,b:Body,ball:Vector3,rim:Vector3){
    if(!f.contact)return;
    const left=60*((s.playDuration??p.actionSpan)-(s.playElapsed??p.actionAge));
    const swing=step(9,15,left)*(1-step(36,46,left));
    if(!swing)return;
    for(const side of sides){
      const j=armJoint(side),at=world(f.pose[j+2].at,f,b),bend=world(f.pose[j+1].at,f,b);
      const gap=Math.min(horizontal(at,rim),horizontal(bend,rim));
      const amount=swing*step(.264,.416,at.distanceTo(ball))*(1-step(.34,.658,gap))*step(-1.31,-.46,at.y-rimHeight);
      if(!amount)continue;
      f.pose=fresh(f.pose);
      const root=f.pose[j].at,hand=f.pose[j+2];
      const lateral=v(p.faceY,0,-p.faceX),out=lateral.clone().multiplyScalar(side);
      const sign=Math.sign(rim.x),clear=sign*(rim.x-at.x);
      const want=at.clone().addScaledVector(out,.19);
      want.x=at.x-sign*Math.max(0,.46-clear);
      const to=hand.at.clone().lerp(local(want,f,b),amount);
      const pole=f.pose[j+1].at.clone().sub(root);
      pole.applyQuaternion(new Quaternion().setFromUnitVectors(
        hand.at.clone().sub(root).normalize(),to.clone().sub(root).normalize()));
      const delta=reach(f.pose,j,root,to,pole,armLength,foreLength,lateral).sub(hand.at);
      hand.at.add(delta);
      for(let d=0;d<5;d++){
        const first=digitIndex(side,d);
        for(let k=0;k<fingerPads[d].length;k++)f.pose[first+k].at.add(delta);
      }
    }
  }
  let origin:{slot:number;action:A;dunks:number;from:Vector3;rim:Vector3;start:number;release?:number;contest?:number;take?:ReturnType<typeof rimTake>;
    turn?:boolean;post?:{time:number;hip:Vector3;feet:Shoe[];facing:Vector3};
    land?:{start:number;post:number;heel:Shoe}}|undefined;
  function reset(){origin=undefined;}
  function apply(s:MatchState,actors:Actor[],ball:Vector3){
    const carrier=s.players[s.owner];
    const flying=s.phase===P.Dunk&&(!s.ultimate||breakaway(s,carrier))&&!s.oop&&!s.stop&&!s.rimHit&&!s.blocked;
    if(s.phase===P.Dunk&&carrier&&s.dunkClip==='PivotSpinDunk'&&!s.blocked&&!s.stop&&!s.rimHit){
      origin={slot:carrier.index,action:carrier.actionId,dunks:carrier.dunks,from:v(),rim:v(),start:0,turn:true};
      return;
    }
    if(flying&&carrier?.actionId===A.Dunk_AlleyOop&&(s.dunkClip==='Dunk_C'||s.dunkClip==='Dunk_F')){
      const {b,frame:f}=actors[s.owner];
      if(f){
        if(s.dunkClip==='Dunk_C')reload(s,carrier,f,b,ball,v((carrier.team?-1:1)*(s.courtLen/2-s.rimInset),0,0),undefined);
        tuck(s,carrier,f,b,ball);
        if(s.dunkClip==='Dunk_F')sweep(s,carrier,f,b,ball);
      }
    }
    if(flying&&carrier?.actionId===A.Dunk_Tomahawk&&s.dunkClip==='Dunk_Tomahawk'){
      const {b,frame:f}=actors[s.owner];
      if(!f)return reset();
      const age=s.playElapsed??carrier.actionAge,off=age-(s.dunkTakeoff??0);
      const hip=world(f.pose[0].at,f,b);
      if(off<=.0001){
        const rim=v((carrier.team?-1:1)*(s.courtLen/2-s.rimInset),0,0);
        const take=origin?.slot===carrier.index&&origin.start<age?origin.take:rimTake(s,carrier);
        origin={slot:carrier.index,action:carrier.actionId,dunks:carrier.dunks,from:hip,rim,start:age,take};
      }else if(origin?.slot===s.owner){
        const {from,rim}=origin;
        const distance=horizontal(from,rim);
        const u=clamp((age-origin.start)/Math.max(.2,(s.playDuration??1)-origin.start));
        if(origin.contest===undefined&&s.players.some(q=>q.team!==carrier.team&&q.actionId===A.Block&&q.actionPartner===carrier.index))
          origin.contest=s.live;
        const pressure=origin.contest===undefined?0:step(-.008,.109,s.live-origin.contest);
        const amount=step(.42,.73,distance)*(1-step(1.25,1.60,distance))*(1-step(.67,.929,u))*(1-pressure);
        if(amount){
          const travel=.42*(1-Math.exp(-12*u))+.58*u;
          const radius=mix(distance,.48,travel);
          const delta=hip.clone().sub(rim).setY(0).normalize()
            .multiplyScalar(amount*(radius-horizontal(hip,rim)));
          f.pose=fresh(f.pose);
          for(const h of f.pose)h.at.addScaledVector(delta,1/b.unit);
          if(f.contact)ball.add(delta);
        }
        if(origin.contest===undefined){
          reload(s,carrier,f,b,ball,rim,origin.take);
          if(origin.take==='RG09'||origin.take==='RG06')guide(s,carrier,f,b,ball,rim);
        }
      }
      return;
    }
    if(flying&&carrier&&breakaway(s,carrier)){
      const {b,frame:f}=actors[s.owner];
      if(f){
        const take=s.dunkTakeoff??0;
        const u=clamp(((s.playElapsed??carrier.actionAge)-take)/Math.max(.2,(s.playDuration??1)-take));
        const weight=step(.067,.33,u)*(1-step(.86,1.01,u));
        if(weight){
          const feet=shoes(b,f),hip=world(f.pose[0].at,f,b),size=b.height/2;
          const free=feet[0].at.y>feet[1].at.y?0:1;
          const open=step(.322,.968,u);
          const axis=v(carrier.faceX,0,carrier.faceY).normalize();
          f.pose=fresh(f.pose);
          for(const [i,foot]of feet.entries()){
            const lead=i===free;
            // Open one knee toward the rail as the other heel folds
            // back. Let the leg swing continue beyond the ball's return.
            foot.at.addScaledVector(axis,size*weight*(lead?mix(.062,.202,open):mix(-.254,-.08,open)));
            foot.at.y=mix(foot.at.y,hip.y-size*(lead?mix(.51,.827,open):mix(.744,.658,open)),.87*weight);
            foot.pitch+=weight*(lead?mix(.12,-.24,open):mix(.32,.12,open));
          }
          legs(b,f,feet);
        }
      }
    }
    if(flying&&carrier&&carrier.actionId>=A.Dunk_OneHand&&carrier.actionId<=A.Dunk_Windmill){
      // The other powered finishes have their own flight and strike
      // but share the same turn into a grounded stance.
      origin={slot:carrier.index,action:carrier.actionId,dunks:carrier.dunks,from:v(),rim:v(),start:0};
      return;
    }
    if(!origin)return;
    const p=s.players[origin.slot],{b,frame:f}=actors[origin.slot];
    if(!p||!f||p.stun||p.down||s.stop||s.blocked||s.rimHit||
      p.actionId!==origin.action||p.dunks<=origin.dunks)return reset();
    origin.release??=s.live;
    const since=s.live-origin.release;
    if(since<.12)return;
    const feet=shoes(b,f),low=Math.min(feet[0].lift,feet[1].lift);
    const face=v(p.faceX,0,p.faceY).normalize();
    const yaw=Math.atan2(face.x,face.z);
    if(origin.turn){
      if(!origin.post&&low>.005)return;
      const hip=world(f.pose[0].at,f,b);
      const post=origin.post??={time:s.live,feet,hip,facing:face};
      const dt=s.live-post.time;
      const size=b.height/2;
      const travel=hip.clone().sub(post.hip).dot(post.facing);
      const progress=step(.08,.435,travel/size);
      // The spin lands on both feet. Give into it, then let the rear
      // shoe travel with the hips instead of waiting at full extension.
      const bend=(.016+.101*(1-(1-clamp(dt/.092))**2.45))*(1-step(.08,.39,dt));
      const tilt=.058*Math.sin(Math.PI*progress);
      const height=post.hip.y-(bend+tilt)*size;
      f.pose=fresh(f.pose);
      const weight=1-step(.67,.732,dt);
      const give=.033*step(.322,.666,dt);
      for(const joint of f.pose)joint.at.y+=(height-give-hip.y)*weight/b.unit;
      if(travel>0){
        const i=post.feet[0].at.clone().sub(post.feet[1].at).dot(post.facing)<0?0:1;
        const heel=post.feet[i],foot=feet[i];
        const arc=Math.sin(Math.PI*progress);
        const blend=step(.02,.085,travel/size)*weight;
        const goal=heel.at.clone().addScaledVector(post.facing,.502*size*progress);
        foot.pitch=mix(foot.pitch,.31*arc,blend);
        goal.y=soleHeight(foot.pitch)*b.unit+.09*size*arc;
        foot.at.lerp(goal,blend);
      }
      legs(b,f,feet);
      return;
    }
    if(!origin.land&&low<.58){
      const post=wrap(feet[0].yaw-yaw)>0?0:1;
      origin.land={start:Infinity,post,heel:feet[1-post]};
    }
    const land=origin.land;
    if(!land)return;
    if(low<.101&&land.start===Infinity){
      land.start=p.actionAge;
      land.heel=feet[1-land.post];
    }
    const landed=land.start!==Infinity;
    const t=landed?clamp((p.actionAge-land.start)/Math.max(.10,p.actionSpan-land.start)):0;
    const down=landed?1:1-step(.035,.58,low);
    const blend=1-step(.67,1,t);
    const hip=world(f.pose[0].at,f,b);
    // Turn the near foot in flight and take the player's weight on it.
    // The trailing shoe then steps across into the next idle stance.
    const relax=(landed?.031+.063*step(0,.26,t):.031*down)*(1-step(.28,.93,t));
    f.pose=fresh(f.pose);
    for(const h of f.pose)h.at.y-=relax*b.height/(2*b.unit);
    for(const [i,foot]of feet.entries()){
      const side=sides[i],target=hip.clone().addScaledVector(face,side*.039*b.height)
        .addScaledVector(v(face.z,0,-face.x),b.height*(.02+side*.137));
      const receive=i===land.post;
      const stride=receive?down:step(.035,.81,t);
      const to=yaw+side*.13;
      const angle=landed?land.heel.yaw:foot.yaw;
      const heel=landed&&!receive?land.heel.at:foot.at;
      const top=heel.clone().lerp(target,stride);
      const turn=receive?foot.yaw+wrap(to-foot.yaw)*stride:angle+wrap(to-angle)*stride;
      foot.at.lerp(top,blend);
      foot.yaw+=wrap(turn-foot.yaw)*blend;
      if(landed){
        const arc=receive?0:Math.sin(Math.PI*stride);
        foot.pitch=mix(foot.pitch,.34*arc,blend);
        const air=receive?0:.034*(1-stride)+.109*arc*clamp((p.actionSpan-land.start)/.25,.48,1);
        foot.at.y=soleHeight(foot.pitch)*b.unit+mix(foot.lift,air,blend);
      }else foot.at.y=soleHeight(foot.pitch)*b.unit+foot.lift*(1-.085*stride);
    }
    legs(b,f,feet);
  }
  return {apply,reset};
}


// A real swat swaps the drive for the loose-ball pose in one sample.
// The legs carry their old extension into the fall while the blocker
// and loose ball keep their own contact and release.
export function createLossStep(){
  let take:{slot:number;hip:Vector3;feet:Shoe[];at:number}|undefined;
  let offer:{slot:number;at:number;arm:Guide}|undefined;
  type Spill={slot:number;at:number;pose:Pose;origin:Vector3;plant?:Side;serial?:number;exit?:number;post?:Side};
  let spill:Spill|undefined;
  function reset(){take=offer=spill=undefined;}
  // Power steals can change the receiver from a planted or airborne reach to Down.
  // The stop owns the reach. On the actual steal let the shoulders
  // tip back, open the hands, take weight and press up on the short clock.
  function fall(s:MatchState,actors:Actor[]){
    const stop=s.stop;
    if(stop?.kind==='block'&&!stop.shot&&stop.victim>=0){
      const slot=stop.victim,p=s.players[slot],f=actors[slot]?.frame;
      if(f&&p?.actionId===A.Dunk_AlleyOop&&!f.contact){
        const [right,left]=shoes(actors[slot].b,f);
        const plant=Math.min(right.lift,left.lift)>.045?undefined:right.lift<left.lift?-1:1;
        spill={slot,plant,at:s.live,pose:fresh(f.pose),origin:f.origin.clone()};
        return;
      }
    }
    if(!spill)return;
    const {slot,origin,pose:from,at}=spill,p=s.players[slot],actor=actors[slot],f=actor?.frame;
    if(!p||!f||f.contact||s.live<at){spill=undefined;return;}
    const elapsed=s.live-at;
    if(p.actionId!==A.Down||p.actionSpan>.84||spill.serial!==undefined&&spill.serial!==p.actionSerial){
      if(spill.exit!==undefined&&s.live-spill.exit<.213&&p.z<=0&&!p.down){
        const time=s.live-spill.exit,old=fresh(from),delta=origin.clone().sub(f.origin);
        for(const j of old)j.at.add(delta);
        const feet=shoes(actor.b,f),direction=v(0,0,1).applyQuaternion(from[0].rotation);
        if(!spill.post)spill.post=p.faceX*direction.z-p.faceY*direction.x>0?1:-1;
        f.pose=blendPose(old,f.pose,step(.025,.15,time));
        for(const [i,foot]of feet.entries()){
          const post=spill.post===sides[i];
          const w=post?step(.116,.213,time):step(0,.15,time);
          const start=world(old[legJoint(sides[i])+2].at,f,actor.b);
          foot.at.lerp(start,1-w);
          const yaw=Math.atan2(direction.x,direction.z);
          foot.yaw=yaw+wrap(foot.yaw-yaw)*w;
          foot.pitch*=w;
          foot.at.y=soleHeight(foot.pitch)*actor.b.unit+w*foot.lift+.068*4*w*(1-w);
        }
        legs(actor.b,f,feet);
      }else spill=undefined;
      return;
    }
    if(spill.serial===undefined&&elapsed>.079){spill=undefined;return;}
    spill.serial=p.actionSerial;
    const b=actor.b,forward=v(p.faceX,0,p.faceY),across=v(p.faceY,0,-p.faceX);
    const turn=Math.atan2(p.faceX,p.faceY),drop=step(0,.323,elapsed);
    const load=1-step(.25,.57,p.down),rise=1-step(0,.46,p.down);
    const old=from[0].at.clone().add(origin).sub(f.origin);
    const centre=local(v(p.x,0,p.y),f,b);
    const target=(side:number,depth:number,y:number)=>centre.clone().addScaledVector(across,side)
      .addScaledVector(forward,depth).add(v(0,y));
    const hip=old.lerp(target(0,-5+7*load,10+31*rise),drop);
    const seat=yawPitch(turn,-.66*(1-load)+.19*rise);
    const chest=yawPitch(turn,-.98+1.46*load-.22*rise);
    const pose=f.pose=fresh(f.pose);
    torso(pose,hip,from[0].rotation.clone().slerp(seat,drop),
      from[Joint.Chest].rotation.clone().slerp(chest,drop),
      from[Joint.Head].rotation.clone().slerp(yawPitch(turn,-.66*(1-load)),drop));
    for(const side of sides){
      const leg=legJoint(side),j=armJoint(side),near=side===1;
      const fold=1-step(near?.37:.145,near?.58:.36,p.down);
      const forwardFoot=mix(near?29:34,near?10:14,fold);
      // A standing receiver lets the free heel go first. Keep the
      // planted toe through the start of the drop, then follow the hip.
      const planted=spill.plant===side;
      const pull=spill.plant?step(planted?.102:0,planted?.323:.24,elapsed):drop;
      const skip=spill.plant?(planted?9:15)*pull*(1-pull):0;
      const foot=from[leg+2].at.clone().add(origin).sub(f.origin)
        .lerp(target(side*10,forwardFoot,soleHeight(0)+4.8*fold*(1-fold)),pull);
      foot.y+=skip;
      const pole=forward.clone().setY(1-load);
      const shoe=reach(pose,leg,along(pose[0],side*b.hip,0),foot,pole,hipY-kneeY,kneeY-ankleY,across);
      pose[leg+2].at.copy(shoe);
      pose[leg+2].rotation.copy(from[leg+2].rotation).slerp(yawPitch(turn),pull);
      const hand=from[j+2].at.clone().add(origin).sub(f.origin);
      hand.lerp(target(side*17,mix(-16,13,rise),3.1+24*rise),step(0,near?.307:.351,elapsed));
      const root=along(pose[Joint.Chest],side*b.shoulder,5.3);
      const out=across.clone().multiplyScalar(side);
      const bend=from[j+1].at.clone().sub(from[j].at).normalize().lerp(out.clone().addScaledVector(forward,-.52),drop);
      const wrist=reach(pose,j,root,hand,bend,armLength,foreLength,across);
      const q=from[j+2].rotation;
      const fingers=v(0,-1).applyQuaternion(q).lerp(out.setY(-rise),drop);
      const normal=v(0,0,1).applyQuaternion(q).lerp(forward.clone().setY(-2.8+rise),drop);
      grip(pose,j,wrist,fingers,normal,.08,.58);
    }
    if(p.down<.068){spill.exit=s.live;spill.pose=fresh(pose);spill.origin=f.origin.clone();}
  }
  function apply(s:MatchState,actors:Actor[]){
    fall(s,actors);
    const actor=actors[s.owner],f=actor?.frame,p=s.players[s.owner];
    if(!f||!p||s.stop||s.rimHit){take=offer=undefined;return;}
    const b=actor.b;
    // A missed high lob leaves the original hand empty. The wrist
    // opens beside the temple before the elbow follows the new chase.
    if(s.phase===P.Dunk&&p.actionId===A.Dunk_AlleyOop&&
      (s.dunkClip==='Dunk_B'||s.dunkClip==='Dunk_E'||s.dunkClip==='Dunk_F')&&
      !s.blocked&&!f.contact&&p.z>0&&s.dunkCatch&&(s.playElapsed??0)<s.dunkCatch){
      const side=p.actionSide<0?1:-1,j=armJoint(side),root=f.pose[j].at;
      offer={slot:s.owner,at:s.live,arm:{side,hand:f.pose[j+2].at.clone().sub(root),
        elbow:f.pose[j+1].at.clone().sub(root),rotation:f.pose[j+2].rotation.clone()}};
      return;
    }
    if(offer&&s.phase===P.Loose&&s.owner===offer.slot&&!s.blocked&&!f.contact&&p.z>0&&s.live-offer.at<.108){
      f.pose=fresh(f.pose);
      const elapsed=s.live-offer.at,hand=offer.arm.hand.clone();
      hand.y-=.108*step(0,.021,elapsed)/b.unit;
      offerGuide({...offer.arm,hand},f,v(p.faceX,0,p.faceY),elapsed);
      return;
    }
    offer=undefined;
    if(s.phase===P.Dunk&&!s.blocked&&p.actionId===A.Dunk_Tomahawk&&p.z>0){
      take={slot:p.index,hip:world(f.pose[0].at,f,b),feet:shoes(b,f),at:s.live};
      return;
    }
    if(!take||s.owner!==take.slot||s.phase!==P.Loose||!s.blocked||s.live-take.at>.17){take=undefined;return;}
    const feet=shoes(b,f),hip=world(f.pose[0].at,f,b);
    const weight=1-step(0,.161,s.live-take.at);
    f.pose=fresh(f.pose);
    for(const [i,foot]of feet.entries()){
      const old=take.feet[i];
      foot.at.lerp(old.at.clone().sub(take.hip).add(hip),weight);
      foot.pitch=mix(foot.pitch,old.pitch,weight);
      foot.yaw+=wrap(old.yaw-foot.yaw)*weight;
      foot.at.y=Math.max(foot.at.y,soleHeight(foot.pitch)*b.unit);
    }
    legs(b,f,feet);
  }
  return {apply,reset};
}
