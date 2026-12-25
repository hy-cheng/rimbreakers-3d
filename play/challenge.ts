import { Quaternion, type Vector3 } from 'three';
import { inMotion } from '../../../src/render/2d/anticipation';
import { EWebAction as Action, PlayPhase } from '../../../src/sim/types';
import { v, ankleY, hipY, kneeY, Joint, clamp, smooth, digitIndex } from '../../../src/render/toon/mesh';
import { reach, type Pose } from '../../../src/render/toon/rig';
import type { MatchState } from '../../../src/sim/types';
import type { Body } from '../../../src/render/toon/roster';
import { soleHeight } from '../../../src/render/toon/shoes';
import type { Frame } from './performance';

type Actor = { frame?: Frame & { guided?: boolean }; b: Body };
type Opening = {
  slot: number; carrier: number; first: number; duration: number; last: number;
  drive: number; side: number; crowded: boolean; high: Joint; leading: Joint;
  startHip: Vector3; left: Vector3; right: Vector3;
  x: number; z: number; offsetX: number; offsetZ: number;
  exchange?: boolean;
  base?: { j: Joint; peg?: Vector3 };
  hit?: { time: number; age: number; x: number; z: number; resume?: number };
};

type Load = {
  clock: number; slot: number; challenger: Actor; owner: number; carrier: Actor; sequence?: number;
  left: Vector3; right: Vector3;
};

function lift(f: Frame, unit: number, j: Joint) {
  const shoe = f.pose[j], forward = v(0, 0, 1).applyQuaternion(shoe.rotation);
  return (shoe.at.y + f.origin.y - soleHeight(-Math.asin(clamp(forward.y, -1, 1)))) * unit;
}

// Remember the last planted pair before the turn opens. A late first sample
// or a lead already in the air leaves the prescribed stride intact.
function waiting(s: MatchState, actors: readonly Actor[]): Load | undefined {
  if (s.phase !== PlayPhase.Dunk || s.ultimate || s.oop || s.stop || s.freeze || s.paused) return;
  const p = s.players[s.dunkChallenger ?? -1], carrier = s.players[s.owner];
  if (!p || !carrier || p.team === carrier.team || p.air || p.down || p.z || p.actionId === Action.Contest) return;
  const { frame, b } = actors[p.index];
  if (!frame || frame.contact || frame.guided ||
      Math.max(lift(frame, b.unit, Joint.LFoot), lift(frame, b.unit, Joint.RFoot)) > .006) return;
  const left = frame.pose[Joint.LFoot].at.clone().add(frame.origin).multiplyScalar(b.unit);
  const right = frame.pose[Joint.RFoot].at.clone().add(frame.origin).multiplyScalar(b.unit);
  return { clock:s.live, slot:p.index, challenger:actors[p.index], owner:s.owner, carrier:actors[s.owner], sequence:s.possessionId, left, right };
}

// Entering a wider contest from a narrow turn can request two simultaneous
// swing steps. Keep the opposite instep under weight until the lead lands.
function openFromLoad(k: Opening, s: MatchState, actors: readonly Actor[], previous?: Load) {
  const { frame, b } = actors[k.slot];
  if (!frame || !previous || k.slot !== previous.slot || k.carrier !== previous.owner ||
      actors[k.slot] !== previous.challenger || actors[k.carrier] !== previous.carrier ||
      s.possessionId !== previous.sequence || s.live <= previous.clock || s.live - previous.clock > .025) return;
  const l = lift(frame, b.unit, Joint.LFoot), r = lift(frame, b.unit, Joint.RFoot);
  if (Math.min(l, r) < .018 || Math.max(l, r) > .08) return;
  const span = (a: Vector3, b: Vector3) => Math.hypot(a.x - b.x, a.z - b.z);
  if (span(k.left, k.right) - span(previous.left, previous.right) < .12) return;
  const left = k.leading === Joint.LFoot;
  const from = left ? k.right : k.left, keep = left ? previous.right : previous.left;
  const lead = left ? k.left : k.right, prior = left ? previous.left : previous.right;
  if (span(from,keep) > .24 || span(lead,prior) > .25) return;
  from.copy(keep);
  lead.lerp(prior, .5);
  k.exchange = true;
}

