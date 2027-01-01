// Run from Web with Node 24 using node src/render/3d/crowdSurge.test.mjs.
// Evaluates the scalar lines of the real shader at 60 Hz. No GPU needed.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks, stripTypeScriptTypes } from 'node:module';

const hooks = registerHooks({
  resolve: (id, ctx, next) => next(id.startsWith('.') && !/\.\w+$/.test(id) ? id + '.ts' : id, ctx),
  load(url, ctx, next) {
    if (!url.endsWith('.ts')) return next(url, ctx);
    return { format: 'module', shortCircuit: true,
      source: stripTypeScriptTypes(readFileSync(new URL(url), 'utf8'), { mode: 'transform' }) };
  },
});
const { CrowdSurge, surgeTiming } = await import('./crowdSurge.ts');
hooks.deregister();

const material = { onBeforeCompile() {}, customProgramCacheKey: () => '' };
new CrowdSurge().attach(material, 'position', 'corner.y', 'seed');
const shader = { uniforms: {}, vertexShader: '#include <project_vertex>' };
material.onBeforeCompile(shader);
const glsl = shader.vertexShader;
const pick = (pattern) => {
  const found = glsl.match(pattern);
  assert.ok(found, 'shader drifted: ' + pattern);
  return found[1];
};
const lib = `const {sin,min,max} = Math, clamp=(x,a,b)=>min(b,max(a,x)), mix=(a,b,t)=>a+(b-a)*t,
  smoothstep=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
  const surgeClose = reach => ${pick(/float surgeClose\(float reach\) \{ return (.*?); \}/)};`;
// Vertical move per metre of height at full strength, for a floor seat.
const lift = new Function('reach', 'seconds', 'seed', `${lib}
  const surge = {z:seconds}, away = reach, tall = 1, strength = 1;
  const span = ${pick(/float span = (.*?);/)};
  const age = ${pick(/return (\(surge\.z.*?) \/ span;/)} / span;
  const u = clamp(age,0,1), close = surgeClose(reach);
  const power = ${pick(/float power = (.*?);/).replace('surge.w', 'strength')};
  const recoil = ${pick(/float recoil = (.*?);/)};
  let rise = ${pick(/float rise = (.*?);/)};
  rise = ${pick(/\n  rise = (.*?);/)};
  const dip = ${pick(/float dip = (.*?);/)};
  return {age, y: ${pick(/vec3\(back\.x,(.*?),back\.y\)/)}};`);

const { start, perMetre, travel, jitter, length } = surgeTiming;
for (let reach = 0; reach <= 60; reach += .25) for (const seed of [0, 1]) {
  assert.ok(lift(reach, 1.05, seed).age >= 1, 'still moving when the hit expires at ' + reach + ' m');
  assert.ok(Math.abs(lift(reach, 1.05, seed).y) < 1e-4);
}
// From 14 m out the wave is exactly the old one.
for (let tick = 0; tick < 63; tick++) {
  const age = (tick/60 - start - Math.min(travel, 20*perMetre) - jitter*.5) / length;
  assert.ok(Math.abs(lift(20, tick/60, .5).age - age) < 1e-9);
}
// Near seats dip, then rise, then settle, with no jump between ticks.
for (const reach of [2, 4, 6]) {
  const y = Array.from({ length: 64 }, (_, tick) => lift(reach, tick/60, .5).y);
  const low = y.indexOf(Math.min(...y)), high = y.indexOf(Math.max(...y));
  assert.ok(y[low] < -.07 && y[low] > -.11, 'dip ' + y[low]);
  assert.ok(y[high] > .13 && y[high] <= .15, 'rise ' + y[high]);
  assert.ok(high - low >= 12, 'beats run together');
  for (let i = 1; i < y.length; i++) assert.ok(Math.abs(y[i]-y[i-1]) < .04, 'jump at tick ' + i);
  console.log(reach + ' m: dip', y[low].toFixed(3), 'tick', low, 'rise', y[high].toFixed(3), 'tick', high);
}
console.log('PASS near crowd flinch, rise and settle');
