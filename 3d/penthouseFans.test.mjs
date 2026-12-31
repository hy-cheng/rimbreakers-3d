// From Web: node --experimental-transform-types src/render/3d/penthouseFans.test.mjs
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { mock } from 'node:test';
import { Group, InstancedMesh, Matrix4, Mesh, PerspectiveCamera, Raycaster, ShaderLib, Texture, TextureLoader, Vector3 } from 'three';

const hooks = registerHooks({
  resolve: (id, ctx, next) => next(id.startsWith('.') && !/\.\w+$/.test(id) ? id + '.ts' : id, ctx),
  load: (url, ctx, next) => next(url, url.endsWith('.json') ? { ...ctx, importAttributes: { type: 'json' } } : ctx),
});
const noop = () => {};
const gradient = () => ({ addColorStop: noop });
const ctx = new Proxy({ createLinearGradient: gradient, createRadialGradient: gradient },
  { get: (target, key) => target[key] ?? noop });
globalThis.document = { baseURI: new URL('../../../public/', import.meta.url).href,
  createElement: () => ({ getContext: () => ctx }) };
mock.method(TextureLoader.prototype, 'loadAsync', async url => {
  assert.ok(existsSync(new URL(url)), url);
  return new Texture({ width: 1, height: 1 });
});

