import type { Vector3 } from 'three';
import { PlayPhase as P, type MatchState, type PlayerState } from '../../../sim/types';
import { hasOrbitalThree, orbitalShot } from '../../abilities';
import { armJoint, clamp, smooth, v } from '../../toon/mesh';
import { grip, type Pose } from '../../toon/rig';
import { sides, type Body } from '../../toon/roster';
import { riseTrack } from '../rise';

type Frame={pose:Pose;origin:Vector3;ball:Vector3;contact:boolean;guided:boolean};

export function createOrbital(b:Body){
  const orbitalRise=riseTrack(b),releaseOffset=v(),unit=b.unit;
  return function apply(s:MatchState,p:PlayerState,frame:Frame,face:number,r:number,init:boolean){
    const {origin}=frame;
    // Keep the shot keys on the simulation clock, including any retreat before lift.
    const orbitalTell=s.phase===P.Tell&&hasOrbitalThree(p.ultName);
    const apex=s.playApex??0;
    if(init)releaseOffset.set(0,0,0);
    if(p.index===s.owner&&!s.stop&&!s.blocked&&!s.rimHit&&(orbitalTell||(orbitalShot(s)&&apex>0))){
      const t=s.playElapsed??0,start=s.playTakeoff??0;
      const age=t-apex,held=orbitalTell||age<=0;
      const load=t-(s.playDuration??0);
      const weight=orbitalTell?smooth((load+.56)/.34):1-smooth((age-.31)/.35);
      const clock=orbitalTell?22+load*20:age<=0?22+12*clamp((t-start)/Math.max(.01,apex-start)):34+age*60;
      if(weight>0){
        const center=frame.ball.clone().sub(origin);
        // A short backwards hop carries the feet over the optional arc correction.
        const hop=!orbitalTell&&t<start?.105*Math.sin(Math.PI*t/start):0;
        // Finish the finger roll for the first slow-motion frames after release.
        orbitalRise(frame.pose,clock,weight,face,p.actionSide<0?1:-1,(p.z+hop)/unit,center,held||age<.012?1:0,r);
        if(orbitalTell&&weight<1){
          // The blended wrist and ball both move during the pickup.
          for(const side of sides){
            const j=armJoint(side),w=frame.pose[j+2];
            grip(frame.pose,j,w.at,v(0,-1).applyQuaternion(w.rotation),v(0,0,1).applyQuaternion(w.rotation),
              .13,.94,{center,radius:r});
          }
        }
        if(held){
          frame.contact=true;
          frame.ball.copy(center).add(origin);
          releaseOffset.copy(frame.ball).sub(v(s.ballX,s.ballZ,s.ballY).multiplyScalar(1/unit));
        }else if(age<.25){
          // Fade the body-specific socket offset into the unmodified flight.
          frame.contact=false;
          frame.guided=true;
          frame.ball.set(s.ballX,s.ballZ,s.ballY).multiplyScalar(1/unit)
            .addScaledVector(releaseOffset,1-smooth(age/.25));
        }
      }
    }
  };
}
