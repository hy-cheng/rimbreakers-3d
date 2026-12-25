import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { Pose } from '../cartoonRig';
import { previousArm } from './armContinuity';
import type { Arm, Leg } from './body';
import { inheritShoeKeys } from './illustratedFootwear';
import type { PaintTile, PaintLayer } from './paintedTypes';

type Pass = (a: Pose) => { head: Pose; body: Pose; mark: PlayerState; sleeveOnly?: boolean };
interface Turn {
  id: string;
  team: number;
  mode: ReturnType<CourtCamera['getCameraMode']>;
  at: number;
  view: Pose['view'];
  serial: number;
  dunk: boolean;
  winding: boolean;
  lean: number;
  span: number;
  until: number;
  from?: Arm;
  pass?: Pass;
}

const turns = new WeakMap<CourtCamera, Turn[]>();
const follow = (from: number, to: number, by: number) => from + Math.max(-by, Math.min(by, to - from));
const clamp = (v: number) => Math.min(1, Math.max(0, v));

// Approach the next drawing on an arc. Keep the palm over the head as
// the ball leaves and the arm opens out of the rim-side shoulder.
function arc(to: Arm, from: Arm, dir: number, t: number, overhead: boolean) {
  const dx = from[2] * dir - to[2], dy = from[3] - to[3];
  const lift = overhead ? Math.min(4, Math.hypot(dx, dy) * .16) * 4 * t * (1 - t) : 0;
  const arm = Object.assign([...to] as Arm, to);
  arm[0] += (from[0] * dir - to[0]) * (1 - t);
  arm[1] += (from[1] - to[1]) * (1 - t) - lift * .6;
  arm[2] += dx * (1 - t);
  arm[3] += dy * (1 - t) - lift;
  return arm;
}

// A fully crossed anticipation key can put each elbow on the opposite
// shoulder. Load beside the ribs, swing forward and give the authored lift
// full control well before the hands approach the lob.
function wind(a: Pose, lean: number, span: number, progress: number, weight: number) {
  const width = 6 + 8 * span, centre = 22 * Math.sin(lean);
  const swing = 5 * progress * progress, reach = 7 * (1 - progress) ** 3;
  function place(arm: Arm, x: number, y: number, w: number, h: number) {
    const copy = Object.assign([...arm] as Arm, arm);
    copy[0] += (centre + x - copy[0]) * weight;
    copy[1] += (a.hip + y - copy[1]) * weight;
    copy[2] += (centre + w - copy[2]) * weight;
    copy[3] += (a.hip + h - copy[3]) * weight;
    return copy;
  }
  return {
    front: place(a.front, -width - 1, -12, -width + swing - reach, -.5 * reach),
    rear: place(a.rear, width, -11, width + 5 + swing, -12 - swing)
  };
}

type ProfileKit = Record<string, PaintTile>;
const profiles = new WeakMap<Pose, { reveal: number; mood: string }>();

