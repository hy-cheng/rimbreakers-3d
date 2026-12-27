import type {Vector3} from 'three';
import {EWebAction as A, PlayPhase as P, WebActionFlags as F, type MatchState, type PlayerState} from '../../../../src/sim/types';
import {Joint,ankleY,armJoint,armLength,clamp,digitIndex,foreLength,hipY,kneeY,legJoint,mix,smooth,v} from '../../../../src/render/toon/mesh';
import {grip,place,reach,torso,yawPitch,type Pose} from '../../../../src/render/toon/rig';
import {sides,type Body,type Side} from '../../../../src/render/toon/roster';
import {inMotion} from '../../../../src/render/2d/anticipation';
import {soleHeight} from '../../../../src/render/toon/shoes';
import {gameBallRadius} from '../size';
import type { Phrase, Phrases } from './score';

// The empty hands must come back under the shoulders. Fading to the old
// pass pose here would send them straight out again on the last step.
const settle = [1, 0, 0, 0,
  [.98, [.34,-.92,-.19], [-.05,-.85,.52]],
  [.98, [.35,-.93,-.08], [-.07,-.91,.41]]] as const;

// TwoHanded jump outlet. Keep the tall reach through a long turn, then
// let the guide come down first (Basketpass F92–95, 15_12 F2620–2680).
export const highOutlet: Phrase = {
  lead: 'action',
  keys: [
    [0,   0, 0, 0],
    [.45,  0,    0,    0,   [0,   [.53, .24,.81], [ .19, .76,.62]], [0,   [.41,-.22,.88], [-.18, .78,.60]]],
    [.52,  1.4,  4.2,  2.0, [.53, [.43,-.10,.90], [ .03, .67,.74]], [.77, [.45,-.54,.71], [-.18, .48,.86]]],
    [.61,  2.9,   .7,  1.4, [.96, [.38,-.60,.70], [-.13, .32,.94]], [.98, [.49,-.84,.23], [-.07,-.13,.99]]],
    [.73,  3.5, -1.7, -1.6, [.97, [.45,-.88,.14], [-.09,-.36,.93]], [.97, [.54,-.84,-.08], [.10,-.67,.74]]],
    [.85,  5.2,  1.2,  -.8, [.98, [.41,-.90,-.13], [-.06,-.71,.70]], [.98, [.44,-.90,.03], [-.04,-.56,.83]]],
    [.93,  2.7,  1.7,   .2, [.98, [.36,-.92,-.18], [-.07,-.76,.64]], [.98, [.37,-.92,.10], [-.12,-.72,.68]]],
    settle,
  ],
};

// Only for a witnessed, grounded bounce feed after followPass has ended.
// The selector supplies the saved sendSide as the action side. The live
// hand can already be tracking the next play. Let the stride take over
// when moving and leave direct passes without a witnessed grip alone.
export const bounceRecovery: Phrase = {
  lead: 'action',
  keys: [
    [0, 0, 0, 0],
    [.62,  0,   0,    0,  [0,   [.38,-.91, .12], [-.04,-.80,.60]], [0,   [.37,-.92, .09], [-.05,-.73,.68]]],
    [.70,  .7,  -.8, -1.1, [.44, [.36,-.92,-.08], [-.10,-.62,.78]], [.26, [.41,-.90,-.14], [-.02,-.74,.67]]],
    [.79,  .1, -1.8, -1.4, [.82, [.32,-.91,-.27], [-.12,-.37,.92]], [.54, [.42,-.87,-.25], [ .01,-.83,.56]]],
    [.87, -.6,  -.6,  -.3, [.72, [.31,-.89,-.33], [-.09,-.46,.88]], [.42, [.39,-.90,-.17], [-.06,-.76,.64]]],
    [.94, -.3,   .4,   .2, [.31, [.32,-.91,-.23], [-.06,-.67,.74]], [.16, [.36,-.93,-.06], [-.08,-.73,.68]]],
    [1,    0,    0,    0],
  ],
};

// A zero-pickup inbound starts in flight. Use only the settling part
// of the two-hand pass. Keep a longer opening flight from stretching it.
export function inboundPhase(phase: number, span: number, duration?: number) {
  if (duration === undefined || Math.abs(span - duration) > .001) return phase;
  // The opening proxy can retain the wrists to .30. Stay in the neutral
  // shoulder interval until it clears, even if the ball is already free.
  if (phase <= .30) return .16 + .14 * (phase / .30);
  const settleEarly = Math.min(.8, Math.max(0, span / .67 - 1));
  return phase + settleEarly * (phase - .30) * (1 - phase) / .70;
}