function prepare(s: MatchState, actors: readonly Actor[]): Opening | undefined {
  const p = s.players[s.dunkChallenger ?? -1];
  if (!p || s.phase !== PlayPhase.Dunk || s.oop || s.ultimate || s.freeze || s.paused ||
      s.stop || p.down || p.air || p.actionId !== Action.Contest || p.actionPartner !== s.owner) return;
  const carrier = s.players[s.owner], cue = inMotion(s, p.index);
  if (!carrier || carrier.team === p.team || carrier.z < .56 || s.ballZ < 2.7 ||
      !cue?.challengeIn || cue.challengeIn < .28 || cue.challengeIn > .31) return;
  const { frame, b } = actors[p.index];
  if (!frame || frame.contact || frame.guided) return;

  // A second defender already in the lane makes this a short side step.
  // Otherwise the back shoe has room to pass behind the lead foot.
  const side = Math.sign(p.y - carrier.y || cue.vy);
  const drive = Math.sign(s.ballX - p.x);
  if (!drive || !side) return;
  const crowded = s.players.some(q => {
    if (q.index === p.index || q.team !== p.team) return false;
    const ahead = drive * (q.x - p.x), across = side * (q.y - p.y);
    return ahead > .1 && ahead < 1.55 && across > -.08 && across < 1.07;
  });
  const point = (j: Joint) => frame.pose[j].at.clone().add(frame.origin).multiplyScalar(b.unit);
  const left = point(Joint.LFoot), right = point(Joint.RFoot), startHip = point(Joint.Hip);
  return {
    slot: p.index, carrier: s.owner, first: s.live, duration: cue.challengeIn, last: s.live,
    drive, side, crowded, startHip, left, right, offsetX: 0, offsetZ: 0,
    leading: (right.z - left.z) * side > 0 ? Joint.RFoot : Joint.LFoot,
    high: p.actionSide > 0 ? Joint.RArm : Joint.LArm,
    x: crowded ? startHip.x + .35 * drive : s.ballX + .34 * drive,
    z: crowded ? startHip.z + .68 * side : carrier.y + 1.178 * side
  };
}

// Rotate the whole bent chain, including the wrist and digits, around the
// shoulder. The actual block arm takes over through the first airborne steps.
function raise(pose: Pose, k: Opening, progress: number, press: number, target: Vector3) {
  if (progress >= 1.3 && !press) return;
  for (const j of [Joint.RArm, Joint.LArm]) {
    const high = k.high === j, right = j === Joint.RArm;
    const from = pose[j].at.clone();
    if (high && press > 0) {
      const elbow = pose[j + 1].at.clone();
      const arm = elbow.clone().sub(from).normalize();
      const fore = pose[j + 2].at.clone().sub(elbow).normalize();
      const angle = arm.angleTo(fore), reserve = .25;
      if (angle > reserve) {
        const unroll = new Quaternion().slerp(new Quaternion().setFromUnitVectors(fore, arm),
          press * (1 - reserve / angle));
        const open = (i: number) => {
          pose[i].at.sub(elbow).applyQuaternion(unroll).add(elbow);
          pose[i].rotation.premultiply(unroll);
        };
        for (let i = j + 1; i < j + 4; ++i) open(i);
        const end = right ? digitIndex(1, 0) : pose.length;
        for (let i = digitIndex(right ? -1 : 1, 0); i < end; ++i) open(i);
      }
    }
    const direction = from.clone().sub(pose[right ? Joint.LArm : Joint.RArm].at).setY(0).normalize();
    const reachAxis = pose[j + 3].at.clone().sub(from).normalize();
    let blend = high
      ? smooth((progress - .04) / .55) * (1 - smooth((progress - .80) / .5))
      : smooth((progress - .02) / .40) * (1 - smooth((progress - .56) / .33));
    direction.multiplyScalar(high ? .10 : .52);
    direction.x += k.drive * (high ? .24 : .19);
    direction.y = high ? 1 : -.72;
    if (high && press) {
      const inward = target.clone().sub(from).normalize();
      direction.normalize().lerp(inward, press);
      blend += (1 - blend) * press;
    }
    if (!high && press) {
      const counter = from.clone().sub(pose[Joint.Chest].at).setY(0).normalize().multiplyScalar(.44);
      counter.x -= k.drive * .71;
      counter.y = -.55;
      const guard = press * smooth((.05 - k.side * direction.z) / .26);
      direction.normalize().lerp(counter.normalize(), guard);
      blend += (1 - blend) * guard;
    }
    const dq = new Quaternion().slerp(new Quaternion().setFromUnitVectors(reachAxis, direction.normalize()), blend);
    const turn = (i: number) => {
      pose[i].at.sub(from).applyQuaternion(dq).add(from);
      pose[i].rotation.premultiply(dq);
    };
    for (let i = j; i < j + 4; ++i) turn(i);
    const digits = digitIndex(right ? -1 : 1, 0);
    const end = right ? digitIndex(1, 0) : pose.length;
    for (let i = digits; i < end; ++i) turn(i);
  }
}

