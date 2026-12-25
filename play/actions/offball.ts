import { EWebAction as A, PlayPhase, WebActionFlags as F, type MatchState, type PlayerState } from '../../../../src/sim/types';
import { inMotion } from '../../../../src/render/2d/anticipation';
import type { Side } from '../../../../src/render/toon/roster';
import type { Phrase, Phrases } from './score';
import { actionLayer } from './curves';
import type { Vector3 } from 'three';
import { ankleY, hipY, kneeY, legJoint, smooth, v } from '../../../../src/render/toon/mesh';
import { place, reach, yawPitch, type Pose } from '../../../../src/render/toon/rig';
import { soleHeight } from '../../../../src/render/toon/shoes';

const fade = (x:number) => Math.max(0, Math.min(1, x));
const passing = (a:A) => a === A.PassChest || a === A.PassBounce || a === A.PassLob || a === A.JumpPass;

// One reader per athlete. Sample on every step so the first load uses the
// incoming displacement. The driver owns contact, the hand and both pins.
export function createOffballCue() {
  let time = -Infinity, x = 0, y = 0, vx = 0, vy = 0;
  let serial = -1, owner = -1, lead:Side|undefined, cancelled = false;
  let weight = 0;
  return (s:MatchState, p:PlayerState, hand:Side, leftPinned:boolean, rightPinned:boolean,
          reserved:boolean, init:boolean): {side:Side, weight:number}|undefined => {
    const dt = s.live - time;
    const fresh = init || dt <= 0 || dt > .08;
    const dx = fresh ? p.vx : (p.x - x) / dt, dy = fresh ? p.vy : (p.y - y) / dt;
    const steady = !fresh && Math.hypot(dx - vx, dy - vy) < 1.2 * dt;
    time = s.live; x = p.x; y = p.y; vx = dx; vy = dy;
    const start = fresh || serial !== p.actionSerial;
    if (start) {
      serial = p.actionSerial; owner = s.owner; lead = undefined; cancelled = false; weight = 0;
    }
    const a = p.actionId;
    if (a !== A.CallForBall && a !== A.Cut && a !== A.BallProtect) return;
    const speed = Math.hypot(dx, dy);
    const lateral = dx * p.faceY - dy * p.faceX;
    const straight = (steady || fresh) && speed > 1.85 && dx * p.faceX + dy * p.faceY > .94 * speed;
    const across = (q:{x:number, y:number}) => (q.x - p.x) * p.faceY - (q.y - p.y) * p.faceX;
    const gap = (q:PlayerState) => Math.hypot(q.x - p.x, q.y - p.y);
    // A released pass or ownership change can precede 60.
    // Never revive the gesture when a stale call or cut survives the catch.
    if (reserved || s.stop || s.ultimate || s.phase !== PlayPhase.Carry || s.owner !== owner ||
        p.stun || p.down || p.air || p.z > .03 || p.actionFlags & (F.TwoHanded | F.Airborne | F.Ultimate))
      cancelled = true;
    if (cancelled || p.actionPhase >= 1) return;
    const change = inMotion(s,owner)?.different;

    if (a === A.BallProtect) {
      const threat = s.players[p.actionPartner];
      if (owner !== p.index || !threat || threat.team === p.team || straight) return;
      // The shield can start on a crossing bounce. Wait for a real pocket.
      const lane = hand * ((s.ballX - p.x) * p.faceY - (s.ballY - p.y) * p.faceX);
      // As the defender runs past, ease the arm back before a new load.
      // A wrist inside one ball radius is still in transit across the body.
      const distance = gap(threat);
      const separating = ((threat.x - p.x) * (threat.vx - dx) + (threat.y - p.y) * (threat.vy - dy)) /
        Math.max(.01, distance);
      const pressure = fade((1.55 - distance - .15 * Math.max(0, separating)) / .55);
      const guard = fade(-hand * across(threat) / .16);
      const exit = change ? fade(change.until / .10) : 1;
      const cover = pressure * guard * fade((lane - .12) / .12) * fade((3 - speed) / 1.4) * exit;
      if (cover > 0) return {side: hand, weight: cover * (p.actionFlags & F.ContactActive ? 1 : .75)};
      return;
    }

    const passer = s.players[owner];
    if (!passer || owner === p.index || passer.team !== p.team || p.actionPartner !== owner) {
      cancelled = true;
      return;
    }
    const holder = passer.actionId;
    const windup = passing(holder);
    const send = change && passing(change.action) ? change.until : Infinity;
    if (a === A.CallForBall) {
      const lane = across(passer);
      const liveHandle = holder === A.Dribble || holder === A.BallProtect || holder === A.Hesitation ||
        holder === A.Crossover_L || holder === A.Crossover_R;
      if (start) {
        // CallForBall carries the player's usual hand, even when the
        // passer is on the other side. Offer the palm facing the feed.
        const approach = (passer.vx - dx) * p.faceY - (passer.vy - dy) * p.faceX;
        const facing = (passer.x - p.x) * p.faceX + (passer.y - p.y) * p.faceY;
        if (p.actionPhase <= .14 && send > .12 && facing > -.15 * gap(passer) &&
            Math.abs(lane) > .32 && lane * (lane + .24 * approach) > 0)
          lead = lane > 0 ? 1 : -1;
      }
      if (!lead || !(liveHandle || windup && weight > 0) || straight || speed >= 6 || lead * lane <= 0 ||
          s.players.some(q => q.team !== p.team && gap(q) < (start ? 2.35 : 1.4))) {
        cancelled = true;
        return;
      }
      // Only lower an existing offer during the windup. Pass flight and
      // intake keep exclusive control, including a named early catch.
      weight = windup ? Math.max(0, weight - dt * 15) : fade((6 - speed) / 1.25) * fade(send / .13);
      if (weight > .001) return {side: lead, weight};
      cancelled = true;
      return;
    }

    // Cut carries no side. Start only on a real change of travel over the
    // outside shoe. Keep that direction through unloading and serial tails.
    if (windup && passer.actionPartner === p.index) {
      cancelled = true;
      return;
    }
    const breaking = !fresh && !steady && speed > .25 && speed < 2.8 &&
      Math.abs(lateral) > Math.max(.22, .15 * speed);
    if (!lead && breaking && p.actionPhase < .36 && (lateral > 0 ? rightPinned : leftPinned))
      lead = lateral > 0 ? 1 : -1;
    if (!lead || p.actionPhase >= .65) return;
    if (straight || lead * lateral < -.22) {
      cancelled = true;
      return;
    }
    const target = fade((2.8 - speed) / .95) * fade((lead * lateral - .06) / .36);
    weight += (target - weight) * (1 - Math.exp(-24 * dt));
    const gain = weight * fade(send / .10);
    if (gain > .001) return {side: lead, weight: gain};
  };
}