export default {
  // A layup or floater may break off before takeoff or near the apex.
  // No second load. The game turns through the five held samples.
  // Leave four free ticks for the wrist to follow the receiver while the
  // chest catches up. A straight reach too soon aims back across the lane.
  59: { lead: 'action', keys: [
    [0,   0, 0, 0],
    [.28,  0,    0,    0,   [0,   [.36,-.18,.92], [ .13, .23,.96]], [0,   [.48,-.58,.66], [-.28, .40,.87]]],
    [.32,  1.8,  4.4,  1.1, [.32, [.27,-.16,.95], [ .04, .18,.98]], [.48, [.48,-.66,.58], [-.25, .31,.92]]],
    [.37,  3.8,  6.9,  1.3, [.85, [.18,-.21,.96], [-.09, .06,.99]], [.91, [.51,-.81,.29], [-.16, .12,.98]]],
    [.45,  3.5,  1.1,  -.7, [.98, [.22,-.45,.86], [-.14, .09,.98]], [.98, [.57,-.82,-.05], [ .03,-.32,.95]]],
    [.55,  2.6, -3.3, -2.4, [.98, [.34,-.71,.62], [-.18, .01,.98]], [.98, [.57,-.77,-.29], [ .12,-.70,.70]]],
    [.68,  2.2, -3.8, -2.6, [.98, [.43,-.87,.24], [-.14,-.31,.94]], [.98, [.50,-.85,-.19], [ .09,-.80,.59]]],
    [.79,  3.5, -1.5, -1.2, [.97, [.48,-.88,.01], [ .01,-.61,.79]], [.98, [.45,-.89,.06], [-.04,-.64,.77]]],
    [.86,  5.3,  1.4,   .5, [.98, [.44,-.89,-.11], [ .04,-.75,.66]], [.98, [.42,-.89,.17], [-.15,-.49,.86]]],
    [.94,  2.1,  1.2,   .7, [.98, [.37,-.91,-.18], [-.03,-.81,.59]], [.98, [.37,-.92,.11], [-.13,-.71,.69]]],
    settle,
  ] },

  // Made basket restart. The pickup and the initial push belong to the
  // contact solver. Both elbows soften forward, then clear the ribs at
  // slightly different times as the inbounder starts back onto the floor.
  61: { lead: 'action', keys: [
    [0,   0, 0, 0],
    [.16, 0, 0, 0, [0,   [.31,-.40,.86], [-.23, .39,.89]], [0,   [.35,-.45,.82], [-.27, .42,.87]]],
    [.22, 0, 0, 0, [.81, [.24,-.20,.95], [-.15, .19,.97]], [.80, [.27,-.25,.93], [-.19, .24,.95]]],
    [.30, 0, 0, 0, [.98, [.19,-.11,.98], [-.09, .17,.98]], [.98, [.23,-.21,.95], [-.14, .24,.96]]],
    [.39,  2.4, -3.3,  1.2, [.99, [.24,-.31,.92], [-.12, .25,.96]], [.99, [.34,-.54,.77], [-.22, .28,.93]]],
    [.49,  3.8, -2.3,  1.7, [.99, [.33,-.60,.73], [-.14, .31,.94]], [.99, [.42,-.81,.41], [-.20, .17,.96]]],
    [.60,  2.5,   .5,   .3, [.98, [.40,-.84,.37], [-.16, .14,.98]], [.98, [.44,-.89,.08], [-.12,-.32,.94]]],
    [.72,   .6,  2.3, -1.1, [.98, [.39,-.92,.02], [-.07,-.37,.93]], [.98, [.40,-.90,-.19], [.05,-.69,.72]]],
    [.84,   .9,  2.4, -1.8, [.99, [.34,-.92,-.19], [ .02,-.71,.70]], [.99, [.35,-.89,-.28], [.04,-.84,.54]]],
    [.93,  1.3,   .9,  -.8, [.98, [.34,-.90,-.27], [ .01,-.83,.56]], [.98, [.34,-.92,-.17], [-.04,-.89,.45]]],
    settle,
  ] },
} satisfies Phrases;

type OpenActor={b:Body;frame?:{pose:Pose;origin:Vector3;contact:boolean;guided?:boolean}};
type OpenFrame=NonNullable<OpenActor['frame']>;

// Leave any contested, interrupted or airborne delivery with the existing
// contact path. Anticipate an approaching defender as well as a teammate.
function openRoom(s:MatchState,p:PlayerState,receiver?:PlayerState){
  if(p.z>.01||p.air||p.down||p.stun||p.reach||s.stop||s.freeze||s.paused||s.oop||s.blocked||s.ultimate||
    p.actionFlags&(F.Airborne|F.Poster|F.Signature|F.Ultimate))return 0;
  let room=2.25;
  for(const q of s.players)if(q!==p&&q!==receiver){
    const dx=q.x-p.x,dz=q.y-p.y;
    room=Math.min(room,Math.hypot(dx,dz),Math.hypot(dx+.10*(q.vx-p.vx),dz+.10*(q.vy-p.vy)));
  }
  return smooth((room-2.05)/.2);
}

function openFloor(s:MatchState,p:PlayerState,f:OpenFrame,b:Body,receiver?:PlayerState){
  const room=openRoom(s,p,receiver);
  if(!room||p.actionId===A.PassChest&&(p.actionFlags&F.ReleasePassed))return room;
  let lift=1;
  for(const j of [Joint.RFoot,Joint.LFoot]){
    const foot=f.pose[j],z=v(0,0,1).applyQuaternion(foot.rotation).y,y=v(0,1).applyQuaternion(foot.rotation).y;
    lift=Math.min(lift,(foot.at.y+f.origin.y-soleHeight(Math.atan2(-z,y))*Math.hypot(z,y))*b.unit);
  }
  return room*(1-smooth((lift-.023)/.055));
}

