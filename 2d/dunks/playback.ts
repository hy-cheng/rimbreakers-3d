import { PlayPhase, type MatchState, type PlayerState } from '../../../sim/types';
import type { JointPose } from '../poseBlend';
import type { Arm, Leg } from '../body';
import { takes as redline } from './redline.mjs';
import { takes as power } from './power.mjs';
import { takes as showtime } from './showtime.mjs';
import { takes as finishes } from './finishes.mjs';
import { leg, grips, elbow, makePoles } from './mechanics.mjs';

export const powerThreshold = 75;
export const pools = {
  base: ['One_Hand','Two_Hand','Dunk_Long','Dunk_Tomahawk'],
  highflyer: ['Eastbay','Cradle','Cockback','Reverse_One','Reverse_Two',
    'Power_Crowd_Hammer','Power_Long_Lever'],
  power: Object.keys(power),
  poster: ['Dunk_D_Poster','Dunk_F_Poster'],
  lob: ['Oop_One','Oop_Two'],
};
const tracks = {...power,...showtime,...finishes,...redline};
const specials: Record<string,string> = {
  PartnerMonsterDunk:'Return_to_Sender', VerticalMonsterDunk:'Landslide',
  PivotSpinDunk:'Vanishing_Act', BlindGlassLob:'Ricochet', SplitLaser:'Air_Mail',
  UpAndUnder:'Reverse_Two', ShammgodDunk:'Cradle',
  ShootingStar:'Photo_Finish', Tornado:'Double_Helix',
};
const pool = [pools.base, [...pools.base,...pools.highflyer], [...pools.base,...pools.power],
  [...new Set([...pools.base,...pools.highflyer,...pools.power])]];
// Presentation reads the latched draw, never consumes the gameplay RNG.
export function chooseDunk(s:MatchState,p:PlayerState){
  if(s.ultimate && s.dunkClip==='VerticalMonsterDunk' && p.ultName==='Redline') return 'Redline';
  if(s.ultimate && s.dunkClip==='PartnerMonsterDunk' && p.ultName==='Skyline') return 'Rio_Tomahawk';
  if(s.ultimate && specials[s.dunkClip!]) return specials[s.dunkClip!];
  const mask = (p.starArchetype==='Highflyer'?1:0) | ((s.dunkerPower??0)>=powerThreshold?2:0);
  // Contact can award a poster after the catch. Keep the original grip.
  const choices=s.dunkCatch?pools.lob:s.dunkPoster?pools.poster:s.oop?pools.lob:pool[mask];
  let roll=(s.dunkRoll??0) ^ Math.imul(p.index+1,0x9e3779b1);
  roll=Math.imul(roll ^ (roll>>>16),0x45d9f3b);
  return choices[((roll ^ (roll>>>16))>>>0)%choices.length];
}
const unit=(n:number)=>Math.min(1,Math.max(0,n));
export const ease=(n:number)=>unit(n)**2*(3-2*unit(n));
const mix=(a:number,b:number,u:number)=>a+(b-a)*u;
const peaks:Record<string,number>={};
for(const [name,keys] of Object.entries(tracks)){
  const high=Math.max(...keys.map(k=>k[1]));
  const top=keys.filter(k=>k[1]===high);
  peaks[name]=(top[0][0]+top.at(-1)![0])/2;
}
// Long strides read edge-on as splits when the lead shin follows the
// thigh out to the side. Keep the keyed lift but tuck the foot below
// that knee and trail the opposite heel. Rotate bones without scaling.
const runningLift=new Set(['Power_Breakaway_Swing','Dunk_Long','Dunk_D_Poster',
  'Oop_One','Photo_Finish','Ricochet','Air_Mail']);
