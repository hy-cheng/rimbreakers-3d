import type { Vector3 } from 'three';
import { EWebAction as A, PlayPhase as P, WebActionFlags as F, type MatchState, type PlayerState } from '../../../../src/sim/types';
import { mix, smooth, v } from '../../../../src/render/toon/mesh';
import type { Side } from '../../../../src/render/toon/roster';
import { soleHeight } from '../../../../src/render/toon/shoes';

interface Foot {
  at:Vector3; pin:Vector3; pitch:number; rise:number; planted:boolean;
}

// 7484687154820418823, rear F16-43 and profile F77, F155-217, F265.
// Use the action clock so the long approach and the airborne slowdown
// don't stretch either contact. Pins live in court space per actor.
export function createEuroRange(){
  const pin=v(),exit=v();
  let serial=-1, support=0;
  return (s:MatchState,p:PlayerState,hand:Side,across:Vector3,forward:Vector3,
          origin:Vector3,jump:number,init:boolean)=>{
    const t=p.actionPhase;
    if(init||serial!==p.actionSerial)support=0;
    serial=p.actionSerial;
    if(p.actionId!==A.EuroStep||!p.actionSide||p.actionFlags&F.Ultimate||
       s.owner!==p.index||s.stop||s.oop||s.ultimate||s.blocked||
       (s.phase!==P.Carry&&s.phase!==P.Shot)||t<=.12||t>=.92){
      support=0;
      return;
    }
    const ramp=(a:number,b:number)=>smooth((t-a)/(b-a));
    const weight=ramp(.12,.225)*(1-ramp(.835,.92));
    const first=1-ramp(.235,.41),second=ramp(.25,.454)*(1-ramp(.48,.625));
    const drive=ramp(.485,.684),fall=ramp(.795,.91);
    const planted=t>=.225&&t<.313?hand:t>=.456&&t<.58?-hand:0;

    return {
      load(hip:Vector3){
        hip.addScaledVector(across,hand*weight*(8*first-9*second+3*drive));
        return -weight*(7*first+8*second);
      },
      sole(side:Side,f:Foot){
        const shooter=side===hand;
        const stride=shooter?ramp(.225,.445):ramp(.24,.456);
        const sweep=Math.sin(Math.PI*stride);
        const width=shooter?mix(23,9,stride)-5*sweep:mix(10,24,stride)-11*sweep-16*drive;
        const depth=shooter?mix(20,-26,stride)+35*drive-5*fall:
          mix(-24,18,stride)-29*ramp(.456,.623)+8*fall;
        const rise=shooter?9*stride+24*drive-23*fall:
          10*(1-stride)+10*sweep+4*drive;
        const target=v().addScaledVector(across,side*width).addScaledVector(forward,depth);
        if(planted===side){
          if(support!==side)pin.copy(target).add(origin);
          support=side;
          exit.copy(pin).sub(origin);
          target.copy(exit);
        }else if(support===side){
          // Carry the last local sole position off the floor, then fold.
          // Switching straight back to a procedural stride skipped up to
          // 43 cm on the first airborne frame of a fast approach.
          const peel=shooter?ramp(.313,.433):ramp(.58,.65);
          target.lerp(exit,1-peel);
          if(peel===1)support=0;
        }
        const toe=shooter?ramp(.313,.433):ramp(.58,.65);
        const pitch=shooter?.91*toe-.24*drive:.79*(1-stride)+.64*toe;
        f.pitch=mix(f.pitch,pitch,weight);
        f.rise=mix(f.rise,shooter?rise*toe:rise-4*drive*(1-toe),weight);
        f.at.lerp(target,weight);
        f.at.y=soleHeight(f.pitch)+jump+f.rise;
        f.pin.copy(f.at).setY(0).add(origin);
        f.planted=jump<.1&&f.rise<.25;
      },
      tuck(local:Vector3){
        // Sweep around the outside hip, then return to the shared release socket.
        const pocket=ramp(.15,.31)*(1-ramp(.43,.592));
        local.addScaledVector(across,hand*9*pocket).addScaledVector(forward,-13*pocket);
        local.y-=7*pocket;
      },
    };
  };
}
