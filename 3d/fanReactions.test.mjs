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
const play = sim._sim_get_playback_ptr() >>> 2;
function snapshot() {
  const i = sim.HEAP32, f = sim.HEAPF32;
  return {
    playElapsed:f[play],playDuration:f[play+1],perfect:!!i[base+17],blocked:!!i[base+13],rimHit:!!i[base+12],
    phase: i[base], score: [i[base+3], i[base+4]], team: i[base+5],
    paused: !!i[base+10], made: !!i[base+11], time: f[base+20], live: f[base+22],
    players: Array.from({length: 6}, (_, j) => ({
      team: j < 3 ? 0 : 1, dunks: f[base+36+28*j+27],
    })),
  };
}

// Preserve the original made-on-takeoff, block and two dunk windows as
// explicit inputs. AI changes can move or remove those plays in seed 2.
function fixture(frame) {
  const home = frame >= 1312 ? 2 : 0;
  const away = frame >= 1894 ? 5 : frame >= 902 ? 3 : 0;
  const s = state(frame / 60, home, away, home / 2, Number(away === 5));
  if (frame >= 1740 && frame < 1759) Object.assign(s, {phase: 5, made: true});
  if (frame === 1759) Object.assign(s, {phase: 6, blocked: true});
  return s;
}

function checkRun(frames, at, inspect) {
  const all = new FanReactions();
  let score = [0,0];
  const windows = [];
  let previous = 0;
  for (let frame = 0; frame <= frames; frame++) {
    const s = at(frame);
    const sample = frame % 10 === 0 || s.score.some((v,i) => v !== score[i]);
    score = s.score;
    const transitioning = all.share > 0;
    const previousCheer = all.cheer;
    const painted=all.update(s);
    assert.equal(painted, sample || transitioning || (!previousCheer && all.cheer>0), 'cadence at frame ' + frame);
    assert.equal(all.update(s), false, 'duplicate frame');
    assert.equal(all.tick, Math.floor(frame / 10));
    if (sample) {
      const dunks = s.players.reduce((total, p) => total + p.dunks, 0);
      assert.equal(all.event, dunks, 'only credited dunks change the dunk seed');
    }
    if (all.cheer && !previous) windows.push([frame, null, all.event, 0]);
    if (all.cheer) windows.at(-1)[3] = Math.max(windows.at(-1)[3], all.cheer);
    if (!all.cheer && previous) windows.at(-1)[1] = frame;
    previous = all.cheer;
    inspect(frame, s, all);
  }
  return windows;
}
const historical = checkRun(2050, fixture, (frame, s, all) => {
  if (frame === 1000) assert.ok(all.disappointment > 0 && !all.cheer);
  if (frame === 1740) assert.ok(s.phase === 5 && s.made && !all.cheer);
  if (frame === 1759) assert.ok(s.phase === 6 && all.event === 1 && !all.cheer);
});
assert.deepEqual(historical, [[902,992,0,.3], [1312,1430,1,1], [1894,2010,2,.54]]);

// Also run the installed simulation. Derive the expected side and start
// tick from the scorer's stats, independent of the crowd's update cadence.
const frames = 290 * 60;
const expected = [];
const credited = Array(6).fill(0);
let lastScore = [0, 0], baskets = 0, prior;
const windows = checkRun(frames, frame => {
  if (frame) sim._sim_step_raw(0,0,0,0,0,-1,1,0,0,0,0,0,0,0,3,1/60);
  return snapshot();
}, (frame, s, all) => {
  if (frame === 1360) {
    const held = pose(all);
    sim._sim_set_paused(1);
    assert.equal(snapshot().paused, true);
    assert.equal(all.update(snapshot()), false);
    assert.deepEqual(pose(all), held);
    sim._sim_set_paused(0);
  }
  if (s.score.some((value, side) => value > lastScore[side])) baskets++;
  for (const [i,p] of s.players.entries()) {
    if (p.dunks === credited[i]) continue;
    assert.equal(p.dunks, credited[i] + 1);
    credited[i] = p.dunks;
    assert.ok(s.score[p.team] > lastScore[p.team]);
  }
  const side=s.score.findIndex((value,i)=>value>lastScore[i]);
  if(side>=0){
    const baseline=lastScore[side]-lastScore[1-side];
    const late=s.time<=10 && baseline<=0 && s.score[side]>=s.score[1-side];
    const basket=s.score[side]-lastScore[side];
    const total=credited.reduce((a,b)=>a+b,0);
    const slam=total>(expected.at(-1)?.[2]??0);
    if(late||slam||basket===3){
      // Independently check both iron contacts, a clean swish, and a slam.
      const delay=prior.phase===5?3:prior.phase!==4?0:prior.perfect?4:prior.playDuration>.8?18:17;
      const start=frame+delay;
      const end=late?start+180:slam?Math.ceil((start+120)/10)*10:start+90;
      const strength=late?1:slam?(side===0?1:.54):.30;
      expected.push([start,end<=frames?end:null,total,strength]);
    }
  }
  prior=s;
  lastScore = s.score;
});
assert.ok(baskets > 0 && expected.length > 0, 'need a real dunk and scoreboard update');
assert.deepEqual(windows, expected);
console.log('PASS 3v3 seed 2, every score and reaction at 60 Hz', windows);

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
assert.deepEqual(pose(r), [1800,1,.24,0]);
assert.equal(r.update(final), false);
console.log('PASS replay, restart, score recovery, catch-up and buzzer dunk');