const powerLift=new Set(['Two_Hand','Dunk_F_Poster']);
function airborneStride(name:string,t:number,twist:number,left:number[],right:number[]){
  const paired=powerLift.has(name);
  if(!paired&&!runningLift.has(name))return;
  const weight=ease((t-.18)/.20)*(1-ease((t-.73)/.16));
  if(!weight)return;
  const span=right[0]-left[0];
  const wide=ease((span-12)/21);
  const stride=weight*wide;
  if(!stride)return;
  for(const v of [left,right]){
    const lead=v===right;
    const root=(lead?1:-1)*5.4*twist;
    const dx=v[0]-root,dy=v[1]-1,sx=v[2]-v[0],sy=v[3]-5-v[1];
    const thigh=Math.hypot(dx,dy),shin=Math.hypot(sx,sy);
    const a=Math.atan2(dx,dy),b=Math.atan2(sx,sy);
    const lift=lead?(paired?.77:name==='Power_Breakaway_Swing'?.95:1.16):(paired?-.22:-.20);
    const fold=lead?(paired?-.50:-.48):(paired?-.82:-1.41);
    const upper=mix(a,lift,stride*.72);
    const lower=mix(b,fold,stride*(lead?.91:.80));
    v[0]=root+thigh*Math.sin(upper);
    v[1]=1+thigh*Math.cos(upper);
    v[2]=v[0]+shin*Math.sin(lower);
    v[3]=v[1]+5+shin*Math.cos(lower);
  }
}
export function sample(name:string,t:number){
  const keys=tracks[name];
  const i=Math.max(1,keys.findIndex(k=>k[0]>=t));
  const a=keys[i-1],b=keys[i],u=unit((t-a[0])/(b[0]-a[0]));
  const at=(k:number)=>mix(a[k],b[k],u);
  // Keep both rotations readable at 15 Hz. Finish facing the basket before
  // the grip solver takes over the final beat.
  const turn=name==='Double_Helix'?2*unit((t-.15)/.48)
    :name==='Spin_360'?ease((t-.22)/.5)
    :name.startsWith('Reverse_')?.5*ease((t-.26)/.34)
    :name==='Power_Drop_Step'?.5*(1-ease((t-.12)/.29)):0;
  const yaw=Math.cos(turn*Math.PI*2);
  const twist=name==='Double_Helix' && t>.15 && t<.63
    ? mix(.49,at(3),Math.abs(yaw))
    : at(3)*(.65+.35*Math.abs(yaw));
  const left=leg(a,b,u,-1,twist),right=leg(a,b,u,1,twist);
  const hip=-Math.min(48,Math.max(left[3],right[3])+(48-Math.max(left[3],right[3]))*ease(at(1)/8));
  // The rig subtracts five units at the sole. Bound the airborne bones
  // in ankle space, without lifting the planted shoe before takeoff.
  const flightWeight=ease((t-.15)/.08)*(1-ease((t-.84)/.09));
  if(flightWeight>0)for(const v of [left,right]){
    const base=(v===left?-1:1)*5.4*twist;
    const dx=v[2]-v[0],dy=v[3]-5-v[1];
    const thigh=mix(1,Math.max(1,Math.hypot(v[0]-base,v[1]-1)/23),flightWeight);
    const shin=mix(1,Math.max(1,Math.hypot(dx,dy)/23),flightWeight);
    v[0]=base+(v[0]-base)/thigh;
    v[1]=1+(v[1]-1)/thigh;
    v[2]=v[0]+dx/shin;
    v[3]=v[1]+dy/shin+5;
  }
  airborneStride(name,t,twist,left,right);
  return {name,t,hip,lean:at(2)*Math.PI/180,twist,yaw,left,right,x:at(4),y:at(5),fx:at(7),fy:at(8),weights:grips(a,b,u),fromHandle:false};
}
type Take=ReturnType<typeof sample>;
type Frame=Take & { gripBlend?: number[]; carry?: { from: Take; amount: number } };

// Rotate the thigh and shin independently. Interpolating the ankle position
// directly collapses the calf when a raised heel swings through the tuck.
function swingSegment(x:number, y:number, dx:number, dy:number, t:number) {
  const angle = Math.atan2(y,x) + t * Math.atan2(x*dy - y*dx, x*dx + y*dy);
  const length = mix(Math.hypot(x,y),Math.hypot(dx,dy),t);
  return [Math.cos(angle)*length,Math.sin(angle)*length];
}

