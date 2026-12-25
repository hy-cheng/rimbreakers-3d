// Run with Node 24 from Web using node src/render/3d/courtLines.test.mjs.
// This checks the shipped GLB geometry without a browser or texture decoding.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { Matrix4, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { stabilizeBoundaries } from './courtBoundary.ts';
import { mountCourtLines } from './courtLines.ts';

globalThis.self = globalThis;
const dir = new URL('../../../public/arenas/', import.meta.url);
const near = (a,b) => Math.abs(a-b) < .00001;
const location = new Vector3(), world = new Matrix4();
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
loader.register(() => ({ name: 'skipTextures', loadTexture: () => Promise.resolve(null) }));

// Closest obstacle vertices along either sideline at body height.
// The court artwork, baskets and Sakura's loose petals aren't obstacles.
function clearance(scene) {
  const edges = [Infinity, Infinity];
  scene.traverse(mesh => {
    if (!mesh.isMesh || /^(Court|Goal|RimNet)/.test(mesh.name)
      || ['Petal','Drift','Sakura'].includes(mesh.material.name)) return;
    const p = mesh.geometry.attributes.position;
    for (let j = 0; j < (mesh.isInstancedMesh ? mesh.count : 1); j++) {
      if (mesh.isInstancedMesh) mesh.getMatrixAt(j, world);
      else world.identity();
      world.premultiply(mesh.matrixWorld);
      for (let i = 0; i < p.count; i++) {
        const { x, y, z } = location.fromBufferAttribute(p,i).applyMatrix4(world);
        if (Math.abs(x) > 12.03 || y < .001 || y > 2.4) continue;
        const side = z < 0 ? 0 : 1;
        edges[side] = Math.min(edges[side], Math.abs(z));
      }
    }
  });
  return edges;
}

for (const file of readdirSync(dir).filter(name => name.endsWith('.glb'))) {
  const data = readFileSync(new URL(file,dir));
  const {scene} = await loader.parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.length),'');
  stabilizeBoundaries(scene);
  const update = mountCourtLines(scene);
  const original = new Map();
  scene.updateMatrixWorld(true);
  const before = clearance(scene);
  scene.traverse(mesh => {
    if (mesh.isMesh && /^(CourtGraphics|Deck|Acrylic|StreetCourt_5)/.test(mesh.name))
      original.set(mesh, mesh.geometry.attributes.position.clone());
  });
  update({ courtWid:15, threeRadius:6.75 });
  scene.updateMatrixWorld(true);
  const after = clearance(scene);
  assert.ok(Math.min(...after) >= 7.6, file + ' obstacle inside sideline clearance');
  const rims = [], corners = new Map();
  let centerEnds = 0, arc = 0, floor = false, apron = 0;
  assert.equal(scene.getObjectByName('CourtBoundary').scale.z * 7, 7.5);
  scene.traverse(mesh => {
    if (!mesh.isMesh) return;
    if (mesh.material.name === 'RimOrange') {
      const {x,z} = mesh.getWorldPosition(location);
      assert.ok(near(z,0));
      rims.push(x);
    }
    const p = mesh.geometry.attributes.position;
    if (/^(Acrylic|Hardwood)/.test(mesh.name)) {
      mesh.geometry.computeBoundingBox();
      const { min, max } = mesh.geometry.boundingBox;
      assert.ok(min.x <= -12 && max.x >= 12 && min.z <= -7.5 && max.z >= 7.5);
      floor = true;
    }
    if (mesh.material.name === 'RT_Rust') {
      for (let i=0;i<p.count;i++) assert.ok(Math.abs(p.getZ(i)) >= 7.5);
    }
    if (!mesh.name.startsWith('CourtGraphics')) return;
    const old = original.get(mesh);
    for (let i=0;i<p.count;i++) {
      const x = p.getX(i), z = p.getZ(i);
      apron = Math.max(apron, Math.abs(z));
      if (Math.abs(x)<.1 && near(Math.abs(z),7.5)) centerEnds++;
      const offset = Math.hypot(Math.abs(old.getX(i))-10.5,old.getZ(i))-6;
      if (!near(Math.abs(offset),.0325) && !near(Math.abs(offset),.06)) continue;
      if (!near(Math.abs(x),12)) {
        assert.ok(near(Math.hypot(Math.abs(x)-10.5,z),6.75+offset));
        arc++;
      }
      if (near(Math.abs(z),6.60+offset)) {
        const key = [Math.sign(x),Math.sign(z),Math.sign(offset)].join(',');
        if (!corners.has(key)) corners.set(key,[]);
        corners.get(key).push(Math.abs(x));
      }
    }
  });
  assert.deepEqual(rims.sort((a,b)=>a-b),[-10.5,10.5]);
  assert.ok(floor && centerEnds === 4 && arc === 508 && corners.size === 8, file);
  assert.ok(near(apron,file === 'streetcourt.glb' ? 7.6 : 8.03));
  for (const ends of corners.values()) {
    assert.equal(ends.length,2);
    assert.ok(near(Math.max(...ends),12) && Math.min(...ends)<10.5);
  }
  update({ courtWid:14, threeRadius:6 });
  assert.equal(scene.getObjectByName('CourtBoundary').scale.z,1);
  for (const [mesh,saved] of original) assert.deepEqual(mesh.geometry.attributes.position.array,saved.array);
  console.log(file,'PASS',Math.min(...before).toFixed(3),'to',Math.min(...after).toFixed(3),'m from centerline');
}
