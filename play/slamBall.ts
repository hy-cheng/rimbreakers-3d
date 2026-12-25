import {Vector3} from 'three';
import {PlayPhase as P,type MatchState} from '../../../src/sim/types';
import {rimHeight} from '../../../src/render/3d/rimPull';
import {clamp,Joint,smooth} from '../../../src/render/toon/mesh';
import type {Pose} from '../../../src/render/toon/rig';
import {gameBallRadius} from './size';

type Actor={b:{unit:number};frame?:{pose:Pose;origin:Vector3}};

// Final freezes the simulation at the lip. Keep the InboundMotion fall
// to first impact. With no pickup, the broadcast restitution gives two
// smaller bounces that finish before the two-second result hold.
function finalDrop(ball:Vector3,s:MatchState,age:number){
  const gravity=9.81,floor=.135,restitution=.55;
  // TV can already have applied its generic jumper bounce to ballZ.
  let x=s.ballX,y=rimHeight,vx=Math.sign(x)*.64,vy=-2;
  let left=Math.min(age,2);
  for(let bounce=0;bounce<=2&&left>0;bounce++){
    const hit=(vy+Math.sqrt(vy*vy+2*gravity*(y-floor)))/gravity;
    const dt=Math.min(hit,left);
    x+=vx*dt;
    y+=dt*(vy-.5*gravity*dt);
    left-=dt;
    if(left>0){
      y=floor;
      vy=(gravity*dt-vy)*restitution;
      vx*=restitution;
    }
  }
  ball.set(x,Math.max(gameBallRadius,y),s.ballY);
}

