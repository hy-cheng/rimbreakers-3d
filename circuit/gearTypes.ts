import type { Scene, Vector3 } from 'three';
import type { CourtCamera } from '../court';
import type { MatchState, PlayerState } from '../../sim/types';
import type { Frame } from '../play/performance';
import type { makeModel } from '../toon/rig';
import type { Body } from '../toon/roster';

export type GearActor = {
  b: Body;
  floor: PlayerState;
  frame?: Frame;
  model: ReturnType<typeof makeModel>;
};

// Circuit owns the clock. Age and duration are ticks since the activation.
// Sustained cues end with a finite release window on the same serial.
export type GearCue = {
  id: string;
  slot: number;
  tier: number;
  age: number;
  duration: number;
  phase: 'trigger' | 'launch' | 'post' | 'shot' | 'pass';
  serial: number;
};

export type GearView = { cues: readonly GearCue[]; reduced: boolean; pickpockets?: readonly number[] };
export type GearEffects = {
  sample(state: MatchState, actors: readonly GearActor[], ball: Vector3, cam: CourtCamera): void;
  readonly shroud: number;
  paint(actor: GearActor): Frame | undefined;
  reset(): void;
  dispose(): void;
};
export type GearFactory = (scene: Scene) => GearEffects;