const offball = {
  // Basketpass F82–89. Show one open target, elbow first. The runner's
  // opposite arm still pumps. The unserved hand is down before the hold.
  67: { lead: 'action', keys: [
    [0,     0,   0,   0,   [0,   [.34,-.91, .22], [-.08,-.23,.97]]],
    [3/24,  1,   1,   -.6, [.25, [.45,-.88, .15], [ .08,-.09,.99]]],
    [6/24,  1.7, 3.2,  .4, [.64, [.66,-.66, .36], [ .17, .38,.91]]],
    [9/24,   .4, 5.6, 2.1, [.88, [.73,-.27, .63], [ .28, .70,.65]]],
    [12/24,-1.2, 7.1, 3.4, [.97, [.79, .08, .61], [ .33, .87,.37]]],
    [14/24,-1.1, 6.4, 3.1, [.96, [.76, .15, .63], [ .40, .79,.46]]],
    [16/24,  .1, 4.8, 1.9, [.87, [.71,-.04, .70], [ .31, .59,.75]]],
    [19/24, 1.2, 1.8,  .2, [.52, [.55,-.65, .52], [ .03, .23,.97]]],
    [22/24, 0,   0,   0,   [0,   [.36,-.92, .14], [-.09,-.33,.94]]],
    [1,     0,   0,   0],
  ] },

  // 127_15 and the near-block cut. The hips lead the change of bearing.
  // Fold the inside arm back as the outside forearm drives through.
  68: { lead: 'action', keys: [
    [0,   0,    0,    0],
    [.08, 1.3, -1.2,  .8, [.19, [.39,-.86, .33], [-.12, .19,.97]], [.16, [.42,-.85,-.32], [ .16,-.48,.86]]],
    [.17, 3.1, -3.5, 1.2, [.39, [.47,-.79, .39], [-.19, .33,.92]], [.32, [.48,-.77,-.42], [ .21,-.63,.75]]],
    [.24, 5.3, -2.3, -.4, [.51, [.56,-.81, .14], [-.11,-.12,.98]], [.46, [.52,-.81,-.26], [ .12,-.36,.92]]],
    [.31, 6.4,  1.4,-2.6, [.59, [.48,-.86,-.20], [ .06,-.46,.89]], [.56, [.42,-.91, .04], [-.13, .16,.98]]],
    [.39, 5.1,  5.2,-3.1, [.54, [.37,-.80,-.48], [ .14,-.71,.69]], [.53, [.34,-.88, .31], [-.18, .47,.86]]],
    [.47, 3.2,  5.7,-1.6, [.33, [.32,-.80,-.52], [ .08,-.62,.78]], [.35, [.32,-.85, .41], [-.15, .52,.84]]],
    [.56,  .7,  1.9, -.3, [.12, [.34,-.90,-.27], [ .03,-.34,.94]], [.10, [.31,-.91, .28], [-.12, .31,.94]]],
    [.65, 0,    0,    0],
    [1,   0,    0,    0],
  ] },

  // Handler/BallProtect and UpAndUnder F9–14. The existing carrier turn
  // keeps the ball away. Fold only the free elbow, open low, then recoil.
  70: { lead: 'hand', keys: [
    [0,     0,   0,  0,   undefined, [0,   [.40,-.90, .16], [-.11, .04,.99]]],
    [3/24,  0,   0,  0,   undefined, [.32, [.39,-.92, .03], [-.08,-.33,.94]]],
    [6/24,  0,   0,  0,   undefined, [.68, [.45,-.86,-.19], [-.01,-.61,.79]]],
    [9/24,  0,   0,  0,   undefined, [.87, [.55,-.81,-.22], [ .13,-.69,.71]]],
    [12/24, 0,   0,  0,   undefined, [.89, [.67,-.73,-.12], [ .31,-.54,.78]]],
    [15/24, 0,   0,  0,   undefined, [.85, [.72,-.67, .18], [ .36,-.32,.88]]],
    [18/24, 0,   0,  0,   undefined, [.68, [.58,-.78, .23], [ .03, .18,.98]]],
    [21/24, 0,   0,  0,   undefined, [.33, [.43,-.89, .14], [-.18, .28,.94]]],
    [1,     0,   0,  0,   undefined, [0,   [.38,-.92, .09], [-.12,-.08,.99]]],
  ] },
} satisfies Phrases;
export default offball;

