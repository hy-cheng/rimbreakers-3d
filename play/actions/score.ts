// Degrees and shoulder-relative directions. Primary +X points toward the
// action side, secondary +X away from it. Both arms use +Y up and +Z forward.
export type Direction = readonly [out:number, up:number, forward:number];
export type Reach = readonly [strength:number, humerus:Direction, forearm:Direction];
export type Key = readonly [
  phase:number, lean:number, turn:number, roll:number,
  primary?:Reach, secondary?:Reach
];
export interface Phrase {
  readonly keys: readonly Key[];
  readonly lead?:'action'|'reverse'|'hand'|'left'|'right';
}
export type Phrases = Readonly<Record<number, Phrase>>;