// Contact space stays in metres until solving the two leg chains.
// Keep the authored toe heading, sole height and both bone lengths.
function advance(pose: Pose, k: Opening, origin: Vector3, unit: number, progress: number) {
  // Preserve the arriving pair, including any sole already off the floor.
  if (progress < 0 || (!progress && !k.exchange) || progress >= 1.2) return;
  for (const j of [Joint.RFoot, Joint.LFoot]) {
    const lead = k.leading === j;
    const from = (j === Joint.RFoot ? k.right : k.left).clone(), to = from.clone();
    const run = k.crowded ? (lead ? -.265 : -.086) : (lead ? .28 : .74);
    const across = k.crowded ? (lead ? .71 : .30) : (lead ? .675 : .66);
    to.x = k.startHip.x + k.drive * run;
    to.z = k.startHip.z + k.side * across;
    const begin = lead ? 0 : (k.crowded ? .28 : .239);
    const end = lead ? (k.crowded ? .28 : .22) : .66;
    const x = clamp((progress - begin) / (end - begin));
    const fade = lead ? smooth((progress - .52) / .57) : smooth((progress - .85) / .35);
    const target = from.lerp(to, x * (1 + .23 * (1 - x) * (2 * x - 1)));
    const foot = pose[j], forward = v(0, 0, 1).applyQuaternion(foot.rotation);
    const pitch = -Math.asin(clamp(forward.y, -1, 1));
    target.y = soleHeight(pitch) * unit + Math.sin(Math.PI * x) * .09;
    target.multiplyScalar(1 / unit).sub(origin).lerp(foot.at, fade);
    if (progress >= 1 || (!progress && lead)) target.y = foot.at.y;
    else if (lead && progress > .6) target.y += Math.sin(Math.PI * (progress - .6) / .4) * .06 / unit;
    if (lead && !k.crowded) {
      // Fold the unweighted instep in toward the floating knee before the
      // push leaves the ground, so the foot needn't cross it in one step.
      const gather = smooth((progress - .61) / .27) * (1 - smooth((progress - .942) / .074));
      target.z -= .132 * k.side * gather / unit;
    }
    foot.at.copy(reach(pose, j - 2, pose[j - 2].at.clone(), target, forward.setY(0).normalize(),
      hipY - kneeY, kneeY - ankleY, v(1, 0, 0).applyQuaternion(foot.rotation)));
  }
}

function support(pose: Pose, j: Joint, next: Vector3) {
  const foot = pose[j], base = pose[j - 2].at.clone();
  const a = hipY - kneeY, b = kneeY - ankleY;
  const direction = foot.at.clone().sub(base).normalize();
  const pole = pose[j - 1].at.clone().sub(base);
  pole.addScaledVector(direction, -pole.dot(direction));
  const radius = Math.sqrt(Math.max(0, (a + b - .14) ** 2 - (next.y - base.y) ** 2));
  const step = next.clone().sub(base).setY(0).clampLength(0, radius);
  next.x = base.x + step.x;
  next.z = base.z + step.z;
  foot.at.copy(reach(pose, j - 2, base, next, pole, a, b, v(1,0,0).applyQuaternion(foot.rotation)));
}

