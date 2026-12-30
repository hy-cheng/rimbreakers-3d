import type { Vector3 } from 'three';
import { EWebAction as A, WebActionFlags as F, type PlayerState } from '../../../../src/sim/types';
import { Joint, smooth, v } from '../../../../src/render/toon/mesh';
import type { Pose } from '../../../../src/render/toon/rig';

const neutral = {
  active:false, lift:0, sink:0, turn:0, twist:0, pitch:0, roll:0,
  socket(_pose:Pose, _local:Vector3, _hand:number, _radius:number, _holding:boolean) {},
};

// Quick turnaround, source 7296854232328686891 frames 84-132. The sim
// already turns the player through half a circle. Load against that turn,
// then let the shooting shoulder come through as both feet leave the floor.
export function postHook(p:PlayerState,carry=false):typeof neutral {
  // Post.Hook can retain the preceding backdown's signature bit. It
  // uses the post clock even when a human sees a layup meter.
  const postCarry=carry&&!p.lay&&!p.hold&&!(p.actionFlags&F.ReleasePassed);
  const skyhook=(p.actionFlags&F.Ultimate)&&p.ultName==='Skyhook';
  if(p.actionId!==A.HookShot || (!skyhook&&((p.actionFlags&F.Ultimate)||((p.actionFlags&F.Signature)&&!postCarry))) ||
     Math.abs(p.actionSpan-.74)>.017) return neutral;
  const t=p.actionAge;
  const beat=(start:number,end:number)=>smooth((t-start)/(end-start));
  const fold=beat(0,.18)-beat(.19,.325);
  const tall=beat(.2,.425)-beat(.56,.724);
  const land=beat(.555,.643)-beat(.643,.74);
  // The ordinary post shot has no simulation altitude. Arc in metres,
  // peaking just before the .46 s release and touching down on both feet.
  const air=(t-.447)/.172;
  const lift=Math.max(0,.342*(1-air*air)-p.z);
  return {
    active:true, lift, sink:6.4*fold+3.7*land,
    turn:-.23*fold-.17*tall, twist:.32*fold-.025*tall,
    pitch:.19*fold+.075*tall+.075*land, roll:-.10*fold+.08*tall,
    socket(pose,local,hand,radius,holding) {
      if(!holding)return;
      const chest=pose[Joint.Chest];
      const sweep=beat(.102,.32), rise=beat(.148,.366), snap=beat(.275,.4);
      // F96 low outside hip, F103 beside the ear, F110 above the shoulder.
      const target=v(hand*(7+11*sweep-5.5*snap),-12-2*fold+36*rise+11*snap,
        14+.46*radius-2*rise-1.8*snap).applyQuaternion(chest.rotation).add(chest.at);
      local.lerp(target,beat(0,.103));
    },
  };
}
