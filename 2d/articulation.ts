import type { Ctx } from './ink';
import type { MatchState, PlayerState } from '../../sim/types';
import type { Pose } from '../cartoonRig';

// Offsets in the same local space as the shoulder and neck sockets.
export interface Spine {
  ribs: number; chest: number; roll: number; slope?: number; height?: number;
  stride?: { phase: number; weight: number };
}

export function articulate(lean: number, frontal: boolean, stride: number, lift: number,
  pace: number, drive: number): Spine | undefined {
  if (pace < .08) return;
  const pitch = Math.max(-1, Math.min(1, lean * 2.7));
  const load = Math.max(-1, Math.min(1, drive)) * pace;
  // Weight arrives through the pelvis first. Let the shoulders turn back
  // against the loaded leg, with a little extra flex under acceleration.
  const ribs = -.86 * pitch * pace + (frontal ? .68 : .34) * stride - .22 * lift - .24 * load;
  const chest = (frontal ? -.49 : -.22) * stride - .2 * lift + .32 * load;
  return { ribs, chest, roll: .036 * pitch * pace - .026 * stride };
}

// The dribble solver supplies a continuous hand position in local arm space.
// Follow its real transfer, never alternate shoulders on a separate clock.
export function dribbleTransfer(a: Pose, p: PlayerState, s: MatchState, hand: number, weight: number) {
  const base = a.spine;
  if (!base || base.slope != null || p.index !== s.owner || a.action !== 'dribble' || weight <= 0) return;
  const load = Math.min(1, weight) * Math.max(-1, Math.min(1, hand));
  // In profile most of this movement is into depth. The head stays over
  // the running line as the receiving shoulder comes forward and down.
  const reach = (a.view === 'side' ? .32 : .89) * load;
  a.spine = {
    height: base.height,
    ribs: base.ribs + .43 * reach,
    chest: base.chest + reach,
    roll: base.roll - .063 * reach,
    slope: (a.view === 'side' ? .047 : .072) * load,
  };
}

// All spans sample one jersey. The top tracks the same slope as the neck.
export function drawSpine(c: Ctx, img: HTMLImageElement | HTMLCanvasElement,
  w: number, h: number, dir: number, spine: Spine, seat = 0) {
  const top = -h * .75, shoulder = -22, waist = -9.5, hem = h * .01;
  const band = (start: number, stop: number, x: number, slope: number) => {
    c.save();
    c.transform(1, dir * (spine.slope ?? 0), dir * slope, 1, dir * (x - start * slope), 0);
    // Overlap the same texels by a fraction of a unit for bilinear edges.
    const y = start === top ? top : start - .94;
    c.drawImage(img, 0, (y - top) * img.height / h, img.width, (stop - y) * img.height / h,
      -w / 2, y, w, stop - y);
    c.restore();
  };
  const { ribs, chest, roll } = spine;
  band(top, shoulder, chest + (shoulder - top) * roll, -roll);
  band(shoulder, waist, chest, (ribs - chest) / (waist - shoulder));
  band(waist, hem, ribs, (seat - ribs) / (hem - waist));
}
