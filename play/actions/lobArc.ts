import type {Vector3} from 'three';
import {EWebAction as A,PlayPhase as P,WebActionFlags as F,type MatchState} from '../../../../src/sim/types';
import {clamp,Joint,smooth,v} from '../../toon/mesh';
import type {CastPose} from '../contact';
import {gameBallRadius} from '../size';

// A single parabola through unequal launch and catch heights. Its tangent
// stays continuous through the crest, including on a short, nearly vertical feed.
function arc(start:number,top:number,end:number,u:number){
  const h=Math.sqrt(top-start)*(1-u)-Math.sqrt(top-end)*u;
  return top-h*h;
}

export function createLobArc(){
  const sweeps:Vector3[][]=[],travel=v();
  const coast=v(),head=v(),right=v(),left=v();
  const release=v(),start=v(),first=v(),last=v(),spill=v();
  let from=-1,to=-1,age=0,range=0;
  let crowd=0,catcher=-1,at=0,rate=0;
  let touch=-1;
  let measured=false,cutAt=-1,tipped=-1,compact=false;
  let possession:number|undefined;
  function reset(){
    from=to=catcher=-1;
    crowd=age=range=0;
    measured=compact=false;
    cutAt=tipped=touch=-1;
    coast.setScalar(0);
    sweeps.length=0;
  }
  // Keep the pickup on the working side when a defender turns under it.
  function clearHead(ball:Vector3,frame:NonNullable<CastPose['frame']>,unit:number){
    const {pose,origin}=frame;
    const put=(p:Vector3,k:Joint)=>p.copy(pose[k].at).add(origin).multiplyScalar(unit);
    put(head,Joint.Head);
    const clearance=gameBallRadius+.13,depth=clearance-ball.distanceTo(head);
    if(depth>0){
      put(right,Joint.RPalm);put(left,Joint.LPalm);
      const palm=ball.distanceToSquared(right)<ball.distanceToSquared(left)?right:left;
      const away=palm.sub(head).setY(0).normalize();
      ball.sub(head).addScaledVector(away,depth).setLength(clearance).add(head);
    }
    return depth>0;
  }
  function glanced(s:MatchState,ball:Vector3,actors:readonly CastPose[]){
    for(const q of s.players){
      const actor=actors[q.index];
      if(q.actionId!==A.Block||q.z<=0||q.air>.2||!actor?.frame){
        if(sweeps[q.index])sweeps[q.index].length=0;
        continue;
      }
      const limb=sweeps[q.index]??=[];
      const {frame,b}=actor;
      for(const k of [Joint.RFore,Joint.RPalm,Joint.LFore,Joint.LPalm]){
        first.copy(frame.pose[k].at).add(frame.origin).multiplyScalar(b.unit).sub(ball);
        const prior=limb[k]??=first.clone();
        // Sweep in ball space. A rising palm can cross the ball between ticks.
        travel.subVectors(first,prior);
        if(travel.y>=0&&prior.y<=.04){
          const limit=travel.y>0?clamp((.04-prior.y)/travel.y):1;
          const u=clamp(-prior.dot(travel)/(travel.lengthSq()||1),0,limit);
          if(prior.addScaledVector(travel,u).length()<gameBallRadius+.075)return true;
        }
        prior.copy(first);
      }
    }
    return false;
  }
  function apply(s:MatchState,ball:Vector3,shown:Vector3,dt:number,contact:boolean,grip:number,actors?:readonly CastPose[]){
    if(from<0&&(grip<0||contact))return;
    const t=s.playElapsed??0,total=s.playDuration??0,dunk=s.phase===P.Dunk;
    if(!dt||s.stop||s.freeze||s.paused||s.ultimate||s.blocked||s.rimHit||s.oop||
       s.dunkClip==='BlindGlassLob')return reset();
    // On a confirmed steal the defender can be gathering at chest level
    // while the pass is still high. Carry the descent into that grip only
    // while it is held, even if the possession id has already changed.
    const receiver=actors?.[s.owner];
    if(contact&&cutAt>=0&&tipped<0&&s.phase===P.Carry&&s.players[from]?.team!==s.team&&
       s.players[s.owner]?.pose==='Pass_Intercept'&&receiver?.frame?.contact){
      if(catcher>=0&&s.owner!==catcher)return reset();
      const nearHead=clearHead(ball,receiver.frame,receiver.b.unit);
      const gap=ball.distanceTo(shown);
      if(catcher<0){
        catcher=s.owner;
        at=s.live;
        rate=clamp(gap/.12,13,19);
      }
      const step=dt*(13+(rate-13)*smooth((s.live-at+dt)/.078));
      if(s.live-at<.17&&(nearHead||gap>step)){
        if(gap>step)ball.lerp(shown,1-step/gap);
        return;
      }
      return reset();
    }
    if(catcher>=0||(from>=0&&possession!==s.possessionId))return reset();
    if(contact){
      // CatchBall starts while the arms are still opening. Only continue
      // the short arc while the ball is clear of both hands.
      const take=actors?.[to],f=take?.frame;
      if(compact&&s.phase===P.Pass&&s.owner===from&&s.players[to]?.actionId===A.CatchBall&&
         take&&f?.contact&&!f.guided&&t>age&&t<total){
        const palm=(j:Joint)=>first.copy(f.pose[j].at).add(f.origin).multiplyScalar(take.b.unit).distanceTo(ball);
        if(Math.min(palm(Joint.LPalm),palm(Joint.RPalm))>gameBallRadius+.12){
          ball.y=Math.min(ball.y,shortArc(take.b.height,t,total));
          last.set(s.ballX,s.ballZ,s.ballY);
          age=t;
          return;
        }
      }
      return reset();
    }
    // A bobbled rim feed can rebound into the descending jumper's face.
    // Clear only the actual overlap, without drawing the ball to a hand.
    if(s.phase===P.Loose&&range>0){
      if(s.owner!==to||t>.35||s.players[to].z<=0||!receiver?.frame)return reset();
      const {pose,origin}=receiver.frame;
      head.copy(pose[Joint.Head].at).add(origin).multiplyScalar(receiver.b.unit);
      const radius=gameBallRadius+.13;
      if(ball.distanceToSquared(head)<radius*radius){
        first.subVectors(ball,head);
        if(!first.lengthSq())first.subVectors(shown,head);
        ball.copy(head).add(first.setLength(radius));
      }
      return;
    }
    // Keep the simulated deflection and lose the offset by first bounce.
    if(s.phase===P.Loose&&from>=0&&!range){
      if(tipped<0){
        tipped=s.live;
        spill.subVectors(shown,last);
        // The pass can be declared loose with the same high ball position
        // on two ticks. Preserve its incoming tangent through that handoff.
        if(last.y>2.5&&last.distanceToSquared(ball)<.0001)tipped-=dt;
        else coast.setScalar(0);
      }
      if(ball.y<=gameBallRadius||last.y<=gameBallRadius)return reset();
      const elapsed=s.live-tipped,side=1-smooth(elapsed/.16);
      ball.x+=spill.x*side;
      ball.z+=spill.z*side;
      const fall=clamp((ball.y-gameBallRadius)/(last.y-gameBallRadius));
      ball.y+=spill.y*fall;
      ball.addScaledVector(coast,elapsed*(1-clamp(elapsed/.23))**4*fall);
      // A rising forearm can graze the loose ball during the scramble.
      // Only ease off the low offset after that limb actually reaches it.
      if(spill.y<0&&cutAt>=0&&actors&&coast.lengthSq()>0){
        if(touch<0&&glanced(s,ball,actors))touch=s.live-dt;
        if(touch>=0)ball.y+=Math.min(-spill.y,.60,14*(s.live-touch))*fall;
      }
      return;
    }
    if(tipped>=0||(dunk?t>=(s.dunkCatch??0):s.phase!==P.Pass)||t<=0||t>=total)return reset();
    if(grip>=0){
      reset();
      const p=s.players[grip],target=s.players[p?.actionPartner];
      if(p?.actionId!==A.PassLob||!(p.actionFlags&F.ReleasePassed)||
         p.actionFlags&(F.TwoHanded|F.Airborne|F.Signature|F.Ultimate)||
         !target||target===p||target.team!==p.team||p.team!==s.team||shown.y>3||
         (dunk?target.index!==s.owner||target.actionId!==A.Dunk_AlleyOop:grip!==s.owner))return;
      release.copy(shown);
      first.set(s.ballX,0,s.ballY);
      from=grip;to=target.index;possession=s.possessionId;
      if(dunk){
        // The dunk clock runs at different rates during the cut and jump.
        // The ball advances uniformly to Core's fixed feed point on the rim.
        const rim=(s.team?-1:1)*(s.courtLen*.5-s.rimInset);
        const behind=target.faceX*rim<0;
        const dx=behind?0:target.faceX,dz=behind?(target.y<0?1:-1):target.faceY;
        start.set(p.x,0,p.y);
        range=Math.hypot(rim-.68*dx-start.x,-.68*dz-start.z);
        if(range<.1)return reset();
      }
    }
    if(t<=age||dunk!==(range>0)||
       s.owner!==(dunk?to:from)||actors?.[to]?.frame?.guided)return reset();
    if(dunk){
      const u=clamp(Math.hypot(s.ballX-start.x,s.ballY-start.z)/range);
      // A longer throw carries over the defender, then loses horizontal
      // speed as it drops. Both corrections vanish at the fixed catch point.
      const drag=.26*clamp((range-2)/4)*(1-u);
      // The turning catch is below the forehead. Cover more of the lane
      // before dropping onto the shoulder, still ending at the same feed.
      const carry=1+drag+(s.dunkClip==='Dunk_B'?.72*u*u*(1-u):0);
      ball.x=release.x+(s.ballX-start.x+(start.x-release.x)*u)*carry;
      ball.z=release.z+(s.ballY-start.z+(start.z-release.z)*u)*carry;
      // Compare with DunkFlight::Relay at the default height. Blend in
      // the jumper’s actual height difference after the launch clamp so
      // the descent reaches Core’s feed even when the receiver misses.
      const loft=arc(release.y,3.8+Math.min(.74,.10*range),3.26,u-drag*u*u*u);
      const relay=arc(1.35,3.88,3.26,u);
      ball.y=loft+(s.ballZ-relay)*smooth((u-.5)/.33);
    }else{
      // Passes can be tipped or underthrown. The second sample gives the
      // actual direction of travel, independent of the intended recipient.
      const runner=s.players[to],u=t/total;
      if(!age){
        start.set((s.ballX-runner.x*u)/(1-u),0,(s.ballY-runner.y*u)/(1-u));
      }else if(!measured){
        start.set(first.x-(s.ballX-first.x)*age/(t-age),0,first.z-(s.ballY-first.z)*age/(t-age));
        measured=true;
      }
      const weight=1-smooth(t/Math.min(.14,total*.5));
      ball.x=s.ballX+(release.x-start.x)*weight;
      ball.z=s.ballY+(release.z-start.z)*weight;
      // Let a short or deflected lob follow the actual pass. Ease the
      // proxy's release-height clamp out of the first few airborne samples.
      const rise=clamp(5/total,4,9)*t;
      const low=age>0&&s.ballZ<=1.36;
      if(age&&total<.42&&s.ballZ>1.4)compact=true;
      ball.y=compact?shortArc(actors?.[to]?.b.height??1.94,t,total):
        s.ballZ+(release.y+(low?Math.min(.15,rise):rise)-s.ballZ)*weight;
      // A cut can be signalled well into the throw. Lower the destination
      // gradually from that moment, while the ball still has room to turn.
      if(cutAt<0&&runner.actionPartner===from&&
         (runner.actionId===A.Layup_L||runner.actionId===A.Layup_R))cutAt=u;
      if(cutAt>=0){
        // A defender reaching into the lane can take the ball before the
        // finish. Ease the drop into that space without steering at a player.
        if(u>.56){
          const step=clamp((t-age)/.15);
          let pressure=0;
          for(const q of s.players){
            if(q.team===s.team||q.actionId!==A.Contest||q.stun||q.down)continue;
            const room=Math.max(Math.hypot(q.x-runner.x,q.y-runner.y),Math.hypot(q.x-s.ballX,q.y-s.ballY));
            pressure=Math.max(pressure,smooth((1.07-room)/.35));
          }
          crowd+=clamp(pressure-crowd,-step,step);
        }
        const load=smooth(crowd)*smooth((u-.56)/.32);
        const end=(actors?.[to]?.b.height??1.94)+.23-.17*load;
        ball.x+=(start.x-s.ballX)*load*.018;
        ball.z+=(start.z-s.ballY)*load*.018;
        const top=Math.max(release.y,end)+Math.min(1.55,1.65*total);
        const mix=smooth((u-cutAt)/.35);
        ball.y+=(arc(release.y,top,end,u)-ball.y)*mix;
        coast.subVectors(ball,shown).divideScalar(dt).clampLength(0,10);
      }
      last.set(s.ballX,s.ballZ,s.ballY);
    }
    age=t;
  }
  function shortArc(height:number,t:number,total:number){
    const end=.77*height;
    return arc(release.y,Math.max(release.y,end)+1.6*total,end,clamp(t/Math.max(.1,total-.03)));
  }
  return {apply,reset};
}
