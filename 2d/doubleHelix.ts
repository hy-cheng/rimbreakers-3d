import { ballScale } from './ballSize';
﻿import { smoothStep as ramp } from './easing';
import { PlayPhase, type MatchState } from '../../sim/types';
import type { CourtCamera, ProjectedPoint } from '../court';
import type { JointPose } from './poseBlend';
import type { Arm, Leg } from './body';
import { elbow } from './dunks/mechanics.mjs';
import { hasDoubleHelix } from '../abilities';

// UL_Luana_v1 marks in design/ABILITIES_V2.json are over the whole move.
// Shot begins three quarters of a second into that clock.
const release = 62/30;
const time = (s:MatchState) => (s.playElapsed ?? 0) + (s.phase===PlayPhase.Tell ? 0 : .75);
const mix = (x:number,y:number,u:number) => x + (y-x)*u;
// Keep enough constant angular speed in the middle to show each profile
// even when a full turn occupies only nine cached drawings.
function spin(t:number,start:number,end:number) {
  const u=Math.max(0,Math.min(1,(t-start)/(end-start)));
  return mix(u,ramp(start,end,t),.22);
}
const turn = (t:number) => 2*Math.PI*(spin(t,.30,28/30)+spin(t,1,1.60));

export function isHelix(s:MatchState) {
  return hasDoubleHelix(s.players[s.owner]?.ultName) && s.playElapsed!=null &&
    (s.phase===PlayPhase.Tell || (s.phase===PlayPhase.Shot && s.ultimate && !s.blocked && !s.rimHit));
}
export function helixAttached(s:MatchState) {
  return isHelix(s) && time(s)<=release+.00001;
}

// The ball changes sides under the low shoulder, then stays on the shooting
// side for the set. Bounce height follows a parabola into each floor contact.
function socket(t:number,r:number,spinDir:number) {
  if(t<1.6){
    const floor = t<.415 ? .17 : t<.905 ? .66 : t<1.305 ? 1.15 : 1.46;
    const span = floor===1.46 ? (t<floor?.155:.19) : floor===1.15 && t>floor ? .155 : .245;
    const u = Math.min(1,Math.abs(t-floor)/span);
    const theta = spinDir*turn(t);
    return {x:19*Math.cos(theta)+6*Math.sin(theta),y:-mix(r,44,u*(2-u))};
  }
  const set = ramp(1.59,1.94,t), extend = ramp(1.91,release,t);
  const up = Math.min(1,(t-1.46)/.19);
  return {x:19+3*set-12*extend,y:-mix(r,44,up*(2-up))-32*set-26*extend};
}

interface Release { owner:number; live:number; x:number; y:number; z:number; dx:number; dy:number; dz:number }
const anchors = new WeakMap<CourtCamera,Release>();
export function helixBall(cam:CourtCamera,s:MatchState,raw:ProjectedPoint,size:number,dir:number):ProjectedPoint {
  const p=s.players[s.owner], t=time(s), age=t-release;
  if(age>=.31) return raw;
  if(age<=.00001){
    const root=cam.project(p.x,p.y,p.z);
    const local=socket(t,11*ballScale/size,p.ultName==='Mirage'?-1:1);
    if(age>=-.09) anchors.set(cam,{owner:s.owner,live:s.live,x:p.x,y:p.y,z:p.z,
      dx:s.ballX,dy:s.ballY,dz:s.ballZ});
    return {x:root.x+dir*local.x*root.scale*size,y:root.y+local.y*root.scale*size,scale:ballScale*root.scale};
  }
  // Keep the release fixed in world space as the shooter drifts backwards.
  // The offset falls away on the rising arc so blocks and scores stay live.
  const anchor=anchors.get(cam);
  if(!anchor || anchor.owner!==s.owner || s.live<anchor.live || s.live-anchor.live>.45) return raw;
  const root=cam.project(anchor.x,anchor.y,anchor.z);
  const sim=cam.project(anchor.dx,anchor.dy,anchor.dz);
  const w=1-ramp(0,.31,age);
  return {x:raw.x+w*(root.x+dir*10*root.scale*size-sim.x),
    y:raw.y+w*(root.y-102*root.scale*size-sim.y),scale:raw.scale+ballScale*w*(root.scale-sim.scale)};
}

