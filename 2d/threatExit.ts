import { EWebAction as A, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera, ProjectedPoint } from '../court';
import type { Pose } from '../cartoonRig';
import { actorScale, ballPoint, ballScale, bindGrip } from './ball';
import { ease } from './easing';
import { rememberSprint } from './sprintEntry';

interface Sample {
  pose: Pose;
  bx: number;
  by: number;
}
interface History {
  last: Sample;
  id: string;
  index: number;
  mode: string;
  time: number;
  action: A;
  until: number;
  fromPost?: boolean;
  blend?: { from: Sample; start: number; duration: number; driveBounce?: boolean };
}
const history = new WeakMap<CourtCamera, History>();
interface Release {
  mode: string; owner: number; id: string; serial: number; partner: number;
  time: number; x: number; y: number;
  last: Pose;
  highPush?: boolean;
}
const releases = new WeakMap<CourtCamera, Release>();

// A high one-arm throw can follow a low two-hand pocket. Carry the palm
// through the trailing edge first, then relax back into the authored finish.
function followThrough(cam: CourtCamera, s: MatchState, p: PlayerState, a: Pose) {
  const r = releases.get(cam);
  if (!r || r.id !== p.id || r.owner !== p.index || r.mode !== cam.getCameraMode() ||
      r.serial !== p.actionSerial || r.partner !== p.actionPartner || p.actionId !== A.PassChest ||
      s.blocked || s.ultimate || s.oop || s.stop || s.live <= r.time || s.live-r.time >= .16) return;
  const age=s.live-r.time;
  r.highPush ??= age<.05 && a.front[3]<r.y-14 && a.rear[3]-a.front[3]>14;
  if (!r.highPush) return;
  const push = a.view==='back' ? 'rear' : 'front';
  const out: Pose = {...a, front:[...a.front], rear:[...a.rear], density:0};
  const reach = ease(age/.075), relax = ease((age-.072)/.088);
  const x = r.x*a.dir, y = r.y;
  for (const key of ['front','rear'] as const) {
    const arm=out[key], from=r.last[key];
    const lead=key===push;
    const targetX=lead ? x-6+9*reach : from[2]+(x-from[2])*.55;
    const targetY=lead ? y-3+(a.view==='back' ? -4 : 4)*reach : y-1+6*reach;
    const w=ease(age/(lead ? .039 : .08));
    const wx=from[2]+(targetX-from[2])*w, wy=from[3]+(targetY-from[3])*w;
    arm[0]+=(1-relax)*(from[0]+(wx-from[2])*.65-arm[0]);
    arm[1]+=(1-relax)*(from[1]+(wy-from[3])*.55-arm[1]);
    arm[2]+=(1-relax)*(wx-arm[2]);
    arm[3]+=(1-relax)*(wy-arm[3]);
  }
  return out;
}

// A quick pass out of a drive can have just two gather frames. Start at the
// painted pocket, then join the existing flight before the receiving hands.
export function threatPass(cam: CourtCamera, s: MatchState, b: ProjectedPoint) {
  const grip = releases.get(cam);
  if (!grip) return;
  const p = s.players[s.owner], age = s.live-grip.time;
  const span = Math.min(.16,s.playDuration ?? .16);
  if (!p || grip.owner !== s.owner || p.id !== grip.id || p.actionSerial !== grip.serial ||
      p.actionId !== A.PassChest || p.actionPartner !== grip.partner || grip.mode !== cam.getCameraMode() ||
      s.blocked || s.ultimate || s.oop || s.stop || age < 0 || age >= span) {
    releases.delete(cam);
    return;
  }
  const root = cam.project(p.x,p.y,p.z), scale = root.scale*actorScale(p);
  const u = age/span;
  const travel = ease(u);
  const lift = ease(age/.04);
  const high = Math.min(grip.y,-57);
  const launch = root.y + scale*(grip.y+(high-grip.y)*lift);
  b.x += (root.x+scale*grip.x-b.x)*(1-travel);
  b.y += (launch-b.y)*(1-travel);
}