// The scored ball is already centred at the lip. Only its free descent
// differs from the slow drift towards the inbounder in the simulation.
export function createSlamBall(){
  let dunk:MatchState|undefined,at=-Infinity,sweep=0,side=0;
  const offset=new Vector3(),target=new Vector3(),centre=new Vector3();
  const line=new Vector3(),delta=new Vector3(),rate=new Vector3();
  function reset(){
    dunk=undefined;
    at=-Infinity;
    offset.setScalar(0);rate.setScalar(0);
  }
  function apply(s:MatchState & {finishAge?:number},ball:Vector3,held:boolean,actors:readonly Actor[]|undefined,dt:number){
    const final=s.phase===P.Final;
    // Live may first show the credited make partway through the finish.
    // Check continuity at the score, before the presentation-only tail.
    const tail=final?s.finishAge??0:0;
    if(dunk)dt-=tail;
    if(final&&s.finishAge!==undefined&&(dt<0||dt>=.07)&&Math.abs(s.live-at-Math.min(2,tail))<.0001){
      offset.setScalar(0);rate.setScalar(0);
      dt=1/60;
    }
    if(!(dt>0&&dt<.07)||held||(!final&&s.phase!==P.Inbound)||!s.made||s.stop||s.blocked||s.rimHit){
      reset();
      if(s.phase===P.Dunk&&!s.stop&&!s.blocked&&!s.rimHit)dunk=s;
      return false;
    }
    // Inbound changes the owner, Final keeps the scorer. A rejected dunk
    // can also leave made set, so check the previous finisher's credit.
    if(dunk){
      const p=dunk.players[dunk.owner];
      const scorer=p&&s.players[p.index];
      if(scorer&&s.score[p.team]>dunk.score[p.team]&&scorer.dunks>p.dunks){
        at=s.live-tail;
        sweep=smooth((Math.hypot(scorer.vx,scorer.vy)-.4)/.4);
        side=Math.max(-.1,Math.min(.1,-scorer.vy*.125));
      }
      dunk=undefined;
    }
    const t=s.live-at;
    if(!Number.isFinite(at))return false;
    if(final)finalDrop(ball,s,t);
    if(final?t>=1:(s.playElapsed??0)>0)return false;
    if(t>0&&t<.4){
      const rim=Math.sign(s.ballX)*(.5*s.courtLen-s.rimInset);
      // Carry the last 10 cm downstroke through the net. Release the
      // baseline drift below the cords and match the original fall and
      // speed well before the floor bounce.
      ball.x+=(rim-ball.x)*(1-smooth((t-.15)/.25));
      ball.y-=4.2*t*(1-t/.4)**2;
    }
    if(!actors||t<=10/60)return true;

    // Keep the free-ball guard through a delayed restart. A cutoff by
    // age alone handed the rebound to the pass guard beside the face.
    const owner=s.players[s.owner];
    const reach=final||!owner?Infinity:Math.hypot(owner.x-s.ballX,owner.y-s.ballY);
    let wait=.65-t;
    if(!final&&owner){
      for(const p of s.players)if(p.team===owner.team)wait=Math.max(wait,p.down);
    }

    // An upright inbounder may wait several bounces for a teammate to
    // get up. Once displaced by a full radius, carry the fall past the
    // swinging leg instead of pulling back through it on the rebound.
    const carry=!final&&owner&&!owner.down
      ? smooth((wait-.65)/.5)*smooth(offset.length()/gameBallRadius-1):0;
    target.copy(ball).addScaledVector(offset,Math.exp(-(9-8.25*carry)*dt));
    // A running finish carries the shoulder across the fall faster
    // than the ball can dodge it. Take the baseline side on net exit.
    if(t<.35&&sweep){
      const w=sweep*(1-smooth((t-.25)/.1));
      target.x+=(ball.x+Math.sign(ball.x)*.44-target.x)*w;
      target.z+=(ball.z+side-target.z)*w;
    }
    // A waiting inbounder can plant on the drop line. Pass outside
    // that leg on the way down, leaving room to return to the catch.
    if(reach<.7&&t>.38&&t<.57&&wait<.3){
      const w=smooth((.7-reach)/.25)*smooth((t-.38)/.065)*(1-smooth((t-.47)/.1));
      target.x+=(ball.x+Math.sign(ball.x)*.33-target.x)*w;
      target.z+=(ball.z-target.z)*w;
    }
    for(let i=0;i<actors.length;i++){
      const {frame,b}=actors[i];
      if(!frame)continue;
      const {pose,origin}=frame,u=b.unit;
      // Measure to the nearest point on each limb, with slightly more
      // vertical room so the falling ball starts clearing a knee in time.
      function clear(start:Joint,width:number,end=start,limit=1){
        const base=pose[start].at;
        centre.copy(base).add(origin).multiplyScalar(u);
        if(start!==end){
          line.subVectors(pose[end].at,base).multiplyScalar(u);
          const along=delta.subVectors(target,centre).dot(line)/Math.max(1e-8,line.lengthSq());
          centre.addScaledVector(line,Math.min(limit,clamp(along)));
        }
        const dx=target.x-centre.x,dz=target.z-centre.z,d2=dx*dx+dz*dz;
        const radius=gameBallRadius+u*width;
        const space=radius*radius-.51*(ball.y-centre.y)**2;
        if(space<=d2||d2<1e-9)return;
        const scale=Math.sqrt(space/d2);
        target.x=centre.x+dx*scale;
        target.z=centre.z+dz*scale;
      }
      clear(Joint.Hip,8,Joint.Chest);
      clear(Joint.Chest,9,Joint.Head);
      clear(Joint.RArm,5.9);
      clear(Joint.LArm,5.9);
      for(const thigh of [Joint.RThigh,Joint.LThigh]){
        // Allow for the flared shorts above the knee before the leg swings through.
        if(carry)clear(thigh,5.8+4*carry,thigh+1,.75);
        clear(thigh,5.8,thigh+1);
        clear(thigh+1,4.6,thigh+2,.84);
      }
    }
    // The first bounce can come back through the kicking leg. Yield
    // to a nearby inbounder before the earliest pickup at .66 seconds.
    const pickup=(1-smooth(wait/.1))*smooth((1.68-reach)/.5);
    const fade=final?smooth((t-.84)/.16):pickup;
    target.sub(ball).multiplyScalar(smooth((t-10/60)/.05)*(1-fade));
    // Bound both lateral speed and its change at the edge of a limb.
    target.sub(offset).multiplyScalar(1/dt).clampLength(0,4.7);
    rate.add(target.sub(rate).clampLength(0,(144-96*carry)*dt));
    const room=4*Math.max(0,wait)+Math.max(0,reach-1.2);
    offset.addScaledVector(rate,dt).clampLength(0,Math.min(.57+.3*carry,room));
    ball.add(offset);
    return true;
  }
  return {apply,reset};
}