// X19 F0–7. Let the inviting hand come down to the incoming lane while
// the other elbow finishes its backswing outside the hip. The driver owns
// the actual intercept and the two-handed grip.
const movingTarget: Phrase = {keys: [
  [0,    .2,  6,  2.4, [.90,[.73,-.27,.63],[.30,.72,.62]], [.05,[.32,-.94,-.11],[-.08,-.32,.94]]],
  [.24, -.4,  9,  2.9, [.93,[.77,-.12,.62],[.32,.79,.52]], [.16,[.39,-.88,-.29],[ .02,-.56,.83]]],
  [.46,  .2, 13,  2.1, [.92,[.78,-.38,.49],[.33,.68,.65]], [.24,[.39,-.85,-.38],[ .09,-.72,.69]]],
  [.68, 1.3, 18,   .8, [.87,[.78,-.56,.24],[.32,.60,.73]], [.27,[.43,-.78,-.45],[.13,-.83,.54]]],
  [.86, 1.8, 10,  -.4, [.86,[.76,-.64,-.13],[.28,.67,.69]], [.44,[.53,-.78,-.34],[.22,-.80,.56]]],
  [1,   .5,  0,  -.2, [.88,[.76,-.60,-.25],[.30,.68,.66]], [.66,[.56,-.80,-.21],[.21,-.74,.64]]],
]};

// 127_15 F41–65 and X33 F18–30. Arrive from one shoe, settle over
// the next and bring the outside elbow through opposite the lifting knee.
// The actual shoe contacts choose the order. Do not create another step.
const openBreak: Phrase = {keys: [
  [0,   0,  0,  0],
  [.16, 2,  2,  2, [.25,[.45,-.78,.43],[-.17,.31,.94]], [.22,[.48,-.84,-.26],[.13,-.54,.83]]],
  [.32, 6,  7,  4, [.52,[.52,-.80,.27],[-.16,.14,.97]], [.42,[.58,-.78,-.24],[.22,-.48,.86]]],
  [.48, 9, 11,  3, [.70,[.53,-.84,-.10],[.10,-.41,.90]], [.68,[.60,-.77,.20],[.07,.13,.99]]],
  [.60, 9, 12, .4, [.72,[.47,-.83,-.30],[.12,-.60,.78]], [.76,[.52,-.79,.32],[-.18,.35,.92]]],
  [.74, 7,  8, -3, [.60,[.46,-.81,-.38],[.12,-.67,.73]], [.64,[.47,-.79,.37],[-.15,.42,.90]]],
  [.88, 4,  3, -2, [.30,[.38,-.81,-.45],[.09,-.72,.69]], [.39,[.42,-.77,.47],[-.10,.47,.88]]],
  [1,   0,  0,  0],
]};

