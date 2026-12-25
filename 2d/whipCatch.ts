import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { Pose } from '../cartoonRig';
import type { CourtCamera } from '../court';
import { ballPoint, bindGrip } from './ball';
import type { Point, Joint, Balance } from './body';
import { clamp } from './ink';

type WhipLine = {
  short?: boolean; oblique?: boolean; cross?: boolean; target: string; receiver: number; serial: number; mode: string; passer: number; sender: string;
  time: number; x: number; y: number; behind: boolean; grip?: Point; age?: number;
};
const lines = new WeakMap<CourtCamera, WhipLine>();

// Suppress the locator only for the receiver whose own torso hides the low pass.
export function farWhip(cam: CourtCamera, s: MatchState) {
  const line = lines.get(cam);
  if (!line?.behind || line.time !== s.live || line.mode !== cam.getCameraMode() ||
      s.phase !== PlayPhase.Pass || line.passer !== s.owner || s.blocked || s.ultimate || s.oop ||
      s.paused || s.freeze || s.message === 'PASS TIP') return;
  const q = s.players[line.receiver], p = s.players[s.owner];
  if (q && line.target === q.id && q.actionId === EWebAction.CatchBall && q.actionSerial === line.serial &&
      q.actionPartner === s.owner && !q.stun && !q.down && p?.id === line.sender && p.pose === 'OB_Pass_Whip' &&
      p.actionPartner === q.index && p.team === q.team) return q;
}

export function whipSeat(cam: CourtCamera, s: MatchState, p: PlayerState, a: Pose, joint: Joint, balance: Balance) {
  const cross = p.id !== 'dani_reyes';
  if (cross && p.actionId !== EWebAction.CatchBall && lines.get(cam)?.receiver !== p.index) return;
  const mode = cam.getCameraMode(), old = lines.get(cam);
  if (old && old.receiver !== p.index && !(s.phase === PlayPhase.Pass &&
      p.actionPartner === s.owner && s.players[s.owner]?.actionPartner === p.index)) return;
  lines.delete(cam);
  const passer = s.players[p.actionPartner];
  if (!a.illustrated || p.actionId !== EWebAction.CatchBall || p.down || p.stun || p.air || p.z || p.hold ||
      p.lay || s.ultimate || s.oop || s.blocked || s.freeze || s.paused || s.message === 'PASS TIP' ||
      !passer || passer.team !== p.team || p.team !== s.team) return;
  const side = mode === 'sideline';
  if (s.phase === PlayPhase.Pass && s.owner === p.actionPartner && passer.actionPartner === p.index &&
      passer.pose === 'OB_Pass_Whip') {
    // A cross-court feed to a cutting player becomes visible low on the flank.
    const short = cross && (s.playDuration ?? 0) >= .25 && (s.playDuration ?? 0) < .32 &&
      Math.abs(p.faceY) < .3 && Math.abs(passer.x - p.x) < .1 * Math.abs(passer.y - p.y);
    const dx = passer.x - p.x, dy = passer.y - p.y;
    const oblique = cross && Math.abs(dx) > .2*Math.abs(dy) && Math.abs(dx) <= .38*Math.abs(dy) &&
      dx*p.faceX < 0 && dy*p.faceY > 0 && dx*p.vx + dy*p.vy < 0 &&
      (side ? a.view === 'side' : a.view === 'back') && Math.abs(p.faceX) > .87;
    if (cross && ((side ? a.view === 'back' : a.view !== 'back') ||
        !oblique && Math.abs(passer.x - p.x) > .2 * Math.abs(passer.y - p.y) ||
        (passer.y - p.y) * p.faceY <= 0 || Math.abs(p.faceX) < .75 ||
        (!short && (s.playDuration ?? 0) < .32))) return;
    const b = cam.project(s.ballX, s.ballY, s.ballZ);
    const x = (b.x - a.x) / a.scale, y = (b.y - a.y) / a.scale;
    lines.set(cam, { short, oblique, cross, target: p.id, mode, receiver: p.index, serial: p.actionSerial, passer: p.actionPartner, sender: passer.id,
      time: s.live, x, y, behind: !side && a.view === 'back' && p.actionAge > .074 });
    if (a.density) return;
    const u = cross && side ? clamp((p.actionAge + .023) / .145) : clamp((p.actionAge + .022) / .115);
    for (const sign of [-1, 1]) {
      const arm = sign === 1 ? a.rear : a.front;
      const [sx, sy] = joint(a, 8.6 * sign, -22);
      arm[2] += u * ((short ? -2 : cross ? (side ? -7 : -1) : (side ? -10 : 6) * a.dir) + sign * 9 - arm[2]);
      arm[3] += u * ((short ? (side ? -61 : -59) : cross ? -52.7 : (side ? -45 : -39)) - arm[3]);
      arm[0] += u * ((sx + arm[2]) * .5 + sign * 12 - arm[0]);
      arm[1] += u * ((sy + arm[3]) * .5 + 1 - arm[1]);
      if (oblique && side) {
        arm[2] = sign < 0 ? -10 : 7;
        arm[3] = sign < 0 ? -38.5 : -52;
        arm[0] = sign < 0 ? -17 : 18;
        arm[1] = sign < 0 ? -51 : -42;
      }
      if (oblique && !side) { arm[2] += 3.2*u; arm[3] += (-51-arm[3])*u; }
      if (cross && side && a.view === 'front') {
        const early = clamp((.11 - p.actionAge) / .055);
        arm[2] += ((sign < 0 ? -8 : 5) - arm[2]) * early;
        arm[3] += (-48 - arm[3]) * early;
      }
      balance(arm, sx, sy, arm[2], arm[3], 17.5);
    }
    return;
  }
  if (s.phase !== PlayPhase.Carry || s.owner !== p.index || !old || old.mode !== mode || old.receiver !== p.index ||
      old.target !== p.id || old.serial !== p.actionSerial || old.passer !== p.actionPartner || old.sender !== passer.id ||
      s.live < old.time || s.live - old.time > .075) return;
  lines.set(cam, old);
  old.behind = false;
  if (old.grip && old.time === s.live && old.age === p.actionAge) {
    bindGrip(cam, p, a, old.grip);
    return;
  }
  // Lift from the last observed free point only after the receiver has possession.
  old.time = s.live;
  old.age = p.actionAge;
  const u = clamp((p.actionAge - .165) / .22);
  const x = old.short ? (side ? -2 : -2.55) : cross
    ? -clamp(-a.dir * old.x + (side ? 4 : 5), -16, 8)
    : clamp(old.x + (side ? 4 : 5), -16, 8) * a.dir;
  const y = old.short ? -49 : clamp(old.y, -52, -40);
  const end = old.short ? clamp((u - .38) / .62) : clamp((u - .61) / .39);
  const native = ballPoint(cam, s);
  const k = old.short && !side ? u + .064*Math.sin(Math.PI*u) : old.short ? u * u * (2.5 - 1.5 * u) : u;
  const x1 = x + (31 - x) * k, y1 = y + (-40 - y) * u - 6 * Math.sin(u * Math.PI);
  old.grip = [x1 + ((native.x - a.x) / a.scale * a.dir - x1) * end, y1 + ((native.y - a.y) / a.scale - y1) * end];
  bindGrip(cam, p, a, old.grip);
}

