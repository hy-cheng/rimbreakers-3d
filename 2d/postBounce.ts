import { motionHistory } from './illustratedMotion';
import { EWebAction, PlayPhase, type MatchState, type PlayerState } from '../../sim/types';
import type { ContactLayers, Motion, Pose } from '../cartoonRig';
import type { CourtCamera } from '../court';
import type { Arm, Point } from './body';
import { bindGrip } from './ball';
import { clamp } from './ink';

interface Turn {
  mode: string; index: number; post: number; at: number; last: number; from: -1 | 1;
  prior?: { serial: number; back: boolean; reach: number; front: Arm; rear: Arm };
  flipped?: number;
  layer?: { source: Pose; pose: Pose; contact: ContactLayers; serial: number; result?: Motion };
}
const turns = motionHistory<Turn>();

// A rear drawing can change facing before the dribble changes hands.
// Keep the palm on its physical side until the ball crosses at floor level.
export function postBounce(cam: CourtCamera, p: PlayerState, s: MatchState, m: Motion,
    joint: (a: Pose, x: number, y: number) => Point,
    balance: (arm: Arm, sx: number, sy: number, wx: number, wy: number, limit: number) => void) {
  const slot = turns(cam, p);
  const a = m.pose, mode = cam.getCameraMode(), turn = slot.value;
  slot.value = undefined;
  if (!a?.illustrated || s.owner !== p.index || s.phase !== PlayPhase.Carry ||
      p.z || p.air || p.stun || p.down || s.ultimate || s.freeze || s.paused || s.blocked || p.crossAge) return;
  const serial = p.actionSerial;
  if (p.actionId === EWebAction.PostBackDown && a.dir === -1) {
    slot.value = { mode, index:p.index, post:serial, last:s.live, at:s.live, from:-1 };
    return;
  }
  if (!turn || turn.index !== p.index || turn.mode !== mode || s.live < turn.last ||
      s.live-turn.last > .085 || s.live-turn.at > 1.65 || p.actionId !== EWebAction.Dribble ||
      a.action !== 'dribble' || a.ballX === undefined || a.ballY === undefined) return;
  const cached = turn.layer;
  if (cached?.result && turn.last === s.live && cached.source === a && cached.serial === serial &&
      cached.pose.dir === a.dir) {
    bindGrip(cam,p,cached.pose,[cached.pose.ballX!,cached.pose.ballY!]);
    slot.value = turn;
    return cached.result;
  }
  turn.last = s.live;
  const remember = () => {
    turn.prior = { serial, back:a.view === 'back', reach:a.ballX!, front:[...a.front], rear:[...a.rear] };
    turn.flipped = undefined;
    turn.layer = undefined;
    slot.value = turn;
  };
  if (turn.flipped === undefined && a.dir === turn.from) {
    if (((serial-turn.post)&65535) <= 3) remember();
    return;
  }
  const prior = turn.prior;
  if (!prior) return;
  if (turn.flipped === undefined) {
    if (!prior.back || a.view !== 'back' || prior.serial !== serial || prior.reach < 24 ||
        s.ballZ < .48 || s.live-turn.at > (turn.from < 0 ? .38 : .95)) return;
    turn.flipped = s.live;
  }
  const step = (serial-prior.serial)&65535;
  if (step > 1 || s.live-turn.flipped > .91 || a.dir === turn.from) return;
  const u = clamp((s.ballZ-.14)/.59);
  // Finish on a fresh drawing so the last cached torso is not redrawn.
  if (step && u === 1 && cached?.source !== a) {
    if (turn.from < 0 && mode === 'sideline') {
      turn.from = 1;
      remember();
    }
    return;
  }
  const x = (step ? 1 : -1)*a.ballX*u, y = a.ballY;
  const front: Arm = [...a.front], rear: Arm = [...a.rear];
  for (const side of [-1,1] as const) {
    const near = side === -1;
    const arm = near ? front : rear, previous = near ? prior.rear : prior.front;
    const blend = near ? (step ? clamp(.68+(s.ballZ-.14)*.85) : clamp((.68-s.ballZ)/.8))
      : clamp((s.live-turn.flipped+.018)/.27);
    for (const i of [0,1,2,3] as const)
      arm[i] = blend*arm[i]+(1-blend)*previous[i]*(i%2 ? 1 : -1);
    if (near) {
      arm[2] = Math.min(-12,x+6.05)*(1-blend)+a.front[2]*blend;
      arm[3] = Math.min(-34,y-6.38)*(1-blend)+a.front[3]*blend;
    }
    const [sx,sy] = joint(a,side*8.6,-22);
    // The elbow solver preserves the wrist. Bound the target first when
    // a held shoulder drawing puts it beyond two full arm segments.
    const dx = arm[2]-sx, dy = arm[3]-sy, reach = Math.hypot(dx,dy);
    if (reach > 36) {
      arm[2] = sx + dx*36/reach;
      arm[3] = sy + dy*36/reach;
    }
    balance(arm,sx,sy,arm[2],arm[3],18);
  }
  const layer: NonNullable<Turn['layer']> = cached?.source === a ? cached :
    { source:a, pose:{...a}, contact:{}, serial };
  const pose = layer.pose;
  Object.assign(pose, { front, rear, transfer:true, ballX:x, ballY:y, x:a.x, y:a.y, scale:a.scale });
  bindGrip(cam,p,pose,[x,y]);
  layer.serial = serial;
  layer.result = { ...m, pose, wristMoved:true, contact:layer.contact };
  turn.layer = layer;
  slot.value = turn;
  return layer.result;
}
