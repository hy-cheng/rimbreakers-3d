import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import { smoothStep as ease } from './easing';
import { inMotion } from './anticipation';
import type { CourtCamera } from '../court';

// The simulation reports a fully extended shot even when the player had
// only a few ticks to collect it. One beat drives the foot, pelvis, ribs,
// hands and the start of the free ball. Never retime the simulated release.
export interface JumpBeat {
  phase: number;
  height: number;
  toe: number;
  floating: number;
  load: number;
  drive: number;
  land: number;
  handAge: number;
}
interface Charge {
  slot: number; id: string; serial: number; live: number;
  elapsed: number; duration: number; rushed: number;
}
const draws = new WeakMap<CourtCamera, Charge>();

function charge(p: PlayerState, s: MatchState, cam?: CourtCamera) {
  const gather = p.actionId === EWebAction.ShotGather;
  const prev = cam && draws.get(cam);
  const recent = prev && prev.slot === p.index && prev.id === p.id &&
    s.live >= prev.live && s.live - prev.live < .18;
  if (!gather && recent && ((p.actionSerial - prev.serial) & 65535) === 1) {
    prev.live = s.live;
    return prev;
  }
  // actionSpan is in seconds. The meter's sweet spot is only a fraction
  // of the permissible hold, never an elapsed duration.
  const normal = gather && p.actionSpan > 0 ? p.actionSpan : .6;
  const hold = gather ? p.hold : 0;
  const cue = gather ? inMotion(s,p.index) : undefined;
  const deadline = Math.min(s.time, s.clock) + hold + (gather ? 0 : (s.playElapsed ?? 0));
  const urgent = cue?.fake || s.selected === p.index ? 0 : 1 - ease(.51, 1.02, deadline);
  const predicted = normal + (.15-normal)*urgent;
  // As the actual release appears on the tape, adjust at the bottom of the
  // dip. Never jerk backward in the middle of a lift to fit a longer charge.
  const until = cue?.release === undefined ? Infinity : cue.release - hold;
  const known = cue?.release === undefined ? 0 :
    cue.release <= .3 ? 1 : 1-ease(.17,.3,until);
  // If the tape still shows a gather beyond the nominal release, keep the
  // weight on the toes. This lower bound advances before the lift starts
  // and becomes the actual release once the handoff enters the window.
  const duration = Math.max(.15,cue?.release ?? cue?.through ?? 0,
    predicted+known*((cue?.release ?? predicted)-predicted));
  const rushed = 1-ease(.155,Math.min(normal,.445),duration);
  const beat = { slot:p.index, id:p.id, serial:p.actionSerial, live:s.live, elapsed:hold, duration, rushed };
  if (gather && cam) draws.set(cam,beat);
  return beat;
}

export function shotBeat(p: PlayerState, s: MatchState, cam?: CourtCamera): JumpBeat | undefined {
  if (p.index !== s.owner || s.ultimate || p.lay || p.crossAge || s.oop) return;
  const gather = p.actionId === EWebAction.ShotGather && s.phase === PlayPhase.Carry && p.shotCue === 1;
  if (!gather && !(p.actionId === EWebAction.Jumper && s.phase === PlayPhase.Shot)) return;
  const c = charge(p, s, cam);
  const age = gather ? 0 : Math.max(0,p.actionAge - 1/60);
  const complete = c.duration;
  const at = c.elapsed;
  const from = c.elapsed ? Math.min(1, at / complete) :
    Math.min(1, (p.shotProgress || 1) / (p.shotSweetSpot || 1) + c.rushed);
  // Close out the pocket continuously on a forced clock release.
  const compact = !gather && from < .8;
  const extra = compact ? .155 * (1 - from) : 0;
  const phase = gather ? Math.min(1, at / complete) :
    extra ? from + (1-from)*ease(0,extra,age) : 1;
  const rush = Math.max(c.rushed, compact ? ease(.2,.75,1-from) : 0);
  const riseTime = .156 - .116*rush;
  const landing = .376 - .056*rush;
  // An overheld meter should still show a rising chest and a drifting apex.
  const late = .224 * (1-Math.exp(-Math.max(0, at-complete)/.27));
  const travel = gather ? Math.min(0,at-complete) + late : age-extra+late;
  const span = riseTime + landing;
  const u = Math.max(0,Math.min(1,(travel+riseTime)/span));
  const height = (.58 - .235*rush) * 4*u*(1-u);
  const load = ease(0, .245, phase)*(1-ease(.27,.736,phase));
  const drive = ease(.24,.92,phase);
  const air = ease(0,.235,height);
  const heel = ease(.28 - .24*rush,.677 - .15*rush,phase) *
    (1 - ease(-riseTime, -riseTime+.082,travel));
  const touch = .66 * ease(landing-.103,landing,travel) * (1-ease(landing,landing+.103,travel));
  const land = ease(landing-.065,landing+.097,travel)*(1-ease(landing+.103,landing+.343,travel));
  return {phase, height, toe:Math.max(heel,touch), floating:air, load, drive, land, handAge:Math.max(0,age-extra)};
}