// Let the nearer instep arrive under the falling hip. Preserve the original
// vertical trajectory and roll. The unloaded leg passes on the Down clock.
function land(pose: Pose, k: Opening, origin: Vector3, unit: number, elapsed: number, down: number, faceX: number, faceY: number) {
  if (elapsed <= .133 || down >= .365) return;
  const hip = pose[Joint.Hip].at;
  const stance = k.base ??= {
    j: k.side * (pose[Joint.RFoot].at.z - pose[Joint.LFoot].at.z) < 0 ? Joint.RFoot : Joint.LFoot,
    peg: undefined as Vector3 | undefined
  };
  const j = stance.j, shoe = pose[j];
  const next = shoe.at.clone();
  const forward = v(0, 0, 1).applyQuaternion(shoe.rotation);
  const plane = soleHeight(-Math.asin(clamp(forward.y, -1, 1)));
  if (!stance.peg) {
    const tuck = smooth((elapsed - .133) / .126);
    const side = Math.sign((next.x - hip.x) * faceY - (next.z - hip.z) * faceX);
    const width = Math.hypot(next.x - hip.x, next.z - hip.z);
    const load = clamp(width, .32 / unit, .36 / unit) * side;
    const pocket = k.crowded ? smooth((elapsed - .207) / .064) : 0;
    next.x += (hip.x + faceY * load + k.drive * (.205 + .076 * pocket) / unit - next.x) * tuck;
    next.z += (hip.z - faceX * load + k.side * (.062 + .061 * pocket) / unit - next.z) * tuck;
    if ((next.y + origin.y - plane) * unit < .004) stance.peg = next.clone().add(origin);
  }
  if (stance.peg) {
    const travel = clamp((down - .15) / .203);
    const transfer = .34 * smooth(travel) + .66 * travel * (1.74 - .74 * travel);
    next.copy(stance.peg).sub(origin).lerp(shoe.at, transfer);
    next.y = shoe.at.y;
  }
  support(pose, j, next);
}