// An unobstructed cheek just before the full 3/4 portrait. The leading
// lock of the painted rear view covers the far eye. Both original drawings
// stay at their native size, without cross-fading one face into the other.
export function paintReturnProfile(a: Pose, c: CanvasRenderingContext2D, kits: Map<string,
    { small: ProfileKit; large: ProfileKit }>, original: PaintLayer, hair?: PaintLayer) {
  const stage = profiles.get(a);
  if (!stage || !a.illustrated) return false;
  const t = stage.reveal, band = a.illustrated === 'luana_ferraz';
  const kit = kits.get(a.illustrated);
  const art = a.density >= 3 ? kit?.large : kit?.small;
  const flip = a.dir > 0, side = flip ? 'right' : 'left';
  if (a.illustrated === 'val_kovacs') {
    const profile = art?.['profile_' + side];
    if (!profile) return false;
    // Preserve the rear fringe over the part of the profile hidden by
    // the turn. Both paintings already have the earring and loose tuft.
    c.save();
    original(c);
    c.restore();
    c.rotate(a.lean * .35 + a.tilt);
    const line = 6.15 - t * 5.5;
    c.beginPath();
    c.moveTo(line - 2, -10);
    c.bezierCurveTo(line + 2, -10, line, -4.5, line, -3.7);
    c.lineTo(line - 2, 2.1);
    c.lineTo(12, 2.1);
    c.lineTo(12, -10);
    c.closePath();
    c.clip();
    c.scale(a.dir, 1);
    c.drawImage(profile.image, -10.5, -19.76, 21, 26);
    return true;
  }
  const rear = art?.['back_' + side], face = art?.[side + '_' + stage.mood];
  if (!rear || !face) return false;

  if (band && !flip && a.view !== 'back' && hair) {
    // The near curl is still in front of the top of the shoulder.
    // Let the arm clear it from below as the loose lengths turn away.
    c.save();
    const tip = 6.9 + 10.6 * clamp((1 - t) * 3);
    c.beginPath();
    c.moveTo(-6, -8);
    c.lineTo(14, -8);
    c.lineTo(14, tip - 8);
    c.bezierCurveTo(11, tip - 6, 7.3, tip, 2.25, tip);
    c.bezierCurveTo(-4, tip - 4, -7, 1, -6, -8);
    c.closePath();
    c.clip();
    hair(c);
    c.restore();
  }
  if (band && a.view === 'back') {
    // The far ribbon belongs to the back painting. Keep its original
    // attachment until the head clears the shoulder.
    c.save();
    original(c);
    c.restore();
  }
  c.rotate(a.lean * .35 + a.tilt);
  c.scale(-1, 1);
  const height = band ? 22 : 26;
  c.translate(-11, band ? -18.48 : -18.72);
  function tile(source: PaintTile, nudge = 0) {
    c.save();
    if (flip) { c.translate(22, 0); c.scale(-1, 1); }
    c.drawImage(source.image, flip ? -nudge : nudge, 0, 22, height);
    c.restore();
  }
  if (band) {
    if (a.view !== 'back') tile(rear);
    const clear = 1.05 + 4.95 * t, high = flip ? 10.32 : 9.33;
    c.beginPath();
    c.moveTo(7.8, high);
    c.bezierCurveTo(6.45, 11.1, 7.25, 12.25, 5.37, 12.75);
    c.bezierCurveTo(5.7, 15.75, 6.65, 18.18, 8.4, 18.72);
    c.bezierCurveTo(7 + clear, 17.2, 8.5 + clear, 14.2, 8.1 + clear, 11.97);
    c.quadraticCurveTo(7.95 + clear, 9.88 - clear * .035, 7.8, high);
    c.closePath();
    c.clip();
    tile(face, (flip ? -.81 : -2.84) + .45 * t);
    return true;
  }
  c.save();
  c.beginPath();
  c.moveTo(6.5, 9.7);
  c.quadraticCurveTo(6.25, 13.8, 6.5, 15.2);
  c.lineTo(7.25, 18.8);
  c.lineTo(14.4, 18.8);
  c.lineTo(14.4, 9.7);
  c.closePath();
  c.clip();
  tile(face, (flip ? -.84 : -.52) + .4 * t);
  c.restore();
  const open = -.75 + 4.75 * t;
  c.beginPath();
  c.rect(-1, -1, 24, 28);
  c.moveTo(8.02, 10.45);
  c.bezierCurveTo(8.1, 11.8, 8.4, 12.33, 6.93, 13.45);
  c.bezierCurveTo(6.63, 14.88, 8.12, 16.65, 7.5, 18.61);
  c.lineTo(9.45, 18.61);
  c.quadraticCurveTo(9.15 + open, 16.65, 9.9 + open, 13.21);
  c.bezierCurveTo(10.85 + open, 11.78, 9.4 + open, 11.56, 8.02, 10.45);
  c.closePath();
  c.clip('evenodd');
  tile(rear);
  return true;
}

// Keep the outside shoe under the loaded knee while the inside heel
// peels off the floor. Pick support from the first real walking pose,
// then roll onto that new foot before the hips finish turning.
type Exit = { time: number; id: string; dir: number; team: number;
  x: number; y: number; actionCam: boolean; serial: number; feet: [number, number]; support?: number };
const steps = new WeakMap<CourtCamera, Exit>();
const smooth = (u: number) => clamp(u) ** 2 * (3 - 2 * clamp(u));

