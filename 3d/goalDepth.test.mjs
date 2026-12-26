// Run from Web with Node 24 using node src/render/3d/goalDepth.test.mjs.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { Scene, Triangle, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { createGoalDepth } from './goalDepth.ts';

globalThis.self = globalThis;
const hooks = registerHooks({
  resolve(id, ctx, next) {
    return next(id === './goalDepth' || id === './rimPull' ? id + '.ts' : id, ctx);
  }
});
const { mountGoals, missFlex } = await import('./goalImpact.ts');
hooks.deregister();
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
loader.register(() => ({ name: 'skipTextures', loadTexture: () => Promise.resolve(null) }));
const dir = new URL('../../../public/arenas/', import.meta.url);
const files = readdirSync(dir).filter(file => file.endsWith('.glb'));
assert.ok(files.length);

function nearestCord(net, ball) {
  const p = net.geometry.attributes.position;
  const tri = new Triangle(), near = new Vector3();
  const local = net.worldToLocal(ball.clone());
  let distance = Infinity;
  for (let i = 0; i < p.count; i += 3) {
    tri.setFromAttributeAndIndices(p, i, i + 1, i + 2);
    distance = Math.min(distance, local.distanceTo(tri.closestPointToPoint(local, near)));
  }
  return distance;
}

for (const file of files) {
  const bytes = readFileSync(new URL(file, dir));
  const { scene } = await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length), '');
  scene.updateMatrixWorld(true);
  const update = mountGoals(scene);
  const overlay = new Scene(), depth = createGoalDepth(overlay);
  const cam = { arenaVisible: true, goalHits: [] };
  const nets = [], parts = [];
  scene.traverse(node => {
    if (!node.isMesh || !node.name.startsWith('RimNet')) return;
    parts.push(node);
    if (node.material.name === 'RimOrange') parts.push(node.children[0]);
    else nets.push(node);
  });
  assert.equal(nets.length, 2, file);
  assert.equal(parts.length, 6, file);

  function draw(state) {
    update(cam, state);
    depth.update(cam);
    overlay.updateMatrixWorld(true);
    assert.equal(overlay.children.length, 6);
    for (const source of parts) {
      const mask = overlay.children.find(m => m.geometry === source.geometry);
      assert.ok(mask?.visible && mask.material.depthWrite && !mask.material.colorWrite, file);
      assert.deepEqual(mask.matrixWorld.elements, source.matrixWorld.elements);
    }
  }

  // Visible before the score and during a miss, even with no dunk or goal hit.
  draw();
  missFlex.set(cam, [.1, .1]);
  draw();
  missFlex.delete(cam);
  draw();
  for (const net of nets) {
    const x = net.matrixWorld.elements[12], side = x < 0 ? 1 : 0;
    const rest = net.geometry.attributes.position.array.slice();
    // Both directions of the ordinary made-shot path used by the live game.
    // The bottom diamonds used to narrow too early at ticks 9–11.
    for (let tick = 0; tick <= 16; tick++) {
      const t = tick / 60;
      const ball = new Vector3(x + Math.sign(x) * .64 * t, 3.05 - 2*t - 4.905*t*(t + 1/60), 0);
      cam.goalHits[side] = { age: t, dunk: false, poster: false };
      draw({ ballX: ball.x, ballY: ball.z, ballZ: ball.y });
      assert.ok(nearestCord(net, ball) >= .149, file + ' net cut through ball on side ' + side + ', tick ' + tick);
    }
    cam.goalHits[side] = { age: .1, dunk: true, action: 44, poster: false };
    draw();
    cam.goalHits[side] = undefined;
    draw();
    assert.deepEqual(net.geometry.attributes.position.array, rest);
  }
  scene.visible = false;
  depth.update(cam);
  assert.ok(overlay.children.every(m => !m.visible));
  scene.visible = true;
  draw();
  cam.arenaVisible = false;
  depth.update(cam);
  assert.ok(overlay.children.every(m => !m.visible));
  depth.dispose();
  assert.equal(overlay.children.length, 0);
}
console.log('Goal depth and net clearance passed in', files.length, 'arenas at both ends.');
