import { ease as smooth } from './easing';
import { PlayPhase, type MatchState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { Leg } from './body';
import type { JointPose } from './poseBlend';
import { actorScale, viewMotion } from './ball';

type Step = [lift: number, land: number, forward: number, width: number, clearance: number];
// Negative times are in the Tell. Leave both feet down through the top of
// Double Take's fake. The rear foot wraps while the lead foot pivots.
const dani: Step[][] = [
  [[-.52,-.28,-7,11,4],[-.04,.19,-10,12,5],[.54,.79,12,9,8],[.94,1.21,13,7,10],[1.41,1.65,11,7,8],[1.83,2.04,10,7,6]],
  [[-.73,-.53,10,10,4],[-.29,-.06,12,13,5],[.73,.99,14,8,10],[1.14,1.43,12,7,9],[1.61,1.86,12,7,8],[2.02,2.25,11,7,7]]
];
// The approach travels laterally across the end camera. Check that drift
// with a one-two before the fake, then push back off the outside foot.
const daniAcross: Step[][] = [
  [dani[0][0],[.16,.32,-10,10,4],[.62,.80,12,9,8],...dani[0].slice(3)],
  [...dani[1].slice(0,2),[-.045,.17,12,14,5],[.50,.63,10,8,5],[.79,.99,14,8,10],...dani[1].slice(3)]
];
// Sell the push on the outside foot, step under the snatch, then let the
// last two accelerating strides narrow into the authored dunk plant.
const tala: Step[][] = [
  [[.28,.53,6,11,5],[.81,1.08,12,9,7],[1.42,1.71,12,8,7],[1.99,2.25,10,8,6],[2.5,2.75,13,6,10]],
  [[.03,.29,11,12,5],[.55,.81,14,13,8],[1.09,1.4,12,8,6],[1.71,1.99,11,9,8],[2.25,2.51,12,7,8],[2.74,2.97,13,6,10]]
];
// Short check steps into Ji's stop. The right toe pins the first turn,
// followed by three quick contacts as she passes the reaching defender.
const jiYeon: Step[][] = [
  [[-.74,-.53,9,8,6],[-.39,-.12,7,9,6],[.24,.43,14,9,8],[.53,.73,10,7,10]],
  [[-.61,-.34,10,7,6],[-.21,.045,9,9,5],[.055,.19,4,10,4],[.33,.57,15,7,10],[.66,.895,15,7,9]]
];
function pulse(t: number, start: number, peak: number, end: number) {
  return smooth((t-start)/(peak-start))*smooth((end-t)/(end-peak));
}

interface Contact { x:number; y:number; offset:number; key:number }
interface Track { owner:number; dir:number; t:number; feet:Contact[] }
const tracks = new WeakMap<CourtCamera,Track>();

export function ultimateSteps(a:JointPose,s:MatchState,view:JointPose['view'],cam?:CourtCamera) {
  const p = s.players[s.owner], tell = s.phase === PlayPhase.Tell;
  if (!p || s.playElapsed == null || (!tell && (s.phase !== PlayPhase.Dunk || !s.ultimate || s.oop))) return;
  if (tell && (p.ultName==='Seismic Slam' || p.ultName==='Redline')) {
    const u=s.playElapsed/(s.playDuration||.75);
    const stamp=smooth((u-.12)/.32), load=smooth(u/.60), rise=smooth((u-.60)/.40);
    const compress=load-rise, side=view==='side', wide=p.ultName==='Seismic Slam';
    // Stamp the lead foot, coil, then lift the trailing heel.
    a.hip=-39+(wide?6:4)*compress-4*rise;
    a.lean=(side?1:.64)*(.12+.28*compress+.19*rise);
    a.tilt=-.09-.13*compress;
    a.twist=(side?.72:.94)+.06*rise;
    for(const sign of [-1,1]){
      const leg=sign<0?a.left:a.right;
      const step=sign>0 ? stamp : smooth((u-.44)/.24);
      const reach=side && sign<0 && wide ? 23 : (wide?17:13);
      const ankle=sign*(10+(reach-10)*step);
      const floor=-5-4*Math.sin(Math.PI*step)-(wide && sign<0 ? 5*rise : 0);
      const x=sign*5.4*a.twist,y=a.hip+1;
      const dx=ankle-x,dy=floor-y,d=Math.hypot(dx,dy);
      const bend=(side?.85-.23*compress:sign*.40)*Math.sqrt(Math.max(0,484-d*d/4))/d;
      leg[0]=x+dx*.5+dy*bend; leg[1]=y+dy*.5-dx*bend;
      leg[2]=ankle; leg[3]=floor; leg[4]=wide && sign<0?.25*rise:0;
    }
    return;
  }
  const fake = p.ultName === 'Breakaway Swing';
  const vanish = p.ultName === 'Vanishing Act';
  if (!fake && !vanish && p.ultName !== 'Ankle Tax') return;
  const t = s.playElapsed - (tell ? s.playDuration || .75 : 0);
  const remaining = tell ? 1 : (s.dunkTakeoff ?? 0) - t;
  if (remaining <= 0) return;
  const weight = smooth(s.playElapsed/.14 + (tell ? 0 : 1))*smooth(remaining/.18);
  const mix = (from:number,to:number) => from + (to-from)*weight;
  const side = view === 'side';
  const rise = fake ? pulse(t,.217,.417,.55) : 0;
  const turn = vanish ? pulse(t,.267,.50,.733) : fake ? pulse(t,.55,.755,.983) : 0;
  const push = vanish ? pulse(t,.04,.23,.43) : fake ? 0 : pulse(t,.31,.67,.87);
  const pull = vanish || fake ? 0 : pulse(t,.71,.94,1.18);
  const stagger = vanish || fake ? 0 : pulse(t,1.68,2.23,2.57);
  const burst = vanish ? .55*pulse(t,-.75,-.45,.03)+smooth((t-.31)/.27)
    : fake ? smooth((t-.64)/.26) : smooth((t-2.29)/.27);
  const gather = (vanish||fake) ? smooth((.30-remaining)/.19) : 0;
  const rock = Math.sin((t+.75)*Math.PI*3.6)*(1-smooth(t/.23));
  const coil = fake ? pulse(t,.43,.57,.79) : push;
  // Tala drops the outside shoulder over the exposed dribble, snaps back
  // through the snatch, then loads the opposite leg to change direction.
  const shammgod=!vanish && !fake;
  const sell=shammgod ? pulse(t,.03,.49,.82) : 0;
  const recoil=shammgod ? pulse(t,.66,1.06,1.62) : 0;
  const counter=shammgod ? pulse(t,1.47,1.81,2.16) : 0;
  const reload=shammgod ? pulse(t,1.93,2.29,2.63) : 0;
  const shift=.27*sell-.35*recoil-.23*counter+.28*reload;
  const profile = side ? 1-turn : turn;
  const tilt = -.055 + .032*rock + .12*rise - .12*coil + .14*pull - .08*burst;
  const lean = .18 + .052*rock - .21*rise + .14*coil - .19*pull + .12*burst - .08*stagger - .12*gather;
  if (weight >= .5) a.view = turn > .48 ? (side ? 'back' : 'side') : view;
  const yaw = vanish ? (t-.267)/.466 : (t-.55)/.433;
  a.lean = mix(a.lean,lean*(.48+.52*profile)+.11*Math.sin(2*Math.PI*yaw)*turn+shift);
  a.tilt = mix(a.tilt,tilt-.38*shift);
  const twist = .98-.26*profile+.05*rock-.09*pull+.16*recoil-.09*counter;
  a.twist = mix(a.twist,twist);
  const hip = -38 + 1.1*rock - 7*rise + 3.1*coil + 2*pull + 1.6*stagger - 2*burst + 3.4*gather
    + 3*sell-5*recoil+3*counter+2*reload;
  let track = cam && tracks.get(cam);
  if (cam && (!track || track.owner !== s.owner || track.dir !== a.dir || t < track.t || t-track.t > .21)) {
    track = {owner:s.owner,dir:a.dir,t,feet:[]};
    tracks.set(cam,track);
  }
  if (track) track.t = t;
  const scale = cam ? 42/actorScale(p) : 0;
  const steps = vanish ? jiYeon : fake ? (side ? dani : daniAcross) : tala;
  function foot(index:number):Leg {
    const sign = index ? 1 : -1;
    const seq = steps[index];
    let key = 0, offset = sign*(side ? 9 : 11), swing = 0, u = 0, lift = 0;
    for (const [start,end,forward,width,height] of seq) {
      if (t < start) break;
      key++;
      u = Math.min(1,(t-start)/(end-start));
      swing = Math.sin(Math.PI*u);
      lift = swing*height;
      offset += smooth(u)*((side ? forward : sign*width)-offset);
    }
    // Resolve contact against actual court displacement, including the
    // backwards gather and distance-dependent correction in LightsOut.
    const last = track?.feet[index];
    if (cam && track) {
      // On diagonal cuts the standing shoe can already be across centre.
      // Land outside it rather than crossing the shins or moving the pivot.
      const pivot = track.feet[1-index];
      if (!side && pivot && last?.key !== key) {
        const x = pivot.offset + a.dir*scale*viewMotion(cam,pivot.x-p.x,pivot.y-p.y).across;
        offset = sign*Math.max(sign*offset,sign*x+6);
      }
      if (!last || (last.key !== key && u === 1)) {
        track.feet[index] = {key,x:p.x,y:p.y,offset};
      } else {
        const planted = last.offset + a.dir*scale*viewMotion(cam,last.x-p.x,last.y-p.y).across;
        if (last.key === key) offset = planted;
        else {
          const [,,forward,width] = seq[key-1];
          const target = side ? forward : sign*Math.max(width,sign*offset);
          offset = planted + smooth(u)*(target-planted);
        }
      }
    }
    // Interpolate the grounded root and its knee exactly once at takeoff.
    const root = sign*5.4*(vanish||fake ? twist : a.twist), y = hip+1;
    const dy = -5-lift-y;
    const limit = Math.sqrt(Math.max(0,44*44-dy*dy));
    const dx = Math.max(-limit,Math.min(limit,offset-root));
    const span = Math.hypot(dx,dy);
    const bend = Math.sqrt(Math.max(0,484-span*span*.25))/span;
    // Keep the projected knee bend shallow through the pivot.
    const fold = bend*(profile + sign*.42*(1-profile))*(1-.75*turn)
      *(1-.28*sell-.32*recoil-.28*counter-.18*reload);
    return [root+dx*.5+dy*fold,y+dy*.5-dx*fold,root+dx,-5-lift,
      swing*(.12+.34*Math.cos(Math.PI*u))];
  }
  const blend = (leg:Leg,goal:Leg) => {
    for (let i=0;i<5;i++) leg[i] = mix(leg[i],goal[i]);
  };
  a.hip = mix(a.hip,hip);
  blend(a.left,foot(0));
  blend(a.right,foot(1));
}
