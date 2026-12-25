import type { CourtCamera } from '../../court';
import type { Pose } from '../../cartoonRig';
import { EWebAction as Action, PlayPhase, type PlayerState, type MatchState } from '../../../sim/types';
import type { Arm, Joint, Balance } from '../body';
import { motionHistory } from '../illustratedMotion';
import { smoothStep } from '../easing';

type Carry = { live: number; mode: string; serial: number; start: number; release?: number };
const histories = motionHistory<Carry>();

// Takes store the leading and trailing reaches in the direction of attack.
// Even two rear views can have opposite horizontal bases. Compare the
// physical shoulder of the drawn reach with its attack-space counterpart.
export function exchangeFinishArms(a: Pose, p: PlayerState) {
  const attack = p.team ? -1 : 1;
  const rear = a.view === 'back' && !a.profileSleeve;
  return (rear ? a.dir : -a.dir) === attack;
}

export function finishArms(cam: CourtCamera, p: PlayerState, s: MatchState, a: Pose,
    joint: Joint, balance: Balance): Pose | undefined {
  if (!a.illustrated || s.ultimate || s.oop || s.dunkPoster || s.dunkCatch) return;
  const active = s.phase === PlayPhase.Dunk && p.index === s.owner &&
    p.actionId === Action.Dunk_Tomahawk && s.dunkClip === 'Dunk_Tomahawk';
  const slot = histories(cam,p), mode = cam.getCameraMode();
  // On a make the rim grip is mapped before the landing pose opens its arms.
  if (s.phase === PlayPhase.Inbound) {
    slot.value = undefined;
    return;
  }
  let t = slot.value;
  if (t && (t.mode !== mode || t.live > s.live || s.live-t.live > .085))
    t = slot.value = undefined;
  if (active) {
    if (!t || t.serial !== p.actionSerial || t.release != null)
      t = slot.value = { mode, live:s.live, serial:p.actionSerial, start:s.live-(s.playElapsed ?? 0) };
  } else {
    if (!t) return;
    t.release ??= s.live;
    if ((!s.blocked && p.actionId !== Action.Dunk_Tomahawk && a.action !== 'dunk') ||
        s.live-t.release > .43) {
      slot.value = undefined;
      return;
    }
  }
  t.live = s.live;
  if (!exchangeFinishArms(a,p)) return;
  // Admit the new palm during two-hand contact. Keep the same reach through
  // a rim grab or the held block before the arms open into the landing.
  const end = t.release == null ? 0 : s.live-t.release;
  const w = smoothStep(0,.046,s.live-t.start)*(1-smoothStep(.21,s.blocked ? .34 : .38,end));
  if (w <= 0) return;
  return rearReach(a, w, joint, balance);
}

export function rearReach(a: Pose, w: number, joint: Joint, balance: Balance): Pose {
  function fit(side: number, from: Arm, track: Arm): Arm {
    const [sx,sy] = joint(a,side*8.6,-22);
    const [ox,oy] = joint(a,-side*8.6,-22);
    const result: Arm = [...track];
    // Retain the wrist in court space. Refit the elbow about the new anchor.
    result[0] += .5*(sx-ox);
    result[1] += .5*(sy-oy);
    for (const i of [0,1,2,3] as const) result[i] = from[i] + w*(result[i]-from[i]);
    balance(result,sx,sy,result[2],result[3],18);
    return result;
  }
  return {...a, density:0, front:fit(-1,a.front,a.rear), rear:fit(1,a.rear,a.front)};
}
