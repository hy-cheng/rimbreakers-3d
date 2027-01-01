// Run from Web with Node 24 using node src/render/3d/pressureWave.test.mjs.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks, stripTypeScriptTypes } from 'node:module';
import { PerspectiveCamera, Scene, Vector3 } from 'three';

let mobile = false;
globalThis.pressureBudget = () => mobile;
const hooks = registerHooks({
  resolve(id, ctx, next) {
    if (id === '../abilities') return { url: 'stub:abilities', shortCircuit: true };
    if (id === '../mobileBudget') return { url: 'stub:budget', shortCircuit: true };
    return next(id === '../../sim/types' || id === './takeoffDust' ? id + '.ts' : id, ctx);
  },
  load(url, ctx, next) {
    const module = source => ({ format: 'module', shortCircuit: true, source });
    if (url === 'stub:abilities') return module('export const orbitalShot = s => !!s.orbital;');
    if (url === 'stub:budget') return module('export const mobileBudget = () => globalThis.pressureBudget();');
    if (url.endsWith('/sim/types.ts') || url.endsWith('/takeoffWave.ts') || url.endsWith('/takeoffDust.ts'))
      return module(stripTypeScriptTypes(readFileSync(new URL(url), 'utf8'), { mode: 'transform' }));
    return next(url, ctx);
  },
});
const { TakeoffWave } = await import('./takeoffWave.ts');
const { PlayPhase: P } = await import('../../sim/types.ts');
hooks.deregister();

const tick = 1 / 60;
const state = (live, more = {}) => ({
  live, phase: P.Dunk, owner: 0, ballZ: 1, players: [{ index: 0, x: 9, y: 1, z: 0 }], ...more,
});
const moment = (more = {}) => ({
  dunk: true, reduced: false, strength: 1, launchAge: -1, hitAge: -1,
  launch: new Vector3(9, 0, 1), rim: new Vector3(12.5, 3.05, 0), ...more,
});
const parts = wave => ({ launch: wave.mesh.children[0], slam: wave.mesh.children[1] });
const values = mesh => Object.fromEntries(['radius', 'width', 'bend', 'quiet']
  .map(key => [key, mesh.material.uniforms[key].value]));

{ // Idle, windup, launch, miss and make.
  const wave = new TakeoffWave(), { launch, slam } = parts(wave);
  const shown = () => [launch.visible, slam.visible];
  wave.update();
  assert.deepEqual(shown(), [false, false]);
  wave.update(state(1), moment());
  assert.deepEqual(shown(), [false, false], 'a windup is quiet');
  wave.update(state(1 + tick), moment({ launchAge: 0 }));
  assert.deepEqual(shown(), [true, false]);
  assert.deepEqual([launch.position.x, launch.position.z], [9, 1]);
  wave.update(state(1 + 2 * tick), moment({ launchAge: 40 }));
  assert.deepEqual(shown(), [false, false], 'a miss leaves the rim alone');
  wave.update(state(1 + 3 * tick, {courtLen:28, courtWid:15}), moment({ launchAge: 10, hitAge: 0 }));
  for (const front of [launch, slam]) {
    assert.deepEqual(front.material.uniforms.floorHalf.value.toArray(), [14,7.5], 'both lenses respect the court lines');
    assert.equal(front.material.uniforms.basket.value,12.5,'the two fronts share the hardware mask');
  }
  assert.deepEqual(shown(), [true, true], 'a quick finish overlaps without a pop');
  assert.ok(values(slam).bend > 0, 'the slam answers on the tick of the make');
  assert.deepEqual(slam.position.toArray(), [12.5, 3.05, 0]);
  wave.update(state(1 + 4 * tick), moment({ dunk: false, launchAge: 3, hitAge: 3 }));
  assert.deepEqual(shown(), [false, false], 'only dunks strike the rim');
}

