import { EWebAction as A, type MatchState, type PlayerState } from '../../../../src/sim/types';
import type { Vector3 } from 'three';
import { ankleY, clamp, hipY, Joint, kneeY, legJoint, mix, smooth, tau, v, wrap } from '../../../../src/render/toon/mesh';
import { place, reach, yawPitch, type Pose } from '../../../../src/render/toon/rig';
import { sides, type Body } from '../../../../src/render/toon/roster';
import { soleHeight } from '../../../../src/render/toon/shoes';

type Foot = {at:Vector3; angle:number};

// A hand check can kill ground speed without ending the dribble. Keep
// alternating pressure on the forefeet as the mark moves across the lane.
export function createPressureStep(b:Body){
  let beat=0,amount=0,bias=0,owner=-1;
  const state={load:0,lean:0},axis=v();
  function stand(s:MatchState,p:PlayerState,dt:number,ready:boolean,hip:Vector3,
                 feet:Foot[],toe:number[],speed:number,base:number,hand:number){
    const a=p.actionId;
    const mine=s.owner===p.index;
    const live=mine?a===A.Dribble||a===A.BallProtect:a>=A.GuardStance&&a<=A.Closeout;
    if(!ready||!live||s.owner<0||dt<=0||dt>.05){
      amount=0;bias=0;owner=-1;
      return;
    }
    let target=mine?undefined:s.players[s.owner],gap=2.2;
    if(mine){
      for(const q of s.players)if(q.team!==p.team){
        const d=Math.hypot(q.x-p.x,q.y-p.y);
        if(d<gap){gap=d;target=q;}
      }
    }else if(target&&target.team!==p.team)gap=Math.hypot(p.x-target.x,p.y-target.y);
    const weight=(1-smooth((gap-1.12)/.76))*(1-smooth((speed-.68)/1.47));
    if(owner!==s.owner){amount=0;bias=0;beat=mine?(hand>0?0:.5):.22;owner=s.owner;}
    amount+=clamp(weight-amount,-dt*8,dt*6.5);
    if(amount<.001)return;
    axis.set(Math.cos(base),0,-Math.sin(base));
    const crossing=target?((target.x-p.x)*axis.x+(target.y-p.y)*axis.z)/Math.max(gap,.46):0;
    const chasing=target?((target.vx-p.vx)*axis.x+(target.vy-p.vy)*axis.z):0;
    bias=mix(bias,clamp(crossing+.10*chasing,-1,1),1-Math.exp(-14*dt));
    // X05 and X06 put a visible replant between successive 34 to 35 tick
    // lows. The defender has a quicker return as the handler changes side.
    beat=(beat+dt*((mine?1.61:1.93)+.23*smooth(Math.abs(chasing)/1.9)))%1;
    const turn=Math.sin(beat*tau),shift=turn*(1-.48*Math.abs(bias))+.51*bias;
    hip.addScaledVector(axis,(mine?2.45:3.2)*shift*amount);
    state.load=amount*((mine?2.1:1.35)+1.83*turn*turn);
    state.lean=amount*(.05+.048*turn*turn);
    const i=turn<0?1:0,free=feet[i],post=feet[1-i];
    const seat=1-smooth((post.at.y-soleHeight(toe[1-i])-.24)/.97);
    const kick=amount*seat*smooth((Math.abs(turn)-.22)/.78)*(1-smooth((speed-.36)/.96));
    if(kick>0){
      const a0=toe[i],a1=toe[i]=a0+kick*(mine?.34:.42);
      const step=(ankleY*(Math.sin(a1)-Math.sin(a0))+7.14*(Math.cos(a0)-Math.cos(a1)));
      free.at.x+=Math.sin(free.angle)*step;
      free.at.z+=Math.cos(free.angle)*step;
      free.at.y+=soleHeight(a1)-soleHeight(a0)+kick*(mine?.86:1.52);
    }
    return state;
  }

  // Sample the actual departing shoes. The first pose of a brace or cut
  // often expects the other leg to have already landed.
  const shoes=sides.map(()=>({last:v(),velocity:v(),take:v(),carry:v(),yaw:0,pitch:0,
    from:0,tilt:0,low:0,rise:0,age:1,rolling:false,loaded:false,span:0,wait:0}));
  const at=v(),trail=v();
  let last=-1,lead=-1;
  const seat=v();
  let seatYaw=0;
  function cross(pose:Pose,origin:Vector3,dt:number,a:number,valid:boolean){
    if(!valid||dt<=0||dt>.05){last=-1;return;}
    // A running roll can take over without a planted screen.
    // Let the airborne heel finish the outgoing stride.
    const roll=(last===A.Run||last===A.Sprint)&&(a===A.ScreenRoll||a===A.ScreenPop);
    // A low drive can turn directly from shielding into the post.
    // Finish the free step before moving the foot bearing the weight.
    const post=last===A.BallProtect&&a===A.PostBackDown&&pose[Joint.Hip].at.y<hipY*.7;
    // Turning the back to a defender can replace a long stagger with
    // the opposite base. Move the free shoe first, then follow with
    // the loaded one, without postponing the shoulder or dribble.
    const entry=last===A.Dribble&&a===A.PostBackDown;
    let follow=-1;
    if(last!==a)lead=-1;
    // At a roll or bounce pass, the free shoe can still be crossing
    // while the incoming stance expects a wide, planted base.
    const walkRoll=(last===A.Walk||last===A.Jog)&&a===A.ScreenRoll;
    const pass=last===A.Dribble&&a===A.PassBounce;
    let across=-1;
    if(entry||walkRoll||pass){
      const right=pose[Joint.RFoot].at,left=pose[Joint.LFoot].at;
      const r=at.copy(right).add(origin).sub(shoes[0].last).setY(0).length()*b.unit;
      const l=at.copy(left).add(origin).sub(shoes[1].last).setY(0).length()*b.unit;
      const support=r>l?1:0;
      if(!entry&&Math.max(r,l)>.30&&Math.min(r,l)<.135&&shoes[support].low*b.unit<.038)
        across=1-support;
      if(entry&&Math.min(r,l)>.2){
        lead=right.y>left.y?0:1;
        follow=1-lead;
        const foot=pose[lead?Joint.LFoot:Joint.RFoot];
        seat.copy(foot.at).add(origin);
        axis.set(0,0,1).applyQuaternion(foot.rotation);
        seatYaw=Math.atan2(axis.x,axis.z);
      }
    }
    const handoff=roll||post||a!==last&&(last===A.Dribble&&a===A.BallProtect||
      last===A.BallProtect&&a===A.Dribble||last>=A.Walk&&last<=A.Sprint&&a===A.Cut);
    for(const side of sides){
      const i=side===1?1:0,j=legJoint(side),sole=pose[j+2],f=shoes[i];
      at.copy(sole.at).add(origin);
      axis.set(0,0,1).applyQuaternion(sole.rotation);
      let yaw=Math.atan2(axis.x,axis.z),pitch=-Math.asin(clamp(axis.y,-1,1));
      let low=sole.at.y-soleHeight(pitch);
      if(last<0||a!==last)f.age=1;
      const shift=Math.hypot(at.x-f.last.x,at.z-f.last.z)*b.unit;
      if(across>=0||entry&&shift>.2||handoff&&(shift>.085||Math.abs(low-f.low)*b.unit>.085||roll&&f.low<.4&&low>.5)){
        f.rolling=roll;f.age=0;f.take.copy(f.last);f.from=f.yaw;f.tilt=f.pitch;f.rise=f.low;
        f.loaded=f.low<.55;
        f.carry.copy(f.velocity).setY(0).clampLength(0,.122/b.unit);
        if(across>=0){
          // Keep the other tread down until the step seats. A bounce
          // pass has a shorter plant before the ball leaves the hand.
          const first=i===across;
          f.wait=first?0:pass?.066:.081;
          f.span=pass?(first?.078:.024):(first?.101:.084);
        }else{
          f.wait=entry?(i===follow?.083:0):post&&f.loaded?.05:0;
          f.span=entry?(i===lead?.245:i===follow?.114:.084):post?.05:f.loaded?.136:.117;
        }
      }
      if(f.age<1){
        const step=Math.max(0,dt-f.wait);
        f.wait=Math.max(0,f.wait-dt);
        f.age=clamp(f.age+step/f.span);
        let w=smooth(f.age),arch=Math.sin(Math.PI*f.age);
        if(i===lead){
          // Seat the first step under the turning hip. The opposite
          // shoe needs time to come through before this one pivots.
          const elapsed=f.age*f.span;
          const arrive=clamp(elapsed/.088),leave=clamp((elapsed-.18)/.065);
          at.lerp(seat,1-smooth(leave));
          yaw=seatYaw+wrap(yaw-seatYaw)*smooth(leave);
          pitch*=smooth(leave);
          low*=smooth(leave);
          w=smooth(arrive);
          arch=Math.sin(Math.PI*arrive)+.68*Math.sin(Math.PI*leave);
        }
        trail.copy(f.take);
        if(!f.loaded)trail.addScaledVector(f.carry,(f.rolling?2.67:1.86)*(1-Math.exp(-f.age*3.9)));
        at.lerp(trail,1-w);
        yaw=f.from+wrap(yaw-f.from)*w;
        pitch=mix(f.tilt,pitch,w)+(f.loaded?.145:.09)*arch;
        low=mix(f.rise,low,w)+(f.loaded?1.88:.96)*arch;
        if(f.rolling&&f.loaded)low=Math.max(0,low-1.88*arch)*smooth((f.age-.24)/.23);
        at.sub(origin).y=soleHeight(pitch)+low;
        const q=yawPitch(yaw);
        const ankle=reach(pose,j,pose[j].at,at,v(0,0,1).applyQuaternion(q),
          hipY-kneeY,kneeY-ankleY,v(1).applyQuaternion(q));
        place(pose,j+2,ankle,yawPitch(yaw,pitch));
        at.copy(ankle).add(origin);low=ankle.y-soleHeight(pitch);
      }
      f.velocity.subVectors(at,f.last);f.last.copy(at);
      f.yaw=yaw;f.pitch=pitch;f.low=low;
    }
    last=a;
  }
  return {stand,cross};
}