// A stationary turn can release both ground pins on one sample. Read the
// previously displayed tread before the driver reuses the pose. Stagger
// only the visible relocation, keeping the driver's own pin path intact.
type PassFoot={pitch:number};
export function deliveryPivot(s:MatchState,p:PlayerState,b:Body,pose:Pose,feet:PassFoot[],dt:number){
  if(p.pose!=='OB_Pass_Chest'||!(p.actionFlags&F.TwoHanded)||!(p.actionFlags&F.ReleasePassed)||
    s.phase!==P.Pass||s.owner!==p.index||dt<=0||dt>.035||Math.hypot(p.vx,p.vy)>.01||
    (s.playElapsed??1)>.17||openRoom(s,p)<1)return;
  const floor=soleHeight(0),unit=b.unit;
  const previous=sides.map(side=>{
    const j=legJoint(side),foot=pose[j+2],at=foot.at.clone(),rotation=foot.rotation.clone();
    return {j,at,rotation,ground:Math.abs(at.y-floor)*unit<.005};
  });
  return ()=>{
    if(feet.some(f=>Math.abs(f.pitch)>.008))return;
    const both=previous.every(f=>(pose[f.j+2].at.y-floor)*unit>.005);
    const [r,l]=previous;
    if(both&&!r.ground&&!l.ground)return;
    const turn=v(0,0,1).applyQuaternion(pose[Joint.RFoot].rotation).applyQuaternion(r.rotation.clone().invert()).x;
    const which=both?(r.ground&&(!l.ground||turn>0)?0:1):
      previous.findIndex(f=>f.at.distanceTo(pose[f.j+2].at)*unit>dt*(f.ground?8:5.4));
    if(which<0)return;
    const {j,at,rotation}=previous[which],target=pose[j+2];
    const distance=at.distanceTo(target.at)*unit;
    if(!both){
      const step=dt*5.4;
      if(distance<=step)return;
      at.lerp(target.at,step/distance);
      at.y=Math.max(target.at.y,floor+Math.min(.047,(distance-step)*.46)/unit);
      rotation.slerp(target.rotation,step/distance);
    }
    const axis=v(0,0,1).applyQuaternion(rotation).setY(0).normalize();
    const ankle=reach(pose,j,pose[j].at,at,axis,hipY-kneeY,kneeY-ankleY,v(1).applyQuaternion(rotation));
    place(pose,j+2,ankle,rotation);
  };
}

// Turn the ribs under a steady gaze without disturbing the belt, the feet
// or the world-space ball. Keep the driver's own shoulder motion.
function ribs(pose:Pose,yaw:number,pitch:number){
  const hip=pose[Joint.Hip],chest=pose[Joint.Chest],old=chest.at.clone();
  const orientation=yawPitch(yaw).multiply(chest.rotation).multiply(yawPitch(0,pitch));
  const delta=orientation.clone().multiply(chest.rotation.clone().invert());
  torso(pose,hip.at,hip.rotation,orientation,pose[Joint.Head].rotation);
  for(const side of sides){
    pose[armJoint(side)].at.sub(old).applyQuaternion(delta).add(chest.at);
  }
}

function openArm(pose:Pose,side:Side,weight:number,wrist:Vector3,fingers:Vector3,normal:Vector3,
  bend:Vector3,ball?:{center:Vector3;radius:number}){
  const j=armJoint(side),root=pose[j].at,palm=pose[j+2],chest=pose[Joint.Chest].rotation;
  const axis=palm.at.clone().sub(root).normalize();
  const hinge=pose[j+1].at.clone().sub(root);
  hinge.addScaledVector(axis,-hinge.dot(axis)).normalize();
  const pole=hinge.lerp(bend.normalize(),weight);
  const target=palm.at.clone().lerp(wrist,weight);
  const end=reach(pose,j,root,target,pole,armLength,foreLength,v(1,0,side*.16).applyQuaternion(chest));
  if(!weight)return;
  const along=v(0,-1).applyQuaternion(palm.rotation).lerp(fingers.normalize(),weight);
  const across=v(0,0,1).applyQuaternion(palm.rotation).lerp(normal.normalize(),weight);
  grip(pose,j,end,along,across,.22,.76,ball);
}

// On an immediate throw after a walk the off hand can still be outside
// the hip. Let that arm keep its easy swing. A prepared two-hand send
// already has the guide in front of the shirt and must retain its arc.
function releaseGuide(s:MatchState,p:PlayerState,b:Body,f:OpenFrame,world:Vector3){
  const elapsed=s.playElapsed??1;
  if(s.phase!==P.Pass||s.owner!==p.index||!(p.actionFlags&F.ReleasePassed)||f.contact||
     elapsed>.065||Math.abs(p.actionAge-elapsed)>.012)return;
  const {pose,origin}=f,chest=pose[Joint.Chest],rotation=chest.rotation;
  const axis=v(1).applyQuaternion(rotation);
  const lateral=world.clone().multiplyScalar(1/b.unit).sub(origin).sub(chest.at).dot(axis)*b.unit;
  const guide:Side=lateral<0?1:-1,j=armJoint(guide),palm=pose[j+2];
  const side=guide*palm.at.clone().sub(chest.at).dot(axis)*b.unit;
  const low=smooth((Math.abs(lateral)-.19)/.09)*smooth((side-.26)/.08);
  const release=low*(1-smooth((elapsed-.009)/.052))*openFloor(s,p,f,b);
  if(!release)return;
  const end=v(-guide*.98,-5.2,-.6).applyQuaternion(rotation).add(palm.at);
  openArm(pose,guide,release,end,v(0,-1).applyQuaternion(palm.rotation),v(0,0,1).applyQuaternion(palm.rotation),
    v(guide*.52,-.8,-.52).applyQuaternion(rotation));
}

