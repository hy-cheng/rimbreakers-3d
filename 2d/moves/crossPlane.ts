import type { Entry } from './handleWeight';
import { EWebAction as Action, PlayPhase, type MatchState, type PlayerState } from '../../../sim/types';
import type { CourtCamera } from '../../court';
import type { Pose } from '../../cartoonRig';
import type { Arm, Point } from '../body';
import { bodyView, projected, segment, dribblePlane, type BodyView } from '../playerProjection';
import { recordDribbleHand } from '../paintedHand';
import { previousArm } from '../armContinuity';
import { loadDrive } from '../drivePosture';
import { skillForm } from '../skillForm';
import { smoothStep as ramp } from '../easing';

// Signed distance between the two pockets, in the handler's own axes.
// It is still a right-to-left transfer when both hands project to screen right.
export function crossLane(p:PlayerState) {
  if (p.actionId!==Action.Crossover_R && p.actionId!==Action.Crossover_L) return;
  const hand=p.actionSide || (p.actionId===Action.Crossover_L?-1:1);
  const t=p.actionPhase;
  if (p.pose.startsWith('OB_Quick_')) return hand*(2*ramp(29,39,45*t)-1);
  if (p.pose.startsWith('OB_DoubleCross_')) return hand*(1-2*ramp(8,18,54*t)+2*ramp(36,46,54*t));
  if (p.pose.startsWith('OB_Carry')) return hand*(2*ramp(.28,.72,t)-1);
}

type Pocket = {
  mode: string; id: string; owner: number; serial: number;
  live: number; side: number; z?: number; rising?: number; x?: number; y?: number; lean?: number;
  quick: boolean; guide?: Arm;
};
const transfers=new WeakMap<CourtCamera,Pocket>();

// The live handle can change to an ordinary dribble before its last
// bounce is over. Keep the receiving hand on that rising bounce.
function movement(cam:CourtCamera,p:PlayerState,s:MatchState) {
  const active=crossLane(p);
  if (active!==undefined) {
    // The transfer clock gives its shape. Use the live socket for its side,
    // including the second reversal on a double and a reflected court.
    const offset=(s.ballY-p.y)*p.faceX-(s.ballX-p.x)*p.faceY;
    return Math.abs(offset)>.22 ? Math.sign(offset)*Math.abs(active) : active;
  }
  const q=transfers.get(cam);
  if (p.actionId===Action.Dribble && p.crossAge>0 && q && q.mode===cam.getCameraMode() &&
      q.id===p.id && q.owner===p.index && s.live>=q.live && s.live-q.live<.25 &&
      ((p.actionSerial-q.serial)&65535)===1 && !p.stun && !p.down && !p.lay && !p.air &&
      !s.oop && !s.blocked && s.phase===PlayPhase.Carry && p.index===s.owner)
    return q.side;
}

const bounce = (s:MatchState) => Math.min(1,Math.max(0,(s.ballZ-.12)/.9));
// Quick finishes the rebound on the first ordinary dribble. Let the
// hand finish its turn just before the crossover pose expires.
const handoff=(q:Pocket|undefined,p:PlayerState,s:MatchState) =>
  q?.quick && p.actionId===Action.Dribble ? ramp(0,.115,s.live-q.live) : 0;

