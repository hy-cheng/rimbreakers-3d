import type { Arm, Leg, Point } from '../body';
import type { Ctx } from '../ink';
import type { Look } from '../cast';
import type { Pose } from '../../cartoonRig';
import type { Pad, Plant } from './styles';

export interface ArmDrawing {
  shoulder: Point; arm: Arm; roll: number;
}
export interface Grip { cuff: Point; tip: Point }
export interface Study {
  readonly active: boolean;
  limbs: WeakMap<Arm, ArmDrawing>;
  grips: WeakMap<Arm, Grip>;
  feet: WeakMap<Leg, Plant>;
  poses: WeakMap<Pose, { upper: Pose; lower: Pose }>;
  palm(c: Ctx, slot: number, d: Look, a: Pose, wrist: Arm, side: number): boolean;
  paint(c: Ctx, slot: number, d: Look, a: Pose, lower: Pose, joint: (a: Pose, x: number, y: number) => Point,
    sole: (a: Pose, leg: Leg) => Pad): boolean;
}

// Only the opt-in Vite study installs a painter. Its measurements are visual
// outputs of the normal 3v3 fitting pass, independent of the simulation.
export let study: Study | undefined;
export function previewStudy(next: Study) { study = next; }