// CMU 15_12 F2061–2140. Take the outside grip into a bilateral push,
// continue a little beyond release, then soften the elbows in sequence.
function pushChest(s:MatchState,p:PlayerState,b:Body,f:OpenFrame,world:Vector3){
  const to=s.players[p.actionPartner];
  if(!to||to.team!==p.team||to===p||!(p.actionFlags&F.TwoHanded))return;
  if(p.pose==='OB_Pass_Baseball')return releaseGuide(s,p,b,f,world);
  if(p.pose!=='OB_Pass_Chest')return;
  const free=!!(p.actionFlags&F.ReleasePassed);
  const flight=s.phase===P.Pass&&s.owner===p.index;
  const folded=s.phase===P.Carry&&s.owner===to.index&&to.actionId===A.CatchBall;
  if(free?f.contact||(!flight&&!folded):!f.contact||s.phase!==P.Carry||s.owner!==p.index)return;
  const age=free?s.playElapsed??0:0;
  const speed=Math.hypot(p.vx,p.vy);
  const push=(1-smooth((speed-.22)/.20))*(1-smooth((age-.139)/.151))*smooth((p.actionSpan-.41)/.05);
  if(!push)return;
  const strength=push*openFloor(s,p,f,b);
  if(!strength)return;
  const {pose,origin}=f,chest=pose[Joint.Chest],r=gameBallRadius/b.unit;
  const centre=world.clone().multiplyScalar(1/b.unit).sub(origin);
  const hold=clamp(p.actionAge/.06667);
  const axis=v(0,0,1).applyQuaternion(chest.rotation),dx=to.x-p.x,dz=to.y-p.y;
  const offset=clamp((dx*axis.z-dz*axis.x)/(.26*Math.max(.01,Math.hypot(dx,dz))),-1,1);
  const lean=.066*smooth((p.actionAge-.028)/.105)*(1-smooth((age-.078)/.119));
  ribs(pose,0,lean*strength);
  const local=(x:number,y:number,z:number)=>v(x,y,z).applyQuaternion(chest.rotation);
  for(const side of sides){
    const n=local(-side*.83,.04,.56).normalize(),tip=local(side*.43,.46,.82);
    tip.addScaledVector(n,-tip.dot(n)).normalize();
    const pole=local(side*.66,-.86,-.42);
    const front=side*offset;
    if(!free){
      const wrist=centre.clone().addScaledVector(n,-r-1.15).addScaledVector(tip,-3.74);
      const trail=smooth((-front+.1)/.84);
      const reachGuide=hold*.97-.06*Math.sin(Math.PI*clamp(2*hold-1));
      const load=mix(smooth((hold-.26)/.8),reachGuide,trail);
      if(load<.001&&!lean){
        // Keep the initial thumb root on the outside of a side grip.
        const j=armJoint(side),palm=pose[j+2],gap=palm.at.clone().sub(centre);
        if(gap.length()<r+1.73){
          const seat=gap.setLength(r+1.73).add(centre);
          const bend=pose[j+1].at.clone().sub(pose[j].at);
          openArm(pose,side,strength,seat,v(0,-1).applyQuaternion(palm.rotation),
            v(0,0,1).applyQuaternion(palm.rotation),bend,{center:centre,radius:r});
        }
        continue;
      }
      // Round into the ball progressively. The trailing hand has farther
      // to come and is still in motion during the first held step.
      wrist.addScaledVector(local(side*1.5,1.3,3.8),trail*(1-hold));
      const lag=pose[armJoint(side)+2].at.clone().sub(chest.at).dot(axis);
      const round=trail*(1-smooth((lag-4)/6))*(1-smooth((hold-.48)/.24));
      if(load>0){
        wrist.addScaledVector(local(-side*.65,.60,2.2),round/load);
        pole.addScaledVector(local(side*1.6,-1.1,.58),round);
      }
      // Lead with the fingers while the guide wrist rounds the ball.
      const room=pose[armJoint(side)+2].at.clone().lerp(wrist,load).distanceTo(centre)-r;
      tip.addScaledVector(n,trail*.88*smooth((room-2.55)/2.55));
      openArm(pose,side,load*strength,wrist,tip,n,pole,{center:centre,radius:r});
      continue;
    }
    const stretch=smooth((age-.007)/.05),fold=smooth((age-.047)/.204);
    const forward=mix(20.45,26.7,stretch)-22.4*fold+.35*front;
    const wrist=local(side*(-1.8+7*fold),-1.9+6*stretch-25*fold,forward).add(pose[armJoint(side)].at);
    // Leave one open hand length between the wrist and departing leather.
    const away=wrist.clone().sub(centre);
    if(away.length()<r+7.5)wrist.copy(away.setLength(r+7.5)).add(centre);
    const flick=smooth((age+.004)/.071);
    const fingers=local(side*(.38-.24*flick),.35-.88*flick-.34*fold,.88-.16*fold);
    const normal=local(-side*.81,-.10-.60*flick,.41-.55*flick);
    openArm(pose,side,strength,wrist,fingers,normal,pole);
  }
}