// The new camera-facing basis can reverse both local axes at a take boundary.
// Work in screen-facing actor units so the crossover stays on the court.
export function threatExit(cam: CourtCamera, s: MatchState, p: PlayerState, a: Pose,
  balance: (pose: Pose, player: PlayerState) => void) {
  if (p.index !== s.owner) return;
  if (s.phase === PlayPhase.Pass) {
    history.delete(cam);
    const out=followThrough(cam,s,p,a);
    if (out) balance(out,p);
    return out;
  }
  const now = s.live, mode = cam.getCameraMode(), id = p.actionId;
  let h = history.get(cam);
  if (s.phase !== PlayPhase.Carry || s.stop || p.stun || p.down || p.z > .04) {
    history.delete(cam);
    return;
  }
  if (h && (h.index !== p.index || h.id !== p.id || h.mode !== mode ||
    now < h.time || now-h.time > .06)) h = undefined;
  const threat = id >= A.TT_Hold && id <= A.TT_Retreat;
  const pickup = id === A.ShotGather && !s.ultimate;
  const post = id === A.PostBackDown && !s.ultimate;
  const fromPost = post || (!!h?.fromPost && now <= h.until && (id === A.Dribble || id === A.PassChest));
  if (!post && !threat && !pickup && (!h || (now > h.until && !h.blend))) {
    // Keep the last painted dribble in post range. The underlying pose
    // can still contain the opposite pocket while the player turns.
    if (id===A.Dribble && !s.ultimate && Math.hypot(Math.abs(p.x)-s.courtLen/2+s.rimInset,p.y)<4.2) {
      const point=ballPoint(cam,s);
      history.set(cam,{id:p.id,index:p.index,mode,time:now,action:id,until:now,
        last:{pose:a,bx:(point.x-a.x)/a.scale,by:(point.y-a.y)/a.scale}});
      return;
    }
    history.delete(cam);
    return;
  }
  const b = ballPoint(cam,s);
  let bx = (b.x-a.x)/a.scale, by = (b.y-a.y)/a.scale;
  let blend = h?.blend;
  if (h && h.action !== id) {
    const go = id === A.TT_Go_L || id === A.TT_Go_R;
    const drive = h.action === A.TT_Go_L || h.action === A.TT_Go_R;
    const exit = id === A.Dribble && (drive || h.action === A.TT_Retreat || h.action === A.TT_Hold || fromPost);
    const pass = id === A.PassChest && (drive || h.action === A.Dribble || fromPost);
    const fake = h.action === A.ShotGather && id === A.PumpFake;
    const gather = pickup && h.action === A.TT_Hold;
    const postEntry = post && (h.action===A.Dribble || h.action===A.TT_Hold);
    blend = go || exit || pass || fake || gather || postEntry
      ? {from:h.last, start:h.time, driveBounce:drive && exit,
         duration:go ? .083 : pass ? .065 : postEntry ? .145 : fromPost ? .32 : .15}
      : undefined;
  }
  let pose = a;
  if (blend && now-blend.start < blend.duration) {
    const {from,start,duration} = blend, old = from.pose;
    // A chest delivery releases in 2–4 steps. Start lifting immediately.
    const progress = (now-start)/duration;
    const w = id === A.PassChest ? progress : ease(progress);
    const mix = (x:number,y:number)=>x+(y-x)*w;
    const flip = old.dir !== a.dir;
    const sign = flip ? -1 : 1;
    // A live pickup already lifts both hands from this same sample.
    // The remaining body blend must not delay the wrists a second time.
    const lifted = id===A.PumpFake && !!a.shotPocket;
    pose = {...a, front:[...a.front], rear:[...a.rear], left:[...a.left], right:[...a.right],
      hip:mix(old.hip,a.hip), twist:mix(old.twist,a.twist), lean:mix(sign*old.lean,a.lean),
      tilt:mix(sign*old.tilt,a.tilt), shutter:undefined, density:0};
    if (w < .42 && old.view !== a.view && (!fromPost || !flip)) {
      pose.view=old.view;
      pose.faceQuarter=old.faceQuarter;
    }
    for (const [key,other] of [['left','right'],['right','left'],['front','rear'],['rear','front']] as const) {
      const dst=pose[key];
      if (lifted && (key==='front' || key==='rear')) {
        // The jersey can keep the previous view while the hands turn.
        const arm = (a.view==='back') !== (pose.view==='back') ? a[key==='front'?'rear':'front'] : a[key];
        pose[key] = [...arm];
        continue;
      }
      const src=old[flip ? other : key];
      for (const j of [0,1,2,3] as const) dst[j]=mix(j%2 ? src[j] : sign*src[j],dst[j]);
    }
    // Turn through a low pocket, then meet the actual dribble at its trough.
    const drop = fromPost && id===A.Dribble ? Math.sin(Math.PI*progress)**2 : 0;
    if (!lifted) bx=mix(from.bx,bx);
    // A drive is already a live falling ball. Blend the two projected
    // lanes at the current bounce height so the first impact stays down.
    const outgoing = blend.driveBounce
      ? -11*ballScale/actorScale(p)-32*Math.max(0,Math.min(1,(s.ballZ-.12)/.9))
      : from.by;
    if (!lifted) by=mix(outgoing,by)+9*drop;
    if (drop) {
      const near = Math.abs(old.front[2]-from.bx*old.dir)<Math.abs(old.rear[2]-from.bx*old.dir);
      const turned = (old.view==='back') !== (a.view==='back');
      const palm = near !== (turned !== flip) ? pose.front : pose.rear;
      palm[2]+=(bx*a.dir-palm[2])*drop;
      palm[3]+=(by-9-palm[3])*drop;
      palm[1]+=4*drop;
    }
    balance(pose,p);
    const grip: [number,number] = [bx*a.dir/(1+.6*a.squish),by/(1-a.squish)];
    if (id===A.PumpFake && a.shotPocket) pose.shotPocket=grip;
    bindGrip(cam,p,pose,grip);
  } else blend=undefined;
  // A turn can reverse the sprite while one shoe is still supporting the load.
  if (h && fromPost && !post) {
    const prior=h.last.pose, flip=prior.dir!==pose.dir, dt=now-h.time;
    if (pose===a) pose={...a,left:[...a.left],right:[...a.right],front:[...a.front],rear:[...a.rear],density:0,shutter:undefined};
    for (const [side,other] of [['left','right'],['right','left']] as const) {
      const old=prior[flip?other:side], leg=pose[side];
      const dx=leg[2]-(flip?-old[2]:old[2]),dy=leg[3]-old[3];
      const stride = id === A.PassChest ? 260 : 145;
      const weight=Math.min(1,dt*stride/Math.max(.01,Math.hypot(dx,dy)));
      leg[2]-=dx*(1-weight);
      leg[3]-=dy*(1-weight);
      if (leg[3]<-5.5 && old[3]>-5.5) leg[3]=Math.max(leg[3],old[3]-60*dt);
    }
    balance(pose,p);
  }
  // A short first step may never reach the sprint threshold. Double Helix
  // must start from the painted handoff, including the screen-side transfer.
  if (p.id === 'ari' && id === A.Dribble) {
    rememberSprint(cam,s,{...pose,ballX:bx*pose.dir/(1+.6*pose.squish),ballY:by/(1-pose.squish)});
  }
  history.set(cam,{last:{pose,bx,by},id:p.id,index:p.index,mode,time:now,action:id,
    until:post ? now+.47 : threat ? now+.45 : pickup ? now+.08 : h!.until,fromPost,blend});
  if (id === A.PassChest && !s.ultimate && !s.oop) {
    releases.set(cam,{mode,owner:p.index,id:p.id,serial:p.actionSerial,partner:p.actionPartner,
      time:now,x:bx,y:by,last:pose});
  }
  return pose===a ? undefined : pose;
}
