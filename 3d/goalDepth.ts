import { BackSide, Mesh, MeshBasicMaterial, type Object3D, type Scene } from 'three';
import type { CourtCamera } from '../court';

// The arena and athletes share a lens but have independent depth buffers.
// Keep the arena's actual iron, ink and cords visible through the foreground
// canvas wherever they are closer than the hand or the falling ball.
const goals = new WeakMap<CourtCamera, Mesh[]>();
export function trackGoalMesh(cam: CourtCamera, side: number, net: boolean, node: Mesh) {
  let pair = goals.get(cam);
  if (!pair) goals.set(cam, pair = []);
  pair[3 * side + (net ? 1 : 0)] = node;
  if (!net) {
    const edge = node.children[0];
    if (edge instanceof Mesh) pair[3 * side + 2] = edge;
  }
}

function shown(node: Object3D | null) {
  for (let parent = node; parent; parent = parent.parent) if (!parent.visible) return false;
  return true;
}

export function createGoalDepth(scene: Scene) {
  const solid = new MeshBasicMaterial({ colorWrite: false });
  const outline = new MeshBasicMaterial({ colorWrite: false, side: BackSide });
  const draws: Mesh[] = [];
  function update(cam: CourtCamera) {
    // The ball can cross the near lip before a hit, on a miss, or after
    // the score. Only the visible geometry decides what covers it.
    const pair = cam.arenaVisible ? goals.get(cam) : undefined;
    for (let i = 0; i < 6; ++i) {
      const src = pair?.[i];
      let mesh = draws[i];
      if (!src || !shown(src)) {
        if (mesh) mesh.visible = false;
        continue;
      }
      if (!mesh) {
        mesh = draws[i] = new Mesh(src.geometry, i % 3 === 2 ? outline : solid);
        mesh.name = 'GoalDepth';
        mesh.matrixAutoUpdate = false;
        mesh.frustumCulled = false;
        mesh.renderOrder = -10;
        scene.add(mesh);
      }
      mesh.visible = true;
      mesh.geometry = src.geometry;
      mesh.matrix.copy(src.matrixWorld);
      mesh.matrixWorldNeedsUpdate = true;
    }
  }
  function dispose() {
    // Arena owns and releases the geometry.
    for (const mesh of draws) mesh?.removeFromParent();
    solid.dispose();
    outline.dispose();
  }
  return { update, dispose };
}
