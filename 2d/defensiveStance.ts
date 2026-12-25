import { smoothStep as ramp } from './easing';
import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { Arm, Leg } from './body';
import { offBallArms } from './offBallArms';
import { offBallRun, runRate } from './offBallRun';

// Ease out of a lateral shuffle onto the same travelling clock.
export function defenseRate(speed: number, size = 1, quiet = 0) {
  const shuffle = Math.PI * speed / ((.22 + .164 * speed + .038*ramp(1.45, 2.6, speed)) * (.25 + .75 * size/1.0675));
  const open = Math.max(quiet * ramp(.35, 1.45, speed), ramp(2.65, 4.36, speed));
  return shuffle + (runRate(speed, false, size) - shuffle) * open;
}

// At a slow change of direction both soles can stay down for several
// drawings. Let the hips travel across that short double-support interval.
type Support = { id: string; owner: number; time: number; dir: number; x: number; y: number; l: number; r: number };
const supports = new WeakMap<CourtCamera, Map<number, Support>>();

function settleGuard(cam: CourtCamera, p: PlayerState, s: MatchState, dir: number, size: number,
  speed: number, left: Leg, right: Leg) {
  let group = supports.get(cam);
  const shuffle = p.actionId === EWebAction.GuardShuffleL || p.actionId === EWebAction.GuardShuffleR;
  const air = Math.max(-5 - left[3], -5 - right[3]);
  if (speed >= 1.23 || air >= 1.25 || p.stun || p.down || p.z > .04 || s.phase !== PlayPhase.Carry ||
      !(shuffle || p.actionId === EWebAction.GuardStance || p.actionId === EWebAction.Closeout) ||
      cam.getCameraMode() !== 'sideline') {
    group?.delete(p.index);
    return;
  }
  const last = group?.get(p.index);
  if (!last || last.owner !== s.owner || last.id !== p.id || last.dir !== dir || s.live < last.time || s.live - last.time > .08) {
    group?.delete(p.index);
    if (!shuffle || speed > .65 || air > .4) return;
    if (!group) supports.set(cam, group = new Map());
    group.set(p.index, { id: p.id, owner: s.owner, time: s.live, dir, x: p.x, y: p.y, l: left[2], r: right[2] });
    return;
  }
  last.time = s.live;
  const axis = cam.lens.matrixWorld.elements;
  const travel = ((last.x - p.x) * axis[0] + (last.y - p.y) * axis[2]) * dir * 42 / size;
  const weight = ramp(1.23, .7, speed) * ramp(1.25, .28, air);
  for (const foot of [left, right]) {
    const origin = foot === left ? last.l : last.r;
    const dx = weight * Math.max(-4, Math.min(4, origin + travel - foot[2]));
    foot[2] += dx;
    foot[0] += .47 * dx;
  }
}

// The snapshot has no matchup ID. Use the nearest teammate to the ball
// for containment, and the nearest non-handler opponent for a shoulder check.
export function coverage(p: PlayerState, s: MatchState) {
  const ball = s.players[s.owner];
  if (!ball || s.phase !== PlayPhase.Carry || p.team === s.team) return;
  const dx = ball.x-p.x, dy = ball.y-p.y;
  const d = Math.hypot(dx,dy);
  let mark: PlayerState | undefined, gap = Infinity, nearest = d;
  for (const q of s.players) {
    if (q.team === p.team) nearest = Math.min(nearest, Math.hypot(ball.x-q.x,ball.y-q.y));
    else if (q !== ball) {
      const r = Math.hypot(q.x-p.x,q.y-p.y);
      if (r < gap) { mark = q; gap = r; }
    }
  }
  const primary = ramp(.85,.08,d-nearest);
  // A lingering palm signal also occurs while watching from the weak side.
  const urgency = Math.max(ramp(2.35,1.15,d), primary*ramp(4.4,2.15,d),
    p.lockdownDrain || p.reach ? ramp(3.7,2.3,d) : 0);
  let denial = 0;
  if (mark && p.actionId === EWebAction.DenyStance) {
    const x = mark.x-p.x, y = mark.y-p.y;
    const lane = Math.abs(dx*y-dy*x)/Math.max(.1,Math.hypot(dx-x,dy-y));
    const cut = -(x*mark.vx+y*mark.vy)/Math.max(.1,gap);
    denial = ramp(1.25,.42,lane)*ramp(2.25,1,gap)*ramp(.35,1.7,cut);
  }
  return { ball, mark, urgency, denial, relaxed: (1-urgency)*(1-denial) };
}