try {
  const { loadCityArt, mountCity } = await import('./cityArenas.ts');
  const { art } = await loadCityArt('penthouse');
  assert.ok(!art.has('lounge'));
  const root = new Group();
  const update = mountCity(root, 'penthouse', art);
  root.updateMatrixWorld(true);

  const guests = [], meshes = [], banks = {};
  root.traverse(node => {
    if (node.name.startsWith('Penthouse guests ')) banks[node.name.slice(17)] = node;
    if (!(node instanceof Mesh) || !node.name.startsWith('Spectators ')) return;
    meshes.push(node);
    assert.ok(node.parent.name.startsWith('Penthouse guests '));
    const { position: p, corner: c, feet, facing } = node.geometry.attributes;
    if (node.name === 'Spectators silhouettes') {
      for (let i = 0; i < feet.count; i++) {
        // The seated family starts at pose 0, standing at pose 5.
        assert.equal(facing.getW(i), 0, 'guest starts in the seated poses');
        const scale = Math.abs(feet.getW(i));
        guests.push({
          sheet: 'seated', bank: node.parent.name.slice(17), x: feet.getX(i), y: feet.getY(i), z: feet.getZ(i),
          // The widest drawn pose, including raised arms once standing.
          half: 38 * scale, height: 112 * scale, nx: facing.getX(i), nz: facing.getY(i),
        });
      }
      return;
    }
    assert.ok(c, 'every guest uses the painted front, profile and rear views');
    for (let i = 0; i < p.count; i += 4) guests.push({
      sheet: node.name.slice(11), bank: node.parent.name.slice(17),
      x: p.getX(i), y: p.getY(i), z: p.getZ(i),
      half: Math.abs(c.getX(i)), height: c.getY(i + 2), nx: c.getZ(i), nz: c.getW(i),
    });
  });
  assert.deepEqual(Object.keys(banks).sort(), ['x-1', 'x1', 'z-1', 'z1']);
  assert.deepEqual(new Set(guests.map(g => g.sheet)), new Set(['seated', 'park-crowd', 'block-crowd']));
  assert.equal(guests.length, 34);
  const sitters = guests.filter(g => g.sheet === 'seated');
  assert.equal(sitters.length, 11);
  assert.ok(sitters.every(g => g.bank[0] === 'z'), 'seating belongs on the sidelines');
  for (const end of ['x-1', 'x1']) {
    assert.equal(guests.filter(g => g.bank === end).length, 4, 'keep both standing pairs on each baseline');
  }

  for (const g of guests) {
    const at = JSON.stringify(g), ax = Math.abs(g.x), az = Math.abs(g.z);
    assert.equal(g.y, 0, at);
    // Billboards can turn any way, so clear their full radius.
    assert.ok(ax - g.half > 12.53 || az - g.half > 7.53, 'court ' + at);
    assert.ok(ax + g.half < 15.9 && az + g.half < 11.35, 'walls ' + at);
    assert.ok(Math.hypot(Math.max(0, ax - 14.22, 10.72 - ax), Math.max(0, az - .93)) > g.half, 'goal ' + at);
    if (g.z > 0 && g.bank === 'z1') assert.ok(ax + g.half < 8.31 || ax - g.half > 11.29, 'elevator ' + at);
    if (g.bank[0] === 'x') assert.ok(az + g.half < 7.5, 'sconce ' + at);
    assert.ok(g.sheet === 'seated' ? g.height > 1.7 && g.height < 1.92 : g.height > 1.6 && g.height < 1.95, at);
    assert.ok(g.nx * -g.x + g.nz * -g.z > .8 * Math.hypot(g.x, g.z), 'faces play ' + at);
    for (const other of guests) if (other !== g)
      assert.ok(Math.hypot(g.x - other.x, g.z - other.z) > .7 * (g.half + other.half), 'overlap ' + at);
  }

  // Every seated guest owns one chair behind their shoes, at the same heading.
  const chairs = [], shapes = new Set();
  for (const [name, bank] of Object.entries(banks)) {
    const seats = bank.children.filter(child => child instanceof InstancedMesh);
    if (name[0] === 'x') {
      assert.equal(seats.length, 0, 'no baseline armchairs');
      continue;
    }
    assert.equal(seats.length, 1, 'one furniture draw per sideline');
    const [mesh] = seats;
    shapes.add(mesh.geometry);
    const { position: p } = mesh.geometry.attributes;
    for (let i = 0; i < mesh.count; i++) {
      const matrix = new Matrix4();
      mesh.getMatrixAt(i, matrix);
      const e = matrix.elements;
      const sitter = sitters.find(g => g.bank === name && Math.hypot(g.x - e[12], g.z - e[14]) < 1e-4);
      assert.ok(sitter, 'empty chair');
      assert.ok(Math.abs(sitter.nx - e[8]) < 1e-5 && Math.abs(sitter.nz - e[10]) < 1e-5, 'chair heading');
      const points = Array.from({ length: p.count }, (_, k) => new Vector3().fromBufferAttribute(p, k).applyMatrix4(matrix));
      for (const v of points) {
        assert.ok(Math.abs(v.x) < 15.8 && Math.abs(v.z) < 11.2, 'chair wall');
        assert.ok(Math.abs(v.x) > 12.6 || Math.abs(v.z) > 7.6, 'chair court');
        if (name === 'z1') assert.ok(Math.abs(v.x) < 8.31, 'chair elevator');
      }
      chairs.push({ sitter, points, axes: [[e[0], e[2]], [e[8], e[10]]] });
    }
  }
  assert.equal(chairs.length, sitters.length);
  assert.equal(shapes.size, 1, 'chairs share one geometry');
  const span = (points, [x, z]) => {
    const along = points.map(v => v.x * x + v.z * z);
    return [Math.min(...along), Math.max(...along)];
  };
  for (const a of chairs) {
    for (const b of chairs) if (a !== b) assert.ok([...a.axes, ...b.axes].some(axis => {
      const [low, high] = span(a.points, axis), [from, to] = span(b.points, axis);
      return high < from || to < low;
    }), 'chairs overlap');
    for (const g of guests) if (g !== a.sitter) assert.ok(a.axes.some(axis => {
      const [low, high] = span(a.points, axis), at = g.x * axis[0] + g.z * axis[1];
      return at < low - .2 || at > high + .2;
    }), 'guest stands in a chair ' + JSON.stringify(g));
  }

  const [shape] = shapes;
  shape.computeBoundingBox();
  assert.ok(shape.boundingBox.min.y === 0 && shape.boundingBox.max.y < .8, 'heads clear the back');
  assert.ok(shape.boundingBox.max.z < -.08, 'rising feet and shins stay clear');
  assert.ok(shape.index.count / 3 < 700);
  // Outward faces, checked by looking straight at each side of the real mesh.
  const seat = new Mesh(shape);
  const hit = (from, to) => new Raycaster(new Vector3(...from), new Vector3(...to)).intersectObject(seat)[0]?.point;
  assert.ok(Math.abs(hit([0, 2, -.28], [0, -1, 0]).y - .345) < .001, 'cushion under the hips');
  assert.ok(Math.abs(hit([.395, 2, -.35], [0, -1, 0]).y - .52) < .001, 'low arm');
  assert.ok(Math.abs(hit([0, .4, 2], [0, 0, -1]).z + .6) < .001, 'open front');
  assert.ok(Math.abs(hit([0, .4, -3], [0, 0, 1]).z + .82) < .001, 'solid back');
  for (const s of [-1, 1]) assert.ok(Math.abs(hit([2 * s, .3, -.4], [-s, 0, 0]).x - .48 * s) < .001, 'solid side');

  // The same open floor points protected by previewCourts.test.mjs.
  const floor = root.getObjectByName('Penthouse surround');
  for (const [z, positions] of [[-10.42, [-8, -6, -4, -2, 0, 2, 4, 6, 8]], [10, [-3.37, -2.16, 2.16, 3.37]], [10.8, [-2.24, 2.24]]]) {
    for (const x of positions) {
      const ray = new Raycaster(new Vector3(x, 2, z), new Vector3(0, -1, 0), 0, 2.1);
      assert.equal(ray.intersectObject(root)[0]?.object, floor, 'floor ' + [x, z]);
    }
  }

  const lens = new PerspectiveCamera(), cam = { lens, courtLen: 24, getCameraMode: () => '2k' };
  const show = (x, y, z, mode = '2k') => {
    lens.position.set(x, y, z);
    lens.lookAt(0, 0, 0);
    lens.updateMatrixWorld();
    cam.getCameraMode = () => mode;
    update(cam);
    for (const [name, bank] of Object.entries(banks))
      assert.equal(bank.visible, root.getObjectByName('Gallery ' + name).parent.visible, 'guests cut with their wall');
    return Object.keys(banks).filter(name => banks[name].visible).sort();
  };
  for (const side of [-1, 1]) {
    show(15 * side, 6.35, 0);
    show(0, 6.35, 10 * side);
  }
  assert.deepEqual(show(-19.8, 6.35, 0), ['x1', 'z-1', 'z1']);
  assert.deepEqual(show(19.8, 6.35, 0), ['x-1', 'z-1', 'z1']);
  assert.deepEqual(show(0, 6.35, 16), ['x-1', 'x1', 'z-1']);
  assert.deepEqual(show(0, 24.5, 37.8, 'sideline'), ['x-1', 'x1', 'z-1']);

  const shaders = meshes.map(mesh => {
    const shader = { uniforms: {}, vertexShader: ShaderLib.basic.vertexShader, fragmentShader: ShaderLib.basic.fragmentShader };
    mesh.material.onBeforeCompile(shader);
    assert.ok(shader.vertexShader.includes('transformed += surgeMove('));
    return shader;
  });
  // Painted portraits read the cheer from beat.y and seated poses from crowd.y.
  const cheer = s => (s.uniforms.beat ?? s.uniforms.crowd).value.y;
  assert.equal(shaders.filter(s => s.uniforms.crowd).length, 2);
  // One home dunk, sampled at every 60 Hz step.
  let cheered = 0, surged = 0;
  for (let frame = 0; frame <= 300; frame++) {
    const scored = frame >= 60, age = (frame - 60) / 60;
    cam.goalHits = scored && age < 1.05 ? [{ dunk: true, poster: true, age }] : [];
    update(cam, { live: frame / 60, time: 200, score: [scored ? 2 : 0, 0], paused: false,
      players: Array.from({ length: 6 }, (_, i) => ({ team: i < 3 ? 0 : 1, dunks: scored && i === 0 ? 1 : 0 })) });
    if (shaders.every(s => cheer(s) > 0)) cheered++;
    if (shaders.every(s => s.uniforms.surge.value.w > 0)) surged++;
  }
  assert.equal(cheered, 120);
  assert.equal(surged, 63);
  assert.ok(shaders.every(s => cheer(s) === 0 && s.uniforms.surge.value.w === 0), 'guests settle');

  const manor = await loadCityArt('moonveilmanor');
  const estate = new Group();
  mountCity(estate, 'moonveilmanor', manor.art, manor.buildVenue);
  estate.traverse(node => assert.ok(!node.name.startsWith('Spectators '), 'Moonveil Manor stays empty'));
  console.log(`PASS ${guests.length} Penthouse guests, ${chairs.length} armchairs, clearances, cutaways and 60 Hz reactions`);
} finally {
  mock.restoreAll();
  delete globalThis.document;
  hooks.deregister();
}