// Ordinary threes pick a scattered fifth of the seats. A tie or lead
// change with ten seconds left brings up the entire house, at either end.
function basket(before,after,seconds=120,ot=0,nextOT=ot){
  const fans=new FanReactions();
  const sample=(scores,t,time,period)=>({...state(t/60,...scores,0,0),time,ot:period});
  fans.update(sample(before,0,seconds+1/60,ot));
  const predicted={...sample(before,1,seconds,ot),made:true};
  fans.update(predicted);
  assert.equal(fans.cheer,0);
  const scored=sample(after,2,nextOT===ot?seconds:60,nextOT);
  fans.update(scored);
  assert.equal(fans.update(scored),false);
  const seed=fans.selection;
  for(let t=3;t<=36;t++)fans.update({...scored,live:t/60});
  assert.equal(fans.selection,seed);
  return fans;
}
for(const reverse of [false,true]){
  const pair=(a,b)=>reverse?[b,a]:[a,b];
  const regular=basket(pair(7,9),pair(10,9),10+1/60);
  assert.equal(regular.share,.2);
  assert.equal(regular.cheer,.3);
  assert.equal(basket(pair(9,7),pair(12,7),2).share,.2,'lead extended');
  assert.equal(basket(pair(4,7),pair(6,7),2).cheer,0,'still behind');
  assert.equal(basket(pair(4,6),pair(6,6),10).share,1,'exact threshold, tied');
  assert.equal(basket(pair(5,6),pair(7,6),10).share,1,'new leader');
  assert.equal(basket(pair(6,6),pair(8,6),.25).cheer,1,'break a tie');
  assert.equal(basket(pair(3,6),pair(6,6),0,0,1).share,1,'overtime clock already reset');
  assert.equal(basket(pair(9,10),pair(12,10),1,2).share,1,'double overtime');
  assert.equal(basket(pair(9,12),pair(12,12),48,1).share,.2,'early overtime');
  assert.equal(basket(pair(3,3),pair(5,3),22).cheer,0,'ordinary two');
  assert.equal(basket(pair(3,3),pair(3,3),1).cheer,0,'miss');
}
// A score cannot shorten its rise by arriving late in an idle beat.
function onset(tick) {
  const fans=new FanReactions();
  fans.update(state((tick-1)/60,7,8,0,0));
  const result=[];
  for(let i=0;i<=180;i++){
    const s={...state((tick+i)/60,9,8,0,0),time:8-i/60};
    fans.update(s);
    assert.equal(fans.update(s),false);
    result.push(fans.cheer);
  }
  return result;
}
const rise=onset(100);
assert.deepEqual(rise,onset(109));
assert.ok(rise[0] > 0 && rise[3] < .47 && rise[20] === 1 && rise[180] === 0);
for (const tie of [false,true]) {
  const held=new FanReactions();
  held.update(state(300,4,6,0,0));
  const freeze={...state(300,tie?6:7,6,0,0),time:0,phase:7};
  for(let t=0;t<=180;t++){
    const s={...freeze,finishAge:t/60};
    held.update(s);
    assert.equal(held.update(s),false);
    assert.equal(held.cheer,rise[t],'a frozen clock gets one cheer at the horn');
    if(t<90)assert.equal(held.share,1);
  }
  assert.equal(held.share,0);
  held.update({...freeze,phase:0,ot:1,time:60,live:300+1/60});
  assert.equal(held.cheer,0,'no second reaction after the break');
}
const early=new FanReactions();
early.update(state(295,4,6,0,0));
early.update(state(295+1/60,7,6,0,0));
assert.equal(early.share,1);
early.update({...state(300,7,6,0,0),finishAge:0});
assert.equal(early.cheer,0,'the horn does not replay a pre-horn lead change');
const awayBreak=new FanReactions();
awayBreak.update(state(1,0,0,0,0));
for (let t=61;t<=90;t++) awayBreak.update({...state(t/60,0,2,0,1),boardBreak:{side:1,remaining:1.3}});
assert.equal(awayBreak.cheer,1,'glass at either end gets the strongest dunk response');
console.log('PASS partial threes, late ties, lead changes, overtime and final hold');
