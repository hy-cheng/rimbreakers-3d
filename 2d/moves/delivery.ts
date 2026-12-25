import { EWebAction as A, WebActionFlags, type MatchState, type PlayerState } from '../../../sim/types';
import type { Arm, Leg } from '../body';
import type { ActionPoseResult, WebActionPoseInput } from './actionPoses';
import type { JointPose } from '../poseBlend';
import type { CourtCamera } from '../../court';
import { clearLaunch } from './longPass';
import { lastInboundGrip } from '../ball';

// The free ball and its first attached frames must agree on which side of
// the receiver faces the camera. VFX owns the validated pass lifetime.
export const farReturn = new WeakMap<CourtCamera, {
  receiver: number; serial: number; passer: number; live: number;
}>();

// Hip height, lean, shoulder width, then throwing arm, guide arm and feet.
// Arms use hip-relative heights. The final coordinate adds forward reach in
// profile, so a two-handed push stays narrow when seen straight on.
type Reach = [ex: number, ey: number, wx: number, wy: number, roll: number, depth: number];
type Frame = [number, number, number, Reach, Reach, [Leg, Leg]];
type Take = [load: Frame, contact: Frame, follow: Frame, settle: Frame];
const set: [Leg, Leg] = [[-15,-23,-18,-5,0],[16,-22,19,-5,0]];
const step: [Leg, Leg] = [[-12,-21,-24,-9,.44],[24,-22,24,-5,0]];
const split: [Leg, Leg] = [[-9,-23,-28,-15,.8],[22,-27,26,-5,0]];
const ready: Frame = [-38,.12,.91,[22,-9,16,-15,1,7],[-21,-9,-14,-15,-1,7],set];
const pocket: Frame = [-36,.15,.95,[23,-9,10,-17,.5,10],[-22,-9,-10,-17,-.5,10],set];
// Keep the lead sneaker planted while the trailing heel peels up and
// comes back down. A moving passer gets the running legs in cartoonRig.
const plant: [Leg, Leg] = [[-11,-22,-19,-5,0],[16,-22,18,-5,0]];
const push: [Leg, Leg] = [[-9,-23,-19,-7,.27],[15,-23,18,-5,0]];
const roll: [Leg, Leg] = [[-7,-23,-17,-9,.43],[16,-23,18,-5,0]];
const reset: Frame = [-38,.12,.92,[20,-9,19,2,2.5,8],[-19,-10,-16,1,-2.5,7],plant];

const takes = {
  chest: [
    [-36,.11,.9,[21,-8,10,-19,.5,12],[-21,-8,-10,-19,-.5,12],plant],
    [-40,.23,.94,[19,-18,10,-24,1.2,31],[-19,-18,-10,-24,-1.2,31],push],
    [-41,.29,.9,[17,-20,16,-22,2,31],[-17,-20,-16,-22,-2,31],roll],
    reset,
  ],
  bounce: [
    [-35,.18,.76,[22,-7,17,-12,.8,8],[-18,-11,-7,-13,-.6,14],plant],
    [-34,.42,.9,[20,-12,16,0,1.95,25],[-20,-11,-23,-4,-2,4],push],
    [-35,.45,.78,[18,-9,16,5,2.54,24],[-22,-15,-26,-7,-2,-1],roll],
    reset,
  ],
  lob: [
    [-36,-.1,.81,[22,-25,13,-41,.2,5],[-19,-22,-7,-37,-.3,9],plant],
    [-43,.06,.9,[19,-35,14,-52,.3,12],[-20,-31,-10,-44,-.6,14],push],
    [-42,.17,.79,[21,-33,18,-42,1.55,20],[-19,-18,-22,-9,-2,9],roll],
    reset,
  ],
  whip: [
    [-36,-.13,.76,[24,-11,21,-17,.8,5],[-14,-13,-9,-16,-.2,13],plant],
    [-38,.19,.96,[18,-15,8,-16,1.3,26],[-17,-12,-15,-7,-2,5],push],
    [-37,.3,.74,[10,-15,-7,-18,1.9,30],[-19,-12,-23,-6,-1.8,-2],roll],
    reset,
  ],
  baseball: [
    [-38,-.19,.74,[23,-24,16,-34,-.5,2],[-15,-21,-12,-24,-1,20],plant],
    [-42,.17,.9,[19,-29,12,-31,.7,25],[-17,-14,-11,-8,-2,8],push],
    [-38,.41,.77,[15,-20,2,-14,2.2,31],[-15,-10,-23,-5,-2,-3],roll],
    reset,
  ],
  catchSet: [
    ready,
    [-40,.22,.97,[20,-19,12,-25,.2,35],[-17,-19,-12,-25,-.2,35],set],
    [-34,.06,1,[24,-8,10,-16,.6,12],[-23,-8,-10,-16,-.6,12],set],
    pocket,
  ],
  catchMove: [
    [-40,.29,.76,[25,-18,27,-21,.8,20],[-21,-11,-15,-16,-1,12],split],
    [-42,.4,.79,[24,-22,17,-25,.4,36],[-13,-21,-6,-25,-.3,36],split],
    [-35,.28,.88,[25,-7,13,-11,1.1,15],[-18,-12,-7,-13,-.7,18],step],
    [-41,.33,.77,[24,-12,22,-3,1.7,19],[-17,-16,-29,-10,-2,0],
      [[-1,-29,-13,-5,0],[25,-39,18,-20,.65]]],
  ],
} satisfies Record<string, Take>;
type Kind = keyof typeof takes;