export function whipHands(cam: CourtCamera, s: MatchState, p: PlayerState, a: Pose, joint: Joint, balance: Balance) {
  const line = lines.get(cam);
  if (!line?.grip || line.time !== s.live || line.receiver !== p.index || p.index !== s.owner ||
      p.actionId !== EWebAction.CatchBall || a.ballX === undefined || a.ballY === undefined) return;
  const u = clamp((p.actionAge - .165) / .22);
  const k = clamp((u - .48) / .36);
  for (const side of [-1, 1]) {
    const arm = side === 1 ? a.rear : a.front;
    const [x, y] = joint(a, 8.6 * side, -22);
    const wx = a.ballX + side * 9, wy = a.ballY - 2;
    arm[2] = wx + (arm[2] - wx) * k;
    arm[3] = wy + (arm[3] - wy) * k;
    arm[0] += ((x + wx) * .5 + side * 12 - arm[0]) * (1 - k);
    arm[1] += ((y + wy) * .5 + 1 - arm[1]) * (1 - k);
    if (line.oblique && line.mode === 'sideline') {
      const w = 1-clamp((u-.25)/.43);
      if (side<0) arm[2] += 1.25*w;
      arm[0] += ((side<0 ? -15 : 14) - arm[0])*w;
      arm[1] += ((side<0 ? -62 : -42)-arm[1])*w;
    }
    balance(arm, x, y, arm[2], arm[3], 17.5);
    // Open the elbow sideways when a projected forearm collapses onto the wrist.
    const dx = arm[0] - arm[2], dy = arm[1] - arm[3], gap = Math.hypot(dx, dy);
    if (gap < 7.5 && gap > .01) {
      const ex = arm[2] + dx * 7.5 / gap, ey = arm[3] + dy * 7.5 / gap;
      const f = Math.min(1, 17.5 / Math.hypot(ex - x, ey - y));
      arm[0] = x + (ex - x) * f;
      arm[1] = y + (ey - y) * f;
    }
  }

  // Release the two-hand chest limit as the guide opens. Keep the palm
  // above the dribble until the ordinary bounce takes over.
  if ((line.mode === '2k' && a.view === 'back' || line.cross && line.mode === 'sideline' && a.view === 'front') && u > .66 && a.ballX > 12 && a.ballX < 30) {
    const w = clamp((u - .66) / .34);
    const [x, y] = joint(a, 8.6, -22);
    const dx = 31 - x, dy = -35 - y;
    const reach = Math.min(1, 40 / Math.hypot(dx, dy));
    const bx = a.ballX + (x + reach * dx - a.ballX) * w;
    const by = a.ballY + (y + reach * dy - a.ballY) * w;
    a.ballX = bx;
    a.ballY = by;
    bindGrip(cam, p, a, [bx, by]);
    const hand = a.rear;
    hand[2] += (bx - 5.5 - hand[2]) * w;
    hand[3] += (by - 6 - hand[3]) * w;
    balance(hand, x, y, hand[2], hand[3], 17.5);
  }
}