// A poster switches from applyDunk to the authored body on impact. Carry
// the takeoff stride into that pose before the knee and shoe projections.
export function carryPosterStride(a:JointPose, f:Frame) {
  if (!f.carry) return;
  const {from,amount:t} = f.carry;
  const hip = a.hip;
  a.hip = mix(from.hip,hip,t);
  for (const side of ['left','right'] as const) {
    const [kx,ky,ax,ay] = from[side], leg = a[side], sign = side==='left' ? -5.4 : 5.4;
    const base = sign * a.twist;
    const [tx,ty] = swingSegment(kx-sign*from.twist,ky-1,leg[0]-base,leg[1]-hip-1,t);
    const [sx,sy] = swingSegment(ax-kx,ay-5-ky,leg[2]-leg[0],leg[3]-leg[1],t);
    leg[0] = base+tx;
    leg[1] = a.hip+1+ty;
    leg[2] = leg[0]+sx;
    leg[3] = leg[1]+sy;
    leg[4] = mix(shoePitch(from,from[side]),leg[4],t);
  }
}
// Inbound begins at contact, but the finishing stride continues. Carry each
// take's distinct tuck or split through the grip, then let the heels drop
// under the hips as the player releases. Keep the hands on the rim solver.
export function dunkFollowThrough(name:string,t:number,side:number,hip:number):Leg {
  const phase=t<0 ? .72-.12*unit(-t/.23) : .72+.21*unit(t/.36);
  const f=sample(name,phase);
  const [kx,ky,ax,ay]=side<0 ? f.left : f.right;
  const curl=unit((ky+23-ay)/21);
  const toe=(.13+.46*curl)*(1-ease((t-.18)/.16));
  return [kx,hip+ky,ax,Math.min(-5,hip+ay-5),toe];
}
// Keep the authored last step. Only the long run-up needs extra footfalls.
function drive(f:Frame, seconds:number, plant:number) {
  const run=plant-.16;
  if(plant<.40||seconds>=run)return;
  const phase=Math.PI*.5+(seconds-run)*2*Math.PI/.41;
  const mixIn=ease((run-seconds)/.13);
  for(const side of [-1,1]){
    const leg=side<0?f.left:f.right;
    const stride=phase+(side<0?Math.PI:0);
    const thigh=Math.sin(stride)*.80;
    const shin=thigh-.35-.97*Math.max(0,-Math.cos(stride));
    const knee=side*5.4*f.twist+22*Math.sin(thigh),down=1+22*Math.cos(thigh);
    leg[0]=mix(leg[0],knee,mixIn);
    leg[1]=mix(leg[1],down,mixIn);
    leg[2]=mix(leg[2],knee+23*Math.sin(shin),mixIn);
    leg[3]=mix(leg[3],down+23*Math.cos(shin),mixIn);
  }
  f.hip=-Math.max(f.left[3],f.right[3],mix(-f.hip,39,mixIn));
  f.fx=mix(f.fx,-7-20*Math.sin(phase),mixIn);
  f.fy=mix(f.fy,-6,mixIn);
}
const frames=new WeakMap<MatchState,Frame>();
interface PosterTransition {
  start: number;
  stride: number;
  cross: boolean;
  swap: boolean;
  redirect: boolean;
  hands: boolean;
}
const gripsInMotion = new WeakMap<MatchState,PosterTransition>();
// Contact can award a poster halfway through a reverse. Keep the chosen
// rotation and grip for this flight, including the snapshot used at landing.
export function continueReverse(s:MatchState, prior?:MatchState) {
  if(!prior || !s.dunkPoster || s.phase!==PlayPhase.Dunk || s.ultimate || s.oop || s.dunkCatch ||
     s.owner!==prior.owner || s.team!==prior.team || s.dunkRoll!==prior.dunkRoll ||
     s.dunkClip!==prior.dunkClip || (s.playElapsed??0)<(prior.playElapsed??0))return;
  const old = dunkFrame(prior);
  if (!old || gripsInMotion.has(s)) return;
  if (old.name.startsWith('Reverse_')) {
    if (frames.get(s)?.name === old.name) return;
    const frame = dunkFrame({...s,dunkPoster:false});
    if (frame?.name === old.name) frames.set(s,frame);
    return;
  }
  if (s.dunkClip !== 'Dunk_Tomahawk') return;
  const next = dunkFrame(s);
  if (!next || !next.name.endsWith('_Poster')) return;
  // A poster can replace a take with a grip across the body, or put the
  // opposite hand in charge. Detect that decision once, at the collision.
  let transition = gripsInMotion.get(prior);
  if (!transition) {
    if (prior.dunkPoster || next.t >= .56 || !(s.players[s.owner]?.z > 0)) return;
    const [left,right] = old.weights, [newLeft,newRight] = next.weights;
    const shift = Math.abs(next.x-old.x);
    const cross = old.x * next.x < 0 && shift > 22;
    const swap = (left-right)*(newLeft-newRight) < -.25;
    const joining = left < .5 && newLeft > .95 || right < .5 && newRight > .95;
    const hands = cross || joining;
    if (!hands && old.name !== 'Dunk_Long') return;
    // Later collisions may have to exchange two fully tucked knees.
    const stride = .19 + .04 * ease((next.t-.4)/.1);
    transition = {start:s.live, stride, cross, swap, redirect:cross || swap && shift > 6, hands};
  }
  const {start,stride,cross,swap,redirect,hands} = transition;
  const age = Math.max(0, s.live - start);
  // Keep the launch track until the lift clears the face. Rejoin the
  // poster at .63, before its ball is pulled into the rim. Animate hands
  // in playback time, so the guide can close during the impact slowdown.
  const pass = redirect ? ease((next.t-.405)/.225)*Math.max(ease(age/.29),ease((next.t-.55)/.08)) : 1;
  const join = swap ? ease(age/.265) : cross ? ease((age-.157)/.322) : ease(age/.34);
  const release = ease((age-.255)/.195);
  if (age >= stride && (!hands || pass === 1 && (swap ? release : join) === 1)) return;
  const from = dunkFrame({...s,dunkPoster:false});
  if (!from) return;
  const carry = age < stride ? {from,amount:ease(age/stride)} : undefined;
  gripsInMotion.set(s,transition);
  if (!hands) {
    frames.set(s,{...next,carry});
    return;
  }
  const weights = next.weights.map((w,i)=>mix(from.weights[i],w,w > from.weights[i] ? join : release));
  const free = swap ? ease((age-.15)/.16) : join === 1 ? 1 : 0;
  const x = mix(from.x,next.x,pass), y = mix(from.y+from.hip-next.hip,next.y,pass);
  const fx = mix(from.fx,next.fx,free), fy = mix(from.fy+from.hip-next.hip,next.fy,free);
  // A guide-only change must not switch which shoulder pulls the body
  // toward the ball while the new hand is still crossing the chest.
  if (redirect) frames.set(s,{...next,carry,x,y,fx,fy,weights});
  else frames.set(s,{...next,carry,fx,fy,gripBlend:weights});
}
export function dunkFrame(s:MatchState): Frame | undefined {
  if(s.phase!==PlayPhase.Dunk||!s.players[s.owner]||!s.playDuration||s.playElapsed==null)return;
  const cached=frames.get(s);
  if(cached)return cached;
  const name=chooseDunk(s,s.players[s.owner]),end=s.playDuration,now=s.playElapsed;
  const plant=s.dunkTakeoff??end*.2,catchAt=s.dunkCatch??0;
  const apex=catchAt||s.dunkApex||end*.7,peak=catchAt?.55:peaks[name];
  // A zero-length plant still needs the initial passing pose. If a late
  // plant would overlap a lob catch, wind up across the full approach.
  const split=plant>0&&plant<apex?plant:0;
  const t=now<split?.15*unit(now/split):now<apex?
    mix(split?.15:0,peak,unit((now-split)/(apex-split))):
    mix(peak,.72,unit((now-apex)/Math.max(.001,end-apex)));
  const f=sample(name,t);
  if (name==='Double_Helix') {
    // Keep the ball outside the face while the second turn unwinds.
    const turn=ease((t-.51)/.05)*(1-ease((t-.625)/.046));
    f.x-=8*turn;
    // Lift above the hair before crossing toward the rim.
    f.y-=9*ease((t-.57)/.055)*(1-ease((t-.653)/.046));
    f.twist*=1-.26*turn;
    f.lean-=.12*turn;
  }
  f.fromHandle=!!s.ultimate && (s.dunkClip==='UpAndUnder'||s.dunkClip==='ShammgodDunk'||s.dunkClip==='PivotSpinDunk');
  if(f.fromHandle || name==='Air_Mail' || name==='Ricochet'){
    // The tracks store shoe soles. Bound the bones in ankle space, where
    // a folded shin can otherwise gain five units from the shoe offset.
    for(const side of [-1,1]){
      const v=side<0?f.left:f.right;
      const x=side*5.4*f.twist;
      const thigh=Math.max(1,Math.hypot(v[0]-x,v[1]-1)/22);
      const dx=v[2]-v[0],dy=v[3]-5-v[1];
      const shin=Math.max(1,Math.hypot(dx,dy)/22);
      v[0]=x+(v[0]-x)/thigh;
      v[1]=1+(v[1]-1)/thigh;
      v[2]=v[0]+dx/shin;
      v[3]=v[1]+dy/shin+5;
    }
  }
  if(name==='Photo_Finish'||name==='Double_Helix') drive(f,now,split);
  if(s.dunkClip==='PartnerMonsterDunk'&&now<.15){
    const release=ease(now/.15);
    f.x=mix(41,f.x,release);
    f.y=mix(-49-f.hip,f.y,release);
  }
  frames.set(s,f);return f;
}
function shoePitch(f:Take, v:number[]) {
  return ease((f.t-.15)/.12)*(.13+.46*unit((v[1]+23-v[3])/21));
}
export function applyDunk(a:JointPose,f:Frame,back:boolean){
  a.hip=f.hip;a.lean=f.lean;a.twist=f.twist;a.tilt=-.1;
  a.view=Math.abs(f.yaw)<.4?'side':back!==(f.yaw<0)?'back':'front';
  a.left=[f.left[0],f.hip+f.left[1],f.left[2],f.hip+f.left[3]-5,shoePitch(f,f.left)];
  a.right=[f.right[0],f.hip+f.right[1],f.right[2],f.hip+f.right[3]-5,shoePitch(f,f.right)];
}
// Preserve the authored wrist path through shoulder crossings. Derive
// the guide from ordered keys so seeking and dropped frames agree.
const guides=new Map<string,(phase:number)=>number>();
function freeGuide(name:string, side:number){
  const key=name+side;
  let curve=guides.get(key);
  if(!curve){
    const samples=Array.from({length:145},(_,i)=>{
      const f=sample(name,i*.005),sn=Math.sin(f.lean),cs=Math.cos(f.lean);
      const x=side*8.6*f.twist*cs+22*sn,y=side*8.6*f.twist*sn-22*cs;
      const w=f.weights[side===1?1:0];
      const wx=mix(f.fx,f.x,w),wy=mix(f.fy,f.y,w);
      return [x,y,0,0,wx,wy];
    });
    curve=makePoles(samples,side);
    guides.set(key,curve);
  }
  return curve;
}
export function dunkArms(a:JointPose,f:Frame,x:number,y:number,r:number,shoulder:(side:number)=>[number,number]){
  const weights=f.gripBlend??f.weights;
  const arm=(side:number):Arm=>{
    const root=shoulder(side),w=weights[side===1?1:0],pair=weights[0]*weights[1];
    const dx=root[0]-x,dy=root[1]-y,d=Math.max(18,Math.hypot(dx,dy));
    const spread=pair*ease((43-d)/10);
    const wx=mix(f.fx,x+mix(dx*.88*r/d,side*.76*r,spread),w);
    const wy=mix(a.hip+f.fy,y+mix(dy*.88*r/d,.42*r,spread),w);
    // Continue the dribble solver's down-and-out pole through takeoff.
    // A wrist passing across its shoulder has no stable screen-space normal.
    const pole=f.name==='Redline' ? Math.atan2(1,side*.86)
      : f.fromHandle ? Math.atan2(1,side*(.8+1.4*ease((f.t-.15)/.27))) : undefined;
    const guide=pole ?? (w<1 ? freeGuide(f.name,side)(unit(f.t/.72)):undefined);
    const joints=elbow(root,wx,wy,side,guide);
    // The projected rim may sit outside the neutral arm span on a steep lens.
    const extraX=wx-joints[2],extraY=wy-joints[3];
    return [joints[0]+extraX*.5*w,joints[1]+extraY*.5*w,joints[2]+extraX*w,joints[3]+extraY*w,'open',Math.atan2(wy-joints[1],wx-joints[0])-Math.PI/2];
  };
  a.front=arm(-1);a.rear=arm(1);
}
