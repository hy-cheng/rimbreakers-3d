import type { CourtCamera } from '../../court';
import { EWebAction as Action, PlayPhase, type MatchState, type PlayerState } from '../../../sim/types';
import { ease as ramp } from '../easing';
import { bodyView, dribblePlane } from '../playerProjection';
import { skillForm } from '../skillForm';
import type { JointPose } from '../poseBlend';

export type Entry = { live:number; owner:number; mode:string; x:number; y:number };
type Pocket = {
  live:number; mode:string; id:string; owner:number; serial:number; action:Action;
  x:number; y:number; side:number; entry?:number;
};
const pockets = new WeakMap<CourtCamera, Pocket>();
const returns = new WeakMap<PlayerState, number>();

// The last live palm comes down on top of the rebound. Roll it around
// the near edge as the other hand closes, then yield to the shot grip.
export function receiveRetreat(a:JointPose, p:PlayerState, x:number, y:number, r:number, from?:JointPose) {
  if (p.actionSpan<1 || p.actionAge>=.116 || !p.hold || p.lay) return;
  const seal=ramp((p.actionAge+.009)/.125);
  const side=x<0?-1:1;
  const wrist=side===1?a.rear:a.front;
  const guide=side===1?a.front:a.rear;
  const incoming=-1.77+1.15*ramp((15-Math.abs(x))/11);
  const angle=incoming+(.52-incoming)*seal;
  // A final bounce beneath the middle of the stance is still coming up
  // to the wide hand. Let the fingertips arrive before the heel of the palm.
  const approach=(1-ramp(p.actionAge/.055))*ramp((11-Math.abs(x))/8)*ramp((y+36)/9);
  const low=ramp((y+28)/9);
  const wx=x+(Math.cos(angle)*.97+(.53+.35*low)*approach)*side*r;
  const wy=y+(Math.sin(angle)*.97-(.48+1.08*low)*approach)*r;
  // A mirrored base pose may still contain the hand from the preceding
  // dribble. It cannot be the guard when it is already on the ball side.
  const prior=from && from.dir===a.dir ? side===1?from.front:from.rear : undefined;
  const original=prior && side*prior[2]<-5 && side*prior[2]>-20 ? prior : undefined;
  const tx=original?.[2] ?? -side*12, ty=original?.[3] ?? a.hip-5;
  wrist[0]+=(wx-wrist[2])*.5;
  wrist[1]+=(wy-wrist[3])*.5;
  wrist[2]=wx;
  wrist[3]=wy;
  guide[0]+=((original?.[0] ?? guide[0]+.5*(tx-guide[2]))-guide[0])*(1-seal);
  guide[1]+=((original?.[1] ?? guide[1]+.5*(ty-guide[3]))-guide[1])*(1-seal);
  guide[2]+=(tx-guide[2])*(1-seal);
  guide[3]+=(ty-guide[3])*(1-seal);
}

export function hesitationBeat(p:PlayerState) {
  if (p.actionId===Action.Hesitation) return p.actionPhase;
  if (p.actionId===Action.Dribble && p.crossAge && returns.get(p)===p.actionSerial) return 1;
}

// A second rebound completes at about 1.44 s on the running cross clock.
export function hesitationRelease(p:PlayerState) {
  return p.actionId===Action.Dribble ? ramp((p.crossAge-1.29)/.15) : 0;
}

export function hesitationSide(cam:CourtCamera, p:PlayerState, s:MatchState, fallback:number) {
  const q=pockets.get(cam);
  if (!q || q.action!==Action.Hesitation || p.index!==q.owner || q.id!==p.id ||
      Math.abs(q.x)<5 || q.mode!==cam.getCameraMode() || s.live<q.live || s.live-q.live>.10 ||
      (p.actionSerial!==q.serial && !hesitationExit(cam,p,s))) return fallback;
  const lens=cam.lens.matrixWorld.elements;
  const across=lens[0]*p.faceX+lens[2]*p.faceY;
  return Math.sign(q.x)*(Math.abs(across)<.18?(p.team?-1:1):Math.sign(across));
}

// A carry can keep crossAge running for a second regular bounce after
// Hesitation. A new action, hand change or replay cut ends that exception.
export function hesitationExit(cam:CourtCamera, p:PlayerState, s:MatchState) {
  if (p.actionId!==Action.Dribble || !p.crossAge || p.crossAge>1.53 || p.hold ||
      p.air || p.lay || p.down || p.stun || s.owner!==p.index || s.phase!==PlayPhase.Carry ||
      s.ultimate || s.stop || s.blocked || s.oop) return;
  const old=pockets.get(cam);
  if (!old || old.action!==Action.Hesitation || old.id!==p.id || old.owner!==p.index ||
      old.mode!==cam.getCameraMode() || old.side!==p.actionSide || s.live<old.live || s.live-old.live>.1) return;
  const count=(p.actionSerial-old.serial)&65535;
  if (count===1 || count===2) return old;
}