export function crossBall(cam:CourtCamera,p:PlayerState,s:MatchState,dir:number,size:number,radius:number,
    prior?:Entry) {
  const lane=movement(cam,p,s);
  if(lane===undefined) return;
  const view=bodyView(cam,p,dir,size,0);
  if(!view) return;
  const h=bounce(s),mode=cam.getCameraMode();
  const exit=p.actionId===Action.Dribble;
  let q=transfers.get(cam);
  if(!exit){
    if(!q || q.id!==p.id || q.owner!==p.index || q.mode!==mode || p.actionSerial!==q.serial ||
       s.live<q.live || s.live-q.live>.12) {
      q={id:p.id,owner:p.index,serial:p.actionSerial,mode,live:s.live,side:lane,quick:p.pose.startsWith('OB_Quick_')};
      if(prior && prior.owner===p.index && prior.mode===mode && s.live>prior.live &&
         s.live-prior.live<.08 && p.actionAge<.12) {
        const root=cam.project(p.x,p.y,p.z);
        q.x=(prior.x-root.x)/(root.scale*size);
        q.y=(prior.y-root.y)/(root.scale*size);
      }
      transfers.set(cam,q);
    }
    if(q.z!==undefined && s.live>q.live) {
      const rate=(s.ballZ-q.z)/(s.live-q.live);
      q.rising=ramp(-.22,.92,rate);
    }
    q.z=s.ballZ;
    q.live=s.live;
    q.side=Math.sign(lane);
  }
  const {x:across,ground,depth}=dribblePlane(view,lane,h);
  let x=across;
  let y=ground*(1-.82*h)-radius-33*h;
  if (q?.quick && p.crossAge>1.39) {
    // Quick still carries some projected floor depth at its apex.
    // Match the incoming dribble's height before handing over the wrist.
    const tier=skillForm(p).handle;
    const high=tier===0?42:tier===2?26:32;
    y+=(ground*(1-h)-radius-high*h-y)*ramp(1.39,1.62,p.crossAge);
  }
  if (q?.quick && mode==='sideline' && !exit) {
    // Give a low crossover room to pass the shin. The ball leads the
    // shoe as it recedes, then rolls back under the receiving shoulder.
    const far=-Math.sign(view.side[2])*lane;
    const clear=ramp(-.24,.42,far)*(1-ramp(.42,.95,far));
    x+=1.36*radius*view.f[0]*clear*ramp(.46,.84,Math.abs(view.side[2]));
  }
  if(!exit && q?.x!=null && q.y!=null && p.actionAge<.13){
    const approach=1-ramp(-.025,.13,p.actionAge);
    x+=(q.x*dir-x)*approach;
    y+=(q.y-y)*approach;
  }
  return {x,y,behind:depth < -3};
}

type Joint=(a:Pose,x:number,y:number)=>Point;

export function crossLoad(cam:CourtCamera,p:PlayerState,s:MatchState,a:Pose,previous?:Pose) {
  if (a.action!=='cross' || s.phase!==PlayPhase.Carry || s.owner!==p.index ||
      p.hold || p.lay || p.stun || p.down || s.ultimate || s.stop) return;
  const lane=movement(cam,p,s);
  if(lane===undefined) return;
  const size=a.scale/cam.project(p.x,p.y,p.z).scale;
  const view=bodyView(cam,p,a.dir,size,-a.hip);
  if(!view) return;
  const entry=transfers.get(cam);
  const t=p.pose.startsWith('OB_Quick_')?p.actionPhase:0;
  const fake=Math.sin(Math.PI*ramp(0,.51,t));
  // Sit back over the dribbling leg on the first rise. Lead the next
  // push with the opposite shoulder before the ball changes hands.
  const sit=ramp(.29,.43,t)*(1-ramp(.43,.62,t));
  const go=ramp(.43,.61,t)*(1-ramp(.61,.735,t));
  const dip=1-Math.abs(lane), load=1-bounce(s);
  const weight=lane*(.725+.22*fake+.10*load);
  const drive=ramp(.25,.77,Math.abs(view.f[0]))*(1-ramp(.43,.9,Math.abs(view.f[2])));
  const through=drive*(.42+.58*ramp(.03,.36,load));
  const [shift]=projected(view,4.7+1.4*dip+.98*load-1.5*fake+5.2*through-1.95*sit+2.1*go,
    0,6.6*weight+lane*(3.6*sit-2.9*go));
  const side=view.side[0]*weight;
  const target=Math.atan2(shift,22);
  if(entry && p.actionId!==Action.Dribble && p.actionAge<.134 && previous) {
    entry.lean ??= previous.lean*previous.dir;
    const start=entry.lean*a.dir;
    a.lean=start+(target-start)*ramp(-.018,.134,p.actionAge);
  } else a.lean=target;
  // Keep the eyes up while the chin follows the projected push.
  a.tilt=.075*a.lean+view.f[0]*(.024+.039*load);
  a.spine={ribs:-.075*shift,chest:.17*shift,roll:.006*shift,
    slope:side*(.091+.06*load)-.175*a.lean,height:1-.025*dip};
  if (entry?.quick) loadDrive(a, view, p.crossAge);
}