{ // Every tick is a pure function of the clock, and mirrored ends match.
  const wave = new TakeoffWave(), { launch, slam } = parts(wave);
  let radius = 0, height = -1, shown = 0, last;
  for (let age = 0; age < 40; age++) {
    const s = state(2 + age * tick);
    wave.update(s, moment({ launchAge: age, hitAge: age }));
    if (launch.visible) {
      assert.ok(launch.position.y > height, 'the takeoff front rises');
      height = launch.position.y;
    }
    if (!slam.visible) continue;
    shown++;
    last = values(slam);
    assert.ok(last.radius > radius, 'the front expands');
    radius = last.radius;
    assert.ok(last.radius + 2.4 * last.width <= slam.scale.x + 1e-9, 'the bent air stays inside its mesh');
    assert.ok(last.quiet > .235, 'the iron stays still');
    wave.update({ ...s, paused: true }, moment({ launchAge: age, hitAge: age }));
    assert.deepEqual(values(slam), last, 'a repeated paint holds still');
    const far = new TakeoffWave();
    far.update(s, moment({ hitAge: age, rim: new Vector3(-12.5, 3.05, 0) }));
    assert.deepEqual(values(parts(far).slam), last);
    assert.equal(parts(far).slam.position.x, -12.5);
  }
  assert.ok(shown >= 22 && shown <= 27, 'about .4 seconds');
  assert.ok(last.bend < .02, 'the front fades out before it leaves');
}

{ // Tiers and reduced motion.
  const at = (more, age = 5) => {
    const wave = new TakeoffWave();
    wave.update(state(1), moment({ hitAge: age, launchAge: age, ...more }));
    return { slam: values(parts(wave).slam), launch: values(parts(wave).launch) };
  };
  const bends = [.3, .5, .75, 1].map(strength => at({ strength }).slam.bend);
  for (let i = 1; i < bends.length; i++) assert.ok(bends[i] > bends[i - 1]);
  assert.ok(at({}).launch.bend < at({}).slam.bend, 'takeoff is lighter than the slam');
  assert.ok(at({ reduced: true }).slam.bend < .5 * at({}).slam.bend);
  const travel = reduced => at({ reduced }, 25).slam.radius - at({ reduced }, 0).slam.radius;
  assert.ok(travel(true) < .2 * travel(false));
}

{ // The board breaks on contact. The push still belongs to the original jumper.
  for (const team of [0, 1]) for (const reduced of [false, true]) {
    const top = new TakeoffWave(), glass = new TakeoffWave(), intact = new TakeoffWave();
    for (let t = -3; t <= 27; t++) {
      const now = 3+t*tick, remaining = 1.8-t*tick;
      const hit = moment({team,reduced,hitAge:t,launchAge:t+4,strength:.75});
      top.update(state(now),{...hit,strength:1});
      glass.update(state(now,{boardBreak:t<0?undefined:{side:team,remaining}}),hit);
      intact.update(state(now,{boardBreak:{side:1-team,remaining}}),hit);
      assert.deepEqual(values(parts(glass).launch),values(parts(intact).launch));
      const a = parts(glass).slam, b = parts(top).slam;
      assert.equal(a.visible,t>=0&&t<26);
      if(a.visible)assert.deepEqual(values(a),values(b));
      if(t===6)assert.ok(values(a).bend>values(parts(intact).slam).bend);
    }
  }
}

for (const live of [3, 9]) { // Seeks back and forward.
  const wave = new TakeoffWave(), { launch, slam } = parts(wave), old = moment({ launchAge: 9, hitAge: 2 });
  wave.update(state(6), old);
  assert.ok(slam.visible);
  for (let i = 0; i < 2; i++) {
    wave.update(state(live), old);
    assert.ok(!slam.visible && !launch.visible, 'the old moment does not follow a seek');
  }
  wave.update(state(live + tick), moment({ hitAge: 1 }));
  assert.ok(slam.visible, 'a new moment plays after the seek');
  wave.reset();
  assert.ok(!slam.visible);
}

