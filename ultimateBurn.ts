import { startTiming, measureTiming, type UltTiming } from '../ultTempo';
import { EWebAction, PlayPhase, WebActionFlags, type MatchState } from '../sim/types';
import { clamp, type Ctx } from './2d/ink';

export type Charge = {
  paintedHeight?: number;
  id: string;
  last: number;
  meter: number;
  ready: boolean;
  readySince: number;
  started: number;
  activated: boolean;
  offensive?: boolean;
  timing?: UltTiming;
  illustratedAt?: number;
  progress: number; // -1 outside an Ultimate
};
const history = new WeakMap<Ctx, Charge[]>();

// Read the last painted status without advancing the charge tracker.
export function paintedCardHeight(c:Ctx,index:number) {
  return history.get(c)?.[index]?.paintedHeight ?? 0;
}

export function resetCardCharges(c: Ctx, baseline?: MatchState) {
  history.delete(c);
  if (!baseline) return;
  // Preserve an in-progress move without announcing its start a second time.
  for (const slot of cardCharges(c, baseline)) {
    slot.started = -Infinity;
    slot.activated = false;
  }
}

export function cardCharges(c: Ctx, s: MatchState) {
  let slots = history.get(c);
  if (!slots || slots.length !== s.players.length) history.set(c, slots = []);
  const tell = s.phase === PlayPhase.Tell;
  const offense = tell || s.ultimate;
  for (const p of s.players) {
    let slot = slots[p.index];
    if (!slot || slot.id !== p.id || slot.last > s.live) {
      slot = slots[p.index] = {
        id: p.id, last: s.live, meter: p.meter, ready: p.ultReady, readySince: -1,
        started: -Infinity, activated: false, progress: -1,
      };
    }
    // Older snapshots omit caller. Only the tell guarantees owner is the
    // passer, so keep that same card when the lob changes hands.
    // An instant counter can replace Tell before even one frame is drawn.
    const intercepted = s.stop?.victim===p.index && s.caller===p.index;
    const caller = intercepted || offense && (s.caller !== undefined ? s.caller === p.index
      : tell ? s.owner === p.index : slot.progress >= 0);
    // The relay partner, victims and even ordinary jumps can carry Ultimate.
    // Only a spend or the named stop can start a defensive activation. A paid
    // shot block first jumps without the flag, before contact starts the stop.
    const flagged = !!(p.actionFlags & WebActionFlags.Ultimate);
    const exec = flagged && p.actionId === EWebAction.UltimateExec;
    const block = p.actionId === EWebAction.Block && s.phase === PlayPhase.Shot;
    const spent = p.meter < slot.meter && (slot.ready || p.meter === 0);
    const stop = exec && p.index === s.actor && !!p.ultName && s.banner === p.ultName.toUpperCase();
    const landing = flagged && !!(p.actionFlags & WebActionFlags.ReleasePassed);
    const continuing = slot.progress >= 0 && (block || exec || landing);
    const active = s.phase !== PlayPhase.Final &&
      (caller || (s.stop?.actor===p.index && exec) || (!offense && (stop || (spent && (exec || block)) || continuing)));
    if (active) {
      if (slot.progress < 0) {
        slot.started = s.live;
        slot.offensive = caller;
        slot.timing = startTiming(s);
      }
      if (slot.timing) measureTiming(slot.timing,s,p.index);
      // The play clock restarts at release. Reserve the first third of
      // the bar for the tell and never refill it on a clip transition.
      const phase = caller && s.playDuration ? clamp((s.playElapsed ?? 0) / s.playDuration) : p.actionPhase;
      const progress = caller ? (tell ? phase / 3 : (1 + 2 * phase) / 3)
        : landing ? 1 : block ? phase * .2 : phase;
      slot.progress = Math.max(slot.progress, clamp(progress));
    } else slot.progress = -1;
    // Keep the notice after short moves without extending the actual move.
    slot.activated = s.phase !== PlayPhase.Final && s.live - slot.started < 3;
    const ready = !active && p.ultReady;
    if (!slot.ready && ready) slot.readySince = s.live;
    slot.ready = ready;
    slot.meter = p.meter;
    slot.last = s.live;
  }
  return slots;
}

export const tabHeight = 23;

// Both badges start at the card's lower corners and continue its side slopes.
export function ultimateTabPath(c: Ctx, width: number, slant: number, overlap: number) {
  const span = width - slant;
  const offset = slant * tabHeight / 50;
  const inset = slant * overlap / 50;
  c.beginPath();
  c.moveTo(inset, -overlap);
  c.lineTo(span + inset, -overlap);
  c.lineTo(span - offset, tabHeight);
  c.lineTo(-offset, tabHeight);
  c.closePath();
  return (span - offset) / 2;
}
