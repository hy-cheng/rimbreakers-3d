import { ballScale as scale } from './ballSize';
import { PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera, ProjectedPoint } from '../court';
import { actorScale, facing } from './ball';
import type { Arm } from './body';
import { elbow } from './dunks/mechanics.mjs';
import { dunkFrame, ease } from './dunks/playback';
import type { JointPose } from './poseBlend';

type Pose = JointPose & {x:number; y:number; scale:number; squish:number; profile?:boolean};
const mix = (x:number,y:number,u:number) => x+(y-x)*u;

function kind(s:MatchState) {
  if (s.phase === PlayPhase.Tell) {
    const id=s.players[s.owner]?.id;
    if (id==='ishani_menon' || id==='kai') return 'glass';
    if (id==='nour_el_sayed') return 'laser';
  } else if (s.phase===PlayPhase.Dunk && s.ultimate && s.dunkCatch && s.caller!==s.owner) {
    if (s.dunkClip==='BlindGlassLob') return 'glass';
    if (s.dunkClip==='SplitLaser') return 'laser';
  }
}

// Zero is the instant ownership changes from thrower to cutter. A long
// wait for the cut holds the load until the final fifth of a second.
function releaseClock(s:MatchState) {
  return (s.playElapsed??0)-(s.phase===PlayPhase.Tell ? s.playDuration??.75 : 0);
}

function throwPoint(cam:CourtCamera,p:PlayerState,glass:boolean,t:number) {
  const root=cam.project(p.x,p.y,p.z), size=root.scale*actorScale(p);
  const load=ease((t+.73)/.38), snap=ease((t+.22)/.22);
  // Ish sweeps around the opposite hip. Jade draws to her ear.
  const bank=p.id==='kai';
  const x=mix(mix(22,bank?17:glass?-18:20,load),glass?31:35,snap);
  const y=mix(mix(-49,bank?-67:glass?-42:-80,load),glass?-68:-74,snap);
  return {x:root.x+facing(cam,p).dir*size*x,y:root.y+size*y,scale:root.scale*scale};
}

// Project the future catch using the same smooth approach as the dunk.
// Relative correction goes to zero at contact, including on a moving camera.
function meet(cam:CourtCamera,s:MatchState,p:PlayerState,glass:boolean) {
  const duration=s.playDuration!, now=s.playElapsed!, catchAt=s.dunkCatch!;
  const u=now/duration,v=catchAt/duration;
  const xRim=(s.team?-1:1)*(s.courtLen/2-s.rimInset);
  const remaining=(1-ease(v))/Math.max(.001,1-ease(u));
  const arc=(k:number)=>.82*k+5.5*k*(1-k);
  const root=cam.project(xRim+(p.x-xRim)*remaining,p.y*remaining,p.z+arc(v)-arc(u));
  const size=root.scale*actorScale(p);
  return {x:root.x+facing(cam,p).dir*size*(glass?-6:-5),
    y:root.y-104*size,scale:root.scale*scale};
}

function flight(a:ProjectedPoint,b:ProjectedPoint,t:number,lift:number):ProjectedPoint {
  const u=t*a.scale/(t*a.scale+(1-t)*b.scale);
  const k=mix(a.scale,b.scale,u);
  return {x:mix(a.x,b.x,u),y:mix(a.y,b.y,u)-4*t*(1-t)*lift*k/scale,scale:k};
}

export function lobPoint(cam:CourtCamera,s:MatchState,ballScale=scale):ProjectedPoint | undefined {
  const clip=kind(s);
  if (!clip) return;
  const glass=clip==='glass', t=releaseClock(s);
  const caller=s.players[s.phase===PlayPhase.Tell?s.owner:s.caller!];
  const runner=s.players[s.owner];
  if (!caller||!runner) return;
  const at=s.dunkCatch??0;
  let result:ProjectedPoint;
  if (t<=0 || s.phase===PlayPhase.Tell) {
    result=throwPoint(cam,caller,glass,t);
  } else if (t<at) {
    const from=throwPoint(cam,caller,glass,0);
    const to=meet(cam,s,runner,glass);
    if (glass) {
      const sign=s.team?-1:1;
      const x=sign*(s.courtLen/2-s.rimInset+(cam.arenaVisible ? .398 : .45)-11*ballScale/42);
      const board=cam.project(x,.23*Math.tanh(runner.y*4),3.73);
      board.scale*=scale;
      const hit=.75*at; // .78 s on Ricochet
      result=t<hit ? flight(from,board,t/hit,29) : flight(board,to,(t-hit)/(at-hit),9);
    } else result=flight(from,to,t/at,5);
  } else {
    const f=dunkFrame(s);
    if (!f||f.t>=.63) return; // standard grip and rim lock from here
    const root=cam.project(runner.x,runner.y,runner.z),size=root.scale*actorScale(runner);
    const u=ease((f.t-.55)/.08);
    const tuck=glass?0:Math.sin(Math.PI*u);
    result={x:root.x+facing(cam,runner).dir*size*mix(glass?-6:-5,f.x,u),
      y:root.y+size*(mix(-104,f.hip+f.y,u)+22*tuck),scale:root.scale*scale};
  }
  result.scale*=ballScale/scale;
  return result;
}

type ThrowRest=Pick<JointPose,'front'|'rear'|'view'|'tilt'|'twist'|'lean'|'hip'|'left'|'right'>;
const rests=new WeakMap<JointPose,ThrowRest>();