export function returnStep(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose) {
  if (s.phase !== PlayPhase.Inbound || p.pose !== 'Celebrate_Score' ||
      !a.illustrated || p.index === s.owner || p.z || p.down || p.air || p.stun ||
      a.ballX !== undefined || (a.action !== 'run' && a.action !== 'idle')) return;
  const hit = cam.goalHits[p.team];
  if (!hit?.dunk || hit.finish?.owner !== p.index || hit.finish.ultimate || hit.finish.oop) return;
  const actionCam = cam.getCameraMode() === '2k';
  const celebrating = hit.poster && p.actionId === EWebAction.CelebrateScore;
  if (!celebrating && p.actionId !== EWebAction.Walk && p.actionId !== EWebAction.Jog) return;
  const start = steps.get(cam);
  // A poster can enter directly into a running celebration. Capture
  // the spread stance once, before the first foot leaves the floor.
  const first = celebrating
    ? !start || start.id !== p.id || start.serial !== p.actionSerial || start.team !== p.team ||
      start.actionCam !== actionCam || s.live <= start.time || s.live > start.time + .3
    : p.actionId === EWebAction.Walk && a.action === 'idle';
  if (first && (!celebrating || Math.hypot(p.vx, p.vy) < 1.25) &&
      (a.view === 'back' || (celebrating && !actionCam && a.view === 'front')) &&
      a.right[2] - a.left[2] > 24 && Math.abs(a.left[3] - a.right[3]) < 1) {
    steps.set(cam, { time: s.live, id: p.id, team: p.team, dir: a.dir, x: p.x, y: p.y, serial: p.actionSerial, actionCam,
      feet: [a.left[2], a.right[2]] });
    return;
  }
  if (!start || start.id !== p.id || start.team !== p.team || start.actionCam !== actionCam ||
      ((p.actionSerial - start.serial) & 0xffff) > 1) return;
  const frame = 60 * (s.live - start.time);
  if (frame < 0 || frame >= (actionCam ? 12 : 15) || a.action !== 'run') { steps.delete(cam); return; }
  const sign = start.dir * a.dir;
  if (!start.support && Math.abs(a.left[3] - a.right[3]) > .3) {
    start.support = sign * (a.left[3] > a.right[3] ? -1 : 1);
  }
  if (!start.support) return;
  const drift = (cam.project(start.x, start.y, 0).x - a.x) * a.dir / a.scale;
  if (!actionCam && celebrating) {
    // A sideline turn can exchange the two projected leg slots.
    // Read the run's next support, so its swing foot lands before the
    // loaded ankle releases rather than sliding through the same shoe.
    const basis = cam.lens.matrixWorld.elements;
    const going = basis[0] * p.vx + basis[2] * p.vy;
    if (start.dir * going >= 0 || Math.abs(drift) > 32) return;
    const crossing = a.left[3] > a.right[3] && frame >= 1.5;
    const drive = smooth((frame - 5.7) / 6.3);
    const step = clamp((frame - 1.1) / 4.6);
    const foot = (leg: Leg, leading: boolean): Leg => {
      const pos = start.feet[leading ? 0 : 1] * sign + drift;
      let x: number, y: number, roll: number;
      if (!crossing) {
        roll = smooth((frame - (leading ? 4 : 2)) / (leading ? 6 : 4));
        x = pos + (leg[2] - pos) * roll;
        y = (leading ? 0 : -3.8 * smooth(frame / 4)) * (1 - roll) + (leg[3] + 5) * roll;
      } else if (leading) {
        roll = drive;
        x = pos + (leg[2] - pos) * drive;
        y = (leg[3] + 5) * smooth((frame - 5.7) / 3);
      } else {
        roll = smooth((frame - 6) / 5);
        const next = drift - 2.9 * sign;
        const travel = pos + (next - pos) * smooth(step);
        x = travel + (leg[2] - travel) * roll;
        y = -4 * Math.sin(Math.PI * step) + (leg[3] + 5) * roll;
      }
      const dx = x - leg[2], dy = y - 5 - leg[3];
      return [leg[0] + dx * .52, leg[1] + dy * .48, x, y - 5, leg[4] * roll];
    };
    const pose = { ...a, left: foot(a.left, sign > 0), right: foot(a.right, sign < 0) };
    inheritShoeKeys(pose, a);
    return pose;
  }
  if (!actionCam) {
    // Seen from the sideline, the projected drawing slots cross when
    // the shoulders turn. Pick the lower ankle after that crossing.
    const lead = frame < 3.5 || a.left[3] > a.right[3] ? -1 : 1;
    const roll = smooth((frame - 3.7) / 10.6);
    const swing = smooth(frame / 7.25);
    const move = (leg: Leg, loaded: boolean): Leg => {
      const goal = start.feet[loaded ? 0 : 1] * sign + drift;
      const amount = loaded ? 1 - roll : 1 - swing;
      const dx = (goal - leg[2]) * amount;
      const dy = loaded ? (-5 - leg[3]) * amount :
        (-5 - 5 * smooth(frame / 5) - leg[3]) * (1 - swing);
      return [leg[0] + dx * .52, leg[1] + dy * .45, leg[2] + dx, leg[3] + dy, leg[4] * (1 - amount)];
    };
    const pose = { ...a, left: move(a.left, lead < 0), right: move(a.right, lead > 0) };
    inheritShoeKeys(pose, a);
    return pose;
  }
  if (Math.abs(drift) > 7) return;
  // End-on, keep the grounded heel at the first drawing as the toe
  // turns. The crossing foot lands before the loaded ankle comes up.
  const release = celebrating ? smooth((frame - 5.7) / 4.3) : smooth((frame - 6.9) / 4.6);
  const swing = clamp((frame - .4) / (celebrating ? 5.3 : 6.6));
  const land = celebrating ? smooth((frame - 10) / 2) : smooth((frame - 9) / 3);
  const plant = (leg: Leg, side: number): Leg => {
    const planted = side * sign === start.support;
    const offset = start.feet[side * sign < 0 ? 0 : 1] * sign + drift;
    const weight = planted ? 1 - release : 1 - smooth(swing);
    const dx = (offset - leg[2]) * weight;
    const up = planted ? (leg[3] + 5) * release - (celebrating ? 4.8 : 3.1) * Math.sin(release * Math.PI) :
      -6.1 * Math.sin(swing * Math.PI) + (leg[3] + 5) * land;
    const dy = up - 5 - leg[3];
    return [leg[0] + dx * .5, leg[1] + dy * .53, leg[2] + dx, leg[3] + dy, leg[4]];
  };
  const pose = { ...a, left: plant(a.left, -1), right: plant(a.right, 1) };
  inheritShoeKeys(pose, a);
  return pose;
}

