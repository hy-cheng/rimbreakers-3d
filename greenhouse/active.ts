import type { Scene, Vector3 } from 'three';
import type { MatchState } from '../../sim/types';
import type { Moment } from '../play/moment';

// Only the separate Greenhouse entry sets this define. Nothing in a saved
// career, account or query string can enable the treatment in a release.
declare const __RIM_GREENHOUSE__: boolean;
export const greenhouse = typeof __RIM_GREENHOUSE__ !== 'undefined' && __RIM_GREENHOUSE__;

interface Impacts {
  sample(moment: Moment | undefined, state: MatchState, leather?:Vector3): void;
  reset(): void;
  dispose(): void;
}

// The preview boot module supplies Nixie. Normal clients do not import it.
export let makeImpacts: ((scene: Scene) => Impacts) | undefined;
export function installImpacts(factory: NonNullable<typeof makeImpacts>) {
  if (greenhouse) makeImpacts = factory;
}