// X19 F5–8 and X30 F34–38. Present the near hand first. The guide
// comes from the outside of the hip and rounds the front of the jersey.
function receiveInStride(s:MatchState,p:PlayerState,b:Body,f:OpenFrame){
  if(s.phase!==P.Pass||s.owner!==p.actionPartner||p.index===s.owner)return;
  const from=s.players[s.owner];
  if(!from||from.team!==p.team||from.actionId!==A.PassChest||from.actionPartner!==p.index||
    !(from.actionFlags&F.ReleasePassed))return;
  const left=(s.playDuration??0)-(s.playElapsed??0),speed=Math.hypot(p.vx,p.vy);
  if(left<0||left>.14||speed<=1.86)return;
  const dx=from.x-p.x,dz=from.y-p.y,span=speed*Math.max(.01,Math.hypot(dx,dz));
  const side=(dx*p.vy-dz*p.vx)/span,along=(dx*p.vx+dz*p.vy)/span;
  const cue=smooth((Math.abs(side)-.82)/.11)*smooth((along-.09)/.15)*smooth((speed-1.86)/.86);
  if(!cue)return;
  const {pose}=f,near:Side=side>0?1:-1,guide:Side=near===1?-1:1;
  // Give an already lifted guide its existing path. A hand still leaving
  // the hip at this point in the flight must clear the near edge of the vest.
  const ribsAt=pose[Joint.Chest],guideAt=pose[armJoint(guide)+2].at;
  const y=guideAt.clone().sub(ribsAt.at).applyQuaternion(ribsAt.rotation.clone().invert()).y;
  const late=1-smooth((y+210*left-6.5)/5);
  const weight=cue*late*smooth((.14-left)/.05)*smooth((left+.006)/.049)*openFloor(s,p,f,b);
  if(!weight)return;
  const u=clamp((.074-left)/.083);
  ribs(pose,near*.118*weight*smooth((.108-left)/.053),0);
  const chest=pose[Joint.Chest];
  const local=(x:number,y:number,z:number)=>v(x,y,z).applyQuaternion(chest.rotation);
  const centre=local(guide*(13.3-20*u-4*u*u),-9.9+18.2*u,5.1+9.3*u+1.65*Math.sin(Math.PI*u)).add(chest.at);
  const close=smooth((u+.011)/.55);
  openArm(pose,guide,weight,centre,local(-guide*(.32+.53*close),-.69+1.13*close,.68-.34*close),
    local(-guide*(.87-.44*close),-.13,-.4-.5*close),local(guide*1.1,-.68-.72*close,-.60+.20*close));
  const early=weight*smooth((left-.04)/.037);
  openArm(pose,near,early,local(near*(21.4+5.1*u),4.25,7.1-18*u).add(chest.at),
    local(near*.72,.58,.35),local(-near*.48,.1,.88),local(near*.6,-.96,-.43));
}

// A manual send can already be airborne on the first #56 or #57 frame.
// Track the physically loaded hand on the previous moving dribble. The
// side label can change on release, especially at the opposite basket.
type SmallPush={low:boolean; start:number; x:number; z:number; to:number; possession?:number};
type WalkTouch={
  time:number; serial:number; held:boolean; side:Side; start:Vector3; elbow:Vector3;
  fingers:Vector3; normal:Vector3; aim?:Vector3; small?:SmallPush;
};
// Actor instances belong to one performance. A new lineup starts empty.
const touches=new WeakMap<OpenActor,WalkTouch>();
function walkingHand(s:MatchState,p:PlayerState,b:Body,f:OpenFrame,world:Vector3,held:boolean):WalkTouch|undefined{
  if(!f.contact||f.guided||p.crossAge||s.phase!==P.Carry||s.owner!==p.index||
     p.actionFlags&F.ReleasePassed)return;
  const speed=Math.hypot(p.vx,p.vy);
  if(!held&&(p.actionFlags&F.TwoHanded||speed<.32))return;
  const low=!held&&world.y<gameBallRadius+.025;
  let nearby:PlayerState|undefined;
  if(!openRoom(s,p)){
    if(held||low)return;
    // Only a teammate already moving out of the lane may occupy the
    // close spacing. Check the named receiver on the next step.
    nearby=s.players.find(q=>{
      if(q===p||q.team!==p.team)return false;
      const x=q.x-p.x,z=q.y-p.y,d=Math.hypot(x,z);
      return d>=1.5&&d<2.05&&x*(q.vx-p.vx)+z*(q.vy-p.vy)>.5*d;
    });
    if(!nearby)return;
  }
  if(low||nearby){
    // Replays with an advance pass cue already prepare their own throw.
    if(speed>1.85||inMotion(s,p.index)?.different?.action===A.PassChest||openFloor(s,p,f,b,nearby)<1)return;
  }
  const {pose}=f,centre=world.clone().multiplyScalar(1/b.unit).sub(f.origin);
  const palmDistance=(side:Side)=>pose[armJoint(side)+2].at.distanceTo(centre)*b.unit;
  const right=palmDistance(-1),left=palmDistance(1),side:Side=right<left?-1:1;
  const j=armJoint(side),wrist=pose[j+2];
  if(low){
    // A carry flag survives the bounce. Capture an empty low hand only
    // on its own outside lane, well clear of the ball and the guard.
    const lane=(world.x-p.x)*p.faceY-(world.z-p.y)*p.faceX;
    if(side*lane<.28||Math.abs(right-left)<.25||Math.min(right,left)<.5||
       (wrist.at.y-pose[Joint.Hip].at.y)*b.unit>-.035)return;
  }else{
    // A short send still needs a fitted pad and a separate guide.
    if(Math.min(right,left)>.24||Math.max(right,left)<.34)return;
    let nearest=pose[j+3].at.distanceTo(centre);
    for(let i=digitIndex(side,0);i<digitIndex(side,4)+3;i++)nearest=Math.min(nearest,pose[i].at.distanceTo(centre));
    if(nearest*b.unit>gameBallRadius+.025)return;
  }
  const small=nearby||low?{low,start:s.live,x:p.faceX,z:p.faceY,to:nearby?.index??-1,possession:s.possessionId}:undefined;
  return {time:s.live,serial:p.actionSerial,held,side,small,start:wrist.at.clone().sub(pose[low?j:Joint.Hip].at),
    elbow:pose[j+1].at.clone().sub(pose[j].at).normalize(),
    fingers:v(0,-1).applyQuaternion(wrist.rotation),normal:v(0,0,1).applyQuaternion(wrist.rotation)};
}