// The scorer has come off the rim. A profile chest is much narrower
// than the back jersey. Reveal the shoulder before the face reaches
// profile, then let the chest follow the player's turn back up court.
function inboundTurn(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose): Pass | undefined {
  if ((a.special && a.special !== 'CelebrateScore') || a.gaze || a.ballX !== undefined || p.pose !== 'Celebrate_Score' ||
      p.index === s.owner || p.vx * (p.team ? 1 : -1) <= 0 || p.air || p.z || p.down || p.stun) return;
  const hit = cam.goalHits[p.team];
  if (!hit?.dunk || hit.finish?.owner !== p.index || hit.finish.ultimate || hit.finish.oop) return;
  const actionCam = cam.getCameraMode() === '2k', defne = p.id === 'defne_aksoy';
  const walk = p.actionId === EWebAction.Walk;
  const fringe = !actionCam && hit.poster && p.actionId === EWebAction.CelebrateScore && a.view === 'back' &&
    p.id === 'val_kovacs' && p.faceX * (p.team ? 1 : -1) > .6;
  if (!actionCam && !fringe && (!defne || p.faceX * (p.team ? 1 : -1) < .6 ||
      (!walk && (p.actionId !== EWebAction.Jog || p.actionAge >= .045)))) return;
  const basis = cam.lens.matrixWorld.elements;
  const depth = basis[0] * p.faceY - basis[2] * p.faceX;
  const side = (basis[0] * p.faceX + basis[2] * p.faceY) * a.dir;
  if (side < .39 || depth < -.78 || depth > .9) return;
  const band = p.id === 'luana_ferraz';
  const reveal = defne ? depth > -.54 && depth < .31 && (actionCam || walk || p.actionAge < .025)
    : band && depth > -.4 && depth < .4;
  const narrow = clamp((.85 - Math.abs(depth - .02)) / .55);
  const edge = depth > (actionCam ? -.32 : -.42) && depth < .62;
  const chest = fringe ? 'back' : edge ? 'side' : depth < 0 ? 'back' : 'front';
  const view = fringe ? (depth < -.36 ? 'back' : 'side') : depth < -.03 ? 'back' : depth < .4 ? 'side' : 'front';
  const faceQuarter = view === 'side' ? undefined : view === 'back'
    ? a.dir > 0 ? 'torso_back_right' : 'torso_back_left'
    : a.dir > 0 ? 'torso_front_right' : 'torso_front_left';
  return source => {
    const front = Object.assign([...source.front] as Arm, source.front);
    // The open palm recovers beside the shorts while the high hand drops.
    const trail = actionCam ? clamp((front[3] - source.hip + 9) / 7) * clamp(1 - Math.abs(depth - .04) / .55) : 0;
    front[2] -= Math.max(0, front[2] + 7) * trail;
    front[0] -= Math.max(0, front[0] + 10) * trail * .58;
    // The near forearm can still be folded behind the back number
    // when the profile appears. Let it clear the seam with the wrist.
    const sleeveOnly = fringe && view === 'side' && front[3] < front[1] && front[2] > front[0];
    const head: Pose = { ...source, view, faceQuarter, front, square: false, profile: view === 'side',
        // A walk can start while the scoring pose is still active. Keep its
        // arm route through profile instead of switching to a guard shuffle.
        special: source.special ?? 'CelebrateScore',
        twist: view === 'side' ? .78 : source.twist + (.47 - source.twist) * narrow };
    if (fringe && view === 'back') {
      profiles.set(head, { reveal: clamp((depth + .81) / .4), mood: '' });
    } else if (reveal) {
      const charged = !!p.ultReady || a.mood === 'roar' || (defne && a.mood === 'grin');
      const mood = charged ? (defne && a.mood === 'blink' ? 'chargeblink' : 'charged')
        : a.mood === 'blink' ? 'blink' : band ? 'grin' : 'smirk';
      profiles.set(head, { reveal: clamp(band ? (depth + .33) / .65 : (depth + .45) / .6), mood });
    }
    return {
      head, sleeveOnly,
      body: { ...source, view: chest, square: false, profile: !fringe && edge,
        twist: fringe ? .74 - .22 * smooth((depth + .76) / .52) : edge ? .78 : source.twist + (.66 - source.twist) * narrow },
      mark: p
    };
  };
}