{ // Older snapshots and orbital threes.
  const wave = new TakeoffWave(), { launch, slam } = parts(wave);
  const play = (elapsed, more) => state(4 + elapsed, { playElapsed: elapsed, dunkTakeoff: .2, ...more });
  wave.update(play(.19));
  assert.ok(!launch.visible);
  wave.update(play(.22));
  assert.ok(launch.visible && !slam.visible);
  const first = values(launch);
  wave.update(play(.22));
  assert.deepEqual(values(launch), first);
  for (let t = .22; t < .8; t += tick) wave.update(play(t));
  assert.ok(!launch.visible, 'one front per jump');

  const late = new TakeoffWave();
  late.update(play(.5));
  assert.ok(!parts(late).launch.visible, 'joining in midair is not a takeoff');

  const orbital = new TakeoffWave(), shot = parts(orbital).launch;
  const three = (live, ballZ) => state(live, { phase: P.Shot, orbital: true, playElapsed: live - 5, ballZ });
  orbital.update(three(5, 2));
  assert.ok(!shot.visible);
  orbital.update(three(5.1, 2.3));
  assert.ok(shot.visible, 'an orbital three keeps its takeoff');
  const jumper = new TakeoffWave();
  jumper.update(state(5, { phase: P.Shot, ballZ: 3 }));
  assert.ok(!parts(jumper).launch.visible);
}

{ // Captures are bounded, inside the canvas and reused.
  const wave = new TakeoffWave(), { slam } = parts(wave);
  const copies = [];
  const canvas = (width, height) => ({ domElement: { width, height },
    copyFramebufferToTexture: (texture, at) => copies.push({ texture, x: at.x, y: at.y, w: texture.image.width, h: texture.image.height }) });
  const camera = new PerspectiveCamera(45, 16 / 9, 5, 240);
  const paint = (renderer, x) => {
    camera.aspect = renderer.domElement.width / renderer.domElement.height;
    camera.updateProjectionMatrix();
    camera.position.set(x, 4, 0);
    camera.lookAt(20, 2, 3);
    camera.updateMatrixWorld();
    slam.onBeforeRender(renderer, null, camera);
    return copies.at(-1);
  };
  wave.update(state(1), moment({ hitAge: 4 }));
  assert.equal(copies.length, 0, 'updating does no GPU work');
  const desktop = canvas(3840, 2160);
  const a = paint(desktop, 2), b = paint(desktop, 1.9);
  assert.equal(a.texture, b.texture);
  for (const [w, h, limit, phone] of [[3840, 2160, 1536, false], [430, 932, 512, true], [932, 430, 512, true]]) {
    mobile = phone;
    wave.reset();
    wave.update(state(1), moment({ hitAge: 4 }));
    for (const x of [-10, 0, 5]) {
      const c = paint(canvas(w, h), x);
      assert.ok(c.w <= limit && c.h <= limit);
      assert.ok(c.x >= 0 && c.y >= 0 && c.x + c.w <= w && c.y + c.h <= h);
    }
  }
  let freed = 0;
  copies.at(-1).texture.addEventListener('dispose', () => freed++);
  wave.reset();
  assert.equal(freed, 1);
  mobile = false;
  assert.equal(slam.material.uniforms.scenery.value, null);
  assert.ok(slam.material.depthTest && !slam.material.depthWrite && !slam.material.toneMapped);
}