// Keep the planted soles in place as the weight transfers from the
// throwing shoulder to the lead leg. Never compound offsets on held frames.
function throwStance(a:Pose,rest:ThrowRest,id:string,t:number) {
  const scoop=id==='ishani_menon', overhand=id==='nour_el_sayed';
  const wind=ease((t+.73)/.35), snap=ease((t+.22)/.22);
  const weight=wind*(1-ease((t-.17)/.22)), load=weight*(1-snap);
  const side=rest.view==='side';
  // Ish turns away on the backswing and keeps looking away through the
  // release. Kai squares to the glass. Jade leans into the long throw.
  if(scoop) {
    const turn=rest.view==='front' && t>-.54 && t<.30;
    a.view=t>-.43 && t<.20 ? 'back' : turn ? 'side' : rest.view;
    a.profile=a.view==='side';
  }
  a.lean=mix(rest.lean,(side?1:.62)*mix(scoop?-.15:-.09,overhand?.38:scoop?.11:.30,snap),weight);
  a.tilt=rest.tilt+.09*load-.12*weight*snap;
  a.twist=rest.twist-.16*load+.06*weight*snap;
  a.hip=rest.hip+(scoop?4:2)*load-3*weight*snap;
  for(const sign of [-1,1]){
    const key=sign<0?'left':'right';
    const leg=rest[key];
    const lift=sign<0?weight*snap:0;
    const dx=leg[2]-sign*5.4*a.twist, dy=leg[3]-4*lift-a.hip-1;
    const span=Math.max(1,Math.hypot(dx,dy));
    const fold=(side?.85:sign*.38)*Math.sqrt(Math.max(0,484-span*span/4))/span;
    a[key]=[mix(leg[0],sign*5.4*a.twist+dx*.5+dy*fold,weight),
      mix(leg[1],a.hip+1+dy*.5-dx*fold,weight),leg[2],leg[3]-4*lift,leg[4]+.31*lift];
  }
}
function palm(a:Pose,side:number,x:number,y:number):Arm {
  const span=side*8.6*a.twist,sn=Math.sin(a.lean),cs=Math.cos(a.lean);
  const sx=span*cs+22*sn,sy=a.hip+span*sn-22*cs;
  const reach=Math.min(1,34/Math.max(1,Math.hypot(x-sx,y-sy)));
  const [ex,ey,wx,wy]=elbow([sx,sy],mix(sx,x,reach),mix(sy,y,reach),side,Math.atan2(1,side));
  return [ex,ey,wx,wy,'open',Math.atan2(wy-ey,wx-ex)-Math.PI/2];
}

// Called after the standard grip solver. Sample in the current held pose
// so the 15 Hz artwork and the live ball share a single projected socket.
export function poseLob(cam:CourtCamera,s:MatchState,p:PlayerState,a:Pose) {
  const clip=kind(s);
  if (!clip) return false;
  const glass=clip==='glass',t=releaseClock(s);
  const receiver=s.phase===PlayPhase.Dunk && p.index===s.owner;
  if (!receiver && (p.index!==(s.phase===PlayPhase.Tell?s.owner:s.caller)||t>.42)) return false;
  const at=s.dunkCatch??0;
  if (receiver && t<at-.20) return false;
  let rest=rests.get(a);
  if (!rest) {
    const {front,rear,view,tilt,twist,lean,hip,left,right}=a;
    rest={front,rear,view,tilt,twist,lean,hip,left,right};
    rests.set(a,rest);
  }
  if(!receiver)throwStance(a,rest,p.id,t);
  if (receiver && glass) {
    // Turn through profile into a back-to-rim catch. The actual movement
    // direction and the wrist projection stay fixed through the turn.
    if (t<at-.09) a.view='side';
    else a.view=rest.view==='front'?'back':rest.view==='back'?'front':'side';
    a.profile=a.view==='side';
  }
  if (receiver && t>=at) return glass;
  const hand=receiver ? meet(cam,s,p,glass) : throwPoint(cam,p,glass,Math.min(0,t));
  const x=(hand.x-a.x)*a.dir/(a.scale*(1+a.squish*.6));
  const y=(hand.y-a.y)/(a.scale*(1-a.squish));
  const r=11*hand.scale/a.scale;
  const retraction=ease((t-.16)/.24);
  const weight=receiver ? ease((t-at+.20)/.20) : 1-ease((t-.18)/.22);
  for (const side of [-1,1]) {
    const key=side<0?'front':'rear';
    const source=receiver ? a[key] : rest[key];
    const guide=side<0;
    let wx=x+side*r*.72,wy=y+.48*r;
    if (receiver && glass && guide) continue;
    if (receiver && glass) { wx=x+3;wy=y+.85*r; }
    if (!receiver) {
      const separate=p.id==='kai'?ease((t+.21)/.23):ease((t+.28)/.20);
      if (guide) {
        wx=mix(wx,p.id==='kai'?-13:glass?-26:6,separate);
        wy=mix(wy,glass?-54:-61,separate);
      } else {
        wx=x-r*.8*separate-7*retraction;
        wy=y+r*.44+13*retraction;
        // Carry the wrist forward after the ball has left the hand.
        const follow=ease(t/.10)*(1-retraction);
        wx+=(p.id==='kai'?14:glass?8:12)*follow;
        wy-=(p.id==='kai'?19:glass?4:8)*follow;
      }
    }
    const arm=palm(a,side,wx,wy);
    for (const i of [0,1,2,3,5] as const) arm[i]=mix(source[i],arm[i],weight);
    a[key]=arm;
  }
  return true;
}