export function turnThrough(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose) {
  if (!a.illustrated || a.outletArms || a.boardTurn || a.quarter) return;
  if (s.phase === PlayPhase.Inbound && (a.action === 'run' || a.action === 'idle'))
    return inboundTurn(cam, p, s, a);
  const lob = p.actionId === EWebAction.Dunk_AlleyOop && a.action === 'dunk' && !s.ultimate && !s.oop;
  const dunk = lob && s.phase === PlayPhase.Dunk && p.index === s.owner;
  // The in-game rim solver holds the actual lip until the player lets go.
  // Ease an immediate release only when playback lacks that score snapshot.
  const held = cam.goalHits[p.team];
  const release = lob && s.phase === PlayPhase.Inbound && a.ballX === undefined &&
    !(held?.dunk && held.finish?.owner === p.index);
  const idle = !a.special && a.action === 'idle' && s.phase === PlayPhase.Pass && p.index !== s.owner && a.ballX === undefined;
  if (!dunk && !release && !idle) return;

  const age = s.playElapsed ?? 0, lift = s.dunkTakeoff ?? 0, catchAt = s.dunkCatch ?? 0;
  const loading = dunk && lift > 0 && age < lift && catchAt - age > .2;
  const mode = cam.getCameraMode();
  let group = turns.get(cam);
  if (!group) turns.set(cam, group = []);
  let last = group[p.index];
  const pitch = a.lean * a.dir;
  const span = a.twist * (a.profile && a.view === 'side' ? 2.6 / 8.6 : 1);
  if (!last || last.id !== p.id || last.team !== p.team || last.mode !== mode || s.live < last.at ||
      s.live - last.at > .1 || last.serial !== p.actionSerial) {
    last = group[p.index] = {
      id: p.id, team: p.team, mode, at: s.live, view: a.view, serial: p.actionSerial,
      dunk, winding: false, lean: pitch, span, until: 0
    };
  } else if (s.live === last.at || s.paused) return last.pass;

  // During a quick reversal there are only a few frames in profile.
  // Advance the sleeve sockets on every step, including an idle cache hit.
  const step = Math.min(2, (s.live - last.at) * 60);
  if (((idle || loading) && a.view !== last.view) || (release && last.dunk)) {
    last.until = s.live + .11;
    last.from = release || (idle && a.view === 'front') ? previousArm(cam, p, s, -a.dir) : undefined;
  }
  if (loading && a.front[0] >= a.rear[0] - 1) last.winding = true;
  const fade = Math.min(.16, (catchAt - lift) * .26);
  const weight = dunk && last.winding && fade > 0 ? clamp(1 - (age - lift) / fade) : 0;
  const moving = s.live < last.until && (idle || loading || release);
  last.lean = moving ? follow(last.lean, pitch, .09 * step) : pitch;
  last.span = moving ? follow(last.span, span, .20 * step) : span;
  last.at = s.live;
  last.view = a.view;
  last.dunk = dunk;
  if (!moving && !weight) {
    last.pass = undefined;
    return;
  }

  const lean = last.lean * a.dir, twist = last.span;
  const elapsed = .11 - (last.until - s.live);
  const t = clamp(release ? .05 + elapsed * 9 : .27 + elapsed * 16);
  const arms = weight ? wind(a, lean, twist, clamp(age / lift), weight)
    : { front: last.from && t < 1 ? arc(a.front, last.from, a.dir, t, release) : a.front, rear: a.rear };
  // Apply this clone only after the live sprite and uniform are selected.
  // The leg pass keeps its own projection and plant, including on redraw.
  last.pass = source => ({
    head: { ...source, ...arms, lean, twist: release ? source.twist : twist, profile: release && source.profile },
    body: { ...source, lean },
    mark: p
  });
  return last.pass;
}