{ // A pressure front is tied to one shoe. No guessed prints on late joins.
  for (const [name,kind,dunk,strength,force] of [
    ['Orbital Three','ultimate',false,1,.85], ['High Arc','ultimate',false,1,.75],
    ['Dunk of Death','death',true,1,1], ['Power_Drop_Step','dunk',true,.5,.5],
    ['Dunk_Tomahawk','dunk',true,.30,.30], ['Fade to Black','ultimate',false,1,0],
    ['Between the Legs Stepback','stepback',false,1,0], ['Layup','layup',false,.15,0],
  ]) {
    const wave = new TakeoffWave(), {launch, slam} = parts(wave);
    const arena = new Scene();
    arena.add(wave.mesh);
    arena.updateMatrixWorld(true);
    arena.matrixWorldAutoUpdate=false;
    const dust = wave.mesh.getObjectByName('Takeoff dust');
    assert.ok(dust.material.depthTest && !dust.material.depthWrite && dust.material.transparent);
    const init = {name,kind,dunk,strength,launch:new Vector3(-6.185,0,-2.513)};
    const ans = state(4,{phase:dunk?P.Dunk:P.Shot,orbital:name==='Orbital Three',ballZ:2.5});
    wave.update(ans,moment(init));
    assert.ok(!dust.visible && !launch.visible,'no sole was seen yet');
    for(let i=0;i<=32;i++){
      const s={...ans,live:4+i*tick},m=moment({...init,launchAge:i,hitAge:i-16});
      wave.update(s,m);
      assert.equal(dust.visible,!!force && i<30,name);
      assert.equal(launch.visible,!!force && i<22,name);
      assert.equal(slam.visible,dunk && i>=16,name);
      if(!dust.visible)continue;
      const uniforms=dust.material.uniforms;
      // The installed venue stops updating world matrices after loading.
      // Check where the GPU really draws the plume, including the first tick.
      assert.deepEqual(dust.matrixWorld.elements.slice(12,15),init.launch.toArray());
      if(launch.visible)assert.deepEqual(launch.matrixWorld.elements.slice(12,15),launch.position.toArray());
      assert.equal(uniforms.age.value,i);
      assert.equal(uniforms.force.value,force);
      wave.update({...s,paused:true},m);
      assert.equal(uniforms.age.value,i);
    }
    wave.update({...ans,live:4+33*tick},moment({...init,launchAge:1,reduced:true}));
    assert.ok(!dust.visible);
    wave.reset();
    const stale=moment({...init,launchAge:8});
    wave.update(ans,stale);
    assert.equal(dust.visible,!!force);
    wave.update({...ans,live:1},stale);
    assert.ok(!dust.visible && !launch.visible);
    wave.reset();
    assert.ok(!dust.visible && !slam.visible);
  }
}
{ // A camera may open during the tell. Still follow the NEW cast through launch.
  const wave = new TakeoffWave(), dust = wave.mesh.getObjectByName('Takeoff dust');
  wave.update(state(60), moment({ launchAge: 5 }));
  const fresh = moment({ name:'Orbital Three', kind:'ultimate', dunk:false });
  wave.update(state(3,{phase:P.Tell}),fresh);
  assert.ok(!dust.visible);
  fresh.launchAge = 0;
  wave.update(state(3+tick,{phase:P.Shot,orbital:true}),fresh);
  assert.ok(dust.visible && parts(wave).launch.visible);
  assert.deepEqual(dust.matrixWorld.elements.slice(12,15),fresh.launch.toArray());
}
{ // Disabled or idle fronts do not add an extra render or reflection pass.
  const wave = new TakeoffWave(), {launch,slam} = parts(wave);
  for(const front of [launch,slam]){
    assert.doesNotMatch(front.material.fragmentShader,/reflected|mirror|momentGlow/);
    assert.match(front.material.fragmentShader,/fresnel/);
  }
  const desktop = wave.mesh.getObjectByName('Takeoff dust');
  mobile=true;
  const phone = new TakeoffWave().mesh.getObjectByName('Takeoff dust');
  assert.ok(phone.geometry.instanceCount < desktop.geometry.instanceCount);
  mobile=false;
}
{ // Gear takeoffs reuse the signature front without touching the rim.
  const front = (age, more = {}) => ({ slot: 4, at: new Vector3(3, 0, 2), age, reduced: false, ...more });
  const gear = (live, ...fronts) => ({ live, fronts });
  const extra = wave => ({ lens: wave.mesh.getObjectByName('Gear pressure lens'), dust: wave.mesh.getObjectByName('Gear takeoff dust') });
  const lenses = wave => wave.mesh.children.filter(m => m.visible && /lens/.test(m.name)).length;
  const dusts = wave => wave.mesh.children.filter(m => m.visible && /dust/.test(m.name)).length;
  const run = state(4, { phase: P.Carry });
  const wave = new TakeoffWave();
  wave.update(run, undefined, undefined);
  wave.update(run, undefined, gear(4));
  assert.equal(wave.mesh.children.length, 3, 'games without the gear build nothing');
  for (let age = 0; age < 32; age++) for (const reduced of [false, true]) {
    const s = state(4 + age * tick, { phase: P.Carry }), sign = new TakeoffWave(), own = new TakeoffWave();
    sign.update(s, moment({ launch: new Vector3(3, 0, 2), launchAge: age, reduced }));
    own.update(s, undefined, gear(s.live, front(age, { reduced })));
    const a = parts(sign).launch, b = extra(own).lens, dust = sign.mesh.getObjectByName('Takeoff dust');
    assert.equal(b.visible, a.visible);
    assert.equal(extra(own).dust.visible, dust.visible);
    if (a.visible) {
      assert.deepEqual(values(b), values(a), 'the same lens at signature strength');
      assert.deepEqual(b.matrixWorld.elements, a.matrixWorld.elements);
      for (const k of ['floorHalf', 'basket']) assert.deepEqual(b.material.uniforms[k].value, a.material.uniforms[k].value);
    }
    if (dust.visible) assert.deepEqual(extra(own).dust.material.uniforms, dust.material.uniforms);
    assert.ok(!parts(own).slam.visible && !parts(own).launch.visible);
  }
  // One front on any shared jump, whichever clock saw it first.
  for (const [mine, theirs] of [[0, -1], [3, 0], [3, 3], [2, 5]]) {
    const both = new TakeoffWave(), s = state(5);
    const m = moment({ owner: 4, strength: .3, launchAge: theirs, hitAge: 2 });
    both.update(s, m, gear(5, front(mine)));
    assert.equal(lenses(both), 2, 'one takeoff and the warranted slam');
    assert.equal(dusts(both), 1);
    const plain = new TakeoffWave();
    plain.update(s, m);
    assert.deepEqual(values(parts(both).slam), values(parts(plain).slam), 'the rim keeps its own strength');
    if (theirs >= 0) {
      const full = new TakeoffWave();
      full.update(s, moment({ launchAge: Math.max(mine, theirs) }));
      assert.deepEqual(values(parts(both).launch), values(parts(full).launch));
    }
  }
  // A teammate, or the same player's next jump, keeps a separate front.
  for (const [owner, launchAge] of [[3, 4], [4, 20]]) {
    const two = new TakeoffWave();
    two.update(state(5), moment({ owner, launchAge }), gear(5, front(3)));
    assert.equal(lenses(two), 2);
  }
  // Legacy dunks without a cast clock do not double either.
  const legacy = new TakeoffWave();
  legacy.update(state(4.22, { playElapsed: .22, dunkTakeoff: .2 }), undefined, gear(4.22, front(1, { slot: 0 })));
  assert.equal(lenses(legacy), 1);
  const three = new TakeoffWave(), trio = [3, 4, 5].map(slot => front(slot, { slot }));
  for (let i = 0; i < 2; i++) three.update(run, undefined, gear(4, ...trio));
  assert.equal(lenses(three), 3);
  assert.equal(three.mesh.children.length, 9, 'the extra fronts are reused');
  three.update(state(2), undefined, gear(4, ...trio));
  assert.equal(lenses(three), 0, 'a view from before a seek is ignored');
  three.update(run, undefined, gear(4, ...trio));
  three.reset();
  assert.equal(lenses(three) + dusts(three), 0);
}
console.log('Pressure wave checks passed');
