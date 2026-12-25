import type { CourtCamera } from '../court';
import type { ContactLayers, Pose } from '../cartoonRig';
import type { Point, Arm } from './body';
import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import { clamp } from './ink';

// Split the live hands off the held drawing only for a level, head-on pass.
// The ball stays on its free flight until the simulator awards possession.
const reachLayers=new WeakMap<Pose,{pose:Pose;contact:ContactLayers}>();
export function valReach(cam:CourtCamera,p:PlayerState,s:MatchState,a:Pose|undefined,joint:(a:Pose,x:number,y:number)=>Point,balance:(arm:Arm,x:number,y:number,wx:number,wy:number,r:number)=>void){
  if (p.id!=='val_kovacs') return;
  if (!a || !a.illustrated || s.phase !== PlayPhase.Pass || !observe(cam,p,s,a)) {
    approach.delete(cam);
    return;
  }
  const remaining=(s.playDuration??0)-(s.playElapsed??0);
  const x=cam.project(s.ballX,s.ballY,s.ballZ);
  const target=Math.max(4,Math.min(13,(x.x-a.x)/a.scale*a.dir));
  const h=Math.max(a.view==='back'?-51:-55,Math.min(-49,(x.y-a.y)/a.scale));
  const u=Math.min(1,Math.max(0,(.17-remaining)/.104)),w=u*u*(3-2*u);
  let layer=reachLayers.get(a);
  if (!layer) {
    layer = { pose: { ...a, density: 0, sprite: undefined, outletArms: true }, contact: {} };
    reachLayers.set(a,layer);
  }
  const b=layer.pose;
  b.x=a.x;b.y=a.y;b.scale=a.scale;
  const mix=(x:number,y:number)=>x+w*(y-x)
  for(const key of ['front','rear'] as const){
    const sign=key==='front'?-1:1,arm=a[key], [sx,sy]=joint(a,sign*8.6,-22);
    const wx=target+sign*8.6,wy=h+(sign>0?(a.view==='back'?2:-1):2);
    const l: Arm = [
      mix(arm[0],sign<0 ? -15 : 9), mix(arm[1],sign<0 ? -47 : -44),
      mix(arm[2],wx), mix(arm[3],wy), 'open', mix(arm[5],-.3*sign),
    ];
    // Let the trailing wrist swing underneath the elbow in the rear view.
    if(sign>0&&a.view==='back'){
      const tuck=clamp((.146-remaining)/.108), pulse=Math.sin(Math.PI*tuck);
      l[0]=mix(arm[0],5+12*(1-tuck));l[1]=mix(arm[1],-49-3*pulse);
      l[3]+=9*pulse;
    }
    if (sign>0 && a.view==='side') l[0]=Math.min(l[0],l[2]-7*w);
    balance(l,sx,sy,l[2],l[3],17);
    b[key]=l;
  }
  return {...layer,wristMoved:true}
}

interface Approach {
  mode: ReturnType<CourtCamera['getCameraMode']>;
  live: number; serial: number; passer: number; receiver: number; count: number; seen: number;
}
const approach = new WeakMap<CourtCamera,Approach>();
function observe(cam:CourtCamera,p:PlayerState,s:MatchState,a:Pose) {
  const prev = approach.get(cam), mode = cam.getCameraMode();
  const from = s.players[s.owner], remaining = (s.playDuration??0)-(s.playElapsed??0);
  if (!from || p.actionId!==EWebAction.CatchBall || a.action!=='catch' ||
      (a.view!=='back' && a.view!=='side') || p.actionPartner!==s.owner ||
      p.team!==s.team || from.team!==s.team || p.index===s.owner || s.ultimate || s.oop ||
      s.blocked || p.down || p.stun || p.air || p.z || p.crossAge || s.ballZ<1.25 || s.ballZ>1.45 ||
      remaining<=0 || remaining>.18 || Math.hypot(p.x-s.ballX,p.y-s.ballY)>2.2 ||
      Math.abs(p.faceX)<.85 || Math.hypot(p.vx,p.vy)>2.3 ||
      (from.x-p.x)*p.faceX+(from.y-p.y)*p.faceY < 4 ||
      Math.abs((from.x-p.x)*p.faceY-(from.y-p.y)*p.faceX)>1.25) return false;
  const active = prev && prev.mode===mode && prev.serial===p.actionSerial &&
    prev.passer===s.owner && prev.receiver===p.index && s.live>=prev.live && s.live-prev.live<.09;
  if (!active && remaining<.075) return false;
  approach.set(cam,{mode,live:s.live,serial:p.actionSerial,passer:s.owner,receiver:p.index,
    count:active?prev.count+Number(prev.live!==s.live):1,seen:active?prev.seen:s.live});
  return true;
}
// A skipped reach, camera cut or changed partner uses the regular catch.
export function arrival(cam:CourtCamera,prev:MatchState,s:MatchState,p:PlayerState) {
  const t=approach.get(cam);
  if(!t || t.mode!==cam.getCameraMode() || t.live!==prev.live || t.count<2 ||
     t.serial!==p.actionSerial || t.receiver!==s.owner || t.passer!==prev.owner ||
     p.actionId!==EWebAction.CatchBall || p.actionPartner!==t.passer || s.live-prev.live>.09 ||
     s.ultimate || s.blocked || s.oop || p.air || p.z || s.live-t.seen>.21) return;
  return {point:[prev.ballX,prev.ballY,prev.ballZ] as [number,number,number],mode:t.mode,serial:t.serial};
}

// Leave the far elbow room to fold as the second hand cups the ball.
export function cradle(a:Pose) {
 const fore=a.front,far=a.rear;
 fore[0]=Math.min(fore[0],fore[2]-11);
 fore[1]-=4*clamp((3-fore[2])/8);
 const w=clamp((26-far[2])/10);
 far[0]+=(far[2]-10-far[0])*w;
 far[1]+=(-49-far[1])*w;
 far[3]+=6*clamp((23-far[2])/9);
}

