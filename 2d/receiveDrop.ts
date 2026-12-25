import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { Motion, Pose } from '../cartoonRig';
import type { Arm, Joint, Balance } from './body';
import { bindGrip } from './ball';
import { clamp } from './ink';

interface ReceiveDrop {
  index: number; id: string; serial: number; at: number; z: number;
  dir: number; go?: number; loop?: number; age?: number;
  src?: Pose; copy?: Pose; contact?: Motion['contact']; draw?: Motion;
}
const drops = new WeakMap<CourtCamera, ReceiveDrop>();

// Repeated draws of a cloned record must not send the edited ball through
// prepareSignal a second time. Discard interrupted catches before preparing.
export function repeatDrop(cam: CourtCamera,p: PlayerState,s: MatchState) {
  const old = drops.get(cam);
  if (!old) return;
  if (old.index !== s.owner || s.players[s.owner]?.id !== old.id ||
      cam.getCameraMode() !== '2k' || s.phase !== PlayPhase.Carry || s.freeze ||
      s.paused || s.blocked || s.oop || s.ultimate || s.live < old.at || s.live-old.at > .08) {
    drops.delete(cam);
    return;
  }
  if (old.index !== p.index) return;
  if (p.stun || p.down || p.z || p.crossAge || p.air || p.hold || p.lay ||
      (p.actionId !== EWebAction.CatchBall && p.actionId !== EWebAction.Dribble)) {
    drops.delete(cam);
    return;
  }
  if (old.at !== s.live || !old.draw) return;
  const q = old.draw.pose;
  if (p.actionId !== EWebAction.Dribble || p.actionSerial !== old.loop ||
      p.actionAge !== old.age || s.ballZ !== old.z || !q || q.ballX == null || q.ballY == null) {
    drops.delete(cam);
    return;
  }
  bindGrip(cam,p,q,[q.ballX,q.ballY]);
  return old.draw;
}

export function crossReceive(cam: CourtCamera,p: PlayerState,s: MatchState,m: Motion,joint: Joint,balance: Balance) {
  if (p.index !== s.owner) return;
  const old = drops.get(cam), a = m.pose;
  drops.delete(cam);
  if (cam.getCameraMode() !== '2k' || s.phase !== PlayPhase.Carry || !a?.illustrated ||
      a.view !== 'back' || p.z || p.down || p.stun || p.air || s.freeze || s.paused ||
      s.ultimate || s.oop || s.blocked || p.hold || p.lay || p.crossAge ||
      a.ballX == null || a.ballY == null) return;
  if (p.actionId === EWebAction.CatchBall && a.action === 'catch' && a.ballHand === 'both' &&
      a.ballX > 23 && a.ballX < 34 && p.actionAge > .29 && s.ballZ < 1 &&
      p.pose === 'Pass_Chest' && s.players[p.actionPartner]?.team === p.team) {
    drops.set(cam,{index:p.index,id:p.id,serial:p.actionSerial,at:s.live,z:s.ballZ,dir:a.dir});
    return;
  }
  if (!old || old.index !== p.index || old.id !== p.id || p.actionId !== EWebAction.Dribble ||
      a.action !== 'dribble' || a.dir === old.dir || s.live < old.at || s.live-old.at > .08 ||
      a.ballX < 21 || a.ballX > 35 || (old.loop === p.actionSerial && p.actionAge < (old.age ?? 0))) return;
  const delta = (p.actionSerial-old.serial)&65535;
  if (old.go === undefined) {
    if (delta !== 1 || s.ballZ >= old.z || s.ballZ > .76 || Math.hypot(p.vx,p.vy) < 2) return;
    old.go = s.live;
  }
  if ((delta !== 1 && delta !== 2) || s.live-old.go > .31 ||
      (delta === 2 && s.ballZ >= .76 && old.src !== a)) return;

  // Cross at the simulated bounce and recover the native pocket on the rise.
  const f = clamp((s.ballZ-.14)/.62);
  const u = .5+(delta === 2 ? .5 : -.5)*f;
  const x = -27+(a.ballX+27)*u, y = a.ballY;
  const arm = (side: -1|1): Arm => {
    const b: Arm = [...(side === -1 ? a.front : a.rear)];
    const [sx,sy] = joint(a,side*8.6,-22);
    const w = clamp(u*(side === -1 ? 1.4 : 1.27));
    const target = side === -1 ? [-23,-44,-23,-39] : [2,-45,-15,-39];
    for (const k of [0,1,2,3] as const) b[k] = target[k]+(b[k]-target[k])*w;
    balance(b,sx,sy,b[2],b[3],17);
    return b;
  };
  if (old.src !== a || !old.copy) { old.src = a; old.copy = {...a}; }
  const q = old.copy;
  Object.assign(q,{x:a.x,y:a.y,scale:a.scale,front:arm(-1),rear:arm(1),ballX:x,ballY:y,
    receiveSwing:u,transfer:true,outletArms:true,postDepth:Math.abs(x)<22 ? 'behind' : a.postDepth});
  bindGrip(cam,p,q,[x,y]);
  old.contact ??= {};
  old.at=s.live;
  old.z=s.ballZ;
  old.age=p.actionAge;
  old.loop=p.actionSerial;
  drops.set(cam,old);
  return old.draw = {...m,pose:q,contact:old.contact,wristMoved:true};
}