function shortRelease(s:MatchState,p:PlayerState,f:OpenFrame,world:Vector3,
                      touch:WalkTouch,move:SmallPush){
  const dt=s.live-touch.time,age=s.live-move.start,to=s.players[p.actionPartner];
  const live=s.phase===P.Pass&&s.owner===p.index;
  // The named receiver can already own a short feed after five pictures.
  // Let the empty hand settle through that catch on the continuous clock.
  const caught=!move.low&&s.phase===P.Carry&&s.owner===move.to;
  if(dt<=0||dt>.025||age>=.25||!live&&!caught||s.possessionId!==move.possession||
     !to||to===p||to.team!==p.team||to.down||to.air||to.stun||
     p.actionId!==A.PassChest||f.contact||f.guided||!(p.actionFlags&F.ReleasePassed)||
     p.actionFlags&F.ContactActive||openRoom(s,p,move.low?undefined:to)<1)return false;
  if(!move.low&&(to.index!==move.to||to.actionId!==A.CatchBall||to.actionPartner!==p.index||
     Math.hypot(to.x-p.x,to.y-p.y)<1.5))return false;
  if(!touch.aim){
    if(!live||p.actionSerial===touch.serial||Math.abs(p.actionAge-dt)>.008||
       Math.abs((s.playElapsed??1)-dt)>.006)return false;
    if(move.low?world.y>.34||p.pose!=='OB_Pass_Baseball':
      (s.playDuration??1)>.28||p.pose!=='OB_Pass_Chest')return false;
    const aim=v(s.ballX-p.x,0,s.ballY-p.y).normalize();
    if(aim.x*move.x+aim.z*move.z<.75)return false;
    touch.aim=aim;
    touch.serial=p.actionSerial;
    move.to=to.index;
  }else if(touch.serial!==p.actionSerial||move.to!==to.index)return false;
  touch.time=s.live;
  const {start,aim,side}=touch,pose=f.pose,low=move.low;
  const out=v(aim.z,0,-aim.x).multiplyScalar(side),span=armLength+foreLength;
  // WalkPush B-D on the close feed. LowPush 1A-C, 2A-C after a floor
  // bounce. Carry the empty wrist forward, never back down to the ball.
  const peak=(low?6:5)/60,u=clamp(age/peak),extend=low?mix(u,smooth(u),.35):u*(1.23-.23*u);
  const weight=smooth((.25-age)/(.25-peak));
  if(weight<.001)return false;
  const shoulder=pose[armJoint(side)].at;
  const finish=shoulder.clone().addScaledVector(aim,span*(low?.48:.74));
  finish.y-=span*(low?.82:.30);
  if(!low)finish.addScaledVector(out,.12*span);
  const target=start.clone().add(low?shoulder:pose[Joint.Hip].at).lerp(finish,extend);
  // The elbow comes back under the shoulder before the low wrist turns.
  if(low)target.addScaledVector(out,start.dot(out)*(extend-smooth(age/(4/60))));
  const pole=touch.elbow.clone().lerp(out.clone().multiplyScalar(.56).setY(-.75).addScaledVector(aim,-.45),extend);
  const snap=smooth((age-peak+.025)/.075);
  const fingers=touch.fingers.clone().lerp(aim.clone().addScaledVector(out,low?-.38:.14).setY((low?-.62:-.05)-.64*snap),extend);
  const normal=touch.normal.clone().lerp(aim.clone().multiplyScalar(-.32).setY(-1),extend);
  openArm(pose,side,weight,target,fingers,normal,pole);
  return true;
}

