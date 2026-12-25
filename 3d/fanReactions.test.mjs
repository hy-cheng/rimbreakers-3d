// From Web, run node src/render/3d/fanReactions.test.mjs with Node 24.
import assert from 'node:assert/strict';
import createSim from '../../../public/sim/rimbreakers_sim.mjs';
import { applyStartingStamina } from '../../stamina.mjs';
import { FanReactions } from './fanReactions.ts';

const pose = r => [r.tick, r.event, r.cheer, r.disappointment];
const sim = await createSim();
assert.equal(sim._sim_init(), 1);
assert.equal(sim._sim_start(0, 2, 300, 1, 3, 0), 1);
applyStartingStamina(sim, 6);

// Same 3v3 snapshot fields as WasmSimClient.readState(). The "made" flag
// can already be true on takeoff, including on the later blocked attempt.
const base = sim._sim_get_state_ptr() >>> 2;
function snapshot() {
  const i = sim.HEAP32, f = sim.HEAPF32;
  return {
    phase: i[base], score: [i[base+3], i[base+4]], team: i[base+5],
    paused: !!i[base+10], made: !!i[base+11], time: f[base+20], live: f[base+22],
    players: Array.from({length: 6}, (_, j) => ({
      team: j < 3 ? 0 : 1, dunks: f[base+36+28*j+27],
    })),
  };
}

const all = new FanReactions(), sparse = new FanReactions();
const windows = [];
let previous = 0, previousScore = 0;
const scores = [];
for (let frame = 0; frame <= 2050; frame++) {
  if (frame) sim._sim_step_raw(0,0,0,0,0,-1,1,0,0,0,0,0,0,0,3,1/60);
  const s = snapshot();
  const total = s.score[0] + s.score[1];
  if (total > previousScore) {
    scores.push([frame, ...s.score, s.team]);
    previousScore = total;
  }
  const sample = frame % 10 === 0;
  assert.equal(all.update(s), sample, 'cadence at frame ' + frame);
  assert.equal(all.update(s), false, 'duplicate frame');
  assert.equal(all.tick, Math.floor(frame / 10));
  if (sample) {
    assert.equal(sparse.update(s), true);
    assert.deepEqual(pose(sparse), pose(all));
  }
  if (all.cheer && !previous) windows.push([frame, null, all.event, 0]);
  if (all.cheer) windows.at(-1)[3] = Math.max(windows.at(-1)[3], all.cheer);
  if (!all.cheer && previous) windows.at(-1)[1] = frame;
  previous = all.cheer;
  if (frame === 1000) assert.ok(all.disappointment > 0 && !all.cheer);
  if (frame === 1360) {
    const held = pose(all);
    sim._sim_set_paused(1);
    assert.equal(snapshot().paused, true);
    assert.equal(all.update(snapshot()), false);
    assert.deepEqual(pose(all), held);
    sim._sim_set_paused(0);
  }
  if (frame === 1740) assert.ok(s.phase === 5 && s.made && !all.cheer);
  if (frame === 1759) assert.ok(s.phase === 6 && all.event === 1 && !all.cheer);
}
assert.deepEqual(scores, [[902,0,3,0], [1312,2,3,1], [1894,2,5,0]]);
assert.deepEqual(windows, [[1320,1440,1,1], [1900,2020,2,.54]]);
console.log('PASS 3v3 seed 2, frame-by-frame and 6 Hz, home and away cheer windows', windows);

// Joining, skipping old scores, rewinding, and starting another game all
// establish fresh baselines. A repeat of the play uses the same event seed.
const r = new FanReactions();
function state(live, home, away, homeDunks, awayDunks) {
  return {live, time: 300-live, score: [home,away],
    players: Array.from({length: 6}, (_, j) => ({
      team: j < 3 ? 0 : 1, dunks: j === 1 ? homeDunks : j === 4 ? awayDunks : 0,
    }))};
}
const past = state(5, 4, 6, 1, 2);
r.update(past);
const initial = pose(r);
assert.ok(r.cheer === 0 && r.disappointment > 0 && r.event === 3);
r.update(state(20, 6, 8, 2, 3));
assert.ok(r.cheer === 0 && r.event === 5);
r.update(past);
assert.deepEqual(pose(r), initial);
const tie = state(5 + 1/6, 6, 6, 2, 2);
r.update(tie);
const replay = pose(r);
assert.ok(r.cheer > 0 && r.disappointment < initial[3] && r.disappointment > 0);
r.update(past);
r.update(tie);
assert.deepEqual(pose(r), replay);
r.update({...tie, live: 8});
assert.deepEqual(pose(r), [48,4,0,0]);
r.update(state(0, 0, 0, 0, 0));
assert.deepEqual(pose(r), [0,0,0,0]);
const quiet = {live: 0, time: 300, score: [0,0], get players() { assert.fail('idle stat scan'); }};
for (let frame = 1; frame <= 60; frame++) {
  quiet.live = frame/60;
  assert.equal(r.update(quiet), frame % 10 === 0);
}
assert.deepEqual(pose(r), [6,0,0,0]);

// The final score can arrive after the live clock has frozen at the horn.
r.update(state(300, 2, 2, 0, 0));
const final = state(300, 4, 2, 1, 0);
assert.equal(r.update(final), true);
assert.deepEqual(pose(r), [1800,1,1,0]);
assert.equal(r.update(final), false);
console.log('PASS replay, restart, score recovery, catch-up and buzzer dunk');