// Lock the native delivery on entry so a cutting target can't change it mid-swing.
function select(p: PlayerState): Kind {
  if (p.actionId === A.CatchBall) return Math.hypot(p.vx, p.vy) > 1.2 ? 'catchMove' : 'catchSet';
  if (p.actionId === A.PassBounce) return 'bounce';
  if (p.actionId === A.PassLob) return 'lob';
  if (p.pose === 'OB_Pass_Baseball') return 'baseball';
  if (p.pose === 'OB_Pass_Whip') return 'whip';
  return 'chest';
}

const choices = new Map<number, { serial: number; action: A; live: number; kind: Kind; moving: number; sideLoad?: boolean; snap?: boolean; peel?: number }>();
export function deliveryPose(p: PlayerState, s: MatchState, view: WebActionPoseInput['view'], forwardX?: number, dir = 1, depth = 0): ActionPoseResult | undefined {
  const catching = p.actionId === A.CatchBall;
  if (!catching && p.actionId !== A.PassChest && p.actionId !== A.PassBounce && p.actionId !== A.PassLob) {
    choices.delete(p.index);
    return;
  }
  let choice = choices.get(p.index);
  if (!choice || choice.serial !== p.actionSerial || choice.action !== p.actionId || s.live < choice.live) {
    const moving = Math.max(0, Math.min(1, (Math.hypot(p.vx,p.vy)-1.2)/1.8));
    choice = { serial: p.actionSerial, action: p.actionId, live: s.live, kind: select(p), moving };
    choices.set(p.index, choice);
  }
  choice.live = s.live;
  const { kind, moving } = choice;
  const track: Take = takes[kind];
  // The catch starts 165 ms before possession. Passes can skip windup,
  // in which case the first drawing must already show release.
  const released = !!(p.actionFlags & WebActionFlags.ReleasePassed);
  const contact = catching ? .165 : Math.max(0, p.actionSpan - .4);
  const loading = catching ? p.actionAge < contact : !released;
  const after = (p.actionAge - contact) / Math.max(.001, p.actionSpan - contact);
  const follow = kind === 'chest' ? .25 : kind === 'bounce' ? .30 : .36;
  const i = loading ? 0 : after < follow ? 1 : 2;
  const a = track[i], b = track[i+1];
  const u = Math.max(0, Math.min(1, loading ? p.actionAge / Math.max(.001, contact) :
    i === 1 ? after / follow : (after - follow) / (1 - follow)));
  const t = u*u*(3-2*u);
  const mix = (x: number, y: number) => x + (y-x)*t;
  const hip = mix(a[0], b[0]);
  const hand = p.actionSide || 1;
  const side = view === 'side';
  const sign = view === 'front' ? -hand : hand;
  // The wrist selects the throwing slot. The throw goes along the
  // body heading even when the shirt turns through three-quarter.
  const bounce = kind === 'bounce' && forwardX != null && !s.ultimate && !s.oop && !s.blocked && !p.stun && !p.down;
  const forward = bounce ? Math.min(1, Math.max(-1, forwardX)) : side ? 1 : sign;
  const exposure = forward * forward;
  const lowThrow = bounce && moving === 0;
  const slot = lowThrow ? hand * dir * (view === 'back' ? 1 : -1) : sign;
  // Reflect the lateral distance on a left-handed push, never its depth.
  // Swapping arm slots alone would send the near elbow across the chest.
  const lateral = catching ? 1 : sign;
  function arm(n: 3 | 4): Arm {
    const v = (j: number) => mix(a[n][j], b[n][j]);
    const reach = v(5);
    if (lowThrow) {
      const breadth = -hand*dir*depth;
      const u = Math.min(1, Math.max(0,(Math.abs(forward)-.16)/.5));
      const swing = u*u*(3-2*u);
      const cross = Math.max(0,-breadth)*swing;
      const lane = (n === 3 ? .51 : .58) * (breadth-swing*Math.min(0,breadth));
      const ex = v(0)*breadth*.65 + forward*reach*.46 + (n === 3 ? 10 : -25)*cross;
      const wx = v(2)*lane + forward*(n === 3 ? reach*(1+.66*cross) : reach - 10*swing) - (n === 4 ? 18*cross : 0);
      const y = .16*reach*depth;
      const ey = hip + v(1) + .5*y;
      const wy = hip + v(3) + y;
      // The off palm clears the throw by folding back to the ribs.
      // A withdrawing guide crossing a forward wrist needs vertical room.
      if (n === 4 && choice?.peel && released && i === 1 && breadth < 0 && !side) {
        const room = Math.min(1, -breadth * 2);
        const fold = room * (1 - t);
        // When rolling out of the low hold the forearm is already
        // crossing the lane. Directly from the high fake, let the far
        // guide drop under the punching arm.
        const under = choice.peel > 0 ? 0 : Math.min(1, Math.max(0, -depth * 1.8));
        return [ex+(15-5*under-ex)*fold, ey+(hip-19+12*under-ey)*fold,
          wx+(11-wx)*fold, wy+(hip-18+16*under-wy)*fold, 'open',v(4)*slot];
      }
      return [ex,ey,wx,wy,released && i===1 && n===3 ? 'flick' : 'open',v(4)*slot];
    }
    const spread = side ? .48*lateral : sign;
    const x = side ? reach : 0;
    const y = side ? 0 : reach * (view === 'front' ? .16 : -.16);
    // In profile the retreating guide crosses directly below its elbow.
    // Open it below the ribs through follow-through. Key 4 is always the
    // free arm here, even when a left-hand throw swaps the painted slots.
    const drop = side && kind === 'whip' && n === 4 && released
      ? moving*(i === 1 ? 4-t : 3*(1-t)) : 0;
    return [v(0)*spread+x*.5, hip+v(1)+y*.5, v(2)*spread+x, hip+v(3)+y+drop,
      !catching && released && i === 1 && (n === 3 || kind === 'chest') ? 'flick' : 'open', v(4)*(side ? lateral : sign)];
  }
  function leg(n: 0 | 1): Leg {
    const v = (j: number) => mix(a[5][n][j], b[5][n][j]);
    const spread = bounce ? .77 + .23*exposure : side ? 1 : sign*.77;
    return [v(0)*spread,v(1),v(2)*spread,v(3),v(4)*forward];
  }
  const load = Math.min(1, Math.max(0, (p.actionAge + 1/60) / .075));
  const press = bounce ? load*load*(3 - 2*load) : 1;
  const pitch = mix(a[1],b[1]);
  const lean = (bounce ? .18 + (pitch-.18)*press : pitch)*forward;
  const width = bounce ? 1 - .23*exposure : side ? .77 : 1;
  return {
    hip, lean, twist: mix(a[2],b[2])*width, tilt: -.25*lean,
    squish: (40+hip)*.005, mood: 'focus',
    rear: arm(slot > 0 ? 3 : 4), front: arm(slot > 0 ? 4 : 3),
    left: leg(bounce || forward > 0 ? 0 : 1), right: leg(bounce || forward > 0 ? 1 : 0),
    ballHand: catching || kind === 'chest' ? 'both' : hand < 0 ? 'left' : 'right',
  };
}

