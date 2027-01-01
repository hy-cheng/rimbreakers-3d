import type { Scene } from 'three';
import { createGearBall } from './gearBall';
import { createGearContact } from './gearContact';
import { createGearGrowth } from './gearGrowth';
import { createGearJets } from './gearJets';
import type { GearEffects, GearView } from './gearTypes';

// Only the Circuit appearance constructs these passes. All three anchors
// come from the same sample as the painted athlete and rendered ball.
export function createGearEffects(scene: Scene, view: GearView): GearEffects {
  const layers = [createGearJets(scene), createGearContact(scene), createGearBall(scene)];
  const growth = createGearGrowth();
  return {
    sample(state, actors, ball) {
      for (const layer of layers) layer.sample(state, actors, ball, view.cues, view.reduced);
    },
    paint(actor) {
      return growth.paint(actor, view.cues, view.reduced);
    },
    reset() {
      for (const layer of layers) layer.reset();
      growth.reset();
    },
    dispose() {
      for (const layer of layers) layer.dispose();
      growth.dispose();
    },
  };
}