export function defensiveLook(cam: CourtCamera, p: PlayerState, time: number,
  read: NonNullable<ReturnType<typeof coverage>>, dir: number) {
  const axis = cam.lens.matrixWorld.elements;
  const bearing = (q: PlayerState) => {
    const x = q.x-p.x, y = q.y-p.y;
    return Math.atan2(dir*(axis[0]*x+axis[2]*y),axis[0]*y-axis[2]*x);
  };
  const ball = bearing(read.ball);
  const cycle = (time + p.index*1.31) % (2.45+.17*(p.index%3));
  const glance = ramp(0,.16,cycle)*ramp(.61,.43,cycle)*read.relaxed;
  const delta = read.mark ? bearing(read.mark)-ball : 0;
  const target = ball + Math.atan2(Math.sin(delta),Math.cos(delta))*glance;
  const facing = Math.atan2(dir*(axis[0]*p.faceX+axis[2]*p.faceY),axis[0]*p.faceY-axis[2]*p.faceX);
  const turn = Math.atan2(Math.sin(target-facing),Math.cos(target-facing));
  const angle = facing + Math.max(-1.24,Math.min(1.24,turn));
  return { side: Math.sin(angle), depth: Math.cos(angle) };
}

// Ease the intent in body space, before the shoulders trade drawing slots.
type GuardCue = { press: number; shade: number; lane: number; contain: number; ballHand: number; man: number; jam: number; high: number; ready: number; arc: number; stagger: number };
const guardHands = new WeakMap<CourtCamera, {
  id: string; team: number; live: number; lead: GuardCue; follow: GuardCue;
}[]>();

function followGuard(cam: CourtCamera, p: PlayerState, s: MatchState, cue: GuardCue) {
  let group = guardHands.get(cam);
  if (!group) guardHands.set(cam, group = []);
  let arm = group[p.index];
  if (!arm || arm.id !== p.id || arm.team !== p.team || s.live < arm.live || s.live - arm.live > .14)
    arm = group[p.index] = { id: p.id, team: p.team, live: s.live, lead: cue, follow: { ...cue } };
  // Keep the defender's own momentum through a pass or a lost assignment.
  // Repainting the same sample must not advance either part of the arm.
  if (s.live > arm.live && !s.paused && !s.freeze) {
    const k = 1 - Math.exp(-19 * (s.live - arm.live));
    for (const key of ['press','shade','lane','contain','ballHand','arc','stagger'] as const) {
      arm.lead[key] += k * (cue[key] - arm.lead[key]);
      arm.follow[key] += k * (arm.lead[key] - arm.follow[key]);
    }
    const open = 1 - Math.exp(-11 * (s.live - arm.live));
    for (const key of ['man','jam','high','ready'] as const) {
      arm.lead[key] += open * (cue[key] - arm.lead[key]);
      arm.follow[key] += open * (arm.lead[key] - arm.follow[key]);
    }
    arm.live = s.live;
  }
  return arm;
}