export function crossArms(cam:CourtCamera,p:PlayerState,s:MatchState,a:Pose,
    x:number,y:number,r:number,joint:Joint) {
  const lane=movement(cam,p,s);
  if(lane===undefined || p.hold || s.ultimate || s.stop || s.phase!==PlayPhase.Carry) return false;
  const size=a.scale/cam.project(p.x,p.y,p.z).scale;
  const view=bodyView(cam,p,a.dir,size,22-a.hip);
  if(!view) return false;
  const sign=(a.view==='back'?1:-1)*a.dir;
  a.dribbleSide=lane*sign<0?-1:1;
  const entry=transfers.get(cam), rise=entry?.rising ?? 0;
  const lift=bounce(s);
  const bank=ramp(.28,.78,Math.abs(view.f[0]));
  const back=ramp(-.28,-.72,view.side[2]*lane)*bank;
  const out=handoff(entry,p,s);
  const wide=ramp(.15,.73,Math.abs(lane));
  const quick=entry?.quick;
  const wrap=back*rise*ramp(.23,.56,lift)*(1-ramp(.68,.985,lift));
  const shield=back*wide;
  // Start the backswing on the rise, across both sides of the Quick
  // action boundary. Its 1.5 s clock continues for the closing rebound.
  const trail=quick && a.view==='front'?ramp(1.39,1.638,p.crossAge):out;
  // The empty hand starts to clear the shorts while the receiving
  // wrist is still waiting. Its swing leads the far hand's wrap.
  const guard=bank*ramp(.42,.78,Math.abs(view.side[2]))*ramp(0,.64,-lane*view.side[2]);
  const cover=quick?Math.max(shield,guard)*(1-trail):0;
  const turn=quick?wide*rise*ramp(.36,.61,lift)*(1-ramp(.74,.98,lift))*(1-back):0;
  const tape=quick && a.illustrated==='dani_reyes' ? ramp(0,.105,p.crossAge) : 0;
  recordDribbleHand(a,{x,y,r,wrap,shield:quick?cover:shield,forward:view.f[0],
    cover,turn,out:a.view==='back'?out:out*shield,tape});
  const solve=(side:number):Arm=>{
    const [sx,sy]=joint(a,side*8.6,-22);
    const arm=pocketArm(view,side*sign,lane,lift,sx,sy,x,y,r,wrap);
    if(!quick) return arm;
    if (side===a.dribbleSide) {
      // Meet the outside panel with the pads of the fingers.
      // Let the elbow trail the hand as the rim rolls into the palm.
      arm[0]-=3.45*wrap*view.f[0];
      arm[1]-=2.25*wrap;
      arm[2]-=wrap*r*.27*view.f[0];
      arm[3]-=wrap*r*.115;
      // Lift the cuff on the first rise. From the sideline an outward
      // wrap otherwise leaves the fingertips beyond the far seam.
      if (p.id==='soraia_vance' && a.view==='side' && cam.getCameraMode()==='sideline' && wrap) {
        const up=wrap*ramp(.4,.83,lane*sign)*(1-ramp(.54,.82,lift));
        arm[0]+=1.55*up*view.f[0];
        arm[1]-=.85*up;
        arm[2]-=.36*up*r*view.f[0];
        arm[3]-=.15*up*r;
      }
      const rear=ramp(-.25,-.72,view.f[2]);
      arm[2]+=(x-side*.13*r-arm[2])*turn*rear;
      arm[3]+=(y-r*.46-arm[3])*turn;
      const fold=turn*rear;
      arm[0]+=(sx+.57*(arm[2]-sx)+side*1.2-arm[0])*fold;
      arm[1]+=(sy+.60*(arm[3]-sy)+.8-arm[1])*fold;
      // The leading forearm levels as the returning palm meets the
      // crown. Complete that rotation before the ordinary dribble.
      const crown=arm[3]-r*(a.view==='side'?.24:.08);
      arm[1]+=(crown-arm[1])*out*shield;
    } else {
      // Leave an open triangle between wrist, thigh and chest. The elbow
      // moves first on the recovery and the forearm swings down past it.
      // Keep the fingertips clear of the receiving elbow until it
      // unfolds. Let the guard follow the ball into the open space.
      const carry=2.85+2.85*ramp(.28,.56,lift)-1.05*lift;
      arm[0]+=cover*carry*view.f[0];
      arm[1]+=cover*.65;
      arm[2]+=cover*(carry+3.4)*view.f[0];
      arm[3]+=cover*(-2.15+4.9*ramp(.18,.62,lift));
      if (trail && a.view==='front') {
        const angle=Math.atan2(arm[3]-arm[1],arm[2]-arm[0]);
        const end=Math.atan2(9,9*side);
        const phase=angle+Math.atan2(Math.sin(end-angle),Math.cos(end-angle))*trail;
        const length=Math.hypot(arm[2]-arm[0],arm[3]-arm[1]);
        arm[0]+=(sx+side*11.8-arm[0])*trail;
        arm[1]+=(sy+9.4-arm[1])*trail;
        arm[2]=arm[0]+length*Math.cos(phase);
        arm[3]=arm[1]+length*Math.sin(phase);
      }
      if (p.actionId!==Action.Dribble && p.actionAge<.135) {
        entry.guide??=previousArm(cam,p,s,side*a.dir);
        const from=entry.guide,blend=1-ramp(-.008,.135,p.actionAge);
        if (from) for (const k of [0,1,2,3] as const)
          arm[k]+=(from[k]*(k%2?1:a.dir)-arm[k])*blend;
      }
    }
    arm[5]=Math.atan2(arm[3]-arm[1],arm[2]-arm[0]);
    return arm;
  };
  a.front=solve(-1);
  a.rear=solve(1);
  return true;
}

