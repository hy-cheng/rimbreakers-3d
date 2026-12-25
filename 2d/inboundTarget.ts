import { EWebAction as Act, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { Motion, Pose } from '../cartoonRig';
import type { CourtCamera } from '../court';
import { bindGrip } from './ball';
import type { Point, Joint, Balance } from './body';
import { clamp } from './ink';

type Incoming = {
  id: string; mode: string; live: number; serial: number; passer: number; from: string;
  x: number; y: number; z: number; caught?: boolean;
  held?: { pose: Motion; grip: Point; serial: number; partner: number; age: number; action: Act };
};
const targets = new WeakMap<CourtCamera, Map<number, Incoming>>();
const layers = new WeakMap<Pose, Motion>();

function stationary(p: PlayerState, s: MatchState) {
  return (p.id === 'tala_dizon' || p.id === 'camille_laurent') && !s.ultimate && !s.oop && !s.blocked && !s.freeze && !s.paused && !p.air && !p.down &&
    !p.stun && !p.lay && !p.hold && !p.z && p.team === s.team && Math.hypot(p.vx, p.vy) <= .08;
}

// Present a low target only for an actual, mutually assigned inbound pass.
// The incoming free ball stays entirely under the simulation's control.
export function offerLow(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose, joint: Joint, balance: Balance) {
  if (s.phase !== PlayPhase.Inbound || !a.illustrated || p.actionId !== Act.CatchBall ||
      p.actionPartner !== s.owner || s.players[s.owner]?.actionPartner !== p.index ||
      s.players[s.owner].team !== p.team || !stationary(p, s)) return;
  const low = p.id === 'camille_laurent';
  if (low && (s.players[s.owner].id !== 'amara_okafor' || s.players[s.owner].actionId !== Act.InboundPass)) return;
  let all = targets.get(cam);
  if (!all) targets.set(cam, all = new Map());
  all.set(p.index, { id: p.id, mode: cam.getCameraMode(), live: s.live, serial: p.actionSerial,
    passer: s.owner, from: s.players[s.owner].id, x: s.ballX, y: s.ballY, z: s.ballZ });
  if (a.density) return;
  const u = clamp((p.actionAge - .02) / .075);
  for (const side of [-1, 1]) {
    const arm = side === 1 ? a.rear : a.front;
    const [x, y] = joint(a, side * 8.6, -22);
    arm[0] += u * (side * 19 - arm[0]);
    arm[1] += u * (-50 - arm[1]);
    arm[2] += u * (side * (low ? 9 : 10) - (low ? 2 : 3) * a.dir - arm[2]);
    arm[3] += u * ((low ? -37 : -41) - arm[3]);
    balance(arm, x, y, arm[2], arm[3], 17.5);
  }
}

// A second paint must not feed the shown pocket into the native delivery blend.
function returnToInbounder(p: PlayerState, h: Incoming) {
  return h.caught && p.actionId === Act.PassChest && p.pose === 'OB_Pass_Chest' &&
    p.actionSerial === ((h.serial + 1) & 0xffff) && p.actionPartner === h.passer && p.actionAge < .08;
}

export function heldInbound(cam: CourtCamera, p: PlayerState, s: MatchState) {
  const all = targets.get(cam), h = all?.get(p.index);
  if (!all || !h) return;
  if (h.id !== p.id || h.mode !== cam.getCameraMode() || !stationary(p, s) ||
      s.live < h.live || s.live - h.live > .08 || s.players[h.passer]?.id !== h.from ||
      s.players[h.passer]?.team !== p.team || (s.phase === PlayPhase.Inbound ?
        s.owner !== h.passer || p.actionPartner !== h.passer || s.players[s.owner]?.actionPartner !== p.index :
        s.phase !== PlayPhase.Carry || s.owner !== p.index)) {
    all.delete(p.index);
    return;
  }
  if (p.id === 'camille_laurent' && !returnToInbounder(p, h) &&
      (p.actionId !== Act.CatchBall || p.actionSerial !== h.serial ||
      (s.phase === PlayPhase.Inbound ? s.players[h.passer].actionId !== Act.InboundPass : p.actionPartner !== -1))) {
    all.delete(p.index);
    return;
  }
  const last = h.held;
  if (last && s.live === h.live && last.action === p.actionId && last.serial === p.actionSerial &&
      last.age === p.actionAge && last.partner === p.actionPartner && last.pose.pose) {
    bindGrip(cam, p, last.pose.pose, last.grip);
    return last.pose;
  }
}

export function inboundTarget(cam: CourtCamera, p: PlayerState, s: MatchState, base: Motion,
  joint: Joint, balance: Balance, reach: (cam: CourtCamera, s: MatchState, a: Pose) => boolean,
  settle: (a: Pose, p: PlayerState, armsOnly: boolean) => void) {
  const all = targets.get(cam), h = all?.get(p.index), native = base.pose;
  if (!all || !h || s.phase === PlayPhase.Inbound) return;
  all.delete(p.index);
  if (!native?.illustrated || s.phase !== PlayPhase.Carry || p.index !== s.owner) return;
  const catchBall = p.actionId === Act.CatchBall && p.actionPartner === -1 && h.serial === p.actionSerial;
  // Finish Camille's low tuck before the first stride restores the native pocket.
  const low = p.id === 'camille_laurent';
  if (low && catchBall && p.actionAge >= .29) {
    // Keep the receipt briefly, without changing the last catch drawings.
    if (h.caught && p.actionAge < .35) {
      h.live = s.live;
      all.set(p.index, h);
    }
    return;
  }
  const dt = s.live - h.live;
  const redirect = low && returnToInbounder(p, h) && native.grip &&
    (native.dir === -1 || (h.mode === 'sideline' && dt > .044));
  if (low && !catchBall && !redirect) return;
  const feed = h.caught && h.mode === 'sideline' && p.actionSerial === h.serial + 1 &&
    p.actionId === Act.PassChest && p.pose === 'OB_Pass_Chest' && p.actionPartner === h.passer &&
    p.actionAge < .022 && s.live > h.live && s.live - h.live < .04 && native.grip && native.grip[0] * native.dir > 5;
  if (!catchBall && !feed && !redirect) return;

  // Absorb at the incoming height. Until a real pass starts, remain ready
  // for a dribble and blend back into its native pocket at the catch tail.
  const b = cam.project(h.x, h.y, h.z), u = clamp((p.actionAge - .16) / .135);
  const x = low ? clamp((b.x - native.x) / native.scale, -6, 7) :
    clamp((b.x - native.x) / native.scale, -7, 7) * (1 - u) + 4 * u;
  const y = clamp((b.y - native.y) / native.scale, -56, -42) - 3;
  const lift = low ? clamp((b.y - native.y) / native.scale, -40, -34) : y + (-50 - y) * u;
  const open = low ? clamp((p.actionAge - .174) / .116) : clamp((p.actionAge - .318) / .087);
  let grip: Point;
  if (redirect) {
    // The return crosses the chest in Broadcast but stays on one side in 2K.
    // At reduced cadence only one or two poses precede the first free ball.
    const t = clamp(p.actionAge / .066667);
    let across = 31 - 42 * t;
    if (h.mode === '2k') across = 31 - 15 * t;
    else if (dt > .044) across = -13 * native.dir;
    else if (dt > .026) across = t < .6 ? 12 : -5;
    grip = [across, -43 - 9 * t];
  } else {
    grip = feed ? [-native.dir, native.grip![1]] :
      [x * native.dir * (1 - open) + (native.ballX ?? 31) * open, lift + ((native.ballY ?? -44) - lift) * open];
  }
  const a: Pose = { ...native, front: [...native.front], rear: [...native.rear] };
  bindGrip(cam, p, a, grip);
  reach(cam, s, a);
  const load = feed ? 1 : clamp((p.actionAge - .19) / .112);
  for (const side of [-1, 1]) {
    const arm = side === 1 ? a.rear : a.front;
    const [sx, sy] = joint(a, side * 8.6, -22);
    const wx = grip[0] + (low ? 7.7 : 9) * side, wy = grip[1] + (low ? 2.5 : 3);
    arm[0] = (sx + wx) * .5 + side * (12 - 4 * load);
    arm[1] = (sy + wy) * .5 + 3 + 6 * load;
    arm[2] = wx;
    arm[3] = wy;
    if (redirect && side === -native.dir) {
      const weight = clamp((grip[0] * side + 1) / 8);
      arm[0] = sx + side * (.8 + Math.max(0, grip[0] - 18) * .37) * weight + (arm[0] - sx) * (1 - weight);
      arm[1] += (sy + 14.6 - arm[1]) * weight;
    } else if (low && !redirect && side === 1) {
      // Lift the elbow just ahead of the palm crossing the waist.
      arm[0] = sx + .7;
      arm[1] = sy + 14.5 - 7.8 * clamp((open - .13) / .29);
    }
    balance(arm, sx, sy, wx, wy, 17.5);
    if (open > 0 && !redirect) {
      const target = side === 1 ? native.rear : native.front;
      const blend = low ? clamp((open - .65) / .35) : open;
      const dx = low ? grip[0] - (native.ballX ?? 31) : 0;
      const dy = low ? grip[1] - (native.ballY ?? -44) : 0;
      for (const i of [0, 1, 2, 3] as const) {
        const correction = (i % 2 ? dy : dx) * (i < 2 ? .5 : 1);
        arm[i] += blend * (target[i] + correction - arm[i]);
      }
    }
  }
  settle(a, p, true);
  const last = layers.get(native);
  if (last?.pose && last.pose.dir === a.dir && last.pose.view === a.view) {
    a.density = last.pose.density;
    a.sprite = last.pose.sprite;
    a.uniform = last.pose.uniform;
  }
  const layer = { ...base, pose: a, wristMoved: true, contact: last?.contact ?? base.contact };
  layers.set(native, layer);
  h.held = { pose: layer, grip, serial: p.actionSerial, partner: p.actionPartner, age: p.actionAge, action: p.actionId };
  h.caught = true;
  h.live = s.live;
  all.set(p.index, h);
  return layer;
}
