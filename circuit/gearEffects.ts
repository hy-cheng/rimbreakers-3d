import type { Scene } from 'three';
import { createGearBall } from './gearBall';
import { createGearContact } from './gearContact';
import { createGearGrowth } from './gearGrowth';
import { createGearPostSpace } from './gearPostSpace';
import { createGearReach } from './gearReach';
import { createGearTakeoff } from './gearTakeoff';
import { createGearJets } from './gearJets';
import type { GearEffects, GearView } from './gearTypes';

// Only the Circuit appearance constructs these passes. All three anchors
// come from the same sample as the painted athlete and rendered ball.
export function createGearEffects(scene: Scene, view: GearView): GearEffects {
  const takeoff = createGearTakeoff(), ballFX = createGearBall(scene);
  const layers = [createGearJets(scene), createGearContact(scene), createGearReach(scene, view.pickpockets), ballFX];
  const growth = createGearGrowth();
  let postSpace: ReturnType<typeof createGearPostSpace> | undefined;
  return {
    get shroud() { return ballFX.shroud; },
    sample(state, actors, ball, cam) {
      // Resolve the defender before smoke, hands and foot contacts sample the pose.
      if (!postSpace && view.cues.some(c => c.phase === 'post')) postSpace = createGearPostSpace();
      postSpace?.apply(state, actors, view.cues);
      takeoff.sample(cam, state, actors, view.cues, view.reduced);
      for (const layer of layers) layer.sample(state, actors, ball, view.cues, view.reduced, cam.lens);
    },
    paint(actor) {
      return growth.paint(actor, view.cues, view.reduced);
    },
    reset() {
      for (const layer of layers) layer.reset();
      takeoff.reset();
      growth.reset();
      postSpace?.reset();
    },
    dispose() {
      for (const layer of layers) layer.dispose();
      takeoff.dispose();
      growth.dispose();
      postSpace = undefined;
    },
  };
}
