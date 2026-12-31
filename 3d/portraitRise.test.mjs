// From Web: node --experimental-transform-types src/render/3d/portraitRise.test.mjs
// Checks the articulated drawing and evaluates its real seat selection.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { Texture, Vector2, Vector3 } from 'three';

const hooks = registerHooks({
  resolve: (id, ctx, next) => next(id.startsWith('.') && !/\.\w+$/.test(id) ? id + '.ts' : id, ctx),
  load: (url, ctx, next) => next(url, url.endsWith('.json') ? { ...ctx, importAttributes: { type: 'json' } } : ctx),
});
const { seatedArt, risenPieces, riseShader, canRise, risenPortraits, cell } = await import('./portraitRise.ts');
const { CrowdSurge } = await import('./crowdSurge.ts');
const { FanReactions } = await import('./fanReactions.ts');
const city = { ...(await import('./fanAtlas.json')).default, ...(await import('./venueAtlas.json')).default };
hooks.deregister();

assert.deepEqual(Object.keys(seatedArt).sort(), ['bleachers','curbside','stoop-seats']);
for (const standing of ['park-crowd','block-crowd','rally','press','lounge']) assert.ok(!canRise(standing));

const near = (a, b) => Math.abs(a-b) < 1e-9;
const length = (a, b) => Math.hypot(a[0]-b[0],a[1]-b[1]);
for (const sheet of Object.keys(seatedArt)) {
  assert.equal(seatedArt[sheet].length, city[sheet].boxes.length);
  for (let index = 0; index < 10; index++) for (let view = 0; view < 3; view++) {
    const name = [sheet,index,view].join(' ');
    const [l,,r] = city[sheet][['boxes','profile','rear'][view]][index];
    const pieces = risenPieces(sheet,index,view);
    assert.ok(pieces.length < 64, name);
    let head = 0, shoes = 0, chair = 0;
    for (const { layer, paint, corners } of pieces) {
      for (const { at, from } of corners) {
        assert.ok([...at.flat(),...from,layer].every(Number.isFinite), name);
        if (paint === 'art') assert.ok(from[0] >= -2 && from[0] <= r-l+2 && from[1] >= -2 && from[1] <= cell, name+' leaves its cell '+from);
      }
      if (paint === 'tube' || paint === 'pad') {
        chair++;
        for (const { at } of corners) assert.deepEqual(at[0], at[1], name+' chair moved');
      }
      // Faces, hands and shirts travel rigidly in both poses.
      if (layer === 4) {
        for (const pose of [0,1]) for (let i = 0; i < 4; i++) for (let j = 0; j < i; j++) {
          assert.ok(near(length(corners[i].at[pose],corners[j].at[pose]),length(corners[i].from,corners[j].from)), name+' stretched');
        }
        const lift = pose => corners[0].from[1]-corners[0].at[pose][1];
        assert.ok(lift(0) > 10 && lift(1) > lift(0)+10, name+' stays seated');
        head++;
      }
      if (paint === 'art' && corners.some(c => c.from[1] === cell)) {
        for (const { at, from } of corners) assert.ok(at.every(p => near(p[0],from[0]) && near(p[1],from[1])), name+' shoe moved');
        shoes++;
      }
    }
    assert.ok(head && shoes, name);
    assert.equal(chair > 0, sheet !== 'bleachers', name+' chair');
  }
}

// Run the shader's own selection at 60 Hz for all three kinds of cheer.
const body = riseShader.match(/float riseAmount\([^)]*\) \{([\s\S]*)\n\}/)[1].replaceAll('float ','let ');
const rise = new Function('cheer','response','seed',`
  const fract = x => x-Math.floor(x);
  const smoothstep = (a,b,x) => { const t=Math.max(0,Math.min(1,(x-a)/(b-a))); return t*t*(3-2*t); };
  ${body}`);
const seats = Array.from({length: 4000},(_,i) => 5.32*(i%80*.55-20) + 8.91*(i%7*.4) + 3.21*(-9-Math.floor(i/80)*.7));
function crowd(before, after, time, dunk = 0) {
  const fans = new FanReactions();
  const at = (t, score, slam) => ({ live: t/60, time, score, ot: 0,
    players: Array.from({length: 6},(_,j) => ({ team: j < 3 ? 0 : 1, dunks: j ? 0 : slam })) });
  fans.update(at(599,before,0));
  let peak = 0, everyone = 0;
  for (let t = 600; t <= 840; t++) {
    fans.update(at(t,after,dunk));
    const up = seats.filter(s => rise(fans.cheer,{x: fans.share, y: fans.selection},s) > .9).length/seats.length;
    peak = Math.max(peak,up);
    if (up === 1) everyone++;
  }
  assert.ok(seats.every(s => rise(fans.cheer,{x: fans.share, y: fans.selection},s) === 0), 'everyone sits down again');
  return { peak, everyone };
}
const three = crowd([0,0],[3,0],100);
assert.ok(three.peak > .17 && three.peak < .23, 'a fifth rise on a three, got '+three.peak);
const tie = crowd([3,6],[6,6],5), lead = crowd([5,6],[7,6],5);
assert.ok(tie.everyone >= 60 && lead.everyone >= 60, 'the whole house stands for a second or more');
assert.equal(crowd([0,0],[2,0],100,1).peak, 0, 'ordinary dunks keep the seated drawing');

// Nothing is submitted while the crowd is quiet.
const response = new Vector2();
const fan = { sheet: 'bleachers', index: 0, x: 0, y: 0, z: -10, yaw: 0, height: 1.3, shade: 1, flip: false };
const { mesh } = risenPortraits('bleachers',[fan,{...fan,x:1}],new Texture(),new Vector3(),response,new CrowdSurge(),() => true);
mesh.onBeforeRender();
assert.equal(mesh.geometry.instanceCount, 0);
response.x = .2;
mesh.onBeforeRender();
assert.equal(mesh.geometry.instanceCount, 2);
console.log('PASS risen portraits', { three: three.peak, tieTicks: tie.everyone, leadTicks: lead.everyone });