export function helixArms(a:JointPose,s:MatchState,x:number,y:number,r:number) {
  const t=time(s), hold=ramp(1.5,1.7,t), lift=ramp(1.61,1.90,t);
  const peel=ramp(release+.015,release+.29,t), drop=ramp(release+.16,2.57,t);
  const flick=ramp(release-.025,release+.09,t);
  const profile=a.view==='side';
  function arm(sign:number):Arm {
    const c=Math.cos(a.lean),sn=Math.sin(a.lean),root=sign*8.6*a.twist;
    const sx=root*c+22*sn,sy=a.hip+root*sn-22*c;
    const active=mix(ramp(-11,11,sign*x),1,hold);
    const guide=sign<0;
    const relax=guide?peel:drop;
    // Keep the ball above a stacked shooting wrist. The guide palm
    // slides away to the front of the chest as the shooter drifts back.
    const follow=guide && profile ? 1-drop : 0;
    const contactX=x+mix(-sign*1.5,guide?-r*.9:-r*.30+4*flick,lift);
    const contactY=mix(Math.min(-34,y-r*.85),y+r*(guide?.5:.86)+(guide?7:-4*flick)*ramp(1.91,release,t),lift);
    const wx=mix(mix(sx+sign*16,contactX,active),mix(sx+sign*14,16,follow),relax);
    const wy=mix(mix(sy+8,contactY,active),mix(sy+18,sy-9,follow),relax);
    const pole=mix(Math.atan2(1,sign*1.25),profile?1.12:Math.atan2(1,sign*1.4),lift);
    return [...elbow([sx,sy],wx,wy,sign,pole),!guide && flick>.1?'flick':'open',
      guide?.52+peel:mix(-.65,1.16,flick)];
  }
  a.front=arm(-1);
  a.rear=arm(1);
}

export function helixPose(a:JointPose,s:MatchState,view:JointPose['view']) {
  if(!isHelix(s)) return false;
  const t=time(s);
  if(t>2.6) return false;
  const spinDir=s.players[s.owner]?.ultName==='Mirage'?-1:1;
  const theta=spinDir*turn(t), swing=Math.sin(theta), face=Math.cos(theta);
  const depth=view==='side'?swing:(view==='front'?1:-1)*face;
  const across=view==='side'?face:(view==='front'?-1:1)*swing;
  const mirror=across<-.001?-1:1;
  a.dir*=mirror;
  a.view=depth>.55?'front':depth<-.55?'back':'side';
  const side=view==='side'?1:.32;
  const gather=ramp(1.46,1.76,t)*(1-ramp(1.76,1.93,t));
  const jump=ramp(1.79,2.09,t)*(1-ramp(2.22,2.44,t));
  const land=ramp(2.28,2.44,t)*(1-ramp(2.44,2.6,t));
  const fade=ramp(1.68,2.02,t)*(1-ramp(2.24,2.48,t));
  const shooter=s.players[s.owner].ultName;
  const arch=shooter==='Velvet Fade'?.36:shooter==='Mirage'?.48:.44;
  a.twist=.65+.32*Math.abs(depth);
  a.lean=mirror*(side*(.14*face-arch*fade+.08*land)+.10*swing);
  a.tilt=mirror*(-.05-.09*swing+.21*fade);
  a.hip=-39+2.2*swing*swing+3*gather-7*jump+4.5*land;
  // Alternate the planted foot and wrap the recovering heel underneath.
  // Both soles meet the floor for the gather before the fade.
  function leg(sign:number):Leg {
    const phase=sign<0?1:-1;
    // Mirroring exchanges the local legs. Keep the same heel airborne
    // across the turn instead of swapping support in a single drawing.
    const lift=Math.max(0,phase*mirror*swing)*7;
    const stride=(sign*(8+4*Math.abs(face))+5*swing*mirror)*side;
    const trail=sign!==spinDir;
    const split=shooter==='Velvet Fade'?6:shooter==='Mirage'?11:9;
    const ax=mix(stride+sign*(1-side)*12,sign*split+side*8,jump);
    const ay=-5-lift-jump*(trail?split:3);
    const root=sign*5.4*a.twist,y=a.hip+1;
    const dx=ax-root,dy=ay-y,d=Math.hypot(dx,dy);
    const bend=Math.sqrt(Math.max(0,484-d*d/4))/d;
    // Keep each knee tracking its own toe. Foreshorten the forward
    // component as the hips wrap, without flipping the knee pole when
    // the camera switches between profile and a square stance.
    const forward=(.17+.36*Math.abs(across))*(1-.68*Math.abs(swing));
    const fold=bend*(sign*.29+forward)*(1-(shooter==='Velvet Fade'?.56:.25)*jump);
    return [root+dx*.5+dy*fold,y+dy*.5-dx*fold,ax,ay,.03*lift+.28*jump];
  }
  a.left=leg(-1); a.right=leg(1);
  const grip=socket(t,9,spinDir);
  helixArms(a,s,grip.x*mirror,grip.y,9);
  return true;
}
