import type { Pose } from '../cartoonRig';
import type { CourtCamera } from '../court';
import { EWebAction as ActionId, PlayPhase, WebActionFlags, type MatchState, type PlayerState } from '../../sim/types';
import { motionHistory } from './illustratedMotion';
import { smoothStep } from './easing';
import { soraiaKitReady, soraiaLoadTurn } from './soraiaKit';

// Keep every illustrated action on the same 60 Hz paint clock. Bearings live
// in court space. Projection to the camera happens only at the end of a step.
export type PaintTurn = {
  body: number; head: number; bodyCell: number; headCell: number; headDir: number; reset: boolean;
};
type PaintHistory = {
  mode: string; team: number; live: number; lens: number;
  body: number; head: number; spin: number; headRate: number;
  gaze: Pose['gaze']; look: number; sample: PaintTurn;
  sweep?: { serial: number; side: number; start: number };
  receiving?: ReceivingAxis;
};
const bearings = motionHistory<PaintHistory>();
const arc = (x: number) => Math.atan2(Math.sin(x), Math.cos(x));
const limitArc = (x: number, n: number) => Math.max(-n, Math.min(n, x));

// Signed eighths from the front. Both directions share a single nape.
// Stay in the same cel for a small oscillation across a selection edge.
function turnCell(angle: number, old?: number) {
  const yaw = Math.PI / 2 - angle;
  if (old !== undefined && Math.abs(arc(yaw - old * Math.PI / 4)) < .47) return old;
  const cell = Math.round(arc(yaw) * 4 / Math.PI);
  return Math.abs(cell) === 4 ? 4 : cell || 0;
}

function pivotStep(error: number, speed: number, cap: number, gain: number) {
  if (Math.abs(error) < 1e-8) return 0;
  const desired = limitArc(error * gain, cap);
  // Reapply the limit after acceleration too. A handle can be interrupted
  // by a planted catch, which has a smaller budget on that very first tick.
  const step = limitArc(speed + limitArc(desired - speed, cap * .3), cap);
  if (Math.abs(error) < .0007 || (error - step) * error <= 0) return error;
  return step;
}

// Guard spin uses the same action phase as the ball, pivot and opposite
// hand. Spread the painted sweep over frames 3..30 of the 30 Hz take,
// easing both ends over 4.5 frames. A skipped phase keeps its signed arc.
function spinSweep(phase: number) {
  const t = Math.max(0, Math.min(27, phase * 30 - 3));
  const span = t < 4.5 ? t*t/9 : t > 22.5 ? 22.5 - (27-t)*(27-t)/9 : t - 2.25;
  return 2 * Math.PI * span / 22.5;
}

// One court-space intention across the approach, grip and immediate delivery.
// Time belongs to live possession, even on cached or fractional render samples.
type ReceivingAxis = {
  phase: 'approach' | 'secure' | 'carry' | 'outlet';
  angle: number; age: number; lane?: number; proposal?: number; confirmed: number;
  possession?: number; sender?: number; outletSerial?: number;
  x?: number; y?: number; observed?: number; course?: number; curve?: number; tracking?: boolean;
  root?: { x: number; y: number; meanX: number; meanY: number; peak: number };
  origin?: number; requested?: number; carried?: number; limited?: boolean; lead?: number;
  rate?: number; pace?: number; opening?: number; quiet?: number;
};