function pocket(cam:CourtCamera, s:MatchState, p:PlayerState, prior:Entry|undefined,
    size:number, dir:number, fallback:number) {
  const last=pockets.get(cam), mode=cam.getCameraMode();
  if (last && last.mode===mode && last.id===p.id && last.owner===p.index &&
      last.action===p.actionId && last.serial===p.actionSerial &&
      s.live>=last.live && s.live-last.live<.1) {
    last.live=s.live;
    return last;
  }
  // The last painted dribble can disagree with the simulation's raw ball
  // center in a rear view. Capture that actual side once for the new move.
  let x=fallback*dir, y=-40, entry:number|undefined;
  if (prior && prior.owner===p.index && prior.mode===mode &&
      s.live>prior.live && s.live-prior.live<.085 && p.actionAge<.23) {
    const root=cam.project(p.x,p.y,p.z), scale=root.scale*size;
    entry=prior.live;
    x=Math.max(-31,Math.min(31,(prior.x-root.x)/scale));
    y=Math.max(-50,Math.min(-15,(prior.y-root.y)/scale));
  }
  const state={live:s.live,mode,id:p.id,owner:p.index,action:p.actionId,
    serial:p.actionSerial,x,y,side:p.actionSide,entry};
  pockets.set(cam,state);
  return state;
}

export function hesitate(cam:CourtCamera, s:MatchState, p:PlayerState, prior:Entry|undefined,
    size:number, radius:number, dir:number, fallback:number, view:JointPose['view']) {
  const tail=hesitationExit(cam,p,s);
  if (!tail && p.actionId!==Action.Hesitation) return;
  const q=tail ?? pocket(cam,s,p,prior,size,dir,fallback*24);
  if (tail) returns.set(p,p.actionSerial);
  q.live=s.live;
  const t=tail?1:p.actionPhase;
  const hand=Math.abs(q.x)>5?Math.sign(q.x)*dir:fallback;
  const depth=view==='back';
  const width=depth?19:view==='side'?31:28;
  const high=Math.min(1,Math.max(0,(s.ballZ-.12)/.9));
  // The ball stays outside the thigh. Only the torso sells the pickup.
  // Rise with a high incoming pocket, keep a low entry down near the floor.
  const hang=ramp(t/.32)*(1-ramp((t-.51)/.3));
  const travel=ramp(t/(.13+.16*ramp((high-.25)/.5))), release=ramp((t-.60)/.28);
  const target=width-3*hang+(depth?2:3)*release;
  const bias=tail?ramp((p.crossAge-.67)/.44):0;
  const hold=target+(width-target)*bias;
  // In a rear view the outside hand overlaps the shoe in projection.
  // Direct the low part of the bounce just beyond the toe silhouette.
  const reach=hold+Math.max(0,23+radius-hold)*(1-ramp((high-.10)/.55));
  const x=q.x*dir*(1-travel)+hand*reach*travel;
  const targetY=-radius-high*(32+5*hang);
  // A rear-view dribble projects higher as the ball comes toward us.
  // Carry that depth through the start of a low bounce. The live clock
  // advances evenly here while the move clock can skip ahead on entry.
  const low=ramp((high-.04)/.09)*(1-ramp((high-.26)/.35));
  const blend=q.entry!==undefined && !tail ? low*(1-ramp((s.live-q.entry)/.081)) : 0;
  const y=targetY+Math.min(0,q.y-targetY)*blend;
  // The ordinary dribble is already rising when the handle clock expires.
  // Bring the ball onto its projected plane during the last few drawings.
  const exit=tail ? hesitationRelease(p)*ramp((high-.05)/.46) : 0;
  const body=exit && bodyView(cam,p,dir,size,0);
  if (body) {
    const lane=((s.ballY-p.y)*p.faceX-(s.ballX-p.x)*p.faceY)/.36;
    const plane=dribblePlane(body,Math.max(-1,Math.min(1,lane)),high);
    const tier=skillForm(p).handle;
    const finish=-radius-high*(tier===0?42:tier===2?26:32)+plane.ground*(1-high);
    const meet=exit*ramp((plane.x*hand-3)/5);
    return {x:x+(plane.x-x)*meet, y:y+(finish-y)*meet, behind:false};
  }
  return {x,y,behind:false};
}

export function retreatPocket(cam:CourtCamera, s:MatchState, p:PlayerState, prior:Entry|undefined,
    size:number, dir:number, radius:number, depth:number) {
  const t=p.actionAge;
  const q=pocket(cam,s,p,prior,size,dir,18);
  // Rebound beside the outside hip, take it in with two hands and carry
  // it across the retreat hop. The ball rises to the set point after braking.
  const catchUp=ramp(t/.115), rise=1-Math.max(0,1-t/.115)**2, turn=ramp((t-.13)/.34);
  const sweep=ramp((t-.52)/.31);
  const hand=Math.abs(q.x)>6?Math.sign(q.x)*dir:1;
  const square=ramp((Math.abs(depth)-.14)/.65);
  const x=hand*(19-8*square)*(1-turn)+(16-6*square)*turn;
  const y=-35-radius-5*ramp((t-.13)/.18)+3*ramp((t-.36)/.16);
  const firstX=q.x*dir, firstY=Math.min(-19,q.y-4);
  return {x:firstX+(x-firstX)*catchUp+(17-x)*sweep,
    y:firstY+(y-firstY)*rise+(-88-y)*sweep};
}
