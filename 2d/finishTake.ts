import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { CourtCamera } from '../court';
import type { FinishStyle } from './moves/layupVariants';
import type { WebActionPoseInput } from './moves/actionPoses';

const actions: Partial<Record<EWebAction, WebActionPoseInput['actionId']>> = {
  [EWebAction.Layup_L]: 'Layup_L', [EWebAction.Layup_R]: 'Layup_R',
  [EWebAction.EuroStep]: 'EuroStep', [EWebAction.ScoopLayup]: 'ScoopLayup',
  [EWebAction.Floater]: 'Floater',
};
const open: FinishStyle[] = ['fingerRoll', 'extension', 'scoop'];
const traffic: FinishStyle[] = ['shield', 'doubleClutch', 'insideHand'];
const floats: FinishStyle[] = ['runner', 'teardrop'];

function select(p: PlayerState): FinishStyle {
  if (p.actionId === EWebAction.EuroStep) return 'euro';
  if (p.actionId === EWebAction.ScoopLayup) return 'scoop';
  const pool = p.actionId === EWebAction.Floater ? floats : p.shotCoverage >= 2 ? traffic : open;
  // Stable across camera changes and independent of gameplay RNG.
  const hash = Math.imul(p.actionSerial + 31 * p.index, 0x9e3779b1);
  return pool[(hash >>> 8) % pool.length];
}

interface Take {
  style: FinishStyle;
  actionId: WebActionPoseInput['actionId'];
  side: PlayerState['actionSide'];
  serial: number;
  profileDir?: number;
  release?: { x: number; y: number; z: number; dx: number; dy: number };
}
const history = new WeakMap<CourtCamera, { state: MatchState; take?: Take }>();

// The shooter can land and change actions while the ball is still in flight.
export function finishTake(cam: CourtCamera, s: MatchState) {
  const last = history.get(cam);
  if (last?.state === s) return last.take;
  const p = s.players[s.owner], prev = last?.state;
  let take: Take | undefined;
  if (p && !s.ultimate && !s.blocked && (s.phase === PlayPhase.Carry || s.phase === PlayPhase.Shot)) {
    const id = actions[p.actionId];
    if (prev && prev.owner === s.owner && prev.players[s.owner]?.id === p.id &&
        s.live >= prev.live && s.live - prev.live < .25 && last.take) {
      if (s.phase === PlayPhase.Shot && prev.phase === PlayPhase.Shot &&
          (s.playElapsed ?? 0) >= (prev.playElapsed ?? 0)) take = last.take;
      else if (prev.phase === PlayPhase.Carry && id && (s.phase === PlayPhase.Shot ||
          (p.actionSerial === last.take.serial && p.actionAge >= prev.players[s.owner].actionAge)))
        take = last.take;
    }
    if (!take && id && (s.phase === PlayPhase.Shot || p.lay > 0))
      take = { style: select(p), actionId: id, side: p.actionSide, serial: p.actionSerial };
  }
  history.set(cam, { state: s, take });
  return take;
}

export function finishPhase(p: PlayerState, s: MatchState) {
  if (s.phase === PlayPhase.Shot)
    return .72 + .28 * Math.min(1, (s.playElapsed ?? 0) / .5);
  // The action span includes the half-second recovery after release.
  return .72 * Math.min(1, p.actionAge / Math.max(.1, p.actionSpan - .5));
}