function pushOut(s:MatchState,p:PlayerState,b:Body,f:OpenFrame,world:Vector3,touch:WalkTouch){
  const dt=s.live-touch.time,age=s.playElapsed??1,bounce=p.actionId===A.PassBounce;
  const to=s.players[p.actionPartner];
  if(dt<=0||dt>.025||f.contact||f.guided||s.phase!==P.Pass||s.owner!==p.index||
     !(p.actionFlags&F.ReleasePassed)||p.actionFlags&F.ContactActive||
     !to||to===p||to.team!==p.team)return false;
  if(!touch.held&&Math.abs(p.actionAge-age)>.008)return false;
  if(!touch.aim){
    // Only the next simulation step can start this release. A held load
    // has already entered the pass action, a direct send enters it now.
    if(Math.abs(age-dt)>.006)return false;
    if(touch.held?touch.serial!==p.actionSerial:touch.serial===p.actionSerial)return false;
    const direction=v(s.ballX-p.x,0,s.ballY-p.y);
    if(direction.lengthSq()<.001)return false;
    touch.aim=direction.normalize();
    touch.serial=p.actionSerial;
  }else if(touch.serial!==p.actionSerial)return false;
  const stop=Math.min(.35,(s.playDuration??.4)*.9);
  const weight=smooth((stop-age)/Math.max(.06,stop-.135))*openRoom(s,p);
  if(!weight)return false;
  touch.time=s.live;
  const {start,aim,side}=touch,pose=f.pose;
  const out=v(aim.z,0,-aim.x).multiplyScalar(side),span=armLength+foreLength;
  // Wing F54-62, CMU 15_12 F2061-2084 and WalkPush B-D. Continue
  // the wrist ahead of the elbow before the soft finger follow-through.
  // The bounce follows the lower line of 06_07 F317-347.
  const u=clamp(age/(8/60)),extension=bounce?u*(1.5-.5*u):mix(u,smooth(u),.26);
  const finish=pose[armJoint(side)].at.clone()
    .addScaledVector(aim,(bounce?.71:.94)*span).addScaledVector(out,(bounce?.27:.14)*span);
  finish.y-=span*(bounce?.60:.12);
  const target=start.clone().add(pose[Joint.Hip].at).lerp(finish,extension);
  const bend=touch.elbow.clone().lerp(out.clone().multiplyScalar(.52).setY(-.8).addScaledVector(aim,-.37),extension);
  const snap=bounce?-.85:-.08-.56*smooth((age-.078)/.075);
  const fingers=touch.fingers.clone().lerp(aim.clone().addScaledVector(out,.22).setY(snap),extension);
  const normal=touch.normal.clone().lerp(aim.clone().multiplyScalar(-.32).setY(-1),extension);
  openArm(pose,side,weight,target,fingers,normal,bend,
    {center:world.clone().multiplyScalar(1/b.unit).sub(f.origin),radius:gameBallRadius/b.unit});
  return true;
}

// A controller pass may be released on the very next sample, with the
// player still swinging the guide arm backward. Continue the dribbling
// hand into a push. Keep the free arm short of the two-hand set position.
// PassFlow B–E and C12 F8–20. The gameplay clock still owns the ball.
type RunPass={
  time:number;serial:number;side:Side;age:number;low:boolean;
  hands:{from:Vector3;pole:Vector3;normal:Vector3;fingers:Vector3}[];
};
const running=new WeakMap<OpenActor,RunPass>();

// The cast is reused when seeking or restarting a replay.
export function resetDelivery(actors:readonly OpenActor[]){
  for(const actor of actors){
    running.delete(actor);
    touches.delete(actor);
  }
}