export function createOpenFlow() {
  const layer = actionLayer();
  let serial = -1, last = -Infinity, owner = -1, prior = 0;
  let x = 0, y = 0, start = -Infinity, support = -Infinity, feed = -Infinity;
  let lead:Side = 1, selected = false, named = false, missed = false;
  const out = {
    side:1 as Side, weight:0, twist:0, roll:0, pitch:0, gaze:0, load:0, shift:0, heel:0, stride:0,
    steer:layer.steer, trail:{at:v(),time:-Infinity},
  };
  return (s:MatchState,p:PlayerState,side:Side,gain:number,left:boolean,right:boolean,
          busy:boolean,init:boolean) => {
    const a = p.actionId;
    if (a !== A.Cut && a !== A.CallForBall) {
      last = -Infinity;
      return;
    }
    const dt = s.live - last;
    const fresh = init || dt <= 0 || dt > .04 || serial !== p.actionSerial;
    const dx = fresh ? p.vx : (p.x - x) / dt, dy = fresh ? p.vy : (p.y - y) / dt;
    const speed = Math.hypot(dx,dy), old = prior;
    x = p.x; y = p.y; last = s.live; prior = speed;
    if (fresh) {
      serial = p.actionSerial; owner = s.owner; out.trail.time = -Infinity;
      // An initial stance has no observed support history. Wait for the next cue.
      selected = named = false; missed = init; start = support = feed = -Infinity;
    }
    const passer = s.players[owner];
    if (missed || !passer || s.owner !== owner || owner === p.index || passer.team !== p.team ||
        p.actionPartner !== owner || busy || p.down || p.stun || p.air || p.z > .03 || s.stop ||
        s.ultimate || s.oop || s.freeze || s.blocked || s.paused ||
        p.actionFlags & (F.Airborne | F.TwoHanded | F.ContactActive | F.Ultimate | F.Signature) ||
        s.players.some(q => q !== p && Math.hypot(q.x-p.x,q.y-p.y) < (q.team === p.team ? 1.7 : 2.1))) {
      missed = true;
      return;
    }
    const carry = s.phase === PlayPhase.Carry;
    const next = inMotion(s,p.index);
    const forecast = inMotion(s,owner)?.different;
    out.load = out.shift = out.heel = out.stride = 0;
    if (a === A.CallForBall) {
      const windup = passer.actionId === A.PassChest;
      // Keep the existing running recovery on a late or straight-ahead pass.
      // Only a live lateral invitation can carry over into the flight.
      const rx = passer.x-p.x, ry = passer.y-p.y;
      if (!selected && carry && gain > .1 && p.actionPhase < .19 && speed > 1.4 && speed < 5.75 &&
          forecast?.action === A.PassChest && side*(rx*dy-ry*dx) > .68*speed*Math.hypot(rx,ry)) {
        selected = true; lead = side; start = s.live;
      }
      if (!selected || (!carry && s.phase !== PlayPhase.Pass)) return;
      if (windup) {
        if (passer.actionPartner !== p.index) { missed = true; return; }
        if (!named) { named = true; feed = s.live; }
      }
      if (!named) {
        if (!carry || forecast?.action !== A.PassChest || !gain) return;
        feed = s.live + forecast.until;
      } else if ((!windup && carry) || s.live-feed > .34) {
        missed = true;
        return;
      }
      const age = s.live-feed;
      const pre = smooth((age+.094)/.094);
      const approach = fade((age+.094)/.33);
      const release = next?.until !== undefined && next.next !== A.CatchBall ? smooth(next.until/.105) : 1;
      layer.sample(offball[67],p.actionPhase,lead,release);
      layer.crossfade(movingTarget,approach,pre);
      out.gaze = .67*smooth((s.live-start)/.13)*(1-smooth((age-.13)/.12))*release;
      out.stride = named ? smooth((speed-1.9)/1.2)*smooth((age-.015)/.055)*release : 0;
    } else {
      const across = dx*p.faceY-dy*p.faceX;
      const passIn = forecast && passing(forecast.action) ? forecast.until : Infinity;
      const until = Math.min(next?.until ?? Infinity,passIn);
      if (!selected && !fresh && carry && gain > 0 && p.actionPhase < .22 && until > .145 &&
          speed > .45 && speed < 2.65 && old-speed > dt*1.8 && side*across > speed*.52 &&
          (side > 0 ? right : left)) {
        selected = true; lead = side; start = s.live;
      }
      if (!selected || (!carry && s.phase !== PlayPhase.Shot)) return;
      const age = s.live-start;
      if (age > .55 || p.actionPhase >= .65 || passing(passer.actionId)) {
        missed = true; return;
      }
      if (support === -Infinity && age < .14 && (lead > 0 ? left : right)) support = s.live;
      const travel = support === -Infinity ? 0 : s.live-support;
      const phase = Math.min(.34,age/.50) + .66*smooth(travel/.39);
      const remaining = smooth(until/.125);
      const exit = remaining*(1-smooth((age-.39)/.15));
      const load = smooth(age/.21)*(1-smooth((travel-.11)/.26))*exit;
      const entry = smooth(age/.095);
      const late = support === -Infinity ? 1-smooth((age-.14)/.10) : 1;
      // Fade from the existing arm position if the pin arrives mid-gesture.
      layer.sample(offball[68],p.actionPhase,lead,(gain+(1-gain)*entry)*exit*late);
      layer.crossfade(openBreak,phase,entry);
      out.load = 4.6*load*late;
      out.shift = lead*load*late*(-1.25+3.9*smooth(travel/.20));
      out.gaze = .38*entry*exit*late;
      out.heel = .255*smooth((travel-.095)/.155)*smooth((speed-.21)/.38)*
        remaining*(1-smooth((age-.46)/.085));
    }
    out.side = lead; out.weight = layer.weight;
    out.pitch = layer.pitch; out.twist = layer.twist; out.roll = layer.roll;
    return out;
  };
}

