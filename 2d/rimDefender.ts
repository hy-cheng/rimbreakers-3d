import type { CourtCamera } from '../court';
import { EWebAction as Action, PlayPhase, WebActionFlags, type MatchState, type PlayerState } from '../../sim/types';
import { ease } from './easing';

type Flight = Pick<PlayerState, 'id'|'x'|'y'|'z'|'faceX'|'faceY'> & {
  time:number; start?:number; lobSide?:number; recoilSide?:number;
  chaseSide?:number; offset?:number;
  lane?: { dx:number; dy:number; landed?:number };
};
const history = new WeakMap<CourtCamera, Map<number, Flight>>();

export function rimDefender(cam: CourtCamera, p: PlayerState, s: MatchState): PlayerState {
  let actors = history.get(cam);
  const prev = actors?.get(p.index);
  const prior = prev && prev.id === p.id && s.live >= prev.time && s.live - prev.time < .15 ? prev : undefined;
  let lobSide: number | undefined;
  // The alley-oop lane is settled when the lob leaves the passer. Its
  // paired defender already has a ground track, but no second sim jump.
  if (s.phase === PlayPhase.Dunk && !s.ultimate && s.dunkChallenger === p.index &&
      !p.down && !p.stun && !p.air && !s.dunkPoster && s.dunkTakeoff !== undefined) {
    const start = Math.max(0, s.dunkTakeoff - .09);
    const apex = Math.max(start + .12, s.dunkApex ?? s.dunkTakeoff + .3);
    const age = (s.playElapsed ?? 0) - start;
    if (age > 0) {
      const t = Math.min(1,age/(apex-start));
      const drop = ease((age+start-apex)/Math.max(.1,(s.playDuration ?? apex+.4)-apex));
      const phase = .5*t + .22*drop;
      // The paired roots converge at the catch. Retreat off the
      // receiver's shoulder, leaving room for the contest and the lob.
      const open = ease(t/.78);
      lobSide = prior?.lobSide ?? (s.players[s.owner].y > 0 ? -1 : 1);
      p = {...p, x:p.x + (p.team ? 1 : -1)*.84*open, y:p.y + lobSide*.46*open,
        z:1.18*t*(2-t)-.31*drop, air:phase*.5, actionId:Action.Block,
        actionPhase:phase, actionAge:phase*.5, actionSpan:.5,
        actionFlags:WebActionFlags.Airborne};
    }
  }
  const down = !!(p.actionFlags & WebActionFlags.Poster) && p.down > 0 &&
    (p.actionId === Action.Block || p.actionId === Action.Down);
  const h = s.players[s.owner];
  // A short gather can beat the AI decision interval. Show the late hand
  // without retroactively adding shot pressure or overriding human input.
  const release = s.phase === PlayPhase.Shot && (s.playElapsed ?? 0) < .18 && !s.rimHit && !s.blocked;
  const gather = s.phase === PlayPhase.Carry && h && (h.lay > 0 || h.actionId === Action.ShotGather);
  if ((gather || release) && h && h.team !== p.team && p.index !== s.selected &&
      !p.palm && !p.lock && !p.down && !p.stun && !p.reach && !p.air && !p.z &&
      (p.actionId <= Action.Contest || p.actionId === Action.DenyStance)) {
    const dx = h.x-p.x, dy = h.y-p.y, distance = Math.hypot(dx,dy);
    if (distance > .05 && distance <= 1.85)
      p = {...p, palm:.18, faceX:dx/distance, faceY:dy/distance};
  }
  // On a side-on layup block, the two ground tracks may collapse onto
  // the same screen column. Give the jumper the basket-side shoulder.
  // Keep that lane through the loose ball and absorb it on landing.
  let lane = prior?.lane;
  if (!lane && h && h.team !== p.team && h.lay && p.actionId === Action.Block &&
      p.air > 0 && p.air < .09 && s.phase === PlayPhase.Carry) {
    const axis = cam.lens.matrixWorld.elements;
    const gap = axis[0]*(p.x-h.x) + axis[2]*(p.y-h.y);
    const sign = (p.team ? 1 : -1) * Math.sign(axis[0]);
    if (Math.abs(axis[0]) > .8 && Math.abs(gap) < .52) {
      const shift = sign * .78;
      lane = {dx:shift*axis[0],dy:shift*axis[2]};
    }
  }
  if (lane && !down) {
    if (!p.air || p.actionId !== Action.Block) lane.landed ??= s.live;
    const weight = lane.landed === undefined ? ease(p.air/.16) : 1-ease((s.live-lane.landed)/.24);
    if (weight > 0) p = {...p, x:p.x+lane.dx*weight, y:p.y+lane.dy*weight};
    else lane = undefined;
  }
  const challenge = h && p.team !== h.team && !p.down && !p.stun &&
    (p.actionId === Action.Block || p.actionId === Action.Contest || s.dunkChallenger === p.index) &&
    (s.phase === PlayPhase.Dunk || (s.phase === PlayPhase.Carry && h.lay > 0) ||
      (s.phase === PlayPhase.Shot && (h.actionId === Action.Layup_L || h.actionId === Action.Layup_R ||
        h.actionId === Action.ScoopLayup || h.actionId === Action.Putback)) ||
      (s.phase === PlayPhase.Tell && p.actionId === Action.Block));
  if (!down && !challenge) {
    if (lane && actors && prior) {
      actors.set(p.index, {...prior,time:s.live,lane});
      return p;
    }
    actors?.delete(p.index);
    return p;
  }
  if (!actors) history.set(cam, actors = new Map());
  const goal = p.team ? 1 : -1;
  // Keep facing the approach if the attacker crosses the block in midair.
  if (challenge) {
    const dx = h.x - p.x, dy = h.y - p.y;
    const range = Math.hypot(dx, dy);
    const keep = prior && p.air && prior.z > 0 && (range < 1 || dx*prior.faceX + dy*prior.faceY < 0);
    // Open the shoulders to the driving lane. At contact the lateral
    // separation alone would turn the defender across the court.
    const front = s.phase === PlayPhase.Dunk && dx * goal < .2;
    const laneX = front ? dx - goal * .85 : dx;
    const laneY = front ? dy * .48 : dy;
    const length = Math.hypot(laneX,laneY);
    let faceX = keep ? prior.faceX : length > .15 ? laneX/length : -goal;
    let faceY = keep ? prior.faceY : length > .15 ? laneY/length : 0;
    // Separate the shoulders on both court axes as the dunker drives
    // through contact. A late encounter must also start at zero offset.
    const recoil = s.ultimate && s.phase === PlayPhase.Dunk && (p.actionFlags & WebActionFlags.Poster)
      && faceX * goal < 0 ? 1 - Math.max(0,1-p.actionAge/.21)**3 : 0;
    const x = p.x + goal * .88 * recoil;
    const recoilSide = recoil ? prior?.recoilSide ?? Math.sign(faceY) : undefined;
    const y = p.y - (recoilSide ?? 0) * .5 * recoil;
    // A trailing block reaches around the finisher. In the end-on view
    // the two drives can converge directly on the rim. Keep the defender
    // on the takeoff side while the inside hand tracks the moving ball.
    const axis = cam.lens.matrixWorld.elements;
    const chase = s.phase === PlayPhase.Dunk && s.ultimate && s.dunkChallenger === p.index &&
      faceX * goal > 0 &&
      (s.dunkClip === 'Tornado' || s.dunkClip === 'ShootingStar');
    const chaseSide = chase ? prior?.chaseSide ?? (Math.abs(p.y) < .9 ? Math.sign(p.y) || 1 : undefined) : undefined;
    const shoulder = cam.getCameraMode() === '2k' && axis[2] * goal > .8 ? chaseSide : undefined;
    if (shoulder) {
      // Keep the inside arm on the ball side throughout the jump.
      const toward = -shoulder * goal;
      const across = toward * (axis[0] * faceX + axis[2] * faceY);
      const reach = Math.min(.8, Math.max(.28, across));
      const forward = Math.sqrt(1 - reach * reach);
      faceX = forward * axis[2] + reach * toward * axis[0];
      faceY = -forward * axis[0] + reach * toward * axis[2];
    }
    const offset = shoulder ? shoulder * Math.max(0, .55 - shoulder * y) * ease((p.air - .1) / .15) : 0;
    actors.set(p.index, {id:p.id, time:s.live, x, y, z:p.z, faceX, faceY, lobSide, recoilSide, lane, chaseSide, offset});
    return {...p, x, y:y+offset, faceX, faceY};
  }

  // Project the confirmed poster in court metres so both cameras, the
  // shadow and the ring follow the fall past the baseline.
  const hit: Flight = prior ?? {id:p.id, time:s.live, x:p.x, y:p.y, z:0, faceX:-goal, faceY:0};
  // A head-on tomahawk can knock the defender down before the score.
  // If both players share the middle lane, keep the takeoff side through
  // the fall so the defender clears the post and the returning ball.
  if (hit.start === undefined && hit.z > .04 && Math.abs(hit.y) < .15 &&
      s.phase === PlayPhase.Dunk && !s.ultimate && s.dunkPoster && s.dunkClip === 'Dunk_Tomahawk' &&
      p.actionId === Action.Block && p.actionPartner === s.owner && h && Math.abs(hit.y - h.y) < .15) {
    hit.chaseSide = Math.sign(hit.y) || Math.sign(hit.y - h.y) || 1;
  }
  hit.start ??= s.live - p.actionAge;
  hit.time = s.live;
  actors.set(p.index, hit);
  const age = Math.max(p.actionAge, s.live - hit.start);
  const t = Math.min(1, age / .466);
  const recover = ease(1 - p.down / .45);
  const push = 2.35 * (1 - (1-t)**2) + .32 * ease((age - .4)/.22);
  const escape = hit.z > .04 ? hit.chaseSide : undefined;
  const side = escape ?? (Math.abs(hit.y) > .15 ? Math.sign(hit.y) : (p.index % 2 ? 1 : -1));
  // A chase from inside the rim needs a diagonal exit. Let the body
  // roll past the stanchion, keeping the same travel and flight time.
  const dx = hit.x + goal * push * (escape ? .88 : 1) - p.x;
  const dy = hit.y + side * (escape ? .584 : .34) * push - p.y + (hit.offset ?? 0) * (1 - ease(t));
  const lift = hit.z * (1 - t*t) + Math.max(0, .65 - hit.z*.5)*4*t*(1-t);
  return {...p, x:p.x + dx*(1-recover), y:p.y + dy*(1-recover), z:lift,
    actionId:Action.Down, actionAge:age, faceX: -goal, faceY: -side*.34};
}