function receiveBearing(p: PlayerState, s: MatchState, a: Pose, old: PaintHistory | undefined,
    facing: number): ReceivingAxis | undefined {
  const id = p.actionId, owner = p.index === s.owner, sender = s.players[s.owner];
  // The rig also stores plain clip keys such as CatchBall and TT_Hold in
  // special. A genuine signature, impact or launch owns its own acting.
  if (s.stop || s.oop || s.ultimate || s.blocked || p.air || p.z > .04 || p.stun || p.down ||
      p.lay || p.hold || a.boardTurn || p.team !== s.team ||
      (a.special && a.special !== ActionId[id]) ||
      (p.actionFlags & (WebActionFlags.Signature | WebActionFlags.Ultimate | WebActionFlags.Poster | WebActionFlags.Airborne)) ||
      (s.phase !== PlayPhase.Carry && s.phase !== PlayPhase.Pass)) return;

  const catchBall = id === ActionId.CatchBall;
  const available = id <= ActionId.Sprint || catchBall || id === ActionId.CallForBall ||
    id === ActionId.Cut || id === ActionId.ScreenRoll || id === ActionId.ScreenPop;
  const last = old?.receiving;
  const prior = last && last.possession === s.possessionId ? last : undefined;
  const named = sender?.actionPartner === p.index;
  // A long pass can outlive the sender's follow-through. The sender then
  // loses the partner field before the catch clip begins.
  const approaching = prior?.phase === 'approach' && prior.sender === s.owner;
  const feed = !owner && available && sender?.team === p.team && (s.phase === PlayPhase.Pass ?
    named || (sender.actionPartner < 0 && (approaching || (catchBall && p.actionPartner === s.owner))) :
    named && sender.actionId >= ActionId.PassChest && sender.actionId <= ActionId.JumpPass);
  const secured = owner && s.phase === PlayPhase.Carry;
  const control = secured && (id <= ActionId.Dribble || id === ActionId.BallProtect ||
    id === ActionId.PumpFake || (id >= ActionId.TT_Hold && id <= ActionId.TT_Pump));
  const tail = prior?.phase === 'outlet' && prior.outletSerial === p.actionSerial &&
    p.actionPartner === s.owner && (p.actionFlags & WebActionFlags.ReleasePassed);
  const outlet = (owner || tail) && id >= ActionId.PassChest && id <= ActionId.JumpPass && prior &&
    (prior.phase !== 'carry' || prior.age < 18);
  const followThrough = owner && s.phase === PlayPhase.Pass && id <= ActionId.Sprint &&
    prior?.phase === 'outlet' && prior.age < 18;
  const catching = catchBall && secured;
  if (!feed && !catching && !outlet && !followThrough && !control) return;
  const steps = old && !s.freeze && !s.paused ? Math.min(4, (s.live - old.live) * 60) : 0;
  if (prior && !steps) return prior;
  const age = !prior || (prior.phase === 'approach' && !feed) ? 0 : Math.min(18, prior.age + steps);
  if (followThrough) return { ...prior, age };
  if (outlet) {
    const partner = s.players[p.actionPartner];
    const lane = partner?.team === p.team && Math.hypot(partner.x - p.x, partner.y - p.y) >= .23 ?
      Math.atan2(partner.y - p.y, partner.x - p.x) : undefined;
    return { ...prior, phase: 'outlet', outletSerial: p.actionSerial, lane, age, proposal: undefined, confirmed: 0 };
  }

  if (feed || (catching && !prior)) {
    if (approaching) return { ...prior, age };
    // Open once. Keep distant back-shoulder feeds on the shoulder plane.
    // A ball crossing the hip at contact cannot select the other shoulder.
    const start = old?.body ?? facing;
    const passer = feed ? sender : s.players[p.actionPartner];
    const dx = s.ballX - p.x, dy = s.ballY - p.y;
    const lane = feed && Math.hypot(dx, dy) >= .23 ? Math.atan2(dy, dx) :
      passer?.team === p.team && Math.hypot(passer.x - p.x, passer.y - p.y) >= .23 ?
      Math.atan2(passer.y - p.y, passer.x - p.x) : undefined;
    const delta = arc((lane ?? facing) - start);
    const angle = start + limitArc(.72 * delta, Math.max(.60, Math.abs(delta) - Math.PI / 2));
    return { phase: feed ? 'approach' : 'secure', angle, lane, age: 0, confirmed: 0,
      possession: s.possessionId, sender: passer?.index };
  }

  const secure = catching || prior?.phase === 'approach' || prior?.phase === 'secure';
  if (old) facing = old.body + arc(facing - old.body);
  // Compare neighboring observations, never a moving input to a held
  // drawing. A runner can watch over one shoulder around a bend.
  const travel = id >= ActionId.Walk && id <= ActionId.Dribble;
  const dx = p.x - (prior?.x ?? p.x), dy = p.y - (prior?.y ?? p.y);
  const length = Math.hypot(dx, dy), travelStep = steps ? length / steps : 0;
  const course = travel && travelStep * 60 > .2 + 1e-6 ? Math.atan2(dy, dx) :
    !prior && travel && Math.hypot(p.vx, p.vy) > .2 ? Math.atan2(p.vy, p.vx) : undefined;
  const change = arc(facing - (prior?.observed ?? facing));
  const bend = course != null && prior?.course != null &&
    Math.abs(arc(course - prior.course - change)) <= .14 * steps + 1e-6;
  // Net travel relative to both this stance and a short moving average.
  // Summing the path around a tiny circle would count the same step over
  // and over. A change of clock origin must leave the result unchanged.
  const mark = prior?.root;
  const mx = mark?.meanX ?? p.x, my = mark?.meanY ?? p.y;
  const recent = Math.hypot(p.x - mx, p.y - my), weight = 1 - Math.exp(-steps / 12);
  const quiet = Math.abs(change) < .005 * steps ? Math.min(9, (prior?.quiet ?? 0) + steps) : 0;
  const rest = !mark || (!prior?.limited && quiet >= 9 - 1e-6);
  const base = rest ? prior?.angle ?? facing : prior?.origin ?? prior?.angle ?? facing;
  const x = rest ? p.x : mark.x, y = rest ? p.y : mark.y;
  const distance = Math.hypot(p.x - x, p.y - y);
  const moving = smoothStep(.015, .035, recent);
  const peak = rest ? 0 : Math.max(mark.peak, distance * moving);
  const root = { x, y, peak, meanX: mx + (p.x - mx) * weight, meanY: my + (p.y - my) * weight };
  // Use the current step as well. The last run cannot support circling
  // in place now. A completed traveling turn leaves a fresh shoulder.
  const width = 2 * length / Math.max(.001, Math.abs(change));
  const shift = length * moving * smoothStep(.21, .43, Math.min(width, mark?.peak ?? 0));
  const complete = prior?.carried != null && Math.abs(prior.carried) > 1e-6 &&
    Math.abs((prior.requested ?? base) - base - prior.carried) < 1e-6;
  const origin = complete ? prior.angle : base;
  const adjacent = Math.abs(change) <= .35 * steps + 1e-6;
  const previous = prior?.curve ?? 0;
  const curve = adjacent && Math.abs(change) > 1e-6 ?
    Math.sign(change) * Math.min(9, (previous * change > 0 ? Math.abs(previous) : 0) + steps) : 0;
  const rate = curve ? Math.abs(change) * 10800 / steps / Math.PI : 0;
  // A fractional last step is not a new, slower pivot. Two consecutive
  // samples at a lower pace can ease the stance open.
  const measured = previous * change > 0 ? Math.max(prior?.rate ?? 0, rate) : rate;
  const pace = previous * change > 0 && prior?.pace != null ?
    measured + (prior.pace - measured) * Math.pow(.75, steps) : rate;
  const planted = p.planted || a.left[3] >= -5.8 || a.right[3] >= -5.8;
  const settled = age >= 18 - 1e-6;
  // Drop a rejected revolution when a new course opens up. Require both
  // recent net displacement and a bend wider than the circling foot.
  const diameter = 21600 * travelStep / (Math.PI * Math.max(1, pace));
  const opening = Math.min(6 * recent, diameter);
  const restart = !quiet && prior?.limited && (prior.opening ?? 0) < .14 - 1e-6 && opening >= .14 - 1e-6 &&
    Math.abs((prior.requested ?? origin) - origin) >= Math.PI;
  const lastAim = rest || restart ? origin : prior?.requested ?? prior?.angle ?? facing;
  const requested = lastAim + arc(facing - lastAim);
  const priorTurn = rest || restart || complete ? 0 : prior?.carried ?? 0;
  const carried = priorTurn + limitArc(requested - origin - priorTurn, shift * Math.PI / .30);
  const next = { x: p.x, y: p.y, observed: facing, course, curve, rate, pace, opening, root, origin,
    requested, carried, quiet, possession: s.possessionId };
  if (!prior || prior.phase === 'outlet') return { ...next, phase: 'carry', angle: facing, age: 0, confirmed: 0 };
  if (prior.limited && shift < 1e-6 && (Math.abs(change) < .005 * steps || !adjacent ||
      Math.abs((prior.requested ?? origin) - origin) >= 2 * Math.PI - 1e-6)) {
    // A deliberate, supported pivot has already established its direction.
    // Finish when the aim settles instead of pausing at the shoulder.
    if (quiet && settled && planted && Math.abs(previous) >= 9 - 1e-6 &&
        (prior.pace ?? 0) <= 300 + 1e-6 && Math.abs(requested - origin) <= Math.PI + 1e-6)
      return { ...next, phase: 'carry', angle: requested, age, limited: true, confirmed: 0 };
    // A new settled aim may be acted on after a real pause. An orbiting
    // input or a changed action serial cannot start a second revolution.
    if (quiet < 9 - 1e-6 || !planted || !settled) {
      // Brake within one painted step. Keep the current line of sight
      // while the feet confirm the direction of an opposing finish.
      const brake = quiet && old && old.spin * arc(facing - old.body) < 0;
      const angle = brake ? old.body + limitArc(prior.angle - old.body, Math.abs(old.spin)) : prior.angle;
      const lead = brake ? limitArc(old.head - angle, 1.2) : prior.lead;
      return { ...next, phase: 'carry', angle, lead, age, limited: true, confirmed: 0 };
    }
    return { ...next, phase: 'carry', angle: facing, origin: facing, requested: facing, carried: 0, age: 0, confirmed: 0 };
  }
  // Require a direction before moving a planted shirt. Small alternating
  // requests should not drag either the head or the jersey back and forth.
  const continuing = prior.tracking || (prior.limited && previous * change > 0);
  const pivot = (continuing || (settled && planted)) && Math.abs(curve) >= 2 - 1e-6;
  const follow = prior.phase === 'carry' && prior.proposal == null && adjacent &&
    (bend || (course != null && prior.course == null) || pivot);
  const ready = !catching && settled && planted;
  const turning = Math.abs(curve) >= 9 - 1e-6;
  if (!secure && (follow || (ready && turning))) {
    // A planted aim above pivot pace needs a stable destination. Fade
    // the unsupported arc from ordinary pivot to authored spin pace.
    const reach = Math.min(peak, diameter);
    const support = Math.max(.25 * smoothStep(.08, .13, reach), smoothStep(.17, .40, reach),
      smoothStep(.10, .20, diameter) * moving * (1 - smoothStep(180, 360, pace)),
      smoothStep(.015, .035, travelStep) * smoothStep(.20, .40, diameter));
    const aim = requested - origin, span = Math.min(Math.PI, Math.abs(aim));
    // Brake through the last part of a grounded pivot. The head can keep
    // sight of a deliberate target as the torso slows under it.
    const room = Math.PI * (1 / 3 + 13 / 30 * (1 - smoothStep(180, 300, pace))) *
      (1 - smoothStep(300, 450, pace));
    const start = Math.max(0, 2 * room - Math.PI);
    const u = Math.max(0, span - start) / (Math.PI - start);
    const open = Math.min(span, start) + (room - start) * u * (1.9 - .9 * u);
    const limit = open + (span - open) * support;
    const through = Math.PI * (1 + support * .25 * (1 - smoothStep(120, 210, pace)));
    const fraction = aim ? Math.max(0, Math.min(1, carried / aim)) : 0;
    const limited = fraction < 1 - 1e-6 && (limit < span - 1e-6 || Math.abs(aim) >= through - 1e-6);
    // Relax as an unsupported aim comes back around. A tiny orbit stays
    // inside this stance until there is a settled goal or actual travel.
    const relax = Math.sign(aim) * (1 - fraction) * (1 - smoothStep(through, 2 * Math.PI, Math.abs(aim)));
    const lead = Math.min(1.2, span - limit) * (1 - smoothStep(210, 360, pace)) * relax;
    const shoulder = limit + Math.max(0, Math.min(Math.abs(aim), through) - Math.PI);
    return { ...next, phase: 'carry', angle: origin + carried + shoulder * relax,
      age, lead, limited, tracking: !limited, confirmed: 0 };
  }

  // Confirm either a settled new direction or a sustained signed pivot.
  // An aim alternating between two sides does not establish a turn.
  const request = Math.abs(arc(facing - prior.angle)) > .14;
  const same = request && prior.proposal != null && Math.abs(arc(facing - prior.proposal)) <= .35;
  const proposal = !request ? undefined : same ? prior.proposal : facing;
  const confirmed = same ? Math.min(9, prior.confirmed + steps) : 0;
  if (ready) {
    if (confirmed >= 9 - 1e-6 || turning) {
      return { ...next, phase: 'carry', angle: facing, origin: facing, requested: facing, carried: 0,
        age: 0, confirmed: 0, tracking: turning };
    }
    if (secure && !request) return { ...next, phase: 'carry', angle: prior.angle, origin: prior.angle, requested: prior.angle, carried: 0, age, confirmed: 0 };
  }
  return { ...prior, ...next, phase: secure ? 'secure' : 'carry', age, proposal, confirmed, tracking: false };
}