// The plant stage stabilizes the ankle. Roll the departing shoe afterward,
// around its final forefoot, without changing the next stride's anchors.
export function rollFromCut(pose:Pose,origin:Vector3,live:number,lead:Side,heel:number,
                            trail:{at:Vector3,time:number}) {
  const leg = legJoint(lead === 1 ? -1 : 1);
  const foot = pose[leg+2], post = pose[legJoint(lead)+2];
  const toe = v(0,0,1).applyQuaternion(foot.rotation);
  const up = v(0,1).applyQuaternion(foot.rotation);
  const pitch = Math.atan2(-toe.y,up.y);
  const floor = soleHeight(pitch)*Math.hypot(toe.y,up.y);
  const z = v(0,0,1).applyQuaternion(post.rotation).y;
  const y = v(0,1).applyQuaternion(post.rotation).y;
  const support = post.at.y-soleHeight(Math.atan2(-z,y))*Math.hypot(z,y);
  const height = foot.at.y-floor;
  const lift = heel*(1-smooth(height/4.5))*(1-smooth(support/1.5));
  if (lift <= .0001) return;
  const rolled = foot.rotation.clone().multiply(yawPitch(0,lift));
  const edge = v(0,-ankleY,7.35);
  const target = foot.at.clone().add(edge.clone().applyQuaternion(foot.rotation)).sub(edge.applyQuaternion(rolled));
  target.y = height+soleHeight(pitch+lift)*Math.hypot(toe.y,up.y);
  // A relocated pin can be a full shoe length ahead of the planted ankle.
  // Let the free shoe accelerate into that step as the toe clears the floor.
  const dt = live-trail.time;
  if (height > .25 && dt > 0 && dt < .04) {
    const dx = target.x+origin.x-trail.at.x, dz = target.z+origin.z-trail.at.z;
    const pickup = smooth((Math.hypot(dx,dz)/dt-65)/120);
    const wait = Math.exp(-36*dt)*pickup*(1-smooth((height-1)/4));
    target.x -= wait*dx; target.z -= wait*dz;
  }
  const at = reach(pose,leg,pose[leg].at,target,toe.setY(0).normalize(),
    hipY-kneeY,kneeY-ankleY,v(1).applyQuaternion(foot.rotation));
  place(pose,leg+2,at,rolled);
  trail.at.copy(at).add(origin);
  trail.time = live;
}

// As the trailing shoe reaches its limit, fold before the leg locks.
// Pay the height back through toe-off, without lifting either anchor.
export function offerFold(feet:readonly {at:Vector3,rise:number}[],travel:number) {
  const x = Math.sin(travel), z = Math.cos(travel);
  let reach = 0;
  for (const f of feet) {
    const behind = -(f.at.x*x + f.at.z*z);
    reach = Math.max(reach,smooth((behind-16)/10)*fade(1-f.rise/10));
  }
  return 3.05*reach;
}