type ReleasePose = JointPose & { profileSleeve?: boolean; clip?: string; squish?: number; jabStance?: number; heldPump?: boolean; pumpSeat?: number };
type DeliveryDrawing = ReleasePose & Pick<ActionPoseResult, 'grip' | 'ballHand'>;

// A catch can turn straight into a chest pass before the body finishes
// facing its new target. Keep the last two-hand socket in screen space.
interface ReturnFeed {
  id: number; serial: number; live: number; axis: number; x: number; y: number;
  held?: { x:number; y:number };
}
const returns = new WeakMap<CourtCamera, ReturnFeed>();

export function quickReturn(cam: CourtCamera, p: PlayerState, s: MatchState) {
  const feed = returns.get(cam);
  if (feed && p.index === feed.id && p.actionSerial === feed.serial &&
      s.live >= feed.live && s.live-feed.live < .4 && !s.oop && !s.ultimate && !p.down && !p.stun &&
      p.actionId === A.PassChest && p.pose === 'OB_Pass_Chest') return feed;
}

// Move the ball from the dribble pocket into the release lane during the
// brief gather. The simulation resumes ownership on the release frame.
export function settleDelivery(a: DeliveryDrawing, previous: ReleasePose | undefined, p: PlayerState,
  cam: CourtCamera, s: MatchState) {
  const gather = !(p.actionFlags & WebActionFlags.ReleasePassed);
  if (gather && previous?.poseAction === 'catch' && p.index === s.owner && !s.ultimate && !s.oop &&
      p.actionId === A.PassChest && p.pose === 'OB_Pass_Chest') {
    const q = s.players[p.actionPartner];
    if (q) {
      const dx = q.x-p.x, dy = q.y-p.y, right = cam.lens.matrixWorld.elements;
      const axis = (dx*right[0]+dy*right[2])/Math.max(.1,Math.hypot(dx,dy));
      returns.set(cam,{id:p.index,serial:p.actionSerial,live:s.live,axis,x:0,y:-54,held:lastInboundGrip(cam,p,s)});
    }
  }
  const feed = quickReturn(cam,p,s);
  const choice = choices.get(p.index);
  // A side-to-front turn can reverse the arm slots on the release drawing.
  // Let the loaded hand finish the throw while the guide peels away.
  const carryAcross = cam.getCameraMode() === 'sideline' && !gather && p.index === s.owner &&
    choice?.sideLoad && choice.serial === p.actionSerial && p.pose === 'OB_Pass_Baseball' &&
    a.view === 'front' && p.actionSide > 0 && !s.ultimate && !s.oop &&
    !s.blocked && !p.stun && !p.down && s.message !== 'PASS TIP';
  const flip = previous && previous.dir !== a.dir;
  const t = Math.min(1, p.actionAge / Math.max(.01, p.actionSpan - .4));
  const high = p.actionId === A.PassLob || p.pose === 'OB_Pass_Baseball';
  const low = p.actionId === A.PassBounce;
  if (low && gather && choice && choice.serial === p.actionSerial &&
      previous && (previous.heldPump || previous.pumpSeat != null) &&
      a.view !== 'side' && !flip && previous.view === a.view)
    choice.peel = previous.heldPump ? 1 : -1;
  // The guide and throwing palm share the pickup. Keep their physical
  // slots as a side-on release rotates onto the rear shirt.
  if (low && choice?.moving === 0 && a.view === 'back' && previous &&
      (previous.view !== 'back' || previous.profileSleeve) &&
      !s.ultimate && !s.oop && !s.blocked && !p.stun && !p.down) {
    a.profileSleeve = true;
    [a.front, a.rear] = [a.rear, a.front];
  }
  // On a set pass the shoulder moves over the receiving foot. The
  // release can precede full extension, especially off a pump fake.
  if (low && previous && !flip && p.index === s.owner && p.team === s.team &&
      !s.ultimate && !s.oop && !s.blocked && !p.stun && !p.down && !p.air &&
      p.z <= .04 && Math.hypot(p.vx,p.vy) < .2 && previous.right[3] >= -5.2 &&
      previous.left[2] < -7 && previous.right[2] > 7) {
    const up = a.hip - previous.hip;
    a.hip = previous.hip + Math.max(-1, Math.min(1,up));
    // Use the jab exit’s pressure ramp to blend the triple-threat hold
    // into normal handling support as the trailing heel peels.
    if (p.actionAge < .10 && (previous.clip?.startsWith('TT_') || previous.jabStance != null)) {
      const u = Math.min(1,(p.actionAge + .008)/.075);
      a.jabStance = u*u*(3-2*u);
    }
    const width = (1+.6*(previous.squish ?? 0)) / (1+.6*(a.squish ?? 0));
    for (const side of ['left','right'] as const) {
      const foot = a[side], prior = previous[side];
      const turn = foot[4];
      const angle = prior[4]+Math.min(.095,Math.max(-.095,turn-prior[4]));
      const x = prior[2]*width + 5*(Math.sin(angle)-Math.sin(prior[4]));
      const kneeX = foot[0] + .48*(x-foot[2]);
      const kneeY = foot[1] + .45*(a.hip-previous.hip-up);
      foot[0] = prior[0] + Math.max(-1,Math.min(1,kneeX-prior[0]));
      foot[1] = prior[1] + Math.max(-1,Math.min(1,kneeY-prior[1]));
      foot[2] = x;
      foot[3] = prior[3]+Math.min(1,Math.max(-1,foot[3]-prior[3]));
      foot[4] = angle;
    }
  }
  // Carry the pocket through a camera mirror. Both hands converge from
  // the same side of the picture before the ball leaves the fingertips.
  const startX = previous ? (flip ? -1 : 1)*(previous.front[2]+previous.rear[2])*.5 : 0;
  const target = feed ? 16*feed.axis*a.dir : a.view === 'side' ? 17 : 8;
  // Use the held contact and actual gather clock. Finish a full gather
  // with the original extension. A direct release still skips this path.
  const held = gather && feed?.held;
  const push = Math.min(1, p.actionAge / Math.max(.05, p.actionSpan - .4 - 1/60));
  const stride = feed ? 17 : 8;
  const x = held ? held.x * a.dir * (1-push) + target * push : Math.min(startX+stride,Math.max(startX-stride,target));
  // A short low pass can start at the rib cage. In the first gather
  // carry the ball forward from that real two-hand pocket.
  const seat = previous?.heldPump ? (previous.front[3]+previous.rear[3])*.5 : previous?.pumpSeat;
  const descent = low && gather && !flip && seat != null && choice?.moving === 0
    ? Math.max(-47, Math.min(-42,seat + 2.8)) : -42;
  const y = held ? held.y * (1-push) + (-46 - 8*t) * push : high ? -54 - 14*t : low ? descent : -46 - 8*t;
  const sin = Math.sin(a.lean), cos = Math.cos(a.lean);
  for (const side of [-1,1]) {
    const arm = side < 0 ? a.front : a.rear;
    const sx = 22*sin + side*8.6*a.twist*cos;
    const sy = a.hip - 22*cos + side*8.6*a.twist*sin;
    let wx = gather ? x + side*8 : arm[2];
    let wy = gather ? y + 3 : arm[3];
    if (carryAcross && p.actionAge < .36) {
      const u = Math.max(0, Math.min(1, (p.actionAge-.115)/.13));
      const v = Math.max(0, Math.min(1, (p.actionAge-.245)/.115));
      const release = side > 0;
      wx = (1-v)*(release ? 18+9*u : -12-5*u) + v*wx;
      wy = (1-v)*(release ? -56+13*u : -48+6*u) + v*wy;
      arm[0] = (1-v)*(release ? 14+2*u : -17) + v*arm[0];
      arm[1] = (1-v)*(release ? -48+2*u : -51) + v*arm[1];
      arm[2] = wx;
      arm[3] = wy;
      arm[4] = release && u < 1 ? 'flick' : 'open';
      arm[5] = (1-v)*(release ? .9+1.1*u : -1.8) + v*arm[5];
    }
    if (feed && !gather && p.actionAge < .42) {
      const aim = feed.axis*a.dir;
      const drop = Math.max(0,Math.min(1,(p.actionAge-.15)/.15));
      const back = Math.min(1,Math.max(0,(p.actionAge-.19)/.22));
      wx = (1-back)*(aim*(25-6*drop)+side*(8-4*Math.abs(aim)))+back*wx;
      wy = (1-back)*(-55+9*drop)+back*wy;
      if (Math.abs(aim) < .4) {
        // Head-on, separate the palms around the outgoing ball.
        const u = Math.min(1,Math.max(0,(p.actionAge-.15)/.10));
        wx = u*wx+(1-u)*((feed.x+feed.axis*18)*a.dir+side*7);
        wy = u*wy+(1-u)*(feed.y+2);
      }
    }
    // An immediate covered whip skips the gather. Reach only from an
    // extended dribble that can meet the launch inside the travel limit.
    let keepElbow = 0;
    if (side > 0 && choice?.kind === 'whip' && choice.serial === p.actionSerial &&
        p.actionSpan < .41 && p.actionSide > 0 && !gather && p.index === s.owner &&
        !s.ultimate && !s.oop && !p.down && !p.stun && !s.blocked && s.message !== 'PASS TIP' &&
        p.actionAge < (cam.getCameraMode() === 'sideline' ? .29 : .2) && a.view !== 'front' && previous && !flip) {
      const opening = choice.snap === undefined;
      if (opening) {
        const q = s.players[p.actionPartner];
        choice.snap = previous.poseAction === 'dribble' && previous.rear[2] > 20 &&
          Math.hypot(previous.rear[2] - 39, previous.rear[3] + 60) < 17.6 &&
          arm[4] === 'flick' && !!q && q.team === p.team && !clearLaunch(s, 0) &&
          (cam.project(q.x, q.y).x - cam.project(p.x, p.y).x) * a.dir > 0;
      }
      if (choice.snap && cam.getCameraMode() === '2k') {
        const u = Math.max(0, (p.actionAge - .07) / .13);
        const w = 1 - u*u*(3 - 2*u);
        wx += (39 - wx)*w;
        wy += (-60 - wy)*w;
      } else if (choice.snap) {
        // In profile, lower the elbow as the wrist returns past the chest.
        const u = opening ? 0 : Math.min(1, Math.max(0, (p.actionAge - .022) / .26));
        keepElbow = Math.min(1, u*2.7, (1 - u)*3);
        wx = 39*(1 - u) + Math.max(10, wx)*u;
        wy = -60*(1 - u) + Math.max(-46, wy)*u;
      }
    }
    if (previous) {
      const from = (flip ? -side : side) < 0 ? previous.front : previous.rear;
      const ox = flip ? -from[2] : from[2], oy = from[3];
      const factor = Math.min(1, (feed ? 18 : 16) / Math.max(1, Math.hypot(wx-ox,wy-oy)));
      wx = ox + (wx-ox)*factor;
      wy = oy + (wy-oy)*factor;
    }
    const dx = wx-sx, dy = wy-sy;
    const scale = Math.min(1, 34 / Math.max(1,Math.hypot(dx,dy)));
    wx = sx + dx*scale;
    wy = sy + dy*scale;
    const midX = (sx+wx)*.5, midY = (sy+wy)*.5;
    const bx = gather ? side*7 : (arm[0]-(sx+arm[2])*.5)*(1-keepElbow) + keepElbow*2;
    const by = gather ? 8 : (arm[1]-(sy+arm[3])*.5)*(1-keepElbow) + keepElbow*11;
    const dot = Math.abs((wx-sx)*bx+(wy-sy)*by)*.5;
    const room = Math.max(0, 17.5**2 - ((wx-sx)**2 + (wy-sy)**2)*.25);
    const k = Math.min(1, room / Math.max(.001,Math.sqrt(dot*dot+room*(bx*bx+by*by))+dot));
    arm[0] = midX + bx*k;
    arm[1] = midY + by*k;
    arm[2] = wx;
    arm[3] = wy;
  }
  if (gather) a.grip = [(a.front[2]+a.rear[2])*.5,(a.front[3]+a.rear[3])*.5-3];
  if (gather && low && choice?.moving === 0 && a.grip && !p.down && !p.stun &&
      !s.ultimate && !s.oop && !s.blocked && !p.air && p.z<=.04) {
    // Keep the original ball contact. Cup the rim with the thrower's wrist
    // above the guide in the rear view so their arcs separate on release.
    const turn = (p.actionSide || 1)*a.dir;
    const near = a.view === 'side' && turn > 0;
    const deep = a.view === 'back' && !a.profileSleeve && turn < 0;
    const spread = deep ? 3.4 : near ? 4.6 : 6;
    const tilt = deep ? 6.3 : near ? 4 : 0;
    for (const side of [-1,1]) {
      const arm = side < 0 ? a.front : a.rear;
      const dstX = a.grip[0] + side*spread;
      const dstY = a.grip[1] + (deep ? 1.9 : near ? 3 : 1) + side*tilt;
      const dx = dstX - arm[2], dy = dstY - arm[3];
      arm[0] += .4*dx;
      arm[1] += .4*dy;
      arm[2] = dstX;
      arm[3] = dstY;
    }
  }
  // The centred pocket aims at 8. A low-rate sample can miss the full side
  // load at 17 and see only the wrist returning through 10–11.
  if (gather && choice?.kind === 'baseball' && a.grip) choice.sideLoad ||= a.grip[0] > 9;
  if (gather && feed && a.grip) {
    feed.x = a.grip[0]*a.dir;
    feed.y = a.grip[1];
  }
}