// Only select artwork. Leave sleeves, arms, ball, releases, planted shoes,
// depth and action clocks on their own rig, even during a change of owner.
export function advancePaintTurn(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose, dedicated: boolean, chest = a) {
  const slot = bearings(cam, p), previous = a.paintTurn;
  if (!a.illustrated) {
    slot.value = undefined;
    if (previous) a.paintTurn = undefined;
    return !!previous;
  }
  const right = cam.lens.matrixWorld.elements;
  const mode = cam.getCameraMode(), camera = Math.atan2(right[2], right[0]);
  const last = slot.value;
  const dt = last ? s.live - last.live : -1;
  const old = last && last.mode === mode && last.team === p.team && dt >= 0 && dt <= .5 &&
    Math.abs(arc(camera - last.lens)) < .55 ? last : undefined;
  const lens = old ? old.lens + arc(camera - old.lens) : camera;
  let facing = p.faceX || p.faceY ? Math.atan2(p.faceY, p.faceX) :
    old?.body ?? Math.atan2(p.vy, p.vx);
  // Ball.facing deliberately plants the shooting hand on its final side
  // immediately. Treat that rim axis as a target for the painted layers.
  const native = facing, id = p.actionId;
  const shooting = id === ActionId.HookShot || id === ActionId.Fadeaway;
  const receive = a.receiveLook;
  if (shooting) facing = p.team ? Math.PI : 0;
  else if (receive && (receive.across || receive.depth)) facing = lens + Math.atan2(receive.depth, receive.across);
  else if (dedicated || a.boardTurn || a.special || a.recovery || a.action === 'dunk') {
    // A scripted reverse, landing or recovery may face away from travel.
    // Keep the continuous heading when the authored view already agrees.
    const q = chest.quarter;
    const depth = q ? (q.startsWith('torso_back') ? -1 : 1) :
      chest.view === 'side' ? 0 : chest.view === 'back' ? -1 : 1;
    const across = q ? (q.endsWith('right') ? 1 : -1) : depth ? 0 : chest.dir;
    const authored = lens + Math.atan2(depth, across);
    if (Math.abs(arc(authored - facing)) > Math.PI / 4) facing = authored;
  }
  const side = id === ActionId.Spin_CW ? 1 : id === ActionId.Spin_CCW ? -1 : 0;
  let sweep: PaintHistory['sweep'];
  if (side && a.action === 'cross' && s.phase === PlayPhase.Carry && p.index === s.owner &&
      !p.lay && !p.hold && !p.down && !p.stun && !s.ultimate && !s.oop) {
    const angle = side * spinSweep(p.actionPhase);
    const prior = old?.sweep;
    const start = old ? old.body + arc(facing + angle - old.body) - angle : facing;
    sweep = prior && prior.serial === p.actionSerial && prior.side === side ? prior :
      { serial: p.actionSerial, side, start };
    facing = sweep.start + angle;
  }
  const receiving = receiveBearing(p, s, a, old, receive ? facing : native);
  if (receiving) facing = receiving.angle;
  // Gaze.side is in the original sprite's local space. A held idle can
  // reverse dir or change lens before the gaze object is sampled again.
  const gaze = a.gaze;
  const look = !gaze || !(gaze.side || gaze.depth) ? facing :
    old && old.gaze === gaze ? old.look : lens + Math.atan2(gaze.depth, gaze.side * a.dir);
  // Watch the arriving pass, then settle or look to the outlet.
  // A projected wrist crossing the hip cannot redirect the gaze.
  const glance = receiving?.lane == null ? (!gaze && receiving?.lead != null ?
    receiving.lead : limitArc(arc(look - facing), 1.2)) :
    limitArc(arc(receiving.lane - facing), 1.2) *
    (receiving.phase === 'secure' ? 1 - smoothStep(3, 18, receiving.age) : 1);
  let body = old?.body ?? facing, head = old?.head ?? (body + glance);
  let spin = old?.spin ?? 0, headRate = old?.headRate ?? 0;
  const steps = old && !s.freeze && !s.paused ?
    Math.min(4, Math.round(s.live * 60) - Math.round(old.live * 60)) : 0;
  // Degrees per live second. The loaded back-down stays slow. A committed
  // drop or hook can open to three quarters by its unmodified release.
  const pivot = id === ActionId.PostDropStep || shooting;
  const rate = sweep ? 450 : pivot ? 300 : id === ActionId.PostBackDown ? 210 :
    210 + 60 * smoothStep(1, 5, Math.hypot(p.vx, p.vy));
  const cap = rate * Math.PI / 10800;
  const headCap = (sweep ? rate : rate + 60) * Math.PI / 10800;
  for (let i = 0; i < steps; i++) {
    let delta = sweep ? facing - body : arc(facing - body);
    // If a sustained turn outruns the rate cap, keep its opening
    // shoulder when the target passes through the opposite half.
    const winding = receiving?.tracking ? receiving.curve ?? 0 : 0;
    if (receiving?.phase === 'carry' && (receiving.tracking || receiving.limited) &&
        Math.abs(receiving.curve ?? 0) >= 9 - 1e-6) delta = facing - body;
    // At a true reversal keep the opening shoulder. The drop exits on the
    // signed drive side of the rim, opposite the player's back-down stance.
    if (!sweep && Math.abs(delta) > Math.PI - .095) {
      const cross = Math.cos(body) * p.vy - Math.sin(body) * p.vx;
      const drop = id === ActionId.PostDropStep && p.actionSide ? -p.actionSide : 0;
      const opening = shooting ? Math.sin(native - body) : 0;
      // On the first post frame the player can still face directly
      // away. Wait for the first native step to choose the opening
      // shoulder. The shooting hand alone cannot tell us the pivot side.
      if (id === ActionId.HookShot && p.actionAge < 1/60 && !p.air &&
          Math.abs(opening) < .03 && Math.abs(spin) < .008 && Math.abs(cross) < .1)
        delta = 0;
      const lead = drop || (Math.abs(spin) > .008 ? spin : Math.abs(opening) > .03 ? opening :
        Math.abs(cross) > .1 ? cross : glance || delta);
      if (lead * delta < 0) delta += Math.sign(lead) * 2 * Math.PI;
    }
    spin = pivotStep(delta, spin, cap, sweep ? 1 : .46);
    body += spin;
    let aim = body + limitArc(delta - spin + glance, 1.2);
    if (!gaze && Math.abs(winding) >= 9 - 1e-6 && winding * spin > 0 &&
        winding * (aim - head) < 0) aim = head;
    headRate = pivotStep(aim - head, headRate, headCap, sweep ? 1 : .62);
    const next = body + limitArc(head + headRate - body, 1.2);
    headRate = next - head;
    head = next;
  }
  const shirt = body - lens, face = head - lens;
  const headCell = turnCell(face, old?.sample.headCell);
  const headDir = headCell && headCell !== 4 ? Math.sign(headCell) : old?.sample.headDir ?? a.dir;
  const sample = old && old.sample.body === shirt && old.sample.head === face ? old.sample :
    { body: shirt, head: face, bodyCell: turnCell(shirt, old?.sample.bodyCell), headCell, headDir, reset: !old };
  slot.value = { mode, team: p.team, live: s.live, lens, body, head, spin, headRate, gaze, look, sample, sweep, receiving };
  a.paintTurn = sample;
  return previous !== sample;
}

