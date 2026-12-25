import { ease } from './easing';
import type { MatchState, PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { Motion } from '../cartoonRig';
import type { Arm, Joint, Balance } from './body';
import { skillForm } from './skillForm';
import { actorScale, ballScale, bindGrip } from './ball';
import { clamp } from './ink';
import { motionHistory } from './illustratedMotion';
import { bounceCatch, type BounceFeed } from './lowBounce';

interface Target extends BounceFeed { feed: number; chase: boolean }
const targets = motionHistory<Target>();

// Show both palms before the short bounce arrives at a moving cutter's flank.
// The free ball stays on its original path until possession actually changes.
export function shortTarget(cam: CourtCamera, p: PlayerState, s: MatchState, m: Motion,
  joint: Joint, balance: Balance): Motion | undefined {
  const slot = targets(cam,p), v = slot.value;
  slot.value = undefined;
  const catchState = bounceCatch(cam, p, s, m.pose, v);
  if (!catchState || s.oop) return;
  const { a, peer, age, mode, side, free } = catchState;
  if (side ? a.view !== 'front' && a.view !== 'side' : a.view !== 'back') return;
  const lateral = (s.ballY-p.y)*p.faceX-(s.ballX-p.x)*p.faceY;
  const hand = !v?.chase && !side && !free && lateral*a.dir < -.28 && p.actionSpan>.36 && p.actionSpan<.46;
  const same = v && catchState.same && (!free || v.feed === peer.actionSerial);
  let chase = same && v?.chase;
  if (free) {
    const dx = peer.x-p.x, dy = peer.y-p.y, d = Math.hypot(dx,dy);
    const forward = (dx*p.faceX+dy*p.faceY)/d;
    // A cutter running away from the passer receives at the trailing hip.
    const duration = s.playDuration ?? 1;
    chase = (side ? a.view === 'side' : a.view === 'back') && forward < -.88 &&
      d > 1.6 && d < 3.6 && duration > .2 && duration < .25 &&
      p.vx*p.faceX+p.vy*p.faceY > 3.2;
    if (!chase && !(d > 1.3 && d < 2.25 && forward > .05 && forward < .65 &&
        Math.hypot(p.vx,p.vy) > 1.6 && (s.playDuration ?? 1) < .2)) return;
  } else if (!hand && age > .325 && v?.src !== a) return;

  const k: Target = same ? v : { mode, serial:p.actionSerial, peer:peer.index, passer:peer.id,
    feed:peer.actionSerial, at:s.live, age, free, chase: !!chase };
  const moved = k.src !== a || k.at !== s.live || k.age !== age || k.free !== free;
  Object.assign(k,{ age, at:s.live, free });
  slot.value = k;
  const w = ease((age-.165)/.16), r = ease(age/.137);
  const x = chase ? (side ? 6 : 0) : side ? 12 : 2, y = chase ? -44 : side ? -44 : -47;
  // Continue the two-hand catch into the observed dribbling hand.
  const fraction = hand ? clamp((age-.165)/(p.actionSpan-.175)) : 0;
  const reach = fraction*fraction*(3-2*fraction);
  const tier = hand ? skillForm(p).handle : 1;
  const height = clamp((s.ballZ-.135)/.89);
  const radius = hand ? 11*ballScale/(actorScale(p)*(1-a.squish)) : 0;
  const lower = -radius-(tier===1?32:tier===0?44:21)*height;
  const out = tier===0?37-3*height:tier===2?26:31;
  const cup = (sign: -1 | 1): Arm => {
    const arm: Arm = [...(sign < 0 ? a.front : a.rear)];
    if (hand) {
      const push=sign<0;
      const v = push ? reach : ease((fraction-.14)/.86);
      arm[0]=(push?-15:23)+v*(push?4:-3);
      arm[1]=-48+v*(push?-2:0)-7*Math.sin(Math.PI*v)*(push?1:0);
      arm[2]=push?-6-(out-12)*v:10+2*v;
      arm[3]=-44+v*((push?lower-7:-40)+44);
      const [sx,sy]=joint(a,sign*8.6,-22);
      balance(arm,sx,sy,arm[2],arm[3],18);
      return arm;
    }
    if (w === 1) return arm;
    const [sx,sy] = joint(a,sign*8.6,-22);
    if (chase) {
      const near = sign < 0;
      const open = clamp(age/.154);
      const mix = (free ? open*open*(3-2*open) : 1)*(1-w);
      const elbow = side ? (near ? -9 : 11) : near ? -23 : 21;
      const palm = free ? (side ? (near ? 3 : 22) : near ? -15 : 12) : x + sign*8;
      arm[0] += (elbow-arm[0])*mix;
      arm[1] += ((side && !near ? -54 : -49)-arm[1])*mix;
      arm[2] += (palm-arm[2])*mix;
      arm[3] += ((free ? -47 : -41)-arm[3])*mix;
      if (!side && free) {
        const arc = Math.sin(Math.PI * open);
        if (near) arm[1] -= 5 * arc;
        else arm[0] += 6 * arc;
      }
      balance(arm,sx,sy,arm[2],arm[3],18);
      return arm;
    }
    const openX = side ? sign < 0 ? 1 : 28 : sign < 0 ? -7 : 20;
    const openY = side ? -54 : -58;
    const goalX = x+sign*(free ? 11 : 8), goalY = y+(free ? -1 : 3);
    const ex = side ? sign < 0 ? -14 : 15 : sign < 0 ? -15 : 23;
    const ey = side ? sign < 0 ? -46 : -52 : -48;
    const start = side ? sign < 0 ? -8 : 19 : sign < 0 ? -17 : 24;
    arm[0] += (start*(1-r)+ex*r-arm[0])*(1-w);
    arm[1] += (-54*(1-r)+ey*r-arm[1])*(1-w);
    arm[2] += (openX*(1-r)+goalX*r-arm[2])*(1-w);
    arm[3] += (openY*(1-r)+goalY*r-arm[3])*(1-w);
    balance(arm,sx,sy,arm[2],arm[3],17);
    return arm;
  };
  if (k.src !== a || !k.copy) { k.src = a; k.copy = { ...a }; }
  const q = k.copy;
  Object.assign(q,{ x:a.x, y:a.y, scale:a.scale, front:cup(-1), rear:cup(1), transfer:true, outletArms:true });
  if (!free && a.ballX != null && a.ballY != null) {
    q.ballX = x+(a.ballX-x)*w;
    q.ballY = y+(a.ballY-y)*w;
    if (hand) {
      q.ballX=x+(-out-x)*reach;
      q.ballY=y+(lower-y)*reach;
    }
    bindGrip(cam,p,q,[q.ballX,q.ballY]);
  }
  k.contact ??= {};
  return { ...m, pose:q, contact:k.contact, wristMoved:moved };
}