function runPass(s:MatchState,p:PlayerState,actor:OpenActor,f:OpenFrame,world:Vector3){
  const old=running.get(actor),{pose,origin}=f,{unit}=actor.b;
  if(!old&&p.actionId!==A.Dribble)return false;
  const dt=old?s.live-old.time:0;
  if(old&&dt===0&&p.actionSerial===old.serial)return old.age>=0;
  running.delete(actor);
  if(s.human!==p.team||s.team!==p.team||s.stop||s.paused||s.freeze||s.blocked||s.oop||s.ultimate||
     p.air||p.stun||p.down||p.z||f.guided||p.actionFlags&(F.Airborne|F.Signature|F.Ultimate))return false;
  const ball=world.clone().multiplyScalar(1/unit).sub(origin);
  if(p.actionId===A.Dribble){
    if(!f.contact||p.index!==s.owner||p.crossAge||s.phase!==P.Carry||Math.hypot(p.vx,p.vy)<1.75)return false;
    const side=pose[Joint.RPalm].at.distanceToSquared(ball)<pose[Joint.LPalm].at.distanceToSquared(ball)?-1:1;
    const hands=old?.hands??sides.map(()=>({from:v(),pole:v(),normal:v(),fingers:v()}));
    for(const side of sides){
      const j=armJoint(side),w=pose[j+2],h=hands[side>0?1:0];
      h.from.copy(w.at).add(origin);
      h.pole.subVectors(pose[j+1].at,pose[j].at).normalize();
      h.normal.set(0,0,1).applyQuaternion(w.rotation);
      h.fingers.set(0,-1,0).applyQuaternion(w.rotation);
    }
    running.set(actor,{time:s.live,serial:p.actionSerial,age:-1,side,hands,low:world.y<.79});
    return false;
  }
  const to=s.players[p.actionPartner];
  if(!old||dt<=0||dt>.043||p.actionId!==A.PassChest||(p.pose!=='OB_Pass_Chest'&&p.pose!=='OB_Pass_Baseball')||
      !to||to===p||to.team!==p.team)return false;
  if(old.age<0){
    if(p.actionAge>.05||Math.hypot(p.vx,p.vy)>.32)return false;
    old.serial=p.actionSerial;old.age=0;
  }
  if(old.serial!==p.actionSerial)return false;
  if(f.contact)old.low=false;
  else old.age+=dt;
  const age=old.age,weight=1-smooth((age-.11)/.197);
  if(!weight)return false;
  const aim=v(to.x-p.x,0,to.y-p.y).normalize();
  const span=armLength+foreLength;
  for(const side of sides){
    const h=old.hands[side>0?1:0],j=armJoint(side),root=pose[j].at;
    const active=old.side===side;
    if(active&&p.pose==='OB_Pass_Baseball'){
      if(age>=.091)continue;
      // The overhead outlet already has its throwing hand fitted to
      // the ball. Take that reach around the shoulder on the same side.
      const wrist=pose[j+2].at,target=pose[j+1].at.clone().sub(root).normalize();
      const bend=h.pole.clone().lerp(target,smooth((age+.006)/.097));
      const goal=wrist.clone();
      if(f.contact){
        // Meet the returning bounce before the overhead windup,
        // keeping all the fitted fingers with the moving wrist.
        const lane=ball.clone().sub(wrist),gap=lane.length()*unit;
        goal.add(lane.clampLength(0,clamp(gap-.21,0,.089)*(1-smooth((gap-.31)/.18))/unit));
        const prev=h.from.clone().sub(origin);
        goal.sub(prev).clampLength(0,dt*12/unit).add(prev);
      }
      const shift=reach(pose,j,root,goal,bend,armLength,foreLength,v(1).applyQuaternion(pose[Joint.Chest].rotation)).sub(wrist);
      wrist.add(shift);
      pose[j+3].at.add(shift);
      for(let i=digitIndex(side,0);i<digitIndex(side,4)+3;i++)pose[i].at.add(shift);
      h.from.copy(wrist).add(origin);
      continue;
    }
    const out=v(aim.z,0,-aim.x).multiplyScalar(side);
    const extend=clamp(age/(active?.130:.159)),t=smooth(extend);
    const from=h.from.clone().sub(origin);
    const end=root.clone().addScaledVector(aim,span*(active?.91:.55)).addScaledVector(out,span*(active?.15:.34));
    end.y-=span*(active?.15:.64);
    const target=from.clone().lerp(end,mix(extend,t,.48));
    const quick=old.low&&active&&age<=dt;
    if(quick){
      target.copy(from).sub(ball).setLength(.174/unit).add(ball);
    }
    if(f.contact){
      const load=ball.clone().addScaledVector(aim,-.105/unit).addScaledVector(out,.115/unit);
      load.y+=clamp((from.y-ball.y)*.41,-.04/unit,.106/unit);
      if(active)target.copy(load);
      else if(p.pose==='OB_Pass_Chest')target.lerp(load,.28);
    }
    const bend=h.pole.clone().lerp(out.clone().multiplyScalar(.65).setY(-.8).addScaledVector(aim,-.4),t);
    const fingers=h.fingers.clone().lerp(aim.clone().addScaledVector(out,.18).setY(-.16-.6*t),t);
    const normal=h.normal.clone().lerp(out.clone().negate().setY(-.28-.6*t),t);
    const travel=target.sub(from).clampLength(0,(f.contact?dt:age)*(active?12:8)/unit);
    openArm(pose,side,weight,from.add(travel),fingers,normal,bend,{center:ball,radius:gameBallRadius/unit});
    if(f.contact||quick)h.from.copy(pose[j+2].at).add(origin);
  }
  old.time=s.live;
  running.set(actor,old);
  return true;
}

export function applyDelivery(s:MatchState,actors:OpenActor[],world:Vector3){
  for(const p of s.players){
    const actor=actors[p.index],{frame,b}=actor,touch=touches.get(actor);
    if(!frame){running.delete(actor);touches.delete(actor);continue;}
    if(runPass(s,p,actor,frame,world)){touches.delete(actor);continue;}
    // The driver returns the same pose on a same-time redraw. Consume
    // history once. A seek, interruption or next action drops the chain.
    if(touch&&touch.time===s.live&&touch.serial===p.actionSerial)continue;
    if(touch)touches.delete(actor);
    if(p.actionId===A.Dribble){
      const hand=walkingHand(s,p,b,frame,world,false);
      if(hand)touches.set(actor,hand);
    }else if(p.actionId===A.PassChest||p.actionId===A.PassBounce){
      if(p.actionId===A.PassChest)pushChest(s,p,b,frame,world);
      if(!touch)continue;
      if(touch.small){
        if(shortRelease(s,p,frame,world,touch,touch.small))touches.set(actor,touch);
        continue;
      }
      // One held frame can stop the feet before the pass. Sample its
      // actual grip without changing the held pose or the release clock.
      if(frame.contact&&p.actionId===A.PassChest&&!touch.held&&!touch.aim&&
         s.live>touch.time&&s.live-touch.time<.025&&p.actionAge<.025){
        const load=walkingHand(s,p,b,frame,world,true);
        if(load&&load.side===touch.side)touches.set(actor,load);
      }else if(pushOut(s,p,b,frame,world,touch))touches.set(actor,touch);
    }else if(p.actionId===A.CatchBall)receiveInStride(s,p,b,frame);
  }
}