type Axis = { angle: number; speed: number };
const turns = motionHistory<{ mode: string; time: number; shirt: Axis; hips: Axis }>();

// Keep a continuous angle around the player. A front view is one quarter
// turn from the right profile, the left profile is two. Folding it before
// easing would teleport the number when the rig changes sign.
const wrap = (x: number) => x - 4 * Math.floor((x + 2) / 4);
const fold = (x: number) => Math.abs(x) <= 1 ? x : 2 * Math.sign(x) - x;
function follow(prior: Axis | undefined, target: number, steps: number, rate: number): Axis {
  if (!prior || steps < 0 || steps > 5.4) return { angle: target, speed: 0 };
  if (!steps) return prior;
  const distance = wrap(target - prior.angle);
  const want = Math.max(-rate, Math.min(rate, .66 * distance));
  const dv = rate * .45 * steps;
  const speed = prior.speed + Math.max(-dv, Math.min(dv, want - prior.speed));
  const move = speed * steps;
  if (Math.abs(distance) < .006 || distance * (distance - move) <= 0)
    return { angle: target, speed: Math.abs(distance) < .006 ? 0 : distance / steps };
  return { angle: wrap(prior.angle + move), speed };
}

// Signed camera depth of the chest in quarter-turns. The jersey and
// sleeve sockets use this independently from the stance and gaze. Keep
// a single opaque drawing at the seam as the number rolls out of view.
export function shoulderHeading(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose,
    across: number, depth: number, previous?: Pose) {
  // Use the signed angle while the spine is in its free gait. The jersey
  // and both clavicles turn through their side pose on the same clock.
  const frame = Math.round(s.live * 60), last = previous?.turnLook;
  const active = last && frame >= last.frame && frame - last.frame <= 5 ? last : undefined;
  const running = a.runPitch !== undefined;
  const settling = active && a.action === 'idle' && a.poseAction === 'idle' && !a.isolated &&
    !a.special && !p.air && !p.z && !p.down && !p.stun && p.index !== s.owner;
  if ((running || settling) && !a.receiveLook && !a.boardTurn &&
      !a.recovery && !a.grip && a.ballX === undefined && a.shirtYaw === undefined) {
    const speed = Math.hypot(p.vx,p.vy);
    // Carry rotation through facing changes while the planted foot
    // takes the weight. The gaze can lead a reversing chest.
    if (active && frame > active.frame && speed < 1.9) {
      const advance = frame - active.frame;
      const yaw = Math.atan2(active.depth,active.across);
      const aim = Math.atan2(depth,across);
      const gap = Math.atan2(Math.sin(aim-yaw),Math.cos(aim-yaw));
      if (Math.abs(gap) < 1.45) {
        const smooth = yaw + gap*(1-Math.pow(.415,advance));
        const hold = 1-smoothStep(1,1.9,speed);
        across += hold*(Math.cos(smooth)-across);
        depth += hold*(Math.sin(smooth)-depth);
      }
    }
    const n = Math.hypot(across,depth);
    // Momentum can reach zero while the incoming shoulder is still
    // travelling. Keep the turning pose through the plant and restart.
    const turn = active && (Math.abs(active.across*depth-active.depth*across) > .045 ||
      active.across*across+active.depth*depth < .9);
    const until = (speed >= .42 && active) || speed >= 1.6 || turn ? frame + 18 : active?.until ?? frame - 8;
    const weight = Math.max(smoothStep(.14,1.6,speed), 1-smoothStep(0,8,frame-until));
    if (n > .01 && weight > 0) {
      const z = depth/n;
      // Turning on the spot exposes one shoulder at a time. The
      // airborne pump opens faster on a long, reaching stride.
      const slow = 1 - smoothStep(.65,1.7,speed);
      const side = Math.abs(z);
      const open = smoothStep(.02,.535+.21*slow,side);
      const broad = smoothStep(.105,.41+.20*slow,side);
      const width = Math.min(1, side*1.67) * (1-broad) + broad*(2.6+6*open)/8.6;
      const reach = ((a.view === 'back' ? -z : z)<0 ? -width : width);
      a.turnLook = {across:across/n, depth:z, frame, weight, open, reach, until};
      // Only the first free stride after a defensive stance can inherit
      // its high arm. Keep the signed chest axis as the sleeves trade depth.
      if (running && previous && !p.air && !p.z && !p.down && !p.stun &&
          !s.ultimate && !s.oop && !s.stop && p.index !== s.owner && a.action === 'run') {
        const start = previous.action === 'guard' && !previous.grip ? frame-1 :
          active ? previous.guardExit : undefined;
        if (start !== undefined && frame >= start && frame-start < 9) a.guardExit = start;
      }
      const still = weight * (1 - smoothStep(.2,1.65,speed));
      a.lean *= 1 - still*(1-across*a.dir/n);
      a.twist += (.67+.28*open - a.twist)*still;
    }
  }
  if (a.illustrated !== 'soraia_vance' || !soraiaKitReady()) return;
  const slot = turns(cam,p);
  if (a.boardTurn || a.recovery || p.down || p.stun || p.air || s.stop || s.ultimate ||
      (a.action !== 'run' && a.action !== 'guard' && a.action !== 'idle' &&
       a.action !== 'dribble' && a.action !== 'cross' && a.action !== 'gather' &&
       a.action !== 'pass' && a.action !== 'catch')) {
    slot.value = undefined;
    return;
  }
  const mode = cam.getCameraMode();
  const prior = slot.value;
  const dt = prior && prior.mode === mode ? s.live - prior.time : -1;
  const base = Math.atan2(depth, across) * (2 / Math.PI);
  let target = base;
  if (mode === 'sideline' && (a.action === 'cross' || a.action === 'dribble' || a.action === 'gather')) {
    const bank = smoothStep(.55,.95,Math.abs(across)) * smoothStep(-.35,.04,depth);
    const offset = bank * Math.max(0, .5 * soraiaLoadTurn(a) - fold(base));
    target = wrap(base + (across < 0 ? -offset : offset));
  }
  // Let the feet carry the turn under a braced upper body. Only the
  // chest opens to protect the bounce. Mask passes share the same sample.
  const shirt = follow(prior?.shirt, target, dt * 60, .15);
  const hips = follow(prior?.hips, base, dt * 60, .123);
  slot.value = { mode, time: s.live, shirt, hips };
  a.shirtYaw = fold(shirt.angle);
  a.hipYaw = fold(hips.angle);
  a.shirtDir = Math.abs(shirt.angle) > 1 ? -1 : 1;
  a.hipDir = Math.abs(hips.angle) > 1 ? -1 : 1;
}
