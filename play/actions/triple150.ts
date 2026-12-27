import type { Quaternion, Vector3 } from 'three';
import { EWebAction as A, WebActionFlags as F, type PlayerState } from '../../../../src/sim/types';
import { smooth, v } from '../../../../src/render/toon/mesh';

// tt-7658221297922575634, 30 Hz. F24–30, F88–90 and F130–132
// share a low outside pocket. Never replay the tutorial's reset catches.
export function createTriple150(){
  let previous=-1,branch=-1;
  return (p:PlayerState,next:{action:number,until:number}|undefined,both:boolean,eligible:boolean,init:boolean)=>{
    const a=p.actionId;
    const interrupted=!eligible||!!(p.actionFlags&(F.ContactActive|F.ReleasePassed));
    if(init||interrupted)previous=branch=-1;
    if(interrupted)return;
    if(a!==previous){
      branch=previous>=A.TT_Hold&&previous<=A.TT_Go_R?a:-1;
      previous=a;
    }
    // Playable input has no lookahead. Only follow a confirmed branch.
    const shot=branch===A.ShotGather&&p.shotCue!==0&&!p.lay;
    if(both&&(shot||branch===A.PassChest)){
      const u=smooth(p.actionAge/(shot?.24:.061));
      if(u===1)return;
      return {
        drop:(shot?1.35:.65)*(1-u),
        pocket(local:Vector3,centre:Vector3,chest:Quaternion,hand:number,_prePass:number,previous:Vector3){
          // F35–39 is a single lift. Keep the low socket through the
          // initial square, then hand the release back to the jump track.
          if(shot){
            const target=v(hand*(10-4*u),-10+8*u,17+2*u).applyQuaternion(chest).add(centre);
            local.lerp(target,1-u);
            local.y=Math.min(local.y,previous.y+1.6);
          }
          // Start the unplanned F90–97 pass from the last fitted palm.
          // Keep the final extension and release at their original ticks.
          local.lerp(previous,(shot?.72:.58)*(1-smooth(p.actionAge/(shot?.12:.034))));
        },
      };
    }
    return preparation(p,next,both);
  };
}

function preparation(p:PlayerState,next:{action:number,until:number}|undefined,both:boolean){
  const a=p.actionId,t=p.actionPhase;
  if(a<A.TT_Hold||a>A.TT_Go_R)return;
  const go=a===A.TT_Go_L||a===A.TT_Go_R;
  const jab=a===A.TT_Jab_L||a===A.TT_Jab_R;
  const pump=a===A.TT_Pump;
  // F132–138 unweights the
  // trailing foot as the lead knee takes the load, before the first push.
  const step=go?smooth((t-.12)/.43):jab?smooth((t-.14)/.27)*(1-smooth((t-.51)/.31)):0;
  const push=go?smooth((t-.43)/.36):0;
  const show=pump?smooth((t-.12)/.32)*(1-smooth((t-.48)/.52)):0;
  const gather=next?.action===A.ShotGather?smooth((.16-next.until)/.15):0;
  const dish=next?.action===A.PassChest?smooth((.21-next.until)/.2):0;
  const rise=Math.max(show,gather,dish);
  return {
    drop:(1.65+1.35*step)*(1-rise)*(1-push),
    pocket(local:Vector3,centre:Vector3,chest:Quaternion,hand:number,prePass:number){
      // F34–42 and F90–96 bring the ball across the ribs before lift.
      // Yield to the actual pass extension, shot gather or one-hand bounce.
      if(!both)return;
      const x=11.8+(jab?-1.3:1.3)*step-5.6*rise;
      const y=-9.2-1.8*step+24*show*(1-gather)+10*gather+4*dish;
      const z=15.4+2*step+4*rise;
      const peel=go?smooth(t/.31):0;
      local.lerp(v(hand*x,y,z).applyQuaternion(chest).add(centre),(1-prePass)*(1-peel));
    },
  };
}

