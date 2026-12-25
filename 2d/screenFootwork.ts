import { ease } from './easing';
import { EWebAction as A, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { JointPose } from './poseBlend';
import { offBallRun } from './offBallRun';
import { screenStride } from './screenStride';

type ScreenPose = JointPose & { squish: number };
const marks = new WeakMap<ScreenPose,{ x:number; y:number; set:boolean; still:boolean; chase:boolean; until:number }>();

// Screen cues can restart in place or arrive well into a roll. Drive the
// transfer from the player's actual motion, independent of action serial.
export function screenFootwork(a: ScreenPose, previous: ScreenPose | undefined,
  p: PlayerState, s: MatchState, cam: CourtCamera, cycle: number, impulse: number, size: number) {
  const id = p.actionId;
  const set = id === A.ScreenSet, roll = id === A.ScreenRoll, pop = id === A.ScreenPop;
  const over = id === A.ScreenOver, under = id === A.ScreenUnder;
  const old = previous && marks.get(previous);
  const active = set || roll || pop || over || under;
  if (p.air || p.down || p.index === s.owner || p.z > .04) return;
  // Release immediately to a hit, fall, catch, or any other authored action.
  if (!active && (!old || old.until < a.tick || a.special ||
      !['run','idle','guard'].includes(a.poseAction))) return;

  const v = cam.lens.matrixWorld.elements;
  const screen = (x:number,y:number) => (v[0]*x+v[2]*y)*a.dir;
  const speed = Math.hypot(p.vx,p.vy);
  const still = set && speed < .35;
  marks.set(a,{ x:p.x, y:p.y, set, still, chase:over || (!active && !!old?.chase), until:active ? a.tick+2 : old!.until });

  if (set || roll || pop) {
    // Only a recorded screen collision loads the setter. Leave slips alone.
    if (still) {
      const hit = s.players.find(q => q.actionId === A.ScreenHit && q.actionPartner === p.index &&
        q.team !== p.team && q.actionAge < .23);
      if (hit) {
        const absorb = ease(hit.actionAge/.07) * (1-ease((hit.actionAge-.07)/.16));
        const push = Math.tanh(screen(p.x-hit.x,p.y-hit.y)*2);
        a.hip += 2.6*absorb;
        a.lean += .13*absorb*push;
        a.tilt -= .06*absorb*push;
        for (const leg of [a.left,a.right]) leg[1] += 1.3*absorb;
        for (const arm of [a.front,a.rear]) {
          arm[0] += 2*absorb*push;
          arm[1] += 2.6*absorb;
          arm[2] += 1.5*absorb*push;
          arm[3] += 1.8*absorb;
        }
      }
    }
    const transfer = ease((speed-.45)/2.85);
    if (transfer > 0) {
      // A moving set can be an approach or an early slip. Carry the run
      // clock through the brace and into the first step, including pops.
      const run = offBallRun(cycle,speed,screen(p.vx,p.vy)/speed,
        Math.abs(v[0]*p.vy-v[2]*p.vx)/speed,p.sprinting,impulse,size);
      a.hip += transfer*(run.hip-a.hip);
      a.squish *= 1-transfer;
      if (set && impulse>0) {
        // Unfold the catch target as a moving screen releases. Keep it
        // tucked on arrival so a decelerating setter never reaches across.
        const show = transfer*ease(impulse/.55);
        a.twist += show*(run.twist-a.twist);
        a.rear[0] += show*(22-a.rear[0]);
        a.rear[1] += show*(a.hip-17-a.rear[1]);
        a.rear[2] += show*(28-a.rear[2]);
        a.rear[3] += show*(a.hip-29-a.rear[3]);
        if (show>.5) a.rear[4]='open';
      }
      a.lean += .52*transfer*(run.lean-a.lean);
      for (const leg of ['left','right'] as const)
        for (let i=0;i<5;i++) a[leg][i]+=transfer*(run[leg][i]-a[leg][i]);
    }
    // The support shoe holds through the first push. Once the hips pass
    // over it, the normal running cycle takes charge of both feet.
    if (previous && old?.set && previous.dir===a.dir && speed<2.9) {
      const dx = screen(p.x-old.x,p.y-old.y)*42/size;
      for (const side of [-1,1]) {
        const foot = side<0 ? a.left : a.right, last = side<0 ? previous.left : previous.right;
        if (last[3]<-5.8 || (!old.still && !still && foot[3]<-6.2)) continue;
        const move = last[2]-dx-foot[2];
        // A planted setter can finish opening the stance after the hips
        // stop. Keep the shoe on its court mark even when the incoming
        // drawing has opened past the normal stride correction limit.
        const planted = old.still && still && side*last[2] > 0 &&
          last[3] === -5 && foot[3] >= -5.8 && Math.abs(dx) < 1;
        if (!planted && Math.abs(move)>9) continue;
        const hold = ease((2.9-speed)/1.35);
        foot[0] += .45*move*hold;
        foot[2] += move*hold;
        foot[3] += (-5-foot[3])*hold;
        foot[4] *= 1-hold;
      }
    }
  }
  let release = 0;
  if (over || under) {
    const q = s.players[p.actionPartner];
    const near = q ? Math.sign(screen(q.x-p.x,q.y-p.y)) || 1 : 1;
    const lead = Math.tanh(screen(p.vx,p.vy)*.55);
    // Over: lead shoulder slips through first and the near elbow folds.
    // Under: stay square and low, keeping the passing lane covered.
    const weight = old ? 1 : .6;
    const dip = weight*(over ? 1.4 : 2.7);
    a.hip += dip;
    a.lean += weight*((over ? .26 : .14)*lead-a.lean);
    a.tilt -= .07*lead*weight;
    a.twist += weight*((over ? .56 : .96)-a.twist);
    for (const sign of [-1,1]) {
      const leg = sign<0 ? a.left : a.right;
      leg[1] += .5*dip;
      if (over) {
        // Thread the recovering heel through the gap while the weight
        // stays over the leading foot.
        const tuck = weight*ease((-leg[3]-5)/3);
        leg[2] *= 1-.38*tuck;
        leg[0] *= 1-.26*tuck;
      } else if (old && previous && previous.dir===a.dir) {
        // Close the gap beneath the screen with a short lateral push.
        // Hold the floor only while the same shoe is bearing weight.
        const prev = sign<0 ? previous.left : previous.right;
        if (leg[3]>=-5.8 && prev[3]>=-5.8) {
          const dx = screen(p.x-old.x,p.y-old.y)*42/size;
          const anchor = prev[2]-dx, original = leg[2];
          // The authored shuffle can open as the hips are still moving.
          // Limit the planted foot by reach from the hip, not by a fixed
          // correction from the new drawing's outstretched ankle.
          const hip = sign*5.4*a.twist;
          const reach = Math.sqrt(Math.max(0,43.7**2-(a.hip+6)**2));
          const x = hip+Math.max(-reach,Math.min(reach,anchor-hip));
          if (sign*anchor < -5) {
            // Roll off the toe instead of crossing a planted ankle
            // under the far hip. The other shoe takes the next step.
            leg[2] = prev[2]+Math.max(-10.5,Math.min(10.5,leg[2]-prev[2]));
            leg[3] = -8;
            release = sign;
          } else {
            leg[2] = x;
            leg[3] = -5;
            leg[4] = 0;
          }
          leg[0] += .45*(leg[2]-original);
        }
      }
      const arm = sign<0 ? a.front : a.rear;
      const close = sign===near;
      const upper = over ? close ? 1.43 : 1.04 : .7;
      const fore = over ? close ? -1.75 : -.69 : close ? -.42 : .06;
      const span = sign*8.6*a.twist;
      const ex = 22*Math.sin(a.lean)+span*Math.cos(a.lean)+sign*16*Math.cos(upper);
      const ey = a.hip-22*Math.cos(a.lean)+span*Math.sin(a.lean)+16*Math.sin(upper);
      const k = weight*(over ? .90 : .56);
      arm[0] += k*(ex-arm[0]); arm[1] += k*(ey-arm[1]);
      arm[2] += k*(ex+sign*16*Math.cos(fore)-arm[2]);
      arm[3] += k*(ey+16*Math.sin(fore)-arm[3]);
      arm[5] += k*(sign*(Math.PI/2+fore)-arm[5]);
    }
  }
  if (release) {
    const support = release<0 ? a.right : a.left;
    if (support[3]>-8) {
      support[3] = -5;
      support[4] = 0;
    }
  }
  if (!previous || previous.dir!==a.dir) return;
  for (const key of ['front','rear','left','right'] as const) {
    const from = previous[key],to = a[key];
    const limit = key==='front'||key==='rear' ? 12 : under ? 11.1 : 14;
    const step = Math.hypot(to[2]-from[2],to[3]-from[3]);
    if (step>limit) for (const i of [0,1,2,3] as const) to[i]=from[i]+(to[i]-from[i])*limit/step;
  }
  if ((over || (id===A.Contest && old?.chase)) && cam.getCameraMode()==='sideline')
    screenStride(a, previous, p, old, screen, speed, size);
  if (under) for (const sign of [-1,1]) {
    const leg = sign<0 ? a.left : a.right;
    const last = sign<0 ? previous.left : previous.right;
    const hip = sign*5.4*a.twist;
    // Ease through a depth turn instead of flipping the raised knee.
    const step = Math.hypot(leg[0]-last[0],leg[1]-last[1]);
    if (step>10) {
      leg[0] = last[0]+(leg[0]-last[0])*10/step;
      leg[1] = last[1]+(leg[1]-last[1])*10/step;
    }
    // A planted ankle can be farther from the hip than the original key.
    // Shorten its projected bend about the midpoint, preserving bend side.
    const x = (leg[2]-hip)*.5, y = (leg[3]-a.hip-1)*.5;
    const u = leg[0]-hip-x, v = leg[1]-a.hip-1-y;
    const room = 22*22-x*x-y*y, dot = Math.abs(u*x+v*y), bend = u*u+v*v;
    if (bend+2*dot<=room) continue;
    const k = room<=0 ? 0 : room/(dot+Math.sqrt(dot*dot+room*bend));
    leg[0] = hip+x+k*u;
    leg[1] = a.hip+1+y+k*v;
  }
}
