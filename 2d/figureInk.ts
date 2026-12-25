import type { Ctx } from './ink';
import type { Spine } from './articulation';

type Figure = {
  lean: number; hip: number; keySide?: number; spine?: Spine; view: string;
  profile: boolean; illustrated?: string;
};

// The key is in the reflected player's local frame, at shoulder height.
// Carve a single connected shadow from the assembled alpha. A limb turning
// across the shirt can interrupt this shape, a joint inside a limb cannot.
export function silhouetteShade(c: Ctx, mask: Ctx, a: Figure, left: number, top: number, w: number, h: number) {
  const side = a.keySide!;
  const neck = a.hip - 28 * (a.spine?.height ?? 1) * Math.cos(a.lean);
  mask.save();
  mask.drawImage(c.canvas, left + 2.68 * side, top - 2.15, w, h);
  mask.globalCompositeOperation = 'source-out';
  const wash = mask.createLinearGradient(0, neck - 8, 0, neck + 17);
  wash.addColorStop(0, '#41153700');
  wash.addColorStop(.35, '#51183427');
  wash.addColorStop(.65, '#4e18344d');
  wash.addColorStop(1, '#38133354');
  mask.fillStyle = wash;
  mask.fillRect(left, top, w, h);
  mask.restore();
  c.save();
  c.globalCompositeOperation = 'source-atop';
  c.drawImage(mask.canvas, left, top, w, h);
  c.restore();
  mask.clearRect(left, top, w, h);
}

// The shoulder and chest share the same change of plane. The shadow cast
// under the jaw travels with the collar instead of moving with the jersey
// number when the torso rotates between a profile and a quarter view.
const chin = new Path2D('M-2.5 -2.4 L-2.7 .2 Q-1.6 1.7 -1.1 3.2 L.35 3 2.7 5.9 2.75 4.6 5.9 5.45 4.1 3.7 2.65 2.8 2 -2Z');
const nape = new Path2D('M-2.6 -2.2 L-2.2 2.3 1.8 4.9 1.6 4 5.2 5.35 3.1 3.65 2.5 2.7 2.3 -2.3Z');
const tendon = new Path2D('M-1.69 .7 L-1.1 2.05 -1.35 3.42 -1.76 2.95Z');
export function collarShade(c: Ctx, a: Figure, width: number, facing: number) {
  if (a.keySide === undefined) return;
  const lateral = .8 * Math.sin(a.lean) - a.keySide * Math.cos(a.lean);
  const cast = Math.abs(lateral);
  const side = lateral < 0 ? -1 : 1;
  const spine = a.spine;
  c.save();
  c.globalCompositeOperation = 'source-atop';
  const dx = (spine?.chest ?? 0) + 6 * (spine?.roll ?? 0);
  c.translate(dx * facing, -28);
  c.transform(side * facing * Math.min(1.05, width / 19), side * (spine?.slope ?? 0), lateral * facing * .12, 1, 0, 0);
  c.globalAlpha *= .68 + Math.min(.32, cast * .38);
  c.fillStyle = '#44142d89';
  c.fill(a.view === 'back' ? nape : chin);
  c.fillStyle = '#fff1cf66';
  if (!a.profile && cast > .1) c.fill(tendon);
  c.restore();
}