// The rig's +X is the athlete's left. Action side is signed oppositely.
// Work in pose units only. The ordinary solver still pins each landing.
export function createThreatStride(){
  const jabStart=v(),jabHip=v(),stance=[v(),v()];
  let jabSide=0,jabLoad=0;
  let previous=-1,exit=-1,loaded=0,driveSide=0,elapsed=0;
  return (p:PlayerState,hand:number,dir:(x:number,y:number,z:number)=>Vector3,
          hip:Vector3,dt:number,load:(drop:number,pitch:number,blend?:number)=>void,
          init:boolean,eligible:boolean,origin=v())=>{
    const a=p.actionId,t=p.actionPhase;
    // The returning ball sets ContactActive during a live dribble. Its
    // hand contact cannot cancel the lower body's first push off the jab.
    const firstBounce=a===A.Dribble&&driveSide!==0;
    const cancel=firstBounce?F.ReleasePassed:F.ContactActive|F.ReleasePassed;
    const interrupted=!eligible||!!(p.actionFlags&cancel);
    if(init||interrupted){
      previous=exit=-1;
      jabSide=driveSide=0;
      loaded=0;
    }
    if(interrupted)return;
    if(a!==previous){
      if(previous!==A.TT_Jab_L&&previous!==A.TT_Jab_R)jabSide=0;
      elapsed=0;
      if(previous!==A.TT_Go_L&&previous!==A.TT_Go_R)driveSide=0;
      exit=previous>=A.TT_Hold&&previous<=A.TT_Go_R?a:-1;
      previous=a;
    }
    else elapsed+=dt;
    // The first low bounce straddles two dribble serials. Carry the
    // swinging shoe through that seam, yielding instantly to a new action.
    if(exit===A.Dribble&&driveSide&&elapsed<.201){
      const stride=smooth((elapsed+.015)/.17),push=smooth((elapsed-.075)/.11);
      const blend=1-smooth((elapsed-.071)/.13);
      hip.addScaledVector(dir(driveSide*(5-3*stride),0,3+4*stride),blend);
      load((4-2*push)*blend,(.18-.05*push)*blend);
      return (side:number,goal:Vector3,lift:number)=>{
        if(side===driveSide){
          goal.lerp(dir(side*10,0,16-24*stride),blend);
          return lift*(1-blend);
        }
        goal.lerp(dir(side*9,0,-13+26*stride),blend);
        return lift*(1-blend)+66*stride*(1-stride)*blend;
      };
    }
    const jab=a===A.TT_Jab_L||a===A.TT_Jab_R;
    const go=a===A.TT_Go_L||a===A.TT_Go_R;
    const shot=exit===A.ShotGather&&p.shotCue!==0&&!p.lay;
    const pass=exit===A.PassChest;
    const pump=a===A.TT_Pump;
    if(a!==A.TT_Hold&&!jab&&!go&&!pump&&!shot&&!pass)return;
    const lead=jab||go?-p.actionSide:hand;
    const arc=(x:number)=>4*x*(1-x);
    // F122-132. Open once on receipt, even if the read loops.
    if(a===A.TT_Hold){
      loaded=Math.max(loaded,smooth(p.actionAge/.16));
      if(loaded===1)return;
      return (side:number,goal:Vector3,lift:number)=>{
        if(side!==lead)return lift;
        goal.lerp(dir(side*29,0,12),loaded);
        return 5*arc(loaded);
      };
    }
    loaded=1;
    if(jab){
      const out=smooth((t-.045)/.33),back=smooth((t-.54)/.38);
      const reach=out-back,weight=smooth((t-.16)/.32)-smooth((t-.55)/.31);
      hip.add(dir(lead*(11*weight-3*arc(out)),0,7*weight));
      jabSide=lead;
      jabLoad=reach;
      jabHip.copy(hip);
      load(7*reach,.12*weight);
      return (side:number,goal:Vector3,lift:number,at:Vector3)=>{
        if(side!==lead)return lift;
        // Start and recover at the actual stance, even after a wide catch.
        if(!elapsed)jabStart.copy(at).setY(0);
        goal.copy(jabStart).lerp(dir(side*39,0,23),reach);
        return 7*arc(out)+6*arc(back);
      };
    }
    // A shot can interrupt the widest part of a jab. Bring the free
    // foot in first and carry the loaded hip through the gather.
    if(shot&&jabSide&&jabLoad>.2&&elapsed<.21){
      const u=smooth(elapsed/.20);
      hip.lerp(jabHip,1-u);
      load(10.6*jabLoad*(1-u),.12*jabLoad*(1-u),smooth((elapsed-.085)/.125));
      return (side:number,goal:Vector3,_lift:number,at:Vector3)=>{
        const start=stance[side===1?1:0];
        if(!elapsed)start.copy(at).setY(0);
        const step=smooth((elapsed-(side===jabSide?0:.10))/.12);
        goal.copy(start).lerp(dir(side*9,0,side*3),step);
        return 4*arc(step);
      };
    }
    if(go){
      driveSide=lead;
      // F135-141 fold the back knee and land behind the loaded hip.
      // Leave the long split for the first bounce after the rip.
      const sweep=smooth(t/.53),stride=smooth((t-.445)/.525);
      hip.add(dir(lead*5*sweep,0,3*sweep));
      load((4+4.25*stride)*sweep,.17*sweep);
      return (side:number,goal:Vector3,_lift:number,at:Vector3)=>{
        // Each shoe leaves the actual jab. Keep the loaded foot still
        // until the other one has collected under the turning hip.
        const start=stance[side===1?1:0];
        if(!elapsed)start.copy(at).add(origin);
        goal.copy(start).sub(origin).setY(0);
        if(side===lead){
          goal.lerp(dir(side*10,0,16),stride);
          return 4.6*arc(stride);
        }
        goal.lerp(dir(side*9,0,-13),sweep);
        return 7*arc(sweep);
      };
    }
    if(pass&&driveSide){
      const step=smooth(p.actionAge/.069);
      return (side:number,goal:Vector3)=>{
        goal.copy(dir(side*12,0,side===driveSide?9+12*step:-18));
        return side===driveSide?5*arc(step):0;
      };
    }
    // Square under the shot. The pass has just four live frames to step.
    const step=pass?smooth(p.actionAge/.069):pump?smooth(t/.34):smooth(p.actionAge/.13);
    const reset=pump?smooth((t-.60)/.37):0;
    return (side:number,goal:Vector3,lift:number)=>{
      if(side!==(pass?-lead:lead))return lift;
      goal.lerp(dir(side*(pass?14:8),0,pass?18:4),step-reset);
      return 5*(arc(step)+arc(reset));
    };
  };
}