// Retain the same physical hand through the turn out of an interception.
export function pocketArm(view:BodyView,l:number,lane:number,lift:number,
    sx:number,sy:number,x:number,y:number,r:number,wrap=0):Arm {
  const across=1-Math.abs(lane);
  const active=ramp(-.64,.72,lane*l);
  const rear=ramp(-.03,-.61,view.f[2]);
  const reach=active*(1-across*.55);
  const open=(1-active)*(lift-.5);
  const profile=1-ramp(.07,.49,Math.abs(view.f[2]));
  const [hx,hy]=projected(view,11.4-4*reach-5*rear+4*open-3.7*profile*(1-active),
    -13.6-7.7*active-2*across-4.5*rear+4*open,l*(3.7+5*reach+1.8*rear));
  const follow=ramp(.41,.69,lift)*ramp(.02,.72,lane*l);
  const round=wrap*ramp(.02,.65,lane*l);
  const handX=x-2.4*view.f[0]+1.8*l*view.side[0]+round*r*.96*view.f[0];
  const handY=y-r*(.84-.075*round);
  // Open the hand above the receiving pocket before the ball arrives.
  // On the push, release the fingertips while the elbow is still bent.
  const waiting=sx+hx;
  const sidePocket=l*Math.sign(view.side[0])*18.8;
  const clearing=profile*ramp(-.08,-.68,view.side[2]*l);
  const pocket=waiting+(sidePocket-waiting)*rear+clearing*7;
  const readyX=waiting+active*(pocket-waiting);
  const readyY=sy+Math.min(22,Math.max(8.5,hy));
  let wx=readyX+(handX-readyX)*follow, wy=readyY+(handY-readyY)*follow;

  // The elbow trails a moving hand and opens slightly away from the
  // rib cage. Blending the pole through depth avoids a flip at profile.
  const dx=wx-sx, dy=wy-sy;
  const span=Math.max(.02,Math.hypot(dx,dy)), along=Math.min(14.5,span*.53);
  const maxFold=Math.sqrt(Math.max(0,14.5**2-along**2));
  const poleX=-.93*view.f[0]+.60*l*view.side[0];
  const poleY=.54-.42*view.f[1]+.31*l*view.side[1];
  const offset=(poleY*dx-poleX*dy)/span;
  const openElbow=Math.max(-.98,Math.min(.98,offset));
  // From behind most of the receiving elbow's backward travel is in depth.
  const receive=rear*ramp(-.52,.62,lane*l);
  const bend=maxFold*(openElbow*(1-.53*receive-.34*round)+.024*receive*l*Math.sign(view.side[0]));
  const elbow=along+.6*round+receive*Math.min(1.35,.078*span);
  let ex=sx+(elbow*dx-bend*dy)/span, ey=sy+(elbow*dy+bend*dx)/span;

  // The other forearm sweeps forward to protect the dribble. Project it
  // from the shoulder as two bones instead of aiming at a sideways wrist.
  const shield=ramp(-.015,-.84,lane*l);
  if(shield>0) {
    const push=1-lift;
    const near=ramp(.29,.77,view.side[2]*l)*ramp(.3,.8,Math.abs(view.f[0]));
    const u=segment(view,.18+.33*push-rear*(.16+.23*push)-near*(.93+.28*push),-.92,l*(.44+.1*push+rear*.13),14.2);
    const outer=ramp(-.46,.46,view.side[0]*l*view.f[0]);
    const v=segment(view,.88-rear*(.62+.10*outer),
      (-.43+.52*lift)*(1-rear)-rear*(.91-.17*push)-near*(.03+.35*lift),
      l*((-.72+.14*push)*(1-rear)+rear*(.16-.26*outer)+.74*near),11.7);
    const a=view.distance/(view.distance-u[2]), b=view.distance/(view.distance-u[2]-v[2]);
    ex+=(sx+u[0]*a-ex)*shield;
    ey+=(sy+u[1]*a-ey)*shield;
    wx+=(sx+(u[0]+v[0])*b-wx)*shield;
    wy+=(sy+(u[1]+v[1])*b-wy)*shield;
  }
  return [ex,ey,wx,wy,'open',Math.atan2(wy-ey,wx-ex)];
}
