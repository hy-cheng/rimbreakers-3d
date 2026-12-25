import { ease } from './easing';
import { PlayPhase, type MatchState } from '../../sim/types';
import type { CourtCamera } from '../court';
import { hasMotionRig } from './illustratedVal';

import { arrival } from './valReach';

interface Receive {
  incoming?: ReturnType<typeof arrival>;
  kind: 'catch' | 'rebound';
  start: number;
}

// VFX can sample the ball before the floor and actor passes. Read each
// immutable snapshot once, including the free flight before possession.
const history = new WeakMap<CourtCamera, { state: MatchState; receive?: Receive }>();

export function valReceive(cam: CourtCamera, s: MatchState) {
  if (!hasMotionRig()) return;
  const last = history.get(cam);
  if (last?.state === s) return last.receive;
  const prev = last?.state, p = s.players[s.owner];
  let receive: Receive | undefined;
  if (prev && s.live >= prev.live && s.live - prev.live <= .4 &&
      s.phase === PlayPhase.Carry && p?.id === 'val_kovacs' && s.team === p.team &&
      prev.players[s.owner]?.id === p.id && prev.players[s.owner].team === p.team &&
      !p.down && !p.stun && !p.hold && !p.lay && !p.crossAge && !s.blocked) {
    if (prev.phase === PlayPhase.Pass && prev.owner !== s.owner && prev.team === s.team &&
        prev.players[prev.owner]?.team === s.team && !prev.blocked) {
      receive = { kind: 'catch', start: s.live, incoming: arrival(cam,prev,s,p) };
    } else if (prev.phase === PlayPhase.Loose && prev.rimHit && p.pose === 'Rebound_Catch') {
      // Gain clears rimHit. A lingering pose on a later pickup isn't a board.
      receive = { kind: 'rebound', start: s.live };
    } else if (prev.phase === PlayPhase.Carry && prev.owner === s.owner) {
      receive = last.receive;
      const from = receive?.incoming;
      if (from && (from.mode !== cam.getCameraMode() || from.serial !== p.actionSerial ||
          p.actionPartner !== prev.players[prev.owner]?.actionPartner || s.live-prev.live > .09))
        receive = { kind: 'catch', start: receive!.start };
    }
    if (receive?.kind === 'catch' && s.live - receive.start >= 3 / 15 - .00001) receive = undefined;
    if (receive?.kind === 'rebound' && !p.air && p.z <= .04) receive = undefined;
  }
  history.set(cam, { state: s, receive });
  return receive;
}

// Ball contact moves between held body drawings. Cross the centre smoothly
// when the behind camera turns through the rig's facing dead band.
export function receiveSocket(receive: Receive, s: MatchState, across: number, dir: number, dribbleY: number) {
  const counts = (s.live - receive.start) * 15;
  const teamDir = s.team ? -1 : 1;
  const side = (2 * ease((across * teamDir + .32) / .24) - 1) * teamDir * dir;
  // Keep both grips clear of the wider, square-on jersey.
  const width = 1 - Math.abs(across);
  if (receive.kind === 'rebound') {
    const chin = ease((counts - .4) / 1.1);
    return { x: side * (21 - 4 * chin + 6 * width * chin), y: -99 + 29 * chin };
  }
  const fold = ease(counts / 1.6), release = ease(counts - 2);
  const x = side * (22 - 7 * fold + width * (6 + 5 * fold)), y = -63 + 7 * fold;
  return { x: x + (31 - x) * release, y: y + (dribbleY - y) * release };
}