export function createLaunch() {
  let step: Opening | undefined;
  let saved: Load | undefined;
  function reset() { step = undefined; saved = undefined; }
  function apply(s: MatchState, actors: readonly Actor[]) {
    if (step && (s.live < step.last || s.live - step.last > .05)) reset();
    if (!step) {
      step = prepare(s, actors);
      if (!step) { saved = waiting(s, actors); return; }
      openFromLoad(step, s, actors, saved);
      saved = undefined;
    }
    const k = step, player = s.players[k.slot], actor = actors[k.slot];
    const { frame, b } = actor;
    if (!frame || frame.contact || frame.guided || !player) return reset();
    const takeoff = k.first + k.duration;
    if (!k.hit) {
      if (s.owner !== k.carrier || s.phase !== PlayPhase.Dunk || s.stop || s.oop || s.ultimate) return reset();
      if (player.down > 0) {
        if (s.live <= takeoff) return reset();
        k.hit = { time: s.live, age: s.playElapsed ?? 0, x: k.offsetX, z: k.offsetZ };
      } else if (s.live > takeoff + .14) return reset();
    }
    k.last = s.live;
    const hit = k.hit;
    // A live clock step alone does not end the impact hold.
    if (hit && hit.resume === undefined && ((s.playElapsed ?? 0) > hit.age + .00005 || (!s.freeze && !s.paused))) hit.resume = s.live - 1 / 60;
    const elapsed = hit?.resume !== undefined ? Math.max(0, s.live - hit.resume) : 0;
    const age = (hit ? hit.time + elapsed : s.live) - k.first;
    const t = clamp(age / (k.duration + .052));
    const release = 1 - smooth((elapsed - (k.crowded ? .38 : .31)) / (k.crowded ? .47 : .41));
    if (release <= 0) return reset();
    if (hit) {
      const glide = smooth(elapsed / .19);
      const trail = smooth((elapsed - .072) / .18);
      k.offsetX = (hit.x + (k.crowded ? .087 * k.drive * trail : .15 * k.drive * glide)) * release;
      const recoil = k.crowded ? .27 * smooth(elapsed / .28) - .155 * trail : -.27 * glide;
      k.offsetZ = (hit.z + k.side * recoil) * release;
    } else {
      const hip = frame.pose[Joint.Hip].at.clone().add(frame.origin).multiplyScalar(b.unit);
      const drive = k.crowded ? smooth(t * .9) : t * (.33 + .97 * t - .30 * t * t);
      const load = (k.crowded ? .225 : .16) * smooth(t / .25) * (1 - smooth((t - .39) / .38));
      k.offsetX = k.startHip.x + (k.x - k.startHip.x) * drive - k.drive * load - hip.x;
      k.offsetZ = k.startHip.z + (k.z - k.startHip.z) * smooth(t * (k.crowded ? 2.06 : 1.74)) - hip.z;
    }
    // After the outside shoe clears, the raised arm reaches across the gap.
    const press = smooth((age / k.duration - .58) / .48) * (1 - smooth((elapsed - .018) / .25));
    const dx = k.offsetX + k.drive * (k.crowded ? .064 : .25) * press;
    const dz = k.offsetZ - k.side * (k.crowded ? .10 : .29 + .130 * smooth((age / k.duration - .9) / .21)) * press;
    const target = v(s.ballX, s.ballZ, s.ballY).multiplyScalar(1 / b.unit).sub(frame.origin);
    // The driver remembers its own impact pose. Work on a separate view to
    // avoid carrying the visual correction into the following recovery.
    const pose = frame.pose.map(j => ({
      at: j.at.clone().add(v(dx / b.unit, 0, dz / b.unit)),
      rotation: j.rotation.clone()
    }));
    if (press > 0) {
      const origin = pose[Joint.Hip].at;
      const aim = target.clone().sub(origin).setY(0).normalize();
      const axis = v(aim.z, 0, -aim.x);
      const lean = new Quaternion().setFromAxisAngle(axis, press * (k.crowded ? .24 : .12));
      for (let j = Joint.Spine; j < pose.length; ++j) {
        if ((j >= Joint.RThigh && j <= Joint.RFoot) || (j >= Joint.LThigh && j <= Joint.LFoot)) continue;
        pose[j].at.sub(origin).applyQuaternion(lean).add(origin);
        pose[j].rotation.premultiply(lean);
      }
      const across = pose[k.high].at.clone().sub(pose[k.high === Joint.RArm ? Joint.LArm : Joint.RArm].at);
      const line = target.clone().sub(pose[Joint.Chest].at);
      const tilt = new Quaternion().setFromAxisAngle(across.cross(line).normalize(), press * .43);
      const base = pose[Joint.Chest].at.clone();
      for (let j = Joint.Chest; j < pose.length; ++j) {
        if ((j >= Joint.RThigh && j <= Joint.RFoot) || (j >= Joint.LThigh && j <= Joint.LFoot)) continue;
        pose[j].at.sub(base).applyQuaternion(tilt).add(base);
        pose[j].rotation.premultiply(tilt);
      }
      const upright = tilt.clone().invert();
      const neck = pose[Joint.Neck], head = pose[Joint.Head];
      neck.rotation.premultiply(upright);
      head.at.sub(neck.at).applyQuaternion(upright).add(neck.at);
      head.rotation.premultiply(upright);
    }
    actor.frame = { ...frame, pose };
    raise(pose, k, age / k.duration, press, target);
    advance(pose, k, frame.origin, b.unit, age / k.duration);
    if (hit) land(pose, k, frame.origin, b.unit, elapsed, player.actionId === Action.Down ? player.actionAge : 0, player.faceX, player.faceY);
  }
  return { apply, reset };
}
