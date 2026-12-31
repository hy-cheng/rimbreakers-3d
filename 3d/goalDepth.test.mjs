// Run from Web with Node 24 using node src/render/3d/goalDepth.test.mjs.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { registerHooks, stripTypeScriptTypes } from 'node:module';
import { Scene, Triangle, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { createGoalDepth } from './goalDepth.ts';

globalThis.self = globalThis;
const hooks = registerHooks({
  resolve(id, ctx, next) {
    return next(['./goalDepth','./rimPull','./backboardGlass','../3d/rimPull','../3d/goalImpact','../../sim/types'].includes(id) ? id + '.ts' : id, ctx);
  },
  load(url,ctx,next) {
    if (url.endsWith('/sim/types.ts')) return {format:'module',shortCircuit:true,
      source:stripTypeScriptTypes(readFileSync(new URL(url),'utf8'),{mode:'transform'})};
    return next(url,ctx);
  }
});
const { mountGoals, missFlex, rimDrop } = await import('./goalImpact.ts');
const {createRimRattle} = await import('../play/rimRattle.ts');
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

  // The two panes share an asset. A break must be local to the scored
  // end and stay on Core's repair clock through a pause or a replay seek.
  const panes = [];
  scene.traverse(node => {
    if (node.material?.name === 'SA_Glass') panes[node.matrixWorld.elements[12] < 0 ? 1 : 0] = node;
  });
  assert.equal(panes.length,2,file);
  for (const side of [0,1]) {
    const pane=panes[side], opposite=panes[1-side], normal=pane.material.opacity;
    const chips=pane.parent.getObjectByName('Broken glass');
    const target=pane.parent.getObjectByName('Replacement target');
    const sample = (t, finishAge) => {
      const state={boardBreak:{side,remaining:1.8-t/60},finishAge};
      update(cam,state);
      assert.ok(opposite.visible && opposite.material.opacity===normal,file+' other end');
      assert.equal(Math.sign(chips.matrixWorld.elements[12]),side?-1:1,file);
    };
    cam.goalHits[side]={age:0,dunk:true,action:46,poster:true};
    update(cam,{});
    assert.ok(pane.visible&&!chips.visible,'poster without a break');
    cam.goalHits[side].broken=true;
    sample(0);
    assert.ok(!pane.visible&&chips.visible&&!target.visible,file);
    assert.ok(target.parent.geometry.drawRange.count<target.parent.geometry.index.count);
    assert.ok(chips.material.depthTest&&!chips.material.depthWrite);
    sample(12);sample(12);
    assert.ok(Math.abs(chips.material.uniforms.age.value-.2)<1e-6);
    cam.goalHits[side]=undefined;
    sample(70);
    assert.ok(!pane.visible&&!chips.visible,file+' hold until repair');
    sample(96);
    assert.ok(pane.visible&&!chips.visible&&target.visible);
    assert.ok(target.material.opacity>0&&target.material.opacity<1);
    assert.ok(Math.abs(target.material.opacity-pane.material.opacity/normal)<1e-6);
    sample(0,1.2);
    assert.ok(!chips.visible,'do not restart on a held final');
    sample(20);
    assert.ok(chips.visible&&!pane.visible,'seek into impact');
    update(cam,{});
    assert.ok(!chips.visible&&pane.visible&&!target.visible);
    assert.equal(pane.material.opacity,normal);
    assert.equal(target.parent.geometry.drawRange.count,target.parent.geometry.index.count);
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
    // The bottom diamonds used to narrow too early at ticks 9â€“11.
    for (let tick = 0; tick <= 16; tick++) {
      const t = tick / 60;
      const ball = new Vector3(x + Math.sign(x) * .64 * t, 3.05 - 2*t - 4.905*t*(t + 1/60), 0);
      cam.goalHits[side] = { age: t, dunk: false, poster: false };
      draw({ ballX: ball.x, ballY: ball.z, ballZ: ball.y });
      assert.ok(nearestCord(net, ball) >= .149, file + ' net cut through ball on side ' + side + ', tick ' + tick);
    }
    for (const duration of [.58,.92]) {
      const rattle = createRimRattle();
      const shot = {phase:4, team:side, score:[0,0], made:true, owner:side, courtLen:2*(Math.abs(x)+1.5),
        rimInset:1.5, playDuration:duration, ballX:x-Math.sign(x)*.25, ballY:0};
      const ball = new Vector3(shot.ballX,3.5,0);
      for (const change of [{perfect:true},{made:false},{phase:5},{blocked:true}]) {
        const raw = ball.clone();
        rattle.sample(cam,{...shot,live:0,playElapsed:duration-.02,...change},ball);
        assert.ok(ball.equals(raw));
      }
      rattle.sample(cam,{...shot,live:-.1,playElapsed:duration-.1},ball);
      let first;
      for (let tick = 0; tick <= 34; tick++) {
        const t = tick/60;
        const raw = new Vector3(x+Math.sign(x)*.64*t,3.05-2*t-4.905*t*t,0);
        const state = {phase:0,live:t,score:side?[0,2]:[2,0],ballX:raw.x,ballY:0,ballZ:raw.y};
        cam.goalHits[side] = {age:t,dunk:false,poster:false};
        rattle.sample(cam,state,ball.copy(raw));
        draw(state);
        if (!tick) {
          first = ball.x-x;
          assert.ok(ball.y>3.21 && rimDrop.get(cam).age===0);
        }
        if (tick===7) assert.ok((ball.x-x)*first<0 && ball.y>3.16);
        if (tick===34) assert.ok(ball.equals(raw) && !rimDrop.has(cam));
        assert.ok(nearestCord(net,ball)>=.149, file+' rattle clipped net at '+tick+' on side '+side);
      }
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
