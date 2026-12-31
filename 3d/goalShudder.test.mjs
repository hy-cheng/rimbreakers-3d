// Run from Web with Node 24 using node src/render/3d/goalShudder.test.mjs.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks, stripTypeScriptTypes } from 'node:module';
import { Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

globalThis.self = globalThis;
const hooks = registerHooks({
  resolve: (id, ctx, next) => next(id.startsWith('.') && !/\.\w+$/.test(id) ? id + '.ts' : id, ctx),
  load(url, ctx, next) {
    if (!url.replace(/\?.*/, '').endsWith('.ts')) return next(url, ctx);
    return { format: 'module', shortCircuit: true,
      source: stripTypeScriptTypes(readFileSync(new URL(url), 'utf8'), { mode: 'transform' }) };
  },
});
// Load the module as a viewer who asked for less motion would.
globalThis.matchMedia = () => ({ matches: true });
const calm = await import('./goalImpact.ts?calm');
delete globalThis.matchMedia;
const { mountGoals, goalShudder, missFlex } = await import('./goalImpact.ts');
const { rimHeight, rimHinge, rimPoint, rimPull } = await import('./rimPull.ts');
const { CrowdSurge, surgeStrength, surgeTiming } = await import('./crowdSurge.ts');
const { createSilhouettes } = await import('./fanSilhouettes.ts');
hooks.deregister();

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
loader.register(() => ({ name: 'skipTextures', loadTexture: () => Promise.resolve(null) }));
const read = async file => {
  const bytes = readFileSync(new URL('../../../public/arenas/' + file, import.meta.url));
  return (await loader.parseAsync(Uint8Array.from(bytes).buffer, '')).scene;
};
const wave = hit => Array.from({length:64}, (_,tick)=>goalShudder({...hit,age:tick/60}));
const peak = hit => Math.max(...wave(hit).map(Math.abs));
const slam = { dunk:true, action:42, poster:false };
const power = { ...slam, action:45, finish:{dunkClip:'Power_Drop_Step'} };
const poster = { ...slam, action:45, poster:true };
const protectedHit = ultName => ({...slam,action:64,
  finish:{ultimate:true,dunkClip:'ProtectedDunk',owner:0,players:[{ultName}]}});
const special = protectedHit('Dunk of Death');
for (const title of ['Between the Legs Dunk','Under Both Legs'])
  assert.equal(peak(protectedHit(title)),0,'finesse Ultimate moved the stand');
assert.equal(peak({...slam,action:64}),0,'generic Ultimate moved the stand');
for (const dunkClip of ['Power_Split_Tomahawk','Power_High_Ball','Power_Off_Axis','Power_Breakaway_Swing'])
  assert.equal(peak({...slam,finish:{dunkClip}}),0,dunkClip);
for (const dunkClip of ['PartnerMonsterDunk','Power_Crowd_Hammer'])
  assert.ok(peak({...slam,finish:{dunkClip}})>.026,dunkClip);
for(const action of [42,43,44,45,46])assert.equal(peak({...slam,action}),0);
assert.ok(peak(power) > .026 && peak(power)<peak(special) && peak(special)<peak(poster));
assert.ok(wave(poster)[2]<0 && Math.max(...wave(poster))>.01);
for (const hit of [undefined, { ...poster, age: .1, dunk: false }, { ...poster, age: 0 }, { ...poster, age: 1.05 }])
  assert.equal(goalShudder(hit),0);
// One strike rings down. Read the turning points off the 60 Hz ticks and
// require alternating swings that each fall well short of the last.
const inches = .0254;
for (const hit of [poster, special, power]) {
  const y = wave(hit), turns = [];
  for (let t = 1; t < 63; t++)
    if (Math.abs(y[t]) > .001 && (y[t]-y[t-1]) * (y[t+1]-y[t]) < 0) turns.push(y[t]);
  assert.ok(turns.length >= 6, 'too few swings');
  assert.equal(peak(hit), -turns[0], 'the first pull is the deepest');
  for (let i = 1; i < turns.length; i++) {
    assert.ok(turns[i] * turns[i-1] < 0, 'extra hit in the ring');
    assert.ok(Math.abs(turns[i]) < .75 * Math.abs(turns[i-1]), 'swing did not shrink');
  }
  // Still for the last ticks on screen, with no snap when the hit expires.
  for (let t = 57; t < 64; t++) assert.equal(Math.abs(y[t]), 0);
  for (let t = 48; t < 57; t++) assert.ok(Math.abs(y[t]) < .004);
  // Letting go of the rim is not a second hit.
  for (const holdTicks of [2,5,9,15,18]) assert.deepEqual(wave({...hit,holdTicks}), y);
  // A TV replay samples between ticks. Six inches holds there too.
  for (let age = 0; age < 1.05; age += .001)
    assert.ok(Math.abs(goalShudder({...hit,age})) <= 6 * inches);
  for (let t = 0; t < 63; t++)
    assert.ok(Math.abs(calm.goalShudder({...hit,age:t/60}) - .3 * y[t]) < 1e-9, 'reduced motion');
}
assert.ok(peak(poster) > 5.8 * inches);

for (const file of ['finals.glb', 'streetcourt.glb']) {
  const scene = await read(file);
  scene.updateMatrixWorld(true);
  const update = mountGoals(scene), cam = { goalHits: [] }, at = new Vector3();
  const stand = [[], []], rims = [[], []], nets = [[], []];
  scene.traverse(node => {
    if (!node.isMesh) return;
    const side = node.matrixWorld.elements[12] < 0 ? 1 : 0;
    if (node.parent.name.startsWith('Goal_placed')) stand[side].push(node);
    else if (node.name.startsWith('RimNet')) (node.material.name === 'RimOrange' ? rims : nets)[side].push(node);
  });
  const all = [...stand, ...rims, ...nets].flat();
  const array = node => node.geometry.attributes.position.array;
  const rest = new Map(all.map(node => [node, array(node).slice()]));
  const versions = () => all.map(node => node.geometry.attributes.position.version);
  assert.equal(stand[0].length, 8);

  // Idle, ordinary makes and misses never write to the stand.
  const quiet = versions();
  for (let i = 0; i < 60; i++) update(cam);
  assert.deepEqual(versions(), quiet);
  missFlex.set(cam, [.1, .1]);
  update(cam);
  missFlex.delete(cam);
  update(cam);
  cam.goalHits[0] = { age: .15, dunk: false, poster: false };
  update(cam);
  cam.goalHits[0] = undefined;
  update(cam);
  for(let tick=0;tick<60;tick++){
    cam.goalHits[0]={...slam,age:tick/60};
    update(cam);
  }
  cam.goalHits[0]=undefined;
  update(cam);
  for (const node of stand.flat()) assert.equal(node.geometry.attributes.position.version, 0);

  for (const side of [0, 1]) {
    let reach = 0, hem = 0;
    for (let tick = 0; tick <= 62; tick++) {
      const hit = cam.goalHits[side] = { ...poster, age: tick / 60 };
      update(cam);
      const tilt = rimPull(hit.age, 45, undefined, true), drop = goalShudder(hit);
      for (const node of stand[side]) {
        const from = rest.get(node), now = array(node);
        for (let i = 0; i < now.length; i += 3) {
          const move = Math.hypot(now[i]-from[i], now[i+1]-from[i+1], now[i+2]-from[i+2]);
          assert.ok(Number.isFinite(move));
          reach = Math.max(reach, move);
          const delta=new Vector3(now[i]-from[i],now[i+1]-from[i+1],now[i+2]-from[i+2]);
          delta.applyQuaternion(node.quaternion);
          assert.ok(Math.abs(delta.x)+Math.abs(delta.z)<1e-5,'stand swayed sideways');
          if(node.material.name==='SA_Glass')assert.ok(node.visible,'the glass stays attached');
          if (from[i+1] === 0) assert.ok(move < 1e-6, 'base left the floor');
          at.fromArray(from, i).applyMatrix4(node.matrix);
          const plate = Math.abs(at.z) < .1 && Math.abs(at.y-rimHeight) < .05 && at.x < .4;
          // One end of the plate stays on the pin, the other in the board.
          // Everything else up there travels as one rigid piece.
          if (plate && at.x < rimHinge) assert.ok(move < 1e-6, 'bracket left the rim');
          else if (at.y > 2.5) assert.ok(Math.abs(delta.y-drop) < 1e-5, 'board came apart');
        }
      }
      // The iron still follows the exact pin and curve sampled by the wrist.
      for (const node of rims[side]) {
        const from = rest.get(node), now = array(node);
        for (let i = 0; i < now.length; i += 3) {
          const lever = rimHinge-from[i], lift = from[i+1]-rimHeight;
          assert.ok(Math.abs(now[i] - (rimHinge-lever*Math.cos(tilt)-lift*Math.sin(tilt))) < 1e-5);
          assert.ok(Math.abs(now[i+1] - (rimHeight-lever*Math.sin(tilt)+lift*Math.cos(tilt))) < 1e-5);
        }
      }
      const lip = rimPoint(side ? -10.5 : 10.5, 0, tilt);
      assert.ok(Number.isFinite(lip.x+lip.y));
      for (const node of nets[side]) {
        const from = rest.get(node), now = array(node);
        for (let i = 0; i < now.length; i += 3) {
          if (from[i+1] < 2.52) hem = Math.max(hem, Math.abs(now[i]-from[i]));
          // The lowered board must not pass through the cords.
          if (now[i+1] > 2.93 + drop) assert.ok(now[i] < .36, 'net crossed the board');
        }
      }
      for (const node of stand[1-side]) assert.deepEqual(array(node), rest.get(node));
    }
    assert.ok(reach > .147 && reach <= .1524, file + ' board travel ' + reach);
    assert.ok(hem > .05 && hem < .3, file + ' hem travel ' + hem);
    console.log(file, 'side', side, 'stand', reach.toFixed(3), 'm, hem', hem.toFixed(3), 'm');
    cam.goalHits[side] = undefined;
    update(cam);
    for (const node of all) assert.deepEqual(array(node), rest.get(node));
    const settled = versions();
    update(cam);
    assert.deepEqual(versions(), settled);
  }
}

// Crowd: silent for ordinary finishes, ordered near to far, gone with the hit.
for (const hit of [undefined, { age: .2, dunk: false }, { ...slam, age: .2 }, { ...slam, action: 44, age: .2 }])
  assert.equal(surgeStrength(hit), 0);
assert.ok(surgeStrength(power) < surgeStrength(poster) && surgeStrength(poster) < surgeStrength({ ...slam, action: 64 }));
assert.equal(surgeStrength({ ...poster, action:46, broken:true }),surgeStrength(special),'regular glass break gets the fullest crowd');
assert.equal(surgeStrength({ ...poster, dunk:false, broken:true }),0,'a miss cannot throw the crowd');
const { start, travel, jitter, length } = surgeTiming;
assert.ok(start + travel + jitter + length < 1.05);
const crowd = new CrowdSurge(), cam = { courtLen: 24, goalHits: [undefined, { ...poster, age: .2 }] };
const uniform = crowd.value;
crowd.update(cam);
assert.deepEqual(uniform.toArray(), [-10.5, 0, .2, .75]);
cam.goalHits[0] = { ...power, age: .1 };
crowd.update(cam);
assert.deepEqual(uniform.toArray(), [10.5, 0, .1, .5]);
cam.goalHits = [];
crowd.update(cam);
assert.equal(uniform.w, 0);
assert.equal(crowd.value, uniform);

// The seated figures live in another file. Fail here if its shader drifts.
const silhouettes = readFileSync(new URL('./fanSilhouettes.ts', import.meta.url), 'utf8');
assert.equal(typeof createSilhouettes, 'function');
assert.ok(silhouettes.includes('crowd.y - delay') && silhouettes.includes('vec3 transformed = feet.xyz'));
console.log('PASS shudder, rim contact, net recovery and crowd wave');