// World-space responsibilities, projected into the mirrored sprite's local frame.
// The labels describe the strongest influence only. No pose switches at thresholds.
export function defensiveStance(cam: CourtCamera, p: PlayerState, s: MatchState,
  dir: number, stride: number, lift: number, pulse: number,
  cycle = Math.atan2(stride, lift), travelDepth?: number, impulse = 0, size = 1, view = 'front', read = coverage(p,s)) {
  const axis = cam.lens.matrixWorld.elements;
  const across = (x: number, y: number) => (axis[0] * x + axis[2] * y) * dir;
  // Follow the handler's centre through each bounce. A loose ball or airborne pass
  // becomes the focus in its own right.
  const handler = s.phase === PlayPhase.Carry ? s.players[s.owner] : undefined;
  const dx = (handler?.x ?? s.ballX) - p.x, dy = (handler?.y ?? s.ballY) - p.y;
  const dist = Math.max(.25, Math.hypot(dx, dy));
  const closing = (p.vx * dx + p.vy * dy) / dist;
  const lateral = (p.vx * dy - p.vy * dx) / dist;
  const engaged = read?.urgency ?? ramp(3.8,1.75,dist);
  const quiet = read?.relaxed ?? (1-engaged);
  const close = engaged * ramp(.8, 3.3, closing) * ramp(1.15, 2.8, dist);
  const slide = (engaged - close) * ramp(.55, 2.6, Math.abs(lateral));
  const pressure = engaged - close - slide;
  const off = 1 - engaged;
  const deny = off * (read?.denial ?? 0);
  const help = off - deny;
  const kind = close >= .5 ? 'closeout' : slide >= .5 ? 'slide' : pressure >= off ? 'contain'
    : deny >= help ? 'deny' : 'help';

  // With the ball directly down the lens, stagger the feet instead of
  // collapsing to a symmetric silhouette. Blend across centre on a drive.
  const bias = p.index % 2 ? -.56 : .56;
  const ballSide = Math.tanh(2.6 * across(dx, dy) / dist + bias);
  const travel = Math.tanh(.62 * across(p.vx, p.vy));
  const speed = Math.hypot(p.vx, p.vy);
  const moving = ramp(.25, 2.7, speed);
  const retreat = ramp(.32, 2.65, -closing);
  // A beaten defender opens the hip to recover. As the gap closes she
  // settles onto a longer front plant before the hand comes up.
  const recovery = ramp(2.75, 5.3, speed) * ramp(1.55, 3.15, dist) * (1 - retreat);
  const brake = close * ramp(4.1, 2.25, dist);
  const lead = ballSide * (1 - slide) + travel * slide;
  const load = .56 * lead + .30 * travel + .05 * pulse - .13 * lift * slide;
  // Move from a shuffle to a running recovery. Keep the chest on the
  // assignment while the lower body turns beneath it. Open later on a pure
  // lateral cut, where a wide base still protects the lane.
  const screenSpeed = across(p.vx, p.vy) / Math.max(.6, speed);
  const sideways = ramp(.55, .94, Math.abs(lateral) / Math.max(.6, speed));
  const open = Math.max(quiet * ramp(.35, 1.45, speed), ramp(2.65 + .68 * sideways, 4.36 + .55 * sideways, speed));
  const chase = open > 0 ? offBallRun(cycle, speed, screenSpeed,
    travelDepth ?? Math.sqrt(Math.max(0, 1 - screenSpeed ** 2)), !!p.sprinting, impulse, size) : undefined;
  // Separate the tracks on approaches towards the camera without changing
  // support speed or preventing the shoes from passing in profile.
  const track = 1.8 * ramp(.65, .30, Math.abs(screenSpeed)) * open;
  // Sink into a change of lane independently of the up-and-down bounce.
  const rock = handler ? Math.abs(Math.tanh(1.35*(p.faceX*dy-p.faceY*dx)+
    .20*(p.faceX*handler.vy-p.faceY*handler.vx))) : 0;
  const matching=handler && p.team!==s.team ? ramp(3.15,2.2,dist) * ramp(2.85,2.19,speed) *
    ramp(.08,.56,(p.faceX*dx+p.faceY*dy)/dist) : 0;
  const guardHip = -40 + 4 * pressure + ramp(0,.95,matching)*(pressure+slide)*(1.75+1.85*rock) + 5 * slide + 2 * deny + 2 * close - 6 * help
    - 2 * recovery + 1.65 * brake + .82*moving + (1-matching)*(1.1 + .68*slide)*moving*Math.cos(2*cycle-Math.PI*(1-.53*moving))
    + .32 * pulse;
  const hip = chase ? guardHip + open * (chase.hip - guardHip) : guardHip;
  const chest = (.19 - .15 * help) * load + .13 * recovery * travel + .075 * retreat * ballSide;
  // When matching a drive at speed, keep one hand in the lane and let
  // the other elbow fold past the ribs as weight changes feet.
  const match = p.actionId === EWebAction.Closeout && handler && !p.reach && !p.palm
    ? open * sideways * ramp(3.8, 2.4, dist) * ramp(2.45, .85, closing) * ramp(-3.1, 0, closing) : 0;
  const lean = (chase ? chest + (.34 + .66 * quiet) * open * (chase.lean - chest) : chest)
    + .065 * match * lift;
  const tilt = -.56 * lean;
  const square = .98 - .15 * deny - .10 * close - .08 * Math.abs(load)
    - .12 * recovery + .036 * stride;
  const twist = chase ? square + .62 * open * (chase.twist - square) : square;
  // Set the feet just outside the shoulders. Reserve the wide plant for
  // braking, and let the moving foot open the stance during a shuffle.
  const spread = 14 + 2.5 * pressure + 3 * slide + 2 * deny + 2 * close - 4 * help
    - 1.5 * retreat - 2 * recovery + 2 * brake;
  // The shared run clock starts on a left plant (lift = cos, stride = sin).
  // Reverse the ankle sweep but keep the supporting foot on a direction change.
  const length = Math.PI * 42 * speed / Math.max(.001, size * defenseRate(speed, size, quiet));
  const stance = spread - ramp(.1,1.15,speed)*Math.max(0,spread - 14.75);
  const limit = Math.max(2, Math.min(8.35, stance - 6));
  const plant = Math.min(1.1 - .18 * moving, 2*limit / Math.max(1, length));
  const amplitude = .5 * length * plant;
  const transfer = ramp(.08, .5, speed);
  // When braking out of a crossed stride, bring the airborne shoe under
  // its own hip early. The loaded foot still finishes its original step.
  const unwind = chase && impulse < 0
    ? .77 * Math.sqrt(ramp(.02, .65, -impulse)) * ramp(0, 12, chase.left[2] - chase.right[2])
    : 0;
  // Retain the distance along the court when the camera looks down the lane.
  const stepTravel: [number, number] = [0, 0];
  const leg = (side: number): Leg => {
    const turns = cycle/Math.PI + (side>0 ? 1 : 0);
    const age = turns - 2*Math.floor(turns/2);
    const swing = Math.max(0, (age - plant)/(2 - plant));
    const turn = Math.sin(Math.PI*swing);
    const step = (1 - (1-turn)**2.75) * transfer;
    const rate = length*(2-plant)/(2*Math.PI);
    const arc = -amplitude + 2*amplitude*ramp(0,1,swing)
      - 1.1*Math.tanh(rate*Math.sin(2*Math.PI*swing)/1.1);
    const dist = transfer * (age < plant ? amplitude - length*age : arc);
    stepTravel[side<0 ? 0 : 1] = dist;
    const reach = dist * screenSpeed;
    const ankle = side * stance + reach + lead * (1.5 + 1.4 * pressure + 1.8 * brake);
    const bend = 1 + .75 * pressure + slide + brake;
    const knee = .47 * ankle + side * (4.8 + bend) + load * 3 + 1.6 * ballSide * retreat;
    const foot: Leg = [knee, guardHip * .5 - 2.8 - side * load * 1.3 - 1.65 * step,
      ankle, -5 - step * (3.2 + 1.7 * recovery + .9 * retreat), .12 * step];
    if (chase) {
      const target = side < 0 ? chase.left : chase.right;
      const swing = unwind * ramp(0, 6, -side * target[2]) * ramp(0, 5, -5 - target[3]);
      const run = open * (1 - swing);
      const i = side < 0 ? 0 : 1;
      stepTravel[i] += run * (chase.travel[i] - stepTravel[i]);
      for (let i = 0; i < foot.length; i++) foot[i] += run * (target[i] - foot[i]);
      // The pelvis follows the supporting leg. Share that height difference
      // between both segments of the recovering leg.
      foot[1] += .5 * (open - run) * (chase.hip - guardHip);
      foot[0] += side * track * .55;
      foot[2] += side * track;
    }
    return foot;
  };

  const jog = open * (1-brake);
  const running = jog > 0 ? offBallArms(cycle,speed,screenSpeed,view,hip,lean,twist) : undefined;
  // Read a lane in the defender's own frame. A bounce by itself cannot
  // raise a hand. A lateral drive opens one low probe on the loaded side.
  const lateralOf = (x: number, y: number) => p.faceX*y - p.faceY*x;
  const press = handler ? engaged * ramp(3.4,1.25,dist) * ramp(-.2,.6,(p.faceX*dx+p.faceY*dy)/dist) : 0;
  const drift = handler ? lateralOf(handler.vx,handler.vy) : 0;
  const bearing = lateralOf(dx,dy);
  const shade = Math.tanh(2.75*bearing + (.18*drift + .09*lateralOf(p.vx,p.vy))*ramp(.54,.06,Math.abs(bearing)));
  const held = handler ? Math.max(ramp(.02,.37,handler.hold),handler.lay ? 1 : 0) : 0;
  let lane = press * held * shade;
  // Only the assigned cutter can trigger a denial, and only while
  // approaching within reach of the actual passing segment.
  const mark = p.actionId === EWebAction.DenyStance ? s.players[p.actionPartner] : undefined;
  if (handler && mark && mark !== handler && mark.team !== p.team) {
    const x = mark.x-p.x, y = mark.y-p.y, gap = Math.max(.1,Math.hypot(x,y));
    const t = Math.max(0,Math.min(1,(dx*(dx-x)+dy*(dy-y))/Math.max(.01,(dx-x)**2+(dy-y)**2)));
    const along = dx+t*(x-dx), acrossLane = dy+t*(y-dy);
    const cut = ramp(.35,1.7,-(x*mark.vx+y*mark.vy)/gap);
    const block = cut * ramp(2.25,1,gap) * ramp(1.25,.42,Math.hypot(along,acrossLane));
    lane += block * (Math.tanh(2.8*lateralOf(along,acrossLane)) - lane);
  }
  // The handler's hips decide the low side. A real pocket breaks the tie
  // at centre. Keep the weak hand out as the feet separate on a slide.
  const pocket = handler ? lateralOf(s.ballX-handler.x,s.ballY-handler.y) : 0;
  const shoulder = 2*ramp(-.78,.78,shade)-1;
  const ballHand = shoulder + (2*ramp(-.36,.36,pocket)-1 - shoulder)*ramp(.56,.04,Math.abs(shade));
  const openLane = Math.max(ramp(.14,.48,Math.abs(bearing)), ramp(.2,1.8,Math.abs(drift)),
    ramp(1.22,.8,dist), slide);
  const contain = press*(pressure+.88*slide)*(1-held)*(1-Math.abs(lane))*(.22+.78*openLane);
  // Guard actions publish the marked player. A free defender can pick up
  // the ball if a teammate is not already between them and the handler.
  const guard = p.actionId === EWebAction.GuardStance || p.actionId === EWebAction.GuardShuffleL ||
    p.actionId === EWebAction.GuardShuffleR || p.actionId <= EWebAction.Sprint;
  const onBall = guard && handler && p.team !== s.team && !p.palm && !p.reach && !p.air && !p.stun && !p.down &&
    !s.ultimate && !s.blocked && !s.stop && !s.oop && (p.actionPartner === s.owner ||
      (p.actionPartner < 0 && !s.players.some(q=>q!==p && q.team===p.team && Math.hypot(q.x-handler.x,q.y-handler.y)<dist)));
  const man = onBall ? press*ramp(2.45,1.45,dist)*ramp(3.75,2.35,speed) : 0;
  let jam = 0, high = 0;
  if (man && handler) {
    const action = handler.actionId;
    const shot = handler.shotCue === 1 || action === EWebAction.ShotGather ||
      action === EWebAction.TT_Pump || action === EWebAction.PumpFake;
    const pass = action === EWebAction.PassChest || action === EWebAction.PassLob || action === EWebAction.JumpPass;
    const alert = Math.max(held,shot ? 1 : pass ? .88 : action === EWebAction.TT_Hold ? .72 : 0);
    // A gather at centre can hide the pocket. Stay on the last clear
    // side, then use the shooting shoulder if there was no prior read.
    const facing = p.faceX*handler.faceX+p.faceY*handler.faceY;
    const old = guardHands.get(cam)?.[p.index];
    const recent = old && old.id===p.id && old.team===p.team && old.live<=s.live && s.live-old.live<=.14 ? old.lead : undefined;
    const last = recent && recent.man>.1 ? (Math.abs(recent.high)>.04 ? recent.high : recent.ballHand) : 0;
    const hand = (Math.abs(last)>.04 ? Math.sign(last) : (handler.actionSide || 1)*facing) *
      ramp(.26,.04,Math.abs(bearing)+Math.abs(pocket));
    high = man*alert*Math.tanh(3.8*bearing+2.2*ballHand+2*hand);
    const drive = Math.max(ramp(.2,.49,Math.abs(bearing)),ramp(.42,1.8,Math.abs(drift)),ramp(1.1,.74,dist));
    jam = man*(1-alert)*drive*Math.tanh(2.4*ballHand+1.3*shade);
  }
  // Ease the path around a foreshortened shoulder with the same camera
  // history. The mark and the physical reaching hand stay in court space.
  const m = cam.lens?.matrixWorld?.elements;
  const eyeX = (m?.[12] ?? p.x) - p.x, eyeY = (m?.[14] ?? p.y) - p.y;
  const facing = (p.faceX*eyeX+p.faceY*eyeY)/Math.max(.01,Math.hypot(eyeX,eyeY));
  const arc = Math.abs(facing)<.54 ? 1 : 0, stagger = facing>.045 ? 1 : -.89;
  const hands = followGuard(cam,p,s,{ press, shade, lane, contain, ballHand, man, jam, high, ready: Math.abs(high), arc, stagger });
  const upperLength = 14.5, foreLength = 11.9;
  const arm = (side: number): Arm => {
    const physical = side * dir * (view === 'back' ? 1 : -1);
    const cue = hands.follow;
    const probe = cue.press * Math.max(0,physical * cue.shade);
    const openHand = Math.max(0,physical * cue.lane);
    const wide = cue.contain * (.54-.46*physical*cue.ballHand);
    // The planted side meets the step. The free wrist trails the elbow
    // as the base opens, with a smaller rise and fall while waiting.
    const leadHand = hands.lead;
    const reach = leadHand.contain * (.54-.46*physical*leadHand.ballHand);
    const guardRead = { ...cue, reach, leadMan: leadHand.man, leadJam: leadHand.jam,
      leadHigh: leadHand.high, leadReady: leadHand.ready, leadArc: leadHand.arc, get wave() {
      // The ground pass may have settled the feet since the stance key.
      const support = Math.max(-1,Math.min(1,side*(right[3]-left[3])*.31));
      const low = Math.sqrt(wide) * (.72*pulse*(1-.65*moving) + .46*support + .3*side*stride);
      const active = physical*pulse*(.72-.36*physical*cue.ballHand)*(1-.65*moving) + .48*support + .3*side*stride;
      return low + cue.man*(active-low);
    } };
    const wave = guardRead.wave;
    const swing = .07 * side * stride;
    const upper = (view === 'side' ? 1.49 : 1.17) - .10*cue.press - .18*probe - .36*openHand - .36*reach - .09*wave + swing;
    const fore = (view === 'side' ? 1.34 : 1.16) - .12*cue.press - .34*probe - .88*openHand - .56*wide - .16*wave + .6*swing;
    const sx = 8.6 * side * twist * Math.cos(lean) + 22 * Math.sin(lean);
    const sy = hip + 8.6 * side * twist * Math.sin(lean) - 22 * Math.cos(lean);
    const ex = sx + side * upperLength * Math.cos(upper), ey = sy + upperLength * Math.sin(upper);
    const result: Arm = [ex, ey, ex + side * foreLength * Math.cos(fore), ey + foreLength * Math.sin(fore),
      'open', side * (Math.PI / 2 + fore)];
    if (running) {
      const target = side < 0 ? running.front : running.rear;
      for (const i of [0,1,2,3] as const) result[i] += jog*(target[i]-result[i]);
      const turn = target[5]-result[5];
      result[5] += jog*Math.atan2(Math.sin(turn),Math.cos(turn));
      if (jog > .5) result[4] = target[4];
    }
    return Object.assign(result, { guardRead });
  };
  const left = leg(-1), right = leg(1);
  settleGuard(cam, p, s, dir, size, speed, left, right);
  return { kind, hip, lean, twist, tilt, left, right, travel: stepTravel, front: arm(-1), rear: arm(1) };
}
